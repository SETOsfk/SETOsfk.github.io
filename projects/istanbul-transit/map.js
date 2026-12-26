// İstanbul transit 2023 on a map. One SVG, one state per chapter; no libraries.
(() => {
const D = window.MAP, NS = 'http://www.w3.org/2000/svg';
const $ = id => document.getElementById(id);
const el = (t, a = {}, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
const nf = (v, d = 0) => v.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
const big = v => v >= 1e6 ? nf(v / 1e6, 1) + ' milyon' : v >= 1e4 ? nf(v / 1e3, 0) + ' bin' : nf(Math.round(v));
const MON = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
const WD = ['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'];
const HOL = {'01-01':'Yılbaşı','04-21':'Ramazan Bayramı','04-22':'Ramazan Bayramı','04-23':'Ramazan Bayramı, 23 Nisan','05-01':'Emek ve Dayanışma Günü','05-19':'19 Mayıs','06-28':'Kurban Bayramı','06-29':'Kurban Bayramı','06-30':'Kurban Bayramı','07-01':'Kurban Bayramı','07-15':'15 Temmuz','08-30':'Zafer Bayramı','10-29':'Cumhuriyet Bayramı'};
const days = Array.from({ length: 365 }, (_, i) => new Date(Date.UTC(2023, 0, 1 + i)));
const key = d => String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
const dtype = days.map(d => HOL[key(d)] ? 2 : (d.getUTCDay() % 6 === 0 ? 1 : 0));
const dayName = i => { const d = days[i]; return `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${WD[d.getUTCDay()]}` + (HOL[key(days[i])] ? ` · ${HOL[key(days[i])]}` : ''); };
const LC = {M1:'#e2231a',M2:'#00a650',M3:'#00a3e0',M4:'#e4007c',M5:'#7b2d8e',M6:'#b8935a',M7:'#f49ac1',M8:'#1d71b8',M9:'#f2c500',M11:'#a77bca',Marmaray:'#5b8fc9',T1:'#1d4fa3',T3:'#8b5a2b',T4:'#f08a24',T5:'#8e5bd6',T2:'#8b5a2b',F1:'#888',F2:'#888',F4:'#888',TF1:'#888',TF2:'#888'};
const COL = { rail: '#E3262E', sea: '#14B8A6' };

// stations
const S = D.stations.map(([line, name, mode, approx, x, y, daily, hrs]) => {
  const m = [0, 0, 0], n = [0, 0, 0];
  daily.forEach((v, i) => { if (v > 0) { m[dtype[i]] += v; n[dtype[i]]++; } });
  return { line, name, mode, approx, x, y, daily, hrs, year: daily.reduce((a, b) => a + b, 0), norm: m.map((v, k) => n[k] ? v / n[k] : 0) };
});
const label = s => s.mode === 'sea' ? `${s.name} iskelesi` : `${s.line} ${s.name}`;

// svg layers
const svg = $('svg'), W = 2000, H = 1500;
const gD = el('g', {}, svg), gL = el('g', {}, svg), gS = el('g', {}, svg), gT = el('g', {}, svg);
const dPaths = {};
const dCen = {};
D.districts.forEach(([name, d, c]) => { dCen[name] = c; dPaths[name] = el('path', { d, class: 'dist' }, gD); el('title', {}, dPaths[name]).textContent = name; });
D.lines.forEach(([name, d]) => el('path', { d, class: 'line', stroke: LC[name] || '#999' }, gL));
const circles = S.map((s, i) => { const c = el('circle', { cx: s.x, cy: s.y, r: 2, class: 'stn' }, gS); c.addEventListener('click', e => { e.stopPropagation(); select(i); }); return c; });

// view (viewBox) with pan & zoom
const home = (() => { const [x0, y0, x1, y1] = D.bbox, p = 30; return [x0 - p, y0 - p, x1 - x0 + 2 * p, y1 - y0 + 2 * p]; })();
let vb = home.slice();
const px = () => vb[2] / svg.clientWidth; // svg units per screen px (meet)
function fit() { // keep aspect of the element so 'meet' does not letterbox
  const r = svg.clientWidth / svg.clientHeight, cx = vb[0] + vb[2] / 2, cy = vb[1] + vb[3] / 2;
  let w = vb[2], h = vb[3]; if (w / h > r) h = w / r; else w = h * r;
  vb = [cx - w / 2, cy - h / 2, w, h];
}
function setVB() { fit(); svg.setAttribute('viewBox', vb.join(' ')); redraw(false); }
function zoomAt(f, sx = svg.clientWidth / 2, sy = svg.clientHeight / 2) {
  const w = Math.min(Math.max(vb[2] * f, 60), W), h = vb[3] * w / vb[2];
  const ux = vb[0] + sx / svg.clientWidth * vb[2], uy = vb[1] + sy / svg.clientHeight * vb[3];
  vb = [ux - (ux - vb[0]) * w / vb[2], uy - (uy - vb[1]) * h / vb[3], w, h]; setVB();
}
svg.addEventListener('wheel', e => { if (!(e.ctrlKey || e.metaKey)) { hint(); return; } e.preventDefault(); const r = svg.getBoundingClientRect(); zoomAt(e.deltaY > 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
const pts = new Map(); let pinch = 0, hintT;
let hinted = 0; function hint() { if (hinted++ > 0) return; const h = $('zhint'); h.classList.add('show'); clearTimeout(hintT); hintT = setTimeout(() => h.classList.remove('show'), 1400); }
svg.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); svg.setPointerCapture(e.pointerId); svg.classList.add('drag'); });
svg.addEventListener('pointermove', e => {
  if (!pts.has(e.pointerId)) return;
  const [ox, oy] = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 1 && e.pointerType !== 'touch') { vb[0] -= (e.clientX - ox) * px(); vb[1] -= (e.clientY - oy) * px(); setVB(); }
  else if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) { const r = svg.getBoundingClientRect(); zoomAt(pinch / d, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); } pinch = d; }
});
const up = e => { pts.delete(e.pointerId); pinch = 0; if (!pts.size) svg.classList.remove('drag'); };
svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
$('zin').onclick = () => zoomAt(1 / 1.5); $('zout').onclick = () => zoomAt(1.5); $('zreset').onclick = () => { vb = home.slice(); setVB(); };
new ResizeObserver(setVB).observe(svg);

