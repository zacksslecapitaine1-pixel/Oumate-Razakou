import './styles.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { initLang, setLang, lang, t, onLang } from './i18n.js';
import { FEATURED, CONTACT, GH, repoUrl, previewUrl } from './data.js';
import { initHero, isLite } from './hero3d.js';
import { initFinance } from './finance.js';

gsap.registerPlugin(ScrollTrigger);
document.documentElement.classList.remove('no-js');
window.__orReady = true;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const lite = isLite();
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

initLang();

/* ---------- Défilement fluide ---------- */
let lenis = null;
if (!reduce) {
  lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}
const scrollToEl = (target) => { if (lenis) lenis.scrollTo(target, { offset: -60, duration: 1.4 }); else (typeof target === 'string' ? $(target) : target)?.scrollIntoView({ behavior: 'smooth' }); };
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href'); if (id.length < 2 || !$(id)) return;
  e.preventDefault(); $('#menu').classList.remove('open'); $('#burger').setAttribute('aria-expanded', 'false'); scrollToEl(id);
}));

/* ---------- Héros 3D ---------- */
const heroApi = initHero($('#hero-canvas'), lite);

/* ---------- Écran d'entrée ---------- */
const gate = $('#gate'), bar = $('#gate-bar'), enter = $('#gate-enter');
let p = 0; const tick = setInterval(() => { p = Math.min(p + Math.random() * 14, 92); bar.style.width = p + '%'; }, 140);
const ready = Promise.all([
  document.fonts ? document.fonts.ready : Promise.resolve(),
  new Promise((res) => { const im = $('#hero-photo'); if (im.complete) res(); else { im.addEventListener('load', res); im.addEventListener('error', res); } }),
  new Promise((res) => setTimeout(res, 900)),
]);
ready.then(() => { clearInterval(tick); bar.style.width = '100%'; enter.disabled = false; enter.focus({ preventScroll: true }); if (new URLSearchParams(location.search).has('skip')) start(); });
let started = false;
function start() {
  if (started) return; started = true;
  gate.classList.add('out');
  intro();
}
enter.addEventListener('click', start);
window.addEventListener('keydown', (e) => { if (!started && !enter.disabled && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); start(); } });

if (!reduce) { gsap.set('.hero-title .line span', { yPercent: 108 }); gsap.set('.hero-figure img', { opacity: 0, y: 40 }); gsap.set('.tag', { opacity: 0 }); gsap.set('#nav', { opacity: 0 }); }
function intro() {
  if (reduce) return;
  const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });
  tl.to('.hero-title .line span', { yPercent: 0, duration: 1.5, stagger: 0.14 }, 0.15)
    .from('.eyebrow', { opacity: 0, y: 20, duration: 1 }, 0.1)
    .from('.hero-role', { opacity: 0, y: 24, duration: 1 }, 0.7)
    .from('.hero-lead', { opacity: 0, y: 24, duration: 1 }, 0.85)
    .from('.hero-cta .btn', { opacity: 0, y: 24, duration: 1, stagger: 0.1 }, 1.0)
    .from('.hero-badges li', { opacity: 0, y: 18, duration: 0.9, stagger: 0.1 }, 1.2)
    .to('.hero-figure img', { opacity: 1, y: 0, duration: 1.8 }, 0.5)
    .fromTo('.halo', { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 2 }, 0.4)
    .to('.tag-a', { opacity: 1, duration: 1 }, 1.5)
    .to('.tag-b', { opacity: 1, duration: 1 }, 1.7)
    .to('#nav', { opacity: 1, duration: 1.1 }, 0.9);
}

