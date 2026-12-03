import type { Study } from "../types";
import { begin, clamp, ellipse, mix, poly, random, surface, type Pt } from "./family-a";

function profile(t: number) {
  return 0.014 * (1 - t) + 0.61 * Math.pow(Math.sin(Math.PI * t), 0.61) * Math.pow(t, 2.05);
}
function axis(t: number) {
  return 0.12 * Math.sin(t * 7.4) * (1 - t) - 0.16 * (1 - t) ** 4;
}
const xy = (t: number, v: number): Pt => [(t - 0.5) * 2.7, axis(t) + v * profile(t)];
const outline: Pt[] = [];
for (let i = 0; i <= 80; i++) outline.push(xy(i / 80, -1));
for (let i = 80; i >= 0; i--) outline.push(xy(i / 80, 1));
const rand = random(1911);
const dust = Array.from({ length: 1000 }, () => {
  const t = Math.pow(rand(), 0.44),
    angle = rand() * Math.PI * 2;
  return {
    p: xy(t, rand() * 2 - 1),
    t,
    vx: Math.cos(angle) * (0.07 + rand() * 0.8),
    vy: Math.sin(angle) * (0.14 + rand() * 0.9),
    r: 0.0017 + rand() ** 3 * 0.012,
  };
});
const sites = Array.from({ length: 108 }, () => {
  const t = Math.pow(rand(), 0.53);
  return xy(t, rand() * 1.85 - 0.925);
});
function cell(site: Pt) {
  let points: Pt[] = [
    [-1.4, -0.7],
    [1.4, -0.7],
    [1.4, 0.7],
    [-1.4, 0.7],
  ];
  for (const [x, y] of sites) {
    const dx = x - site[0],
      dy = y - site[1],
      mx = (x + site[0]) * 0.5,
      my = (y + site[1]) * 0.5;
    const result: Pt[] = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i]!,
        b = points[(i + 1) % points.length]!;
      const da = (a[0] - mx) * dx + (a[1] - my) * dy,
        db = (b[0] - mx) * dx + (b[1] - my) * dy;
      if (da <= 0) result.push(a);
      if (da < 0 !== db < 0)
        result.push([mix(a[0], b[0], da / (da - db)), mix(a[1], b[1], da / (da - db))]);
    }
    points = result;
  }
  return points;
}
const polygons = sites.map(cell);
export default {
  hint: [
    "轻点细尾让玻璃碎裂，点粗头仅会震动。上下拖动或滚动可逐步查看断裂。",
    "Snap the thin tail, or tap the bulb to make it ring. Drag vertically or scroll to scrub the fracture.",
  ],
  controls: [
    { kind: "button", id: "snap", label: ["折断／复原", "Snap / mend"] },
    {
      kind: "range",
      id: "time",
      label: ["断裂时间（微秒）", "Time (µs)"],
      min: 0,
      max: 50,
      step: 0.5,
      initial: 0,
    },
    { kind: "button", id: "filter", label: ["切换偏振镜", "Polariser"] },
  ],
  keys: ["ArrowLeft", "ArrowRight", "Enter", " "],
  wheel: true,
  create(canvas) {
    const g = surface(canvas);
    let phase = 0,
      play = 0,
      polar = false,
      drag = 0;
    let width = 1,
      height = 1,
      scale = 1,
      origin = 0,
      tink = 0,
      hold = 0,
      hoverX = 0,
      pressed = false;
    function run() {
      play = phase > 0 && play >= 0 ? -1 : 1;
      hold = 0;
    }
    function seek(next: number) {
      phase = clamp(next);
      play = 0;
      hold = 0;
    }
    function tap(x: number, y: number) {
      if (phase > 0 || play !== 0) {
        run();
        return;
      }
      const t = (x * width - width * 0.48) / scale / 2.7 + 0.5;
      if (t < 0 || t > 1) return;
      if (Math.abs((y * height - height * 0.49) / scale - axis(t)) > profile(t) + 0.09) return;
      if (t < 0.47) {
        origin = t;
        run();
      } else tink = 1;
    }
    return {
      draw(f) {
        if (play !== 0) {
          phase =
            f.paused || f.dt === 0
              ? play > 0
                ? 1
                : 0
              : clamp(phase + play * f.dt * (f.reduced ? 1.4 : 0.28));
          if (phase === 1 || phase === 0) {
            if (phase === 1) hold = 5.5;
            else origin = 0;
            play = 0;
          }
        } else if (hold > 0 && f.dt > 0) {
          hold -= f.dt;
          if (hold <= 0) play = -1;
        }
        tink *= Math.exp(-f.dt * 5);
        width = f.width;
        height = f.height;
        scale = Math.min(width * 0.32, height * 0.56);
        begin(g, f, polar ? "#232329" : "#b5ada5");
        const size = Math.min(f.width * 0.32, f.height * 0.56),
          cx = f.width * 0.48,
          cy = f.height * 0.49,
          front = phase === 0 ? 0 : origin + phase * (1.4 - origin);
        const bg = g.createLinearGradient(0, 0, 0, f.height);
        bg.addColorStop(0, polar ? "#151820" : "#918981");
        bg.addColorStop(0.6, polar ? "#323139" : "#c6bdb1");
        bg.addColorStop(1, polar ? "#1a1c25" : "#a29a92");
        g.fillStyle = bg;
        g.fillRect(0, 0, f.width, f.height);
        g.save();
        g.translate(cx, cy + Math.sin(tink * 20) * tink * 3);
        g.scale(size, size);
        const shade = g.createRadialGradient(0.46, 0.34, 0, 0.46, 0.34, 1.1);
        shade.addColorStop(0, "#4c423c5c");
        shade.addColorStop(1, "#423b3400");
        g.save();
        g.translate(0, 0.26);
        g.scale(1, 0.19);
        g.fillStyle = shade;
        g.fillRect(-1.6, -1.3, 3.2, 2.5);
        g.restore();
        const tail = xy(clamp(front), -1);
        g.save();
        poly(g, outline);
        g.clip();
        const glass = g.createLinearGradient(-hoverX * 0.12, -0.35, hoverX * 0.12, 0.35);
        for (const [k, c] of [
          [0, "#f3eee6"],
          [0.2, "#aaa8a5"],
          [0.35, "#696c70"],
          [0.54, "#d3d1c6"],
          [0.68, "#817c74"],
          [0.93, "#faf9ef"],
          [1, "#46494b"],
        ] as const)
          glass.addColorStop(k, c);
        g.fillStyle = glass;
        g.fillRect(tail[0], -0.75, 3, 0.99);
        g.save();
        g.beginPath();
        g.rect(tail[0] - 0.08, -0.7, 3, 1.4);
        g.clip();
        for (let band = 0; band < 14; band++) {
          const frac = -0.85 + band * 0.124;
          const pts: Pt[] = [];
          for (let i = 0; i <= 60; i++) {
            const t = i / 60;
            pts.push(xy(t, frac + 0.048 * Math.sin(t * 11 + band * 0.55)));
          }
          poly(g, pts, false);
          g.strokeStyle = polar
            ? `hsla(${(band * 31 + 160) % 360} 83% 69% / .85)`
            : band % 3 === 0
              ? "#f8fcfa98"
              : "#454d5136";
          g.lineWidth = polar ? 0.018 : 0.007;
          g.stroke();
        }
        g.restore();
        if (phase > 0)
          for (let i = 0; i < polygons.length; i++) {
            const t = sites[i]![0] / 2.7 + 0.5;
            if (t > front || t < front - 0.18) continue;
            poly(g, polygons[i]!);
            g.fillStyle = `rgba(235,236,231,${0.72 * clamp((front - t) * 8)})`;
            g.fill();
            g.lineWidth = 0.003;
            g.strokeStyle = "#f5fffa";
            g.stroke();
          }
        g.restore();
        if (phase < 0.01) {
          poly(g, outline);
          g.lineWidth = 0.006;
          g.strokeStyle = "#ecf0e9";
          g.stroke();
        }
        if (phase > 0)
          for (const particle of dust) {
            const t = Math.max(0, front - particle.t);
            if (!t) continue;
            const [x, y] = particle.p;
            ellipse(
              g,
              x + particle.vx * t,
              y + particle.vy * t + 0.18 * t * t,
              particle.r * (1 + t),
              particle.r * (0.7 + 0.2 * t),
              polar ? "#e1dacbaf" : "#fcf5e0bb",
            );
          }
        g.restore();
      },
      input(e) {
        if (e.type === "control") {
          if (e.id === "snap") run();
          else if (e.id === "time") seek((e.value ?? 0) / 50);
          else polar = !polar;
        }
        if (e.type === "wheel") seek(phase + e.delta * 0.001);
        if (e.type === "key") {
          if (e.key === "Enter" || e.key === " ") run();
          else seek(phase + (e.key === "ArrowLeft" ? -0.04 : 0.04));
        }
        if (e.type === "pointer") {
          if (e.phase === "down") {
            drag = 0;
            pressed = true;
          }
          if (e.phase === "move") {
            hoverX = e.x - 0.5;
            if (e.pressed) {
              drag += Math.hypot(e.dx, e.dy);
              if (drag > 0.012) seek(phase - e.dy * 1.6);
            }
          }
          if (e.phase === "up" && pressed && drag < 0.025) tap(e.x, e.y);
          if (e.phase === "up" || e.phase === "cancel") pressed = false;
          if (e.phase === "leave") hoverX = 0;
        }
      },
      ranges: () => ({ time: Math.round(phase * 100) / 2 }),
      readout: () => [
        `${(phase * 50).toFixed(1)} 微秒 · 偏振镜${polar ? "开" : "关"}`,
        `${(phase * 50).toFixed(1)} µs · polariser ${polar ? "on" : "off"}`,
      ],
    };
  },
} satisfies Study;
