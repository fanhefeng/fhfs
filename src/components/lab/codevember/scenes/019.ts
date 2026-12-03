import type { Study } from "../types";
import { brush, clamp, ellipse, paper, randomGenerator, tau } from "./family-c";

function landscape() {
  const sheet = document.createElement("canvas");
  sheet.width = 960;
  sheet.height = 640;
  const c = brush(sheet),
    rand = randomGenerator(191207),
    W = sheet.width,
    H = sheet.height;
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#48454b");
  sky.addColorStop(0.62, "#b29c9b");
  sky.addColorStop(1, "#eed5bc");
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  c.fillStyle = "#fae8c6";
  ellipse(c, 763, 96, 23, 23);
  c.fillStyle = "#625b62";
  ellipse(c, 773, 86, 23, 23);
  for (let bank = 0; bank < 15; bank++) {
    const x = rand() * W,
      y = rand() * H * 0.76,
      span = rand() * 250 + 115;
    const lobes = Array.from({ length: 18 }, (_, i) => {
      const t = i / 17;
      return {
        x: x + (t - 0.5) * span,
        y: y + Math.sin(t * 5 + bank) * 17 + rand() * 7,
        r: (0.26 + 0.79 * Math.sin(Math.PI * t)) * span * (0.13 + rand() * 0.19),
      };
    });
    for (const puff of lobes) {
      c.fillStyle = "#48464b";
      ellipse(c, puff.x, puff.y, puff.r * 1.35, puff.r * 0.63, -0.18);
    }
    for (const puff of lobes) {
      c.fillStyle = "#c9c3b9";
      ellipse(c, puff.x - 3, puff.y - puff.r * 0.25, puff.r * 1.24, puff.r * 0.47, -0.18);
    }
    for (const p of lobes) {
      for (let k = 0; k < 4; k++) {
        const px = p.x + (rand() - 0.5) * p.r * 1.3,
          py = p.y + p.r * (0.13 + rand() * 0.15);
        c.strokeStyle = "rgba(54,50,58,.43)";
        c.lineWidth = 0.9;
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(px + 7, py - 2.6);
        c.stroke();
      }
    }
  }
  for (let level = 0; level < 3; level++) {
    c.beginPath();
    c.moveTo(0, H);
    for (let i = 0; i <= 140; i++) {
      const t = i / 140,
        hill =
          Math.sin(t * 8.3 + level * 3) * 0.4 +
          Math.sin(t * 19 + level) * 0.18 +
          Math.sin(t * 33 + 1) * 0.1;
      c.lineTo(W * t, H * (0.765 + level * 0.064 + hill * 0.16) + rand() * 5);
    }
    c.lineTo(W, H);
    c.closePath();
    c.fillStyle = ["#797175", "#514c50", "#302e31"][level]!;
    c.fill();
  }
  for (let i = 0; i < 128; i++) {
    const x = rand() * W,
      y = H * (0.907 + rand() * 0.09),
      w = 6 + rand() * 16,
      h = 5 + rand() * 12;
    c.fillStyle = "#292629";
    c.fillRect(x, y, w, h);
    c.beginPath();
    c.moveTo(x - 2, y);
    c.lineTo(x + w * 0.4, y - 4 - rand() * 6);
    c.lineTo(x + w + 2, y);
    c.fill();
    c.fillStyle = rand() < 0.42 ? "#e3c7a2" : "#776a66";
    c.fillRect(x + 2, y + 2, 2, 2);
  }
  // A printed halftone changes its dot diameter with the luminance below it.
  const field = c.getImageData(0, 0, W, H).data;
  c.fillStyle = "rgba(27,24,30,.34)";
  for (let y = 0; y < H; y += 5)
    for (let x = (y % 2) * 2; x < W; x += 5) {
      const shade = 1 - field[(y * W + x) * 4]! / 255;
      ellipse(c, x, y, 0.4 + shade * 1.45, 0.4 + shade * 1.45);
    }
  c.strokeStyle = "rgba(49,40,48,.17)";
  c.lineWidth = 0.8;
  for (let i = 0; i < 280; i++) {
    const x = rand() * W,
      y = rand() * H;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 24 + rand() * 42, y + 12 + rand() * 15);
    c.stroke();
  }
  return sheet;
}

