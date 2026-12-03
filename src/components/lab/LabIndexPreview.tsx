import { useEffect, useRef, type ReactNode } from "react";
import "./preview.css";

const SIDE_PREVIEW_MEDIA = "(min-width: 58rem) and (hover: hover) and (pointer: fine)";
const blank = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==";

export function LabThumbnail({ src }: { src: string }) {
  return (
    <picture className="lab-thumbnail">
      <source media={SIDE_PREVIEW_MEDIA} srcSet={blank} />
      <img src={src} alt="" width={420} height={280} loading="lazy" decoding="async" />
    </picture>
  );
}

const rowSelector = "a[data-lab-preview]";
const titleSelector = ".lab-title, [data-lab-preview-title], .lab-name, .cv-entry-name";
const bounded = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max));

function mountPreview(root: HTMLDivElement, panel: HTMLDivElement, film: HTMLDivElement) {
  const surface = film.parentElement ?? panel;
  const floating = matchMedia(SIDE_PREVIEW_MEDIA);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const events = new AbortController();
  const passive = { passive: true, signal: events.signal };
  const cache = new Map<string, Promise<HTMLImageElement>>();
  let requested: HTMLAnchorElement | null = null;
  let displayed: HTMLAnchorElement | null = null;
  let dismissed: HTMLAnchorElement | null = null;
  let mode: "pointer" | "keyboard" = "pointer";
  let lastPlacement: string | null = null;
  let px = -1,
    py = -1,
    raf = 0,
    timer = 0,
    serial = 0;
  let roll: Animation | null = null;

  function rowAt(target: EventTarget | null) {
    const row = target instanceof Element ? target.closest<HTMLAnchorElement>(rowSelector) : null;
    return row && root.contains(row) ? row : null;
  }

  function close() {
    requested = null;
    lastPlacement = null;
    serial++;
    clearTimeout(timer);
    panel.removeAttribute("data-open");
  }

  function place(row: HTMLAnchorElement) {
    // The title box includes the space reserved for its own hover movement.
    const text = (row.querySelector(titleSelector) ?? row).getBoundingClientRect();
    const anchor = row.getBoundingClientRect();
    const pad = 10,
      gap = 22;
    const w = panel.offsetWidth,
      h = panel.offsetHeight;
    const vw = document.documentElement.clientWidth,
      vh = window.innerHeight;
    const anchored = mode === "keyboard" || motion.matches;
    const x = anchored ? text.right : px,
      y = anchored ? anchor.top + anchor.height / 2 : py;
    const left = x - w - gap,
      right = x + gap;
    let top = bounded(y - h / 2, pad, vh - h - pad);
    const crossesTitle = top < text.bottom + pad && top + h > text.top - pad;
    const fits = (candidate: number) =>
      candidate >= pad &&
      candidate + w <= vw - pad &&
      (!crossesTitle || candidate >= text.right + pad || candidate + w <= text.left - pad);
    // Prefer the pointer's right, then flip. Keyboard focus and long titles may need a margin.
    const choices = [right, left, text.right + gap, text.left - gap - w];
    let at = choices.find(fits);
    if (at === undefined) {
      at = bounded(right + w <= vw ? right : left, pad, vw - w - pad);
      const below = text.bottom + pad;
      top = below + h <= vh - pad ? below : bounded(text.top - h - pad, pad, vh - h - pad);
    }
    const side = at > x ? "right" : "left";
    const cursorZone = x < text.left ? "before" : x > text.right ? "after" : "over";
    const placement = `${side}-${cursorZone}`;
    const from = panel.getBoundingClientRect();
    // A straight transition is safe if its entire path stays on one side of
    // the protected box. A flip or a newly encountered title must snap.
    const clearPath =
      Math.min(at, from.left) >= text.right + pad ||
      Math.max(at + w, from.right) <= text.left - pad ||
      Math.min(top, from.top) >= text.bottom + pad ||
      Math.max(top + h, from.bottom) <= text.top - pad;
    const follow =
      !anchored &&
      lastPlacement === placement &&
      clearPath &&
      from.left >= 0 &&
      from.top >= 0 &&
      from.right <= vw &&
      from.bottom <= vh;
    panel.toggleAttribute("data-follow", follow);
    panel.toggleAttribute("data-anchored", anchored);
    const overlaps =
      at < text.right && at + w > text.left && top < text.bottom && top + h > text.top;
    panel.toggleAttribute("data-obstructed", overlaps);
    lastPlacement = anchored || overlaps ? null : placement;
    panel.style.transform = `translate3d(${Math.round(at)}px,${Math.round(top)}px,0)`;
  }

  function imageFor(src: string) {
    const cached = cache.get(src);
    if (cached) return cached;
    const img = new Image(420, 280);
    img.className = "lab-preview-plate";
    img.alt = "";
    img.decoding = "async";
    img.src = src;
    const ready = img.decode().then(() => img);
    cache.set(src, ready);
    if (cache.size > 12) {
      const oldest = cache.keys().next();
      if (!oldest.done) cache.delete(oldest.value);
    }
    ready.catch(() => {
      if (cache.get(src) === ready) cache.delete(src);
    });
    return ready;
  }

  function show(row: HTMLAnchorElement, image: HTMLImageElement) {
    const open = panel.hasAttribute("data-open");
    const previous = displayed;
    displayed = row;
    place(row);
    const snap = () => {
      roll?.cancel();
      roll = null;
      image.style.transform = "";
      image.setAttribute("data-current", "");
      film.replaceChildren(image);
    };
    if (!open || !previous || motion.matches || !film.children.length) {
      snap();
    } else if (film.querySelector("[data-current]") !== image) {
      // Capture the layout mid-roll before cancelling. Retain both visible strips so a
      // reversal or a skipped row starts with exactly the pixels currently on screen.
      // The surface can still be scaling in. Measure layers and their clip
      // in the same painted coordinates so interrupting a roll stays exact.
      const clip = surface.getBoundingClientRect();
      const height = Math.max(1, film.getBoundingClientRect().height);
      const start = clip.top + (clip.height - height) / 2;
      const layers = Array.from(film.children, (element) => {
        const img = element as HTMLImageElement;
        return { img, y: (img.getBoundingClientRect().top - start) / height };
      }).filter((layer) => layer.y < 0.9999 && layer.y > -0.9999);
      roll?.cancel();
      roll = null;
      const back = !!(previous.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_PRECEDING);
      const existing = layers.find((layer) => layer.img === image);
      const offset =
        existing?.y ??
        (back
          ? Math.min(0, ...layers.map((l) => l.y)) - 1
          : Math.max(0, ...layers.map((l) => l.y)) + 1);
      if (!existing) layers.push({ img: image, y: offset });
      film.replaceChildren(
        ...layers.map(({ img, y }) => {
          img.toggleAttribute("data-current", img === image);
          img.style.transform = `translateY(${y * 100}%)`;
          return img;
        }),
      );
      roll = film.animate(
        [{ transform: "translateY(0)" }, { transform: `translateY(${-offset * 100}%)` }],
        { duration: 360, easing: "cubic-bezier(.2,.7,.1,1)", fill: "forwards" },
      );
      const animation = roll;
      animation.onfinish = () => {
        if (roll === animation) snap();
      };
    }
    panel.setAttribute("data-open", "");
  }

  function select(row: HTMLAnchorElement | null) {
    if (!floating.matches || !row || row === dismissed) {
      if (requested) close();
      return;
    }
    if (requested === row) return;
    // Escape suppresses one row until the user genuinely moves to another.
    dismissed = null;
    requested = row;
    const id = ++serial,
      src = row.dataset.labPreview;
    clearTimeout(timer);
    if (!src) {
      close();
      return;
    }
    const load = () => {
      void imageFor(src)
        .then((image) => {
          if (serial === id && requested === row && root.contains(row)) show(row, image);
        })
        .catch(() => {
          if (serial === id) {
            dismissed = row;
            close();
          }
        });
    };
    if (cache.has(src)) load();
    else timer = window.setTimeout(load, panel.hasAttribute("data-open") ? 42 : 16);
  }

  function refresh() {
    raf = 0;
    if (!floating.matches || document.hidden) {
      close();
      return;
    }
    const row =
      mode === "keyboard"
        ? rowAt(document.activeElement)
        : rowAt(document.elementFromPoint(px, py));
    const rect = row?.getBoundingClientRect();
    const visible = row && rect && rect.bottom > 0 && rect.top < window.innerHeight;
    select(visible ? row : null);
    if (requested && panel.hasAttribute("data-open")) place(requested);
  }
  function schedule() {
    if (!raf) raf = requestAnimationFrame(refresh);
  }

  function point(e: PointerEvent) {
    if (!floating.matches || e.pointerType === "touch") return;
    if (mode === "keyboard" && e.type === "pointerover") return;
    const moved = e.clientX !== px || e.clientY !== py;
    px = e.clientX;
    py = e.clientY;
    if (mode === "keyboard" && !moved) return;
    mode = "pointer";
    const target = rowAt(e.target);
    if (target !== dismissed) dismissed = null;
    select(target);
    schedule();
  }
  root.addEventListener("pointerover", point, passive);
  root.addEventListener("pointermove", point, passive);
  root.addEventListener(
    "pointerout",
    (e) => {
      if (mode !== "pointer" || e.pointerType === "touch") return;
      const next = rowAt(e.relatedTarget);
      if (!(e.relatedTarget instanceof Node && root.contains(e.relatedTarget))) {
        px = -1;
        py = -1;
      }
      if (next !== dismissed) dismissed = null;
      select(next);
    },
    passive,
  );
  root.addEventListener(
    "focusin",
    (e) => {
      const row = rowAt(e.target);
      if (!row || !row.matches(":focus-visible")) return;
      mode = "keyboard";
      dismissed = null;
      select(row);
      schedule();
    },
    passive,
  );
  root.addEventListener(
    "focusout",
    (e) => {
      if (mode !== "keyboard") return;
      if (!rowAt(e.relatedTarget)) close();
      dismissed = null;
    },
    passive,
  );
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape" && requested) {
        dismissed = requested;
        close();
      }
    },
    passive,
  );
  window.addEventListener("blur", close, passive);
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) close();
    },
    passive,
  );
  window.addEventListener("scroll", schedule, { ...passive, capture: true });
  window.addEventListener("resize", schedule, passive);
  floating.addEventListener("change", schedule, passive);
  motion.addEventListener(
    "change",
    () => {
      const current = film.querySelector<HTMLImageElement>("[data-current]");
      if (motion.matches && displayed && current && panel.hasAttribute("data-open"))
        show(displayed, current);
      schedule();
    },
    passive,
  );
  return () => {
    close();
    events.abort();
    cancelAnimationFrame(raf);
    roll?.cancel();
    film.replaceChildren();
    cache.clear();
  };
}

/** Float one decorative filmstrip for all links inside this directory. The links own navigation. */
export function LabPreviewIndex({ children }: { children: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const filmRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current,
      panel = windowRef.current,
      film = filmRef.current;
    if (!root || !panel || !film) return;
    return mountPreview(root, panel, film);
  }, []);

  return (
    <div ref={rootRef}>
      {children}
      <div ref={windowRef} className="lab-preview-window" aria-hidden="true">
        <div className="lab-preview-surface">
          <div ref={filmRef} className="lab-preview-film" />
        </div>
      </div>
    </div>
  );
}
