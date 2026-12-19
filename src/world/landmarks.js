// Les bâtiments : un par projet, plus la tour centrale, la bourse et le kiosque de contact.
import * as THREE from 'three';
import { PROJECTS } from '../data.js';
import { ROAD_H } from './terrain.js';
import { createProceduralCar as createCar } from './car.js';
import { mergeStatic } from './merge.js';

// Emplacements dans la cité (données pures). `front` = z de la façade ; yaw 0 → façade vers +z, yaw π → façade vers -z.
const HD = { spa: 6.5, salon: 4.5, kanban: 5, hotel: 5.5, hotel2: 6.5, nic: 6, gpu: 6, studio: 5.5, school: 6, bits: 5.5, monolith: 5.5, church: 9, agora: 7.4, shop: 4.5, db: 5, drive: 5, bourse: 6, contact: 3.6 };
const R0 = { front: -69.5, yaw: 0 }, R1 = { front: -42.4, yaw: Math.PI }, R2 = { front: 44.4, yaw: 0 };
const put = (id, kind, x, row, extra = {}) => { const hd = HD[kind]; return { id, x, z: row.yaw === 0 ? row.front - hd : row.front + hd, yaw: row.yaw, ...extra }; };
export const SLOTS = [
  // Quartier Web (nord-est)
  put('hotel-majeste', 'hotel', 22, R0), put('marguo-city', 'hotel2', 55, R0), put('maison-bahnel', 'spa', 95, R0), put('ceec', 'church', 128, R0),
  put('dev.zak', 'monolith', 55, R1), put('elc-site', 'school', 95, R1), put('klb-studio', 'studio', 130, R1),
  // Quartier Applications (nord-ouest)
  put('kantara', 'kanban', -125, R0), put('bahnel-beauty', 'salon', -93, R0), put('petition', 'agora', -55, R0), put('base-de-donne', 'db', -22, R0),
  put('tableau-de-bord-auto-ecole-', 'drive', -125, R1), put('boutique-', 'shop', -93, R1),
  // Campus 3D & Savoir (sud-ouest)
  put('carte-reseau-3d', 'nic', -125, R2), put('carte-graphique', 'gpu', -93, R2), put('mesure-de--l-informatique-', 'bits', -55, R2),
  // Finance (sud-est) + place centrale
  put('bourse', 'bourse', 38, R2, { special: true }), put('contact', 'contact', 112, R2, { special: true }),
  { id: 'tower', x: 0, z: 0, yaw: 0, special: true },
];

/* ---------- Outils ---------- */
const MAT = {};
const std = (key, o) => (MAT[key] ||= new THREE.MeshStandardMaterial(o));
const ivory = () => std('ivory', { color: '#efe9dc', roughness: 0.85 });
const stone = () => std('stone', { color: '#c9c0ac', roughness: 0.9 });
const navy = () => std('navy', { color: '#12294a', roughness: 0.6, metalness: 0.15 });
const gold = () => std('gold', { color: '#d4a93e', metalness: 1, roughness: 0.28 });
const dark = () => std('dark', { color: '#15171c', roughness: 0.5, metalness: 0.3 });
const white = () => std('white', { color: '#f6f4ef', roughness: 0.7 });
const brick = () => std('brick', { color: '#b9735a', roughness: 0.95 });
const slate = () => std('slate', { color: '#37404f', roughness: 0.8 });
const glassM = () => std('glass', { color: '#7fb0d8', roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.55, emissive: '#000000' });

function box(w, h, d, mat, x = 0, y = 0, z = 0, parent) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = true; parent && parent.add(m); return m; }
function cyl(rt, rb, h, mat, x = 0, y = 0, z = 0, parent, seg = 24) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = true; parent && parent.add(m); return m; }
function prism(w, h, d, mat, x, y, z, parent) { // toit à deux pentes
  const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); const m = new THREE.Mesh(g, mat); m.position.set(x, y, z); m.castShadow = true; parent && parent.add(m); return m;
}

const winTexCache = {};
function windowTex(cols, rows, lit = 0.35, seed = 1) {
  const key = `${cols}x${rows}x${lit}x${seed}`; if (winTexCache[key]) return winTexCache[key];
  const W = 32 * cols, H = 40 * rows; const a = document.createElement('canvas'), b = document.createElement('canvas'); a.width = b.width = W; a.height = b.height = H;
  const ga = a.getContext('2d'), gb = b.getContext('2d'); ga.fillStyle = '#e9e2d2'; ga.fillRect(0, 0, W, H); gb.fillStyle = '#000'; gb.fillRect(0, 0, W, H);
  let s = seed * 9301;
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    s = (s * 16807) % 2147483647; const on = (s % 100) / 100 < lit;
    ga.fillStyle = on ? '#f6d68c' : '#27425f'; ga.fillRect(i * 32 + 6, j * 40 + 8, 20, 26); ga.fillStyle = '#c9c0ac'; ga.fillRect(i * 32 + 15, j * 40 + 8, 2, 26);
    gb.fillStyle = on ? '#ffcf70' : '#0d1b2b'; gb.fillRect(i * 32 + 6, j * 40 + 8, 20, 26);
  }
  const m = new THREE.CanvasTexture(a), e = new THREE.CanvasTexture(b); m.colorSpace = e.colorSpace = THREE.SRGBColorSpace; m.anisotropy = 4;
  return (winTexCache[key] = { m, e });
}
const facades = []; // pour la nuit
function facade(w, h, cols, rows, x, y, z, parent, seed = 1, lit = 0.3) {
  const t = windowTex(cols, rows, lit, seed);
  const mat = new THREE.MeshStandardMaterial({ map: t.m, emissiveMap: t.e, emissive: '#ffffff', emissiveIntensity: 0.0, roughness: 0.55, metalness: 0.1 }); facades.push(mat);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); p.position.set(x, y + h / 2, z); parent.add(p); return p;
}
const glowMats = []; // matériaux émissifs modulés par la nuit
const glow = (color, k = 1) => { const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.6 * k, roughness: 0.4 }); glowMats.push([m, k]); return m; };

