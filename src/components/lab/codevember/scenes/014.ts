import type { Study } from "../types";
import { Plate, clamp, generator, oval, surface } from "../family-b";

const px = [138, 162, 186, 210, 234, 258, 282];
const py = px.map((_, i) => 72 + 3.1 * i + 1.3 * i * i);
const resting = [174.61, 196, 220, 246.94, 293.66, 329.63, 392];
const peg = (i: number) => py[i]! - 16;
function body() {
  const c = surface(420, 420),
    g = c.getContext("2d")!,
    rng = generator(1411);
  const outline = new Path2D();
  outline.moveTo(97, 63);
  outline.bezierCurveTo(97, 43, 110, 30, 133, 33);
  outline.bezierCurveTo(210, 33, 284, 66, 313, 114);
  outline.quadraticCurveTo(326, 129, 325, 151);
  outline.lineTo(325, 347);
  outline.quadraticCurveTo(325, 371, 303, 374);
  outline.lineTo(118, 374);
  outline.quadraticCurveTo(95, 374, 95, 351);
  outline.closePath();
  g.shadowColor = "#65503b";
  g.shadowBlur = 13;
  g.shadowOffsetY = 9;
  const wood = g.createLinearGradient(95, 0, 327, 0);
  wood.addColorStop(0, "#352318");
  wood.addColorStop(0.14, "#6b4931");
  wood.addColorStop(0.57, "#795234");
  wood.addColorStop(1, "#472d20");
  g.fillStyle = wood;
  g.fill(outline);
  g.shadowColor = "transparent";
  g.save();
  g.clip(outline);
  for (let j = 0; j < 1350; j++) {
    const x = 95 + rng() * 232;
    g.strokeStyle = `rgba(241,179,109,${rng() * 0.13})`;
    g.lineWidth = 0.3 + rng() * 0.8;
    g.beginPath();
    g.moveTo(x, 32);
    g.bezierCurveTo(x + 7, 170, x - 7, 230, x + 3, 377);
    g.stroke();
  }
  g.restore();
  const soundboard = new Path2D();
  soundboard.moveTo(116, 74);
  soundboard.quadraticCurveTo(116, 61, 130, 65);
  soundboard.quadraticCurveTo(225, 65, 296, 123);
  soundboard.lineTo(301, 328);
  soundboard.quadraticCurveTo(301, 339, 293, 339);
  soundboard.lineTo(123, 339);
  soundboard.quadraticCurveTo(115, 338, 115, 329);
  soundboard.closePath();
  const spruce = g.createLinearGradient(116, 100, 305, 320);
  spruce.addColorStop(0, "#e7c489");
  spruce.addColorStop(0.54, "#e4bc79");
  spruce.addColorStop(1, "#c99f61");
  g.fillStyle = spruce;
  g.fill(soundboard);
  g.strokeStyle = "#68452c";
  g.lineWidth = 3;
  g.stroke(soundboard);
  g.save();
  g.clip(soundboard);
  for (let i = 0; i < 430; i++) {
    const x = 116 + rng() * 188;
    g.strokeStyle = `rgba(133,86,43,${rng() * 0.13})`;
    g.lineWidth = 0.45 + rng() * 0.6;
    g.beginPath();
    g.moveTo(x, 65);
    g.quadraticCurveTo(x + 1, 202, x - 1, 340);
    g.stroke();
  }
  g.restore();
  oval(g, 218, 221, 23, 22, "#c29b65");
  oval(g, 218, 221, 20, 19, "#7c5b3c");
  oval(g, 218, 221, 17, 16, "#34251c");
  oval(g, 218, 219, 15, 13, "#211a16");
  g.fillStyle = "#6a4c31";
  g.fillRect(124, 315, 167, 7);
  g.fillStyle = "#f1dfaf";
  g.fillRect(125, 314, 165, 3);
  for (let i = 0; i < px.length; i++) oval(g, px[i]!, 348, 2.2, 2.2, "#d2b574");
  return c;
}
const study: Study = {
  hint: [
    "拨动或横扫七根弦。上下拖动弦轴调弦，数字键 1 至 7 也可弹奏。",
    "Pluck or brush across seven strings. Drag a tuning peg up or down. Play with keys 1–7.",
  ],
  controls: [
    { kind: "button", id: "strum", label: ["扫弦", "Strum"] },
    { kind: "button", id: "mute", label: ["静音或恢复", "Mute or unmute"] },
    {
      kind: "range",
      id: "tension",
      label: ["选中弦张力 (N)", "Selected string tension (N)"],
      min: 26,
      max: 99,
      step: 1,
      initial: 62,
    },
  ],
  keys: ["1", "2", "3", "4", "5", "6", "7", " ", "ArrowUp", "ArrowDown"],
  create(canvas) {
    const plate = new Plate(canvas, 420, 420),
      instrument = body(),
      rng = generator(140);
    const forces = Array(7).fill(62) as number[],
      energy = Array(7).fill(0) as number[],
      ages = Array(7).fill(0) as number[];
    let audio: AudioContext | undefined,
      out: GainNode | undefined,
      muted = false,
      selected = 2,
      adjust = -1,
      lastX: number | undefined,
      lastY = 0,
      rakeTime = -1,
      rakeIndex = 0;
    const hz = (i: number) => resting[i]! * Math.sqrt(forces[i]! / 62);
    function unlock() {
      if (!audio) {
        try {
          audio = new AudioContext();
          out = audio.createGain();
          out.gain.value = muted ? 0 : 0.53;
          out.connect(audio.destination);
        } catch {
          return;
        }
      }
      if (audio.state === "suspended") void audio.resume().catch(() => {});
    }
    function play(i: number, power = 0.83, delay = 0) {
      selected = i;
      energy[i] = power;
      ages[i] = 0.022;
      if (!audio || !out || muted) return;
      const rate = audio.sampleRate,
        freq = hz(i),
        period = Math.max(4, Math.round(rate / freq - 0.5)),
        length = Math.ceil(rate * 2.5);
      const buffer = audio.createBuffer(1, length, rate),
        v = buffer.getChannelData(0);
      for (let j = 0; j < period; j++) v[j] = (rng() - 0.5) * power * 0.68;
      for (let j = period; j < length; j++) v[j] = 0.498 * (v[j - period]! + v[j - period + 1]!);
      const node = audio.createBufferSource();
      node.buffer = buffer;
      node.connect(out);
      node.onended = () => node.disconnect();
      node.start(audio.currentTime + delay);
    }
    function sweep() {
      unlock();
      rakeTime = 0;
      rakeIndex = 0;
      for (let i = 0; i < 7; i++) play(i, 0.54, i * 0.071);
    }
    return {
      draw(f) {
        const g = plate.begin(f, "#e5dac5");
        g.drawImage(instrument, 0, 0);
        if (rakeTime >= 0) {
          rakeTime += f.dt;
          while (rakeIndex < 7 && rakeTime >= rakeIndex * 0.071) {
            ages[rakeIndex] = 0;
            energy[rakeIndex++] = 0.8;
          }
          if (rakeIndex === 7) rakeTime = -1;
        }
        for (let i = 0; i < px.length; i++) {
          ages[i]! += f.dt;
          energy[i]! *= Math.exp(-2.45 * f.dt);
          const x = px[i]!,
            y = py[i]!,
            a = energy[i]! * (f.reduced ? 1.5 : 4.1) * Math.sin(ages[i]! * 51);
          g.beginPath();
          g.moveTo(x + 1.25, y);
          g.quadraticCurveTo(x + a + 1.25, (y + 314) / 2, x + 1.25, 348);
          g.strokeStyle = "#76593799";
          g.lineWidth = 1.5;
          g.stroke();
          g.beginPath();
          g.moveTo(x, y);
          g.quadraticCurveTo(x + a, (y + 314) / 2, x, 348);
          g.strokeStyle = i === selected ? "#f9e9b3" : "#d6c6a2";
          g.lineWidth = 1.15;
          g.stroke();
          const shiny = g.createRadialGradient(x - 2, peg(i) - 2, 0, x, peg(i), 6);
          shiny.addColorStop(0, "#eee3c2");
          shiny.addColorStop(0.4, "#9d8761");
          shiny.addColorStop(0.72, "#463726");
          shiny.addColorStop(1, "#382d24");
          oval(g, x, peg(i), 6.4, 6.4, shiny);
          g.save();
          g.translate(x, peg(i));
          g.rotate((forces[i]! - 62) * 0.08 - 0.5);
          g.fillStyle = "#3c3025";
          g.fillRect(-3, -0.7, 6, 1.4);
          g.restore();
        }
      },
      input(e) {
        if (e.type === "key") {
          unlock();
          if (e.key === " ") sweep();
          else if (e.key.startsWith("Arrow"))
            forces[selected] = clamp(forces[selected]! + (e.key === "ArrowUp" ? 2 : -2), 26, 99);
          else {
            const n = Number(e.key) - 1;
            if (n >= 0 && n < 7) play(n);
          }
        } else if (e.type === "control") {
          unlock();
          if (e.id === "strum") sweep();
          if (e.id === "tension" && e.value != null) {
            forces[selected] = e.value;
            play(selected, 0.42);
          }
          if (e.id === "mute") {
            muted = !muted;
            if (audio && out) out.gain.setTargetAtTime(muted ? 0 : 0.53, audio.currentTime, 0.014);
          }
        } else if (e.type === "pointer") {
          const [x, y] = plate.point(e.x, e.y);
          if (e.phase === "down") {
            unlock();
            lastX = x;
            lastY = y;
            const i = px.findIndex((v, k) => Math.hypot(v - x, peg(k) - y) < 11);
            adjust = i;
            if (i >= 0) selected = i;
            else {
              const hit = px.findIndex((v, k) => Math.abs(v - x) < 9 && y > py[k]! && y < 350);
              if (hit >= 0) play(hit);
            }
          } else if (e.phase === "move" && e.pressed && lastX != null) {
            if (adjust >= 0) {
              forces[adjust] = clamp(forces[adjust]! + (lastY - y) * 0.65, 26, 99);
            } else
              for (let i = 0; i < 7; i++)
                if ((x - px[i]!) * (lastX - px[i]!) <= 0 && x !== lastX && y > py[i]! && y < 350)
                  play(i, clamp(0.4 + Math.abs(x - lastX) * 0.012, 0.4, 1));
            lastX = x;
            lastY = y;
          } else if (e.phase === "up" || e.phase === "cancel") {
            if (adjust >= 0 && e.phase === "up") play(adjust, 0.45);
            adjust = -1;
            lastX = undefined;
          }
        }
      },
      ranges: () => ({ tension: Math.round(forces[selected]!) }),
      readout: () => [
        `第 ${selected + 1} 弦 · ${forces[selected]!.toFixed(1)} N · ${hz(selected).toFixed(1)} Hz${muted ? " · 静音" : ""}`,
        `String ${selected + 1} · ${forces[selected]!.toFixed(1)} N · ${hz(selected).toFixed(1)} Hz${muted ? " · muted" : ""}`,
      ],
      dispose() {
        if (audio) void audio.close().catch(() => {});
      },
    };
  },
};
export default study;
