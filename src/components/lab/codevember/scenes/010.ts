import type { Study } from "../types";
import { isPaused, Plate, clamp, generator, oval, paper, surface } from "../family-b";

type V = [number, number, number];
function unit(x: number, y: number, z: number): V {
  const len = Math.hypot(x, y, z);
  return [x / len, y / len, z / len];
}
function refract(i: V, n: V, eta: number): V | null {
  const cos = -(i[0] * n[0] + i[1] * n[1] + i[2] * n[2]);
  const disc = 1 - eta * eta * (1 - cos * cos);
  if (disc < 0) return null;
  const k = eta * cos - Math.sqrt(disc);
  return [eta * i[0] + k * n[0], eta * i[1] + k * n[1], eta * i[2] + k * n[2]];
}
const study: Study = {
  hint: [
    "拖动雕塑使其晃动。折射率、太阳角度和波纹会改变墙上的聚光纹。",
    "Drag the glass to disturb it. Index, sun angle and waves change the focused light on the wall.",
  ],
  controls: [
    { kind: "button", id: "shape", label: ["切换球体、水滴、立方体", "Cycle sphere, drop, cube"] },
    { kind: "button", id: "color", label: ["切换玻璃颜色", "Cycle glass tint"] },
    { kind: "button", id: "shuffle", label: ["随机材质", "Randomize material"] },
    {
      kind: "range",
      id: "index",
      label: ["折射率", "Refractive index"],
      min: 1,
      max: 1.8,
      step: 0.01,
      initial: 1.33,
    },
    {
      kind: "range",
      id: "sun",
      label: ["太阳高度", "Sun angle"],
      min: 16,
      max: 70,
      step: 1,
      initial: 42,
    },
    {
      kind: "range",
      id: "wave",
      label: ["波纹幅度", "Wave amplitude"],
      min: 0,
      max: 1,
      step: 0.01,
      initial: 0.45,
    },
    {
      kind: "range",
      id: "flow",
      label: ["流速", "Flow"],
      min: 0,
      max: 1,
      step: 0.01,
      initial: 0.45,
    },
  ],
  keys: [" ", "ArrowLeft", "ArrowRight"],
  create(canvas) {
    const plate = new Plate(canvas),
      grain = paper(plate.g, 10, 0.027);
    const texture = surface(216, 168),
      t = texture.getContext("2d")!,
      img = t.createImageData(texture.width, texture.height);
    const density = new Float32Array(texture.width * texture.height);
    const rng = generator(730);
    const grid = 105;
    const rayX = new Float32Array(grid * grid),
      rayY = new Float32Array(grid * grid);
    const det = new Float32Array(grid * grid);
    const pigments = [
      [130, 207, 155],
      [226, 231, 218],
      [200, 145, 202],
      [222, 169, 89],
      [72, 80, 92],
    ] as const;
    let index = 1.33,
      sun = 42,
      wave = 0.45,
      flow = 0.45,
      shape = 0,
      color = 0,
      phase = 0,
      wobble = 0,
      tilt = 0,
      last = -2,
      age = 0,
      dirty = true;
    function cast() {
      density.fill(0);
      const light = unit(0.22 + (sun - 42) * 0.009, 0.21 + (sun - 42) * 0.006, 1);
      const ripple = 0.57 * wave + 0.1 * Math.abs(wobble);
      rayX.fill(NaN);
      det.fill(NaN);
      for (let row = 0; row < grid; row++)
        for (let col = 0; col < grid; col++) {
          const at = row * grid + col,
            sx = (2 * col) / (grid - 1) - 1,
            sy = (2 * row) / (grid - 1) - 1;
          const outline = shape === 1 ? 0.85 - 0.22 * sy : 1;
          const x = sx / outline,
            y = sy;
          const radius = x * x + y * y;
          if (shape !== 2 && radius >= 0.995) continue;
          const z = shape === 2 ? -0.72 : -Math.sqrt(1 - radius);
          const mainWave = 12 * x + 6 * y + phase,
            crossWave = 9 * y - 6 * x - phase * 0.67,
            fineWave = 15 * y + 18 * x + 0.6 * phase;
          const gradientX =
            ripple * (Math.cos(mainWave) - 0.53 * Math.cos(crossWave) + 0.48 * Math.sin(fineWave)) +
            0.04 * tilt;
          const gradientY =
            ripple *
            (0.46 * Math.cos(mainWave) + 0.91 * Math.cos(crossWave) + 0.39 * Math.sin(fineWave));
          const normal =
            shape === 2 ? unit(gradientX, gradientY, -1) : unit(x + gradientX, y + gradientY, z);
          const inside = refract(light, normal, 1 / index);
          if (!inside) continue;
          const span =
            shape === 2 ? 1.44 / inside[2] : -2 * (x * inside[0] + y * inside[1] + z * inside[2]);
          const ex = x + inside[0] * span,
            ey = y + inside[1] * span,
            ez = z + inside[2] * span;
          const back =
            shape === 2
              ? unit(-gradientY * 0.7, gradientX * 0.5, -1)
              : unit(-ex + 0.68 * gradientY, -ey - 0.68 * gradientX, -ez);
          const exiting = refract(inside, back, index);
          if (!exiting || exiting[2] < 0.1) continue;
          const dist = (4.0 - ez) / exiting[2];
          const px = 108 + (ex * outline + dist * exiting[0] - light[0] * 3.8) * 66;
          const py = 84 + (ey + dist * exiting[1] - light[1] * 3.8) * 54;
          rayX[at] = px;
          rayY[at] = py;
          const i = Math.floor(px),
            j = Math.floor(py);
          if (i < 0 || i >= 215 || j < 0 || j >= 167) continue;
          const fx = px - i,
            fy = py - j,
            k = j * 216 + i;
          density[k]! += (1 - fx) * (1 - fy);
          density[k + 1]! += fx * (1 - fy);
          density[k + 216]! += (1 - fx) * fy;
          density[k + 217]! += fx * fy;
        }
      const tint = pigments[color]!;
      for (let k = 0; k < density.length; k++) {
        const d =
          (density[k]! * 4 +
            (density[k - 1] ?? 0) +
            (density[k + 1] ?? 0) +
            (density[k - 216] ?? 0) +
            (density[k + 216] ?? 0)) *
          0.125;
        const mix = 1 - Math.exp(-d * 0.28);
        for (let j = 0; j < 3; j++) img.data[k * 4 + j] = tint[j]! + (255 - tint[j]!) * mix;
        img.data[k * 4 + 3] = Math.min(245, 255 * (1 - Math.exp(-d * 0.68)));
      }
      t.putImageData(img, 0, 0);
      // A fold in the refracted ray map concentrates light along a curve.
      // Locate its zero Jacobian on the incident grid and project that curve to the wall.
      for (let row = 1; row < grid - 1; row++)
        for (let col = 1; col < grid - 1; col++) {
          const k = row * grid + col;
          det[k] =
            (rayX[k + 1]! - rayX[k - 1]!) * (rayY[k + grid]! - rayY[k - grid]!) -
            (rayY[k + 1]! - rayY[k - 1]!) * (rayX[k + grid]! - rayX[k - grid]!);
        }
      const lines = new Path2D();
      for (let row = 2; row < grid - 2; row++)
        for (let col = 2; col < grid - 2; col++) {
          const k = row * grid + col,
            corners = [k, k + 1, k + grid + 1, k + grid];
          if (!corners.every((i) => Number.isFinite(det[i]!))) continue;
          let firstX = 0,
            firstY = 0,
            first = true;
          for (let n = 0; n < 4; n++) {
            const a = corners[n]!,
              b = corners[(n + 1) % 4]!;
            if (det[a]! < 0 === det[b]! < 0) continue;
            const fraction = det[a]! / (det[a]! - det[b]!);
            const x = rayX[a]! + (rayX[b]! - rayX[a]!) * fraction,
              y = rayY[a]! + (rayY[b]! - rayY[a]!) * fraction;
            if (first) {
              firstX = x;
              firstY = y;
              first = false;
            } else {
              if (Math.hypot(x - firstX, y - firstY) < 13) {
                lines.moveTo(firstX, firstY);
                lines.lineTo(x, y);
              }
              first = true;
            }
          }
        }
      t.save();
      t.lineCap = "round";
      t.lineJoin = "round";
      t.strokeStyle = `rgba(${tint},.38)`;
      t.lineWidth = 4.3;
      t.stroke(lines);
      t.strokeStyle = `rgba(${tint.map((channel) => Math.round(channel * 0.42 + 255 * 0.58)).join(",")},.78)`;
      t.lineWidth = 1.9;
      t.stroke(lines);
      t.strokeStyle = "rgba(255,255,234,.8)";
      t.lineWidth = 0.66;
      t.stroke(lines);
      // The oblique receiver has a soft edge rather than the rectangular edge of its texture.
      t.translate(108, 84);
      t.scale(108, 80);
      t.globalCompositeOperation = "destination-in";
      const fall = t.createRadialGradient(0, 0, 0.66, 0, 0, 1.02);
      fall.addColorStop(0, "#fff");
      fall.addColorStop(1, "transparent");
      t.fillStyle = fall;
      t.fillRect(-1.1, -1.1, 2.2, 2.2);
      t.restore();
    }
    return {
      draw(f) {
        const g = plate.begin(f, "#e9e5dd");
        const dt = isPaused(f) ? 0 : f.dt;
        age += dt;
        if (dt > 0) {
          phase += dt * flow * (f.reduced ? 0.3 : 0.9);
          wobble *= Math.exp(-2 * dt);
        }
        if (
          dirty ||
          (dt > 0 && flow > 0 && age - last > 0.09) ||
          (Math.abs(wobble) > 0.001 && dt > 0)
        ) {
          cast();
          last = age;
          dirty = false;
        }
        const floor = g.createLinearGradient(0, 330, 0, 440);
        floor.addColorStop(0, "#b5b2aa");
        floor.addColorStop(1, "#e7e1d6");
        g.fillStyle = floor;
        g.fillRect(0, 337, 660, 103);
        const wall = g.createLinearGradient(40, 0, 650, 430);
        wall.addColorStop(0, "#eeeae2");
        wall.addColorStop(1, "#d9d4c9");
        g.fillStyle = wall;
        g.fillRect(0, 0, 660, 338);
        g.save();
        g.strokeStyle = "rgba(65,60,52,.32)";
        g.lineWidth = 8;
        g.shadowColor = "rgba(60,58,45,.27)";
        g.shadowBlur = 4;
        const shift = (sun - 42) * 1.5;
        for (const x of [123, 575]) {
          g.beginPath();
          g.moveTo(x + shift, 0);
          g.lineTo(x + shift, 339);
          g.stroke();
        }
        g.beginPath();
        g.moveTo(0, 12 + shift);
        g.lineTo(660, 256 + shift);
        g.stroke();
        g.restore();
        const cx = 259,
          cy = 171;
        g.save();
        g.translate(410 + (sun - 42) * 0.45, 254);
        g.rotate(0.47);
        oval(g, 0, 0, 129, 72, "rgba(67,76,59,.36)");
        g.restore();
        g.save();
        g.translate(410 + (sun - 42) * 0.45, 254);
        g.rotate(0.47);
        g.drawImage(texture, -143, -83, 286, 166);
        g.restore();
        g.fillStyle = "#d7d3c9";
        g.beginPath();
        g.moveTo(151, 244);
        g.lineTo(196, 220);
        g.lineTo(334, 220);
        g.lineTo(304, 244);
        g.fill();
        g.fillStyle = "#f2eee4";
        g.fillRect(151, 244, 153, 156);
        g.fillStyle = "#b4afa5";
        g.beginPath();
        g.moveTo(304, 244);
        g.lineTo(334, 220);
        g.lineTo(334, 370);
        g.lineTo(304, 400);
        g.fill();
        const c = pigments[color]!;
        g.save();
        g.translate(cx, cy + Math.sin(phase * 4) * wobble * 5);
        g.rotate(wobble * 0.085);
        g.beginPath();
        if (shape === 0) g.ellipse(0, 0, 57, 61, 0, 0, Math.PI * 2);
        else if (shape === 1) {
          g.moveTo(0, -77);
          g.bezierCurveTo(5, -40, 56, -5, 50, 27);
          g.bezierCurveTo(47, 78, -50, 78, -52, 23);
          g.bezierCurveTo(-55, -7, -8, -43, 0, -77);
        } else {
          g.roundRect(-52, -51, 103, 105, 9);
        }
        g.closePath();
        g.clip();
        const lens = g.createRadialGradient(-14, -17, 6, 0, 0, 72);
        lens.addColorStop(0, `rgba(${c},.42)`);
        lens.addColorStop(0.58, `rgba(${c},.72)`);
        lens.addColorStop(0.82, "rgba(231,242,220,.75)");
        lens.addColorStop(1, `rgb(${c})`);
        g.fillStyle = lens;
        g.fillRect(-86, -86, 172, 172);
        g.globalAlpha = 0.53;
        g.drawImage(texture, -91, -60, 173, 139);
        g.globalAlpha = 1;
        g.fillStyle = "rgba(255,255,244,.72)";
        g.beginPath();
        g.moveTo(-43, -19);
        g.quadraticCurveTo(-40, -40, -26, -44);
        g.lineTo(-35, -23);
        g.quadraticCurveTo(-40, -20, -43, -19);
        g.fill();
        g.strokeStyle = "rgba(254,255,241,.46)";
        g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(-31, -39);
        g.quadraticCurveTo(-11, -58, 12, -49);
        g.stroke();
        g.strokeStyle = "rgba(93,127,99,.51)";
        g.lineWidth = 2.6;
        g.beginPath();
        g.moveTo(43, -28);
        g.quadraticCurveTo(63, -4, 46, 26);
        g.stroke();
        g.restore();
        g.fillStyle = grain;
        g.fillRect(0, 0, 660, 440);
      },
      input(e) {
        if (e.type === "control") {
          if (e.id === "shape") shape = (shape + 1) % 3;
          else if (e.id === "color") color = (color + 1) % pigments.length;
          else if (e.id === "shuffle") {
            shape = Math.floor(rng() * 3);
            color = Math.floor(rng() * pigments.length);
            index = Math.round(100 + rng() * 80) / 100;
            wave = Math.round(rng() * 100) / 100;
            flow = Math.round(rng() * 100) / 100;
            sun = Math.round(16 + rng() * 54);
          } else if (e.value != null) {
            if (e.id === "index") index = e.value;
            if (e.id === "sun") sun = e.value;
            if (e.id === "flow") flow = e.value;
            if (e.id === "wave") wave = e.value;
          }
        } else if (e.type === "pointer" && e.pressed) {
          tilt = clamp(tilt + e.dx * 6, -1, 1);
          wobble = clamp(wobble + e.dx * 10 + e.dy * 6 + 0.08, -1, 1);
          phase += e.dx * 4 + e.dy * 2;
        } else if (e.type === "key") {
          if (e.key === " ") shape = (shape + 1) % 3;
          else sun = clamp(sun + (e.key === "ArrowLeft" ? -3 : 3), 16, 70);
        }
        if (e.type !== "pointer" || e.pressed) dirty = true;
      },
      ranges: () => ({ index, sun, wave, flow }),
      readout: () => [
        ["球体", "水滴", "立方体"][shape]! +
          " · " +
          ["翠绿", "无色", "粉红", "琥珀", "墨色"][color]! +
          " · n " +
          index.toFixed(2),
        ["Sphere", "Drop", "Cube"][shape]! +
          " · " +
          ["emerald", "clear", "pink", "amber", "ink"][color]! +
          " · n " +
          index.toFixed(2),
      ],
    };
  },
};
export default study;
