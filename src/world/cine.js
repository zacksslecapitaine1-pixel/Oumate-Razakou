// Mode « film » : la caméra du monde suit le défilement de la page.
// Maquette flottante (diorama) → plongée dans l'île → logos qui spiralent vers la tête → survol des projets → balade en voiture → coucher de soleil.
import * as THREE from 'three';
import * as T from './terrain.js';
import { PROJECTS } from '../data.js';
import { LOGOS } from '../logos.js';
import portraitUrl from '../assets/portrait-hero.jpg';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const lerp = (a, b, t) => a + (b - a) * t;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const DIORAMA_R = 310;
const BASE_Y = -46;

// Ciel « studio » : fond bleu nuit, étoiles discrètes, lumière chaude de côté
export const STUDIO = {
  top: '#040b1c', mid: '#0d2042', horizon: '#2b4672', sun: '#ffe3b4', sunDir: [0.55, 0.5, 0.66], sunSize: 0.00001,
  cloudLit: '#2f4d82', cloudShade: '#08122a', cloud: 0.2, stars: 0.55,
  fog: '#0a1730', fogDensity: 0.00012, hemiSky: '#8fb2ff', hemiGround: '#3a3022', hemiI: 1.05,
  sunI: 4.6, exposure: 1.0, deep: '#0b4a6f', shallow: '#3cc3c3', lamps: 0.35,
};

