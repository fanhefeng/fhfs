import type { Study } from "../types";
import { arrowKeys, brush, clamp, paper, randomGenerator, tau } from "./family-c";

type Dot = { x: number; y: number; z: number; glow: number; water: boolean };
const length = 18;
function carve() {
  const r = randomGenerator(22621),
    points: Dot[] = [];
  const center = (z: number) => [
    Math.sin((z * tau) / length) * 0.57 + 0.17 * Math.sin((3 * z * tau) / length),
    Math.cos((z * tau) / length) * 0.21,
  ];
  const ceiling = (a: number, z: number) =>
    1.12 +
    0.11 * Math.sin(4 * a + z * 0.63) +
    0.13 * Math.sin(9 * a - z * 0.5) +
    0.09 * Math.cos(15 * a + z);
  for (let i = 0; i < 32800; i++) {
    const z = r() * length,
      a = r() * tau,
      rough = ceiling(a, z) + r() * 0.09,
      [cx, cy] = center(z);
    const x = cx! + Math.cos(a) * rough * 1.73;
    let y = cy! + Math.sin(a) * rough,
      water = false;
    if (y > 0.66) {
      water = true;
      y = 0.73 + 0.01 * Math.sin(x * 26 + z * 9);
    }
    points.push({ x, y, z, glow: 0.38 + r() * 0.62, water });
  }
  for (let i = 0; i < 43; i++) {
    const z = r() * length,
      [cx, cy] = center(z),
      x = cx! + (r() - 0.5) * 2.65,
      base = cy! - 0.97 + r() * 0.1,
      extent = 0.15 + r() * 0.55,
      breadth = 0.035 + r() * 0.085;
    for (let j = 0; j < 84; j++) {
      const t = r(),
        a = r() * tau;
      points.push({
        x: x + breadth * (1 - t) * Math.cos(a),
        y: base + t * extent,
        z: z + breadth * (1 - t) * Math.sin(a),
        glow: 0.48 + r() * 0.49,
        water: false,
      });
    }
  }
  return { points, center };
}

