// Personnage 3D d'Oumate : modelé à la main d'après sa photo.
// Gilet bleu marine (col en V, emmanchures), cravate rayée bleue, chemise blanche, lunettes rondes fines dorées,
// montre dorée, cheveux courts frisés, moustache + petite barbe, chaussures noires vernies.
// Formes lisses (profils « loftés »), tête sculptée + peinte dans une texture (sourcils, barbe, lèvres), cheveux en boucles instanciées.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/* ---------- outils de forme ---------- */
const cr = (a, b, c, d, t) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
const KEYS = ['y', 'rx', 'rz', 'cx', 'cz'];
const ring = (y, rx, rz, cx = 0, cz = 0) => ({ y, rx, rz, cx, cz });
const smooth = (x) => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
// profil lissé (Catmull-Rom) entre les anneaux
function smoothRings(rings, sub) {
  const n = rings.length, g = (i) => rings[Math.max(0, Math.min(n - 1, i))], out = [];
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < sub; k++) { const t = k / sub, r = {}; for (const key of KEYS) r[key] = cr(g(i - 1)[key], g(i)[key], g(i + 1)[key], g(i + 2)[key], t); out.push(r); }
  out.push({ ...rings[n - 1] }); return out;
}
const spow = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);
// surface de révolution elliptique le long de y ; caps optionnels ; pw<1 = section plus « carrée »
function loft(rings, { segs = 28, sub = 3, capA = false, capB = false, pw = 1 } = {}) {
  const R = smoothRings(rings, sub), m = R.length, desc = R[m - 1].y < R[0].y, pos = [], uv = [], idx = [];
  for (let i = 0; i < m; i++) for (let j = 0; j < segs; j++) { const th = (j / segs) * Math.PI * 2; pos.push(R[i].cx + R[i].rx * spow(Math.sin(th), pw), R[i].y, R[i].cz + R[i].rz * spow(Math.cos(th), pw)); uv.push(j / segs, i / (m - 1)); }
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < segs; j++) {
    const a = i * segs + j, b = i * segs + ((j + 1) % segs), c = (i + 1) * segs + j, d = (i + 1) * segs + ((j + 1) % segs);
    if (desc) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  const cap = (i, up) => {
    const base = pos.length / 3; pos.push(R[i].cx, R[i].y, R[i].cz); uv.push(0.5, i ? 1 : 0);
    for (let j = 0; j < segs; j++) { const th = (j / segs) * Math.PI * 2; pos.push(R[i].cx + R[i].rx * spow(Math.sin(th), pw), R[i].y, R[i].cz + R[i].rz * spow(Math.cos(th), pw)); uv.push(j / segs, i ? 1 : 0); }
    for (let j = 0; j < segs; j++) { const a = base + 1 + j, b = base + 1 + ((j + 1) % segs); if (up) idx.push(base, a, b); else idx.push(base, b, a); }
  };
  if (capA) cap(0, desc); if (capB) cap(m - 1, !desc);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// profil interpolé à une hauteur y (même courbe que le loft)
function profileAt(rings, y) {
  const n = rings.length, g = (i) => rings[Math.max(0, Math.min(n - 1, i))], asc = rings[n - 1].y > rings[0].y;
  const f = (i, t, key) => cr(g(i - 1)[key], g(i)[key], g(i + 1)[key], g(i + 2)[key], t);
  for (let i = 0; i < n - 1; i++) {
    const y0 = rings[i].y, y1 = rings[i + 1].y; if (!((y >= y0 && y <= y1) || (y <= y0 && y >= y1))) continue;
    let lo = 0, hi = 1; for (let k = 0; k < 18; k++) { const mid = (lo + hi) / 2, ym = f(i, mid, 'y'); if ((ym < y) === asc) lo = mid; else hi = mid; }
    const t = (lo + hi) / 2; return { rx: f(i, t, 'rx'), rz: f(i, t, 'rz'), cx: f(i, t, 'cx'), cz: f(i, t, 'cz') };
  }
  return { ...rings[y > rings[n - 1].y ? n - 1 : 0] };
}
const grow = (rings, d) => rings.map((r) => ({ ...r, rx: r.rx + d, rz: r.rz + d }));
// ruban posé sur la face avant d'un loft (cravate)
function frontRibbon(rings, y0, y1, hw, off, { K = 16, M = 6 } = {}) {
  const pos = [], uv = [], idx = [];
  for (let k = 0; k <= K; k++) {
    const v = k / K, y = y0 + (y1 - y0) * v, p = profileAt(rings, y), w = hw(v, y);
    for (let mm = 0; mm <= M; mm++) { const u = (mm / M) * 2 - 1, x = u * w, q = Math.max(0, 1 - ((x - p.cx) / p.rx) ** 2); pos.push(x, y, p.cz + p.rz * Math.sqrt(q) + off); uv.push(mm / M, v); }
  }
  for (let k = 0; k < K; k++) for (let mm = 0; mm < M; mm++) { const a = k * (M + 1) + mm, b = a + 1, c = a + M + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// surface « θ × v » sur un loft : haut et bas du vêtement définis par θ (angle depuis l'avant)
function wrapSurface(rings, off, yTop, yBot, { N = 80, M = 20, radial, add } = {}) {
  const pos = [], uv = [], idx = [], edgeTop = [], edgeBot = [];
  for (let i = 0; i <= M; i++) {
    const v = i / M;
    for (let j = 0; j < N; j++) {
      const th = (j / N) * Math.PI * 2, a = Math.abs(Math.atan2(Math.sin(th), Math.cos(th))), yt = yTop(a), yb = yBot(a), y = lerp(yb, yt, v), p = profileAt(rings, y);
      const ad = add ? add(a, v, y) : 0; let rx = p.rx + off + ad, rz = p.rz + off + ad; if (radial) { const k = radial(a, v, y); rx *= k; rz *= k; }
      const x = p.cx + rx * Math.sin(th), z = p.cz + rz * Math.cos(th); pos.push(x, y, z); uv.push(j / N, v);
      if (i === M) edgeTop.push(new THREE.Vector3(x, y, z)); if (i === 0) edgeBot.push(new THREE.Vector3(x, y, z));
    }
  }
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const a = i * N + j, b = i * N + ((j + 1) % N), c = (i + 1) * N + j, d = (i + 1) * N + ((j + 1) % N); idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return { g, edgeTop, edgeBot };
}
const tube = (pts, r, closed = true, seg = 200) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, 'centripetal'), seg, r, 6, closed);
const hash3 = (i, j, k) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const hash2 = (i, j) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };

