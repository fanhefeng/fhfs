import type { Study } from "../types";
import { arrowKeys, brush, clamp, ellipse, paper, randomGenerator } from "./family-c";

const study: Study = {
  hint: [
    "在水中划动手指或移动指针，推动叶片。方向键可制造一股水流。",
    "Sweep through the water to push the blades. Arrow keys send a current.",
  ],
  keys: arrowKeys,
  controls: [{ kind: "button", id: "current", label: ["推动水流", "Send a current"] }],
  create(canvas) {
    const c = brush(canvas),
      rng = randomGenerator(17031);
    const motes = Array.from({ length: 95 }, () => [rng(), rng(), rng()] as const);
    const rays = Array.from({ length: 25 }, () => [rng() * 1.6 - 0.2, rng(), rng()] as const);
    const blades = Array.from({ length: 15 }, (_, i) => ({
      t: (i + 0.85) / 15.5,
      length: 0.42 + rng() * 0.3,
      phase: rng() * 6.28,
      offset: 0,
      velocity: 0,
    }));
    let clock = 0,
      pushAt = 0.5,
      push = 0;
    return {
      input(e) {
        if (e.type === "pointer" && (e.phase === "move" || e.phase === "down")) {
          pushAt = e.x;
          push = clamp((e.dx - e.dy * 0.45) * 85, -6, 6) || (e.phase === "down" ? 1.5 : 0);
        } else if (e.type === "key" || e.type === "control") {
          pushAt = 0.52;
          push = e.type === "key" && (e.key === "ArrowLeft" || e.key === "ArrowUp") ? -5 : 5;
        }
      },
      draw(f) {
        const { w, h, size } = paper(c, f);
        clock += f.reduced ? 0 : f.dt;
        const water = c.createLinearGradient(0, 0, w * 0.35, h);
        water.addColorStop(0, "#51a99c");
        water.addColorStop(0.32, "#286b6d");
        water.addColorStop(1, "#082a31");
        c.fillStyle = water;
        c.fillRect(0, 0, w, h);
        for (const [x, sizeFactor, a] of rays) {
          const top = (x + 0.015 * Math.sin(clock * 0.18 + 8 * a)) * w;
          const light = c.createLinearGradient(0, 0, 0, h);
          light.addColorStop(0, "rgba(169,255,220," + (0.04 + a * 0.08) + ")");
          light.addColorStop(1, "rgba(170,255,233,0)");
          c.fillStyle = light;
          c.beginPath();
          c.moveTo(top, 0);
          c.lineTo(top + w * (0.012 + 0.03 * sizeFactor), 0);
          c.lineTo(top - w * 0.3, h);
          c.lineTo(top - w * 0.44, h);
          c.closePath();
          c.fill();
        }
        const anchor = (t: number) => ({
          x: w * (0.13 + 0.95 * t) + size * 0.025 * Math.sin(t * 6 + clock * 0.36),
          y: h * (1.1 - 0.99 * Math.pow(t, 0.77)) + size * 0.019 * Math.sin(t * 7 - clock * 0.37),
        });
        c.beginPath();
        for (let i = 0; i <= 80; i++) {
          const p = anchor(i / 80);
          if (i === 0) c.moveTo(p.x, p.y);
          else c.lineTo(p.x, p.y);
        }
        c.lineWidth = size * 0.009;
        c.strokeStyle = "#67623a";
        c.stroke();
        for (const b of [...blades].reverse()) {
          const dt = Math.min(0.04, f.dt),
            a = anchor(b.t),
            reach = Math.exp(-8 * Math.abs(a.x / w - pushAt));
          if (dt === 0 && push !== 0) b.offset = clamp(b.offset + push * reach * 0.08, -0.78, 0.78);
          b.velocity += (push * reach * 8 - b.offset * 13 - b.velocity * 3.4) * dt;
          b.offset = clamp(b.offset + b.velocity * dt, -0.78, 0.78);
          const length = size * b.length * (1.07 - b.t * 0.45);
          const angle =
            -0.48 - 0.73 * (1 - b.t) + Math.sin(b.phase + clock * 0.47) * 0.09 + b.offset;
          c.save();
          c.translate(a.x, a.y);
          c.rotate(angle);
          const bulb = c.createLinearGradient(0, -size * 0.018, 0, size * 0.018);
          bulb.addColorStop(0, "#e4c369");
          bulb.addColorStop(0.43, "#a88842");
          bulb.addColorStop(1, "#62552b");
          c.fillStyle = bulb;
          ellipse(c, length * 0.072, 0, length * 0.08, length * 0.031, -0.1);
          const center = (u: number) =>
            length *
            (0.08 * Math.sin(u * 7.3 + b.phase + 0.4 * clock) * u +
              b.offset * u * u * 0.29 -
              0.13 * u * u);
          const width = (u: number) =>
            length * (0.059 + 0.018 * Math.sin(6.5 * u + b.phase)) * Math.sin(Math.PI * u) ** 0.78;
          const edge = (u: number, side: number, j: number) =>
            center(u) + side * width(u) * (j % 2 ? 0.91 : 1.04);
          c.beginPath();
          for (let j = 0; j <= 48; j++) {
            const u = j / 48;
            const x = length * (0.13 + u);
            if (j === 0) c.moveTo(x, center(u));
            else c.lineTo(x, edge(u, 1, j));
          }
          for (let j = 48; j >= 0; j--) {
            const u = j / 48;
            c.lineTo(length * (0.13 + u), edge(u, -1, j));
          }
          const skin = c.createLinearGradient(0, -length * 0.08, 0, length * 0.06);
          skin.addColorStop(0, "#777738");
          skin.addColorStop(0.4, "#c8b769");
          skin.addColorStop(0.59, "#a18c3d");
          skin.addColorStop(1, "#545729");
          c.fillStyle = skin;
          c.closePath();
          c.fill();
          for (let k = -3; k <= 3; k++) {
            c.beginPath();
            for (let j = 0; j <= 26; j++) {
              const u = j / 26,
                x = length * (0.13 + u),
                y = center(u) + (width(u) * k) / 4;
              if (!j) c.moveTo(x, y);
              else c.lineTo(x, y);
            }
            c.strokeStyle = k ? "rgba(79,79,29,.28)" : "rgba(238,216,115,.75)";
            c.lineWidth = 0.8;
            c.stroke();
          }
          c.restore();
        }
        push = f.dt === 0 ? 0 : push * Math.exp(-7 * f.dt);
        for (const [x, y, k] of motes) {
          c.fillStyle = "rgba(201,238,209," + (0.1 + k * 0.21) + ")";
          ellipse(
            c,
            (x * w + clock * k * 3) % w,
            (((y * h - clock * k * 2) % h) + h) % h,
            0.45 + k,
            0.45 + k,
          );
        }
      },
    };
  },
};
export default study;
