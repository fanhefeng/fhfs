import { Camera, Mesh, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderer } from "three";
import { releaseRenderer } from "@/lib/client/three/release";
import type { Study } from "../types";

const vertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0., 1.);
}`;

const fragmentShader = `
varying vec2 vUv;
uniform float aspect, build;
uniform vec2 lamp, tilt;
float hash(vec2 p) {
  vec3 n = fract(vec3(p.xyx) * vec3(.1271,.11369,.13787));
  n += dot(n, n.yzx + 23.43);
  return fract((n.x + n.z) * n.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
struct Cell { vec2 center; vec2 index; vec2 normal; float edge; };
Cell waxCell(vec2 p) {
  float d0=100., d1=100., d2=100.;
  vec2 c0=vec2(0), c1=vec2(0), c2=vec2(0), id0=vec2(0);
  float baseRow=floor(p.y/.8660254+.5);
  for (int j=-1;j<=1;j++) {
    float row=baseRow+float(j);
    float offset=.5*mod(row,2.);
    float col=floor(p.x-offset+.5);
    for (int i=-1;i<=1;i++) {
      vec2 id=vec2(col+float(i),row);
      vec2 c=vec2(id.x+offset,row*.8660254)+.135*(vec2(hash(id+19.),hash(id+43.))-.5);
      vec2 r=p-c; float d=dot(r,r);
      if(d<d0){d2=d1;c2=c1;d1=d0;c1=c0;d0=d;c0=c;id0=id;}
      else if(d<d1){d2=d1;c2=c1;d1=d;c1=c;}
      else if(d<d2){d2=d;c2=c;}
    }
  }
  vec2 side=c1-c0;
  float a=(d1-d0)/max(.02,2.*length(side));
  float b=(d2-d0)/max(.02,2.*length(c2-c0));
  float blend=clamp(.5+.5*(b-a)/.16,0.,1.);
  float rounded=mix(b,a,blend)-.16*blend*(1.-blend);
  return Cell(c0,id0,normalize(mix(normalize(c2-c0),normalize(side),blend)),max(.0,rounded));
}
void main() {
  vec2 uv=vec2(vUv.x,1.-vUv.y);
  vec2 s=(uv-.5)*vec2(aspect,1.);
  vec2 light=(lamp-.5)*vec2(aspect,1.);
  float glow=exp(-dot(s-light,s-light)*3.7);
  vec2 p=s*7.2;
  p+=tilt*(.55+.14*p.y);
  p.y+=build*4.0;
  p+=.15*vec2(noise(p*1.16+45.),noise(p*1.19-7.));
  Cell c=waxCell(p);
  float seed=hash(c.index), fibre=noise(p*48.)*.44 + noise(p*112.)*.23 + noise(p*10.)*.33;
  float front= -1.25 + build*8.5 + 1.3*cos(c.center.x*.62)+.62*noise(c.index*0.41);
  float maturity=smoothstep(-.6,.85, front-c.center.y);
  float visible=smoothstep(.015,.55,maturity);
  float thickness=mix(.014,.08,maturity)*(.78+.52*fibre);
  float rim=1.-smoothstep(thickness*.19,thickness+.009,c.edge);
  float lip=exp(-pow((c.edge-thickness*.32)/.022,2.));
  vec2 inward=p-c.center;
  float facing=dot(c.normal, normalize(vec2(-.42,-.80)+tilt*.4));
  float deep=1.-smoothstep(.02,.29,c.edge);
  float wet=smoothstep(.3,.7,hash(c.index+7.)+.26*(maturity-.55));
  float cap=smoothstep(.85,.96,hash(c.index-10.))*smoothstep(.5,.97,maturity);
  float transmission=.25+.98*glow+.15*noise(c.center*.70);
  float bottomLight=pow(max(0.,dot(normalize(inward+vec2(.0001)),vec2(.46,.88))),1.55);
  vec3 interior=mix(vec3(.102,.022,.004),vec3(.54,.23,.038),glow*.76+seed*.18);
  interior+=vec3(.35,.093,.004)*wet*(.40+bottomLight*.58);
  interior*=1.-.54*deep*clamp(.45-.5*facing,0.,1.);
  float meniscus=exp(-pow((c.edge-.117-.017*noise(p*5.))/.025,2.))*bottomLight;
  interior+=vec3(.78,.43,.12)*(meniscus*.72+pow(max(0.,1.-length(inward-vec2(.083,.05))*2.3),14.)*.3)*wet;
  float bounce=exp(-c.edge*8.5)*(.55+.45*bottomLight);
  interior+=vec3(.27,.126,.018)*bounce*(.4+glow);
  interior*=.86+.16*noise(p*4.)+.17*noise(inward*2.2+c.index*1.7);
  vec3 closed=mix(vec3(.54,.265,.064),vec3(.94,.68,.31),fibre);
  closed*=.84+.17*noise(p*3.)+.19*dot(inward,vec2(-.5,-.9));
  interior=mix(interior,closed,cap);
  vec3 wax=mix(vec3(.52,.195,.024),vec3(.98,.69,.25),clamp(.3+.37*facing+.64*glow,0.,1.));
  wax*=.78+.31*fibre;
  vec3 comb=mix(interior,wax,rim)+lip*vec3(.31,.18,.057)*(.64+.36*facing);
  comb*=transmission;
  comb+=vec3(.19,.095,.018)*glow*(.3+.7*exp(-c.edge*6.));
  comb=mix(comb,vec3(.97,.68,.21),.105*glow*glow);
  vec3 back=mix(vec3(.052,.021,.012),vec3(.279,.104,.024),glow)*(.92+.12*fibre);
  float opening=smoothstep(.0,.22,maturity+.32*rim-.30);
  vec3 color=mix(back,mix(back,comb,opening),visible);
  color*=1.-.30*smoothstep(.30,1.15,length(s*vec2(.75,1.)));
  color+=(hash(gl_FragCoord.xy)-.5)*.026;
  gl_FragColor=vec4(color,1.);
}`;

const hive: Study = {
  hint: [
    "移动光源，拖动倾斜蜂巢。滚轮、上下键或滑杆可以让蜂房逐排长出。",
    "Move the backlight and drag to tilt the wax. Scroll, use the up and down keys, or move the slider to build rows.",
  ],
  keys: ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"],
  wheel: true,
  controls: [
    {
      kind: "range",
      id: "build",
      label: ["筑巢进度", "Build"],
      min: 0,
      max: 100,
      step: 1,
      initial: 50,
    },
    { kind: "button", id: "light", label: ["移动灯光", "Move light"] },
  ],
  create(canvas) {
    const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: "low-power" });
    const scene = new Scene(),
      camera = new Camera();
    const uniforms = {
      aspect: { value: 1 },
      build: { value: 0.5 },
      lamp: { value: new Vector2(0.52, 0.48) },
      tilt: { value: new Vector2() },
    };
    const material = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      depthTest: false,
      depthWrite: false,
    });
    const plane = new PlaneGeometry(2, 2);
    const quad = new Mesh(plane, material);
    quad.frustumCulled = false;
    scene.add(quad);
    const target = new Vector2(0.52, 0.48),
      lean = new Vector2();
    let growth = 0.5;
    function grow(amount: number) {
      growth = Math.max(0, Math.min(1, amount));
    }
    return {
      draw(frame) {
        const ease =
          frame.paused || frame.reduced || frame.dt === 0 ? 1 : 1 - Math.exp(-13 * frame.dt);
        uniforms.lamp.value.lerp(target, ease);
        uniforms.tilt.value.lerp(lean, ease);
        uniforms.build.value = growth;
        uniforms.aspect.value = frame.width / frame.height;
        renderer.setViewport(0, 0, canvas.width, canvas.height);
        renderer.render(scene, camera);
      },
      input(e) {
        if (e.type === "pointer") {
          if (e.phase === "move" || e.phase === "down") target.set(e.x, e.y);
          if (e.pressed && e.phase === "move") {
            lean.x = Math.max(-1, Math.min(1, lean.x + 3 * e.dx));
            lean.y = Math.max(-0.75, Math.min(0.75, lean.y + e.dy));
            grow(growth - e.dy * 0.65);
          }
          if (e.phase === "up" || e.phase === "cancel") lean.multiplyScalar(0.55);
        }
        if (e.type === "control") {
          if (e.id === "build") grow((e.value ?? 50) / 100);
          if (e.id === "light")
            target.set(target.x > 0.5 ? 0.25 : 0.77, target.y > 0.5 ? 0.38 : 0.62);
        }
        if (e.type === "wheel") grow(growth + e.delta / 2050);
        if (e.type === "key") {
          if (e.key === "ArrowDown") grow(growth - 0.05);
          if (e.key === "ArrowUp") grow(growth + 0.05);
          if (e.key === "ArrowLeft") target.x = Math.max(0.05, target.x - 0.1);
          if (e.key === "ArrowRight") target.x = Math.min(0.95, target.x + 0.1);
        }
      },
      readout() {
        const pct = Math.round(growth * 100);
        return [`筑巢进度 ${pct}%`, `Comb growth ${pct}%`];
      },
      ranges: () => ({ build: Math.round(growth * 100) }),
      dispose() {
        plane.dispose();
        material.dispose();
        releaseRenderer(renderer);
      },
    };
  },
};
export default hive;
