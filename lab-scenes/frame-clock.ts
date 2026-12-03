// This clock is installed only in an embedded scene's isolated window and its workers.
// RAF timestamps, performance.now() and delayed cues advance on the same timeline.
type Timer = {
  callback: (...args: unknown[]) => unknown;
  args: unknown[];
  due: number;
  repeat: number | null;
  handle?: ReturnType<typeof globalThis.setTimeout>;
};
export const workerChannel = "fhfs-lab-worker-clock";

export function installFrameClock() {
  const realNow = performance.now.bind(performance);
  const later = globalThis.setTimeout.bind(globalThis);
  const cancelTimer = globalThis.clearTimeout.bind(globalThis);
  const frame =
    globalThis.requestAnimationFrame?.bind(globalThis) ??
    ((callback: FrameRequestCallback) => later(() => callback(realNow()), 16));
  const cancelFrame = globalThis.cancelAnimationFrame?.bind(globalThis) ?? cancelTimer;
  const frames = new Map<number, FrameRequestCallback>();
  const timers = new Map<number, Timer>();
  let sequence = 0;
  let scheduled = 0;
  let paused = false;
  let removed = false;
  let anchor = realNow();
  let elapsed = anchor;
  const now = () => elapsed + (paused ? 0 : realNow() - anchor);

  function paint() {
    scheduled = 0;
    if (paused || removed) return;
    flush();
  }
  function flush() {
    const current = now();
    // Callbacks may request another frame. Only run the batch that was pending at entry.
    const pendingFrames = Array.from(frames.keys());
    for (const id of pendingFrames) {
      const callback = frames.get(id);
      if (!callback) continue;
      frames.delete(id);
      try {
        callback(current);
      } catch (error) {
        later(() => {
          throw error;
        }, 0);
      }
    }
  }
  function request(callback: FrameRequestCallback) {
    const id = ++sequence;
    if (removed) return id;
    frames.set(id, callback);
    if (!paused && !scheduled) scheduled = frame(paint);
    return id;
  }
  function cancel(id: number) {
    frames.delete(id);
    if (!frames.size && scheduled) {
      cancelFrame(scheduled);
      scheduled = 0;
    }
  }
  function fire(id: number, timer: Timer) {
    timer.handle = undefined;
    if (removed || !timers.has(id)) return;
    if (timer.repeat === null) timers.delete(id);
    else {
      timer.due = now() + timer.repeat;
      arm(id, timer);
    }
    timer.callback(...timer.args);
  }
  function arm(id: number, timer: Timer) {
    if (!paused && !removed)
      timer.handle = later(() => fire(id, timer), Math.max(0, timer.due - now()));
  }
  function add(handler: TimerHandler, delay: number | undefined, repeat: boolean, args: unknown[]) {
    if (typeof handler !== "function") throw new TypeError("Scene timers require a callback");
    const id = ++sequence;
    if (removed) return id;
    const ms = Math.max(repeat ? 1 : 0, Number(delay) || 0);
    const timer: Timer = {
      callback: handler as Timer["callback"],
      args,
      due: now() + ms,
      repeat: repeat ? ms : null,
    };
    timers.set(id, timer);
    arm(id, timer);
    return id;
  }
  function clear(id: number) {
    const timer = timers.get(id);
    if (timer?.handle !== undefined) cancelTimer(timer.handle);
    timers.delete(id);
  }
  Object.defineProperty(performance, "now", { configurable: true, value: now });
  Object.assign(globalThis, {
    requestAnimationFrame: request,
    cancelAnimationFrame: cancel,
    setTimeout: (fn: TimerHandler, ms?: number, ...args: unknown[]) => add(fn, ms, false, args),
    setInterval: (fn: TimerHandler, ms?: number, ...args: unknown[]) => add(fn, ms, true, args),
    clearTimeout: clear,
    clearInterval: clear,
  });
  return {
    pause(next: boolean) {
      if (removed || next === paused) return;
      elapsed = now();
      anchor = realNow();
      paused = next;
      if (paused) {
        if (scheduled) cancelFrame(scheduled);
        scheduled = 0;
        for (const timer of timers.values()) {
          if (timer.handle !== undefined) cancelTimer(timer.handle);
          timer.handle = undefined;
        }
      } else {
        if (frames.size) scheduled = frame(paint);
        for (const [id, timer] of timers) arm(id, timer);
      }
    },
    step() {
      if (!paused || removed) return;
      elapsed += 1000 / 60;
      const pendingTimers = Array.from(timers);
      for (const [id, timer] of pendingTimers) if (timer.due <= elapsed) fire(id, timer);
      flush();
    },
    dispose() {
      removed = true;
      if (scheduled) cancelFrame(scheduled);
      for (const id of timers.keys()) clear(id);
      frames.clear();
    },
  };
}
