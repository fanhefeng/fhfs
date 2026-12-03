/* World units are shared by the record player, conservatory and camera. */
const TAU = Math.PI * 2;

function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function canvasTexture(T, width, height, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext("2d"), width, height);
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function wood(T, muted = false) {
  return canvasTexture(T, 1024, 768, (ctx, w, h) => {
    const rand = randomSource(muted ? 49 : 75);
    const pixels = ctx.createImageData(w, h);
    const base = muted ? [98, 70, 48] : [126, 73, 49];
    const lines = Array.from({ length: h + 128 }, () => rand() * 1.4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const fx = x / w,
          fy = y / h;
        const path =
          y +
          22 * Math.sin(4.4 * fx + 2.6 * fy) +
          8 * Math.sin(9 * fx - fy) +
          2.8 * Math.sin(23 * fx + fy);
        const figure = Math.sin(path * 0.078 + 6 * Math.sin(fx * 1.7 + fy * 4));
        const band = Math.sin(path * 0.37 + 1.4 * Math.sin(path * 0.079));
        const grain = lines[(Math.floor(path) + 80) % lines.length];
        const v =
          (figure * 4.2 + band * 1.85 + grain * 3 + (rand() - 0.5) * 4) * (muted ? 0.62 : 1);
        const i = (y * w + x) * 4;
        pixels.data.set([base[0] + v, base[1] + v * 0.76, base[2] + v * 0.5, 255], i);
      }
    }
    ctx.putImageData(pixels, 0, 0);
    for (let k = 0; k < 1250; k++) {
      const x = rand() * w,
        y = rand() * h,
        len = 12 + rand() * 135;
      ctx.strokeStyle = rand() > 0.45 ? "rgba(52,27,15,.10)" : "rgba(254,211,150,.09)";
      ctx.lineWidth = rand() * 0.75 + 0.18;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len * 0.5, y + rand() * 2.8, x + len, y + rand() * 3 - 1.5);
      ctx.stroke();
    }
  });
}

