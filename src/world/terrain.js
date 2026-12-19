// Île : relief, plage, routes, texture du sol. Tout est calculé à partir de fonctions simples.
import * as THREE from 'three';

export const SIZE = 800;           // largeur du terrain
export const ROAD_H = 2.15;        // altitude des routes
export const PLAZA_R = 30;
export const RING_R = 140;
// La cité : un boulevard en anneau (rectangle arrondi), deux avenues, des rues secondaires, 16 îlots
export const CITY = { A: 150, B: 112, CR: 34, XS: [-75, 0, 75], ZS: [-56, 0, 56], RW: 9.6 };
export const cityOut = (x, z) => { const qx = Math.abs(x) - (CITY.A - CITY.CR), qz = Math.abs(z) - (CITY.B - CITY.CR); return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - CITY.CR; };
export const inCity = (x, z, pad = 0) => cityOut(x, z) < pad;
export const WATER = 0;

function hash(x, z) { let h = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return h - Math.floor(h); }
function vnoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz), b = hash(ix + 1, iz), c = hash(ix, iz + 1), d = hash(ix + 1, iz + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}
export function fbm(x, z, oct = 4) { let v = 0, a = 0.5, f = 1; for (let i = 0; i < oct; i++) { v += a * vnoise(x * f, z * f); f *= 2.03; a *= 0.5; } return v; }
const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const coastR = (th) => 262 + 20 * Math.sin(3 * th + 1.3) + 12 * Math.sin(5 * th + 0.4) + 6 * Math.sin(9 * th);
export const beachW = (th) => 34 + 30 * Math.max(0, Math.sin(th));

/* ---------- Routes ---------- */
function roundedRect(A, B, R, step) {
  const pts = [], push = (x, z) => pts.push(new THREE.Vector2(x, z));
  const seg = (x0, z0, x1, z1) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step)); for (let i = 0; i < n; i++) push(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n); };
  const arc = (cx, cz, a0, a1) => { const n = Math.max(6, Math.round((Math.abs(a1 - a0) * R) / step)); for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n; push(cx + Math.cos(a) * R, cz + Math.sin(a) * R); } };
  seg(-A + R, -B, A - R, -B); arc(A - R, -B + R, -Math.PI / 2, 0); seg(A, -B + R, A, B - R); arc(A - R, B - R, 0, Math.PI / 2);
  seg(A - R, B, -A + R, B); arc(-A + R, B - R, Math.PI / 2, Math.PI); seg(-A, B - R, -A, -B + R); arc(-A + R, -B + R, Math.PI, Math.PI * 1.5);
  return pts;
}
export const RING = roundedRect(CITY.A, CITY.B, CITY.CR, 4.5);
export const LOT_Z = coastR(Math.PI / 2) - beachW(Math.PI / 2) - 10;   // parking de la plage
const line = (x0, z0, x1, z1, step = 8) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / step)), o = []; for (let i = 0; i <= n; i++) o.push(new THREE.Vector2(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n)); return o; };
export const SPOKES = [   // avenues et rues (tout ce qui n'est pas l'anneau)
  line(0, -(PLAZA_R - 2), 0, -CITY.B), line(0, PLAZA_R - 2, 0, LOT_Z), line(PLAZA_R - 2, 0, CITY.A, 0), line(-(PLAZA_R - 2), 0, -CITY.A, 0),
  line(75, -CITY.B, 75, CITY.B), line(-75, -CITY.B, -75, CITY.B), line(-CITY.A, 56, CITY.A, 56), line(-CITY.A, -56, CITY.A, -56),
];
// carrefours (pour les passages piétons et les dalles d'asphalte)
export const JUNCTIONS = []; for (const x of CITY.XS) for (const z of CITY.ZS) if (x || z) JUNCTIONS.push({ x, z });
for (const z of CITY.ZS) { JUNCTIONS.push({ x: CITY.A, z }); JUNCTIONS.push({ x: -CITY.A, z }); }
for (const x of CITY.XS) { JUNCTIONS.push({ x, z: CITY.B }); JUNCTIONS.push({ x, z: -CITY.B }); }
const segs = []; // [x1,z1,x2,z2]
const addPoly = (pts, closed) => { for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; segs.push([a.x, a.y, b.x, b.y]); } };
addPoly(RING, true); SPOKES.forEach((s) => addPoly(s, false));

