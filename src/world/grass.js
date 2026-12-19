// Herbe en brins (plusieurs dizaines de milliers de touffes qui suivent la caméra), avec vent, et fleurs sauvages.
import * as THREE from 'three';

const HEAD = /* glsl */ `
uniform vec3 uCam; uniform float uSize, uTime; uniform sampler2D uMask; uniform vec4 uRect; uniform vec2 uRange;
attribute vec2 aOff; attribute float aSeed; attribute vec4 aBlade; attribute float aKind;
varying vec3 vGrass;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
`;

const COMMON = /* glsl */ `
vec2 o = aOff * uSize;
vec2 wxz = o + floor((uCam.xz - o) / uSize + 0.5) * uSize;
vec2 mk = texture2D(uMask, (wxz - uRect.xy) / uRect.zw).rg;
float dist = length(wxz - uCam.xz);
float fade = 1.0 - smoothstep(uSize * 0.30, uSize * 0.5, dist);
float vis = smoothstep(0.35, 0.7, mk.r) * fade;
float ground = mix(uRange.x, uRange.y, mk.g) - 0.03;
float r1 = h21(wxz * 1.7), r2 = h21(wxz * 3.1 + 7.0), pch = h21(floor(wxz / 7.0));
float wind = sin(uTime * 1.5 + wxz.x * 0.23 + wxz.y * 0.17) * 0.6 + sin(uTime * 3.1 + wxz.x * 0.9 + aSeed * 6.28) * 0.18;
`;

const GRASS_MAIN = COMMON + /* glsl */ `
float near = smoothstep(2.0, 9.0, dist);
float H = (0.26 + 0.48 * r1) * aBlade.w * vis * mix(0.35, 1.0, near);
float t = position.y;
float width = position.x * 0.03 * (1.0 - t * 0.9) * vis;
vec2 side = vec2(cos(aBlade.z), -sin(aBlade.z)), dir = vec2(sin(aBlade.z), cos(aBlade.z));
float bend = t * t * H;
float lean = 0.3 + 0.5 * aSeed;
vec3 transformed = vec3(wxz.x + aBlade.x + side.x * width + dir.x * bend * lean + wind * bend * 0.55,
                        ground + t * H,
                        wxz.y + aBlade.y + side.y * width + dir.y * bend * lean + wind * bend * 0.3);
vec3 baseC = mix(vec3(0.06, 0.16, 0.03), vec3(0.10, 0.21, 0.04), r2);
vec3 tipC = mix(vec3(0.24, 0.48, 0.09), vec3(0.50, 0.58, 0.15), pch * pch);
vGrass = mix(baseC, tipC, smoothstep(0.0, 0.8, t)) * (0.86 + 0.3 * r2);
`;

const GRASS_NEAR = COMMON + /* glsl */ `
float H = (0.07 + 0.17 * r1) * aBlade.w * vis;
float t = position.y;
float width = position.x * 0.013 * (1.0 - t * 0.95) * vis;
vec2 side = vec2(cos(aBlade.z), -sin(aBlade.z)), dir = vec2(sin(aBlade.z), cos(aBlade.z));
float bend = t * t * H;
float lean = 0.5 + 0.7 * aSeed;
vec3 transformed = vec3(wxz.x + aBlade.x + side.x * width + dir.x * bend * lean + wind * bend * 0.6,
                        ground + t * H,
                        wxz.y + aBlade.y + side.y * width + dir.y * bend * lean + wind * bend * 0.3);
vec3 baseC = mix(vec3(0.05, 0.15, 0.025), vec3(0.09, 0.20, 0.035), r2);
vec3 tipC = mix(vec3(0.20, 0.45, 0.075), vec3(0.42, 0.55, 0.13), pch * pch);
vGrass = mix(baseC, tipC, smoothstep(0.0, 0.9, t)) * (0.84 + 0.26 * r2);
`;

