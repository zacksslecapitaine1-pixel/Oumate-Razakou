import './styles.css';
import './immersive.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { initLang, setLang, lang, t, onLang } from './i18n.js';
import { FEATURED, CONTACT, GH, repoUrl, previewUrl } from './data.js';
import { initHero, isLite } from './hero3d.js';
import { initFinance } from './finance.js';

gsap.registerPlugin(ScrollTrigger);
const root = document.documentElement;
root.classList.remove('no-js');
window.__orReady = true;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const lite = isLite();
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const Q = new URLSearchParams(location.search);
const debug = Q.has('debug');

root.classList.add('immersive');
if (lite) root.classList.add('lite');
initLang();

/* ---------- Défilement fluide ---------- */
let lenis = null;
if (!reduce && !Q.has('nolenis')) {
  lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
}
gsap.ticker.lagSmoothing(0);
const curY = () => (lenis ? lenis.scroll : window.scrollY);
const topOf = (el) => el.getBoundingClientRect().top + window.scrollY;
function scrollToY(y, dur) {
  if (lenis) lenis.scrollTo(y, { duration: dur ?? clamp(Math.abs(y - curY()) / innerHeight * 0.32, 1.4, 5), easing: (x) => 1 - Math.pow(1 - x, 3) });
  else window.scrollTo({ top: y, behavior: 'smooth' });
}
const scrollToEl = (target) => { const el = typeof target === 'string' ? $(target) : target; if (el) scrollToY(topOf(el) + (el.id === 'top' ? 0 : 1)); };
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href'); if (id.length < 2 || !$(id)) return;
  e.preventDefault(); $('#menu').classList.remove('open'); $('#burger').setAttribute('aria-expanded', 'false'); scrollToEl(id);
}));

/* ---------- Le monde 3D (toujours là, derrière la page) ---------- */
let world = null, cine = null, fallback = false;
const rootEl = $('#world-root');
function webgl() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }
function goFallback(err) {
  if (fallback) return; fallback = true; if (err) console.error(err);
  root.classList.remove('immersive'); root.classList.add('no3d');
  try { initHero($('#hero-canvas'), lite); } catch (e) { /* ignore */ }
  ScrollTrigger.refresh();
}
const worldReady = (async () => {
  if (!webgl()) { goFallback(); return null; }
  try {
    const mod = await import('./world/index.js');
    world = await mod.startWorld(rootEl, { cine: true, lite, lang, onLang, onExit: leaveWorld, links: { CONTACT, GH } });
    cine = world.cine;
    return world;
  } catch (e) { goFallback(e); return null; }
})();

/* ---------- Écran d'entrée ---------- */
const gate = $('#gate'), bar = $('#gate-bar'), enter = $('#gate-enter');
let p = 0; const tick = setInterval(() => { p = Math.min(p + Math.random() * 9, 92); bar.style.width = p + '%'; }, 160);
const ready = Promise.all([
  document.fonts ? document.fonts.ready : Promise.resolve(),
  worldReady,
  new Promise((res) => setTimeout(res, 1200)),
]);
ready.then(() => {
  clearInterval(tick); bar.style.width = '100%'; enter.disabled = false; enter.focus({ preventScroll: true });
  buildAll();
  if (Q.has('skip')) start();
});
let started = false;
function start() {
  if (started) return; started = true;
  if (world) { try { world.audio.resume(); } catch (e) { /* ignore */ } }
  gate.classList.add('out');
  intro();
  syncSound();
  if (Q.get('world') === '1' || location.hash === '#monde') setTimeout(enterWorld, 900);
}
enter.addEventListener('click', start);
window.addEventListener('keydown', (e) => { if (!started && !enter.disabled && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); start(); } });

