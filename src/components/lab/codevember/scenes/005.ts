import type { Study } from "../types";
import { begin, clamp, random, rotate, surface, TAU, unit, type Vec } from "./family-a";
const rng = random(7183);
function noise([x, y, z]: Vec) {
  return (
    Math.sin(x * 6.1 + y * 5.7) * Math.cos(7.9 * z - x * 3.2) +
    0.36 * Math.sin(y * 13.7 + z * 6.1) * Math.cos(x * 17.5)
  );
}
function rock(p: Vec): Vec {
  const q = 0.93 + 0.061 * noise(p) + 0.016 * Math.sin(p[0] * 23 + p[2] * 18);
  return [p[0] * q, p[1] * q * 1.04, p[2] * q];
}
const dirs: Vec[] = [];
const faces: number[][] = [];
for (let a = 0; a <= 26; a++)
  for (let b = 0; b < 45; b++) {
    const u = (a / 26) * Math.PI,
      v = (b / 45) * TAU;
    dirs.push([Math.sin(u) * Math.cos(v), Math.cos(u), Math.sin(u) * Math.sin(v)]);
    if (a < 26) {
      const i = a * 45 + b,
        j = a * 45 + ((b + 1) % 45);
      faces.push([i, i + 45, j], [j, i + 45, j + 45]);
    }
  }
