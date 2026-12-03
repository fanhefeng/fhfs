import type { Study } from "../types";
import { isPaused, Plate, TAU, clamp, generator, surface } from "../family-b";

type Vec = [number, number, number];
const corners: Vec[] = [
  [-1, -1, -1],
  [1, -1, -1],
  [1, 1, -1],
  [-1, 1, -1],
  [-1, -1, 1],
  [1, -1, 1],
  [1, 1, 1],
  [-1, 1, 1],
];
const faces: [number, number, number, number][] = [
  [0, 1, 2, 3],
  [5, 4, 7, 6],
  [4, 0, 3, 7],
  [1, 5, 6, 2],
  [3, 2, 6, 7],
  [4, 5, 1, 0],
];
const dim = 192;
function skin(seed: number) {
  const el = surface(dim, dim),
    g = el.getContext("2d")!,
    rng = generator(seed);
  const hills = Array.from({ length: 5 }, (_, i) => {
    const stride = 4 << i;
    return { stride, values: Float32Array.from({ length: (stride + 1) ** 2 }, () => rng()) };
  });
  const weather = new Float32Array(dim * dim),
    grain = new Float32Array(dim * dim);
  for (let y = 0; y < dim; y++)
    for (let x = 0; x < dim; x++) {
      let sum = 0;
      for (let j = 0; j < hills.length; j++) {
        const { stride, values } = hills[j]!,
          u = (x / dim) * stride,
          v = (y / dim) * stride;
        const i = Math.floor(u) + Math.floor(v) * (stride + 1),
          a = u % 1,
          b = v % 1;
        sum +=
          ((values[i]! * (1 - a) + values[i + 1]! * a) * (1 - b) +
            (values[i + stride + 1]! * (1 - a) + values[i + stride + 2]! * a) * b) /
          2 ** j;
      }
      const rivet = Math.min(
        ...[22, 170].flatMap((px) => [22, 170].map((py) => Math.hypot(px - x, py - y))),
      );
      const seam = Math.min(x, y, dim - x, dim - y, Math.abs(y - 119));
      const k = y * dim + x;
      weather[k] =
        sum * 0.53 - 0.16 * Math.exp(-seam / 6) - 0.23 * Math.exp(-rivet / 15) + 0.09 * rng();
      grain[k] = rng();
    }
  const pixels = g.createImageData(dim, dim);
  return {
    el,
    chip(x: number, y: number, amount: number) {
      const r = 4 + 6 * amount;
      for (let iy = Math.max(0, Math.floor(y - r)); iy < Math.min(dim, y + r); iy++)
        for (let ix = Math.max(0, Math.floor(x - r)); ix < Math.min(dim, x + r); ix++) {
          const k = iy * dim + ix,
            distance = Math.hypot(ix - x, iy - y);
          if (distance < r * (0.7 + grain[k]! * 0.3))
            weather[k] = Math.min(1.4, weather[k]! + 0.48 * (1 - distance / r));
        }
    },
    paint(year: number, salt: number, humidity: number, ochre: boolean, flake: number) {
      const limit = (year / 40) ** 0.8 * (0.72 + 0.18 * salt + 0.23 * humidity);
      for (let i = 0; i < weather.length; i++) {
        const w = weather[i]!,
          s = grain[i]!,
          y = Math.floor(i / dim);
        const wet = clamp((limit - w) * 19, 0, 1),
          light = 194 + s * 32 + 8 * Math.cos(y * 2.3),
          rough = s * 54 + Math.sin((i % dim) * 0.09 + y * 0.1) * 6;
        const pit = clamp((limit - w) * 2.5, 0, 1);
        const vals = [
          181 - pit * 93 + rough,
          (ochre ? 132 : 88) - pit * 67 + rough * 0.6,
          43 - pit * 31 + rough * 0.31,
        ];
        for (let k = 0; k < 3; k++)
          pixels.data[i * 4 + k] =
            light * (1 - wet) + vals[k]! * wet - (s > 0.97 - flake * 0.1 ? pit * 28 : 0);
        pixels.data[i * 4 + 3] = 255;
      }
      g.putImageData(pixels, 0, 0);
      for (const y of [117, 121]) {
        g.fillStyle = y === 117 ? "#453f3b" : "rgba(255,255,255,.48)";
        g.fillRect(1, y, 190, 1.7);
      }
      g.strokeStyle = "#6b645b";
      g.lineWidth = 1.4;
      g.strokeRect(2, 2, 188, 188);
      for (const x of [21, 171])
        for (const y of [21, 171]) {
          const grad = g.createLinearGradient(x - 9, y - 12, x + 9, y + 10);
          grad.addColorStop(0, "#fff6da");
          grad.addColorStop(0.35, "#a9a5a0");
          grad.addColorStop(0.5, "#4e4841");
          grad.addColorStop(1, "#b9afa5");
          g.fillStyle = "#4c443b";
          g.beginPath();
          g.arc(x + 1, y + 2, 11, 0, TAU);
          g.fill();
          g.fillStyle = grad;
          g.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k * TAU) / 6;
            g.lineTo(x + 9 * Math.cos(a), y + 9 * Math.sin(a));
          }
          g.closePath();
          g.fill();
          g.fillStyle = "#38332c";
          g.fillRect(x - 4, y - 0.8, 8, 1.6);
        }
      g.font = "12px monospace";
      g.fillStyle = "#62594d";
      g.fillText("FE · 11", 68, 72);
    },
  };
}
const study: Study = {
  hint: [
    "拖动旋转钢立方体，轻点敲落锈屑。调节年份、盐度与湿度。",
    "Turn the steel cube, tap to chip its rust, and scrub forty years of weather.",
  ],
  controls: [
    {
      kind: "range",
      id: "age",
      label: ["年份", "Age (years)"],
      min: 0,
      max: 40,
      step: 0.1,
      initial: 0,
    },
    {
      kind: "range",
      id: "salt",
      label: ["盐度", "Salt"],
      min: 0,
      max: 1,
      step: 0.05,
      initial: 0.35,
    },
    {
      kind: "range",
      id: "humidity",
      label: ["湿度", "Humidity"],
      min: 0,
      max: 1,
      step: 0.05,
      initial: 0.55,
    },
    {
      kind: "range",
      id: "flake",
      label: ["剥落", "Flaking"],
      min: 0,
      max: 1,
      step: 0.05,
      initial: 0.5,
    },
    { kind: "button", id: "oxide", label: ["切换氧化色", "Switch oxide colour"] },
    {
      kind: "button",
      id: "play",
      label: ["风化演进（暂停时单步）", "Advance weathering (step when paused)"],
    },
  ],
  keys: [" ", "ArrowLeft", "ArrowRight"],
  create(canvas) {
    const plate = new Plate(canvas),
      skins = faces.map((_, i) => skin(400 + i)),
      rng = generator(332);
    let year = 0,
      salt = 0.35,
      humidity = 0.55,
      flake = 0.5,
      ochre = false,
      play = false,
      yaw = -0.58,
      pitch = -0.36,
      dirty = true,
      bucket = -1,
      moved = 0,
      pendingPlay = false;
    const visibleFaces: { face: number; basis: DOMMatrix }[] = [];
    const chips: { x: number; y: number; vx: number; vy: number; life: number }[] = [];
    return {
      draw(f) {
        const g = plate.begin(f, "#0e1113");
        if (isPaused(f) && pendingPlay) {
          year = Math.min(40, year + 1);
          play = false;
        }
        pendingPlay = false;
        if (play && !isPaused(f)) {
          year = Math.min(40, year + f.dt * 2.5);
          if (year === 40) play = false;
        }
        const stage = Math.round(year * 10);
        if (dirty || bucket !== stage) {
          skins.forEach((s) => s.paint(stage / 10, salt, humidity, ochre, flake));
          bucket = stage;
          dirty = false;
        }
        const coords = corners.map(([x, y, z]): Vec => {
          const X = x * Math.cos(yaw) + z * Math.sin(yaw),
            Z = -x * Math.sin(yaw) + z * Math.cos(yaw);
          return [
            330 + X * 112,
            220 + (y * Math.cos(pitch) - Z * Math.sin(pitch)) * 112,
            y * Math.sin(pitch) + Z * Math.cos(pitch),
          ];
        });
        const order = faces
          .map((face, i) => ({ face, i, z: face.reduce((s, k) => s + coords[k]![2]!, 0) }))
          .sort((a, b) => a.z - b.z);
        visibleFaces.length = 0;
        for (const { face, i, z } of order) {
          if (z < 0) continue;
          const a = coords[face[0]]!,
            b = coords[face[1]]!,
            d = coords[face[3]]!;
          const basis = new DOMMatrix([
            (b[0]! - a[0]!) / dim,
            (b[1]! - a[1]!) / dim,
            (d[0]! - a[0]!) / dim,
            (d[1]! - a[1]!) / dim,
            a[0]!,
            a[1]!,
          ]);
          visibleFaces.push({ face: i, basis });
          g.save();
          g.transform(basis.a, basis.b, basis.c, basis.d, basis.e, basis.f);
          g.drawImage(skins[i]!.el, 0, 0);
          g.fillStyle = `rgba(12,13,13,${i === 0 || i === 1 ? 0.05 : i === 4 || i === 5 ? 0.02 : 0.26})`;
          g.fillRect(0, 0, dim, dim);
          g.restore();
        }
        for (let i = chips.length - 1; i >= 0; i--) {
          const p = chips[i]!;
          p.x += p.vx * f.dt;
          p.y += p.vy * f.dt;
          p.vy += 320 * f.dt;
          p.life -= f.dt;
          if (p.life <= 0) {
            chips.splice(i, 1);
            continue;
          }
          g.fillStyle = "#a76437";
          g.fillRect(p.x, p.y, 2.2, 3.5);
        }
      },
      input(e) {
        if (e.type === "pointer") {
          if (e.phase === "down") moved = 0;
          if (e.phase === "move" && e.pressed) {
            yaw += e.dx * 4;
            pitch = clamp(pitch + e.dy * 3, -1.3, 1.3);
            moved += Math.abs(e.dx) + Math.abs(e.dy);
          }
          if (e.phase === "up" && moved < 0.035) {
            const [x, y] = plate.point(e.x, e.y);
            for (const face of visibleFaces) {
              const local = new DOMPoint(x, y).matrixTransform(face.basis.inverse());
              if (!(local.x >= 0 && local.y >= 0 && local.x < dim && local.y < dim)) continue;
              skins[face.face]!.chip(local.x, local.y, flake);
              dirty = true;
              for (let i = 0; i < ((3 + flake * 22) * year) / 40; i++)
                chips.push({
                  x,
                  y,
                  vx: (rng() - 0.5) * 120,
                  vy: -40 - rng() * 90,
                  life: 0.7 + rng() * 0.45,
                });
              break;
            }
          }
        } else if (e.type === "key") {
          if (e.key === " ") {
            if (year >= 40) year = 0;
            play = !play;
            pendingPlay = true;
          } else yaw += e.key === "ArrowLeft" ? -0.17 : 0.17;
        } else if (e.type === "control") {
          if (e.id === "play") {
            if (year >= 40) year = 0;
            play = !play;
            pendingPlay = true;
          }
          if (e.id === "oxide") ochre = !ochre;
          if (e.value != null) {
            if (e.id === "age") {
              year = e.value;
              play = false;
            }
            if (e.id === "salt") salt = e.value;
            if (e.id === "humidity") humidity = e.value;
            if (e.id === "flake") flake = e.value;
          }
          dirty = true;
        }
      },
      ranges: () => ({ age: Math.round(year * 10) / 10, salt, humidity, flake }),
      readout: () => [
        `${year.toFixed(1)} 年 · ${ochre ? "赭色" : "赤锈"}`,
        `${year.toFixed(1)} yr · ${ochre ? "ochre" : "red oxide"}`,
      ],
    };
  },
};
export default study;