const study: Study = {
  hint: [
    "轻点天空或按 Enter，发射一颗新的流星，观察外壳碎裂直到空爆。",
    "Tap the sky or press Enter to launch a meteor and watch it erode and burst.",
  ],
  keys: ["Enter", " "],
  controls: [{ kind: "button", id: "launch", label: ["发射流星", "Launch a meteor"] }],
  create(canvas) {
    const c = brush(canvas),
      bg = landscape(),
      rand = randomGenerator(427);
    let age = 2.5,
      impact = 0.44,
      flight = 3.3,
      launchCount = 1,
      active = false;
    const dust = Array.from({ length: 52 }, () => ({
      a: rand() * tau,
      v: 0.12 + rand() * 0.65,
      delay: rand(),
      size: 1 + rand() * 4,
    }));
    function launch(x = 0.18 + rand() * 0.6) {
      impact = x;
      flight = 2.8 + rand() * 0.85;
      age = 0;
      active = true;
      launchCount++;
    }
    return {
      input(e) {
        if (
          (e.type === "pointer" && e.phase === "down") ||
          e.type === "control" ||
          e.type === "key"
        )
          launch(e.type === "pointer" ? clamp(e.x, 0.15, 0.78) : undefined);
      },
      readout() {
        return age <= flight
          ? [
              age < flight * 0.6 ? "流星 · 燃烧" : "流星 · 剥蚀",
              age < flight * 0.6 ? "Meteor · burning" : "Meteor · fragmenting",
            ]
          : ["流星 · 空爆", "Meteor · airburst"];
      },
      draw(f) {
        const { w, h, size } = paper(c, f);
        if (f.dt === 0 && active && age === 0) age = flight * 0.66;
        if (!f.reduced || active) age += Math.min(0.06, f.dt);
        if (age > flight + 1.76) {
          if (f.reduced) active = false;
          else launch();
        }
        c.drawImage(bg, 0, 0, w, h);
        const u = clamp(age / flight),
          depth = 0.31 + 0.5 * u,
          endY = h * (0.23 + 0.32 * (1 - impact));
        const x = w * (1.01 + (impact - 1.01) * u),
          y = h * 0.87 + (endY - h * 0.87) * u;
        const direction = Math.atan2(h * 0.87 - endY, w * (1.01 - impact));
        if (age <= flight) {
          c.save();
          c.translate(x, y);
          c.rotate(direction);
          const head = size * (0.033 + 0.014 * (1 - u));
          // A continuous incandescent wake sits beneath the separate burning strands.
          const exhaust = c.createLinearGradient(0, 0, w * 0.51, 0);
          exhaust.addColorStop(0, "#fff3ac");
          exhaust.addColorStop(0.14, "#ff7b23");
          exhaust.addColorStop(0.72, "#ec4929");
          exhaust.addColorStop(1, "rgba(189,49,70,0)");
          c.beginPath();
          c.moveTo(0, -head * 0.7);
          c.quadraticCurveTo(w * 0.2, -head * 2.0, w * 0.55, -head * 5.1);
          c.lineTo(w * 0.55, head * 5.8);
          c.quadraticCurveTo(w * 0.18, head * 1.8, 0, head * 0.7);
          c.closePath();
          c.fillStyle = exhaust;
          c.fill();
          for (let i = 0; i < 16; i++) {
            const offset = (i - 7.5) / 7.5,
              wide = head * (0.52 + 0.32 * Math.sin(i * 8) ** 2),
              span = w * (0.19 + (0.56 + 0.18 * Math.sin(i * 3.25)) * depth);
            const wave = Math.sin(launchCount + i * 0.7 + u * 24);
            c.beginPath();
            c.moveTo(0, offset * head * 0.56);
            c.bezierCurveTo(
              span * 0.25,
              offset * head * 1.4,
              span * 0.7,
              offset * head * 3 + wave * head,
              span,
              offset * head * 8.1 + wave * head * 2,
            );
            c.lineTo(span * 0.95, offset * head * 8.1 + wave * head * 2 + wide);
            c.quadraticCurveTo(
              span * 0.36,
              offset * head * 1.9 + wide,
              0,
              offset * head * 0.56 + wide,
            );
            c.closePath();
            c.fillStyle = ["#751139", "#ed3b36", "#ff8929", "#ffbe37", "#fff7c7"][i % 5]!;
            c.fill();
          }
          c.fillStyle = "#f44b29";
          ellipse(c, 0, 0, head * 1.15, head);
          c.fillStyle = "#ffda63";
          ellipse(c, -head * 0.14, 0, head * 0.89, head * 0.75);
          c.fillStyle = "#2a2028";
          ellipse(c, -head * 0.29, 0, head * 0.5, head * 0.46);
          for (const p of dust) {
            if (p.delay > u) continue;
            const agePiece = (u - p.delay) * 1.7,
              dx = agePiece * w * 0.48;
            const dy = Math.sin(p.a) * Math.pow(agePiece, 1.22) * size * 0.32;
            c.fillStyle = p.delay > 0.4 ? "#e55439" : "#d5b278";
            c.fillRect(dx, dy, p.size * 1.8, p.size * 0.75);
          }
          c.restore();
        } else {
          const t = age - flight,
            alpha = Math.max(0, 1 - t / 1.8);
          c.save();
          c.translate(x, y);
          c.globalAlpha = alpha;
          const r = size * (0.028 + Math.min(t, 0.6) * 0.28),
            glow = c.createRadialGradient(0, 0, 0, 0, 0, r);
          glow.addColorStop(0, "#fff5bd");
          glow.addColorStop(0.28, "#ffac4a");
          glow.addColorStop(1, "rgba(247,58,43,0)");
          c.fillStyle = glow;
          ellipse(c, 0, 0, r, r);
          for (const p of dust) {
            const dx = Math.cos(p.a) * size * p.v * t * 0.4,
              dy = Math.sin(p.a) * size * p.v * t * 0.33 + size * t * t * 0.045;
            c.strokeStyle = p.delay > 0.45 ? "#ffab42" : "#d53e44";
            c.lineWidth = p.size * alpha + 0.4;
            c.beginPath();
            c.moveTo(dx * 0.7, dy * 0.7);
            c.lineTo(dx, dy);
            c.stroke();
          }
          c.restore();
        }
      },
    };
  },
};
export default study;
