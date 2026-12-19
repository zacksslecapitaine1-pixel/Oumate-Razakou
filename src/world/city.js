// La cité : îlots pavés, carrefours, passages piétons, gratte-ciel lumineux, panneaux de quartier, plan de la ville.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CITY, ROAD_H, PLAZA_R, LOT_Z, JUNCTIONS, RING, SPOKES, distToRoads, heightAt, coastR } from './terrain.js';

const lerp = (a, b, t) => a + (b - a) * t;
const mulberry = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---------- quartiers ---------- */
export const DISTRICTS = [
  { id: 'web', fr: 'Quartier Web', en: 'Web district', color: '#e2c275', tint: '#d9cfb3', rect: [0, -112, 150, 0], c: [75, -56] },
  { id: 'apps', fr: 'Quartier Applications', en: 'Apps district', color: '#6fb3ff', tint: '#c6d0df', rect: [-150, -112, 0, 0], c: [-75, -56] },
  { id: 'campus', fr: 'Campus 3D & Savoir', en: '3D & Learning campus', color: '#52d6c4', tint: '#c3d8d6', rect: [-150, 0, 0, 56], c: [-75, 28] },
  { id: 'finance', fr: 'Quartier Finance', en: 'Finance district', color: '#4fe39a', tint: '#c7d9cb', rect: [0, 0, 150, 56], c: [75, 28] },
  { id: 'games', fr: 'Parc des jeux', en: 'Games park', color: '#ff9f5a', tint: '#8cbf6a', rect: [-150, 56, 150, 112], c: [0, 84] },
];
export const districtAt = (x, z) => DISTRICTS.find((d) => x >= d.rect[0] && x < d.rect[2] && z >= d.rect[1] && z < d.rect[3]) || null;
// les 16 îlots : intérieur libre entre les bords des rues
const HW = CITY.RW / 2;
export const BLOCKS = [];
{ const xe = [-CITY.A, ...CITY.XS, CITY.A], ze = [-CITY.B, ...CITY.ZS, CITY.B];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x0 = xe[i] + HW, x1 = xe[i + 1] - HW, z0 = ze[j] + HW, z1 = ze[j + 1] - HW; const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; BLOCKS.push({ i, j, x0, x1, z0, z1, cx, cz, w: x1 - x0, d: z1 - z0, dist: districtAt(cx, cz) }); } }

const glowMats = [];
const facadeMats = [];
const labelTexture = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

