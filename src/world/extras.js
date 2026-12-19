// Éléments de vie : pièces d'or, voiliers, mouettes, lucioles, halos des lampadaires, circulation.
import * as THREE from 'three';
import { heightAt, ROAD_H, PLAZA_R, ringAt, ringLength, coastR, WATER } from './terrain.js';
import { PIER, mulberry } from './nature.js';
import { createProceduralCar as createCar } from './car.js';

const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();

/* ---------- Pièces d'or ---------- */
export function buildCoins({ lite = false } = {}) {
  const pts = [];
  [0.2, 0.52, 0.86].forEach((k) => pts.push([PIER.x, PIER.z0 + (PIER.z1 - PIER.z0) * k, PIER.y + 1.1]));
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.3; pts.push([Math.cos(a) * 21, Math.sin(a) * 21, ROAD_H + 1.1]); }
  for (let i = 0; i < 10; i++) { const p = ringAt((i / 10) * ringLength() + 18, 0); pts.push([p.x, p.z, ROAD_H + 1.2]); }
  for (const x of [-75, 75]) for (const z of [-84, -28, 28, 84]) pts.push([x, z, ROAD_H + 1.2]);
  for (const [x, z] of [[40, 0], [-40, 0], [110, 0], [-110, 0], [0, -70], [0, 70], [0, 140], [0, 175]]) pts.push([x, z, ROAD_H + 1.2]);
  const rng = mulberry(5); for (let i = 0; i < 5; i++) { const x = -26 + rng() * 52, z = coastR(Math.PI / 2) - 56 + rng() * 22; pts.push([x, z, 0]); }
  const geo = new THREE.CylinderGeometry(0.5, 0.5, 0.1, 40); geo.rotateX(Math.PI / 2); 
  const face = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const gr = g.createRadialGradient(100, 90, 20, 128, 128, 140); gr.addColorStop(0, '#ffe58a'); gr.addColorStop(1, '#d9a328'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#b07d14'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 104, 0, 6.3); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(128, 128, 90, 0, 6.3); g.stroke();
    g.fillStyle = '#b07d14'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 26 : 62; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.closePath(); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
  const side = new THREE.MeshStandardMaterial({ color: '#c9971f', metalness: 0.9, roughness: 0.3, emissive: '#6e4a08', emissiveIntensity: 0.35 });
  const capM = new THREE.MeshStandardMaterial({ map: face, metalness: 0.85, roughness: 0.26, emissive: '#7a5410', emissiveIntensity: 0.4 });
  const mat = [side, capM, capM];
  const mesh = new THREE.InstancedMesh(geo, mat, pts.length); mesh.castShadow = !lite; mesh.frustumCulled = false;
  const coins = pts.map(([x, z, y]) => ({ x, z, y: y || heightAt(x, z) + 1.15, got: false }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
  let collected = 0;
  return {
    mesh, coins, total: coins.length, get collected() { return collected; },
    update(t) {
      coins.forEach((c, i) => { if (c.got) { s.set(0, 0, 0); } else s.set(1, 1, 1); e.set(0, t * 2.2 + i, 0); q.setFromEuler(e); p.set(c.x, c.y + Math.sin(t * 2 + i) * 0.14, c.z); m.compose(p, q, s); mesh.setMatrixAt(i, m); });
      mesh.instanceMatrix.needsUpdate = true;
    },
    collect(px, pz, py, rad = 2.5) { let n = 0; for (const c of coins) { if (c.got) continue; if (Math.hypot(c.x - px, c.z - pz) < rad && Math.abs(c.y - (py + 1)) < 3.4) { c.got = true; collected++; n++; } } return n; },
  };
}

/* ---------- Voiliers ---------- */
function sailboat(hullCol, sailCol) {
  const g = new THREE.Group();
  const sh = new THREE.Shape(); sh.moveTo(0, -3.4); sh.bezierCurveTo(1.3, -1.6, 1.15, 1.8, 0.8, 2.5); sh.lineTo(-0.8, 2.5); sh.bezierCurveTo(-1.15, 1.8, -1.3, -1.6, 0, -3.4);
  const hg = new THREE.ExtrudeGeometry(sh, { depth: 0.9, bevelEnabled: false }); hg.rotateX(-Math.PI / 2); hg.translate(0, -0.35, 0);
  const hull = new THREE.Mesh(hg, new THREE.MeshStandardMaterial({ color: hullCol, roughness: 0.4, metalness: 0.2 })); hull.castShadow = true; g.add(hull);
  const band = new THREE.Mesh(hg.clone(), new THREE.MeshStandardMaterial({ color: '#d4a93e', metalness: 0.9, roughness: 0.3 })); band.scale.set(1.01, 0.1, 1.01); band.position.y = 0.38; g.add(band);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 7.5, 8), new THREE.MeshStandardMaterial({ color: '#d9dde4', metalness: 0.9, roughness: 0.25 })); mast.position.y = 3.6; mast.castShadow = true; g.add(mast);
  const mk = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshStandardMaterial({ color: sailCol, roughness: 0.85, side: THREE.DoubleSide })); m.castShadow = true; return m; };
  const main = mk([[0, 0.5], [0, 7.2], [-2.9, 0.8]]); main.rotation.y = Math.PI / 2; main.position.set(0, 0.4, 0.1); g.add(main);
  const jib = mk([[0, 0.5], [0, 6.0], [2.2, 0.6]]); jib.rotation.y = Math.PI / 2; jib.position.set(0, 0.4, 0.1); jib.scale.x = -1; g.add(jib);
  return g;
}
export function buildBoats() {
  const group = new THREE.Group(); const cfg = [[55, 352, 26, '#12294a', '#f6f2e6'], [-96, 372, 30, '#f6f2e6', '#c9a24b'], [150, 318, 22, '#7a1d24', '#f6f2e6'], [-340, 20, 36, '#12294a', '#f6f2e6'], [330, -120, 32, '#f6f2e6', '#12294a']];
  const boats = cfg.map(([cx, cz, r, h, s], i) => { const b = sailboat(h, s); group.add(b); return { b, cx, cz, r, ph: i * 1.7, sp: 0.018 + i * 0.004 }; });
  return { group, update(t) { for (const o of boats) { const a = o.ph + t * o.sp, x = o.cx + Math.cos(a) * o.r, z = o.cz + Math.sin(a) * o.r; o.b.position.set(x, -0.18 + Math.sin(t * 0.9 + o.ph) * 0.14, z); o.b.rotation.set(Math.sin(t * 0.7 + o.ph) * 0.05, Math.atan2(-Math.sin(a), Math.cos(a)), Math.sin(t * 0.55 + o.ph) * 0.07, 'YXZ'); } } };
}

