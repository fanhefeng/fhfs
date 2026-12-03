import type { Study } from "../types";
import { brush, clamp, ellipse, paper, randomGenerator, tau, type Point } from "./family-c";

function silk(seed: number) {
  const img = document.createElement("canvas");
  img.width = 170;
  img.height = 256;
  const p = brush(img),
    r = randomGenerator(seed);
  p.save();
  p.beginPath();
  p.ellipse(85, 128, 67, 108, -0.035, 0, tau);
  p.clip();
  p.fillStyle = "#c6c3b9";
  p.fillRect(0, 0, 170, 256);
  for (let i = 0; i < 7200; i++) {
    const x = 12 + r() * 146,
      y = 14 + r() * 224,
      angle = r() * 6.28,
      len = 3 + r() * 22;
    const value = Math.round(107 + r() * 140);
    p.strokeStyle =
      "rgba(" +
      value +
      "," +
      Math.round(value * 0.987) +
      "," +
      Math.round(value * 0.948) +
      "," +
      (0.13 + r() * 0.46) +
      ")";
    p.lineWidth = 0.35 + r() * 0.94;
    p.beginPath();
    p.moveTo(x, y);
    p.bezierCurveTo(
      x + Math.cos(angle + 0.9) * len * 0.4,
      y + Math.sin(angle + 0.9) * len * 0.4,
      x + Math.cos(angle) * len * 0.8,
      y + Math.sin(angle) * len * 0.8,
      x + Math.cos(angle + 0.4) * len,
      y + Math.sin(angle + 0.4) * len,
    );
    p.stroke();
  }
  p.restore();
  for (let i = 0; i < 220; i++) {
    const a = r() * tau,
      x = 85 + Math.cos(a) * 67,
      y = 128 + Math.sin(a) * 108;
    p.strokeStyle = "rgba(236,228,214," + (0.1 + r() * 0.38) + ")";
    p.lineWidth = 0.55;
    p.beginPath();
    p.moveTo(x, y);
    p.quadraticCurveTo(
      x + Math.cos(a) * 9,
      y + Math.sin(a) * 9,
      x - Math.sin(a) * r() * 13,
      y + Math.cos(a) * r() * 10,
    );
    p.stroke();
  }
  return img;
}