/* ---------- sols des îlots ---------- */
const floorCache = {};
function floorTextures(d, B) {
  if (floorCache[d.id]) return floorCache[d.id];
  const PX = 9, W = Math.round(B.w * PX), H = Math.round(B.d * PX), park = d.id === 'games';
  const mk = (emissive) => labelTexture(W, H, (g) => {
    const rnd = mulberry(d.id.length * 77 + 13);
    if (emissive) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); } else {
      g.fillStyle = park ? '#7fb35e' : '#d8d1c0'; g.fillRect(0, 0, W, H);
      if (park) { for (let n = 0; n < 2600; n++) { g.fillStyle = `rgba(${40 + rnd() * 50},${110 + rnd() * 70},${30 + rnd() * 30},0.22)`; g.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 5, 2 + rnd() * 3); } }
      else { for (let n = 0; n < 1200; n++) { const v = 150 + rnd() * 90; g.fillStyle = `rgba(${v},${v - 4},${v - 14},0.16)`; g.fillRect(rnd() * W, rnd() * H, 3 + rnd() * 8, 3 + rnd() * 8); } }
    }
    const sw = 3 * PX;   // trottoir de 3 m
    if (!emissive) {
      // trottoir plus clair, joints tous les 2 m
      g.fillStyle = park ? '#d9d2bd' : '#efe9da'; g.fillRect(0, 0, W, sw); g.fillRect(0, H - sw, W, sw); g.fillRect(0, 0, sw, H); g.fillRect(W - sw, 0, sw, H);
      g.strokeStyle = 'rgba(80,70,50,0.18)'; g.lineWidth = 1; for (let x = 0; x <= W; x += 2 * PX) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, sw); g.moveTo(x, H - sw); g.lineTo(x, H); g.stroke(); } for (let y = 0; y <= H; y += 2 * PX) { g.beginPath(); g.moveTo(0, y); g.lineTo(sw, y); g.moveTo(W - sw, y); g.lineTo(W, y); g.stroke(); }
      if (!park) { // dalles de la place intérieure
        g.fillStyle = d.tint; g.fillRect(sw, sw, W - 2 * sw, H - 2 * sw); g.strokeStyle = 'rgba(60,60,70,0.16)'; for (let x = sw; x < W - sw; x += 4 * PX) { g.beginPath(); g.moveTo(x, sw); g.lineTo(x, H - sw); g.stroke(); } for (let y = sw; y < H - sw; y += 4 * PX) { g.beginPath(); g.moveTo(sw, y); g.lineTo(W - sw, y); g.stroke(); }
      } else { // allées du parc
        g.strokeStyle = '#e6dcc2'; g.lineWidth = 2.2 * PX; g.lineCap = 'round'; g.beginPath(); g.moveTo(sw, H / 2); g.lineTo(W - sw, H / 2); g.stroke();
      }
    }
    g.strokeStyle = emissive ? d.color : d.color; g.globalAlpha = emissive ? 1 : 0.55; g.lineWidth = 0.22 * PX; g.strokeRect(sw - 0.1 * PX, sw - 0.1 * PX, W - 2 * sw + 0.2 * PX, H - 2 * sw + 0.2 * PX); g.globalAlpha = 1;
    if (emissive) { g.strokeStyle = d.color; g.lineWidth = 0.14 * PX; g.strokeRect(0.5, 0.5, W - 1, H - 1); }
  });
  return (floorCache[d.id] = { map: mk(false), em: mk(true) });
}

/* ---------- carrefours + passages piétons ---------- */
function junctions() {
  const g = new THREE.Group();
  const asphalt = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const k = c.getContext('2d'); k.fillStyle = '#48494d'; k.fillRect(0, 0, 128, 128); const r = mulberry(5); for (let n = 0; n < 600; n++) { const v = 60 + r() * 30; k.fillStyle = `rgb(${v},${v},${v + 2})`; k.fillRect(r() * 128, r() * 128, 2, 2); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const pm = new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.86, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const pg = []; const sg = [];
  const quad = (arr, cx, cz, w, d, y) => { const g2 = new THREE.PlaneGeometry(w, d); g2.rotateX(-Math.PI / 2); g2.translate(cx, y, cz); arr.push(g2); };
  for (const j of JUNCTIONS) {
    quad(pg, j.x, j.z, CITY.RW, CITY.RW, ROAD_H + 0.06);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (distToRoads(j.x + dx * 13, j.z + dz * 13) > 1.8) continue;
      const cx = j.x + dx * 7.0, cz = j.z + dz * 7.0;
      for (let k = -4; k <= 4; k++) { const o = k * 0.95; if (dx) quad(sg, cx, cz + o, 2.4, 0.5, ROAD_H + 0.075); else quad(sg, cx + o, cz, 0.5, 2.4, ROAD_H + 0.075); }
    }
  }
  const m1 = new THREE.Mesh(mergeGeometries(pg), pm); m1.receiveShadow = true; g.add(m1);
  const m2 = new THREE.Mesh(mergeGeometries(sg), new THREE.MeshStandardMaterial({ color: '#f1ede2', roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })); g.add(m2);
  return g;
}

