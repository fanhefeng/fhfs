import type { Study } from "../types";
import { isPaused, Plate, clamp, generator, paper, surface } from "../family-b";

function plume() {
  const canvas = surface(470, 154),
    g = canvas.getContext("2d")!,
    rng = generator(1294);
  g.translate(39, 78);
  for (const side of [-1, 1])
    for (let i = 0; i < 860; i++) {
      const t = (i + rng()) / 860,
        axis = t * 365,
        bend = -14 * Math.sin(Math.PI * t);
      const width =
        Math.pow(Math.sin(Math.PI * t), 0.68) * (side === 1 ? 42 : 34) * (1 - 0.28 * t) +
        (1 - t) * 4;
      const down = t < 0.23 ? 1 - t / 0.23 : 0;
      const spread = width * (0.84 + rng() * 0.2),
        tip = side * spread + bend;
      const reach = spread * (0.57 + 0.82 * t) + (rng() - 0.5) * 17 * down;
      const band = Math.sin(t * 38 + side * 0.5 + (rng() - 0.5) * 0.24);
      const val = (band < -0.22 ? 87 : band < 0.08 ? 129 : 189) + rng() * 34 + down * 23;
      g.strokeStyle = `rgba(${val + 11},${val - 3},${val - 20},${down > 0.4 ? 0.35 : 0.81})`;
      g.lineWidth = 0.38 + rng() * 0.8;
      g.beginPath();
      g.moveTo(axis, bend);
      g.bezierCurveTo(
        axis + 5,
        bend + side * 14,
        axis + reach * 0.9,
        tip - side * 8,
        axis + reach,
        tip + (rng() - 0.5) * 6 * down,
      );
      g.stroke();
      if (t < 0.22) {
        g.strokeStyle = "rgba(188,174,152,.54)";
        g.beginPath();
        g.moveTo(axis + reach * 0.6, bend + side * spread * 0.7);
        g.quadraticCurveTo(
          axis + reach - 6,
          tip + side * 11,
          axis + reach + rng() * 17,
          tip + side * (10 + rng() * 10),
        );
        g.stroke();
      }
    }
  g.lineWidth = 2;
  g.strokeStyle = "#d9c9a9";
  g.beginPath();
  g.moveTo(-31, 6);
  g.quadraticCurveTo(120, -20, 363, -1);
  g.stroke();
  return canvas;
}
const study: Study = {
  hint: [
    "靠近羽毛移动指针或用手指掠过，让气流将它吹起。",
    "Brush close to the feather to stir the air and lift it.",
  ],
  controls: [{ kind: "button", id: "gust", label: ["吹一阵风", "Blow a gust"] }],
  keys: [" ", "ArrowLeft", "ArrowRight"],
  create(canvas) {
    const plate = new Plate(canvas),
      feather = plume(),
      grain = paper(plate.g, 120, 0.09);
    let x = 315,
      y = 180,
      vx = 9,
      vy = 0,
      tilt = -0.31,
      wind = 0,
      elapsed = 0,
      spin = 0,
      disturbed = false;
    return {
      draw(f) {
        const g = plate.begin(f, "#e7e2d9"),
          dt = isPaused(f) ? (disturbed ? 0.22 : 0) : Math.min(0.04, f.dt);
        disturbed = false;
        if (!f.reduced || wind > 0.1) {
          elapsed += dt;
          vy += dt * (12 - vy * 1.3);
          vx += dt * (Math.sin(elapsed * 1.3) * 6 - vx * 0.65);
          x = clamp(x + vx * dt, 95, 570);
          y = clamp(y + vy * dt, 68, 306);
          if (y >= 306) vy *= 0.6;
          spin *= Math.exp(-dt * 2.4);
          tilt += (Math.sin(elapsed * 0.8) * 0.2 - 0.28 - tilt) * dt * 1.2 + spin * dt;
          wind *= Math.exp(-dt * 1.55);
        }
        g.fillStyle = grain;
        g.fillRect(-330, -200, 1320, 840);
        const clearance = (310 - y) / 240;
        g.save();
        g.translate(x + 12 + 22 * clearance, y + 14 + 45 * clearance);
        g.rotate(tilt + 0.05);
        g.globalAlpha = 0.16 - 0.055 * clearance;
        g.filter = `blur(${3 + 8 * clearance}px) brightness(0.28)`;
        g.drawImage(feather, -78, -27, 156, 54);
        g.restore();
        g.save();
        g.translate(x, y);
        g.rotate(tilt);
        g.scale(1, 0.75 + 0.24 * Math.cos(elapsed * 0.8));
        g.drawImage(feather, -90, -31, 180, 61);
        g.restore();
      },
      input(e) {
        if (e.type === "control" || e.type === "key") {
          disturbed = true;
          wind = 1;
          vy = -64;
          vx += e.type === "key" && e.key === "ArrowLeft" ? -62 : 48;
          spin = 0.72;
        } else if (e.type === "pointer" && (e.phase === "move" || e.phase === "down")) {
          const [px, py] = plate.point(e.x, e.y);
          const dist = Math.hypot(x - px, y - py);
          if (dist > 130) return;
          const force = Math.max(0.12, 1 - dist / 130);
          vx = clamp(vx + e.dx * 780 * force, -120, 120);
          vy = clamp(
            vy + e.dy * 500 * force - (Math.abs(e.dx) + Math.abs(e.dy)) * 320 * force,
            -120,
            80,
          );
          spin = clamp(spin + e.dx * 18 * force, -2, 2);
          disturbed = true;
          wind = 1;
        }
      },
      readout: () => [
        `羽毛速度 ${((Math.hypot(vx, vy) * 11) / 156).toFixed(1)} cm/s`,
        `Feather speed · ${((Math.hypot(vx, vy) * 11) / 156).toFixed(1)} cm/s`,
      ],
    };
  },
};
export default study;