export function distToRoads(x, z) {
  let best = 1e9;
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i], dx = s[2] - s[0], dz = s[3] - s[1];
    const l2 = dx * dx + dz * dz; let t = l2 ? ((x - s[0]) * dx + (z - s[1]) * dz) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = s[0] + dx * t - x, pz = s[1] + dz * t - z, d = px * px + pz * pz; if (d < best) best = d;
  }
  return Math.sqrt(best);
}

/* ---------- Relief ---------- */
export function baseHeight(x, z) {
  const r = Math.hypot(x, z), th = Math.atan2(z, x);
  const e = coastR(th) - r, bw = beachW(th);
  let h;
  if (e >= 0) {
    const s = smooth(e / bw);
    h = -0.3 + (ROAD_H + 0.35) * s;
    const inl = smooth((e - bw) / 50);
    h += 0.35 * (fbm(x * 0.03, z * 0.03, 3) - 0.45) * inl * 2;
    const hill = Math.pow(fbm(x * 0.011 + 7, z * 0.011 - 3, 4), 2.2);
    h += 16 * hill * smooth((r - 168) / 50) * inl;
  } else {
    h = -0.3 + Math.max(e * 0.115, -10);
  }
  return h;
}
// zones aplanies pour que les bâtiments reposent sur un sol plat
const FLATS = [];
export function registerFlat(x, z, r) { if (FLATS.some((f) => f.x === x && f.z === z)) return; FLATS.push({ x, z, r, h: Math.min(7, Math.max(2.25, baseHeight(x, z))) }); }
export function heightAt(x, z) {
  let h = baseHeight(x, z);
  const r = Math.hypot(x, z);
  for (let i = 0; i < FLATS.length; i++) { const f = FLATS[i], d = Math.hypot(x - f.x, z - f.z); if (d < f.r * 1.9) { const w = 1 - smooth((d - f.r) / (f.r * 0.9)); h += (f.h - h) * w; } }
  { const co = cityOut(x, z); if (co < 16) h += (ROAD_H - h) * (1 - smooth(co / 16)); }
  const dRoad = distToRoads(x, z);
  const w = 1 - smooth((dRoad - 6) / 20);
  const wp = 1 - smooth((r - PLAZA_R) / 22);
  const wl = 1 - smooth((Math.hypot(x, z - LOT_Z) - 16) / 22);
  const wr = Math.max(w, wp, wl);
  if (wr > 0) h = h + (ROAD_H - h) * wr;
  return h;
}
export function surfaceAt(x, z) {
  const h = heightAt(x, z);
  if (h < -0.15) return 'water';
  const r = Math.hypot(x, z);
  if (r < PLAZA_R || Math.hypot(x, z - LOT_Z) < 15 || cityOut(x, z) < 0) return 'road';
  if (distToRoads(x, z) < 4.6) return 'road';
  if (h < 1.05) return 'sand';
  return 'grass';
}