/* ---------- textures de tissu ---------- */
function twill(base, line, size = 96) {   // sergé fin (pour bump)
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, size, size); g.strokeStyle = line; g.lineWidth = 2;
  for (let i = -size; i < size * 2; i += 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + size, size); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
function tieTexture() {   // cravate : bleu roi, rayures diagonales blanches
  const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#1b3f9c'; g.fillRect(0, 0, 128, 512); g.fillStyle = '#eef2fb';
  for (let y = -200; y < 640; y += 40) { g.save(); g.translate(0, y); g.transform(1, 0.9, 0, 1, 0, 0); g.fillRect(-40, 0, 220, 17); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function dialTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#f4efe0'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#4a3a18'; g.lineWidth = 3; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; g.beginPath(); g.moveTo(64 + Math.cos(a) * 52, 64 + Math.sin(a) * 52); g.lineTo(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60); g.stroke(); }
  g.lineWidth = 4; g.beginPath(); g.moveTo(64, 64); g.lineTo(64, 28); g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(64, 64); g.lineTo(88, 74); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* ---------- tête : forme + relief + texture peinte ---------- */
const HX = 0.084, HY = 0.118, HZ = 0.097, SQ = 0.9;   // SQ : on raccourcit le bas du visage   // demi-axes du crâne (m)
const SK = [128, 86, 58], SK2 = [100, 64, 46], LP = [100, 54, 46], HR = [22, 16, 13];
const G3 = (x, y, z, c, sx, sy, sz) => Math.exp(-(((x - c[0]) / sx) ** 2 + ((y - c[1]) / sy) ** 2 + ((z - c[2]) / sz) ** 2) / 2);

function headPos(dx, dy, dz) {   // direction unitaire -> position sur le crâne (avant relief du visage)
  let f = 1; if (dy < 0) { const q = Math.min(1, -dy); f = Math.min(1.08, Math.sqrt(Math.max(0, 1 - Math.pow(q, 2.6))) / Math.sqrt(Math.max(1e-6, 1 - q * q))); }   // bas du visage plus plein (mâchoire)
  let x = dx * HX * f, y = dy * HY * (dy < 0 ? SQ : 1), z = dz * HZ * f;
  const jaw = smooth((-0.02 - y) / 0.09); x *= 1 - 0.015 * jaw; x *= 1 + 0.025 * Math.exp(-(((y + 0.07) / 0.028) ** 2));   // angles de la mâchoire
  if (y > 0.05 && z > 0) z *= 1 - 0.06 * smooth((y - 0.05) / 0.06);
  if (z > 0) z += 0.013 * smooth((-y - 0.02) / 0.085) * smooth(dz * 2.5);   // bouche et menton plus en avant
  return [x, y, z];
}
function faceRelief(ax, yy, z) {   // déplacement vers l'avant des traits
  const y = yy < 0 ? yy / SQ : yy; let dz = 0;
  dz += 0.0062 * G3(ax, y, z, [0, 0.0, 0.095], 0.011, 0.032, 0.05);        // arête du nez
  dz += 0.0125 * G3(ax, y, z, [0, -0.036, 0.099], 0.0135, 0.0125, 0.05);   // bout du nez
  dz += 0.0090 * G3(ax, y, z, [0.0185, -0.040, 0.09], 0.0095, 0.011, 0.05); // ailes du nez
  dz -= 0.0065 * G3(ax, y, z, [0, -0.0535, 0.088], 0.012, 0.005, 0.05);    // sous le nez
  dz += 0.0098 * G3(ax, y, z, [0, -0.0705, 0.092], 0.019, 0.0068, 0.05);   // lèvre haute
  dz += 0.0115 * G3(ax, y, z, [0, -0.0845, 0.09], 0.021, 0.0080, 0.05);    // lèvre basse
  dz -= 0.0035 * G3(ax, y, z, [0.0105, -0.0495, 0.093], 0.0045, 0.0035, 0.05); // narines
  dz -= 0.0042 * G3(ax, y, z, [0, -0.0770, 0.092], 0.026, 0.0022, 0.05);   // ligne de la bouche
  dz -= 0.0035 * G3(ax, y, z, [0, -0.0955, 0.088], 0.02, 0.0055, 0.05);    // creux sous la lèvre
  dz += 0.0100 * G3(ax, y, z, [0, -0.108, 0.082], 0.019, 0.016, 0.05);     // menton
  dz += 0.0070 * G3(ax, y, z, [0.034, 0.031, 0.088], 0.026, 0.0075, 0.05); // arcade sourcilière
  dz -= 0.0115 * G3(ax, y, z, [0.0355, 0.012, 0.09], 0.0185, 0.0145, 0.05);  // orbite
  dz += 0.0070 * G3(ax, y, z, [0.057, -0.024, 0.06], 0.024, 0.022, 0.05);  // pommette
  dz -= 0.0040 * G3(ax, y, z, [0.028, -0.060, 0.089], 0.007, 0.012, 0.05); // sillon naso-génien
  return dz;
}
function hairCover(x, y, z, soft = 0.005) {     // 1 = cheveux
  const ax = Math.abs(x); let lim = 0.062 - 0.034 * smooth((ax - 0.034) / 0.04);
  lim += (-0.04 - lim) * smooth((-z + 0.012) / 0.05);
  return smooth((y - lim) / soft);
}
function headSurface(detail, withUV) {   // sphère déformée en crâne + relief du visage
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-5);
  const p = g.attributes.position, n = p.count, U = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const ux = p.getX(i), uy = p.getY(i), uz = p.getZ(i);
    let [x, y, z] = headPos(ux, uy, uz); if (uz > 0.1) z += faceRelief(Math.abs(x), y, z);
    x += Math.sign(x) * 0.005 * G3(Math.abs(x), y, z, [0.07, -0.035, 0.03], 0.03, 0.035, 0.05); p.setXYZ(i, x, y, z); U[i * 2] = Math.atan2(ux, uz) / (Math.PI * 2) + 0.5; U[i * 2 + 1] = Math.acos(Math.max(-1, Math.min(1, uy))) / Math.PI;
  }
  if (withUV) g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.computeVertexNormals(); return g;
}
function buildHead(detail, texW, texH, shellDetail, cell) {
  let g = headSurface(detail, true);
  const p = g.attributes.position, n = p.count;
  const hs = headSurface(shellDetail, false), hp = hs.attributes.position, hn = hs.attributes.normal, hN = hp.count;
  const map = new Int32Array(hN).fill(-1), sp = [], sc = [], col = new THREE.Color(); let m = 0;
  for (let i = 0; i < hN; i++) {
    const x = hp.getX(i), y = hp.getY(i), z = hp.getZ(i), cov = hairCover(x, y, z); if (cov < 0.12) continue; map[i] = m++;
    const top = smooth((y - 0.03) / 0.085), cs = smooth(hairCover(x, y, z, 0.022));
    const gx = x / cell, gy = y / cell, gz = z / cell, ix = Math.floor(gx), iy = Math.floor(gy), iz = Math.floor(gz); let dmin = 9;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const cx = ix + a, cy = iy + b, cz = iz + c, fx = cx + hash3(cx, cy, cz), fy = cy + hash3(cx + 17, cy, cz), fz = cz + hash3(cx, cy + 31, cz), d = (gx - fx) ** 2 + (gy - fy) ** 2 + (gz - fz) ** 2; if (d < dmin) dmin = d; }
    const bump = smooth(1 - Math.sqrt(dmin) / 0.8), disp = 0.0012 + cs * (0.004 + 0.011 * top + (0.0055 + 0.002 * top) * bump);
    sp.push(x + hn.getX(i) * disp, y + hn.getY(i) * disp, z + hn.getZ(i) * disp); col.setHSL(0.07, 0.3, 0.012 + 0.04 * bump); sc.push(col.r, col.g, col.b);
  }
  const si = [], ix = hs.index.array; for (let t = 0; t < ix.length; t += 3) { const a = map[ix[t]], b = map[ix[t + 1]], c = map[ix[t + 2]]; if (a >= 0 && b >= 0 && c >= 0) si.push(a, b, c); }
  const shell = new THREE.BufferGeometry(); shell.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); shell.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3)); shell.setIndex(si); shell.computeVertexNormals();
  // coupe la couture de la texture (u=0/1 à l'arrière) : triangles non indexés avec u décalé
  g = g.toNonIndexed(); const uu = g.attributes.uv;
  for (let t = 0; t < uu.count; t += 3) { const a = uu.getX(t), b = uu.getX(t + 1), c = uu.getX(t + 2); if (Math.max(a, b, c) - Math.min(a, b, c) > 0.5) { if (a < 0.5) uu.setX(t, a + 1); if (b < 0.5) uu.setX(t + 1, b + 1); if (c < 0.5) uu.setX(t + 2, c + 1); } }
  // texture peinte texel par texel (mêmes gaussiennes que le relief)
  const cv = document.createElement('canvas'); cv.width = texW; cv.height = texH; const cx = cv.getContext('2d'), im = cx.createImageData(texW, texH), D = im.data;
  for (let py = 0; py < texH; py++) {
    const phi = ((py + 0.5) / texH) * Math.PI, sp = Math.sin(phi), cp = Math.cos(phi);
    for (let px = 0; px < texW; px++) {
      const lam = ((px + 0.5) / texW - 0.5) * Math.PI * 2, [x, y, z] = headPos(sp * Math.sin(lam), cp, sp * Math.cos(lam)), yf = y < 0 ? y / SQ : y, ax = Math.abs(x), nz = hash2(px, py), nz2 = hash2(px * 7 + 3, py * 13 + 5);
      let r = SK[0], gg = SK[1], b = SK[2];
      const sh = 0.32 * smooth((-y - 0.03) / 0.09) + 0.2 * G3(ax, y, z, [0.034, 0.012, 0.09], 0.022, 0.012, 0.06);   // ombre mâchoire + cernes
      r = lerp(r, SK2[0], sh); gg = lerp(gg, SK2[1], sh); b = lerp(b, SK2[2], sh);
      const grain = (nz - 0.5) * 7; r += grain; gg += grain * 0.8; b += grain * 0.7;
      if (z > 0) {
        // lèvres
        const lipU = G3(ax, yf, z, [0, -0.0700, 0.09], 0.020, 0.0046, 0.06), lipL = G3(ax, yf, z, [0, -0.0835, 0.09], 0.019, 0.0058, 0.06);
        const lm = Math.max(lipU, lipL) * 0.9; r = lerp(r, LP[0], lm); gg = lerp(gg, LP[1], lm); b = lerp(b, LP[2], lm);
        const ml = G3(ax, yf, z, [0, -0.0765, 0.09], 0.024, 0.0014, 0.06) * 0.8; r = lerp(r, 40, ml); gg = lerp(gg, 20, ml); b = lerp(b, 18, ml);
        // narines
        const ns = G3(ax, yf, z, [0.0105, -0.0505, 0.094], 0.0030, 0.0020, 0.05) * 0.6; r = lerp(r, 30, ns); gg = lerp(gg, 16, ns); b = lerp(b, 13, ns);
        // ombres/lumières peintes (relief du nez, orbites, sous la lèvre)
        const ao = (c, sx, sy, k) => { const w = G3(ax, yf, z, c, sx, sy, 0.06) * k; r = lerp(r, SK2[0] * 0.8, w); gg = lerp(gg, SK2[1] * 0.8, w); b = lerp(b, SK2[2] * 0.8, w); };
        ao([0, -0.0525, 0.09], 0.017, 0.0045, 0.55); ao([0.0215, -0.043, 0.09], 0.006, 0.011, 0.3); ao([0, -0.0955, 0.088], 0.02, 0.005, 0.3); ao([0.034, 0.016, 0.09], 0.019, 0.011, 0.3); ao([0.03, -0.062, 0.09], 0.005, 0.014, 0.25);
        const hl = (c, sx, sy, k) => { const w = G3(ax, yf, z, c, sx, sy, 0.06) * k; r = lerp(r, 175, w); gg = lerp(gg, 122, w); b = lerp(b, 88, w); };
        hl([0, -0.036, 0.1], 0.007, 0.006, 0.28); hl([0, 0.0, 0.097], 0.0035, 0.03, 0.14); hl([0.055, -0.026, 0.07], 0.016, 0.014, 0.1); hl([0, 0.05, 0.08], 0.03, 0.012, 0.08);
        // sourcils
        const tt = (ax - 0.012) / 0.046; let br = 0;
        if (tt > 0 && tt < 1) { const yc = 0.0345 + 0.0078 * Math.sin(Math.PI * Math.min(1, tt * 1.05)) - 0.0035 * tt, th = 0.0042 * (1 - 0.5 * tt) + 0.0014; br = smooth(1 - Math.abs(yf - yc) / th) * smooth((1 - tt) * 5) * (0.8 + 0.2 * nz2); }
        // moustache fine, barbichette, bouc, ombre de barbe
        const must = smooth(1 - Math.abs(yf - (-0.0585 - 0.004 * Math.min(1, ax / 0.03))) / 0.0036) * smooth((0.031 - ax) / 0.007) * (0.55 + 0.45 * smooth(1 - ax / 0.02));
        const soul = G3(ax, yf, z, [0, -0.0985, 0.085], 0.0085, 0.0075, 0.06), goat = G3(ax, yf, z, [0, -0.1095, 0.075], 0.017, 0.0115, 0.07);
        const stub = 0.3 * smooth((-yf - 0.088) / 0.03) * smooth((0.07 - ax) / 0.03);
        const dense = Math.min(1, must * 0.85 + soul * 0.95 + goat * 0.9), hit = nz2 < dense * 0.95 + stub * 0.5 ? 1 : 0;
        const k = Math.min(1, br * 0.95 + hit * Math.max(dense, stub) * 0.9);
        r = lerp(r, HR[0] + 14, k); gg = lerp(gg, HR[1] + 10, k); b = lerp(b, HR[2] + 8, k);
      }
      const hm = hairCover(x, y, z); if (hm > 0) { const hv = 1 + (nz - 0.5) * 0.5; r = lerp(r, HR[0] * hv, hm); gg = lerp(gg, HR[1] * hv, hm); b = lerp(b, HR[2] * hv, hm); }
      const o = (py * texW + px) * 4; D[o] = r; D[o + 1] = gg; D[o + 2] = b; D[o + 3] = 255;
    }
  }
  cx.putImageData(im, 0, 0);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.flipY = false; tex.anisotropy = 8;
  return { g, tex, shell };
}

