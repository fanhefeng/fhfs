"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { StudyText } from "./LabStudy";

type Engine = "loading" | "webgpu" | "webgl" | "video" | "static";
type Renderer = HTMLElement & { setPointer(x: number, y: number): void };
type View = "photo" | "still" | "depth";
const period = 5000;
const extent = 0.82;
const clamp = (n: number) => Math.max(-1, Math.min(1, n));

// The same five-second path was used to render the fallback film.
function controlPortrait(
  stage: HTMLElement,
  medium: Renderer | HTMLVideoElement,
  onAutomatic: (automatic: boolean) => void,
) {
  const signal = new AbortController();
  const options = { signal: signal.signal };
  const video = medium instanceof HTMLVideoElement ? medium : null;
  const renderer = "setPointer" in medium ? medium : null;
  let automatic = true;
  let steering = false;
  let visible = false;
  let x = 0;
  let y = 0;
  let elapsed = 0;
  let start: number | null = null;
  let frame = 0;
  let pointer: { id: number; x: number; y: number; tap: boolean } | null = null;

  function phaseAtX() {
    return (Math.asin(clamp(x / extent)) / (2 * Math.PI) + 1) % 1;
  }

  function tick(now: number) {
    start ??= now;
    const phase = ((elapsed + now - start) * 2 * Math.PI) / period;
    x = extent * Math.sin(phase);
    y = 0.14 * Math.sin(2 * phase);
    renderer?.setPointer(x, y);
    frame = requestAnimationFrame(tick);
  }

  function shouldPlay() {
    return automatic && !steering && visible && !document.hidden && !signal.signal.aborted;
  }

  function sync() {
    cancelAnimationFrame(frame);
    if (start !== null) elapsed = (elapsed + performance.now() - start) % period;
    start = null;
    if (!shouldPlay()) {
      video?.pause();
    } else if (video) {
      void video.play().catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        if (shouldPlay() && video.paused) {
          automatic = false;
          onAutomatic(false);
        }
      });
    } else {
      frame = requestAnimationFrame(tick);
    }
  }

  function draw() {
    renderer?.setPointer(x, y);
    if (video && Number.isFinite(video.duration)) video.currentTime = phaseAtX() * video.duration;
  }

  function steer(toX: number, toY: number) {
    if (!steering) {
      steering = true;
      sync();
    }
    x = clamp(toX);
    y = clamp(toY);
    draw();
  }

  function release() {
    if (!steering) return;
    steering = false;
    elapsed = phaseAtX() * period;
    sync();
  }

  function atPointer(e: PointerEvent) {
    const box = stage.getBoundingClientRect();
    steer(
      ((e.clientX - box.left) / box.width) * 2 - 1,
      ((e.clientY - box.top) / box.height) * 2 - 1,
    );
  }

  stage.addEventListener(
    "pointerdown",
    (e) => {
      if (!e.isPrimary) return;
      if (e.pointerType !== "mouse") {
        pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, tap: true };
        stage.setPointerCapture(e.pointerId);
      }
      atPointer(e);
    },
    options,
  );
  stage.addEventListener(
    "pointermove",
    (e) => {
      if (
        pointer?.id === e.pointerId &&
        Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) > 8
      )
        pointer.tap = false;
      if (e.pointerType === "mouse" || pointer?.id === e.pointerId) atPointer(e);
    },
    options,
  );
  function endPointer(e: PointerEvent) {
    if (pointer?.id !== e.pointerId) return;
    if (e.type === "pointerup" && pointer.tap && renderer) {
      automatic = false;
      onAutomatic(false);
    }
    pointer = null;
    release();
  }
  stage.addEventListener("pointerup", endPointer, options);
  stage.addEventListener("pointercancel", endPointer, options);
  stage.addEventListener("lostpointercapture", endPointer, options);
  stage.addEventListener(
    "pointerleave",
    (e) => {
      if (e.pointerType === "mouse") release();
    },
    options,
  );
  stage.addEventListener("blur", release, options);
  stage.addEventListener(
    "keydown",
    (e) => {
      const next: Record<string, [number, number]> = {
        ArrowLeft: [x - 0.15, y],
        ArrowRight: [x + 0.15, y],
        ArrowUp: [x, y - 0.15],
        ArrowDown: [x, y + 0.15],
        Home: [0, 0],
      };
      const point = next[e.key];
      if (!Array.isArray(point)) return;
      e.preventDefault();
      steer(...point);
    },
    options,
  );
  video?.addEventListener(
    "loadedmetadata",
    () => {
      if (steering) draw();
    },
    options,
  );
  document.addEventListener("visibilitychange", sync, options);
  const observer = new IntersectionObserver(([entry]) => {
    visible = !!entry?.isIntersecting;
    sync();
  });
  observer.observe(stage);
  onAutomatic(true);
  return {
    toggle() {
      automatic = !automatic;
      steering = false;
      onAutomatic(automatic);
      sync();
    },
    dispose() {
      signal.abort();
      observer.disconnect();
      cancelAnimationFrame(frame);
      video?.pause();
    },
  };
}