/* ---------- Textures ---------- */
function noiseTex(size, base, amp, scale, seed = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); const id = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v = base + amp * (fbm((x / size) * scale + seed * 13, (y / size) * scale + seed * 7, 4) - 0.5) * 2 + (hash(x * 1.3, y * 0.7 + seed) - 0.5) * amp * 0.9;
    const i = (y * size + x) * 4; const b = Math.max(0, Math.min(255, v * 255)); id.data[i] = id.data[i + 1] = id.data[i + 2] = b; id.data[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/* ---------- Maillage du terrain ---------- */
export function buildTerrain({ lite = false } = {}) {
  const seg = lite ? 130 : 210;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, seg, seg); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
  const sandC = new THREE.Color('#f2d49b'), wetC = new THREE.Color('#9c8460'), grassA = new THREE.Color('#3f7a26'), grassB = new THREE.Color('#68a03a'), dryG = new THREE.Color('#aaa45e'), rock = new THREE.Color('#7a7466'), seabed = new THREE.Color('#6f8f8c'), deep = new THREE.Color('#244a63'), dirt = new THREE.Color('#8a7456');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), h = heightAt(x, z); pos.setY(i, h);
    const n = fbm(x * 0.05, z * 0.05, 3), m = fbm(x * 0.4, z * 0.4, 2);
    if (h < -0.2) { c.copy(seabed).lerp(deep, smooth((-h - 0.5) / 5)); }
    else if (h < 0.18) { c.copy(wetC).lerp(sandC, smooth((h + 0.2) / 0.38)); }
    else if (h < 1.1) { c.copy(sandC); c.lerp(dryG, smooth((h - 0.8) / 0.6) * 0.55); c.multiplyScalar(0.94 + m * 0.12); }
    else {
      c.copy(grassA).lerp(grassB, n).lerp(dryG, smooth((n - 0.55) * 4) * 0.5); c.multiplyScalar(0.9 + m * 0.2);
      if (h > 7) c.lerp(rock, smooth((h - 7) / 6) * 0.8);
    }
    if (h >= -0.2 && distToRoads(x, z) < 12) c.lerp(dirt, 0.18 * (1 - smooth((distToRoads(x, z) - 5) / 7)));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const tex = noiseTex(256, 0.95, 0.09, 6, 2); tex.repeat.set(140, 140);
  const detail = noiseTex(256, 0.5, 0.46, 9, 5); detail.colorSpace = THREE.NoColorSpace; detail.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, roughness: 0.96, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uDetail = { value: detail };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; uniform sampler2D uDetail;').replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 wp = vWp.xz;
        float n1 = texture2D(uDetail, wp * 0.0023).r, n2 = texture2D(uDetail, wp * 0.021).r, n3 = texture2D(uDetail, wp * 0.33).r, n4 = texture2D(uDetail, wp * 2.1).r;
        n1 = clamp((n1 - 0.3) * 2.5, 0.0, 1.0); n2 = clamp((n2 - 0.3) * 2.5, 0.0, 1.0); n3 = clamp((n3 - 0.3) * 2.5, 0.0, 1.0); n4 = clamp((n4 - 0.3) * 2.5, 0.0, 1.0);
        float gr = smoothstep(0.0, 0.06, vColor.g - vColor.r * 1.02);
        float dl = (0.76 + 0.5 * n1) * (0.84 + 0.32 * n2) * (0.9 + 0.2 * n3) * (0.92 + 0.16 * n4);
        diffuseColor.rgb *= dl;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.25, 1.08, 0.55), gr * smoothstep(0.5, 0.85, n1) * 0.6);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.92, 0.48), gr * smoothstep(0.55, 0.9, n2) * 0.4);
        float sandy = 1.0 - gr; diffuseColor.rgb *= 1.0 + sandy * (n3 - 0.5) * 0.18; diffuseColor.rgb *= mix(vec3(1.0), vec3(1.1, 1.0, 0.82), sandy * smoothstep(0.0, 0.1, vColor.r));
      }`);
  };
  const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true;

  // texture de hauteur pour l'écume du rivage
  const N = 256, data = new Uint8Array(N * N), lo = -10, hi = 10;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i / (N - 1) - 0.5) * SIZE, z = (j / (N - 1) - 0.5) * SIZE; const h = baseHeight(x, z) + (Math.hypot(x, z) < RING_R + 20 || Math.abs(x) < 8 ? 0 : 0);
    data[j * N + i] = Math.max(0, Math.min(255, ((h - lo) / (hi - lo)) * 255));
  }
  const ht = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.UnsignedByteType); ht.magFilter = ht.minFilter = THREE.LinearFilter; ht.wrapS = ht.wrapT = THREE.ClampToEdgeWrapping; ht.needsUpdate = true;
  return { mesh, heightTex: ht, heightRect: [-SIZE / 2, -SIZE / 2, SIZE, SIZE], heightRange: [lo, hi] };
}

/* ---------- Routes (rubans) ---------- */
function asphaltTexture(markings = true) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const R = (() => { let k = markings ? 31 : 77; return () => { k = (k * 16807) % 2147483647; return k / 2147483647; }; })();
  g.fillStyle = '#48494d'; g.fillRect(0, 0, S, S);
  for (let n = 0; n < 420; n++) { const x = R() * S, y = R() * S, rad = 6 + R() * 26, v = R() < 0.5 ? 0 : 255, a = 0.008 + R() * 0.016; for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { g.fillStyle = `rgba(${v},${v},${v},${a})`; g.beginPath(); g.arc(x + dx, y + dy, rad, 0, 6.3); g.fill(); } }
  const id = g.getImageData(0, 0, S, S), d = id.data;
  for (let i = 0; i < d.length; i += 4) { let v = (R() - 0.5) * 34; if (R() < 0.012) v += 38 + R() * 30; else if (R() < 0.01) v -= 30; d[i] += v; d[i + 1] += v; d[i + 2] += v * 0.96; }
  g.putImageData(id, 0, 0);
  g.strokeStyle = 'rgba(20,20,22,0.45)'; g.lineWidth = 1.2;
  for (let n = 0; n < 5; n++) { let x = R() * S, y = R() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (R() - 0.5) * 50; y += (R() - 0.2) * 40; g.lineTo(x, y); } g.stroke(); }
  if (markings) {
    g.fillStyle = 'rgba(236,232,220,0.92)'; g.fillRect(16, 0, 7, S); g.fillRect(489, 0, 7, S);              // bords
    g.fillStyle = 'rgba(236,196,84,0.95)'; for (let y = 0; y < S; y += 128) g.fillRect(251, y, 8, 72);        // ligne centrale
    const px = g.getImageData(0, 0, S, S), q = px.data; for (let i = 0; i < q.length; i += 4) if (R() < 0.08 && q[i] > 150) { q[i] -= 40; q[i + 1] -= 40; q[i + 2] -= 40; } g.putImageData(px, 0, 0);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}
function ribbon(pts, width, closed, tex) {
  const n = pts.length, pos = [], uv = [], idx = []; let dist = 0;
  const count = closed ? n + 1 : n;
  for (let i = 0; i < count; i++) {
    const p = pts[i % n], a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    let tx = b.x - a.x, tz = b.y - a.y; if (!closed && i === 0) { tx = pts[1].x - pts[0].x; tz = pts[1].y - pts[0].y; } if (!closed && i === n - 1) { tx = pts[n - 1].x - pts[n - 2].x; tz = pts[n - 1].y - pts[n - 2].y; }
    const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l; const nx = -tz, nz = tx;
    if (i > 0) dist += Math.hypot(p.x - pts[(i - 1) % n].x, p.y - pts[(i - 1) % n].y);
    for (const s of [-1, 1]) { const x = p.x + nx * s * width / 2, z = p.y + nz * s * width / 2; pos.push(x, heightAt(x, z) + 0.045, z); uv.push(s < 0 ? 0 : 1, dist / 8); }
    if (i < count - 1) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.84, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.receiveShadow = true; return m;
}
function stoneTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#cfc6b2'; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = 196 + Math.random() * 28; g.fillStyle = `rgb(${v},${v - 6},${v - 22})`; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(10, 10); t.anisotropy = 8; return t;
}

export function buildRoads() {
  const g = new THREE.Group(); const tex = asphaltTexture(true), plain = asphaltTexture(false); plain.repeat.set(7, 7);
  g.add(ribbon(RING, 9.6, true, tex));
  SPOKES.forEach((s) => g.add(ribbon(s, 9.6, false, tex)));
  const st = stoneTexture();
  const plaza = new THREE.Mesh(new THREE.CircleGeometry(PLAZA_R, 64), new THREE.MeshStandardMaterial({ map: st, roughness: 0.8 }));
  plaza.rotation.x = -Math.PI / 2; plaza.position.y = ROAD_H + 0.07; plaza.receiveShadow = true; g.add(plaza);
  const lot = new THREE.Mesh(new THREE.CircleGeometry(15, 40), new THREE.MeshStandardMaterial({ map: plain, roughness: 0.86 }));
  lot.rotation.x = -Math.PI / 2; lot.position.set(0, ROAD_H + 0.07, LOT_Z); lot.receiveShadow = true; g.add(lot);
  { // marquages du parking : places en épi + liseré doré
    const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const k = c.getContext('2d'); const px = S / 30;  // 30 m de diamètre
    k.translate(S / 2, S / 2); k.strokeStyle = 'rgba(240,236,224,0.92)'; k.lineWidth = px * 0.1; k.lineCap = 'butt';
    for (let i = -5; i <= 5; i++) { const x = i * 2.6 * px; k.beginPath(); k.moveTo(x, -12.6 * px); k.lineTo(x, -7.8 * px); k.stroke(); }
    k.beginPath(); k.moveTo(-14 * px, -7.8 * px); k.lineTo(14 * px, -7.8 * px); k.stroke();
    k.strokeStyle = 'rgba(212,168,62,0.9)'; k.lineWidth = px * 0.16; k.beginPath(); k.arc(0, 0, 14.2 * px, 0, 6.3); k.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
    const dec = new THREE.Mesh(new THREE.CircleGeometry(15, 40), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    dec.rotation.x = -Math.PI / 2; dec.position.set(0, ROAD_H + 0.085, LOT_Z); dec.receiveShadow = true; g.add(dec);
  }
  const ringGold = new THREE.Mesh(new THREE.RingGeometry(PLAZA_R - 1.4, PLAZA_R - 0.8, 80), new THREE.MeshStandardMaterial({ color: '#c9a24b', metalness: 0.8, roughness: 0.35 }));
  ringGold.rotation.x = -Math.PI / 2; ringGold.position.y = ROAD_H + 0.09; g.add(ringGold);
  return g;
}

// Parcours fermé le long de l'anneau pour les voitures de la circulation
export function ringLength() { let l = 0; for (let i = 0; i < RING.length; i++) l += RING[i].distanceTo(RING[(i + 1) % RING.length]); return l; }
export function ringAt(s, lane = 0) {
  const L = ringLength(); s = ((s % L) + L) % L; let acc = 0;
  for (let i = 0; i < RING.length; i++) {
    const a = RING[i], b = RING[(i + 1) % RING.length], l = a.distanceTo(b);
    if (acc + l >= s) { const t = (s - acc) / l, x = a.x + (b.x - a.x) * t, z = a.y + (b.y - a.y) * t, dx = (b.x - a.x) / l, dz = (b.y - a.y) / l; return { x: x - dz * lane, z: z + dx * lane, yaw: Math.atan2(dx, dz) }; }
    acc += l;
  }
  return { x: RING[0].x, z: RING[0].y, yaw: 0 };
}


/* ---------- Masque de l'herbe (où poussent les brins + hauteur du sol) ---------- */
export function buildGrassMask({ lite = false, avoid = [] } = {}) {
  const N = lite ? 192 : 320, lo = -2, hi = 18, data = new Uint16Array(N * N * 2), HF = THREE.DataUtils.toHalfFloat;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = -SIZE / 2 + ((i + 0.5) / N) * SIZE, z = -SIZE / 2 + ((j + 0.5) / N) * SIZE, h = heightAt(x, z); let m = 0;
    if (h > 1.12) {
      m = smooth((cityOut(x, z) - 1) / 3) * smooth((distToRoads(x, z) - 5.4) / 2.4) * smooth((Math.hypot(x, z) - PLAZA_R - 1.5) / 3) * smooth((Math.hypot(x, z - LOT_Z) - 16) / 2.5) * smooth((h - 1.12) / 0.2);
      for (let k = 0; k < avoid.length && m > 0; k++) { const a = avoid[k]; m *= smooth((Math.hypot(x - a.x, z - a.z) - a.r) / 3.5); }
    }
    const k2 = (j * N + i) * 2; data[k2] = HF(m); data[k2 + 1] = HF(Math.max(0, Math.min(1, (h - lo) / (hi - lo))));
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGFormat, THREE.HalfFloatType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.needsUpdate = true;
  return { tex, rect: [-SIZE / 2, -SIZE / 2, SIZE, SIZE], range: [lo, hi] };
}
