export type Copy = readonly [zh: string, en: string];

export type StudyControl =
  | { kind: "button"; id: string; label: Copy }
  | {
      kind: "range";
      id: string;
      label: Copy;
      min: number;
      max: number;
      step: number;
      initial: number;
    };

export type StudyInput =
  | {
      type: "pointer";
      phase: "down" | "move" | "up" | "cancel" | "leave";
      x: number;
      y: number;
      dx: number;
      dy: number;
      pressed: boolean;
    }
  | { type: "wheel"; delta: number }
  | { type: "key"; key: string }
  | { type: "control"; id: string; value?: number };

export type Frame = {
  width: number;
  height: number;
  dpr: number;
  time: number;
  dt: number;
  reduced: boolean;
  paused?: boolean;
};
export type Scene = {
  draw(frame: Frame): void;
  input(event: StudyInput): void;
  readout?(): Copy;
  ranges?(): Record<string, number>;
  dispose?(): void;
};
export type Study = {
  hint: Copy;
  controls: readonly StudyControl[];
  create(canvas: HTMLCanvasElement): Scene;
  keys?: readonly string[];
  wheel?: boolean;
};