function labelTexture(draw, w = 512, h = 256) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }

/* ---------- Panneau d'enseigne ---------- */
function wrap(g, text, maxW) { const words = text.split(' '), lines = []; let cur = ''; for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; } lines.push(cur); return lines; }
export function signBoard(p, lang = 'fr') {
  const wip = p.status === 'wip';
  const tex = labelTexture((g, W, H) => {
    g.fillStyle = '#0b1f3a'; g.fillRect(0, 0, W, H);
    const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, 'rgba(226,194,117,.16)'); gr.addColorStop(1, 'rgba(226,194,117,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#e2c275'; g.lineWidth = 6; g.strokeRect(14, 14, W - 28, H - 28); g.strokeStyle = 'rgba(226,194,117,.4)'; g.lineWidth = 2; g.strokeRect(26, 26, W - 52, H - 52);
    g.fillStyle = '#e2c275'; g.font = '600 24px Inter, sans-serif'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillText((p.kicker || (p.preview ? 'PROJET' : '')).toUpperCase(), 48, 70);
    g.fillStyle = '#f5f1e8'; g.font = '600 66px "Cormorant Garamond", Georgia, serif'; const lines = wrap(g, p.name, W - 100).slice(0, 2);
    lines.forEach((l, i) => g.fillText(l, 48, 140 + i * 66));
    g.fillStyle = 'rgba(245,241,232,.7)'; g.font = '500 24px Inter, sans-serif'; g.fillText((p.tags || []).slice(0, 4).join('  ·  '), 48, H - 50);
    if (p.preview) {
      const label = wip ? 'EN COURS' : p.demo ? 'EN LIGNE' : 'CODE OUVERT'; g.font = '700 22px Inter, sans-serif'; const tw = g.measureText(label).width + 44;
      g.fillStyle = wip ? '#f2b53d' : '#2f9e5f'; g.beginPath(); g.roundRect(W - 48 - tw, 40, tw, 38, 19); g.fill();
      g.fillStyle = wip ? '#1a1405' : '#fff'; g.fillText(label, W - 48 - tw + 22, 66);
      if (wip) { g.save(); g.beginPath(); g.rect(14, H - 30, W - 28, 16); g.clip(); for (let x = -40; x < W; x += 36) { g.fillStyle = '#f2b53d'; g.beginPath(); g.moveTo(x, H - 14); g.lineTo(x + 18, H - 30); g.lineTo(x + 36, H - 30); g.lineTo(x + 18, H - 14); g.fill(); } g.restore(); }
    }
  }, 768, 384);
  const grp = new THREE.Group(); const board = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.2), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.04, roughness: 0.6 })); board.position.set(0, 3.7, 0); board.castShadow = true; grp.add(board); glowMats.push([board.material, 0.7, 'sign']);
  const back = new THREE.Mesh(new THREE.BoxGeometry(6.6, 3.4, 0.16), navy()); back.position.set(0, 3.7, -0.1); grp.add(back);
  for (const x of [-2.6, 2.6]) { const post = cyl(0.1, 0.1, 3.8, gold(), x, 0, -0.1, grp, 8); void post; }
  return grp;
}