const study: Study = {
  hint: [
    "左右拖动绕看六枚蚕茧，移动灯光比较正面纤维和逆光轮廓。方向键可转动。",
    "Drag sideways to orbit six silk cocoons. Move the light between front and back. Arrow keys turn the cluster.",
  ],
  keys: ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"],
  controls: [
    {
      kind: "range",
      id: "light",
      label: ["背光", "Backlight"],
      min: 0,
      max: 100,
      step: 1,
      initial: 100,
    },
  ],
  create(canvas) {
    const c = brush(canvas),
      rand = randomGenerator(20377);
    const pods = [
      [-0.14, -0.13, -0.3, 0.136, -0.26],
      [0.02, -0.2, -0.17, 0.125, 0.14],
      [0.11, -0.03, -0.13, 0.143, 0.31],
      [-0.15, 0.07, 0.1, 0.152, 0.34],
      [0.05, 0.11, 0.23, 0.15, -0.22],
      [-0.01, 0.265, 0.41, 0.175, -0.3],
    ].map(([x, y, z, r, angle], i) => ({
      x: x!,
      y: y!,
      z: z!,
      r: r!,
      angle: angle!,
      image: silk(2070 + i),
    }));
    const web = Array.from({ length: 125 }, () => ({
      a: Math.floor(rand() * 6),
      b: Math.floor(rand() * 6),
      t: rand(),
      s: rand(),
      wind: rand() - 0.5,
    }));
    let yaw = 0.15,
      light = 100,
      clock = 0;
    return {
      input(e) {
        if (e.type === "control" && e.id === "light") light = e.value ?? light;
        else if (e.type === "pointer" && e.pressed && e.phase === "move") yaw += e.dx * 4.2;
        else if (e.type === "key") {
          if (e.key === "ArrowUp" || e.key === "ArrowDown")
            light = clamp(light + (e.key === "ArrowUp" ? 5 : -5), 0, 100);
          else yaw += e.key === "ArrowRight" ? 0.16 : -0.16;
        }
      },
      ranges() {
        return { light };
      },
      draw(f) {
        const { w, h, size } = paper(c, f);
        clock += f.reduced ? 0 : f.dt;
        const k = light / 100,
          g = c.createRadialGradient(
            w * (0.3 + 0.42 * k),
            h * 0.27,
            0,
            w * 0.5,
            h * 0.4,
            Math.max(w, h) * 0.83,
          );
        g.addColorStop(0, k > 0.55 ? "#b8a995" : "#d5cabc");
        g.addColorStop(0.55, "#92867a");
        g.addColorStop(1, "#645b54");
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
        const project = (p: (typeof pods)[number]) => {
          const x = p.x * Math.cos(yaw) + p.z * Math.sin(yaw) * 0.48,
            z = p.z * Math.cos(yaw) - p.x * Math.sin(yaw);
          return {
            x: w * 0.53 + x * size,
            y: h * 0.43 + p.y * size + size * 0.006 * Math.sin(clock * 0.68 + p.z * 8),
            depth: z,
            r: p.r * size * (0.91 + z * 0.3),
            angle: p.angle + Math.sin(yaw) * 0.14,
            image: p.image,
          };
        };
        const view = pods.map(project);
        c.save();
        c.filter = "blur(" + Math.max(1, size * 0.009) + "px)";
        for (const p of view) {
          c.fillStyle = "rgba(68,59,51," + (0.08 + 0.1 * k) + ")";
          ellipse(
            c,
            p.x - size * (0.14 + 0.15 * k),
            p.y - size * 0.015,
            p.r * 0.36,
            p.r * 0.71,
            p.angle,
          );
        }
        c.restore();
        function thread(a: Point, b: Point, tension: number, alpha: number) {
          c.beginPath();
          c.moveTo(a.x, a.y);
          c.quadraticCurveTo(
            (a.x + b.x) * 0.5 + tension * size * 0.03,
            (a.y + b.y) * 0.5 + Math.abs(tension) * size * 0.017,
            b.x,
            b.y,
          );
          c.strokeStyle = "rgba(242,233,210," + alpha + ")";
          c.lineWidth = Math.max(0.45, size * 0.001);
          c.stroke();
        }
        for (const strand of web) {
          const a = view[strand.a]!,
            b = view[strand.b]!,
            q = {
              x: a.x + (strand.t - 0.5) * a.r * 0.88,
              y: a.y - a.r * 0.3 - strand.s * a.r * 0.48,
            };
          if (strand.a === strand.b || strand.t < 0.18)
            thread(q, { x: w * 0.53 + (strand.s - 0.5) * size * 0.48, y: -5 }, strand.wind, 0.12);
          else
            thread(
              q,
              { x: b.x + (strand.s - 0.5) * b.r * 0.95, y: b.y - b.r * 0.35 },
              strand.wind,
              0.09,
            );
        }
        for (const p of [...view].sort((a, b) => a.depth - b.depth)) {
          c.save();
          c.translate(p.x, p.y);
          c.rotate(p.angle);
          c.drawImage(p.image, -p.r * 0.7, -p.r * 1.05, p.r * 1.4, p.r * 2.1);
          c.save();
          c.beginPath();
          c.ellipse(0, 0, p.r * 0.55, p.r * 0.88, -0.035, 0, tau);
          c.clip();
          const shade = c.createRadialGradient(
            -p.r * (0.22 + 0.3 * k),
            -p.r * 0.19,
            p.r * 0.08,
            p.r * 0.12,
            0,
            p.r * 0.91,
          );
          shade.addColorStop(0, "rgba(255,248,229," + (0.42 - 0.16 * k) + ")");
          shade.addColorStop(0.53, "rgba(113,102,91," + (0.09 + 0.11 * k) + ")");
          shade.addColorStop(0.82, "rgba(99,88,78," + (0.19 + 0.13 * k) + ")");
          shade.addColorStop(1, "rgba(255,242,208," + (0.18 + 0.49 * k) + ")");
          c.fillStyle = shade;
          c.fillRect(-p.r, -p.r * 1.1, p.r * 2, p.r * 2.2);
          c.restore();
          c.restore();
        }
      },
    };
  },
};
export default study;
