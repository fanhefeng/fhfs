import type { Frame } from "./types";

export function isPaused(frame: Frame & { paused?: boolean }) {
  return frame.paused ?? frame.dt === 0;
}

export const TAU = Math.PI * 2;
export const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

export function generator(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function surface(w: number, h: number) {
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  return el;
}

export class Plate {
  readonly g: CanvasRenderingContext2D;
  private scale = 1;
  private left = 0;
  private top = 0;
  private cssWidth = 1;
  private cssHeight = 1;
  constructor(
    canvas: HTMLCanvasElement,
    readonly width = 660,
    readonly height = 440,
  ) {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D unavailable");
    this.g = context;
  }
  begin(f: Frame, background: string) {
    const g = this.g;
    this.cssWidth = f.width;
    this.cssHeight = f.height;
    this.scale = Math.min(f.width / this.width, f.height / this.height);
    this.left = (f.width - this.width * this.scale) / 2;
    this.top = (f.height - this.height * this.scale) / 2;
    g.setTransform(f.dpr, 0, 0, f.dpr, 0, 0);
    g.fillStyle = background;
    g.fillRect(0, 0, f.width, f.height);
    g.translate(this.left, this.top);
    g.scale(this.scale, this.scale);
    return g;
  }
  point(x: number, y: number) {
    return [
      (x * this.cssWidth - this.left) / this.scale,
      (y * this.cssHeight - this.top) / this.scale,
    ] as const;
  }
}

export function paper(g: CanvasRenderingContext2D, seed: number, strength = 0.09) {
  const tile = surface(128, 128);
  const ctx = tile.getContext("2d")!;
  const rng = generator(seed);
  const pixels = ctx.createImageData(128, 128);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const c = rng() > 0.48 ? 255 : 25;
    pixels.data[i] = c;
    pixels.data[i + 1] = c;
    pixels.data[i + 2] = c;
    pixels.data[i + 3] = Math.floor(rng() * 255 * strength);
  }
  ctx.putImageData(pixels, 0, 0);
  return g.createPattern(tile, "repeat")!;
}

export function oval(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  fill: string | CanvasGradient,
) {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), 0, 0, TAU);
  g.fill();
}
