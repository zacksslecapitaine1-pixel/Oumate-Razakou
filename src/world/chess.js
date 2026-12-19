// Jeu d'échecs de jardin : le joueur a les blancs, l'ordinateur les noirs.
// Règles simplifiées : pas de roque ni de prise en passant, promotion automatique en dame.
import * as THREE from 'three';

const FILES = 'abcdefgh';
const VAL = { p: 100, n: 320, b: 335, r: 500, q: 900, k: 20000 };
const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const DG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], ST = [[1, 0], [-1, 0], [0, 1], [0, -1]];

const start = () => {
  const b = Array(64).fill(null), back = 'rnbqkbnr';
  for (let f = 0; f < 8; f++) { b[f] = { t: back[f], c: 'w' }; b[8 + f] = { t: 'p', c: 'w' }; b[48 + f] = { t: 'p', c: 'b' }; b[56 + f] = { t: back[f], c: 'b' }; }
  return b;
};
const inb = (f, r) => f >= 0 && f < 8 && r >= 0 && r < 8;

function pseudo(b, col) {
  const out = [];
  for (let i = 0; i < 64; i++) {
    const p = b[i]; if (!p || p.c !== col) continue; const f = i & 7, r = i >> 3;
    if (p.t === 'p') {
      const d = col === 'w' ? 1 : -1, r1 = r + d;
      if (inb(f, r1) && !b[r1 * 8 + f]) { out.push({ from: i, to: r1 * 8 + f, promo: r1 === 0 || r1 === 7 });
        const r2 = r + 2 * d; if ((col === 'w' ? r === 1 : r === 6) && !b[r2 * 8 + f]) out.push({ from: i, to: r2 * 8 + f }); }
      for (const df of [-1, 1]) { const ff = f + df; if (!inb(ff, r1)) continue; const t = b[r1 * 8 + ff]; if (t && t.c !== col) out.push({ from: i, to: r1 * 8 + ff, cap: true, promo: r1 === 0 || r1 === 7 }); }
    } else if (p.t === 'n' || p.t === 'k') {
      const list = p.t === 'n' ? KN : DG.concat(ST);
      for (const [df, dr] of list) { const ff = f + df, rr = r + dr; if (!inb(ff, rr)) continue; const t = b[rr * 8 + ff]; if (!t) out.push({ from: i, to: rr * 8 + ff }); else if (t.c !== col) out.push({ from: i, to: rr * 8 + ff, cap: true }); }
    } else {
      const list = p.t === 'b' ? DG : p.t === 'r' ? ST : DG.concat(ST);
      for (const [df, dr] of list) { let ff = f + df, rr = r + dr; while (inb(ff, rr)) { const t = b[rr * 8 + ff]; if (!t) out.push({ from: i, to: rr * 8 + ff }); else { if (t.c !== col) out.push({ from: i, to: rr * 8 + ff, cap: true }); break; } ff += df; rr += dr; } }
    }
  }
  return out;
}
function attacked(b, sq, by) {
  const f = sq & 7, r = sq >> 3;
  const d = by === 'w' ? -1 : 1; // les pions blancs attaquent vers le haut : ils se trouvent « en dessous » de la case
  for (const df of [-1, 1]) { const ff = f + df, rr = r + d; if (inb(ff, rr)) { const p = b[rr * 8 + ff]; if (p && p.c === by && p.t === 'p') return true; } }
  for (const [df, dr] of KN) { const ff = f + df, rr = r + dr; if (inb(ff, rr)) { const p = b[rr * 8 + ff]; if (p && p.c === by && p.t === 'n') return true; } }
  for (const [df, dr] of DG.concat(ST)) { const ff = f + df, rr = r + dr; if (inb(ff, rr)) { const p = b[rr * 8 + ff]; if (p && p.c === by && p.t === 'k') return true; } }
  for (const [df, dr] of DG) { let ff = f + df, rr = r + dr; while (inb(ff, rr)) { const p = b[rr * 8 + ff]; if (p) { if (p.c === by && (p.t === 'b' || p.t === 'q')) return true; break; } ff += df; rr += dr; } }
  for (const [df, dr] of ST) { let ff = f + df, rr = r + dr; while (inb(ff, rr)) { const p = b[rr * 8 + ff]; if (p) { if (p.c === by && (p.t === 'r' || p.t === 'q')) return true; break; } ff += df; rr += dr; } }
  return false;
}
const kingSq = (b, c) => b.findIndex((p) => p && p.t === 'k' && p.c === c);
function apply(b, m) { const n = b.slice(), p = n[m.from]; n[m.to] = m.promo ? { t: 'q', c: p.c } : p; n[m.from] = null; return n; }
const opp = (c) => (c === 'w' ? 'b' : 'w');
function legal(b, c) { return pseudo(b, c).filter((m) => { const n = apply(b, m); const k = kingSq(n, c); return k >= 0 && !attacked(n, k, opp(c)); }); }
const inCheck = (b, c) => attacked(b, kingSq(b, c), opp(c));

