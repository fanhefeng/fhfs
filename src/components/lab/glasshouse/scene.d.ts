export function createVinylScene(canvas: HTMLCanvasElement): {
  render(seconds: number): void;
  resize(width: number, height: number): void;
  dispose(): void;
};
