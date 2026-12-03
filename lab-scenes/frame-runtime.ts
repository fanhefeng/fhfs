import { installFrameClock, workerChannel } from "./frame-clock";

const protocol = "fhfs-lab-scene";
const embedded =
  window.parent !== window && new URLSearchParams(location.search).get("embed") === "1";
if (embedded) install();

function install() {
  const origin = location.origin;
  const day = location.pathname.split("/").find((part) => /^\d{3}$/.test(part));
  const nativeFrame = window.requestAnimationFrame.bind(window);
  const nativeCancel = window.cancelAnimationFrame.bind(window);
  const later = window.setTimeout.bind(window);
  const cancelLater = window.clearTimeout.bind(window);
  const clock = installFrameClock();
  const workers = new Set<Worker>();
  const contexts = new Set<WebGLRenderingContext | WebGL2RenderingContext>();
  const audio = new Map<AudioContext, boolean>();
  const listeners = new AbortController();
  const listen = { signal: listeners.signal };
  const query = "(prefers-reduced-motion: reduce)";
  const nativeMatch = window.matchMedia.bind(window);
  const originalPreference = nativeMatch(query);
  const preference = nativeMatch(query);
  let configured = false;
  let paused = originalPreference.matches;
  let hostVisible = true;
  let cachedPage = false;
  let ready = false;
  let failed = false;
  let recovering = false;
  let disposed = false;
  let blocked = false;
  let manualFrame = 0;
  let firstFrame = 0;
  let recoveryTimer = 0;
  let stableTimer = 0;

  const isVisible = () => hostVisible && !document.hidden && !cachedPage;
  const wantsReduced = () => originalPreference.matches && (!configured || paused);
  // Keep the OS setting until the visitor explicitly plays in the enclosing page.
  Object.defineProperty(preference, "matches", { configurable: true, get: wantsReduced });
  window.matchMedia = (value) => (value === query ? preference : nativeMatch(value));
  const notify = (type: "ready" | "error" | "escape") =>
    window.parent.postMessage({ channel: protocol, type, day }, origin);

  const AudioClass = window.AudioContext;
  if (AudioClass && day === "014") {
    window.AudioContext = class extends AudioClass {
      constructor(options?: AudioContextOptions) {
        super(options);
        audio.set(this, this.state === "running");
        if (paused || !isVisible()) void super.suspend().catch(() => {});
      }
      override resume() {
        audio.set(this, true);
        if (paused || !isVisible() || disposed) return Promise.resolve();
        return super.resume();
      }
      override suspend() {
        audio.set(this, false);
        return super.suspend();
      }
      override close() {
        audio.delete(this);
        return super.close();
      }
    };
  }
  function sync() {
    const next = !isVisible() || (ready && paused) || recovering || failed || disposed;
    if (next === blocked) return;
    blocked = next;
    clock.pause(blocked);
    for (const worker of workers)
      worker.postMessage({ channel: workerChannel, type: "pause", paused: blocked });
    if (AudioClass)
      for (const [context, playing] of audio) {
        if (context.state === "closed") continue;
        if (blocked) {
          if (context.state === "running") audio.set(context, true);
          void AudioClass.prototype.suspend.call(context).catch(() => {});
        } else if (playing) void AudioClass.prototype.resume.call(context).catch(() => {});
      }
    for (const animation of document.getAnimations()) {
      if (blocked && animation.playState === "running") {
        pausedAnimations.add(animation);
        animation.pause();
      }
    }
    if (!blocked) {
      for (const animation of pausedAnimations) {
        if (animation.playState === "paused") animation.play();
      }
      pausedAnimations.clear();
    }
  }
  const pausedAnimations = new Set<Animation>();
  function fail() {
    if (failed || disposed || recovering) return;
    failed = true;
    sync();
    notify("error");
  }
  // Many original drivers release their renderer on loss (including OffscreenCanvas).
  // A fresh document recreates the canvas, driver and worker. Bound retries to one per incident.
  function recover(type: string) {
    if (disposed || failed) return;
    if (type === "webglcontextrestored" && !recovering) return;
    if (!recovering && history.state?.fhfsSceneRecovery) {
      fail();
      return;
    }
    recovering = true;
    sync();
    cancelLater(recoveryTimer);
    recoveryTimer = later(
      () => {
        history.replaceState({ ...history.state, fhfsSceneRecovery: true }, "");
        location.reload();
      },
      type === "webglcontextrestored" ? 0 : 320,
    );
  }

  const NativeWorker = window.Worker;
  if (NativeWorker) {
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        const source = new URL(url, document.baseURI);
        // Worker modules can register callbacks during module evaluation, before their init message.
        // A fragment identifies the embedded realm without changing the asset request or cache key.
        source.hash = "fhfs-embedded-scene";
        super(source, options);
        workers.add(this);
        this.addEventListener(
          "message",
          (event) => {
            if (event.data?.channel !== workerChannel) return;
            event.stopImmediatePropagation();
            if (
              event.data.type === "webglcontextlost" ||
              event.data.type === "webglcontextrestored"
            )
              recover(event.data.type);
          },
          true,
        );
        // Always precedes the caller's init/transfer message, including on cold startup.
        this.postMessage({ channel: workerChannel, type: "pause", paused: blocked });
      }
      override terminate() {
        workers.delete(this);
        super.terminate();
      }
    };
  }
  const canvases = HTMLCanvasElement.prototype;
  const nativeContext = canvases.getContext;
  Object.defineProperty(canvases, "getContext", {
    configurable: true,
    writable: true,
    value(this: HTMLCanvasElement, name: string, ...options: unknown[]) {
      const context = Reflect.apply(nativeContext, this, [name, ...options]);
      if (context && (name === "webgl" || name === "webgl2" || name === "experimental-webgl"))
        contexts.add(context);
      return context;
    },
  });
  for (const type of ["webglcontextlost", "webglcontextrestored"]) {
    document.addEventListener(
      type,
      (event) => {
        if (type === "webglcontextlost") event.preventDefault();
        recover(type);
      },
      { ...listen, capture: true },
    );
  }

  function report() {
    if (disposed || failed || recovering) return;
    const root = document.querySelector("[data-cv]");
    if (root?.hasAttribute("data-cv-still")) {
      fail();
      return;
    }
    if (ready || firstFrame || !root?.hasAttribute("data-cv-live")) return;
    firstFrame = nativeFrame(() => {
      firstFrame = 0;
      if (disposed || failed || recovering || !root.hasAttribute("data-cv-live")) return;
      ready = true;
      sync();
      notify("ready");
      if (history.state?.fhfsSceneRecovery)
        stableTimer = later(() => {
          if (!recovering && !failed && !disposed)
            history.replaceState({ ...history.state, fhfsSceneRecovery: false }, "");
        }, 15000);
    });
  }
  const observer = new MutationObserver(report);
  observer.observe(document.documentElement, {
    subtree: true,
    attributes: true,
    attributeFilter: ["data-cv-still", "data-cv-live"],
  });
  report();
  function step() {
    if (
      !ready ||
      !blocked ||
      !paused ||
      !isVisible() ||
      failed ||
      recovering ||
      disposed ||
      manualFrame
    )
      return;
    manualFrame = nativeFrame(() => {
      manualFrame = 0;
      if (!blocked || !isVisible() || disposed || failed || recovering) return;
      clock.step();
      for (const worker of workers) worker.postMessage({ channel: workerChannel, type: "step" });
    });
  }
  for (const type of [
    "pointerdown",
    "pointermove",
    "pointerup",
    "keydown",
    "click",
    "input",
    "change",
    "wheel",
  ]) {
    document.addEventListener(type, step, { ...listen, passive: true, capture: true });
  }
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      notify("escape");
    },
    { ...listen, capture: true },
  );

  function dispose() {
    if (disposed) return;
    disposed = true;
    sync();
    listeners.abort();
    observer.disconnect();
    nativeCancel(firstFrame);
    nativeCancel(manualFrame);
    cancelLater(recoveryTimer);
    cancelLater(stableTimer);
    clock.dispose();
    for (const worker of workers) worker.terminate();
    for (const context of audio.keys()) void context.close().catch(() => {});
    for (const gl of contexts) gl.getExtension("WEBGL_lose_context")?.loseContext();
    contexts.clear();
  }
  window.addEventListener(
    "message",
    (event) => {
      const data = event.data;
      if (event.origin !== origin || event.source !== window.parent || data?.channel !== protocol)
        return;
      if (data.type === "dispose") {
        dispose();
        return;
      }
      if (
        data.type !== "configure" ||
        typeof data.paused !== "boolean" ||
        typeof data.visible !== "boolean"
      )
        return;
      const previous = wantsReduced();
      configured = true;
      paused = data.paused;
      hostVisible = data.visible;
      if (wantsReduced() !== previous) preference.dispatchEvent(new Event("change"));
      sync();
    },
    listen,
  );
  document.addEventListener("visibilitychange", sync, listen);
  window.addEventListener(
    "pagehide",
    (e) => {
      if (!e.persisted) dispose();
      else {
        cachedPage = true;
        sync();
      }
    },
    listen,
  );
  window.addEventListener(
    "pageshow",
    () => {
      cachedPage = false;
      sync();
    },
    listen,
  );
  window.addEventListener(
    "error",
    (e: Event) => {
      if (e instanceof ErrorEvent || e.target instanceof HTMLScriptElement) fail();
    },
    { ...listen, capture: true },
  );
  window.addEventListener("unhandledrejection", fail, listen);
  sync();
}