export function PortraitParallax({
  photo,
  depth,
  movie,
  view,
  rendererUrl,
  text,
}: {
  photo: string;
  depth: string;
  movie: string;
  view: View;
  rendererUrl: string;
  text: StudyText;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const renderer = useRef<Renderer | null>(null);
  const video = useRef<HTMLVideoElement>(null);
  const controls = useRef<ReturnType<typeof controlPortrait> | null>(null);
  const [reduced, setReduced] = useState<boolean | null>(null);
  const [engine, setEngine] = useState<Engine>("loading");
  const [clipUrl, setClipUrl] = useState<string>();
  const [automatic, setAutomatic] = useState(true);
  const hintId = useId();
  const live = view === "photo" && reduced === false;
  const liveRenderer = engine === "webgpu" || engine === "webgl";
  const interactive = live && (liveRenderer || engine === "video");

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(motion.matches);
    update();
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const host = overlay.current;
    setEngine("loading");
    setClipUrl(undefined);
    if (!live || !host) return;
    const controller = new AbortController();
    const { signal } = controller;
    let clip: string | undefined;
    let fetchingMovie = false;
    async function fallback() {
      if (signal.aborted || fetchingMovie) return;
      fetchingMovie = true;
      renderer.current?.remove();
      renderer.current = null;
      setEngine("loading");
      try {
        // A local blob keeps all five seconds seekable even on static hosts
        // that serve the MP4 without byte-range support.
        const response = await fetch(movie, { signal });
        if (!response.ok) throw new Error("Could not load the portrait film");
        const bytes = await response.blob();
        if (signal.aborted) return;
        clip = URL.createObjectURL(bytes);
        setClipUrl(clip);
        setEngine("video");
      } catch {
        if (!signal.aborted) setEngine("static");
      }
    }
    async function load() {
      try {
        await import(/* @vite-ignore */ rendererUrl);
        if (signal.aborted) return;
        const img = document.createElement("img-auto-parallax") as Renderer;
        img.setAttribute("src-depth", depth);
        img.setAttribute("src", photo);
        img.setAttribute("alt", "");
        img.setAttribute("trigger", "manual");
        img.setAttribute("smoothing", "0");
        img.setAttribute("strength", "0.026");
        img.setAttribute("focus-depth", "0.5");
        img.setAttribute("focus-blur", "0.20");
        // Manual steering samples depth at setPointer(x, y), including after a tap.
        img.setAttribute("focus-blur-on", "always");
        img.addEventListener(
          "parallax-ready",
          () => setEngine(img.dataset.renderer === "webgl" ? "webgl" : "webgpu"),
          { signal },
        );
        img.addEventListener("parallax-error", fallback, { signal, once: true });
        renderer.current = img;
        host!.appendChild(img);
      } catch {
        fallback();
      }
    }
    void load();
    return () => {
      controller.abort();
      if (clip) URL.revokeObjectURL(clip);
      renderer.current?.remove();
      renderer.current = null;
    };
  }, [live, rendererUrl, photo, depth, movie]);

  useEffect(() => {
    const medium = engine === "video" ? video.current : renderer.current;
    if (!interactive || !stage.current || !medium) return;
    const active = controlPortrait(stage.current, medium, setAutomatic);
    controls.current = active;
    return () => {
      active.dispose();
      controls.current = null;
    };
  }, [interactive, engine]);

  const hints = {
    loading: text.loading,
    webgpu: text.portraitHint,
    webgl: text.portraitWebglHint,
    video: text.portraitVideoHint,
    static: text.portraitStillHint,
  };
  const hint =
    view === "depth"
      ? text.portraitDepthHint
      : view === "still"
        ? text.stillHint
        : reduced
          ? text.reducedHint
          : hints[engine];

  return (
    <>
      <style href="lab-portrait-parallax" precedence="medium">
        {STYLES}
      </style>
      <div
        className="portrait-stage"
        ref={stage}
        data-engine={reduced ? "reduced" : engine}
        role={interactive ? "group" : undefined}
        aria-label={interactive ? text.portraitAlt : undefined}
        aria-describedby={interactive ? hintId : undefined}
        tabIndex={interactive ? 0 : undefined}
      >
        <img
          src={view === "depth" ? depth : photo}
          alt={interactive ? "" : view === "depth" ? text.portraitDepthAlt : text.portraitAlt}
          draggable={false}
          width={1000}
          height={1774}
        />
        <div
          className="portrait-overlay"
          ref={overlay}
          data-live={live && liveRenderer}
          aria-hidden="true"
        />
        {live && engine === "video" && clipUrl && (
          <video
            ref={video}
            src={clipUrl}
            poster={photo}
            muted
            loop
            playsInline
            preload="metadata"
            aria-hidden="true"
            disablePictureInPicture
            onError={() => setEngine("static")}
          />
        )}
      </div>
      <figcaption className="portrait-caption">
        <p className="pp-hint" id={hintId} aria-live="polite">
          {hint}
        </p>
        {interactive && (
          <button
            className="portrait-motion"
            type="button"
            onClick={() => controls.current?.toggle()}
          >
            {automatic ? text.portraitPause : text.portraitPlay}
          </button>
        )}
        <span className="portrait-credit">{text.portraitCredit}</span>
      </figcaption>
    </>
  );
}

const STYLES = `
.portrait-stage { width: min(100%, 460px, 42svh); aspect-ratio: 1000 / 1774; margin-inline:auto; overflow:hidden; position:relative; isolation:isolate; border-radius:16px; background:var(--line); }
.portrait-stage[tabindex] { touch-action:pan-y; }
.portrait-stage > img, .portrait-stage video, .portrait-overlay, .portrait-overlay img-auto-parallax { display:block; width:100%; height:100%; object-fit:contain; user-select:none; pointer-events:none; }
.portrait-overlay, .portrait-stage video { position:absolute; inset:0; }
.portrait-overlay[data-live="false"] { opacity:0; }
.portrait-motion { justify-self:start; cursor:pointer; min-height:44px; padding:.5rem .95rem; border:1px solid var(--line); border-radius:12px; font-size:.875rem; color:var(--fg); background:var(--surface,var(--bg)); }
.portrait-motion:hover { background:var(--line); }
.portrait-credit { color:var(--fg-tertiary); font-size:.8125rem; grid-column:1/-1; }
@media (max-width:620px) { .portrait-stage { border-radius:10px; } }
`;
