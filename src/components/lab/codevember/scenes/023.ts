import type { Frame, Study } from "../types";
import { arrowKeys, brush, clamp, ellipse, paper, tau } from "./family-c";

const vertex = `
attribute vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }
`;
const fragment = `
precision highp float;
uniform vec2 viewport;
uniform vec2 angle;
uniform vec2 cursor;
uniform float heat;
uniform float clock;
float hash(vec2 p) {
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1072,.0987));
  a+=dot(a,a.yzx+27.31);
  return fract((a.x+a.y)*a.z);
}
float noise(vec2 p) {
  vec2 cell=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(cell),hash(cell+vec2(1.,0.)),f.x),mix(hash(cell+vec2(0.,1.)),hash(cell+1.),f.x),f.y);
}
float grains(vec2 p) {
  return noise(p)*.50+noise(p*2.03+5.1)*.28+noise(p*4.13-3.2)*.15+noise(p*8.2)*.07;
}
float plateGap(vec2 p) {
  vec2 id=floor(p),uv=fract(p);float nearest=5.,second=5.;
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    vec2 k=vec2(float(i),float(j)),b=id+k;
    vec2 seed=.22+.56*vec2(hash(b+3.),hash(b+67.));
    vec2 d=k+seed-uv;float v=dot(d,d);
    if(v<nearest){second=nearest;nearest=v;}else second=min(second,v);
  }
  return sqrt(second)-sqrt(nearest);
}
void main() {
  vec2 p=(2.*gl_FragCoord.xy-viewport)/min(viewport.x,viewport.y);
  float r=.77,rr=dot(p,p)/(r*r);
  vec3 bg=vec3(.020,.015,.023)+vec3(.028,.006,.004)*exp(-3.*rr);
  // A thin buoyant plume is strongest above the warm upper rim; its curls lose contrast with height.
  float above=p.y-.55;
  if (rr>.96 && above>0.) {
    float altitude=clamp(above/.9,0.,1.);
    float plume=0.;
    for(int k=0;k<3;k++){
      float j=float(k),axis=(j-1.)*.23+sin(altitude*8.+clock*.24+j)*(.044+altitude*.13);
      float density=grains(vec2(p.x*7.+j*3.,p.y*8.-clock*.50));
      float band=exp(-pow((p.x-axis)/(.055+.17*altitude),2.));
      plume+=band*smoothstep(.32,.72,density)*(1.-altitude);
    }
    bg+=vec3(.18,.14,.126)*clamp(plume,0.,1.35)*smoothstep(0.,.14,above);
  }
  if(rr>=1.) { gl_FragColor=vec4(bg,1.);return; }
  vec3 normal=vec3(p/r,sqrt(1.-rr));
  float a=angle.y;vec3 q=vec3(normal.x,normal.y*cos(a)-normal.z*sin(a),normal.y*sin(a)+normal.z*cos(a));
  a=angle.x;q=vec3(q.x*cos(a)-q.z*sin(a),q.y,q.x*sin(a)+q.z*cos(a));
  float lon=atan(q.x,q.z),lat=asin(clamp(q.y,-1.,1.));
  // Treat the longitude as periodic so that even the back of the globe has no straight texture seam.
  vec2 uv=vec2(lon/6.2831853+.5,lat/3.14159265+.5);
  float t=clock*.12;
  vec2 stone=vec2(uv.x*10.,uv.y*5.);
  float broad=grains(vec2(sin(lon)*1.9+cos(lon)*.51,lat*2.4+cos(lon)*1.1));
  stone+=vec2(broad*.72+sin(lat*5.+t)*.13,grains(stone*1.3)*.38);
  float gap=plateGap(stone);
  float granular=grains(stone*18.);
  float stripe=sin(lon*3.+t*.70)*.048+sin(lon*5.-t*.3)*.032+(broad-.5)*.25;
  vec2 point=(cursor*2.-1.)*viewport/min(viewport.x,viewport.y);point.y=-point.y;
  float warm=heat*exp(-6.0*dot(point-p,point-p));
  float width=.153+.024*sin(t+lon*2.)+.035*warm;
  float belt=width-abs(lat-stripe)+(granular-.5)*.045;
  float crack=max(.029-gap+warm*.016,belt);
  float exposed=smoothstep(-.019,.014,crack);
  float current=grains(vec2(lon*4.-t*2.,lat*39.+sin(lon*6.+t)*1.8));
  float ridges=.5+.5*sin(lat*210.+broad*52.+grains(stone*3.)*14.+t);
  vec3 lava=mix(vec3(.78,.065,.006),vec3(1.,.93,.23),smoothstep(.16,.83,current+.17*ridges));
  vec3 lightDir=normalize(vec3(-.48,.70,.72));float lit=max(0.,dot(normal,lightDir));
  float bevel=smoothstep(.01,.17,gap);
  float folds=sin(uv.y*390.+broad*68.+grains(stone*2.)*17.);
  vec3 rock=mix(vec3(.112,.069,.064),vec3(.43,.34,.30),.68*granular+.18*folds+.14*bevel)*(.35+.83*lit);
  rock+=vec3(.28,.056,.019)*exp(-max(-crack,0.)*24.);
  vec3 rgb=mix(rock,lava,exposed);
  // Small blisters rise out of the melt, acquire a dark rim and then rupture.
  for(int i=0;i<4;i++){
    float j=float(i),phase=fract(clock*.14+j*.257),slon=sin(lon-(j*1.49+.2));
    vec2 d=vec2(slon*.76,lat-stripe+(j-1.7)*.016);
    float dist=length(d),br=.032*sin(phase*3.14159);
    if(dist<br&&abs(lon-(j*1.49+.2))<1.0){float rim=dist/max(.0001,br);
      rgb=mix(rgb,mix(vec3(1.,.66,.13),vec3(.30,.049,.015),pow(rim,4.)),sin(phase*3.14159));}
  }
  rgb+=vec3(.12,.025,.01)*pow(1.-normal.z,4.)*smoothstep(-.1,.08,crack);
  gl_FragColor=vec4(mix(bg,rgb,1.-smoothstep(.978,1.,rr)),1.);
}`;

