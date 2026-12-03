import * as THREE from "three";
import { mountCanvasLoop } from "@/lib/client/canvasLoop";
import { releaseRenderer } from "@/lib/client/three/release";
import { createNestGeometry } from "./nestGeometry";

// A second, low-resolution view of the actual weave supplies the wall's shadow.
// The oblique projection and broad penumbra leave the individual blades sharp
// against a much softer silhouette, even when the visitor turns the nest.
const wallVertex = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.999, 1.0);
  }
`;

const blurFragment = `
  uniform sampler2D source;
  uniform vec2 stepUv;
  varying vec2 vUv;
  void main() {
    float sum = 0.0;
    float weight = 0.0;
    for (int i = -5; i <= 5; ++i) {
      float w = exp(-0.12 * float(i * i));
      sum += texture2D(source, vUv + float(i) * stepUv).a * w;
      weight += w;
    }
    gl_FragColor = vec4(0.0, 0.0, 0.0, sum / weight);
  }
`;

const wallFragment = `
  uniform sampler2D shadowMask;
  varying vec2 vUv;

  float grain(vec2 p) {
    vec3 h = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    h += dot(h, h.yzx + 33.33);
    return fract((h.x + h.y) * h.z);
  }

  void main() {
    vec2 p = vUv - vec2(0.267, 0.32);
    vec2 sampleUv = vec2((p.x - 0.42 * p.y) / 1.25, p.y / 0.98) + 0.5;
    float shade = texture2D(shadowMask, sampleUv).a * (1.0 - smoothstep(0.94, 1.0, sampleUv.y));

    vec3 clay = vec3(0.701, 0.619, 0.499);
    float light = dot(vUv - 0.5, vec2(0.013, 0.018)) - 0.022 * dot(vUv - 0.5, vUv - 0.5);
    vec3 colour = mix(clay, vec3(0.572, 0.509, 0.434), shade);
    float tooth = grain(floor(vUv * 1050.0)) - 0.5;
    gl_FragColor = vec4(colour + light + tooth * 0.019, 1.0);
  }
`;

type Playback = { time: number; readonly duration: number; playing: boolean; angle: number };

export function mountNestScene({
  canvas,
  box,
  playback,
  onTime,
}: {
  canvas: HTMLCanvasElement;
  box: HTMLElement;
  playback: Playback;
  onTime: (time: number) => void;
}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-3.075, 3.075, 3.075, -3.075, 0.1, 20);
  camera.position.set(-0.34, 0, 7);
  const shadowCamera = camera.clone();
  shadowCamera.position.set(3.3, 1.1, 6);
  shadowCamera.lookAt(0, 0, 0);

  const mask = new THREE.WebGLRenderTarget(128, 128);
  const softMask = new THREE.WebGLRenderTarget(128, 128, { depthBuffer: false });
  const blur = new THREE.ShaderMaterial({
    uniforms: { source: { value: mask.texture }, stepUv: { value: new THREE.Vector2() } },
    vertexShader: wallVertex,
    fragmentShader: blurFragment,
    depthTest: false,
    depthWrite: false,
  });
  const screen = new THREE.PlaneGeometry(2, 2);
  const blurQuad = new THREE.Mesh(screen, blur);
  blurQuad.frustumCulled = false;
  const wall = new THREE.Mesh(
    screen,
    new THREE.ShaderMaterial({
      uniforms: { shadowMask: { value: mask.texture } },
      vertexShader: wallVertex,
      fragmentShader: wallFragment,
      depthTest: false,
      depthWrite: false,
    }),
  );
  wall.layers.set(1);
  wall.renderOrder = -1;
  wall.frustumCulled = false;
  camera.layers.enable(1);
  scene.add(wall);

  const key = new THREE.DirectionalLight(0xfffaec, 3);
  key.position.set(4.8, 3.4, 4.6);
  scene.add(key, new THREE.HemisphereLight(0xfffae9, 0xa49b80, 0.8));
  const nest = createNestGeometry();
  // Turn around the suspension point so the top of the stem stays anchored.
  const suspension = new THREE.Group();
  suspension.position.y = 3.15;
  nest.object.position.y = -suspension.position.y;
  suspension.add(nest.object);
  scene.add(suspension);

  const dirty = { current: true };
  let lastShadowTime = -1;
  let lastShadowAngle = Infinity;
  const loop = mountCanvasLoop({
    canvas,
    box: () => box,
    dirty,
    resize(width, height, dpr) {
      renderer.setPixelRatio(Math.min(dpr, 2));
      renderer.setSize(width, height, false);
    },
    frame(_time, delta) {
      if (!playback.playing && !dirty.current) return;
      if (playback.playing) {
        playback.time = Math.min(playback.duration, playback.time + Math.min(delta, 100) / 1000);
        if (playback.time >= playback.duration) playback.playing = false;
        onTime(playback.time);
      }
      const t = playback.time;
      // The footage opens on an existing cap. At 3.7 s only the arch of the
      // doorway is visible; most of the lower bowl is woven in the next 2 s.
      const growth = Math.min(t / 5.65, 1) ** 1.85;
      nest.setProgress(growth);
      nest.setDryness(THREE.MathUtils.smoothstep(t, 3.2, playback.duration));
      suspension.rotation.z = 0.007 * Math.sin(1.9 * t) + 0.0035 * Math.sin(3.45 * t);
      nest.object.rotation.y = playback.angle + 0.035 * Math.sin(t * 1.8);
      if (
        Math.abs(lastShadowTime - t) >= 0.08 ||
        playback.angle !== lastShadowAngle ||
        dirty.current
      ) {
        renderer.setRenderTarget(mask);
        renderer.setClearColor(0, 0);
        renderer.render(scene, shadowCamera);
        blur.uniforms.source!.value = mask.texture;
        blur.uniforms.stepUv!.value.set(0.018, 0);
        renderer.setRenderTarget(softMask);
        renderer.render(blurQuad, shadowCamera);
        blur.uniforms.source!.value = softMask.texture;
        blur.uniforms.stepUv!.value.set(0, 0.018);
        renderer.setRenderTarget(mask);
        renderer.render(blurQuad, shadowCamera);
        lastShadowTime = t;
        lastShadowAngle = playback.angle;
      }
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      dirty.current = false;
    },
    release() {
      nest.dispose();
      screen.dispose();
      blur.dispose();
      wall.material.dispose();
      mask.dispose();
      softMask.dispose();
      releaseRenderer(renderer);
    },
  });
  loop.start();
  return {
    invalidate() {
      dirty.current = true;
    },
    dispose: loop.dispose,
  };
}
