/* Keep the conservatory in focus while distant window light falls into soft discs.
   A linear HDR buffer preserves bright brass and glass until the final filmic pass. */
export function makeLens(T, renderer, near, far) {
  const hdr = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    depthBuffer: true,
    stencilBuffer: false,
    samples: Math.min(4, renderer.capabilities.maxSamples),
  });
  hdr.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
  const shader = new T.ShaderMaterial({
    uniforms: {
      image: { value: hdr.texture },
      depthMap: { value: hdr.depthTexture },
      pixel: { value: new T.Vector2() },
      focusDistance: { value: 10 },
      cameraRange: { value: new T.Vector2(near, far) },
      phase: { value: 0 },
    },
    vertexShader: `varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      varying vec2 vUv;uniform sampler2D image,depthMap;
      uniform vec2 pixel,cameraRange;uniform float focusDistance,phase;
      float distAt(vec2 uv){float d=texture2D(depthMap,uv).r;return cameraRange.x*cameraRange.y/(cameraRange.y-d*(cameraRange.y-cameraRange.x));}
      float grain(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){
        float d=distAt(vUv);
        float farBlur=clamp((d-focusDistance-1.3)*1.13,0.,6.4);
        float nearBlur=clamp((focusDistance-d-1.5)*.46,0.,1.);
        float blur=(.22+farBlur+nearBlur)*min(1.40,.0014/pixel.y);
        vec3 mainColor=texture2D(image,vUv).rgb;
        vec3 sum=mainColor*1.2;float weight=1.2;
        vec3 bloom=vec3(0.);
        for(int i=0;i<12;i++) {
          float fi=float(i),angle=fi*2.39996;
          vec2 dir=vec2(cos(angle),sin(angle));
          vec2 uv=vUv+dir*pixel*blur*sqrt((fi+.5)/12.);
          float z=distAt(uv);
          float w=1.-.85*step(1.5,d-z);
          sum+=texture2D(image,uv).rgb*w;weight+=w;
          if(i<6) bloom+=max(texture2D(image,vUv+dir*pixel*(3.+fi)).rgb-vec3(1.12),0.);
        }
        vec3 c=sum/weight+bloom*.024;
        float vignette=smoothstep(.16,.72,length((vUv-.5)*vec2(.96,.80)));
        c*=1.-.15*vignette;
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(grain(gl_FragCoord.xy+phase)-.5)*.010;
      }`,
    depthTest: false,
    depthWrite: false,
  });
  const scene = new T.Scene(),
    cam = new T.Camera();
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), shader);
  quad.frustumCulled = false;
  scene.add(quad);
  return {
    dispose() {
      hdr.dispose();
      quad.geometry.dispose();
      shader.dispose();
    },
    resize(width, height) {
      hdr.setSize(width, height);
      shader.uniforms.pixel.value.set(1 / width, 1 / height);
    },
    draw(world, camera, focus, time) {
      shader.uniforms.focusDistance.value = focus;
      shader.uniforms.phase.value = Math.floor(time * 24) % 29;
      renderer.setRenderTarget(hdr);
      renderer.render(world, camera);
      renderer.setRenderTarget(null);
      renderer.render(scene, cam);
    },
  };
}
