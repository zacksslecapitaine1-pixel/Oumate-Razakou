// Accessoires de plage : parasols rayés, transats, planches de surf, bouées, serviettes, ballons.
// Tout est instancié (quelques appels de dessin au total) et posé sur le relief réel.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { heightAt, LOT_Z } from './terrain.js';

const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const UP = new THREE.Vector3(0, 1, 0);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const groundNormal = (x, z) => { const e = 0.6; return V(-(heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), 1, -(heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e)).normalize(); };
const seaYaw = (x, z) => { const gx = heightAt(x + 1, z) - heightAt(x - 1, z), gz = heightAt(x, z + 1) - heightAt(x, z - 1); return Math.atan2(-gx, -gz); };
// z où le sol atteint l'altitude h (en partant de l'intérieur des terres vers la mer)
const zAt = (x, h) => { for (let z = 205; z < 330; z += 0.25) if (heightAt(x, z) <= h) return z; return 260; };

function stripeTex(cols, { w = 256, h = 16, vertical = true, repeat = 1 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); const n = cols.length;
  for (let i = 0; i < n; i++) { g.fillStyle = cols[i]; if (vertical) g.fillRect((i * w) / n, 0, w / n + 1, h); else g.fillRect(0, (i * h) / n, w, h / n + 1); }
  // léger grain de toile
  const id = g.getImageData(0, 0, w, h), d = id.data; for (let i = 0; i < d.length; i += 4) { const v = (Math.random() - 0.5) * 12; d[i] += v; d[i + 1] += v; d[i + 2] += v; } g.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, 1); t.anisotropy = 8; return t;
}

function rod(a, b, w = 0.05, t = 0.034) {
  const A = V(...a), B = V(...b), len = A.distanceTo(B), g = new THREE.BoxGeometry(w, len, t);
  g.applyMatrix4(new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, B.clone().sub(A).normalize()), V(1, 1, 1)));
  return g;
}
function fabric(p0, p1, width, sag, seg = 6) {
  const A = V(...p0), B = V(...p1), pos = [], uv = [], idx = [];
  for (let j = 0; j <= seg; j++) { const v = j / seg, c = A.clone().lerp(B, v); for (let i = 0; i <= seg; i++) { const u = i / seg; pos.push(c.x + (u - 0.5) * width, c.y - sag * (1 - Math.pow(2 * u - 1, 2)), c.z); uv.push(u, v); } }
  for (let j = 0; j < seg; j++) for (let i = 0; i < seg; i++) { const a = j * (seg + 1) + i, b = a + 1, c = a + seg + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const merge = (list) => mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)), false);

