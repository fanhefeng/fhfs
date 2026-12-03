import type { Study } from "../types";
import { brush, clamp, ellipse, paper, randomGenerator, tau } from "./family-c";

const study: Study = {
  hint: [
    "滚动或上下拖动让生菜抽薹、开花、结籽。成熟时轻点摇落种子；方向键调节时间。",
    "Scroll or drag vertically through bolting, bloom and seed. Tap a mature plant to shed its seeds. Arrow keys change the week.",
  ],
  keys: ["Enter", " ", "ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "PageDown"],
  wheel: true,
  controls: [
    {
      kind: "range",
      id: "season",
      label: ["生长进度", "Season"],
      min: 0,
      max: 100,
      step: 1,
      initial: 58,
    },
    { kind: "button", id: "shake", label: ["摇动植株", "Shake the plant"] },
  ],
  create(canvas) {
    const c = brush(canvas),
      r = randomGenerator(2107);
    const leaves = Array.from({ length: 20 }, (_, i) => ({
      a: i * 2.39 + r() * 0.26,
      l: 0.1 + 0.074 * r(),
      n: r(),
    }));
    const blooms = Array.from({ length: 31 }, (_, i) => ({
      a: i * 2.4,
      n: r(),
      length: 0.07 + 0.15 * r(),
      attach: 0.56 + 0.39 * r(),
    }));
    const flecks = Array.from({ length: 160 }, () => [r(), r(), r()] as const);
    const seeds: { x: number; y: number; vx: number; vy: number; age: number; spin: number }[] = [];
    let cycle = 0.58,
      clock = 0,
      shake = 0,
      sun = 0.42,
      facing = 0.55,
      distance = 0,
      fallen = false;
    function release() {
      shake = 1.15;
      if (cycle < 0.71) return;
      const amount = fallen ? 5 : 20;
      for (let i = 0; i < amount; i++)
        seeds.push({
          x: (r() - 0.5) * 0.27,
          y: -0.56 - r() * 0.15,
          vx: (r() - 0.38) * 0.2,
          vy: -0.055 - r() * 0.12,
          age: 0,
          spin: r() * tau,
        });
      fallen = true;
    }
    function scrub(d: number) {
      cycle = clamp(d);
      if (cycle < 0.7) fallen = false;
    }
    return {
      input(e) {
        if (e.type === "pointer") {
          sun = clamp(e.x);
          if (e.phase === "down") distance = 0;
          if (e.phase === "move" && e.pressed) {
            distance += Math.abs(e.dx) + Math.abs(e.dy);
            scrub(cycle + Math.abs(e.dy) * 1.6 + Math.abs(e.dx) * 0.45);
          }
          if (e.phase === "up" && distance < 0.025) release();
        } else if (e.type === "wheel") scrub(cycle + Math.abs(e.delta) * 0.00032);
        else if (e.type === "control") {
          if (e.id === "shake") release();
          else scrub((e.value ?? 58) / 100);
        } else if (e.key === "Enter" || e.key === " ") release();
        else scrub(cycle + (e.key === "ArrowLeft" || e.key === "ArrowUp" ? -0.045 : 0.045));
      },
      ranges: () => ({ season: Math.round(cycle * 100) }),
      readout() {
        const w = Math.round(cycle * 16) + 1;
        return [
          "第 " +
            w +
            " 周 · " +
            (cycle < 0.22 ? "叶丛" : cycle < 0.56 ? "抽薹" : cycle < 0.76 ? "花期" : "结籽"),
          "Week " +
            w +
            " · " +
            (cycle < 0.22
              ? "Rosette"
              : cycle < 0.56
                ? "Bolting"
                : cycle < 0.76
                  ? "Flowering"
                  : "Seed set"),
        ];
      },
      draw(f) {
        const { w, h, size } = paper(c, f),
          dt = Math.min(f.dt, 0.055);
        if (!f.reduced) {
          clock += dt;
          facing += dt * 0.073;
          cycle += dt * 0.0031;
          if (cycle > 1.025) {
            cycle = 0.015;
            fallen = false;
          }
        }
        shake *= Math.exp(-dt * 3.5);
        const sky = c.createLinearGradient(0, 0, 0, h);
        sky.addColorStop(0, "#f7f2e7");
        sky.addColorStop(0.8, "#f2edde");
        sky.addColorStop(1, "#d5c9b2");
        c.fillStyle = sky;
        c.fillRect(0, 0, w, h);
        const ground = h * 0.87,
          scale = Math.min(h * 1.04, w * 1.46),
          sway = Math.sin(clock * 2.1) * 0.005 + Math.sin(clock * 16 + shake * 5) * shake * 0.042;
        c.beginPath();
        c.moveTo(0, ground);
        for (let i = 0; i <= 54; i++) {
          const x = i / 54;
          c.lineTo(
            w * x,
            ground + size * 0.008 * Math.sin(x * 18) + size * 0.003 * Math.sin(x * 82),
          );
        }
        c.lineTo(w, h);
        c.lineTo(0, h);
        c.closePath();
        c.fillStyle = "#ddd2bf";
        c.fill();
        for (const [x, y, k] of flecks) {
          c.fillStyle = "rgba(110,91,68," + (0.1 + k * 0.16) + ")";
          ellipse(c, x * w, ground + y * (h - ground), 0.8 + k * 1.4, 0.55 + k * 0.6);
        }
        const stem = 0.045 + 0.68 * clamp((cycle - 0.1) / 0.59),
          canopy = clamp((cycle - 0.3) / 0.32),
          flowers = clamp((cycle - 0.39) / 0.22);
        function leaf(len: number, width: number, bend: number, old: number, shadow: boolean) {
          c.beginPath();
          c.moveTo(0, 0);
          for (let edge = 0; edge < 2; edge++)
            for (let j = 0; j <= 18; j++) {
              const u = (edge ? 18 - j : j) / 18,
                side = edge ? -1 : 1,
                vein = bend * len * Math.sin(u * 2.5);
              c.lineTo(
                u * len,
                vein + side * width * Math.sin(Math.PI * u) ** 0.75 * (j % 3 === 0 ? 0.67 : 1),
              );
            }
          c.closePath();
          c.fillStyle = shadow
            ? "#645b51"
            : old > 0.7
              ? "#a49a4a"
              : old > 0.38
                ? "#738747"
                : "#88a052";
          c.fill();
          if (!shadow) {
            c.strokeStyle = "rgba(64,75,40,.6)";
            c.lineWidth = 0.0014;
            c.stroke();
            c.beginPath();
            c.moveTo(0, 0);
            c.quadraticCurveTo(len * 0.53, bend * len * 1.4, len, bend * len * 0.6);
            c.strokeStyle = "#afad68";
            c.stroke();
          }
        }
        function plant(shadow: boolean, onlyBase = false) {
          c.lineCap = "round";
          for (const l of leaves) {
            const angle = l.a + facing,
              dx = Math.cos(angle),
              z = Math.sin(angle);
            c.save();
            c.rotate(Math.atan2(z * 0.26 - (1 - cycle) * 0.25, dx));
            const len = l.l * (0.56 + 0.44 * clamp(cycle / 0.3)) * (0.62 + 0.38 * Math.abs(dx));
            leaf(len, 0.025 * (0.72 + l.n * 0.5), z * 0.15, cycle * l.n + 0.32, shadow);
            c.restore();
          }
          if (onlyBase) return;
          const center = (t: number) => sway * t * t + Math.sin(t * 5 + facing) * 0.009 * t;
          c.strokeStyle = shadow ? "#645b51" : "#798549";
          c.lineWidth = 0.0055;
          c.beginPath();
          c.moveTo(0, 0);
          c.quadraticCurveTo(center(0.5), -stem * 0.52, center(1), -stem);
          c.stroke();
          for (let i = 0; i < 13; i++) {
            const t = 0.1 + i * 0.058,
              a = i * 2.4 + facing;
            c.save();
            c.translate(center(t), -t * stem);
            c.rotate(Math.atan2(-0.55 - 0.24 * t, Math.cos(a)));
            const len = (0.064 * (1 - t) + 0.035) * canopy * (0.6 + 0.4 * Math.abs(Math.cos(a)));
            leaf(len, len * 0.14, -0.07, cycle * 0.6, shadow);
            c.restore();
          }
          for (const b of blooms) {
            const start = b.attach,
              side = Math.cos(b.a + facing),
              x0 = center(start),
              y0 = -stem * start;
            const x1 = x0 + side * b.length * canopy,
              y1 = -stem - (b.attach - 0.53) * 0.18 * canopy + 0.02 * b.n;
            c.beginPath();
            c.moveTo(x0, y0);
            c.quadraticCurveTo(x1 * 0.79, y0 - 0.028, x1, y1);
            c.lineWidth = 0.0018;
            c.strokeStyle = shadow ? "#645b51" : "#7d854f";
            c.stroke();
            if (flowers < 0.05) continue;
            if (cycle < 0.73 + b.n * 0.1) {
              c.fillStyle = shadow ? "#645b51" : "#d0a83d";
              for (let j = 0; j < 8; j++) {
                const a = (j * tau) / 8;
                ellipse(
                  c,
                  x1 + Math.cos(a) * 0.0066 * flowers,
                  y1 + Math.sin(a) * 0.0066 * flowers,
                  0.006 * flowers,
                  0.0029 * flowers,
                  a,
                );
              }
              c.fillStyle = shadow ? "#645b51" : "#a58730";
              ellipse(c, x1, y1, 0.0029, 0.0029);
            } else if (!fallen || b.n > 0.42) {
              c.strokeStyle = shadow ? "#645b51" : "#faf9ec";
              c.lineWidth = 0.0011;
              for (let j = 0; j < 13; j++) {
                const a = (j * tau) / 13 + b.n,
                  len = 0.009 + 0.004 * b.n;
                c.beginPath();
                c.moveTo(x1, y1);
                c.lineTo(x1 + Math.cos(a) * len, y1 + Math.sin(a) * len);
                c.stroke();
              }
              c.fillStyle = shadow ? "#645b51" : "#8a8261";
              ellipse(c, x1, y1, 0.002, 0.002);
            }
          }
        }
        const arrival = clamp((cycle - 0.91) / 0.09);
        const track = arrival * arrival * (3 - 2 * arrival);
        const cx = w * 0.5 - track * w * 0.41;
        for (const side of [-1, 1]) {
          c.save();
          c.translate(cx + side * w * 0.41, ground + h * 0.01);
          c.scale(scale * 0.65, scale * 0.65);
          c.globalAlpha = 0.33;
          plant(false, true);
          c.restore();
        }
        c.save();
        c.translate(cx, ground);
        c.transform(scale * 0.83, 0, scale * (0.38 - sun * 0.56), -scale * 0.13, 0, 0);
        c.globalAlpha = 0.2;
        plant(true);
        c.restore();
        c.save();
        c.translate(cx, ground);
        c.scale(scale, scale);
        plant(false);
        if (arrival > 0 && arrival < 1) {
          const sx = ((w * 0.41) / scale) * track + 0.02 * Math.sin(arrival * 13),
            sy = -0.72 * (1 - track) - 0.12 * Math.sin(arrival * Math.PI);
          c.strokeStyle = "#7c735a";
          c.lineWidth = 0.002;
          c.beginPath();
          c.moveTo(sx, sy);
          c.lineTo(sx + 0.003, sy - 0.016);
          c.stroke();
          for (let j = 0; j < 12; j++) {
            const a = (j * Math.PI) / 11;
            c.strokeStyle = "#fffef5";
            c.lineWidth = 0.0013;
            c.beginPath();
            c.moveTo(sx + 0.003, sy - 0.016);
            c.lineTo(sx + 0.003 + Math.cos(a) * 0.02, sy - 0.016 - Math.sin(a) * 0.02);
            c.stroke();
          }
        }
        for (let i = seeds.length - 1; i >= 0; i--) {
          const p = seeds[i]!;
          p.age += dt;
          p.vx += (0.062 - p.vx) * dt * 0.47;
          p.vy += (0.055 - p.vy) * dt * 0.51;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.age > 8 || p.y > 0.025) {
            seeds.splice(i, 1);
            continue;
          }
          c.strokeStyle = "#837f5f";
          c.lineWidth = 0.0014;
          c.beginPath();
          c.moveTo(p.x, p.y);
          c.lineTo(p.x + 0.003, p.y - 0.007);
          c.stroke();
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 5 + p.spin * 0.3;
            c.strokeStyle = "#fffef4";
            c.beginPath();
            c.moveTo(p.x + 0.003, p.y - 0.007);
            c.lineTo(p.x + 0.003 + 0.008 * Math.cos(a), p.y - 0.007 - 0.008 * Math.sin(a));
            c.stroke();
          }
        }
        c.restore();
      },
    };
  },
};
export default study;