function glaze(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", {
    alpha: false,
    antialias: false,
    powerPreference: "low-power",
  });
  if (!gl) return null;
  const shader = (kind: number, src: string) => {
    const sh = gl.createShader(kind);
    if (!sh) throw new Error("Shader unavailable");
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS))
      throw new Error(gl.getShaderInfoLog(sh) ?? "Shader failed");
    return sh;
  };
  const vs = shader(gl.VERTEX_SHADER, vertex),
    fs = shader(gl.FRAGMENT_SHADER, fragment),
    program = gl.createProgram();
  if (!program) throw new Error("WebGL program unavailable");
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error("Magma program failed to link");
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.useProgram(program);
  const a = gl.getAttribLocation(program, "corner");
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const loc = (name: string) => gl.getUniformLocation(program, name);
  const uniforms = {
    viewport: loc("viewport"),
    angle: loc("angle"),
    cursor: loc("cursor"),
    heat: loc("heat"),
    clock: loc("clock"),
  };
  return {
    render(x: number, y: number, px: number, py: number, heat: number, t: number) {
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform2f(uniforms.viewport, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform2f(uniforms.angle, x, y);
      gl.uniform2f(uniforms.cursor, px, py);
      gl.uniform1f(uniforms.heat, heat);
      gl.uniform1f(uniforms.clock, t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    release() {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteBuffer(buf);
      gl.deleteProgram(program);
    },
  };
}

const study: Study = {
  hint: [
    "拖动或用方向键转动熔岩球。停留在表面或点按，让局部岩壳升温。",
    "Drag or use the arrow keys to turn the lava globe. Hover or tap to heat the crust.",
  ],
  keys: [...arrowKeys, "Enter"],
  controls: [{ kind: "button", id: "warm", label: ["局部加热", "Heat a seam"] }],
  create(canvas) {
    const renderer = glaze(canvas),
      ctx = renderer ? null : brush(canvas);
    let yaw = 0.24,
      pitch = 0.07,
      px = 0.5,
      py = 0.5,
      heat = 0,
      warm = false,
      t = 1.4;
    function fallback(f: Frame) {
      if (!ctx) return;
      const c = ctx,
        { w, h, size } = paper(c, f),
        r = size * 0.38;
      c.fillStyle = "#090609";
      c.fillRect(0, 0, w, h);
      c.save();
      c.translate(w / 2, h / 2);
      c.beginPath();
      c.arc(0, 0, r, 0, tau);
      c.clip();
      const base = c.createRadialGradient(-r * 0.4, -r * 0.55, 0, 0, 0, r);
      base.addColorStop(0, "#67524c");
      base.addColorStop(0.72, "#392b2a");
      base.addColorStop(1, "#140e14");
      c.fillStyle = base;
      c.fillRect(-r, -r, 2 * r, 2 * r);
      for (let band = -5; band <= 5; band++) {
        c.beginPath();
        for (let i = 0; i <= 100; i++) {
          const x = (i / 50 - 1) * r,
            y =
              band * r * 0.21 +
              Math.sin((x / r) * 5 + yaw + band) * r * 0.055 +
              Math.cos((x / r) * 13 - yaw + band) * r * 0.022 +
              pitch * r * 0.2;
          if (i === 0) c.moveTo(x, y);
          else c.lineTo(x, y);
        }
        c.lineWidth = band === 0 ? r * (0.13 + 0.03 * heat) : r * 0.012;
        c.strokeStyle = band === 0 ? "#ff9324" : "#b53a1d";
        c.stroke();
      }
      c.fillStyle = "rgba(255,190,50,.65)";
      ellipse(c, r * 0.32 * Math.sin(t), 0, r * 0.045, r * 0.022);
      c.restore();
    }
    return {
      input(e) {
        if (e.type === "pointer") {
          px = e.x;
          py = e.y;
          warm = e.phase !== "leave" && e.phase !== "cancel";
          if (e.pressed && e.phase === "move") {
            yaw += e.dx * 3.9;
            pitch = clamp(pitch + e.dy * 3, -1.25, 1.25);
          }
        } else if (e.type === "control" || (e.type === "key" && e.key === "Enter")) {
          warm = true;
          px = 0.5;
          py = 0.5;
          heat = 1;
        } else if (e.type === "key") {
          if (e.key === "ArrowLeft" || e.key === "ArrowRight")
            yaw += e.key === "ArrowRight" ? 0.17 : -0.17;
          else pitch = clamp(pitch + (e.key === "ArrowUp" ? -0.12 : 0.12), -1.25, 1.25);
        }
      },
      draw(f) {
        if (!f.reduced) {
          t += Math.min(f.dt, 0.055);
          yaw += f.dt * 0.07;
        }
        if (f.dt === 0) heat = warm ? 1 : 0;
        heat += ((warm ? 1 : 0) - heat) * (1 - Math.exp(-f.dt * 4));
        if (renderer) renderer.render(yaw, pitch, px, py, heat, t);
        else fallback(f);
      },
      dispose() {
        renderer?.release();
      },
    };
  },
};
export default study;