/* ---------- personnage ---------- */
export function createCharacter({ seated = false, lite = false } = {}) {
  const t0 = performance.now();
  const root = new THREE.Group(); root.name = 'oumate';
  const rig = new THREE.Group(); rig.scale.setScalar(0.9); root.add(rig);
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const twillA = twill('#ffffff', '#c9c9c9'), twillB = twill('#ffffff', '#c9c9c9');
  const skin = std({ color: '#80563a', roughness: 0.55, metalness: 0, emissive: '#2a1208', emissiveIntensity: 0.35 });
  const shirt = std({ color: '#ebe9e4', roughness: 0.88, bumpMap: twill('#9a9a9a', '#6a6a6a', 64), bumpScale: 0.35 });
  const shirtD = std({ color: '#ebe9e4', roughness: 0.88, side: THREE.DoubleSide });
  const vest = std({ color: '#15234a', roughness: 0.74, bumpMap: twillA, bumpScale: 0.6, side: THREE.DoubleSide }); vest.bumpMap.repeat.set(5, 7);
  const piping = std({ color: '#1a2e60', roughness: 0.7 });
  const trousers = std({ color: '#101a38', roughness: 0.82, bumpMap: twillB, bumpScale: 0.5 }); trousers.bumpMap.repeat.set(5, 9);
  const leather = new THREE.MeshPhysicalMaterial({ color: '#030304', roughness: 0.25, metalness: 0.0, clearcoat: 0.6, clearcoatRoughness: 0.14, envMapIntensity: 0.4 });
  const rubber = std({ color: '#141414', roughness: 0.8 });
  const gold = std({ color: '#d9ad45', metalness: 1, roughness: 0.22 }), goldD = std({ color: '#d9ad45', metalness: 1, roughness: 0.22, side: THREE.DoubleSide }), steel = std({ color: '#cfcac0', metalness: 1, roughness: 0.3 });
    const tieM = std({ map: tieTexture(), roughness: 0.5, side: THREE.DoubleSide });
  const mesh = (geo, mat, x = 0, y = 0, z = 0, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; return m; };

  /* bassin et torse */
  const hips = new THREE.Group(); hips.position.y = 0.96; rig.add(hips);
  const torso = new THREE.Group(); hips.add(torso);
  const shirtR = [ring(0.02, 0.128, 0.090), ring(0.10, 0.126, 0.089), ring(0.24, 0.139, 0.096), ring(0.38, 0.167, 0.106), ring(0.45, 0.183, 0.108), ring(0.50, 0.187, 0.101), ring(0.535, 0.160, 0.090), ring(0.572, 0.104, 0.075), ring(0.608, 0.078, 0.072), ring(0.64, 0.069, 0.069), ring(0.668, 0.068, 0.068)];   // buste en V : épaules larges, taille fine
  torso.add(mesh(loft(shirtR, { segs: 40, sub: 3, capA: true }), shirt));
  const vestBase = grow(shirtR, 0.009);
  // gilet : haut en V, bretelles, emmanchures, bas pointu — découpés par l'angle θ
  const seg = (a, k) => { for (let i = 0; i < k.length - 1; i++) if (a <= k[i + 1][0]) { const t = (a - k[i][0]) / (k[i + 1][0] - k[i][0]); return lerp(k[i][1], k[i + 1][1], i === 0 ? t : smooth(t)); } return k[k.length - 1][1]; };
  const TOP = [[0, 0.30], [0.45, 0.545], [0.95, 0.578], [1.25, 0.44], [1.6, 0.43], [1.95, 0.44], [2.35, 0.572], [Math.PI, 0.585]];
  const vestW = wrapSurface(vestBase, 0, (a) => seg(a, TOP), (a) => 0.058 - 0.026 * smooth(1 - a / 0.8), { N: lite ? 64 : 96, M: 22 });
  torso.add(mesh(vestW.g, vest));
  torso.add(mesh(tube(vestW.edgeTop, 0.0034, true, lite ? 140 : 220), piping, 0, 0, 0, false)); torso.add(mesh(tube(vestW.edgeBot, 0.0034, true, lite ? 100 : 160), piping, 0, 0, 0, false));
  // cravate : ruban sur le gilet, nœud au col
  const tieW = (v, y) => y < 0.105 ? 0.034 * Math.pow(Math.max(0, (y - 0.06) / 0.045), 0.55) : y < 0.55 ? lerp(0.034, 0.025, (y - 0.105) / 0.445) : lerp(0.025, 0.016, (y - 0.55) / 0.04);
  torso.add(mesh(frontRibbon(vestBase, 0.06, 0.59, tieW, 0.004, { K: 28, M: 6 }), tieM, 0, 0, 0, false));
  { const pk = profileAt(vestBase, 0.598), knot = mesh(new THREE.SphereGeometry(0.0235, 16, 12), std({ color: '#1b3f9c', roughness: 0.5 }), 0, 0.598, pk.cz + pk.rz * 0.93 + 0.004, false); knot.scale.set(0.95, 0.8, 0.72); torso.add(knot); }
  // col de chemise rabattu : pointes sur la poitrine, bourrelet au pli du cou, couture sous les pointes
  const CB = [[0, 0.592], [0.2, 0.588], [0.44, 0.515], [0.66, 0.586], [1.3, 0.592], [Math.PI, 0.596]];
  const collar = wrapSurface(shirtR, 0.0042, () => 0.640, (a) => seg(a, CB), { N: 96, M: 10, radial: null, add: (a, v) => 0.0065 * smooth((v - 0.55) / 0.45) });
  torso.add(mesh(collar.g, shirtD, 0, 0, 0, false));
  torso.add(mesh(tube(collar.edgeTop, 0.0032, true, 160), std({ color: '#d9d7d1', roughness: 0.9 }), 0, 0, 0, false));
  torso.add(mesh(tube(collar.edgeBot, 0.0016, true, 200), std({ color: '#b9b9b4', roughness: 0.9 }), 0, 0, 0, false));
  // boutons et petites fentes du gilet
  const btnM = std({ color: '#0a1122', roughness: 0.35, metalness: 0.2 });
  for (let i = 0; i < 3; i++) { const y = 0.10 + i * 0.07, p = profileAt(vestBase, y), x = 0.039; const b = mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.004, 14), btnM, x, y, p.cz + p.rz * Math.sqrt(Math.max(0, 1 - (x / p.rx) ** 2)) + 0.002, false); b.rotation.x = Math.PI / 2 - 0.08; torso.add(b); }
  for (const s of [-1, 1]) { const y = 0.16, p = profileAt(vestBase, y), x = s * 0.082, z = p.cz + p.rz * Math.sqrt(Math.max(0, 1 - (x / p.rx) ** 2)) + 0.001; const w = mesh(new THREE.BoxGeometry(0.06, 0.006, 0.005), std({ color: '#0a1329', roughness: 0.8 }), x, y, z, false); w.rotation.set(-0.1, s * -0.06, s * 0.08); torso.add(w); }
  // ceinture + boucle
  torso.add(mesh(loft([ring(0.005, 0.146, 0.100), ring(0.05, 0.146, 0.100)], { segs: 40, sub: 1, capA: true, capB: true }), rubber));
  torso.add(mesh(new THREE.BoxGeometry(0.032, 0.03, 0.006), steel, 0, 0.0275, 0.1068, false));
  // bassin (pantalon)
  torso.add(mesh(loft([ring(0.052, 0.146, 0.098), ring(-0.02, 0.170, 0.101), ring(-0.065, 0.152, 0.088), ring(-0.115, 0.085, 0.058)], { segs: 36, sub: 3, capB: true }), trousers));

  /* cou et tête */
  torso.add(mesh(loft([ring(0.50, 0.064, 0.065), ring(0.60, 0.059, 0.060), ring(0.72, 0.057, 0.059, 0, 0.004)], { segs: 20, sub: 2 }), std({ color: '#6c4531', roughness: 0.55 }), 0, 0, 0, false));
  const head = new THREE.Group(); head.position.set(0, 0.787, 0.006); head.scale.setScalar(1.12); torso.add(head);
  const H = seated ? buildHead(18, 256, 128, 26, 0.011) : lite ? buildHead(30, 512, 256, 44, 0.0075) : buildHead(64, 1024, 512, 64, 0.0062);   // le conducteur (vu de loin) est en basse définition
  const skull = mesh(H.g, std({ map: H.tex, roughness: 0.52, metalness: 0, emissive: '#2a1208', emissiveIntensity: 0.3 }), 0, 0, 0, false); head.add(skull);
  // oreilles
  for (const s of [-1, 1]) { const ear = mesh(new THREE.SphereGeometry(1, 14, 10), std({ color: '#74492f', roughness: 0.55 }), s * 0.0825, -0.006, -0.004, false); ear.scale.set(0.0085, 0.028, 0.019); ear.rotation.y = s * -0.28; head.add(ear); }
  // yeux : globe, iris, pupille, paupière haute
  const eyeW = std({ color: '#ece6dc', roughness: 0.25 }), iris = std({ color: '#2f1a0e', roughness: 0.2 }), pupil = std({ color: '#050505', roughness: 0.1 }), lidM = std({ color: '#76492f', roughness: 0.55 });
  for (const s of [-1, 1]) {
    const eye = new THREE.Group(); eye.position.set(s * 0.0355, 0.012, 0.0765); head.add(eye);
    eye.add(mesh(new THREE.SphereGeometry(0.0118, 18, 14), eyeW, 0, 0, 0, false));
    const ir = mesh(new THREE.SphereGeometry(0.01195, 18, 12, 0, Math.PI * 2, 0, 0.5), iris, 0, 0, 0, false); ir.rotation.x = Math.PI / 2; eye.add(ir);
    const pu = mesh(new THREE.SphereGeometry(0.01200, 14, 10, 0, Math.PI * 2, 0, 0.22), pupil, 0, 0, 0, false); pu.rotation.x = Math.PI / 2; eye.add(pu);
    const up = mesh(new THREE.SphereGeometry(0.0127, 18, 10, 0, Math.PI * 2, 0, 0.62), lidM, 0, 0, 0, false); up.rotation.x = 0.5; eye.add(up);
  }
  // lunettes rondes fines, dorées
  const gl = new THREE.Group(); head.add(gl);
  const lensM = new THREE.MeshPhysicalMaterial({ color: '#dfeaff', roughness: 0.03, metalness: 0, transparent: true, opacity: 0.1, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  for (const s of [-1, 1]) {
    const rim = mesh(new THREE.TorusGeometry(0.0235, 0.0016, 8, 40), gold, s * 0.0355, 0.0125, 0.0985, false); rim.rotation.y = s * 0.1; gl.add(rim);
    const ln = new THREE.Mesh(new THREE.CircleGeometry(0.0233, 28), lensM); ln.position.set(s * 0.0355, 0.0125, 0.0985); ln.rotation.y = s * 0.1; gl.add(ln);
    const a = new THREE.Vector3(s * 0.0595, 0.0135, 0.0955), b = new THREE.Vector3(s * 0.0865, 0.011, -0.004), len = a.distanceTo(b);
    const tp = mesh(new THREE.CylinderGeometry(0.0012, 0.0012, len, 6), gold, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, false); tp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); gl.add(tp);
    gl.add(mesh(new THREE.SphereGeometry(0.0022, 8, 6), steel, s * 0.0125, -0.0045, 0.0925, false));
  }
  gl.add(mesh(new THREE.TorusGeometry(0.0075, 0.0014, 6, 14, Math.PI), gold, 0, 0.0185, 0.1005, false));
  // cheveux frisés : coque en relief + quelques boucles sur le dessus pour casser la silhouette
  head.add(mesh(H.shell, std({ vertexColors: true, roughness: 1 }), 0, 0, 0, false));

  /* bras */
  const arms = {};
  const mkHand = (s) => {
    const h = new THREE.Group();
    h.add(mesh(loft([ring(0.0, 0.027, 0.0165), ring(-0.03, 0.034, 0.0195), ring(-0.07, 0.037, 0.0195), ring(-0.09, 0.033, 0.0175)], { segs: 14, sub: 2, capB: true }), skin, 0, 0, 0, false));
    [[-0.0245, 0.058], [-0.0088, 0.068], [0.0068, 0.064], [0.0212, 0.052]].forEach(([fx, fl], k) => { const f = new THREE.Group(); f.position.set(fx * s, -0.09, 0.0); f.rotation.x = 0.35 + k * 0.05; f.add(mesh(loft([ring(0, 0.0085, 0.008), ring(-fl * 0.5, 0.0078, 0.0074), ring(-fl, 0.006, 0.0058)], { segs: 8, sub: 2, capB: true }), skin, 0, 0, 0, false)); h.add(f); });
    const th = new THREE.Group(); th.position.set(-s * 0.031, -0.022, 0.005); th.rotation.set(0.15, 0, s * 0.55); th.add(mesh(loft([ring(0, 0.011, 0.01), ring(-0.03, 0.009, 0.0088), ring(-0.056, 0.007, 0.0068)], { segs: 8, sub: 2, capB: true }), skin, 0, 0, 0, false)); h.add(th);
    return h;
  };
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.204, 0.478, 0); torso.add(sh);
    sh.add(mesh(new THREE.SphereGeometry(0.0468, 16, 12), shirt, 0, 0, 0));
    sh.add(mesh(loft([ring(0.0, 0.046, 0.046), ring(-0.09, 0.047, 0.046), ring(-0.2, 0.043, 0.043), ring(-0.3, 0.04, 0.04)], { segs: 20, sub: 2 }), shirt));
    const el = new THREE.Group(); el.position.set(0, -0.3, 0); sh.add(el);
    el.add(mesh(new THREE.SphereGeometry(0.0405, 14, 10), shirt, 0, 0, 0, false));
    el.add(mesh(loft([ring(0.0, 0.04, 0.04), ring(-0.09, 0.039, 0.039), ring(-0.2, 0.035, 0.035), ring(-0.25, 0.041, 0.041), ring(-0.275, 0.039, 0.039)], { segs: 20, sub: 2, capB: true }), shirt));   // manche + poignet légèrement bouffant
    el.add(mesh(loft([ring(-0.255, 0.0425, 0.0425), ring(-0.287, 0.0425, 0.0425)], { segs: 20, sub: 1, capB: true }), shirt, 0, 0, 0, false));   // manchette
    el.add(mesh(loft([ring(-0.27, 0.031, 0.031), ring(-0.31, 0.029, 0.027)], { segs: 14, sub: 1 }), skin, 0, 0, 0, false));   // poignet
    const hand = mkHand(s); hand.position.set(0, -0.3, 0); hand.rotation.y = s * 0.12; el.add(hand);
    if (s === 1) {   // montre dorée au poignet gauche
      el.add(mesh(new THREE.CylinderGeometry(0.0345, 0.0335, 0.02, 24, 1, true), goldD, 0, -0.312, 0, false));
      const wcase = mesh(new THREE.CylinderGeometry(0.0215, 0.0215, 0.011, 28), gold, 0.0345, -0.312, 0, false); wcase.rotation.z = Math.PI / 2; el.add(wcase);
      const dial = new THREE.Mesh(new THREE.CircleGeometry(0.018, 28), new THREE.MeshStandardMaterial({ map: dialTexture(), roughness: 0.3, metalness: 0.2 })); dial.position.set(0.0402, -0.312, 0); dial.rotation.y = Math.PI / 2; el.add(dial);
      const glass = new THREE.Mesh(new THREE.CircleGeometry(0.018, 28), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.12, roughness: 0.02, clearcoat: 1, depthWrite: false })); glass.position.set(0.0408, -0.312, 0); glass.rotation.y = Math.PI / 2; el.add(glass);
    } else {         // bracelet doré au poignet droit
      const chain = mesh(new THREE.TorusGeometry(0.0335, 0.0042, 8, 24), gold, 0, -0.312, 0, false); chain.rotation.x = Math.PI / 2; el.add(chain);
    }
    arms[s] = { sh, el };
  }

  /* jambes */
  const legs = {};
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.088, 0, 0); hips.add(hip);
    hip.add(mesh(new THREE.SphereGeometry(0.086, 16, 12), trousers, 0, -0.04, 0, false));
    hip.add(mesh(loft([ring(-0.04, 0.093, 0.097), ring(-0.14, 0.096, 0.099), ring(-0.30, 0.082, 0.085), ring(-0.46, 0.067, 0.071)], { segs: 24, sub: 3 }), trousers));
    const kn = new THREE.Group(); kn.position.set(0, -0.46, 0); hip.add(kn);
    kn.add(mesh(new THREE.SphereGeometry(0.0645, 14, 10), trousers, 0, 0, 0, false));
    kn.add(mesh(loft([ring(0.0, 0.067, 0.071), ring(-0.1, 0.064, 0.067), ring(-0.26, 0.058, 0.062), ring(-0.40, 0.056, 0.06), ring(-0.447, 0.062, 0.066)], { segs: 24, sub: 3, capB: true }), trousers));   // revers de pantalon
    // chaussure derby noire vernie : section « carrée » (pw<1) pour un dessous plat
    const BOT = -0.058, S = [[-0.084, 0.01, 0.030], [-0.068, 0.056, 0.042], [-0.02, 0.066, 0.048], [0.04, 0.058, 0.052], [0.105, 0.036, 0.054], [0.165, 0.014, 0.053], [0.21, -0.004, 0.047], [0.236, -0.022, 0.034], [0.247, -0.038, 0.016]];
    const upper = loft(S.map(([z, top, w]) => ring(z, w, (top - BOT) / 2, 0, -(top + BOT) / 2)), { segs: 24, sub: 3, capA: true, capB: true, pw: 0.8 }); upper.rotateX(Math.PI / 2);
    const foot = new THREE.Group(); foot.position.set(0, -0.4356, 0); foot.scale.setScalar(0.92); kn.add(foot);
    foot.add(mesh(upper, leather));
    // semelle : contour suivant la largeur de la chaussure
    const wAt = (z) => { for (let i = 0; i < S.length - 1; i++) if (z <= S[i + 1][0]) return lerp(S[i][2], S[i + 1][2], (z - S[i][0]) / (S[i + 1][0] - S[i][0])); return S[S.length - 1][2]; };
    const sh2 = new THREE.Shape(), zs = []; for (let k = 0; k <= 40; k++) zs.push(-0.088 + (0.25 + 0.088) * k / 40);
    zs.forEach((z, k) => { const w = Math.max(0.004, wAt(Math.max(-0.084, Math.min(0.244, z))) + 0.0015 - (z > 0.23 ? (z - 0.23) * 0.5 : 0)); k ? sh2.lineTo(w, z) : sh2.moveTo(w, z); });
    for (let k = zs.length - 1; k >= 0; k--) { const z = zs[k], w = Math.max(0.004, wAt(Math.max(-0.084, Math.min(0.244, z))) + 0.0015 - (z > 0.23 ? (z - 0.23) * 0.5 : 0)); sh2.lineTo(-w, z); }
    const sole = new THREE.ExtrudeGeometry(sh2, { depth: 0.018, bevelEnabled: false, curveSegments: 6 }); sole.rotateX(Math.PI / 2); sole.translate(0, BOT + 0.006, 0);
    foot.add(mesh(sole, rubber));
    // lacets
    [[0.055, 0.058], [0.078, 0.052], [0.101, 0.044], [0.124, 0.035]].forEach(([lz, ly]) => { const lc = mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.05, 6), rubber, 0, ly + 0.001, lz, false); lc.rotation.z = Math.PI / 2; foot.add(lc); });
    legs[s] = { hip, kn, foot };
  }
  if (seated) { legs[-1].hip.rotation.x = -1.45; legs[1].hip.rotation.x = -1.45; legs[-1].kn.rotation.x = 1.5; legs[1].kn.rotation.x = 1.5; }

  /* animation : marche / course / saut avec jambes à cinématique inverse (les pieds restent posés au sol) */
  const L1 = 0.46, L2 = 0.4356, LMAX = L1 + L2, HA = 0.0645;   // cuisse, mollet, hauteur de la cheville au-dessus du sol
  const clampN = (v, a, b) => Math.min(b, Math.max(a, v)), sstep = (a, b, x) => smooth((x - a) / (b - a));
  const G = { phase: 0, gait: 0, D: LMAX, lastU: [0, 0], crouch: 0, wasGround: true, lastVy: 0, air: 0, lean: 0, roll: 0, t: 0, prevSp: 0, look: 0 };
  const solveLeg = (leg, tz, ty, pitch) => {   // (tz,ty) : position de la cheville par rapport à la hanche (avant, haut)
    let d = Math.hypot(tz, ty); const md = LMAX * 0.9995; if (d > md) { tz *= md / d; ty *= md / d; d = md; }
    const flex = Math.PI - Math.acos(clampN((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1));
    const beta = Math.acos(clampN((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1)), alpha = Math.atan2(tz, -ty) + beta;
    return [-alpha, flex, pitch + alpha - flex];
  };
  const pitchAt = (u, ds, k) => {
    const toe = 0.45 + 0.25 * k;
    if (u < ds) { const q = u / ds; return q < 0.14 ? lerp(-0.22, 0, q / 0.14) : q < 0.68 ? 0 : lerp(0, toe, smooth((q - 0.68) / 0.32)); }
    const w = (u - ds) / (1 - ds); return lerp(toe, -0.22, smooth(Math.min(1, w * 1.25)));
  };
  const setLeg = (L, ang) => { L.hip.rotation.x = ang[0]; L.kn.rotation.x = ang[1]; L.foot.rotation.x = ang[2]; };
  const api = {
    root, rig, head, torso, hips, legs, arms,
    pose({ dt, speed, run, grounded, vy, turn = 0, onStep }) {
      G.t += dt; const t = G.t, sp = Math.min(speed, 18);
      // ----- paramètres de la foulée selon la vitesse -----
      const rk = sstep(2.6, 6.8, sp) * (run || sp > 8.5 ? 1 : 0.9), rk2 = sstep(8, 15, sp);
      const ds = lerp(0.62, 0.36, rk) - 0.06 * rk2, S = lerp(0.33, 0.47, rk) + 0.07 * rk2, lift = lerp(0.075, 0.2, rk) + 0.05 * rk2;
      const f = sp > 0.25 ? clampN((sp * ds) / (2 * S), 0.6, 3.5) : 0;
      if (grounded) G.phase = (G.phase + dt * f) % 1;
      G.gait += ((grounded && sp > 0.35 ? 1 : 0) - G.gait) * (1 - Math.exp(-dt * 12));
      const gk = smooth(G.gait);
      // atterrissage : on plie les jambes selon la vitesse de chute
      if (grounded && !G.wasGround) G.crouch = clampN(-G.lastVy / 13, 0.12, 1);
      G.wasGround = grounded; G.lastVy = vy; G.crouch *= Math.exp(-dt * 6.5);
      G.air += ((grounded ? 0 : 1) - G.air) * (1 - Math.exp(-dt * (grounded ? 16 : 22)));
      // ----- cibles des pieds -----
      const tg = [], dEff = LMAX * 0.996 - 0.04 * rk;
      let Dm = 9; const stance = [false, false];
      [-1, 1].forEach((sd, i) => {
        const u = (G.phase + (i ? 0.5 : 0)) % 1; let z, y;
        if (u < ds) { z = S - 2 * S * (u / ds); y = 0; stance[i] = true; }
        else {
          const w = (u - ds) / (1 - ds), m = -2 * S * (1 - ds) / ds * 0.55, h00 = 2 * w ** 3 - 3 * w * w + 1, h10 = w ** 3 - 2 * w * w + w, h01 = -2 * w ** 3 + 3 * w * w, h11 = w ** 3 - w * w;
          z = h00 * -S + h10 * m + h01 * S + h11 * m; y = lift * Math.sin(Math.PI * Math.pow(w, 0.78));
        }
        const pitch = pitchAt(u, ds, rk), raise = (pitch > 0 ? pitch * 0.16 : -pitch * 0.05);
        tg[i] = { u, z: z * gk, y: (y + raise) * gk, pitch: pitch * gk, st: u < ds };
        if (G.lastU[i] > 0.7 && u < 0.3 && grounded && G.gait > 0.4 && onStep) onStep(sp);
        G.lastU[i] = u;
        if (stance[i]) { const q = u / ds, dl = Math.sqrt(Math.max(0.04, dEff * dEff - z * z)) + raise * gk - 0.026 * Math.sin(Math.PI * q) * (1 - 0.5 * rk); Dm = Math.min(Dm, lerp(LMAX, dl, gk)); }
      });
      let Dt = Dm < 9 ? Dm : LMAX * (0.93 + 0.05 * Math.sin(G.phase * 6.28));    // en vol (course) : jambes pliées
      if (gk < 0.99 && Dm >= 9) Dt = lerp(LMAX * 0.995, Dt, gk);
      Dt = Math.min(LMAX * 0.998, Dt) - G.crouch * 0.2 - (1 - gk) * 0.004;
      G.D += (Dt - G.D) * (1 - Math.exp(-dt * 38));
      const D = G.D;
      // ----- jambes au sol -----
      const gl = {}; [-1, 1].forEach((sd, i) => { gl[sd] = solveLeg(legs[sd], tg[i].z, -(D - tg[i].y), tg[i].pitch); });
      // ----- pose en l'air -----
      const up = clampN(vy / 8, -1, 1);
      const al = { [-1]: [-(0.95 - 0.25 * (1 - up)), 1.35 - 0.3 * (1 - up), 0.35], 1: [0.25 + 0.2 * (1 - up), 0.55, 0.5] };
      for (const sd of [-1, 1]) setLeg(legs[sd], gl[sd].map((v, k) => lerp(v, al[sd][k], G.air)));
      // ----- bassin, buste, tête -----
      const zA = tg[0].z / S, zB = tg[1].z / S;            // -1 : jambe gauche, +1 : droite
      const yawP = -(zB - zA) * 0.5 * lerp(0.07, 0.14, rk) * gk;
      const dv = (sp - G.prevSp) / Math.max(dt, 1e-3); G.prevSp = sp;
      const leanT = (0.05 + 0.3 * rk + 0.012 * clampN(dv, -8, 12)) * gk + G.crouch * 0.35 - G.air * 0.06 * (vy < 0 ? 1 : 0);
      G.lean += (leanT - G.lean) * (1 - Math.exp(-dt * 8));
      const rollT = clampN(-turn * Math.min(sp, 12) * 0.014, -0.3, 0.3); G.roll += (rollT - G.roll) * (1 - Math.exp(-dt * 6));
      const br = Math.sin(t * 1.8) * 0.012 * (1 - gk);
      hips.position.y = HA + D; hips.position.x = 0;
      hips.rotation.y = yawP; hips.rotation.z = 0.5 * Math.sin(G.phase * 6.2832 + 0.2) * 0.05 * gk;
      torso.rotation.x = G.lean; torso.rotation.y = -1.7 * yawP; torso.rotation.z = -0.8 * hips.rotation.z + Math.sin(G.phase * 6.2832) * 0.025 * gk;
      torso.scale.set(1 + br, 1 + br * 0.5, 1 + br); rig.rotation.z = G.roll; rig.rotation.x = 0;
      // ----- bras -----
      const k = lerp(0.42, 1.0, rk) * gk, el0 = lerp(0.2, 1.2, rk);
      for (const sd of [-1, 1]) {
        const i = sd === -1 ? 0 : 1, zz = tg[i].z / S;                 // bras du même côté : opposé à la jambe
        let shx = k * zz * 0.9 + (1 - gk) * (Math.sin(t * 0.9 + (sd > 0 ? 3.14 : 0)) * 0.03 - 0.02);
        let elx = -(el0 * gk + 0.14 * (1 - gk)) - 0.32 * rk * Math.max(0, -shx);
        let shz = sd * (0.06 + 0.05 * rk) * 1;
        const ax = sd === -1 ? -2.3 + 0.35 * (1 - up) : -1.9 + 0.35 * (1 - up);   // saut : bras en l'air
        shx = lerp(shx, ax, G.air * 0.9) + G.crouch * 0.5; elx = lerp(elx, -0.55, G.air); shz = lerp(shz, sd * 0.55, G.air);
        arms[sd].sh.rotation.x = shx; arms[sd].sh.rotation.z = shz; arms[sd].el.rotation.x = elx;
      }
      // tête : stabilisée, petits regards à l'arrêt
      const glance = Math.sin(t * 0.5) * 0.28 * (1 - gk), tilt = Math.sin(t * 0.31) * 0.03;
      head.rotation.y += ((glance + turn * 0.05 * gk) - head.rotation.y) * (1 - Math.exp(-dt * 5));
      head.rotation.x = -G.lean * 0.7 + tilt * (1 - gk) + (G.air ? 0.1 * G.air : 0); head.rotation.z = -G.roll * 0.4;
    },
    reset() { G.phase = 0; G.gait = 0; G.D = LMAX; G.crouch = 0; G.air = 0; G.wasGround = true; },
    sit() {},
  };
  rig.traverse((o) => { if (o.isMesh && o.castShadow === undefined) o.castShadow = true; });
  api.buildMs = performance.now() - t0;
  return api;
}
