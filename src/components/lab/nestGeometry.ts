import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshPhongMaterial,
  Vector3,
} from "three";

const TURN = Math.PI * 2;
const HEIGHT = 2.78;
const SHOULDER_Y = 1.1;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(x, hi));

/** Depth runs from the shoulder (0) to the bottom (1). The negative part is
 * the narrow neck. Interpolating the upper profile and rounding the bottom
 * separately keeps the lip of the entrance on a continuous curved surface. */
function radius(depth: number) {
  if (depth < 0) return 0.058 + 0.085 * ((depth + 0.36) / 0.36) ** 2;
  if (depth > 0.62) {
    const v = (depth - 0.62) / 0.38;
    return Math.max(0.00002, 1 - v * v) ** 0.56;
  }
  const u = depth / 0.62;
  return 0.143 + 0.857 * (Math.sin((u * Math.PI) / 2) + 0.055 * Math.sin(Math.PI * u));
}

function onShell(angle: number, depth: number, lift: number, out: Vector3) {
  const r = radius(depth);
  const ripple =
    1 +
    0.012 * Math.cos(3 * angle + depth * 6) +
    0.009 * Math.sin(5 * angle - depth * 3) +
    0.006 * Math.cos(8 * angle + depth * 12);
  out.set(
    0.084 * Math.sin((depth + 0.36) * 1.4) +
      (depth < 0 ? 0.029 * Math.sin(((depth + 0.36) / 0.36) * Math.PI * 2) : 0) +
      Math.sin(angle) * (r * ripple + lift),
    SHOULDER_Y - HEIGHT * depth,
    Math.cos(angle) * (r * ripple * 0.95 + lift),
  );
}

const entranceDepth = 0.752;
const entranceHeight = 0.176;
const entranceWidth = 0.49;
const entranceAngle = (v: number) => 0.385 - v * 0.056;
const entranceSpan = (v: number) => entranceWidth * (1 - 0.1 * clamp(v, -1, 1));
const greens = [
  "#757d27",
  "#788331",
  "#96a245",
  "#697320",
  "#85912c",
  "#9aa24e",
  "#b1ba63",
  "#485718",
  "#55631b",
  "#bac168",
].map((hex) => new Color(hex));
const straw = ["#d4bd80", "#baaa72", "#dcca91", "#a79a58", "#bca769"].map((hex) => new Color(hex));

type Knot = { angle: number; depth: number; lift: number };
type Patch = { index: number; until: number };