/* ---------- Mouettes ---------- */
export function buildGulls(n = 9) {
  const group = new THREE.Group(); const body = new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.8 }), tip = new THREE.MeshStandardMaterial({ color: '#555b66', roughness: 0.8, side: THREE.DoubleSide });
  const wingG = new THREE.BufferGeometry(); wingG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.35, 1.1, 0, 0.05, 0, 0, -0.3, 1.1, 0.0, 0.05, 1.6, 0.1, -0.15, 0, 0, 0.35], 3)); wingG.setIndex([0, 1, 2, 3, 4, 5].slice(0, 3)); wingG.setIndex([0, 1, 2, 1, 4, 2]); wingG.computeVertexNormals();
  const wm = new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.8, side: THREE.DoubleSide });
  const gulls = []; const rng = mulberry(77);
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), body); b.scale.set(0.9, 0.8, 2); g.add(b);
    const h = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), body); h.position.set(0, 0.06, 0.42); g.add(h); const bk = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.2, 6), new THREE.MeshStandardMaterial({ color: '#e8a63a' })); bk.rotation.x = Math.PI / 2; bk.position.set(0, 0.04, 0.62); g.add(bk);
    const wl = new THREE.Mesh(wingG, wm), wr = new THREE.Mesh(wingG, wm); wr.scale.x = -1; g.add(wl, wr); void tip;
    group.add(g); const beach = i < 5; gulls.push({ g, wl, wr, cx: beach ? (rng() - 0.5) * 120 : (rng() - 0.5) * 80, cz: beach ? 270 + rng() * 40 : (rng() - 0.5) * 80, r: 28 + rng() * 55, h: 14 + rng() * 34, sp: (0.12 + rng() * 0.1) * (rng() < 0.5 ? 1 : -1), ph: rng() * 6.28, fs: 5 + rng() * 2 });
  }
  return { group, update(t) { for (const o of gulls) { const a = o.ph + t * o.sp, x = o.cx + Math.cos(a) * o.r, z = o.cz + Math.sin(a) * o.r; o.g.position.set(x, o.h + Math.sin(t * 0.6 + o.ph) * 2.5, z); const sg = Math.sign(o.sp); o.g.rotation.set(0, Math.atan2(-Math.sin(a) * sg, Math.cos(a) * sg), -0.35 * sg, 'YXZ'); const f = Math.sin(t * o.fs + o.ph) * 0.55; o.wl.rotation.z = f; o.wr.rotation.z = -f; } } };
}

