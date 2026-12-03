import { useEffect, useRef, useState } from "react";
import { useLocale } from "use-intl";
import type { CanvasLoop } from "@/lib/client/canvasLoop";
import { prefersSaveData } from "@/lib/client/three/guards";
import { plateCover } from "./cover";
import { inLanguage, type Plate } from "./catalog";
import type { Frame, Scene, Study, StudyInput } from "./types";

const scenes = import.meta.glob<{ default: Study }>("./scenes/[0-9][0-9][0-9].ts");
type State = "loading" | "live" | "still" | "unavailable";

export function Player({
  plate,
  title,
  description,
  allowDataSaver = false,
}: {
  plate: Plate;
  title: string;
  description: string;
  allowDataSaver?: boolean;
}) {
  const locale = useLocale(),
    zh = locale !== "en";
  const surface = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const readout = useRef<HTMLParagraphElement>(null);
  const controls = useRef<HTMLFieldSetElement>(null);
  const playing = useRef(true);
  const send = useRef<(e: StudyInput) => void>(() => {});
  const [state, setState] = useState<State>("loading");
  const [study, setStudy] = useState<Study>();
  const [paused, setPaused] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const poster = plateCover(plate.day);

  useEffect(() => {
    const canvas = surface.current,
      box = stage.current;
    if (!canvas || !box) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let dead = false;
    let instance: Scene | undefined;
    let loop: CanvasLoop | undefined;
    const dirty = { current: true };
    const signal = new AbortController();
    const opt = { signal: signal.signal };
    playing.current = !motion.matches;
    setPaused(motion.matches);
    setState("loading");
    setStudy(undefined);

    function stop() {
      send.current = () => {};
      signal.abort();
      loop?.dispose();
      if (!loop) instance?.dispose?.();
      instance = undefined;
    }
    function failed() {
      if (dead) return;
      dead = true;
      stop();
      setState("unavailable");
    }
    async function mount() {
      if (!canvas || !box) return;
      if (prefersSaveData() && !allowDataSaver && !attempt) {
        setState("still");
        return;
      }
      try {
        const load = scenes[`./scenes/${plate.day}.ts`];
        if (!load) throw new Error("Missing study");
        // The shared GSAP clock starts timers on import, so initialize it only in the browser.
        const [{ default: definition }, { mountCanvasLoop }] = await Promise.all([
          load(),
          import("@/lib/client/canvasLoop"),
        ]);
        if (dead) return;
        const scene = definition.create(canvas);
        instance = scene;
        setStudy(definition);
        let lastRead = -1,
          accumulated = 0;
        let manualFrame = false;
        const frame: Frame = {
          width: 1,
          height: 1,
          dpr: 1,
          time: 0,
          dt: 0,
          reduced: motion.matches,
        };
        const input = (event: StudyInput) => {
          if (dead) return;
          try {
            scene.input(event);
            dirty.current = true;
            manualFrame = true;
            lastRead = -1;
          } catch {
            failed();
          }
        };
        send.current = input;
        let pointer: number | null = null;
        let previous: { x: number; y: number } | undefined;
        function pointerEvent(e: PointerEvent, phase: "move" | "down" | "up" | "leave" | "cancel") {
          if (!canvas || !e.isPrimary || (pointer !== null && e.pointerId !== pointer)) return;
          if (phase === "down") {
            if (e.button !== 0) return;
            pointer = e.pointerId;
            canvas.focus({ preventScroll: true });
            canvas.setPointerCapture(e.pointerId);
          }
          const rect = canvas.getBoundingClientRect();
          const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
          const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / Math.max(1, rect.height)));
          const pressed = pointer !== null && phase !== "up" && phase !== "cancel";
          input({
            type: "pointer",
            phase,
            x,
            y,
            dx: previous ? x - previous.x : 0,
            dy: previous ? y - previous.y : 0,
            pressed,
          });
          previous = phase === "leave" || phase === "cancel" ? undefined : { x, y };
          if (phase === "up" || phase === "cancel") pointer = null;
        }
        canvas.addEventListener("pointerdown", (e) => pointerEvent(e, "down"), opt);
        canvas.addEventListener("pointermove", (e) => pointerEvent(e, "move"), opt);
        canvas.addEventListener("pointerup", (e) => pointerEvent(e, "up"), opt);
        canvas.addEventListener("pointercancel", (e) => pointerEvent(e, "cancel"), opt);
        canvas.addEventListener(
          "pointerleave",
          (e) => {
            if (pointer === null) pointerEvent(e, "leave");
          },
          opt,
        );
        canvas.addEventListener(
          "lostpointercapture",
          (e) => {
            if (pointer === e.pointerId) pointerEvent(e, "cancel");
          },
          opt,
        );
        canvas.addEventListener(
          "keydown",
          (e) => {
            if (e.key === "Escape") {
              canvas.blur();
              return;
            }
            if (e.altKey || e.metaKey || e.ctrlKey || !definition.keys?.includes(e.key)) return;
            e.preventDefault();
            input({ type: "key", key: e.key });
          },
          opt,
        );
        if (definition.wheel) {
          canvas.addEventListener(
            "focus",
            () => canvas.setAttribute("data-lenis-prevent-wheel", ""),
            opt,
          );
          canvas.addEventListener(
            "blur",
            () => canvas.removeAttribute("data-lenis-prevent-wheel"),
            opt,
          );
          canvas.addEventListener(
            "wheel",
            (e) => {
              if (e.ctrlKey || document.activeElement !== canvas) return;
              e.preventDefault();
              const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1;
              input({ type: "wheel", delta: e.deltaY * scale });
            },
            { ...opt, passive: false },
          );
        }
        canvas.addEventListener(
          "webglcontextlost",
          (e) => {
            e.preventDefault();
            failed();
          },
          opt,
        );
        motion.addEventListener(
          "change",
          () => {
            frame.reduced = motion.matches;
            playing.current = !motion.matches;
            setPaused(!playing.current);
            dirty.current = true;
          },
          opt,
        );
        let first = true;
        loop = mountCanvasLoop({
          canvas,
          box: () => box,
          dirty,
          resize(w, h, dpr) {
            frame.width = Math.max(w, 1);
            frame.height = Math.max(h, 1);
            frame.dpr = Math.min(dpr, 1.65, Math.sqrt(980000 / (frame.width * frame.height)));
            const width = Math.round(frame.width * frame.dpr),
              height = Math.round(frame.height * frame.dpr);
            if (canvas.width !== width || canvas.height !== height) {
              canvas.width = width;
              canvas.height = height;
            }
          },
          frame(_clock, deltaMs) {
            if (dead) return;
            if (!playing.current && !dirty.current) return;
            accumulated += Math.max(0, Math.min(65, deltaMs)) / 1000;
            if (!first && !dirty.current && accumulated < 1 / 30) return;
            frame.reduced = motion.matches && !playing.current;
            frame.paused = !playing.current;
            frame.dt = playing.current ? Math.min(0.065, accumulated) : manualFrame ? 1 / 30 : 0;
            manualFrame = false;
            accumulated = 0;
            frame.time += frame.dt;
            try {
              scene.draw(frame);
              if (first) {
                first = false;
                setState("live");
              }
              const now = performance.now();
              if (lastRead < 0 || now - lastRead > 150) {
                lastRead = now;
                const line = scene.readout?.();
                if (line && readout.current) {
                  const text = inLanguage(line, locale);
                  if (readout.current.textContent !== text) readout.current.textContent = text;
                }
                const ranges = scene.ranges?.();
                if (ranges && controls.current) {
                  for (const element of controls.current.querySelectorAll<HTMLInputElement>(
                    "input[type=range]",
                  )) {
                    const value = ranges[element.name];
                    if (
                      value === undefined ||
                      (document.activeElement === element && element.matches(":active"))
                    )
                      continue;
                    if (element.value !== String(value)) element.value = String(value);
                    const number = element.parentElement?.querySelector("output");
                    if (number) number.value = element.value;
                  }
                }
              }
              dirty.current = false;
            } catch {
              failed();
            }
          },
          release() {
            scene.dispose?.();
          },
        });
        loop.start();
      } catch {
        failed();
      }
    }
    const observer = new IntersectionObserver(
      (records) => {
        if (records.some((r) => r.isIntersecting)) {
          observer.disconnect();
          void mount();
        }
      },
      { rootMargin: "180px" },
    );
    observer.observe(box);
    return () => {
      dead = true;
      observer.disconnect();
      stop();
    };
  }, [plate.day, locale, attempt, allowDataSaver]);

  return (
    <figure className="cv-player">
      <div ref={stage} className="cv-stage" data-state={state}>
        {poster && (
          <img src={poster} alt={state === "live" ? "" : description} width="720" height="480" />
        )}
        <canvas
          key={attempt}
          ref={surface}
          aria-hidden={state !== "live"}
          tabIndex={state === "live" ? 0 : -1}
          aria-label={title}
          aria-describedby="cv-hint"
        />
      </div>
      <figcaption>
        <div className="cv-playbar">
          <p id="cv-hint">
            {state === "unavailable"
              ? zh
                ? "此浏览器当前显示作品静帧。"
                : "This browser is showing the still frame."
              : state === "still"
                ? zh
                  ? "节省流量模式已显示静帧，可手动运行作品。"
                  : "Data Saver is showing the still frame. You can run the sketch on demand."
                : study
                  ? inLanguage(study.hint, locale)
                  : null}
            {state === "live" && study?.wheel && (
              <span className="cv-wheel-note">
                {zh ? " 点击画布后可使用滚轮。" : " Click the canvas to use the wheel."}
              </span>
            )}
          </p>
          {state === "live" ? (
            <button
              className="cv-replay"
              type="button"
              onClick={() => {
                playing.current = !playing.current;
                setPaused(!playing.current);
              }}
            >
              {paused ? (zh ? "播放动画" : "Play motion") : zh ? "暂停动画" : "Pause motion"}
            </button>
          ) : (
            (state === "still" || state === "unavailable") && (
              <button className="cv-replay" type="button" onClick={() => setAttempt((v) => v + 1)}>
                {zh ? "运行互动" : "Run sketch"}
              </button>
            )
          )}
        </div>
        <noscript>
          <p>
            {zh
              ? "启用 JavaScript 可操作这件作品。"
              : "Enable JavaScript to interact with this sketch."}
          </p>
        </noscript>
        {state === "live" && study && (
          <fieldset ref={controls} className="cv-controls">
            <legend className="sr-only">{zh ? "作品控制" : "Sketch controls"}</legend>
            {study.controls.map((c) =>
              c.kind === "button" ? (
                <button
                  type="button"
                  key={c.id}
                  data-action={c.id}
                  onClick={() => send.current({ type: "control", id: c.id })}
                >
                  {inLanguage(c.label, locale)}
                </button>
              ) : (
                <label key={c.id}>
                  <span>{inLanguage(c.label, locale)}</span>
                  <output aria-hidden="true">{c.initial}</output>
                  <input
                    type="range"
                    name={c.id}
                    aria-label={inLanguage(c.label, locale)}
                    min={c.min}
                    max={c.max}
                    step={c.step}
                    defaultValue={c.initial}
                    onChange={(e) => {
                      const el = e.currentTarget;
                      const output = el.parentElement?.querySelector("output");
                      if (output) output.value = el.value;
                      send.current({ type: "control", id: c.id, value: el.valueAsNumber });
                    }}
                  />
                </label>
              ),
            )}
          </fieldset>
        )}
        <p ref={readout} className="cv-readout" />
      </figcaption>
    </figure>
  );
}
