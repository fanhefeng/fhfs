// The planter is modelled in metres relative to its local centre. One seed controls
// soil, stones and planting so animation seeks reproduce exactly the same garden.
export function createGarden(THREE, { exactReflections = false } = {}) {
  const group = new THREE.Group();
  group.name = "Moss garden and reflecting pool";
  const radius = 2.85;
  const turn = Math.PI * 2;
  let seed = 294813;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const between = (a, b) => a + (b - a) * random();
  const clamp = THREE.MathUtils.clamp;
  const smooth = (v) => v * v * (3 - 2 * v);
  const pick = (array) => array[Math.floor(random() * array.length)];
  const workingTransform = new THREE.Object3D();

  const noiseTable = new Float32Array(65536);
  for (let i = 0; i < noiseTable.length; i++) noiseTable[i] = random();
  function noise(x, z) {
    const ix = Math.floor(x),
      iz = Math.floor(z);
    const u = smooth(x - ix),
      v = smooth(z - iz);
    const row = (iz & 255) << 8,
      next = ((iz + 1) & 255) << 8;
    const a = THREE.MathUtils.lerp(
      noiseTable[row + (ix & 255)],
      noiseTable[row + ((ix + 1) & 255)],
      u,
    );
    const b = THREE.MathUtils.lerp(
      noiseTable[next + (ix & 255)],
      noiseTable[next + ((ix + 1) & 255)],
      u,
    );
    return a + (b - a) * v;
  }

  const pond = { x: -0.65, z: 1.34, rx: 1.36, rz: 0.97, tilt: -0.13 };
  const ct = Math.cos(pond.tilt),
    st = Math.sin(pond.tilt);
  function shoreRadius(angle) {
    return (
      1 +
      0.12 * Math.sin(3 * angle + 0.75) +
      0.065 * Math.cos(5 * angle + 0.95) +
      0.035 * Math.cos(9 * angle - 0.8) +
      0.013 * Math.sin(17 * angle)
    );
  }
  function pondPoint(angle, radiusFactor = 1) {
    const r = shoreRadius(angle) * radiusFactor;
    const u = pond.rx * r * Math.cos(angle),
      v = pond.rz * r * Math.sin(angle);
    return [pond.x + ct * u - st * v, pond.z + st * u + ct * v];
  }
  function pondDistance(x, z) {
    const dx = x - pond.x,
      dz = z - pond.z;
    const u = (ct * dx + st * dz) / pond.rx,
      v = (-st * dx + ct * dz) / pond.rz;
    return Math.hypot(u, v) / shoreRadius(Math.atan2(v, u));
  }
  function groundY(x, z) {
    const shore = clamp((pondDistance(x, z) - 0.94) / 0.13, 0, 1);
    const rise = 0.008 + 0.031 * noise(x * 2.9, z * 2.9) + 0.01 * noise(x * 17, z * 17);
    return -0.055 + smooth(shore) * (0.055 + rise);
  }
  function building(x, z) {
    return Math.abs(x - 0.25) < 0.73 && z > -1.84 && z < 0.78;
  }
  function porch(x, z) {
    return Math.abs(x - 0.25) < 0.455 && z >= 0.7 && z < 1.35;
  }
  function plantable(x, z, shoreline = 1.03) {
    return (
      Math.hypot(x, z) < radius - 0.035 &&
      pondDistance(x, z) > shoreline &&
      !building(x, z) &&
      !porch(x, z)
    );
  }

  // Fine pigment and relief are independent of the mesh tessellation. The mix
  // uses continuous patches of wet soil with smaller flecks of lichen and humus.
  const texSize = 512;
  const albedo = new Uint8Array(texSize * texSize * 4);
  const relief = new Uint8Array(texSize * texSize * 4);
  for (let j = 0; j < texSize; j++) {
    for (let i = 0; i < texSize; i++) {
      const x = (i / (texSize - 1) - 0.5) * radius * 2;
      const z = (j / (texSize - 1) - 0.5) * radius * 2;
      const patch =
        noise(x * 1.6 + 45, z * 1.6) * 0.37 +
        noise(x * 4.8, z * 4.8 + 6) * 0.32 +
        noise(x * 10.8, z * 10.8) * 0.21 +
        noise(x * 23, z * 23) * 0.1;
      const tuft = noise(x * 36, z * 36);
      const fine = noise(x * 108, z * 108);
      const grain = random();
      const moss = smooth(clamp((patch - 0.26) / 0.44, 0, 1));
      const grit = (tuft - 0.5) * 10 + (fine - 0.5) * 10 + (grain - 0.5) * 12;
      const lichen = Math.max(0, tuft * 0.52 + fine * 0.29 + grain * 0.19 - 0.62) * moss * 92;
      const k = (j * texSize + i) * 4;
      albedo[k] = 43 + 10 * moss + grit + lichen * 0.78;
      albedo[k + 1] = 49 + 25 * moss + grit + lichen;
      albedo[k + 2] = 29 + 14 * moss + grit * 0.59 + lichen * 0.48;
      albedo[k + 3] = 255;
      const height = 38 + 63 * moss + 66 * tuft + 40 * fine + 37 * grain;
      relief[k] = relief[k + 1] = relief[k + 2] = height;
      relief[k + 3] = 255;
    }
  }
  function dataTexture(data, color) {
    const tex = new THREE.DataTexture(data, texSize, texSize);
    if (color) tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }
  function makeGeometry(positions, indices, uvs) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    if (uvs) g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    if (indices) g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }

  const points = [0, groundY(0, 0), 0],
    indices = [],
    uvs = [0.5, 0.5];
  const angles = 160,
    rings = 52;
  for (let j = 1; j <= rings; j++) {
    for (let i = 0; i < angles; i++) {
      const angle = (turn * i) / angles,
        r = (radius * j) / rings;
      const x = r * Math.cos(angle),
        z = r * Math.sin(angle);
      points.push(x, groundY(x, z), z);
      uvs.push(0.5 + x / (radius * 2), 0.5 + z / (radius * 2));
      const cur = 1 + (j - 1) * angles + i;
      const next = 1 + (j - 1) * angles + ((i + 1) % angles);
      if (j === 1) indices.push(0, next, cur);
      else indices.push(cur - angles, next, cur, cur - angles, next - angles, next);
    }
  }
  const soil = new THREE.Mesh(
    makeGeometry(points, indices, uvs),
    new THREE.MeshStandardMaterial({
      map: dataTexture(albedo, true),
      bumpMap: dataTexture(relief, false),
      bumpScale: 0.013,
      roughness: 0.97,
    }),
  );
  soil.name = "Mottled moss and loam";
  soil.receiveShadow = true;
  group.add(soil);
  // The disk edge is a dark, compact thickness under the soft top layer.
  const side = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius - 0.014, 0.101, 160, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x382d1d, roughness: 0.96 }),
  );
  side.position.y = -0.0295;
  side.receiveShadow = true;
  group.add(side);

  const leafPalette = [0x324b2c, 0x425b36, 0x53683c, 0x62724b, 0x3c5833, 0x50663a];
  const mossPalette = [0x314b30, 0x425c38, 0x526c41, 0x4b663d, 0x394c31, 0x5f7546];
  const leafEntries = [],
    groundCover = [],
    fernLeaflets = [],
    stemEntries = [],
    stoneEntries = [];
  const flowerEntries = [],
    pollenEntries = [];
  function stamp(items, position, scale, rotation, color) {
    workingTransform.position.fromArray(position);
    workingTransform.scale.fromArray(scale);
    workingTransform.rotation.set(rotation[0], rotation[1], rotation[2], "YXZ");
    workingTransform.updateMatrix();
    items.push([workingTransform.matrix.clone(), color]);
  }
  const axis = new THREE.Vector3(0, 1, 0),
    delta = new THREE.Vector3();
  function stem(ax, ay, az, bx, by, bz, thickness, color) {
    delta.set(bx - ax, by - ay, bz - az);
    const length = delta.length();
    if (!length) return;
    workingTransform.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
    workingTransform.quaternion.setFromUnitVectors(axis, delta.divideScalar(length));
    workingTransform.scale.set(thickness, length, thickness);
    workingTransform.updateMatrix();
    stemEntries.push([workingTransform.matrix.clone(), color]);
  }

  // The central crease and curled blade tip keep the foliage readable in raking light.
  const blade = makeGeometry(
    [
      0, 0, 0, -0.67, 0.24, 0.06, 0, 0.27, 0.23, 0.67, 0.24, 0.06, -0.94, 0.53, 0.2, 0, 0.58, 0.42,
      0.94, 0.53, 0.2, -0.55, 0.81, 0.47, 0, 0.84, 0.61, 0.55, 0.81, 0.47, 0, 1, 0.7,
    ],
    [
      0, 1, 2, 0, 2, 3, 1, 4, 5, 1, 5, 2, 2, 5, 6, 2, 6, 3, 4, 7, 8, 4, 8, 5, 5, 8, 9, 5, 9, 6, 7,
      10, 8, 8, 10, 9,
    ],
  );
  // Low, fleshy leaves are short and rounded, distinct from the tapered ferns.
  const mossLeaf = makeGeometry(
    [
      0, 0, 0, -0.58, 0.19, 0.16, 0, 0.3, 0.23, 0.58, 0.19, 0.16, -0.91, 0.43, 0.54, 0, 0.55, 0.56,
      0.91, 0.43, 0.54, -0.62, 0.46, 0.87, 0, 0.54, 0.89, 0.62, 0.46, 0.87, -0.25, 0.42, 0.98, 0.25,
      0.42, 0.98,
    ],
    [
      0, 1, 2, 0, 2, 3, 1, 4, 5, 1, 5, 2, 2, 5, 6, 2, 6, 3, 4, 7, 8, 4, 8, 5, 5, 8, 9, 5, 9, 6, 7,
      10, 8, 8, 10, 11, 8, 11, 9,
    ],
  );
  const coverBlade = makeGeometry(
    [0, 0, 0, -0.64, 0.44, 0.25, 0, 0.54, 0.5, 0.64, 0.44, 0.25, 0, 0.85, 1],
    [0, 1, 2, 0, 2, 3, 1, 4, 2, 2, 4, 3],
  );
  const floretPoints = [],
    floretFaces = [];
  for (let k = 0; k < 4; k++) {
    const angle = (k * Math.PI) / 2 + 0.18,
      co = Math.cos(angle),
      si = Math.sin(angle);
    const start = floretPoints.length / 3;
    for (const [u, y, v] of [
      [0, 0.04, 0.02],
      [-0.29, 0.12, 0.4],
      [-0.3, 0.29, 0.74],
      [0, 0.37, 0.93],
      [0.31, 0.25, 0.73],
      [0.29, 0.1, 0.39],
      [0, 0.075, 0.56],
    ]) {
      floretPoints.push(u * co + v * si, y, v * co - u * si);
    }
    for (let j = 0; j < 6; j++) floretFaces.push(start + 6, start + j, start + ((j + 1) % 6));
  }
  const floret = makeGeometry(floretPoints, floretFaces);

  // Natural ground cover gathers in patches and trails below the blue inflorescences.
  for (let i = 0; i < 2030; i++) {
    const r = Math.sqrt(random()) * (radius - 0.03),
      angle = random() * turn;
    const x = r * Math.cos(angle),
      z = r * Math.sin(angle);
    if (!plantable(x, z, 1.012)) continue;
    const density = noise(x * 2.7 + 42, z * 2.7) + 0.18 * noise(x * 9.4, z * 9.4);
    if (density < 0.27) continue;
    const y = groundY(x, z) - 0.003;
    const count = Math.floor(between(3, 7));
    const size = between(0.034, 0.091) * (0.6 + density * 0.62);
    const twist = random() * turn;
    for (let k = 0; k < count; k++) {
      const length = size * between(0.55, 1.36);
      stamp(
        groundCover,
        [x, y, z],
        [length * between(0.25, 0.39), length * 0.84, length],
        [
          between(-0.21, 0.19),
          twist + (turn * k) / count + between(-0.33, 0.33),
          between(-0.24, 0.24),
        ],
        pick(mossPalette),
      );
    }
  }

  // Two loose arcs are visible from the front, becoming a continuous deep border
  // as the turntable revolves. Unequal stem heights expose green between heads.
  const flowerPalette = [
    0x303b9d, 0x394bbc, 0x435ccf, 0x5265d5, 0x6572da, 0x6c7ee1, 0x4b68d0, 0x515fc4, 0x797edb,
    0x3a56b3,
  ];
  function blueHead(x, z, clumpSize) {
    const y = groundY(x, z),
      head = between(0.059, 0.108) * clumpSize;
    const height = between(0.105, 0.232) * clumpSize;
    const hx = x + between(-0.032, 0.032),
      hz = z + between(-0.032, 0.032),
      hy = y + height;
    stem(x, y, z, hx, hy, hz, 0.005, 0x4a5a2e);
    const twist = random() * turn;
    for (let k = 0; k < 5; k++) {
      const h = between(0.065, 0.135) * clumpSize;
      const lift = k < 3 ? 0 : height * 0.22;
      stamp(
        leafEntries,
        [x, y + lift, z],
        [h * between(0.28, 0.42), h, h],
        [between(0.25, 0.74), twist + k * 2.4, between(-0.12, 0.12)],
        pick(leafPalette),
      );
    }
    const florets = Math.floor(between(12, 19));
    const phase = random() * turn;
    for (let k = 0; k < florets; k++) {
      const up = ((k + 0.3) / florets) * 1.33 - 0.35;
      const spread = Math.sqrt(1 - up * up),
        a = k * 2.39996 + phase;
      const px = hx + head * 0.72 * spread * Math.sin(a);
      const py = hy + head * 0.53 * up,
        pz = hz + head * 0.72 * spread * Math.cos(a);
      const rr = head * between(0.41, 0.55);
      const tilt = Math.acos(up) * 0.8;
      stamp(
        flowerEntries,
        [px, py, pz],
        [rr, rr, rr],
        [tilt, a, between(-0.4, 0.4)],
        pick(flowerPalette),
      );
      if (random() > 0.27) {
        const k = rr * 0.13;
        stamp(
          pollenEntries,
          [px + 0.004 * Math.sin(a), py + 0.003, pz + 0.004 * Math.cos(a)],
          [k, k * 0.78, k],
          [0, a, 0],
          pick([0xdfd8a6, 0xcfba78, 0xa4addf, 0xf3db92]),
        );
      }
    }
  }
  // Angles use zero on the positive X axis, with the front of the house at +Z.
  for (const [start, end, count] of [
    [-0.98, 0.7, 28],
    [2.48, 4.55, 37],
    [4.57, 5.12, 10],
  ]) {
    for (let i = 0; i < count; i++) {
      const a = start + ((end - start) * (i + random() * 0.65)) / count;
      const mid = 2.2 + 0.12 * Math.sin(4 * a + 0.5);
      const r = mid + between(-0.13, 0.13),
        size = between(0.8, 1.32);
      const cx = Math.cos(a) * r,
        cz = Math.sin(a) * r;
      const number = Math.floor(between(2, 6));
      for (let k = 0; k < number; k++) {
        const aa = random() * turn,
          dis = Math.sqrt(random()) * 0.175;
        const x = cx + dis * Math.cos(aa),
          z = cz + dis * Math.sin(aa);
        if (plantable(x, z)) blueHead(x, z, size);
      }
    }
  }

  // Broad hostas and fine paired fern pinnae make a distinct understory.
  function hosta(x, z, size) {
    const y = groundY(x, z),
      turnOffset = random() * turn;
    for (let k = 0; k < 14; k++) {
      const len = size * between(0.5, 1.1);
      stamp(
        leafEntries,
        [x, y, z],
        [len * between(0.17, 0.25), len, len],
        [between(0.0, 0.58), turnOffset + k * 2.4, between(-0.16, 0.16)],
        pick(leafPalette),
      );
    }
  }
  function fern(x, z, size) {
    const y = groundY(x, z),
      phase = random() * turn;
    for (let f = 0; f < 7; f++) {
      const a = phase + f * 2.4 + between(-0.24, 0.24),
        len = size * between(0.6, 1.1);
      let px = x,
        py = y,
        pz = z;
      for (let k = 1; k <= 8; k++) {
        const t = k / 8,
          h = len * (0.58 * Math.sin(t * 2.14) + 0.03 * t);
        const xx = x + len * t * Math.sin(a),
          zz = z + len * t * Math.cos(a);
        stem(px, py, pz, xx, y + h, zz, 0.0025, 0x617243);
        const span = len * (0.23 * Math.sin(Math.PI * Math.pow(t, 0.72)) + 0.034);
        for (const s of [-1, 1]) {
          stamp(
            fernLeaflets,
            [xx, y + h, zz],
            [span * 0.23, span * 0.45, span],
            [0.45, a + s * (0.95 - t * 0.5), 0],
            pick([0x53723a, 0x698348, 0x80924c, 0x627940]),
          );
        }
        px = xx;
        py = y + h;
        pz = zz;
      }
    }
  }
  for (let k = 0; k < 76; k++) {
    const r = between(1.25, 2.63),
      a = random() * turn,
      x = r * Math.cos(a),
      z = r * Math.sin(a);
    if (plantable(x, z, 1.1)) {
      if (k % 3 === 0) fern(x, z, between(0.13, 0.29));
      else hosta(x, z, between(0.1, 0.23));
    }
  }
  hosta(1.24, 0.94, 0.29);
  fern(1.77, 1.25, 0.31);
  hosta(-0.64, -0.45, 0.26);

  const pebblePalette = [0x657044, 0x596341, 0x74804e, 0x757a59, 0x4e5f3c, 0x606b50, 0x555c42];
  let a = 0;
  while (a < turn) {
    const [x, z] = pondPoint(a, between(0.983, 1.01));
    const s = between(0.039, 0.076);
    if (!building(x, z) && !porch(x, z)) {
      stamp(
        stoneEntries,
        [x, -0.009 + between(-0.006, 0.003), z],
        [s * between(0.9, 1.24), s * between(0.52, 0.71), s],
        [between(-0.23, 0.23), between(-0.8, 0.8) - a, between(-0.3, 0.3)],
        pick(pebblePalette),
      );
    }
    a += s * 1.25;
  }
  for (let k = 0; k < 160; k++) {
    const a = random() * turn,
      r = Math.sqrt(random()) * (radius - 0.04);
    const x = r * Math.cos(a),
      z = r * Math.sin(a),
      s = between(0.012, 0.043);
    if (plantable(x, z))
      stamp(
        stoneEntries,
        [x, groundY(x, z), z],
        [s * 1.3, s * 0.52, s],
        [random(), random(), random()],
        pick(pebblePalette),
      );
  }
  function instances(name, geometry, entries, materialOptions, castsShadow = false) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.84,
      ...materialOptions,
    });
    const mesh = new THREE.InstancedMesh(geometry, mat, entries.length);
    const color = new THREE.Color();
    entries.forEach(([matrix, c], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color.setHex(c));
    });
    mesh.name = name;
    mesh.castShadow = castsShadow;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  instances("Rounded moss rosettes", mossLeaf, groundCover, {
    side: THREE.DoubleSide,
    roughness: 0.97,
  });
  instances("Fern pinnae", coverBlade, fernLeaflets, { side: THREE.DoubleSide });
  instances(
    "Hosta and flower leaves",
    blade,
    leafEntries,
    { side: THREE.DoubleSide, roughness: 0.72 },
    true,
  );
  instances("Wiry stems", new THREE.CylinderGeometry(0.72, 1, 1, 5, 1, true), stemEntries, {});
  instances("Blue four-sepalled flower heads", floret, flowerEntries, {
    side: THREE.DoubleSide,
    roughness: 0.68,
  });
  instances("Flower pollen", new THREE.OctahedronGeometry(1, 0), pollenEntries, {});
  instances("Mossy shoreline pebbles", new THREE.IcosahedronGeometry(1, 1), stoneEntries, {}, true);

  // A projected reflection preserves the glasshouse, window and light in the
  // pond as both the camera and turntable move. The green-brown bed shows through.
  const waterPoints = [pond.x, -0.016, pond.z],
    waterIndices = [],
    waterUV = [0.5, 0.5];
  const segments = 192;
  for (let i = 0; i < segments; i++) {
    const [x, z] = pondPoint((turn * i) / segments, 1.025);
    waterPoints.push(x, -0.016, z);
    waterUV.push(x * 0.5, z * 0.5);
    waterIndices.push(0, 1 + ((i + 1) % segments), i + 1);
  }
  const waterMaterial = new THREE.MeshStandardMaterial({
    color: 0x77784f,
    roughness: 0.21,
    metalness: 0.21,
  });
  const water = new THREE.Mesh(makeGeometry(waterPoints, waterIndices, waterUV), waterMaterial);
  water.name = "Still reflecting pool";
  group.add(water);
  const reflectionTarget = new THREE.WebGLRenderTarget(448, 288, {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: false,
  });
  const reflectionMatrix = { value: new THREE.Matrix4() };
  const seconds = { value: 0 };
  waterMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.gardenMirrorMatrix = reflectionMatrix;
    shader.uniforms.gardenMirror = { value: reflectionTarget.texture };
    shader.uniforms.gardenTime = seconds;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform mat4 gardenMirrorMatrix;
        varying vec4 gardenReflectionCoord;
        varying vec2 gardenLocal;`,
      )
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        gardenReflectionCoord = gardenMirrorMatrix * vec4(transformed, 1.);
        gardenLocal = transformed.xz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        uniform sampler2D gardenMirror;
        uniform float gardenTime;
        varying vec4 gardenReflectionCoord;
        varying vec2 gardenLocal;`,
      )
      .replace(
        "#include <opaque_fragment>",
        `
        vec2 uvWater = gardenReflectionCoord.xy / max(.0001, gardenReflectionCoord.w);
        float dWater = length((gardenLocal - vec2(.16,1.48))*vec2(.98,1.03));
        vec2 sway = vec2(sin(gardenLocal.y*21. + gardenTime*.9),sin(gardenLocal.x*15.-gardenTime*.7)) * .00065;
        sway += .0022 * cos(dWater*65. - gardenTime*4.) * exp(-dWater*3.) * normalize(gardenLocal-vec2(.16,1.48)+.001);
        vec3 mirrored = texture2D(gardenMirror, clamp(uvWater+sway, .002, .998)).rgb;
        // The window is tall relative to the miniature: its warm, diffuse
        // reflection covers the western shallows around the dark iron reflections.
        float windowLight = smoothstep(.28, 1.95, -gardenLocal.x + .23*gardenLocal.y + .12*sin(gardenLocal.y*6.));
        float cloud = .83 + .08*sin(gardenLocal.x*6. + gardenLocal.y*4.) + .04*sin(gardenLocal.y*15.+gardenLocal.x*13.);
        vec3 windowTint = vec3(.44,.37,.22)*windowLight*cloud;
        outgoingLight = mix(outgoingLight, mirrored*vec3(.90,.92,.75)+vec3(.045,.048,.028)+windowTint, .78);
        #include <opaque_fragment>`,
      );
  };

  const virtual = new THREE.PerspectiveCamera();
  const mirrorPlane = new THREE.Plane();
  const normal = new THREE.Vector3(),
    origin = new THREE.Vector3(),
    eye = new THREE.Vector3();
  const reflectedEye = new THREE.Vector3(),
    target = new THREE.Vector3(),
    up = new THREE.Vector3();
  const clip = new THREE.Vector4(),
    q = new THREE.Vector4(),
    viewForward = new THREE.Vector3();
  const savedViewport = new THREE.Vector4();
  let lastTime = -100,
    previousTick = 0;
  water.onBeforeRender = (renderer, scene, camera) => {
    if (!camera.isPerspectiveCamera || renderer.xr?.isPresenting) return;
    // During still previews and timeline seeks refresh immediately, while continuous
    // playback needs fewer reflection updates than the directly visible geometry.
    const timestamp = performance.now();
    if (
      !exactReflections &&
      Math.abs(seconds.value - lastTime) < 0.12 &&
      timestamp - previousTick < 70
    )
      return;
    previousTick = timestamp;
    lastTime = seconds.value;
    normal.set(0, 1, 0).transformDirection(water.matrixWorld);
    origin.set(0, -0.016, 0).applyMatrix4(water.matrixWorld);
    eye.setFromMatrixPosition(camera.matrixWorld);
    reflectedEye.subVectors(eye, origin);
    if (reflectedEye.dot(normal) <= 0.001) return;
    reflectedEye.reflect(normal).add(origin);
    camera.getWorldDirection(viewForward);
    target.copy(eye).add(viewForward).sub(origin).reflect(normal).add(origin);
    up.set(0, 1, 0).transformDirection(camera.matrixWorld).reflect(normal);
    virtual.position.copy(reflectedEye);
    virtual.up.copy(up);
    virtual.lookAt(target);
    virtual.far = camera.far;
    virtual.layers.mask = camera.layers.mask;
    virtual.updateMatrixWorld();
    virtual.projectionMatrix.copy(camera.projectionMatrix);
    reflectionMatrix.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(virtual.projectionMatrix)
      .multiply(virtual.matrixWorldInverse)
      .multiply(water.matrixWorld);

    mirrorPlane
      .setFromNormalAndCoplanarPoint(normal, origin)
      .applyMatrix4(virtual.matrixWorldInverse);
    clip.set(
      mirrorPlane.normal.x,
      mirrorPlane.normal.y,
      mirrorPlane.normal.z,
      mirrorPlane.constant,
    );
    const p = virtual.projectionMatrix.elements;
    q.set(
      (Math.sign(clip.x) + p[8]) / p[0],
      (Math.sign(clip.y) + p[9]) / p[5],
      -1,
      (1 + p[10]) / p[14],
    );
    clip.multiplyScalar(2 / clip.dot(q));
    p[2] = clip.x;
    p[6] = clip.y;
    p[10] = clip.z + 0.997;
    p[14] = clip.w;
    virtual.projectionMatrixInverse.copy(virtual.projectionMatrix).invert();

    const previousTarget = renderer.getRenderTarget();
    const face = renderer.getActiveCubeFace(),
      mip = renderer.getActiveMipmapLevel();
    const autoShadows = renderer.shadowMap.autoUpdate;
    renderer.getViewport(savedViewport);
    water.visible = false;
    renderer.shadowMap.autoUpdate = false;
    try {
      renderer.setRenderTarget(reflectionTarget);
      renderer.state.buffers.depth.setMask(true);
      renderer.clear();
      renderer.render(scene, virtual);
    } finally {
      water.visible = true;
      renderer.shadowMap.autoUpdate = autoShadows;
      renderer.setRenderTarget(previousTarget, face, mip);
      renderer.setViewport(savedViewport);
    }
  };

  const ripples = [];
  const ringGeometry = new THREE.RingGeometry(0.968, 1, 96);
  ringGeometry.rotateX(-Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const material = new THREE.MeshBasicMaterial({
      color: i % 2 ? 0xa9aa83 : 0xd3ccb0,
      transparent: true,
      depthWrite: false,
      opacity: 0.25,
    });
    const ring = new THREE.Mesh(ringGeometry, material);
    ring.position.set(0.16, -0.006 + i * 0.0003, 1.48);
    ring.name = "Water ripple";
    group.add(ring);
    ripples.push(ring);
  }
  function update(time) {
    seconds.value = time;
    for (let i = 0; i < ripples.length; i++) {
      const p = (((time * 0.2 + i * 0.23) % 1) + 1) % 1;
      const r = 0.095 + p * 0.4;
      ripples[i].scale.set(r, 1, r * 0.9);
      ripples[i].material.opacity = Math.sin(p * Math.PI) * 0.53;
    }
  }
  update(0);
  return { group, update, dispose: () => reflectionTarget.dispose() };
}