function windowView(T) {
  return canvasTexture(T, 1536, 864, (ctx, w, h) => {
    const rand = randomSource(1793);
    const from = ctx.createLinearGradient(0, 0, w, h);
    from.addColorStop(0, "#343c2d");
    from.addColorStop(0.46, "#343e30");
    from.addColorStop(1, "#222c22");
    ctx.fillStyle = from;
    ctx.fillRect(0, 0, w, h);
    // Painted outside the focal plane: many overlapping leaf shadows form a soft canopy.
    ctx.save();
    ctx.translate(120, 0);
    ctx.scale(0.8, 1.42);
    ctx.beginPath();
    ctx.rect(250, -80, 776, 800);
    ctx.clip();
    const sky = ctx.createLinearGradient(230, -50, 965, 540);
    sky.addColorStop(0, "#737765");
    sky.addColorStop(0.48, "#b4b49a");
    sky.addColorStop(1, "#616956");
    ctx.fillStyle = sky;
    ctx.fillRect(220, 0, 830, 850);
    for (let i = 0; i < 210; i++) {
      const x = 210 + rand() * 855,
        y = -140 + rand() * 970,
        r = 8 + rand() * 60;
      const palette = ["55,72,49", "83,90,64", "198,189,152", "232,211,164", "106,111,85"];
      const g = ctx.createRadialGradient(x, y, r * 0.23, x, y, r);
      const rgb = palette[Math.floor(rand() * palette.length)];
      g.addColorStop(0, "rgba(" + rgb + ",.58)");
      g.addColorStop(1, "rgba(" + rgb + ",0)");
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.filter = "blur(5px)";
    for (let i = 0; i < 7; i++) {
      let x = 180 + rand() * 900,
        y = 790 + rand() * 100;
      ctx.strokeStyle = ["#515542", "#676750", "#555d48"][i % 3];
      ctx.lineWidth = rand() * 8 + 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(x - 90, y - 210, x + 80, y - 365, x + rand() * 550 - 275, -70);
      ctx.stroke();
    }
    ctx.filter = "blur(4px)";
    for (let i = 0; i < 5300; i++) {
      const x = 210 + rand() * 855,
        y = rand() * 820;
      const cluster =
        Math.sin(x * 0.024 + Math.sin(y * 0.031) * 1.9) + Math.cos(y * 0.043 - x * 0.009);
      if (cluster < -0.25 && rand() > 0.1) continue;
      const r = 1.5 + rand() ** 2 * 11;
      ctx.fillStyle = ["#ded5ae", "#e9cd93", "#f5d5a4", "#9a9e77", "#a8a787", "#747d63", "#585f4e"][
        Math.floor(rand() * 7)
      ];
      ctx.globalAlpha = 0.16 + rand() * 0.46;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (0.7 + rand() * 0.5), rand() * 3, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const canopyColors = [
      ["#535e49", "#869078", "#5c6d59"],
      ["#c5bc91", "#e4c690", "#d2c8a5"],
      ["#647862", "#899578", "#75816b"],
      ["#9f9f79", "#c2aa79", "#929576"],
    ];
    ctx.filter = "blur(2.8px)";
    for (let cluster = 0; cluster < 145; cluster++) {
      const cx = 225 + rand() * 838,
        cy = -45 + rand() * 885,
        reach = 19 + rand() * 57;
      const colors = canopyColors[Math.floor(rand() * canopyColors.length)];
      for (let j = 0; j < 45; j++) {
        const a = rand() * TAU,
          l = Math.sqrt(rand()) * reach;
        const x = cx + Math.cos(a) * l * 1.1,
          y = cy + Math.sin(a) * l * 0.59;
        ctx.fillStyle = colors[j % 3];
        ctx.globalAlpha = 0.2 + rand() * 0.41;
        ctx.beginPath();
        ctx.ellipse(x, y, 3 + rand() * 10, 2 + rand() * 5, -0.7 + rand(), 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.filter = "blur(1.6px)";
    // Bright circles of confusion and darker out-of-focus leaves break up the distant sun.
    for (let i = 0; i < 1400; i++) {
      const x = 230 + rand() * 816,
        y = rand() * 800;
      if (Math.cos(x * 0.034 + y * 0.007) + Math.sin(y * 0.039 - x * 0.014) < 0.4) continue;
      const r = 1.5 + rand() ** 2 * 6;
      ctx.fillStyle = [
        "rgba(248,214,153,.65)",
        "rgba(246,172,101,.54)",
        "rgba(252,239,199,.58)",
        "rgba(62,77,54,.37)",
      ][i % 4];
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TAU);
      ctx.fill();
    }
    ctx.filter = "blur(4px)";
    for (let i = 0; i < 7; i++) {
      const x = 251 + i * 129;
      ctx.strokeStyle = i === 0 || i === 6 ? "#474a36" : "#57513c";
      ctx.lineWidth = i === 0 || i === 6 ? 18 : 9;
      ctx.beginPath();
      ctx.moveTo(x, -20);
      ctx.lineTo(x + 11, 830);
      ctx.stroke();
      ctx.strokeStyle = "#888067";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    for (const y of [55, 225, 395, 565, 735]) {
      ctx.lineWidth = 8;
      ctx.strokeStyle = "#514e3c";
      ctx.beginPath();
      ctx.moveTo(240, y - 28);
      ctx.lineTo(1044, y + 51);
      ctx.stroke();
    }
    ctx.restore();
    ctx.filter = "blur(3px)";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(112,104,72,.23)";
    ctx.beginPath();
    ctx.moveTo(1021, 313);
    ctx.lineTo(w, 364);
    ctx.stroke();
    for (const x of [1160, 1391]) {
      ctx.beginPath();
      ctx.moveTo(x, -30);
      ctx.lineTo(x - 10, 740);
      ctx.stroke();
    }
  });
}

function reflectionEnvironment(T, renderer) {
  const tex = canvasTexture(T, 768, 384, (ctx, w, h) => {
    ctx.fillStyle = "#30362a";
    ctx.fillRect(0, 0, w, h);
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    for (const [p, c] of [
      [0, "#a89e79"],
      [0.33, "#53634b"],
      [0.55, "#383d30"],
      [1, "#66513c"],
    ])
      grad.addColorStop(p, c);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#e6debb";
    ctx.fillRect(49, 65, 238, 132);
    const rand = randomSource(854);
    for (let i = 0; i < 550; i++) {
      ctx.fillStyle = ["rgba(170,159,101,.25)", "rgba(66,81,52,.31)", "rgba(251,243,201,.65)"][
        i % 3
      ];
      ctx.beginPath();
      ctx.arc(51 + rand() * 235, 64 + rand() * 134, 1 + rand() * 6, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = "#484c35";
    for (let x = 63; x < 288; x += 40) ctx.fillRect(x, 65, 3, 132);
    for (let y = 87; y < 196; y += 45) ctx.fillRect(49, y, 238, 4);
    ctx.fillStyle = "#fff1c3";
    ctx.fillRect(498, 62, 60, 33);
  });
  tex.mapping = T.EquirectangularReflectionMapping;
  const generator = new T.PMREMGenerator(renderer);
  const env = generator.fromEquirectangular(tex);
  tex.dispose();
  generator.dispose();
  return env;
}

// A soft window shadow stays in room space as the miniature turns underneath it.
export function addWindowLight(T, root) {
  const lightMap = canvasTexture(T, 768, 768, (ctx, w, h) => {
    const rand = randomSource(416);
    ctx.fillStyle = "#ebebeb";
    ctx.fillRect(0, 0, w, h);
    ctx.filter = "blur(16px)";
    for (let i = 0; i < 130; i++) {
      const x = rand() * w,
        y = rand() * h;
      if (Math.sin(x * 0.009 + y * 0.012) + Math.sin(y * 0.013) < -0.5) continue;
      ctx.fillStyle = "rgba(22,22,22," + (0.1 + rand() * 0.22) + ")";
      ctx.beginPath();
      ctx.ellipse(x, y, 9 + rand() * 45, 5 + rand() * 17, -0.5 + rand(), 0, TAU);
      ctx.fill();
    }
    ctx.filter = "blur(6px)";
    ctx.strokeStyle = "rgba(49,49,49,.33)";
    ctx.lineWidth = 12;
    for (let x = -200; x < 1100; x += 244) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x - 155, h);
      ctx.stroke();
    }
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(0, 486);
    ctx.lineTo(w, 266);
    ctx.stroke();
  });
  lightMap.colorSpace = T.NoColorSpace;
  lightMap.wrapS = lightMap.wrapT = T.RepeatWrapping;
  const seen = new Set();
  root.traverse((node) => {
    if (!node.isMesh) return;
    for (const material of [].concat(node.material)) {
      if (!material.isMeshStandardMaterial || seen.has(material)) continue;
      seen.add(material);
      const original = material.onBeforeCompile.bind(material),
        key = material.customProgramCacheKey();
      material.onBeforeCompile = (shader, renderer) => {
        original(shader, renderer);
        shader.uniforms.windowIllumination = { value: lightMap };
        shader.vertexShader = "varying vec3 vStudioSite;\n" + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          "#include <project_vertex>",
          `
          vec4 windowPoint=vec4(transformed,1.);
          #ifdef USE_INSTANCING
          windowPoint=instanceMatrix*windowPoint;
          #endif
          vStudioSite=(modelMatrix*windowPoint).xyz;
          #include <project_vertex>`,
        );
        shader.fragmentShader =
          "uniform sampler2D windowIllumination; varying vec3 vStudioSite;\n" +
          shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
          vec2 canopyUV=(vStudioSite.xz+vec2(.53,1.20)*vStudioSite.y)*.135+vec2(.54,.48);
          float canopy=texture2D(windowIllumination,canopyUV).r;
          float shade=smoothstep(-2.7,2.7,vStudioSite.x-.37*vStudioSite.z);
          outgoingLight*=mix(vec3(.99,.98,.93),vec3(.69,.67,.64),shade)*mix(.61,1.20,canopy);
          #include <opaque_fragment>`,
        );
      };
      material.customProgramCacheKey = () => key + "|window-illumination";
      material.needsUpdate = true;
    }
  });
  return lightMap;
}

export function makeStudio(T, renderer) {
  const scene = new T.Scene();
  const environment = reflectionEnvironment(T, renderer);
  scene.environment = environment.texture;
  scene.background = new T.Color(0x243026);
  const mat = (color, roughness, metalness = 0, more = {}) =>
    new T.MeshStandardMaterial({ color, roughness, metalness, ...more });
  function mesh(geometry, material, parent, x, y, z, shadow = true) {
    const object = new T.Mesh(geometry, material);
    object.position.set(x, y, z);
    object.castShadow = shadow;
    object.receiveShadow = true;
    parent.add(object);
    return object;
  }
  function box(parent, width, height, depth, m, x, y, z) {
    return mesh(new T.BoxGeometry(width, height, depth), m, parent, x, y, z);
  }
  function cyl(parent, rTop, rBottom, height, m, x, y, z, segments = 96) {
    return mesh(new T.CylinderGeometry(rTop, rBottom, height, segments), m, parent, x, y, z);
  }
  function tube(parent, points, radius, m) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    return mesh(new T.TubeGeometry(path, 52, radius, 10, false), m, parent, 0, 0, 0);
  }
  scene.add(new T.HemisphereLight(0xffeed4, 0x5c674f, 1.0));
  const sun = new T.DirectionalLight(0xffdfaa, 2.35);
  sun.position.set(-3.0, 4.8, -6.4);
  scene.add(sun);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -5.5,
    right: 5.5,
    top: 5.5,
    bottom: -5.5,
    near: 0.1,
    far: 24,
  });
  sun.shadow.normalBias = 0.008;
  sun.shadow.bias = -0.00018;
  const fill = new T.DirectionalLight(0xe9f2ee, 0.72);
  fill.position.set(4, 5, 6);
  scene.add(fill);

  const wall = mesh(
    new T.PlaneGeometry(23, 12.94),
    new T.MeshBasicMaterial({ map: windowView(T), toneMapped: false }),
    scene,
    -3.65,
    1.67,
    -6.85,
    false,
  );
  wall.rotation.y = 0.49;
  wall.receiveShadow = false;
  const deskMat = mat(0xe5d1b2, 0.71, 0.02, { map: wood(T, true) });
  box(scene, 21, 0.34, 12.2, deskMat, 0, -1.09, -0.1);
  const base = new T.Group();
  scene.add(base);
  base.position.set(0.2, 0, -0.22);
  base.scale.x = 1.045;
  const walnut = mat(0xffffff, 0.46, 0.11, { map: wood(T) });
  const sideWood = mat(0x5f4838, 0.46, 0.12, { map: wood(T) });
  const brass = mat(0xab905c, 0.32, 0.76);
  const aged = mat(0x79603a, 0.31, 0.77);
  const black = mat(0x191a1a, 0.39, 0.36);
  // Thin stepped mouldings catch light independently from the walnut plinth.
  box(base, 7.47, 0.205, 6.75, sideWood, 0, -0.476, 0);
  box(base, 7.45, 0.018, 6.73, aged, 0, -0.575, 0);
  box(base, 7.38, 0.125, 6.66, black, 0, -0.642, 0);
  box(base, 7.42, 0.025, 6.7, sideWood, 0, -0.71, 0);
  box(base, 7.52, 0.123, 6.79, walnut, 0, -0.316, 0);
  for (const x of [-3.22, 3.22])
    for (const z of [-2.92, 2.92]) {
      cyl(base, 0.265, 0.23, 0.17, black, x, -0.81, z, 40);
      cyl(base, 0.242, 0.24, 0.028, aged, x, -0.88, z, 40);
    }
  cyl(scene, 3.25, 3.2, 0.092, black, 0, -0.208, 0, 236);
  cyl(scene, 3.244, 3.245, 0.021, aged, 0, -0.153, 0, 236);
  cyl(scene, 3.235, 3.22, 0.077, black, 0, -0.107, 0, 236);
  const disc = new T.Group();
  scene.add(disc);
  const grooves = new T.ShaderMaterial({
    uniforms: { angle: { value: 0 } },
    vertexShader: `varying vec2 vPos; void main(){vPos=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 vPos;uniform float angle;
      void main(){float r=length(vPos), a=atan(vPos.y,vPos.x);
        float beams=pow(.5+.5*cos(3.*(a+angle)-1.1),5.);
        float groove=(.5+.5*cos(r*760.))*(1.-smoothstep(.003,.013,fwidth(r)));
        float bands=.5+.5*sin(r*83.+sin(r*75.)*.8);
        vec3 c=vec3(.258,.262,.281)+beams*vec3(.135,.124,.115)+groove*.018+bands*.008;
        c+=.023*smoothstep(3.11,3.18,r);gl_FragColor=vec4(pow(c,vec3(2.29)),1.);}`,
  });
  const vinyl = mesh(new T.CircleGeometry(3.2, 240), grooves, disc, 0, -0.061, 0, false);
  vinyl.rotation.x = -Math.PI / 2;
  const labelTexture = canvasTexture(T, 256, 256, (ctx) => {
    const rand = randomSource(44);
    ctx.fillStyle = "#c89950";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 25000; i++) {
      ctx.fillStyle = i % 2 ? "rgba(67,43,17,.08)" : "rgba(255,222,138,.13)";
      ctx.fillRect(rand() * 256, rand() * 256, 1, 1);
    }
    for (const r of [99, 103, 117]) {
      ctx.strokeStyle = "#795938";
      ctx.lineWidth = r === 103 ? 1.5 : 1;
      ctx.beginPath();
      ctx.arc(128, 128, r, 0, TAU);
      ctx.stroke();
    }
    ctx.textAlign = "center";
    ctx.fillStyle = "#3b3422";
    ctx.font = "italic 19px Georgia";
    ctx.fillText("Hortus", 128, 103);
    ctx.font = "8px Georgia";
    ctx.fillText("BOTANICAL RECORDINGS", 128, 159);
    ctx.font = "6px Georgia";
    ctx.fillText("SIDE A   ·   38 RPM", 128, 174);
  });
  const label = mesh(
    new T.CircleGeometry(0.53, 100),
    mat(0xffffff, 0.73, 0.05, { map: labelTexture }),
    disc,
    0,
    -0.056,
    0,
    false,
  );
  label.rotation.x = -Math.PI / 2;
  cyl(disc, 0.045, 0.047, 0.026, aged, 0, -0.031, 0, 28);

  const arm = new T.Group();
  scene.add(arm);
  const px = 3.37,
    pz = -1.89;
  for (const [rt, rb, h, cy, m] of [
    [0.29, 0.32, 0.105, -0.195, black],
    [0.264, 0.294, 0.046, -0.12, brass],
    [0.205, 0.26, 0.13, -0.03, black],
    [0.188, 0.21, 0.039, 0.049, brass],
    [0.149, 0.17, 0.13, 0.125, black],
  ])
    cyl(arm, rt, rb, h, m, px, cy, pz, 60);
  const hinge = cyl(arm, 0.135, 0.135, 0.31, aged, px, 0.265, pz, 48);
  hinge.rotation.x = Math.PI / 2.8;
  for (const d of [-0.137, -0.087, 0.1]) {
    const trim = cyl(arm, 0.145, 0.145, 0.021, brass, px, 0.265 + d * 0.44, pz + d * 0.9, 48);
    trim.rotation.copy(hinge.rotation);
  }
  const lift = new T.Group(),
    wand = new T.Group();
  arm.add(lift);
  lift.position.set(px, 0.26, pz);
  lift.add(wand);
  wand.position.set(-px, -0.26, -pz);
  tube(
    wand,
    [
      [px, 0.264, pz],
      [3.32, 0.245, -0.92],
      [3.23, 0.194, 0.14],
      [3.01, 0.127, 1.0],
      [2.59, 0.082, 1.83],
      [2.17, 0.07, 2.2],
    ],
    0.039,
    brass,
  );
  const head = new T.Group();
  wand.add(head);
  head.position.set(2.12, 0.073, 2.25);
  head.rotation.y = -0.87;
  box(head, 0.16, 0.085, 0.235, aged, 0, 0, 0);
  box(head, 0.135, 0.045, 0.17, black, 0, -0.06, 0);
  for (const x of [-0.044, 0.044]) cyl(head, 0.012, 0.012, 0.006, brass, x, 0.045, -0.024, 10);
  tube(
    head,
    [
      [0, -0.048, 0.08],
      [0, -0.082, 0.15],
      [0.008, -0.12, 0.185],
    ],
    0.007,
    brass,
  );

  // The broad pool of late-afternoon daylight falls across the left edge of the machine.
  const wash = canvasTexture(T, 512, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h * 0.55);
    g.addColorStop(0, "rgba(250,210,132,.86)");
    g.addColorStop(0.4, "rgba(251,206,132,.36)");
    g.addColorStop(0.65, "rgba(237,185,120,.03)");
    g.addColorStop(1, "rgba(237,185,120,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = "destination-out";
    const rand = randomSource(47);
    ctx.filter = "blur(6px)";
    for (let i = 0; i < 78; i++) {
      const x = w * (0.35 + rand() * 0.64),
        y = rand() * h;
      ctx.fillStyle = "rgba(0,0,0,.28)";
      ctx.beginPath();
      ctx.ellipse(x, y, rand() * 30 + 3, rand() * 15 + 3, -0.58, 0, TAU);
      ctx.fill();
    }
  });
  const washMat = new T.MeshBasicMaterial({
    map: wash,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const patch = mesh(new T.PlaneGeometry(7.5, 6.77), washMat, base, 0, -0.253, 0, false);
  patch.receiveShadow = false;
  patch.rotation.x = -Math.PI / 2;
  return { scene, disc, grooves, environment, lift };
}