// petite évaluation : matériel + centre + avancée des pions
function evalB(b) {
  let s = 0;
  for (let i = 0; i < 64; i++) { const p = b[i]; if (!p) continue; const f = i & 7, r = i >> 3, cen = 3.5 - Math.max(Math.abs(f - 3.5), Math.abs(r - 3.5)) * 0.8; let v = VAL[p.t];
    if (p.t === 'p') v += (p.c === 'w' ? r - 1 : 6 - r) * 6; else if (p.t === 'n' || p.t === 'b') v += cen * 9; else if (p.t === 'q') v += cen * 2;
    s += p.c === 'w' ? v : -v; }
  return s;
}
const order = (b, ms) => ms.map((m) => ({ m, k: (m.cap ? 10 * VAL[b[m.to].t] - VAL[b[m.from].t] : 0) + (m.promo ? 800 : 0) })).sort((a, c) => c.k - a.k).map((x) => x.m);
function search(b, depth, alpha, beta, col) {
  const ms = legal(b, col);
  if (!ms.length) return inCheck(b, col) ? (col === 'w' ? -99999 - depth : 99999 + depth) : 0;
  if (depth === 0) return evalB(b);
  if (col === 'b') { let best = 1e9; for (const m of order(b, ms)) { const v = search(apply(b, m), depth - 1, alpha, beta, 'w'); if (v < best) best = v; if (best < beta) beta = best; if (beta <= alpha) break; } return best; }
  let best = -1e9; for (const m of order(b, ms)) { const v = search(apply(b, m), depth - 1, alpha, beta, 'b'); if (v > best) best = v; if (best > alpha) alpha = best; if (beta <= alpha) break; } return best;
}
function aiMove(b) {
  const ms = legal(b, 'b'); if (!ms.length) return null;
  const count = b.filter(Boolean).length, depth = count <= 12 ? 3 : 2; let bestV = 1e9, best = [];
  for (const m of order(b, ms)) { const v = search(apply(b, m), depth - 1, -1e9, 1e9, 'w') + (Math.random() - 0.5) * 14; if (v < bestV - 0.001) { bestV = v; best = [m]; } else if (Math.abs(v - bestV) < 6) best.push(m); }
  return best[Math.floor(Math.random() * best.length)] || ms[0];
}

