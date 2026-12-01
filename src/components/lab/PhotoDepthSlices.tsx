"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { StudyText } from "./LabStudy";
import { cutDepthSlices, releaseDepthSlices, type Slice } from "./cutDepthSlices";

// The layer transforms and opening curve follow Anthony Fu's LayerStack.vue.
// The upstream MIT copyright and permission notice is in cutDepthSlices.ts.
const labels = [
  "slicesForeground",
  "slicesNear",
  "slicesMiddle",
  "slicesFar",
  "slicesBackground",
] as const;
const clamp = (coordinate: number) => Math.max(-1, Math.min(1, coordinate));

export function PhotoDepthSlices({
  photo,
  depth,
  text,
}: {
  photo: string;
  depth: string;
  text: StudyText;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const delay = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [slices, setSlices] = useState<Slice[]>([]);
  const [failed, setFailed] = useState(false);
  const [expand, setExpand] = useState(0);
  const [fill, setFill] = useState(true);
  const [pinned, setPinned] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const active = hover ?? pinned;

  function stopOpening() {
    clearTimeout(delay.current);
    cancelAnimationFrame(frame.current);
  }

  useEffect(() => {
    const controller = new AbortController();
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let layers: Slice[] = [];
    setFailed(false);
    setExpand(0);
    setSlices([]);
    function onPreference() {
      if (preference.matches) {
        stopOpening();
        setExpand(1);
      }
    }
    function open() {
      const start = performance.now();
      function tick(now: number) {
        const elapsed = Math.min(1, (now - start) / 1400);
        setExpand(1 - (1 - elapsed) ** 3);
        if (elapsed < 1) frame.current = requestAnimationFrame(tick);
      }
      frame.current = requestAnimationFrame(tick);
    }
    preference.addEventListener("change", onPreference);
    void cutDepthSlices(photo, depth, controller.signal).then(
      (result) => {
        if (controller.signal.aborted) {
          releaseDepthSlices(result);
          return;
        }
        layers = result;
        setSlices(result);
        if (preference.matches) setExpand(1);
        else delay.current = setTimeout(open, 400);
      },
      () => {
        if (!controller.signal.aborted) setFailed(true);
      },
    );
    return () => {
      controller.abort();
      stopOpening();
      preference.removeEventListener("change", onPreference);
      releaseDepthSlices(layers);
    };
  }, [photo, depth]);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = true;
    const observer = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
    });
    observer.observe(el);
    function steer(event: PointerEvent) {
      if (!visible || motion.matches || event.pointerType === "touch") return;
      const box = el!.getBoundingClientRect();
      el!.style.setProperty(
        "--ds-x",
        String(clamp((event.clientX - box.left - box.width / 2) / (window.innerWidth / 2))),
      );
      el!.style.setProperty(
        "--ds-y",
        String(clamp((event.clientY - box.top - box.height / 2) / (window.innerHeight / 2))),
      );
    }
    function rest() {
      el!.style.removeProperty("--ds-x");
      el!.style.removeProperty("--ds-y");
    }
    function leave(event: PointerEvent) {
      if (!event.relatedTarget) rest();
    }
    window.addEventListener("pointermove", steer, { passive: true });
    document.addEventListener("pointerout", leave);
    motion.addEventListener("change", rest);
    return () => {
      observer.disconnect();
      window.removeEventListener("pointermove", steer);
      document.removeEventListener("pointerout", leave);
      motion.removeEventListener("change", rest);
    };
  }, []);

  return (
    <div className="depth-slices">
      <style href="lab-depth-slices" precedence="medium">
        {STYLES}
      </style>
      <div className="ds-scene" ref={stage} role="img" aria-label={text.slicesAlt}>
        <div className="ds-stage" style={{ "--ds-spread": expand } as CSSProperties}>
          {!slices.length && (
            <img className="ds-original" src={photo} alt="" width={1600} height={1067} />
          )}
          {slices.map((layer, index) => (
            <div
              key={layer.url}
              className="ds-slice"
              data-outlined={expand > 0.02}
              style={
                {
                  "--ds-z": (2 - index) * 19,
                  zIndex: labels.length - index,
                  opacity: active === null || active === index ? 1 : 0.12,
                } as CSSProperties
              }
            >
              <img src={fill ? layer.filled : layer.url} alt="" draggable={false} />
              <span style={{ opacity: Math.min(1, expand * 1.6) }}>{text[labels[index]!]}</span>
            </div>
          ))}
        </div>
      </div>
      {failed ? (
        <p className="ds-error" role="status">
          {text.slicesUnavailable}
        </p>
      ) : (
        <fieldset className="ds-controls" disabled={!slices.length}>
          <legend className="sr-only">{text.slicesAlt}</legend>
          <div className="ds-options">
            <label className="ds-expand">
              {text.slicesExpand}
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(expand * 100)}
                onPointerDown={stopOpening}
                onKeyDown={stopOpening}
                onChange={(event) => {
                  stopOpening();
                  setExpand(event.currentTarget.valueAsNumber / 100);
                }}
              />
              <span aria-hidden="true">{Math.round(expand * 100)}%</span>
            </label>
            <label className="ds-fill">
              <input
                type="checkbox"
                checked={fill}
                onChange={(event) => setFill(event.currentTarget.checked)}
              />
              {text.slicesFill}
            </label>
          </div>
          <div className="ds-layers" onPointerLeave={() => setHover(null)}>
            {labels.map((key, index) => (
              <button
                key={key}
                type="button"
                aria-pressed={pinned === index}
                onClick={() => {
                  setHover(null);
                  setPinned((old) => (old === index ? null : index));
                }}
                onPointerEnter={(event) => {
                  if (event.pointerType !== "touch") setHover(index);
                }}
                onFocus={() => setHover(index)}
                onBlur={() => setHover(null)}
              >
                {text[key]}
              </button>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}

const STYLES = `
.ds-scene { container-type: inline-size; padding: 4% 0; user-select: none; overflow: clip; }
.ds-stage { width: 100%; aspect-ratio: 1600 / 1067; position: relative; perspective: 1600px; perspective-origin: 50% 40%; }
.ds-slice, .ds-original { position: absolute; inset: 0; width: 100%; height: 100%; border-radius: 6px; }
.ds-slice {
  transform: scale(calc(1 - .3 * var(--ds-spread))) rotateX(calc((10 - var(--ds-y, 0) * 18) * var(--ds-spread) * 1deg)) rotateY(calc((-42 + var(--ds-x, 0) * 24) * var(--ds-spread) * 1deg)) translateZ(calc(var(--ds-z) * var(--ds-spread) * 1cqw));
  transition: transform .35s cubic-bezier(.2,.7,.2,1), opacity .25s ease;
}
.ds-slice[data-outlined="true"] { outline: 1px solid var(--line); background: color-mix(in srgb, var(--surface) 35%, transparent); }
.ds-slice img { width: 100%; height: 100%; border-radius: inherit; display: block; }
.ds-slice > span { position: absolute; inset-block-start: 8px; inset-inline-start: 10px; background: rgb(0 0 0 / .67); color: white; padding: 2px 6px; border-radius: 4px; font: .7rem/1.4 var(--font-stack-mono); }
.ds-controls { border: 0; padding: 0; margin: .5rem 0 0; min-width: 0; display: grid; gap: .5rem; }
.ds-controls:disabled { opacity: .55; }
.ds-options, .ds-layers { display: flex; align-items: center; flex-wrap: wrap; gap: .5rem 1.5rem; }
.ds-options label { display: inline-flex; gap: .6rem; align-items: center; min-height: 44px; font-size: .875rem; color: var(--fg-secondary); }
.ds-expand span { font-variant-numeric: tabular-nums; min-width: 3.2ch; font-size: .78rem; }
.ds-expand input { width: clamp(5rem,17vw,9rem); height: 44px; appearance: none; background: transparent; cursor: pointer; }
.ds-expand input::-webkit-slider-runnable-track { height: 4px; border-radius: 2px; background: var(--line); }
.ds-expand input::-moz-range-track { height: 4px; border-radius: 2px; background: var(--line); }
.ds-expand input::-webkit-slider-thumb { width: 16px; height: 16px; margin-top: -6px; appearance: none; border: 2px solid var(--bg); border-radius: 50%; background: var(--accent); }
.ds-expand input::-moz-range-thumb { box-sizing: border-box; width: 16px; height: 16px; border: 2px solid var(--bg); border-radius: 50%; background: var(--accent); }
.ds-fill { cursor: pointer; }
.ds-fill input { appearance: none; width: 2rem; height: 1.125rem; border-radius: 99px; border: 1px solid var(--fg-tertiary); background: var(--surface); position: relative; cursor: pointer; }
.ds-fill input::after { content: ''; position: absolute; width: .75rem; height: .75rem; border-radius: 50%; inset-block-start: 2px; inset-inline-start: 2px; background: var(--fg-secondary); }
.ds-fill input:checked { background: var(--fg); border-color: var(--fg); }
.ds-fill input:checked::after { inset-inline-start: auto; inset-inline-end: 2px; background: var(--bg); }
.ds-layers { gap: .25rem; }
.ds-layers button { padding: .375rem .7rem; min-height: 44px; color: var(--fg-secondary); font-size: .8125rem; border-radius: .5rem; cursor: pointer; }
.ds-layers button:hover, .ds-layers button:focus-visible { color: var(--fg); background: var(--surface); }
.ds-layers button[aria-pressed="true"] { color: var(--bg); background: var(--fg); }
.ds-error { color: var(--fg-secondary); font-size: .875rem; }
@media (prefers-reduced-motion: reduce) { .ds-slice { transition: none; } }
@media (forced-colors: active) { .ds-fill input, .ds-expand input { appearance: auto; } .ds-fill input::after { content: none; } }
`;
