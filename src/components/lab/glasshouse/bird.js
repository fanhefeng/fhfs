// Coordinates are relative to the glasshouse. The bird faces local +Z.
export function createBird(THREE) {
  const group = new THREE.Group();
  group.name = "Kingfisher";
  const pose = new THREE.Group();
  const head = new THREE.Group();
  const feet = new THREE.Group();
  group.add(pose);
  pose.add(head, feet);
  head.position.set(0, 0.124, 0.052);

  const plumage = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.83 });
  const turquoise = plumage(0x087e8a);
  const blue = plumage(0x15969c);
  const mantle = plumage(0x125b68);
  const bright = plumage(0x39b3b2);
  const chestnut = plumage(0xb16b42);
  const white = plumage(0xdeceb2);
  const dark = plumage(0x242f30);
  const copper = plumage(0x785039);
  const eye = new THREE.MeshStandardMaterial({ color: 0x101b1f, roughness: 0.23 });
  const sphere = new THREE.SphereGeometry(1, 14, 10);
  const cone = new THREE.ConeGeometry(1, 1, 10);

  function part(parent, shape, material, x, y, z) {
    const mesh = new THREE.Mesh(shape, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function oval(parent, material, x, y, z, width, height, depth, pitch = 0) {
    const mesh = part(parent, sphere, material, x, y, z);
    mesh.scale.set(width, height, depth);
    mesh.rotation.x = pitch;
    return mesh;
  }

  oval(pose, chestnut, 0, 0.08, 0.004, 0.056, 0.061, 0.095, -0.35);
  oval(pose, turquoise, 0, 0.105, -0.018, 0.055, 0.051, 0.104, -0.22);
  oval(pose, bright, 0, 0.145, -0.043, 0.021, 0.009, 0.06, -0.18);
  const tail = oval(pose, mantle, 0, 0.084, -0.114, 0.029, 0.012, 0.065, -0.08);
  oval(pose, blue, 0, 0.097, -0.115, 0.012, 0.006, 0.052, -0.12);
  oval(head, turquoise, 0, 0.026, 0, 0.054, 0.052, 0.063);
  oval(head, white, 0, -0.002, 0.028, 0.037, 0.029, 0.041, 0.3);
  for (const side of [-1, 1]) {
    oval(head, chestnut, side * 0.044, 0.011, -0.005, 0.012, 0.021, 0.032);
    oval(head, blue, side * 0.049, 0.02, 0.008, 0.012, 0.01, 0.034);
    oval(head, white, side * 0.044, 0.012, -0.029, 0.009, 0.011, 0.017);
    oval(head, eye, side * 0.048, 0.032, 0.032, 0.009, 0.009, 0.009);
    oval(head, white, side * 0.053, 0.035, 0.036, 0.0022, 0.0022, 0.0022);
    oval(feet, copper, side * 0.025, 0.021, 0.001, 0.005, 0.024, 0.005, -0.27);
    oval(feet, copper, side * 0.026, 0.005, 0.006, 0.01, 0.004, 0.016);
  }
  const bill = part(head, cone, dark, 0, 0.022, 0.103);
  bill.rotation.x = Math.PI / 2 + 0.045;
  bill.scale.set(0.013, 0.115, 0.009);

  // An airfoil-shaped section at each joint gives the open wings a rounded
  // leading edge and a narrow, swept tip. The compact resting wing is separate.
  function flightWing(side) {
    const stations = [
      [0, 0.016, 0.034, 0.01],
      [0.048, 0.019, 0.049, 0.014],
      [0.1, 0.003, 0.045, 0.011],
      [0.146, -0.024, 0.034, 0.008],
      [0.175, -0.054, 0.017, 0.004],
      [0.189, -0.08, 0.002, 0.001],
    ];
    const positions = [],
      colors = [],
      indices = [];
    const color = new THREE.Color();
    const segments = 10;
    for (let j = 0; j < stations.length; j++) {
      const [span, sweep, chord, thickness] = stations[j];
      for (let i = 0; i < segments; i++) {
        const angle = (2 * Math.PI * i) / segments;
        const upper = Math.sin(angle);
        positions.push(
          span * side,
          upper * thickness + Math.sin(j * 0.62) * 0.012,
          sweep + Math.cos(angle) * chord,
        );
        color.setHex(upper < -0.1 ? 0x35686c : j < 3 ? 0x12949b : 0x116a7a);
        if (upper > 0 && i === 2) color.lerp(bright.color, 0.3);
        colors.push(color.r, color.g, color.b);
        if (j === 0) continue;
        const a = (j - 1) * segments + i;
        const b = (j - 1) * segments + ((i + 1) % segments);
        if (side > 0) indices.push(a, a + segments, b, b, a + segments, b + segments);
        else indices.push(a, b, a + segments, b, b + segments, a + segments);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return part(
      pose,
      geometry,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.83,
        side: THREE.DoubleSide,
      }),
      side * 0.029,
      0.119,
      -0.006,
    );
  }
  const wings = [-1, 1].map((side) => ({
    side,
    open: flightWing(side),
    closed: oval(pose, blue, side * 0.039, 0.1, -0.039, 0.021, 0.033, 0.087, -0.16),
  }));

  const eave = new THREE.Vector3(-0.55, 1.422, 2.0);
  const ridge = new THREE.Vector3(0, 2.24, 0.08);
  const outward = new THREE.CubicBezierCurve3(
    eave,
    new THREE.Vector3(-0.95, 2.38, 1.5),
    new THREE.Vector3(0.22, 3.52, 0.51),
    ridge,
  );
  const back = new THREE.CubicBezierCurve3(
    ridge,
    new THREE.Vector3(0.19, 3.48, -0.42),
    new THREE.Vector3(-0.49, 2.6, 1.55),
    eave,
  );
  const tangent = new THREE.Vector3();
  const mixAngle = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
  const smooth = (v, a, b) => THREE.MathUtils.smoothstep(v, a, b);
  const eaveBearing = -1.98;
  const ridgeBearing = -2.7;

  function update(time) {
    group.visible = time > 6.85;
    if (!group.visible) return;
    group.scale.setScalar(smooth(time, 6.85, 7.06));
    const onRidge = time >= 15.18 && time < 26.82;
    const goingOut = time >= 12.52 && time < 15.18;
    const returning = time >= 26.82 && time < 29.44;
    const flying = goingOut || returning;
    let bearing = onRidge ? ridgeBearing : eaveBearing;
    let spread = 0,
      pitch = 0,
      bank = 0,
      wingbeat = 0;

    if (flying) {
      const start = goingOut ? 12.52 : 26.82;
      const end = goingOut ? 15.18 : 29.44;
      const u = (time - start) / (end - start);
      const curve = goingOut ? outward : back;
      curve.getPoint(u, group.position);
      curve.getTangent(u, tangent);
      spread = smooth(u, 0, 0.09) * (1 - smooth(u, 0.88, 1));
      const direction = Math.atan2(tangent.x, tangent.z);
      bearing = mixAngle(goingOut ? eaveBearing : ridgeBearing, direction, smooth(u, 0, 0.2));
      bearing = mixAngle(bearing, goingOut ? ridgeBearing : eaveBearing, smooth(u, 0.79, 1));
      pitch = -0.34 * tangent.y * spread;
      bank = (goingOut ? 0.26 : -0.28) * Math.sin(Math.PI * 2 * u) * spread;
      wingbeat = Math.sin((time - start) * Math.PI * 2 * 4.65);
      group.position.y += 0.011 * wingbeat * spread;
    } else {
      group.position.copy(onRidge ? ridge : eave);
    }
    const still = 1 - spread;
    group.rotation.y = bearing;
    pose.rotation.set(pitch, 0, bank);
    pose.position.y = 0.0025 * (0.5 + 0.5 * Math.sin(time * 3.0)) * still;
    head.rotation.y = still * (0.15 * Math.sin(time * 1.43) + 0.08 * Math.sin(time * 2.4));
    head.rotation.x = -pitch * 0.65 + still * (0.05 * Math.sin(time * 3.3));
    feet.rotation.x = -0.64 * spread;
    tail.rotation.x = -0.08 + 0.09 * Math.sin(time * 3.4) * still + 0.15 * wingbeat * spread;
    for (const { side, open, closed } of wings) {
      open.visible = spread > 0.005;
      open.scale.setScalar(0.12 + 0.88 * spread);
      open.rotation.set(
        0,
        side * (1 - spread) * 1.14,
        side * (0.13 + 0.99 * wingbeat) * spread,
        "ZYX",
      );
      closed.scale.y = 0.033 * (1 - 0.65 * spread);
    }
  }
  update(0);
  return { group, update };
}