/* ---------- pièces 3D ---------- */
const PROF = {
  p: [[0, 0], [0.34, 0], [0.36, 0.05], [0.26, 0.12], [0.16, 0.3], [0.2, 0.34], [0.14, 0.38], [0.22, 0.48], [0.2, 0.58], [0.1, 0.66], [0, 0.68]],
  r: [[0, 0], [0.38, 0], [0.4, 0.06], [0.3, 0.14], [0.24, 0.55], [0.34, 0.6], [0.34, 0.8], [0.26, 0.8], [0.26, 0.72], [0, 0.72]],
  b: [[0, 0], [0.38, 0], [0.4, 0.06], [0.28, 0.14], [0.16, 0.45], [0.26, 0.52], [0.18, 0.62], [0.24, 0.78], [0.08, 0.98], [0.1, 1.04], [0, 1.08]],
  q: [[0, 0], [0.4, 0], [0.42, 0.06], [0.3, 0.14], [0.17, 0.6], [0.3, 0.7], [0.4, 0.98], [0.28, 0.96], [0.14, 1.04], [0.17, 1.12], [0, 1.16]],
  k: [[0, 0], [0.42, 0], [0.44, 0.06], [0.32, 0.14], [0.19, 0.64], [0.34, 0.76], [0.3, 1.0], [0.16, 1.04], [0.1, 1.1], [0.1, 1.2], [0, 1.22]],
  n: [[0, 0], [0.38, 0], [0.4, 0.06], [0.28, 0.14], [0.22, 0.3], [0.26, 0.42], [0, 0.42]],
};
const geoCache = {};
function pieceGeo(t) {
  if (geoCache[t]) return geoCache[t];
  let g;
  if (t === 'n') {
    const base = new THREE.LatheGeometry(PROF.n.map(([r, y]) => new THREE.Vector2(r, y)), 14);
    const neck = new THREE.BoxGeometry(0.26, 0.62, 0.3); neck.rotateZ(-0.35); neck.translate(0.03, 0.72, 0);
    const head = new THREE.BoxGeometry(0.46, 0.22, 0.26); head.rotateZ(-0.35); head.translate(0.2, 0.98, 0);
    const ear = new THREE.ConeGeometry(0.06, 0.16, 4); ear.translate(-0.05, 1.08, 0.08); const ear2 = ear.clone(); ear2.translate(0, 0, -0.16);
    g = mergeSimple([base, neck, head, ear, ear2]);
  } else g = new THREE.LatheGeometry(PROF[t].map(([r, y]) => new THREE.Vector2(r, y)), 16);
  geoCache[t] = g; return g;
}
function mergeSimple(list) { // fusion minimale (positions + normales)
  const pos = [], nor = [], idx = []; let off = 0;
  for (const g of list) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); } if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + off); else for (let i = 0; i < p.count; i++) idx.push(i + off); off += p.count; }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); m.setIndex(idx); return m;
}

