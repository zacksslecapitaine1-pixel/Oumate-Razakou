// Le monde 3D : l'île d'Oumate. Marche, course, saut, voiture à 3 caméras, 19 lieux à découvrir.
import * as THREE from 'three';
import './world.css';
import { lang, t, onLang } from '../i18n.js';
import { PROJECTS, previewUrl, repoUrl } from '../data.js';
import { PRESETS, createSky, createOcean, blendPreset, applyPreset } from '../sky.js';
import * as T from './terrain.js';
import { buildNature, walkHeight, pierHeight } from './nature.js';
import { createCharacter } from './character.js';
import { createCar, CAR } from './car.js';
import { createFx } from './fx.js';
import { buildGrass } from './grass.js';
import { buildProps } from './props.js';
import { SLOTS, buildLandmarks } from './landmarks.js';
import { createAudio } from './audio.js';
import { createHud } from './ui.js';
import { buildCoins, buildBoats, buildGulls, buildFireflies, buildLampGlow, createTraffic } from './extras.js';
import { createCine, STUDIO } from './cine.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

const WP = {
  sunset: { ...PRESETS.sunset, sunDir: [-0.66, 0.27, 0.7], sunI: 3.4, hemiI: 1.25, fogDensity: 0.0013 },
  day: { ...PRESETS.day, sunDir: [-0.52, 0.6, 0.62], fogDensity: 0.0009, sunI: 3.9, hemiI: 1.2, exposure: 0.92 },
  night: { ...PRESETS.night, sunDir: [0.5, 0.5, -0.7] },
  studio: { ...STUDIO },
};
const TIME_ORDER = ['day', 'sunset', 'night'], TIME_ICON = { sunset: '🌅', day: '☀️', night: '🌙' };

