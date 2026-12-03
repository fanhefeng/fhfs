// Local coordinates: the front doors face +Z and the ground is Y = 0.
// Static geometry is batched by finish so even the climbing plants need few draw calls.
export function createGlasshouse(THREE) {
  const group = new THREE.Group();
  group.name = "Curvilinear glasshouse";
  const radius = 0.8;
  const eave = 1.4;
  const front = 1.4;
  const back = -1.4;
  const pi = Math.PI;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const identity = new THREE.Quaternion();
  const up = V(0, 1, 0);
  let seed = 72261;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function choose(colors) {
    return colors[Math.floor(random() * colors.length)];
  }
  const palette = {
    iron: ["#433e32", "#4d4836", "#514c39", "#454734"],
    bronze: ["#876445", "#976f48", "#8c6947", "#9a7950"],
    metalLight: ["#c29b68", "#a98c5a", "#b08a58"],
    brick: ["#995d47", "#995f4b", "#a36750", "#ae765a", "#b3775a", "#975f49", "#b87d5d", "#a46e55"],
    leaf: ["#354b22", "#52682e", "#61783a", "#798543", "#738b3f", "#82934e", "#486630"],
    glaze: ["#b2cbbd", "#d3d3ae", "#cfceaa", "#bdd2c0", "#a9c6bb"],
  };
  const finishes = new Map();
  function finish(name, material) {
    material.vertexColors = true;
    const batch = { name, material, positions: [], normals: [], colors: [], indices: [] };
    finishes.set(name, batch);
    return batch;
  }
  const standard = (settings) => new THREE.MeshStandardMaterial(settings);
  const metal = finish("Patinated iron and bronze", standard({ metalness: 0.53, roughness: 0.36 }));
  const bright = finish("Polished edges", standard({ metalness: 0.66, roughness: 0.27 }));
  const matte = finish("Terracotta and joinery", standard({ roughness: 0.9 }));
  const clay = finish("Hand-fired floor tiles", standard({ roughness: 0.93 }));
  const foliage = finish(
    "Leaves and flowers",
    standard({ side: THREE.DoubleSide, roughness: 0.8 }),
  );
  const glass = finish(
    "Hand-rolled glass",
    new THREE.MeshPhysicalMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
      metalness: 0.035,
      roughness: 0.1,
      envMapIntensity: 1.45,
      clearcoat: 0.42,
      clearcoatRoughness: 0.095,
    }),
  );
  glass.material.forceSinglePass = true;

  // The glass reflects the studio window at a finite distance. Parallax makes
  // the bright patches travel across individual panes when the platter turns.
  glass.material.onBeforeCompile = (shader) => {
    const varyings = "varying vec3 paneWorld; varying vec3 paneLocal; varying vec2 paneViewXZ;\n";
    shader.vertexShader = varyings + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `
      #include <begin_vertex>
      paneLocal = position;
      paneWorld = (modelMatrix * vec4(position, 1.)).xyz;
      vec3 paneEye = normalize(cameraPosition - paneWorld);
      paneViewXZ = vec2(dot(normalize(modelMatrix[0].xyz),paneEye),
                        dot(normalize(modelMatrix[2].xyz),paneEye));
    `,
    );
    shader.fragmentShader = varyings + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      {
      vec3 worldN = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      vec3 eye = normalize(cameraPosition - paneWorld);
      vec3 ray = reflect(-eye, worldN);
      // The small variations in historic rolled glass distort a reflected bar.
      ray.x += .005 * sin(21.*paneLocal.z + 4.*paneLocal.x) + .003 * sin(26.*paneLocal.y);
      ray.y += .007 * sin(8.*paneLocal.z + 11.*paneLocal.x);
      ray = normalize(ray);
      vec3 wallNormal = vec3(.48,0.,.87727);
      vec3 across = vec3(.87727,0.,-.48);
      float facing = dot(ray, wallNormal);
      float travel = (-5.5 - dot(paneWorld,wallNormal)) / min(-.03, facing);
      vec3 hit = paneWorld + ray * travel;
      vec2 windowUV = vec2(dot(hit,across) + .65, hit.y - 4.25);
      vec2 within = 1. - smoothstep(vec2(3.28,2.95),vec2(3.65,3.35),abs(windowUV));
      float opening = within.x * within.y * (1.-smoothstep(-.28,-.05,facing));
      vec2 grid = abs(fract((windowUV + vec2(.35,.17))/vec2(1.25,1.42))-.5);
      vec2 rails = smoothstep(vec2(.010),vec2(.055),grid);
      float dappling = .5+.5*sin(3.8*windowUV.y + 1.7*sin(4.9*windowUV.x))
                              *sin(3.1*windowUV.x - .84*windowUV.y);
      float windowLight = opening * (.26+.74*rails.x*rails.y) * (.63+.37*dappling);
      float sky = smoothstep(-.22,.73,ray.y);
      float fresnel = pow(1.-abs(dot(worldN,eye)),2.4);
      // A concentrated spot within the broad skylight glints on the barrel.
      vec3 toSun = normalize(vec3(-3.65,6.3,-6.05) - paneWorld);
      float angularError = dot(ray-toSun,ray-toSun);
      float shine = exp(-angularError*580.) + .29*exp(-angularError*140.);
      shine *= smoothstep(1.42,1.89,paneLocal.y);
      // A second, compact highlight travels down the crown of the rolled panes.
      float crown = smoothstep(2.08,2.18,paneLocal.y);
      vec2 hotspot = vec2(-.06 + .23*paneViewXZ.x,-.02-.48*paneViewXZ.y+.36*paneViewXZ.x);
      vec2 delta = (paneLocal.xz-hotspot) / vec2(.072,.17);
      shine += crown*(exp(-dot(delta,delta)) + .20*exp(-.30*dot(delta,delta)));
      float canopyPane = smoothstep(1.416,1.47,paneLocal.z)*smoothstep(1.30,1.39,paneLocal.y);
      vec3 rolledGlass = vec3(.12,.255,.165) + vec3(.33,.32,.19)*sky
                       + canopyPane*vec3(.17,.13,.045);
      vec3 sunnyWindow = vec3(1.35,1.12,.72) * windowLight;
      outgoingLight = .39*outgoingLight + rolledGlass + sunnyWindow + shine*vec3(7.,5.8,3.3);
      diffuseColor.a = clamp(.18+.11*sky+.16*fresnel+.25*windowLight+.023*canopyPane+.72*shine,.18,.98);
      diffuseColor.a = mix(diffuseColor.a,min(diffuseColor.a,.44+.07*fresnel),canopyPane);
      }
      #include <opaque_fragment>
    `,
    );
  };
  clay.material.onBeforeCompile = (shader) => {
    shader.vertexShader = "varying vec2 clayPosition;\n" + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n clayPosition = position.xz;",
    );
    shader.fragmentShader =
      `
      varying vec2 clayPosition;
      float brickHash(vec2 p) {
        vec3 h = fract(vec3(p.xyx) * .1031);
        h += dot(h,h.yzx + 33.33);
        return fract((h.x+h.y)*h.z);
      }
      float firedGrain(vec2 p) {
        vec2 i=floor(p), a=fract(p);
        a=a*a*(3.-2.*a);
        return mix(mix(brickHash(i),brickHash(i+vec2(1.,0.)),a.x),
                   mix(brickHash(i+vec2(0.,1.)),brickHash(i+vec2(1.,1.)),a.x),a.y);
      }
    ` + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `
      #include <color_fragment>
      float mottling = firedGrain(clayPosition*vec2(41.,63.));
      float grit = firedGrain(clayPosition*153.) - .5;
      float resolved = 1.-smoothstep(.38,1.,length(fwidth(clayPosition*153.)));
      diffuseColor.rgb *= .83 + mottling*.25 + grit*.23*resolved;
    `,
    );
  };

  const cube = new THREE.BoxGeometry(1, 1, 1);
  const cylinder = new THREE.CylinderGeometry(1, 1, 1, 8);
  const taper = new THREE.CylinderGeometry(1, 0.7, 1, 12);
  const pebble = new THREE.IcosahedronGeometry(1, 1);
  const scratch = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();
  const matrix = new THREE.Matrix4();
  const color = new THREE.Color();
  function append(batch, geo, transform, tint) {
    const { position, normal } = geo.attributes;
    const first = batch.positions.length / 3;
    color.set(tint);
    normalMatrix.getNormalMatrix(transform);
    for (let i = 0; i < position.count; i++) {
      scratch.fromBufferAttribute(position, i).applyMatrix4(transform);
      batch.positions.push(scratch.x, scratch.y, scratch.z);
      scratch.fromBufferAttribute(normal, i).applyNormalMatrix(normalMatrix);
      batch.normals.push(scratch.x, scratch.y, scratch.z);
      batch.colors.push(color.r, color.g, color.b);
    }
    const index = geo.index;
    const count = index ? index.count : position.count;
    for (let i = 0; i < count; i++) batch.indices.push(first + (index ? index.getX(i) : i));
  }
  function stamp(batch, geo, pos, scale, tint, rotation = identity) {
    append(batch, geo, matrix.compose(pos, rotation, scale), tint);
  }
  function box(x, y, z, w, h, d, tint, batch = matte) {
    stamp(batch, cube, V(x, y, z), V(w, h, d), tint);
  }
  function ball(pos, rx, ry, rz, tint, batch = bright) {
    stamp(batch, pebble, pos, V(rx, ry, rz), tint);
  }
  function rod(a, b, r, tint, batch = metal) {
    const axis = b.clone().sub(a);
    const length = axis.length();
    if (length < 0.00001) return;
    const rotation = new THREE.Quaternion().setFromUnitVectors(up, axis.normalize());
    stamp(batch, cylinder, a.clone().lerp(b, 0.5), V(r, length, r), tint, rotation);
  }
  function wire(points, r, tint, batch = metal, sides = 6) {
    const curve = new THREE.CatmullRomCurve3(points);
    const geo = new THREE.TubeGeometry(
      curve,
      Math.max(6, Math.ceil(points.length * 1.45)),
      r,
      sides,
      false,
    );
    append(batch, geo, new THREE.Matrix4(), tint);
    geo.dispose();
  }
  function surface(batch, points, triangles, tint) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        points.flatMap((p) => [p.x, p.y, p.z]),
        3,
      ),
    );
    geo.setIndex(triangles);
    geo.computeVertexNormals();
    append(batch, geo, new THREE.Matrix4(), tint);
    geo.dispose();
  }
  const quad = (a, b, c, d, tint = choose(palette.glaze)) =>
    surface(glass, [a, b, c, d], [0, 1, 2, 0, 2, 3], tint);
  function arch(theta, z, offset = 0) {
    return V((radius + offset) * Math.cos(theta), eave + (radius + offset) * Math.sin(theta), z);
  }
  function archPoints(z, offset = 0) {
    return Array.from({ length: 27 }, (_, i) => arch((pi * i) / 26, z, offset));
  }

  // Staggered fired tiles, including a short landing over the edge of the pond.
  function tiles(x0, x1, z0, z1, level, pitch, depth) {
    box((x0 + x1) / 2, level - 0.035, (z0 + z1) / 2, x1 - x0, 0.065, z1 - z0, "#584b3b");
    const rows = Math.ceil((z1 - z0) / depth);
    for (let row = 0; row < rows; row++) {
      const za = z0 + row * depth,
        zb = Math.min(za + depth, z1);
      for (let x = x0 - ((row % 2) * pitch) / 2; x < x1; x += pitch) {
        const xa = Math.max(x, x0),
          xb = Math.min(x + pitch, x1);
        if (xb - xa < 0.015) continue;
        box(
          (xa + xb) / 2,
          level - 0.008,
          (za + zb) / 2,
          xb - xa - 0.006,
          0.022 + (random() - 0.5) * 0.003,
          zb - za - 0.006,
          choose(palette.brick),
          clay,
        );
      }
    }
  }
  tiles(-0.8, 0.8, back - 0.022, front + 0.018, 0.075, 0.228, 0.133);
  tiles(-0.48, 0.48, front + 0.019, front + 0.61, 0.059, 0.226, 0.144);

  // Vertical mullions, curved glazing bars, longitudinal purlins and shaped end caps.
  const bays = 6;
  const roofAngles = [0, pi / 4, pi / 2, (3 * pi) / 4, pi];
  for (let k = 0; k <= bays; k++) {
    const z = back + ((front - back) * k) / bays;
    const end = k === 0 || k === bays;
    const r = end ? 0.023 : 0.012;
    const tint = end ? "#805f42" : choose(palette.iron);
    wire(archPoints(z), r, tint);
    if (end) wire(archPoints(z, 0.013), 0.006, "#b08c5b", bright);
    for (const sign of [-1, 1]) {
      rod(V(sign * radius, 0.073, z), V(sign * radius, eave, z), r, tint);
      box(sign * radius, 0.1, z, r * 3.5, 0.047, r * 3.5, "#6f5f47", metal);
      for (const y of [0.49, eave]) {
        ball(V(sign * (radius + 0.013), y, z), 0.014, 0.015, 0.015, "#af8858");
      }
    }
    if (k === bays) continue;
    const nz = back + ((front - back) * (k + 1)) / bays;
    for (const sign of [-1, 1]) {
      const x = sign * (radius - 0.005);
      for (const [ya, yb] of [
        [0.1, 0.49],
        [0.49, 0.99],
        [0.99, eave],
      ]) {
        quad(V(x, ya, z), V(x, yb, z), V(x, yb, nz), V(x, ya, nz));
      }
    }
    // Four bent lights per bay. Subdivide the arc so reflections follow the barrel.
    for (let band = 0; band < 4; band++) {
      const verts = [],
        ix = [];
      for (let j = 0; j <= 7; j++) {
        const theta = ((band + j / 7) * pi) / 4;
        verts.push(arch(theta, z, -0.007), arch(theta, nz, -0.007));
        if (j) {
          const n = 2 * j;
          ix.push(n - 2, n - 1, n, n, n - 1, n + 1);
        }
      }
      surface(glass, verts, ix, choose(palette.glaze));
    }
  }
  for (const sign of [-1, 1]) {
    for (const y of [0.13, 0.49, 0.99, eave]) {
      rod(
        V(sign * radius, y, back),
        V(sign * radius, y, front),
        y === eave ? 0.014 : 0.009,
        choose(palette.iron),
      );
    }
    rod(V(sign * radius, 0.075, back), V(sign * radius, 0.075, front), 0.021, "#755c41");
  }
  for (const angle of roofAngles.slice(1, -1)) {
    const ridge = angle === pi / 2;
    rod(
      arch(angle, back - 0.025, 0.008),
      arch(angle, front + 0.025, 0.008),
      ridge ? 0.022 : 0.009,
      ridge ? "#a68257" : "#55563c",
    );
  }

  // Front and rear fanlights. The front door aperture stays physically open.
  for (const isFront of [false, true]) {
    const z = isFront ? front : back;
    const topAt = (x) => eave + Math.sqrt(Math.max(0, radius * radius - x * x));
    const cols = [-0.8, -0.59, -0.403, -0.207, 0, 0.207, 0.403, 0.59, 0.8];
    for (let i = 0; i < cols.length - 1; i++) {
      const xa = cols[i],
        xb = cols[i + 1];
      const inner = isFront && xa >= -0.404 && xb <= 0.404;
      const y0 = inner ? 1.46 : 0.08;
      const y1 = Math.max(y0, eave);
      if (y0 < eave) quad(V(xa, y0, z), V(xb, y0, z), V(xb, eave, z), V(xa, eave, z));
      const points = [],
        ix = [];
      for (let j = 0; j <= 5; j++) {
        const x = xa + ((xb - xa) * j) / 5;
        points.push(V(x, y1, z), V(x, topAt(x), z));
        if (j) {
          const n = j * 2;
          ix.push(n - 2, n, n - 1, n - 1, n, n + 1);
        }
      }
      surface(glass, points, ix, choose(palette.glaze));
    }
    for (const x of cols.slice(1, -1)) {
      const inner = isFront && Math.abs(x) < 0.4;
      const y0 = inner ? 1.48 : 0.09;
      rod(
        V(x, y0, z),
        V(x, topAt(x), z),
        Math.abs(x) === 0.403 ? 0.017 : 0.009,
        choose(palette.iron),
      );
    }
    for (const y of [0.51, 1.0, 1.4]) {
      if (isFront) {
        rod(V(-radius, y, z), V(-0.404, y, z), 0.01, choose(palette.iron));
        rod(V(0.404, y, z), V(radius, y, z), 0.01, choose(palette.iron));
      } else rod(V(-radius, y, z), V(radius, y, z), 0.01, choose(palette.iron));
    }
    for (const side of [-1, 1]) {
      const points = [];
      for (let j = 0; j <= 30; j++) {
        const a = (j / 30) * pi * 2.26,
          r = 0.124 * (1 - j / 36);
        points.push(V(side * (0.222 + r * Math.cos(a)), 1.89 + r * Math.sin(a), z + 0.012));
      }
      wire(points, 0.0075, "#816246");
    }
  }

  // Radial sash and narrow glazed double doors.
  const width = 0.802,
    jamb = width / 2,
    spring = 1.095,
    fanRise = 0.33;
  const doorArc = (t) => V(jamb * Math.cos(t), spring + fanRise * Math.sin(t), front + 0.023);
  const fanGlass = [V(0, spring, front + 0.017)],
    fanIx = [];
  for (let i = 0; i <= 24; i++) {
    const p = doorArc((i / 24) * pi);
    p.z -= 0.006;
    fanGlass.push(p);
    if (i) fanIx.push(0, i, i + 1);
  }
  surface(glass, fanGlass, fanIx, "#bccfb8");
  wire(
    Array.from({ length: 22 }, (_, i) => doorArc((pi * i) / 21)),
    0.015,
    "#68563f",
  );
  const fanCenter = V(0, spring - 0.012, front + 0.027);
  for (let i = 1; i < 10; i++) rod(fanCenter, doorArc((pi * i) / 10), 0.0075, "#535642");
  rod(V(-jamb, spring, front + 0.024), V(jamb, spring, front + 0.024), 0.014, "#715c42");
  for (const side of [-1, 1]) {
    const angle = ((side < 0 ? 67 : 76) * pi) / 180;
    const leafWidth = jamb * 0.98;
    const toWorld = (u, y, n = 0) =>
      V(
        side * (jamb - u * Math.cos(angle) + n * Math.sin(angle)),
        y,
        front + 0.025 + u * Math.sin(angle) + n * Math.cos(angle),
      );
    for (const u of [0, leafWidth])
      rod(toWorld(u, 0.078), toWorld(u, spring - 0.008), 0.014, "#544632");
    for (const y of [0.079, 0.32, spring - 0.008])
      rod(toWorld(0, y), toWorld(leafWidth, y), 0.014, "#5f5138");
    quad(
      toWorld(0.012, 0.324),
      toWorld(leafWidth - 0.012, 0.324),
      toWorld(leafWidth - 0.012, spring - 0.02),
      toWorld(0.012, spring - 0.02),
      "#bec4ac",
    );
    for (let j = 0; j < 6; j++) {
      const lo = (leafWidth * j) / 6 + 0.003,
        hi = (leafWidth * (j + 1)) / 6 - 0.003;
      surface(
        matte,
        [toWorld(lo, 0.093), toWorld(hi, 0.093), toWorld(hi, 0.304), toWorld(lo, 0.304)],
        side < 0 ? [0, 1, 2, 0, 2, 3, 2, 1, 0, 3, 2, 0] : [2, 1, 0, 3, 2, 0, 0, 1, 2, 0, 2, 3],
        choose(["#766043", "#746447", "#695a3e"]),
      );
    }
    for (const y of [0.232, 0.88])
      rod(toWorld(0, y), toWorld(0, y + 0.047), 0.02, "#a48854", bright);
    rod(
      toWorld(leafWidth - 0.045, 0.53),
      toWorld(leafWidth - 0.045, 0.53, 0.03),
      0.011,
      "#a88857",
      bright,
    );
    ball(toWorld(leafWidth - 0.045, 0.53, 0.035), 0.016, 0.016, 0.016, "#b59863");
  }

  // A pitched, clear awning with slender diagonal braces.
  const z0 = front + 0.01,
    z1 = front + 0.6;
  const awningHalf = 0.647,
    ya = 1.67,
    yb = 1.4;
  for (let i = 0; i < 4; i++) {
    const a = -awningHalf + (2 * awningHalf * i) / 4,
      b = -awningHalf + (2 * awningHalf * (i + 1)) / 4;
    quad(
      V(a, ya, z0),
      V(b, ya, z0),
      V(b, yb, z1),
      V(a, yb, z1),
      choose(["#e6d3a8", "#d4c698", "#c9d4b3"]),
    );
  }
  for (let i = 0; i <= 4; i++) {
    const x = -awningHalf + (2 * awningHalf * i) / 4;
    rod(
      V(x, ya, z0),
      V(x, yb, z1),
      i === 0 || i === 4 ? 0.017 : 0.009,
      i === 0 || i === 4 ? "#977248" : "#6d6448",
    );
  }
  rod(V(-awningHalf, ya, z0), V(awningHalf, ya, z0), 0.014, "#92704c");
  rod(V(-awningHalf - 0.028, yb, z1), V(awningHalf + 0.028, yb, z1), 0.022, "#95714c");
  for (const side of [-1, 1]) {
    const x = side * 0.524;
    rod(V(x, 1.05, front + 0.012), V(x, 1.46, front + 0.47), 0.013, "#61543c");
    wire(
      [
        V(x, 1.17, front + 0.008),
        V(x, 1.24, front + 0.11),
        V(x, 1.33, front + 0.15),
        V(x, 1.36, front + 0.12),
      ],
      0.007,
      "#7b694a",
    );
  }

  // Loop cresting is part of the silhouette even when seen in profile.
  for (let i = 0; i < 17; i++) {
    const z = back + 0.11 + (i * (front - back - 0.22)) / 16;
    const pts = [];
    for (let j = 0; j <= 19; j++) {
      const a = (pi * j) / 19;
      pts.push(V(0, eave + radius + 0.02 + 0.062 * Math.sin(a), z + 0.056 * Math.cos(a)));
    }
    wire(pts, 0.0055, "#92734c");
  }
  for (const z of [back, front]) {
    rod(V(0, 2.2, z), V(0, 2.275, z), 0.012, "#886b46");
    ball(V(0, 2.28, z), 0.017, 0.024, 0.017, "#b48e5f");
  }

  // Folded leaves catch highlights along their central veins.
  const leafGeo = new THREE.BufferGeometry();
  leafGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [
        0, 0, 0, -0.36, 0.26, 0.045, -0.51, 0.53, 0.03, -0.34, 0.74, 0, 0, 1, -0.08, 0.34, 0.74, 0,
        0.51, 0.53, 0.03, 0.36, 0.26, 0.045, 0, 0.37, 0.15, 0, 0.66, 0.12,
      ],
      3,
    ),
  );
  leafGeo.setIndex([
    0, 8, 1, 1, 8, 2, 2, 8, 9, 2, 9, 3, 3, 9, 4, 4, 9, 5, 5, 9, 6, 6, 9, 8, 6, 8, 7, 7, 8, 0,
  ]);
  leafGeo.computeVertexNormals();
  function leaf(at, direction, width, length, tint, twist = 0) {
    const q = new THREE.Quaternion().setFromUnitVectors(up, direction.clone().normalize());
    q.multiply(new THREE.Quaternion().setFromAxisAngle(up, twist));
    stamp(foliage, leafGeo, at, V(width, length, width), tint, q);
  }

  // Trained vines follow selected glazing bars; gaps keep the panes readable.
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const baseZ = back + 0.18 + k * 0.75 + (side < 0 ? 0.13 : 0);
      const distance = eave + (0.54 + random() * 0.83) * radius;
      const phase = random() * pi * 2;
      const at = (t) => {
        const s = t * distance,
          d = 0.023;
        const z = baseZ + 0.038 * Math.sin(t * 17 + phase) + 0.048 * Math.sin(t * 7);
        if (s <= eave) return V(side * (radius + d + 0.01 * Math.sin(14 * t + phase)), s + 0.05, z);
        const a = (s - eave) / radius;
        return V(side * (radius + d) * Math.cos(a), eave + 0.035 + (radius + d) * Math.sin(a), z);
      };
      wire(
        Array.from({ length: 18 }, (_, j) => at(j / 17)),
        0.006,
        "#5d6137",
        matte,
      );
      const count = 42 + Math.floor(random() * 16);
      for (let j = 0; j < count; j++) {
        const t = (j + random()) / count,
          p = at(t);
        const towards = j % 2 ? -1 : 1;
        const branch = V(
          side * (0.024 + random() * 0.024),
          0.024 + random() * 0.032,
          towards * (0.032 + random() * 0.044),
        );
        const atLeaf = p.clone().add(branch);
        if (j % 2 === 0) rod(p, atLeaf, 0.003, "#636b39", matte);
        const length = 0.055 + random() * 0.063;
        leaf(
          atLeaf,
          V(side * (0.27 + random() * 0.3), 0.12 + random() * 0.6, towards * (0.43 + random())),
          length * (0.52 + random() * 0.34),
          length,
          choose(palette.leaf),
          random() * 1.8 - 0.9,
        );
        if (j % 3 !== 0) {
          const sprig = p.clone().lerp(atLeaf, 0.6);
          leaf(
            sprig,
            V(side * 0.3, 0.63, -towards * 0.57),
            length * 0.5,
            length * 0.7,
            choose(palette.leaf),
            towards * 0.86,
          );
        }
        if (random() < 0.065) {
          for (let l = 0; l < 4; l++) {
            const aa = (l * pi) / 2;
            ball(
              atLeaf.clone().add(V(Math.cos(aa) * 0.012, 0.007, Math.sin(aa) * 0.012)),
              0.012,
              0.01,
              0.01,
              choose(["#7770a9", "#8e87b7", "#687cae"]),
              foliage,
            );
          }
        }
      }
    }
  }
  function flowerPot(x, y, z, r, h) {
    const p = V(x, y + h / 2, z);
    stamp(matte, taper, p, V(r, h, r), choose(["#965e3c", "#986642", "#9e6c47"]));
    stamp(matte, cylinder, V(x, y + h * 0.93, z), V(r * 1.08, h * 0.14, r * 1.08), "#b28259");
    stamp(matte, cylinder, V(x, y + h * 1.01, z), V(r * 0.88, 0.009, r * 0.88), "#443e2b");
    const center = V(x, y + h, z);
    const count = 9 + Math.floor(random() * 4);
    for (let j = 0; j < count; j++) {
      const a = j * 2.4 + random() * 0.5;
      const high = (j + 0.6) / count;
      const stemEnd = center
        .clone()
        .add(
          V(
            Math.cos(a) * r * (0.19 + high * 0.5),
            r * (0.35 + high * 1.15),
            Math.sin(a) * r * (0.19 + high * 0.5),
          ),
        );
      rod(center, stemEnd, 0.0036, "#63773c", matte);
      const dir = V(
        Math.cos(a) * (1 - high * 0.52),
        0.38 + high * 0.98,
        Math.sin(a) * (1 - high * 0.52),
      );
      leaf(
        stemEnd,
        dir,
        r * (0.35 + random() * 0.38),
        r * (1.15 + random() * 0.77),
        choose(palette.leaf),
        a * 0.67,
      );
    }
  }
  // Narrow timber staging against one wall and a few individually potted specimens.
  for (const x of [0.4, 0.69]) {
    for (const z of [-1.17, 0.28]) rod(V(x, 0.083, z), V(x, 0.43, z), 0.015, "#605541");
    rod(V(x, 0.31, -1.17), V(x, 0.31, 0.28), 0.011, "#6c6047");
  }
  for (let j = 0; j < 4; j++)
    box(
      0.397 + j * 0.098,
      0.433,
      -0.441,
      0.083,
      0.026,
      1.54,
      choose(["#947854", "#a3835b", "#997c57"]),
    );
  for (const z of [-0.64, -0.08]) flowerPot(0.53, 0.448, z, 0.081, 0.108);
  flowerPot(0.44, 0.081, 0.91, 0.116, 0.175);
  flowerPot(-0.53, 0.081, -0.98, 0.125, 0.195);
  flowerPot(-0.59, 0.081, 0.17, 0.085, 0.13);

  for (const batch of finishes.values()) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(batch.positions, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(batch.normals, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(batch.colors, 3));
    geo.setIndex(batch.indices);
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, batch.material);
    mesh.name = batch.name;
    mesh.castShadow = batch !== glass;
    mesh.receiveShadow = batch !== glass;
    if (batch === glass) mesh.renderOrder = 3;
    group.add(mesh);
  }
  // The scene's moving sector reveals these static meshes along with the garden.
  return { group, update() {} };
}
