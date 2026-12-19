// Palmiers, buissons, rochers, lampadaires, plage et ponton.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { heightAt, distToRoads, coastR, beachW, ROAD_H, PLAZA_R, LOT_Z, RING, SPOKES, JUNCTIONS, inCity } from './terrain.js';

export function mulberry(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }

/* ---------- Ponton ---------- */
export const PIER = { x: 0, z0: coastR(Math.PI / 2) - 28, z1: coastR(Math.PI / 2) + 46, y: 1.32, hw: 2.1 };
export function pierHeight(x, z) {
  if (Math.abs(x - PIER.x) > PIER.hw + (z > PIER.z1 - 9 ? 3 : 0) || z < PIER.z0 || z > PIER.z1 + 0.5) return -99;
  const ramp = Math.min(1, (z - PIER.z0) / 4);
  return heightAt(x, PIER.z0) * (1 - ramp) + PIER.y * ramp;
}
export const walkHeight = (x, z) => Math.max(heightAt(x, z), pierHeight(x, z));

/* ---------- Constructeur de géométrie ---------- */
class GB {
  constructor() { this.p = []; this.c = []; this.i = []; }
  v(x, y, z, col) { this.p.push(x, y, z); this.c.push(col.r, col.g, col.b); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); g.computeVertexNormals(); return g; }
}

function palmGeometry(q = 0) {
  const b = new GB(), trunkA = new THREE.Color('#7b5a3a'), trunkB = new THREE.Color('#5a4128'), g1 = new THREE.Color('#2f6b2a'), g2 = new THREE.Color('#7fb23d'), g3 = new THREE.Color('#1d4d22');
  const H = 7.6, SEG = [9, 6, 4][q], SIDES = [7, 6, 5][q], bend = 1.3; const rows = [];
  for (let s = 0; s <= SEG; s++) {
    const t = s / SEG, r = 0.30 - 0.14 * t, cx = bend * t * t, y = H * t, row = [];
    for (let k = 0; k < SIDES; k++) { const a = (k / SIDES) * Math.PI * 2; row.push(b.v(cx + Math.cos(a) * r, y, Math.sin(a) * r, s % 2 ? trunkA : trunkB)); }
    rows.push(row);
  }
  for (let s = 0; s < SEG; s++) for (let k = 0; k < SIDES; k++) { const a = rows[s][k], c = rows[s][(k + 1) % SIDES], d = rows[s + 1][k], e = rows[s + 1][(k + 1) % SIDES]; b.tri(a, c, d); b.tri(c, e, d); }
  const topX = bend, topY = H;
  const FR = [13, 10, 8][q], L = 4.6, RW = [12, 7, 4][q];
  const rach = new THREE.Color('#5b7a2a'), leafA = new THREE.Color('#1f5a26'), leafB = new THREE.Color('#6aa83a'), leafC = new THREE.Color('#9bc34a');
  for (let f = 0; f < FR; f++) {
    const phi = (f / FR) * Math.PI * 2 + (f % 2) * 0.22 + Math.sin(f * 2.3) * 0.12, dx = Math.cos(phi), dz = Math.sin(phi), px = -dz, pz = dx;
    const len = L * (0.82 + ((f * 7) % 5) * 0.075), up = 0.8 + (f % 3) * 0.35, droop = 1.7 + (f % 4) * 0.35;
    const P = (t) => ({ x: topX + dx * len * t, y: topY + up * Math.sin(t * 2.0) - droop * t * t, z: dz * len * t });
    // nervure centrale (fine)
    let prevR = null;
    for (let r = 0; r <= RW; r++) {
      const t = r / RW, p0 = P(t), w = 0.035 * (1 - t * 0.7);
      const a = b.v(p0.x + px * w, p0.y, p0.z + pz * w, rach), c = b.v(p0.x - px * w, p0.y - 0.02, p0.z - pz * w, rach);
      if (prevR) { b.tri(prevR[0], prevR[1], a); b.tri(prevR[1], c, a); }
      prevR = [a, c];
    }
    // folioles en peigne de chaque côté
    for (let r = 1; r < RW; r++) {
      const t = r / RW, p0 = P(t), t2 = Math.min(1, t + 0.04), p1 = P(t2);
      const tx = p1.x - p0.x, ty = p1.y - p0.y, tz = p1.z - p0.z, tl = Math.hypot(tx, ty, tz) || 1;
      const ll = 1.35 * Math.sin(Math.PI * Math.pow(t, 0.62)) * (0.8 + ((f + r) % 3) * 0.12) + 0.12, hw = 0.1 * (1 - t * 0.35);
      for (const sd of [-1, 1]) {
        const sx = px * sd, sz = pz * sd, fwdX = tx / tl, fwdZ = tz / tl;
        const rootL = [p0.x - fwdX * hw, p0.y - (ty / tl) * hw, p0.z - fwdZ * hw], rootR = [p0.x + fwdX * hw, p0.y + (ty / tl) * hw, p0.z + fwdZ * hw];
        const mx = p0.x + sx * ll * 0.55 + fwdX * ll * 0.22, my = p0.y - ll * 0.12 + 0.07, mz = p0.z + sz * ll * 0.55 + fwdZ * ll * 0.22;
        const tipx = p0.x + sx * ll + fwdX * ll * 0.42, tipy = p0.y - ll * (0.5 + 0.22 * t), tipz = p0.z + sz * ll + fwdZ * ll * 0.42;
        const cmid = leafA.clone().lerp(leafB, 0.35 + 0.4 * t), ctip = leafB.clone().lerp(leafC, 0.2 + 0.5 * ((f + r) % 3) / 2);
        const a1 = b.v(rootL[0], rootL[1], rootL[2], leafA), a2 = b.v(rootR[0], rootR[1], rootR[2], leafA);
        const m1 = b.v(mx - fwdX * hw * 0.8, my, mz - fwdZ * hw * 0.8, cmid), m2 = b.v(mx + fwdX * hw * 0.8, my, mz + fwdZ * hw * 0.8, cmid), tp = b.v(tipx, tipy, tipz, ctip);
        b.tri(a1, a2, m1); b.tri(a2, m2, m1); b.tri(m1, m2, tp);
      }
    }
  }
  // noix de coco
  return b.geo();
}


