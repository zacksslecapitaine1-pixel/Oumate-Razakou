// Rendu « cinéma » : lueurs (bloom), léger flou d'inclinaison (effet maquette), étalonnage des couleurs, vignette, grain.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uTime: { value: 0 },
    uTilt: { value: 0.35 }, uFocus: { value: 0.5 }, uBand: { value: 0.3 },
    uSat: { value: 1.14 }, uContrast: { value: 1.07 }, uVig: { value: 0.3 }, uGrain: { value: 0.028 }, uWarm: { value: 0.5 }, uCA: { value: 0.0012 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uTime, uTilt, uFocus, uBand, uSat, uContrast, uVig, uGrain, uWarm, uCA; varying vec2 vUv;
    float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    void main(){
      float aspect=uRes.x/uRes.y; vec2 px=1.0/uRes;
      float d=abs(vUv.y-uFocus); float b=smoothstep(uBand,0.62,d)*uTilt*5.0; // rayon du flou en pixels
      vec3 c;
      if(b>0.35){
        c=vec3(0.0); float tot=0.0;
        for(int i=0;i<12;i++){ float a=float(i)*2.39996; float r=sqrt((float(i)+0.5)/12.0)*b; vec2 o=vec2(cos(a),sin(a))*r*px; c+=texture2D(tDiffuse,vUv+o).rgb; tot+=1.0; }
        c/=tot;
      } else {
        vec2 dir=(vUv-0.5); float ca=uCA*dot(dir,dir)*4.0;
        c=vec3(texture2D(tDiffuse,vUv+dir*ca).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-dir*ca).b);
      }
      float l=dot(c,vec3(0.2126,0.7152,0.0722));
      c=mix(vec3(l),c,uSat);
      c=(c-0.5)*uContrast+0.5;
      vec3 shadowTint=vec3(0.95,1.0,1.07), lightTint=vec3(1.06,1.0,0.92);
      c*=mix(shadowTint,lightTint,smoothstep(0.15,0.85,l)*uWarm+(1.0-uWarm)*0.3);
      float v=smoothstep(0.95,0.28,length((vUv-0.5)*vec2(aspect,1.0)*0.95)); c*=mix(1.0,v,uVig);
      float n=hash(vUv*uRes+fract(uTime*0.37)*91.7)-0.5; c+=n*uGrain*(1.15-l);
      gl_FragColor=vec4(max(c,0.0),1.0);
    }`,
};

export function createFx(renderer, scene, camera, { lite = false } = {}) {
  let level = lite ? 0 : 2; // 2 = lueurs + effets, 1 = étalonnage seul, 0 = rendu direct
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  const pass = new RenderPass(scene, camera); composer.addPass(pass);
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.34, 0.6, 1.45); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader); composer.addPass(grade);
  const u = grade.uniforms;
  const api = {
    get level() { return level; },
    setLevel(l) { level = l; bloom.enabled = l >= 2; },
    setSize(w, h, pr) { composer.setPixelRatio(pr); composer.setSize(w, h); u.uRes.value.set(w * pr, h * pr); },
    look(o) { for (const k in o) if (u[k]) u[k].value = o[k]; },
    bloom,
    render(dt, time) {
      if (level <= 0) { renderer.render(scene, camera); return; }
      u.uTime.value = time; composer.render(dt);
    },
    dispose() { composer.dispose && composer.dispose(); rt.dispose(); },
  };
  api.setLevel(level);
  return api;
}