// colour scales
const div = r => { // ratio -> blue / grey / orange
  const t = Math.max(-1, Math.min(1, Math.log2(r || 1e-9) / 1.5));
  const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  const c = t < 0 ? mix([203, 213, 225], [37, 99, 235], -t) : mix([203, 213, 225], [234, 88, 12], t);
  return `rgb(${c})`;
};
const xr = r => r >= 1 ? nf(r, r < 10 ? 1 : 0) + ' kat' : '%' + nf(r * 100, 0);

// state
let st = { name: 'year' }, vals = [], cols = [], labels = [], vmax = 1, sel = -1, hour = 8, dt = 0, day = 278;
const legend = $('legend');
const modeLegend = t => `<h4>${t}</h4><div class="row"><span class="dot" style="background:${COL.rail}"></span>Raylı sistem durağı</div><div class="row"><span class="dot" style="background:${COL.sea}"></span>Vapur iskelesi</div>`;
const divLegend = (t, lo, hi) => `<h4>${t}</h4><div class="grad"></div><div class="gl"><span>${lo}</span><span>aynı</span><span>${hi}</span></div><div class="row" style="margin-top:.3rem">Daire büyüklüğü: geçiş sayısı</div>`;
function ratioState(num, den, minDen) { vals = num; cols = S.map((s, i) => den[i] >= minDen && num[i] > 0 ? div(num[i] / den[i]) : '#e5e7eb'); }
const STATES = {
  year() { vals = S.map(s => s.year); cols = S.map(s => COL[s.mode]); labels = []; legend.innerHTML = modeLegend('2023 toplam geçiş'); },
  top() { STATES.year(); const by = {}; S.forEach((s, i) => { const k = s.mode + s.name; (by[k] = by[k] || []).push(i); });
    labels = Object.values(by).map(g => ({ i: g.reduce((a, b) => S[a].year > S[b].year ? a : b), v: g.reduce((t, k) => t + S[k].year, 0), n: g.length }))
      .sort((a, b) => b.v - a.v).slice(0, 8).map(o => ({ i: o.i, t: `${S[o.i].name}${S[o.i].mode === 'sea' ? ' iskelesi' : ''} ${nf(o.v / 1e6, 1)} mn` }));
    legend.innerHTML = modeLegend('En yoğun duraklar (aynı addaki hatlar birlikte)'); },
  hour() { vals = S.map(s => s.hrs[dt][hour]); cols = S.map(s => COL[s.mode]); labels = S.map((s, i) => i).sort((a, b) => vals[b] - vals[a]).slice(0, 5);
    legend.innerHTML = modeLegend(`${['Hafta içi', 'Hafta sonu', 'Resmî tatil'][dt]} ${String(hour).padStart(2, '0')}.00, ortalama geçiş`); },
  holiday() { ratioState(S.map(s => s.norm[2]), S.map(s => s.norm[0]), 1000); labels = pick(['Büyükada', 'Bostancı', 'Eminönü', 'Turgut Özal', 'İTÜ Ayazağa', 'İstoç'], [['Deniz', 'Büyükada'], ['Deniz', 'Bostancı'], ['Deniz', 'Eminönü'], ['M3', 'Turgut Özal'], ['M2', 'İTÜ Ayazağa'], ['M3', 'İstoç']]);
    legend.innerHTML = divLegend('Resmî tatil ortalaması, hafta içine göre', 'daha sakin', 'daha yoğun'); },
  feb() { const w = (a, b) => S.map(s => s.daily.slice(a, b + 1).reduce((x, y) => x + y, 0)); ratioState(w(36, 40), w(29, 33), 5000);
    labels = pick(0, [['Deniz', 'Kadıköy (Çayırbaşı)'], ['Deniz', 'Beşiktaş (Barbaros)'], ['Deniz', 'Eminönü'], ['Marmaray', 'Yenikapı']]); legend.innerHTML = divLegend('6–10 Şubat, bir önceki haftaya göre', 'azaldı', 'arttı'); },
  season() { const m = (mon) => S.map(s => { let t = 0, n = 0; s.daily.forEach((v, i) => { if (days[i].getUTCMonth() === mon && dtype[i] === 0 && v > 0) { t += v; n++; } }); return n ? t / n : 0; });
    ratioState(m(6), m(9), 1000); labels = pick(0, [['M1', 'Davutpaşa - YTÜ'], ['M7', 'Yıldız'], ['M6', 'Rumeli Hisarüstü'], ['Deniz', 'Bostancı'], ['Deniz', 'Büyükada']]);
    legend.innerHTML = divLegend('Temmuz hafta içi, Ekim\'e göre', 'daha sakin', 'daha yoğun'); },
  district() { STATES.year(); labels = []; legend.innerHTML = `<h4>İlçede başlayan raylı + deniz yolculuğu</h4><div class="grad" style="background:linear-gradient(90deg,#fde7c8,#c2410c)"></div><div class="gl"><span>az</span><span>215 milyon</span></div><div class="row">Gri: ilk 20'de değil</div>`; },
  day() { const v = S.map(s => s.daily[day]); ratioState(v, S.map(s => s.norm[dtype[day]]), 500);
    const rank = S.map((s, i) => i).filter(i => S[i].norm[dtype[day]] >= 3000 && v[i] > 0).sort((a, b) => v[b] / S[b].norm[dtype[day]] - v[a] / S[a].norm[dtype[day]]);
    labels = rank.slice(0, 5);
    $('top10').innerHTML = '<li>Normaline göre en yoğun:</li>' + rank.slice(0, 6).map(i => `<li><b>${label(S[i])}</b> ${xr(v[i] / S[i].norm[dtype[day]])}</li>`).join('');
    $('day-lbl').textContent = dayName(day); tlMark();
    legend.innerHTML = divLegend('O günkü geçiş, durağın normaline göre', 'sakin', 'yoğun'); },
};
function pick(_, keys) { return keys.map(([l, n]) => S.findIndex(s => s.line === l && s.name === n)).filter(i => i >= 0); }

