"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type KeyboardEvent,
} from "react";
import { hasWebGL, prefersSaveData } from "@/lib/client/three/guards";
import type { mountNestScene } from "./nestScene";

const DURATION = 10.5;
const TURN_STEP = Math.PI / 8;

export function NestDemo({
  text,
  poster,
  allowDataSaver = false,
}: {
  text: Record<string, string>;
  poster: string;
  allowDataSaver?: boolean;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const range = useRef<HTMLInputElement>(null);
  const readout = useRef<HTMLSpanElement>(null);
  const scene = useRef<ReturnType<typeof mountNestScene> | null>(null);
  const playback = useRef({ time: 0, duration: DURATION, playing: true, angle: 0 });
  const drag = useRef<{ id: number; x: number; angle: number } | null>(null);
  const [view, setView] = useState<"pending" | "live" | "still">("pending");
  const [attempt, setAttempt] = useState(0);
  const [mode, setMode] = useState<"playing" | "paused" | "ended">("playing");

  // Let the renderer own time. Only control actions and the end of the run
  // change React state; the range and its printed percentage follow the clock.
  const showTime = useCallback((time: number) => {
    const percent = String(Math.round((time / DURATION) * 100));
    if (range.current && range.current.value !== percent) range.current.value = percent;
    if (readout.current && readout.current.textContent !== percent + "%") {
      readout.current.textContent = percent + "%";
      range.current?.style.setProperty("--nest-progress", percent + "%");
    }
  }, []);

  const seek = useCallback(
    (value: number) => {
      const percent = Math.max(0, Math.min(100, value));
      const clock = playback.current;
      clock.time = (percent / 100) * DURATION;
      clock.playing = false;
      showTime(clock.time);
      setMode(percent === 100 ? "ended" : "paused");
      scene.current?.invalidate();
    },
    [showTime],
  );

  useEffect(() => {
    const box = stage.current;
    const surface = canvas.current;
    if (!box || !surface) return;

    let closed = false;
    let requested = false;
    const clock = playback.current;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const finish = () => {
      clock.playing = false;
      clock.time = DURATION;
      showTime(clock.time);
      setMode("ended");
      scene.current?.invalidate();
    };
    const onMotion = () => {
      if (motion.matches) finish();
    };
    const fallback = () => {
      clock.playing = false;
      drag.current = null;
      const mounted = scene.current;
      scene.current = null;
      mounted?.dispose();
      setMode(clock.time >= DURATION ? "ended" : "paused");
      setView("still");
    };
    const lost = (event: Event) => {
      event.preventDefault();
      fallback();
    };
    async function load() {
      if (closed || requested) return;
      requested = true;
      if ((!attempt && !allowDataSaver && prefersSaveData()) || !hasWebGL()) {
        fallback();
        return;
      }
      try {
        const { mountNestScene } = await import("./nestScene");
        if (closed || !surface || !box) return;
        if (motion.matches) finish();
        scene.current = mountNestScene({
          canvas: surface,
          box,
          playback: clock,
          onTime: (time) => {
            showTime(time);
            if (!clock.playing && time >= DURATION) setMode("ended");
          },
        });
        setView("live");
      } catch {
        if (!closed) fallback();
      }
    }
    const wheel = (event: WheelEvent) => {
      if (!scene.current || document.activeElement !== surface || event.ctrlKey || !event.deltaY)
        return;
      const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? box!.clientHeight : 1;
      const current = (playback.current.time / DURATION) * 100;
      if ((current >= 100 && event.deltaY > 0) || (current <= 0 && event.deltaY < 0)) return;
      event.preventDefault();
      event.stopPropagation();
      seek(current + (event.deltaY * units) / 22);
    };
    surface.addEventListener("wheel", wheel, { passive: false });
    surface.addEventListener("webglcontextlost", lost);
    motion.addEventListener("change", onMotion);
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        void load();
      }
    });
    observer.observe(box);
    return () => {
      closed = true;
      observer.disconnect();
      motion.removeEventListener("change", onMotion);
      surface.removeEventListener("webglcontextlost", lost);
      surface.removeEventListener("wheel", wheel);
      scene.current?.dispose();
      scene.current = null;
    };
  }, [attempt, showTime, seek, allowDataSaver]);

  function togglePlayback() {
    const clock = playback.current;
    if (clock.time >= DURATION) {
      clock.time = 0;
      showTime(0);
    }
    clock.playing = !clock.playing;
    setMode(clock.playing ? "playing" : "paused");
    scene.current?.invalidate();
  }

  function replay() {
    playback.current.time = 0;
    playback.current.playing = true;
    showTime(0);
    setMode("playing");
    scene.current?.invalidate();
  }

  function handleKey(event: KeyboardEvent<HTMLCanvasElement>) {
    if (view !== "live" || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const percent = (playback.current.time / DURATION) * 100;
    switch (event.key) {
      case "ArrowLeft":
        turn(-TURN_STEP);
        break;
      case "ArrowRight":
        turn(TURN_STEP);
        break;
      case "ArrowUp":
        seek(percent + 5);
        break;
      case "ArrowDown":
        seek(percent - 5);
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  function turn(delta: number) {
    playback.current.angle += delta;
    scene.current?.invalidate();
  }

  function startDrag(event: PointerEvent<HTMLCanvasElement>) {
    if (view !== "live" || !event.isPrimary || event.button !== 0) return;
    event.currentTarget.focus({ preventScroll: true });
    drag.current = { id: event.pointerId, x: event.clientX, angle: playback.current.angle };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function dragTo(event: PointerEvent<HTMLCanvasElement>) {
    const start = drag.current;
    if (!start || event.pointerId !== start.id) return;
    const fraction = (event.clientX - start.x) / event.currentTarget.clientWidth;
    playback.current.angle = start.angle + fraction * Math.PI * 2;
    scene.current?.invalidate();
  }

  function endDrag(event: PointerEvent<HTMLCanvasElement>) {
    if (drag.current?.id === event.pointerId) drag.current = null;
  }

  return (
    <figure className="nest-study" data-view={view}>
      <style href="lab-nest" precedence="medium">
        {STYLES}
      </style>
      <div className="nest-stage" ref={stage}>
        <img
          src={poster}
          width={720}
          height={720}
          alt={view === "live" ? "" : text.label}
          draggable={false}
        />
        <canvas
          key={attempt}
          ref={canvas}
          aria-label={text.label}
          aria-describedby={view === "live" ? "nest-help" : undefined}
          aria-hidden={view !== "live"}
          tabIndex={view === "live" ? 0 : -1}
          onKeyDown={handleKey}
          onPointerDown={startDrag}
          onPointerMove={dragTo}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onLostPointerCapture={endDrag}
        />
      </div>
      <figcaption>
        {view === "still" ? (
          <div className="nest-toolbar">
            <p className="nest-hint">{text.fallback}</p>
            <button
              type="button"
              onClick={() => {
                setView("pending");
                setAttempt((value) => value + 1);
              }}
            >
              {text.run}
            </button>
          </div>
        ) : (
          <fieldset className="nest-controls" disabled={view !== "live"}>
            <legend className="sr-only">{text.controls}</legend>
            <label className="nest-scrub">
              <span>{text.progress}</span>
              <input
                ref={range}
                type="range"
                min="0"
                max="100"
                step="1"
                defaultValue="0"
                onChange={(event) => seek(event.currentTarget.valueAsNumber)}
              />
              <span ref={readout} aria-hidden="true">
                0%
              </span>
            </label>
            <div className="nest-toolbar">
              <button className="nest-play" type="button" onClick={togglePlayback}>
                {mode === "playing" ? text.pause : mode === "ended" ? text.replay : text.play}
              </button>
              {mode !== "ended" && (
                <button type="button" onClick={replay}>
                  {text.replay}
                </button>
              )}
              <div className="nest-turn">
                <button type="button" onClick={() => turn(-TURN_STEP)}>
                  {text.turnLeft}
                </button>
                <button type="button" onClick={() => turn(TURN_STEP)}>
                  {text.turnRight}
                </button>
              </div>
            </div>
            <p className="nest-hint" id="nest-help">
              {text.drag}
            </p>
          </fieldset>
        )}
      </figcaption>
    </figure>
  );
}

const STYLES = `
.nest-study {
  width: min(calc(100% - 3rem), 720px, 76svh);
  margin: 0 auto;
}
.nest-stage {
  position: relative;
  overflow: hidden;
  isolation: isolate;
  aspect-ratio: 1;
  background: #b6a184;
  border-radius: var(--r-card);
}
.nest-stage img, .nest-stage canvas {
  display: block;
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.nest-stage img { object-fit: cover; pointer-events: none; }
.nest-stage canvas { visibility: hidden; }
.nest-study[data-view="live"] canvas {
  visibility: visible;
  touch-action: pan-y pinch-zoom;
  cursor: grab;
}
.nest-study[data-view="live"] canvas:active { cursor: grabbing; }
.nest-study figcaption { padding-block-start: .4rem; }
.nest-controls {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
.nest-stage canvas:focus-visible { outline: 2px solid var(--accent); outline-offset: -4px; }
.nest-scrub {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) 4ch;
  align-items: center;
  gap: clamp(.6rem, 2vw, 1rem);
  color: var(--fg-secondary);
  font: .75rem/1.5 var(--font-stack-mono);
  font-variant-numeric: tabular-nums;
}
.nest-scrub span:last-child { text-align: end; }
.nest-scrub input {
  width: 100%;
  min-width: 0;
  height: 44px;
  margin: 0;
  appearance: none;
  background: transparent;
  cursor: pointer;
}
.nest-scrub input::-webkit-slider-runnable-track {
  height: 3px;
  border-radius: 2px;
  background: linear-gradient(to right, var(--fg-secondary) var(--nest-progress, 0%), var(--line) var(--nest-progress, 0%));
}
.nest-scrub input::-webkit-slider-thumb {
  appearance: none;
  width: 14px;
  height: 14px;
  margin-top: -5.5px;
  border: 2px solid var(--bg);
  border-radius: 50%;
  background: var(--fg);
}
.nest-scrub input::-moz-range-track { height: 3px; border-radius: 2px; background: var(--line); }
.nest-scrub input::-moz-range-progress { height: 3px; background: var(--fg-secondary); }
.nest-scrub input::-moz-range-thumb { width: 10px; height: 10px; border: 2px solid var(--bg); border-radius: 50%; background: var(--fg); }
@media (forced-colors: active) {
  .nest-scrub input { appearance: auto; }
}
.nest-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: .25rem .75rem;
}
.nest-toolbar button {
  min-height: 44px;
  padding: .4rem .9rem;
  border: 1px solid var(--line);
  border-radius: var(--r-chip);
  color: var(--fg);
  background: transparent;
  font-size: .8125rem;
  cursor: pointer;
}
.nest-toolbar button:hover:enabled, .nest-toolbar button:focus-visible {
  border-color: var(--fg-secondary);
  background: var(--surface);
}
.nest-turn { display: flex; flex-wrap: wrap; gap: .4rem; }
.nest-hint { margin: .65rem 0 0; color: var(--fg-tertiary); font-size: .8125rem; line-height: 1.55; }
.nest-study[data-view="pending"] .nest-controls { visibility: hidden; }
@media (max-width: 580px) {
  .nest-study { width: calc(100% - 3rem); }
}
`;
