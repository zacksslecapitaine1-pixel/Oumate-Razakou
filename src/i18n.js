// Langue FR / EN : le français est écrit dans le HTML, l'anglais dans les attributs data-en.
let current = 'fr';
const listeners = new Set();

export const lang = () => current;
export const t = (fr, en) => (current === 'en' ? en : fr);
export const onLang = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

function store(el) {
  if (el.dataset.fr === undefined) el.dataset.fr = el.innerHTML;
}

export function setLang(l, persist = true) {
  current = l === 'en' ? 'en' : 'fr';
  document.documentElement.lang = current;
  document.querySelectorAll('[data-en]').forEach((el) => {
    store(el);
    el.innerHTML = current === 'en' ? el.dataset.en : el.dataset.fr;
  });
  const rot = document.getElementById('role-rot');
  if (rot) rot.dataset.roles = rot.getAttribute(current === 'en' ? 'data-roles-en' : 'data-roles-fr');
  const btn = document.getElementById('lang');
  if (btn) btn.textContent = current === 'en' ? 'FR' : 'EN';
  document.title = current === 'en'
    ? 'Oumate Razakou — Full Stack Developer, AI & Big Data · 3D Portfolio · Lomé, Togo'
    : 'Oumate Razakou — Développeur Full Stack, IA & Big Data · Portfolio 3D · Lomé, Togo';
  const meta = document.querySelector('meta[name="description"]');
  if (meta) meta.content = current === 'en'
    ? 'Oumate Razakou (Zackss), AI and Big Data student at ESGIS in Lomé and Full Stack developer. 3D portfolio: web projects, data, financial markets. Available for internships and work-study.'
    : "Oumate Razakou (Zackss), étudiant en licence pro IA et Big Data à l'ESGIS à Lomé, développeur Full Stack. Portfolio 3D : projets web, données, finance de marché. Disponible pour stage et alternance.";
  if (persist) { try { localStorage.setItem('or-lang', current); } catch (e) { /* ignore */ } }
  listeners.forEach((fn) => fn(current));
}

export function initLang() {
  let l = 'fr';
  const q = new URLSearchParams(location.search).get('lang');
  if (q === 'en' || q === 'fr') l = q;
  else {
    try { l = localStorage.getItem('or-lang') || 'fr'; } catch (e) { l = 'fr'; }
  }
  setLang(l, false);
}
