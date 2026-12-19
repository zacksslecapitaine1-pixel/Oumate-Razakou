// Parc des jeux : bowling, mini-golf, basket, penalty, échecs, jeu d'équilibre (balançoire à bascule).
import * as THREE from 'three';
import { ROAD_H } from './terrain.js';
import { chessGame, chessSet } from './chess.js';

const Y0 = ROAD_H + 0.03;               // sol des îlots
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const tex = (w, h, draw, rep = null) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
const box = (w, h, d, m, x, y, z, cast = true) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o; };
const cyl = (rt, rb, h, m, x, y, z, seg = 14) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y, z); o.castShadow = true; return o; };
const SIGN_MATS = [];
function sign(text, sub, w, h, color = '#e2c275') {
  const t = tex(512, Math.round(512 * h / w), (g, W, H) => { g.fillStyle = '#0b1f3a'; g.fillRect(0, 0, W, H); g.fillStyle = color; g.fillRect(0, 0, W, 8); g.fillRect(0, H - 8, W, 8); g.fillStyle = '#f5f1e8'; g.font = `700 ${Math.round(H * 0.4)}px "Cormorant Garamond", Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H * 0.45); g.fillStyle = color; g.font = `600 ${Math.round(H * 0.15)}px Inter, sans-serif`; g.fillText(sub, W / 2, H * 0.8); });
  const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#fff', emissiveIntensity: 0.4, roughness: 0.5, side: THREE.DoubleSide }); SIGN_MATS.push(m); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
}
const ballTex = (base, line) => tex(128, 64, (g, W, H) => { g.fillStyle = base; g.fillRect(0, 0, W, H); g.strokeStyle = line; g.lineWidth = 3; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke(); g.beginPath(); g.arc(W * 0.25, H / 2, H * 0.45, -1.2, 1.2); g.arc(W * 0.75, H / 2, H * 0.45, Math.PI - 1.2, Math.PI + 1.2); g.stroke(); });

/* ================== positions ================== */
export const GAME_AREAS = [   // rectangles occupés (pour l'écartement des arbres et les collisions)
  { x: -131, z: 88, hw: 12.5, hd: 3 }, { x: -99, z: 78, hw: 14, hd: 11 },
  { x: -60, z: 84, hw: 9, hd: 7.5 }, { x: -23, z: 84, hw: 15, hd: 14 }, { x: 22, z: 84, hw: 8, hd: 8.5 }, { x: 55, z: 84, hw: 7, hd: 6 },
];
const GOLF = { x0: -109, rows: [69.5, 78.5, 87.5], len: 16 };
const BOWL = { x0: -141.6, x1: -119.4, z: 88, headX: -123.6 };
const BASK = { hx: -52.45, hz: 84, hy: 3.05, bx: -52.0 };
const PEN = { gx: -10.5, gz: 84, spot: -21.5 };
const CHESS = { x: 22, z: 84, sq: 1.2 };
const SAW = { x: 55, z: 84 };

export const STATIONS = [
  { id: 'bowling', fr: 'Bowling', en: 'Bowling', x: BOWL.x0 + 1.4, z: BOWL.z, stand: [BOWL.x0 + 1, BOWL.z, Math.PI / 2], reach: 3.6 },
  { id: 'golf', fr: 'Mini-golf', en: 'Mini-golf', x: GOLF.x0 - 2.2, z: 69.5, stand: [GOLF.x0 - 1.2, 69.5, Math.PI / 2], reach: 3.6 },
  { id: 'basket', fr: 'Basket', en: 'Basketball', x: -60.5, z: 84, stand: [-60.5, 84, Math.PI / 2], reach: 4.5 },
  { id: 'penalty', fr: 'Penalty', en: 'Penalty kick', x: PEN.spot, z: PEN.gz, stand: [PEN.spot - 1, PEN.gz, Math.PI / 2], reach: 3.6 },
  { id: 'chess', fr: 'Échecs', en: 'Chess', x: CHESS.x, z: CHESS.z + 6.6, stand: [CHESS.x, CHESS.z + 7.4, Math.PI], reach: 4.2 },
  { id: 'seesaw', fr: 'Balançoire à bascule', en: 'See-saw balance', x: SAW.x, z: SAW.z + 3.2, stand: [SAW.x, SAW.z + 4, Math.PI], reach: 3.8 },
];

/* ================== construction du décor ================== */
export function buildGames({ lite = false } = {}) {
  SIGN_MATS.length = 0;
  const group = new THREE.Group(), colliders = [], night = [];
  const wood = std('#c98f4a', { roughness: 0.55 }), dark = std('#1a1d26', { roughness: 0.6 }), gold = std('#d9b45a', { metalness: 1, roughness: 0.28 }), white = std('#f1eee4');
  // ---- bowling ----
  const lane = new THREE.Group(); group.add(lane);
  { const lt = tex(1024, 256, (g, W, H) => { g.fillStyle = '#d9a35e'; g.fillRect(0, 0, W, H); for (let i = 0; i < 22; i++) { g.fillStyle = i % 2 ? 'rgba(120,70,20,0.10)' : 'rgba(255,230,170,0.10)'; g.fillRect(0, i * H / 22, W, H / 22); } g.fillStyle = '#6b3d14'; g.fillRect(W * 0.03, 0, 8, H); for (let i = 0; i < 7; i++) { const x = W * (0.22 + i * 0.035); g.beginPath(); g.moveTo(x, H / 2 + (i - 3) * 20 + 0); g.lineTo(x + 24, H / 2 + (i - 3) * 20 - 8 + 0); g.lineTo(x + 24, H / 2 + (i - 3) * 20 + 8); g.fill(); } for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(W * 0.12, H * (0.3 + i * 0.1), 4, 0, 7); g.fill(); } });
    const L = BOWL.x1 - BOWL.x0, m = new THREE.Mesh(new THREE.PlaneGeometry(L, 2.2), new THREE.MeshStandardMaterial({ map: lt, roughness: 0.35, metalness: 0.05 })); m.rotation.x = -Math.PI / 2; m.position.set((BOWL.x0 + BOWL.x1) / 2, Y0 + 0.07, BOWL.z); m.receiveShadow = true; lane.add(m);
    const sideB = std('#2a2f3b'); for (const s of [-1, 1]) { lane.add(box(L, 0.1, 0.34, sideB, (BOWL.x0 + BOWL.x1) / 2, Y0 + 0.06, BOWL.z + s * 1.37)); lane.add(box(L, 0.22, 0.12, wood, (BOWL.x0 + BOWL.x1) / 2, Y0 + 0.16, BOWL.z + s * 1.58)); }
    lane.add(box(2.6, 0.5, 3.6, dark, BOWL.x1 + 0.8, Y0 + 0.25, BOWL.z)); lane.add(box(0.2, 1.4, 3.8, std('#2b3142'), BOWL.x1 + 2.4, Y0 + 0.7, BOWL.z));
    const sg = sign('BOWLING', 'OUMATE CITY · 3 MANCHES', 5.2, 1.6, '#ff9f5a'); sg.position.set(BOWL.x1 + 2.28, Y0 + 3.4, BOWL.z); sg.rotation.y = -Math.PI / 2; lane.add(sg);
    lane.add(cyl(0.08, 0.08, 3.2, dark, BOWL.x1 + 2.3, Y0 + 1.7, BOWL.z - 2.2)); lane.add(cyl(0.08, 0.08, 3.2, dark, BOWL.x1 + 2.3, Y0 + 1.7, BOWL.z + 2.2));
    lane.add(box(1.2, 0.5, 0.9, std('#c8503a'), BOWL.x0 - 0.2, Y0 + 0.25, BOWL.z + 2.3)); colliders.push({ t: 'b', x: BOWL.x1 + 1.6, z: BOWL.z, hw: 1.6, hd: 1.9, rot: 0 });
    colliders.push({ t: 'c', x: BOWL.x1 + 2.3, z: BOWL.z - 2.2, r: 0.3 }, { t: 'c', x: BOWL.x1 + 2.3, z: BOWL.z + 2.2, r: 0.3 });
  }
  // ---- mini-golf ----
  const golfHoles = [
    { par: 2, w: 3.4, walls: [] },
    { par: 3, w: 4.4, walls: [[7.6, -0.9, 7.6, 0.9], [7.6, 0.9, 8.6, 0.9], [8.6, 0.9, 8.6, -0.9], [8.6, -0.9, 7.6, -0.9]] },
    { par: 3, w: 4.4, walls: [[4.6, -2.2, 4.6, 0.5], [4.6, 0.5, 5.4, 0.5], [5.4, 0.5, 5.4, -2.2], [9.6, 2.2, 9.6, -0.5], [9.6, -0.5, 10.4, -0.5], [10.4, -0.5, 10.4, 2.2]] },
  ];
  GOLF.holes = golfHoles;
  { const felt = std('#14803e', { roughness: 0.95 }), rail = std('#8a5a2b', { roughness: 0.7 }), ob = std('#c84a3a', { roughness: 0.5 });
    golfHoles.forEach((h, i) => {
      const z0 = GOLF.rows[i], gr = new THREE.Group(); gr.position.set(GOLF.x0, Y0, z0); group.add(gr); h.z0 = z0;
      const f = new THREE.Mesh(new THREE.BoxGeometry(GOLF.len + 2.4, 0.08, h.w), felt); f.position.set(GOLF.len / 2, 0.04, 0); f.receiveShadow = true; gr.add(f);
      for (const s of [-1, 1]) gr.add(box(GOLF.len + 2.6, 0.26, 0.16, rail, GOLF.len / 2, 0.13, s * (h.w / 2 + 0.04)));
      gr.add(box(0.16, 0.26, h.w + 0.3, rail, -1.2, 0.13, 0)); gr.add(box(0.16, 0.26, h.w + 0.3, rail, GOLF.len + 1.2, 0.13, 0));
      for (let k = 0; k < h.walls.length; k += 4) { const xs = h.walls.slice(k, k + 4).flatMap((w) => [w[0], w[2]]), zs = h.walls.slice(k, k + 4).flatMap((w) => [w[1], w[3]]); const x0 = Math.min(...xs), x1 = Math.max(...xs), z1 = Math.min(...zs), z2 = Math.max(...zs); gr.add(box(x1 - x0, 0.3, z2 - z1, ob, (x0 + x1) / 2, 0.15, (z1 + z2) / 2)); }
      const cup = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20), std('#05070a')); cup.rotation.x = -Math.PI / 2; cup.position.set(GOLF.len - 1, 0.085, 0); gr.add(cup);
      const pole = cyl(0.012, 0.012, 1.4, white, GOLF.len - 1, 0.75, 0); gr.add(pole); const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.26), new THREE.MeshStandardMaterial({ color: i === 0 ? '#e2c275' : i === 1 ? '#6fb3ff' : '#ff8a5a', side: THREE.DoubleSide })); flag.position.set(GOLF.len - 1 + 0.2, 1.3, 0); gr.add(flag);
      const tee = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), std('#e8e0c8')); tee.rotation.x = -Math.PI / 2; tee.position.set(0, 0.085, 0); gr.add(tee);
      const nm = sign(`${i + 1}`, `PAR ${h.par}`, 1.2, 0.8, '#6fe3a0'); nm.position.set(-1.6, 0.7, -h.w / 2 - 0.2); gr.add(nm);
      colliders.push({ t: 'b', x: GOLF.x0 + GOLF.len / 2, z: z0 - h.w / 2 - 0.04, hw: GOLF.len / 2 + 1.3, hd: 0.1, rot: 0 }, { t: 'b', x: GOLF.x0 + GOLF.len / 2, z: z0 + h.w / 2 + 0.04, hw: GOLF.len / 2 + 1.3, hd: 0.1, rot: 0 });
    });
    const sg = sign('MINI-GOLF', '3 TROUS · 3 HOLES', 4.6, 1.4, '#6fe3a0'); sg.position.set(GOLF.x0 + 8, Y0 + 2.8, GOLF.rows[0] - 4.2); group.add(sg); group.add(cyl(0.07, 0.07, 2.8, dark, GOLF.x0 + 5.8, Y0 + 1.4, GOLF.rows[0] - 4.2)); group.add(cyl(0.07, 0.07, 2.8, dark, GOLF.x0 + 10.2, Y0 + 1.4, GOLF.rows[0] - 4.2));
  }
  // ---- basket ----
  { const ct = tex(1024, 640, (g, W, H) => { g.fillStyle = '#2d6fb3'; g.fillRect(0, 0, W, H); g.fillStyle = '#b8532e'; g.fillRect(W * 0.62, H * 0.22, W * 0.38, H * 0.56); g.strokeStyle = '#f4efe2'; g.lineWidth = 6; g.strokeRect(12, 12, W - 24, H - 24); g.beginPath(); g.moveTo(W * 0.62, H * 0.22); g.lineTo(W, H * 0.22); g.moveTo(W * 0.62, H * 0.78); g.lineTo(W, H * 0.78); g.moveTo(W * 0.62, H * 0.22); g.lineTo(W * 0.62, H * 0.78); g.stroke(); g.beginPath(); g.arc(W * 0.62, H / 2, H * 0.28, -Math.PI / 2, Math.PI / 2, true); g.stroke(); g.beginPath(); g.arc(W * 0.98, H / 2, H * 0.44, Math.PI * 0.62, Math.PI * 1.38); g.stroke(); });
    const c = new THREE.Mesh(new THREE.PlaneGeometry(17, 10.6), new THREE.MeshStandardMaterial({ map: ct, roughness: 0.75 })); c.rotation.x = -Math.PI / 2; c.position.set(-60, Y0 + 0.05, 84); c.receiveShadow = true; group.add(c);
    const pole = cyl(0.11, 0.14, 3.6, dark, BASK.bx + 1.15, Y0 + 1.8, BASK.hz); group.add(pole); const arm = box(1.2, 0.12, 0.12, dark, BASK.bx + 0.55, Y0 + 3.4, BASK.hz); group.add(arm);
    const bb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.05, 1.8), new THREE.MeshStandardMaterial({ color: '#e8f1f7', transparent: true, opacity: 0.78, roughness: 0.15 })); bb.position.set(BASK.bx, Y0 + 3.5, BASK.hz); bb.castShadow = true; group.add(bb);
    const sq = box(0.03, 0.4, 0.6, std('#c8503a'), BASK.bx - 0.04, Y0 + 3.4, BASK.hz); group.add(sq);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.018, 8, 28), std('#e0642a', { metalness: 0.6 })); rim.rotation.x = Math.PI / 2; rim.position.set(BASK.hx, Y0 + BASK.hy, BASK.hz); group.add(rim);
    const net = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.13, 0.42, 14, 3, true), new THREE.MeshBasicMaterial({ color: '#f4f0e6', wireframe: true, transparent: true, opacity: 0.8 })); net.position.set(BASK.hx, Y0 + BASK.hy - 0.22, BASK.hz); group.add(net);
    colliders.push({ t: 'c', x: BASK.bx + 1.15, z: BASK.hz, r: 0.3 });
    const sg = sign('BASKET', '10 TIRS · 10 SHOTS', 3.6, 1.1, '#ff9f5a'); sg.position.set(-60, Y0 + 0.9, 79); sg.rotation.y = 0; group.add(sg); group.add(cyl(0.05, 0.05, 0.9, dark, -61.6, Y0 + 0.45, 79)); group.add(cyl(0.05, 0.05, 0.9, dark, -58.4, Y0 + 0.45, 79));
  }
  // ---- penalty ----
  { const lines = tex(1024, 1024, (g, W, H) => { g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 8; g.strokeRect(W * 0.28, H * 0.12, W * 0.7, H * 0.76); g.strokeRect(W * 0.7, H * 0.32, W * 0.28, H * 0.36); g.beginPath(); g.arc(W * 0.5, H / 2, H * 0.1, -0.95, 0.95); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(W * 0.5, H / 2, 6, 0, 7); g.fill(); });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(36, 36), new THREE.MeshBasicMaterial({ map: lines, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })); p.rotation.x = -Math.PI / 2; p.position.set(-24, Y0 + 0.02, 84); group.add(p);
    const goal = new THREE.Group(); goal.position.set(PEN.gx, Y0, PEN.gz); group.add(goal); const post = std('#f4f1e8', { metalness: 0.3 });
    for (const s of [-1, 1]) { goal.add(cyl(0.06, 0.06, 2.44, post, 0, 1.22, s * 3.66)); const tb = cyl(0.035, 0.035, 1.9, post, 0.95, 2.44, s * 3.66); tb.rotation.z = Math.PI / 2; goal.add(tb); const gb = cyl(0.035, 0.035, 1.9, post, 0.95, 0.04, s * 3.66); gb.rotation.z = Math.PI / 2; goal.add(gb); }
    const bar = cyl(0.06, 0.06, 7.32, post, 0, 2.44, 0); bar.rotation.x = Math.PI / 2; goal.add(bar);
    const netM = new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.45 });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(7.32, 2.44, 18, 6), netM); back.rotation.y = Math.PI / 2; back.position.set(1.9, 1.22, 0); goal.add(back); const top = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 7.32, 4, 18), netM); top.rotation.x = Math.PI / 2; top.position.set(0.95, 2.44, 0); goal.add(top);
    for (const s of [-1, 1]) { const sd = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 2.44, 4, 6), netM); sd.position.set(0.95, 1.22, s * 3.66); goal.add(sd); }
    colliders.push({ t: 'c', x: PEN.gx, z: PEN.gz - 3.66, r: 0.3 }, { t: 'c', x: PEN.gx, z: PEN.gz + 3.66, r: 0.3 }, { t: 'b', x: PEN.gx + 1.9, z: PEN.gz, hw: 0.2, hd: 3.7, rot: 0 });
    const sg = sign('PENALTY', '5 TIRS · 5 KICKS', 3.8, 1.15, '#ffffff'); sg.position.set(PEN.spot - 3, Y0 + 1.0, 74); group.add(sg); group.add(cyl(0.05, 0.05, 1.0, dark, PEN.spot - 4.6, Y0 + 0.5, 74)); group.add(cyl(0.05, 0.05, 1.0, dark, PEN.spot - 1.4, Y0 + 0.5, 74));
  }
  // ---- échecs ----
  { const T = 8 * CHESS.sq, bt = tex(1024, 1024, (g, W, H) => { const b = W * 0.04, s = (W - 2 * b) / 8; g.fillStyle = '#4a2f1b'; g.fillRect(0, 0, W, H); g.fillStyle = '#d9b45a'; g.fillRect(b - 6, b - 6, W - 2 * b + 12, H - 2 * b + 12); for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { g.fillStyle = (r + c) % 2 ? '#7a5230' : '#ecdcb6'; g.fillRect(b + c * s, b + r * s, s, s); } });
    const bd = new THREE.Mesh(new THREE.BoxGeometry(T * 1.08, 0.12, T * 1.08), [std('#3a2514'), std('#3a2514'), new THREE.MeshStandardMaterial({ map: bt, roughness: 0.5 }), std('#3a2514'), std('#3a2514'), std('#3a2514')]); bd.position.set(CHESS.x, Y0 + 0.06, CHESS.z); bd.receiveShadow = true; group.add(bd);
    const sg = sign('ÉCHECS', 'TOI : BLANCS · YOU: WHITE', 4.4, 1.2, '#e2c275'); sg.position.set(CHESS.x, Y0 + 1.1, CHESS.z - 6.2); group.add(sg); group.add(cyl(0.05, 0.05, 1.1, dark, CHESS.x - 2, Y0 + 0.55, CHESS.z - 6.2)); group.add(cyl(0.05, 0.05, 1.1, dark, CHESS.x + 2, Y0 + 0.55, CHESS.z - 6.2));
    for (const s of [-1, 1]) group.add(box(1.8, 0.45, 0.5, std('#6b4a2b'), CHESS.x + s * 3.2, Y0 + 0.25, CHESS.z + 6.0)); }
  const chessG = chessSet(CHESS, Y0); group.add(chessG);
  // ---- balançoire ----
  const saw = new THREE.Group(); saw.position.set(SAW.x, Y0, SAW.z); group.add(saw);
  { const base = new THREE.Mesh(new THREE.CylinderGeometry(0.0, 0.7, 0.9, 4), std('#b84a3a')); base.position.y = 0.45; base.rotation.y = Math.PI / 4; base.castShadow = true; saw.add(base);
    const plank = new THREE.Group(); plank.position.y = 0.95; saw.add(plank); saw.userData.plank = plank;
    plank.add(box(6.4, 0.14, 0.62, std('#d9a04a'), 0, 0, 0)); for (const s of [-1, 1]) { plank.add(box(0.5, 0.06, 0.5, std('#2f7fd6'), s * 2.7, 0.1, 0)); plank.add(box(0.05, 0.4, 0.5, dark, s * 2.2, 0.28, 0)); plank.add(cyl(0.02, 0.02, 0.5, dark, s * 2.2, 0.5, 0)); plank.children[plank.children.length - 1].rotation.x = Math.PI / 2; }
    colliders.push({ t: 'c', x: SAW.x, z: SAW.z, r: 0.8 });
    const sg = sign('ÉQUILIBRE', 'BASCULE · SEE-SAW', 3.8, 1.1, '#6fb3ff'); sg.position.set(SAW.x, Y0 + 2.9, SAW.z - 4.2); group.add(sg); group.add(cyl(0.05, 0.05, 2.9, dark, SAW.x - 1.6, Y0 + 1.45, SAW.z - 4.2)); group.add(cyl(0.05, 0.05, 2.9, dark, SAW.x + 1.6, Y0 + 1.45, SAW.z - 4.2));
  }
  // ---- lampadaires : de vrais halos lumineux la nuit (sans lumière dynamique) ----
  const poolTex = tex(128, 128, (g, W, H) => { const r = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2); r.addColorStop(0, 'rgba(255,226,160,0.95)'); r.addColorStop(0.45, 'rgba(255,210,140,0.35)'); r.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = r; g.fillRect(0, 0, W, H); });
  const poolM = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }), headM = new THREE.MeshStandardMaterial({ color: '#fff3d0', emissive: '#ffd98a', emissiveIntensity: 0.2, roughness: 0.4 });
  for (const [x, z, r] of [[-130, 83, 8], [-130, 93.5, 8], [-100, 73.7, 8.5], [-100, 83.2, 8.5], [-60, 76, 9], [-60, 92.5, 9], [-26, 72, 10], [-26, 96, 10], [14.5, 84, 8], [29.5, 84, 8], [55, 91, 8.5], [-5.5, 70, 8]]) {
    group.add(cyl(0.07, 0.09, 4.2, dark, x, Y0 + 2.1, z, 8)); const hd = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8), headM); hd.position.set(x, Y0 + 4.3, z); group.add(hd);
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), poolM); pool.rotation.x = -Math.PI / 2; pool.position.set(x, Y0 + 0.09, z); pool.renderOrder = 3; group.add(pool);
    colliders.push({ t: 'c', x, z, r: 0.22 });
  }
  // ---- repères lumineux au sol devant chaque jeu ----
  const markM = new THREE.MeshBasicMaterial({ color: '#e2c275', transparent: true, opacity: 0.65, depthWrite: false, side: THREE.DoubleSide });
  const marks = STATIONS.map((s) => { const g = new THREE.Group(); const ring = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.2, 40), markM); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; g.add(ring); const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8, 1, true), markM); beam.position.y = 1.3; g.add(beam); g.position.set(s.x, Y0, s.z); group.add(g); return g; });
  return {
    group, colliders, marks,
    setNight(n) { SIGN_MATS.forEach((m) => { m.emissiveIntensity = 0.3 + n * 1.3; }); poolM.opacity = n * 0.6; headM.emissiveIntensity = 0.2 + n * 3.2; },
    update(t, hide) { marks.forEach((m, i) => { m.visible = !hide; m.children[0].scale.setScalar(1 + 0.08 * Math.sin(t * 2.4 + i)); m.children[1].material.opacity = 0.45 + 0.2 * Math.sin(t * 2 + i); }); },
    saw: saw.userData.plank, sawGroup: saw, chessSet: chessG,
  };
}

/* ================== sessions de jeu ================== */
const fmt = (s) => `${s.toFixed(1)} s`;

const meterUI = (env, v, lo = null, hi = null) => env.ui.meter(v, lo, hi);

/* ---- basket ---- */
function basketGame(env, world) {
  const { ui, audio, T } = env, S = (fr, en) => T(fr, en);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14), new THREE.MeshStandardMaterial({ map: ballTex('#e4742a', '#2a1408'), roughness: 0.65 })); ball.castShadow = true; world.add(ball);
  const st = { shots: 0, score: 0, streak: 0, best: 0, x: -60.5, z: 84, phase: 'aim', t: 0, power: 0, dir: 1, vel: V3(), pos: V3(), sweet: 0.5, done: false, msgT: 0, passed: false, over: false };
  const hoop = V3(BASK.hx, Y0 + BASK.hy, BASK.hz), cam = { p: V3(), l: V3(), fov: 58 };
  const dist = () => Math.hypot(hoop.x - st.x, hoop.z - st.z) - 0.45, v0 = (D) => { const th = 0.9, dy = hoop.y - (Y0 + 1.95); return Math.sqrt(9.8 * D * D / (2 * Math.cos(th) ** 2 * (D * Math.tan(th) - dy))); };
  const speedOf = (p) => 6.4 + p * 6.4;      // puissance 0..1 → m/s
  const sweetP = () => (v0(dist()) - 6.4) / 6.4;
  const holdPos = () => ball.position.set(st.x + 0.45, Y0 + 1.5, st.z);
  const status = () => ui.status(`${S('Tirs', 'Shots')} <b>${st.shots}</b>/10 · ${S('Paniers', 'Baskets')} <b>${st.score}</b>${st.streak > 1 ? ` · 🔥 ×${st.streak}` : ''}`);
  holdPos(); status();
  ui.show({ title: S('Basket', 'Basketball'), help: S('Flèches : se placer · Maintenir Espace : armer · Relâcher : tirer. Visez la zone dorée.', 'Arrows: move · Hold Space: charge · Release: shoot. Aim for the gold zone.'), act: S('Tirer', 'Shoot') });
  const shoot = (p) => {
    st.phase = 'fly'; st.passed = false; st.t = 0; const sp = speedOf(p), th = 0.9, dx = hoop.x - st.x, dz = hoop.z - st.z, d = Math.hypot(dx, dz), ux = dx / d, uz = dz / d;
    const err = rnd(-0.035, 0.035) * (0.4 + Math.abs(p - sweetP()) * 4);
    st.pos.set(st.x + 0.45 * ux, Y0 + 1.95, st.z + 0.45 * uz); st.vel.set(Math.cos(th) * sp * ux - uz * err * sp, Math.sin(th) * sp, Math.cos(th) * sp * uz + ux * err * sp); st.shots++; audio.sfx('bounce'); status();
  };
  const finish = () => { st.over = true; ui.banner(`${S('Terminé', 'Finished')} · <b>${st.score}</b>/10`, S(st.score >= 8 ? 'Quel tireur !' : st.score >= 5 ? 'Beau match !' : 'On recommence ?', st.score >= 8 ? 'What a shooter!' : st.score >= 5 ? 'Nice game!' : 'Another go?')); audio.sfx(st.score >= 5 ? 'win' : 'lose'); };
  return {
    cam, st,
    update(dt, g) {
      st.t += dt; if (st.msgT > 0) { st.msgT -= dt; if (st.msgT <= 0) ui.banner(null); }
      if (st.over) { if (g.pressed) { st.shots = 0; st.score = 0; st.streak = 0; st.over = false; st.phase = 'aim'; ui.banner(null); holdPos(); status(); } }
      else if (st.phase === 'aim') {
        st.x = clamp(st.x + g.z * 3.4 * dt, -66, -56); st.z = clamp(st.z + g.x * 3.4 * dt, 79.5, 88.5); holdPos(); st.sweet = sweetP();
        if (g.act) { st.power = clamp(st.power + st.dir * dt * 0.8, 0, 1); if (st.power >= 1 || st.power <= 0) st.dir *= -1; meterUI(env, st.power, st.sweet - 0.045, st.sweet + 0.045); }
        else { if (g.released && st.power > 0.02) { shoot(st.power); } st.power = 0; meterUI(env, 0, st.sweet - 0.045, st.sweet + 0.045); }
      } else if (st.phase === 'fly') {
        const sub = 4; for (let k = 0; k < sub; k++) {
          const h = dt / sub, py = st.pos.y; st.vel.y -= 9.8 * h; st.pos.addScaledVector(st.vel, h);
          // panneau : rebond
          if (st.vel.x > 0 && st.pos.x > BASK.bx - 0.05 && Math.abs(st.pos.z - BASK.hz) < 0.95 && st.pos.y > Y0 + 2.95 && st.pos.y < Y0 + 4.05) { st.pos.x = BASK.bx - 0.05; st.vel.x *= -0.55; st.vel.y *= 0.8; audio.sfx('bounce'); }
          // plan de l'anneau
          if (!st.passed && py > hoop.y && st.pos.y <= hoop.y && st.vel.y < 0) { st.passed = true; const d = Math.hypot(st.pos.x - hoop.x, st.pos.z - hoop.z);
            if (d < 0.17) { st.score++; st.streak++; audio.sfx('swish'); ui.banner(S(st.streak > 2 ? `🔥 Série de ${st.streak} !` : 'Panier !', st.streak > 2 ? `🔥 ${st.streak} in a row!` : 'Swish!'), ''); st.msgT = 1.0; st.vel.x *= 0.1; st.vel.z *= 0.1; }
            else if (d < 0.3) { if (Math.random() < 0.5) { st.score++; st.streak++; audio.sfx('swish'); ui.banner(S('Ça rentre sur l’anneau !', 'In off the rim!'), ''); st.msgT = 1.0; st.vel.x *= 0.1; st.vel.z *= 0.1; } else { audio.sfx('bounce'); st.streak = 0; st.vel.y = Math.abs(st.vel.y) * 0.5; st.vel.x += rnd(-1.2, 1.2); st.vel.z += rnd(-1.2, 1.2); ui.banner(S('Sur l’anneau…', 'Rim out…'), ''); st.msgT = 0.9; } }
            else st.streak = 0;
            status(); }
          if (st.pos.y < Y0 + 0.12) { st.pos.y = Y0 + 0.12; if (Math.abs(st.vel.y) > 1.2) { st.vel.y *= -0.55; audio.sfx('bounce'); } else st.vel.y = 0; st.vel.x *= 0.96; st.vel.z *= 0.96; }
        }
        ball.position.copy(st.pos); ball.rotation.x += dt * 8;
        if ((st.t > 3.2) || (st.pos.y <= Y0 + 0.13 && Math.hypot(st.vel.x, st.vel.z) < 0.4 && st.t > 0.8)) { if (!st.passed) st.streak = 0; if (st.shots >= 10) finish(); else { st.phase = 'aim'; holdPos(); } }
      }
      const fx = hoop.x - st.x, fz = hoop.z - st.z, fl = Math.hypot(fx, fz), ux = fx / fl, uz = fz / fl;
      cam.p.set(st.x - ux * 3.2 - uz * 1.7, Y0 + 2.7, st.z - uz * 3.2 + ux * 1.7); cam.l.set(lerp(st.x, hoop.x, 0.6), Y0 + 2.5, lerp(st.z, hoop.z, 0.6)); cam.fov = 54;
      return { stand: [st.x, st.z, Math.atan2(fx, fz)] };
    },
    end() { world.remove(ball); },
  };
}

/* ---- penalty ---- */
function penaltyGame(env, world) {
  const { ui, audio, T } = env, S = (fr, en) => T(fr, en);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 14), new THREE.MeshStandardMaterial({ map: ballTex('#f4f1e8', '#1a1a1a'), roughness: 0.6 })); ball.castShadow = true; world.add(ball);
  const keeper = new THREE.Group(); { const jm = std('#e8742a'), sk = std('#c98f6a'); const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.85, 4, 10), jm); body.position.y = 1.2; keeper.add(body); const hd = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), sk); hd.position.y = 1.98; keeper.add(hd); for (const s of [-1, 1]) { const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.7, 4, 8), jm); a.position.set(0, 1.55, s * 0.42); a.rotation.x = s * 1.0; a.name = 'arm' + s; keeper.add(a); const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.75, 4, 8), std('#1a2a4a')); l.position.set(0, 0.45, s * 0.14); keeper.add(l); const gl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), std('#e2c275')); gl.position.set(0, 1.9, s * 0.78); gl.name = 'glove' + s; keeper.add(gl); } keeper.traverse((o) => { if (o.isMesh) o.castShadow = true; }); world.add(keeper); }
  const reticle = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.3, 28), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.9, depthTest: false })); reticle.renderOrder = 10; reticle.rotation.y = Math.PI / 2; world.add(reticle);
  const st = { kick: 0, goals: 0, u: 0, v: 1.2, phase: 'aim', t: 0, power: 0, dir: 1, from: V3(), to: V3(), dur: 0.6, dive: 0, diveT: 0, saved: false, outcome: '', over: false, msgT: 0 };
  const spot = V3(PEN.spot, Y0 + 0.11, PEN.gz), goalX = PEN.gx, cam = { p: V3(PEN.spot - 4.4, Y0 + 1.9, PEN.gz), l: V3(goalX, Y0 + 1.1, PEN.gz), fov: 54 };
  const status = () => ui.status(`${S('Tir', 'Kick')} <b>${Math.min(st.kick + (st.phase === 'aim' ? 1 : 0), 5)}</b>/5 · ${S('Buts', 'Goals')} <b>${st.goals}</b>`);
  const reset = () => { ball.position.copy(spot); keeper.position.set(goalX - 0.05, Y0, PEN.gz); keeper.rotation.set(0, 0, 0); keeper.children.forEach((c) => { if (c.name.startsWith('arm')) c.rotation.x = Number(c.name.slice(3)) * 1.0; }); st.phase = 'aim'; st.dive = 0; st.diveT = 0; status(); };
  reset();
  ui.show({ title: S('Penalty', 'Penalty kick'), help: S('Flèches : viser · Maintenir Espace : armer · Relâcher : tirer. Trop fort = au-dessus !', 'Arrows: aim · Hold Space: charge · Release: shoot. Too hard = over the bar!'), act: S('Tirer', 'Shoot') });
  const kick = (p) => {
    st.phase = 'fly'; st.t = 0; audio.sfx('kick'); const hi = p > 0.88, weak = p < 0.28;
    let u = st.u + rnd(-0.12, 0.12) * (0.4 + p), v = st.v + (hi ? (p - 0.88) * 14 : 0) + rnd(-0.1, 0.1);
    const pick = Math.random(), centre = Math.abs(st.u) < 0.7 && pick < 0.28; st.dive = centre ? 0 : (st.u > 0 ? (Math.random() < 0.62 ? 1 : -1) : (Math.random() < 0.62 ? -1 : 1)) * (Math.random() < 0.15 ? 0 : 1); if (Math.random() < 0.18) st.dive = Math.random() < 0.5 ? -1 : 1;
    const ku = st.dive * 2.5, reach = (weak ? 1.7 : 1.25) * (p > 0.75 ? 0.65 : 1);
    st.saved = !hi && v < 2.25 && Math.abs(u - ku) < reach && Math.abs(u) < 3.4;
    st.outcome = hi && v > 2.44 ? 'over' : Math.abs(u) > 3.74 ? 'wide' : (Math.abs(Math.abs(u) - 3.66) < 0.14 && v < 2.5) ? 'post' : st.saved ? 'saved' : v > 2.44 ? 'over' : 'goal';
    st.from.copy(spot); st.to.set(goalX + (st.outcome === 'goal' || st.outcome === 'saved' ? 1.1 : 0.2), Y0 + clamp(v, 0.15, 3.2), PEN.gz + u); st.dur = lerp(0.85, 0.42, clamp(p, 0, 1)); st.diveT = 0; st.kick++; status();
  };
  const end = () => { st.over = true; ui.banner(`${S('Fin', 'Done')} · <b>${st.goals}</b>/5`, S(st.goals >= 4 ? 'Sang-froid de champion !' : st.goals >= 2 ? 'Pas mal du tout !' : 'Le gardien était en forme…', st.goals >= 4 ? 'Cool as a champion!' : st.goals >= 2 ? 'Not bad at all!' : 'The keeper was on form…')); audio.sfx(st.goals >= 3 ? 'win' : 'lose'); };
  return {
    cam, st,
    update(dt, g) {
      st.t += dt; if (st.msgT > 0) { st.msgT -= dt; if (st.msgT <= 0) ui.banner(null); }
      if (st.over) { if (g.pressed) { st.kick = 0; st.goals = 0; st.over = false; ui.banner(null); reset(); } }
      else if (st.phase === 'aim') {
        st.u = clamp(st.u + g.x * 3.2 * dt, -3.4, 3.4); st.v = clamp(st.v + g.z * 2.0 * dt, 0.2, 2.3);
        reticle.position.set(goalX - 0.15, Y0 + st.v, PEN.gz + st.u); reticle.visible = true;
        if (g.act) { st.power = clamp(st.power + st.dir * dt * 0.95, 0, 1); if (st.power >= 1 || st.power <= 0) st.dir *= -1; meterUI(env, st.power, 0.5, 0.8); } else { if (g.released && st.power > 0.03) { reticle.visible = false; kick(st.power); } st.power = 0; meterUI(env, 0, 0.5, 0.8); }
      } else if (st.phase === 'fly') {
        const s = clamp(st.t / st.dur, 0, 1); ball.position.lerpVectors(st.from, st.to, s); ball.position.y += Math.sin(s * Math.PI) * 0.25; ball.rotation.z += dt * 18;
        // le gardien plonge
        if (st.t > 0.12) { st.diveT = clamp((st.t - 0.12) / 0.45, 0, 1); const k = 1 - (1 - st.diveT) ** 2; keeper.position.z = PEN.gz + st.dive * 2.5 * k; keeper.position.y = Y0 + (st.dive ? Math.sin(st.diveT * Math.PI) * 0.5 : 0); keeper.rotation.x = st.dive * k * 1.25; }
        if (s >= 1) {
          st.phase = 'res'; st.t = 0;
          if (st.outcome === 'goal') { st.goals++; audio.sfx('cheer'); ui.banner(S('BUUUT !', 'GOAL!'), ''); } else if (st.outcome === 'saved') { audio.sfx('lose'); ui.banner(S('Arrêt du gardien !', 'Saved!'), ''); } else if (st.outcome === 'post') { audio.sfx('bounce'); ui.banner(S('Poteau !', 'Off the post!'), ''); } else { audio.sfx('lose'); ui.banner(S(st.outcome === 'over' ? 'Au-dessus…' : 'À côté…', st.outcome === 'over' ? 'Over the bar…' : 'Wide…'), ''); }
          st.msgT = 1.6; status();
        }
      } else if (st.phase === 'res') {
        if (st.outcome === 'goal') ball.position.x = Math.min(ball.position.x + dt * 0.6, goalX + 1.7);
        if (st.t > 1.8) { if (st.kick >= 5) end(); else reset(); }
      }
      return { stand: [spot.x - 1, PEN.gz, Math.PI / 2] };
    },
    end() { world.remove(ball); world.remove(keeper); world.remove(reticle); },
  };
}

/* ---- bowling ---- */
function bowlingGame(env, world) {
  const { ui, audio, T } = env, S = (fr, en) => T(fr, en);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 14), new THREE.MeshPhysicalMaterial({ color: '#10213f', metalness: 0.3, roughness: 0.12, clearcoat: 1 })); ball.castShadow = true; world.add(ball);
  const pinGeo = new THREE.LatheGeometry([[0, 0], [0.05, 0], [0.058, 0.04], [0.045, 0.14], [0.03, 0.22], [0.034, 0.3], [0.05, 0.34], [0.055, 0.38], [0.04, 0.42], [0.0, 0.43]].map(([r, y]) => new THREE.Vector2(r, y)), 12);
  const pinMat = std('#f6f3ea', { roughness: 0.3 }), bandMat = std('#d12a2a');
  const pins = []; const RP = 0.075;
  const layout = []; for (let k = 0; k < 4; k++) for (let i = 0; i <= k; i++) layout.push([BOWL.headX - k * 0.27, BOWL.z + (i - k / 2) * 0.31]);
  layout.forEach(([x, z]) => { const m = new THREE.Mesh(pinGeo, pinMat); m.castShadow = true; world.add(m); const band = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.049, 0.03, 12), bandMat); band.position.y = 0.3; m.add(band); pins.push({ m, x0: x, z0: z, x, z, vx: 0, vz: 0, down: false, fall: 0, snd: false, dirSet: false, dx: 1, dz: 0 }); });
  const st = { frame: 1, roll: 1, phase: 'aim', z: BOWL.z, ang: 0, power: 0, dir: 1, bx: BOWL.x0 + 1, bz: BOWL.z, bvx: 0, bvz: 0, t: 0, score: 0, rollPins: 0, over: false, msgT: 0, inGutter: false, waited: 0 };
  const cam = { p: V3(), l: V3(), fov: 52 };
  const aimLine = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.01, 1), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.75, depthTest: false })); aimLine.renderOrder = 10; world.add(aimLine);
  const resetPins = (all) => pins.forEach((p) => {
    if (all) { p.down = false; p.fall = 0; p.snd = false; p.dirSet = false; }
    if (p.down) { p.m.visible = false; p.vx = p.vz = 0; return; }
    p.x = p.x0; p.z = p.z0; p.vx = p.vz = 0; p.fall = 0; p.m.quaternion.identity(); p.m.visible = true; p.m.position.set(p.x, Y0 + 0.07, p.z);
  });
  const pocket = () => BOWL.z + 0.07, autoAng = () => Math.atan2(pocket() - st.z, BOWL.headX - (BOWL.x0 + 1));
  const placeBall = () => { st.bx = BOWL.x0 + 1; st.bz = st.z; ball.position.set(st.bx, Y0 + 0.21, st.bz); ball.visible = true; };
  const status = () => ui.status(`${S('Manche', 'Frame')} <b>${st.frame}</b>/3 · ${S('Points', 'Score')} <b>${st.score}</b> · ${S('Boule', 'Roll')} ${st.roll}/2`);
  const sync = () => pins.forEach((p) => { if (p.m.visible) p.m.position.set(p.x, Y0 + 0.07 + 0.045 * p.fall, p.z); });
  resetPins(true); sync(); placeBall(); status();
  ui.show({ title: 'Bowling', help: S('Gauche/droite : se placer · Maintenir Espace : armer la puissance · Relâcher : lancer. Visez la zone dorée !', 'Left/right: position · Hold Space: charge power · Release: roll. Aim for the gold zone!'), act: S('Lancer', 'Roll') });
  const throwBall = (p) => {
    st.phase = 'roll'; st.t = 0; const sp = 7 + p * 7, err = (Math.random() * 2 - 1) * 0.075 * clamp(Math.abs(p - 0.7) * 3.2, 0.08, 1.7), a = autoAng() + err;
    st.bvx = Math.cos(a) * sp; st.bvz = Math.sin(a) * sp; st.inGutter = false; audio.sfx('roll');
  };
  const afterRoll = () => {
    const downNow = pins.filter((p) => p.down).length, gained = downNow - st.rollPins; st.rollPins = downNow; st.score += gained;
    const strike = st.roll === 1 && downNow === 10, spare = st.roll === 2 && downNow === 10;
    if (strike) { st.score += 5; ui.banner('STRIKE !', ''); audio.sfx('cheer'); st.msgT = 1.6; } else if (spare) { st.score += 3; ui.banner('SPARE !', ''); audio.sfx('win'); st.msgT = 1.4; } else if (gained === 0) { ui.banner(S('Rien de renversé…', 'Missed everything…'), ''); st.msgT = 1.0; }
    if (strike || st.roll === 2) {
      if (st.frame >= 3) { st.over = true; ui.banner(`${S('Terminé', 'Finished')} · <b>${st.score}</b> ${S('points', 'points')}`, S('Rejouer : Espace', 'Play again: Space')); audio.sfx(st.score >= 24 ? 'win' : 'lose'); st.phase = 'end'; status(); return; }
      st.frame++; st.roll = 1; st.rollPins = 0; resetPins(true);
    } else { st.roll = 2; resetPins(false); }
    st.phase = 'aim'; placeBall(); sync(); status();
  };
  const bounce = (a, b, ra, rb, ma, mb) => { // collision entre deux disques
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-6; if (d >= ra + rb) return false;
    const nx = dx / d, nz = dz / d, over = ra + rb - d; a.x -= nx * over * (mb / (ma + mb)); a.z -= nz * over * (mb / (ma + mb)); b.x += nx * over * (ma / (ma + mb)); b.z += nz * over * (ma / (ma + mb));
    const rv = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz; if (rv > 0) return true; const j = -(1 + 0.75) * rv / (1 / ma + 1 / mb); a.vx -= (j / ma) * nx; a.vz -= (j / ma) * nz; b.vx += (j / mb) * nx; b.vz += (j / mb) * nz; return true;
  };
  const B = { x: 0, z: 0, vx: 0, vz: 0 }, AX = V3();
  const animPins = (dt) => {
    let snd = false;
    for (const p of pins) {
      if (!p.down || !p.m.visible) continue;
      if (!p.dirSet) { const sp = Math.hypot(p.vx, p.vz); if (sp > 0.08) { p.dx = p.vx / sp; p.dz = p.vz / sp; } else { p.dx = 1; p.dz = 0; } p.dirSet = true; }
      if (p.fall < 1) { p.fall = Math.min(1, p.fall + dt * 3.4); AX.set(p.dz, 0, -p.dx); p.m.quaternion.setFromAxisAngle(AX, p.fall * Math.PI / 2); if (!p.snd) { p.snd = true; snd = true; } }
    }
    if (snd) audio.sfx('pins');
  };
  const drift = (dt) => { for (const p of pins) { if (!p.m.visible || (!p.vx && !p.vz)) continue; p.x += p.vx * dt; p.z += p.vz * dt; const f = Math.exp(-2.4 * dt); p.vx *= f; p.vz *= f; if (Math.hypot(p.vx, p.vz) < 0.04) p.vx = p.vz = 0; } };
  return {
    cam, st,
    update(dt, g) {
      if (st.msgT > 0) { st.msgT -= dt; if (st.msgT <= 0 && !st.over) ui.banner(null); }
      aimLine.visible = false;
      if (st.phase === 'end') { if (g.pressed) { st.frame = 1; st.roll = 1; st.score = 0; st.rollPins = 0; st.over = false; resetPins(true); sync(); st.phase = 'aim'; placeBall(); ui.banner(null); status(); } }
      else if (st.phase === 'aim') {
        st.z = clamp(st.z + g.x * 1.5 * dt, BOWL.z - 0.8, BOWL.z + 0.8); placeBall();
        const a = autoAng(), len = BOWL.headX - st.bx; aimLine.visible = true; aimLine.scale.set(1, 1, len / Math.cos(a)); aimLine.position.set(st.bx + len / 2, Y0 + 0.09, st.bz + Math.tan(a) * len / 2); aimLine.rotation.y = Math.atan2(Math.cos(a), Math.sin(a));
        if (g.act) { st.power = clamp(st.power + st.dir * dt * 0.9, 0, 1); if (st.power >= 1 || st.power <= 0) st.dir *= -1; env.ui.meter(st.power, 0.55, 0.85); } else { if (g.released && st.power > 0.05) throwBall(st.power); st.power = 0; env.ui.meter(0, 0.55, 0.85); }
      } else if (st.phase === 'roll') {
        st.t += dt; const sub = 6; for (let k = 0; k < sub; k++) {
          const h = dt / sub; st.bx += st.bvx * h; st.bz += st.bvz * h;
          const off = st.bz - BOWL.z; if (!st.inGutter && Math.abs(off) > 1.18 && st.bx < BOWL.headX + 3) { st.inGutter = true; st.bvz = 0; st.bvx *= 0.9; }
          if (st.inGutter) st.bz = BOWL.z + Math.sign(st.bz - BOWL.z || 1) * 1.32;
          if (!st.inGutter) { B.x = st.bx; B.z = st.bz; B.vx = st.bvx; B.vz = st.bvz; for (const p of pins) { if (!p.m.visible) continue; if (bounce(B, p, 0.14, RP, 5.5, 1.5)) p.down = true; } st.bx = B.x; st.bz = B.z; st.bvx = B.vx; st.bvz = B.vz; }
          for (let i = 0; i < pins.length; i++) {
            const p = pins[i]; if (!p.m.visible) continue;
            if (p.vx || p.vz) { p.x += p.vx * h; p.z += p.vz * h; const f = Math.exp(-1.7 * h); p.vx *= f; p.vz *= f; if (Math.hypot(p.vx, p.vz) < 0.05) p.vx = p.vz = 0; }
            for (let j = i + 1; j < pins.length; j++) { const q = pins[j]; if (!q.m.visible) continue; if (bounce(p, q, RP, RP, 1.5, 1.5)) { if (Math.hypot(p.vx, p.vz) > 0.35) p.down = true; if (Math.hypot(q.vx, q.vz) > 0.35) q.down = true; } }
            if (p.x > BOWL.x1 + 0.9) { p.x = BOWL.x1 + 0.9; p.vx *= -0.2; }
          }
        }
        animPins(dt); ball.position.set(st.bx, Y0 + 0.21, st.bz); ball.rotation.z -= dt * 10; sync();
        if (st.bx > BOWL.x1 + 0.9 || Math.hypot(st.bvx, st.bvz) < 0.4 || st.t > 6) { st.bvx = st.bvz = 0; if (st.bx > BOWL.x1 + 0.2) ball.visible = false; st.waited = 0; st.phase = 'settle'; }
      } else if (st.phase === 'settle') {
        st.waited += dt; drift(dt); animPins(dt); sync();
        if (st.waited > 1.5) afterRoll();
      }
      const fwd = st.phase === 'roll' ? clamp(st.bx - 3.4, BOWL.x0 - 2.2, BOWL.headX - 3.4) : BOWL.x0 - 2.2;
      cam.p.set(fwd, Y0 + 1.5, lerp(st.z, BOWL.z, 0.55)); cam.l.set(BOWL.headX + 1.4, Y0 + 0.2, BOWL.z); cam.fov = st.phase === 'roll' ? 50 : 54;
      return { stand: [BOWL.x0 + 0.1, st.z, Math.PI / 2], hideChar: st.phase === 'roll' };
    },
    end() { world.remove(ball); pins.forEach((p) => world.remove(p.m)); world.remove(aimLine); },
  };
}

/* ---- mini-golf ---- */
function golfGame(env, world) {
  const { ui, audio, T } = env, S = (fr, en) => T(fr, en);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3 })); ball.castShadow = true; world.add(ball);
  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.4, 3), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.9, depthTest: false })); arrow.renderOrder = 10; world.add(arrow);
  const line = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.01, 1), new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.8, depthTest: false })); line.renderOrder = 10; world.add(line);
  const H = GOLF.holes, st = { said: false, h: 0, strokes: [0, 0, 0], total: 0, ang: 0, power: 0, dir: 1, phase: 'aim', x: 0, z: 0, vx: 0, vz: 0, over: false, msgT: 0, t: 0 };
  const cam = { p: V3(), l: V3(), fov: 56 }, holePos = () => [GOLF.len - 1, 0];
  const wallsOf = (i) => { const h = H[i], w = h.w / 2; return [[-1.2, -w, GOLF.len + 1.2, -w], [-1.2, w, GOLF.len + 1.2, w], [-1.2, -w, -1.2, w], [GOLF.len + 1.2, -w, GOLF.len + 1.2, w], ...h.walls]; };
  const place = () => { st.x = 0; st.z = 0; st.vx = st.vz = 0; st.ang = 0; st.phase = 'aim'; status(); };
  const status = () => ui.status(`${S('Trou', 'Hole')} <b>${st.h + 1}</b>/3 · PAR ${H[st.h].par} · ${S('Coups', 'Strokes')} <b>${st.strokes[st.h]}</b>`);
  place();
  ui.show({ title: 'Mini-golf', help: S('Gauche/droite : orienter · Maintenir Espace : armer · Relâcher : frapper.', 'Left/right: aim · Hold Space: charge · Release: putt.'), act: S('Frapper', 'Putt') });
  const toW = (u, v) => [GOLF.x0 + u, GOLF.rows[st.h] + v];
  return {
    cam, st,
    update(dt, g) {
      st.t += dt; if (st.msgT > 0) { st.msgT -= dt; if (st.msgT <= 0 && !st.over) ui.banner(null); }
      const wl = wallsOf(st.h), hole = holePos();
      if (st.over) { if (g.pressed) { st.h = 0; st.strokes = [0, 0, 0]; st.over = false; ui.banner(null); place(); } }
      else if (st.phase === 'aim') {
        st.ang += g.x * 1.2 * dt; st.ang = clamp(st.ang, -1.4, 1.4);
        if (g.act) { st.power = clamp(st.power + st.dir * dt * 0.9, 0, 1); if (st.power >= 1 || st.power <= 0) st.dir *= -1; meterUI(env, st.power, null, null); } else { if (g.released && st.power > 0.03) { const sp = 1.2 + st.power * 10; st.vx = Math.cos(st.ang) * sp; st.vz = Math.sin(st.ang) * sp; st.strokes[st.h]++; st.phase = 'roll'; audio.sfx('kick'); status(); } st.power = 0; meterUI(env, 0, null, null); }
      } else if (st.phase === 'roll') {
        const sub = 6; for (let k = 0; k < sub; k++) {
          const h = dt / sub; st.x += st.vx * h; st.z += st.vz * h;
          for (const [x1, z1, x2, z2] of wl) { const dx = x2 - x1, dz = z2 - z1, l2 = dx * dx + dz * dz, tt = clamp(((st.x - x1) * dx + (st.z - z1) * dz) / l2, 0, 1), px = x1 + dx * tt, pz = z1 + dz * tt, ex = st.x - px, ez = st.z - pz, d = Math.hypot(ex, ez), rr = 0.06 + 0.04; if (d < rr && d > 1e-5) { const nx = ex / d, nz = ez / d; st.x = px + nx * rr; st.z = pz + nz * rr; const vn = st.vx * nx + st.vz * nz; if (vn < 0) { st.vx -= 1.78 * vn * nx; st.vz -= 1.78 * vn * nz; if (vn < -0.6) audio.sfx('bounce'); } } }
          const f = Math.exp(-1.05 * h); st.vx *= f; st.vz *= f; const sp = Math.hypot(st.vx, st.vz);
          const dh = Math.hypot(st.x - hole[0], st.z - hole[1]); if (dh < 0.13 && sp < 3.0) { st.phase = 'in'; st.t = 0; st.said = false; st.vx = st.vz = 0; st.x = hole[0]; st.z = hole[1]; audio.sfx('swish'); break; }
          if (sp < 0.1) { st.vx = st.vz = 0; st.phase = 'aim'; const hx = hole[0] - st.x, hz = hole[1] - st.z; st.ang = Math.atan2(hz, hx); status(); break; }
        }
        if (st.strokes[st.h] >= 7 && st.phase === 'aim') { st.phase = 'in'; st.t = 0; st.said = true; ui.banner(S('Trop de coups — on passe !', 'Too many strokes — moving on!'), ''); st.msgT = 1.2; }
      } else if (st.phase === 'in') {
        ball.scale.setScalar(Math.max(0.01, 1 - st.t * 2.2));
        if (!st.said) { st.said = true; const s = st.strokes[st.h], par = H[st.h].par; ui.banner(s === 1 ? S('TROU EN UN !', 'HOLE IN ONE!') : s < par ? S('Birdie !', 'Birdie!') : s === par ? S('Par !', 'Par!') : S(`+${s - par} au-dessus du par`, `+${s - par} over par`), ''); st.msgT = 1.8; audio.sfx(s <= par ? 'win' : 'move'); }
        if (st.t > 1.9) { ball.scale.setScalar(1); ui.banner(null); if (st.h >= 2) { const tot = st.strokes.reduce((a, b) => a + b, 0), par = H.reduce((a, b) => a + b.par, 0); st.over = true; ui.banner(`${S('Parcours terminé', 'Course complete')} · <b>${tot}</b> ${S('coups', 'strokes')} (PAR ${par})`, S('Rejouer : Espace', 'Play again: Space')); audio.sfx(tot <= par + 1 ? 'win' : 'lose'); st.phase = 'end'; } else { st.h++; place(); } }
      }
      const [wx, wz] = toW(st.x, st.z); ball.position.set(wx, Y0 + 0.14, wz);
      const aimLen = 0.9 + st.power * 2.2; arrow.visible = line.visible = st.phase === 'aim' && !st.over; const dx = Math.cos(st.ang), dz = Math.sin(st.ang);
      arrow.position.set(wx + dx * (aimLen + 0.1), Y0 + 0.12, wz + dz * (aimLen + 0.1)); arrow.rotation.set(Math.PI / 2, 0, 0); arrow.rotation.y = 0; arrow.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(dx, 0, dz));
      line.position.set(wx + dx * aimLen / 2, Y0 + 0.12, wz + dz * aimLen / 2); line.scale.set(1, 1, aimLen); line.rotation.y = Math.atan2(dx, dz);
      const back = 2.6; cam.p.set(wx - dx * back, Y0 + 1.75, wz - dz * back); cam.l.set(wx + dx * 2.2, Y0 + 0.1, wz + dz * 2.2); cam.fov = 58;
      return { stand: [GOLF.x0 - 1.2, GOLF.rows[st.h], Math.PI / 2], hideChar: true };
    },
    end() { world.remove(ball); world.remove(arrow); world.remove(line); },
  };
}

/* ---- équilibre (balançoire à bascule) ---- */
function seesawGame(env, world, w) {
  const { ui, audio, T } = env, S = (fr, en) => T(fr, en), plank = w.saw;
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 14), new THREE.MeshPhysicalMaterial({ color: '#e2c275', metalness: 1, roughness: 0.2, clearcoat: 0.5 })); ball.castShadow = true; plank.add(ball);
  const st = { th: 0, om: 0, s: 0, v: 0, t: 0, best: 0, phase: 'ready', gust: 0, over: false, msgT: 0, sfxT: 0 };
  const cam = { p: V3(SAW.x + 1.4, Y0 + 3.0, SAW.z + 8.0), l: V3(SAW.x, Y0 + 1.0, SAW.z), fov: 50 }, L = 3.0, GOAL = 30;
  const status = () => ui.status(`${S('Temps', 'Time')} <b>${fmt(st.t)}</b> / ${GOAL} s · ${S('Record', 'Best')} <b>${fmt(st.best)}</b>`);
  ui.show({ title: S('Équilibre', 'Balance'), help: S('Gauche/droite : pencher la planche pour garder la bille au centre pendant 30 secondes. Espace pour commencer.', 'Left/right: tilt the plank to keep the ball centred for 30 seconds. Space to start.'), act: S('Commencer', 'Start') });
  const reset = () => { st.th = st.om = st.s = st.v = 0; st.t = 0; st.phase = 'ready'; plank.rotation.z = 0; ball.position.set(0, 0.28, 0); ui.banner(S('Prêt ?', 'Ready?'), S('Appuyez sur Espace', 'Press Space')); status(); };
  reset();
  return {
    cam, st,
    update(dt, g) {
      if (st.phase === 'ready') { if (g.pressed) { st.phase = 'play'; ui.banner(null); st.s = rnd(-0.5, 0.5); } }
      else if (st.phase === 'play') {
        st.t += dt; const diff = 1 + st.t / 16; st.gust = (Math.sin(st.t * 1.7) * 0.07 + Math.sin(st.t * 0.63 + 1) * 0.05) * diff;
        const target = clamp(-g.x * 0.3 + st.gust, -0.34, 0.34); st.th += (target - st.th) * (1 - Math.exp(-dt * 5));
        st.v += (-9.8 * Math.sin(st.th) * 0.55 - st.v * 0.5) * dt; st.s += st.v * dt;
        st.sfxT -= dt; if (st.sfxT <= 0 && Math.abs(st.v) > 0.6) { st.sfxT = 0.5; audio.sfx('seesaw'); }
        if (Math.abs(st.s) > L) { st.phase = 'over'; st.best = Math.max(st.best, st.t); ui.banner(S('La bille est tombée !', 'The ball fell!'), `${fmt(st.t)} · ${S('Espace pour rejouer', 'Space to retry')}`); audio.sfx('lose'); }
        else if (st.t >= GOAL) { st.phase = 'over'; st.best = GOAL; ui.banner(S('Équilibre parfait !', 'Perfect balance!'), S('Espace pour rejouer', 'Space to retry')); audio.sfx('win'); }
        status();
      } else if (st.phase === 'over') { st.th *= 1 - dt * 1.5; if (Math.abs(st.s) > L) { st.fall = (st.fall || 0) + dt; st.v += 0; st.s += Math.sign(st.s) * dt * 0.6 * Math.max(0, 1 - st.fall); } else { st.v += -9.8 * Math.sin(st.th) * dt * 0.2; st.s += st.v * dt; } if (g.pressed) { st.fall = 0; reset(); } }
      plank.rotation.z = st.th; ball.position.set(st.s, Math.abs(st.s) > L ? 0.27 - Math.min(1.1, (st.fall || 0) * (st.fall || 0) * 4.9) : 0.27, 0); ball.rotation.z -= st.v * dt / 0.2;
      return { stand: [SAW.x + 4.6, SAW.z + 1.4, Math.atan2(-4.6, -1.4)] };
    },
    end() { plank.remove(ball); plank.rotation.z = 0; },
  };
}

export function startGame(id, env, scene, w) {
  const holder = new THREE.Group(); scene.add(holder);
  let s;
  if (id === 'basket') s = basketGame(env, holder); else if (id === 'penalty') s = penaltyGame(env, holder); else if (id === 'bowling') s = bowlingGame(env, holder); else if (id === 'golf') s = golfGame(env, holder); else if (id === 'seesaw') s = seesawGame(env, holder, w); else if (id === 'chess') { s = chessGame(env, holder, { CHESS, Y0, std, tex, V3 }); w.chessSet.visible = false; } else return null;
  const end = s.end; s.end = () => { end && end(); if (id === 'chess') w.chessSet.visible = true; scene.remove(holder); holder.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); };
  return s;
}
