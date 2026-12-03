"use client";

import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import photoParallax from "img-auto-parallax-cdn/package.json";
import type { StudyText } from "./LabStudy";
import { PhotoDepthSlices } from "./PhotoDepthSlices";
import { PortraitParallax } from "./PortraitParallax";

type Status = "loading" | "live" | "static" | "reduced";
type View = "photo" | "still" | "depth";
type Scene = "temple" | "portrait" | "layers";
const scenes = [
  ["temple", "templeScene"],
  ["portrait", "portraitScene"],
  ["layers", "slicesView"],
] as const;
const views = [
  ["photo", "photoView"],
  ["still", "stillView"],
  ["depth", "depthView"],
] as const;
type PhotoElement = HTMLElement & { setPointer(x: number | null, y?: number): void };
const rendererUrl = `/lab-assets/photo-parallax/${photoParallax.version}/define.mjs`;

export function PhotoParallaxDemo({
  text,
  photo,
  depth,
  bench,
  benchDepth,
  portrait,
  portraitDepth,
  portraitMovie,
}: {
  text: StudyText;
  photo: string;
  depth: string;
  bench: string;
  benchDepth: string;
  portrait: string;
  portraitDepth: string;
  portraitMovie: string;
}) {
  const scene = useSearch({
    from: "/$locale/lab/$slug",
    select: ({ scene }): Scene => (scene === "portrait" || scene === "layers" ? scene : "temple"),
  });
  const navigate = useNavigate({ from: "/$locale/lab/$slug" });
  const [view, setView] = useState<View>("photo");
  function chooseScene(next: Scene) {
    if (next === scene) return;
    void navigate({
      search: (previous) => {
        const query = { ...previous };
        if (next === "temple") delete query.scene;
        else query.scene = next;
        return query;
      },
      hash: true,
      replace: true,
      resetScroll: false,
      hashScrollIntoView: false,
    });
  }
  return (
    <figure id="photo-demo" className="photo-parallax">
      <style href="lab-photo-parallax" precedence="medium">
        {STYLES}
      </style>
      <div className="pp-controls">
        <div className="pp-control">
          <span id="pp-scene-label" className="pp-label">
            {text.sceneLabel}
          </span>
          <div className="pp-views" role="group" aria-labelledby="pp-scene-label">
            {scenes.map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={scene === id}
                onClick={() => chooseScene(id)}
              >
                {text[label]}
              </button>
            ))}
          </div>
        </div>
        {scene !== "layers" && (
          <div className="pp-control">
            <span id="pp-view-label" className="pp-label">
              {text.viewLabel}
            </span>
            <div className="pp-views" role="group" aria-labelledby="pp-view-label">
              {views.map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={view === id}
                  onClick={() => setView(id)}
                >
                  {text[label]}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      {scene === "portrait" ? (
        <PortraitParallax
          text={text}
          photo={portrait}
          depth={portraitDepth}
          movie={portraitMovie}
          view={view}
          rendererUrl={rendererUrl}
        />
      ) : scene === "layers" ? (
        <>
          <PhotoDepthSlices photo={bench} depth={benchDepth} text={text} />
          <figcaption>
            <p className="pp-hint">{text.slicesHint}</p>
            <a
              className="pp-credit"
              href="https://unsplash.com/photos/C-hQpSiUiWk"
              target="_blank"
              rel="noreferrer"
            >
              {text.benchCredit}
            </a>
          </figcaption>
        </>
      ) : (
        <TemplePhoto text={text} photo={photo} depth={depth} view={view} />
      )}
    </figure>
  );
}

function TemplePhoto({
  text,
  photo,
  depth,
  view,
}: {
  text: StudyText;
  photo: string;
  depth: string;
  view: View;
}) {
  const mount = useRef<HTMLDivElement>(null);
  const element = useRef<PhotoElement | null>(null);
  const interactive = view === "photo" || view === "depth";
  const [status, setStatus] = useState<Status>("loading");
  const [angle, setAngle] = useState(0);

  useEffect(() => {
    const host = mount.current;
    if (!host || !interactive) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let revision = 0;
    function clear() {
      revision++;
      element.current?.remove();
      element.current = null;
    }
    async function update() {
      clear();
      const current = revision;
      setAngle(0);
      if (motion.matches) {
        setStatus("reduced");
        return;
      }
      setStatus("loading");
      try {
        await import(/* @vite-ignore */ rendererUrl);
        if (current !== revision) return;
        const img = document.createElement("img-auto-parallax") as PhotoElement;
        img.setAttribute("src-depth", depth);
        img.setAttribute("src", photo);
        img.setAttribute("alt", "");
        // Same settings as the official photo gallery; strength, focus-depth and
        // the desktop/phone trigger come from the component's own defaults.
        img.setAttribute("idle", "sway");
        img.setAttribute("smoothing", "300");
        img.setAttribute("focus-blur", "0.4");
        img.setAttribute("focus-blur-on", "hover");
        img.setAttribute("view", host!.dataset.view ?? "image");
        img.addEventListener("parallax-ready", () => {
          if (current === revision) setStatus("live");
        });
        img.addEventListener("parallax-error", () => {
          if (current === revision) setStatus("static");
        });
        element.current = img;
        host!.appendChild(img);
      } catch {
        if (current === revision) setStatus("static");
      }
    }
    void update();
    const preferenceChanged = () => void update();
    motion.addEventListener("change", preferenceChanged);
    return () => {
      motion.removeEventListener("change", preferenceChanged);
      clear();
    };
  }, [interactive, photo, depth]);

  useEffect(() => {
    element.current?.setAttribute("view", view === "depth" ? "depth" : "image");
  }, [view]);

  const hint =
    view === "still"
      ? text.stillHint
      : view === "depth"
        ? text.depthHint
        : {
            loading: text.loading,
            live: text.liveHint,
            static: text.staticHint,
            reduced: text.reducedHint,
          }[status];

  return (
    <>
      <div className="pp-stage">
        <img
          src={view === "depth" ? depth : photo}
          alt={view === "depth" ? text.depthAlt : text.photoAlt}
          width={1600}
          height={1067}
        />
        <div
          className="pp-overlay"
          ref={mount}
          data-view={view === "depth" ? "depth" : "image"}
          data-live={interactive && status === "live"}
          aria-hidden="true"
          onPointerEnter={() => {
            element.current?.setPointer(null);
            setAngle(0);
          }}
        />
      </div>
      <figcaption>
        <p className="pp-hint" aria-live="polite">
          {hint}
        </p>
        {interactive && status === "live" && (
          <label className="pp-angle">
            {text.viewpoint}
            <input
              type="range"
              min="-100"
              max="100"
              step="5"
              value={angle}
              onChange={(event) => {
                const position = event.currentTarget.valueAsNumber;
                setAngle(position);
                element.current?.setPointer(position / 100, 0);
              }}
            />
          </label>
        )}
        <a
          className="pp-credit"
          href="https://unsplash.com/photos/NYyCqdBOKwc"
          target="_blank"
          rel="noreferrer"
        >
          {text.photoCredit}
        </a>
      </figcaption>
    </>
  );
}

const STYLES = `
.photo-parallax { width: min(calc(100% - 3rem), 810px); margin: 0 auto; scroll-margin-top: 6rem; }
.pp-controls { display:flex; align-items:flex-end; justify-content:space-between; flex-wrap:wrap; gap:.8rem 1.5rem; margin-bottom:1rem; }
.pp-control { display:grid; gap:.35rem; min-width:0; }
.pp-label { font-size:.8125rem; color:var(--fg-secondary); }
.pp-views { display: inline-flex; flex-wrap: wrap; padding: 3px; gap: 2px; background: var(--surface, var(--bg)); border: 1px solid var(--line); border-radius: 99px; }
.pp-views button { min-height: 44px; padding: .5rem 1.15rem; border-radius: inherit; font-size: .875rem; color: var(--fg-secondary); cursor: pointer; }
.pp-views button[aria-pressed="true"] { background: var(--fg); color: var(--bg); }
.pp-views button:hover:not([aria-pressed="true"]) { color: var(--fg); background: var(--line); }
.photo-parallax :focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
.pp-stage { overflow: hidden; position: relative; isolation: isolate; aspect-ratio: 1600 / 1067; background: var(--line); border-radius: 16px; }
.pp-stage > img, .pp-overlay, .pp-overlay img-auto-parallax { display: block; width: 100%; height: 100%; object-fit: contain; }
.pp-overlay { position: absolute; inset: 0; }
.pp-stage > img { object-fit: fill; }
.pp-overlay[data-live="false"] { opacity: 0; pointer-events: none; }
.pp-overlay:empty { pointer-events: none; }
.photo-parallax figcaption { padding: 1rem .125rem 0; display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .5rem 1.75rem; align-items: center; }
.pp-hint { color: var(--fg-secondary); font-size: .9375rem; line-height: 1.65; margin: 0; }
.pp-angle { display: flex; align-items: center; gap: .75rem; min-height: 44px; color: var(--fg-secondary); font-size: .85rem; }
.pp-angle input { appearance: none; width: 7rem; height: 44px; background: transparent; cursor: pointer; }
.pp-angle input::-webkit-slider-runnable-track { height: 4px; border-radius: 2px; background: var(--line); }
.pp-angle input::-moz-range-track { height: 4px; border-radius: 2px; background: var(--line); }
.pp-angle input::-webkit-slider-thumb { appearance: none; width: 16px; height: 16px; margin-top: -6px; border: 2px solid var(--bg); border-radius: 50%; background: var(--accent); }
.pp-angle input::-moz-range-thumb { box-sizing: border-box; width: 16px; height: 16px; border: 2px solid var(--bg); border-radius: 50%; background: var(--accent); }
@media (forced-colors: active) { .pp-angle input { appearance: auto; } }
.pp-credit { grid-column: 1 / -1; justify-self: start; padding-block: .55rem; color: var(--fg-tertiary); font-size: .8125rem; text-decoration: underline; text-underline-offset: .22em; text-decoration-color: var(--line); }
.pp-credit:hover { color: var(--accent); text-decoration-color: currentColor; }
@media (max-width: 620px) {
  .pp-views { display: flex; width: fit-content; max-width: 100%; border-radius: 15px; }
  .pp-views button { padding-inline: .7rem; border-radius: 12px; }
  .photo-parallax figcaption { grid-template-columns: 1fr; gap: .25rem; }
  .pp-angle { justify-self: start; }
  .pp-stage { border-radius: 10px; }
}
`;