/* ---------- gratte-ciel lumineux ---------- */
function windowTile(seed, lit) {
  const mk = (em) => labelTexture(64, 112, (g) => {
    const r = mulberry(seed); g.fillStyle = em ? '#000' : '#232a3a'; g.fillRect(0, 0, 64, 112);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { const on = r() < lit; g.fillStyle = em ? (on ? (r() < 0.2 ? '#9fd0ff' : '#ffd37a') : '#000') : (on ? '#e8e0c4' : '#3a5578'); g.fillRect(i * 32 + 5, j * 28 + 6, 22, 17); }
  });
  const a = mk(false), e = mk(true); a.wrapS = a.wrapT = e.wrapS = e.wrapT = THREE.RepeatWrapping; return { a, e };
}
function skyscrapers(list) {
  const group = new THREE.Group(), mats = [0, 1, 2].map((k) => { const t = windowTile(31 + k * 17, 0.42 + 0.1 * k); const m = new THREE.MeshStandardMaterial({ map: t.a, emissiveMap: t.e, emissive: '#ffffff', emissiveIntensity: 0.12, roughness: 0.35, metalness: 0.55 }); facadeMats.push(m); return m; });
  const trimM = new THREE.MeshStandardMaterial({ color: '#d9b45a', metalness: 1, roughness: 0.25, emissive: '#7a5a16', emissiveIntensity: 0.4 }); glowMats.push([trimM, 0.4]);
  const parts = [[], [], []], trims = [];
  const slab = (k, cx, cz, w, d, y0, h) => {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv; const face = [d, d, 0, 0, w, w];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; if (f === 2 || f === 3) uv.setXY(i, 0.03, 0.97); else uv.setXY(i, uv.getX(i) * (face[f] / 6.4), uv.getY(i) * (h / 15.6)); }
    g.translate(cx, y0 + h / 2, cz); parts[k].push(g);
    const t = new THREE.BoxGeometry(w + 0.5, 0.45, d + 0.5); t.translate(cx, y0 + h + 0.2, cz); trims.push(t);
  };
  list.forEach(([x, z, w, d, h], n) => {
    const k = n % 3; slab(k, x, z, w, d, 0, h * 0.62); slab(k, x, z, w * 0.78, d * 0.78, h * 0.62, h * 0.26); slab(k, x, z, w * 0.5, d * 0.5, h * 0.88, h * 0.12);
    const a = new THREE.CylinderGeometry(0.12, 0.2, h * 0.16, 6); a.translate(x, h + h * 0.08, z); trims.push(a);
  });
  parts.forEach((p, k) => { if (!p.length) return; const m = new THREE.Mesh(mergeGeometries(p), mats[k]); m.castShadow = true; group.add(m); });
  const tm = new THREE.Mesh(mergeGeometries(trims), trimM); tm.castShadow = true; group.add(tm);
  // balises rouges au sommet
  const beacon = new THREE.MeshStandardMaterial({ color: '#ff3030', emissive: '#ff2020', emissiveIntensity: 1.6 });
  const bg = list.map(([x, z, , , h]) => { const s = new THREE.SphereGeometry(0.32, 8, 6); s.translate(x, h * 1.16, z); return s; });
  const bm = new THREE.Mesh(mergeGeometries(bg), beacon); group.add(bm);
  return { group, blink: (t) => { beacon.emissiveIntensity = Math.sin(t * 2.6) > -0.2 ? 1.8 : 0.1; } };
}
const FIN_TOWERS = [   // x, z, largeur, profondeur, hauteur : toile de fond de la Bourse
  [92, 14, 13, 11, 58], [110, 12, 11, 10, 74], [128, 15, 12, 12, 50], [143, 12, 9, 9, 64],
  [46, 14, 12, 11, 54], [64, 12, 11, 10, 70],
];
// tours décoratives à l'arrière de chaque îlot (hors parc et finance, déjà garnie)
function backdropTowers() {
  const out = [], rnd = mulberry(77), H = { web: [17, 31], apps: [19, 36], campus: [14, 27] };
  for (const B of BLOCKS) {
    const id = B.dist.id; if (!H[id] || B.j === 3) continue;
    const zc = B.j === 0 ? -99 : B.j === 1 ? -16 : 14;
    for (let k = 0; k < 3; k++) {
      if (rnd() < 0.18) continue;
      const w = 9 + rnd() * 5, d = 8 + rnd() * 3, x = B.x0 + 10 + k * 22.5 + (rnd() - 0.5) * 3, h = H[id][0] + rnd() * (H[id][1] - H[id][0]);
      out.push([x, zc + (rnd() - 0.5) * 2, w, d, h]);
    }
  }
  return out;
}
export const TOWERS = FIN_TOWERS.concat(backdropTowers());