function redraw(anim = true) {
  const k = px(), rmax = (window.innerWidth < 900 ? 11 : 15) * k;
  circles.forEach((c, i) => { const r = vals[i] > 0 ? Math.max(Math.sqrt(vals[i] / vmax) * rmax, 1.3 * k) : 1.3 * k; c.setAttribute('r', r); c.setAttribute('fill', cols[i]); });
  gT.textContent = '';
  labels.forEach(o => { const i = o.i ?? o, s = S[i], t = el('text', { x: s.x + 6 * k, y: s.y - 6 * k, class: 'lbl' }, gT); t.style.fontSize = 12 * k + 'px'; t.style.strokeWidth = 3.5 * k + 'px'; t.textContent = o.t || label(s); });
  if (st.name === 'district') {
    const m = Math.max(...Object.values(D.dist).map(([a, b]) => a + b));
    for (const n in dPaths) { const v = D.dist[n]; dPaths[n].style.fill = v ? `color-mix(in srgb, #c2410c ${Math.round(10 + 90 * (v[0] + v[1]) / m)}%, #fde7c8)` : '#e7e5df'; }
    gS.style.opacity = .12; gL.style.opacity = .3;
    Object.entries(D.dist).sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1]).slice(0, 6).forEach(([n, v]) => {
      const [x, y] = dCen[n], t = el('text', { x, y, class: 'lbl', 'text-anchor': 'middle' }, gT); t.style.fontSize = 12 * k + 'px'; t.style.strokeWidth = 3.5 * k + 'px'; t.textContent = `${n} ${nf((v[0] + v[1]) / 1e6, 1)} mn`; });
  } else { for (const n in dPaths) dPaths[n].style.fill = ''; gS.style.opacity = 1; gL.style.opacity = 1; }
}
const FOCUS = { top: [1095, 795, 210], feb: [1105, 815, 260] };
function setState(name) {
  if (name !== st.name && !pts.size) { const f = FOCUS[name]; vb = f ? [f[0] - f[2] / 2, f[1] - f[2] / 2, f[2], f[2]] : home.slice(); fit(); svg.setAttribute('viewBox', vb.join(' ')); }
  st.name = name; STATES[name]();
  vmax = name === 'hour' ? Math.max(...S.map(s => Math.max(...s.hrs[0], ...s.hrs[1], ...s.hrs[2]))) : name === 'year' || name === 'top' || name === 'district' ? Math.max(...S.map(s => s.year)) : Math.max(...vals);
  $('ctrl-hour').classList.toggle('show', name === 'hour'); $('ctrl-day').classList.toggle('show', name === 'day');
  redraw(); if (sel >= 0) select(sel);
}