export function chessGame(env, world, { CHESS, Y0, std }) {
  const { ui, audio, T } = env, S = (fr, en) => T(fr, en), sq = CHESS.sq, topY = Y0 + 0.12;
  const sx = (f) => CHESS.x + (f - 3.5) * sq, sz = (r) => CHESS.z + (3.5 - r) * sq;
  const matW = new THREE.MeshStandardMaterial({ color: '#f2e8cc', roughness: 0.35, metalness: 0.05 }), matB = new THREE.MeshStandardMaterial({ color: '#2a2321', roughness: 0.4, metalness: 0.15 });
  const board = start(), meshes = Array(64).fill(null);
  const scale = sq * 0.78;
  const mkMesh = (p, i) => { const m = new THREE.Mesh(pieceGeo(p.t), p.c === 'w' ? matW : matB); m.scale.setScalar(scale); m.position.set(sx(i & 7), topY, sz(i >> 3)); m.rotation.y = p.t === 'n' ? (p.c === 'w' ? Math.PI / 2 : -Math.PI / 2) : 0; m.castShadow = true; world.add(m); return m; };
  for (let i = 0; i < 64; i++) if (board[i]) meshes[i] = mkMesh(board[i], i);
  // marqueurs : curseur, sélection, coups possibles
  const hiM = new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }), selM = new THREE.MeshBasicMaterial({ color: '#6fe3a0', transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }), dotM = new THREE.MeshBasicMaterial({ color: '#6fb3ff', transparent: true, opacity: 0.8, depthWrite: false }), capM = new THREE.MeshBasicMaterial({ color: '#ff6a5a', transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
  const mk = (mat, sz2) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sz2, sz2), mat); m.rotation.x = -Math.PI / 2; m.position.y = topY + 0.01; m.visible = false; world.add(m); return m; };
  const cursor = mk(hiM, sq * 0.96), selMark = mk(selM, sq * 0.96); const dots = []; for (let i = 0; i < 28; i++) { const d = new THREE.Mesh(new THREE.CircleGeometry(sq * 0.16, 16), dotM); d.rotation.x = -Math.PI / 2; d.position.y = topY + 0.012; d.visible = false; world.add(d); dots.push(d); }
  const st = { cf: 4, cr: 1, sel: -1, moves: [], turn: 'w', phase: 'player', t: 0, anim: null, over: false, history: 0, msgT: 0, aiWait: 0, pending: null };
  const cam = { p: new THREE.Vector3(CHESS.x, Y0 + 11.2, CHESS.z + 7.6), l: new THREE.Vector3(CHESS.x, Y0 + 0.2, CHESS.z + 0.9), fov: 50 };
  const name = (i) => FILES[i & 7] + ((i >> 3) + 1);
  const status = (extra = '') => ui.status(`${st.over ? '' : st.turn === 'w' ? S('À vous (blancs)', 'Your move (white)') : S('L’ordinateur réfléchit…', 'Computer is thinking…')}${extra}`);
  ui.show({ title: S('Échecs', 'Chess'), help: S('Touchez une pièce puis sa case d’arrivée (ou flèches + Espace). Vous jouez les blancs. Pas de roque ni de prise en passant ; le pion devient dame.', 'Tap a piece, then its target square (or arrows + Space). You play white. No castling or en passant; pawns promote to queens.'), act: S('Choisir', 'Select') });
  ui.meter(null); status();
  const refreshMarks = () => {
    cursor.visible = !st.over && st.turn === 'w'; cursor.position.set(sx(st.cf), topY + 0.01, sz(st.cr));
    selMark.visible = st.sel >= 0; if (st.sel >= 0) selMark.position.set(sx(st.sel & 7), topY + 0.012, sz(st.sel >> 3));
    dots.forEach((d, i) => { const m = st.moves[i]; d.visible = !!m; if (m) { d.position.set(sx(m.to & 7), topY + 0.014, sz(m.to >> 3)); d.material = m.cap ? capM : dotM; d.scale.setScalar(m.cap ? 2.4 : 1); } });
  };
  const doMove = (m, byAI) => {
    const cap = board[m.to], p = board[m.from], mesh = meshes[m.from];
    st.anim = { m, mesh, cap: cap ? meshes[m.to] : null, t: 0, from: mesh.position.clone(), to: new THREE.Vector3(sx(m.to & 7), topY, sz(m.to >> 3)), promo: !!m.promo, p };
    meshes[m.from] = null; if (cap) { st.anim.capMesh = meshes[m.to]; } meshes[m.to] = mesh;
    board[m.to] = m.promo ? { t: 'q', c: p.c } : p; board[m.from] = null; st.sel = -1; st.moves = []; st.phase = 'anim'; st.byAI = byAI; audio.sfx('move');
  };
  const afterMove = () => {
    const next = opp(st.turn); const ms = legal(board, next), chk = inCheck(board, next); st.history++;
    if (!ms.length) { st.over = true; st.phase = 'end'; if (chk) { const win = st.turn === 'w'; ui.banner(win ? S('Échec et mat — vous gagnez !', 'Checkmate — you win!') : S('Échec et mat — perdu…', 'Checkmate — you lost…'), S('Rejouer : Espace', 'Play again: Space')); audio.sfx(win ? 'win' : 'lose'); } else { ui.banner(S('Pat — partie nulle', 'Stalemate — draw'), S('Rejouer : Espace', 'Play again: Space')); audio.sfx('move'); } status(); refreshMarks(); return; }
    if (st.history > 150) { st.over = true; st.phase = 'end'; ui.banner(S('Partie nulle', 'Draw'), S('Rejouer : Espace', 'Play again: Space')); status(); refreshMarks(); return; }
    st.turn = next; if (chk) { ui.banner(S('Échec !', 'Check!'), ''); st.msgT = 1.3; audio.sfx('bounce'); }
    if (next === 'b') { st.phase = 'ai'; st.aiWait = 0.7; } else st.phase = 'player';
    status(); refreshMarks();
  };
  const reset = () => { meshes.forEach((m) => m && world.remove(m)); const b0 = start(); for (let i = 0; i < 64; i++) { board[i] = b0[i]; meshes[i] = b0[i] ? mkMesh(b0[i], i) : null; } st.turn = 'w'; st.phase = 'player'; st.sel = -1; st.moves = []; st.over = false; st.history = 0; ui.banner(null); st.cf = 4; st.cr = 1; status(); refreshMarks(); };
  const click = (sqi) => {
    if (st.phase !== 'player') return;
    const p = board[sqi];
    if (st.sel >= 0) { const m = st.moves.find((x) => x.to === sqi); if (m) { doMove(m, false); refreshMarks(); return; } }
    if (p && p.c === 'w') { st.sel = sqi; st.moves = legal(board, 'w').filter((m) => m.from === sqi); audio.sfx('prompt'); if (!st.moves.length) { ui.banner(S('Cette pièce ne peut pas bouger.', 'This piece cannot move.'), ''); st.msgT = 1.0; } } else { st.sel = -1; st.moves = []; }
    refreshMarks();
  };
  refreshMarks();
  return {
    cam, st, board,
    update(dt, g) {
      if (st.msgT > 0) { st.msgT -= dt; if (st.msgT <= 0 && !st.over) ui.banner(null); }
      if (st.phase === 'end') { if (g.pressed) reset(); return { stand: [CHESS.x, CHESS.z + 7.4, Math.PI], hideChar: true }; }
      if (st.phase === 'player') {
        for (const n of g.navs || []) { st.cf = Math.max(0, Math.min(7, st.cf + n.x)); st.cr = Math.max(0, Math.min(7, st.cr + n.z)); audio.sfx('prompt'); refreshMarks(); }
        if (g.pressed) click(st.cr * 8 + st.cf);
        if (g.tap) { const pt = env.pick(g.tap.x, g.tap.y, topY); if (pt) { const f = Math.round((pt.x - CHESS.x) / sq + 3.5), r = Math.round(3.5 - (pt.z - CHESS.z) / sq); if (f >= 0 && f < 8 && r >= 0 && r < 8) { st.cf = f; st.cr = r; click(r * 8 + f); } } }
      } else if (st.phase === 'ai') {
        st.aiWait -= dt; if (st.aiWait <= 0) { const m = aiMove(board); if (m) doMove(m, true); else afterMove(); }
      } else if (st.phase === 'anim' && st.anim) {
        const a = st.anim; a.t += dt / 0.42; const k = Math.min(1, a.t), e = k * k * (3 - 2 * k);
        a.mesh.position.lerpVectors(a.from, a.to, e); a.mesh.position.y = topY + Math.sin(k * Math.PI) * 0.5;
        if (a.capMesh && k > 0.7) { a.capMesh.scale.setScalar(Math.max(0.001, a.capMesh.scale.x - dt * 5)); }
        if (k >= 1) { a.mesh.position.y = topY; if (a.capMesh) { world.remove(a.capMesh); audio.sfx('bounce'); } if (a.promo) { world.remove(a.mesh); const sqi = a.m.to; meshes[sqi] = mkMesh(board[sqi], sqi); audio.sfx('win'); } st.anim = null; afterMove(); }
      }
      return { stand: [CHESS.x, CHESS.z + 7.4, Math.PI], hideChar: true };
    },
    end() { meshes.forEach((m) => m && world.remove(m)); [cursor, selMark, ...dots].forEach((m) => world.remove(m)); },
  };
}

// jeu posé sur l'échiquier quand personne ne joue
export function chessSet(CHESS, Y0) {
  const g = new THREE.Group(), b = start(), scale = CHESS.sq * 0.78, topY = Y0 + 0.12;
  const mW = new THREE.MeshStandardMaterial({ color: '#f2e8cc', roughness: 0.35, metalness: 0.05 }), mB = new THREE.MeshStandardMaterial({ color: '#2a2321', roughness: 0.4, metalness: 0.15 });
  for (let i = 0; i < 64; i++) { const p = b[i]; if (!p) continue; const m = new THREE.Mesh(pieceGeo(p.t), p.c === 'w' ? mW : mB); m.scale.setScalar(scale); m.position.set(CHESS.x + ((i & 7) - 3.5) * CHESS.sq, topY, CHESS.z + (3.5 - (i >> 3)) * CHESS.sq); m.rotation.y = p.t === 'n' ? (p.c === 'w' ? Math.PI / 2 : -Math.PI / 2) : 0; m.castShadow = true; g.add(m); }
  return g;
}
