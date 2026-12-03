import type { Study } from "../types";
import { isPaused, Plate, TAU, clamp, generator, oval, paper, surface } from "../family-b";

type Pt = { x: number; y: number; ring: number };
function walk() {
  const points: Pt[] = [];
  const cx = 332,
    cy = 207;
  const add = (x: number, y: number, ring: number) => points.push({ x, y, ring });
  for (let i = 0; i <= 22; i++) add(cx - 16, 409 - i * 2, 0);
  for (let k = 0; k < 7; k++) {
    const r = 151 - 17 * k,
      gap = Math.asin(16 / r),
      forward = k % 2 === 0;
    const from = forward ? Math.PI / 2 + gap : Math.PI / 2 - gap;
    const dir = forward ? 1 : -1,
      count = Math.round((r * TAU) / 2);
    const start = points[points.length - 1]!;
    const startX = cx + Math.cos(from) * r,
      startY = cy + Math.sin(from) * r;
    if (k > 0) {
      const side = forward ? -1 : 1;
      for (let j = 1; j <= 19; j++) {
        const u = j / 19;
        add(
          start.x + (startX - start.x) * u + 11 * side * Math.sin(Math.PI * u),
          start.y + (startY - start.y) * u,
          k,
        );
      }
    }
    for (let j = 0; j <= count; j++) {
      const a = from + (dir * (TAU - 2 * gap) * j) / count;
      add(cx + r * Math.cos(a), cy + r * Math.sin(a), k + 1);
    }
  }
  const tip = points[points.length - 1]!;
  for (let i = 1; i <= 35; i++) {
    const u = i / 35;
    add(tip.x + (cx - tip.x) * u - 12 * Math.sin(Math.PI * u), tip.y + (cy - tip.y) * u, 7);
  }
  return points;
}
function sand(points: Pt[]) {
  const canvas = surface(660, 440),
    g = canvas.getContext("2d")!,
    rng = generator(613);
  g.fillStyle = "#e4dbca";
  g.fillRect(0, 0, 660, 440);
  g.fillStyle = paper(g, 332, 0.09);
  g.fillRect(0, 0, 660, 440);
  const guide = new Path2D();
  for (const p of points) guide.lineTo(p.x, p.y);
  g.lineJoin = "round";
  g.lineCap = "round";
  g.lineWidth = 4;
  g.strokeStyle = "rgba(123,106,82,.36)";
  g.stroke(guide);
  g.save();
  g.translate(-1.6, -1.4);
  g.lineWidth = 1.7;
  g.strokeStyle = "rgba(255,246,218,.86)";
  g.stroke(guide);
  g.restore();
  for (const [x, y, r] of [
    [74, 132, 27],
    [112, 105, 15],
    [572, 218, 17],
    [561, 273, 8],
    [291, 387, 8],
  ] as const) {
    g.save();
    g.translate(x, y);
    g.rotate(-0.5);
    for (let i = 3; i > 0; i--) {
      g.beginPath();
      g.ellipse(0, 0, r + 5 * i, r * 0.7 + 4 * i, 0, 0, TAU);
      g.strokeStyle = "rgba(132,113,89,.27)";
      g.lineWidth = 0.9;
      g.stroke();
    }
    g.shadowColor = "rgba(52,47,35,.36)";
    g.shadowBlur = 4;
    g.shadowOffsetY = 5;
    const grad = g.createRadialGradient(-r * 0.24, -r * 0.4, 1, 0, 0, r);
    grad.addColorStop(0, "#afb179");
    grad.addColorStop(0.53, "#687045");
    grad.addColorStop(1, "#393c30");
    oval(g, 0, 0, r, r * 0.76, grad);
    g.shadowColor = "transparent";
    g.beginPath();
    g.ellipse(0, 0, r, r * 0.76, 0, 0, TAU);
    g.clip();
    for (let i = 0; i < 440; i++) {
      g.fillStyle = rng() > 0.46 ? "rgba(246,237,185,.31)" : "rgba(18,28,15,.38)";
      g.fillRect((rng() - 0.5) * r * 2, (rng() - 0.5) * r * 1.65, 0.8 + rng() * 2, 0.65 + rng());
    }
    g.restore();
  }
  return canvas;
}
const study: Study = {
  hint: [
    "按住耙头或点击路径，沿沙槽向内或向外拖动。松手后沙纹缓缓回落。",
    "Pick up the rake or touch a path. Follow the lane inward or outward and watch the sand settle.",
  ],
  controls: [
    { kind: "button", id: "walk", label: ["漫步或暂停", "Walk or pause"] },
    { kind: "button", id: "reset", label: ["抚平沙地", "Smooth the sand"] },
  ],
  keys: [" ", "ArrowRight", "ArrowLeft"],
  create(canvas) {
    const plate = new Plate(canvas),
      points = walk(),
      ground = sand(points),
      bed = surface(660, 440),
      tracks = bed.getContext("2d")!;
    let at = 0,
      decayTime = 0,
      direction = 1,
      auto = false,
      held = false,
      pendingWalk = false;
    function trace(first: number, last: number) {
      const trail = new Path2D();
      for (let i = first; i <= last; i++) trail.lineTo(points[i]!.x, points[i]!.y);
      tracks.lineCap = "round";
      tracks.lineJoin = "round";
      for (const [width, color, offset] of [
        [7, "#c6baa4", 0],
        [4, "#aaa08b", 0.5],
        [2.3, "#887d69", 0.5],
        [1.5, "#f2ebd9", 2.4],
      ] as const) {
        tracks.save();
        tracks.translate(-offset, -offset);
        tracks.lineWidth = width;
        tracks.strokeStyle = color;
        tracks.stroke(trail);
        tracks.restore();
      }
    }
    function step(amount: number) {
      const old = Math.floor(at);
      at = clamp(at + amount, 0, points.length - 1);
      const end = Math.floor(at);
      if (old !== end) trace(Math.min(old, end), Math.max(old, end));
    }
    return {
      draw(f) {
        const g = plate.begin(f, "#e4dbca");
        if (isPaused(f) && pendingWalk) {
          step(direction * 45);
          auto = false;
          if (at === 0 || at === points.length - 1) direction *= -1;
        }
        pendingWalk = false;
        if (auto && !isPaused(f)) {
          step(direction * f.dt * 91);
          if (at === 0 || at >= points.length - 1) {
            auto = false;
            direction *= -1;
          }
        }
        if (!isPaused(f)) decayTime += f.dt;
        if (decayTime > 0.2) {
          tracks.save();
          tracks.globalCompositeOperation = "destination-out";
          tracks.fillStyle = `rgba(0,0,0,${1 - Math.exp(-decayTime * 0.29)})`;
          tracks.fillRect(0, 0, 660, 440);
          tracks.restore();
          decayTime = 0;
        }
        g.drawImage(ground, 0, 0);
        g.drawImage(bed, 0, 0);
        const i = Math.floor(at),
          p = points[i]!,
          n = points[Math.min(i + 4, points.length - 1)]!;
        g.save();
        g.translate(p.x, p.y);
        g.rotate(Math.atan2(n.y - p.y, n.x - p.x));
        g.shadowColor = "#74654c";
        g.shadowBlur = 4;
        g.shadowOffsetY = 2;
        g.fillStyle = "#74593b";
        g.fillRect(-19, -1.5, 19, 3);
        g.fillStyle = "#a78050";
        g.fillRect(-1, -6, 3, 12);
        for (let j = -5; j <= 5; j += 2.5) g.fillRect(1, j, 4, 1);
        g.restore();
      },
      input(e) {
        if (e.type === "control") {
          if (e.id === "walk") {
            auto = !auto;
            pendingWalk = true;
          } else {
            at = 0;
            tracks.clearRect(0, 0, 660, 440);
            direction = 1;
            auto = false;
          }
        } else if (e.type === "key") {
          if (e.key === " ") {
            auto = !auto;
            pendingWalk = true;
          } else {
            auto = false;
            step(e.key === "ArrowRight" ? 28 : -28);
          }
        } else if (e.type === "pointer") {
          const [x, y] = plate.point(e.x, e.y),
            p = points[Math.floor(at)]!;
          if (e.phase === "down") {
            held = Math.hypot(p.x - x, p.y - y) < 32;
            if (!held) {
              let nearest = 12;
              for (let i = 0; i < points.length; i++) {
                const q = points[i]!;
                const d = Math.hypot(q.x - x, q.y - y);
                if (d < nearest) {
                  at = i;
                  nearest = d;
                  held = true;
                }
              }
            }
            if (held) auto = false;
          }
          if (held && e.pressed) {
            let best = Math.floor(at),
              dist = 20;
            for (
              let i = Math.max(0, best - 30), max = Math.min(points.length - 1, best + 30);
              i <= max;
              i++
            ) {
              const d = Math.hypot(points[i]!.x - x, points[i]!.y - y);
              if (d < dist) {
                best = i;
                dist = d;
              }
            }
            step(best - at);
          }
          if (e.phase === "up" || e.phase === "cancel") held = false;
        }
      },
      readout: () => [
        `${points[Math.floor(at)]!.ring ? "第 " + points[Math.floor(at)]!.ring + " 环" : "入口"} · ${Math.round((100 * at) / (points.length - 1))}%`,
        `${points[Math.floor(at)]!.ring ? "Circuit " + points[Math.floor(at)]!.ring : "Gate"} · ${Math.round((100 * at) / (points.length - 1))}%`,
      ],
    };
  },
};
export default study;