const verts = dirs.map(rock);
const specks = Array.from({ length: 4200 }, () => {
  const z = rng() * 2 - 1,
    a = rng() * TAU,
    s = Math.sqrt(1 - z * z);
  const dir: Vec = [s * Math.cos(a), s * Math.sin(a), z];
  return {
    dir,
    p: rock(dir),
    n: noise(dir),
    shade: rng(),
    length: 0.009 + rng() * 0.021,
  };
});
type Patch = { p: Vec; age: number };
export default {
  hint: [
    "点击石面播种，拖动转石观察苔枝，或清洗后重新种植。",
    "Tap the stone to seed moss, drag to turn it, or scrub it clean.",
  ],
  controls: [
    { kind: "button", id: "seed", label: ["播种一处", "Seed a patch"] },
    { kind: "button", id: "scrub", label: ["清洗石面", "Scrub clean"] },
  ],
  keys: ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Enter", " "],
  create(canvas) {
    const g = surface(canvas);
    let yaw = 0.38,
      pitch = -0.25,
      drag = 0,
      size = 1,
      width = 1,
      height = 1,
      coverage = 0;
    const patches: Patch[] = [
      { p: unit(-0.39, -0.68, 0.63), age: 9.8 },
      { p: unit(0.81, -0.26, 0.52), age: 6.1 },
    ];
    let pendingSeeds = 0;
    const pickSeed = random(879);
    function density(p: Vec, rough: number) {
      let level = -1;
      for (const seed of patches) {
        const dot = seed.p[0] * p[0] + seed.p[1] * p[1] + seed.p[2] * p[2];
        const radius = Math.min(1.08, 0.18 + 0.17 * Math.sqrt(seed.age) + 0.035 * seed.age);
        level = Math.max(level, dot - Math.cos(radius) + 0.085 * rough);
      }
      return level;
    }
    function seed(x: number, y: number) {
      const sx = (x * width - width * 0.5) / size,
        sy = (y * height - height * 0.5) / size;
      if (sx * sx + sy * sy > 1) return;
      const n: Vec = [sx, sy, Math.sqrt(Math.max(0.0001, 1 - sx * sx - sy * sy))];
      const t = rotate(n, 0, -pitch),
        p = rotate(t, -yaw, 0);
      patches.push({ p: unit(...p), age: 0.24 });
      if (patches.length > 20) patches.shift();
    }
    return {
      draw(f) {
        begin(g, f, "#0b0e0b");
        width = f.width;
        height = f.height;
        size = Math.min(width * 0.37, height * 0.425);
        for (const s of patches) s.age += f.dt;
        if (pendingSeeds) {
          const angle = pickSeed() * TAU,
            rad = Math.sqrt(pickSeed()) * 0.74;
          seed(
            0.5 + (rad * Math.cos(angle) * size) / width,
            0.5 + (rad * Math.sin(angle) * size) / height,
          );
          pendingSeeds = 0;
        }
        const turn = (p: Vec) => rotate(p, yaw, pitch),
          pos = verts.map(turn);
        g.save();
        g.translate(width * 0.5, height * 0.5);
        g.scale(size, size);
        const facets = faces
          .map((face, i) => ({
            face,
            i,
            z: pos[face[0]!]![2] + pos[face[1]!]![2] + pos[face[2]!]![2],
          }))
          .filter((t) => t.z > -0.07)
          .sort((a, b) => a.z - b.z);
        for (const { face, i } of facets) {
          const a = pos[face[0]!]!,
            b = pos[face[1]!]!,
            c = pos[face[2]!]!;
          const u: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
            v: Vec = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
          const n = unit(
            u[1] * v[2] - u[2] * v[1],
            u[2] * v[0] - u[0] * v[2],
            u[0] * v[1] - u[1] * v[0],
          );
          const sign = n[2] < 0 ? -1 : 1,
            light = clamp(0.29 + sign * (-0.35 * n[0] - 0.57 * n[1] + 0.3 * n[2]));
          const loc = dirs[face[0]!]!;
          const mossiness = clamp(density(loc, noise(loc)) * 7);
          const lit = 14 + light * 47 + 3 * Math.sin(i * 23.7);
          g.fillStyle = `hsl(${39 + 33 * mossiness} ${7 + 43 * mossiness}% ${lit * (1 - 0.41 * mossiness)}%)`;
          g.strokeStyle = g.fillStyle;
          g.lineWidth = 0.004;
          g.beginPath();
          g.moveTo(a[0], a[1]);
          g.lineTo(b[0], b[1]);
          g.lineTo(c[0], c[1]);
          g.closePath();
          g.fill();
          g.stroke();
        }
        let alive = 0,
          seen = 0;
        for (const s of specks) {
          const n = turn(s.dir);
          if (n[2] < -0.015) continue;
          seen++;
          const p = turn(s.p);
          const level = density(s.dir, s.n) + 0.05 * (s.shade - 0.5);
          if (level > 0) {
            alive++;
            const shade = clamp(0.4 - 0.29 * n[0] - 0.56 * n[1] + 0.18 * n[2]),
              len = s.length * clamp(level * 6 + 0.27);
            const x = p[0],
              y = p[1],
              bend = (s.shade - 0.5) * 0.025;
            g.strokeStyle = `hsl(${66 + s.shade * 19} ${43 + s.shade * 25}% ${11 + shade * 37 + s.shade * 15}%)`;
            g.lineWidth = 0.009 + 0.01 * s.shade;
            g.beginPath();
            g.moveTo(x, y);
            g.quadraticCurveTo(
              x + n[0] * len * 0.5,
              y + n[1] * len * 0.5,
              x + n[0] * len + bend,
              y + n[1] * len - 0.01,
            );
            g.stroke();
            g.fillStyle = `hsla(${65 + s.shade * 18} 62% ${21 + shade * 45 + s.shade * 12}% / .86)`;
            g.fillRect(
              x + n[0] * len + bend,
              y + n[1] * len - 0.011,
              0.004 + s.shade * 0.005,
              0.005,
            );
          } else {
            g.fillStyle = s.shade > 0.67 ? "#c7c5b84d" : "#1f25234f";
            g.fillRect(p[0], p[1], 0.003 + s.shade * 0.009, 0.002 + s.shade * 0.004);
          }
        }
        coverage = Math.round((100 * alive) / Math.max(1, seen));
        g.restore();
      },
      input(e) {
        if (e.type === "control") {
          if (e.id === "scrub") patches.length = 0;
          else pendingSeeds++;
        }
        if (e.type === "key") {
          if (e.key === "Enter" || e.key === " ") pendingSeeds++;
          else if (e.key === "ArrowLeft" || e.key === "ArrowRight")
            yaw += e.key === "ArrowLeft" ? -0.16 : 0.16;
          else pitch = clamp(pitch + (e.key === "ArrowUp" ? -0.15 : 0.15), -1.35, 1.35);
        }
        if (e.type === "pointer") {
          if (e.phase === "down") drag = 0;
          if (e.phase === "move" && e.pressed) {
            drag += Math.abs(e.dx) + Math.abs(e.dy);
            yaw += e.dx * 4;
            pitch = clamp(pitch - e.dy * 3, -1.35, 1.35);
          }
          if (e.phase === "up" && drag < 0.03) seed(e.x, e.y);
        }
      },
      readout: () => [
        `${patches.length} 处苔丛 · 可见覆盖 ${coverage}%`,
        `${patches.length} patches · ${coverage}% visible coverage`,
      ],
    };
  },
} satisfies Study;