export function createNestGeometry() {
  const object = new Group();
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const patches: Patch[] = [];
  const spanIndices = [0, 3, 1, 1, 3, 4, 1, 4, 2, 2, 4, 5];
  let seed = 0x1a8e55;
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const between = (lo: number, hi: number) => lo + (hi - lo) * random();
  const pick = (palette: Color[]) => palette[Math.floor(random() * palette.length)]!;
  const p = new Vector3();
  const n = new Vector3();
  const across = new Vector3();
  const tangent = new Vector3();
  const vertex = new Vector3();
  const normal = new Vector3();
  const color = new Color();
  const grainUVs: number[] = [];

  /** Each blade is a narrow strip with a folded midrib. The back wall seen
   * through the entrance is literally the far side of the same weave. */
  function blade(path: Knot[], width: number, base: Color, lag: number, followsEntrance = false) {
    const first = positions.length / 3;
    const pts: Vector3[] = [];
    const visible: boolean[] = [];
    const twist = between(0, TURN);
    const bend = between(0.1, 0.34);
    const length = path.length - 1;
    for (const knot of path) {
      let { angle, depth } = knot;
      const v = (depth - entranceDepth) / entranceHeight;
      let inside = false;
      if (!followsEntrance && Math.abs(v) < 1.55) {
        const center = entranceAngle(v);
        const delta = Math.atan2(Math.sin(angle - center), Math.cos(angle - center));
        const u = delta / entranceSpan(v);
        const distance = Math.hypot(u, v);
        inside = distance < 0.83;
        // Kink strands aside where they meet the rolled entrance. The
        // innermost ends tuck under its binding instead of spanning the void.
        if (!inside && distance < 1.5) {
          const push = (0.4 * (1.5 - distance) ** 2) / distance;
          angle += delta * push;
          depth += (depth - entranceDepth) * push;
        }
      }
      onShell(angle, depth, knot.lift, p);
      pts.push(p.clone());
      visible.push(!inside);
    }

    for (let i = 0; i <= length; i++) {
      const { angle, depth } = path[i]!;
      const point = pts[i]!;
      const fraction = i / length;
      const taper = 0.12 + 0.88 * Math.min(1, fraction * 6, (1 - fraction) * 5);
      const slope = (radius(depth + 0.001) - radius(depth - 0.001)) / (0.002 * HEIGHT);
      n.set(Math.sin(angle), slope, Math.cos(angle) / 0.95).normalize();
      tangent
        .copy(pts[Math.min(i + 1, length)]!)
        .sub(pts[Math.max(0, i - 1)]!)
        .normalize();
      across.crossVectors(n, tangent).normalize();
      n.crossVectors(tangent, across).normalize();
      const curl = bend * Math.sin(twist + fraction * 4.7);
      const half = 0.5 * width * taper;
      for (let side = -1; side <= 1; side++) {
        vertex.copy(point).addScaledVector(across, side * half);
        vertex.addScaledVector(n, (side === 0 ? 0.15 : side * curl) * half);
        normal
          .copy(n)
          .addScaledVector(across, side * 0.16 - curl)
          .normalize();
        positions.push(vertex.x, vertex.y, vertex.z);
        normals.push(normal.x, normal.y, normal.z);
        color
          .copy(base)
          .multiplyScalar((side === 0 ? 1.13 : side < 0 ? 0.82 : 0.96) * (0.96 + 0.06 * fraction));
        colors.push(color.r, color.g, color.b);
        grainUVs.push(fraction, side * 0.5 + 0.5);
      }
      if (i > 0 && visible[i] && visible[i - 1]) {
        // The blade's leading length can project below the current courses.
        // Sorting these spans once also makes reverse scrubbing cost-free.
        const until = lag + 0.54 * depth + 0.46 * path[0]!.depth;
        patches.push({ index: first + (i - 1) * 3, until });
      }
    }
  }

  // Loose crossweave, laid in short overlapping lengths. The circumferential
  // courses are longer and broader than the diagonal locking fibres.
  for (let i = 0; i < 4400; i++) {
    const underlayer = i >= 3720;
    let middle = random();
    // Sample by area so the tapered ends do not accumulate a solid cap.
    while (random() > radius(middle) + 0.1) middle = random();
    const hoop = random() < (underlayer ? 0.35 : 0.54);
    const wide = random() < (hoop ? 0.17 : 0.1);
    const longTie = !hoop && i % 5 === 0;
    const height = hoop ? between(-0.1, 0.13) : longTie ? between(0.22, 0.43) : between(0.07, 0.3);
    const fromAngle = between(0, TURN);
    const sweep =
      (hoop ? between(0.72, 2.95) : between(0.05, longTie ? 0.32 : 1.55)) *
      (random() < 0.5 ? -1 : 1);
    const offset = underlayer ? between(-0.038, -0.021) : between(-0.028, 0.019);
    const phase = between(0, TURN);
    const wave = between(0.004, hoop ? 0.029 : 0.016);
    const length = Math.ceil(7 + Math.abs(sweep) * 3);
    const path: Knot[] = [];
    for (let k = 0; k <= length; k++) {
      const f = k / length;
      const depth = clamp(
        middle + height * (f - 0.5) + wave * Math.sin(phase + f * 5.8),
        -0.02,
        0.999,
      );
      path.push({
        angle: fromAngle + sweep * f + 0.025 * Math.sin(phase + f * 13),
        depth,
        lift: offset + 0.008 * Math.sin(f * 14 + phase) + 0.019 * f ** 6 * Math.sin(phase + 1),
      });
    }
    const dried = random() < 0.06 + 0.15 * Math.max(0, 1 - middle * 3);
    blade(
      path,
      wide ? between(0.017, 0.03) : between(0.0035, 0.015),
      pick(dried ? straw : greens),
      underlayer ? between(0.08, 0.135) : between(-0.035, 0.112),
    );
  }

  // The hole sits at a slant on the lower front of the pouch. Bundle many
  // lengths around its rim, each with its own beginning, wave and twist.
  for (let i = 0; i < 182; i++) {
    const start = between(0, TURN);
    const span = between(0.58, 3.0);
    const size = between(0.91, 1.33);
    const lift = between(-0.008, 0.033);
    const phase = between(0, TURN);
    const path: Knot[] = [];
    const count = Math.ceil(span * 6);
    for (let k = 0; k <= count; k++) {
      const f = k / count;
      const angle = start + f * span;
      // The two tips splay into the crossweave. Slightly faceted bends
      // around the throat keep it from reading as a continuous round cord.
      const ring =
        size +
        0.26 * Math.abs(2 * f - 1) ** 3 +
        0.061 * Math.sin(3 * angle + phase) +
        0.054 * Math.cos(4 * angle + 0.5);
      const v = Math.sin(angle) * ring;
      path.push({
        angle: entranceAngle(v) + entranceSpan(v) * Math.cos(angle) * ring,
        depth: entranceDepth + entranceHeight * v,
        lift: lift + 0.007 * Math.sin(2 * angle + phase),
      });
    }
    // The rim grows around the opening at the same height as the weave.
    if (path[0]!.depth > path.at(-1)!.depth) path.reverse();
    blade(path, between(0.004, 0.022), pick(greens), between(0.015, 0.075), true);
  }

  // Straw sheaths travel lengthwise down the neck and fan onto the shoulder.
  for (let i = 0; i < 105; i++) {
    const a = between(0, TURN);
    const twist = between(-1.4, 2.4);
    const from = between(-0.36, -0.16);
    const to = between(0.015, 0.3);
    const path: Knot[] = [];
    const lift = between(0.0, 0.022);
    for (let k = 0; k <= 18; k++) {
      const f = k / 18;
      path.push({
        angle: a + twist * f + 0.23 * Math.sin(a * 0.55 + f * 6),
        depth: from + (to - from) * f,
        lift: lift + 0.004 * Math.sin(f * 13 + a),
      });
    }
    blade(path, between(0.01, 0.036), pick(straw), -0.11, true);
  }

  for (let i = 0; i < 43; i++) {
    const depth = random() < 0.65 ? between(-0.36, -0.27) : between(-0.27, -0.03);
    const a = between(0, TURN);
    const slope = between(-0.0008, 0.0027);
    const path = Array.from({ length: 22 }, (_, k) => ({
      angle: a + k * 0.29,
      depth: depth + 0.005 * Math.sin(a + k * 0.15) + slope * k,
      lift: 0.007 + 0.003 * Math.sin(a + k * 0.3),
    }));
    blade(path, between(0.01, 0.024), pick(straw), -0.09, true);
  }

  patches.sort((a, b) => a.until - b.until);
  const births = Float32Array.from(patches, ({ until }) => until);
  const indices: number[] = [];
  for (const { index } of patches) for (const offset of spanIndices) indices.push(index + offset);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(grainUVs, 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();

  const dryness = { value: 0 };
  const grass = new MeshPhongMaterial({
    vertexColors: true,
    side: DoubleSide,
    specular: "#847f67",
    shininess: 24,
  });
  grass.onBeforeCompile = (shader) => {
    shader.uniforms.nestDryness = dryness;
    shader.vertexShader =
      "varying vec2 bladeUv;\n" +
      shader.vertexShader.replace("#include <uv_vertex>", "#include <uv_vertex>\nbladeUv = uv;");
    // The pale bindings are already dry. Only the green fibres lose their
    // colour, and only the outer faces catch a glint along the midrib.
    shader.fragmentShader =
      "uniform float nestDryness;\nvarying vec2 bladeUv;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        float isGrass = smoothstep(0.96, 1.06, diffuseColor.g / max(diffuseColor.r, 0.001));
        vec3 tint = mix(vec3(0.78, 1.03, 0.80), vec3(1.26, 1.10, 1.43), nestDryness);
        diffuseColor.rgb *= mix(vec3(1.0), tint, isGrass);
        float vein = sin(20.0 * bladeUv.y + sin(bladeUv.x * 6.0));
        diffuseColor.rgb *= 1.0 + 0.07 * vein / (1.0 + 13.0 * fwidth(bladeUv.y));
      `,
        )
        .replace(
          "#include <opaque_fragment>",
          `
        if (!gl_FrontFacing) outgoingLight *= 0.075;
        #include <opaque_fragment>
      `,
        );
  };
  const shell = new Mesh(geometry, grass);
  shell.castShadow = true;
  object.add(shell);

  // A single bowed stalk disappears above the crop. Build the slender tube
  // explicitly so its dry longitudinal ridges continue up from the neck.
  const stalkPts: number[] = [];
  const stalkColors: number[] = [];
  const stalkIndices: number[] = [];
  const stalkFaces = 9;
  for (let j = 0; j <= 24; j++) {
    const u = j / 24;
    const y = 2.085 + 1.85 * u;
    const x = -0.008 - 0.15 * u - 0.48 * u * u;
    for (let k = 0; k < stalkFaces; k++) {
      const a = (k / stalkFaces) * TURN;
      const r = 0.014 - 0.002 * u + 0.002 * Math.sin(k * 4);
      stalkPts.push(x + r * Math.sin(a), y, 0.025 * u + r * Math.cos(a));
      color.copy(straw[k % straw.length]!).multiplyScalar(0.64);
      stalkColors.push(color.r, color.g, color.b);
      if (j === 24) continue;
      const l = j * stalkFaces + k;
      const next = j * stalkFaces + ((k + 1) % stalkFaces);
      stalkIndices.push(l, next, l + stalkFaces, next, next + stalkFaces, l + stalkFaces);
    }
  }
  const stalk = new BufferGeometry();
  stalk.setAttribute("position", new Float32BufferAttribute(stalkPts, 3));
  stalk.setAttribute("color", new Float32BufferAttribute(stalkColors, 3));
  stalk.setAttribute(
    "uv",
    new Float32BufferAttribute(new Float32Array((stalkColors.length / 3) * 2), 2),
  );
  stalk.setIndex(stalkIndices);
  stalk.computeVertexNormals();
  const stem = new Mesh(stalk, grass);
  stem.castShadow = true;
  object.add(stem);

  const setProgress = (progress: number) => {
    const value = clamp(progress, 0, 1);
    const front = 0.263 + value * 0.88;
    let lo = 0;
    let hi = births.length;
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (births[mid]! <= front) lo = mid + 1;
      else hi = mid;
    }
    geometry.setDrawRange(0, lo * spanIndices.length);
  };
  const setDryness = (amount: number) => {
    dryness.value = clamp(amount, 0, 1);
  };
  setProgress(0);
  setDryness(0);
  return {
    object,
    setProgress,
    setDryness,
    dispose() {
      geometry.dispose();
      stalk.dispose();
      grass.dispose();
    },
  };
}
