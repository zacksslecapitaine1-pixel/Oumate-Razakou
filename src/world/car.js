// Voiture : carrosserie extrudée, vitres teintées, intérieur avec volant et tableau de bord.
import * as THREE from 'three';
import { createCharacter } from './character.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

export const CAR = { len: 4.4, wid: 2.0, wheelBase: 2.8, driverX: 0.42, eye: new THREE.Vector3(0, 0.95, 0.42) };
const PROC_EYE = new THREE.Vector3(0.42, 1.2, 0.12);

function extrude(points, depth, bevel = 0.08) {
  const s = new THREE.Shape(); points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 6 });
  g.translate(0, 0, -depth / 2); g.rotateY(-Math.PI / 2); return g;
}

function plateTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#f3f1ea'; g.fillRect(0, 0, 256, 64); g.strokeStyle = '#0b1f3a'; g.lineWidth = 4; g.strokeRect(3, 3, 250, 58);
  g.fillStyle = '#0b1f3a'; g.font = '700 34px Inter, sans-serif'; g.textAlign = 'center'; g.fillText('TG · OR 2026', 128, 43);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createProceduralCar({ color = '#14264a', detail = true, accent = '#c9a24b' } = {}) {
  const root = new THREE.Group(); root.name = 'car';
  const body = new THREE.MeshPhysicalMaterial({ color, metalness: 0.85, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.1 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#0a1424', metalness: 0.2, roughness: 0.04, transparent: true, opacity: detail ? 0.42 : 0.9, envMapIntensity: 1.4 });
  const black = new THREE.MeshStandardMaterial({ color: '#0b0c0f', roughness: 0.55, metalness: 0.3 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#d9dde4', metalness: 1, roughness: 0.15 });
  const goldM = new THREE.MeshStandardMaterial({ color: accent, metalness: 1, roughness: 0.28 });
  const add = (o, m) => { o.castShadow = true; root.add(o); return o; };

  const lower = new THREE.Mesh(extrude([[-2.3, 0.34], [2.3, 0.34], [2.36, 0.62], [2.2, 0.82], [1.45, 0.92], [0.95, 1.0], [-1.0, 1.0], [-1.75, 0.97], [-2.28, 0.88], [-2.36, 0.62]], 1.72, 0.1), body); add(lower);
  const cabin = new THREE.Mesh(extrude([[-1.25, 1.0], [-0.95, 1.4], [0.55, 1.42], [1.05, 1.0]], 1.5, 0.05), glass); cabin.castShadow = false; root.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.07, 1.45), body); roof.position.set(0, 1.455, -0.2); roof.rotation.x = 0; add(roof);
  // montants
  for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.07), body); p.position.set(sx * 0.77, 1.2, 0.66); p.rotation.x = -0.9; add(p); const r = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.08), body); r.position.set(sx * 0.77, 1.2, -1.08); r.rotation.x = 0.62; add(r); }
  // bandeau doré + pare-chocs + calandre
  const strip = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.03, 4.4), goldM); strip.position.set(0, 0.64, 0); root.add(strip);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.26, 0.06), black); grille.position.set(0, 0.62, 2.4); root.add(grille);
  const bumperF = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 0.14), black); bumperF.position.set(0, 0.4, 2.36); root.add(bumperF);
  const bumperR = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 0.14), black); bumperR.position.set(0, 0.4, -2.38); root.add(bumperR);
  const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 16), goldM); emblem.rotation.x = Math.PI / 2; emblem.position.set(0, 0.62, 2.44); root.add(emblem);
  // feux
  const head = new THREE.MeshStandardMaterial({ color: '#fff7e0', emissive: '#fff1c4', emissiveIntensity: 0.4, roughness: 0.2 });
  const tail = new THREE.MeshStandardMaterial({ color: '#7a0f12', emissive: '#ff1f2a', emissiveIntensity: 0.5, roughness: 0.3 });
  const headL = [], tailL = [];
  for (const sx of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.13, 0.05), head); h.position.set(sx * 0.68, 0.72, 2.34); h.rotation.y = sx * -0.12; root.add(h); headL.push(h);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.05), tail); t.position.set(sx * 0.68, 0.76, -2.36); root.add(t); tailL.push(t);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.1, 0.14), body); m.position.set(sx * 1.0, 1.06, 0.62); add(m);
  }
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.125), new THREE.MeshStandardMaterial({ map: plateTexture(), roughness: 0.5 })); plate.position.set(0, 0.5, -2.46); plate.rotation.y = Math.PI; root.add(plate);
  // roues
  const wheels = [], tireGeo = new THREE.CylinderGeometry(0.37, 0.37, 0.27, 28), rimGeo = new THREE.CylinderGeometry(0.255, 0.255, 0.285, 20);
  const tireM = new THREE.MeshStandardMaterial({ color: '#111214', roughness: 0.92 });
  for (const [x, z, front] of [[-0.92, 1.4, true], [0.92, 1.4, true], [-0.92, -1.35, false], [0.92, -1.35, false]]) {
    const hub = new THREE.Group(); hub.position.set(x, 0.37, z); const spin = new THREE.Group(); hub.add(spin);
    const tire = new THREE.Mesh(tireGeo, tireM); tire.rotation.z = Math.PI / 2; tire.castShadow = true; spin.add(tire);
    const rim = new THREE.Mesh(rimGeo, chrome); rim.rotation.z = Math.PI / 2; spin.add(rim);
    for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.05, 0.4), chrome); sp.rotation.x = (k / 5) * Math.PI; sp.position.x = Math.sign(x) * 0.005; spin.add(sp); }
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 12), goldM); cap.rotation.z = Math.PI / 2; spin.add(cap);
    root.add(hub); wheels.push({ hub, spin, front });
  }
  // passages de roues sombres
  for (const [x, z] of [[-0.9, 1.4], [0.9, 1.4], [-0.9, -1.35], [0.9, -1.35]]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.04, 20, 1, false, 0, Math.PI), black); a.rotation.z = Math.PI / 2; a.rotation.y = Math.PI / 2; a.position.set(x * 1.01, 0.4, z); /* décor discret */ }

  let steerWheel = null, driver = null;
  if (detail) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.18, 0.5), black); dash.position.set(0, 0.98, 0.82); dash.rotation.x = 0.12; root.add(dash);
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.2, 0.34), black); hood.position.set(CAR.driverX, 1.07, 0.72); root.add(hood);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.14), new THREE.MeshStandardMaterial({ color: '#0a1a33', emissive: '#2a6fd6', emissiveIntensity: 0.6 })); screen.position.set(-0.1, 1.04, 0.62); screen.rotation.y = Math.PI; screen.rotation.x = -0.3; root.add(screen);
    steerWheel = new THREE.Group(); steerWheel.position.set(CAR.driverX, 0.98, 0.5); steerWheel.rotation.x = -0.95;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 10, 30), black); steerWheel.add(ring);
    for (let k = 0; k < 3; k++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.02, 0.02), black); s.position.set(Math.cos(k * 2.09 + 0.5) * 0.09, Math.sin(k * 2.09 + 0.5) * 0.09, 0); s.rotation.z = k * 2.09 + 0.5; steerWheel.add(s); }
    const hubM = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 16), goldM); hubM.rotation.x = Math.PI / 2; steerWheel.add(hubM);
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.025), goldM); mark.position.set(0, 0.19, 0); steerWheel.add(mark);
    root.add(steerWheel);
    const seatM = new THREE.MeshStandardMaterial({ color: '#1b1814', roughness: 0.6 }), stitch = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.5 });
    for (const [x, z] of [[0.42, -0.1], [-0.42, -0.1], [0.42, -1.0], [-0.42, -1.0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.13, 0.5), seatM); b.position.set(x, 0.62, z); root.add(b); const k = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.62, 0.12), seatM); k.position.set(x, 0.98, z - 0.28); k.rotation.x = -0.12; root.add(k); const s = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.125), stitch); s.position.set(x, 0.98, z - 0.27); s.rotation.x = -0.12; root.add(s); }
    const floor = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.04, 2.3), new THREE.MeshStandardMaterial({ color: '#16151a', roughness: 0.9 })); floor.position.set(0, 0.45, -0.1); root.add(floor);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.09, 0.03), black); mirror.position.set(0, 1.33, 0.7); root.add(mirror);
    driver = createCharacter({ seated: true }); driver.root.scale.setScalar(0.92); driver.root.position.set(CAR.driverX, 0.5, -0.32); driver.root.rotation.y = 0;
    driver.arms[-1].sh.rotation.x = -1.15; driver.arms[1].sh.rotation.x = -1.15; driver.arms[-1].el.rotation.x = -0.35; driver.arms[1].el.rotation.x = -0.35; driver.arms[-1].sh.rotation.z = 0.12; driver.arms[1].sh.rotation.z = -0.12;
    root.add(driver.root);
  }
  const api = {
    root, wheels, steerWheel, driver, headL, tailL, headMat: head, tailMat: tail, bodyMat: body,
    update(dt, { speed = 0, steer = 0, braking = false, night = 0 }) {
      const roll = (speed * dt) / 0.37;
      for (const w of wheels) { w.spin.rotation.x += roll; if (w.front) w.hub.rotation.y = steer * 0.5; }
      if (steerWheel) steerWheel.rotation.z = -steer * 2.2;
      tail.emissiveIntensity = braking ? 2.4 : 0.5 + night * 0.9; head.emissiveIntensity = 0.4 + night * 2.2;
    },
    setDriverVisible(v) { if (driver) driver.root.visible = v; },
    setInterior() {}, eye: PROC_EYE,
  };
  return api;
}


