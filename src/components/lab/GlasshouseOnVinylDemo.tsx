"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { SceneGate } from "./SceneGate";
import type { createVinylScene } from "./glasshouse/scene";
import styles from "./glasshousePlayer.module.css";

const DURATION = 38;
type Props = { text: Record<string, string>; poster: string; score: string };
type Scene = ReturnType<typeof createVinylScene>;
const timestamp = (seconds: number) => `0:${Math.floor(seconds).toString().padStart(2, "0")}`;

function Still({ poster, label, note }: { poster: string; label: string; note?: string }) {
  return (
    <figure className={styles.player}>
      <div className={styles.stage}>
        <img src={poster} alt={label} width={1280} height={720} />
      </div>
      {note && <figcaption className={styles.note}>{note}</figcaption>}
    </figure>
  );
}

export function GlasshouseOnVinylDemo(props: Props) {
  const { poster, text } = props;
  return (
    <SceneGate
      hold={<Still poster={poster} label={text.label ?? ""} />}
      fallback={(reason) => (
        <Still
          poster={poster}
          label={text.label ?? ""}
          note={reason === "save-data" ? text.saveData : text.fallback}
        />
      )}
    >
      <Player {...props} />
    </SceneGate>
  );
}

function Player({ text, poster, score }: Props) {
  const player = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const readout = useRef<HTMLOutputElement>(null);
  const scene = useRef<Scene | null>(null);
  const clock = useRef(0);
  const wantsAudio = useRef(false);
  const [requested, setRequested] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(false);
  const [music, setMusic] = useState(false);
  const [loadScore, setLoadScore] = useState(false);
  const [scoreUrl, setScoreUrl] = useState<string>();
  const [soundError, setSoundError] = useState(false);
  const [canExpand, setCanExpand] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const draw = useCallback((seconds: number) => {
    clock.current = seconds;
    if (slider.current) {
      slider.current.value = String(seconds);
      slider.current.style.setProperty("--played", `${(100 * seconds) / DURATION}%`);
      slider.current.setAttribute("aria-valuetext", timestamp(seconds));
    }
    const value = timestamp(seconds);
    if (readout.current && readout.current.value !== value) readout.current.value = value;
    scene.current?.render(seconds);
  }, []);

  // Only an explicit Play gesture loads the scene, including with reduced motion enabled.
  useEffect(() => {
    const box = stage.current;
    if (!box || failed) return;
    let within = false;
    const visibility = () => setVisible(within && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      within = entry?.isIntersecting ?? false;
      visibility();
    });
    observer.observe(box);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const reduce = () => {
      if (motion.matches) setPlaying(false);
    };
    const fullscreen = () => setExpanded(document.fullscreenElement === player.current);
    setCanExpand(
      document.fullscreenEnabled && typeof player.current?.requestFullscreen === "function",
    );
    document.addEventListener("visibilitychange", visibility);
    document.addEventListener("fullscreenchange", fullscreen);
    motion.addEventListener("change", reduce);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      document.removeEventListener("fullscreenchange", fullscreen);
      motion.removeEventListener("change", reduce);
    };
  }, [failed]);

  useEffect(() => {
    const surface = canvas.current,
      box = stage.current;
    if (!requested || failed || !surface || !box) return;
    let closed = false;
    const resize = () => {
      scene.current?.resize(box.clientWidth, box.clientHeight);
      draw(clock.current);
    };
    const observer = new ResizeObserver(resize);
    const lost = (event: Event) => {
      event.preventDefault();
      setFailed(true);
    };
    surface.addEventListener("webglcontextlost", lost);
    async function mount() {
      try {
        const { createVinylScene } = await import("./glasshouse/scene");
        if (closed || !surface || !box) return;
        scene.current = createVinylScene(surface);
        resize();
        observer.observe(box);
        setReady(true);
      } catch {
        if (!closed) setFailed(true);
      }
    }
    void mount();
    return () => {
      closed = true;
      observer.disconnect();
      surface.removeEventListener("webglcontextlost", lost);
      scene.current?.dispose();
      scene.current = null;
    };
  }, [requested, failed, draw]);

  const running = ready && playing && visible && !failed;
  // A complete local media URL remains seekable on hosts that serve audio without byte ranges.
  useEffect(() => {
    if (!loadScore) return;
    const request = new AbortController();
    let localUrl: string | undefined;
    async function load() {
      try {
        const response = await fetch(score, { signal: request.signal });
        if (!response.ok) throw new Error(String(response.status));
        const blob = await response.blob();
        if (request.signal.aborted) return;
        localUrl = URL.createObjectURL(blob);
        setScoreUrl(localUrl);
      } catch {
        if (request.signal.aborted) return;
        setSoundError(true);
        setMusic(false);
        setLoadScore(false);
      }
    }
    void load();
    return () => {
      request.abort();
      if (localUrl) URL.revokeObjectURL(localUrl);
    };
  }, [score, loadScore]);

  // The native media element participates in the site's shared music controls.
  useEffect(() => {
    const track = audio.current;
    if (!track || !scoreUrl || !music || !running) return;
    let active = true;
    wantsAudio.current = true;
    const start = () => {
      track.currentTime = clock.current;
      void track.play().catch(() => {
        if (active) {
          setSoundError(true);
          setMusic(false);
        }
      });
    };
    if (track.readyState >= HTMLMediaElement.HAVE_METADATA) start();
    else {
      track.addEventListener("loadedmetadata", start, { once: true });
      track.load();
    }
    return () => {
      active = false;
      wantsAudio.current = false;
      track.removeEventListener("loadedmetadata", start);
      track.pause();
    };
  }, [scoreUrl, music, running]);

  useEffect(() => {
    if (!running) return;
    let previous = performance.now(),
      handle = 0;
    const step = (now: number) => {
      const track = audio.current;
      const seconds =
        music && track && !track.seeking && !track.paused && track.readyState >= 2
          ? track.currentTime
          : clock.current + (now - previous) / 1000;
      previous = now;
      draw(Math.min(DURATION, seconds));
      if (seconds >= DURATION) setPlaying(false);
      else handle = requestAnimationFrame(step);
    };
    handle = requestAnimationFrame(step);
    return () => cancelAnimationFrame(handle);
  }, [draw, music, running]);

  function seek(seconds: number) {
    setPlaying(false);
    draw(seconds);
  }
  function replay() {
    draw(0);
    if (wantsAudio.current && audio.current) audio.current.currentTime = 0;
    setPlaying(true);
  }
  function togglePlayback() {
    if (!requested) setRequested(true);
    if (clock.current >= DURATION) replay();
    else setPlaying(!playing);
  }
  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement === player.current) await document.exitFullscreen();
      else await player.current?.requestFullscreen();
    } catch {
      setCanExpand(false);
    }
  }
  if (failed) return <Still poster={poster} label={text.label ?? ""} note={text.fallback} />;
  return (
    <figure ref={player} className={styles.player}>
      <div className={styles.stage} ref={stage} role="img" aria-label={text.label}>
        <img src={poster} alt="" width={1280} height={720} draggable={false} />
        <canvas
          ref={canvas}
          aria-hidden="true"
          style={{ visibility: ready ? "visible" : "hidden" }}
        />
      </div>
      <figcaption className={styles.console}>
        <div className={styles.toolbar} role="group" aria-label={text.controls}>
          <button
            type="button"
            onClick={togglePlayback}
            disabled={requested && !ready}
            className={styles.primary}
          >
            {requested && !ready ? text.loading : playing ? text.pause : text.play}
          </button>
          <button type="button" onClick={replay} disabled={!ready}>
            {text.replay}
          </button>
          <button
            type="button"
            aria-pressed={music}
            disabled={!ready}
            onClick={() => {
              setSoundError(false);
              if (!music) setLoadScore(true);
              setMusic(!music);
            }}
          >
            {text.sound}
          </button>
          {canExpand && (
            <button type="button" aria-pressed={expanded} onClick={() => void toggleFullscreen()}>
              {expanded ? text.exitFullscreen : text.fullscreen}
            </button>
          )}
        </div>
        <div className={styles.timeline}>
          <input
            type="range"
            ref={slider}
            min={0}
            max={DURATION}
            step={0.1}
            defaultValue={0}
            disabled={!ready}
            aria-label={text.progress}
            aria-valuetext="0:00"
            onChange={(event) => seek(event.currentTarget.valueAsNumber)}
          />
          <span aria-hidden="true">
            <output ref={readout}>0:00</output> / 0:38
          </span>
        </div>
        {soundError && (
          <p className={styles.note} role="status">
            {text.audioError}
          </p>
        )}
      </figcaption>
      {/* oxlint-disable-next-line jsx-a11y/media-has-caption -- instrumental score controlled by the music toggle */}
      <audio
        ref={audio}
        src={scoreUrl}
        preload="none"
        onPause={(event) => {
          if (wantsAudio.current && event.currentTarget.paused && !event.currentTarget.ended)
            setMusic(false);
        }}
        onEnded={() => {
          draw(DURATION);
          setPlaying(false);
        }}
      />
    </figure>
  );
}
