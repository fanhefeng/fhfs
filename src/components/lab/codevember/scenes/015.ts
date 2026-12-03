import type { Study } from "../types";
import { isPaused, Plate, TAU, clamp, generator, oval, paper, surface } from "../family-b";

const W = 660,
  H = 440,
  horizon = 257,
  vp = 314;
function ridge(x: number, layer: number) {
  const amps = [29, 34, 22];
  return (
    horizon -
    (12 +
      amps[layer]! *
        (0.5 + 0.5 * Math.sin(x * 0.01 + layer * 0.8)) *
        (0.6 + 0.4 * Math.cos(x * 0.017 - layer))) -
    12 * Math.max(0, 1 - Math.abs(x - vp) / 360) * Math.sin(x * 0.025 + layer * 0.9)
  );
}
function landscape() {
  const c = surface(W, H),
    g = c.getContext("2d")!,
    rng = generator(151);
  g.fillStyle = "#e8dbc4";
  g.fillRect(0, 0, W, H);
  for (let i = 0; i < 2950; i++) {
    let x = rng() * W,
      y = rng() * (horizon + 1),
      len = 6 + rng() * 86;
    let dx = (x - 459) / 93,
      dy = (y - 136) / 85;
    g.strokeStyle = `rgba(66,59,48,${clamp(Math.hypot(dx, dy) - 0.4, 0.07, 0.69) * (0.12 + 0.28 * rng())})`;
    g.lineWidth = 0.27 + rng() * 0.65;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + len * 0.6, y + rng() * 0.8, x + len, y + (rng() - 0.5) * 1.3);
    g.stroke();
  }
  const glow = g.createRadialGradient(459, 136, 13, 459, 136, 84);
  glow.addColorStop(0, "#ffcf8c");
  glow.addColorStop(0.45, "rgba(255,197,131,.6)");
  glow.addColorStop(1, "rgba(255,204,151,0)");
  oval(g, 459, 136, 84, 84, glow);
  for (let i = 0; i < 78; i++) {
    const a = (i * TAU) / 78,
      inner = 27 + rng() * 5,
      outer = 39 + rng() * 17;
    g.strokeStyle = "rgba(155,78,39,.56)";
    g.lineWidth = 0.65;
    g.beginPath();
    g.moveTo(459 + Math.cos(a) * inner, 136 + Math.sin(a) * inner);
    g.lineTo(459 + Math.cos(a) * outer, 136 + Math.sin(a) * outer);
    g.stroke();
  }
  oval(g, 459, 136, 24, 24, "#be7845");
  oval(g, 459, 136, 22.4, 22.4, "#efa366");
  for (let layer = 0; layer < 3; layer++) {
    const contour = new Path2D();
    contour.moveTo(0, horizon + 3);
    for (let x = 0; x <= W; x += 2) contour.lineTo(x, ridge(x, layer));
    contour.lineTo(W, horizon + 3);
    contour.closePath();
    g.fillStyle = ["#b7ac95", "#c1b5a1", "#ab9e86"][layer]!;
    g.fill(contour);
    g.save();
    g.clip(contour);
    for (let i = 0; i < 1300; i++) {
      const x = rng() * W,
        y = 185 + rng() * 80,
        len = 3 + rng() * 30;
      g.strokeStyle = `rgba(56,51,41,${0.12 + rng() * 0.46})`;
      g.lineWidth = 0.46;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + len, y + len * (0.08 + 0.2 * Math.sin(x * 0.023 + layer)));
      g.stroke();
    }
    g.restore();
  }
  g.fillStyle = "#e0d3ba";
  g.fillRect(0, horizon, W, H - horizon);
  for (let i = 0; i < 3000; i++) {
    const y = horizon + rng() * (H - horizon),
      x = rng() * W;
    g.fillStyle = `rgba(91,76,57,${0.08 + rng() * 0.38})`;
    g.fillRect(x, y, rng() ** 2 * (2 + (y - horizon) * 0.3) + 1, 0.42 + rng() * 0.54);
  }
  g.fillStyle = paper(g, 1515, 0.06);
  g.fillRect(0, 0, W, H);
  return c;
}
const study: Study = {
  hint: [
    "向上拖动或滚动前进。追逐路面上随热流晃动的倒影。",
    "Scroll or drag up to drive toward the trembling reflection on the hot road.",
  ],
  controls: [
    { kind: "button", id: "drive", label: ["向前行驶", "Drive forward"] },
    { kind: "button", id: "reset", label: ["回到起点", "Return to start"] },
  ],
  keys: ["ArrowUp", "ArrowDown", " "],
  wheel: true,
  create(canvas) {
    const plate = new Plate(canvas),
      plateImage = landscape(),
      grain = paper(plate.g, 143, 0.075);
    let travelled = 0,
      speed = 0,
      phase = 0,
      manualStep = 0;
    function pole(g: CanvasRenderingContext2D, x: number, y: number, z: number) {
      const height = 145 * z;
      g.strokeStyle = "#4d4438";
      g.lineWidth = Math.max(0.6, 3.2 * z);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y - height);
      g.stroke();
      g.lineWidth = Math.max(0.7, 2.5 * z);
      g.beginPath();
      g.moveTo(x - 15 * z, y - height + 5 * z);
      g.lineTo(x + 15 * z, y - height + 5 * z);
      g.stroke();
      for (let j = -1; j <= 1; j++) {
        g.fillStyle = "#3c382c";
        g.fillRect(x + j * 10 * z - 1.4 * z, y - height + z, 2.8 * z, 4 * z);
      }
    }
    return {
      draw(f) {
        const g = plate.begin(f, "#e4d8c1"),
          dt = isPaused(f) ? 0 : Math.min(f.dt, 0.08);
        if (isPaused(f)) travelled = Math.max(0, travelled + manualStep);
        manualStep = 0;
        speed *= Math.exp(-dt * 2);
        travelled = Math.max(0, travelled + speed * dt);
        if (!f.reduced) phase += dt;
        g.drawImage(plateImage, 0, 0);
        g.save();
        const road = new Path2D();
        road.moveTo(vp - 2, horizon);
        road.lineTo(vp + 2, horizon);
        road.lineTo(526, H);
        road.lineTo(85, H);
        road.closePath();
        g.fillStyle = "#6b6459";
        g.fill(road);
        g.clip(road);
        const asphalt = g.createLinearGradient(0, horizon, 0, H);
        asphalt.addColorStop(0, "#c6bca8");
        asphalt.addColorStop(0.36, "#8d8271");
        asphalt.addColorStop(1, "#4a463e");
        g.fillStyle = asphalt;
        g.fillRect(0, horizon, W, H);
        g.fillStyle = grain;
        g.fillRect(0, horizon, W, H);
        g.restore();
        g.strokeStyle = "#f2e7ce";
        g.lineWidth = 3;
        for (const x of [94, 516]) {
          g.beginPath();
          g.moveTo(vp, horizon);
          g.lineTo(x, H);
          g.stroke();
        }
        const depth = (z: number) => 1 / (z + 0.27);
        for (let i = 0; i < 22; i++) {
          const off = i + 1 - ((travelled * 0.04) % 1),
            a = depth(off),
            b = depth(off + 0.32);
          g.fillStyle = "#e8dfca";
          g.beginPath();
          g.moveTo(vp - a * 2, horizon + a * 215);
          g.lineTo(vp + a * 2, horizon + a * 215);
          g.lineTo(vp + b * 1.8, horizon + b * 215);
          g.lineTo(vp - b * 1.8, horizon + b * 215);
          g.fill();
        }
        const positions = [];
        for (let i = 0; i < 16; i++) {
          const z = depth(i + 0.2 - ((travelled * 0.009) % 1) + 1);
          positions.push({ x: vp + 205 * z, y: horizon + 90 * z, z });
        }
        for (let i = positions.length - 1; i >= 0; i--) {
          const p = positions[i]!;
          pole(g, p.x, p.y, p.z);
          if (i + 1 < positions.length) {
            const b = positions[i + 1]!;
            for (const sign of [-1, 1]) {
              g.strokeStyle = "#5c5242";
              g.lineWidth = Math.max(0.4, p.z * 0.85);
              g.beginPath();
              g.moveTo(p.x + sign * 10 * p.z, p.y - 141 * p.z);
              g.quadraticCurveTo(
                (p.x + b.x) / 2,
                (p.y + b.y) / 2 - (117 * (p.z + b.z)) / 2,
                b.x + sign * 10 * b.z,
                b.y - 141 * b.z,
              );
              g.stroke();
            }
          }
        }
        g.save();
        for (let j = 0; j < 20; j++) {
          const ripple = Math.sin(phase * 2 + j * 1.3) * 1.5 + Math.sin(j * 0.44 + phase) * 2;
          g.globalAlpha = 0.48 * (1 - j / 21);
          const span = 119 - j * 2 + Math.sin(j * 1.7 + phase) * 12;
          g.drawImage(
            plateImage,
            vp - span / 2 + ripple,
            horizon - 2 - j * 1.3,
            span,
            1.4,
            vp - span / 2 - ripple,
            horizon + j * 0.72 + 1,
            span,
            1.1,
          );
        }
        g.restore();
      },
      input(e) {
        if (e.type === "wheel") {
          speed = clamp(speed + e.delta * 0.32, -18, 150);
          manualStep += e.delta * 0.12;
        } else if (e.type === "pointer" && e.pressed) {
          speed = clamp(speed - e.dy * 830, -18, 150);
          manualStep -= e.dy * 145;
        } else if (e.type === "control") {
          if (e.id === "reset") travelled = speed = manualStep = 0;
          else {
            speed = 105;
            manualStep += 12;
          }
        } else if (e.type === "key") {
          speed = e.key === "ArrowDown" ? -15 : 95;
          manualStep += e.key === "ArrowDown" ? -5 : 10;
        }
      },
      readout: () => [`已行驶 ${Math.floor(travelled)} m`, `Distance ${Math.floor(travelled)} m`],
    };
  },
};
export default study;