/* ================= Voiture réaliste (modèle 3D pro, licence CC-BY 4.0, voir page Crédits) ================= */
function dashTexture(old) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (old) { t.channel = old.channel; t.offset.copy(old.offset); t.repeat.copy(old.repeat); t.rotation = old.rotation; t.center.copy(old.center); t.wrapS = old.wrapS; t.wrapT = old.wrapT; }
  let lastKey = '';
  const draw = (kmh, rpm, fuel, temp) => {
    const key = [Math.round(kmh), Math.round(rpm * 10), Math.round(fuel * 10)].join('|'); if (key === lastKey) return; lastKey = key;
    g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 256);
    g.lineWidth = 6; g.strokeStyle = '#f4efe2'; g.beginPath(); g.moveTo(150, 22); g.lineTo(860, 22); g.quadraticCurveTo(880, 22, 888, 40); g.lineTo(1000, 215); g.quadraticCurveTo(1008, 232, 990, 232); g.lineTo(34, 232); g.quadraticCurveTo(16, 232, 24, 215); g.lineTo(136, 40); g.quadraticCurveTo(144, 22, 150, 22); g.stroke();
    const bars = (x, w, v, col) => { for (let i = 0; i < 10; i++) { const on = i / 10 < v; g.fillStyle = on ? col : 'rgba(244,239,226,0.18)'; g.fillRect(x, 200 - i * 17 - 12, w, 12); } };
    bars(170, 60, fuel, '#c9a24b'); bars(262, 90, rpm, '#f4efe2'); bars(380, 70, Math.min(1, Math.abs(rpm - 0.15)), '#f4efe2'); bars(820, 44, temp, '#c9a24b');
    g.fillStyle = '#f4efe2'; g.font = '700 150px Inter, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(String(Math.round(kmh)), 610, 160);
    g.font = '600 26px Inter, Arial, sans-serif'; g.fillStyle = '#c9a24b'; g.fillText('km/h', 610, 205);
    g.font = '600 20px Inter, Arial, sans-serif'; g.fillStyle = '#f4efe2'; g.textAlign = 'center'; g.fillText('fuel', 200, 222); g.fillText('rpm', 307, 222); g.fillText('temp', 842, 222);
    t.needsUpdate = true;
  };
  draw(0, 0.2, 0.8, 0.4); return { tex: t, draw };
}