/* ---------- Navigation ---------- */
const nav = $('#nav'); let lastY = 0;
function onScroll(y) {
  nav.classList.toggle('solid', y > 40);
  nav.classList.toggle('hide', y > lastY && y > 480 && !$('#menu').classList.contains('open'));
  lastY = y;
  const max = document.documentElement.scrollHeight - innerHeight; $('#progress').style.width = (max > 0 ? (y / max) * 100 : 0) + '%';
}
if (lenis) lenis.on('scroll', ({ scroll }) => onScroll(scroll)); else addEventListener('scroll', () => onScroll(scrollY), { passive: true });
$('#burger').addEventListener('click', () => { const o = $('#menu').classList.toggle('open'); $('#burger').setAttribute('aria-expanded', String(o)); nav.classList.remove('hide'); });
$$('#menu a').forEach((a) => {
  const sec = $(a.getAttribute('href')); if (!sec) return;
  ScrollTrigger.create({ trigger: sec, start: 'top 50%', end: 'bottom 50%', onToggle: (s) => a.classList.toggle('on', s.isActive) });
});
$('#lang').addEventListener('click', () => { setLang(lang() === 'en' ? 'fr' : 'en'); });

/* ---------- Curseur ---------- */
if (matchMedia('(hover:hover) and (pointer:fine)').matches && !reduce) {
  document.body.classList.add('has-cursor');
  const cur = $('#cursor'); let cx = innerWidth / 2, cy = innerHeight / 2, tx = cx, ty = cy;
  addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; }, { passive: true });
  gsap.ticker.add(() => { cx += (tx - cx) * 0.22; cy += (ty - cy) * 0.22; cur.style.transform = `translate(${cx}px,${cy}px)`; });
  document.addEventListener('pointerover', (e) => cur.classList.toggle('hot', !!e.target.closest('a,button,input,textarea,select,.pcard')));
}

