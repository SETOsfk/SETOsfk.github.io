// İstanbul toplu ulaşımı 2023: charts drawn as plain SVG from window.TRANSIT (built by build_data.py).
(function () {
  const T = window.TRANSIT;
  const C = ['#0A84FF', '#E3262E', '#14B8A6'];           // karayolu, raylı, deniz
  const MODE = ['Karayolu', 'Raylı sistem', 'Deniz'];
  const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const GUN = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
  const NS = 'http://www.w3.org/2000/svg';

  const nf = (v, d) => v.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const fmt = v => v >= 1e6 ? nf(v / 1e6, v >= 1e8 ? 0 : 2) + ' milyon' : v >= 1e3 ? nf(Math.round(v / 1e3), 0) + ' bin' : nf(v, 0);
  const short = v => v >= 1e6 ? nf(v / 1e6, v % 1e6 ? 1 : 0) + ' mn' : v >= 1e3 ? nf(v / 1e3, 0) + ' bin' : '0';
  const hh = h => String(h).padStart(2, '0') + '.00';

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function svg(host, w, h) { host.innerHTML = ''; return el('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img' }, host); }
  const tip = document.getElementById('tip');
  function showTip(ev, html) {
    tip.innerHTML = html; tip.classList.add('on');
    const x = Math.min(ev.clientX + 14, innerWidth - tip.offsetWidth - 8);
    tip.style.left = x + 'px'; tip.style.top = (ev.clientY + 14) + 'px';
  }
  const hideTip = () => tip.classList.remove('on');
  function hover(node, html) {
    node.addEventListener('mousemove', e => showTip(e, html));
    node.addEventListener('mouseleave', hideTip);
  }
  // sequential ramp from pale stone to night blue
  function ramp(t) {
    const a = [241, 239, 230], m = [96, 150, 214], b = [18, 38, 92];
    const [p, q, u] = t < .5 ? [a, m, t * 2] : [m, b, (t - .5) * 2];
    return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * u)).join(',')})`;
  }
  function yAxis(g, y, x0, x1, ticks) {
    ticks.forEach(t => {
      el('line', { x1: x0, x2: x1, y1: y(t), y2: y(t), stroke: '#e6e9e3' }, g);
      el('text', { x: x0 - 8, y: y(t) + 4, 'text-anchor': 'end' }, g).textContent = short(t);
    });
  }

  // 1. Year: stacked daily area, or one mode
  const days = T.daily;
  function drawYear(mode) {
    const W = 1000, H = 330, L = 56, R = 16, Tp = 24, B = 34;
    const s = svg(document.getElementById('c-year'), W, H);
    const val = d => mode === 'all' ? d[2] + d[3] + d[4] : d[2 + mode];
    const max = Math.max(...days.map(val)) * 1.08;
    const x = i => L + i * (W - L - R) / 364, y = v => H - B - v / max * (H - B - Tp);
    const step = max > 4e6 ? 2e6 : max > 1e6 ? 1e6 : 1e5;
    yAxis(s, y, L, W - R, Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step));
    let mStart = 0;
    AY.forEach((a, m) => {
      el('text', { x: x(mStart) + 2, y: H - 12 }, s).textContent = a.slice(0, 3);
      mStart += new Date(2023, m + 1, 0).getDate();
    });
    if (mode === 'all') {
      let base = days.map(() => 0);
      [0, 1, 2].forEach(k => {
        const top = days.map((d, i) => base[i] + d[2 + k]);
        const p = top.map((v, i) => `${x(i)},${y(v)}`).join(' ') + ' ' + base.map((v, i) => `${x(i)},${y(v)}`).reverse().join(' ');
        el('polygon', { points: p, fill: C[k], 'fill-opacity': .85 }, s);
        base = top;
      });
    } else {
      const pts = days.map((d, i) => `${x(i)},${y(val(d))}`).join(' ');
      el('polygon', { points: `${x(0)},${y(0)} ${pts} ${x(364)},${y(0)}`, fill: C[mode], 'fill-opacity': .15 }, s);
      el('polyline', { points: pts, fill: 'none', stroke: C[mode], 'stroke-width': 1.6 }, s);
    }
    // annotations
    const notes = [['02-06', '6 Şubat'], ['05-14', 'Seçim'], ['06-28', 'Kurban Bayramı'], ['10-06', 'Zirve: 6 Ekim']];
    notes.forEach(([d, t]) => {
      const i = days.findIndex(r => r[0] === d), v = val(days[i]);
      const yy = d === '10-06' ? y(v) - 10 : Tp + 2;
      el('line', { x1: x(i), x2: x(i), y1: yy + 4, y2: y(v), stroke: '#14181d', 'stroke-dasharray': '2 3' }, s);
      const tx = el('text', { x: x(i), y: yy, 'text-anchor': 'middle', 'font-weight': 600 }, s); tx.textContent = t; tx.style.fill = '#14181d';
    });
    const cur = el('line', { y1: Tp, y2: H - B, stroke: '#14181d', opacity: 0 }, s);
    const hit = el('rect', { x: L, y: Tp, width: W - L - R, height: H - B - Tp, fill: 'transparent' }, s);
    hit.addEventListener('mousemove', e => {
      const r = s.getBoundingClientRect(), px = (e.clientX - r.left) * W / r.width;
      const i = Math.max(0, Math.min(364, Math.round((px - L) / (W - L - R) * 364))), d = days[i];
      cur.setAttribute('x1', x(i)); cur.setAttribute('x2', x(i)); cur.setAttribute('opacity', .4);
      const [mm, dd] = d[0].split('-').map(Number);
      showTip(e, `<b>${dd} ${AY[mm - 1]}, ${GUN[d[1] - 1]}</b>${d[5] ? '<br>' + d[5] : ''}<br>Toplam ${fmt(d[2] + d[3] + d[4])}<br>Karayolu ${fmt(d[2])} · Raylı ${fmt(d[3])} · Deniz ${fmt(d[4])}`);
    });
    hit.addEventListener('mouseleave', () => { cur.setAttribute('opacity', 0); hideTip(); });
  }
  document.querySelectorAll('#yil-ctrl button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('#yil-ctrl button').forEach(o => o.classList.toggle('on', o === b));
    drawYear(b.dataset.m === 'all' ? 'all' : +b.dataset.m);
  }));
  drawYear('all');

  // 2. Calendar: weeks x weekdays
  (function () {
    const cs = 17, L = 74, Tp = 22, W = L + 53 * cs + 10, H = Tp + 7 * cs + 34;
    const s = svg(document.getElementById('c-cal'), W, H);
    const tot = days.map(d => d[2] + d[3] + d[4]), lo = Math.min(...tot), hi = Math.max(...tot);
    GUN.forEach((g, i) => { el('text', { x: L - 8, y: Tp + i * cs + 12, 'text-anchor': 'end' }, s).textContent = g; });
    let week = 0;
    days.forEach((d, i) => {
      if (i > 0 && d[1] === 1) week++;
      const [mm, dd] = d[0].split('-').map(Number);
      if (dd === 1) el('text', { x: L + week * cs, y: Tp - 7 }, s).textContent = AY[mm - 1].slice(0, 3);
      const r = el('rect', { x: L + week * cs + 1, y: Tp + (d[1] - 1) * cs + 1, width: cs - 2, height: cs - 2, rx: 3, fill: ramp((tot[i] - lo) / (hi - lo)) }, s);
      if (d[5]) { r.setAttribute('stroke', '#8e5bd6'); r.setAttribute('stroke-width', 2); }
      hover(r, `<b>${dd} ${AY[mm - 1]}, ${GUN[d[1] - 1]}</b>${d[5] ? '<br>' + d[5] : ''}<br>${fmt(tot[i])} yolculuk`);
    });
    const ly = Tp + 7 * cs + 16;
    for (let k = 0; k < 10; k++) el('rect', { x: L + k * 18, y: ly, width: 17, height: 10, fill: ramp(k / 9) }, s);
    el('text', { x: L + 190, y: ly + 9 }, s).textContent = `${fmt(lo)} → ${fmt(hi)}`;
    el('rect', { x: L + 400, y: ly - 1, width: 12, height: 12, rx: 3, fill: 'none', stroke: '#8e5bd6', 'stroke-width': 2 }, s);
    el('text', { x: L + 418, y: ly + 9 }, s).textContent = 'Resmî tatil';
  })();

  // generic heatmap
  function heat(host, rows, labels, rowTip, onRow) {
    const cs = 26, ch = 24, L = 84, Tp = 20, W = L + 24 * cs + 4, H = Tp + rows.length * ch + 8;
    const s = svg(host, W, H);
    const all = rows.flat(), hi = Math.max(...all);
    for (let h = 0; h < 24; h += 3) el('text', { x: L + h * cs + cs / 2, y: Tp - 6, 'text-anchor': 'middle' }, s).textContent = hh(h).slice(0, 2);
    rows.forEach((row, r) => {
      const lab = el('text', { x: L - 8, y: Tp + r * ch + 16, 'text-anchor': 'end' }, s); lab.textContent = labels[r];
      row.forEach((v, h) => {
        const c = el('rect', { x: L + h * cs + 1, y: Tp + r * ch + 1, width: cs - 2, height: ch - 2, rx: 3, fill: ramp(Math.sqrt(v / hi)) }, s);
        hover(c, `<b>${labels[r]}, ${hh(h)}</b><br>${rowTip(r, h)}`);
        if (onRow) { c.style.cursor = 'pointer'; c.addEventListener('click', () => onRow(r)); }
      });
    });
    return s;
  }

  // 3. Weekday x hour, plus a line chart for the chosen day
  const WH = T.weekdayHour;
  heat(document.getElementById('c-wh'), WH.map(d => d.map(v => v[0] + v[1] + v[2])), GUN,
    (r, h) => { const v = WH[r][h]; return `Toplam ${fmt(v[0] + v[1] + v[2])}<br>Karayolu ${fmt(v[0])} · Raylı ${fmt(v[1])} · Deniz ${fmt(v[2])}`; },
    r => pickDay(r));
  function drawDay(r) {
    const W = 1000, H = 300, L = 56, R = 12, Tp = 14, B = 30;
    const s = svg(document.getElementById('c-whline'), W, H), d = WH[r];
    const max = 4e5, x = h => L + h * (W - L - R) / 23, y = v => H - B - v / max * (H - B - Tp);
    yAxis(s, y, L, W - R, [0, 1e5, 2e5, 3e5, 4e5]);
    for (let h = 0; h < 24; h += 3) el('text', { x: x(h), y: H - 10, 'text-anchor': 'middle' }, s).textContent = hh(h);
    el('rect', { x: x(17.5), y: Tp, width: x(18.5) - x(17.5), height: H - B - Tp, fill: '#ffb21a', 'fill-opacity': .14 }, s);
    [0, 1, 2].forEach(k => el('polyline', { points: d.map((v, h) => `${x(h)},${y(v[k])}`).join(' '), fill: 'none', stroke: C[k], 'stroke-width': 2.6, 'stroke-linejoin': 'round' }, s));
    d.forEach((v, h) => {
      const hit = el('rect', { x: x(h) - 10, y: Tp, width: 20, height: H - B - Tp, fill: 'transparent' }, s);
      hover(hit, `<b>${GUN[r]}, ${hh(h)}</b><br>Karayolu ${fmt(v[0])}<br>Raylı ${fmt(v[1])}<br>Deniz ${fmt(v[2])}`);
    });
  }
  const whc = document.getElementById('wh-ctrl');
  ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].forEach((g, i) => { const b = document.createElement('button'); b.textContent = g; b.addEventListener('click', () => pickDay(i)); whc.appendChild(b); });
  function pickDay(r) {
    [...whc.children].forEach((b, i) => b.classList.toggle('on', i === r));
    document.getElementById('wh-day').textContent = GUN[r];
    drawDay(r);
  }
  pickDay(4);

  // 4. Month x hour
  const MH = T.monthHour;
  heat(document.getElementById('c-mh'), AY.map((_, m) => MH.map(row => row[m])), AY, (m, h) => `${fmt(MH[h][m])} yolculuk (günlük ortalama)`);

  // 5a. Day type small multiples, one scale per mode
  (function () {
    const types = [['Hafta içi', d => !d[5] && d[1] <= 5], ['Hafta sonu', d => !d[5] && d[1] > 5], ['Resmî tatil', d => !!d[5]]];
    const avg = types.map(([, f]) => { const x = days.filter(f); return [0, 1, 2].map(k => x.reduce((a, d) => a + d[2 + k], 0) / x.length); });
    const W = 560, H = 300, s = svg(document.getElementById('c-dt'), W, H), pw = (W - 20) / 3;
    [0, 1, 2].forEach(k => {
      const gx = 10 + k * pw, max = Math.max(...avg.map(a => a[k])) * 1.15, bh = 190;
      const t = el('text', { x: gx + pw / 2, y: 18, 'text-anchor': 'middle', 'font-weight': 600 }, s); t.textContent = MODE[k]; t.style.fill = C[k];
      avg.forEach((a, j) => {
        const h = a[k] / max * bh, bx = gx + 14 + j * (pw - 28) / 3, bw = (pw - 28) / 3 - 10;
        const r = el('rect', { x: bx, y: 250 - h, width: bw, height: h, rx: 5, fill: C[k], 'fill-opacity': j === 2 ? 1 : .45 }, s);
        hover(r, `<b>${MODE[k]}, ${types[j][0]}</b><br>Günde ${fmt(a[k])}`);
        el('text', { x: bx + bw / 2, y: 244 - h, 'text-anchor': 'middle' }, s).textContent = short(Math.round(a[k] / 1e3) * 1e3);
        el('text', { x: bx + bw / 2, y: 268, 'text-anchor': 'middle' }, s).textContent = ['H. içi', 'H. sonu', 'Tatil'][j];
      });
    });
    el('text', { x: 10, y: 292 }, s).textContent = 'Her türün kendi ölçeği var; koyu çubuk resmî tatil.';
  })();

  // 5b. Sea trips on each public holiday vs weekday average
  (function () {
    const hol = days.filter(d => d[5]), wk = days.filter(d => !d[5] && d[1] <= 5);
    const base = wk.reduce((a, d) => a + d[4], 0) / wk.length;
    const W = 560, H = 300, L = 150, R = 56, Tp = 6, rh = (H - Tp - 26) / hol.length, max = 6e5;
    const s = svg(document.getElementById('c-hol'), W, H), x = v => L + v / max * (W - L - R);
    hol.forEach((d, i) => {
      const [mm, dd] = d[0].split('-').map(Number), yy = Tp + i * rh;
      el('text', { x: L - 8, y: yy + rh / 2 + 4, 'text-anchor': 'end' }, s).textContent = `${dd} ${AY[mm - 1].slice(0, 3)} · ${d[5].replace(' ve 23 Nisan', '').replace(' Bayramı', '')}`;
      const r = el('rect', { x: L, y: yy + 3, width: x(d[4]) - L, height: rh - 6, rx: 4, fill: '#14B8A6' }, s);
      hover(r, `<b>${dd} ${AY[mm - 1]}, ${d[5]}</b><br>Deniz ${fmt(d[4])}<br>Hafta içi ortalamasının ${nf(d[4] / base, 1)} katı`);
      el('text', { x: x(d[4]) + 5, y: yy + rh / 2 + 4 }, s).textContent = short(Math.round(d[4] / 1e3) * 1e3);
    });
    el('line', { x1: x(base), x2: x(base), y1: Tp, y2: H - 22, stroke: '#14181d', 'stroke-dasharray': '3 3' }, s);
    const t = el('text', { x: x(base), y: H - 6, 'text-anchor': 'middle', 'font-weight': 600 }, s); t.textContent = `Hafta içi ortalaması: ${fmt(base)}`; t.style.fill = '#14181d';
  })();

  // 6. Top 15 lines as line strips with a monthly sparkline
  (function () {
    const host = document.getElementById('c-lines'), lm = T.linesMonthly, max = lm[0][4];
    const NM = { 'AVCILAR-ZINCIRLIKUYU': 'Avcılar – Zincirlikuyu', 'HALKALI - GEBZE': 'Halkalı – Gebze (Marmaray)', 'YENIKAPI - HACIOSMAN': 'Yenikapı – Hacıosman',
      'KABATAS-BAGCILAR': 'Kabataş – Bağcılar', 'YENIKAPI - HAVALIMANI': 'Yenikapı – Havalimanı', 'KADIKOY-KARTAL': 'Kadıköy – Kartal',
      'USKUDAR-CEKMEKOY': 'Üsküdar – Çekmeköy', 'KABATAS-MAHMUTBEY': 'Kabataş – Mahmutbey', 'TOPKAPI-HABIBLER': 'Topkapı – Habibler',
      'CEVIZLIBAG - SOGUTLUCESME': 'Cevizlibağ – Söğütlüçeşme', 'KIRAZLI-BASAKSEHIR/METROKENT': 'Kirazlı – Başakşehir/Metrokent',
      'BOSTANCI - DUDULLU': 'Bostancı – Dudullu', 'EMINONU-ALIBEYKOY': 'Eminönü – Alibeyköy', 'TUZLA-TOPKAPI': 'Tuzla – Topkapı',
      'ALTUNIZADE-SULTANBEYLI': 'Altunizade – Sultanbeyli' };
    const name = l => NM[l] || l;
    const kind = { OTOYOL: 'Karayolu', RAYLI: 'Raylı sistem', 'DENİZ': 'Deniz' }, col = { OTOYOL: C[0], RAYLI: C[1], 'DENİZ': C[2] };
    const share = Object.fromEntries(T.lines.map(l => [l[2], l[4]]));
    lm.forEach(([rk, mode, line, months, year]) => {
      const row = document.createElement('div'); row.className = 'ln';
      row.innerHTML = `<span class="rk" style="background:${col[mode]}">${rk}</span><span class="nm">${name(line).replace("/", "/<wbr>")}<small>${kind[mode]}${rk === 1 || rk === 10 ? ' · metrobüs' : ''}</small></span><span class="trk"><span class="bar" style="width:${year / max * 100}%;background:${col[mode]};color:${col[mode]}"></span></span><span class="spk"></span><span class="val">${nf(year / 1e6, 1)} mn · %${nf(share[line] * 100, 1)}</span>`;
      const sp = document.createElementNS(NS, 'svg'); sp.setAttribute('viewBox', '0 0 60 18'); sp.setAttribute('width', 60); sp.setAttribute('height', 18);
      const lo = Math.min(...months), hi = Math.max(...months);
      el('polyline', { points: months.map((v, i) => `${i * 60 / 11},${16 - (v - lo) / (hi - lo || 1) * 14}`).join(' '), fill: 'none', stroke: col[mode], 'stroke-width': 1.6 }, sp);
      row.querySelector('.spk').appendChild(sp);
      hover(row, `<b>${name(line)}</b><br>${fmt(year)} yolculuk<br>En yoğun ay ${AY[months.indexOf(hi)]}, en sakin ay ${AY[months.indexOf(lo)]}`);
      host.appendChild(row);
    });
  })();

  // 7. Districts, rail + sea stacked
  (function () {
    const ds = T.districts, W = 1000, rh = 24, L = 130, R = 90, Tp = 4, H = Tp + ds.length * rh + 10;
    const s = svg(document.getElementById('c-dist'), W, H), max = ds[0][1] + ds[0][2], x = v => v / max * (W - L - R);
    const TR = { USKUDAR: 'Üsküdar', KADIKOY: 'Kadıköy', SISLI: 'Şişli', BAKIRKOY: 'Bakırköy', BEYOGLU: 'Beyoğlu', UMRANIYE: 'Ümraniye',
      BAGCILAR: 'Bağcılar', BAYRAMPASA: 'Bayrampaşa', GUNGOREN: 'Güngören', EYUPSULTAN: 'Eyüpsultan', GAZIOSMANPASA: 'Gaziosmanpaşa',
      SARIYER: 'Sarıyer', BESIKTAS: 'Beşiktaş', FATIH: 'Fatih', MALTEPE: 'Maltepe', ZEYTINBURNU: 'Zeytinburnu', PENDIK: 'Pendik',
      KARTAL: 'Kartal', SULTANGAZI: 'Sultangazi', ESENLER: 'Esenler' };
    const name = d => TR[d] || d;
    ds.forEach(([d, rail, sea], i) => {
      const yy = Tp + i * rh;
      el('text', { x: L - 8, y: yy + 16, 'text-anchor': 'end' }, s).textContent = name(d);
      const a = el('rect', { x: L, y: yy + 4, width: x(rail), height: rh - 8, fill: C[1], rx: 3 }, s);
      const b = el('rect', { x: L + x(rail), y: yy + 4, width: Math.max(0, x(sea)), height: rh - 8, fill: C[2], rx: 3 }, s);
      [a, b].forEach(r => hover(r, `<b>${name(d)}</b><br>Raylı ${fmt(rail)}<br>Deniz ${fmt(sea)}`));
      el('text', { x: L + x(rail + sea) + 6, y: yy + 16 }, s).textContent = nf((rail + sea) / 1e6, 1) + ' mn';
    });
  })();

  // line map: highlight the station in view
  const sts = [...document.querySelectorAll('.station')], links = [...document.querySelectorAll('.lm-st')];
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    const i = sts.indexOf(e.target);
    sts.forEach((s, j) => s.classList.toggle('on', j === i));
    links.forEach((l, j) => l.classList.toggle('on', j === i));
  }), { rootMargin: '-40% 0px -55% 0px' });
  sts.forEach(s => io.observe(s));
})();
