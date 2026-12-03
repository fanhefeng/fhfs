import { installFrameClock, workerChannel } from "./frame-clock";

type SceneWorkerScope = {
  postMessage(message: unknown): void;
  addEventListener(type: "message", cb: (event: MessageEvent) => void, capture: boolean): void;
};
const scope = self as unknown as SceneWorkerScope;
let clock = self.location.hash === "#fhfs-embedded-scene" ? installFrameClock() : undefined;
scope.addEventListener(
  "message",
  (event) => {
    const message = event.data;
    if (message?.channel === workerChannel) {
      // The original scene protocol dispatches messages by method name.
      event.stopImmediatePropagation();
      clock ??= installFrameClock();
      if (message.type === "pause") clock.pause(message.paused === true);
      if (message.type === "step") clock.step();
      return;
    }
    if (
      clock &&
      message?.t === "init" &&
      typeof OffscreenCanvas !== "undefined" &&
      message.canvas instanceof OffscreenCanvas
    ) {
      const canvas: OffscreenCanvas = message.canvas;
      for (const type of ["webglcontextlost", "webglcontextrestored"] as const) {
        canvas.addEventListener(type, () => scope.postMessage({ channel: workerChannel, type }));
      }
    }
  },
  true,
);
