import type { Study } from "../types";
import { isPaused, Plate, TAU, clamp, generator, oval, paper, surface } from "../family-b";

function specimen(seed: number, section: boolean) {
  const el = surface(170, 208),
    g = el.getContext("2d")!,
    rng = generator(seed);
  const outline = new Path2D();
  outline.moveTo(76, 181);
  outline.bezierCurveTo(61, 179, 65, 151, 53, 136);
  outline.bezierCurveTo(24, 121, 18, 82, 36, 59);
  outline.bezierCurveTo(58, 28, 98, 28, 122, 48);
  outline.bezierCurveTo(153, 69, 153, 110, 126, 135);
  outline.bezierCurveTo(108, 149, 115, 173, 102, 181);
  outline.quadraticCurveTo(90, 188, 76, 181);
  outline.closePath();
  g.save();
  g.clip(outline);
  const shade = g.createRadialGradient(66, 58, 9, 87, 98, 85);
  shade.addColorStop(0, "#dfcfa8");
  shade.addColorStop(0.36, "#c6ad7c");
  shade.addColorStop(0.67, "#9e8152");
  shade.addColorStop(0.9, "#665136");
  shade.addColorStop(1, "#433925");
  g.fillStyle = shade;
  g.fillRect(0, 0, 170, 208);
  for (let i = 0; i < 4700; i++) {
    const x = rng() * 170,
      y = rng() * 190,
      groove = (0.5 + 0.5 * Math.sin(x * 0.17 + Math.sin(y * 0.06))) ** 3;
    const dark = rng() > 0.47;
    g.strokeStyle = dark ? `rgba(65,48,23,${0.17 + 0.25 * groove})` : "rgba(247,229,179,.42)";
    g.lineWidth = 0.4 + 0.65 * rng();
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (1.7 * (x - 85)) / 85, y + (y > 125 ? 2.2 : 1.05));
    g.stroke();
  }
  if (section) {
    const inside = new Path2D();
    inside.moveTo(48, 118);
    inside.bezierCurveTo(17, 63, 57, 39, 84, 41);
    inside.bezierCurveTo(132, 40, 148, 86, 123, 121);
    inside.bezierCurveTo(93, 129, 80, 112, 48, 118);
    inside.closePath();
    g.fillStyle = "#967b49";
    g.fill(inside);
    g.save();
    g.clip(inside);
    for (let j = 0; j < 5200; j++) {
      g.fillStyle = rng() > 0.46 ? "#6f5d3c" : "#b89b64";
      g.fillRect(22 + rng() * 130, 37 + rng() * 96, 0.9, 0.6 + rng());
    }
    g.restore();
  } else {
    for (let i = 0; i < 570; i++) {
      const x = 22 + rng() * 123,
        y = 39 + rng() * 97,
        rad = 0.4 + rng() * 1.4;
      g.fillStyle = "rgba(254,237,188,.8)";
      g.beginPath();
      g.moveTo(x - rad, y);
      g.lineTo(x, y - 2 * rad);
      g.lineTo(x + rad * 0.6, y + 0.5);
      g.fill();
      g.fillStyle = "rgba(71,53,28,.55)";
      g.fillRect(x + rad * 0.5, y, rad * 0.9, rad * 0.8);
    }
    oval(g, 81, 41, 7, 2.2, "#675137");
  }
  g.restore();
  g.strokeStyle = "rgba(71,58,40,.55)";
  g.lineWidth = 1.2;
  g.stroke(outline);
  return el;
}
const study: Study = {
  hint: [
    "按压任一完整马勃再松开，观察孢子从顶端喷出。右边是剖面。",
    "Press and release an intact puffball to expel spores. The right specimen is shown in section.",
  ],
  controls: [{ kind: "button", id: "poke", label: ["轻戳马勃", "Poke a puffball"] }],
  keys: [" ", "1", "2"],
  create(canvas) {
    const plate = new Plate(canvas),
      rendered = [specimen(16, false), specimen(361, false), specimen(892, true)],
      grain = paper(plate.g, 996, 0.065),
      rng = generator(879);
    const figs = [
      { x: 149, base: 322, s: 0.72 },
      { x: 331, base: 317, s: 1.12 },
      { x: 510, base: 311, s: 0.77 },
    ];
    let held = -1,
      next = 1,
      count = 0,
      phase = 0,
      still = false;
    const squish = [0, 0],
      stores = [1, 1];
    const cloud: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      age: number;
      size: number;
      w: number;
    }[] = [];
    function puff(i: number) {
      if (i < 0 || i > 1) return;
      if (still) {
        cloud.length = 0;
        stores[i] = 1;
      }
      if (stores[i]! < 0.15) return;
      const f = figs[i]!,
        n = Math.round(950 * stores[i]!);
      count++;
      squish[i] = 0.28;
      stores[i]! *= 0.25;
      for (let j = 0; j < n; j++) {
        const settled = still ? 0.25 + rng() * 0.76 : 0;
        const a = (rng() - 0.5) * 0.58,
          sp = 25 + rng() * 60;
        cloud.push({
          x: f.x + (rng() - 0.5) * 6 + Math.sin(a) * sp * settled,
          y: f.base - 141 * f.s + 16 - Math.cos(a) * sp * settled,
          vx: Math.sin(a) * sp,
          vy: -Math.cos(a) * sp,
          life: 1.8 + rng() * 2.6,
          age: 0,
          size: 0.55 + rng() * 1.1,
          w: rng() * TAU,
        });
      }
    }
    return {
      draw(f) {
        const g = plate.begin(f, "#e8e0d3"),
          dt = isPaused(f) ? 0 : Math.min(0.04, f.dt);
        still = isPaused(f);
        if (!f.reduced) phase += dt;
        g.fillStyle = grain;
        g.fillRect(-300, -200, 1260, 840);
        g.strokeStyle = "rgba(125,110,85,.25)";
        g.lineWidth = 0.7;
        g.strokeRect(39, 28, 582, 375);
        g.font = "italic 13px Georgia, serif";
        g.textAlign = "right";
        g.fillStyle = "#776b56";
        g.fillText("Lycoperdon perlatum", 599, 53);
        g.font = "10px Georgia,serif";
        g.fillText("Pl. XVI", 599, 69);
        for (let i = 0; i < 3; i++) {
          const p = figs[i]!;
          if (i < 2) {
            const target = held === i ? 0.26 : 0;
            squish[i] = still
              ? target
              : squish[i]! + (target - squish[i]!) * (1 - Math.exp(-7 * dt));
            stores[i] = clamp(stores[i]! + dt * 0.14, 0, 1);
          }
          const amount = squish[i]! || 0;
          g.save();
          g.translate(p.x, p.base);
          g.scale(p.s * (1 + amount * 0.35), p.s * (1 - amount));
          g.drawImage(rendered[i]!, -85, -184);
          g.restore();
          g.fillStyle = "#81735f";
          g.textAlign = "center";
          g.font = "italic 11px Georgia,serif";
          g.fillText(["I", "II", "III"][i]!, p.x, 354);
        }
        for (let i = cloud.length - 1; i >= 0; i--) {
          const c = cloud[i]!;
          c.age += dt;
          if (c.age >= c.life) {
            cloud.splice(i, 1);
            continue;
          }
          c.vx += (Math.sin(c.y * 0.05 + c.w + phase) * 9 + 3) * dt;
          c.vy += 7 * dt;
          c.vx *= Math.exp(-0.15 * dt);
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          g.fillStyle = `rgba(121,91,45,${(0.49 * (1 - c.age / c.life)).toFixed(3)})`;
          g.fillRect(c.x, c.y, c.size, c.size);
        }
      },
      input(e) {
        if (e.type === "control" || e.type === "key") {
          const i = e.type === "key" && e.key !== " " ? Number(e.key) - 1 : next;
          puff(i);
          next = 1 - i;
        } else if (e.type === "pointer") {
          if (e.phase === "down") {
            const [x, y] = plate.point(e.x, e.y);
            held = figs
              .slice(0, 2)
              .findIndex(
                (p) => Math.abs(x - p.x) < 64 * p.s && y > p.base - 150 * p.s && y < p.base + 2,
              );
          }
          if (e.phase === "up") {
            puff(held);
            held = -1;
          }
          if (e.phase === "cancel") held = -1;
        }
      },
      readout: () => [`已喷发 ${count} 次`, `Puffs · ${count}`],
    };
  },
};
export default study;
