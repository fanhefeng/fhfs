type PullText = {
  idle: string;
  pulling: string;
  armed: string;
  cancel: string;
  refreshing: string;
  refreshed: string;
};

type Phase = "idle" | "dragging" | "refreshing" | "settling" | "scrolling";
type Pose = { frame: number; reach: number; angle: number };
type ScrollHandoff = {
  start: number[];
  range: number;
  pose: Pose;
  sharedGap: number;
  used: number;
  top: number;
  previousY: number;
  time: number;
  velocity: number;
};
type Grip = {
  id: number | string;
  x: number;
  y: number;
  active: boolean;
  armed: boolean;
  reversing: boolean;
  turningPoint: number;
  intercept: boolean;
  bounds: DOMRect;
  speed: number;
  sampleTime: number;
  travel: number;
  carry?: { drop: number; pose: Pose; dy: number; travel: number };
  scroll?: ScrollHandoff;
};

// The atlas holds the hand and cloth on a transparent background. The menu
// underneath stays interactive while each of its sections moves independently.
const media = { frameW: 640, frameH: 280, columns: 8, last: 46 };

const clamp = (n: number, a = 0, b = 1) => Math.max(a, Math.min(b, n));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (n: number) => {
  const t = clamp(n);
  return t * t * (3 - 2 * t);
};

