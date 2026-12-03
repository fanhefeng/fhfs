import type { Study } from "../types";
import { begin, clamp, mix, paper, surface, TAU } from "./family-a";
const colors = ["#70645b", "#373335", "#344765", "#8b5146", "#3b3533", "#434c54", "#847657"];
const segments = 50;
type Knot = { x: number; y: number; px: number; py: number };
function target(line: number, i: number, winding: number) {
  const t = i / segments,
    env = Math.sin(Math.PI * t) ** 2,
    a = t * TAU * 1.62 + line * 0.27;
  return {
    x: t + winding * 0.135 * env * Math.sin(a * 1.4 + 0.35),
    y:
      0.28 +
      line * 0.073 +
      0.06 * Math.sin(t * 4.1 + line * 0.78) +
      winding * 0.185 * env * Math.cos(a * 1.39 + 0.2),
  };
}
export default {
  hint: [
    "在中间绕圈搅动七条线，沿直线慢慢划过，把线结梳开。",
    "Wind the threads in circles. Draw a slow straight stroke to comb them out.",
  ],
  controls: [
    { kind: "button", id: "stir", label: ["搅动", "Stir"] },
    { kind: "button", id: "comb", label: ["梳开", "Comb"] },
  ],
  keys: ["s", "S", "c", "C", "Enter"],
  create(canvas) {
    const g = surface(canvas),
      grain = paper(g, 71);
    const strands = colors.map((_, line) =>
      Array.from({ length: segments + 1 }, (_, i) => {
        const { x, y } = target(line, i, 1);
        return { x, y, px: x, py: y };
      }),
    );
    let winding = 1.0,
      goal = 1.0,
      action = 0,
      handX = 0.5,
      handY = 0.5,
      prevX = 0,
      prevY = 0,
      influence = 0,
      crossings = 0;
    let directPose = false;
    function trigger(stir: boolean) {
      directPose = true;
      goal = stir ? Math.min(1.8, Math.max(goal + 0.5, 1.1)) : 0;
      action = stir ? 1 : -1;
    }
    function interact(x: number, y: number, dx: number, dy: number) {
      const len = Math.hypot(dx, dy);
      if (len < 0.0002) return;
      const angular = (prevX * dy - prevY * dx) / Math.max(0.00005, len * Math.hypot(prevX, prevY));
      const swirl = Math.abs(angular);
      goal = clamp(goal + (swirl > 0.12 ? swirl * 0.045 : -len * 0.48), 0, 1.85);
      for (const line of strands)
        for (let i = 1; i < segments; i++) {
          const p = line[i]!,
            dist = Math.hypot(p.x - x, p.y - y);
          if (dist > 0.18) continue;
          const weight = (1 - dist / 0.18) ** 2;
          p.x += clamp(dx, -0.08, 0.08) * weight * 0.78;
          p.y += clamp(dy, -0.08, 0.08) * weight * 0.78;
        }
      handX = x;
      handY = y;
      prevX = dx;
      prevY = dy;
      influence = 1;
    }
    return {
      draw(f) {
        const dt = Math.min(0.035, f.dt);
        if (directPose && (f.paused || dt === 0)) {
          winding = goal;
          strands.forEach((points, line) =>
            points.forEach((p, i) => {
              const end = target(line, i, goal);
              p.x = p.px = end.x;
              p.y = p.py = end.y;
            }),
          );
        }
        const recount = directPose;
        directPose = false;
        winding = mix(winding, goal, 1 - Math.exp(-dt * 3));
        action *= Math.exp(-dt * 1.8);
        influence *= Math.exp(-dt * 2.8);
        begin(g, f, "#e7e0d4");
        g.fillStyle = grain;
        g.fillRect(0, 0, f.width, f.height);
        for (let line = 0; line < strands.length; line++) {
          const points = strands[line]!;
          for (let i = 1; i < segments; i++) {
            const p = points[i]!,
              t = target(line, i, winding);
            const vx = (p.x - p.px) * 0.83,
              vy = (p.y - p.py) * 0.83;
            p.px = p.x;
            p.py = p.y;
            p.x += vx + (t.x - p.x) * dt * 1.48;
            p.y += vy + (t.y - p.y) * dt * 1.48;
            if (action > 0 && i > 10 && i < 38) {
              p.y += Math.sin(i * 0.21 + line * 0.3 + f.time * 3) * action * dt * 0.013;
            }
          }
          for (let step = 0; step < 3; step++)
            for (let i = 0; i < segments; i++) {
              const a = points[i]!,
                b = points[i + 1]!,
                dx = b.x - a.x,
                dy = b.y - a.y,
                n = Math.hypot(dx, dy);
              const q = target(line, i, winding),
                r = target(line, i + 1, winding);
              const rest = Math.hypot(r.x - q.x, r.y - q.y),
                relax = ((n - rest) / (n || 1)) * 0.36;
              if (i !== 0) {
                a.x += dx * relax;
                a.y += dy * relax;
              }
              if (i + 1 !== segments) {
                b.x -= dx * relax;
                b.y -= dy * relax;
              }
            }
          g.beginPath();
          g.moveTo(points[0]!.x * f.width, points[0]!.y * f.height);
          for (let i = 1; i < segments; i++) {
            const a = points[i]!,
              b = points[i + 1]!;
            g.quadraticCurveTo(
              a.x * f.width,
              a.y * f.height,
              (a.x + b.x) * f.width * 0.5,
              (a.y + b.y) * f.height * 0.5,
            );
          }
          const end = points[segments]!;
          g.lineTo(end.x * f.width, end.y * f.height);
          g.lineWidth = 2.8;
          g.strokeStyle = "#e2daca";
          g.stroke();
          g.lineWidth = 1.2;
          g.strokeStyle = colors[line]!;
          g.stroke();
        }
        // Count intersections between different ink lines in normalized coordinates.
        if (recount || Math.floor(f.time * 5) % 3 === 0) {
          const side = (p: Knot, q: Knot, r: Knot) =>
            (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
          let count = 0;
          for (let a = 0; a < strands.length; a++)
            for (let b = a + 1; b < strands.length; b++) {
              const la = strands[a]!,
                lb = strands[b]!;
              for (let i = 0; i < segments; i++)
                for (let j = 0; j < segments; j++) {
                  const p = la[i]!,
                    q = la[i + 1]!,
                    r = lb[j]!,
                    s = lb[j + 1]!;
                  if (
                    Math.max(p.x, q.x) < Math.min(r.x, s.x) ||
                    Math.max(r.x, s.x) < Math.min(p.x, q.x)
                  )
                    continue;
                  if (side(p, q, r) * side(p, q, s) < 0 && side(r, s, p) * side(r, s, q) < 0)
                    count++;
                }
            }
          crossings = count;
        }
        if (influence > 0.06) {
          g.strokeStyle = `rgba(67,56,49,${influence * 0.3})`;
          g.lineWidth = 0.75;
          g.beginPath();
          g.arc(handX * f.width, handY * f.height, 4, 0, TAU);
          g.stroke();
        }
      },
      input(e) {
        if (e.type === "control") trigger(e.id === "stir");
        if (e.type === "key") trigger(e.key.toLowerCase() === "s");
        if (e.type === "pointer" && e.phase === "move") interact(e.x, e.y, e.dx, e.dy);
        if (e.type === "pointer" && (e.phase === "leave" || e.phase === "up")) {
          prevX = 0;
          prevY = 0;
        }
      },
      readout: () => [`交叉点 ${crossings}`, `${crossings} crossings`],
    };
  },
} satisfies Study;