if (!reduce) { gsap.set('.hero-title .line span', { yPercent: 108 }); gsap.set('#nav', { opacity: 0 }); }
function intro() {
  if (reduce) return;
  const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });
  tl.to('.hero-title .line span', { yPercent: 0, duration: 1.6, stagger: 0.14 }, 0.2)
    .from('.eyebrow', { opacity: 0, y: 20, duration: 1 }, 0.1)
    .from('.hero-role', { opacity: 0, y: 24, duration: 1 }, 0.8)
    .from('.hero-lead', { opacity: 0, y: 24, duration: 1 }, 0.95)
    .from('.hero-cta .btn', { opacity: 0, y: 24, duration: 1, stagger: 0.1 }, 1.1)
    .from('.hero-badges li', { opacity: 0, y: 18, duration: 0.9, stagger: 0.1 }, 1.3)
    .from('.tag-open', { opacity: 0, y: 14, duration: 1 }, 1.6)
    .from('.scroll-hint', { opacity: 0, duration: 1.2 }, 2)
    .to('#nav', { opacity: 1, duration: 1.1 }, 1.0);
}

/* ---------- Carte : défilement → caméra ---------- */
const SECS = { hero: '#top', about: '#about', skills: '#skills', projects: '#projects', finance: '#finance', journey: '#journey', contact: '#contact', world: '#world' };
let anchors = [], groups = [], sections = [];
function buildAnchors() {
  if (!cine) return;
  const vh = innerHeight; let prev = -1;
  anchors = cine.waypoints.map((a) => {
    const [name, f] = a.split('@'); const el = $(SECS[name]); if (!el) return prev + 1;
    let y = topOf(el) + parseFloat(f) * Math.max(0, el.offsetHeight - vh);
    if (y <= prev + 1) y = prev + 1; prev = y; return y;
  });
}
function yToIndex(y) {
  const n = anchors.length; if (!n) return 0;
  if (y <= anchors[0]) return 0; if (y >= anchors[n - 1]) return n - 1;
  let k = 0; while (k < n - 2 && y >= anchors[k + 1]) k++;
  return k + (y - anchors[k]) / (anchors[k + 1] - anchors[k]);
}

/* ---------- Cartes qui se succèdent dans chaque scène ---------- */
const pad = (n) => String(n).padStart(2, '0');
function buildGroups() {
  groups = $$('.panel[data-group]').map((panel) => {
    const sec = panel.closest('section'), n = +panel.dataset.n, dots = $('.dots', panel);
    if (dots && dots.children.length !== n) dots.innerHTML = '<i></i>'.repeat(n);
    return { panel, sec, n, mode: panel.dataset.group, i: -1, top: 0, span: 1 };
  });
  sections = $$('section[data-sec]').map((el) => ({ el, a: $(`#menu a[href="#${el.id}"]`), top: 0, h: 0 }));
  measure();
}
function measure() {
  const vh = innerHeight;
    groups.forEach((g) => { g.top = topOf(g.sec); g.span = Math.max(1, g.sec.offsetHeight - vh); if (g.i >= 0) fitBeats(g); });
  sections.forEach((s) => { s.top = topOf(s.el); s.h = s.el.offsetHeight; });
}
function fitBeats(g) {
  if (fallback) return; const box = $('.beats', g.panel), on = box && box.querySelector('.beat.on');
  if (on) box.style.height = on.offsetHeight + 'px';
}
function applyBeat(g, idx) {
  g.i = idx;
  $$('.beat', g.panel).forEach((b, k) => { b.classList.toggle('on', k === idx); b.classList.toggle('past', k < idx); });
  $$('.dots i', g.panel).forEach((d, k) => { d.classList.toggle('on', k === idx); d.classList.toggle('done', k < idx); });
  fitBeats(g);
  if (g.mode === 'projects') $('#proj-count').innerHTML = `${pad(idx + 1)}<small> / ${pad(g.n)}</small>`;
}
function updateBeats(y) {
  for (const g of groups) {
    const pr = clamp((y - g.top) / g.span, 0, 1);
    const idx = g.mode === 'journey' ? Math.round(pr * (g.n - 1)) : Math.min(g.n - 1, Math.floor(pr * g.n));
    if (idx !== g.i) applyBeat(g, idx);
  }
}