/* ---------- Lucioles (la nuit) ---------- */
export function buildFireflies({ lite = false } = {}) {
  const N = lite ? 60 : 150; const pos = new Float32Array(N * 3), base = new Float32Array(N * 3), ph = new Float32Array(N);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: '#d9ff86', size: 0.42, map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; let init = false;
  const place = (i, px, pz) => { const x = px + (Math.random() - 0.5) * 110, z = pz + (Math.random() - 0.5) * 110, h = heightAt(x, z); base[i * 3] = x; base[i * 3 + 2] = z; base[i * 3 + 1] = h < 1.1 ? -50 : h + 0.6 + Math.random() * 2.6; ph[i] = Math.random() * 20; };
  return {
    mesh: pts,
    update(t, px, pz, night) {
      mat.opacity = Math.max(0, night - 0.2) * 1.1; pts.visible = mat.opacity > 0.02; if (!pts.visible) return;
      for (let i = 0; i < N; i++) { if (!init || Math.hypot(base[i * 3] - px, base[i * 3 + 2] - pz) > 62) place(i, px, pz); pos[i * 3] = base[i * 3] + Math.sin(t * 0.6 + ph[i]) * 1.6; pos[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.9 + ph[i] * 2) * 0.5; pos[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.5 + ph[i]) * 1.6; }
      init = true; geo.attributes.position.needsUpdate = true;
    },
  };
}

/* ---------- Halos des lampadaires ---------- */
export function buildLampGlow(lampPositions) {
  const pos = new Float32Array(lampPositions.length * 3); lampPositions.forEach((p, i) => { pos[i * 3] = p.x; pos[i * 3 + 1] = heightAt(p.x, p.z) + 6.5; pos[i * 3 + 2] = p.z; });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: '#ffcf85', size: 11, map: glowTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; return { mesh: pts, setNight(n) { mat.opacity = n * 0.85; pts.visible = n > 0.03; } };
}

/* ---------- Circulation sur la route circulaire ---------- */
const NPC_COLORS = ['#e8e6e1', '#7d1f27', '#2b5a45', '#3a3f48', '#9aa3ad', '#b88a2f'];
export function createTraffic({ lite = false, onHonk } = {}) {
  const group = new THREE.Group(); const L = ringLength(); const cars = []; const N = lite ? 3 : 5;
  for (let i = 0; i < N; i++) {
    const dir = i % 2 ? -1 : 1, car = createCar({ color: NPC_COLORS[i % NPC_COLORS.length], detail: false, accent: '#c9a24b' }); group.add(car.root);
    cars.push({ car, s: (i / N) * L + 30, dir, v: 0, vt: dir > 0 ? 10.5 : 11.5, x: 0, z: 0, yaw: 0, honkT: 0, vx: 0, vz: 0 });
  }
  const place = (c) => { const p = ringAt(c.s, c.dir > 0 ? 2.6 : -2.6); c.x = p.x; c.z = p.z; c.yaw = p.yaw + (c.dir < 0 ? Math.PI : 0); c.car.root.position.set(c.x, ROAD_H + 0.05, c.z); c.car.root.rotation.y = c.yaw; };
  cars.forEach((c) => { c.v = c.vt; place(c); });
  return {
    group, cars,
    update(dt, t, night, player) {
      for (const c of cars) {
        const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); let target = c.vt;
        for (const o of [...(player ? [player] : []), ...cars.filter((k) => k !== c)]) {
          const dx = o.x - c.x, dz = o.z - c.z, ahead = dx * fx + dz * fz, lat = Math.abs(dx * -fz + dz * fx);
          if (ahead > 0 && ahead < 15 && lat < 2.7) { target = Math.min(target, Math.max(0, (ahead - 5.5) * 0.9)); if (o === player && ahead < 11 && c.honkT <= 0) { c.honkT = 4.5; onHonk && onHonk(c.x, c.z); } }
        }
        c.honkT -= dt; c.v += (target - c.v) * Math.min(1, dt * (target < c.v ? 2.6 : 0.8)); c.s += c.v * dt * c.dir; place(c);
        c.vx = fx * c.v; c.vz = fz * c.v; c.car.update(dt, { speed: c.v, steer: 0, braking: target < c.v - 1, night });
      }
    },
    circles() { const out = []; for (const c of cars) { const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); for (const o of [-1.45, 0, 1.45]) out.push({ x: c.x + fx * o, z: c.z + fz * o, r: 1.15, vx: c.vx, vz: c.vz }); } return out; },
  };
}
void PLAZA_R; void WATER; void THREE;
