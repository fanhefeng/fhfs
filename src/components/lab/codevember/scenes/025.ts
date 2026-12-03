import type { Study } from "../types";
import { arrowKeys, brush, clamp, paper } from "./family-c";

type Vertex = { x: number; y: number; z: number };
const cols = 64,
  rows = 28;
const study: Study = {
  hint: [
    "让指针或手指掠过轻纱，沿移动方向鼓起褶皱。方向键或按钮也能送出一阵风。",
    "Sweep a pointer or finger across the chiffon to lift its folds. Send a gust with the arrow keys or button.",
  ],
  keys: arrowKeys,
  controls: [{ kind: "button", id: "gust", label: ["轻吹薄纱", "Breathe on the veil"] }],
  create(canvas) {
    const c = brush(canvas),
      offset = new Float32Array((cols + 1) * (rows + 1)),
      velocity = new Float32Array((cols + 1) * (rows + 1)),
      next = new Float32Array((cols + 1) * (rows + 1));
    let clock = 0.8,
      strength = 0,
      focus = 0.5;
    const positionY = new Float32Array(offset.length);
    const index = (i: number, j: number) => i * (rows + 1) + j;
    function gust(x: number, amount: number, y?: number) {
      for (let i = 1; i < cols; i++)
        for (let j = 0; j <= rows; j++) {
          const n = index(i, j),
            dx = ((i / cols) * 1.25 - 0.12 - x) / 0.16;
          const dy = y === undefined ? 0 : (positionY[n]! - y) / 0.18;
          velocity[n]! += Math.exp(-dx * dx - dy * dy) * amount;
        }
      strength = Math.max(strength, Math.abs(amount));
    }
    return {
      input(e) {
        if (e.type === "pointer" && (e.phase === "down" || e.phase === "move")) {
          focus = e.x;
          if (e.phase === "down") gust(focus, -0.31, e.y);
          else if (Math.abs(e.dx) + Math.abs(e.dy) > 0.0005)
            gust(focus, clamp(e.dy * 5.0 - Math.abs(e.dx) * 1.5, -0.3, 0.3), e.y);
        } else if (e.type === "key" || e.type === "control") {
          if (e.type === "key") {
            if (e.key === "ArrowLeft" || e.key === "ArrowRight")
              focus = clamp(focus + (e.key === "ArrowRight" ? 0.16 : -0.16), 0.12, 0.88);
            gust(focus, e.key === "ArrowDown" ? 0.42 : -0.48);
          } else gust(focus, -0.54);
        }
      },
      draw(f) {
        const { w, h, size } = paper(c, f),
          dt = f.dt === 0 && strength > 0 ? 0.052 : Math.min(0.04, f.dt);
        if (!f.reduced) clock += dt;
        strength = f.dt === 0 ? 0 : strength * Math.exp(-dt * 3.5);
        for (let k = 0; k < 3; k++) {
          const step = dt / 3;
          for (let i = 1; i < cols; i++)
            for (let j = 0; j <= rows; j++) {
              const n = index(i, j),
                top = index(i, Math.max(0, j - 1)),
                bottom = index(i, Math.min(rows, j + 1));
              const along = offset[index(i - 1, j)]! + offset[index(i + 1, j)]! - 2 * offset[n]!;
              const across = offset[top]! + offset[bottom]! - 2 * offset[n]!;
              next[n] =
                velocity[n]! +
                (along * 470 + across * 240 - offset[n]! * 5.3 - velocity[n]! * 1.8) * step;
            }
          for (let i = 1; i < cols; i++)
            for (let j = 0; j <= rows; j++) {
              const n = index(i, j);
              velocity[n] = next[n]!;
              offset[n] = clamp(offset[n]! + velocity[n]! * step, -0.32, 0.32);
            }
        }
        const wall = c.createRadialGradient(
          w * 0.65,
          h * 0.32,
          0,
          w * 0.5,
          h * 0.5,
          Math.max(w, h) * 0.86,
        );
        wall.addColorStop(0, "#4b4034");
        wall.addColorStop(0.56, "#302821");
        wall.addColorStop(1, "#1a1613");
        c.fillStyle = wall;
        c.fillRect(0, 0, w, h);
        const pts: Vertex[][] = [];
        for (let i = 0; i <= cols; i++) {
          const u = i / cols,
            center =
              0.48 +
              0.225 * Math.sin(u * 5.14 + 0.02 + Math.sin(clock * 0.16) * 0.16) +
              0.047 * Math.sin(u * 9.7 + 0.34 + clock * 0.13);
          const twist =
            0.27 +
            1.52 * Math.sin(u * 5.6 + clock * 0.145) +
            0.46 * Math.sin(u * 13.4 - clock * 0.34);
          const breadth = size * (0.21 + 0.033 * Math.sin(u * 7.6 + clock * 0.24));
          const list: Vertex[] = [];
          pts.push(list);
          for (let j = 0; j <= rows; j++) {
            const v = j / rows - 0.5,
              fold = Math.sin(v * 9.8 + u * 7.4 - clock * 0.39),
              flutter = Math.sin(u * 19.5 + clock * 0.45 + v * 3.0);
            const y =
              center * h +
              offset[index(i, j)]! * size +
              v * breadth * Math.cos(twist) +
              fold * breadth * 0.3 * Math.sin(twist) +
              flutter * breadth * 0.06;
            const z =
              v * breadth * Math.sin(twist) -
              fold * breadth * 0.29 * Math.cos(twist) +
              size * 0.1 * Math.sin(u * 6.8 + clock * 0.16);
            const x =
              w * (u * 1.25 - 0.12) +
              breadth * (0.36 * v * Math.sin(u * 8.0 + clock * 0.19) + 0.075 * fold);
            positionY[index(i, j)] = y / h;
            list.push({ x, y, z });
          }
        }
        // Long continuous strips keep the cloth translucent without revealing tessellation seams.
        const strips = Array.from({ length: rows }, (_, j) => ({
          j,
          depth: pts.reduce((z, col) => z + col[j]!.z, 0),
        }));
        strips.sort((a, b) => a.depth - b.depth);
        for (const { j } of strips) {
          const tint = c.createLinearGradient(-0.12 * w, 0, 1.13 * w, 0);
          for (let i = 0; i <= cols; i += 4) {
            const k = Math.min(i, cols - 1),
              a = pts[k]![j]!,
              b = pts[k + 1]![j]!,
              d = pts[k]![j + 1]!;
            const ax = b.x - a.x,
              ay = b.y - a.y,
              az = b.z - a.z,
              bx = d.x - a.x,
              by = d.y - a.y,
              bz = d.z - a.z;
            const nx = ay * bz - az * by,
              ny = az * bx - ax * bz,
              nz = ax * by - ay * bx,
              len = Math.hypot(nx, ny, nz) || 1;
            const grazing = 1 - Math.abs(nz / len),
              lit = Math.abs((nx * 0.25 - ny * 0.46 + nz * 0.76) / len);
            const brightness = clamp(0.16 + 0.5 * lit + 0.41 * grazing);
            tint.addColorStop(
              i / cols,
              "rgba(" +
                Math.round(201 + 52 * brightness) +
                "," +
                Math.round(185 + 57 * brightness) +
                "," +
                Math.round(158 + 68 * brightness) +
                "," +
                (0.23 + 0.48 * brightness) +
                ")",
            );
          }
          c.beginPath();
          c.moveTo(pts[0]![j]!.x, pts[0]![j]!.y);
          for (let i = 1; i <= cols; i++) {
            const v = pts[i]![j]!;
            c.lineTo(v.x, v.y);
          }
          for (let i = cols; i >= 0; i--) {
            const v = pts[i]![j + 1]!;
            c.lineTo(v.x, v.y);
          }
          c.closePath();
          c.fillStyle = tint;
          c.fill();
          c.globalAlpha = 0.24;
          c.lineWidth = 0.68;
          c.strokeStyle = tint;
          c.stroke();
          c.globalAlpha = 1;
        }
        for (let j = 0; j <= rows; j += 4) {
          const hem = j === 0 || j === rows;
          c.strokeStyle = hem ? "rgba(255,244,219,.62)" : "rgba(249,233,196,.09)";
          c.lineWidth = hem ? 1.05 : 0.55;
          c.beginPath();
          for (let i = 0; i <= cols; i++) {
            const q = pts[i]![j]!;
            if (!i) c.moveTo(q.x, q.y);
            else c.lineTo(q.x, q.y);
          }
          c.stroke();
        }
      },
    };
  },
};
export default study;