/* ================= diorama : tranche de l'île, eau en coupe, socle ================= */
function buildDiorama(R) {
  const g = new THREE.Group();
  const step = 5, n = Math.round((2 * R) / step);
  const edge = (side, i) => {
    const u = -R + (i / n) * 2 * R;
    if (side === 0) return [u, R]; if (side === 1) return [R, -u]; if (side === 2) return [-u, -R]; return [-R, u];
  };
  const C = (hex) => new THREE.Color(hex);
  const layer = [C('#1f2430'), C('#3d3f4a'), C('#6a523a'), C('#a98a5a')];
  const topCol = (h) => (h < -0.4 ? C('#d9c08a') : h < 1.25 ? C('#ecd29b') : C('#5d9a3a'));
  const pos = [], col = [], idx = [], wpos = [], wcol = [], widx = [], nrm = [], wnrm = [];
  const OUT = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  const LV = [BASE_Y, -33, -21, -10];
  for (let s = 0; s < 4; s++) {
    for (let i = 0; i <= n; i++) {
      const [x, z] = edge(s, i); const h = T.heightAt(x, z);
      const tc = topCol(h);
      for (let k = 0; k < 5; k++) {
        const y = k === 4 ? h : Math.max(BASE_Y, Math.min(LV[k], h - 0.25 * (4 - k))); pos.push(x, y, z);
        const c = k < 4 ? (k === 0 ? layer[0] : k === 1 ? layer[1] : k === 2 ? layer[2] : layer[3]) : tc;
        col.push(c.r, c.g, c.b); nrm.push(OUT[s][0], 0, OUT[s][1]);
      }
      if (i < n) { const a = (s * (n + 1) + i) * 5; for (let k = 0; k < 4; k++) { idx.push(a + k, a + k + 5, a + k + 1, a + k + 1, a + k + 5, a + k + 6); } }
      // eau en coupe (là où le terrain est sous le niveau de la mer)
      const wb = (s * (n + 1) + i) * 2, deep = C('#0b4f78'), lite = C('#58d3d0');
      const hb = Math.min(h, 0);
      wpos.push(x, hb, z, x, 0, z); wnrm.push(OUT[s][0], 0, OUT[s][1], OUT[s][0], 0, OUT[s][1]); wcol.push(deep.r, deep.g, deep.b, lite.r, lite.g, lite.b);
      if (i < n) widx.push(wb, wb + 2, wb + 1, wb + 1, wb + 2, wb + 3);
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  const wall = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }));
  g.add(wall);
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wpos, 3)); wg.setAttribute('color', new THREE.Float32BufferAttribute(wcol, 3)); wg.setIndex(widx); wg.setAttribute('normal', new THREE.Float32BufferAttribute(wnrm, 3));
  const water = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false, emissive: '#0a4a66', emissiveIntensity: 0.35 }));
  water.renderOrder = 2; g.add(water);

  // dessous de la tranche et socle
  const navy = new THREE.MeshStandardMaterial({ color: '#0a1b36', roughness: 0.62, metalness: 0.12 });
  const gold = new THREE.MeshStandardMaterial({ color: '#d9b45a', roughness: 0.34, metalness: 0.55, emissive: '#8a6420', emissiveIntensity: 0.7 });
  const bottom = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, 2 * R), new THREE.MeshStandardMaterial({ color: '#1f2430', roughness: 1, side: THREE.DoubleSide })); bottom.rotation.x = Math.PI / 2; bottom.position.y = BASE_Y; g.add(bottom);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(2 * R + 26, 12, 2 * R + 26), navy); slab.position.y = BASE_Y - 6; g.add(slab);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(2 * R + 31, 2.4, 2 * R + 31), gold); trim.position.y = BASE_Y + 0.6; g.add(trim);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(2 * R + 8, 12, 2 * R + 8), navy); foot.position.y = BASE_Y - 18; g.add(foot);
  // plaque avec le nom, sur les quatre faces
  const cv = document.createElement('canvas'); cv.width = 1536; cv.height = 96; const cx = cv.getContext('2d');
  cx.fillStyle = '#0c2142'; cx.fillRect(0, 0, cv.width, cv.height);
  cx.fillStyle = '#e2c275'; cx.font = '600 54px "Cormorant Garamond", Georgia, serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  cx.fillText('OUMATE RAZAKOU   ·   LOMÉ, TOGO   ·   PORTFOLIO', cv.width / 2, cv.height / 2 + 2);
  const ptex = new THREE.CanvasTexture(cv); ptex.colorSpace = THREE.SRGBColorSpace; ptex.anisotropy = 8;
  const pm = new THREE.MeshStandardMaterial({ map: ptex, roughness: 0.5, metalness: 0.2 });
  for (let s = 0; s < 4; s++) {
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(2 * R * 0.78, (2 * R * 0.78) * (96 / 1536)), pm);
    const a = (s * Math.PI) / 2; pl.position.set(Math.sin(a) * (R + 13.05), BASE_Y - 6, Math.cos(a) * (R + 13.05)); pl.rotation.y = a; g.add(pl);
  }
  // halo doré sous le socle
  const hc = document.createElement('canvas'); hc.width = hc.height = 256; const hg = hc.getContext('2d'); const rg = hg.createRadialGradient(128, 128, 10, 128, 128, 128);
  rg.addColorStop(0, 'rgba(226,194,117,0.55)'); rg.addColorStop(0.45, 'rgba(226,194,117,0.14)'); rg.addColorStop(1, 'rgba(226,194,117,0)'); hg.fillStyle = rg; hg.fillRect(0, 0, 256, 256);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(R * 4.2, R * 4.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(hc), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  halo.rotation.x = -Math.PI / 2; halo.position.y = BASE_Y - 30; g.add(halo);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return g;
}