/* ---------- Décor « en cours » ---------- */
function wipDecor(g, hw, hd) {
  const cone = new THREE.MeshStandardMaterial({ color: '#ff7a1a', roughness: 0.6 }), stripeM = new THREE.MeshStandardMaterial({ color: '#f2b53d', roughness: 0.7 });
  for (const [x, z] of [[-hw - 1, hd + 1.5], [hw + 1, hd + 1.5], [-hw - 1, -hd], [hw + 1, -hd]]) { const c = cyl(0.04, 0.32, 0.8, cone, x, 0, z, g, 12); const s = cyl(0.17, 0.2, 0.12, white(), x, 0.38, z, g, 12); void c; void s; }
  for (const sx of [-1, 1]) { const b = box(3.2, 0.5, 0.12, stripeM, sx * (hw * 0.55), 0.7, hd + 2.3, g); const l1 = box(0.1, 0.9, 0.1, dark(), sx * (hw * 0.55 - 1.5), 0, hd + 2.3, g), l2 = box(0.1, 0.9, 0.1, dark(), sx * (hw * 0.55 + 1.5), 0, hd + 2.3, g); void b; void l1; void l2; }
  const scaf = new THREE.MeshStandardMaterial({ color: '#8d99a8', metalness: 0.8, roughness: 0.4 });
  for (let i = 0; i < 3; i++) { box(0.08, 5, 0.08, scaf, hw + 0.4, 0, -hd + i * (hd * 0.9), g); }
  for (let j = 1; j < 4; j++) box(0.08, 0.08, hd * 1.8, scaf, hw + 0.4, j * 1.5, -hd * 0.1, g);
  const hat = new THREE.Mesh(new THREE.SphereGeometry(0.4, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#f2c230', roughness: 0.5 })); hat.position.set(-hw - 1.2, 0.1, hd + 3.2); g.add(hat);
}

/* ---------- Archétypes ---------- */
const B = {};
B.spa = (g, ctx) => {
  box(18, 0.5, 13, stone(), 0, 0, 0, g); box(13, 4.6, 8.5, ivory(), 0, 0.5, -0.8, g); box(15.5, 0.6, 11, gold(), 0, 5.1, -0.2, g); prism(15.5, 2.6, 11, ivory(), 0, 5.7, -0.2, g).rotation.y = Math.PI / 2;
  for (let i = 0; i < 6; i++) cyl(0.38, 0.42, 4.6, white(), -6 + i * 2.4, 0.5, 4.7, g, 20);
  box(3, 3.4, 0.2, glassM(), 0, 0.5, 3.45, g); const pool = box(8, 0.2, 3.2, new THREE.MeshStandardMaterial({ color: '#46c0c8', roughness: 0.05, metalness: 0.3 }), 0, 0.45, 7.3, g);
  const N = 70, pos = new Float32Array(N * 3), sd = []; for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 14; pos[i * 3 + 1] = Math.random() * 8 + 2; pos[i * 3 + 2] = (Math.random() - 0.5) * 10; sd.push(Math.random() * 10); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#ffd77a', size: 0.22, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); g.add(pts);
  void pool; ctx.update = (t) => { const a = pg.attributes.position; for (let i = 0; i < N; i++) { a.setY(i, 2 + ((pos[i * 3 + 1] - 2 + t * 0.5 + sd[i]) % 8)); } a.needsUpdate = true; };
  return { hw: 9, hd: 6.5 };
};
B.salon = (g) => {
  box(12, 0.4, 9, stone(), 0, 0, 0, g); box(10.5, 4.6, 7.5, std('blush', { color: '#f1d9d1', roughness: 0.85 }), 0, 0.4, -0.3, g); box(11.2, 0.4, 8.2, gold(), 0, 5, -0.3, g);
  box(6, 2.6, 0.12, glassM(), 0, 0.9, 3.5, g);
  const a = std('awnA', { color: '#c9a24b', roughness: 0.7 }), b = std('awnB', { color: '#f6f0e4', roughness: 0.7 });
  for (let i = 0; i < 10; i++) { const m = box(1.1, 0.12, 2.2, i % 2 ? a : b, -5 + i * 1.1 + 0.55, 3.6, 4.3, g); m.rotation.x = 0.35; }
  const mir = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.MeshStandardMaterial({ color: '#cfe3ff', metalness: 1, roughness: 0.05 })); mir.scale.set(0.8, 1.2, 1); mir.position.set(4, 2.6, 3.62); g.add(mir);
  for (const x of [-4.6, 4.8]) { cyl(0.45, 0.35, 0.7, brick(), x, 0.4, 4.4, g, 14); const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), glow('#f08fb0', 0.15)); f.position.set(x, 1.6, 4.4); g.add(f); }
  return { hw: 6, hd: 4.5 };
};
B.kanban = (g, ctx) => {
  box(13, 4.2, 7, slate(), 0, 0, -4.5, g); box(15, 0.5, 0.9, stone(), 0, 0, 1, g); box(15.4, 8, 0.7, navy(), 0, 0.5, 1, g);
  const cols = ['#e2c275', '#5aa9c9', '#e07a6a', '#f4efe6'], cards = [];
  for (let c = 0; c < 3; c++) { box(4.4, 6.9, 0.2, std('kcol', { color: '#1b3a66', roughness: 0.7 }), -4.9 + c * 4.9, 1, 1.4, g); for (let k = 0; k < 4 - c; k++) { const m = box(3.6, 1.1, 0.25, glow(cols[(c + k) % 4], 0.12), -4.9 + c * 4.9, 1.2 + k * 1.55, 1.6, g); cards.push(m); } }
  ctx.update = (t) => cards.forEach((m, i) => { m.position.z = 1.6 + Math.sin(t * 1.4 + i) * 0.06; m.position.y += Math.sin(t * 0.9 + i * 2) * 0.0006; });
  return { hw: 8, hd: 5 };
};
B.hotel = (g) => {
  box(16, 0.4, 11, stone(), 0, 0, 0, g); box(14, 11, 8.6, std('cream', { color: '#efe4cc', roughness: 0.85 }), 0, 0.4, -0.5, g); box(14.6, 0.6, 9.2, gold(), 0, 11.4, -0.5, g);
  facade(12.4, 9.4, 6, 4, 0, 1.4, 3.83, g, 3, 0.3); box(5, 0.3, 3.2, gold(), 0, 3.4, 5.3, g); for (const x of [-2.2, 2.2]) cyl(0.2, 0.2, 3, white(), x, 0.4, 6.6, g, 12);
  for (const [i, ch] of ['H', 'M'].entries()) { const l = box(1.6, 2.2, 0.3, glow('#e2c275', 0.8), -1.3 + i * 2.6, 12.2, 3.7, g); void ch; void l; }
  cyl(0.05, 0.05, 6, std('pole', { color: '#cfd5df', metalness: 1, roughness: 0.2 }), 6.2, 11.4, 4.2, g, 6); box(1.6, 0.9, 0.04, std('flagT', { color: '#1f7a45', roughness: 0.8 }), 7.0, 16.2, 4.2, g);
  return { hw: 8, hd: 5.5 };
};
B.hotel2 = (g) => {
  box(18, 0.4, 13, stone(), 0, 0, 0, g); box(16, 4, 11, brick(), 0, 0.4, 0, g); box(10, 13, 9, std('hglass', { color: '#27527c', roughness: 0.15, metalness: 0.7 }), -1.5, 4.4, -0.5, g);
  facade(9.6, 12.6, 5, 5, -1.5, 4.6, 4.03, g, 8, 0.4); box(10.6, 0.5, 9.6, gold(), -1.5, 17.4, -0.5, g);
  const pool = new THREE.Mesh(new THREE.BoxGeometry(5, 0.18, 3), new THREE.MeshStandardMaterial({ color: '#46c0c8', roughness: 0.05, metalness: 0.3 })); pool.position.set(5.3, 4.5, 3); g.add(pool);
  for (const x of [-7, 7]) { cyl(0.2, 0.25, 4, std('trk', { color: '#6b4a32' }), x, 0.4, 6.2, g, 8); const l = new THREE.Mesh(new THREE.SphereGeometry(1.2, 10, 8), new THREE.MeshStandardMaterial({ color: '#2f6b2a', roughness: 0.9 })); l.scale.y = 0.5; l.position.set(x, 4.7, 6.2); g.add(l); }
  box(4, 0.3, 2.4, gold(), 0, 2.6, 6, g);
  return { hw: 9, hd: 6.5 };
};
B.nic = (g, ctx) => {
  cyl(5.6, 6, 1.1, navy(), 0, 0, 0, g, 40); cyl(5.7, 5.7, 0.14, gold(), 0, 1.1, 0, g, 40);
  const spin = new THREE.Group(); spin.position.y = 3.1; g.add(spin);
  const pcb = box(9, 0.26, 5, std('pcb', { color: '#0e6b3b', roughness: 0.45, metalness: 0.2 }), 0, 0, 0, spin); void pcb;
  for (let i = 0; i < 22; i++) box(0.22, 0.04, 0.8, gold(), -4.2 + i * 0.28, 0.27, 2.9, spin);
  box(2.2, 0.5, 1.8, dark(), -1.2, 0.27, 0, spin); box(1.4, 0.4, 1.2, dark(), 1.6, 0.27, -0.6, spin); box(1.1, 0.3, 1.1, dark(), 2.8, 0.27, 1.0, spin);
  const port = box(1.9, 1.3, 1.6, std('rj', { color: '#b9c0cc', metalness: 0.9, roughness: 0.3 }), 4.4, 0.27, -0.3, spin); box(1.3, 0.6, 0.3, dark(), 4.4, 0.55, 0.6, spin); void port;
  for (let i = 0; i < 5; i++) cyl(0.18, 0.18, 0.5, std('cap', { color: '#cfd6e0', metalness: 0.8, roughness: 0.3 }), -3.6 + i * 0.5, 0.27, -1.8, spin, 12);
  const led1 = box(0.22, 0.12, 0.22, glow('#34e07a', 1.2), 4.4, 1.6, 0.4, spin), led2 = box(0.22, 0.12, 0.22, glow('#ffb347', 1.2), 4.9, 1.6, 0.4, spin);
  ctx.update = (t) => { spin.rotation.y = t * 0.35; spin.position.y = 3.1 + Math.sin(t * 0.8) * 0.15; led1.visible = Math.sin(t * 9) > -0.3; led2.visible = Math.sin(t * 6 + 1) > 0; };
  return { hw: 6, hd: 6 };
};
B.gpu = (g, ctx) => {
  cyl(5.6, 6, 1.1, navy(), 0, 0, 0, g, 40); cyl(5.7, 5.7, 0.14, gold(), 0, 1.1, 0, g, 40);
  const spin = new THREE.Group(); spin.position.y = 3.6; g.add(spin);
  box(10, 0.9, 4.2, dark(), 0, 0, 0, spin); box(10.2, 0.14, 4.3, std('bp', { color: '#2a2e37', metalness: 0.8, roughness: 0.3 }), 0, 0.9, 0, spin);
  for (let i = 0; i < 26; i++) box(0.22, 0.05, 0.9, gold(), -4.6 + i * 0.36, -0.02, 2.6, spin);
  const fans = []; for (const x of [-2.4, 2.4]) { const f = new THREE.Group(); f.position.set(x, 0.95, 0); const hub = cyl(0.55, 0.55, 0.12, dark(), 0, 0, 0, f, 20); void hub; for (let k = 0; k < 9; k++) { const bl = box(1.5, 0.05, 0.48, std('blade', { color: '#d8dce4', roughness: 0.4, metalness: 0.5 }), 0.95, 0.04, 0, f); const w = new THREE.Group(); w.rotation.y = (k / 9) * Math.PI * 2; w.add(bl); f.add(w); bl.parent === w; } const ring = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.07, 8, 36), glow('#e2c275', 0.9)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.14; f.add(ring); spin.add(f); fans.push(f); }
  for (let i = 0; i < 4; i++) { const hp = cyl(0.09, 0.09, 4.4, std('cu', { color: '#c4733a', metalness: 1, roughness: 0.25 }), 0, 0, 0, spin, 8); hp.rotation.z = Math.PI / 2; hp.position.set(0, 0.2, -1.4 + i * 0.7); }
  ctx.update = (t) => { spin.rotation.y = t * 0.3; spin.position.y = 3.6 + Math.sin(t * 0.7) * 0.15; fans.forEach((f, i) => { f.rotation.y = t * (i ? -5 : 5); }); };
  return { hw: 6, hd: 6 };
};
B.studio = (g, ctx) => {
  box(16, 0.4, 11, stone(), 0, 0, 0, g); box(14, 6.4, 8.6, std('hangar', { color: '#2b303a', roughness: 0.7, metalness: 0.2 }), 0, 0.4, -0.5, g); box(14.6, 0.4, 9.2, gold(), 0, 6.8, -0.5, g);
  box(5, 4.4, 0.2, std('door', { color: '#1a1d24', metalness: 0.5, roughness: 0.4 }), -2.5, 0.4, 3.9, g); const on = box(2.8, 0.9, 0.3, glow('#ff3b30', 1.3), 4, 3.4, 3.95, g); void on;
  const clap = new THREE.Group(); clap.position.set(0, 7.6, 1); g.add(clap); box(5, 3, 0.6, dark(), 0, 0, 0, clap);
  const arm = box(5, 0.7, 0.6, white(), 0, 3, 0, clap); for (let i = 0; i < 6; i++) box(0.5, 0.72, 0.62, dark(), -2.1 + i * 0.84, 3, 0, clap); arm.position.y = 3.1; clap.rotation.y = 0.0; clap.rotation.z = 0;
  const cam = new THREE.Group(); cam.position.set(7.8, 0, 6); g.add(cam); for (let k = 0; k < 3; k++) { const l = cyl(0.05, 0.05, 2.4, dark(), 0, 0, 0, cam, 6); l.rotation.z = (k - 1) * 0.35; l.rotation.x = (k - 1) * 0.2; } box(1.4, 0.9, 0.8, dark(), 0, 2.2, 0, cam); const lensM = cyl(0.3, 0.3, 0.7, dark(), 0, 2.4, 0.8, cam, 16); lensM.rotation.x = Math.PI / 2; cam.rotation.y = -0.6;
  ctx.update = (t) => { cam.rotation.y = -0.6 + Math.sin(t * 0.4) * 0.4; clap.position.y = 7.6 + Math.sin(t * 0.8) * 0.12; };
  return { hw: 8, hd: 5.5 };
};
B.school = (g) => {
  box(17, 0.5, 11, stone(), 0, 0, 0, g); box(15, 6, 8, brick(), 0, 0.5, -0.5, g); box(15.6, 0.5, 8.6, white(), 0, 6.5, -0.5, g); prism(15.6, 2.4, 8.6, brick(), 0, 7, -0.5, g).rotation.y = Math.PI / 2;
  facade(12, 4.6, 6, 2, 0, 1.2, 3.52, g, 5, 0.5); for (let i = 0; i < 4; i++) cyl(0.3, 0.34, 5.6, white(), -3.6 + i * 2.4, 0.5, 5.1, g, 18); box(10, 0.5, 3, white(), 0, 6.1, 5.0, g);
  const tw = box(3.2, 11, 3.2, white(), 6, 0.5, -4, g); void tw; const clk = new THREE.Mesh(new THREE.CircleGeometry(1, 28), new THREE.MeshStandardMaterial({ color: '#f6f4ef' })); clk.position.set(6, 9.8, -2.38); g.add(clk); const hand = box(0.08, 0.8, 0.05, dark(), 6, 9.8, -2.34, g); hand.rotation.z = 0.6; const cone = new THREE.Mesh(new THREE.ConeGeometry(2.4, 2.6, 4), slate()); cone.position.set(6, 12.8, -4); cone.rotation.y = Math.PI / 4; g.add(cone);
  for (let i = 0; i < 4; i++) box(1.4 - i * 0.12, 0.36, 1, [navy(), gold(), brick(), white()][i], -6.8, 0.5 + i * 0.36, 7, g);
  return { hw: 9, hd: 6 };
};
B.bits = (g, ctx) => {
  cyl(5, 5.4, 0.9, navy(), 0, 0, 0, g, 32); const cubes = [];
  const bin = (n) => labelTexture((c, W, H) => { c.fillStyle = '#0b1f3a'; c.fillRect(0, 0, W, H); c.fillStyle = '#e2c275'; c.font = '700 40px monospace'; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.globalAlpha = 0.35 + ((x * 7 + y * 13 + n) % 5) * 0.16; c.fillText(((x + y + n) % 3) ? '0' : '1', x * 32 + 6, y * 32 + 34); } }, 256, 256);
  const sizes = [4.6, 3.8, 3.1, 2.4, 1.8]; let y = 0.9;
  sizes.forEach((s, i) => { const tx = bin(i); const m = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: '#ffffff', emissiveIntensity: 0.15, roughness: 0.4, metalness: 0.4 })); m.position.y = y + s / 2; m.castShadow = true; g.add(m); cubes.push(m); y += s + 0.15; });
  ctx.update = (t) => cubes.forEach((m, i) => { m.rotation.y = (i % 2 ? -1 : 1) * t * (0.12 + i * 0.07); });
  return { hw: 5.5, hd: 5.5 };
};
B.monolith = (g, ctx) => {
  cyl(5.5, 5.9, 0.8, navy(), 0, 0, 0, g, 40); cyl(5.6, 5.6, 0.12, gold(), 0, 0.8, 0, g, 40);
  const tex = labelTexture((c, W, H) => { c.fillStyle = '#05080f'; c.fillRect(0, 0, W, H); c.font = '600 22px monospace'; const lines = ['const dev = {', '  name: "Oumate Razakou",', '  brand: "Dev.zak",', '  stack: ["React","Three.js",', '    "Supabase","Vite"],', '  learning: ["IA","Big Data"],', '  goal: "finance quantitative",', '};', 'dev.build(); // ✔', 'dev.deliver(); // ✔']; for (let k = 0; k < 3; k++) lines.forEach((l, i) => { c.fillStyle = i % 3 === 0 ? '#e2c275' : i % 3 === 1 ? '#7fd1b9' : '#9fb7ff'; c.fillText(l, 18, 40 + i * 30 + k * 310); }); }, 512, 1024);
  tex.wrapT = THREE.RepeatWrapping; const m = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.25, metalness: 0.6 });
  const slab = new THREE.Mesh(new THREE.BoxGeometry(4.2, 13, 1.1), [dark(), dark(), dark(), dark(), m, m]); slab.position.y = 7.3; slab.castShadow = true; g.add(slab);
  for (const x of [-2.2, 2.2]) box(0.16, 13.2, 1.3, gold(), x, 0.8, 0, g);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.09, 8, 60), glow('#e2c275', 1)); ring.position.y = 9; ring.rotation.x = Math.PI / 2.2; g.add(ring);
  ctx.update = (t) => { ring.rotation.z = t * 0.6; tex.offset.y = (t * 0.03) % 1; };
  return { hw: 5.5, hd: 5.5 };
};
B.church = (g) => {
  box(16, 0.5, 18, stone(), 0, 0, 0, g); box(9, 6.4, 14, std('crm', { color: '#f1ead8', roughness: 0.9 }), 0, 0.5, -1, g); prism(10.4, 4.2, 14.6, slate(), 0, 6.9, -1, g);
  box(4.6, 13, 4.6, std('crm', { color: '#f1ead8', roughness: 0.9 }), 0, 0.5, 6.2, g); const sp = new THREE.Mesh(new THREE.ConeGeometry(3.4, 6.2, 4), slate()); sp.position.set(0, 16.6, 6.2); sp.rotation.y = Math.PI / 4; sp.castShadow = true; g.add(sp);
  box(0.25, 2.2, 0.25, gold(), 0, 19.5, 6.2, g); box(1.3, 0.25, 0.25, gold(), 0, 20.6, 6.2, g);
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.6), glow('#7fb4ff', 0.35)); w.position.set(sx * 4.52, 3.4, -4 + i * 3.6); w.rotation.y = sx * Math.PI / 2; g.add(w); }
  const door = new THREE.Mesh(new THREE.PlaneGeometry(2, 3.6), std('wd', { color: '#5b3b24', roughness: 0.8 })); door.position.set(0, 2.3, 8.52); g.add(door);
  for (let i = 0; i < 4; i++) box(5 - i * 0.3, 0.2, 1, stone(), 0, i * 0.2, 9 + (3 - i) * 0.4, g);
  return { hw: 8, hd: 9 };
};
B.agora = (g, ctx) => {
  for (let i = 0; i < 3; i++) cyl(7 - i * 1.6, 7.2 - i * 1.6, 0.4, stone(), 0, i * 0.4, 0, g, 40);
  cyl(0.5, 0.6, 1.6, navy(), -2.6, 1.2, 0, g, 12); box(1.6, 0.14, 1, std('wood', { color: '#8b6a46', roughness: 0.7 }), -2.6, 2.8, 0, g); const mic = cyl(0.04, 0.04, 0.9, dark(), -2.6, 2.95, 0.1, g, 8); void mic; const mh = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), dark()); mh.position.set(-2.6, 3.9, 0.1); g.add(mh);
  const mg = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.2, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#e2c275', metalness: 1, roughness: 0.25, side: THREE.DoubleSide })); mg.rotation.z = -Math.PI / 2; mg.position.set(2.7, 3.6, 0.5); mg.rotation.y = 0.5; mg.castShadow = true; g.add(mg); cyl(0.12, 0.2, 3, dark(), 2.1, 1.2, 0.3, g, 8);
  const paper = labelTexture((c, W, H) => { c.fillStyle = '#f7f3e8'; c.fillRect(0, 0, W, H); c.fillStyle = '#0b1f3a'; c.font = '700 40px "Cormorant Garamond", serif'; c.textAlign = 'center'; c.fillText('PÉTITION', W / 2, 70); c.strokeStyle = '#9aa8bd'; c.lineWidth = 2; for (let y = 110; y < 360; y += 34) { c.beginPath(); c.moveTo(40, y); c.lineTo(W - 40, y); c.stroke(); } c.strokeStyle = '#1b3a66'; c.lineWidth = 4; c.beginPath(); c.moveTo(70, 410); for (let x = 70; x < 300; x += 6) c.lineTo(x, 410 + Math.sin(x * 0.12) * 18); c.stroke(); }, 384, 512);
  const pp = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 4.5), new THREE.MeshStandardMaterial({ map: paper, roughness: 0.9, side: THREE.DoubleSide })); pp.position.set(0, 4.4, -3.6); pp.castShadow = true; g.add(pp); for (const x of [-1.6, 1.6]) cyl(0.07, 0.07, 3, dark(), x, 0.8, -3.7, g, 6);
  ctx.update = (t) => { pp.rotation.y = Math.sin(t * 0.5) * 0.12; mg.rotation.y = 0.5 + Math.sin(t * 0.6) * 0.15; };
  return { hw: 7.4, hd: 7.4 };
};
B.shop = (g) => {
  box(12, 0.4, 9, stone(), 0, 0, 0, g); box(10, 4.4, 7, white(), 0, 0.4, -0.5, g); box(10.6, 0.4, 7.6, gold(), 0, 4.8, -0.5, g);
  const a = std('shA', { color: '#2aa6a0', roughness: 0.7 }), b = std('shB', { color: '#f6f0e4', roughness: 0.7 }); for (let i = 0; i < 10; i++) { const m = box(1, 0.12, 2, i % 2 ? a : b, -4.5 + i, 3.5, 4, g); m.rotation.x = 0.3; }
  box(7, 2.4, 0.12, glassM(), 0, 0.9, 3.05, g); for (let i = 0; i < 6; i++) { const c = [navy(), gold(), a, brick(), white(), dark()][i]; box(0.9, 0.9 + (i % 3) * 0.3, 0.7, c, -3 + i * 1.2, 0.4, 3.4, g); }
  for (const x of [-5.2, 5.2]) cyl(0.5, 0.45, 0.9, std('barrel', { color: '#8b5a2b', roughness: 0.9 }), x, 0.4, 4.4, g, 14);
  return { hw: 6, hd: 4.5 };
};
B.db = (g, ctx) => {
  cyl(5, 5.4, 0.7, navy(), 0, 0, 0, g, 32); const disks = [];
  for (let i = 0; i < 3; i++) { const d = cyl(3.1, 3.1, 1.5, std('dbm', { color: '#9fb0c8', metalness: 0.9, roughness: 0.25 }), 0, 0.9 + i * 1.95, 0, g, 40); const r = new THREE.Mesh(new THREE.TorusGeometry(3.12, 0.06, 8, 50), glow('#e2c275', 1)); r.rotation.x = Math.PI / 2; r.position.y = 0.9 + i * 1.95 + 0.76; g.add(r); disks.push(d); }
  const racks = []; for (const x of [-6.5, 6.5]) { const rk = box(2.2, 4.6, 1.6, dark(), x, 0, 1.2, g); for (let k = 0; k < 8; k++) { const led = box(0.9, 0.08, 0.05, glow(k % 3 ? '#34e07a' : '#ffb347', 1.2), x - 0.3, 0.6 + k * 0.5, 2.02, g); racks.push(led); } void rk; }
  ctx.update = (t) => { disks.forEach((d, i) => { d.rotation.y = t * (0.3 + i * 0.1); }); racks.forEach((l, i) => { l.visible = Math.sin(t * 5 + i * 1.7) > -0.5; }); };
  return { hw: 8, hd: 5 };
};
B.drive = (g) => {
  box(13, 0.4, 9, stone(), 0, 0, 0, g); box(11, 4.4, 7, white(), 0, 0.4, -0.5, g); box(11.6, 0.5, 7.6, std('red', { color: '#c8322f', roughness: 0.6 }), 0, 4.8, -0.5, g); box(11.04, 0.5, 7.04, std('red', { color: '#c8322f', roughness: 0.6 }), 0, 2.2, -0.5, g);
  box(7, 2.2, 0.12, glassM(), 0, 0.6, 3.05, g);
  const car = createCar({ color: '#e9e7e2', detail: false, accent: '#c8322f' }); car.root.scale.setScalar(0.9); car.root.position.set(0, 5.4, -0.5); car.root.rotation.y = Math.PI / 2; g.add(car.root);
  const cone = std('cone2', { color: '#ff7a1a', roughness: 0.6 }); for (let i = 0; i < 5; i++) cyl(0.04, 0.3, 0.75, cone, -4 + i * 2, 0, 5.6, g, 12);
  const sg = box(1.4, 1.4, 0.1, std('stopR', { color: '#d62b2b', roughness: 0.6 }), 6.4, 1.6, 4.4, g); cyl(0.05, 0.05, 1.6, dark(), 6.4, 0, 4.35, g, 6); void sg;
  return { hw: 7, hd: 5 };
};
B.tower = (g, ctx) => {
  for (let i = 0; i < 3; i++) cyl(7.6 - i * 1.4, 7.9 - i * 1.4, 0.5, stone(), 0, i * 0.5, 0, g, 40);
  for (let i = 0; i < 6; i++) cyl(2.7 - i * 0.12, 2.9 - i * 0.12, 3.4, i % 2 ? navy() : white(), 0, 1.5 + i * 3.4, 0, g, 28);
  cyl(3.4, 3.4, 0.35, gold(), 0, 21.9, 0, g, 28); const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 2.6, 24), glow('#ffd88a', 0.8)); lantern.position.y = 23.5; g.add(lantern); cyl(0.2, 2.6, 2, gold(), 0, 24.8, 0, g, 24);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(2.4, 60, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#ffd88a', transparent: true, opacity: 0.0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.rotation.z = -Math.PI / 2; beam.position.set(30, 23.5, 0); const pivot = new THREE.Group(); pivot.position.y = 0; pivot.add(beam); g.add(pivot);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.08, 8, 60), glow('#e2c275', 1)); ring.rotation.x = Math.PI / 2; ring.position.y = 6; g.add(ring);
  ctx.update = (t, night) => { pivot.rotation.y = t * 0.8; beam.material.opacity = 0.05 + night * 0.17; ring.rotation.z = t * 0.5; };
  return { hw: 7, hd: 7 };
};
B.bourse = (g, ctx) => {
  box(15, 0.5, 11, stone(), 0, 0, 0, g); box(12, 7, 7.5, std('mrb', { color: '#e7e0d0', roughness: 0.6 }), 0, 0.5, -1, g); prism(13.4, 2.6, 8, std('mrb', { color: '#e7e0d0', roughness: 0.6 }), 0, 7.5, -1, g).rotation.y = Math.PI / 2;
  for (let i = 0; i < 6; i++) cyl(0.36, 0.4, 7, std('mrb2', { color: '#f2ede0', roughness: 0.5 }), -5 + i * 2, 0.5, 3.5, g, 18);
  box(12.8, 0.5, 1.4, stone(), 0, 7.5, 3.4, g);
  const cv = document.createElement('canvas'); cv.width = 768; cv.height = 128; const cx = cv.getContext('2d'); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const tick = [['NORD', 104.2, 1], ['AURUM', 88.7, -1], ['LOMÉ', 52.1, 1], ['QUANT', 213.4, 1], ['VOLA', 17.9, -1], ['DEMO', 99.0, 1]]; let ox = 0;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.67), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.9, roughness: 0.4 })); screen.position.set(0, 4.2, 3.55); g.add(screen);
  const draw = () => { cx.fillStyle = '#04070d'; cx.fillRect(0, 0, 768, 128); cx.font = '700 44px monospace'; cx.textBaseline = 'middle'; for (let k = 0; k < 2; k++) tick.forEach((r, i) => { const x = ((i * 190 + k * 1140 - ox) % 2280 + 2280) % 2280 - 300; cx.fillStyle = r[2] > 0 ? '#52d88f' : '#ff7a7a'; cx.fillText(`${r[0]} ${r[1].toFixed(1)} ${r[2] > 0 ? '▲' : '▼'}`, x, 48); }); cx.fillStyle = '#e2c275'; cx.font = '600 22px Inter, sans-serif'; cx.fillText('DÉMO · DONNÉES FICTIVES · Finance Lab →', 20, 106); tex.needsUpdate = true; };
  draw(); let last = 0; ctx.update = (t) => { if (t - last > 0.08) { last = t; ox += 22; for (const r of tick) r[1] = Math.max(5, r[1] + (Math.random() - 0.5) * 0.6); draw(); } };
  // taureau stylisé
  const bull = new THREE.Group(); bull.position.set(0, 0.5, 7.2); g.add(bull); const gm = std('gold2', { color: '#d4a93e', metalness: 1, roughness: 0.22 });
  const bd = new THREE.Mesh(new THREE.CapsuleGeometry(0.7, 1.6, 6, 14), gm); bd.rotation.z = Math.PI / 2; bd.position.y = 1.3; bd.castShadow = true; bull.add(bd);
  const hd = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 12), gm); hd.position.set(1.4, 1.5, 0); bull.add(hd); for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.07, 8, 14, Math.PI), gm); h.position.set(1.5, 1.95, s * 0.35); h.rotation.set(0, 0, 0.3 * s); bull.add(h); const l1 = cyl(0.12, 0.1, 0.9, gm, -0.9, 0, s * 0.35, bull, 8), l2 = cyl(0.12, 0.1, 0.9, gm, 0.8, 0, s * 0.35, bull, 8); void l1; void l2; }
  cyl(1.8, 2, 0.5, stone(), 0, -0.4, 0, bull, 24); bull.rotation.y = 0.4;
  return { hw: 7.5, hd: 6 };
};
B.contact = (g, ctx) => {
  cyl(3.2, 3.5, 0.5, stone(), 0, 0, 0, g, 32); cyl(2.6, 2.6, 3.4, std('ctw', { color: '#f1ead8', roughness: 0.7 }), 0, 0.5, 0, g, 32);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.9, 32), navy()); roof.position.y = 5.8; roof.castShadow = true; g.add(roof);
  const win = new THREE.Mesh(new THREE.CylinderGeometry(2.62, 2.62, 1.3, 32, 1, true, -0.8, 1.6), glassM()); win.position.y = 2.2; g.add(win);
  const wa = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), glow('#25d366', 0.9)); wa.position.set(-1.5, 7.6, 0); g.add(wa); const mail = box(1.1, 0.75, 0.2, glow('#e2c275', 0.9), 1.5, 7.2, 0, g); void mail;
  ctx.update = (t) => { wa.position.y = 7.6 + Math.sin(t * 1.4) * 0.25; mail.position.y = 7.2 + Math.sin(t * 1.4 + 1.5) * 0.25; wa.rotation.y = t; mail.rotation.y = -t * 0.7; };
  return { hw: 3.6, hd: 3.6 };
};