// hour controls
$('hour').oninput = e => { hour = +e.target.value; $('hour-lbl').textContent = String(hour).padStart(2, '0') + '.00'; setState('hour'); };
document.querySelectorAll('[data-dt]').forEach(b => b.onclick = () => { dt = +b.dataset.dt; document.querySelectorAll('[data-dt]').forEach(x => x.classList.toggle('on', x === b)); setState('hour'); });
let hTimer; $('hour-play').onclick = () => { if (hTimer) { clearInterval(hTimer); hTimer = 0; $('hour-play').textContent = '▶ Oynat'; return; } $('hour-play').textContent = '❚❚ Durdur';
  hTimer = setInterval(() => { const h = ($('hour').valueAsNumber + 1) % 24; $('hour').value = h; $('hour').oninput({ target: $('hour') }); if (h === 23) $('hour-play').click(); }, 600); };

// day timeline
const tl = $('tl'), tot = D.dayTotals, tmax = Math.max(...tot);
days.forEach((d, i) => el('rect', { x: i * 2, y: 56 - tot[i] / tmax * 50, width: 1.6, height: tot[i] / tmax * 50, fill: dtype[i] === 2 ? '#8e5bd6' : dtype[i] === 1 ? '#9aa3ad' : '#3d444d' }, tl));
MON.forEach((m, i) => { const x = days.findIndex(d => d.getUTCMonth() === i) * 2; el('line', { x1: x, x2: x, y1: 0, y2: 56, stroke: '#dde1db', 'stroke-width': .6 }, tl); });
const mark = el('rect', { y: 0, width: 3, height: 56, fill: '#ffb21a' }, tl);
function tlMark() { mark.setAttribute('x', day * 2 - .7); }
const pickDay = e => { const r = tl.getBoundingClientRect(); day = Math.max(0, Math.min(364, Math.floor((e.clientX - r.left) / r.width * 365))); setState('day'); };
tl.addEventListener('pointerdown', e => { pickDay(e); tl.setPointerCapture(e.pointerId); tl.onpointermove = pickDay; });
tl.addEventListener('pointerup', () => tl.onpointermove = null);
$('day-prev').onclick = () => { day = (day + 364) % 365; setState('day'); };
$('day-next').onclick = () => { day = (day + 1) % 365; setState('day'); };
let dTimer; $('day-play').onclick = () => { if (dTimer) { clearInterval(dTimer); dTimer = 0; $('day-play').textContent = '▶ Oynat'; return; } $('day-play').textContent = '❚❚ Durdur'; dTimer = setInterval(() => $('day-next').click(), 350); };