/* Découpe un grand ensemble d'instances en morceaux spatiaux : seuls les morceaux visibles sont dessinés,
   et les morceaux éloignés utilisent une géométrie plus simple. */
function chunkInstances({ levels, mat, mats, cell = 60, pad = 3 }) {
  // levels : [{ geo, dist, shadow }] du plus détaillé au plus simple ; dist = distance maximale d'utilisation (Infinity pour le dernier)
  const group = new THREE.Group(), cells = new Map(), pos = new THREE.Vector3();
  mats.forEach((m) => { pos.setFromMatrixPosition(m); const k = Math.floor(pos.x / cell) + ',' + Math.floor(pos.z / cell); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(m); });
  const chunks = [];
  for (const list of cells.values()) {
    const meshes = levels.map((lv) => { const im = new THREE.InstancedMesh(lv.geo, mat, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.instanceMatrix.needsUpdate = true; im.castShadow = !!lv.shadow; im.computeBoundingSphere(); im.boundingSphere.radius += pad; im.visible = false; group.add(im); return im; });
    chunks.push({ meshes, c: meshes[0].boundingSphere.center, r: meshes[0].boundingSphere.radius });
  }
  const update = (cam) => { for (const k of chunks) { const d = Math.hypot(k.c.x - cam.x, k.c.z - cam.z) - k.r; let lvl = levels.length - 1; for (let i = 0; i < levels.length; i++) if (d < levels[i].dist) { lvl = i; break; } k.meshes.forEach((m, i) => { m.visible = i === lvl; }); } };
  return { group, update, chunks };
}

export function buildNature({ lite = false, avoid = [], seed = 11 } = {}) {
  const rng = mulberry(seed); const group = new THREE.Group(); const colliders = []; const uTime = { value: 0 };
  const okSpot = (x, z, rad, minRoad = 8) => {
    if (Math.hypot(x, z) < PLAZA_R + 8 || inCity(x, z, 14)) return false;
    if (distToRoads(x, z) < minRoad) return false;
    if (Math.hypot(x, z - LOT_Z) < 18) return false;
    if (Math.abs(x) < 7 && z > PIER.z0 - 14) return false;
    for (const a of avoid) if (Math.hypot(x - a.x, z - a.z) < a.r + rad) return false;
    return true;
  };

  /* palmiers */
  const palmMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  palmMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float ph = instanceMatrix[3].x*0.13 + instanceMatrix[3].z*0.09; float hh = max(position.y-5.5,0.0);
      transformed.x += sin(uTime*1.3+ph)*hh*0.05 + sin(uTime*2.7+ph*2.0)*hh*hh*0.012; transformed.z += cos(uTime*1.1+ph)*hh*0.045;`);
  };
  // points le long des rues : [x, z, tx, tz] tous les `step` m (hors carrefours et place)
  const alongStreets = (step, fn, offset = 0) => {
    const nearJ = (x, z) => JUNCTIONS.some((j) => Math.hypot(j.x - x, j.z - z) < 12) || Math.hypot(x, z) < PLAZA_R + 4 || Math.hypot(x, z - LOT_Z) < 22;
    const walk = (poly, closed) => { let acc = offset; const n = poly.length; for (let i = 0; i < (closed ? n : n - 1); i++) { const a = poly[i], b = poly[(i + 1) % n], l = a.distanceTo(b), tx = (b.x - a.x) / l, tz = (b.y - a.y) / l; let d = step - (acc % step); if (acc % step === 0) d = 0; for (let t = d; t < l; t += step) { const x = a.x + tx * t, z = a.y + tz * t; if (!nearJ(x, z)) fn(x, z, tx, tz, poly); } acc += l; } };
    walk(RING, true); SPOKES.forEach((sp) => walk(sp, false));
  };
  const avenuePalms = [];
  alongStreets(lite ? 36 : 18, (x, z, tx, tz, poly) => { const main = poly === RING || (Math.abs(x) < 1 || Math.abs(z) < 1); if (!main) return; const side = poly === RING ? 1 : (avenuePalms.length % 2 ? 1 : -1); const lat = 7.2 * (poly === RING ? -1 : side); avenuePalms.push([x - tz * lat, z + tx * lat]); }, 9);
  const NP = (lite ? 90 : 190) + avenuePalms.length; const palmM4 = []; const palms = { setMatrixAt: (i, m) => { palmM4[i] = m.clone(); } };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  let np = 0, tries = 0;
  for (const [x, z] of avenuePalms) { const sc0 = 0.95 + rng() * 0.3; ps.set(x, heightAt(x, z) + 0.02, z); e.set((rng() - 0.5) * 0.06, rng() * 6.28, (rng() - 0.5) * 0.06); q.setFromEuler(e); sc.set(sc0, sc0, sc0); m4.compose(ps, q, sc); palms.setMatrixAt(np++, m4); colliders.push({ t: 'c', x, z, r: 0.55 }); }
  while (np < NP && tries++ < 6000) {
    const beach = rng() < 0.62; let x, z;
    if (beach) { const th = rng() * Math.PI * 2, R = coastR(th), bw = beachW(th), ee = 6 + rng() * (bw + 30); x = Math.cos(th) * (R - ee); z = Math.sin(th) * (R - ee); }
    else { const th = rng() * Math.PI * 2, r = 60 + rng() * 190; x = Math.cos(th) * r; z = Math.sin(th) * r; }
    const h = heightAt(x, z); if (h < 0.55 || h > 6 || !okSpot(x, z, 3, 9)) continue;
    const s = 0.8 + rng() * 0.55; ps.set(x, h - 0.1, z); e.set((rng() - 0.5) * 0.12, rng() * 6.28, (rng() - 0.5) * 0.12); q.setFromEuler(e); sc.set(s, s * (0.9 + rng() * 0.3), s);
    m4.compose(ps, q, sc); palms.setMatrixAt(np++, m4); colliders.push({ t: 'c', x, z, r: 0.55 });
  }
  const palmSys = chunkInstances({ levels: [{ geo: palmGeometry(0), dist: 55, shadow: !lite }, { geo: palmGeometry(1), dist: 130, shadow: false }, { geo: palmGeometry(2), dist: Infinity, shadow: false }], mat: palmMat, mats: palmM4.slice(0, np), cell: 60, pad: 4.5 });
  group.add(palmSys.group);

  /* buissons */
  const bushGeo = new THREE.IcosahedronGeometry(1, 1); const bushMat = new THREE.MeshStandardMaterial({ color: '#3e7a35', roughness: 0.95, flatShading: true });
  const NB = lite ? 70 : 170; const bushes = new THREE.InstancedMesh(bushGeo, bushMat, NB); bushes.castShadow = false; let nb = 0; tries = 0;
  const tint = new THREE.Color();
  while (nb < NB && tries++ < 5000) {
    const th = rng() * Math.PI * 2, r = 50 + rng() * 215, x = Math.cos(th) * r, z = Math.sin(th) * r, h = heightAt(x, z); if (h < 1.0 || !okSpot(x, z, 2, 6.5)) continue;
    const s = 0.7 + rng() * 1.1; ps.set(x, h + s * 0.25, z); q.setFromEuler(e.set(0, rng() * 6.28, 0)); sc.set(s * 1.3, s * 0.8, s * 1.2); m4.compose(ps, q, sc); bushes.setMatrixAt(nb, m4);
    tint.setHSL(0.27 + rng() * 0.06, 0.45, 0.22 + rng() * 0.12); bushes.setColorAt(nb, tint); nb++;
  }
  bushes.count = nb; group.add(bushes);

  /* rochers */
  const rockGeo = new THREE.DodecahedronGeometry(1, 0); const rockMat = new THREE.MeshStandardMaterial({ color: '#8a857a', roughness: 0.95, flatShading: true });
  const NR = lite ? 22 : 46; const rocks = new THREE.InstancedMesh(rockGeo, rockMat, NR); rocks.castShadow = !lite; let nr = 0; tries = 0;
  while (nr < NR && tries++ < 4000) {
    const th = rng() * Math.PI * 2, R = coastR(th), r = rng() < 0.4 ? R - 2 - rng() * 12 : 70 + rng() * 190, x = Math.cos(th) * r, z = Math.sin(th) * r, h = heightAt(x, z);
    if (h < -0.4 || !okSpot(x, z, 3, 8)) continue;
    const s = 0.6 + rng() * 1.8; ps.set(x, h + s * 0.35, z); q.setFromEuler(e.set(rng() * 3, rng() * 6, rng() * 3)); sc.set(s * 1.2, s * 0.8, s); m4.compose(ps, q, sc); rocks.setMatrixAt(nr++, m4); colliders.push({ t: 'c', x, z, r: s * 0.95 });
  }
  rocks.count = nr; group.add(rocks);

  /* lampadaires */
  const lampPositions = [];
  { let k = 0; alongStreets(lite ? 36 : 26, (x, z, tx, tz) => { const lat = (k++ % 2 ? 5.9 : -5.9); lampPositions.push({ x: x - tz * lat, z: z + tx * lat }); }, 0); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; lampPositions.push({ x: Math.cos(a) * (PLAZA_R - 4), z: Math.sin(a) * (PLAZA_R - 4) }); }
  const poleGeo = new THREE.CylinderGeometry(0.1, 0.14, 6.4, 8); poleGeo.translate(0, 3.2, 0);
  const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshStandardMaterial({ color: '#1c2638', metalness: 0.6, roughness: 0.5 }), lampPositions.length);
  const lampMat = new THREE.MeshStandardMaterial({ color: '#fff3d1', emissive: '#ffd58a', emissiveIntensity: 0.1, roughness: 0.4 });
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.34, 12, 8), lampMat, lampPositions.length);
  lampPositions.forEach((p, i) => { const h = heightAt(p.x, p.z); m4.makeTranslation(p.x, h, p.z); poles.setMatrixAt(i, m4); m4.makeTranslation(p.x, h + 6.5, p.z); heads.setMatrixAt(i, m4); colliders.push({ t: 'c', x: p.x, z: p.z, r: 0.3 }); });
  poles.castShadow = !lite; group.add(poles, heads);

  /* plage : parasols, transats, tour de sauvetage, bar */
  const beach = new THREE.Group(); const spots = [];
  const umbTex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 8; const g = c.getContext('2d'); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f5f1e8' : '#c9a24b'; g.fillRect(i * 16, 0, 16, 8); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t; })();
  spots.forEach(([dx, dz], i) => {
    const x = dx, z = LOT_Z + 24 + dz; const h = heightAt(x, z); const u = new THREE.Group(); u.position.set(x, h, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.5, 6), new THREE.MeshStandardMaterial({ color: '#d8d2c4' })); pole.position.y = 1.25;
    const top = new THREE.Mesh(new THREE.ConeGeometry(1.7, 0.7, 16, 1, true), new THREE.MeshStandardMaterial({ map: umbTex, side: THREE.DoubleSide, roughness: 0.8 })); top.position.y = 2.5; top.castShadow = !lite;
    u.add(pole, top); u.rotation.z = (i % 2 ? 1 : -1) * 0.08; beach.add(u);
    const lo = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 1.8), new THREE.MeshStandardMaterial({ color: '#f5f1e8', roughness: 0.8 })); lo.position.set(x + 1.6, h + 0.3, z + 0.6); lo.rotation.y = 0.3; lo.castShadow = !lite; beach.add(lo);
    colliders.push({ t: 'c', x, z, r: 0.5 });
  });
  { // tour de sauvetage : cabine ivoire/marine, fenêtre, auvent rayé, escalier, bouée
    const x = 22, z = LOT_Z + 46, h = heightAt(x, z); const t = new THREE.Group(); t.position.set(x, h, z);
    const M = (o) => new THREE.MeshStandardMaterial(o), sh = !lite;
    const wood = M({ color: '#c9a878', roughness: 0.8 }), ivory = M({ color: '#f1ebdc', roughness: 0.7 }), navyM = M({ color: '#17325c', roughness: 0.6 }), goldM = M({ color: '#d4a83e', roughness: 0.4, metalness: 0.6 });
    const bx = (w, hh, d, mat, px, py, pz, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), mat); m.position.set(px, py, pz); m.rotation.y = ry; m.castShadow = sh; m.receiveShadow = true; t.add(m); return m; };
    for (const [px, pz] of [[-1.15, -1.15], [1.15, -1.15], [-1.15, 1.15], [1.15, 1.15]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 3.1, 8), wood); l.position.set(px, 1.45, pz); l.castShadow = sh; t.add(l); }
    for (const sd of [-1, 1]) for (const [a, b2] of [[[-1.15, 0.5], [1.15, 2.4]], [[1.15, 0.5], [-1.15, 2.4]]]) { const dxv = b2[0] - a[0], dyv = b2[1] - a[1], len = Math.hypot(dxv, dyv); const br = new THREE.Mesh(new THREE.BoxGeometry(0.06, len, 0.05), wood); br.position.set((a[0] + b2[0]) / 2, (a[1] + b2[1]) / 2, sd * 1.15); br.rotation.z = Math.atan2(-dxv, dyv); t.add(br); }
    bx(3.0, 0.14, 3.0, wood, 0, 3.05, 0);                                  // plateforme
    bx(2.3, 1.5, 2.3, ivory, 0, 3.87, -0.1); bx(2.34, 0.28, 2.34, navyM, 0, 3.4, -0.1);   // cabine + bandeau
    const win = bx(1.5, 0.7, 0.04, M({ color: '#10243c', roughness: 0.15, metalness: 0.5 }), 0, 4.0, 1.07); void win;
    bx(1.64, 0.06, 0.1, ivory, 0, 3.64, 1.12); bx(1.64, 0.06, 0.1, ivory, 0, 4.38, 1.12);
    for (const sd of [-1, 1]) bx(0.06, 0.76, 0.1, ivory, sd * 0.82, 4.0, 1.12);
    // auvent rayé
    const aw = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.9), M({ map: (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 8; const g = c.getContext('2d'); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f4efe3' : '#d4a83e'; g.fillRect(i * 16, 0, 16, 8); } const tt = new THREE.CanvasTexture(c); tt.colorSpace = THREE.SRGBColorSpace; return tt; })(), side: THREE.DoubleSide, roughness: 0.9 }));
    aw.position.set(0, 4.5, 1.5); aw.rotation.x = -Math.PI / 2 + 0.55; aw.castShadow = sh; t.add(aw);
    // toit à deux pans
    for (const sd of [-1, 1]) { const rf = bx(1.7, 0.1, 2.9, navyM, sd * 0.78, 4.78, -0.1); rf.rotation.z = -sd * 0.34; }
    bx(0.22, 0.14, 2.9, goldM, 0, 5.1, -0.1);
    // escalier côté droit
    for (let i = 0; i < 7; i++) bx(0.9, 0.06, 0.34, wood, 2.0, 0.4 + i * 0.37, 1.05 - i * 0.28 + 0.0, 0).castShadow = false;
    for (const zz of [1.35, -0.6]) { const rp = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6), ivory); rp.position.set(2.5, 3.55, zz); t.add(rp); }
    // mât + drapeau + bouée
    const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 2.4, 6), ivory); fp.position.set(-0.9, 6.2, -1.0); t.add(fp);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.55), M({ color: '#d63a3a', side: THREE.DoubleSide, roughness: 0.8 })); flag.position.set(-0.45, 7.1, -1.0); t.add(flag);
    const buoy = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.08, 10, 24), M({ color: '#d84a3c', roughness: 0.5 })); buoy.position.set(0.7, 3.8, 1.13); t.add(buoy);
    t.rotation.y = -0.4 + 0.0; beach.add(t); colliders.push({ t: 'c', x, z, r: 2.2 });
  }
  group.add(beach);

  /* ponton */
  const pier = new THREE.Group(); const len = PIER.z1 - PIER.z0;
  const plankTex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d'); let k = 3; const R = () => { k = (k * 16807) % 2147483647; return k / 2147483647; };
    for (let i = 0; i < 8; i++) { const l = 58 + R() * 16; g.fillStyle = `hsl(${28 + R() * 6},${34 + R() * 10}%,${l}%)`; g.fillRect(0, i * 64, 128, 62); g.fillStyle = 'rgba(70,44,22,0.5)'; g.fillRect(0, i * 64 + 62, 128, 2);
      for (let n = 0; n < 7; n++) { g.strokeStyle = `rgba(90,60,30,${0.1 + R() * 0.16})`; g.lineWidth = 0.8 + R(); const y = i * 64 + 4 + R() * 54; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(40, y + (R() - 0.5) * 5, 90, y + (R() - 0.5) * 5, 128, y + (R() - 0.5) * 3); g.stroke(); }
      g.fillStyle = 'rgba(50,34,20,0.7)'; g.beginPath(); g.arc(8, i * 64 + 31, 1.6, 0, 6.3); g.arc(120, i * 64 + 31, 1.6, 0, 6.3); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; })();
  const plankMat = (rx, rz) => { const t = plankTex.clone(); t.needsUpdate = true; t.repeat.set(rx, rz); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.88 }); };
  const plank = new THREE.MeshStandardMaterial({ color: '#8b6a46', roughness: 0.9 });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(PIER.hw * 2, 0.22, len), [plank, plank, plankMat(1, len / 1.3), plank, plank, plank]); deck.position.set(PIER.x, PIER.y - 0.11, (PIER.z0 + PIER.z1) / 2); deck.receiveShadow = true; deck.castShadow = !lite; pier.add(deck);
  const endp = new THREE.Mesh(new THREE.BoxGeometry(PIER.hw * 2 + 6, 0.22, 9), [plank, plank, plankMat(1.4, 9 / 1.3), plank, plank, plank]); endp.position.set(PIER.x, PIER.y - 0.11, PIER.z1 - 4.5); endp.receiveShadow = true; pier.add(endp);
  const postGeo = new THREE.CylinderGeometry(0.16, 0.2, 5, 8); const postMat = new THREE.MeshStandardMaterial({ color: '#3d2f22', roughness: 0.95 });
  for (let z = PIER.z0 + 3; z <= PIER.z1; z += 4) for (const x of [-PIER.hw + 0.2, PIER.hw - 0.2]) { const p = new THREE.Mesh(postGeo, postMat); p.position.set(PIER.x + x, PIER.y - 2.4, z); pier.add(p); }
  const rail = new THREE.MeshStandardMaterial({ color: '#f5f1e8', roughness: 0.6 });
  for (const sx of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, len - 2), rail); r.position.set(PIER.x + sx * (PIER.hw - 0.05), PIER.y + 0.95, (PIER.z0 + PIER.z1) / 2 + 1); pier.add(r); for (let z = PIER.z0 + 3; z < PIER.z1 - 8; z += 3) { const pp = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 0.08), rail); pp.position.set(PIER.x + sx * (PIER.hw - 0.05), PIER.y + 0.5, z); pier.add(pp); } }
  const bench = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.6), plank); bench.position.set(PIER.x - 3.5, PIER.y + 0.5, PIER.z1 - 3); const bb = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 0.08), plank); bb.position.set(PIER.x - 3.5, PIER.y + 0.8, PIER.z1 - 2.7); pier.add(bench, bb);
  group.add(pier);

  /* îles lointaines (profondeur) : reliefs irréguliers, végétation et roche */
  const isl = new THREE.Group();
  const islGeo = (r, h, sd) => { const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position, col = []; const c1 = new THREE.Color('#2f5a3a'), c2 = new THREE.Color('#4f7a44'), c3 = new THREE.Color('#8a8a78'), c4 = new THREE.Color('#d9c89a');
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (y < 0) y = 0; const a = Math.atan2(z, x), n = 0.62 + 0.55 * (Math.sin(a * 3 + sd) * 0.5 + 0.5) * 0.6 + 0.35 * Math.sin(a * 7 + sd * 2) * 0.2;
      const rr = Math.hypot(x, z), ridge = 0.55 + 0.45 * Math.abs(Math.sin(x * 4.2 + sd) * Math.cos(z * 3.6 - sd));
      const yy = y * (0.55 + 0.9 * ridge) * (1 - rr * rr * 0.5); p.setXYZ(i, x * n * 1.15, yy, z * n * 1.15);
      const t = Math.min(1, yy * 1.6), c = c1.clone().lerp(c2, Math.min(1, t * 1.6)); if (t > 0.78) c.lerp(c3, (t - 0.78) * 3.5); if (yy < 0.06) c.lerp(c4, 0.8); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.deleteAttribute('normal'); g.deleteAttribute('uv'); const mg = mergeVertices(g, 1e-4); mg.computeVertexNormals(); mg.scale(r, h, r); return mg; };
  const iMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  [[-520, -300, 150, 70], [610, -120, 190, 90], [-380, 560, 120, 52], [300, 640, 170, 74], [-700, 150, 170, 80]].forEach(([x, z, r, h], i) => { const m = new THREE.Mesh(islGeo(r, h, i * 1.7), iMat); m.position.set(x, -2, z); m.rotation.y = i; isl.add(m); });
  group.add(isl);

  return { group, colliders, uTime, lampMat, lampPositions, update: (cam) => palmSys.update(cam) };
}
