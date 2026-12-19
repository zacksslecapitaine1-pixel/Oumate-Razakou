// Ciel, nuages et océan procéduraux partagés entre l'accueil et le monde 3D.
import * as THREE from 'three';

export const PRESETS = {
  sunset: {
    top: '#16305f', mid: '#6b6f9a', horizon: '#f2a46a', sun: '#ffb870', sunDir: [-0.55, 0.12, -0.83], sunSize: 0.00028,
    cloudLit: '#ffd2a1', cloudShade: '#6c5a7c', cloud: 0.55, stars: 0,
    fog: '#d9a07a', fogDensity: 0.0016, hemiSky: '#9aa9d6', hemiGround: '#7a5a46', hemiI: 0.9,
    sunI: 3.1, exposure: 0.95, deep: '#0a2a44', shallow: '#2f8f98', lamps: 0.25,
  },
  day: {
    top: '#2f6fd6', mid: '#78aef0', horizon: '#cfe6f7', sun: '#fff1d6', sunDir: [-0.35, 0.78, -0.52], sunSize: 0.00018,
    cloudLit: '#ffffff', cloudShade: '#9fb4d0', cloud: 0.5, stars: 0,
    fog: '#bcd8ee', fogDensity: 0.0013, hemiSky: '#bcd8ff', hemiGround: '#8d8a6a', hemiI: 1.15,
    sunI: 3.6, exposure: 0.9, deep: '#0b4a6f', shallow: '#3cc3c3', lamps: 0,
  },
  night: {
    top: '#030816', mid: '#0c1a38', horizon: '#223a63', sun: '#aab8e6', sunDir: [0.4, 0.55, -0.7], sunSize: 0.00022,
    cloudLit: '#6d7ba8', cloudShade: '#1b2540', cloud: 0.35, stars: 1,
    fog: '#0d1a34', fogDensity: 0.0019, hemiSky: '#3a4f86', hemiGround: '#141c30', hemiI: 0.55,
    sunI: 0.55, exposure: 1.05, deep: '#031022', shallow: '#0d3c58', lamps: 1,
  },
};

const NOISE = /* glsl */ `
float hash21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  float a=hash21(i), b=hash21(i+vec2(1.,0.)), c=hash21(i+vec2(0.,1.)), d=hash21(i+vec2(1.,1.));
  return mix(mix(a,b,f.x),mix(c,d,f.x),f.y); }
float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<CLOUD_OCT;i++){ v+=a*vnoise(p); p=p*2.03+vec2(17.1,9.2); a*=.5; } return v; }
`;

const SKY_FN = /* glsl */ `
uniform vec3 uSunDir; uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uSunColor;
uniform float uTime; uniform float uCloud; uniform vec3 uCloudLit; uniform vec3 uCloudShade; uniform float uStars; uniform float uSunSize;
vec3 skyColor(vec3 d){
  float y=max(d.y,0.0);
  vec3 col=mix(uHorizon,uMid,smoothstep(0.0,0.22,y));
  col=mix(col,uTop,smoothstep(0.15,0.85,y));
  float sd=max(dot(d,uSunDir),0.0);
  col+=uSunColor*(pow(sd,6.0)*0.32+pow(sd,70.0)*0.55);
  col+=uSunColor*smoothstep(1.0-uSunSize*9.0,1.0-uSunSize*2.5,sd)*5.0;
  col+=uSunColor*0.22*pow(sd,3.0)*(1.0-smoothstep(0.0,0.32,y));
  if(uStars>0.001 && d.y>0.0){
    vec2 sp=d.xz/(d.y+0.3)*70.0; vec2 id=floor(sp); float h=hash21(id);
    float s=step(0.9968,h); float tw=0.55+0.45*sin(uTime*2.0+h*40.0);
    vec2 fp=fract(sp)-0.5; s*=smoothstep(0.5,0.0,length(fp));
    col+=vec3(s*tw*2.0)*uStars*smoothstep(0.0,0.25,d.y);
  }
  if(d.y>0.012){
    vec2 cp=d.xz/(d.y+0.2)*1.7+vec2(uTime*0.010,uTime*0.004);
    float n=fbm(cp);
    float dens=smoothstep(0.50-uCloud*0.22,0.9,n);
    float n2=fbm(cp+uSunDir.xz*0.10);
    float lit=clamp((n-n2)*3.2+0.55,0.0,1.0);
    vec3 cc=mix(uCloudShade,uCloudLit,lit)+uSunColor*0.20*pow(sd,4.0);
    float fade=smoothstep(0.012,0.2,d.y);
    col=mix(col,cc,dens*fade*0.93);
  }
  return col;
}
`;

