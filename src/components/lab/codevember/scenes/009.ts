import type { Study } from "../types";
import { isPaused, clamp } from "../family-b";

const vertex = `#version 300 es
void main() {
  vec2 a = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(a * 2.0 - 1.0, 0., 1.);
}`;

const fragment = `#version 300 es
precision highp float;
uniform vec2 viewport;
uniform vec2 ends[4];
uniform float elapsed;
uniform float pull;
uniform int activeBlock;
uniform vec2 orbit;
out vec4 pixel;

float metal(vec3 p, int id){
  p.xy -= ends[id]; float angle = 0.26 + float(id) * 0.67;
  p.xy = mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*p.xy;
  p.yz = mat2(.93,-.37,.37,.93)*p.yz;
  vec3 d=abs(p)-vec3(.112,.109,.106);
  return length(max(d,0.))+min(max(d.x,max(d.y,d.z)),0.)-.083;
}
vec2 field(vec3 p) {
  float edge=-10., nearPin=4., block=3.;
  for(int i=0;i<4;i++){
    vec2 a=ends[i], b=ends[(i+1)%4], ab=b-a;
    float u=clamp(dot(p.xy-a,ab)/dot(ab,ab),0.,1.);
    edge=max(edge, dot(p.xy-a,normalize(vec2(-ab.y,ab.x)))+.125*sin(u*3.14159));
    nearPin=min(nearPin,length(p.xy-a));
    block=min(block,metal(p,i));
  }
  float z=.132*exp(-4.2*nearPin)+.048*sin(p.x*4.7+p.y*3.8+elapsed*.28);
  float film=max(edge-.058, abs(p.z-z)-(.023+.033*exp(-4.*nearPin)));
  return vec2(min(block,film),block-film);
}
vec3 studio(vec3 r) {
  float ceiling=smoothstep(-.1,.84,r.y);
  vec3 c=mix(vec3(.047,.029,.063),vec3(.59,.39,.45),ceiling);
  float key=exp(-pow((r.y-.42+.19*r.x)*8.,2.));
  float rim=exp(-pow((r.x+.60)*9.,2.))*.90;
  return c+vec3(.93,.80,.73)*(key+rim)+vec3(.24,.37,.6)*max(0.,-r.y);
}
vec3 world(vec3 p) {
  vec2 c=cos(orbit),s=sin(orbit);
  float yz=s.y*p.y+c.y*p.z;
  return vec3(c.x*p.x+s.x*yz,c.y*p.y-s.y*p.z,-s.x*p.x+c.x*yz);
}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*viewport)/min(viewport.x,viewport.y)*2.30;
  vec3 ray=world(vec3(0.,0.,-1.)), origin=world(vec3(uv,1.45)), p=origin; float t=0.;
  for(int i=0;i<60;i++){
    p=origin+t*ray; float d=field(p).x;
    if(d<.0013 || t>2.4)break; t+=max(.001,d*.8);
  }
  vec3 bg=vec3(.024,.028,.033)+.009*exp(-dot(uv,uv)*2.);
  if(t>2.4){pixel=vec4(bg,1);return;}
  vec2 e=vec2(.0016,0);
  vec3 n=normalize(vec3(field(p+e.xyy).x-field(p-e.xyy).x,field(p+e.yxy).x-field(p-e.yxy).x,field(p+e.yyx).x-field(p-e.yyx).x));
  vec3 reflection=studio(reflect(ray,n));
  float phase=-6.3*pull+4.0*p.x+3.0*p.y+4.9*n.x+2.5*n.y+2.1*sin(3.2*p.y+p.x+elapsed*.15);
  vec3 oil=.38+.27*cos(phase+vec3(.2,2.33,4.55));
  float band=.5+.5*sin(p.x*6.4+p.y*2.1+n.x*4.);
  vec3 film=oil*(.48+.27*n.z)+reflection*(.28+band*.38)+pow(1.-abs(n.z),2.)*.23;
  vec3 col=mix(reflection,film,smoothstep(-.013,.018,field(p).y));
  if(activeBlock>=0 && abs(metal(p,activeBlock))<.007){
    float rim=pow(1.-max(0.,dot(n,-ray)),1.4);
    col=mix(col,vec3(.94,.79,.54),.16+.38*rim);
  }
  pixel=vec4(pow(max(col,vec3(0.)),vec3(.85)),1);
}`;