// station detail
const info = $('info');
function select(i) {
  sel = i; circles.forEach((c, j) => c.classList.toggle('sel', j === i)); if (i < 0) { info.classList.remove('show'); return; }
  const s = S[i], w = 260, h = 60, m = Math.max(...s.daily) || 1;
  const spark = s.daily.map((v, k) => `${k ? 'L' : 'M'}${(k / 364 * w).toFixed(1)},${(h - v / m * (h - 4)).toFixed(1)}`).join('');
  const hm = Math.max(...s.hrs[0], ...s.hrs[1], 1), bars = s.hrs[0].map((v, k) => `<rect x="${k * 10.8}" y="${44 - v / hm * 40}" width="8.5" height="${v / hm * 40}" fill="${COL[s.mode]}"/>`).join('');
  const cur = st.name === 'day' ? `${dayName(day)}: <b>${nf(s.daily[day])}</b> geçiş` : st.name === 'hour' ? `${String(hour).padStart(2, '0')}.00 ortalaması: <b>${nf(s.hrs[dt][hour])}</b>` : `2023 toplamı: <b>${big(s.year)}</b>`;
  const dx = st.name === 'day' ? day / 364 * w : -9;
  info.innerHTML = `<button class="x" aria-label="Kapat">×</button><h4>${label(s)}</h4><div class="sub">${s.mode === 'sea' ? 'Vapur' : 'Raylı sistem'}${s.approx ? ' · konum yaklaşık' : ''}</div><div class="v">${cur}</div>
   <div class="tag">365 gün</div><svg viewBox="0 0 ${w} ${h}"><path d="${spark}" fill="none" stroke="${COL[s.mode]}" stroke-width="1.2"/><line x1="${dx}" x2="${dx}" y1="0" y2="${h}" stroke="#ffb21a" stroke-width="2"/></svg>
   <div class="tag">Hafta içi saat saat (00–23)</div><svg viewBox="0 0 260 46">${bars}</svg>`;
  info.querySelector('.x').onclick = () => select(-1); info.classList.add('show');
}
svg.addEventListener('click', () => { if (!svg.classList.contains('moved')) select(-1); });

// scroll chapters
const steps = [...document.querySelectorAll('.step')];
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { steps.forEach(s => s.classList.toggle('on', s === e.target)); setState(e.target.dataset.state); } }), { rootMargin: window.innerWidth < 900 ? '-62% 0px -10% 0px' : '-45% 0px -45% 0px' });
steps.forEach(s => io.observe(s));
setVB(); setState('year');
})();
