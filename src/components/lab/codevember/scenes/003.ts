import type { Study } from "../types";
import { begin, clamp, ellipse, paper, poly, random, surface, TAU, type Pt } from "./family-a";

const rng = random(253);
const flecks = Array.from(
  { length: 260 },
  () => [rng() * 2 - 1, rng() * 2 - 1, rng(), rng()] as const,
);
function panel(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  stage: number,
  which: number,
) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.translate(x + w * 0.5, y + h * 0.57);
  const k = Math.min(w * 0.4, h * 0.46) * [0.91, 1.08, 0.98, 1.2, 1.04, 1.42][which]!;
  g.scale(k, k);
  g.rotate([-0.055, 0.09, -0.085, -0.19, 0.13, -0.56][which]!);
  stage = clamp(stage);
  const sx = 0.28 + 0.7 * (1 - stage),
    sy = 0.022 + 0.73 * (1 - stage) ** 1.1;
  ellipse(g, 0.17, 0.47, 0.77 + 0.45 * stage, 0.17 + 0.16 * stage, "#738b9061");
  ellipse(g, -0.07, 0.44, 0.43 + 0.5 * stage, 0.12 + 0.095 * stage, "#a3ccca9c");
  const lemonY = 0.18 + 0.14 * stage,
    lemonA = -0.32 + 0.2 * Math.sin(which * 0.7) + 0.24 * stage;
  g.save();
  g.translate(-0.02, lemonY);
  g.rotate(lemonA);
  g.scale(1, 0.86 - 0.47 * stage);
  ellipse(g, 0, 0, 0.53, 0.51, "#be9839");
  ellipse(g, 0, 0, 0.51, 0.49, "#e8c449");
  ellipse(g, -0.007, 0, 0.463, 0.46, "#f9e79e");
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10,
      b = a + TAU / 10 - 0.045;
    g.beginPath();
    g.moveTo(0.052 * Math.cos(a), 0.052 * Math.sin(a));
    g.arc(0, 0, 0.439, a + 0.028, b);
    g.closePath();
    g.fillStyle = i % 3 === 0 ? "#ead461" : "#dfbd45";
    g.fill();
  }
  for (const [u, v, z] of flecks)
    if (u * u + v * v < 0.91) {
      ellipse(g, u * 0.42, v * 0.42, 0.007 + z * 0.007, 0.014, "#fff2ba85");
    }
  g.restore();
  const top = -sy * 0.97,
    base = 0.41,
    dy = 0.22 * (1 - stage),
    dx = 0.35 * (1 - stage);
  const face: Pt[] = [
    [-sx, top + dy],
    [sx * 0.57, top + dy],
    [sx * 0.57, base],
    [-sx, base],
  ];
  if (stage < 0.97) {
    for (const [points, fill] of [
      [face, "#8ac9d069"],
      [
        [
          [-sx, top + dy],
          [-sx + dx, top - 0.14],
          [sx * 0.57 + dx, top - 0.14],
          [sx * 0.57, top + dy],
        ],
        "#b1d9d694",
      ],
      [
        [
          [sx * 0.57, top + dy],
          [sx * 0.57 + dx, top - 0.14],
          [sx * 0.59 + dx, base - 0.2],
          [sx * 0.57, base],
        ],
        "#70b9c28f",
      ],
    ] as [Pt[], string][]) {
      poly(g, points);
      g.fillStyle = fill;
      g.fill();
      g.strokeStyle = "#538b8c5e";
      g.lineWidth = 0.012;
      g.stroke();
      g.save();
      g.clip();
      for (const [u, v, z, p] of flecks) {
        ellipse(g, u, v, 0.015 + 0.09 * z, 0.009 + 0.035 * p, z < 0.52 ? "#e7f4e742" : "#62aeb939");
      }
      g.restore();
    }
    g.strokeStyle = "#e7f5e7ac";
    g.lineWidth = 0.029;
    g.beginPath();
    g.moveTo(-sx + 0.06, base - 0.12);
    g.lineTo(-sx + 0.09, top + dy + 0.08);
    g.lineTo(sx * 0.45, top + dy + 0.05);
    g.stroke();
  }
  for (const [u, v, z] of flecks.slice(0, 65))
    if (Math.abs(v) < 0.17) {
      ellipse(g, u * 0.98, 0.51 + v * 0.6, 0.011 + z * 0.032, 0.007, "#516e6d2e");
    }
  g.restore();
}
export default {
  hint: [
    "点选任一格，重看这一段冰与柠檬的变化。数字键也能选格。",
    "Tap a painted panel to replay its part of the melt, or use keys 1–6.",
  ],
  controls: [{ kind: "button", id: "again", label: ["全部重绘", "Replay all panels"] }],
  keys: ["1", "2", "3", "4", "5", "6"],
  create(canvas) {
    const g = surface(canvas),
      grain = paper(g, 33),
      ages = Array.from({ length: 6 }, (_, i) => 8 + i);
    let rects: number[][] = [];
    let paused = false;
    function replay(i: number) {
      ages[i] = paused ? (ages[i]! >= 3.05 ? 1.95 : 3.1) : 0;
    }

    return {
      draw(f) {
        paused = !!f.paused || f.dt === 0;
        begin(g, f, "#eae4d6");
        const pad = Math.min(f.width, f.height) * 0.055,
          gap = Math.max(4, Math.min(f.width, f.height) * 0.015),
          wide = f.width > 1.23 * f.height;
        const w = f.width - pad * 2,
          h = f.height - pad * 2;
        const layouts = wide
          ? [
              [0.04, 0, 0.43, 0.32],
              [0.48, 0, 0.41, 0.32],
              [0, 0.34, 0.28, 0.3],
              [0.29, 0.34, 0.41, 0.3],
              [0.71, 0.34, 0.29, 0.3],
              [0.36, 0.66, 0.48, 0.34],
            ]
          : [
              [0, 0, 0.49, 0.317],
              [0.51, 0, 0.49, 0.317],
              [0, 0.34, 0.49, 0.317],
              [0.51, 0.34, 0.49, 0.317],
              [0, 0.68, 0.49, 0.317],
              [0.51, 0.68, 0.49, 0.317],
            ];
        rects = layouts.map((r) => [
          pad + r[0]! * w,
          pad + r[1]! * h,
          r[2]! * w - gap * 0.3,
          r[3]! * h - gap * 0.3,
        ]);
        rects.forEach(([xx, yy, ww, hh], i) => {
          const x = xx!,
            y = yy!,
            rw = ww!,
            rh = hh!;
          ages[i] = Math.min(7, ages[i]! + f.dt * (f.reduced ? 2 : 1));
          const t = clamp(ages[i]! / 3.1);
          g.strokeStyle = "#90887980";
          g.lineWidth = 0.8;
          g.strokeRect(x + 0.5, y + 0.5, rw, rh);
          panel(g, x + 1, y + 1, rw - 2, rh - 2, (i + t) / 6, i);
          if (t < 0.6) {
            // A paper wash opens from left to right as a panel is repainted.
            const sweep = t / 0.6;
            const veil = g.createLinearGradient(x, y, x + rw, y + rh * 0.23);
            veil.addColorStop(0, "rgba(235,229,216,0)");
            veil.addColorStop(clamp(sweep), "rgba(235,229,216,.04)");
            veil.addColorStop(clamp(sweep + 0.23), "rgba(235,229,216,.93)");
            g.fillStyle = veil;
            g.fillRect(x + 1, y + 1, rw - 2, rh - 2);
          }
        });
        g.fillStyle = grain;
        g.fillRect(0, 0, f.width, f.height);
      },
      input(e) {
        if (e.type === "control") ages.forEach((_, i) => replay(i));
        if (e.type === "key") {
          const i = Number(e.key) - 1;
          if (i >= 0 && i < 6) replay(i);
        }
        if (e.type === "pointer" && e.phase === "up") {
          const x = e.x * canvas.clientWidth,
            y = e.y * canvas.clientHeight;
          const i = rects.findIndex(
            (r) => x >= r[0]! && x <= r[0]! + r[2]! && y >= r[1]! && y <= r[1]! + r[3]!,
          );
          if (i >= 0) replay(i);
        }
      },
    };
  },
} satisfies Study;
