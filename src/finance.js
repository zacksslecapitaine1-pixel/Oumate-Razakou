// Finance Lab : trois simulateurs pédagogiques (données fictives).
import { t, lang, onLang } from './i18n.js';

const NAVY = '#050E1F', GOLD = '#E2C275', IV = '#F5F1E8', SL = '#9AA8BD';

function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let x = Math.imul(a ^ (a >>> 15), 1 | a); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
function gauss(r) { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
const nf = (d = 0) => new Intl.NumberFormat(lang() === 'en' ? 'en-US' : 'fr-FR', { maximumFractionDigits: d, minimumFractionDigits: d });
const pct = (x, d = 1) => `${x >= 0 ? '+' : ''}${nf(d).format(x * 100)} %`;

function setupCanvas(cv) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
  return { c, w, h };
}

function axes(c, w, h, m, xmin, xmax, ymin, ymax, fx, fy) {
  c.strokeStyle = 'rgba(245,241,232,.08)'; c.fillStyle = SL; c.font = '11px Inter, sans-serif'; c.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = m.t + (h - m.t - m.b) * i / 4; c.beginPath(); c.moveTo(m.l, y); c.lineTo(w - m.r, y); c.stroke();
    const v = ymax - (ymax - ymin) * i / 4; c.textAlign = 'right'; c.fillText(fy(v), m.l - 6, y + 4);
  }
  for (let i = 0; i <= 4; i++) {
    const x = m.l + (w - m.l - m.r) * i / 4; const v = xmin + (xmax - xmin) * i / 4; c.textAlign = 'center'; c.fillText(fx(v), x, h - m.b + 16);
  }
}

