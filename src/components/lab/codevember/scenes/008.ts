import type { Study } from "../types";
import { begin, clamp, paper, poly, rotate, surface, TAU, type Pt, type Vec } from "./family-a";
type V4 = [number, number, number, number];
type Projection = { p: Pt; z: number; w: number };
const points = Array.from(
  { length: 16 },
  (_, i): V4 => [0, 1, 2, 3].map((k) => (i & (1 << k) ? 1 : -1)) as V4,
);
const edges = points.flatMap((_, i) =>
  [0, 1, 2, 3].flatMap((k) => ((i & (1 << k)) === 0 ? [[i, i | (1 << k)] as const] : [])),
);
const cubeFaces = [
  [0, 1, 3, 2],
  [4, 6, 7, 5],
  [0, 2, 6, 4],
  [1, 5, 7, 3],
  [0, 4, 5, 1],
  [2, 3, 7, 6],
];
const cells = [
  [-1, 0, 0],
  [0, -1, 0],
  [0, 0, -1],
  [0, 0, 0],
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
  [2, 0, 0],
] as Vec[];
const colors = [
  "90,97,121",
  "171,132,99",
  "96,139,132",
  "109,128,144",
  "160,146,95",
  "147,116,145",
  "154,153,131",
  "177,148,94",
];
function hinge(p: V4, axis: number, pivot: number, angle: number): V4 {
  const d = p[axis]! - pivot,
    w = p[3] + 0.5;
  const v = [...p] as V4;
  v[axis] = pivot + d * Math.cos(angle) - w * Math.sin(angle);
  v[3] = -0.5 + d * Math.sin(angle) + w * Math.cos(angle);
  return v;
}
export default {
  hint: [
    "展开图中横拖控制折叠，纵拖改变视角。切到投影图可旋转第四维。",
    "Drag across the net to fold it, or vertically to tilt. Switch to the plate to rotate through four dimensions.",
  ],
  controls: [
    {
      kind: "button",
      id: "plate",
      label: ["四维投影图", "Projection plate"],
    },
    { kind: "button", id: "net", label: ["切到展开图", "Unfolding net"] },
    { kind: "button", id: "cycle", label: ["演示折叠", "Demonstrate folding"] },
    {
      kind: "range",
      id: "fold",
      label: ["展开图折叠比例", "Net fold"],
      min: 0,
      max: 100,
      initial: 74,
      step: 1,
    },
  ],
  keys: ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "],
  create(canvas) {
    const g = surface(canvas),
      grain = paper(g, 145);
    let net = true,
      fold = 0.74,
      a = 0.24,
      b = 0.22,
      viewYaw = -0.63,
      pitch = 0.34,
      coast = 0;
    let cycle = true,
      cyclePhase = Math.acos(fold * 2 - 1),
      holding = false;
    let staticFrame = false;
    function manual(next: number) {
      fold = clamp(next);
      cycle = false;
      cyclePhase = Math.acos(fold * 2 - 1);
    }
    function project(p: V4): Projection {
      const x = p[0],
        y = p[1],
        w = p[3];
      const xc = x * Math.cos(a) - w * Math.sin(a),
        wc = x * Math.sin(a) + w * Math.cos(a);
      const yc = y * Math.cos(b) - wc * Math.sin(b),
        wd = y * Math.sin(b) + wc * Math.cos(b);
      const k = 3.65 / (3.65 - wd),
        v = rotate([xc * k, yc * k, p[2] * k], viewYaw, pitch);
      const k3 = 6.5 / (6.5 - v[2]);
      return { p: [v[0] * k3, v[1] * k3], z: v[2], w: wd };
    }
    return {
      draw(f) {
        staticFrame = !!f.paused || f.dt === 0 || f.reduced;
        begin(g, f, "#e9e2d3");
        g.fillStyle = grain;
        g.fillRect(0, 0, f.width, f.height);
        if (!f.reduced) {
          viewYaw += f.dt * (0.045 + coast);
          if (!holding) {
            if (net && cycle) {
              cyclePhase += (f.dt * TAU) / 16;
              fold = (1 + Math.cos(cyclePhase)) * 0.5;
            } else if (!net) {
              a += f.dt * 0.13;
              b += f.dt * 0.045;
            }
          }
          coast *= Math.exp(-f.dt * 2);
        }
        const zoom = Math.min(f.width * 0.27, f.height * 0.29) * (net ? 1.02 + 0.4 * fold : 0.85);
        g.save();
        g.translate(f.width * 0.5, f.height * 0.51);
        g.scale(zoom, zoom);
        g.lineJoin = "round";
        const fitToCanvas = (points: Pt[]) => {
          let maxX = 0.01,
            maxY = 0.01;
          for (const [x, y] of points) {
            maxX = Math.max(maxX, Math.abs(x));
            maxY = Math.max(maxY, Math.abs(y));
          }
          const fit = Math.min(
            1,
            (f.width * 0.46) / (zoom * maxX),
            (f.height * 0.45) / (zoom * maxY),
          );
          g.scale(fit, fit);
        };
        if (net) {
          const faces: { pts: Pt[]; z: number; col: string }[] = [];
          for (let n = 0; n < cells.length; n++) {
            const origin = cells[n]!,
              axis = origin.findIndex((v) => v !== 0),
              off = axis === -1 ? 0 : origin[axis]!,
              sign = Math.sign(off);
            const verts = Array.from({ length: 8 }, (_, i) => {
              let p: V4 = [
                (i & 1 ? 0.5 : -0.5) + origin[0],
                (i & 2 ? 0.5 : -0.5) + origin[1],
                (i & 4 ? 0.5 : -0.5) + origin[2],
                -0.5,
              ];
              if (off === 2) p = hinge(p, 0, 1.5, (Math.PI / 2) * fold);
              if (axis !== -1) p = hinge(p, axis, sign * 0.5, ((sign * Math.PI) / 2) * fold);
              return project(p);
            });
            for (const ids of cubeFaces) {
              const group = ids.map((i) => verts[i]!);
              faces.push({
                pts: group.map((v) => v.p),
                z: group.reduce((s, v) => s + v.z, 0) * 0.25,
                col: colors[n]!,
              });
            }
          }
          fitToCanvas(faces.flatMap((face) => face.pts));
          faces.sort((a, b) => a.z - b.z);
          for (const face of faces) {
            poly(g, face.pts);
            g.fillStyle = `rgba(${face.col},.115)`;
            g.fill();
            g.strokeStyle = "rgba(68,64,53,.45)";
            g.lineWidth = 0.004;
            g.stroke();
          }
        } else {
          const v = points.map(project);
          fitToCanvas(v.map((vertex) => vertex.p));
          for (const [i, j] of [...edges].sort(
            (l, r) => v[l[0]]!.z + v[l[1]]!.z - (v[r[0]]!.z + v[r[1]]!.z),
          )) {
            const p = v[i]!,
              q = v[j]!,
              z = clamp(0.5 + (p.z + q.z) * 0.13);
            g.setLineDash(z < 0.33 ? [0.023, 0.017] : []);
            poly(g, [p.p, q.p], false);
            g.strokeStyle = `rgba(49,48,53,${0.26 + 0.7 * z})`;
            g.lineWidth = 0.006 + 0.006 * z;
            g.stroke();
          }
          g.setLineDash([]);
          g.font = "italic .091px Georgia,serif";
          v.forEach((p, i) => {
            g.fillStyle = "#4b4651";
            g.beginPath();
            g.arc(p.p[0], p.p[1], 0.017, 0, TAU);
            g.fill();
            g.fillText(String.fromCharCode(65 + i), p.p[0] + 0.024, p.p[1] - 0.023);
          });
        }
        g.restore();
      },
      input(e) {
        if (e.type === "control") {
          if (e.id === "plate") {
            net = false;
          } else if (e.id === "net") {
            net = true;
          } else if (e.id === "cycle") {
            net = true;
            cyclePhase = Math.acos(fold * 2 - 1);
            cycle = true;
            if (staticFrame) manual(fold >= 0.5 ? 0 : 1);
          } else {
            manual((e.value ?? 74) / 100);
            net = true;
          }
        }
        if (e.type === "key") {
          if (e.key === " ") {
            net = !net;
            return;
          }
          const dx = e.key === "ArrowRight" ? 0.08 : e.key === "ArrowLeft" ? -0.08 : 0,
            dy = e.key === "ArrowUp" ? -0.08 : e.key === "ArrowDown" ? 0.08 : 0;
          if (net) {
            if (dx) manual(fold - dx);
            pitch = clamp(pitch + dy, -1.3, 1.3);
          } else {
            a += dx;
            b += dy;
          }
        }
        if (e.type === "pointer") {
          if (e.phase === "down") holding = true;
          if (e.phase === "up" || e.phase === "cancel") holding = false;
        }
        if (e.type === "pointer" && e.pressed && e.phase === "move") {
          if (net) {
            if (e.dx) manual(fold - e.dx * 1.65);
            pitch = clamp(pitch + e.dy * 2.5, -1.3, 1.3);
          } else {
            a += e.dx * 4;
            b += e.dy * 4;
            coast = clamp(e.dx * 8, -1, 1);
          }
        }
      },
      ranges: () => ({ fold: Math.round(fold * 100) }),
      readout: () =>
        net
          ? [`展开图 · 折叠 ${Math.round(fold * 100)}%`, `Net · ${Math.round(fold * 100)}% folded`]
          : [
              `四维投影 · XW ${Math.round((a * 180) / Math.PI)}° · YW ${Math.round((b * 180) / Math.PI)}°`,
              `4D plate · XW ${Math.round((a * 180) / Math.PI)}° · YW ${Math.round((b * 180) / Math.PI)}°`,
            ],
    };
  },
} satisfies Study;
