// Son du monde : tout est fabriqué dans le navigateur (aucun fichier audio à charger).
// Ambiance nature (vagues, vent, herbes, oiseaux) dès l'ouverture ; musique de jeu douce dans le monde libre ; pas, moteurs, freins, klaxon, mini-jeux.

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const rnd = (a, b) => a + Math.random() * (b - a);

function silent() {
  const noop = () => {};
  return { ok: false, state: 'off', resume: noop, update: noop, step: noop, jump: noop, land: noop, horn: noop, beepAt: noop, coin: noop, discover: noop, ui: noop, door: noop, splash: noop, setMuted: noop, setMusic: noop, toggleMuted: () => true, toggleMusic: () => false, muted: () => true, music: () => false, destroy: noop };
}

export function createAudio({ lite = false } = {}) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return silent();
  let ctx;
  try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { return silent(); }

  /* ----- chaîne principale ----- */
  const master = ctx.createGain(); master.gain.value = 0.0;
  const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 18000; tone.Q.value = 0.4;
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.01; comp.release.value = 0.25;
  master.connect(tone); tone.connect(comp); comp.connect(ctx.destination);
  const bus = (g = 1) => { const n = ctx.createGain(); n.gain.value = g; n.connect(master); return n; };
  const musicBus = bus(0), ambBus = bus(1), sfxBus = bus(1), engBus = bus(1), trafBus = bus(1);

  // réverbération
  const revLen = lite ? 1.8 : 3.2, n = Math.floor(ctx.sampleRate * revLen), ir = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const w = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6); lp += (w - lp) * (0.55 - 0.45 * (i / n)); d[i] = lp * 1.6; } }
  const conv = ctx.createConvolver(); conv.buffer = ir; const revIn = ctx.createGain(); revIn.gain.value = 0.55; revIn.connect(conv); conv.connect(master);
  musicBus.connect(revIn);

  /* ----- bruits ----- */
  const mkNoise = (sec, brown) => { const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.4; } else d[i] = w; } return b; };
  const white = mkNoise(2, false), brown = mkNoise(4, true);
  const loopNoise = (buf, dest, type, freq, q = 0.7) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(dest); s.start(0, Math.random() * buf.duration); return { s, f, g }; };
  const lfo = (freq, depth, target) => { const o = ctx.createOscillator(); o.frequency.value = freq; const g = ctx.createGain(); g.gain.value = depth; o.connect(g); g.connect(target); o.start(); return { o, g }; };

  // vent
  const wind = loopNoise(white, ambBus, 'bandpass', 520, 0.55); lfo(0.13, 90, wind.f.frequency); lfo(0.07, 0.03, wind.g.gain);
  const wind2 = loopNoise(brown, ambBus, 'lowpass', 260, 0.4);
  // vagues : houle + écume
  const surf = loopNoise(brown, ambBus, 'lowpass', 650, 0.5); lfo(0.105, 0.16, surf.g.gain);
  const foam = loopNoise(white, ambBus, 'bandpass', 2300, 0.4); lfo(0.105, 0.012, foam.g.gain);
  // herbes agitées par le vent
  const grass = loopNoise(white, ambBus, 'bandpass', 3700, 0.8); lfo(0.17, 0.012, grass.g.gain); lfo(0.29, 0.008, grass.g.gain); lfo(0.11, 600, grass.f.frequency);
  // grillons
  const crick = []; for (const f of [4300, 4650]) { const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = 0; const am = ctx.createGain(); am.gain.value = 0; o.connect(am); am.connect(g); g.connect(ambBus); o.start(); lfo(f === 4300 ? 28 : 33, 0.5, am.gain); const base = ctx.createConstantSource ? ctx.createConstantSource() : null; if (base) { base.offset.value = 0.5; base.connect(am.gain); base.start(); } crick.push(g); }
  // moteur
  const engLP = ctx.createBiquadFilter(); engLP.type = 'lowpass'; engLP.frequency.value = 600; engLP.Q.value = 1.2; const engG = ctx.createGain(); engG.gain.value = 0; engLP.connect(engG); engG.connect(engBus);
  const e1 = ctx.createOscillator(); e1.type = 'sawtooth'; e1.frequency.value = 40; const e2 = ctx.createOscillator(); e2.type = 'square'; e2.frequency.value = 20; const e3 = ctx.createOscillator(); e3.type = 'triangle'; e3.frequency.value = 80;
  const g1 = ctx.createGain(), g2 = ctx.createGain(), g3 = ctx.createGain(); g1.gain.value = 0.5; g2.gain.value = 0.35; g3.gain.value = 0.3; e1.connect(g1); e2.connect(g2); e3.connect(g3); g1.connect(engLP); g2.connect(engLP); g3.connect(engLP); e1.start(); e2.start(); e3.start();
  lfo(11, 0.5, g2.gain);
  const road = loopNoise(white, engBus, 'bandpass', 900, 0.6), squeal = loopNoise(white, engBus, 'bandpass', 2100, 6);
  // klaxon
  const hornG = ctx.createGain(); hornG.gain.value = 0; const hornLP = ctx.createBiquadFilter(); hornLP.type = 'lowpass'; hornLP.frequency.value = 1700; hornLP.connect(hornG); hornG.connect(sfxBus);
  for (const f of [392, 494]) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f; const g = ctx.createGain(); g.gain.value = 0.35; o.connect(g); g.connect(hornLP); o.start(); }
  // circulation (4 voix spatialisées)
  const traffic = []; for (let i = 0; i < (lite ? 2 : 4); i++) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 60; const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = 30; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; const g = ctx.createGain(); g.gain.value = 0; const p = ctx.createPanner(); p.panningModel = 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = 9; p.rolloffFactor = 1.5; p.maxDistance = 400; o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(p); p.connect(trafBus); o.start(); o2.start(); traffic.push({ o, o2, g, p, id: -1 }); }

  /* ----- musique de jeu douce : marimba, nappe, basse, léger shaker (aucun piano) ----- */
  const STEP = 60 / 84 / 2;
  function mallet(freq, t, vel = 0.5) {
    const dur = clamp(2.3 - (freq - 200) / 800, 0.8, 2.1);
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(); o.type = 'sine'; o2.type = 'sine'; o.frequency.value = freq; o2.frequency.value = freq * 3.97;
    const g = ctx.createGain(), g2 = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel * 0.15, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g2.gain.setValueAtTime(0, t); g2.gain.linearRampToValueAtTime(vel * 0.045, t + 0.003); g2.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3000;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null; if (pan) pan.pan.value = clamp(Math.log2(freq / 440) * 0.35, -0.6, 0.6);
    o.connect(g); o2.connect(g2); g.connect(lp); g2.connect(lp); if (pan) { lp.connect(pan); pan.connect(musicBus); } else lp.connect(musicBus); lp.connect(revIn);
    o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + 0.2);
  }
  function pad(notes, t, dur) {
    for (const m of notes) for (const det of [-4, 4]) {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = mtof(m) * Math.pow(2, det / 1200);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; lp.Q.value = 0.3;
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.017, t + 1.3); g.gain.setValueAtTime(0.017, t + dur - 1.3); g.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(lp); lp.connect(g); g.connect(musicBus); g.connect(revIn); o.start(t); o.stop(t + dur + 0.1);
    }
  }
  function bassNote(freq, t, vel = 1) {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = freq; const g = ctx.createGain();
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.085 * vel, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.0);
    o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 1.05);
  }
  const CHORDS = [[48, [60, 64, 67, 71]], [45, [57, 60, 64, 67]], [41, [57, 60, 65, 69]], [43, [59, 62, 64, 67]]];
  const PENTA = [72, 74, 76, 79, 81, 84, 86, 88];
  let musicOn = true, muted = false, nextT = 0, bar = 0, stepI = 0, mIdx = 3, mode = 'site';
  const musicTarget = () => (musicOn && mode === 'game' && !muted ? 0.8 : 0);
  function scheduleStep(t) {
    const [root, chord] = CHORDS[bar % 4];
    if (stepI === 0) { bassNote(mtof(root), t); if (bar % 2 === 0) pad(chord, t, STEP * 16); }
    if (stepI === 4 && bar % 2 === 1) bassNote(mtof(root + 7), t, 0.7);
    if ([0, 3, 5].includes(stepI)) mallet(mtof(chord[(stepI + bar) % 4]), t + rnd(0, 0.01), stepI === 0 ? 0.55 : 0.38);
    if (stepI % 2 === 1) burst({ type: 'highpass', freq: 6500, q: 0.5, dur: 0.05, gain: 0.014, dest: musicBus, t });
    if (bar % 4 !== 3 && [0, 2, 4, 6, 7].includes(stepI) && Math.random() < (stepI === 0 ? 0.7 : 0.36)) {
      mIdx = clamp(mIdx + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)], 0, PENTA.length - 1);
      mallet(mtof(PENTA[mIdx]), t + 0.01, 0.42 + rnd(0, 0.15));
    }
    if (++stepI >= 8) { stepI = 0; bar++; }
  }
  let sched = 0;
  const tick = () => { if (musicTarget() === 0 || ctx.state !== 'running') { nextT = 0; return; } if (!nextT || nextT < ctx.currentTime) nextT = ctx.currentTime + 0.12; while (nextT < ctx.currentTime + 1.1) { scheduleStep(nextT); nextT += STEP; } };
  sched = setInterval(tick, 240);

  /* ----- effets ponctuels ----- */
  function burst({ type = 'bandpass', freq = 1500, q = 1, dur = 0.1, gain = 0.2, attack = 0.004, dest = sfxBus, t = ctx.currentTime, buf = white, pan = 0 }) {
    const s = ctx.createBufferSource(); s.buffer = buf; const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(dest); } else g.connect(dest);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  }
  function tone1(freq, dur, gain, { type = 'sine', t = ctx.currentTime, dest = sfxBus, slideTo = 0, rev = false } = {}) {
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); if (rev) g.connect(revIn); o.start(t); o.stop(t + dur + 0.05);
  }
  const SURF = {
    sand: { freq: 1100, type: 'lowpass', q: 0.4, dur: 0.16, gain: 0.2 },
    grass: { freq: 2600, type: 'bandpass', q: 0.45, dur: 0.1, gain: 0.16 },
    road: { freq: 1900, type: 'bandpass', q: 1.2, dur: 0.05, gain: 0.2 },
    wood: { freq: 700, type: 'bandpass', q: 1.4, dur: 0.09, gain: 0.22 },
    water: { freq: 1300, type: 'bandpass', q: 0.6, dur: 0.24, gain: 0.28 },
  };
  const api = {
    ok: true,
    get state() { return ctx.state; },
    resume() { if (ctx.state !== 'running') ctx.resume(); master.gain.setTargetAtTime(muted ? 0 : 0.85, ctx.currentTime, 0.4); musicBus.gain.setTargetAtTime(musicTarget(), ctx.currentTime, 1.2); },
    setMode(m) { mode = m; musicBus.gain.setTargetAtTime(musicTarget(), ctx.currentTime, m === 'game' ? 2.5 : 1.0); },
    mode: () => mode,
    setMuted(m) { muted = !!m; master.gain.setTargetAtTime(muted ? 0 : 0.85, ctx.currentTime, 0.15); musicBus.gain.setTargetAtTime(musicTarget(), ctx.currentTime, 0.3); },
    toggleMuted() { api.setMuted(!muted); return muted; },
    setMusic(on) { musicOn = !!on; musicBus.gain.setTargetAtTime(musicTarget(), ctx.currentTime, 0.4); },
    toggleMusic() { api.setMusic(!musicOn); return musicOn; },
    muted: () => muted, music: () => musicOn,
    step(surface, speed = 3, run = false) {
      const p = SURF[surface] || SURF.grass, k = clamp(0.55 + speed / 14, 0.5, 1.5), j = rnd(0.9, 1.1);
      burst({ type: p.type, freq: p.freq * j, q: p.q, dur: p.dur, gain: p.gain * k, attack: surface === 'road' ? 0.002 : 0.012, pan: rnd(-0.15, 0.15) });
      if (surface === 'road' || surface === 'wood') tone1(surface === 'wood' ? 150 : 110, 0.07, 0.12 * k, { slideTo: 60 });
      if (run && surface === 'sand') burst({ type: 'highpass', freq: 3500, q: 0.5, dur: 0.08, gain: 0.05 * k });
    },
    jump() { burst({ type: 'bandpass', freq: 500, q: 0.7, dur: 0.28, gain: 0.12, attack: 0.1 }); tone1(220, 0.18, 0.05, { slideTo: 420 }); },
    land(v = 6, surface = 'grass') { const k = clamp(v / 9, 0.3, 1.4), p = SURF[surface] || SURF.grass; burst({ type: p.type, freq: p.freq * 0.7, q: p.q, dur: p.dur * 2.2, gain: p.gain * 1.6 * k, attack: 0.004 }); tone1(95, 0.14, 0.2 * k, { slideTo: 48 }); },
    splash() { burst({ type: 'bandpass', freq: 900, q: 0.5, dur: 0.5, gain: 0.35, attack: 0.02 }); burst({ type: 'highpass', freq: 3000, q: 0.4, dur: 0.3, gain: 0.12 }); },
    horn(on) { hornG.gain.setTargetAtTime(on ? 0.22 : 0, ctx.currentTime, on ? 0.012 : 0.05); },
    beepAt(x, z) {
      const p = ctx.createPanner(); p.panningModel = 'equalpower'; p.refDistance = 10; p.rolloffFactor = 1.3; p.positionX.value = x; p.positionY.value = 1; p.positionZ.value = z; p.connect(trafBus);
      const t = ctx.currentTime; for (const [f, d] of [[430, 0], [540, 0]]) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f; const g = ctx.createGain(); g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(0.1, t + d + 0.02); g.gain.setValueAtTime(0.1, t + d + 0.32); g.gain.linearRampToValueAtTime(0, t + d + 0.4); const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; o.connect(lp); lp.connect(g); g.connect(p); o.start(t + d); o.stop(t + d + 0.45); }
    },
    coin() { const t = ctx.currentTime; tone1(1319, 0.12, 0.13, { t, type: 'triangle' }); tone1(1976, 0.42, 0.12, { t: t + 0.07, type: 'triangle', rev: true }); tone1(3951, 0.3, 0.03, { t: t + 0.07 }); },
    discover() { const t = ctx.currentTime; [74, 78, 81, 86].forEach((m, i) => { tone1(mtof(m), 1.4, 0.1, { t: t + i * 0.09, rev: true }); tone1(mtof(m) * 2.76, 0.5, 0.025, { t: t + i * 0.09 }); }); },
    ui() { tone1(880, 0.07, 0.06, { type: 'triangle' }); },
    sfx(name, a = 1) {
      const t = ctx.currentTime;
      if (name === 'roll') burst({ type: 'lowpass', freq: 260, q: 0.6, dur: 1.9, gain: 0.22 * a, attack: 0.15, buf: brown });
      else if (name === 'pins') { for (let i = 0; i < 9; i++) burst({ type: 'bandpass', freq: rnd(1400, 3600), q: 4, dur: 0.14, gain: 0.12, t: t + i * rnd(0.02, 0.05) }); tone1(110, 0.3, 0.22, { slideTo: 55 }); }
      else if (name === 'bounce') { tone1(150, 0.13, 0.22 * a, { slideTo: 70 }); burst({ type: 'lowpass', freq: 700, q: 0.5, dur: 0.08, gain: 0.12 * a }); }
      else if (name === 'swish') burst({ type: 'highpass', freq: 3800, q: 0.4, dur: 0.3, gain: 0.1, attack: 0.05 });
      else if (name === 'kick') { burst({ type: 'lowpass', freq: 280, q: 0.6, dur: 0.12, gain: 0.35 }); tone1(170, 0.14, 0.25, { slideTo: 60 }); }
      else if (name === 'cheer') { burst({ type: 'bandpass', freq: 1300, q: 0.4, dur: 1.6, gain: 0.2, attack: 0.25 }); burst({ type: 'bandpass', freq: 2600, q: 0.5, dur: 1.2, gain: 0.08, attack: 0.3 }); }
      else if (name === 'move') { tone1(430, 0.06, 0.16, { type: 'triangle' }); burst({ type: 'bandpass', freq: 900, q: 1.6, dur: 0.06, gain: 0.16 }); }
      else if (name === 'win') [72, 76, 79, 84].forEach((m, i) => tone1(mtof(m), 0.9, 0.12, { t: t + i * 0.11, type: 'triangle', rev: true }));
      else if (name === 'lose') [67, 64, 60].forEach((m, i) => tone1(mtof(m), 0.6, 0.1, { t: t + i * 0.16, type: 'triangle', rev: true }));
      else if (name === 'seesaw') { tone1(180, 0.2, 0.08, { slideTo: 140 }); burst({ type: 'bandpass', freq: 600, q: 1.2, dur: 0.16, gain: 0.1 }); }
      else if (name === 'prompt') tone1(1175, 0.1, 0.05, { type: 'triangle' });
      else if (name === 'rev') { tone1(70, 0.5, 0.1, { type: 'sawtooth', slideTo: 190 }); }
    },
    door() { burst({ type: 'lowpass', freq: 400, q: 0.5, dur: 0.22, gain: 0.3 }); tone1(140, 0.12, 0.2, { slideTo: 70 }); burst({ type: 'highpass', freq: 3000, q: 0.5, dur: 0.05, gain: 0.1, t: ctx.currentTime + 0.12 }); },
    update(dt, s) {
      if (ctx.state !== 'running') return;
      const now = ctx.currentTime, set = (p, v, tc = 0.12) => p.setTargetAtTime(v, now, tc);
      if (mode === 'site') s = { ...s, y: 3, speed: 0, inCar: false, interior: false, shore: 40, night: 0, throttle: 0, slip: 0, npcs: [] };
      const L = ctx.listener, cam = s.cam;
      if (L.positionX) { L.positionX.value = cam.x; L.positionY.value = cam.y; L.positionZ.value = cam.z; L.forwardX.value = cam.fx; L.forwardY.value = cam.fy; L.forwardZ.value = cam.fz; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
      const inside = s.interior ? 1 : 0, day = 1 - s.night;
      set(tone.frequency, inside ? 2600 : 18000, 0.2);
      // vent
      const alt = smooth((s.y - 2) / 14), sp = Math.min(s.speed, 45);
      set(wind.g.gain, (0.06 + 0.1 * alt + sp * 0.0032) * (inside ? 0.35 : 1)); set(wind.f.frequency, 380 + sp * 16 + alt * 300); set(wind2.g.gain, (0.05 + 0.08 * alt + sp * 0.0016) * (inside ? 0.5 : 1));
      // vagues
      const near = s.shore < 0 ? 1 : Math.pow(clamp(1 - s.shore / 120, 0, 1), 1.5);
      set(surf.g.gain, 0.16 + 0.34 * near, 0.3); set(foam.g.gain, 0.012 + 0.05 * near, 0.3); set(grass.g.gain, (0.022 + 0.03 * (1 - near) + sp * 0.0006) * (inside ? 0.3 : 1), 0.4);
      // grillons
      const ck = s.night * smooth((s.shore - 30) / 40) * (s.roadD > 12 ? 1 : 0.35) * 0.014; crick.forEach((g) => set(g.gain, ck, 0.5));
      // moteur
      const car = s.inCar ? 1 : 0, moto = s.veh === 'moto', kv = moto ? 1.85 : 1, gears = moto ? [0, 6, 13, 21, 31, 43, 60] : [0, 8, 16, 25, 36, 52], ng = gears.length - 2; let gi = 0; while (gi < ng && s.speed > gears[gi + 1]) gi++;
      const rpm = clamp((s.speed - gears[gi]) / (gears[gi + 1] - gears[gi]), 0, 1) * 0.8 + 0.18 + s.throttle * 0.16;
      e1.frequency.setTargetAtTime((32 + rpm * 78) * kv, now, 0.06); e2.frequency.setTargetAtTime((16 + rpm * 39) * kv, now, 0.06); e3.frequency.setTargetAtTime((64 + rpm * 156) * kv, now, 0.06);
      set(engLP.frequency, (380 + rpm * 1300 + s.throttle * 600) * (moto ? 1.5 : 1), 0.08); set(engG.gain, car * (0.05 + 0.1 * s.throttle + 0.04 * rpm) * (inside ? 0.8 : 1), 0.1);
      set(road.g.gain, car * clamp(sp / 40, 0, 1) * 0.05 * (s.surface === 'road' ? 1 : 1.6), 0.15); set(road.f.frequency, 700 + sp * 25, 0.2);
      set(squeal.g.gain, car * clamp(s.slip, 0, 1) * 0.085, 0.05); set(squeal.f.frequency, 1700 + sp * 24 + clamp(s.slip, 0, 1) * 500, 0.1);
      // oiseaux et mouettes
      birdT -= dt;
      if (birdT <= 0 && day > 0.4 && !s.inCar) { birdT = (mode === 'site' ? rnd(1.4, 3.6) : rnd(2.2, 6)) / (0.4 + day); if (Math.random() < (mode === 'site' ? 0.22 : s.shore < 70 ? 0.55 : 0)) gull(); else if (s.shore > 25) songbird(); }
      // circulation
      const ns = (s.npcs || []).map((c) => ({ c, d: Math.hypot(c.x - cam.x, c.z - cam.z) })).sort((a, b) => a.d - b.d);
      traffic.forEach((v, i) => {
        const e = ns[i]; if (!e) { set(v.g.gain, 0, 0.1); return; }
        const dx = e.c.x - cam.x, dz = e.c.z - cam.z, d = Math.max(e.d, 1), vr = (e.c.vx * dx + e.c.vz * dz) / d, f = 1 / clamp(1 + (vr * 2.4) / 343, 0.8, 1.25);
        v.p.positionX.value = e.c.x; v.p.positionY.value = 0.8; v.p.positionZ.value = e.c.z; v.o.frequency.setTargetAtTime(58 * f, now, 0.05); v.o2.frequency.setTargetAtTime(29 * f, now, 0.05); set(v.g.gain, 0.5 * smooth((220 - d) / 200), 0.1);
      });
    },
    destroy() { clearInterval(sched); try { master.gain.setTargetAtTime(0, ctx.currentTime, 0.05); setTimeout(() => ctx.close(), 300); } catch (e) { /* ignore */ } },
  };
  let birdT = 3;
  function songbird() {
    const t = ctx.currentTime + 0.02, base = rnd(2600, 4200), pan = rnd(-0.8, 0.8), k = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < k; i++) {
      const o = ctx.createOscillator(); o.type = 'sine'; const t0 = t + i * rnd(0.09, 0.14), f0 = base * rnd(0.85, 1.2); o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f0 * rnd(0.7, 1.5), t0 + 0.07);
      const g = ctx.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.045, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.08);
      const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; o.connect(g); if (p) { p.pan.value = pan; g.connect(p); p.connect(ambBus); } else g.connect(ambBus); g.connect(revIn); o.start(t0); o.stop(t0 + 0.1);
    }
  }
  function gull() {
    const t = ctx.currentTime + 0.02, pan = rnd(-0.9, 0.9), k = 2 + Math.floor(Math.random() * 2), f0 = rnd(1500, 2000);
    for (let i = 0; i < k; i++) {
      const t0 = t + i * 0.42, o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(f0 * 0.55, t0 + 0.34);
      const vib = ctx.createOscillator(); vib.frequency.value = 38; const vg = ctx.createGain(); vg.gain.value = 70; vib.connect(vg); vg.connect(o.frequency); vib.start(t0); vib.stop(t0 + 0.4);
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2300; bp.Q.value = 1.8; const g = ctx.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(0.05, t0 + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.38);
      const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null; o.connect(bp); bp.connect(g); if (p) { p.pan.value = pan; g.connect(p); p.connect(ambBus); } else g.connect(ambBus); g.connect(revIn); o.start(t0); o.stop(t0 + 0.42);
    }
  }
  // la musique démarre en douceur dès que le contexte tourne
  const onVis = () => { if (document.hidden) ctx.suspend(); else if (!muted) ctx.resume(); };
  document.addEventListener('visibilitychange', onVis);
  const destroy = api.destroy; api.destroy = () => { document.removeEventListener('visibilitychange', onVis); destroy(); };
  return api;
}
