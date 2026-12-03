import type { Study } from "../types";
import { begin, clamp, paper, poly, surface, TAU, type Pt } from "./family-a";
const planets = [
  {
    zh: "水星",
    en: "Mercury",
    r: 0.26,
    y: -0.11,
    size: 0.032,
    teeth: 11,
    phase: -1.1,
  },
  {
    zh: "金星",
    en: "Venus",
    r: 0.4,
    y: -0.14,
    size: 0.047,
    teeth: 16,
    phase: 1.67,
  },
  {
    zh: "地球",
    en: "Earth",
    r: 0.52,
    y: -0.17,
    size: 0.05,
    teeth: 21,
    phase: 2.8,
  },
  {
    zh: "火星",
    en: "Mars",
    r: 0.65,
    y: -0.19,
    size: 0.035,
    teeth: 25,
    phase: 0.42,
  },
  {
    zh: "木星",
    en: "Jupiter",
    r: 0.79,
    y: -0.22,
    size: 0.083,
    teeth: 29,
    phase: 3.65,
  },
  {
    zh: "土星",
    en: "Saturn",
    r: 0.95,
    y: -0.24,
    size: 0.068,
    teeth: 33,
    phase: 5.6,
  },
];
const teethPerPair = 42;
const ratio = (teeth: number) => (teethPerPair - teeth) / teeth;
function ring(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  stroke: string,
  width: number,
) {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, TAU);
  g.strokeStyle = stroke;
  g.lineWidth = width;
  g.stroke();
}
function metal(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  const grad = g.createLinearGradient(x - w, y - h, x + w, y + h);
  grad.addColorStop(0, "#f1ebd7");
  grad.addColorStop(0.2, "#d6c9ab");
  grad.addColorStop(0.41, "#9c917a");
  grad.addColorStop(0.58, "#e5dec9");
  grad.addColorStop(0.78, "#b1a48b");
  grad.addColorStop(1, "#766d5c");
  g.fillStyle = grad;
  g.fill();
  g.strokeStyle = "#5d574a";
  g.lineWidth = 0.004;
  g.stroke();
}
function gear(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  n: number,
  angle: number,
) {
  const pts: Pt[] = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < 4; j++) {
      const a = angle + ((i + j * 0.25) * TAU) / n;
      const l = j === 1 || j === 2 ? r : r * 0.9;
      pts.push([x + Math.cos(a) * l, y + Math.sin(a) * l * 0.36]);
    }
  poly(g, pts);
  metal(g, x, y, r, r * 0.36);
  ring(g, x, y, r * 0.56, r * 0.195, "#6c6555", 0.004);
  for (let j = 0; j < 5; j++) {
    const a = angle + (j * TAU) / 5;
    g.beginPath();
    g.moveTo(x + Math.cos(a) * r * 0.15, y + Math.sin(a) * r * 0.055);
    g.lineTo(x + Math.cos(a) * r * 0.76, y + Math.sin(a) * r * 0.27);
    g.strokeStyle = "#7e735e";
    g.lineWidth = 0.012;
    g.stroke();
  }
}
function globe(g: CanvasRenderingContext2D, x: number, y: number, r: number, sun = false) {
  const light = g.createRadialGradient(x - r * 0.4, y - r * 0.45, 0.001, x, y, r);
  light.addColorStop(0, sun ? "#fff4ca" : "#f7f1e2");
  light.addColorStop(0.56, sun ? "#dfc78d" : "#ddd4bf");
  light.addColorStop(0.82, "#aaa18a");
  light.addColorStop(1, "#5e584a");
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  g.fillStyle = light;
  g.fill();
  g.strokeStyle = "#5f5849";
  g.lineWidth = 0.005;
  g.stroke();
  for (let i = 1; i < 5; i++) {
    g.beginPath();
    g.ellipse(x, y, r * (0.2 * i), r, -0.36, -1.65, 1.55);
    g.lineWidth = 0.002;
    g.strokeStyle = "#645d4b99";
    g.stroke();
  }
}
export default {
  hint: [
    "抓住一颗行星沿轨道转动，整套黄铜齿轮会随它联动。",
    "Take a planet around its orbit to drive the entire mechanism.",
  ],
  controls: [
    { kind: "button", id: "back", label: ["倒转齿轮", "Turn backward"] },
    { kind: "button", id: "forward", label: ["正转齿轮", "Turn forward"] },
  ],
  keys: ["ArrowLeft", "ArrowRight"],
  create(canvas) {
    const g = surface(canvas),
      grain = paper(g, 9);
    let clock = 0,
      drive = -1,
      last = 0,
      width = 1,
      height = 1,
      scale = 1,
      cx = 0,
      cy = 0;
    function at(i: number) {
      const p = planets[i]!,
        a = clock * ratio(p.teeth) + p.phase;
      return {
        x: Math.cos(a) * p.r,
        z: Math.sin(a) * p.r,
        y: Math.sin(a) * p.r * 0.37 + p.y,
      };
    }
    function drivePhase(x: number, y: number) {
      const p = planets[drive]!;
      return Math.atan2(((y * height - cy) / scale - p.y) / 0.37, (x * width - cx) / scale);
    }
    return {
      draw(f) {
        if (drive < 0 && !f.reduced) clock += f.dt * 0.034;
        width = f.width;
        height = f.height;
        scale = Math.min(width * 0.424, height * 0.61);
        cx = width * 0.5;
        cy = height * 0.49;
        begin(g, f, "#e9e3d5");
        g.fillStyle = grain;
        g.fillRect(0, 0, width, height);
        g.save();
        g.translate(cx, cy);
        g.scale(scale, scale);
        g.save();
        g.translate(0.075, 0.57);
        g.scale(1, 0.24);
        const sh = g.createRadialGradient(0, 0, 0, 0, 0, 0.65);
        sh.addColorStop(0, "#53504460");
        sh.addColorStop(1, "#aaa18b00");
        g.fillStyle = sh;
        g.fillRect(-0.7, -0.7, 1.4, 1.4);
        g.restore();
        g.beginPath();
        g.moveTo(-0.28, 0.57);
        g.bezierCurveTo(-0.3, 0.49, -0.075, 0.46, -0.068, 0.33);
        g.lineTo(-0.06, 0.19);
        g.lineTo(0.06, 0.19);
        g.bezierCurveTo(0.05, 0.42, 0.085, 0.47, 0.28, 0.53);
        g.bezierCurveTo(0.37, 0.63, -0.28, 0.69, -0.28, 0.57);
        metal(g, 0, 0.46, 0.3, 0.2);
        ring(g, 0, 0.56, 0.278, 0.078, "#77705e", 0.004);
        g.beginPath();
        g.moveTo(-0.61, 0.095);
        g.bezierCurveTo(-0.6, 0.39, 0.59, 0.41, 0.61, 0.095);
        g.lineTo(0.61, 0.04);
        g.lineTo(-0.61, 0.04);
        g.closePath();
        metal(g, 0, 0.22, 0.61, 0.23);
        g.beginPath();
        g.ellipse(0, 0.06, 0.62, 0.224, 0, 0, TAU);
        metal(g, 0, 0.06, 0.62, 0.22);
        g.beginPath();
        g.ellipse(0, 0.06, 0.51, 0.161, 0, 0, TAU);
        g.fillStyle = "#8c8168";
        g.fill();
        g.strokeStyle = "#514b3e";
        g.stroke();
        for (let j = 0; j < 84; j++) {
          const a = (j * TAU) / 84,
            rx = j % 7 === 0 ? 0.533 : 0.572;
          poly(
            g,
            [
              [Math.cos(a) * rx, 0.06 + Math.sin(a) * rx * 0.36],
              [Math.cos(a) * 0.601, 0.06 + Math.sin(a) * 0.216],
            ],
            false,
          );
          g.strokeStyle = "#655c4c";
          g.lineWidth = j % 7 === 0 ? 0.004 : 0.002;
          g.stroke();
        }
        // Each planetary sleeve meshes with its own pinion on a shared countershaft.
        // The sum of both pitch radii fixes shaft spacing at every storey.
        for (let i = 0; i < planets.length; i++) {
          const teeth = planets[i]!.teeth,
            pinion = teethPerPair - teeth,
            y = 0.1 - i * 0.023,
            spacing = 0.31;
          gear(g, 0, y, (spacing * teeth) / teethPerPair, teeth, clock * ratio(teeth));
          gear(
            g,
            -spacing,
            y,
            (spacing * pinion) / teethPerPair,
            pinion,
            -clock + Math.PI / pinion,
          );
        }
        for (const p of planets) ring(g, 0, p.y, p.r, p.r * 0.37, "#7d78653b", 0.003);
        const items = planets.map((p, i) => ({ ...at(i), p, i })).sort((a, b) => a.z - b.z);
        const drawArm = (item: (typeof items)[number]) => {
          const { x, y, p, i } = item;
          g.beginPath();
          g.moveTo(0, p.y + 0.1);
          g.lineTo(x, y + 0.1);
          g.lineTo(x, y);
          g.lineWidth = 0.014;
          g.strokeStyle = "#655e4e";
          g.stroke();
          g.lineWidth = 0.005;
          g.strokeStyle = "#eee5c9";
          g.stroke();
          globe(g, x, y, p.size);
          if (i === 5) ring(g, x, y, p.size * 1.55, p.size * 0.42, "#736957", 0.008);
          if (i === 2) {
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x + 0.083, y - 0.03);
            g.strokeStyle = "#81765d";
            g.lineWidth = 0.005;
            g.stroke();
            globe(g, x + 0.083, y - 0.03, 0.016);
          }
        };
        for (const item of items) if (item.z < 0) drawArm(item);
        poly(g, [
          [-0.026, 0.07],
          [-0.019, -0.342],
          [0.019, -0.342],
          [0.027, 0.07],
        ]);
        metal(g, 0, -0.14, 0.026, 0.2);
        for (let i = 0; i < 10; i++) ring(g, 0, -0.03 - i * 0.025, 0.035, 0.011, "#6c614e", 0.007);
        globe(g, 0, -0.385, 0.105, true);
        for (const item of items) if (item.z >= 0) drawArm(item);
        g.restore();
      },
      input(e) {
        if (e.type === "control") clock += e.id === "back" ? -0.18 : 0.18;
        if (e.type === "key") clock += e.key === "ArrowLeft" ? -0.14 : 0.14;
        if (e.type === "pointer") {
          if (e.phase === "down") {
            let min = 0.17;
            drive = -1;
            for (let i = 0; i < planets.length; i++) {
              const p = at(i),
                d = Math.hypot((e.x * width - cx) / scale - p.x, (e.y * height - cy) / scale - p.y);
              if (d < min) {
                min = d;
                drive = i;
              }
            }
            if (drive !== -1) last = drivePhase(e.x, e.y);
          } else if (e.phase === "move" && e.pressed && drive !== -1) {
            const a = drivePhase(e.x, e.y),
              d = Math.atan2(Math.sin(a - last), Math.cos(a - last));
            clock += clamp(d, -0.3, 0.3) / ratio(planets[drive]!.teeth);
            last = a;
          } else if (e.phase === "up" || e.phase === "cancel" || e.phase === "leave") drive = -1;
        }
      },
      readout: () => [
        `地球 ${(clock / TAU).toFixed(2)} 周${drive >= 0 ? " · " + planets[drive]!.zh : ""}`,
        `Earth ${(clock / TAU).toFixed(2)} turns${drive >= 0 ? " · " + planets[drive]!.en : ""}`,
      ],
    };
  },
} satisfies Study;