const FLOWER_MAIN = COMMON + /* glsl */ `
float fv = vis * step(0.70, pch) * step(0.25, r2);
float H = (0.26 + 0.22 * r1) * fv;
float t = position.y;
float bend = t * t * H;
vec2 sway = vec2(wind * 0.06, wind * 0.03) * bend * 3.0;
vec3 transformed;
vec3 col;
float pick = floor(r1 * 5.0);
vec3 petal = pick < 1.0 ? vec3(0.95, 0.94, 0.88) : pick < 2.0 ? vec3(0.96, 0.74, 0.10) : pick < 3.0 ? vec3(0.92, 0.32, 0.52) : pick < 4.0 ? vec3(0.96, 0.36, 0.20) : vec3(0.56, 0.36, 0.86);
if (aKind > 0.5) {
  float rad = (0.05 + 0.025 * r2) * fv;
  transformed = vec3(wxz.x + aBlade.x + position.x * rad + sway.x, ground + H + position.y * 0.0 + position.z * 0.0, wxz.y + aBlade.y + position.z * rad + sway.y);
  col = petal * (position.x == 0.0 && position.z == 0.0 ? 0.55 : 1.0);
  if (position.x == 0.0 && position.z == 0.0) col = vec3(0.95, 0.72, 0.1) * 0.7;
} else {
  float width = position.x * 0.008 * fv;
  transformed = vec3(wxz.x + aBlade.x + width + sway.x * t, ground + t * H, wxz.y + aBlade.y + sway.y * t);
  col = vec3(0.07, 0.18, 0.04);
}
vGrass = col;
`;

function patchMat(main, U) {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, color: 0xffffff });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', main);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGrass;').replace('#include <color_fragment>', 'diffuseColor.rgb *= vGrass;').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); vec3 nonPerturbedNormal = normal;');
  };
  return m;
}

function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }


const CELLS = 12;
// Découpe une tuile de brins (qui suit la caméra) en cellules : seules celles qui sont dans le champ de la caméra sont dessinées.
function makeCells({ P, BL, KD, idx, offA, seedA, N, Un, mat }) {
  const buckets = Array.from({ length: CELLS * CELLS }, () => []);
  for (let i = 0; i < N; i++) buckets[Math.min(CELLS - 1, Math.floor(offA[i * 2] * CELLS)) * CELLS + Math.min(CELLS - 1, Math.floor(offA[i * 2 + 1] * CELLS))].push(i);
  const cells = [];
  buckets.forEach((list, k) => {
    if (!list.length) return;
    const o = new Float32Array(list.length * 2), sd = new Float32Array(list.length); list.forEach((src, j) => { o[j * 2] = offA[src * 2]; o[j * 2 + 1] = offA[src * 2 + 1]; sd[j] = seedA[src]; });
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', P); g.setAttribute('aBlade', BL); g.setAttribute('aKind', KD); g.setIndex(idx);
    g.setAttribute('aOff', new THREE.InstancedBufferAttribute(o, 2)); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(sd, 1)); g.instanceCount = list.length;
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = false; m.userData.cell = [Math.floor(k / CELLS), k % CELLS]; cells.push(m);
  });
  const group = new THREE.Group(); cells.forEach((c) => group.add(c));
  const fr = new THREE.Frustum(), sph = new THREE.Sphere(), M = new THREE.Matrix4();
  const wrap = (c, cam, size) => c + Math.floor((cam - c) / size + 0.5) * size;
  const update = (camera) => {
    const size = Un.uSize.value, half = size / (2 * CELLS), rad = half * 1.5 + 1.6, cp = camera.position;
    M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); fr.setFromProjectionMatrix(M);
    for (const m of cells) {
      const cx = wrap(((m.userData.cell[0] + 0.5) / CELLS) * size, cp.x, size), cz = wrap(((m.userData.cell[1] + 0.5) / CELLS) * size, cp.z, size);
      const d = Math.hypot(cx - cp.x, cz - cp.z);
      if (d > size * 0.5 + rad) { m.visible = false; continue; }
      sph.center.set(cx, 2.5, cz); sph.radius = rad + 4;
      m.visible = d < rad + 2 || fr.intersectsSphere(sph);
    }
  };
  return { group, update };
}

