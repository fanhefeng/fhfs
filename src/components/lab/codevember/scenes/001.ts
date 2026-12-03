import type { Study } from "../types";
import { begin, clamp, mix, rotate, surface, TAU, unit, type Pt, type Vec } from "./family-a";

function vertex(side: number, a: number, b: number): Vec {
  const faces: Vec[] = [
    [1, a, b],
    [-1, a, -b],
    [a, 1, b],
    [a, -1, -b],
    [a, b, 1],
    [-a, b, -1],
  ];
  return unit(...faces[side]!);
}
const divisions = 6;
const panels = Array.from({ length: 6 * divisions ** 2 }, (_, id) => {
  const s = Math.floor(id / divisions ** 2),
    i = id % divisions,
    j = Math.floor(id / divisions) % divisions;
  const point = (u: number, v: number) =>
    vertex(s, ((i + u) * 2) / divisions - 1, ((j + v) * 2) / divisions - 1);
  return {
    seed: Math.sin(id * 15.3),
    center: point(0.5, 0.5),
    corners: [point(0, 0), point(1, 0), point(1, 1), point(0, 1)],
  };
});
export default {
  hint: [
    "轻点布球让褶皱传开，拖动转面，用滑杆控制折叠。",
    "Tap the cloth to send a ripple. Drag to turn it and adjust the fold.",
  ],
  controls: [
    {
      kind: "range",
      id: "fold",
      label: ["折叠比例", "Fold"],
      min: 0,
      max: 100,
      step: 1,
      initial: 60,
    },
    { kind: "button", id: "wave", label: ["拨动布面", "Ripple"] },
  ],
  keys: ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter", " "],
  create(canvas) {
    const g = surface(canvas);
    let yaw = -0.55,
      pitch = -0.32,
      fold = 0.6,
      angle = 0,
      clock = 0,
      born = -10,
      drag = 0;
    let center: Vec = [0, 0, 1];
    let width = 1,
      height = 1,
      radius = 1,
      velocityX = 0,
      velocityY = 0,
      held = false;
    function ripple(x: number, y: number) {
      if (x * x + y * y > 1) return;
      const hit = unit(x, y, Math.sqrt(Math.max(0, 1 - x * x - y * y)));
      center = rotate(rotate(hit, 0, -pitch), -yaw - angle, 0);
      born = clock - 0.12;
    }
    return {
      draw(f) {
        begin(g, f, "#0a0d10");
        clock += f.dt;
        if (!f.reduced && !held) {
          angle += f.dt * 0.037;
          yaw += velocityX * f.dt;
          pitch = clamp(pitch + velocityY * f.dt, -1.4, 1.4);
          velocityX *= Math.exp(-f.dt * 4);
          velocityY *= Math.exp(-f.dt * 4);
        }
        const r = Math.min(f.width * 0.365, f.height * 0.39) * (1.07 - 0.12 * fold);
        const cx = f.width * 0.5,
          cy = f.height * 0.49;
        width = f.width;
        height = f.height;
        radius = r;
        const bg = g.createRadialGradient(cx, cy, 0, cx, cy, r * 1.52);
        bg.addColorStop(0, "#172734");
        bg.addColorStop(1, "#090c0e");
        g.fillStyle = bg;
        g.fillRect(0, 0, f.width, f.height);
        g.save();
        g.translate(cx, cy);
        g.scale(r, r);
        const turn = (p: Vec) => rotate(p, yaw + angle, pitch);
        const ordered = panels
          .map((p) => ({ p, n: turn(p.center) }))
          .filter(({ n }) => n[2] > -0.14)
          .sort((a, b) => a.n[2] - b.n[2]);
        g.beginPath();
        g.arc(0, 0, 1, 0, TAU);
        g.fillStyle = "#102635";
        g.fill();
        for (const { p, n } of ordered) {
          const distance = Math.acos(
            clamp(
              p.center[0] * center[0] + p.center[1] * center[1] + p.center[2] * center[2],
              -1,
              1,
            ),
          );
          const age = clock - born;
          const ripple =
            age < 3
              ? Math.exp(-((distance - age * 2.3) ** 2) / 0.09) *
                Math.exp(-age) *
                Math.cos(14 * (distance - age * 2.3))
              : 0;
          const relief = clamp(fold + 0.25 * ripple);
          const corners = p.corners.map(turn);
          const point: Pt = [n[0] * (1 + 0.022 * relief), n[1] * (1 + 0.022 * relief)];
          const pts: Pt[] = corners.map((c) => [
            mix(c[0], point[0], 0.045 + 0.19 * relief),
            mix(c[1], point[1], 0.045 + 0.19 * relief),
          ]);
          const light = clamp(0.36 - 0.43 * n[0] - 0.5 * n[1] + 0.24 * n[2] + 0.042 * p.seed);
          // Roll each hem slightly outward and keep the corner stitches in the tuck.
          function stitchPath() {
            g.beginPath();
            g.moveTo(pts[0]![0], pts[0]![1]);
            for (let i = 0; i < 4; i++) {
              const a = pts[i]!,
                b = pts[(i + 1) % 4]!,
                mx = (a[0] + b[0]) * 0.5,
                my = (a[1] + b[1]) * 0.5;
              g.quadraticCurveTo(
                mx + (mx - point[0]) * 0.11,
                my + (my - point[1]) * 0.11,
                b[0],
                b[1],
              );
            }
            g.closePath();
          }
          const gradient = g.createRadialGradient(
            point[0] - 0.034,
            point[1] - 0.047,
            0.004,
            point[0],
            point[1],
            0.17,
          );
          gradient.addColorStop(0, `hsl(199 60% ${24 + 47 * light}%)`);
          gradient.addColorStop(0.65, `hsl(203 63% ${15 + 37 * light}%)`);
          gradient.addColorStop(1, `hsl(212 58% ${10 + 18 * light}%)`);
          stitchPath();
          g.fillStyle = gradient;
          g.fill();
          g.save();
          g.clip();
          for (let j = 1; j <= 11; j++) {
            const u = j / 12;
            for (const dir of [0, 1]) {
              const a = pts[dir]!,
                b = pts[(dir + 1) % 4]!,
                c = pts[(dir + 2) % 4]!,
                d = pts[(dir + 3) % 4]!;
              const sx = mix(a[0], b[0], u),
                sy = mix(a[1], b[1], u),
                ex = mix(d[0], c[0], u),
                ey = mix(d[1], c[1], u);
              g.beginPath();
              g.moveTo(sx, sy);
              g.quadraticCurveTo(
                (sx + ex) * 0.5 + n[0] * 0.014,
                (sy + ey) * 0.5 + n[1] * 0.014,
                ex,
                ey,
              );
              g.lineWidth = 0.0029;
              g.strokeStyle = dir ? "rgba(191,232,238,.32)" : "rgba(4,27,55,.5)";
              g.stroke();
            }
          }
          g.restore();
          stitchPath();
          g.strokeStyle = "rgba(7,21,38,.83)";
          g.lineWidth = 0.008;
          g.stroke();
          g.setLineDash([0.013, 0.011]);
          g.lineWidth = 0.003;
          g.strokeStyle = "rgba(201,232,235,.8)";
          g.stroke();
          g.setLineDash([]);
        }
        g.restore();
      },
      input(e) {
        if (e.type === "control") {
          if (e.id === "fold") fold = (e.value ?? 60) / 100;
          else ripple(-0.35, -0.12);
        }
        if (e.type === "key") {
          if (e.key === "Enter" || e.key === " ") ripple(0, 0);
          else if (e.key === "ArrowLeft" || e.key === "ArrowRight")
            yaw += e.key === "ArrowLeft" ? -0.18 : 0.18;
          else pitch = clamp(pitch + (e.key === "ArrowUp" ? -0.18 : 0.18), -1.4, 1.4);
        }
        if (e.type === "pointer") {
          if (e.phase === "down") {
            drag = 0;
            held = true;
            velocityX = velocityY = 0;
          }
          if (e.phase === "move" && e.pressed) {
            drag += Math.abs(e.dx) + Math.abs(e.dy);
            yaw += e.dx * 4;
            pitch = clamp(pitch + e.dy * 3, -1.4, 1.4);
            velocityX = clamp(e.dx * 90, -2, 2);
            velocityY = clamp(e.dy * 75, -2, 2);
          }
          if (e.phase === "up" && held && drag < 0.035)
            ripple(((e.x - 0.5) * width) / radius, ((e.y - 0.49) * height) / radius);
          if (e.phase === "up" || e.phase === "cancel") held = false;
        }
      },
      ranges: () => ({ fold: Math.round(fold * 100) }),
      readout: () => [`折叠 ${Math.round(fold * 100)}%`, `Fold ${Math.round(fold * 100)}%`],
    };
  },
} satisfies Study;