/* ---------- Rôles qui défilent ---------- */
const rot = $('#role-rot'); let ri = 0;
setInterval(() => {
  const roles = (rot.dataset.roles || rot.getAttribute('data-roles-fr')).split('|'); ri = (ri + 1) % roles.length;
  if (reduce) { rot.textContent = roles[ri]; return; }
  gsap.to(rot, { opacity: 0, y: -12, duration: 0.45, onComplete: () => { rot.textContent = roles[ri]; gsap.fromTo(rot, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' }); } });
}, 3200);

/* ---------- Projets ---------- */
const track = $('#proj-track');
function renderProjects() {
  const L = lang();
  track.innerHTML = FEATURED.map((pr, i) => `
    <article class="pcard">
      <div class="shot"><img src="${previewUrl(pr)}" alt="${t('Aperçu du projet ', 'Preview of ')}${pr.name}" loading="lazy" width="960" height="600"><span class="num">${String(i + 1).padStart(2, '0')}</span></div>
      <div class="body"><h3>${pr.name}</h3><p>${pr[L]}</p>
        <div class="chips">${pr.tags.map((x) => `<span>${x}</span>`).join('')}</div>
        <div class="links">${pr.demo ? `<a class="live" href="${pr.demo}" target="_blank" rel="noopener">${t('Voir le site', 'Live site')}</a>` : ''}<a href="${repoUrl(pr)}" target="_blank" rel="noopener">${t('Code source', 'Source code')}</a></div></div>
    </article>`).join('');
  $('#more-gh').href = GH + '?tab=repositories';
}
let pinTrigger = null;
function setupPin() {
  if (pinTrigger) { pinTrigger.kill(true); pinTrigger = null; }
  gsap.set(track, { x: 0 });
  if (innerWidth <= 900 || reduce) return;
  const dist = () => Math.max(0, track.scrollWidth - document.documentElement.clientWidth + 40);
  const tw = gsap.to(track, { x: () => -dist(), ease: 'none', scrollTrigger: { trigger: '.proj-pin', start: 'center center', end: () => '+=' + dist(), pin: true, scrub: 0.5, invalidateOnRefresh: true, anticipatePin: 1 } });
  pinTrigger = tw.scrollTrigger;
}
renderProjects();
onLang(() => { renderProjects(); ScrollTrigger.refresh(); });
window.addEventListener('load', () => { setupPin(); ScrollTrigger.refresh(); });
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { setupPin(); ScrollTrigger.refresh(); }, 250); });

/* ---------- Apparitions ---------- */
if (reduce) $$('.reveal').forEach((el) => el.classList.add('in'));
else {
  ScrollTrigger.batch('.reveal', { start: 'top 90%', once: true, onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, duration: 1.1, stagger: 0.09, ease: 'power3.out', overwrite: true }) });
  gsap.to('#world-bg', { yPercent: -10, ease: 'none', scrollTrigger: { trigger: '#world', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.to('.portrait img', { yPercent: -6, ease: 'none', scrollTrigger: { trigger: '.portrait', start: 'top bottom', end: 'bottom top', scrub: true } });
  ScrollTrigger.create({ trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true, onUpdate: (s) => heroApi.setScroll(s.progress) });
  gsap.to('.hero-copy', { yPercent: -10, opacity: 0.1, ease: 'none', scrollTrigger: { trigger: '.hero', start: '35% top', end: 'bottom top', scrub: true } });
  gsap.to('.hero-figure', { yPercent: 8, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  gsap.from('.timeline li', { scrollTrigger: { trigger: '.timeline', start: 'top 80%' }, x: -20, opacity: 0, stagger: 0.12, duration: 0.9, ease: 'power3.out', immediateRender: false });
}

/* ---------- Finance Lab ---------- */
initFinance();

/* ---------- Contact ---------- */
$('#contact-form').addEventListener('submit', (e) => {
  e.preventDefault(); const f = new FormData(e.target);
  const subject = encodeURIComponent(t('Message depuis votre portfolio', 'Message from your portfolio'));
  const body = encodeURIComponent(`${f.get('msg')}\n\n— ${f.get('name')} (${f.get('email')})`);
  location.href = `mailto:${CONTACT.email}?subject=${subject}&body=${body}`;
});

/* ---------- Aperçu du monde 3D (image de fond, si présente) ---------- */
{ const im = new Image(); im.onload = () => $('#world-bg').style.setProperty('--wimg', `url(${im.src})`); im.src = 'assets/world-preview.webp'; }

/* ---------- Monde 3D ---------- */
let world = null, opening = false;
async function openWorld() {
  if (world || opening) return; opening = true;
  const root = $('#world-root'); root.hidden = false; document.documentElement.classList.add('in-world');
  if (lenis) lenis.stop(); document.body.style.overflow = 'hidden';
  try {
    const mod = await import('./world/index.js');
    world = await mod.startWorld(root, { lite, lang, onLang, onExit: closeWorld, links: { CONTACT, GH } });
  } catch (err) {
    console.error(err); root.innerHTML = `<div class="w-fail"><p>${t('Le monde 3D n’a pas pu démarrer sur cet appareil.', 'The 3D world could not start on this device.')}</p><button class="btn btn-gold" id="w-close">${t('Retour au site', 'Back to site')}</button></div>`;
    $('#w-close').onclick = closeWorld;
  }
  opening = false;
}
function closeWorld(target) {
  if (world) { world.destroy(); world = null; }
  const root = $('#world-root'); root.hidden = true; root.innerHTML = '';
  document.documentElement.classList.remove('in-world'); document.body.style.overflow = ''; if (lenis) lenis.start();
  heroApi && ScrollTrigger.refresh();
  if (typeof target === 'string' && target[0] === '#') setTimeout(() => { const el = document.querySelector(target); if (!el) return; if (lenis) lenis.scrollTo(el, { offset: -30, duration: 1.4 }); else el.scrollIntoView({ behavior: 'smooth' }); }, 120);
}
$$('[data-open-world]').forEach((b) => b.addEventListener('click', openWorld));
$('#open-world').addEventListener('click', openWorld);
if (new URLSearchParams(location.search).get('world') === '1' || location.hash === '#monde') { start(); openWorld(); }

addEventListener('load', () => ScrollTrigger.refresh());

/* ---------- Crédits ---------- */
{ const dlg = document.getElementById('credits'), a = document.getElementById('credits-link'); if (dlg && a) a.addEventListener('click', (e) => { e.preventDefault(); dlg.showModal(); }); if (dlg) dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }); }