/* ================= flamme de logos ================= */
function buildFlame(scene, headWorld, lite) {
  const group = new THREE.Group(); group.visible = false; scene.add(group);
  const items = LOGOS.map((l) => ({ ...l }));
  for (const gl of ['σ', 'Σ', '∫', 'β', 'α', 'Δ', 'VaR', 'N(d₁)', 'ROI', 'P/E', 'ETF', 'VWAP', '%', '€']) items.push({ g: 'fin', name: gl, glyph: gl, hex: 'E2C275' });
  // mélange déterministe pour alterner les familles
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = items.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [items[i], items[j]] = [items[j], items[i]]; }
  const N = items.length;

  const mkTex = (it) => {
    const S = 144, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
    const gr = g.createRadialGradient(S / 2, S * 0.32, 6, S / 2, S / 2, S / 2); gr.addColorStop(0, '#244a80'); gr.addColorStop(1, '#0a1c38');
    g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 6, 0, Math.PI * 2); g.fillStyle = gr; g.fill(); g.lineWidth = 5; g.strokeStyle = '#e2c275'; g.stroke();
    if (it.path) {
      const col = new THREE.Color('#' + it.hex), lum = col.r * 0.2126 + col.g * 0.7152 + col.b * 0.0722;
      g.save(); const sc = 3.83; g.translate(S / 2 - 12 * sc, S / 2 - 12 * sc); g.scale(sc, sc); g.fillStyle = lum < 0.2 ? '#f5f1e8' : '#' + it.hex; g.fill(new Path2D(it.path)); g.restore();
    } else {
      g.fillStyle = '#e2c275'; g.textAlign = 'center'; g.textBaseline = 'middle'; const small = it.glyph.length > 2; g.font = `600 ${small ? 40 : 72}px "Cormorant Garamond", Georgia, serif`; g.fillText(it.glyph, S / 2, S / 2 + 4);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };

  const head0 = headWorld(new THREE.Vector3());
  const tokens = items.map((it, k) => {
    const m = new THREE.SpriteMaterial({ map: mkTex(it), transparent: true, depthWrite: false, fog: false });
    const sp = new THREE.Sprite(m); sp.visible = false; group.add(sp);
    const a = rnd() * Math.PI * 2, R = 8 + rnd() * 14, h = -0.8 + rnd() * 9.5;
    const tint = new THREE.Color(it.glyph ? '#e2c275' : '#' + it.hex); tint.lerp(new THREE.Color('#ffb347'), 0.45);
    return { sp, S: V(Math.cos(a) * R, h, Math.sin(a) * R), spin: (rnd() < 0.5 ? -1 : 1) * (2.2 + rnd() * 2.6), amp: 0.9 + rnd() * 1.5, freq: 2 + rnd() * 1.6, ph: rnd() * 6.28, t: 0.1 + (0.86 * (k + rnd() * 0.7)) / N, tint, pos: new THREE.Vector3() };
  });
  const DUR = 0.17; // part du défilement que dure un vol

  const mkPoints = (n) => {
    const geo = new THREE.BufferGeometry(); const P = new Float32Array(n * 3), Cc = new Float32Array(n * 3), Sz = new Float32Array(n), Al = new Float32Array(n);
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('aColor', new THREE.BufferAttribute(Cc, 3)); geo.setAttribute('aSize', new THREE.BufferAttribute(Sz, 1)); geo.setAttribute('aAlpha', new THREE.BufferAttribute(Al, 1));
    const pts = new THREE.Points(geo, pointsMat); pts.frustumCulled = false; group.add(pts); return { pts, P, Cc, Sz, Al, geo };
  };
  const pointsMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 600 } },
    vertexShader: 'attribute float aSize; attribute float aAlpha; attribute vec3 aColor; varying vec3 vC; varying float vA; uniform float uK; void main(){ vC=aColor; vA=aAlpha; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=max(aSize*uK/max(-mv.z,0.1),0.0); gl_Position=projectionMatrix*mv; }',
    fragmentShader: 'varying vec3 vC; varying float vA; void main(){ float d=length(gl_PointCoord-0.5)*2.0; float a=1.0-smoothstep(0.0,1.0,d); a*=a; gl_FragColor=vec4(vC*a*vA,1.0); }',
  });
  const TR = lite ? 8 : 16, trail = mkPoints(N * TR), NF = lite ? 70 : 150, flame = mkPoints(NF);
  const light = new THREE.PointLight('#ffb25a', 0, 12, 1.6); group.add(light);
  const halo = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const r = g.createRadialGradient(64, 64, 4, 64, 64, 64); r.addColorStop(0, 'rgba(255,214,140,0.9)'); r.addColorStop(0.4, 'rgba(255,170,70,0.28)'); r.addColorStop(1, 'rgba(255,150,40,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); sp.visible = false; group.add(sp); return sp; })();

  const tmp = V(0, 0, 0), head = V(0, 0, 0);
  const pathPos = (tk, s, out) => {
    const e = Math.pow(clamp(s, 0, 1), 1.55), r = 1 - e, ang = r * tk.spin;
    const rx = tk.S.x, rz = tk.S.z, c = Math.cos(ang), sn = Math.sin(ang);
    const wob = tk.amp * Math.sin(s * tk.freq * Math.PI * 2 + tk.ph) * Math.pow(r, 0.85);
    out.set(head.x + (rx * c - rz * sn) * r + wob * 0.55 * Math.cos(ang + 1.6), head.y + 0.1 + tk.S.y * r + wob * 0.8, head.z + (rx * sn + rz * c) * r + wob * 0.55 * Math.sin(ang + 1.6));
    return out;
  };
  let energy = 0;
  return {
    group, energy: () => energy,
    update(fp, time, camera, renderer, active) {
      group.visible = active && fp > 0.001; if (!group.visible) return;
      headWorld(head); head.y += 0.02;
      const h = renderer.getDrawingBufferSize(new THREE.Vector2()).y; pointsMat.uniforms.uK.value = (h * 0.5) / Math.tan((camera.fov * Math.PI) / 360);
      let absorbed = 0, pulse = 0;
      for (let i = 0; i < N; i++) {
        const tk = tokens[i], s = (fp - (tk.t - DUR)) / DUR;
        if (s >= 1) absorbed++; else if (s > 0.9) pulse += Math.sin(((s - 0.9) / 0.1) * Math.PI) * 0.12;
        const vis = s > 0 && s < 1; tk.sp.visible = vis;
        if (vis) { pathPos(tk, s, tk.pos); tk.sp.position.copy(tk.pos); const sc = 0.78 + 1.35 * Math.pow(1 - s, 1.2); tk.sp.scale.set(sc, sc, 1); tk.sp.material.opacity = smooth(s * 6) * (1 - smooth((s - 0.93) / 0.07)); }
        for (let j = 0; j < TR; j++) {
          const o = i * TR + j, sj = s - j * 0.014, k3 = o * 3;
          if (!vis || sj <= 0) { trail.Al[o] = 0; trail.Sz[o] = 0; continue; }
          pathPos(tk, sj, tmp); trail.P[k3] = tmp.x; trail.P[k3 + 1] = tmp.y; trail.P[k3 + 2] = tmp.z;
          const q = j / TR; trail.Cc[k3] = lerp(tk.tint.r, 1.0, q * 0.4) * 1.5; trail.Cc[k3 + 1] = lerp(tk.tint.g, 0.55, q * 0.6) * 1.5; trail.Cc[k3 + 2] = lerp(tk.tint.b, 0.12, q * 0.8) * 1.5;
          trail.Al[o] = Math.pow(1 - q, 1.5) * 0.85; trail.Sz[o] = 0.34 * (1 - q * 0.65);
        }
      }
      const tgt = absorbed / N; energy += (tgt + pulse - energy) * 0.12; const E = clamp(energy, 0, 1.3);
      for (let j = 0; j < NF; j++) {
        const ph = (time * 0.85 + j * 0.6180339) % 1, k3 = j * 3, a = j * 2.399 + time * 0.7, rad = (1 - ph) * 0.11 * (0.5 + E), hh = ph * (0.12 + 0.95 * E);
        flame.P[k3] = head.x + Math.cos(a) * rad + Math.sin(time * 2.4 + j * 3.1) * 0.035 * ph; flame.P[k3 + 1] = head.y + 0.1 + hh; flame.P[k3 + 2] = head.z + Math.sin(a) * rad;
        flame.Sz[j] = (0.1 + 0.24 * E) * (1 - ph * 0.8); flame.Al[j] = Math.pow(1 - ph, 1.1) * smooth(E * 5) * 0.9;
        flame.Cc[k3] = 1.9; flame.Cc[k3 + 1] = lerp(1.55, 0.45, ph); flame.Cc[k3 + 2] = lerp(0.8, 0.06, ph);
      }
      for (const o of [trail, flame]) { o.geo.attributes.position.needsUpdate = true; o.geo.attributes.aColor.needsUpdate = true; o.geo.attributes.aSize.needsUpdate = true; o.geo.attributes.aAlpha.needsUpdate = true; }
      light.position.set(head.x, head.y + 0.35, head.z); light.intensity = E * 14;
      halo.visible = E > 0.02; halo.position.set(head.x, head.y + 0.12 + E * 0.25, head.z); const hs = 0.9 + E * 1.8; halo.scale.set(hs, hs, 1); halo.material.opacity = clamp(E * 1.1, 0, 0.85);
    },
    dispose() { scene.remove(group); },
  };
}