export function mountPullToRefresh(
  phone: HTMLElement,
  atlasUrl: string,
  text: PullText,
  onRefresh: () => void,
): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  const feed = phone.querySelector<HTMLElement>(".screen")!;
  const sheet = phone.querySelector<HTMLElement>(".sheet")!;
  const sections = Array.from(sheet.children) as HTMLElement[];
  const island = phone.querySelector<HTMLElement>(".island")!;
  const canvas = phone.querySelector<HTMLCanvasElement>(".motion")!;
  const ctx = canvas.getContext("2d");
  const feedback = phone.querySelector<HTMLElement>(".feedback")!;
  const refreshButton = phone.querySelector<HTMLButtonElement>(".demo-button")!;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const atlas = new Image();
  atlas.src = atlasUrl;
  const offsets = sections.map(() => 0);
  let phoneWidth = 0;
  let mouth = 0;
  let density = 1;
  let phase: Phase = "idle";
  let grip: Grip | null = null;
  let drop = 0;
  let tilt = 0;
  let tick = 0;
  let lastPaint = 0;
  let wheelTimer = 0;
  let glide = 0;
  let blockClickUntil = 0;
  feedback.textContent = text.idle;
  let cancelTween: (() => void) | null = null;
  let visual = { frame: 5, reach: 0, angle: 0 };

  function setPhase(value: Phase) {
    phase = value;
    feed.dataset.phase = value;
    refreshButton.setAttribute("aria-disabled", String(value !== "idle"));
    feed.setAttribute("aria-busy", String(value === "refreshing"));
  }

  function placeSections() {
    for (let i = 0; i < sections.length; i++) {
      const pixels = reduced.matches ? 0 : offsets[i]!;
      sections[i]!.style.transform =
        Math.abs(pixels) < 0.06 ? "" : "translate3d(0," + pixels.toFixed(2) + "px,0)";
    }
  }

  function drawHand(frame: number, reach: number, angle = 0) {
    visual = { frame, reach, angle };
    if (!ctx || !phoneWidth) return;
    const show = reach > 0.006 && !reduced.matches && atlas.complete && atlas.naturalWidth > 0;
    canvas.hidden = !show;
    if (!show) return;
    const cell = clamp(Math.round(frame), 0, media.last);
    const height = (phoneWidth * media.frameH) / media.frameW;
    ctx.setTransform(density, 0, 0, density, 0, 0);
    ctx.clearRect(0, 0, canvas.width / density, canvas.height / density);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, mouth - 7, phoneWidth, height + 12);
    ctx.clip();
    ctx.translate(phoneWidth / 2, mouth - 7);
    ctx.rotate((angle * Math.PI) / 180);
    ctx.drawImage(
      atlas,
      (cell % media.columns) * media.frameW + 2,
      Math.floor(cell / media.columns) * media.frameH + 2,
      media.frameW - 4,
      media.frameH - 5,
      -phoneWidth / 2,
      -(1 - reach) * height,
      phoneWidth,
      height,
    );
    ctx.restore();
  }

  function measure() {
    const box = phone.getBoundingClientRect();
    phoneWidth = box.width;
    mouth = island.getBoundingClientRect().bottom - box.top;
    density = Math.min(devicePixelRatio || 1, 2);
    const h = Math.ceil(mouth + (phoneWidth * media.frameH) / media.frameW + 8);
    canvas.style.height = h + "px";
    canvas.width = Math.round(phoneWidth * density);
    canvas.height = Math.round(h * density);
    drawHand(visual.frame, visual.reach, visual.angle);
  }
  const observer = new ResizeObserver(measure);
  observer.observe(phone);
  observer.observe(island);
  atlas.addEventListener("load", measure, { signal });
  reduced.addEventListener(
    "change",
    () => {
      placeSections();
      drawHand(visual.frame, visual.reach, visual.angle);
    },
    { signal },
  );
  setPhase("idle");
  measure();

  function tween(ms: number, draw: (progress: number) => void) {
    return new Promise<boolean>((resolve) => {
      let elapsed = 0;
      let previous: number | undefined;
      let frame: number;
      cancelTween = () => {
        cancelAnimationFrame(frame);
        cancelTween = null;
        resolve(false);
      };
      const advance = (now: number) => {
        // Keep the presented pose still while a second contact chooses its axis.
        // A tap or horizontal swipe resumes the same animation clock.
        const holding = grip?.intercept && !grip.active;
        if (!holding) elapsed += now - (previous ?? now);
        previous = now;
        const t = clamp(elapsed / ms);
        if (!holding) draw(t);
        if (t < 1) frame = requestAnimationFrame(advance);
        else {
          cancelTween = null;
          resolve(true);
        }
      };
      frame = requestAnimationFrame(advance);
    });
  }

  const heldDistance = () => phoneWidth * 0.378;
  function clearMotion() {
    cancelAnimationFrame(tick);
    tick = 0;
    drop = tilt = 0;
    offsets.fill(0);
    placeSections();
    drawHand(5, 0);
    setPhase("idle");
  }

  function interrupt(immediate = false) {
    stopGlide();
    if (grip?.active) blockClickUntil = performance.now() + 270;
    grip = null;
    clearTimeout(wheelTimer);
    if (phase === "idle" || (phase === "settling" && !immediate)) return;
    cancelTween?.();
    cancelAnimationFrame(tick);
    tick = 0;
    if (immediate) {
      clearMotion();
      feedback.textContent = text.idle;
    } else {
      void returnWithoutRefreshing();
    }
  }

  function followFinger(now: number) {
    const dt = clamp(now - lastPaint, 1, 48);
    lastPaint = now;
    let delta = 0;
    const oldDrop = offsets[0]!;
    for (let i = 0; i < sections.length; i++) {
      const k = i === 0 ? 1 : 1 - Math.exp(-dt / (12 + Math.min(i, 4) * 13));
      offsets[i] = mix(offsets[i]!, drop, k);
      // Bound compression so a fast flick cannot pull one row across its neighbour.
      if (i > 0) offsets[i] = Math.max(offsets[i]!, offsets[i - 1]! - 5);
      delta = Math.max(delta, Math.abs(drop - offsets[i]!));
    }
    placeSections();
    const reach = clamp(drop / heldDistance());
    const carry = grip?.carry;
    if (carry) {
      // A new drag can catch a hand half tucked away, or even a frozen cloth
      // frame. Follow upward from that pose; a fresh outward pull unwinds it.
      const open = ease((drop - carry.drop) / (phoneWidth * 0.09));
      const retract = carry.drop > 0 ? clamp(drop / carry.drop) : 1;
      drawHand(
        mix(carry.pose.frame, 5, open),
        mix(carry.pose.reach * retract, reach, open),
        mix(carry.pose.angle * retract, tilt, open),
      );
    } else {
      drawHand(5, reach, tilt);
    }
    if (grip) {
      grip.speed = mix(grip.speed, (offsets[0]! - oldDrop) / dt, 0.5);
      grip.sampleTime = now;
    }
    tick = delta > 0.15 && phase === "dragging" ? requestAnimationFrame(followFinger) : 0;
  }

  function positionFromFinger(travel: number, horizontal: number) {
    const span = Math.max(1, phoneWidth);
    const carry = grip?.carry;
    // Invert the drag resistance at handoff so the first sample reproduces
    // the exact on-screen displacement, independent of where the finger lands.
    const d = Math.max(0, carry ? carry.travel + travel - carry.dy : travel - 4);
    drop = span * 0.475 * (1 - Math.exp(-d / (span * 0.29)));
    if (carry && carry.drop < 0) drop += carry.drop;
    tilt = clamp((horizontal / span) * 17, -6, 6) * clamp(drop / heldDistance());
    if (!tick) {
      lastPaint = performance.now() - 16;
      followFinger(performance.now());
    }
    return drop >= span * 0.255;
  }

  async function returnWithoutRefreshing(speed = 0) {
    setPhase("settling");
    const start = offsets.slice();
    const pose = visual;
    feedback.textContent = text.idle;
    const distance = Math.max(Math.abs(pose.reach * heldDistance()), ...start.map(Math.abs));
    if (!reduced.matches && distance > 0.1) {
      const duration = clamp(165 + distance * 0.9, 165, 335);
      const slope = clamp((-speed * duration) / distance, 0, 2);
      const settled = await tween(duration, (t) => {
        // Monotone Hermite return: match the last upward velocity, and land
        // exactly at zero displacement and zero velocity.
        const left = (1 - t) ** 2 * (1 + (2 - slope) * t);
        for (let i = 0; i < offsets.length; i++) offsets[i] = start[i]! * left;
        placeSections();
        drawHand(pose.frame, pose.reach * left, pose.angle * left);
      });
      if (!settled || signal.aborted) return;
    }
    clearMotion();
  }

  async function refreshMenu() {
    if (phase !== "idle" && phase !== "dragging") return;
    const fromRest = phase === "idle";
    setPhase("refreshing");
    feedback.textContent = text.refreshing;
    // Keep the recipe cards interactive at rest. Each region has its own release delay.
    const start = offsets.slice();
    const pose = visual;
    if (!reduced.matches) {
      const extended = await tween(fromRest ? 490 : 200, (t) => {
        for (let i = 0; i < offsets.length; i++) {
          const local = clamp((t - i * 0.016) / (1 - i * 0.016));
          offsets[i] = mix(start[i]!, heldDistance(), ease(local));
        }
        placeSections();
        drawHand(mix(pose.frame, 5, ease(t)), mix(pose.reach, 1, ease(t)), pose.angle * (1 - t));
      });
      if (!extended || signal.aborted) return;
      // The arm swings while the list is held open. Match the first recorded pose
      // by backing into it from the neutral pose before playing the pinch forward.
      const swung = await tween(1060, (t) => {
        if (t < 0.81) {
          const p = t / 0.81;
          drawHand(5, 1, 22 * Math.sin(2 * Math.PI * p) * Math.sin(Math.PI * p));
        } else {
          drawHand(5 * (1 - ease((t - 0.81) / 0.19)), 1);
        }
      });
      if (!swung || signal.aborted) return;
      const delays = [0, 0.065, 0.115, 0.195, 0.215];
      const completed = await tween(1900, (t) => {
        const seconds = t * 1.9;
        const cell = seconds * 30;
        drawHand(cell, cell > media.last ? 0 : 1);
        for (let i = 0; i < offsets.length; i++) {
          const dt = seconds - 1.055 - delays[Math.min(i, delays.length - 1)]!;
          if (dt <= 0) {
            offsets[i] = heldDistance();
            continue;
          }
          // A damped spring crosses the original row height, then settles.
          const amplitude = Math.exp(-8.7 * dt);
          offsets[i] =
            heldDistance() *
            amplitude *
            (Math.cos(12.6 * dt) + 0.69 * Math.sin(12.6 * dt)) *
            (1 - ease((t - 0.9) / 0.1));
        }
        placeSections();
      });
      if (!completed || signal.aborted) return;
    }
    if (signal.aborted) return;
    onRefresh();
    clearMotion();
    feedback.textContent = text.refreshed;
  }

  function begin(id: Grip["id"], x: number, y: number) {
    stopGlide();
    const intercept = phase === "settling" || phase === "refreshing";
    if (grip || (!intercept && feed.scrollTop > 1)) return;
    grip = {
      id,
      x,
      y,
      active: false,
      armed: false,
      reversing: false,
      turningPoint: 0,
      intercept,
      bounds: feed.getBoundingClientRect(),
      speed: 0,
      sampleTime: 0,
      travel: 0,
    };
  }

  function startUpwardScroll(contact: Grip): ScrollHandoff {
    // Spring overshoot is a negative transform. Rebase it into equivalent real
    // scroll before releasing the rows, preserving their exact viewport positions.
    const scrollBefore = feed.scrollTop;
    feed.scrollTop += Math.max(0, -Math.min(...offsets));
    const shift = feed.scrollTop - scrollBefore;
    const start = offsets.map((value) => value + shift);
    const range = Math.max(
      1,
      ...start,
      visual.frame < media.last ? visual.reach * heldDistance() : 0,
    );
    const handoff = {
      start,
      range,
      pose: visual,
      sharedGap: Math.max(0, Math.min(...start)),
      used: 0,
      top: feed.scrollTop,
      previousY: contact.y,
      time: performance.now(),
      velocity: 0,
    };
    setPhase("scrolling");
    feedback.textContent = text.idle;
    return handoff;
  }

  function scrollWithFinger(s: ScrollHandoff, y: number) {
    const dy = s.previousY - y;
    if (!dy) return;
    const used = Math.min(s.range, s.used + Math.max(0, dy));
    const left = 1 - used / s.range;
    const scrollDelta = dy - (s.sharedGap * (used - s.used)) / s.range;
    for (let i = 0; i < offsets.length; i++) offsets[i] = s.start[i]! * left;
    placeSections();
    drawHand(s.pose.frame, s.pose.reach * left, s.pose.angle * left);
    s.top = clamp(s.top + scrollDelta, 0, feed.scrollHeight - feed.clientHeight);
    feed.scrollTop = s.top;
    const now = performance.now();
    const dt = clamp(now - s.time, 8, 100);
    s.velocity = mix(s.velocity, scrollDelta / dt, 1 - Math.exp(-dt / 28));
    s.time = now;
    s.previousY = y;
    s.used = used;
  }

  function stopGlide() {
    cancelAnimationFrame(glide);
    glide = 0;
  }

  function coast(velocity: number) {
    if (velocity < 0.12 || reduced.matches) return;
    const origin = feed.scrollTop;
    const start = performance.now();
    const distance = Math.min(velocity, 3) * 185;
    function step(now: number) {
      const remaining = Math.exp(-(now - start) / 185);
      feed.scrollTop = origin + distance * (1 - remaining);
      if (
        distance * remaining > 0.5 &&
        feed.scrollTop + feed.clientHeight < feed.scrollHeight - 1
      ) {
        glide = requestAnimationFrame(step);
      } else glide = 0;
    }
    glide = requestAnimationFrame(step);
  }

  function move(id: Grip["id"], x: number, y: number, claim: () => void) {
    if (!grip || grip.id !== id) return;
    const dx = x - grip.x;
    const dy = y - grip.y;
    if (!grip.active) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
      const takingOver = grip.intercept;
      if ((!takingOver && (dy <= 0 || feed.scrollTop > 1)) || Math.abs(dx) >= Math.abs(dy)) {
        grip = null;
        return;
      }
      grip.active = true;
      if (takingOver) {
        cancelTween?.();
        if (dy < 0) {
          claim();
          grip.scroll = startUpwardScroll(grip);
          scrollWithFinger(grip.scroll, y);
          return;
        }
        const ratio = clamp(offsets[0]! / (phoneWidth * 0.475), 0, 0.9999);
        grip.carry = {
          drop: offsets[0]!,
          pose: visual,
          dy,
          travel: -phoneWidth * 0.29 * Math.log1p(-ratio),
        };
        grip.turningPoint = dy;
        grip.reversing = dy < 0;
      }
      setPhase("dragging");
      feedback.textContent = text.pulling;
    }
    claim();
    if (grip.scroll) {
      scrollWithFinger(grip.scroll, y);
      return;
    }
    // Track direction in finger coordinates. The visual rubber band compresses
    // long pulls, so its displacement cannot reliably distinguish a reversal.
    if (grip.reversing) {
      grip.turningPoint = Math.min(grip.turningPoint, dy);
      if (dy - grip.turningPoint >= 16) {
        grip.reversing = false;
        grip.turningPoint = dy;
      }
    } else {
      grip.turningPoint = Math.max(grip.turningPoint, dy);
      if (grip.turningPoint - dy >= 12) {
        grip.reversing = true;
        grip.turningPoint = dy;
      }
    }
    const passedThreshold = positionFromFinger(dy, dx);
    const outside =
      id !== "wheel" &&
      (x < grip.bounds.left ||
        x > grip.bounds.right ||
        y < grip.bounds.top ||
        y > grip.bounds.bottom);
    grip.armed = passedThreshold && !grip.reversing && !outside;
    const hint = grip.reversing || outside ? text.cancel : grip.armed ? text.armed : text.pulling;
    if (feedback.textContent !== hint) feedback.textContent = hint;
  }
  function finish(id: Grip["id"], cancel = false, point?: { clientX: number; clientY: number }) {
    if (!grip || grip.id !== id) return;
    if (cancel) {
      interrupt();
      return;
    }
    // Some devices coalesce the last movement into the release event.
    if (point && grip.active) move(id, point.clientX, point.clientY, () => {});
    const { active, armed, sampleTime, speed, scroll } = grip;
    grip = null;
    if (!active) return;
    cancelAnimationFrame(tick);
    tick = 0;
    blockClickUntil = performance.now() + 270;
    if (scroll) {
      if (scroll.used < scroll.range) void returnWithoutRefreshing();
      else {
        clearMotion();
        if (String(id).startsWith("t") && performance.now() - scroll.time < 85)
          coast(scroll.velocity);
      }
    } else if (armed) void refreshMenu();
    else void returnWithoutRefreshing(performance.now() - sampleTime < 85 ? speed : 0);
  }

  feed.addEventListener("dragstart", (e) => e.preventDefault(), { signal });
  feed.addEventListener(
    "click",
    (e) => {
      if (performance.now() < blockClickUntil && e.detail !== 0) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    { capture: true, signal },
  );
  feed.addEventListener(
    "pointerdown",
    (e) => {
      if (e.pointerType !== "touch" && e.isPrimary && e.button === 0)
        begin(e.pointerId, e.clientX, e.clientY);
    },
    { signal },
  );
  window.addEventListener(
    "pointermove",
    (e) => {
      move(e.pointerId, e.clientX, e.clientY, () => {
        if (!feed.hasPointerCapture(e.pointerId)) feed.setPointerCapture(e.pointerId);
        if (e.cancelable) e.preventDefault();
      });
    },
    { signal },
  );
  window.addEventListener("pointerup", (e) => finish(e.pointerId, false, e), { signal });
  window.addEventListener("pointercancel", (e) => finish(e.pointerId, true), { signal });
  feed.addEventListener("lostpointercapture", (e) => finish(e.pointerId, true), { signal });

  feed.addEventListener(
    "touchstart",
    (e) => {
      // Leave taps, horizontal swipes, pinch zoom and ordinary scroll to the browser.
      if (e.touches.length !== 1) {
        if (grip) finish(grip.id, true);
        return;
      }
      const f = e.touches[0]!;
      begin("t" + f.identifier, f.clientX, f.clientY);
    },
    { passive: true, signal },
  );
  feed.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length !== 1) return;
      const f = e.touches[0]!;
      move("t" + f.identifier, f.clientX, f.clientY, () => {
        if (e.cancelable) e.preventDefault();
      });
    },
    { passive: false, signal },
  );
  for (const type of ["touchend", "touchcancel"] as const) {
    feed.addEventListener(
      type,
      (e) => {
        for (const f of e.changedTouches) finish("t" + f.identifier, type === "touchcancel", f);
      },
      { passive: true, signal },
    );
  }

  feed.addEventListener(
    "wheel",
    (e) => {
      stopGlide();
      if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      const returning = phase === "refreshing" || phase === "settling";
      if (!grip && (returning || (phase === "idle" && feed.scrollTop <= 1 && e.deltaY < 0))) {
        begin("wheel", 0, 0);
      }
      if (grip?.id !== "wheel") return;
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? feed.clientHeight : 1;
      grip.travel -= e.deltaY * unit;
      if (!grip.intercept) grip.travel = Math.max(0, grip.travel);
      if (e.cancelable) e.preventDefault();
      move("wheel", 0, grip.travel, () => {});
      clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(() => finish("wheel"), 145);
    },
    { passive: false, signal },
  );

  window.addEventListener("blur", () => interrupt(document.hidden), { signal });
  window.addEventListener("pagehide", () => interrupt(true), { signal });
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) interrupt(true);
    },
    { signal },
  );
  phone.addEventListener(
    "keydown",
    (e) => {
      stopGlide();
      if (e.key === "Escape") interrupt();
    },
    { signal },
  );
  refreshButton.addEventListener(
    "click",
    () => {
      if (phase !== "idle") return;
      stopGlide();
      grip = null;
      feed.scrollTop = 0;
      void refreshMenu();
    },
    { signal },
  );

  return () => {
    controller.abort();
    observer.disconnect();
    if (typeof grip?.id === "number" && feed.hasPointerCapture(grip.id)) {
      feed.releasePointerCapture(grip.id);
    }
    grip = null;
    stopGlide();
    clearTimeout(wheelTimer);
    cancelTween?.();
    clearMotion();
    feedback.textContent = text.idle;
  };
}