const study: Study = {
  hint: [
    "拖动一块金属拉膜，拖动空白处转动视角。数字键选块，方向键转动。",
    "Pull a metal block or drag the background to orbit. Keys 1–4 select a block; arrows turn the view.",
  ],
  controls: [
    {
      kind: "range",
      id: "stretch",
      label: ["选中金属块拉伸 (%)", "Selected block stretch (%)"],
      min: 0,
      max: 100,
      step: 1,
      initial: 0,
    },
    { kind: "button", id: "tug", label: ["拉动选中块", "Tug selected block"] },
    { kind: "button", id: "select", label: ["选择下一块", "Select next block"] },
  ],
  keys: ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "1", "2", "3", "4", " ", "Enter"],
  create(canvas) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
    if (!gl) throw new Error("WebGL 2 unavailable");
    const program = gl.createProgram()!;
    const shaders = [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const;
    for (const [kind, code] of shaders) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(shader) || "Shader compilation");
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("Shader link failed");
    const size = gl.getUniformLocation(program, "viewport"),
      ends = gl.getUniformLocation(program, "ends[0]"),
      clock = gl.getUniformLocation(program, "elapsed"),
      thickness = gl.getUniformLocation(program, "pull"),
      camera = gl.getUniformLocation(program, "orbit"),
      active = gl.getUniformLocation(program, "activeBlock");
    const rest = [-0.12, 0.53, 0.68, -0.06, -0.11, -0.48, -0.65, 0.03];
    const pos = new Float32Array(rest),
      velocity = new Float32Array(8);
    let drag = -1,
      selected = 0,
      selectionVisible = false,
      pinned = -1,
      orbiting = false,
      yaw = 0,
      pitch = 0,
      offsetX = 0,
      offsetY = 0,
      w = 1,
      h = 1,
      phase = 0,
      stretch = 0;
    function pullSelected(amount: number) {
      selectionVisible = true;
      const i = selected * 2,
        len = Math.hypot(rest[i]!, rest[i + 1]!);
      pos[i] = rest[i]! + (rest[i]! / len) * 0.37 * amount;
      pos[i + 1] = rest[i + 1]! + (rest[i + 1]! / len) * 0.37 * amount;
      velocity[i] = velocity[i + 1] = 0;
    }
    function selectedStretch() {
      const i = selected * 2;
      return Math.min(
        100,
        Math.round((Math.hypot(pos[i]! - rest[i]!, pos[i + 1]! - rest[i + 1]!) / 0.37) * 100),
      );
    }
    return {
      draw(f) {
        w = f.width;
        h = f.height;
        const dt = isPaused(f) ? 0 : Math.min(0.035, f.dt);
        if (!f.reduced) phase += dt;
        for (let j = 0; j < 8; j++)
          if (j >> 1 !== drag && j >> 1 !== pinned) {
            velocity[j]! += (rest[j]! - pos[j]!) * 115 * dt;
            velocity[j]! *= Math.exp(-8.5 * dt);
            pos[j]! += velocity[j]! * dt;
          }
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.useProgram(program);
        gl.uniform2f(size, canvas.width, canvas.height);
        gl.uniform2fv(ends, pos);
        stretch = Math.max(0, ...rest.map((v, j) => Math.abs(v - pos[j]!)));
        gl.uniform1f(thickness, stretch);
        gl.uniform2f(camera, yaw, pitch);
        gl.uniform1i(active, selectionVisible ? selected : -1);
        gl.uniform1f(clock, phase);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      input(e) {
        if (e.type === "pointer") {
          const u = (((e.x - 0.5) * w) / Math.min(w, h)) * 2.3,
            v = (((0.5 - e.y) * h) / Math.min(w, h)) * 2.3;
          const cy = Math.cos(yaw),
            sy = Math.sin(yaw),
            cp = Math.cos(pitch),
            sp = Math.sin(pitch);
          const depth = (sy * u - cy * sp * v) / (cy * cp);
          const x = cy * u + sy * sp * v + depth * sy * cp,
            y = cp * v - depth * sp;
          if (e.phase === "down") {
            let nearest = 0.3;
            for (let i = 0; i < 4; i++) {
              const distance = Math.hypot(x - pos[i * 2]!, y - pos[i * 2 + 1]!);
              if (distance < nearest) {
                drag = i;
                nearest = distance;
              }
            }
            orbiting = drag < 0;
            if (drag >= 0) {
              selected = drag;
              selectionVisible = true;
              pinned = -1;
              offsetX = pos[drag * 2]! - x;
              offsetY = pos[drag * 2 + 1]! - y;
            }
          }
          if (e.pressed && drag >= 0) {
            const j = drag * 2;
            const dx = x + offsetX - rest[j]!,
              dy = y + offsetY - rest[j + 1]!;
            const ratio = Math.min(1, 0.37 / Math.max(0.001, Math.hypot(dx, dy)));
            pos[j] = rest[j]! + dx * ratio;
            pos[j + 1] = rest[j + 1]! + dy * ratio;
          } else if (e.pressed && orbiting && e.phase === "move") {
            yaw = clamp(yaw + e.dx * 2.6, -0.76, 0.76);
            pitch = clamp(pitch + e.dy * 2.3, -0.6, 0.6);
          }
          if (e.phase === "up" || e.phase === "cancel") {
            drag = -1;
            orbiting = false;
          }
        } else if (e.type === "control" && e.id === "stretch" && e.value != null) {
          pinned = e.value === 0 ? -1 : selected;
          pullSelected(e.value / 100);
        } else if (e.type === "control" && e.id === "select") {
          selected = (selected + 1) % 4;
          selectionVisible = true;
        } else if (e.type === "key" && ["1", "2", "3", "4"].includes(e.key)) {
          selected = Number(e.key) - 1;
          selectionVisible = true;
        } else if (e.type === "key" && e.key.startsWith("Arrow")) {
          if (e.key === "ArrowLeft" || e.key === "ArrowRight")
            yaw = clamp(yaw + (e.key === "ArrowLeft" ? -0.14 : 0.14), -0.76, 0.76);
          else pitch = clamp(pitch + (e.key === "ArrowUp" ? -0.12 : 0.12), -0.6, 0.6);
        } else if (e.type === "control" || e.type === "key") {
          pinned = -1;
          pullSelected(0.81);
        }
      },
      ranges: () => ({ stretch: selectedStretch() }),
      readout: () => [
        `金属块 ${selected + 1} · 拉伸 ${selectedStretch()}%`,
        `Block ${selected + 1} · stretch ${selectedStretch()}%`,
      ],
      dispose() {
        gl.deleteProgram(program);
      },
    };
  },
};
export default study;