/* ---------- fontaine ---------- */
function fountain() {
  const g = new THREE.Group(), stone = new THREE.MeshStandardMaterial({ color: '#d8d1c0', roughness: 0.8 }), gold = new THREE.MeshStandardMaterial({ color: '#d9b45a', metalness: 1, roughness: 0.25 });
  const water = new THREE.MeshStandardMaterial({ color: '#4fb6d8', roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.8, emissive: '#1d7fa0', emissiveIntensity: 0.25 });
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.8, 0.9, 40), stone); rim.position.y = 0.45; rim.castShadow = true; g.add(rim);
  const w = new THREE.Mesh(new THREE.CylinderGeometry(5.0, 5.0, 0.1, 40), water); w.position.y = 0.82; g.add(w);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.7, 3.4, 16), stone); col.position.y = 1.7; col.castShadow = true; g.add(col);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 0.9, 0.6, 24), stone); bowl.position.y = 3.2; g.add(bowl);
  const jet = new THREE.Mesh(new THREE.ConeGeometry(0.35, 2.6, 12, 1, true), new THREE.MeshStandardMaterial({ color: '#d6f3ff', transparent: true, opacity: 0.55, emissive: '#6fd0f0', emissiveIntensity: 0.5, side: THREE.DoubleSide })); jet.position.y = 4.9; g.add(jet);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 10), gold); ball.position.y = 6.3; g.add(ball);
  return g;
}

