import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocale } from "use-intl";
import { prefersSaveData } from "@/lib/client/three/guards";
import "./original-scene.css";

const channel = "fhfs-lab-scene";

type Mode = "poster" | "saving" | "loading" | "ready" | "alternate" | "failed";

type Props = {
  day: string;
  title: string;
  description: string;
  poster: string;
  children: ReactNode;
};

/** Each original owns its document, workers and event listeners. Keep the
 * alternate renderer unmounted while that document is in use. */
export function OriginalScene(props: Props) {
  const locale = useLocale() === "en" ? "en" : "zh";
  return <SceneDocument key={`${props.day}-${locale}`} {...props} locale={locale} />;
}

function SceneDocument({
  day,
  title,
  description,
  poster,
  children,
  locale,
}: Props & { locale: "en" | "zh" }) {
  const zh = locale === "zh";
  const [mode, setMode] = useState<Mode>("poster");
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [canFullscreen, setCanFullscreen] = useState(false);
  const [fullError, setFullError] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const motionButton = useRef<HTMLButtonElement>(null);
  const versionButton = useRef<HTMLButtonElement>(null);
  const activeWindow = useRef<Window | null>(null);
  const isOriginal = mode === "loading" || mode === "ready";
  const isAlternate = mode === "alternate" || mode === "failed";

  const configure = useCallback(() => {
    frame.current?.contentWindow?.postMessage(
      { channel, type: "configure", paused, visible },
      window.location.origin,
    );
  }, [paused, visible]);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    let intersects = false;
    const onVisibility = () => {
      setVisible(intersects && !document.hidden);
      if (intersects && !document.hidden) {
        setMode((current) =>
          current === "poster" ? (prefersSaveData() ? "saving" : "loading") : current,
        );
      }
    };
    const observer = new IntersectionObserver(([entry]) => {
      intersects = !!entry?.isIntersecting;
      onVisibility();
    });
    observer.observe(element);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const motionChange = () => setPaused(motion.matches);
    motionChange();
    setCanFullscreen(
      document.fullscreenEnabled && typeof host.current?.requestFullscreen === "function",
    );
    const onFullscreen = () => setFullscreen(document.fullscreenElement === host.current);
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("fullscreenchange", onFullscreen);
    motion.addEventListener("change", motionChange);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("fullscreenchange", onFullscreen);
      motion.removeEventListener("change", motionChange);
      activeWindow.current?.postMessage({ channel, type: "dispose" }, window.location.origin);
    };
  }, []);

  const switchMode = useCallback((next: Mode) => {
    if (next === "alternate" || next === "failed") {
      const wasFocused = document.activeElement === frame.current;
      activeWindow.current?.postMessage({ channel, type: "dispose" }, window.location.origin);
      activeWindow.current = null;
      if (document.fullscreenElement === host.current)
        void document.exitFullscreen().catch(() => {});
      if (wasFocused)
        requestAnimationFrame(() => versionButton.current?.focus({ preventScroll: true }));
    }
    setFullError(false);
    setMode(next);
  }, []);

  useEffect(() => {
    if (!isOriginal) return;
    function message(event: MessageEvent) {
      const sender = frame.current?.contentWindow;
      if (
        !sender ||
        event.source !== sender ||
        event.origin !== location.origin ||
        !event.data ||
        event.data.channel !== channel
      )
        return;
      switch (event.data.type) {
        case "ready":
          activeWindow.current = sender;
          setMode("ready");
          configure();
          break;
        case "error":
          switchMode("failed");
          break;
        case "escape":
          motionButton.current?.focus({ preventScroll: true });
          break;
      }
    }
    window.addEventListener("message", message);
    configure();
    return () => window.removeEventListener("message", message);
  }, [isOriginal, configure, switchMode]);

  useEffect(() => {
    if (mode !== "loading" || !visible) return;
    const timer = setTimeout(() => switchMode("failed"), 35_000);
    return () => clearTimeout(timer);
  }, [mode, visible, switchMode]);

  async function changeFullscreen() {
    try {
      if (document.fullscreenElement === host.current) await document.exitFullscreen();
      else await host.current?.requestFullscreen();
      setFullError(false);
    } catch {
      setFullError(true);
    }
  }

  const status =
    mode === "saving"
      ? zh
        ? "省流模式下显示静帧。"
        : "Data Saver is showing the still image."
      : mode === "failed"
        ? zh
          ? "原版未能运行，已切换到轻量版。"
          : "The original could not run. The lightweight version is shown."
        : mode === "loading"
          ? zh
            ? "正在载入原作…"
            : "Loading the original…"
          : null;

  return (
    <div className="cv-original" ref={host} data-mode={mode} data-day={day}>
      <div className="cv-original-surface" ref={stage}>
        {isAlternate ? (
          children
        ) : (
          <div className="cv-original-stage" data-state={mode}>
            <img src={poster} width="840" height="560" alt={mode === "ready" ? "" : description} />
            {isOriginal && (
              <iframe
                ref={frame}
                className="cv-original-frame"
                title={title}
                src={`/lab-scenes/${day}/?embed=1&lang=${locale}`}
                allow="autoplay; fullscreen"
                allowFullScreen
                aria-hidden={mode !== "ready"}
                inert={mode !== "ready"}
                onLoad={() => {
                  activeWindow.current = frame.current?.contentWindow ?? null;
                  configure();
                }}
                onError={() => switchMode("failed")}
              />
            )}
          </div>
        )}
      </div>
      <div className="cv-original-bar">
        <div role="status" className="cv-original-status">
          {fullError
            ? zh
              ? "浏览器无法进入全屏。"
              : "Fullscreen is unavailable in this browser."
            : status}
        </div>
        {mode !== "poster" && (
          <div
            role="group"
            aria-label={zh ? "作品播放设置" : "Sketch playback"}
            className="cv-original-actions"
          >
            {mode === "ready" && (
              <>
                <button type="button" ref={motionButton} onClick={() => setPaused((p) => !p)}>
                  {paused ? (zh ? "播放动画" : "Play motion") : zh ? "暂停动画" : "Pause motion"}
                </button>
                {canFullscreen && (
                  <button type="button" onClick={changeFullscreen}>
                    {fullscreen
                      ? zh
                        ? "退出全屏"
                        : "Exit fullscreen"
                      : zh
                        ? "全屏"
                        : "Fullscreen"}
                  </button>
                )}
              </>
            )}
            {mode === "saving" && (
              <button type="button" onClick={() => switchMode("loading")}>
                {zh ? "运行原作" : "Run the original"}
              </button>
            )}
            <button
              type="button"
              ref={versionButton}
              onClick={() => switchMode(isAlternate ? "loading" : "alternate")}
            >
              {isAlternate
                ? mode === "failed"
                  ? zh
                    ? "重试原版"
                    : "Retry original"
                  : zh
                    ? "返回原版"
                    : "Return to original"
                : zh
                  ? "切换到轻量版"
                  : "Use lightweight version"}
            </button>
          </div>
        )}
      </div>
      <p className="cv-original-status cv-original-no-js">
        {zh
          ? "启用 JavaScript 可操作这件作品。"
          : "Enable JavaScript to interact with this sketch."}
      </p>
    </div>
  );
}