async function loadGlbCar({ lite, color, url }) {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(url);
  const model = gltf.scene, root = new THREE.Group(); root.name = 'car'; root.add(model);
  const M = {}; const swaps = [];
  model.traverse((o) => { if (!o.isMesh) return; o.castShadow = !lite; const arr = Array.isArray(o.material) ? o.material : [o.material]; arr.forEach((m) => { M[m.name] = m; }); });
  const phys = (old, p) => { const m = new THREE.MeshPhysicalMaterial({ name: old.name, aoMap: old.aoMap, aoMapIntensity: old.aoMapIntensity, normalMap: old.normalMap, normalScale: old.normalScale, ...p }); swaps.push([old, m]); return m; };
  const paint1 = phys(M['Paint 1 Carmine'], { color, metalness: 0.88, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.3 });
  phys(M['Paint 2 Carmine'], { color: '#161b27', metalness: 0.8, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.1, envMapIntensity: 1.1 });
  const glass = phys(M['Glass'], { color: '#0c1722', metalness: 0, roughness: 0.03, transparent: true, opacity: 0.34, envMapIntensity: 1.6, depthWrite: false });
  const head = phys(M['Headlight'], { color: '#e9eef6', metalness: 0.1, roughness: 0.08, emissive: new THREE.Color('#fff3d2'), emissiveIntensity: 0.35 });
  const tail = phys(M['Brakelight'], { color: '#4a070c', metalness: 0.1, roughness: 0.15, emissive: new THREE.Color('#ff2030'), emissiveIntensity: 0.5 });
  phys(M['Signallight'], { color: '#a15a0c', metalness: 0.1, roughness: 0.2, emissive: new THREE.Color('#ff9a1a'), emissiveIntensity: 0.15 });
  phys(M['Mirror'], { color: '#b9c4d2', metalness: 1, roughness: 0.04 });
  phys(M['Rim2'], { color: '#c9a24b', metalness: 1, roughness: 0.22, clearcoat: 0.5 });
  phys(M['Rim1'], { color: '#0c0c0e', metalness: 0.6, roughness: 0.4 });
  phys(M['Brake'], { color: '#b8902f', metalness: 0.9, roughness: 0.35 });
  const trim = M['Interior 3 Carmine']; if (trim) trim.color.set('#cdbb97');
  const dashMat = M['Dashboard']; let dash = null;
  if (dashMat) { dash = dashTexture(dashMat.emissiveMap); dashMat.emissiveMap = dash.tex; dashMat.emissive.set('#ffffff'); dashMat.emissiveIntensity = 1.25; dashMat.needsUpdate = true; }
  model.traverse((o) => { if (!o.isMesh) return; const arr = Array.isArray(o.material) ? o.material : [o.material]; const out = arr.map((m) => { const s = swaps.find((p) => p[0] === m); return s ? s[1] : m; }); o.material = Array.isArray(o.material) ? out : out[0]; if (glass && o.material === glass) o.renderOrder = 2; });
  Object.values(M).forEach((m) => { if (m.isMeshStandardMaterial && !m.isMeshPhysicalMaterial) m.envMapIntensity = 1; });

  // roues : rotation (roulement) + braquage
  const wheels = [];
  for (const nm of ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR']) {
    const w = model.getObjectByName(nm); if (!w) continue;
    const spin = new THREE.Group(); spin.name = nm + '_spin';
    [...w.children].forEach((ch) => { if (!/BrakePad/i.test(ch.name)) spin.add(ch); });
    w.add(spin); wheels.push({ hub: w, spin, front: nm.includes('Front'), base: w.quaternion.clone() });
  }
  const steerNode = model.getObjectByName('InteriorSteeringCylinder'), steerBase = steerNode ? steerNode.quaternion.clone() : null;
  const qz = new THREE.Quaternion(), qy = new THREE.Quaternion(), AZ = new THREE.Vector3(0, 0, 1), AY = new THREE.Vector3(0, 1, 0);

  // ombre de contact douce sous la voiture
  const sh = document.createElement('canvas'); sh.width = sh.height = 128; { const g = sh.getContext('2d'), gr = g.createRadialGradient(64, 64, 6, 64, 64, 62); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 5.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.set(0, 0.025, 0.2); blob.renderOrder = 1; root.add(blob);

  // conducteur (assis au centre, comme sur le modèle) — remplacé par le personnage définitif à l'étape 2
  const driver = createCharacter({ seated: true, lite }); driver.root.scale.setScalar(0.74); driver.root.position.set(0, -0.235, 0.26); driver.root.visible = false; root.add(driver.root);
  driver.torso.rotation.x = 0.12; driver.head.rotation.x = -0.1;
  for (const k of [-1, 1]) { driver.legs[k].hip.rotation.x = -1.25; driver.legs[k].kn.rotation.x = 1.2; driver.legs[k].foot.rotation.x = -0.05; driver.arms[k].sh.rotation.x = -0.95; driver.arms[k].sh.rotation.z = k * 0.1; driver.arms[k].el.rotation.x = -0.6; }

  let dashT = 0;
  return {
    root, wheels, driver, headL: [], tailL: [], headMat: head, tailMat: tail, bodyMat: paint1, eye: CAR.eye,
    update(dt, { speed = 0, steer = 0, braking = false, night = 0 }) {
      const roll = (speed * dt) / 0.385;
      for (const w of wheels) { w.spin.rotation.x += roll; if (w.front) { qz.setFromAxisAngle(AZ, steer * 0.5); w.hub.quaternion.copy(w.base).multiply(qz); } }
      if (steerNode) { qy.setFromAxisAngle(AY, steer * 2.4); steerNode.quaternion.copy(steerBase).multiply(qy); }
      tail.emissiveIntensity = braking ? 3.2 : 0.5 + night * 1.1; head.emissiveIntensity = 0.35 + night * 2.6;
      dashT += dt; if (dash && dashT > 0.1) { dashT = 0; const kmh = Math.abs(speed) * 3.6; dash.draw(kmh, Math.min(1, 0.18 + kmh / 190), 0.78, 0.42); }
    },
    setDriverVisible(v) { driver.root.visible = !!v; },
    setInterior(on) { glass.opacity = on ? 0.08 : 0.34; },
  };
}

export async function createCar({ lite = false, color = '#0a0e17', url = 'models/car.glb' } = {}) {
  try { return await loadGlbCar({ lite, color, url }); } catch (e) { console.warn('Voiture 3D : repli sur le modèle simple', e); return createProceduralCar({ detail: true }); }
}