/* ---------- panneaux ---------- */
function banner(text, sub, color, w = 18, h = 3.4) {
  const tex = labelTexture(1024, Math.round(1024 * h / w), (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#08162c'); gr.addColorStop(1, '#10264a'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = color; g.fillRect(0, H - 10, W, 10); g.fillRect(0, 0, W, 6);
    g.fillStyle = '#f5f1e8'; g.font = `700 ${Math.round(H * 0.42)}px "Cormorant Garamond", Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H * 0.44);
    g.fillStyle = color; g.font = `600 ${Math.round(H * 0.17)}px Inter, sans-serif`; g.fillText(sub, W / 2, H * 0.8);
  });
  const m = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.5, roughness: 0.5 }); glowMats.push([m, 0.5]);
  const bd = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); return bd;
}
function totem(d, lang) {
  const g = new THREE.Group(), navy = new THREE.MeshStandardMaterial({ color: '#0f2347', roughness: 0.5, metalness: 0.3 }), gold = new THREE.MeshStandardMaterial({ color: d.color, metalness: 0.8, roughness: 0.3, emissive: d.color, emissiveIntensity: 0.25 });
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 9, 0.5), navy); post.position.y = 4.5; post.castShadow = true; g.add(post);
  const bd = banner(lang === 'en' ? d.en : d.fr, lang === 'en' ? 'DISTRICT' : 'QUARTIER', d.color, 9, 2.6); bd.position.set(0, 8.4, 0.3); g.add(bd); const bd2 = bd.clone(); bd2.rotation.y = Math.PI; bd2.position.z = -0.3; g.add(bd2);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.3, 0.9), gold); cap.position.y = 9.85; g.add(cap); const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 0.5, 16), gold); base.position.y = 0.25; g.add(base);
  return g;
}
function gantry(text, sub, color) {
  const g = new THREE.Group(), navy = new THREE.MeshStandardMaterial({ color: '#0f2347', roughness: 0.5, metalness: 0.3 }), gold = new THREE.MeshStandardMaterial({ color, metalness: 0.8, roughness: 0.3, emissive: color, emissiveIntensity: 0.3 }); glowMats.push([gold, 0.4]);
  for (const x of [-9.2, 9.2]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.7, 10, 0.7), navy); p.position.set(x, 5, 0); p.castShadow = true; g.add(p); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(19.4, 0.8, 1.1), navy); beam.position.y = 10; g.add(beam);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(19.4, 0.18, 1.2), gold); strip.position.y = 10.5; g.add(strip);
  const bd = banner(text, sub, color, 17, 3.2); bd.position.set(0, 7.9, 0.58); g.add(bd); const b2 = bd.clone(); b2.rotation.y = Math.PI; b2.position.z = -0.58; g.add(b2);
  return g;
}
function fingerpost(lang, entries) {
  const g = new THREE.Group(), pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 7.4, 10), new THREE.MeshStandardMaterial({ color: '#1c2638', metalness: 0.6, roughness: 0.5 })); pole.position.y = 3.7; pole.castShadow = true; g.add(pole);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), new THREE.MeshStandardMaterial({ color: '#d9b45a', metalness: 1, roughness: 0.25 })); cap.position.y = 7.5; g.add(cap);
  entries.forEach((e, i) => {
    const mk = (right) => labelTexture(512, 80, (c, W, H) => {
      c.fillStyle = '#0c2142'; c.fillRect(0, 0, W, H); c.fillStyle = e.color; c.fillRect(0, 0, W, 6); c.fillRect(0, H - 6, W, 6);
      c.fillStyle = '#f5f1e8'; c.font = '700 38px Inter, sans-serif'; c.textBaseline = 'middle'; c.textAlign = right ? 'left' : 'right'; c.fillText(lang === 'en' ? e.en : e.fr, right ? 24 : W - 24, H / 2 + 2);
      c.fillStyle = e.color; c.beginPath(); if (right) { c.moveTo(W - 14, H / 2); c.lineTo(W - 56, 12); c.lineTo(W - 56, H - 12); } else { c.moveTo(14, H / 2); c.lineTo(56, 12); c.lineTo(56, H - 12); } c.fill();
    });
    const pl = new THREE.Group(), w = 3.4, h = 0.52; pl.position.y = 6.5 - i * 0.62; pl.rotation.y = -e.ang;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: mk(true), roughness: 0.6 })); f.position.set(w / 2 + 0.2, 0, 0.05); pl.add(f);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: mk(false), roughness: 0.6 })); b.rotation.y = Math.PI; b.position.set(w / 2 + 0.2, 0, -0.05); pl.add(b);
    g.add(pl);
  });
  return g;
}

/* ---------- plan de la ville (plaque + fenêtre « Plan ») ---------- */
export const MAP_RECT = { x0: -178, x1: 178, z0: -136, z1: 232 };
export function drawCityMap(g, W, H, { lang = 'fr', marks = [], player = null, car = null, labels = true } = {}) {
  const sx = W / (MAP_RECT.x1 - MAP_RECT.x0), sz = H / (MAP_RECT.z1 - MAP_RECT.z0), X = (x) => (x - MAP_RECT.x0) * sx, Z = (z) => (z - MAP_RECT.z0) * sz;
  g.fillStyle = '#1a6f8f'; g.fillRect(0, 0, W, H);
  // île
  g.fillStyle = '#e8d6a6'; g.beginPath(); for (let i = 0; i <= 120; i++) { const a = (i / 120) * Math.PI * 2, r = coastR(a) + 4; const x = X(Math.cos(a) * r), z = Z(Math.sin(a) * r); i ? g.lineTo(x, z) : g.moveTo(x, z); } g.fill();
  g.fillStyle = '#7db35a'; g.beginPath(); for (let i = 0; i <= 120; i++) { const a = (i / 120) * Math.PI * 2, r = coastR(a) - 34 - 30 * Math.max(0, Math.sin(a)); const x = X(Math.cos(a) * r), z = Z(Math.sin(a) * r); i ? g.lineTo(x, z) : g.moveTo(x, z); } g.fill();
  // îlots
  for (const b of BLOCKS) { g.fillStyle = b.dist.id === 'games' ? '#8fd069' : b.dist.tint; g.fillRect(X(b.x0), Z(b.z0), b.w * sx, b.d * sz); g.strokeStyle = b.dist.color; g.lineWidth = 2; g.strokeRect(X(b.x0), Z(b.z0), b.w * sx, b.d * sz); }
  // rues
  g.strokeStyle = '#5a606c'; g.lineWidth = CITY.RW * sx; g.lineJoin = 'round'; g.lineCap = 'butt';
  g.beginPath(); RING.forEach((p, i) => (i ? g.lineTo(X(p.x), Z(p.y)) : g.moveTo(X(p.x), Z(p.y)))); g.closePath(); g.stroke();
  for (const s of SPOKES) { g.beginPath(); s.forEach((p, i) => (i ? g.lineTo(X(p.x), Z(p.y)) : g.moveTo(X(p.x), Z(p.y)))); g.stroke(); }
  g.fillStyle = '#efe6cc'; g.beginPath(); g.arc(X(0), Z(0), PLAZA_R * sx, 0, 7); g.fill(); g.strokeStyle = '#c9a24b'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#5a606c'; g.beginPath(); g.arc(X(0), Z(LOT_Z), 15 * sx, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.font = `700 ${Math.round(W * 0.026)}px Inter, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', X(0), Z(LOT_Z));
  if (labels) for (const d of DISTRICTS) { const t = (lang === 'en' ? d.en : d.fr).toUpperCase(); g.font = `700 ${Math.round(W * 0.024)}px Inter, sans-serif`; g.lineWidth = 5; g.strokeStyle = 'rgba(8,22,44,0.85)'; g.strokeText(t, X(d.c[0]), Z(d.c[1])); g.fillStyle = d.color; g.fillText(t, X(d.c[0]), Z(d.c[1])); }
  for (const m of marks) { g.beginPath(); g.arc(X(m.x), Z(m.z), W * 0.0095, 0, 7); g.fillStyle = m.wip ? '#f2b53d' : m.special ? '#ffffff' : '#e2c275'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#0b1f3a'; g.stroke(); if (m.done) { g.beginPath(); g.arc(X(m.x), Z(m.z), W * 0.015, 0, 7); g.strokeStyle = 'rgba(226,194,117,.7)'; g.stroke(); } }
  if (car) { g.fillStyle = '#6ec6ff'; g.fillRect(X(car.x) - 6, Z(car.z) - 6, 12, 12); g.strokeStyle = '#0b1f3a'; g.lineWidth = 2; g.strokeRect(X(car.x) - 6, Z(car.z) - 6, 12, 12); }
  if (player) { g.save(); g.translate(X(player.x), Z(player.z)); g.rotate(-player.face + Math.PI); g.fillStyle = '#ff4d4d'; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.fill(); g.stroke(); g.restore(); }
}

/* ---------- arbres d'avenue ---------- */
function treeGeometry() {
  const parts = []; const col = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) { a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const tr = new THREE.CylinderGeometry(0.14, 0.2, 2.6, 6); tr.translate(0, 1.3, 0); parts.push(col(tr, '#5b4128'));
  for (const [y, r, c] of [[3.4, 1.55, '#2f7d3a'], [4.5, 1.15, '#3f9748'], [5.3, 0.7, '#58b05a']]) { const s = new THREE.IcosahedronGeometry(r, 1); s.translate(0, y, 0); parts.push(col(s, c)); }
  return mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
}

/* ---------- ensemble ---------- */
export function buildCity({ lite = false, lang = 'fr', avoidBoxes = [] } = {}) {
  const group = new THREE.Group(), colliders = [];
  // sols
  const floorEm = [], floorMats = {};
  for (const B of BLOCKS) {
    const t = floorTextures(B.dist, B);
    const m = floorMats[B.dist.id] || (floorMats[B.dist.id] = (() => { const mm = new THREE.MeshStandardMaterial({ map: t.map, emissiveMap: t.em, emissive: '#ffffff', emissiveIntensity: 0.25, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); floorEm.push(mm); return mm; })());
    const p = new THREE.Mesh(new THREE.PlaneGeometry(B.w, B.d), m); p.rotation.x = -Math.PI / 2; p.position.set(B.cx, ROAD_H + 0.03, B.cz); p.receiveShadow = true; group.add(p);
  }
  group.add(junctions());
  // gratte-ciel
  const sky = skyscrapers(TOWERS); sky.group.traverse((o) => { if (o.isMesh) o.position.y += ROAD_H; }); group.add(sky.group);
  for (const [x, z, w, d] of TOWERS) colliders.push({ t: 'b', x, z, hw: w / 2, hd: d / 2, rot: 0 });
  for (const [x, z] of [[-37.5, -32], [37.5, -31], [-26, 29]]) { const f = fountain(); f.position.set(x, ROAD_H + 0.03, z); group.add(f); colliders.push({ t: 'c', x, z, r: 5.6 }); }
  // totems de quartier, portique du parc, poteaux indicateurs
  const totems = [[DISTRICTS[0], 83, -51, -0.35], [DISTRICTS[1], -83, -51, 0.35], [DISTRICTS[2], -83, 6, 0.35], [DISTRICTS[3], 83, 6, -0.35]];
  for (const [d, x, z, ry] of totems) { const t = totem(d, lang); t.position.set(x, ROAD_H, z); t.rotation.y = ry; group.add(t); colliders.push({ t: 'c', x, z, r: 0.5 }); }
  const gt = gantry(lang === 'en' ? 'GAMES PARK' : 'PARC DES JEUX', lang === 'en' ? 'BOWLING · CHESS · BASKETBALL · PENALTY · SEE-SAW · MINI-GOLF' : 'BOWLING · ÉCHECS · BASKET · PENALTY · BASCULE · MINI-GOLF', '#ff9f5a'); gt.position.set(0, ROAD_H, 66); group.add(gt);
  for (const x of [-9.2, 9.2]) colliders.push({ t: 'c', x, z: 66, r: 0.5 });
  const gt2 = gantry(lang === 'en' ? 'OUMATE CITY' : 'CITÉ OUMATE', lang === 'en' ? 'PORTFOLIO · 16 PROJECTS' : 'PORTFOLIO · 16 PROJETS', '#e2c275'); gt2.position.set(0, ROAD_H, 129); group.add(gt2);
  for (const x of [-9.2, 9.2]) colliders.push({ t: 'c', x, z: 129, r: 0.5 });
  for (const [px, pz] of [[22, 22], [-22, 22], [-22, -22], [22, -22]]) {
    const ents = DISTRICTS.map((d) => ({ ...d, ang: Math.atan2(d.c[1] - pz, d.c[0] - px) })); ents.push({ fr: 'Plage & parking', en: 'Beach & car park', color: '#ffffff', ang: Math.atan2(LOT_Z - pz, 0 - px) });
    const fp = fingerpost(lang, ents); fp.position.set(px, ROAD_H, pz); group.add(fp); colliders.push({ t: 'c', x: px, z: pz, r: 0.3 });
  }
  // plan de la ville sur la place
  { const tex = labelTexture(1024, 1024 * (MAP_RECT.z1 - MAP_RECT.z0) / (MAP_RECT.x1 - MAP_RECT.x0), (g, W, H) => drawCityMap(g, W, H, { lang }));
    const bw = 7.4, bh = bw * (MAP_RECT.z1 - MAP_RECT.z0) / (MAP_RECT.x1 - MAP_RECT.x0), pl = new THREE.Group(); pl.position.set(0, ROAD_H, 20.5); pl.rotation.y = 0;
    const m = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#fff', emissiveIntensity: 0.18, roughness: 0.6 }); glowMats.push([m, 0.18]);
    const bd = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), m); bd.position.set(0, 1.0 + bh / 2 + 0.2, 0); pl.add(bd);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.3, bh + 0.3, 0.2), new THREE.MeshStandardMaterial({ color: '#0f2347', metalness: 0.4, roughness: 0.5 })); frame.position.set(0, 1.0 + bh / 2 + 0.2, -0.12); pl.add(frame);
    for (const x of [-bw / 2 + 0.3, bw / 2 - 0.3]) { const lg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.4, 0.2), new THREE.MeshStandardMaterial({ color: '#d9b45a', metalness: 1, roughness: 0.3 })); lg.position.set(x, 0.7, -0.12); pl.add(lg); }
    group.add(pl); colliders.push({ t: 'b', x: 0, z: 20.5, hw: bw / 2, hd: 0.5, rot: 0 }); }
  // arbres d'avenue
  const tg = treeGeometry(), trees = []; const rnd = mulberry(9);
  const nearJ = (x, z) => JUNCTIONS.some((j) => Math.hypot(j.x - x, j.z - z) < 12) || Math.hypot(x, z) < PLAZA_R + 5;
  const hitBox = (x, z) => avoidBoxes.some((b) => { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.rot), s = Math.sin(b.rot), lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.abs(lx) < b.hw + 2.5 && Math.abs(lz) < b.hd + 2.5; });
  for (const B of BLOCKS) {
    const park = B.dist.id === 'games';
    const IN = 4.4, sides = [[B.x0 + IN, B.z0 + IN, 1, 0, B.w - 2 * IN], [B.x0 + IN, B.z1 - IN, 1, 0, B.w - 2 * IN]];
    for (const [x0, z0, dx, dz, len] of sides) for (let s = 6; s < len - 3; s += park ? 11 : 9) { const x = x0 + dx * s + (rnd() - 0.5), z = z0 + dz * s; if (nearJ(x, z) || hitBox(x, z)) continue; trees.push([x, z, 0.85 + rnd() * 0.35]); }
    for (let s = 8; s < B.d - 8; s += park ? 12 : 16) for (const x of [B.x0 + IN, B.x1 - IN]) { const z = B.z0 + s + (rnd() - 0.5); if (nearJ(x, z) || hitBox(x, z)) continue; trees.push([x, z, 0.85 + rnd() * 0.35]); }
    if (park) for (let n = 0; n < 12; n++) { const x = B.x0 + 6 + rnd() * (B.w - 12), z = B.z0 + 6 + rnd() * (B.d - 12); if (hitBox(x, z) || nearJ(x, z)) continue; trees.push([x, z, 1 + rnd() * 0.4]); }
  }
  const im = new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }), trees.length); im.castShadow = !lite;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  trees.forEach(([x, z, s], i) => { e.set(0, rnd() * 6.28, 0); q.setFromEuler(e); m4.compose(new THREE.Vector3(x, ROAD_H + 0.02, z), q, new THREE.Vector3(s, s * (0.9 + rnd() * 0.3), s)); im.setMatrixAt(i, m4); colliders.push({ t: 'c', x, z, r: 0.42 }); });
  group.add(im);
  // bancs
  { const benchG = []; const bm = new THREE.BoxGeometry(2.0, 0.1, 0.5); bm.translate(0, 0.5, 0); const bb = new THREE.BoxGeometry(2.0, 0.5, 0.08); bb.translate(0, 0.85, -0.25); const l1 = new THREE.BoxGeometry(0.1, 0.5, 0.45); l1.translate(-0.85, 0.25, 0); const l2 = l1.clone(); l2.translate(1.7, 0, 0); benchG.push(bm, bb, l1, l2);
    const bg = mergeGeometries(benchG), list = []; for (const B of BLOCKS) { if (B.dist.id === 'games') continue; for (const sx of [0.3, 0.7]) { const x = B.x0 + B.w * sx, z = B.z0 + 1.7; if (!hitBox(x, z) && !nearJ(x, z)) list.push([x, z, 0]); } }
    const bi = new THREE.InstancedMesh(bg, new THREE.MeshStandardMaterial({ color: '#6b4a2b', roughness: 0.8 }), list.length); list.forEach(([x, z, r], i) => { m4.compose(new THREE.Vector3(x, ROAD_H + 0.02, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r), new THREE.Vector3(1, 1, 1)); bi.setMatrixAt(i, m4); colliders.push({ t: 'c', x, z, r: 0.9 }); }); group.add(bi); }
  return {
    group, colliders,
    setNight(n) { floorEm.forEach((m) => { m.emissiveIntensity = 0.25 + n * 1.5; }); facadeMats.forEach((m) => { m.emissiveIntensity = 0.1 + n * 1.5; }); glowMats.forEach(([m, k]) => { m.emissiveIntensity = k * (0.5 + n * 1.2); }); },
    update(t) { sky.blink(t); },
  };
}
void heightAt;
