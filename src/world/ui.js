// Interface du monde 3D : barre du haut, carte, fiches de projet, aide, commandes tactiles.
import { lang, t, setLang } from '../i18n.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const icons = {
  sound: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
  mute: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>',
  music: '<svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/></svg>',
  time: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></svg>',
  photo: '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  help: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.8.4-1 1-1 1.7M12 17h.01"/></svg>',
  exit: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  ext: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v5H5V6h5"/></svg>',
  code: '<svg viewBox="0 0 24 24"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/></svg>',
};

export function createHud(root, cb) {
  const touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  root.classList.toggle('is-touch', touch);
  root.innerHTML = `
  <div class="w-hud" id="w-hud">
    <div class="w-tl">
      <div class="w-chip w-brand"><b>Oumate Razakou</b><span data-en="3D world">Monde 3D</span></div>
      <div class="w-chip w-stats"><span><i id="w-disc">0</i>/<em id="w-disc-n">19</em> <small data-en="places">lieux</small></span><span><i id="w-coins">0</i>/<em id="w-coins-n">0</em> <small data-en="coins">pièces</small></span></div>
    </div>
    <div class="w-tr">
      <button class="w-btn" data-act="photo" title="Photo" aria-label="Photo">${icons.photo}</button>
      <button class="w-btn" data-act="time" title="Heure" aria-label="Time of day">${icons.time}<span class="w-badge" id="w-time">☀</span></button>
      <button class="w-btn" data-act="music" title="Musique" aria-label="Music">${icons.music}</button>
      <button class="w-btn" data-act="sound" title="Son" aria-label="Sound" id="w-sound">${icons.sound}</button>
      <button class="w-btn" data-act="help" title="Aide" aria-label="Help">${icons.help}</button>
      <button class="w-btn w-exit" data-act="exit" title="Quitter" aria-label="Exit"><span data-en="Leave">Quitter</span>${icons.exit}</button>
    </div>
    <canvas class="w-mini" id="w-mini" width="340" height="340"></canvas>
    <div class="w-speed" id="w-speed" hidden><b id="w-kmh">0</b><small>km/h</small><span id="w-cam"></span></div>
    <div class="w-bottom">
      <div class="w-card" id="w-card" hidden></div>
      <button class="w-prompt" id="w-prompt" hidden></button>
    </div>
    <div class="w-hints" id="w-hints" hidden></div>
    <div class="w-toasts" id="w-toasts"></div>
    <div class="w-game" id="w-game" hidden>
      <div class="w-g-top"><div class="w-g-head"><b id="w-g-title"></b><span id="w-g-status"></span></div><button class="w-g-quit" id="w-g-quit" data-act="quit-game"></button></div>
      <div class="w-g-banner" id="w-g-banner" hidden><strong></strong><small></small></div>
      <p class="w-g-help" id="w-g-help"></p>
      <div class="w-g-bottom"><div class="w-g-meter" id="w-g-meter" hidden><u></u><i></i></div><button class="w-g-act" id="w-g-act"></button></div>
    </div>
    <div class="w-tags" id="w-tags"></div>
    <div class="w-touch" id="w-touch">
      <div class="w-stick" id="w-stick"><i></i></div>
      <div class="w-tbtns">
        <button data-k="jump" class="w-tb big"><span data-en="Jump">Saut</span></button>
        <button data-k="run" class="w-tb"><span data-en="Run">Course</span></button>
        <button data-k="act" class="w-tb">E</button>
        <button data-k="cam" class="w-tb">C</button>
        <button data-k="horn" class="w-tb">📯</button>
      </div>
    </div>
  </div>
  <div class="w-start" id="w-start">
    <div class="w-start-card">
      <p class="w-eyebrow" data-en="Interactive portfolio">Portfolio interactif</p>
      <h2>Oumate Razakou</h2>
      <p class="w-lead" data-en="Welcome to my island and its lit city. Each building is one of my projects: walk up to it to discover it, open the demo or read the code. Mini-games await in the park.">Bienvenue sur mon île et dans sa cité lumineuse. Chaque bâtiment est un de mes projets : approchez-vous pour le découvrir, ouvrir la démo ou lire le code. Des mini-jeux vous attendent dans le parc.</p>
      <div class="w-keys">
        <div><kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd><small data-en="Move (or arrows, or WASD)">Marcher (ou flèches, ou WASD)</small></div>
        <div><kbd>Maj</kbd><small data-en="Run very fast">Courir très vite</small></div>
        <div><kbd>Espace</kbd><small data-en="Jump (handbrake in the car)">Sauter (frein à main en voiture)</small></div>
        <div><kbd>E</kbd><small data-en="Interact, play a game, get in / out of a vehicle">Interagir, jouer, monter / descendre d'un véhicule</small></div>
        <div><kbd>C</kbd><small data-en="Car cameras: behind, sky, inside">Caméras de la voiture : arrière, ciel, intérieur</small></div>
        <div><kbd>H</kbd><small data-en="Horn">Klaxon</small></div>
        <div><kbd>Glisser</kbd><small data-en="Drag the mouse to look around">Glisser la souris pour regarder autour</small></div>
      </div>
      <button class="w-go" id="w-go"><span data-en="Start exploring">Commencer l’exploration</span><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></button>
      <p class="w-note" data-en="Sound on for the full experience. Press Esc for help.">Son activé pour la meilleure expérience. Échap pour l’aide.</p>
    </div>
  </div>
  <div class="w-help" id="w-help" hidden>
    <div class="w-help-card">
      <h3 data-en="Controls">Commandes</h3>
      <table>
        <tr><td><kbd>Z Q S D</kbd> / <kbd>↑ ← ↓ →</kbd></td><td data-en="Walk / drive">Marcher / conduire</td></tr>
        <tr><td><kbd>Maj</kbd></td><td data-en="Run very fast">Courir très vite</td></tr>
        <tr><td><kbd>Espace</kbd></td><td data-en="Jump · handbrake in the car">Sauter · frein à main en voiture</td></tr>
        <tr><td><kbd>E</kbd></td><td data-en="Open a project · play a game · get in / out of a vehicle">Ouvrir un projet · jouer · monter / descendre d'un véhicule</td></tr>
        <tr><td><kbd>C</kbd></td><td data-en="Car camera: behind · sky · inside">Caméra de la voiture : arrière · ciel · intérieur</td></tr>
        <tr><td><kbd>H</kbd></td><td data-en="Horn">Klaxon</td></tr>
        <tr><td><kbd>T</kbd></td><td data-en="Time of day: sunset, day, night">Heure : coucher de soleil, jour, nuit</td></tr>
        <tr><td><kbd>M</kbd></td><td data-en="Sound on / off">Son activé / coupé</td></tr>
        <tr><td><kbd>P</kbd></td><td data-en="Take a photo">Prendre une photo</td></tr>
      </table>
      <p data-en="Goal: find all 19 places and collect the gold coins. Projects marked “in progress” are still being built.">Objectif : trouver les 19 lieux et ramasser les pièces d’or. Les projets marqués « en cours » sont encore en construction.</p>
      <p class="w-credits" data-en="Credits — car model “CarConcept” by Eric Chadwick (Darmstadt Graphics Group), licence CC BY 4.0. Everything else (island, city, motorbike, games, sea, sky, sounds) is built by hand in code.">Crédits — modèle de voiture « CarConcept » par Eric Chadwick (Darmstadt Graphics Group), licence CC BY 4.0. Tout le reste (île, cité, moto, jeux, mer, ciel, sons) est construit à la main en code.</p>
      <div class="w-help-btns"><button class="w-go sm" id="w-resume"><span data-en="Resume">Reprendre</span></button><button class="w-go sm ghost" id="w-leave"><span data-en="Back to the website">Retour au site</span></button></div>
    </div>
  </div>`;
  const $ = (s) => root.querySelector(s);
  const els = { disc: $('#w-disc'), discN: $('#w-disc-n'), coins: $('#w-coins'), coinsN: $('#w-coins-n'), time: $('#w-time'), sound: $('#w-sound'), mini: $('#w-mini'), speed: $('#w-speed'), kmh: $('#w-kmh'), cam: $('#w-cam'), card: $('#w-card'), prompt: $('#w-prompt'), toasts: $('#w-toasts'), hints: $('#w-hints'), tags: $('#w-tags'), start: $('#w-start'), help: $('#w-help'), touch: $('#w-touch'), stick: $('#w-stick') };
  setLang(lang(), false);

  root.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); cb.action(b.dataset.act, b); }));
  $('#w-go').addEventListener('click', () => cb.action('start'));
  $('#w-resume').addEventListener('click', () => cb.action('help'));
  $('#w-leave').addEventListener('click', () => cb.action('exit'));

  /* ----- fiche d'un lieu ----- */
  let cardId = null;
  function showCard(info) {
    if (!info) { if (cardId !== null) { cardId = null; els.card.hidden = true; els.card.innerHTML = ''; } return; }
    if (cardId === info.id) return; cardId = info.id; els.card.hidden = false;
    const badge = info.status ? `<span class="w-badge-s ${info.status}">${esc(info.statusLabel)}</span>` : '';
    els.card.innerHTML = `${info.img ? `<div class="w-card-img"><img src="${esc(info.img)}" alt="" loading="lazy"></div>` : ''}
      <div class="w-card-body"><div class="w-card-top"><small>${esc(info.kicker || '')}</small>${badge}</div><h4>${esc(info.title)}</h4><p>${esc(info.text || '')}</p>
      ${info.tags && info.tags.length ? `<ul>${info.tags.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <div class="w-card-act">${info.actions.map((a, i) => `<button class="w-ca ${a.primary ? 'pri' : ''}" data-i="${i}">${a.icon ? icons[a.icon] || '' : ''}<span>${esc(a.label)}</span>${a.key ? `<kbd>${esc(a.key)}</kbd>` : ''}</button>`).join('')}</div></div>`;
    els.card.querySelectorAll('.w-ca').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); info.actions[+b.dataset.i].run(); }));
  }
  const resetCard = () => { cardId = null; };
  function setPrompt(html, act = '') { if (!html) { els.prompt.hidden = true; return; } if (els.prompt.dataset.h !== html) { els.prompt.innerHTML = html; els.prompt.dataset.h = html; } els.prompt.dataset.act = act; els.prompt.hidden = false; }
  els.prompt.addEventListener('click', (e) => { e.stopPropagation(); if (els.prompt.dataset.act) cb.action('interact'); });
  let hintOn = false; function setHints(html) { els.hints.innerHTML = html; } function showHints(v) { if (v !== hintOn) { hintOn = v; els.hints.hidden = !v; } }
  // étiquettes flottantes au-dessus des véhicules
  const tagEls = []; function setTag(i, vis, x, y, html) { let e = tagEls[i]; if (!e) { e = tagEls[i] = document.createElement('div'); e.className = 'w-tag'; els.tags.appendChild(e); } if (!vis) { if (!e.hidden) e.hidden = true; return; } if (e.dataset.h !== html) { e.innerHTML = html; e.dataset.h = html; } e.hidden = false; e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; }
  function toast(msg, kind = '') { const d = document.createElement('div'); d.className = 'w-toast ' + kind; d.innerHTML = msg; els.toasts.appendChild(d); requestAnimationFrame(() => d.classList.add('in')); setTimeout(() => { d.classList.remove('in'); setTimeout(() => d.remove(), 500); }, 3600); while (els.toasts.children.length > 3) els.toasts.firstChild.remove(); }

  /* ----- panneau des mini-jeux ----- */
  const G = { box: $('#w-game'), title: $('#w-g-title'), status: $('#w-g-status'), quit: $('#w-g-quit'), banner: $('#w-g-banner'), help: $('#w-g-help'), meter: $('#w-g-meter'), act: $('#w-g-act') };
  const gkeys = { act: false };
  { const dn = (e) => { e.preventDefault(); e.stopPropagation(); try { G.act.setPointerCapture(e.pointerId); } catch (er) { /* ignore */ } gkeys.act = true; G.act.classList.add('on'); }, up = () => { gkeys.act = false; G.act.classList.remove('on'); };
    G.act.addEventListener('pointerdown', dn); G.act.addEventListener('pointerup', up); G.act.addEventListener('pointercancel', up); G.act.addEventListener('lostpointercapture', up); }
  const game = {
    show({ title, help, act }) { G.title.textContent = title; G.help.textContent = help || ''; G.act.textContent = act || ''; G.act.hidden = !act; G.quit.innerHTML = `${icons.exit}<span>${lang() === 'en' ? 'Leave' : 'Quitter'}</span><kbd>Esc</kbd>`; G.status.innerHTML = ''; G.banner.hidden = true; G.meter.hidden = true; G.box.hidden = false; root.classList.add('in-game'); },
    hide() { G.box.hidden = true; root.classList.remove('in-game'); gkeys.act = false; G.act.classList.remove('on'); },
    status(html) { if (G.status.dataset.h !== html) { G.status.innerHTML = html; G.status.dataset.h = html; } },
    banner(title, sub = '') { if (!title) { G.banner.hidden = true; return; } const h = `${title}|${sub}`; if (G.banner.dataset.h !== h) { G.banner.dataset.h = h; G.banner.firstElementChild.innerHTML = title; G.banner.lastElementChild.innerHTML = sub || ''; } G.banner.hidden = false; },
    meter(v, lo = null, hi = null) { if (v === null) { G.meter.hidden = true; return; } G.meter.hidden = false; const z = G.meter.firstElementChild, f = G.meter.lastElementChild; if (lo === null) z.style.display = 'none'; else { z.style.display = ''; z.style.left = `${(lo * 100).toFixed(1)}%`; z.style.width = `${((hi - lo) * 100).toFixed(1)}%`; } f.style.width = `${(v * 100).toFixed(1)}%`; },
    keys: gkeys,
  };

  /* ----- carte ----- */
  const mc = els.mini.getContext('2d');
  let base = null, baseSpan = 800;
  function setMapBase(canvas, span) { base = canvas; baseSpan = span; }
  function drawMini(s) {
    const W = els.mini.width, c = W / 2, win = 250, k = W / win;
    mc.clearRect(0, 0, W, W); mc.save(); mc.beginPath(); mc.arc(c, c, c - 2, 0, 7); mc.clip();
    mc.fillStyle = '#0b2a4a'; mc.fillRect(0, 0, W, W);
    mc.translate(c, c); mc.rotate(s.heading + Math.PI); // « haut » = devant le joueur
    if (base) { const px = W / win; mc.drawImage(base, -(s.x + baseSpan / 2) * px, -(s.z + baseSpan / 2) * px, baseSpan * px, baseSpan * px); }
    for (const m of s.marks) {
      const x = (m.x - s.x) * k, z = (m.z - s.z) * k; if (Math.hypot(x, z) > c + 12) continue;
      mc.beginPath(); mc.arc(x, z, m.game ? 6 : m.done ? 9 : 7, 0, 7);
      mc.fillStyle = m.game ? '#ff9f5a' : m.wip ? '#f2b53d' : m.special ? '#ffffff' : '#e2c275'; mc.globalAlpha = m.done ? 1 : 0.75; mc.fill(); mc.globalAlpha = 1;
      mc.lineWidth = 3; mc.strokeStyle = '#0b1f3a'; mc.stroke();
      if (m.done) { mc.beginPath(); mc.arc(x, z, 14, 0, 7); mc.strokeStyle = 'rgba(226,194,117,.55)'; mc.lineWidth = 2; mc.stroke(); }
    }
    if (s.vehs) for (const v of s.vehs) { const x = (v.x - s.x) * k, z = (v.z - s.z) * k; if (Math.hypot(x, z) > c + 10) continue; mc.fillStyle = v.moto ? '#ffb86b' : '#6ec6ff'; mc.fillRect(x - 6, z - 6, 12, 12); mc.strokeStyle = '#0b1f3a'; mc.lineWidth = 2; mc.strokeRect(x - 6, z - 6, 12, 12); }
    mc.restore();
    mc.save(); mc.translate(c, c); mc.rotate(s.heading - (s.face === undefined ? s.heading : s.face)); mc.fillStyle = '#fff'; mc.strokeStyle = '#0b1f3a'; mc.lineWidth = 3; mc.beginPath(); mc.moveTo(0, -17); mc.lineTo(11, 13); mc.lineTo(0, 7); mc.lineTo(-11, 13); mc.closePath(); mc.stroke(); mc.fill(); mc.restore();
    { const phi = s.heading + Math.PI; mc.save(); mc.translate(c, c); mc.fillStyle = '#e2c275'; mc.strokeStyle = '#0b1f3a'; mc.lineWidth = 4; mc.font = '700 24px Inter, sans-serif'; mc.textAlign = 'center'; mc.textBaseline = 'middle'; const nx = Math.sin(phi) * (c - 26), nz = -Math.cos(phi) * (c - 26); mc.strokeText('N', nx, nz); mc.fillText('N', nx, nz); mc.restore(); }
    mc.beginPath(); mc.arc(c, c, c - 2, 0, 7); mc.lineWidth = 4; mc.strokeStyle = 'rgba(226,194,117,.85)'; mc.stroke();
  }

  /* ----- commandes tactiles (joystick) ----- */
  const stick = { x: 0, y: 0, active: false };
  const keys = { jump: false, run: false, act: false, cam: false, horn: false };
  if (touch) {
    let id = null, ox = 0, oy = 0; const R = 52, knob = els.stick.firstElementChild;
    els.stick.addEventListener('pointerdown', (e) => { id = e.pointerId; els.stick.setPointerCapture(id); const r = els.stick.getBoundingClientRect(); ox = r.left + r.width / 2; oy = r.top + r.height / 2; stick.active = true; mv(e); e.preventDefault(); });
    const mv = (e) => { if (e.pointerId !== id) return; let dx = e.clientX - ox, dy = e.clientY - oy; const l = Math.hypot(dx, dy); if (l > R) { dx = (dx / l) * R; dy = (dy / l) * R; } stick.x = dx / R; stick.y = dy / R; knob.style.transform = `translate(${dx}px,${dy}px)`; };
    els.stick.addEventListener('pointermove', mv);
    const up = (e) => { if (e.pointerId !== id) return; id = null; stick.x = stick.y = 0; stick.active = false; knob.style.transform = ''; };
    els.stick.addEventListener('pointerup', up); els.stick.addEventListener('pointercancel', up);
    els.touch.querySelectorAll('.w-tb').forEach((b) => {
      const k = b.dataset.k;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); b.setPointerCapture(e.pointerId); if (k === 'run') { keys.run = !keys.run; b.classList.toggle('on', keys.run); } else { keys[k] = true; b.classList.add('on'); cb.touchKey && cb.touchKey(k, true); } });
      const off = () => { if (k !== 'run') { keys[k] = false; b.classList.remove('on'); } };
      b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off);
    });
  }

  return {
    els, touch, stick, keys, showCard, resetCard, setPrompt, toast, game, setMapBase, drawMini, setHints, showHints, setTag,
    setDisc(n, total) { els.disc.textContent = n; if (total) els.discN.textContent = total; },
    setCoins(n, total) { els.coins.textContent = n; if (total !== undefined) els.coinsN.textContent = total; },
    setTime(label) { els.time.textContent = label; },
    setSoundIcon(muted) { els.sound.innerHTML = muted ? icons.mute : icons.sound; els.sound.classList.toggle('off', muted); },
    setMusicOn(on) { root.querySelector('[data-act="music"]').classList.toggle('off', !on); },
    setSpeed(kmh, camLabel) { if (kmh === null) { els.speed.hidden = true; return; } els.speed.hidden = false; els.kmh.textContent = Math.round(kmh); els.cam.textContent = camLabel || ''; },
    showStart(v) { els.start.hidden = !v; root.classList.toggle('is-start', v); },
    toggleHelp(force) { const v = force === undefined ? els.help.hidden : force; els.help.hidden = !v; return v; },
    isHelp: () => !els.help.hidden, isStart: () => !els.start.hidden,
    setHidden(v) { $('#w-hud').classList.toggle('shoot', v); },
    t,
  };
}