const KIND_LABEL = { spa: 'SITE WEB', salon: 'APPLICATION', kanban: 'APPLICATION', hotel: 'SITE WEB', hotel2: 'SITE WEB', nic: 'EXPÉRIENCE 3D', gpu: 'EXPÉRIENCE 3D', studio: 'SITE WEB', school: 'SITE WEB', bits: 'EXPÉRIENCE 3D', monolith: 'MARQUE', church: 'SITE WEB', agora: 'APPLICATION', shop: 'BOUTIQUE', db: 'APPLICATION', drive: 'APPLICATION' };
const KIND_BUILDER = { spa: 'spa', salon: 'salon', kanban: 'kanban', hotel: 'hotel', hotel2: 'hotel2', nic: 'nic', gpu: 'gpu', studio: 'studio', school: 'school', bits: 'bits', monolith: 'monolith', church: 'church', agora: 'agora', shop: 'shop', db: 'db', drive: 'drive' };

export function buildLandmarks({ lite = false } = {}) {
  const group = new THREE.Group(); const list = [], colliders = [];
  for (const s of SLOTS) {
    const proj = PROJECTS.find((p) => p.id === s.id);
    const holder = new THREE.Group(); const body = new THREE.Group(); holder.add(body);
    const ctx = {}; let fp;
    const y = s.id === 'tower' ? ROAD_H + 0.08 : ROAD_H + 0.03;
    const kind = proj ? proj.kind : s.id;
    fp = B[KIND_BUILDER[kind] || kind](body, ctx);
    if (!s.special || s.id !== 'tower') { // enseigne devant
      const info = proj ? { ...proj, kicker: KIND_LABEL[proj.kind] } : { name: s.id === 'bourse' ? 'La Bourse' : 'Contact', tags: s.id === 'bourse' ? ['Finance Lab', 'Simulateurs'] : ['Email', 'WhatsApp', 'LinkedIn'], kicker: s.id === 'bourse' ? 'FINANCE' : 'ME JOINDRE' };
      const sb = signBoard(info); sb.position.set(0, 0, fp.hd + 3.6); body.add(sb); ctx.sign = sb;
    } else {
      const sb = signBoard({ name: 'Oumate Razakou', tags: ['Dev', 'IA & Big Data', 'Finance'], kicker: 'BIENVENUE' }); sb.position.set(0, ROAD_H - 2.1, 10); sb.rotation.y = 0; body.add(sb); ctx.sign = sb;
    }
    if (proj && proj.status === 'wip') wipDecor(body, fp.hw, fp.hd);
    mergeStatic(body, ctx.update);
    holder.position.set(s.x, y, s.z); holder.rotation.y = s.yaw; if (s.id === 'tower') holder.position.y = y;
    holder.traverse((o) => { if (o.isMesh) { o.castShadow = o.castShadow && !lite ? true : o.castShadow; } });
    group.add(holder);
    colliders.push({ t: 'b', x: s.x, z: s.z, hw: fp.hw, hd: fp.hd, rot: s.yaw });
    list.push({ id: s.id, x: s.x, z: s.z, yaw: s.yaw, proj, fp, holder, update: ctx.update, special: !!s.special, r: Math.max(fp.hw, fp.hd) + 8 });
  }
  const setNight = (n) => {
    facades.forEach((m) => { m.emissiveIntensity = 0.05 + n * 1.1; });
    glowMats.forEach(([m, k]) => { m.emissiveIntensity = 0.25 * k + n * 1.2 * k; });
  };
  return { group, list, colliders, setNight };
}
