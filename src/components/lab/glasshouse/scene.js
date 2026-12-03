import { makeStudio, addWindowLight } from "./studio.js";
import { createGlasshouse } from "./glasshouse.js";
import { createGarden } from "./garden.js";
import { createBird } from "./bird.js";
import { makeLens } from "./lens.js";

import * as T from "three";
import { releaseRenderer } from "@/lib/client/three/release";
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
function smooth(a, b, x) {
  const v = clamp((x - a) / (b - a), 0, 1);
  return v * v * (3 - 2 * v);
}

function makeSweep(group, arc, houseCutoff, architecture = false) {
  const start = { value: -2.04 };
  const hooked = new Set();
  function hook(material) {
    if (hooked.has(material)) return;
    hooked.add(material);
    const prior = material.onBeforeCompile.bind(material);
    const priorKey = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      prior(shader, renderer);
      shader.uniforms.revealArc = arc;
      shader.uniforms.revealStart = start;
      shader.uniforms.houseCutoff = houseCutoff;
      shader.vertexShader = "varying vec3 vRevealWorld;\n" + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <project_vertex>",
        `
        vec4 revealVertex = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          revealVertex=instanceMatrix*revealVertex;
        #endif
        vRevealWorld=(modelMatrix*revealVertex).xyz;
        #include <project_vertex>`,
      );
      shader.fragmentShader =
        "varying vec3 vRevealWorld; uniform float revealArc,revealStart,houseCutoff;\n" +
        shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <clipping_planes_fragment>",
        `
        #include <clipping_planes_fragment>
        if(revealArc<6.283185 && mod(atan(vRevealWorld.x,vRevealWorld.z)-revealStart+6.283185,6.283185)>revealArc)discard;
        ${architecture ? "if(vRevealWorld.y+.34*vRevealWorld.x+.14*vRevealWorld.z>houseCutoff)discard;" : ""}`,
      );
    };
    material.customProgramCacheKey = () => priorKey + "|garden-sector-cut-v1|" + architecture;
    material.needsUpdate = true;
  }
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  hook(depth);
  group.traverse((node) => {
    if (!node.isMesh) return;
    for (const m of [].concat(node.material)) hook(m);
    if (node.castShadow) node.customDepthMaterial = depth;
  });
}

export function createVinylScene(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  const { scene, disc, grooves, lift, environment } = makeStudio(T, renderer);
  const assembly = new T.Group();
  scene.add(assembly);
  // Lift the ground just above the grooves. The narrow exposed groove is visible around the planter.
  assembly.position.y = 0.035;
  const garden = createGarden(T),
    house = createGlasshouse(T),
    bird = createBird(T);
  const anchor = new T.Group();
  anchor.position.set(0.25, 0, -0.53);
  anchor.scale.setScalar(0.92);
  anchor.add(house.group, bird.group);
  assembly.add(garden.group, anchor);
  const windowLight = addWindowLight(T, scene);
  const arc = { value: 0 },
    houseCutoff = { value: 0 };
  makeSweep(garden.group, arc, houseCutoff);
  makeSweep(anchor, arc, houseCutoff, true);
  const camera = new T.PerspectiveCamera(28.5, 16 / 9, 0.045, 80);
  const lens = makeLens(T, renderer, camera.near, camera.far);
  const keyDirection = 0.5;
  const cameraTarget = new T.Vector3();

  // Integrate a smoothly braking platter. At 8.65 s the front doors face the lens.
  const initialRate = 0.875,
    finalRate = 0.049;
  function rotationAt(seconds) {
    const brake = 7.05,
      end = 9.65,
      elapsed = clamp(seconds - brake, 0, end - brake),
      p = elapsed / (end - brake);
    return (
      initialRate * Math.min(seconds, brake) +
      initialRate * elapsed +
      (finalRate - initialRate) * (end - brake) * (p * p * p - 0.5 * p * p * p * p) +
      finalRate * Math.max(0, seconds - end)
    );
  }
  const straightOn = rotationAt(8.65);
  function render(seconds) {
    const close = smooth(8.1, 12.5, seconds) * (1 - smooth(30.4, 35.8, seconds));
    const yaw = keyDirection + 0.155 * close + 0.026 * smooth(0, 38, seconds);
    const angle = yaw + rotationAt(seconds) - straightOn;
    assembly.rotation.y = angle;
    disc.rotation.y = angle;
    grooves.uniforms.angle.value = -angle + 0.22;
    arc.value = clamp((seconds - 0.5) / 6.45, 0, 1) * Math.PI * 2 + 0.000001;
    assembly.visible = seconds > 0.5;
    anchor.visible = seconds > 2.25;
    houseCutoff.value = seconds > 4.95 ? 10 : -0.3 + 1.04 * (seconds - 2.25);
    garden.update(seconds);
    house.update(seconds);
    bird.update(seconds);
    lift.rotation.x = -0.12 * (1 - smooth(0.18, 1.65, seconds));
    // Pull the camera through space so the backdrop changes scale more slowly than the model.
    const distance = 12.54 - 3.47 * close - 1.05 * smooth(30.4, 36.5, seconds);
    const elevation = 0.344 - 0.016 * close;
    const bias = -0.035 - 0.27 * close - 0.12 * smooth(30.4, 36.5, seconds);
    cameraTarget.set(Math.cos(yaw) * bias, 0.55 + 0.105 * close, -Math.sin(yaw) * bias);
    camera.position.set(
      cameraTarget.x + Math.sin(yaw) * Math.cos(elevation) * distance,
      cameraTarget.y + Math.sin(elevation) * distance,
      cameraTarget.z + Math.cos(yaw) * Math.cos(elevation) * distance,
    );
    camera.lookAt(cameraTarget);
    lens.draw(scene, camera, distance, seconds);
  }
  function resize(width, height) {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.6, 1640 / Math.max(width, 1));
    renderer.setPixelRatio(dpr);
    renderer.setSize(Math.max(1, width), Math.max(1, height), false);
    lens.resize(canvas.width, canvas.height);
    const ratio = width / Math.max(1, height);
    camera.aspect = ratio;
    // A narrow viewport preserves the full record while giving the house more vertical space.
    camera.fov =
      (2 * Math.atan(Math.tan((28.5 * Math.PI) / 360) * Math.max(1, 16 / 9 / ratio)) * 180) /
      Math.PI;
    camera.updateProjectionMatrix();
  }
  function dispose() {
    const resources = new Set();
    scene.traverse((node) => {
      if (node.shadow) resources.add(node.shadow);
      if (!node.isMesh) return;
      if (node.isInstancedMesh) resources.add(node);
      resources.add(node.geometry);
      for (const material of [].concat(node.material, node.customDepthMaterial || [])) {
        resources.add(material);
        for (const value of Object.values(material)) {
          if (value?.isTexture) resources.add(value);
        }
      }
    });
    for (const resource of resources) resource.dispose();
    lens.dispose();
    garden.dispose();
    environment.dispose();
    windowLight.dispose();
    releaseRenderer(renderer);
  }
  return { render, resize, dispose };
}