const slider = (id, label, min, max, step, val, unit = '') => `<label>${label}<b id="${id}-v">${val}${unit}</b><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
const stat = (id, label, cls = '') => `<div class="stat"><small>${label}</small><b id="${id}" class="${cls}">—</b></div>`;

/* ---------- 1. Monte Carlo ---------- */
function monteCarlo(root) {
  let seed = 7;
  const draw = () => {
    root.innerHTML = `<div class="ctrl">
      ${slider('mc-mu', t('Rendement annuel moyen', 'Average annual return'), -10, 25, 1, 7, ' %')}
      ${slider('mc-sg', t('Volatilité annuelle', 'Annual volatility'), 5, 60, 1, 20, ' %')}
      ${slider('mc-yr', t('Horizon', 'Horizon'), 1, 10, 1, 5, t(' ans', ' yrs'))}
      ${slider('mc-n', t('Nombre de trajectoires', 'Number of paths'), 50, 600, 25, 250)}
      <label>${t('Capital de départ', 'Starting capital')}<input id="mc-s0" type="number" min="100" step="100" value="10000"></label>
      <button class="btn btn-gold btn-sm" id="mc-go">${t('Nouveau tirage', 'New draw')}</button></div>
      <div><canvas class="chart" id="mc-cv"></canvas><div class="stats">
      ${stat('mc-med', t('Valeur médiane', 'Median value'))}${stat('mc-p5', t('Scénario bas (5 %)', 'Low case (5%)'))}${stat('mc-p95', t('Scénario haut (95 %)', 'High case (95%)'))}${stat('mc-loss', t('Probabilité de perte', 'Probability of loss'))}</div></div>`;
    const $ = (i) => root.querySelector('#' + i);
    const run = () => {
      const mu = +$('mc-mu').value / 100, sg = +$('mc-sg').value / 100, yr = +$('mc-yr').value, n = +$('mc-n').value, s0 = +$('mc-s0').value || 10000;
      ['mc-mu', 'mc-sg', 'mc-yr', 'mc-n'].forEach((id) => { const u = id === 'mc-n' ? '' : id === 'mc-yr' ? t(' ans', ' yrs') : ' %'; $(id + '-v').textContent = $(id).value + u; });
      const steps = yr * 12, dt = 1 / 12, r = rng(seed);
      const paths = [];
      for (let i = 0; i < n; i++) {
        const p = new Float32Array(steps + 1); p[0] = s0;
        for (let k = 1; k <= steps; k++) p[k] = p[k - 1] * Math.exp((mu - 0.5 * sg * sg) * dt + sg * Math.sqrt(dt) * gauss(r));
        paths.push(p);
      }
      const q = (k, f) => { const a = paths.map((p) => p[k]).sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(f * a.length))]; };
      const med = [], lo = [], hi = [];
      for (let k = 0; k <= steps; k++) { med.push(q(k, .5)); lo.push(q(k, .05)); hi.push(q(k, .95)); }
      const finals = paths.map((p) => p[steps]);
      const cv = $('mc-cv'); const { c, w, h } = setupCanvas(cv); const m = { l: 56, r: 14, t: 14, b: 26 };
      let ymax = Math.max(...hi) * 1.05, ymin = Math.min(Math.min(...lo) * 0.9, s0 * 0.9);
      const X = (k) => m.l + (w - m.l - m.r) * k / steps, Y = (v) => m.t + (h - m.t - m.b) * (1 - (v - ymin) / (ymax - ymin));
      axes(c, w, h, m, 0, yr, ymin, ymax, (v) => nf(0).format(v), (v) => nf(0).format(Math.round(v / 100) * 100));
      c.lineWidth = 1;
      paths.forEach((p) => { c.beginPath(); for (let k = 0; k <= steps; k++) { k ? c.lineTo(X(k), Y(p[k])) : c.moveTo(X(k), Y(p[k])); } c.strokeStyle = 'rgba(226,194,117,.06)'; c.stroke(); });
      c.beginPath(); for (let k = 0; k <= steps; k++) { k ? c.lineTo(X(k), Y(hi[k])) : c.moveTo(X(k), Y(hi[k])); } for (let k = steps; k >= 0; k--) c.lineTo(X(k), Y(lo[k])); c.closePath(); c.fillStyle = 'rgba(226,194,117,.12)'; c.fill();
      [[hi, 'rgba(226,194,117,.55)', 1.2], [lo, 'rgba(226,194,117,.55)', 1.2], [med, GOLD, 2.4]].forEach(([a, col, lw]) => { c.beginPath(); a.forEach((v, k) => (k ? c.lineTo(X(k), Y(v)) : c.moveTo(X(k), Y(v)))); c.strokeStyle = col; c.lineWidth = lw; c.stroke(); });
      c.strokeStyle = 'rgba(245,241,232,.35)'; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(m.l, Y(s0)); c.lineTo(w - m.r, Y(s0)); c.stroke(); c.setLineDash([]);
      const f = nf(0); const sorted = finals.slice().sort((a, b) => a - b);
      $('mc-med').textContent = f.format(med[steps]); $('mc-p5').textContent = f.format(lo[steps]); $('mc-p95').textContent = f.format(hi[steps]);
      const loss = finals.filter((v) => v < s0).length / n; const el = $('mc-loss'); el.textContent = nf(0).format(loss * 100) + ' %'; el.className = loss > .3 ? 'dn' : 'up';
      void sorted;
    };
    root.querySelectorAll('input').forEach((i) => i.addEventListener('input', run));
    $('mc-go').addEventListener('click', () => { seed = (Math.random() * 1e9) | 0; run(); });
    run();
    root._redraw = run;
  };
  draw(); onLang(draw);
}

/* ---------- 2. Black-Scholes ---------- */
const erf = (x) => { const s = Math.sign(x); x = Math.abs(x); const a1 = .254829592, a2 = -.284496736, a3 = 1.421413741, a4 = -1.453152027, a5 = 1.061405429, p = .3275911; const tt = 1 / (1 + p * x); return s * (1 - (((((a5 * tt + a4) * tt) + a3) * tt + a2) * tt + a1) * tt * Math.exp(-x * x)); };
const cdf = (x) => 0.5 * (1 + erf(x / Math.SQRT2));
const pdf = (x) => Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
export function blackScholes(S, K, T, r, s, call = true) {
  const d1 = (Math.log(S / K) + (r + s * s / 2) * T) / (s * Math.sqrt(T)), d2 = d1 - s * Math.sqrt(T);
  const price = call ? S * cdf(d1) - K * Math.exp(-r * T) * cdf(d2) : K * Math.exp(-r * T) * cdf(-d2) - S * cdf(-d1);
  const delta = call ? cdf(d1) : cdf(d1) - 1;
  const gamma = pdf(d1) / (S * s * Math.sqrt(T)), vega = S * pdf(d1) * Math.sqrt(T) / 100;
  const theta = (-(S * pdf(d1) * s) / (2 * Math.sqrt(T)) + (call ? -1 : 1) * r * K * Math.exp(-r * T) * cdf(call ? d2 : -d2)) / 365;
  const rho = (call ? 1 : -1) * K * T * Math.exp(-r * T) * cdf(call ? d2 : -d2) / 100;
  return { price, delta, gamma, vega, theta, rho };
}
function bsLab(root) {
  const draw = () => {
    root.innerHTML = `<div class="ctrl">
      <label>${t('Type', 'Type')}<select id="bs-ty"><option value="c">Call (${t('achat', 'buy')})</option><option value="p">Put (${t('vente', 'sell')})</option></select></label>
      ${slider('bs-S', t('Prix du sous-jacent', 'Underlying price'), 50, 150, 1, 100)}
      ${slider('bs-K', t('Prix d’exercice', 'Strike price'), 50, 150, 1, 100)}
      ${slider('bs-T', t('Échéance (mois)', 'Maturity (months)'), 1, 36, 1, 6)}
      ${slider('bs-s', t('Volatilité', 'Volatility'), 5, 80, 1, 25, ' %')}
      ${slider('bs-r', t('Taux sans risque', 'Risk-free rate'), 0, 10, .25, 3, ' %')}</div>
      <div><canvas class="chart" id="bs-cv"></canvas><div class="stats">
      ${stat('bs-p', t('Prix de l’option', 'Option price'))}${stat('bs-d', 'Delta')}${stat('bs-g', 'Gamma')}${stat('bs-v', 'Vega')}${stat('bs-t', 'Theta / ' + t('jour', 'day'))}${stat('bs-rho', 'Rho')}</div></div>`;
    const $ = (i) => root.querySelector('#' + i);
    const run = () => {
      const call = $('bs-ty').value === 'c', S = +$('bs-S').value, K = +$('bs-K').value, T = +$('bs-T').value / 12, s = +$('bs-s').value / 100, r = +$('bs-r').value / 100;
      $('bs-S-v').textContent = S; $('bs-K-v').textContent = K; $('bs-T-v').textContent = $('bs-T').value; $('bs-s-v').textContent = $('bs-s').value + ' %'; $('bs-r-v').textContent = $('bs-r').value + ' %';
      const R = blackScholes(S, K, T, r, s, call), f = nf(2), f4 = nf(4);
      $('bs-p').textContent = f.format(R.price); $('bs-d').textContent = f4.format(R.delta); $('bs-g').textContent = f4.format(R.gamma); $('bs-v').textContent = f4.format(R.vega); $('bs-t').textContent = f4.format(R.theta); $('bs-rho').textContent = f4.format(R.rho);
      const { c, w, h } = setupCanvas($('bs-cv')); const m = { l: 50, r: 14, t: 14, b: 26 };
      const xmin = 40, xmax = 160; const pts = []; for (let x = xmin; x <= xmax; x += 1) pts.push([x, blackScholes(x, K, T, r, s, call).price, Math.max(call ? x - K : K - x, 0)]);
      const ymax = Math.max(...pts.map((p) => Math.max(p[1], p[2]))) * 1.1 + 1;
      const X = (v) => m.l + (w - m.l - m.r) * (v - xmin) / (xmax - xmin), Y = (v) => m.t + (h - m.t - m.b) * (1 - v / ymax);
      axes(c, w, h, m, xmin, xmax, 0, ymax, (v) => nf(0).format(v), (v) => nf(0).format(v));
      c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(X(p[0]), Y(p[2])) : c.moveTo(X(p[0]), Y(p[2])))); c.strokeStyle = 'rgba(245,241,232,.55)'; c.setLineDash([5, 4]); c.lineWidth = 1.5; c.stroke(); c.setLineDash([]);
      c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1])))); c.strokeStyle = GOLD; c.lineWidth = 2.6; c.stroke();
      c.fillStyle = GOLD; c.beginPath(); c.arc(X(S), Y(R.price), 6, 0, 7); c.fill();
      c.fillStyle = SL; c.textAlign = 'left'; c.fillText(t('Valeur actuelle (or) · valeur à l’échéance (pointillés)', 'Current value (gold) · value at expiry (dashed)'), m.l + 8, m.t + 12);
    };
    root.querySelectorAll('input,select').forEach((i) => i.addEventListener('input', run));
    run(); root._redraw = run;
  };
  draw(); onLang(draw);
}

/* ---------- 3. Croisement de moyennes mobiles ---------- */
function backtest(root) {
  let seed = 21;
  const series = () => { const r = rng(seed); const n = 756; const p = [100]; let regime = 0; for (let i = 1; i < n; i++) { if (i % 126 === 0) regime = (r() - 0.45) * 0.0014; p.push(p[i - 1] * Math.exp(regime + 0.011 * gauss(r))); } return p; };
  const draw = () => {
    root.innerHTML = `<div class="ctrl">
      ${slider('bt-f', t('Moyenne courte (jours)', 'Fast average (days)'), 5, 60, 1, 20)}
      ${slider('bt-s', t('Moyenne longue (jours)', 'Slow average (days)'), 30, 200, 5, 80)}
      <button class="btn btn-gold btn-sm" id="bt-go">${t('Nouvelle série fictive', 'New fictional series')}</button>
      <p class="small" style="margin:0">${t('Règle : acheter quand la moyenne courte passe au-dessus de la longue, sinon rester en liquidités.', 'Rule: buy when the fast average crosses above the slow one, otherwise stay in cash.')}</p></div>
      <div><canvas class="chart" id="bt-cv"></canvas><div class="stats">
      ${stat('bt-r', t('Rendement stratégie', 'Strategy return'))}${stat('bt-b', t('Rendement « acheter-garder »', 'Buy-and-hold return'))}${stat('bt-sh', 'Sharpe')}${stat('bt-dd', t('Perte maximale', 'Max drawdown'))}${stat('bt-n', t('Nombre de trades', 'Number of trades'))}</div></div>`;
    const $ = (i) => root.querySelector('#' + i);
    let P = series();
    const run = () => {
      const f = +$('bt-f').value, s = Math.max(+$('bt-s').value, f + 5); $('bt-f-v').textContent = f; $('bt-s-v').textContent = $('bt-s').value;
      const sma = (n, i) => { if (i < n - 1) return null; let a = 0; for (let k = i - n + 1; k <= i; k++) a += P[k]; return a / n; };
      const eq = [1], bh = [1], rets = []; let pos = 0, trades = 0;
      for (let i = 1; i < P.length; i++) {
        const a = sma(f, i - 1), b = sma(s, i - 1); const np = a != null && b != null && a > b ? 1 : 0; if (np !== pos && b != null) trades++; pos = b != null ? np : 0;
        const r = P[i] / P[i - 1] - 1; const sr = pos * r; rets.push(sr); eq.push(eq[i - 1] * (1 + sr)); bh.push(bh[i - 1] * (1 + r));
      }
      const mean = rets.reduce((x, y) => x + y, 0) / rets.length, sd = Math.sqrt(rets.reduce((x, y) => x + (y - mean) ** 2, 0) / rets.length);
      const sharpe = sd ? (mean / sd) * Math.sqrt(252) : 0; let peak = 1, mdd = 0; eq.forEach((v) => { peak = Math.max(peak, v); mdd = Math.min(mdd, v / peak - 1); });
      const sr = eq[eq.length - 1] - 1, br = bh[bh.length - 1] - 1;
      const set = (id, txt, cls) => { const el = $(id); el.textContent = txt; el.className = cls || ''; };
      set('bt-r', pct(sr), sr >= 0 ? 'up' : 'dn'); set('bt-b', pct(br), br >= 0 ? 'up' : 'dn'); set('bt-sh', nf(2).format(sharpe), sharpe > 0.5 ? 'up' : sharpe < 0 ? 'dn' : ''); set('bt-dd', pct(mdd), 'dn'); set('bt-n', String(trades));
      const { c, w, h } = setupCanvas($('bt-cv')); const m = { l: 46, r: 14, t: 14, b: 26 };
      const all = [...eq, ...bh]; const ymin = Math.min(...all) * 0.95, ymax = Math.max(...all) * 1.05; const n = P.length;
      const X = (i) => m.l + (w - m.l - m.r) * i / (n - 1), Y = (v) => m.t + (h - m.t - m.b) * (1 - (v - ymin) / (ymax - ymin));
      axes(c, w, h, m, 0, n / 252, ymin, ymax, (v) => nf(1).format(v) + t(' an', ' y'), (v) => nf(2).format(v));
      [[bh, 'rgba(245,241,232,.5)', 1.5], [eq, GOLD, 2.6]].forEach(([a, col, lw]) => { c.beginPath(); a.forEach((v, i) => (i ? c.lineTo(X(i), Y(v)) : c.moveTo(X(i), Y(v)))); c.strokeStyle = col; c.lineWidth = lw; c.stroke(); });
      c.fillStyle = SL; c.textAlign = 'left'; c.fillText(t('Stratégie (or) · acheter-garder (blanc)', 'Strategy (gold) · buy-and-hold (white)'), m.l + 8, m.t + 12);
    };
    root.querySelectorAll('input').forEach((i) => i.addEventListener('input', run));
    $('bt-go').addEventListener('click', () => { seed = (Math.random() * 1e9) | 0; P = series(); run(); });
    run(); root._redraw = run;
  };
  draw(); onLang(draw);
}

export function initFinance() {
  const mc = document.getElementById('lab-mc'), bs = document.getElementById('lab-bs'), bt = document.getElementById('lab-bt');
  if (!mc) return;
  monteCarlo(mc); bsLab(bs); bt && backtest(bt);
  const tabs = document.querySelectorAll('.tabs button'); const map = { mc, bs, bt };
  tabs.forEach((b) => b.addEventListener('click', () => {
    tabs.forEach((x) => x.classList.toggle('on', x === b));
    Object.entries(map).forEach(([k, el]) => { el.hidden = k !== b.dataset.tab; el.classList.add('reveal', 'in'); });
    const el = map[b.dataset.tab]; requestAnimationFrame(() => el._redraw && el._redraw());
  }));
  window.addEventListener('resize', () => Object.values(map).forEach((el) => !el.hidden && el._redraw && el._redraw()));
}