export async function startWorld(root, opts = {}) {
  const lite = !!opts.lite, links = opts.links || {}, C = links.CONTACT || {};
  const q = new URLSearchParams(location.search);
  const exit = (target) => opts.onExit && opts.onExit(target);
  const cineMode = !!opts.cine; if (cineMode) root.classList.add('cine');

  /* =============== construction du monde =============== */
  SLOTS.forEach((s) => { if (!s.special) T.registerFlat(s.x, s.z, 15); });

  let hud, audio;
  const act = (name) => {
    if (name === 'start') start();
    else if (name === 'help') toggleHelp();
    else if (name === 'exit') exit();
    else if (name === 'sound') { const m = audio.toggleMuted(); hud.setSoundIcon(m); }
    else if (name === 'music') { const on = audio.toggleMusic(); hud.setMusicOn(on); }
    else if (name === 'time') cycleTime();
    else if (name === 'photo') photoReq = true;
  };
  hud = createHud(root, { action: act });
  audio = createAudio({ lite });

  const canvas = document.createElement('canvas'); canvas.className = 'w-canvas'; root.insertBefore(canvas, root.firstChild);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, powerPreference: 'high-performance', alpha: false });
  let quality = lite ? 0 : 3; const PR = [1, 1.25, 1.5, Math.min(devicePixelRatio || 1, 1.75)];
  renderer.setPixelRatio(PR[quality]); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = !lite; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  let post = null;
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(WP.day.fog, WP.day.fogDensity);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 5000); scene.add(camera);

  const preset0 = WP.day;
  const sky = createSky(preset0, { lite }); scene.add(sky.mesh);
  const terrain = T.buildTerrain({ lite }); scene.add(terrain.mesh);
  const ocean = createOcean(preset0, sky.uniforms, { size: 7000, seg: 2, lite, heightTex: terrain.heightTex, heightRect: terrain.heightRect, heightRange: terrain.heightRange }); scene.add(ocean.mesh);
  scene.add(T.buildRoads());
  const props = buildProps({ lite }); scene.add(props.group);
  const nature = buildNature({ lite, avoid: SLOTS.map((s) => ({ x: s.x, z: s.z, r: s.special ? 12 : 20 })).concat(props.avoid) }); scene.add(nature.group);
  const landmarks = buildLandmarks({ lite }); scene.add(landmarks.group);
  const grass = buildGrass({ lite, mask: T.buildGrassMask({ lite, avoid: SLOTS.map((s) => ({ x: s.x, z: s.z, r: s.special ? 9 : 13 })) }) }); scene.add(grass.group);
  const coins = buildCoins({ lite }); scene.add(coins.mesh);
  const boats = buildBoats(); scene.add(boats.group);
  const gulls = buildGulls(lite ? 5 : 9); scene.add(gulls.group);
  const flies = buildFireflies({ lite }); scene.add(flies.mesh);
  const lampGlow = buildLampGlow(nature.lampPositions); scene.add(lampGlow.mesh);

  // lumières
  const hemi = new THREE.HemisphereLight(preset0.hemiSky, preset0.hemiGround, preset0.hemiI); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#ffffff', 3); sun.castShadow = !lite; scene.add(sun, sun.target);
  if (!lite) { sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -62; sc.right = 62; sc.top = 62; sc.bottom = -62; sc.near = 5; sc.far = 420; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.05; }

  // environnement (reflets du ciel)
  let pmrem = null, envRT = null; const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(sky.mesh.geometry, sky.mesh.material));
  const updateEnv = () => { try { pmrem = pmrem || new THREE.PMREMGenerator(renderer); const old = envRT; envRT = pmrem.fromScene(envScene, 0.02, 1, 2000); scene.environment = envRT.texture; scene.environmentIntensity = 0.72; if (old) old.dispose(); } catch (e) { console.warn('env', e); } };

  /* ----- personnage et voiture ----- */
  const char = createCharacter({ lite }); scene.add(char.root);
  const car = await createCar({ lite }); scene.add(car.root); car.setDriverVisible(false);
  const traffic = createTraffic({ lite, onHonk: (x, z) => audio.beepAt(x, z) }); scene.add(traffic.group);
  // faisceaux des phares (la nuit)
  const beams = [-0.62, 0.62].map((x) => { const l = new THREE.SpotLight('#fff1cc', 0, 70, 0.55, 0.6, 1.2); l.position.set(x, 0.62, 2.3); const tg = new THREE.Object3D(); tg.position.set(x * 0.7, 0.1, 14); car.root.add(l, tg); l.target = tg; return l; });

  /* ----- collisions ----- */
  const circles = nature.colliders.concat(props.colliders), boxes = [];
  for (const c of landmarks.colliders) { if (Math.abs(c.hw - c.hd) < 0.01) circles.push({ t: 'c', x: c.x, z: c.z, r: c.hw * 0.95 }); else boxes.push({ ...c, R: Math.hypot(c.hw, c.hd), cs: Math.cos(c.rot), sn: Math.sin(c.rot) }); }
  let dyn = [];
  function pushOut(px, pz, rad) {
    let nxs = 0, nzs = 0, hit = false;
    const circ = (c) => { const dx = px - c.x, dz = pz - c.z; if (Math.abs(dx) > c.r + rad || Math.abs(dz) > c.r + rad) return; const d2 = dx * dx + dz * dz, m = c.r + rad; if (d2 >= m * m) return; const d = Math.sqrt(d2) || 1e-4, nx = dx / d, nz = dz / d; px = c.x + nx * m; pz = c.z + nz * m; nxs += nx; nzs += nz; hit = true; };
    for (let i = 0; i < circles.length; i++) circ(circles[i]);
    for (let i = 0; i < dyn.length; i++) circ(dyn[i]);
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i], dx = px - b.x, dz = pz - b.z; if (Math.abs(dx) > b.R + rad || Math.abs(dz) > b.R + rad) continue;
      const lx = dx * b.cs - dz * b.sn, lz = dx * b.sn + dz * b.cs, cx = clamp(lx, -b.hw, b.hw), cz = clamp(lz, -b.hd, b.hd); let ex = lx - cx, ez = lz - cz, d = Math.hypot(ex, ez), nlx, nlz, push;
      if (d > 1e-5) { if (d >= rad) continue; nlx = ex / d; nlz = ez / d; push = rad - d; }
      else { const px1 = b.hw - Math.abs(lx), pz1 = b.hd - Math.abs(lz); if (px1 < pz1) { nlx = Math.sign(lx) || 1; nlz = 0; push = px1 + rad; } else { nlx = 0; nlz = Math.sign(lz) || 1; push = pz1 + rad; } }
      const nx = nlx * b.cs + nlz * b.sn, nz = -nlx * b.sn + nlz * b.cs; px += nx * push; pz += nz * push; nxs += nx; nzs += nz; hit = true;
    }
    const l = Math.hypot(nxs, nzs) || 1; return { x: px, z: pz, nx: nxs / l, nz: nzs / l, hit };
  }
  const insideAny = (x, z, pad) => { for (const b of boxes) { const dx = x - b.x, dz = z - b.z; if (Math.abs(dx) > b.R + pad || Math.abs(dz) > b.R + pad) continue; const lx = dx * b.cs - dz * b.sn, lz = dx * b.sn + dz * b.cs; if (Math.abs(lx) < b.hw + pad && Math.abs(lz) < b.hd + pad) return true; } return false; };

  /* =============== état =============== */
  const spawn = { x: 6, z: T.LOT_Z + 43 };
  const P = { x: spawn.x, z: spawn.z, y: 0, vx: 0, vz: 0, vy: 0, face: 0, grounded: true, coyote: 0, ground: 0, wasWater: false, surface: 'sand', speed: 0 };
  P.y = walkHeight(P.x, P.z);
  const K = { x: -8, z: T.LOT_Z + 10, y: 0, yaw: Math.PI, vx: 0, vz: 0, steer: 0, pitch: 0, roll: 0, slip: 0, throttle: 0, a: 0, vF: 0 };
  K.y = walkHeight(K.x, K.z);
  car.root.position.set(K.x, K.y, K.z); car.root.rotation.set(0, K.yaw, 0);
  let mode = 'foot', camMode = 0, started = false, photoReq = false, time = 0, discovered = new Set(), hornOn = false, jumpQ = false, brakeKey = false;
  const cam = { yaw: Math.PI + 0.6, pitch: 0.2, dist: 5.2, drag: 0, carYaw: 0, off: 0, pos: new THREE.Vector3(), look: new THREE.Vector3(), headYaw: 0, headPitch: 0, init: false, slow: 0 };
  const tod = { name: 'day', from: WP.day, to: WP.day, k: 1, cur: WP.day, envDone: true };
  let nightF = 0;

  const LM = landmarks.list; const total = LM.length; hud.setDisc(0, total); hud.setCoins(0, coins.total); hud.setTime(TIME_ICON.day); hud.setMusicOn(true); hud.setSoundIcon(false);

  /* ----- carte ----- */
  { const span = T.SIZE, step = lite ? 4 : 3, n = Math.ceil(span / step), c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), id = g.createImageData(n, n);
    const col = (h, s, r) => { if (s === 'water') { const k = clamp(-h / 6, 0, 1); return [31 - 20 * k, 111 - 69 * k, 134 - 58 * k]; } if (r < T.PLAZA_R) return [217, 209, 189]; if (s === 'road') return [74, 79, 88]; if (s === 'sand') return [227, 205, 155]; const k = clamp((h - 2) / 9, 0, 1); return [111 - 35 * k, 154 - 30 * k, 72 - 12 * k]; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + 0.5) * step - span / 2, z = (j + 0.5) * step - span / 2, h = T.heightAt(x, z), s = T.surfaceAt(x, z), cc = col(h, s, Math.hypot(x, z)), k = (j * n + i) * 4; id.data[k] = cc[0]; id.data[k + 1] = cc[1]; id.data[k + 2] = cc[2]; id.data[k + 3] = 255; }
    g.putImageData(id, 0, 0); hud.setMapBase(c, n * step); }

  /* =============== heure de la journée =============== */
  function applyTod(p) {
    applyPreset(sky.uniforms, p); applyPreset(ocean.uniforms, p); scene.fog.color.set(p.fog); scene.fog.density = p.fogDensity;
    hemi.color.set(p.hemiSky); hemi.groundColor.set(p.hemiGround); hemi.intensity = p.hemiI * 0.75;
    const d = new THREE.Vector3(...p.sunDir).normalize(); sunDir.copy(d); sun.color.set(p.sun); sun.intensity = p.sunI; renderer.toneMappingExposure = p.exposure;
    nightF = clamp(p.lamps, 0, 1); landmarks.setNight(nightF); nature.lampMat.emissiveIntensity = 0.1 + nightF * 2.6; lampGlow.setNight(nightF);
    car.headMat.emissiveIntensity = 0.4 + nightF * 2.4; beams.forEach((b) => { b.intensity = nightF * 260; });
    tod.cur = p;
  }
  const sunDir = new THREE.Vector3(); applyTod(WP.day);
  function cycleTime() { const next = TIME_ORDER[(TIME_ORDER.indexOf(tod.name) + 1) % 3]; setTime(next); }
  function setTime(name) { tod.from = tod.cur; tod.to = WP[name]; tod.k = 0; tod.name = name; tod.envDone = false; hud.setTime(TIME_ICON[name]); audio.ui(); hud.toast(t({ sunset: 'Coucher de soleil', day: 'Plein jour', night: 'Nuit' }[name], { sunset: 'Sunset', day: 'Daytime', night: 'Night' }[name])); }

  /* =============== entrées =============== */
  const keys = new Set();
  const blocked = () => !started || hud.isHelp();
  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const c = e.code, k = (e.key || '').toLowerCase();
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(c)) e.preventDefault();
    if (e.type === 'keyup') { keys.delete(c); if (c === 'Space') brakeKey = false; return; }
    if (e.repeat) return; keys.add(c);
    if (c === 'Escape') { if (started) toggleHelp(); return; }
    if (blocked()) return;
    if (c === 'Space') { jumpQ = true; brakeKey = true; } else if (k === 'e') interact(); else if (k === 'c') cycleCam(); else if (k === 'm') hud.setSoundIcon(audio.toggleMuted()); else if (k === 't') cycleTime(); else if (k === 'p') photoReq = true;
  };
  const onBlur = () => { keys.clear(); };
  let dragId = null, dx0 = 0, dy0 = 0;
  const onDown = (e) => { if (e.target !== canvas || dragId !== null) return; dragId = e.pointerId; dx0 = e.clientX; dy0 = e.clientY; try { canvas.setPointerCapture(dragId); } catch (er) { /* ignore */ } };
  const onMove = (e) => {
    if (e.pointerId !== dragId) return; const dx = e.clientX - dx0, dy = e.clientY - dy0; dx0 = e.clientX; dy0 = e.clientY;
    if (mode === 'car' && camMode === 2) { cam.headYaw = clamp(cam.headYaw - dx * 0.006, -1.9, 1.9); cam.headPitch = clamp(cam.headPitch - dy * 0.004, -0.7, 0.7); } else if (mode === 'car' && camMode === 0) { cam.off -= dx * 0.006; cam.pitch = clamp(cam.pitch + dy * 0.003, -0.1, 0.6); cam.drag = 2.2; } else { cam.yaw -= dx * 0.006; cam.pitch = clamp(cam.pitch + dy * 0.004, -0.35, 1.2); cam.drag = 1; }
  };
  const onUp = (e) => { if (e.pointerId === dragId) dragId = null; };
  const onWheel = (e) => { if (e.target === canvas) cam.dist = clamp(cam.dist + e.deltaY * 0.004, 2.6, 10); };
  let bound = false;
  const bindInput = () => { if (bound) return; bound = true; addEventListener('keydown', onKey); addEventListener('keyup', onKey); addEventListener('blur', onBlur); addEventListener('pointerdown', onDown); addEventListener('pointermove', onMove); addEventListener('pointerup', onUp); addEventListener('pointercancel', onUp); addEventListener('wheel', onWheel, { passive: true }); };
  const unbindInput = () => { if (!bound) return; bound = false; keys.clear(); removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); removeEventListener('blur', onBlur); removeEventListener('pointerdown', onDown); removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); removeEventListener('pointercancel', onUp); removeEventListener('wheel', onWheel); };
  if (!cineMode) bindInput();
  const inputs = () => {
    const k = (c) => keys.has(c) ? 1 : 0, tk = hud.keys, st = hud.stick;
    let x = k('KeyD') + k('ArrowRight') - k('KeyA') - k('ArrowLeft'), z = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown');
    if (st.active) { x += st.x; z += -st.y; }
    const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || tk.run || (st.active && Math.hypot(st.x, st.y) > 0.92);
    const jump = jumpQ || tk.jump; jumpQ = false;
    return { x: clamp(x, -1, 1), z: clamp(z, -1, 1), run, jump, brake: brakeKey || tk.jump, throttle: clamp(z, -1, 1), steer: clamp(-x, -1, 1), horn: keys.has('KeyH') || tk.horn };
  };
  const touchTap = (k) => { if (blocked()) return; if (k === 'act') interact(); else if (k === 'cam') cycleCam(); };
  root.querySelectorAll('.w-tb').forEach((b) => b.addEventListener('pointerdown', () => touchTap(b.dataset.k)));

  function toggleHelp() { if (!started) return; const v = hud.toggleHelp(); if (v) { keys.clear(); } audio.ui(); }
  function start() {
    if (started) return; started = true; hud.showStart(false); audio.resume(); audio.ui(); cam.yawTo = P.face; cam.pitch = 0.2;
    hud.toast(t('Votre voiture vous attend sur le parking, derrière vous.', 'Your car is waiting in the car park, behind you.'));
  }
  if (cineMode) { /* le film commence : pas d'écran de départ */ } else if (q.get('autostart') === '1') start(); else hud.showStart(true);

  /* =============== lieux =============== */
  const signPos = (l) => { const d = l.id === 'tower' ? 10 : l.fp.hd + 3.6; return { x: l.x + Math.sin(l.yaw) * d, z: l.z + Math.cos(l.yaw) * d }; };
  const open = (url) => window.open(url, '_blank', 'noopener');
  function cardFor(l) {
    const S = lang() === 'en';
    if (l.id === 'tower') return { id: 'tower', title: 'Oumate Razakou', kicker: t('BIENVENUE', 'WELCOME'), text: t('Étudiant en IA et Big Data à l’ESGIS et développeur Full Stack à Lomé. Prochaine étape : la finance quantitative.', 'AI and Big Data student at ESGIS and Full Stack developer in Lomé. Next step: quantitative finance.'), tags: ['Full Stack', t('IA & Big Data', 'AI & Big Data'), 'Finance'], actions: [{ label: t('Mon CV (PDF)', 'My CV (PDF)'), icon: 'ext', primary: true, key: 'E', run: () => open('assets/CV-Oumate-Razakou.pdf') }, { label: 'LinkedIn', icon: 'ext', run: () => open(C.linkedin) }, { label: t('À propos', 'About'), run: () => exit('#about') }] };
    if (l.id === 'bourse') return { id: 'bourse', title: t('La Bourse', 'The Exchange'), kicker: 'FINANCE', text: t('Simulateurs illustratifs : Monte Carlo, Black-Scholes et backtest. Données fictives, à but pédagogique.', 'Illustrative simulators: Monte Carlo, Black-Scholes and backtest. Fictional data, for learning purposes.'), tags: ['Monte Carlo', 'Black-Scholes', 'Backtest'], actions: [{ label: t('Ouvrir le Finance Lab', 'Open the Finance Lab'), primary: true, key: 'E', run: () => exit('#finance') }] };
    if (l.id === 'contact') return { id: 'contact', title: 'Contact', kicker: t('ME JOINDRE', 'GET IN TOUCH'), text: t('Stage, alternance ou projet web : écrivez-moi, je réponds vite.', 'Internship, work-study or a web project: write to me, I reply quickly.'), tags: [C.phone || ''], actions: [{ label: 'Email', icon: 'ext', primary: true, key: 'E', run: () => { location.href = 'mailto:' + C.email; } }, { label: 'WhatsApp', icon: 'ext', run: () => open(C.whatsapp) }, { label: 'LinkedIn', icon: 'ext', run: () => open(C.linkedin) }, { label: t('Appeler', 'Call'), run: () => { location.href = 'tel:' + C.phoneRaw; } }] };
    const p = l.proj, wip = p.status === 'wip';
    const acts = []; if (p.demo) acts.push({ label: t('Voir la démo', 'Open the demo'), icon: 'ext', primary: true, key: 'E', run: () => open(p.demo) }); acts.push({ label: t('Code sur GitHub', 'Code on GitHub'), icon: 'code', primary: !p.demo, key: p.demo ? '' : 'E', run: () => open(repoUrl(p)) });
    return { id: p.id, title: p.name, kicker: { spa: 'SITE WEB', salon: 'APPLICATION', kanban: 'APPLICATION', hotel: 'SITE WEB', hotel2: 'SITE WEB', nic: S ? '3D EXPERIENCE' : 'EXPÉRIENCE 3D', gpu: S ? '3D EXPERIENCE' : 'EXPÉRIENCE 3D', studio: 'SITE WEB', school: 'SITE WEB', bits: S ? '3D EXPERIENCE' : 'EXPÉRIENCE 3D', monolith: S ? 'BRAND' : 'MARQUE', church: 'SITE WEB', agora: 'APPLICATION', shop: S ? 'SHOP' : 'BOUTIQUE', db: 'APPLICATION', drive: 'APPLICATION' }[p.kind] || '', status: wip ? 'wip' : p.demo ? 'live' : 'open', statusLabel: wip ? t('En cours', 'In progress') : p.demo ? t('En ligne', 'Live') : t('Code ouvert', 'Open code'), text: (S ? p.en : p.fr) + (wip ? (S ? ' Still being built.' : ' Encore en construction.') : ''), img: p.preview ? previewUrl(p) : '', tags: p.tags, actions: acts };
  }
  let nearL = null, cardInfo = null, nearCar = false; const cardCache = new Map();
  function updatePlaces() {
    const px = mode === 'car' ? K.x : P.x, pz = mode === 'car' ? K.z : P.z, spd = mode === 'car' ? Math.hypot(K.vx, K.vz) : 0; let best = null, bd = 1e9;
    for (const l of LM) { const s = signPos(l), d = Math.hypot(px - s.x, pz - s.z); if (d < bd) { bd = d; best = l; } }
    const lim = mode === 'car' ? 17 : 13;
    nearL = bd < lim && spd < 16 ? best : null;
    if (best && bd < 16 && !discovered.has(best.id)) { discovered.add(best.id); hud.setDisc(discovered.size, total); audio.discover(); const nm = best.proj ? best.proj.name : best.id === 'tower' ? 'Oumate Razakou' : best.id === 'bourse' ? t('La Bourse', 'The Exchange') : 'Contact'; hud.toast(`<b>${t('Découvert', 'Discovered')}</b> · ${nm} <i>${discovered.size}/${total}</i>`, 'gold'); if (discovered.size === total) hud.toast(t('🏆 Les 19 lieux sont découverts, bravo !', '🏆 All 19 places found, well done!'), 'gold'); }
    const cdist = Math.hypot(P.x - K.x, P.z - K.z); nearCar = mode === 'foot' && cdist < 5;
    if (nearL) { const ck = nearL.id + lang() + (mode === 'car' ? 'c' : 'f'); if (!cardCache.has(ck)) { const ci = cardFor(nearL); if (mode === 'car') ci.actions.forEach((a) => { a.key = ''; }); cardCache.set(ck, ci); } cardInfo = cardCache.get(ck); } else cardInfo = null;
    hud.showCard(cardInfo);
    hud.setPrompt(mode === 'car' ? `<kbd>E</kbd> ${t('Descendre', 'Get out')} · <kbd>C</kbd> ${t('Caméra', 'Camera')} · <kbd>H</kbd> ${t('Klaxon', 'Horn')}` : nearCar && !(cardInfo && cdist > 3.5) ? `<kbd>E</kbd> ${t('Monter dans la voiture', 'Get in the car')}` : '');
  }
  onLang(() => { hud.resetCard(); });

  function interact() {
    if (mode === 'car') return exitCar();
    if (nearCar && Math.hypot(P.x - K.x, P.z - K.z) < 3.6) return enterCar();
    if (cardInfo && cardInfo.actions[0]) { audio.ui(); return cardInfo.actions[0].run(); }
    if (nearCar) enterCar();
  }
  function enterCar() { mode = 'car'; camMode = 0; char.root.visible = false; car.setDriverVisible(true); audio.door(); K.vx = K.vz = 0; cam.off = 0; cam.carYaw = K.yaw; cam.headYaw = cam.headPitch = 0; hud.toast(t('<b>C</b> change de caméra : arrière, ciel, intérieur', '<b>C</b> switches camera: behind, sky, inside')); }
  function exitCar() {
    if (Math.hypot(K.vx, K.vz) > 4) { hud.toast(t('Arrêtez-vous avant de descendre.', 'Stop the car before getting out.')); return; }
    mode = 'foot'; char.root.visible = true; car.setDriverVisible(false); car.setInterior(false); audio.door(); hornOn = false; audio.horn(false);
    const lx = Math.cos(K.yaw), lz = -Math.sin(K.yaw); let nx = K.x + lx * 2.5, nz = K.z + lz * 2.5; const r = pushOut(nx, nz, 0.45); nx = r.x; nz = r.z; if (walkHeight(nx, nz) < -0.5) { nx = K.x - lx * 2.5; nz = K.z - lz * 2.5; }
    P.x = nx; P.z = nz; P.y = walkHeight(nx, nz); P.vx = P.vz = P.vy = 0; P.face = K.yaw; cam.yaw = K.yaw; cam.pitch = 0.22; cam.init = false; camera.up.set(0, 1, 0); camera.near = 0.1; camera.updateProjectionMatrix();
  }
  const CAMS = [['Arrière', 'Behind'], ['Ciel', 'Sky'], ['Intérieur', 'Inside']];
  function cycleCam() { if (mode !== 'car') return; camMode = (camMode + 1) % 3; cam.headYaw = cam.headPitch = 0; cam.init = false; car.setDriverVisible(camMode !== 2); car.setInterior(camMode === 2); audio.ui(); camera.up.set(0, 1, 0); }

  /* =============== physique : à pied =============== */
  const surfFoot = (x, z) => { const ph = pierHeight(x, z); if (ph > -50 && ph >= T.heightAt(x, z) - 0.02) return 'wood'; return T.surfaceAt(x, z); };
  function updateFoot(dt, inp) {
    const dead = blocked(); const ix = dead ? 0 : inp.x, iz = dead ? 0 : inp.z, run = !dead && inp.run;
    const water = P.ground < -0.12, spMax = run ? 16.5 : 5.4;
    const fx = Math.sin(cam.yaw), fz = Math.cos(cam.yaw), rx = -fz, rz = fx; let dx = fx * iz + rx * ix, dz = fz * iz + rz * ix; const mag = Math.min(1, Math.hypot(ix, iz)), l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const maxS = mag > 0.05 ? spMax * mag * (water ? 0.55 : 1) : 0, k = 1 - Math.exp(-(P.grounded ? 12 : 3.2) * dt);
    P.vx += (dx * maxS - P.vx) * k; P.vz += (dz * maxS - P.vz) * k;
    if (!dead && inp.jump && (P.grounded || P.coyote > 0)) { P.vy = 8.4 + (run ? 0.9 : 0); P.grounded = false; P.coyote = 0; audio.jump(); }
    P.coyote -= dt;
    let nx = P.x + P.vx * dt, nz = P.z + P.vz * dt;
    const r = pushOut(nx, nz, 0.42); nx = r.x; nz = r.z;
    if (walkHeight(nx, nz) < -0.9 || (P.grounded && walkHeight(nx, nz) - P.y > 0.95)) { nx = P.x; nz = P.z; P.vx *= 0.3; P.vz *= 0.3; }
    P.x = nx; P.z = nz;
    const g = Math.max(walkHeight(P.x, P.z), -0.62); P.ground = walkHeight(P.x, P.z);
    if (P.grounded && P.vy <= 0) { if (P.y - g < 0.45 + Math.hypot(P.vx, P.vz) * dt) P.y = g; else { P.grounded = false; P.coyote = 0.1; } }
    if (!P.grounded) { P.vy -= 24 * dt; P.y += P.vy * dt; if (P.y <= g && P.vy <= 0) { if (P.vy < -4.5) audio.land(-P.vy, surfFoot(P.x, P.z)); P.y = g; P.vy = 0; P.grounded = true; } }
    const inW = P.ground < -0.12; if (inW && !P.wasWater) audio.splash(); P.wasWater = inW;
    P.speed = Math.hypot(P.vx, P.vz); P.surface = surfFoot(P.x, P.z);
    if (P.speed > 0.4) P.face += angDiff(Math.atan2(P.vx, P.vz), P.face) * (1 - Math.exp(-14 * dt));
    char.pose({ dt, speed: P.speed, run: P.speed > 8.5, grounded: P.grounded, vy: P.vy, onStep: (sp) => audio.step(P.surface, sp, P.speed > 8.5) });
    char.root.position.set(P.x, P.y, P.z); char.root.rotation.y = P.face;
  }

  /* =============== physique : voiture =============== */
  function updateCar(dt, inp) {
    const dead = blocked(); const thr = dead ? 0 : inp.throttle, steerIn = dead ? 0 : inp.steer, hb = !dead && inp.brake;
    const sy = Math.sin(K.yaw), cy = Math.cos(K.yaw);
    let vF = K.vx * sy + K.vz * cy, vL = K.vx * cy - K.vz * sy;
    const surf = surfFoot(K.x, K.z), fac = surf === 'road' ? 1 : surf === 'wood' ? 0.7 : surf === 'sand' ? 0.5 : surf === 'grass' ? 0.62 : 0.3;
    const maxF = 46 * fac + (fac < 1 ? 5 : 0), maxR = 11; let a;
    if (thr > 0.05) a = vF < -0.5 ? 32 : 16 * thr * (1 - clamp(vF / maxF, 0, 1));
    else if (thr < -0.05) a = vF > 0.5 ? -32 : -10 * -thr * (1 - clamp(-vF / maxR, 0, 1));
    else a = -Math.sign(vF) * Math.min(Math.abs(vF) / dt, 1.5 + (1 - fac) * 4);
    a -= vF * 0.04 + (1 - fac) * vF * 0.15; if (hb && Math.abs(vF) > 0.5) a -= Math.sign(vF) * 14;
    vF += a * dt; K.a = a;
    vL *= Math.exp(-(hb ? 1.2 : surf === 'road' ? 10 : 5.5) * dt);
    K.steer += (steerIn - K.steer) * (1 - Math.exp(-(steerIn ? 7 : 10) * dt));
    let yawRate = (vF * Math.tan((K.steer * 0.62) / (1 + vF * vF * 0.011))) / CAR.wheelBase; if (hb && Math.abs(vF) > 5) yawRate *= 1.7;
    K.vx = sy * vF + cy * vL; K.vz = cy * vF - sy * vL; K.vF = vF; K.slip = clamp(Math.abs(vL) / 5 + (hb && Math.abs(vF) > 8 ? 0.4 : 0), 0, 1); K.throttle = clamp(thr, 0, 1);
    K.yaw += yawRate * dt;
    let nx = K.x + K.vx * dt, nz = K.z + K.vz * dt; const s2 = Math.sin(K.yaw), c2 = Math.cos(K.yaw);
    // collisions : trois cercles le long de la voiture
    for (let it = 0; it < 2; it++) for (const off of [1.5, 0, -1.5]) {
      const r = pushOut(nx + s2 * off, nz + c2 * off, 1.1);
      if (r.hit) { const ox = r.x - (nx + s2 * off), oz = r.z - (nz + c2 * off); nx += ox; nz += oz; const vn = K.vx * r.nx + K.vz * r.nz; if (vn < 0) { K.vx -= 1.35 * vn * r.nx; K.vz -= 1.35 * vn * r.nz; K.vx *= 0.92; K.vz *= 0.92; if (vn < -4) audio.land(-vn * 1.4, 'road'); } }
    }
    // eau : on ne va pas dans la mer
    if (walkHeight(nx, nz) < -0.3 || walkHeight(nx + s2 * 2.2, nz + c2 * 2.2) < -0.45 || walkHeight(nx - s2 * 2.2, nz - c2 * 2.2) < -0.45) { nx = K.x; nz = K.z; K.vx *= -0.2; K.vz *= -0.2; }
    K.x = nx; K.z = nz;
    // relief : hauteur, tangage, roulis
    const hF = walkHeight(K.x + s2 * 1.4, K.z + c2 * 1.4), hR = walkHeight(K.x - s2 * 1.4, K.z - c2 * 1.4), hL = walkHeight(K.x + c2 * 0.9, K.z - s2 * 0.9), hRt = walkHeight(K.x - c2 * 0.9, K.z + s2 * 0.9);
    const ty = (hF + hR + hL + hRt) / 4; K.y += (ty - K.y) * Math.min(1, dt * 18);
    const tp = -Math.atan2(hF - hR, 2.8) - K.a * 0.0035, tr = Math.atan2(hL - hRt, 1.8) - clamp(K.steer * vF * 0.0016, -0.08, 0.08);
    K.pitch += (tp - K.pitch) * Math.min(1, dt * 8); K.roll += (tr - K.roll) * Math.min(1, dt * 8);
    car.root.position.set(K.x, K.y, K.z); car.root.rotation.set(K.pitch, K.yaw, K.roll, 'YXZ');
    car.update(dt, { speed: vF, steer: K.steer, braking: (thr < -0.05 && vF > 0.5) || (hb && vF > 1), night: nightF });
  }

  /* =============== caméra =============== */
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const setFov = (f) => { if (Math.abs(camera.fov - f) > 0.01) { camera.fov = f; camera.updateProjectionMatrix(); } };
  const setNear = (n) => { if (camera.near !== n) { camera.near = n; camera.updateProjectionMatrix(); } };
  let freeCam = null;
  function updateCamera(dt) {
    if (freeCam) { camera.position.copy(freeCam.p); camera.up.set(0, 1, 0); camera.lookAt(freeCam.l); setNear(freeCam.near || 0.1); setFov(freeCam.fov || 50); return; }
    const kPos = 1 - Math.exp(-dt * 9), kLook = 1 - Math.exp(-dt * 11);
    if (!started) { // plan d'ouverture : lent tour autour du personnage
      cam.yaw += dt * 0.06; const tx = P.x, ty = P.y + 1.25, tz = P.z, d = 4.4; v1.set(tx - Math.sin(cam.yaw) * d, ty + 0.35 + Math.sin(time * 0.3) * 0.12, tz - Math.cos(cam.yaw) * d); setNear(0.1);
      if (cam.slow > 0) { cam.slow -= dt; const k = 1 - Math.exp(-dt * 2.6); cam.pos.lerp(v1, k); cam.look.lerp(v2.set(tx, ty + 0.05, tz), k); camera.position.copy(cam.pos); camera.up.set(0, 1, 0); camera.lookAt(cam.look); setFov(camera.fov + (46 - camera.fov) * k); return; }
      camera.position.copy(v1); camera.lookAt(tx, ty + 0.05, tz); setFov(46); cam.pos.copy(v1); cam.look.set(tx, ty, tz); cam.init = true; return;
    }
    if (mode === 'foot') {
      cam.drag -= dt; if (cam.yawTo !== null && cam.yawTo !== undefined) { const df = angDiff(cam.yawTo, cam.yaw); cam.yaw += df * (1 - Math.exp(-dt * 2.4)); if (Math.abs(df) < 0.03) cam.yawTo = null; } setNear(0.1); setFov(clamp(62 + P.speed * 0.28, 62, 70));
      const tx = P.x, ty = P.y + 1.55, tz = P.z, cp = Math.cos(cam.pitch), d = cam.dist;
      v1.set(tx - Math.sin(cam.yaw) * cp * d, ty + Math.sin(cam.pitch) * d, tz - Math.cos(cam.yaw) * cp * d);
      // la caméra ne traverse pas les bâtiments
      for (let s = 1; s <= 6; s++) { const f = s / 6, px = tx + (v1.x - tx) * f, pz = tz + (v1.z - tz) * f; if (v1.y < 14 && insideAny(px, pz, 0.6)) { const ff = Math.max(0.18, (s - 1) / 6); v1.set(tx + (v1.x - tx) * ff, ty + (v1.y - ty) * ff, tz + (v1.z - tz) * ff); break; } }
      v1.y = Math.max(v1.y, walkHeight(v1.x, v1.z) + 0.55);
      if (!cam.init) { cam.pos.copy(v1); cam.look.set(tx, ty - 0.2, tz); cam.init = true; } else { cam.pos.lerp(v1, kPos); cam.look.lerp(v2.set(tx, ty - 0.2, tz), kLook); }
      camera.position.copy(cam.pos); camera.lookAt(cam.look);
    } else {
      const sp = Math.hypot(K.vx, K.vz), fx = Math.sin(K.yaw), fz = Math.cos(K.yaw);
      if (camMode === 0) {
        cam.drag -= dt; if (cam.drag < 0) cam.off *= Math.exp(-dt * 2.4); cam.carYaw += angDiff(K.yaw, cam.carYaw) * (1 - Math.exp(-dt * 3.6)); const yw = cam.carYaw + cam.off, d = 6.7 + sp * 0.055, cp = Math.cos(cam.pitch * 0.4);
        setNear(0.1); setFov(clamp(64 + sp * 0.32, 64, 80));
        v1.set(K.x - Math.sin(yw) * d * cp, K.y + 2.45 + d * Math.sin(cam.pitch * 0.4) * 0.6, K.z - Math.cos(yw) * d * cp); v1.y = Math.max(v1.y, walkHeight(v1.x, v1.z) + 0.7);
        v2.set(K.x + fx * 4.2, K.y + 1.3, K.z + fz * 4.2);
        if (!cam.init) { cam.pos.copy(v1); cam.look.copy(v2); cam.init = true; } else { cam.pos.lerp(v1, 1 - Math.exp(-dt * 6.5)); cam.look.lerp(v2, kLook); }
        camera.position.copy(cam.pos); camera.lookAt(cam.look);
      } else if (camMode === 1) {
        setNear(0.5); setFov(clamp(58 + sp * 0.2, 58, 70)); cam.carYaw += angDiff(K.yaw, cam.carYaw) * (1 - Math.exp(-dt * 2.4));
        const cyw = cam.carYaw, hh = 46 + sp * 0.3; v1.set(K.x - Math.sin(cyw) * 9, K.y + hh, K.z - Math.cos(cyw) * 9);
        if (!cam.init) { cam.pos.copy(v1); cam.init = true; } else cam.pos.lerp(v1, 1 - Math.exp(-dt * 5));
        camera.position.copy(cam.pos); camera.up.set(Math.sin(cyw), 0, Math.cos(cyw)); camera.lookAt(K.x + Math.sin(cyw) * 4, K.y, K.z + Math.cos(cyw) * 4);
      } else {
        setNear(0.05); setFov(clamp(76 + sp * 0.15, 76, 86)); car.root.updateMatrixWorld(true);
        v1.copy(car.eye || CAR.eye); car.root.localToWorld(v1); q1.copy(car.root.quaternion); q2.setFromAxisAngle(UP, Math.PI + cam.headYaw); q1.multiply(q2); q2.setFromAxisAngle(v2.set(1, 0, 0), cam.headPitch - 0.04); q1.multiply(q2);
        const rum = clamp(sp / 30, 0, 1) * (surfFoot(K.x, K.z) === 'road' ? 0.004 : 0.012); camera.position.set(v1.x + Math.sin(time * 41) * rum, v1.y + Math.sin(time * 53) * rum, v1.z); camera.quaternion.copy(q1);
      }
    }
  }

  /* =============== film (défilement) =============== */
  let cine = null, todKey = '', todDirty = false, todT = 0, shadowWide = null;
  const blendTod = (a, b, k) => { k = Math.round(k * 400) / 400; const key = a + b + k; if (key === todKey) return; todKey = key; applyTod(k <= 0 ? WP[a] : k >= 1 ? WP[b] : blendPreset(WP[a], WP[b], k)); todDirty = true; todT = 0.5; };
  function setShadowWide(w) { if (lite || shadowWide === w) return; shadowWide = w; const sc = sun.shadow.camera, e = w ? 370 : 62; sc.left = -e; sc.right = e; sc.top = e; sc.bottom = -e; sc.near = w ? 40 : 5; sc.far = w ? 1300 : 420; sc.updateProjectionMatrix(); }
  const parking = { x: K.x, y: K.y, z: K.z, yaw: K.yaw };
  const headWorld = (out) => { char.root.updateMatrixWorld(true); char.head.getWorldPosition(out); return out; };
  function enterGame() {
    if (!cine || !cine.active) return; const st = cine.camState(); cine.active = false; cine.setClip(0);
    cam.pos.copy(st.pos); cam.look.copy(st.look); cam.init = true; cam.slow = 2.4; cam.yaw = P.face + Math.PI; camera.fov = st.fov;
    if (camera.view && camera.view.enabled) camera.clearViewOffset(); camera.up.set(0, 1, 0); camera.updateProjectionMatrix();
    const night = tod.cur && tod.cur.lamps > 0.6, to = cine.index > 11 ? 'sunset' : 'day'; void night;
    tod.from = tod.cur; tod.to = WP[to]; tod.k = 0; tod.name = to; tod.envDone = false; hud.setTime(TIME_ICON[to]);
    root.classList.remove('cine'); bindInput(); started = false; hud.showStart(true);
  }
  function exitGame() {
    if (!cine || cine.active) return;
    if (mode === 'car') { char.root.visible = true; car.setDriverVisible(false); car.setInterior(false); audio.horn(false); hornOn = false; mode = 'foot'; }
    unbindInput(); started = false; hud.showStart(false); hud.showCard(null); hud.toggleHelp && hud.isHelp() && hud.toggleHelp();
    P.x = spawn.x; P.z = spawn.z; P.y = walkHeight(P.x, P.z); P.vx = P.vz = P.vy = 0; P.face = 0; P.grounded = true;
    K.x = parking.x; K.z = parking.z; K.y = parking.y; K.yaw = parking.yaw; K.vx = K.vz = 0; K.steer = K.pitch = K.roll = 0; car.root.position.set(K.x, K.y, K.z); car.root.rotation.set(0, K.yaw, 0);
    char.root.visible = true; char.root.position.set(P.x, P.y, P.z); camera.up.set(0, 1, 0); camera.near = 0.1; camera.updateProjectionMatrix();
    todKey = ''; root.classList.add('cine'); cine.resume(); cine.jump(cine.index);
  }

  /* =============== boucle =============== */
  let last = performance.now(), fpsAvg = 1 / 60, qCool = 4, raf = 0, hudT = 0, destroyed = false, loadedAt = performance.now();
  const sunTarget = new THREE.Vector3();
  const dirTmp = new THREE.Vector3();
  function frame(now) {
    if (destroyed) return;
    const dt = Math.min(0.05, Math.max(0.0005, (now - last) / 1000)); last = now; time += dt;
    const inp = inputs();
    dyn = traffic.circles();
    if (mode === 'foot') updateFoot(dt, inp); else updateCar(dt, inp);
    { const hw = mode === 'car' && !blocked() && !!inp.horn; if (hw !== hornOn) { hornOn = hw; audio.horn(hw); } }
    traffic.update(dt, time, nightF, mode === 'car' ? { x: K.x, z: K.z } : { x: P.x, z: P.z });
    const cineOn = !!cine && cine.active;
    if (cineOn) cine.update(dt, time); else updateCamera(dt);
    grass.update(time, camera.position);

    // heure du jour
    if (tod.k < 1) { tod.k = Math.min(1, tod.k + dt / 2.6); applyTod(blendPreset(tod.from, tod.to, smooth(tod.k))); }
    else if (!tod.envDone) { tod.envDone = true; updateEnv(); }

    // soleil, ciel, océan
    const fx = mode === 'car' ? K.x : P.x, fz = mode === 'car' ? K.z : P.z, fy = mode === 'car' ? K.y : P.y;
    const wide = cineOn && cine.wide; setShadowWide(wide);
    if (wide) sunTarget.set(0, 0, 0); else sunTarget.set(Math.round(fx / 4) * 4, fy, Math.round(fz / 4) * 4); sun.target.position.copy(sunTarget); sun.position.copy(sunTarget).addScaledVector(sunDir, wide ? 520 : 190);
    sky.uniforms.uTime.value = time; sky.mesh.position.copy(camera.position); ocean.mesh.position.set(camera.position.x, 0, camera.position.z); ocean.uniforms.uCam.value.copy(camera.position);
    nature.uTime.value = time;
    // animations
    coins.update(time); boats.update(time); gulls.update(time); flies.update(time, fx, fz, nightF);
    for (const l of LM) { if (!l.update) continue; if (Math.hypot(l.x - fx, l.z - fz) < 170) l.update(time, nightF); }
    if (cineOn) { for (const l of LM) l.holder.visible = true; } else if (!lite) for (const l of LM) l.holder.visible = Math.hypot(l.x - camera.position.x, l.z - camera.position.z) < 620; else for (const l of LM) l.holder.visible = Math.hypot(l.x - camera.position.x, l.z - camera.position.z) < 330;

    // pièces
    const got = coins.collect(fx, fz, fy, mode === 'car' ? 3.4 : 2.4); if (got) { audio.coin(); hud.setCoins(coins.collected, coins.total); if (coins.collected === coins.total) hud.toast(t('🏆 Toutes les pièces d’or sont à vous !', '🏆 You collected every gold coin!'), 'gold'); }
    if (cineOn) hud.showCard(null); else updatePlaces();
    if (cineOn && todDirty) { todT -= dt; if (todT <= 0) { todDirty = false; updateEnv(); } }

    // son
    camera.getWorldDirection(dirTmp); const shore = T.coastR(Math.atan2(fz, fx)) - Math.hypot(fx, fz), surf = mode === 'car' ? surfFoot(K.x, K.z) : P.surface;
    audio.update(dt, { cam: { x: camera.position.x, y: camera.position.y, z: camera.position.z, fx: dirTmp.x, fy: dirTmp.y, fz: dirTmp.z }, y: fy, speed: mode === 'car' ? Math.hypot(K.vx, K.vz) : P.speed, inCar: mode === 'car', interior: mode === 'car' && camMode === 2, throttle: mode === 'car' ? K.throttle : 0, slip: mode === 'car' ? K.slip : 0, night: clamp(nightF, 0, 1), shore, roadD: T.distToRoads(fx, fz), surface: surf, npcs: traffic.cars });

    // interface
    hudT += dt; if (hudT > 0.04) {
      hudT = 0; camera.getWorldDirection(dirTmp); const heading = Math.atan2(dirTmp.x, dirTmp.z);
      hud.drawMini({ x: fx, z: fz, heading, face: mode === 'car' ? K.yaw : P.face, car: mode === 'foot' ? { x: K.x, z: K.z } : null, marks: LM.map((l) => ({ x: l.x, z: l.z, done: discovered.has(l.id), wip: l.proj && l.proj.status === 'wip', special: l.special })) });
      hud.setSpeed(mode === 'car' ? Math.hypot(K.vx, K.vz) * 3.6 : null, t(CAMS[camMode][0], CAMS[camMode][1]));
    }

    post.render(dt, time);
    if (photoReq) { photoReq = false; canvas.toBlob((b) => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'oumate-razakou-monde-3d.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); hud.toast(t('Photo enregistrée 📷', 'Photo saved 📷')); audio.ui(); }, 'image/png'); }

    // qualité adaptative
    fpsAvg += (dt - fpsAvg) * 0.04; qCool -= dt;
    if (qCool < 0 && started && fpsAvg > 0.036 && now - loadedAt > 4000) { qCool = 4; if (quality > 1) { quality--; renderer.setPixelRatio(PR[quality]); resize(); } else if (post.level > 1) { post.setLevel(1); } else if (quality > 0) { quality--; renderer.setPixelRatio(PR[quality]); resize(); } else if (renderer.shadowMap.enabled) { renderer.shadowMap.enabled = false; sun.castShadow = false; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); } }
  }

  const resize = () => { const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); if (post) post.setSize(w, h, renderer.getPixelRatio()); };
  const ro = new ResizeObserver(resize); ro.observe(root); resize();
  post = createFx(renderer, scene, camera, { lite }); resize();
  if (cineMode) { cine = createCine({ scene, camera, renderer, ocean, post, lite, char, car, LM, P, K, parking, blendTod, headWorld }); }
  updateEnv();
  renderer.compile(scene, camera);
  renderer.setAnimationLoop(frame);
  root.classList.add('ready');
  if (q.get('debug') === '1') window.__world = { P, K, cam, scene, camera, renderer, hud, audio, start, setTime, car, post, char, get cine() { return cine; }, setFree: (p, l, fov, near) => { freeCam = p ? { p: new THREE.Vector3(...p), l: new THREE.Vector3(...l), fov, near } : null; }, setCam: (n) => { camMode = n; cam.init = false; car.setDriverVisible(n !== 2); car.setInterior(n === 2); }, get mode() { return mode; }, enterCar, exitCar, discovered, coins, LM, traffic };

  return {
    cine, enterGame, exitGame, audio, hud, resize, get inGame() { return !!cine && !cine.active; },
    setPointer(nx, ny) { cine && cine.pointer(nx, ny); },
    destroy() {
      destroyed = true; renderer.setAnimationLoop(null); ro.disconnect(); removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); removeEventListener('pointerdown', onDown); removeEventListener('pointermove', onMove); removeEventListener('pointerup', onUp); removeEventListener('pointercancel', onUp); removeEventListener('wheel', onWheel);
      audio.destroy(); try { envRT && envRT.dispose(); pmrem && pmrem.dispose(); renderer.dispose(); renderer.forceContextLoss(); } catch (e) { /* ignore */ } if (window.__world) delete window.__world;
    },
  };
}