export function buildGrass({ lite = false, mask }) {
  const group = new THREE.Group();
  const size = lite ? 42 : 62;
  const U = { uCam: { value: new THREE.Vector3() }, uSize: { value: size }, uTime: { value: 0 }, uMask: { value: mask.tex }, uRect: { value: new THREE.Vector4(...mask.rect) }, uRange: { value: new THREE.Vector2(...mask.range) } };
  const r = rng(7);

  // touffes : plusieurs brins (lames de 5 sommets ou simples triangles pour la pelouse proche)
  const makeTufts = ({ B, N, tri, size: sz, main, seed }) => {
    const rr = rng(seed), pos = [], bl = [], idx = [];
    for (let b = 0; b < B; b++) {
      const base = pos.length / 3, ox = (rr() - 0.5) * 0.46, oz = (rr() - 0.5) * 0.46, yaw = rr() * Math.PI * 2, hs = 0.72 + rr() * 0.55;
      const vs = tri ? [[-1, 0], [1, 0], [0, 1]] : [[-1, 0], [1, 0], [-0.75, 0.5], [0.75, 0.5], [0, 1]];
      for (const [sx, sy] of vs) { pos.push(sx, sy, 0); bl.push(ox, oz, yaw, hs); }
      if (tri) idx.push(base, base + 1, base + 2); else idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
    }
    const P = new THREE.Float32BufferAttribute(pos, 3), BL = new THREE.Float32BufferAttribute(bl, 4), KD = new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1);
    const offA = new Float32Array(N * 2), seedA = new Float32Array(N); for (let i = 0; i < N; i++) { offA[i * 2] = rr(); offA[i * 2 + 1] = rr(); seedA[i] = rr(); }
    const Un = { ...U, uSize: { value: sz } }, mat = patchMat(main, Un);
    return makeCells({ P, BL, KD, idx, offA, seedA, N, Un, mat });
  };
  const systems = [makeTufts({ B: lite ? 3 : 5, N: lite ? 9000 : 34000, tri: false, size, main: GRASS_MAIN, seed: 7 }), makeTufts({ B: lite ? 3 : 4, N: lite ? 9000 : 26000, tri: true, size: lite ? 16 : 22, main: GRASS_NEAR, seed: 19 })];

  // fleurs : tige + petite corolle
  if (!lite) {
    const FN = 5200, fp = [], fb = [], fk = [], fi = [];
    const stem = [[-1, 0], [1, 0], [-1, 0.5], [1, 0.5], [-1, 1], [1, 1]];
    for (const [sx, sy] of stem) { fp.push(sx, sy, 0); fb.push(0, 0, 0, 1); fk.push(0); }
    fi.push(0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4);
    const c0 = fp.length / 3; fp.push(0, 1, 0); fb.push(0, 0, 0, 1); fk.push(1);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; fp.push(Math.cos(a), 1, Math.sin(a)); fb.push(0, 0, 0, 1); fk.push(1); }
    for (let k = 0; k < 8; k++) fi.push(c0, c0 + 1 + k, c0 + 1 + ((k + 1) % 8));
    const fo = new Float32Array(FN * 2), fs = new Float32Array(FN); for (let i = 0; i < FN; i++) { fo[i * 2] = r(); fo[i * 2 + 1] = r(); fs[i] = r(); }
    systems.push(makeCells({ P: new THREE.Float32BufferAttribute(fp, 3), BL: new THREE.Float32BufferAttribute(fb, 4), KD: new THREE.Float32BufferAttribute(fk, 1), idx: fi, offA: fo, seedA: fs, N: FN, Un: U, mat: patchMat(FLOWER_MAIN, U) }));
  }
  systems.forEach((sy) => group.add(sy.group));
  return { group, update(time, camera) { U.uTime.value = time; U.uCam.value.copy(camera.position); for (const sy of systems) sy.update(camera); } };
}
