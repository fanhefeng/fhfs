import type { Frame } from "../types";

export const tau = Math.PI * 2;
export const clamp = (value: number, min = 0, max = 1) => Math.max(min, Math.min(max, value));
export const mix = (a: number, b: number, fraction: number) => a + (b - a) * fraction;
export const arrowKeys = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"] as const;

export function randomGenerator(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function brush(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D unavailable");
  return context;
}

export function paper(context: CanvasRenderingContext2D, frame: Frame) {
  const { width: w, height: h, dpr } = frame;
  context.setTransform(dpr, 0, 0, dpr, 0, 0);
  context.globalAlpha = 1;
  context.globalCompositeOperation = "source-over";
  return { w, h, size: Math.min(w, h) };
}

export function ellipse(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  angle = 0,
) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(1e-6, rx), Math.max(1e-6, ry), angle, 0, tau);
  ctx.fill();
}

export type Point = { x: number; y: number };
