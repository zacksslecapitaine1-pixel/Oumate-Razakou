// Moto sportive : carrosserie en carbone noir, détails dorés, dessin original (aucune marque, aucun logo).
import * as THREE from 'three';
import { createCharacter } from './character.js';

export const MOTO = { wheelBase: 1.46, eye: new THREE.Vector3(0, 1.36, -0.06), len: 2.15 };

// contour lissé (courbe fermée), extrudé en largeur, puis effilé (largeur selon la position avant/arrière)
function extrude(points, depth, bevel = 0.025, taper = null) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal');
  const pts = curve.getSpacedPoints(56); pts.pop();
  const s = new THREE.Shape(); pts.forEach((v, i) => (i ? s.lineTo(v.x, v.y) : s.moveTo(v.x, v.y))); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel * 1.4, bevelSegments: 4, curveSegments: 4 });
  g.translate(0, 0, -depth / 2); g.rotateY(-Math.PI / 2);
  if (taper) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * taper(p.getZ(i), p.getY(i))); g.computeVertexNormals(); }
  return g;
}
const clamp01 = (v) => Math.max(0, Math.min(1, v));
function carbonTexture() {
  const S = 64, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.fillStyle = '#0c0d10'; g.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 8) for (let x = 0; x < S; x += 8) { const a = ((x + y) / 8) % 2 === 0; g.fillStyle = a ? '#1b1d23' : '#0a0b0e'; g.fillRect(x, y, 8, 4); g.fillStyle = a ? '#0a0b0e' : '#1b1d23'; g.fillRect(x, y + 4, 8, 4); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 5); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function createMoto({ lite = false } = {}) {
  const root = new THREE.Group(); root.name = 'moto';
  const carbon = new THREE.MeshPhysicalMaterial({ map: carbonTexture(), color: '#ffffff', metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.2 });
  const matt = new THREE.MeshStandardMaterial({ color: '#0d0e12', roughness: 0.55, metalness: 0.5 });
  const metal = new THREE.MeshStandardMaterial({ color: '#8d939e', roughness: 0.28, metalness: 1 });
  const gold = new THREE.MeshStandardMaterial({ color: '#d4a93e', roughness: 0.25, metalness: 1 });
  const rubber = new THREE.MeshStandardMaterial({ color: '#0e0f11', roughness: 0.92 });
  const seatM = new THREE.MeshStandardMaterial({ color: '#17181c', roughness: 0.75 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#10192a', metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.45, envMapIntensity: 1.4, side: THREE.DoubleSide });
  const head = new THREE.MeshStandardMaterial({ color: '#fff7e0', emissive: '#fff1c4', emissiveIntensity: 0.4, roughness: 0.2 });
  const tail = new THREE.MeshStandardMaterial({ color: '#6a0d12', emissive: '#ff1f2a', emissiveIntensity: 0.5, roughness: 0.3 });
  const add = (o, m, cast = true) => { o.castShadow = cast && !lite; root.add(o); return o; };
  const rod = (a, b, r, mat, seg = 10) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), l = A.distanceTo(B), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, seg), mat); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); m.castShadow = !lite; root.add(m); return m; };

  // roues
  const wheels = [];
  const mkWheel = (z, tube, front) => {
    const hub = new THREE.Group(); hub.position.set(0, 0.33, z); const spin = new THREE.Group(); hub.add(spin);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.265, tube, 12, 32), rubber); tire.rotation.y = Math.PI / 2; tire.castShadow = !lite; spin.add(tire);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.235, 0.05, 28), matt); disc.rotation.z = Math.PI / 2; spin.add(disc);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.018, 8, 28), gold); rim.rotation.y = Math.PI / 2; spin.add(rim);
    for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.43, 0.05), metal); sp.rotation.x = (k / 5) * Math.PI; spin.add(sp); }
    const bd = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.012, 20), gold); bd.rotation.z = Math.PI / 2; bd.position.x = 0.04; spin.add(bd);
    root.add(hub); wheels.push({ hub, spin, front }); return hub;
  };
  mkWheel(-0.73, 0.105, false); mkWheel(0.73, 0.075, true);
  const wheelF = wheels[1].hub;

  // carrosserie en carbone
  add(new THREE.Mesh(extrude([[1.03, 0.8], [0.97, 0.94], [0.8, 1.07], [0.6, 1.13], [0.47, 1.05], [0.43, 0.8], [0.5, 0.66], [0.75, 0.63], [0.96, 0.69]], 0.36, 0.03, (z) => 1 - clamp01((z - 0.45) / 0.6) * 0.5), carbon));   // carénage avant
  add(new THREE.Mesh(extrude([[0.58, 0.33], [0.6, 0.55], [0.32, 0.64], [-0.05, 0.6], [-0.36, 0.43], [-0.32, 0.3], [0.2, 0.28]], 0.3, 0.025, (z) => 1 - clamp01(Math.abs(z - 0.1) / 0.6) * 0.45), carbon));   // sabot
  add(new THREE.Mesh(extrude([[-0.08, 0.95], [-0.5, 0.98], [-0.95, 1.01], [-1.24, 1.0], [-1.24, 0.94], [-0.95, 0.85], [-0.45, 0.76], [-0.08, 0.77]], 0.25, 0.022, (z) => 1 - clamp01((-z - 0.15) / 1.1) * 0.62), carbon));   // coque arrière
  const tank = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), carbon); tank.scale.set(0.2, 0.17, 0.4); tank.position.set(0, 0.97, 0.2); add(tank);
  for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.022, 0.62), gold); st.position.set(s * 0.178, 1.0, 0.2); st.rotation.x = -0.04; root.add(st); const lv = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.02, 0.5), gold); lv.position.set(s * 0.19, 0.9, -0.55); lv.rotation.x = 0.06; root.add(lv); }
  const seat = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), seatM); seat.scale.set(0.15, 0.05, 0.33); seat.position.set(0, 0.88, -0.3); add(seat);
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.5), matt); engine.position.set(0, 0.52, 0.1); add(engine);
  for (let k = 0; k < 4; k++) { const fin = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.012, 0.46), metal); fin.position.set(0, 0.4 + k * 0.07, 0.1); root.add(fin); }
  // échappement
  for (const s of [1]) { rod([s * 0.19, 0.28, 0.1], [s * 0.2, 0.34, -0.62], 0.052, metal); rod([s * 0.2, 0.34, -0.62], [s * 0.21, 0.5, -1.12], 0.075, matt); const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.07, 0.07, 16), gold); tip.position.set(s * 0.21, 0.5, -1.15); tip.rotation.x = Math.PI / 2 - 0.37; root.add(tip); }
  // bras oscillant
  for (const s of [-1, 1]) rod([s * 0.14, 0.42, -0.05], [s * 0.115, 0.34, -0.73], 0.028, metal);
  // fourche + guidon + garde-boue
  const steerPivot = new THREE.Group(); steerPivot.position.set(0, 0, 0.62); root.add(steerPivot); const fork = new THREE.Group(); fork.position.set(0, 0, -0.62); steerPivot.add(fork); fork.add(wheelF);
  for (const s of [-1, 1]) { const up = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.5, 10), gold); const A = new THREE.Vector3(s * 0.13, 1.02, 0.6), B = new THREE.Vector3(s * 0.13, 0.62, 0.74); up.position.copy(A).add(B).multiplyScalar(0.5); up.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); up.scale.y = 0.8; fork.add(up); const lo = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.4, 10), matt); const C = new THREE.Vector3(s * 0.13, 0.66, 0.73), D = new THREE.Vector3(s * 0.13, 0.33, 0.73 + 0.0); lo.position.copy(C).add(D).multiplyScalar(0.5); fork.add(lo); }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.68, 10), matt); bar.rotation.z = Math.PI / 2; bar.position.set(0, 1.07, 0.55); fork.add(bar);
  for (const s of [-1, 1]) { const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.12, 10), rubber); grip.rotation.z = Math.PI / 2; grip.position.set(s * 0.36, 1.07, 0.55); fork.add(grip); const mir = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.055, 0.015), carbon); mir.position.set(s * 0.3, 1.2, 0.5); mir.rotation.z = s * -0.25; fork.add(mir); rod([s * 0.3, 1.08, 0.53], [s * 0.3, 1.19, 0.5], 0.008, metal, 6); }
  const fend = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.5), carbon); fend.position.set(0, 0.67, 0.78); fend.rotation.x = -0.08; fork.add(fend);
  const rfend = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.5), carbon); rfend.position.set(0, 0.7, -0.95); rfend.rotation.x = 0.28; add(rfend);
  // pare-brise, phare, feu arrière, plaque
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.26), glass); ws.position.set(0, 1.2, 0.58); ws.rotation.x = -0.95; root.add(ws);
  for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.055, 0.03), head); h.position.set(s * 0.09, 0.9, 0.99); h.rotation.x = 0.35; h.rotation.y = s * 0.2; root.add(h); }
  const drl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.012, 0.012), gold); drl.position.set(0, 0.835, 0.99); root.add(drl);
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.03), tail); tl.position.set(0, 0.9, -1.2); tl.rotation.x = 0.3; root.add(tl);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.11), new THREE.MeshStandardMaterial({ color: '#f1efe6', roughness: 0.5 })); plate.position.set(0, 0.78, -1.17); plate.rotation.set(0.2, Math.PI, 0); root.add(plate);
  // repose-pieds
  for (const s of [-1, 1]) rod([s * 0.2, 0.42, -0.2], [s * 0.3, 0.42, -0.2], 0.014, metal, 6);

  // ombre de contact
  { const sh = document.createElement('canvas'); sh.width = sh.height = 64; const g = sh.getContext('2d'), gr = g.createRadialGradient(32, 32, 3, 32, 32, 31); gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.7), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.set(0, 0.02, 0); blob.renderOrder = 1; root.add(blob); }

  // pilote en position sportive + casque
  const driver = createCharacter({ seated: true, lite }); driver.root.scale.setScalar(0.8); driver.root.position.set(0, 0.44, -0.2); driver.root.visible = false; root.add(driver.root);
  driver.torso.rotation.x = 0.92; driver.head.rotation.x = -0.62;
  for (const k of [-1, 1]) {
    driver.legs[k].hip.rotation.x = -1.18; driver.legs[k].hip.rotation.z = k * 0.07; driver.legs[k].kn.rotation.x = 1.5; driver.legs[k].foot.rotation.x = -0.45;
    driver.arms[k].sh.rotation.x = -1.95; driver.arms[k].sh.rotation.z = k * 0.2; driver.arms[k].el.rotation.x = -0.55;
  }
  { const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.108, 20, 14), carbon); helmet.scale.set(1, 1.05, 1.15); helmet.position.set(0, 0.012, -0.004); driver.head.add(helmet);
    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.111, 18, 10, -0.95, 1.9, 1.05, 0.55), new THREE.MeshPhysicalMaterial({ color: '#0b1220', metalness: 0.4, roughness: 0.05, transparent: true, opacity: 0.8 })); visor.scale.set(1, 1.05, 1.15); visor.position.copy(helmet.position); visor.rotation.y = 0; driver.head.add(visor);
    const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.109, 0.004, 6, 28, Math.PI), gold); stripe.scale.set(1, 1.05, 1.15); stripe.position.copy(helmet.position); stripe.rotation.set(0, Math.PI / 2, 0); driver.head.add(stripe); }

  let lean = 0;
  return {
    root, wheels, driver, headL: [], tailL: [], headMat: head, tailMat: tail, bodyMat: carbon, eye: MOTO.eye, isMoto: true,
    update(dt, { speed = 0, steer = 0, braking = false, night = 0 }) {
      const roll = (speed * dt) / 0.34;
      for (const w of wheels) w.spin.rotation.x += roll;
      lean += (steer - lean) * Math.min(1, dt * 8); steerPivot.rotation.y = lean * 0.45;
      driver.torso.rotation.y = lean * -0.12; driver.head.rotation.y = lean * 0.2;
      tail.emissiveIntensity = braking ? 3.2 : 0.5 + night * 1.1; head.emissiveIntensity = 0.4 + night * 2.4;
    },
    setDriverVisible(v) { driver.root.visible = !!v; },
    setInterior() {},
  };
}