const study: Study = {
  hint: [
    "轻点或按 Enter 发出声波，让洞壁、岩笋和水池在黑暗中显形。滑动改变速度，指针或方向键控制方向。",
    "Tap or press Enter to echolocate the cave, stalactites and pools. Scroll or swipe to change speed; steer with the pointer or arrow keys.",
  ],
  keys: [...arrowKeys, "Enter", " "],
  wheel: true,
  controls: [
    { kind: "button", id: "ping", label: ["发出声波", "Send a ping"] },
    {
      kind: "range",
      id: "speed",
      label: ["飞行速度", "Flight speed"],
      min: 0,
      max: 100,
      step: 1,
      initial: 31,
    },
  ],
  create(canvas) {
    const c = brush(canvas),
      { points, center } = carve();
    let pos = 1,
      speed = 31,
      tx = 0,
      ty = 0,
      sx = 0,
      sy = 0,
      clock = 0,
      moved = 0,
      total = 1;
    // A partially travelled introductory ping makes the first frame readable.
    const pings = [{ z: 1, x: 0, y: 0, age: 1.18 }];
    const palette = Array.from(
      { length: 18 },
      (_, i) =>
        "rgb(" +
        Math.round(4 + i * 7.1) +
        "," +
        Math.round(14 + i * 12.1) +
        "," +
        Math.round(21 + i * 12.4) +
        ")",
    );
    function ping() {
      if (pings.length > 4) pings.shift();
      pings.push({ z: pos, x: sx, y: sy, age: 0 });
      total++;
    }
    return {
      input(e) {
        if (e.type === "pointer") {
          if (e.phase === "down") moved = 0;
          if (e.phase === "move") {
            tx = (e.x - 0.5) * 0.68;
            ty = (e.y - 0.5) * 0.39;
            if (e.pressed) {
              moved += Math.abs(e.dx) + Math.abs(e.dy);
              speed = clamp(speed - e.dy * 95, 0, 100);
            }
          }
          if (e.phase === "up" && moved < 0.035) ping();
        } else if (e.type === "control") {
          if (e.id === "ping") ping();
          else speed = clamp(e.value ?? 31, 0, 100);
        } else if (e.type === "wheel") speed = clamp(speed + e.delta * 0.059, 0, 100);
        else if (e.key === "Enter" || e.key === " ") ping();
        else if (e.key === "ArrowLeft" || e.key === "ArrowRight")
          tx = clamp(tx + (e.key === "ArrowRight" ? 0.13 : -0.13), -0.55, 0.55);
        else ty = clamp(ty + (e.key === "ArrowDown" ? 0.08 : -0.08), -0.35, 0.35);
      },
      ranges: () => ({ speed: Math.round(speed) }),
      readout() {
        return [
          "声波 " + total + " · 速度 " + Math.round(speed) + "%",
          "Calls " + total + " · speed " + Math.round(speed) + "%",
        ];
      },
      draw(f) {
        const { w, h, size } = paper(c, f),
          dt = Math.min(0.06, f.dt);
        clock += f.reduced ? 0 : dt;
        if (!f.reduced) pos += dt * speed * 0.023;
        const follow = dt === 0 ? 1 : 1 - Math.exp(-6 * dt);
        sx += (tx - sx) * follow;
        sy += (ty - sy) * follow;
        for (let i = pings.length - 1; i >= 0; i--) {
          const p = pings[i]!;
          if (dt === 0 && p.age === 0) p.age = 0.78;
          if (!f.reduced || total > 1) p.age += dt;
          if (p.age > 5) pings.splice(i, 1);
        }
        c.fillStyle = "#03060a";
        c.fillRect(0, 0, w, h);
        const ref = center(pos),
          cx = ref[0]! + sx,
          cy = ref[1]! + sy,
          focus = size * 0.82;
        const peek = center(pos + 2);
        const aimX = (peek[0]! - ref[0]!) * 0.25 + sx * 0.38,
          aimY = sy * 0.32;
        // Batch same-colour points into one path to avoid setting paint state for every point.
        const bins = palette.map(() => new Path2D());
        const calls = pings.map((p) => {
          const at = center(p.z);
          return { ...p, cx: at[0]! + p.x, cy: at[1]! + p.y };
        });
        for (const p of points) {
          const dz = (((p.z - pos) % length) + length) % length;
          if (dz < 0.23 || dz > 13) continue;
          const x = p.x - cx,
            y = p.y - cy,
            u = w * 0.5 + focus * (x / dz - aimX),
            v = h * 0.5 + focus * (y / dz - aimY);
          if (u < 0 || v < 0 || u >= w || v >= h) continue;
          let light = calls.length ? 0.045 + 0.038 * p.glow : 0.006;
          for (const pulse of calls) {
            const z = dz + pos - pulse.z,
              rad = Math.hypot(p.x - pulse.cx, p.y - pulse.cy, z),
              diff = pulse.age * 3.9 - rad;
            if (diff > -0.65 && diff < 5.2) {
              const amp = diff < 0 ? Math.exp(diff * 4.3) : Math.exp(-diff * 0.34);
              light += amp * p.glow * 2.12 * (0.9 + 0.1 * Math.cos(diff * 11));
            }
          }
          if (p.water) light *= 0.63 + 0.23 * Math.sin(p.x * 25 + p.z * 6 + clock * 1.4);
          const level = Math.min(17, Math.floor(Math.pow(light, 0.66) * 19));
          if (level < 2) continue;
          const radius = clamp((size * 0.0093) / dz, 1.02, 3.8);
          bins[level]!.rect(u, v, radius, radius * (p.water ? 0.55 : 1));
        }
        bins.forEach((b, i) => {
          if (i) {
            c.fillStyle = palette[i]!;
            c.fill(b);
          }
        });
        for (let i = 0; i < 5; i++) {
          const z = 3 + i * 1.51,
            x = Math.sin(clock * 0.81 + i * 2.15) * 0.84,
            y = -0.33 + 0.2 * Math.sin(clock * 1.3 + i),
            fly = w * 0.5 + ((x - sx) * focus) / z;
          const light = pings.reduce(
            (sum, p) => sum + Math.exp(-((p.age * 3.9 - z) ** 2) * 1.3),
            0,
          );
          if (light < 0.03) continue;
          const span = (size * 0.081) / z;
          c.strokeStyle = "rgba(123,207,217," + clamp(light) + ")";
          c.lineWidth = 1.1;
          const yy = h * 0.5 + ((y - sy) * focus) / z,
            wing = Math.cos(clock * 8 + i) * span * 0.54;
          c.beginPath();
          c.moveTo(fly - span, yy + wing);
          c.quadraticCurveTo(fly - span * 0.49, yy - span * 0.21, fly, yy);
          c.quadraticCurveTo(fly + span * 0.45, yy - span * 0.21, fly + span, yy + wing);
          c.stroke();
        }
      },
    };
  },
};
export default study;