export function buildProps({ lite = false, seed = 5 } = {}) {
  const rnd = mulberry(seed), group = new THREE.Group(), colliders = [], avoid = [];
  const shadow = !lite;
  const M = (o) => new THREE.MeshStandardMaterial(o);
  const wood = M({ color: '#b98f5c', roughness: 0.72 }), woodDark = M({ color: '#6b4a2b', roughness: 0.8 });
  const NAVY = '#14305a', IVORY = '#f4efe3', GOLD = '#d4a83e', CORAL = '#e0644c', TEAL = '#2f8f9d';

  /* ---------- pièces instanciées ---------- */
  const kits = [];
  const kit = (parts) => { const k = { parts, m: [] }; kits.push(k); return k; };
  const tmpM = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), s1 = V(1, 1, 1);
  const place = (k, x, z, { yaw = 0, tilt = 0, tiltDir = 0, lift = -0.015, flat = true, scale = 1 } = {}) => {
    const y = heightAt(x, z) + lift;
    q1.setFromAxisAngle(UP, yaw);
    if (flat) { q2.setFromUnitVectors(UP, groundNormal(x, z)); q1.premultiply(q2); }
    if (tilt) { q2.setFromAxisAngle(V(Math.cos(tiltDir), 0, Math.sin(tiltDir)), tilt); q1.premultiply(q2); }
    k.m.push(tmpM.compose(V(x, y, z), q1, s1.set(scale, scale, scale)).clone());
  };

  // parasol : dôme à 12 fuseaux rayés
  const umbrellaKit = (cols) => {
    const prof = []; const R = 1.62, H = 0.62;
    for (let i = 0; i <= 10; i++) { const r = (i / 10) * R; prof.push(new THREE.Vector2(r, 2.28 + H * (1 - Math.pow(r / R, 2.2)) - (r / R) * 0.12)); }
    prof.reverse(); // du bord vers le sommet
    const canopy = new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(p.x, p.y)), 36);
    const hem = new THREE.TorusGeometry(R, 0.018, 6, 36); hem.rotateX(Math.PI / 2); hem.translate(0, 2.28 - 0.12, 0);
    const pole = merge([new THREE.CylinderGeometry(0.022, 0.026, 2.7, 8).translate(0, 1.05, 0), new THREE.SphereGeometry(0.055, 10, 8).translate(0, 2.95, 0)]);
    return kit([
      { geo: canopy, mat: new THREE.MeshStandardMaterial({ map: stripeTex(cols, { w: 384, h: 8 }), roughness: 0.78, side: THREE.DoubleSide }) },
      { geo: hem, mat: M({ color: GOLD, metalness: 0.7, roughness: 0.35 }) },
      { geo: pole, mat: M({ color: '#e9e3d3', metalness: 0.3, roughness: 0.45 }) },
    ]);
  };
  const umbs = [umbrellaKit([NAVY, IVORY, NAVY, IVORY, NAVY, IVORY, NAVY, IVORY, NAVY, IVORY, NAVY, IVORY]),
    umbrellaKit([GOLD, IVORY, GOLD, IVORY, GOLD, IVORY, GOLD, IVORY, GOLD, IVORY, GOLD, IVORY]),
    umbrellaKit([CORAL, IVORY, CORAL, IVORY, CORAL, IVORY, CORAL, IVORY, CORAL, IVORY, CORAL, IVORY])];

  // transat : cadre en bois + toile + coussin
  const chairKit = (cols) => {
    const w = 0.31, frame = [];
    for (const sx of [-w, w]) {
      frame.push(rod([sx, 0.0, 0.46], [sx, 0.34, 0.30]), rod([sx, 0.0, -0.34], [sx, 0.33, -0.05]), rod([sx, 0.31, 0.42], [sx, 0.30, -0.06]), rod([sx, 0.30, -0.05], [sx, 0.93, -0.52]), rod([sx, 0.0, -0.62], [sx, 0.62, -0.32]));
    }
    frame.push(new THREE.CylinderGeometry(0.018, 0.018, w * 2, 6).rotateZ(Math.PI / 2).translate(0, 0.31, 0.44), new THREE.CylinderGeometry(0.018, 0.018, w * 2, 6).rotateZ(Math.PI / 2).translate(0, 0.94, -0.52));
    const cloth = merge([fabric([0, 0.335, 0.42], [0, 0.30, -0.06], 0.58, 0.035), fabric([0, 0.30, -0.06], [0, 0.93, -0.52], 0.58, 0.03)]);
    const pillow = new THREE.SphereGeometry(0.5, 12, 8); pillow.scale(0.2, 0.06, 0.13); pillow.rotateX(0.95); pillow.translate(0, 0.84, -0.44);
    return kit([
      { geo: merge(frame), mat: wood },
      { geo: cloth, mat: new THREE.MeshStandardMaterial({ map: stripeTex(cols, { w: 224, h: 8 }), roughness: 0.92, side: THREE.DoubleSide }) },
      { geo: pillow, mat: M({ color: '#efe6d2', roughness: 0.9 }) },
    ]);
  };
  const chairs = [chairKit([NAVY, IVORY, NAVY, IVORY, NAVY, IVORY, NAVY]), chairKit([GOLD, IVORY, GOLD, IVORY, GOLD, IVORY, GOLD]), chairKit([CORAL, IVORY, CORAL, IVORY, CORAL, IVORY, CORAL])];

  // planches de surf : forme dessinée, bois, chants arrondis
  const boardShape = () => {
    const s = new THREE.Shape(); s.moveTo(0, -1.0); s.bezierCurveTo(0.2, -1.0, 0.27, -0.45, 0.255, 0.05); s.bezierCurveTo(0.24, 0.55, 0.14, 0.88, 0, 1.08); s.bezierCurveTo(-0.14, 0.88, -0.24, 0.55, -0.255, 0.05); s.bezierCurveTo(-0.27, -0.45, -0.2, -1.0, 0, -1.0); return s;
  };
  const boardGeo = (() => { const g = new THREE.ExtrudeGeometry(boardShape(), { depth: 0.045, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.022, bevelSegments: 3, curveSegments: 24 }); g.translate(0, 1.0, -0.022); return g; })();
  const boardTex = (base, stripe, stripe2) => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d');
    g.fillStyle = base; g.fillRect(0, 0, 128, 512);
    g.fillStyle = stripe; g.fillRect(0, 300, 128, 46); g.fillStyle = stripe2; g.fillRect(0, 352, 128, 16);
    g.fillStyle = 'rgba(30,30,30,0.35)'; g.fillRect(62, 0, 4, 512);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1 / 0.58, 1 / 2.2); t.offset.set(0.5, 0.5 - 0.0); t.anisotropy = 8; return t; // l'UV des faces = (x,y) de la forme
  };
  const boards = [[IVORY, NAVY, GOLD], [NAVY, IVORY, GOLD], [GOLD, NAVY, IVORY], [CORAL, IVORY, NAVY], [TEAL, IVORY, GOLD]].map(([a, b, c]) => kit([{ geo: boardGeo, mat: new THREE.MeshPhysicalMaterial({ map: boardTex(a, b, c), roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.18 }) }]));

  const boardFlatGeo = boardGeo.clone().rotateX(-Math.PI / 2).translate(0, 0.06, 0);
  const boardsFlat = boards.map((k) => kit([{ geo: boardFlatGeo, mat: k.parts[0].mat }]));
  // bouées gonflables et ballons
  const ringGeo = new THREE.TorusGeometry(0.4, 0.15, 14, 32); ringGeo.rotateX(Math.PI / 2); ringGeo.translate(0, 0.15, 0);
  const rings = [[CORAL, IVORY], [NAVY, IVORY]].map(([a, b]) => kit([{ geo: ringGeo, mat: M({ map: stripeTex([a, b, a, b, a, b, a, b, a, b, a, b], { w: 384, h: 8 }), roughness: 0.32, metalness: 0 }) }]));
  const ballGeo = new THREE.SphereGeometry(0.21, 20, 14); ballGeo.translate(0, 0.21, 0);
  const balls = [[CORAL, IVORY, NAVY, GOLD, IVORY, TEAL], [GOLD, IVORY, CORAL, IVORY, NAVY, IVORY]].map((cols) => kit([{ geo: ballGeo, mat: M({ map: stripeTex(cols, { w: 384, h: 8 }), roughness: 0.4 }) }]));

  // serviettes
  const towelGeo = new THREE.BoxGeometry(0.82, 0.022, 1.78); towelGeo.translate(0, 0.011, 0);
  const towels = [[NAVY, IVORY], [GOLD, IVORY], [CORAL, IVORY], [TEAL, IVORY]].map(([a, b]) => kit([{ geo: towelGeo, mat: M({ map: stripeTex([a, b, a, b, a, b, a, b, a], { w: 288, h: 8 }), roughness: 1 }) }]));

  /* ---------- composition ---------- */
  const set = (x, z, o = {}) => {
    const yaw = seaYaw(x, z), px = Math.cos(yaw), pz = -Math.sin(yaw);   // axe latéral (perpendiculaire à la mer)
    const v = Math.floor(rnd() * 3);
    place(umbs[v], x, z, { yaw: rnd() * 6.28, tilt: 0.07 + rnd() * 0.07, tiltDir: rnd() * 6.28, flat: false, lift: -0.18, scale: 0.9 });
    colliders.push({ t: 'c', x, z, r: 0.32 }); avoid.push({ x, z, r: 3.4 });
    const n = o.chairs ?? 2;
    for (let i = 0; i < n; i++) {
      const side = n === 1 ? 0 : i === 0 ? -1 : 1, cx = x + px * side * 0.95 + Math.sin(yaw) * 0.35, cz = z + pz * side * 0.95 + Math.cos(yaw) * 0.35;
      place(chairs[(v + (o.mix ? i : 0)) % 3], cx, cz, { yaw: yaw + (rnd() - 0.5) * 0.18, lift: 0.0 });
      colliders.push({ t: 'c', x: cx, z: cz, r: 0.36 });
    }
    if (o.towel !== false) { const tx = x - px * 2.0 + Math.sin(yaw) * 0.6, tz = z - pz * 2.0 + Math.cos(yaw) * 0.6; place(towels[Math.floor(rnd() * 4)], tx, tz, { yaw: yaw + (rnd() - 0.5) * 0.5, lift: 0.004 }); }
    if (o.ball) { const bx = x + px * 2.3 + Math.sin(yaw) * 1.6, bz = z + pz * 2.3 + Math.cos(yaw) * 1.6; place(balls[Math.floor(rnd() * 2)], bx, bz, { yaw: rnd() * 6, lift: -0.04 }); }
    if (o.ring) { const rx = x + px * 2.6 - Math.sin(yaw) * 0.8, rz = z + pz * 2.6 - Math.cos(yaw) * 0.8; place(rings[Math.floor(rnd() * 2)], rx, rz, { yaw: rnd() * 6, lift: -0.02 }); }
  };
  const rack = (x0, dir, n) => {   // planches plantées dans le sable
    for (let i = 0; i < n; i++) {
      const x = x0 + dir * i * 0.78, z = zAt(x, 0.82) + (i % 2) * 0.25;
      place(boards[(i + (dir > 0 ? 1 : 0)) % 5], x, z, { yaw: (rnd() - 0.5) * 0.5, tilt: -(0.1 + rnd() * 0.12), tiltDir: 0, flat: false, lift: -0.34 });
      colliders.push({ t: 'c', x, z, r: 0.28 });
    }
  };
  // heros : de part et d'autre du ponton
  const rowA = lite ? [-13, 16] : [-12.5, -27, -42, 15.5, 30, 45], rowB = lite ? [-23] : [-20, -34, 37];
  rowA.forEach((x, i) => set(x + (rnd() - 0.5) * 2, zAt(x, 0.98), { mix: i % 2 === 0, ball: i % 3 === 0, ring: i % 3 === 1 }));
  rowB.forEach((x, i) => set(x + (rnd() - 0.5) * 2, zAt(x, 0.62), { chairs: i % 2 ? 1 : 2, mix: true, ball: i % 2 === 1, towel: i !== 2 }));
  rack(-9.6, -1, lite ? 3 : 5); rack(9.6, 1, lite ? 3 : 4); avoid.push({ x: -12, z: zAt(-12, 0.82), r: 3.6 }, { x: 12, z: zAt(12, 0.82), r: 3.6 });
  // quelques planches posées à plat et bouées isolées près de l'eau
  if (!lite) { for (const [x, c] of [[-16, 0], [26, 1]]) { const z = zAt(x, 0.38); place(boardsFlat[(c * 2 + 1) % 5], x, z, { yaw: seaYaw(x, z) + 0.4, lift: 0.0 }); colliders.push({ t: 'c', x, z, r: 0.5 }); avoid.push({ x, z, r: 2 }); } }

  /* ---------- construction ---------- */
  for (const k of kits) {
    if (!k.m.length) continue;
    for (const p of k.parts) {
      const im = new THREE.InstancedMesh(p.geo, p.mat, k.m.length); k.m.forEach((m, i) => im.setMatrixAt(i, m)); im.instanceMatrix.needsUpdate = true;
      im.castShadow = shadow; im.receiveShadow = true; group.add(im);
    }
  }
  return { group, colliders, avoid };
}