/* ================= le film ================= */
export function createCine(ctx) {
  const { scene, camera, renderer, ocean, sky, post, lite, char, car, LM, P, K, parking, blendTod, headWorld } = ctx;
  const skyU = sky.uniforms; const phTex = new THREE.TextureLoader().load(portraitUrl); phTex.colorSpace = THREE.SRGBColorSpace; phTex.anisotropy = 4; skyU.uPhoto.value = phTex;
  const aspectNow = () => camera.aspect || 1.7;
  const S = { x: P.x, z: P.z }; const gy = T.heightAt(S.x, S.z);
  const headBase = V(S.x, gy + 1.62, S.z);
  const front = (dx, dy, dz) => V(headBase.x + dx, headBase.y + dy, headBase.z + dz); // décalage depuis la tête
  const ring = (u, lane) => T.ringAt(u, lane);
  const L = T.ringLength();

  /* ----- points de passage ----- */
  const W = [];
  const base = { fov: 48, clip: 0, tilt: 0.08, tod: 1, flame: 0, shift: 0, dio: 0, face: 0, car: -1, photo: 0, lift: 0 };
  const w = (a, p, l, o = {}) => { W.push({ ...base, a, p, l, ...o }); };
  const orb = (az, el, D) => V(Math.sin(az) * Math.cos(el) * D, Math.sin(el) * D - 5, Math.cos(az) * Math.cos(el) * D);
  const D2R = Math.PI / 180, c0 = V(0, -4, 0);

  const boxOf = (l) => { l.holder.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(l.holder); return { c: b.getCenter(new THREE.Vector3()), s: b.getSize(new THREE.Vector3()) }; };
  const stopFor = (l, { rot = 0.3, k = 1, high = 0 } = {}) => {
    const { c, s } = boxOf(l), g0 = T.heightAt(l.x, l.z), d = clamp(Math.max(s.x, s.z) * 1.3 + s.y * 0.7 + 18, 34, 125) * k;
    const fx = Math.sin(l.yaw), fz = Math.cos(l.yaw), cr = Math.cos(rot), sr = Math.sin(rot);
    return { p: V(c.x + (fx * cr + fz * sr) * d, g0 + Math.max(5, s.y * 0.3) + high, c.z + (-fx * sr + fz * cr) * d), l: V(c.x, g0 + Math.max(4, s.y * 0.42), c.z) };
  };
  // dans la cité : la caméra se place dans la rue d'en face, en biais, un peu en hauteur
  const cityStop = (l, { side = 1, sideD = null, fwd = 13.5, h = 9, ly = null } = {}) => {
    const { c, s } = boxOf(l), sz = Math.cos(l.yaw) >= 0 ? 1 : -1, fz0 = l.z + sz * l.fp.hd, sd = sideD ?? (l.fp.hw + 15);
    return { p: V(l.x + side * sd, T.ROAD_H + h, fz0 + sz * fwd), l: V(c.x, T.ROAD_H + (ly ?? Math.max(3.5, s.y * 0.45)), c.z) };
  };

  // hero : la maquette flottante
  w('hero@0', orb(32 * D2R, 27 * D2R, 2050), c0, { fov: 28, clip: 1, tilt: 1, tod: 0, shift: 0.2, dio: 1, photo: 1, lift: -0.2 });
  w('hero@1', orb(78 * D2R, 25 * D2R, 1800), c0, { fov: 29, clip: 1, tilt: 1, tod: 0, shift: 0.14, dio: 1, photo: 0.9, lift: -0.12 });
  w('about@0', orb(118 * D2R, 29 * D2R, 1120), c0, { fov: 31, clip: 1, tilt: 0.9, tod: 0, shift: 0.04, dio: 1, photo: 0.3 });
  w('about@0.4', orb(148 * D2R, 42 * D2R, 700), V(0, -4, 60), { fov: 36, clip: 0.45, tilt: 0.6, tod: 0.55, dio: 0.4 });
  w('about@1', V(S.x + 80, 135, S.z - 250), V(S.x, gy + 4, S.z), { fov: 40, clip: 0, tilt: 0.25, tod: 1 });
  // compétences : face au personnage, les logos arrivent en spirale
  w('skills@0', front(11, 5.5, -23), front(0, -0.2, 0), { fov: 38, flame: 0, face: 1, shift: 0.1 });
  w('skills@0.5', front(2.6, 0.25, -3.9), front(0, -0.05, 0), { fov: 40, flame: 0.5, face: 1, shift: 0.1 });
  w('skills@1', front(-3.1, 0.55, -4.1), front(0, 0.12, 0), { fov: 38, flame: 1, face: 1, shift: 0.1 });
  // projets : survol des 8 meilleurs
  const feat = PROJECTS.filter((p) => p.featured).sort((a, b) => a.featured - b.featured);
  const stops = feat.map((p, i) => { const l = LM.find((x) => x.proj && x.proj.id === p.id); return l ? { ...cityStop(l, { side: l.x > 0 ? -1 : 1, h: 8.5 + (i % 2) * 2 }), id: p.id } : null; }).filter(Boolean);
  const cruise = (a, b) => ({ p: V((a.p.x + b.p.x) / 2, 120, (a.p.z + b.p.z) / 2), l: V(b.l.x, b.l.y, b.l.z) });
  const startStop = { p: front(-3.1, 0.55, -4.1), l: front(0, 0.12, 0) };
  { let prev = { p: V(S.x - 10, 90, S.z - 70), l: stops[0] ? stops[0].l : c0 };
    stops.forEach((st, i) => {
      const cr = cruise(i === 0 ? { p: V(S.x, 60, S.z - 60) } : stops[i - 1], st);
      w(`projects@${(i / stops.length).toFixed(4)}`, cr.p, cr.l, { fov: 56, flame: 1, shift: 0.2 });
      w(`projects@${((i + 0.5) / stops.length).toFixed(4)}`, st.p, st.l, { fov: 42, flame: 1, shift: 0.2 });
      prev = st;
    });
    const last = stops[stops.length - 1] || prev; const bl = LM.find((x) => x.id === 'bourse');
    const bs = bl ? cityStop(bl, { side: -1, sideD: 30, fwd: 16, h: 16 }) : { p: V(-40, 20, 60), l: c0 };
    w('projects@1', V((last.p.x + bs.p.x) / 2, 120, (last.p.z + bs.p.z) / 2), bs.l, { fov: 56, flame: 1, shift: 0.24 });
    // finance : la Bourse
    w('finance@0', bs.p, bs.l, { fov: 42, flame: 1, shift: 0.27 });
    const bs2 = bl ? cityStop(bl, { side: 1, sideD: 34, fwd: 18, h: 22 }) : bs;
    w('finance@1', bs2.p, bs2.l, { fov: 42, flame: 1, shift: 0.27 });
  }
  // parcours : un tour de l'anneau en voiture
  const J0 = 0, JL = L * 0.9; let jIdx0 = W.length;
  for (let j = 0; j <= 5; j++) {
    const f = j / 5, u = J0 + f * JL, cp = ring(u, 2.6), nxt = ring(u + 12, 2.6);
    const cam = j % 2 === 0 ? ring(u - 17, -(2.6 + 6)) : ring(u + 3, -(2.6 + 15));
    const tod = lerp(1, 2, smooth(f * 1.2));
    w(`journey@${f.toFixed(3)}`, V(cam.x, T.ROAD_H + (j % 2 ? 4.2 : 5.4), cam.z), j % 2 === 0 ? V(nxt.x, T.ROAD_H + 1.3, nxt.z) : V(cp.x, T.ROAD_H + 1.2, cp.z), { fov: 52, flame: 1, tod, car: f, shift: 0.14 });
  }
  const jIdx1 = W.length - 1;
  // contact : la tour puis le kiosque, au coucher du soleil
  const tw = LM.find((x) => x.id === 'tower'), ts = tw ? stopFor(tw, { rot: 0.2, k: 1.5, high: 4 }) : { p: V(0, 30, 110), l: V(0, 30, 0) };
  const ck = LM.find((x) => x.id === 'contact'), cs = ck ? cityStop(ck, { side: -1, sideD: 30, fwd: 20, h: 9, ly: 4.5 }) : ts;
  w('contact@0', ts.p, ts.l, { fov: 46, tod: 2, car: -1 });
  w('contact@1', cs.p, cs.l, { fov: 44, tod: 2 });
  // final : retour sur la plage, prêt à jouer
  w('world@0', front(4.4, 0.35, -6.2), front(0, 0.0, 0), { fov: 42, tod: 2, flame: 1, face: 1 });
  w('world@1', front(9.5, 3.4, -13.5), front(0, -0.2, 0), { fov: 44, tod: 2, flame: 1, face: 1 });
  const n = W.length;
  const curveP = new THREE.CatmullRomCurve3(W.map((x) => x.p), false, 'centripetal'), curveL = new THREE.CatmullRomCurve3(W.map((x) => x.l), false, 'centripetal');

  /* ----- éléments de décor ----- */
  const dio = buildDiorama(DIORAMA_R); scene.add(dio);
  const planes = [new THREE.Plane(V(-1, 0, 0), 1e6), new THREE.Plane(V(1, 0, 0), 1e6), new THREE.Plane(V(0, 0, -1), 1e6), new THREE.Plane(V(0, 0, 1), 1e6)];
  renderer.clippingPlanes = planes;
  const flame = buildFlame(scene, headWorld, lite);

  /* ----- état ----- */
  let target = 0, cur = 0, active = true, time = 0, mx = 0, my = 0, smx = 0, smy = 0, clipK = 1, face = 0, curFov = 30;
  const pos = V(0, 0, 0), look = V(0, 0, 0), cp = new THREE.Vector3(), cl = new THREE.Vector3();
  const sc = (key, i0, i1, f) => lerp(W[i0][key], W[i1][key], f);
  let carMode = -2, wasCar = false;

  function setClip(k) {
    clipK = k; const H = k >= 0.999 ? DIORAMA_R : DIORAMA_R + Math.pow(1 - k, 2.2) * 2600;
    const h2 = k >= 0.999 ? DIORAMA_R : (k <= 0.001 ? 1e6 : H); for (const p of planes) p.constant = h2; ocean.uniforms.uBoxH.value = h2;
    dio.visible = k > 0.02; dio.position.y = -Math.pow(1 - clamp(k, 0, 1), 1.4) * 700;
  }
  function placeCar(f, dt) {
    if (f < 0) {
      if (wasCar) { car.root.position.set(parking.x, parking.y, parking.z); car.root.rotation.set(0, parking.yaw, 0); car.setDriverVisible(false); wasCar = false; }
      return;
    }
    const u = J0 + clamp(f, 0, 1) * JL, p = ring(u, 2.6);
    car.root.position.set(p.x, T.ROAD_H + 0.05, p.z); car.root.rotation.set(0, p.yaw, 0); car.setDriverVisible(true); wasCar = true;
    car.update(dt, { speed: 13, steer: 0, braking: false, night: 0 });
  }

  const api = {
    waypoints: W.map((x) => x.a), journey: [jIdx0, jIdx1], count: n,
    get active() { return active; }, set active(v) { active = !!v; flame.group.visible = active; },
    get wide() { return clipK > 0.5; }, get clipK() { return clipK; }, get index() { return cur; },
    setIndex(i) { target = clamp(i, 0, n - 1); },
    jump(i) { target = cur = clamp(i, 0, n - 1); },
    pointer(nx, ny) { mx = nx; my = ny; },
    camState() { return { pos: camera.position.clone(), look: look.clone(), fov: camera.fov }; },
    update(dt, t) {
      time = t; if (!active) return;
      cur += (target - cur) * (1 - Math.exp(-dt * 6)); if (Math.abs(target - cur) < 1e-4) cur = target;
      const i0 = clamp(Math.floor(cur), 0, n - 2), f = clamp(cur - i0, 0, 1), fs = smooth(f), tt = cur / (n - 1);
      curveP.getPoint(tt, cp); curveL.getPoint(tt, cl);
      const dioW = lerp(W[i0].dio, W[i0 + 1].dio, fs), clip = sc('clip', i0, i0 + 1, fs), fovT = sc('fov', i0, i0 + 1, fs);
      // dérive lente de la maquette
      if (dioW > 0.01) { const a = time * 0.035 * dioW, c = Math.cos(a), s = Math.sin(a); cp.set(cp.x * c + cp.z * s, cp.y, -cp.x * s + cp.z * c); }
      // adaptation aux écrans étroits
      const asp = aspectNow(), phW0 = sc('photo', i0, i0 + 1, fs), fit = (1 + Math.max(0, 1.55 / asp - 1) * smooth(clip) * 0.78) * (asp > 1.15 ? 1 : 1 + 0.12 * phW0);
      pos.copy(cp); look.copy(cl); if (fit > 1.001) pos.sub(look).multiplyScalar(fit).add(look);
      // parallaxe souris
      smx += (mx - smx) * (1 - Math.exp(-dt * 3)); smy += (my - smy) * (1 - Math.exp(-dt * 3));
      const dist = pos.distanceTo(look), A = clamp(dist * 0.018, 0.04, 14);
      camera.up.set(0, 1, 0); camera.position.copy(pos); camera.lookAt(look);
      camera.translateX(smx * A); camera.translateY(-smy * A * 0.55);
      camera.position.y += Math.sin(time * 0.6) * (dioW > 0.5 ? dist * 0.002 : 0.04);
      // optique
      camera.near = clamp(dist * 0.012, 0.08, 22); camera.far = Math.max(5000, dist * 1.6); curFov += (fovT - curFov) * (1 - Math.exp(-dt * 8)); camera.fov = curFov;
      const photoW = sc('photo', i0, i0 + 1, fs), shift = sc('shift', i0, i0 + 1, fs) * (asp > 1.15 ? 1 : 0), lift = asp > 1.15 ? sc('lift', i0, i0 + 1, fs) : 0.2 + 0.1 * dioW - 0.24 * photoW, vw = renderer.domElement.clientWidth || 1, vh = renderer.domElement.clientHeight || 1;
      if (shift > 0.002 || lift > 0.002) camera.setViewOffset(vw, vh, -shift * vw, lift * vh, vw, vh); else if (camera.view && camera.view.enabled) camera.clearViewOffset();
      camera.updateProjectionMatrix();
      // monde : coupe, heure, étalonnage
      setClip(clip);
      { // photo d'accueil intégrée au ciel (fond), réglée selon l'écran
        const sz = renderer.getDrawingBufferSize(new THREE.Vector2()); skyU.uRes.value.copy(sz); skyU.uPhotoA.value = photoW;
        if (asp > 1.15) { skyU.uPh1.value.set(0.65, 0.31, 0.63, 0.34); skyU.uPh2.value.set(1.25, 1.066, 0, 0); }
        else { skyU.uPh1.value.set(0.65, 0.31, 0.5, 0.17); skyU.uPh2.value.set(0.76, 1.066, 1, 0); }
      }
      const tod = sc('tod', i0, i0 + 1, fs), ta = Math.floor(tod), tb = Math.min(2, ta + 1); blendTod(['studio', 'day', 'sunset'][ta], ['studio', 'day', 'sunset'][tb], tod - ta);
      const tl = sc('tilt', i0, i0 + 1, fs);
      post.look({ uTilt: 0.32 + tl * 1.5, uBand: lerp(0.3, 0.1, tl), uSat: 1.14 + tl * 0.2, uVig: 0.3 + tl * 0.22, uContrast: 1.07 + tl * 0.05 });
      // personnage : se tourne vers la caméra pendant les gros plans
      const fw = sc('face', i0, i0 + 1, fs); face += (fw - face) * 0.1;
      if (face > 0.02) { const want = Math.atan2(camera.position.x - P.x, camera.position.z - P.z); let d = (want - P.face) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; P.face += d * Math.min(1, face * 0.07); }
      // voiture
      const cf = lerp(W[i0].car, W[i0 + 1].car, fs); const cm = W[i0].car >= 0 && W[i0 + 1].car >= 0 ? cf : (cur >= jIdx0 - 0.4 && cur <= jIdx1 + 0.4 ? clamp((cur - jIdx0) / (jIdx1 - jIdx0), 0, 1) : -1);
      placeCar(cm, dt);
      // flamme de logos
      flame.update(sc('flame', i0, i0 + 1, fs), time, camera, renderer, true);
    },
    setClip, resume() { active = true; },
    dispose() { flame.dispose(); scene.remove(dio); renderer.clippingPlanes = []; },
  };
  setClip(1);
  return api;
}
