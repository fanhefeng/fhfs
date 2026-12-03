import type { Study } from "../types";
import { arrowKeys, brush, clamp, ellipse, paper, randomGenerator, tau } from "./family-c";

const study: Study = {
  hint: [
    "提起水晶再放手；抛出时链条会拉紧。轻点或按空格旋转，方向键推动。",
    "Lift and release the crystal, or throw it to pull the chain taut. Tap or press Space to spin. Arrow keys push.",
  ],
  keys: [...arrowKeys, "Enter", " "],
  controls: [
    { kind: "button", id: "drop", label: ["提起并释放", "Lift and drop"] },
    { kind: "button", id: "spin", label: ["旋转水晶", "Spin crystal"] },
  ],
  create(canvas) {
    const c = brush(canvas),
      rng = randomGenerator(18211),
      count = 14;
    const rope = Array.from({ length: count }, (_, i) => ({
      x: (0.037 * i) / count,
      y: -0.13 + (0.66 * i) / (count - 1),
      px: (0.037 * i) / count,
      py: -0.13 + (0.66 * i) / (count - 1),
    }));
    const bob = rope[count - 1]!;
    const wallMarks = Array.from({ length: 170 }, () => [rng(), rng(), rng()] as const);
    let spin = 0.25,
      rotation = 0.45,
      aspect = 1.4,
      holding = false,
      moved = 0;
    let tx = 0,
      ty = 0.45,
      deltaX = 0,
      deltaY = 0;
    function drop() {
      holding = false;
      bob.x = 0.21;
      bob.y = 0.12;
      bob.px = 0.205;
      bob.py = 0.115;
    }
    return {
      input(e) {
        if (e.type === "pointer") {
          if (e.phase === "down") {
            holding = true;
            moved = 0;
            tx = (e.x - 0.5) * aspect;
            ty = e.y;
            deltaX = deltaY = 0;
          } else if (e.phase === "move" && holding) {
            tx = (e.x - 0.5) * aspect;
            ty = e.y;
            moved += Math.abs(e.dx) + Math.abs(e.dy);
            deltaX = e.dx * aspect;
            deltaY = e.dy;
          } else if ((e.phase === "up" || e.phase === "cancel") && holding) {
            holding = false;
            bob.px = bob.x - clamp(deltaX, -0.095, 0.095);
            bob.py = bob.y - clamp(deltaY, -0.095, 0.095);
            if (moved < 0.022) {
              spin += 3.8;
              rotation += 0.19;
            }
          }
        } else if (e.type === "control" || e.type === "key") {
          const id = e.type === "control" ? e.id : e.key;
          if (id === "drop" || id === "Enter") drop();
          else if (id === "spin" || id === " ") {
            spin += 4.5;
            rotation += 0.34;
          } else if (id === "ArrowLeft" || id === "ArrowRight")
            bob.px = bob.x + (id === "ArrowLeft" ? 0.04 : -0.04);
          else if (id === "ArrowUp" || id === "ArrowDown")
            bob.py = bob.y + (id === "ArrowUp" ? 0.06 : -0.035);
        }
      },
      draw(f) {
        const { w, h, size } = paper(c, f);
        aspect = w / h;
        const substeps = Math.max(1, Math.ceil(Math.min(0.05, f.dt) * 90));
        const dt = Math.min(f.dt, 0.05) / substeps;
        for (let k = 0; k < substeps; k++) {
          for (let i = 1; i < count; i++) {
            const n = rope[i]!,
              vx = (n.x - n.px) * 0.994,
              vy = (n.y - n.py) * 0.994;
            n.px = n.x;
            n.py = n.y;
            n.x += vx;
            n.y += vy + 2.2 * dt * dt;
          }
          for (let pass = 0; pass < 9; pass++) {
            if (holding) {
              bob.x = tx;
              bob.y = ty;
            }
            for (let i = 1; i < count; i++) {
              const a = rope[i - 1]!,
                b = rope[i]!,
                dx = b.x - a.x,
                dy = b.y - a.y;
              const distance = Math.hypot(dx, dy) || 0.001,
                correction = (distance - 0.69 / (count - 1)) / distance;
              const wa = i === 1 ? 0 : 1,
                wb = i === count - 1 ? (holding ? 0 : 0.23) : 1;
              if (wa + wb === 0) continue;
              a.x += (dx * correction * wa) / (wa + wb);
              a.y += (dy * correction * wa) / (wa + wb);
              b.x -= (dx * correction * wb) / (wa + wb);
              b.y -= (dy * correction * wb) / (wa + wb);
            }
          }
        }
        rotation += spin * f.dt;
        spin *= Math.exp(-f.dt * 1.2);
        const wall = c.createLinearGradient(0, 0, w, h * 0.8);
        wall.addColorStop(0, "#bab8b1");
        wall.addColorStop(0.46, "#f2ecda");
        wall.addColorStop(1, "#c4beb4");
        c.fillStyle = wall;
        c.fillRect(0, 0, w, h);
        c.save();
        c.translate(w * 0.44, h * 0.45);
        c.rotate(0.39);
        for (let i = -3; i <= 3; i++) {
          const x = i * size * 0.72,
            g = c.createLinearGradient(x - size * 0.16, 0, x + size * 0.19, 0);
          g.addColorStop(0, "rgba(83,83,89,0)");
          g.addColorStop(0.48, "rgba(115,112,112,.21)");
          g.addColorStop(0.78, "rgba(255,248,220,.23)");
          g.addColorStop(1, "rgba(255,248,220,0)");
          c.fillStyle = g;
          c.fillRect(x - size * 0.16, -h * 2, size * 0.35, h * 4);
        }
        c.restore();
        for (const [x, y, k] of wallMarks) {
          c.fillStyle = "rgba(103,97,89," + (0.02 + 0.045 * k) + ")";
          c.fillRect(x * w, y * h, 1 + k, 1 + k);
        }
        const cx = w * 0.5 + bob.x * h,
          cy = bob.y * h,
          r = size * 0.159;
        const swing = Math.atan2(bob.x - rope[count - 2]!.x, bob.y - rope[count - 2]!.y);
        c.save();
        c.translate(cx - r * 0.65, cy + r * 1.05);
        c.rotate(0.25 - swing * 0.38);
        c.fillStyle = "rgba(100,98,99,.20)";
        ellipse(c, 0, 0, r * 0.48, r * 0.95);
        c.restore();
        for (let i = 0; i < 17; i++) {
          const a = i * 2.39 + rotation * 0.32,
            sx = cx - r * 0.58 + Math.cos(a) * r * (1.2 + (i % 3) * 0.78),
            sy = cy + r * 1.12 + Math.sin(a) * r * (1.2 + (i % 5) * 0.44);
          c.save();
          c.translate(sx, sy);
          c.rotate(a * 0.4);
          const prism = c.createLinearGradient(-r * 0.07, 0, r * 0.07, 0);
          prism.addColorStop(0, "rgba(255,130,91,.71)");
          prism.addColorStop(0.38, "rgba(255,247,153,.83)");
          prism.addColorStop(0.67, "rgba(127,239,208,.77)");
          prism.addColorStop(1, "rgba(128,146,242,.69)");
          c.fillStyle = prism;
          ellipse(c, 0, 0, r * 0.082 + (i % 3), r * 0.155);
          c.restore();
        }
        c.lineWidth = Math.max(0.8, size * 0.0022);
        c.strokeStyle = "#817c71";
        c.beginPath();
        rope.forEach((n, i) => {
          if (i === 0) c.moveTo(w * 0.5 + n.x * h, n.y * h);
          else c.lineTo(w * 0.5 + n.x * h, n.y * h);
        });
        c.stroke();
        for (let i = 1; i < count; i++) {
          const a = rope[i - 1]!,
            b = rope[i]!;
          for (let j = 0; j < 4; j++) {
            const t = j / 4;
            c.fillStyle = j % 2 ? "#cfcab5" : "#756f64";
            ellipse(
              c,
              w * 0.5 + (a.x + (b.x - a.x) * t) * h,
              (a.y + (b.y - a.y) * t) * h,
              size * 0.0017,
              size * 0.003,
            );
          }
        }
        c.save();
        c.translate(cx, cy);
        c.rotate(-swing * 0.5);
        const ring = [
          [-0.01, 0.07],
          [0.46, 0.44],
          [0.86, 0.62],
          [1.03, 0.51],
          [1.18, 0.2],
          [1.24, 0],
        ] as const;
        const triangles = [];
        const sides = 11;
        for (let j = 0; j < ring.length - 1; j++)
          for (let i = 0; i < sides; i++) {
            const vertex = (k: number, n: number) => {
              const [y, rad] = ring[k]!,
                a = (n * tau) / sides + rotation + (k % 2 ? 0.18 : 0);
              return { x: Math.cos(a) * rad * r, y: y * r, z: Math.sin(a) * rad };
            };
            const p = vertex(j, i),
              q = vertex(j, i + 1),
              s = vertex(j + 1, i),
              t = vertex(j + 1, i + 1);
            triangles.push([p, q, s], [q, s, t]);
          }
        triangles.sort((a, b) => a.reduce((s, n) => s + n.z, 0) - b.reduce((s, n) => s + n.z, 0));
        for (const [p, q, s] of triangles) {
          const facing = (p!.z + q!.z + s!.z) / 3;
          const bright = clamp(
            0.5 + 0.48 * Math.sin(((p!.x - q!.x) / r) * 9 + rotation * 0.3) + 0.13 * facing,
          );
          c.fillStyle =
            "rgba(" +
            Math.round(50 + bright * 196) +
            "," +
            Math.round(66 + bright * 182) +
            "," +
            Math.round(71 + bright * 168) +
            ",.79)";
          c.beginPath();
          c.moveTo(p!.x, p!.y);
          c.lineTo(q!.x, q!.y);
          c.lineTo(s!.x, s!.y);
          c.closePath();
          c.fill();
          c.strokeStyle = "rgba(244,241,226,.50)";
          c.lineWidth = 0.65;
          c.stroke();
        }
        c.restore();
      },
    };
  },
};
export default study;