/* ---------- Accueil + navigation ---------- */
const nav = $('#nav'); let lastY = 0;
const heroCopy = $('.hero-copy'), heroSec = $('#top'), hint = $('.scroll-hint');
function onScroll(y) {
  nav.classList.toggle('solid', y > 40);
  nav.classList.toggle('hide', y > lastY + 2 && y > 480 && !$('#menu').classList.contains('open'));
  if (y < lastY - 2) nav.classList.remove('hide');
  lastY = y;
  const max = document.documentElement.scrollHeight - innerHeight; $('#progress').style.width = (max > 0 ? (y / max) * 100 : 0) + '%';
  // l'accueil s'efface quand on plonge
  const hp = clamp(y / Math.max(1, heroSec.offsetHeight - innerHeight), 0, 1), fade = 1 - smooth((hp - 0.05) / 0.38);
  if (started || reduce) { heroCopy.style.opacity = fade.toFixed(3); heroCopy.style.transform = `translate3d(0,${(-hp * 90).toFixed(1)}px,0)`; heroCopy.style.pointerEvents = fade < 0.2 ? 'none' : ''; }
  if (hint) hint.style.opacity = clamp(1 - hp * 8, 0, 1);
  if (fallback) return;
  const mid = y + innerHeight * 0.5;
  for (const s of sections) if (s.a) s.a.classList.toggle('on', mid >= s.top && mid < s.top + s.h);
}
function frame() {
  const y = curY();
  if (cine && !fallback) { cine.setIndex(yToIndex(y)); updateBeats(y); }
  onScroll(y);
}
gsap.ticker.add(frame);
$('#burger').addEventListener('click', () => { const o = $('#menu').classList.toggle('open'); $('#burger').setAttribute('aria-expanded', String(o)); nav.classList.remove('hide'); });
$('#lang').addEventListener('click', () => { setLang(lang() === 'en' ? 'fr' : 'en'); });

addEventListener('pointermove', (e) => { if (world && !world.inGame) world.setPointer((e.clientX / innerWidth - 0.5) * 2, (e.clientY / innerHeight - 0.5) * 2); }, { passive: true });

/* ---------- Curseur ---------- */
if (matchMedia('(hover:hover) and (pointer:fine)').matches && !reduce) {
  document.body.classList.add('has-cursor');
  const cur = $('#cursor'); let cx = innerWidth / 2, cy = innerHeight / 2, tx = cx, ty = cy;
  addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; }, { passive: true });
  gsap.ticker.add(() => { cx += (tx - cx) * 0.22; cy += (ty - cy) * 0.22; cur.style.transform = `translate(${cx}px,${cy}px)`; });
  document.addEventListener('pointerover', (e) => cur.classList.toggle('hot', !!e.target.closest('a,button,input,textarea,select')));
}

