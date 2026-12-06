// Personnage 3D : gilet bleu marine, cravate rayée, lunettes, montre dorée.
import * as THREE from 'three';

const SKIN = '#6a4631', SKIN_D = '#5a3a28';

function tieTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#12306a'; g.fillRect(0, 0, 64, 256); g.fillStyle = '#f2f4fa';
  for (let y = -64; y < 320; y += 36) { g.save(); g.translate(0, y); g.transform(1, -0.55, 0, 1, 0, 0); g.fillRect(-8, 0, 90, 14); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createCharacter({ seated = false } = {}) {
  const root = new THREE.Group(); root.name = 'oumate';
  const skin = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.62, metalness: 0 });
  const skinD = new THREE.MeshStandardMaterial({ color: SKIN_D, roughness: 0.7 });
  const shirt = new THREE.MeshStandardMaterial({ color: '#f4f2ee', roughness: 0.75 });
  const vest = new THREE.MeshStandardMaterial({ color: '#0f2347', roughness: 0.7 });
  const trousers = new THREE.MeshStandardMaterial({ color: '#0d1a33', roughness: 0.8 });
  const shoe = new THREE.MeshStandardMaterial({ color: '#0a0a0c', roughness: 0.3, metalness: 0.25 });
  const hairM = new THREE.MeshStandardMaterial({ color: '#0b0a0a', roughness: 0.95 });
  const gold = new THREE.MeshStandardMaterial({ color: '#d4a93e', metalness: 1, roughness: 0.25 });
  const frame = new THREE.MeshStandardMaterial({ color: '#15161a', metalness: 0.5, roughness: 0.35 });
  const lens = new THREE.MeshPhysicalMaterial({ color: '#cfe3ff', roughness: 0.05, transparent: true, opacity: 0.18, metalness: 0, clearcoat: 1 });
  const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; return m; };

  // bassin / buste
  const hips = new THREE.Group(); hips.position.y = 0.96; root.add(hips);
  const torso = new THREE.Group(); hips.add(torso);
  const chest = mesh(new THREE.CapsuleGeometry(0.19, 0.26, 6, 14), shirt, 0, 0.32, 0); chest.scale.set(1.22, 1, 0.78); torso.add(chest);
  const vestF = mesh(new THREE.BoxGeometry(0.4, 0.5, 0.2), vest, 0, 0.3, 0.035); vestF.scale.set(1, 1, 1); torso.add(vestF);
  const vestL = mesh(new THREE.CapsuleGeometry(0.196, 0.28, 6, 14), vest, 0, 0.31, 0); vestL.scale.set(1.18, 1, 0.8); vestL.material = vest; torso.add(vestL);
  const open = mesh(new THREE.BoxGeometry(0.11, 0.42, 0.06), shirt, 0, 0.36, 0.145); torso.add(open);
  const tie = mesh(new THREE.BoxGeometry(0.075, 0.36, 0.018), new THREE.MeshStandardMaterial({ map: tieTexture(), roughness: 0.55 }), 0, 0.32, 0.178); torso.add(tie);
  const knot = mesh(new THREE.BoxGeometry(0.07, 0.05, 0.03), new THREE.MeshStandardMaterial({ color: '#12306a', roughness: 0.55 }), 0, 0.53, 0.172); torso.add(knot);
  const collar = mesh(new THREE.TorusGeometry(0.085, 0.018, 8, 16), shirt, 0, 0.6, 0.0); collar.rotation.x = Math.PI / 2; torso.add(collar);
  const belt = mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.05, 20), shoe, 0, 0.02, 0); belt.scale.set(1.16, 1, 0.78); torso.add(belt);
  const buckle = mesh(new THREE.BoxGeometry(0.05, 0.035, 0.012), gold, 0, 0.02, 0.165); torso.add(buckle);

  // tête
  const neck = mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.1, 10), skinD, 0, 0.65, 0); torso.add(neck);
  const head = new THREE.Group(); head.position.set(0, 0.8, 0.01); torso.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.12, 24, 20), skin); skull.scale.set(0.92, 1.12, 1.02); head.add(skull);
  const jaw = mesh(new THREE.SphereGeometry(0.095, 18, 14), skin, 0, -0.045, 0.02); jaw.scale.set(0.95, 0.9, 0.95); head.add(jaw);
  const hair = mesh(new THREE.SphereGeometry(0.128, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), hairM, 0, 0.018, -0.006); hair.scale.set(0.95, 1.1, 1.06); head.add(hair);
  for (const s of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(0.026, 10, 8), skinD, s * 0.112, -0.005, 0));
    const eyeW = mesh(new THREE.SphereGeometry(0.016, 10, 8), new THREE.MeshStandardMaterial({ color: '#f2efe9', roughness: 0.3 }), s * 0.043, 0.012, 0.108); eyeW.scale.z = 0.5; head.add(eyeW);
    const pup = mesh(new THREE.SphereGeometry(0.009, 8, 6), shoe, s * 0.043, 0.012, 0.115); head.add(pup);
    const brow = mesh(new THREE.BoxGeometry(0.05, 0.008, 0.01), hairM, s * 0.045, 0.05, 0.112); brow.rotation.z = s * -0.12; head.add(brow);
    const rim = mesh(new THREE.TorusGeometry(0.036, 0.0045, 8, 24), frame, s * 0.045, 0.012, 0.118); head.add(rim);
    const gl = new THREE.Mesh(new THREE.CircleGeometry(0.035, 20), lens); gl.position.set(s * 0.045, 0.012, 0.118); head.add(gl);
    const temple = mesh(new THREE.BoxGeometry(0.004, 0.004, 0.11), frame, s * 0.084, 0.018, 0.062); head.add(temple);
  }
  head.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.02, 6), frame, 0, 0.018, 0.118)).rotation.z = Math.PI / 2;
  const nose = mesh(new THREE.SphereGeometry(0.02, 10, 8), skinD, 0, -0.022, 0.12); nose.scale.set(1, 0.95, 0.9); head.add(nose);
  const mouth = mesh(new THREE.BoxGeometry(0.05, 0.006, 0.01), new THREE.MeshStandardMaterial({ color: '#3a1d17' }), 0, -0.068, 0.112); head.add(mouth);

  // bras
  const arms = {};
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 0.255, 0.5, 0); torso.add(sh);
    const up = mesh(new THREE.CapsuleGeometry(0.052, 0.24, 4, 10), shirt, 0, -0.16, 0); sh.add(up);
    const el = new THREE.Group(); el.position.set(0, -0.32, 0); sh.add(el);
    const lo = mesh(new THREE.CapsuleGeometry(0.046, 0.22, 4, 10), shirt, 0, -0.14, 0); el.add(lo);
    const cuff = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.04, 12), shirt, 0, -0.275, 0); el.add(cuff);
    const hand = mesh(new THREE.SphereGeometry(0.048, 12, 10), skin, 0, -0.33, 0); hand.scale.set(0.9, 1.2, 0.7); el.add(hand);
    if (s === 1) { const w = mesh(new THREE.TorusGeometry(0.047, 0.011, 8, 18), gold, 0, -0.262, 0); w.rotation.x = Math.PI / 2; el.add(w); const face = mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.012, 14), gold, 0.047, -0.262, 0); face.rotation.z = Math.PI / 2; el.add(face); }
    arms[s] = { sh, el };
  }
  // jambes
  const legs = {};
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * 0.1, 0, 0); hips.add(hip);
    const th = mesh(new THREE.CapsuleGeometry(0.075, 0.34, 4, 10), trousers, 0, -0.24, 0); hip.add(th);
    const kn = new THREE.Group(); kn.position.set(0, -0.46, 0); hip.add(kn);
    const sk = mesh(new THREE.CapsuleGeometry(0.062, 0.34, 4, 10), trousers, 0, -0.24, 0); kn.add(sk);
    const foot = mesh(new THREE.BoxGeometry(0.115, 0.075, 0.27), shoe, 0, -0.5, 0.05); kn.add(foot);
    legs[s] = { hip, kn };
  }
  if (seated) { legs[-1].hip.rotation.x = -1.45; legs[1].hip.rotation.x = -1.45; legs[-1].kn.rotation.x = 1.5; legs[1].kn.rotation.x = 1.5; }

  let phase = 0, lastSign = 1, t = 0;
  const api = {
    root, head, torso, hips, legs, arms,
    pose({ dt, speed, run, grounded, vy, onStep }) {
      t += dt; const sp = Math.min(speed, 16); const amp = Math.min(1, sp / 5) * (run ? 1 : 0.75);
      phase += dt * (3.6 + sp * 0.72) * (sp > 0.2 ? 1 : 0);
      const s = Math.sin(phase), c = Math.cos(phase);
      if (grounded && sp > 0.6) { const sg = Math.sign(s); if (sg !== lastSign) { lastSign = sg; onStep && onStep(sp); } }
      const swing = 0.65 * amp + (run ? 0.35 : 0);
      if (!grounded) { // saut : jambes repliées, bras levés
        const up = vy > 0 ? 1 : 0.4;
        legs[-1].hip.rotation.x = -0.9 * up; legs[1].hip.rotation.x = 0.3; legs[-1].kn.rotation.x = 1.2 * up; legs[1].kn.rotation.x = 0.4;
        arms[-1].sh.rotation.x = -2.2 * up; arms[1].sh.rotation.x = -1.9 * up; arms[-1].el.rotation.x = -0.4; arms[1].el.rotation.x = -0.4;
        torso.rotation.x = 0.05;
      } else {
        legs[-1].hip.rotation.x = s * swing; legs[1].hip.rotation.x = -s * swing;
        legs[-1].kn.rotation.x = Math.max(0, -c) * swing * 1.2 + (run ? 0.2 * amp : 0); legs[1].kn.rotation.x = Math.max(0, c) * swing * 1.2 + (run ? 0.2 * amp : 0);
        arms[-1].sh.rotation.x = -s * swing * 0.9; arms[1].sh.rotation.x = s * swing * 0.9;
        arms[-1].el.rotation.x = -0.15 - (run ? 1.0 * amp : 0.2 * amp); arms[1].el.rotation.x = -0.15 - (run ? 1.0 * amp : 0.2 * amp);
        torso.rotation.x = (run ? 0.2 : 0.04) * amp; torso.rotation.z = s * 0.04 * amp;
        // respiration au repos
        const br = Math.sin(t * 1.8) * 0.012 * (1 - amp); torso.scale.set(1 + br, 1 + br * 0.5, 1 + br);
        if (sp < 0.3) { arms[-1].sh.rotation.x = Math.sin(t * 0.9) * 0.03; arms[1].sh.rotation.x = -Math.sin(t * 0.9) * 0.03; head.rotation.y = Math.sin(t * 0.5) * 0.25; } else head.rotation.y *= 0.9;
      }
      hips.position.y = 0.96 + (grounded ? Math.abs(Math.cos(phase)) * 0.045 * amp : 0);
    },
    sit() {},
  };
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  return api;
}