function skyUniforms(p) {
  return {
    uSunDir: { value: new THREE.Vector3(...p.sunDir).normalize() },
    uTop: { value: new THREE.Color(p.top) }, uMid: { value: new THREE.Color(p.mid) }, uHorizon: { value: new THREE.Color(p.horizon) },
    uSunColor: { value: new THREE.Color(p.sun) }, uTime: { value: 0 }, uCloud: { value: p.cloud },
    uCloudLit: { value: new THREE.Color(p.cloudLit) }, uCloudShade: { value: new THREE.Color(p.cloudShade) },
    uStars: { value: p.stars }, uSunSize: { value: p.sunSize },
    uPhoto: { value: new THREE.DataTexture(new Uint8Array([4, 10, 24, 255]), 1, 1) }, uPhotoA: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) },
    uPh1: { value: new THREE.Vector4(0.65, 0.31, 0.64, 0.33) }, uPh2: { value: new THREE.Vector4(1.25, 1.066, 0, 0) },
  };
}

export function createSky(preset = PRESETS.sunset, { lite = false } = {}) {
  const uniforms = skyUniforms(preset);
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    defines: { CLOUD_OCT: lite ? 3 : 5 },
    vertexShader: `varying vec3 vDir; void main(){ vDir=position; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position=p.xyww; }`,
    fragmentShader: `varying vec3 vDir; ${NOISE} ${SKY_FN}
      uniform sampler2D uPhoto; uniform float uPhotoA; uniform vec2 uRes; uniform vec4 uPh1; uniform vec4 uPh2;
      void main(){ vec3 c=skyColor(normalize(vDir));
        if(uPhotoA>0.002){
          vec2 sc=vec2(gl_FragCoord.x/uRes.x,1.0-gl_FragCoord.y/uRes.y); float asp=uRes.x/uRes.y;
          vec2 iu=vec2(uPh1.x+(sc.x-uPh1.z)*asp/(uPh2.x*uPh2.y),uPh1.y+(sc.y-uPh1.w)/uPh2.x);
          float inside=smoothstep(0.0,0.07,iu.x)*(1.0-smoothstep(0.9,1.0,iu.x))*smoothstep(0.0,0.07,iu.y)*(1.0-smoothstep(0.9,1.0,iu.y));
          vec3 pc=texture2D(uPhoto,vec2(iu.x,1.0-iu.y)).rgb;
          float l=dot(pc,vec3(0.299,0.587,0.114));
          vec3 duo=mix(vec3(0.003,0.010,0.034),vec3(0.50,0.62,0.86),pow(l,0.8));
          pc=mix(pc,duo,0.34)*0.95;
          float fadeL=uPh2.z<0.5 ? mix(0.05,1.0,smoothstep(0.1,0.62,sc.x)) : 1.0-smoothstep(0.5,0.92,sc.y);
          float vg=1.0-0.45*smoothstep(0.35,0.95,length((sc-0.5)*vec2(asp,1.0)));
          c=mix(c,pc*vg,inside*fadeL*uPhotoA);
        }
        gl_FragColor=vec4(c,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 20), mat);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return { mesh, uniforms };
}

export function createOcean(preset = PRESETS.sunset, skyUni, { size = 3000, seg = 160, lite = false, heightTex = null, heightRect = [0, 0, 1, 1], heightRange = [-6, 6] } = {}) {
  const u = {
    ...skyUni,
    uCam: { value: new THREE.Vector3() }, uBoxH: { value: 1e6 }, uDeep: { value: new THREE.Color(preset.deep) }, uShallow: { value: new THREE.Color(preset.shallow) },
    uFog: { value: new THREE.Color(preset.fog) }, uFogD: { value: preset.fogDensity },
    uHeight: { value: heightTex }, uHasHeight: { value: heightTex ? 1 : 0 },
    uHeightRect: { value: new THREE.Vector4(...heightRect) }, uHeightRange: { value: new THREE.Vector2(...heightRange) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, fog: false,
    defines: { CLOUD_OCT: lite ? 2 : 4 },
    vertexShader: `varying vec3 vWorld; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vWorld=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vWorld; uniform vec3 uCam; uniform vec3 uDeep; uniform vec3 uShallow; uniform vec3 uFog; uniform float uFogD; uniform float uBoxH;
      uniform sampler2D uHeight; uniform float uHasHeight; uniform vec4 uHeightRect; uniform vec2 uHeightRange;
      ${NOISE} ${SKY_FN}
      float wh(vec2 p){ float t=uTime; return vnoise(p*0.30+vec2(t*0.22,t*0.09))*1.0 + vnoise(p*0.85-vec2(t*0.28,-t*0.18))*0.5 + vnoise(p*2.4+vec2(-t*0.5,t*0.33))*0.2; }
      void main(){
        if(abs(vWorld.x)>uBoxH||abs(vWorld.z)>uBoxH) discard;
        vec3 toCam=uCam-vWorld; float dist=length(toCam); vec3 v=toCam/dist;
        float k=1.6/(1.0+dist*0.012); float e=0.1; float h0=wh(vWorld.xz), hx=wh(vWorld.xz+vec2(e,0.)), hz=wh(vWorld.xz+vec2(0.,e));
        vec3 n=normalize(vec3((h0-hx)*k,e,(h0-hz)*k));
        float F=0.02+0.98*pow(1.0-max(dot(n,v),0.0),5.0);
        vec3 r=reflect(-v,n); r.y=abs(r.y)+0.02;
        vec3 refl=skyColor(normalize(r));
        float depth=6.0; float terr=-6.0;
        if(uHasHeight>0.5){ vec2 huv=(vWorld.xz-uHeightRect.xy)/uHeightRect.zw; terr=texture2D(uHeight,huv).r*(uHeightRange.y-uHeightRange.x)+uHeightRange.x; depth=-terr; }
        float sh=smoothstep(0.0,3.2,depth);
        vec3 refr=mix(uShallow*1.15,uDeep,sh);
        vec3 col=mix(refr,refl,clamp(F*0.9+0.04,0.,1.));
        float sp=pow(max(dot(r,uSunDir),0.0),220.0)*(0.6+0.4*vnoise(vWorld.xz*3.0+uTime));
        col+=uSunColor*sp*2.2;
        float foam=0.0;
        if(uHasHeight>0.5){
          float wv=0.5+0.5*sin(depth*5.5-uTime*1.3+h0*2.0);
          float nz=vnoise(vWorld.xz*1.8+uTime*0.2);
          foam=(1.0-smoothstep(0.0,0.75+0.3*wv,depth))*smoothstep(0.30,0.8,nz*0.65+wv*0.55);
          foam+= (1.0-smoothstep(0.0,0.18,depth))*0.55;
        }
        col=mix(col,vec3(0.96,0.97,0.98)*(0.55+0.45*length(uSunColor)),clamp(foam,0.,1.));
        float alpha=uHasHeight>0.5 ? clamp(smoothstep(-0.02,0.9,depth)*(0.78+0.22*sh)+foam*0.6,0.,1.) : 1.0;
        float fogF=1.0-exp(-dist*uFogD*0.7); col=mix(col,uFog,clamp(fogF,0.,1.));
        gl_FragColor=vec4(col,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const geo = new THREE.PlaneGeometry(size, size, seg, seg); geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = -5; mesh.frustumCulled = false;
  return { mesh, uniforms: u };
}

// Interpolation de préréglages (heure du jour)
export function blendPreset(a, b, t) {
  const out = {};
  for (const k of Object.keys(a)) {
    const va = a[k], vb = b[k];
    if (typeof va === 'number') out[k] = va + (vb - va) * t;
    else if (Array.isArray(va)) out[k] = va.map((x, i) => x + (vb[i] - x) * t);
    else { out[k] = '#' + new THREE.Color(va).lerp(new THREE.Color(vb), t).getHexString(); }
  }
  return out;
}

export function applyPreset(uni, p) {
  uni.uSunDir.value.set(...p.sunDir).normalize();
  uni.uTop.value.set(p.top); uni.uMid.value.set(p.mid); uni.uHorizon.value.set(p.horizon); uni.uSunColor.value.set(p.sun);
  uni.uCloud.value = p.cloud; uni.uCloudLit.value.set(p.cloudLit); uni.uCloudShade.value.set(p.cloudShade);
  uni.uStars.value = p.stars; uni.uSunSize.value = p.sunSize;
  if (uni.uDeep) { uni.uDeep.value.set(p.deep); uni.uShallow.value.set(p.shallow); uni.uFog.value.set(p.fog); uni.uFogD.value = p.fogDensity; }
}