/* ---------- Rôles qui défilent ---------- */
const rot = $('#role-rot'); let ri = 0;
setInterval(() => {
  const roles = (rot.dataset.roles || rot.getAttribute('data-roles-fr')).split('|'); ri = (ri + 1) % roles.length;
  if (reduce) { rot.textContent = roles[ri]; return; }
  gsap.to(rot, { opacity: 0, y: -12, duration: 0.45, onComplete: () => { rot.textContent = roles[ri]; gsap.fromTo(rot, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' }); } });
}, 3200);

/* ---------- Projets (cartes) ---------- */
const beatsEl = $('#proj-beats');
function renderProjects() {
  const L = lang();
  beatsEl.innerHTML = FEATURED.map((pr, i) => `
    <article class="beat pc${i === 0 ? ' on' : ''}">
      <div class="shot"><img src="${previewUrl(pr)}" alt="${t('Aperçu du projet ', 'Preview of ')}${pr.name}" loading="lazy" width="960" height="600"><span class="num">${pad(i + 1)}</span></div>
      <h3>${pr.name}${pr.status === 'wip' ? `<span class="st">${t('en cours', 'in progress')}</span>` : ''}</h3><p>${pr[L]}</p>
      <div class="chips">${pr.tags.map((x) => `<span>${x}</span>`).join('')}</div>
      <div class="links">${pr.demo ? `<a class="live" href="${pr.demo}" target="_blank" rel="noopener">${t('Voir le site', 'Live site')}</a>` : ''}<a href="${repoUrl(pr)}" target="_blank" rel="noopener">${t('Code source', 'Source code')}</a></div>
    </article>`).join('');
  $('#more-gh').href = GH + '?tab=repositories';
  groups.forEach((g) => { if (g.mode === 'projects') g.i = -1; });
}
renderProjects();
onLang(() => { renderProjects(); measure(); });

/* ---------- Apparitions (sections « libres ») ---------- */
if (reduce) $$('.reveal').forEach((el) => el.classList.add('in'));
else ScrollTrigger.batch('.reveal', { start: 'top 92%', once: true, onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1.1, stagger: 0.09, ease: 'power3.out', overwrite: true }) });

/* ---------- Finance Lab ---------- */
initFinance();

/* ---------- Contact ---------- */
$('#contact-form').addEventListener('submit', (e) => {
  e.preventDefault(); const f = new FormData(e.target);
  const subject = encodeURIComponent(t('Message depuis votre portfolio', 'Message from your portfolio'));
  const body = encodeURIComponent(`${f.get('msg')}\n\n— ${f.get('name')} (${f.get('email')})`);
  location.href = `mailto:${CONTACT.email}?subject=${subject}&body=${body}`;
});

/* ---------- Son ---------- */
const snd = $('#snd');
function syncSound() { if (!world || !snd) return; const m = world.audio.muted(); snd.classList.toggle('off', m); snd.setAttribute('aria-pressed', String(!m)); }
snd.addEventListener('click', () => { if (!world) return; world.audio.resume(); world.audio.toggleMuted(); syncSound(); });
if (!world) snd.style.display = 'none';
worldReady.then(() => { if (!world) snd.style.display = 'none'; });

/* ---------- Entrer / quitter le monde libre ---------- */
let savedY = 0;
function enterWorld() {
  if (!world || fallback || world.inGame) return;
  savedY = curY();
  world.audio.resume();
  if (lenis) lenis.stop(); document.body.style.overflow = 'hidden';
  root.classList.add('in-world');
  world.enterGame();
}
function leaveWorld(target) {
  if (!world) return;
  world.exitGame();
  root.classList.remove('in-world'); document.body.style.overflow = ''; if (lenis) lenis.start();
  measure(); buildAnchors();
  if (typeof target === 'string' && target[0] === '#') setTimeout(() => scrollToEl(target), 60);
  else if (savedY > 0) {
    if (lenis) lenis.scrollTo(savedY, { immediate: true, force: true });
    else window.scrollTo({ top: savedY, behavior: 'instant' });
  }
}
$$('[data-open-world]').forEach((b) => b.addEventListener('click', () => { if (fallback || !world) return; if (curY() < innerHeight * 0.5 || true) enterWorld(); }));
$('#enter-world').addEventListener('click', enterWorld);
$('#open-world').addEventListener('click', () => { if (world && !fallback) enterWorld(); });

/* ---------- Mesures (au chargement et au redimensionnement) ---------- */
function buildAll() { buildGroups(); buildAnchors(); ScrollTrigger.refresh(); }
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { measure(); buildAnchors(); ScrollTrigger.refresh(); }, 200); });
addEventListener('load', () => { measure(); buildAnchors(); ScrollTrigger.refresh(); });
if ('ResizeObserver' in window) { let ro; new ResizeObserver(() => { clearTimeout(ro); ro = setTimeout(() => { measure(); buildAnchors(); }, 150); }).observe($('#main')); }
buildGroups();

/* ---------- Crédits ---------- */
{ const dlg = document.getElementById('credits'), a = document.getElementById('credits-link'); if (dlg && a) a.addEventListener('click', (e) => { e.preventDefault(); dlg.showModal(); }); if (dlg) dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }); }

if (debug) window.__site = { get world() { return world; }, get cine() { return cine; }, get anchors() { return anchors; }, scrollToAnchor(name) { const i = cine.waypoints.indexOf(name); window.scrollTo({ top: anchors[i], behavior: 'instant' }); return anchors[i]; }, yToIndex, rebuild: buildAll, enterWorld, leaveWorld };
