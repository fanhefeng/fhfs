import type { Study } from "../types";
import { begin, clamp, poly, surface, TAU, type Pt } from "./family-a";
const zones = [
  ["心材", "Heartwood", 26, 37, 28],
  ["树根", "Roots", 36, 31, 22],
  ["土壤", "Soil", 19, 29, 25],
  ["岩层", "Stone", 217, 12, 36],
  ["晶洞", "Geode", 272, 28, 40],
] as const;
const period = 19,
  sides = 90,
  gaps = 0.5;
function shape(a: number, layer: number) {
  const t = layer * 0.09;
  return (
    1 +
    0.055 * Math.sin(5 * a + 1.2 * Math.sin(t)) +
    0.038 * Math.sin(8 * a - t * 0.45) +
    0.02 * Math.sin(13 * a + t) +
    0.011 * Math.sin(21 * a + Math.sin(t * 2))
  );
}
export default {
  hint: [
    "滚动或上下拖动，穿过木纹、岩层与晶洞。方向键可逐步移动。",
    "Scroll or drag vertically to travel through wood, earth and crystal. Use arrow keys to step.",
  ],
  controls: [
    { kind: "button", id: "down", label: ["深入一层", "Descend a layer"] },
    { kind: "button", id: "up", label: ["退回一层", "Ascend a layer"] },
  ],
  keys: ["ArrowDown", "ArrowUp", "PageDown", "PageUp", " "],
  wheel: true,
  create(canvas) {
    const g = surface(canvas);
    let depth = 1.2,
      want = 1.2,
      zone = 0,
      last = -1,
      previousWidth = 0,
      previousHeight = 0;
    return {
      draw(f) {
        const dt = Math.min(0.06, f.dt);
        depth += (want - depth) * (1 - Math.exp(-dt * (f.reduced ? 25 : 7)));
        if (f.paused || dt === 0) depth = want;
        zone = Math.min(4, Math.floor(depth / period));
        const wide = f.width,
          tall = f.height,
          base = Math.hypot(wide, tall) * 0.9;
        if (
          Math.abs(depth - last) < 0.003 &&
          canvas.width === previousWidth &&
          canvas.height === previousHeight
        )
          return;
        last = depth;
        previousWidth = canvas.width;
        previousHeight = canvas.height;
        const cx = wide * 0.5,
          cy = tall * 0.51;
        begin(g, f, "#110e0e");
        const shift = (d: number): Pt => [
          cx + Math.sin(d * 0.095) * wide * 0.045,
          cy + Math.cos(d * 0.13) * tall * 0.035,
        ];
        const start = Math.floor(depth / gaps);
        const count = 56;
        function point(layer: number, a: number, growth = 1): Pt {
          const dist = layer * gaps - depth + 0.89;
          const radius = (base / Math.max(0.24, dist * 0.57)) * shape(a, layer) * growth;
          const center = shift(layer * gaps);
          return [center[0] + Math.cos(a) * radius, center[1] + Math.sin(a) * radius * 0.88];
        }
        const loops = Array.from({ length: count + 2 }, (_, i) =>
          Array.from({ length: sides }, (_, j) => point(start + i + 1, (j / sides) * TAU)),
        );
        for (let i = count; i >= 0; i--) {
          const layer = start + i + 1,
            dist = layer * gaps - depth;
          const kind = Math.min(4, Math.floor((layer * gaps) / period)),
            z = zones[kind]!;
          const visibility = 0.15 + 0.85 * Math.exp(-dist * 0.066);
          for (let j = 0; j < sides; j++) {
            const a = (j / sides) * TAU,
              b = ((j + 1) / sides) * TAU;
            const lit = clamp(
              0.56 -
                0.29 * Math.sin(a) +
                0.16 * Math.cos(a + 0.7) +
                0.14 * Math.sin(layer * 0.91 + j * 0.18),
            );
            const hue = z[2] + Math.sin(layer * 0.51) * 3;
            const p = loops[i]![j]!,
              q = loops[i]![(j + 1) % sides]!,
              r = loops[i + 1]![(j + 1) % sides]!,
              s = loops[i + 1]![j]!;
            if (
              Math.max(p[0], q[0], r[0], s[0]) < 0 ||
              Math.min(p[0], q[0], r[0], s[0]) > wide ||
              Math.max(p[1], q[1], r[1], s[1]) < 0 ||
              Math.min(p[1], q[1], r[1], s[1]) > tall
            )
              continue;
            poly(g, [p, q, r, s]);
            g.fillStyle = `hsl(${hue} ${z[3]}% ${(12 + lit * z[4]) * visibility}%)`;
            g.fill();
            g.lineWidth = 0.8;
            g.strokeStyle = g.fillStyle;
            g.stroke();
            poly(g, [p, q], false);
            g.lineWidth = clamp(2.8 / (0.8 + dist * 0.19), 0.5, 2.3);
            g.strokeStyle = `hsla(${hue + 5} 35% 68% / ${visibility * 0.53})`;
            g.stroke();
            if (kind < 3 && dist < 10) {
              g.beginPath();
              for (let k = 1; k <= 3; k++) {
                const v = (k + 0.16 * Math.sin(layer + j * 0.5)) * 0.22;
                g.moveTo(p[0] * (1 - v) + s[0] * v, p[1] * (1 - v) + s[1] * v);
                g.lineTo(q[0] * (1 - v) + r[0] * v, q[1] * (1 - v) + r[1] * v);
              }
              g.strokeStyle = `rgba(65,36,23,${0.17 + visibility * 0.26})`;
              g.lineWidth = 0.7;
              g.stroke();
            }
            if (kind === 4 && j % 4 === 0) {
              const tip = point(layer + 1, (a + b) * 0.5, 0.91);
              poly(g, [p, q, tip]);
              g.fillStyle = `hsla(${265 + ((j + layer) % 45)} 54% ${28 + lit * 33}% / ${visibility})`;
              g.fill();
            } else if (j % 7 === layer % 7) {
              poly(g, [p, point(layer + 1, a + 0.012)], false);
              g.lineWidth = 0.65;
              g.strokeStyle = "rgba(15,9,8,.4)";
              g.stroke();
            }
          }
        }
      },
      input(e) {
        if (e.type === "wheel") want = Math.max(0, want + e.delta * 0.014);
        if (e.type === "pointer" && e.pressed && e.phase === "move")
          want = Math.max(0, want - e.dy * 25);
        if (e.type === "control") want = Math.max(0, want + (e.id === "down" ? period : -period));
        if (e.type === "key")
          want = Math.max(
            0,
            want + (e.key === "ArrowDown" || e.key === "PageDown" || e.key === " " ? 2 : -2),
          );
      },
      readout: () => [
        `${zones[zone]![0]} · ${depth.toFixed(1)} 米`,
        `${zones[zone]![1]} · ${depth.toFixed(1)} m`,
      ],
    };
  },
} satisfies Study;
