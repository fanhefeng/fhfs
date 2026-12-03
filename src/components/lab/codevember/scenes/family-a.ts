import type { Frame } from "../types";

export const TAU = Math.PI * 2;
export const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export type Pt = [number, number];
export type Vec = [number, number, number];
export const unit = (x: number, y: number, z: number): Vec => {
  const n = Math.hypot(x, y, z) || 1;
  return [x / n, y / n, z / n];
};
export function rotate([x, y, z]: Vec, yaw: number, pitch: number): Vec {
  const u = x * Math.cos(yaw) + z * Math.sin(yaw);
  const v = z * Math.cos(yaw) - x * Math.sin(yaw);
  return [u, y * Math.cos(pitch) - v * Math.sin(pitch), v * Math.cos(pitch) + y * Math.sin(pitch)];
}
export function random(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function surface(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("2D canvas unavailable");
  return ctx;
}
export function begin(g: CanvasRenderingContext2D, f: Frame, color: string) {
  g.setTransform(f.dpr, 0, 0, f.dpr, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  g.fillStyle = color;
  g.fillRect(0, 0, f.width, f.height);
}
export function poly(g: CanvasRenderingContext2D, points: readonly Pt[], close = true) {
  g.beginPath();
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  if (close) g.closePath();
}
export function ellipse(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
) {
  g.beginPath();
  g.ellipse(x, y, Math.max(0.001, w), Math.max(0.001, h), 0, 0, TAU);
  g.fillStyle = color;
  g.fill();
}
export function paper(g: CanvasRenderingContext2D, seed: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const p = surface(canvas);
  const image = p.createImageData(128, 128);
  const rng = random(seed);
  for (let i = 0; i < image.data.length; i += 4) {
    image.data[i] = 63;
    image.data[i + 1] = 47;
    image.data[i + 2] = 27;
    image.data[i + 3] = Math.floor(rng() * 23);
  }
  p.putImageData(image, 0, 0);
  return g.createPattern(canvas, "repeat")!;
}
