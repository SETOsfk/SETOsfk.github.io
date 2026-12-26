// Transit (one year per data file) on a full-screen map. One SVG; each chapter sets a state. No libraries.
(() => {
const D = window.MAP, NS = 'http://www.w3.org/2000/svg';
const $ = id => document.getElementById(id);
const el = (t, a = {}, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
const nf = (v, d = 0) => v.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
const big = v => v >= 1e6 ? nf(v / 1e6, 1) + ' milyon' : v >= 1e4 ? nf(v / 1e3, 0) + ' bin' : nf(Math.round(v));
const P = (lon, lat) => [(lon - 27.95) * Math.cos(41.05 * Math.PI / 180) * 1400, (41.6 - lat) * 1400];
const MON = ['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
const WD = ['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'];
const C = D.city || {};
{ const cs = document.getElementById('city'); cs.value = C.id ?? 'istanbul2023'; cs.onchange = () => { location.search = cs.value ? '?city=' + cs.value : ''; }; }
if (C.hero) { // another city: swap the Istanbul texts for this city's
  const h = C.hero, q = s => document.querySelector(s);
  q('.kicker').textContent = h.kicker; q('.sign h1').textContent = h.h1; q('.lede').textContent = h.lede;
  q('.board').innerHTML = h.board.map(([a, b, c]) => `<div role="listitem"><span class="b-lbl">${a}</span><span class="b-val">${b}</span><span class="b-note">${c}</span></div>`).join('');
  q('.steps').innerHTML = C.steps; q('.method').innerHTML = C.method; q('.crumb').textContent = '/ Projeler / ' + C.crumb;
  q('.attr').textContent = C.attr; document.title = h.kicker + ' · Sertan Şafak';
  if (C.noHolHours) q('[data-dt="2"]').remove();
}
const HOL = C.hol || {'01-01':'Yılbaşı','04-21':'Ramazan Bayramı','04-22':'Ramazan Bayramı','04-23':'Ramazan Bayramı, 23 Nisan','05-01':'Emek ve Dayanışma Günü','05-19':'19 Mayıs','06-28':'Kurban Bayramı','06-29':'Kurban Bayramı','06-30':'Kurban Bayramı','07-01':'Kurban Bayramı','07-15':'15 Temmuz','08-30':'Zafer Bayramı','10-29':'Cumhuriyet Bayramı'};
const Y = D.year || 2023, ND = D.dayTotals.length, YT = Y + "'" + ['de','de','de','te','te','te','da','de','de','da'][Y % 10]; // ponytail: one year per data file
const days = Array.from({ length: ND }, (_, i) => new Date(Date.UTC(Y, 0, 1 + i)));
const key = d => String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0');
const dtype = days.map(d => HOL[key(d)] ? 2 : (d.getUTCDay() % 6 === 0 ? 1 : 0));
const dayName = i => { const d = days[i], h = HOL[key(d)]; return `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${WD[d.getUTCDay()]}` + (h ? ` · ${h}` : ''); };
const LC = C.colors || {M1:'#e2231a',M2:'#00a650',M3:'#00a3e0',M4:'#e4007c',M5:'#7b2d8e',M6:'#b8935a',M7:'#f49ac1',M8:'#1d71b8',M9:'#f2c500',M11:'#a77bca',Marmaray:'#5b8fc9',T1:'#1d4fa3',T2:'#8b5a2b',T3:'#8b5a2b',T4:'#f08a24',T5:'#8e5bd6',SK:'#7a8a3a',F1:'#6b7280',F2:'#6b7280',F3:'#6b7280',F4:'#6b7280',TF1:'#6b7280',TF2:'#6b7280'};
const COL = { rail: '#E3262E', sea: '#14B8A6' };

// data stations (with yearly counts)
const S = D.stations.map(([line, name, mode, approx, x, y, daily, hrs, mon]) => {
  const m = [0, 0, 0], n = [0, 0, 0];
  daily.forEach((v, i) => { if (v > 0) { m[dtype[i]] += v; n[dtype[i]]++; } });
  return { line, name, mode, approx, x, y, daily, hrs, mon, year: (mon || daily).reduce((a, b) => a + b, 0), norm: m.map((v, k) => n[k] ? v / n[k] : 0) };
});
// data stations take the official point's position
D.off.forEach(o => { if (o[4] >= 0 && !S[o[4]].moved) { S[o[4]].x = o[2]; S[o[4]].y = o[3]; S[o[4]].moved = 1; } });
const LM = !!C.lineMode, UW = LM ? 'biniş' : 'geçiş', SZ = LM ? 'Çizgi kalınlığı: biniş sayısı' : 'Daire büyüklüğü: geçiş sayısı';
const label = s => LM ? s.name : s.mode === 'sea' ? `${s.name} iskelesi` : C.colors ? s.name + (s.line ? ` (${s.line})` : '') : `${s.line} ${s.name}`;
const onLine = (code, c) => code === c || String(code).split(',').includes(c);

// layers
const svg = $('svg'), W = 2200;
const g = n => el('g', { id: n }, svg);
const gD = g('d'), gDL = g('dl'), gW = g('w'), gF = g('f'), gR = g('r'), gH = g('h'), gO = g('o'), gN = g('n'), gT = g('t');
const gX = el('g', { id: 'x' }); svg.insertBefore(gX, gH);
if (!D.districts.length) svg.style.background = '#f4f2eb'; // ponytail: no boundary file = no coastline; plain land background
const dPaths = {}, dCen = {};
D.districts.forEach(([name, d, c]) => { dCen[name] = c; dPaths[name] = el('path', { d, class: 'dist' }, gD); });
const dLbls = D.districts.map(([name, , c]) => { const t = el('text', { x: c[0], y: c[1], class: 'dlbl' }, gDL); t.textContent = name; return t; });
const wLbls = (C.water || [['KARADENİZ', 29.15, 41.33, 0], ['MARMARA DENİZİ', 28.93, 40.86, 0], ['İSTANBUL BOĞAZI', 29.072, 41.135, -62], ['HALİÇ', 28.952, 41.04, -35]].map(([t, lon, lat, r]) => [t, ...P(lon, lat), r]))
  .map(([t, x, y, r]) => { const e = el('text', { x, y, class: 'wlbl', 'data-r': r }, gW); e.textContent = t; return e; });
const ferryEls = D.ferries.map(([name, type, d], fi) => { const p = el('path', { d, class: 'ferry' + (type === 'Özel Motor' ? ' priv' : type === 'Arabalı Vapur' ? ' car' : '') }, gF); el('title', {}, p).textContent = `${name} (${type})`; p.addEventListener('click', e => { e.stopPropagation(); pickLine('s' + fi); }); return p; });
const busEls = (D.bus || []).map(b => el('path', { d: b[2] || b, class: 'bus' }, gR)); // faint context; live layer highlights one
D.lines.filter(l => l[1]).forEach(([c, , d]) => el('path', { d, class: 'rl con' }, gR));
const IDX = {}; S.forEach((s, i) => IDX[s.line] = i);
const railEls = D.lines.filter(l => !l[1]).sort((a, b) => LM ? (S[IDX[b[0]]]?.year || 0) - (S[IDX[a[0]]]?.year || 0) : 0).map(([c, , d]) => { const p = el('path', { d, class: 'rl', stroke: LC[c] || '#888' }, gR); p.dataset.c = c; p.addEventListener('click', e => { e.stopPropagation(); pickLine('r' + c); if (LM && IDX[c] >= 0) select(IDX[c]); }); return p; });
const halos = S.map((s, i) => { const c = el('circle', { cx: s.x, cy: s.y, r: 0, class: 'halo' }, gH); c.addEventListener('click', e => { e.stopPropagation(); select(i); }); return c; });
const offDots = D.off.map(o => { const [c, name, x, y, idx, con] = o, e = el('circle', { cx: x, cy: y, r: 2, class: 'sd' + (con ? ' con' : idx < 0 ? ' nod' : ''), stroke: LC[c] || LC[String(c).split(',')[0]] || '#888' }, gO);
  e.addEventListener('click', ev => { ev.stopPropagation(); idx >= 0 ? select(idx) : LM && IDX[c] >= 0 ? select(IDX[c]) : showOff(o); }); return e; });
const pierDots = D.piers.map(([name, x, y]) => el('rect', { x, y, width: 1, height: 1, class: 'pier' }, gO));

// line picker: focus one rail or ferry line, fade the rest
const LN = C.names || {M1:'Yenikapı – Havalimanı / Kirazlı',M2:'Yenikapı – Hacıosman',M3:'Bakırköy – Kayaşehir',M4:'Kadıköy – Sabiha Gökçen',M5:'Üsküdar – Samandıra',M6:'Levent – Boğaziçi Üniversitesi',M7:'Kabataş – Mahmutbey',M8:'Bostancı – Parseller',M9:'Ataköy – Olimpiyat',M11:'Gayrettepe – İstanbul Havalimanı',Marmaray:'Halkalı – Gebze',T1:'Kabataş – Bağcılar',T2:'Taksim – Tünel',T3:'Kadıköy – Moda',T4:'Topkapı – Mescid-i Selam',T5:'Eminönü – Alibeyköy',F1:'Taksim – Kabataş',F2:'Karaköy – Tünel',F3:'Vadi İstanbul – Seyrantepe',F4:'Boğaziçi Ü. – Hisarüstü',TF1:'Maçka – Taşkışla',TF2:'Eyüp – Piyer Loti',SK:'Sirkeci – Kazlıçeşme'};
const ord = c => { const m = c.match(/^([A-Z]+)(\d*)$/); return (['M', 'Marmaray', 'T', 'F', 'TF', 'SK'].indexOf(m ? m[1] : c) + 10) * 100 + (m && m[2] ? +m[2] : 0); };
const railCodes = [...new Set(railEls.map(p => p.dataset.c))].filter(c => LN[c] && (LM ? IDX[c] >= 0 : D.off.some(o => onLine(o[0], c) && !o[5]))).sort((a, b) => LM ? S[IDX[b]].year - S[IDX[a]].year : ord(a) - ord(b));
const lsel = $('lsel');
lsel.innerHTML = '<option value="">Tüm ağ</option><optgroup label="' + (LM ? (C.pickLbl || 'Hatlar') : 'Raylı sistem') + '">' + railCodes.map(c => `<option value="r${c}">${LM ? S[IDX[c]].name : c} · ${LN[c]}</option>`).join('') + '</optgroup>' + (D.ferries.length ? '<optgroup label="Vapur hatları (İBB)">' : '') +
  D.ferries.map((f, i) => [f, i]).sort((a, b) => a[0][0].localeCompare(b[0][0], 'tr')).map(([f, i]) => `<option value="s${i}">${f[0]}${f[1] === 'Şehir Hatları' ? '' : ' (' + f[1] + ')'}</option>`).join('') + (D.ferries.length ? '</optgroup>' : '') + (C.live ? '<optgroup label="Diğer sistemler"><option value="Xotobus">Tüm ESHOT ve İzulaş otobüsleri</option><option value="Xizdeniz">İzdeniz vapurları</option></optgroup>' : '') + (D.bus && Array.isArray(D.bus[0]) ? `<optgroup label="${C.live ? 'ESHOT hatları' : 'Hatlar'} (numara · güzergâh)">` + D.bus.map((b, i) => `<option value="b${i}">${b[0]} · ${b[1]}</option>`).join('') + '</optgroup>' : '');
const fPts = D.ferries.map(f => (f[2].match(/-?[\d.]+/g) || []).map(Number).reduce((a, v, i) => (i % 2 ? a[a.length - 1].push(v) : a.push([v]), a), []));
let ln = '', lnSet = null, lnOff = null;
function pickLine(v) {
  if (D.bus && Array.isArray(D.bus[0])) { busEls.forEach(p => p.classList.remove('all'));
    if (v[0] === 'b') { pickLine(''); lsel.value = v; pickLive(+v.slice(1)); return; }
    if (liveN >= 0) pickLive(-1);
    if (v[0] === 'X') { pickLine(''); lsel.value = v; const i = IDX[v.slice(1)];
      if (v === 'Xotobus') busEls.forEach(p => p.classList.add('all'));
      $('lnote').innerHTML = `<b>${S[i].name}</b><br>${YT} ${big(S[i].year)} biniş` + (v === 'Xotobus' ? ` · ${D.bus.length} ESHOT hattı. Hat bazında yolcu sayısı yayımlanmıyor.` : ` · ${D.piers.length} iskele`); $('lnote').style.display = '';
      select(i); return; } }
  ln = v === ln ? '' : v; lsel.value = ln; lnSet = lnOff = null; let pts = [], note = '';
  railEls.forEach(p => p.classList.toggle('dim', !!ln && 'r' + p.dataset.c !== ln));
  railEls.forEach(p => { const on = 'r' + p.dataset.c === ln; p.classList.toggle('hi', on); if (on) gR.appendChild(p); });
  ferryEls.forEach((p, i) => { p.classList.toggle('dim', !!ln && 's' + i !== ln); p.classList.toggle('hi', 's' + i === ln); });
  if (ln[0] === 'r') {
    const c = ln.slice(1); lnSet = new Set(S.map((s, i) => onLine(s.line, c) ? i : -1).filter(i => i >= 0)); lnOff = new Set(D.off.map((o, i) => onLine(o[0], c) ? i : -1).filter(i => i >= 0));
    pts = [...lnOff].map(i => [D.off[i][2], D.off[i][3]]); const nod = [...lnOff].filter(i => D.off[i][4] < 0 && !D.off[i][5]).length;
    if (!pts.length) pts = railEls.filter(p => p.dataset.c === c).flatMap(p => (p.getAttribute('d').match(/-?[\d.]+/g) || []).map(Number).reduce((a, v, i) => (i % 2 ? a[a.length - 1].push(v) : a.push([v]), a), []));
    if (LM) note = `<b>${S[IDX[c]].name}</b> ${LN[c]}<br>${YT} ${big(S[IDX[c]].year)} biniş` + (lnOff.size ? ` · ${lnOff.size} durak` : '');
    else note = `<b>${c}</b> ${LN[c]}<br>${[...lnOff].filter(i => !D.off[i][5]).length} durak · ${YT} ${big([...lnSet].reduce((t, i) => t + S[i].year, 0))} geçiş` + (nod ? ` · ${nod} durağın verisi yok` : '');
  } else if (ln[0] === 's') {
    const fp = fPts[+ln.slice(1)], near = (x, y) => fp.some(([a, b]) => Math.hypot(a - x, b - y) < 4);
    lnSet = new Set(S.map((s, i) => s.mode === 'sea' && near(s.x, s.y) ? i : -1).filter(i => i >= 0)); lnOff = new Set();
    pts = fp; const f = D.ferries[+ln.slice(1)];
    note = `<b>${f[0]}</b><br>${f[1]} · güzergâhtaki iskelelerin ${Y} toplamı ${big([...lnSet].reduce((t, i) => t + S[i].year, 0))} geçiş`;
  }
  offDots.forEach((e, i) => e.classList.toggle('dim', !!ln && !lnOff.has(i)));
  pierDots.forEach((e, i) => e.classList.toggle('dim', !!ln && !(ln[0] === 's' && fPts[+ln.slice(1)].some(([a, b]) => Math.hypot(a - D.piers[i][1], b - D.piers[i][2]) < 4))));
  halos.forEach((e, i) => e.classList.toggle('dim', !!ln && !lnSet.has(i)));
  $('legend').classList.toggle('lnon', !!ln); $('lnote').innerHTML = note; $('lnote').style.display = ln ? '' : 'none';
  if (pts.length) { const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, pad = Math.max(w, h) * .12 + 6;
    frame([x0 - pad, y0 - pad, w + 2 * pad, h + 2 * pad]); svg.setAttribute('viewBox', vb.join(' ')); }
  redraw();
}
lsel.onchange = () => pickLine(lsel.value);
if (lsel.options.length < 2) lsel.parentElement.style.display = 'none';

// live buses (İzmir open API, positions per line, refreshed every 15 s)
let liveN = -1, liveT = 0, liveAt = '';
const gV = g('v');
function liveDraw(list) {
  gV.textContent = ''; const [lon0, lat0, K] = C.proj, cs = Math.cos(lat0 * Math.PI / 180), k = px();
  const ok = list.filter(b => +String(b.KoorX).replace(',', '.') > 30);
  ok.forEach(b => { const lat = +String(b.KoorX).replace(',', '.'), lon = +String(b.KoorY).replace(',', '.');
    const c = el('circle', { cx: (lon - lon0) * cs * K, cy: (lat0 - lat) * K, r: 5 * k, class: 'bus-live' + (b.Yon ? ' y1' : '') }, gV); el('title', {}, c).textContent = `Otobüs ${b.OtobusId}`; });
  return ok.length;
}
async function liveFetch() {
  if (liveN < 0) return; const b = D.bus[liveN];
  try { const j = await (await fetch(`https://openapi.izmir.bel.tr/api/iztek/hatotobuskonumlari/${encodeURIComponent(b[0])}`)).json();
    const n = liveDraw(j.HatOtobusKonumlari || []); liveAt = new Date().toLocaleTimeString('tr-TR');
    $('lvnote').innerHTML = `<b>${b[0]}</b> ${b[1]}<br>${C.busInfo && C.busInfo[b[0]] ? C.busInfo[b[0]] + '<br>' : ''}<span class="livedot"></span>${n ? `Şu an yolda ${n} otobüs` : 'Şu an bu hatta konumu gelen otobüs yok'} · ${liveAt}`;
  } catch (e) { $('lvnote').textContent = 'Canlı veriye şu an ulaşılamıyor.'; }
}
function pickLive(n) {
  liveN = n; clearInterval(liveT); gV.textContent = ''; if (n >= 0) lsel.value = 'b' + n;
  busEls.forEach((p, i) => p.classList.toggle('on', i === n)); $('lvnote').style.display = n < 0 ? 'none' : '';
  if (n < 0) return; gR.appendChild(busEls[n]);
  const pts = (D.bus[n][2].match(/-?[\d.]+/g) || []).map(Number), xs = pts.filter((v, i) => !(i % 2)), ys = pts.filter((v, i) => i % 2);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, pad = Math.max(w, h) * .12 + 4;
  frame([x0 - pad, y0 - pad, w + 2 * pad, h + 2 * pad]); svg.setAttribute('viewBox', vb.join(' ')); redraw();
  if (!C.live) { $('lvnote').innerHTML = `<b>${D.bus[n][0]}</b> ${D.bus[n][1]}<br>${(C.busInfo || {})[D.bus[n][0]] || ''}`; return; }
  $('lvnote').innerHTML = `<b>${D.bus[n][0]}</b> ${D.bus[n][1]}<br>Konumlar yükleniyor…`; liveFetch(); liveT = setInterval(liveFetch, 15000);
}
if (D.bus && Array.isArray(D.bus[0])) {
  const nt = document.createElement('div'); nt.id = 'lvnote'; nt.className = 'lnote'; nt.style.display = 'none'; $('legend').appendChild(nt);
}

// view
const box = (() => { const [x0, y0, x1, y1] = D.bbox, p = 25; return [x0 - p, y0 - p, x1 - x0 + 2 * p, y1 - y0 + 2 * p]; })();
let vb = box.slice();
const px = () => vb[2] / svg.clientWidth;
function fit() { const r = svg.clientWidth / svg.clientHeight, cx = vb[0] + vb[2] / 2, cy = vb[1] + vb[3] / 2; let w = vb[2], h = vb[3]; if (w / h > r) h = w / r; else w = h * r; vb = [cx - w / 2, cy - h / 2, w, h]; }
// fit a map rectangle into the part of the screen the text card leaves free
function frame([x, y, w, h]) {
  const W0 = svg.clientWidth, H0 = svg.clientHeight, mob = window.innerWidth <= 900;
  const lg = $('legend'), t = mob && lg.offsetParent ? lg.offsetTop + lg.offsetHeight + 8 : 0;
  const l = mob ? 0 : 410, b = mob ? H0 * .42 : 0, SW = W0 - l, SH = H0 - b - t, k = Math.max(w / SW, h / SH);
  vb = [x + w / 2 - (l + SW / 2) * k, y + h / 2 - (t + SH / 2) * k, W0 * k, H0 * k];
}
function home() { frame(box); }
function setVB() { svg.setAttribute('viewBox', vb.join(' ')); redraw(); }
function zoomAt(f, sx = svg.clientWidth / 2, sy = svg.clientHeight / 2) {
  const w = Math.min(Math.max(vb[2] * f, 25), W), h = vb[3] * w / vb[2];
  const ux = vb[0] + sx / svg.clientWidth * vb[2], uy = vb[1] + sy / svg.clientHeight * vb[3];
  vb = [ux - (ux - vb[0]) * w / vb[2], uy - (uy - vb[1]) * h / vb[3], w, h]; setVB();
}
const pts = new Map(); let pinch = 0, hinted = 0, hintT, moved = 0;
function hint() { if (hinted++) return; const h = $('zhint'); h.classList.add('show'); clearTimeout(hintT); hintT = setTimeout(() => h.classList.remove('show'), 1600); }
svg.addEventListener('wheel', e => { if (!(e.ctrlKey || e.metaKey)) { hint(); return; } e.preventDefault(); const r = svg.getBoundingClientRect(); zoomAt(e.deltaY > 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
svg.addEventListener('dblclick', e => { const r = svg.getBoundingClientRect(); zoomAt(1 / 1.8, e.clientX - r.left, e.clientY - r.top); });
svg.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; if (e.pointerType !== 'touch' || pts.size > 1) { svg.setPointerCapture(e.pointerId); svg.classList.add('drag'); } });
svg.addEventListener('pointermove', e => {
  if (!pts.has(e.pointerId)) return;
  const [ox, oy] = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (pts.size === 1 && e.pointerType !== 'touch') { vb[0] -= (e.clientX - ox) * px(); vb[1] -= (e.clientY - oy) * px(); moved += Math.abs(e.clientX - ox) + Math.abs(e.clientY - oy); setVB(); }
  else if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) { const r = svg.getBoundingClientRect(); zoomAt(pinch / d, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); } pinch = d; moved = 99; }
});
const up = e => { pts.delete(e.pointerId); pinch = 0; if (!pts.size) svg.classList.remove('drag'); };
svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
svg.addEventListener('click', () => { if (moved < 4) select(-1); });
$('zin').onclick = () => zoomAt(1 / 1.6); $('zout').onclick = () => zoomAt(1.6); $('zreset').onclick = () => { if (ln) pickLine(ln); home(); setVB(); };
new ResizeObserver(() => { fit(); setVB(); }).observe(svg);

// colours
const div = r => { const t = Math.max(-1, Math.min(1, Math.log2(r || 1e-9) / 1.5)); const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  return `rgb(${t < 0 ? mix([203, 213, 225], [37, 99, 235], -t) : mix([203, 213, 225], [234, 88, 12], t)})`; };
const xr = r => r >= 1 ? nf(r, r < 10 ? 1 : 0) + ' kat' : '%' + nf(r * 100, 0);

// states
let st = '', vals = [], cols = [], labels = [], vmax = 1, sel = -1, hour = 8, dt = 0, day = D.dayTotals.indexOf(Math.max(...D.dayTotals));
const legend = $('lg');
const base = C.hero && !C.full ? '' : `<details><summary>Harita işaretleri</summary><div class="row"><span class="sw" style="border-color:#e2231a"></span>Raylı hat (İBB, bugünkü ağ)</div><div class="row"><span class="sw" style="border-top:2px dashed #a7a39a"></span>İnşaat hâlindeki hat</div><div class="row"><span class="sw" style="border-top:2px solid #0d9488;opacity:.6"></span>Vapur hattı (İBB rotası)</div><div class="row"><span class="dot" style="border:2px dashed #9aa1a8;width:10px;height:10px"></span>Durak, ${Y} verisinde ayrı kaydı yok</div><div class="row"><span class="dot" style="border:2px solid #0f766e;border-radius:2px;width:9px;height:9px"></span>İskele</div></details>`;
const modeLegend = t => LM ? `<h4>${t}</h4><div class="row" style="color:var(--muted)">${SZ}</div>${C.legendExtra || ''}` : C.hero && !C.full ? `<h4>${t}</h4><div class="row"><span class="dot" style="background:${COL.rail};opacity:.7"></span>Metro istasyonu</div><div class="row" style="color:var(--muted)">Daire büyüklüğü: giriş sayısı</div>` : `<h4>${t}</h4><div class="row"><span class="dot" style="background:${COL.rail};opacity:.7"></span>Raylı sistem durağı</div><div class="row"><span class="dot" style="background:${COL.sea};opacity:.7"></span>Vapur iskelesi</div><div class="row" style="color:var(--muted)">Daire büyüklüğü: geçiş sayısı</div>${base}`;
const divLegend = (t, lo, hi) => `<h4>${t}</h4><div class="grad"></div><div class="gl"><span>${lo}</span><span>aynı</span><span>${hi}</span></div><div class="row" style="color:var(--muted)">${SZ}</div>${base}`;
const pick = keys => keys.map(([l, n]) => S.findIndex(s => s.line === l && s.name === n)).filter(i => i >= 0);
function ratio(num, den, minDen) { vals = num; cols = S.map((s, i) => den[i] >= minDen && num[i] > 0 ? div(num[i] / den[i]) : '#d1d5db'); }
const STATES = {
  year() { vals = S.map(s => s.year); cols = S.map(s => LM ? LC[s.line] || COL[s.mode] : COL[s.mode]); labels = []; legend.innerHTML = modeLegend(Y + ' toplam ' + UW); },
  top() { STATES.year(); const by = {}; S.forEach((s, i) => { const k = C.nogroup ? i : s.mode + s.name; (by[k] = by[k] || []).push(i); });
    labels = Object.values(by).map(gr => ({ i: gr.reduce((a, b) => S[a].year > S[b].year ? a : b), v: gr.reduce((t, k) => t + S[k].year, 0) }))
      .sort((a, b) => b.v - a.v).slice(0, 8).map(o => ({ i: o.i, t: `${S[o.i].name}${S[o.i].mode === 'sea' && !LM ? ' iskelesi' : ''} ${nf(o.v / 1e6, 1)} mn` }));
    legend.innerHTML = modeLegend(LM ? 'En çok binilen ' + (C.pickLbl || 'hatlar').toLowerCase() : C.nogroup ? 'En yoğun istasyonlar' : 'En yoğun duraklar (aynı addaki hatlar birlikte)'); },
  hour() { vals = S.map(s => s.hrs[dt][hour]); cols = S.map(s => LM ? LC[s.line] || COL[s.mode] : COL[s.mode]); labels = S.map((s, i) => i).sort((a, b) => vals[b] - vals[a]).slice(0, 5);
    legend.innerHTML = modeLegend(`${['Hafta içi', 'Hafta sonu', 'Resmî tatil'][dt]} ${String(hour).padStart(2, '0')}.00, ortalama ${UW}`); },
  holiday() { ratio(S.map(s => s.norm[2]), S.map(s => s.norm[0]), 1000); labels = LM ? S.map((s, i) => i).filter(i => S[i].norm[0] > 2000 && S[i].norm[2] > 0).sort((a, b) => S[a].norm[2] / S[a].norm[0] - S[b].norm[2] / S[b].norm[0]).filter((i, k, a) => k < 3 || k === a.length - 1) : C.pickIdx ? C.pickIdx.holiday.slice() : C.pick ? C.pick.holiday.slice() : pick([['Deniz', 'Büyükada'], ['Deniz', 'Bostancı'], ['Deniz', 'Eminönü'], ['M3', 'Turgut Özal'], ['M2', 'İTÜ Ayazağa'], ['M3', 'İstoç']]);
    legend.innerHTML = divLegend('Resmî tatil ortalaması, hafta içine göre', 'daha sakin', 'daha yoğun'); },
  feb() { const w = (a, b) => S.map(s => s.daily.slice(a, b + 1).reduce((x, y) => x + y, 0)); ratio(w(36, 40), w(29, 33), 5000);
    labels = pick([['Deniz', 'Kadıköy (Çayırbaşı)'], ['Deniz', 'Beşiktaş (Barbaros)'], ['Deniz', 'Eminönü'], ['Marmaray', 'Yenikapı']]); legend.innerHTML = divLegend('6–10 Şubat, bir önceki haftaya göre', 'azaldı', 'arttı'); },
  growth() { ratio(S.map(s => s.year), D.prev, 1e6); labels = C.pickIdx.growth.slice(); legend.innerHTML = divLegend(`${Y} geçişi, 2023'e göre`, 'azaldı', 'arttı'); },
  season() { const m = mon => S.map(s => { let t = 0, n = 0; s.daily.forEach((v, i) => { if (days[i].getUTCMonth() === mon && dtype[i] === 0 && v > 0) { t += v; n++; } }); return n ? t / n : 0; });
    const [lo, hi] = C.season || [6, 9]; ratio(m(lo), m(hi), 1000); labels = C.season ? [] : pick([['M1', 'Davutpaşa - YTÜ'], ['M7', 'Yıldız'], ['M6', 'Rumeli Hisarüstü'], ['Deniz', 'Bostancı'], ['Deniz', 'Büyükada']]);
    legend.innerHTML = divLegend(C.season ? `${MON[lo]} hafta içi, ${MON[hi]} ayına göre` : 'Temmuz hafta içi, Ekim\'e göre', 'daha sakin', 'daha yoğun'); },
  district() { STATES.year(); labels = []; legend.innerHTML = `<h4>${C.hero ? 'İlçedeki istasyonlardan giriş' : 'İlçede başlayan raylı + deniz yolculuğu'}</h4><div class="grad" style="background:linear-gradient(90deg,#fde7c8,#c2410c)"></div><div class="gl"><span>az</span><span>${big(Math.max(...Object.values(D.dist).map(([a, b]) => a + b)))}</span></div>${C.hero ? '' : '<div class="row">Gri: ilk 20\'de değil</div>'}`; },
  freq() { vals = S.map(() => 0); cols = S.map(() => '#d1d5db'); labels = []; legend.innerHTML = C.legendFreq || `<h4>Hafta içi sefer sayısı (iki yön)</h4><div class="row" style="color:var(--muted)">Çizgi kalınlığı: otobüsün günde kaç kez yola çıktığı. Yolcu sayısı değildir.</div>`; },
  stops() { STATES.freq(); legend.innerHTML = C.legendStops || `<h4>Durağa uğrayan otobüs (hafta içi bir gün)</h4><div class="row"><span class="dot" style="background:#c2410c;opacity:.6"></span>Daire büyüklüğü: sefer sayısı</div><div class="row" style="color:var(--muted)">Hizmet sıklığı, yolcu değil</div>`; },
  ferry() { STATES.freq(); legend.innerHTML = `<h4>İzdeniz: iskeleler arası sefer</h4><div class="row" style="color:var(--muted)">Çizgi kalınlığı: hafta içi günlük sefer. Düz çizgi, gerçek rota değil.</div>`; },
  transfer() { STATES.freq(); legend.innerHTML = `<h4>Sistemler arası aktarma, ${C.trY || Y}</h4><div class="row" style="color:var(--muted)">Yay kalınlığı: iki yön toplam aktarmalı biniş</div>`; },
  live() { STATES.year(); legend.innerHTML = `<h4>Canlı: ESHOT otobüs konumları</h4><div class="row"><span class="dot" style="background:#f59e0b;border:1.5px solid #111827"></span>Gidiş yönü</div><div class="row"><span class="dot" style="background:#fde047;border:1.5px solid #111827"></span>Dönüş yönü</div><div class="row" style="color:var(--muted)">15 saniyede bir yenilenir</div>`; if (liveN < 0) pickLive(D.bus.findIndex(b => b[0] === C.live)); },
  day() { const v = S.map(s => s.daily[day]); ratio(v, S.map(s => s.norm[dtype[day]]), 500);
    const rank = S.map((s, i) => i).filter(i => S[i].norm[dtype[day]] >= 3000 && v[i] > 0).sort((a, b) => v[b] / S[b].norm[dtype[day]] - v[a] / S[a].norm[dtype[day]]);
    labels = rank.slice(0, 5);
    $('top10').innerHTML = '<li>Normaline göre en yoğun:</li>' + rank.slice(0, 6).map(i => `<li><b>${label(S[i])}</b> ${xr(v[i] / S[i].norm[dtype[day]])}</li>`).join('');
    $('day-lbl').textContent = dayName(day); mark.setAttribute('x', day * 730 / ND - .7);
    legend.innerHTML = divLegend(`O günkü ${UW}, ${LM ? 'hattın' : 'durağın'} normaline göre`, 'sakin', 'yoğun'); },
};
const FOCUS = C.focus || { top: [1095, 795, 210], feb: [1105, 815, 260] };
const hmax = Math.max(...S.map(s => Math.max(...s.hrs.flat()))), ymax = Math.max(...S.map(s => s.year));
function setState(name) {
  if (name !== st && !pts.size && !ln && liveN < 0) { const f = FOCUS[name]; if (f) frame([f[0] - f[2] / 2, f[1] - f[2] / 2, f[2], f[2]]); else home(); svg.setAttribute('viewBox', vb.join(' ')); }
  st = name; STATES[name]();
  vmax = name === 'hour' ? hmax : ['year', 'top', 'district'].includes(name) ? ymax : Math.max(...vals);
  $('ctrl-hour').classList.toggle('show', name === 'hour'); $('ctrl-day').classList.toggle('show', name === 'day');
  redraw(); if (sel >= 0) select(sel);
}

// draw (sizes in screen px, so they stay readable at any zoom)
function redraw() {
  const k = px(), mob = window.innerWidth < 900, rmax = (mob ? 13 : 19) * k, z = 1 / k; // z: screen px per map unit
  halos.forEach((c, i) => { const r = vals[i] > 0 ? Math.max(Math.sqrt(vals[i] / vmax) * rmax, 2 * k) : 0; c.setAttribute('r', r); c.setAttribute('fill', cols[i]); c.setAttribute('fill-opacity', .62); c.setAttribute('stroke', cols[i]); });
  if (LM) { railEls.forEach(p => { const i = IDX[p.dataset.c], v = i >= 0 ? vals[i] : 0;
    p.style.strokeWidth = i >= 0 && v > 0 ? Math.max(Math.sqrt(v / vmax) * (mob ? 9 : 13), 1.2) : 1; p.style.stroke = i >= 0 ? (v > 0 ? cols[i] : '#d1d5db') : '#c4c0b8'; });
    halos.forEach((c, i) => { if (railEls.some(p => p.dataset.c === S[i].line)) c.setAttribute('r', 0); }); }
  gV.querySelectorAll('circle').forEach(c => c.setAttribute('r', 5 * k));
  const dr = (z > 4 ? 3.4 : z > 1.6 ? 2.6 : 1.8) * k;
  offDots.forEach(e => e.setAttribute('r', dr));
  const ps = (z > 1.6 ? 6 : 4) * k; pierDots.forEach((e, i) => { const [, x, y] = D.piers[i]; e.setAttribute('x', x - ps / 2); e.setAttribute('y', y - ps / 2); e.setAttribute('width', ps); e.setAttribute('height', ps); });
  dLbls.forEach(t => { t.style.fontSize = 11 * k + 'px'; t.style.display = z > .7 && z < 6 && st !== 'district' ? '' : 'none'; });
  wLbls.forEach((t, i) => { t.style.display = i === 3 && z < 2 ? 'none' : ''; t.style.fontSize = 13 * k + 'px'; t.setAttribute('transform', `rotate(${t.dataset.r} ${t.getAttribute('x')} ${t.getAttribute('y')})`); });
  // station names when zoomed in, greedy declutter in screen space
  gN.textContent = '';
  if (z > 2.2 || ln) {
    const placed = [], seen = new Set(), add = (name, x, y, cls) => {
      if (seen.has(name)) return; const sx = (x - vb[0]) * z, sy = (y - vb[1]) * z, w = name.length * 5.6 + 6;
      if (sx < 0 || sy < 0 || sx > svg.clientWidth || sy > svg.clientHeight) return;
      if (placed.some(b => sx + 5 < b[2] && sx + 5 + w > b[0] && sy - 12 < b[3] && sy > b[1])) return;
      placed.push([sx + 5, sy - 12, sx + 5 + w, sy]); seen.add(name);
      const t = el('text', { x: x + 5 * k, y: y - 4 * k, class: 'nlbl' + cls }, gN); t.style.fontSize = 10 * k + 'px'; t.style.strokeWidth = 3 * k + 'px'; t.textContent = name; };
    labels.filter(o => !ln || lnSet.has(o.i ?? o)).forEach(o => { const s = S[o.i ?? o], sx = (s.x - vb[0]) * z, sy = (s.y - vb[1]) * z; placed.push([sx + 5, sy - 16, sx + 12 + (o.t || label(s)).length * 7, sy]); seen.add(s.name); });
    D.off.filter((o, i) => !o[5] && (!ln || lnOff.has(i))).forEach(o => add(o[1], o[2], o[3], ''));
    if (ln[0] === 's') D.piers.forEach(([n, x, y], i) => !pierDots[i].classList.contains('dim') && add(n.replace(/ ŞH\.?/, '').replace(/ \(.*\)/, ''), x, y, ' sea'));
    else if (z > 3 && !ln) D.piers.forEach(([n, x, y]) => add(n.replace(/ ŞH\.?/, '').replace(/ \(.*\)/, ''), x, y, ' sea'));
  }
  gT.textContent = '';
  const lb = [];
  labels.forEach(o => { const i = o.i ?? o; if (ln && !lnSet.has(i)) return; const s = S[i], sx = (s.x - vb[0]) * z, sy = (s.y - vb[1]) * z, w = (o.t || label(s)).length * 7.2;
    if (lb.some(b => sx + 7 < b[2] && sx + 7 + w > b[0] && sy - 21 < b[3] && sy - 7 > b[1])) return; lb.push([sx + 7, sy - 21, sx + 7 + w, sy - 7]); const t = el('text', { x: s.x + 7 * k, y: s.y - 7 * k, class: 'lbl' }, gT); t.style.fontSize = 12.5 * k + 'px'; t.style.strokeWidth = 3.5 * k + 'px'; t.textContent = o.t || label(s); });
  if (st === 'district') {
    const m = Math.max(...Object.values(D.dist).map(([a, b]) => a + b));
    for (const n in dPaths) { const v = D.dist[n]; dPaths[n].style.fill = v ? `color-mix(in srgb, #c2410c ${Math.round(10 + 90 * (v[0] + v[1]) / m)}%, #fde7c8)` : '#e7e5df'; }
    gH.style.opacity = .12; gR.style.opacity = .35; gO.style.opacity = .3; gF.style.opacity = .3;
    Object.entries(D.dist).sort((a, b) => b[1][0] + b[1][1] - a[1][0] - a[1][1]).slice(0, 6).forEach(([n, v]) => {
      const [x, y] = dCen[n], t = el('text', { x, y, class: 'lbl', 'text-anchor': 'middle' }, gT); t.style.fontSize = 12.5 * k + 'px'; t.style.strokeWidth = 3.5 * k + 'px'; t.textContent = `${n} ${nf((v[0] + v[1]) / 1e6, 1)} mn`; });
  } else { for (const n in dPaths) dPaths[n].style.fill = ''; gH.style.opacity = 1; gR.style.opacity = 1; gO.style.opacity = 1; gF.style.opacity = 1; }
  drawX(k, z);
}
function drawX(k, z) {
  gX.textContent = ''; const txt = (x, y, t) => { const e = el('text', { x: x + 6 * k, y: y - 6 * k, class: 'lbl' }, gT); e.style.fontSize = 12 * k + 'px'; e.style.strokeWidth = 3.5 * k + 'px'; e.textContent = t; };
  const fq = st === 'freq'; if (D.bus) { const m = Math.max(...D.bus.map(b => b[3] || 0)); busEls.forEach((p, i) => { p.style.strokeWidth = fq ? (m ? Math.max(Math.sqrt((D.bus[i][3] || 0) / m) * 7, .4) : 1.6) + 'px' : ''; p.style.stroke = fq ? (C.serviceOnly && D.bus[i][5] ? D.bus[i][5] : '#c2410c') : ''; p.style.opacity = fq ? .7 : ''; }); }
  if (st === 'stops' && D.stopDep) { const m = D.stopDep[0][3], flat = m === D.stopDep[D.stopDep.length - 1][3]; D.stopDep.forEach(([n, x, y, v], i) => { const c = el('circle', { cx: x, cy: y, r: (flat ? 3 : Math.max(Math.sqrt(v / m) * 10, .8)) * k, class: "xstop" }, gX); el('title', {}, c).textContent = `${n}: hafta içi ${nf(v)} otobüs`; if (i < 5 && !flat) txt(x, y, `${n} ${nf(v)}`); }); }
  if (st === 'ferry' && D.ferryLinks) { const m = D.ferryLinks[0][6], seen = new Set(); D.ferryLinks.forEach(([a, b, x1, y1, x2, y2, v]) => { const l = el('line', { x1, y1, x2, y2, class: 'xferry' }, gX); l.style.strokeWidth = Math.max(Math.sqrt(v / m) * 11, 1) + 'px'; el('title', {}, l).textContent = `${a} – ${b}: hafta içi ${v} sefer`;
    [[a, x1, y1], [b, x2, y2]].forEach(([n, x, y]) => { if (!seen.has(n)) { seen.add(n); txt(x, y, n); } }); }); }
  if (st === 'transfer' && D.transfers) { const m = D.transfers[0][2]; D.transfers.slice(0, 9).forEach(([a, b, v], j) => { const A = S[IDX[a]], B = S[IDX[b]]; if (!A || !B) return; const mx = (A.x + B.x) / 2 - (B.y - A.y) * .25, my = (A.y + B.y) / 2 + (B.x - A.x) * .25;
    const p = el('path', { d: `M${A.x},${A.y}Q${mx},${my} ${B.x},${B.y}`, class: 'xarc' }, gX); p.style.strokeWidth = Math.max(Math.sqrt(v / m) * 18, 1.2) + 'px'; el('title', {}, p).textContent = `${A.name} – ${B.name}: ${nf(v)} aktarmalı biniş`; if (j < 4) txt((A.x + 2 * mx + B.x) / 4, (A.y + 2 * my + B.y) / 4, `${nf(v / 1e6, 1)} mn`); });
    [...new Set(D.transfers.slice(0, 9).flatMap(t => [t[0], t[1]]))].forEach(c => { const s = S[IDX[c]]; if (s) { el('circle', { cx: s.x, cy: s.y, r: 5 * k, class: 'xnode', fill: LC[c] || '#555' }, gX); txt(s.x, s.y, s.name); } }); }
}

// hour controls
$('hour').oninput = e => { hour = +e.target.value; $('hour-lbl').textContent = String(hour).padStart(2, '0') + '.00'; setState('hour'); };
document.querySelectorAll('[data-dt]').forEach(b => b.onclick = () => { dt = +b.dataset.dt; document.querySelectorAll('[data-dt]').forEach(x => x.classList.toggle('on', x === b)); setState('hour'); });
let hTimer; $('hour-play').onclick = () => { if (hTimer) { clearInterval(hTimer); hTimer = 0; $('hour-play').textContent = '▶ Oynat'; return; } $('hour-play').textContent = '❚❚ Durdur';
  hTimer = setInterval(() => { const h = ($('hour').valueAsNumber + 1) % 24; $('hour').value = h; $('hour').oninput({ target: $('hour') }); if (h === 23) $('hour-play').click(); }, 600); };
// day timeline
const tl = $('tl'), tot = D.dayTotals, tmax = Math.max(...tot);
days.forEach((d, i) => el('rect', { x: i * 730 / ND, y: 52 - tot[i] / tmax * 46, width: 584 / ND, height: tot[i] / tmax * 46, fill: dtype[i] === 2 ? '#8e5bd6' : dtype[i] === 1 ? '#9aa3ad' : '#3d444d' }, tl));
MON.forEach((m, i) => { const x = days.findIndex(d => d.getUTCMonth() === i) * 730 / ND; el('line', { x1: x, x2: x, y1: 0, y2: 52, stroke: '#dde1db', 'stroke-width': .6 }, tl); });
const mark = el('rect', { y: 0, width: 3, height: 52, fill: '#ffb21a' }, tl);
const pickDay = e => { const r = tl.getBoundingClientRect(); day = Math.max(0, Math.min(ND - 1, Math.floor((e.clientX - r.left) / r.width * ND))); setState('day'); };
tl.addEventListener('pointerdown', e => { pickDay(e); tl.setPointerCapture(e.pointerId); tl.onpointermove = pickDay; });
tl.addEventListener('pointerup', () => tl.onpointermove = null);
$('day-prev').onclick = () => { day = (day + ND - 1) % ND; setState('day'); };
$('day-next').onclick = () => { day = (day + 1) % ND; setState('day'); };
let dTimer; $('day-play').onclick = () => { if (dTimer) { clearInterval(dTimer); dTimer = 0; $('day-play').textContent = '▶ Oynat'; return; } $('day-play').textContent = '❚❚ Durdur'; dTimer = setInterval(() => $('day-next').click(), 350); };

// details
const info = $('info');
function showOff(o) {
  select(-1); info.innerHTML = `<button class="x" aria-label="Kapat">×</button><h4>${o[0]} ${o[1]}</h4><div class="sub">${o[5] ? 'İnşaat hâlindeki durak (İBB)' : 'Raylı sistem durağı (İBB)'}</div><p style="margin:.4rem 0 0">${o[5] ? 'Bu durak henüz açılmadı.' : '${Y} verisinde bu durağın ayrı bir kaydı yok. Durak sonradan açılmış ya da geçişleri başka bir kodla kaydedilmiş olabilir.'}</p>`;
  info.querySelector('.x').onclick = () => info.classList.remove('show'); info.classList.add('show');
}
function select(i) {
  sel = i; halos.forEach((c, j) => c.classList.toggle('sel', j === i)); if (i < 0) { info.classList.remove('show'); return; }
  const s = S[i], w = 260, h = 60, ser = s.mon || s.daily, m = Math.max(...ser) || 1;
  const spark = ser.map((v, k) => `${k ? 'L' : 'M'}${(k / (ser.length - 1) * w).toFixed(1)},${(h - v / m * (h - 4)).toFixed(1)}`).join('');
  const hm = Math.max(...s.hrs[0], 1), bars = s.hrs[0].map((v, k) => `<rect x="${k * 10.8}" y="${44 - v / hm * 40}" width="8.5" height="${v / hm * 40}" fill="${COL[s.mode]}"/>`).join('');
  const cur = st === 'day' && s.mon ? `${dayName(day)}: iskelede günlük veri yok` : st === 'growth' && D.prev[i] ? `${Y}: <b>${big(s.year)}</b> · 2023: ${big(D.prev[i])}` : st === 'day' ? `${dayName(day)}: <b>${nf(s.daily[day])}</b>` : st === 'hour' ? `${String(hour).padStart(2, '0')}.00 ortalaması: <b>${nf(s.hrs[dt][hour])}</b>` : `${Y} toplamı: <b>${big(s.year)}</b>`;
  const dx = st === 'day' ? day / (ND - 1) * w : -9;
  info.innerHTML = `<button class="x" aria-label="Kapat">×</button><h4>${label(s)}</h4><div class="sub">${LM ? (C.kind || 'Hat') : s.mode === 'sea' ? 'Vapur' : C.hero ? 'Metro istasyonu' : 'Raylı sistem'}${s.approx ? ' · konum yaklaşık' : ''}</div><div class="v">${cur}</div>
   <div class="tag">${s.mon ? '12 aylık yolcu' : ND + ' günlük ' + UW}</div><svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="${spark}" fill="none" stroke="${COL[s.mode]}" stroke-width="1.2"/><line x1="${dx}" x2="${dx}" y1="0" y2="${h}" stroke="#ffb21a" stroke-width="2"/></svg>
   ${C.noHours ? '' : `<div class="tag">Hafta içi saat saat (00–23)</div><svg viewBox="0 0 260 46" preserveAspectRatio="none">${bars}</svg>`}`;
  info.querySelector('.x').onclick = () => select(-1); info.classList.add('show');
}

// chapters
const steps = [...document.querySelectorAll('.step')];
const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { steps.forEach(s => s.classList.toggle('on', s === e.target)); setState(e.target.dataset.state); } }), { rootMargin: '-45% 0px -45% 0px' });
steps.forEach(s => io.observe(s));
home(); setState('year'); steps[0].classList.add('on');
})();
