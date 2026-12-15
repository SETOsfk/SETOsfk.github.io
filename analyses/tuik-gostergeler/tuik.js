/* TÜİK panosu: ortak çizim kodu. Ana sayfa ve konu sayfaları veri/*.json dosyalarını okur.
   Grafik türleri: cizgi (zaman serisi), cubuk (son dönem sıralaması), harita (il), piramit (yaş-cinsiyet). */
(function () {
  const AY = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
  const nf = (d) => new Intl.NumberFormat("tr-TR", { minimumFractionDigits: d, maximumFractionDigits: d });
  const css = (v, el = document.documentElement) => getComputedStyle(el).getPropertyValue(v).trim();
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // "2026-11" | "2026-Q3" | "2026-S1" | "2026" -> tarih + okunur ad
  function donem(p) {
    let m;
    if ((m = /^(\d{4})-(\d{2})$/.exec(p))) return { t: new Date(+m[1], +m[2] - 1), s: `${AY[+m[2] - 1]} ${m[1]}` };
    if ((m = /^(\d{4})-Q(\d)$/.exec(p))) return { t: new Date(+m[1], (+m[2] - 1) * 3 + 1), s: `${m[1]} ${m[2]}. çeyrek` };
    if ((m = /^(\d{4})-S(\d)$/.exec(p))) return { t: new Date(+m[1], (+m[2] - 1) * 6 + 2), s: `${m[1]} ${m[2]}. yarıyıl` };
    if ((m = /^(\d{4})$/.exec(p))) return { t: new Date(+m[1], 6), s: m[1] };
    return { t: new Date(p), s: p };
  }
  // büyük sayıları okunur kısalt: 86.092.168 -> 86,1 milyon
  function sayi(v, birim) {
    const a = Math.abs(v);
    let s;
    if (birim === "%" || birim === "‰") s = nf(1).format(v);
    else if (a >= 1e9) s = nf(1).format(v / 1e9) + " milyar";
    else if (a >= 1e6) s = nf(1).format(v / 1e6) + " milyon";
    else if (a >= 1e4) s = nf(0).format(v);
    else s = nf(a < 10 && v % 1 ? 2 : a < 100 && v % 1 ? 1 : 0).format(v);
    s = s.replace(/^-/, "−");
    if (birim === "%") return "%" + s;
    return birim && birim !== "sayı" ? `${s} ${birim}` : s;
  }
  const kisa = (v) => { const a = Math.abs(v); return (a >= 1e9 ? nf(1).format(v / 1e9) + " mr" : a >= 1e6 ? nf(1).format(v / 1e6) + " mn" : a >= 1e4 ? nf(0).format(v / 1e3) + " bin" : nf(a < 10 && v % 1 ? 1 : 0).format(v)).replace(/,0 /, " ").replace(/^-/, "−"); };

  // konu rengi + 6 uyumlu ton (çok serili grafikler için)
  // Çok serili grafikler için sabit sıralı, renk körlüğüne göre doğrulanmış palet. Tek seri konu rengini alır.
  const SLOT = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
  function C(el) { return { ink: css("--ink-2"), muted: css("--muted"), grid: css("--grid"), line: css("--line"), k: css("--k", el), surf: css("--surface"), mono: css("--f-ax") || "sans-serif" }; }

  function tip(box) {
    let t = box.querySelector(".tk-tip");
    if (!t) { t = document.createElement("div"); t.className = "tk-tip"; box.append(t); }
    return {
      show(x, y, html) { t.innerHTML = html; t.style.display = "block"; t.style.left = x + "px"; t.style.top = y + "px"; },
      hide() { t.style.display = "none"; },
    };
  }
  function lejant(box, ogeler, alt) {
    const lg = document.createElement("div"); lg.className = "tk-legend";
    if (alt) { lg.style.top = "auto"; lg.style.bottom = "0"; }
    lg.innerHTML = ogeler.map(([ad, renk, stil]) => `<span style="--c:${renk}"><i${stil ? ` style="${stil}"` : ""}></i>${esc(ad)}</span>`).join("");
    box.append(lg);
    return lg;
  }

  // ---------- çizgi ----------
  function cizgi(box, g, card) {
    const cok = g.veri.seriler.length > 1;
    const c = C(card), T = tip(box);
    // renk varlığa bağlı: Erkek/Kadın/Toplam her grafikte aynı renk
    const sabit = { Toplam: c.ink, Erkek: SLOT[0], Kadın: SLOT[1] }, kalan = SLOT.filter((r) => !g.veri.seriler.some((s) => sabit[s.ad] === r));
    let j = 0;
    const S = g.veri.seriler.map((s) => ({ ad: s.ad, kesik: s.kesik, renk: !cok ? c.k : s.kesik ? c.muted : sabit[s.ad] || kalan[j++ % kalan.length], d: s.noktalar.map(([p, v]) => ({ ...donem(p), p, v })) }));
    const lgH = cok ? lejant(box, S.map((s) => [s.ad, s.renk, s.kesik ? `background:repeating-linear-gradient(90deg,${s.renk} 0 4px,transparent 4px 6px);width:14px;height:3px;border-radius:1px` : ""])).offsetHeight + 8 : 0;
    const W = box.clientWidth - 20, H = Math.max(160, box.clientHeight - 4), M = { t: 10 + lgH, r: 58, b: 22, l: 42 };
    const etk = (v) => (g.birim === "%" || Math.abs(v) < 100 && v % 1 ? nf(1).format(v) : kisa(v));
    const all = S.flatMap((s) => s.d);
    const x = d3.scaleTime().domain(d3.extent(all, (d) => d.t)).range([M.l, W - M.r]);
    const lo = d3.min(all, (d) => d.v), hi = d3.max(all, (d) => d.v);
    const sifir = g.sifirdan !== false && lo >= 0 && (hi - lo) / hi > 0.35;
    const y = d3.scaleLinear().domain([sifir ? 0 : Math.min(lo, g.esik ?? lo), Math.max(hi, g.esik ?? hi)]).nice(4).range([H - M.b, M.t]);
    const svg = d3.select(box).insert("svg", ".tk-legend").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", g.baslik);
    const yt = y.ticks(4);
    M.l = 12 + 6.2 * d3.max(yt, (d) => kisa(d).length); x.range([M.l, W - M.r]);
    svg.append("g").selectAll("line").data(yt).join("line").attr("x1", M.l).attr("x2", W - M.r).attr("y1", y).attr("y2", y).attr("stroke", c.grid).attr("stroke-dasharray", (d) => (d === yt[0] ? null : "2 4"));
    svg.append("g").selectAll("text").data(yt).join("text").attr("x", M.l - 6).attr("y", (d) => y(d) + 3.5).attr("text-anchor", "end").attr("fill", c.muted).attr("font-family", c.mono).attr("font-size", 10.5).text(kisa);
    const xt = x.ticks(Math.max(2, Math.floor((W - M.l - M.r) / 70)));
    const uzun = (x.domain()[1] - x.domain()[0]) > 3 * 365 * 864e5;
    svg.append("g").selectAll("text").data(xt).join("text").attr("x", x).attr("y", H - 6).attr("text-anchor", "middle").attr("fill", c.muted).attr("font-family", c.mono).attr("font-size", 10.5).text((d) => (uzun ? d.getFullYear() : AY[d.getMonth()].slice(0, 3) + " " + String(d.getFullYear()).slice(2)));
    if (lo < 0) svg.append("line").attr("x1", M.l).attr("x2", W - M.r).attr("y1", y(0)).attr("y2", y(0)).attr("stroke", c.muted);
    if (g.esik != null) {
      svg.append("line").attr("x1", M.l).attr("x2", W - M.r).attr("y1", y(g.esik)).attr("y2", y(g.esik)).attr("stroke", c.muted).attr("stroke-dasharray", "4 4");
      svg.append("text").attr("x", W - M.r - 4).attr("text-anchor", "end").attr("y", y(g.esik) - 5).attr("paint-order", "stroke").attr("stroke", c.surf).attr("stroke-width", 3).attr("fill", c.muted).attr("font-family", c.mono).attr("font-size", 10.5).text(g.esik_adi || "");
    }
    const egri = d3.curveMonotoneX, line = d3.line().defined((d) => d.v != null).x((d) => x(d.t)).y((d) => y(d.v)).curve(egri);
    const gid = "gr-" + (g.id || Math.random().toString(36).slice(2)) + "-" + Math.round(W);
    const S0 = S.filter((s) => !s.kesik);
    const alanli = S0.length <= 2 ? S0 : [];
    const defs = svg.append("defs");
    alanli.forEach((s, i) => {
      const lg = defs.append("linearGradient").attr("id", gid + i).attr("x1", 0).attr("x2", 0).attr("y1", 0).attr("y2", 1);
      lg.append("stop").attr("offset", 0).attr("stop-color", s.renk).attr("stop-opacity", cok ? 0.16 : 0.32);
      lg.append("stop").attr("offset", 1).attr("stop-color", s.renk).attr("stop-opacity", 0);
      svg.append("path").datum(s.d).attr("fill", `url(#${gid}${i})`).attr("d", d3.area().defined((d) => d.v != null).x((d) => x(d.t)).y0(H - M.b).y1((d) => y(d.v)).curve(egri));
    });
    S.forEach((s) => svg.append("path").datum(s.d).attr("fill", "none").attr("stroke", s.renk).attr("stroke-width", s.kesik ? 2 : 2.6).attr("stroke-linejoin", "round").attr("stroke-linecap", "round").attr("stroke-dasharray", s.kesik ? "5 5" : null).attr("d", line));
    // seri sonlarında değer etiketi (çakışmayı it)
    const ends = S.map((s) => ({ s, y: y(s.d[s.d.length - 1].v), last: s.d[s.d.length - 1] })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
    ends.forEach((e) => {
      svg.append("circle").attr("cx", x(e.last.t)).attr("cy", y(e.last.v)).attr("r", 9).attr("fill", e.s.renk).attr("opacity", 0.18);
      svg.append("circle").attr("cx", x(e.last.t)).attr("cy", y(e.last.v)).attr("r", 4.5).attr("fill", e.s.renk).attr("stroke", c.surf).attr("stroke-width", 2);
      svg.append("text").attr("x", x(e.last.t) + 8).attr("y", e.y + 4).attr("font-family", c.mono).attr("font-size", 11).attr("font-weight", 600).attr("fill", c.ink).text(etk(e.last.v));
    });
    const dot = svg.append("g").style("display", "none");
    const vl = dot.append("line").attr("y1", M.t).attr("y2", H - M.b).attr("stroke", c.muted).attr("stroke-opacity", 0.5);
    const hn = S.map((s) => dot.append("circle").attr("r", 5).attr("fill", s.renk).attr("stroke", c.surf).attr("stroke-width", 2));
    const tarih = [...new Set(all.map((d) => +d.t))].sort((a, b) => a - b);
    svg.append("rect").attr("x", M.l).attr("y", M.t).attr("width", W - M.l - M.r).attr("height", H - M.t - M.b).attr("fill", "transparent")
      .on("pointermove", (e) => {
        const t = tarih[d3.bisector((d) => d).center(tarih, +x.invert(d3.pointer(e)[0]))];
        const satir = S.map((s) => [s, s.d.find((d) => +d.t === t)]).filter((z) => z[1]);
        if (!satir.length) return;
        dot.style("display", null); vl.attr("x1", x(t)).attr("x2", x(t));
        S.forEach((s, i) => { const d = s.d.find((z) => +z.t === t); hn[i].style("display", d ? null : "none"); if (d) hn[i].attr("cx", x(t)).attr("cy", y(d.v)); });
        const k = box.clientWidth ? (box.clientWidth - 20) / W : 1;
        T.show(10 + x(t) * k, d3.min(satir, (z) => y(z[1].v)) * k, `<b>${satir[0][1].s}</b><br>` + satir.map(([s, d]) => `${cok ? esc(s.ad) + ": " : ""}${sayi(d.v, g.birim)}`).join("<br>"));
      }).on("pointerleave", () => { dot.style("display", "none"); T.hide(); });
  }

  // ---------- çubuk ----------
  function cubuk(box, g, card) {
    const W = box.clientWidth - 20, Hk = Math.max(120, box.clientHeight - 4);
    const sigar = Math.max(3, Math.floor(Hk / 19)), K = g.veri.kategoriler.slice(0, sigar);
    const gap = 5, bh = Math.max(9, Math.min(26, Hk / K.length - gap)), fs = bh < 13 ? 10.5 : 12;
    const lw = Math.min(220, Math.max(110, W * 0.45)), M = { t: 2, r: 70, l: lw };
    const H = Math.max(Hk, M.t + K.length * (bh + gap));
    const c = C(card), T = tip(box);
    const x = d3.scaleLinear().domain([Math.min(0, d3.min(K, (d) => d[1])), d3.max(K, (d) => d[1])]).range([M.l, W - M.r]);
    const svg = d3.select(box).insert("svg", ".tk-tip").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", g.baslik);
    const r = svg.selectAll("g").data(K).join("g").attr("transform", (d, i) => `translate(0,${M.t + i * (bh + gap)})`);
    const kes = Math.floor(lw / (fs * 0.52));
    r.append("text").attr("x", M.l - 8).attr("y", bh / 2 + fs * 0.35).attr("text-anchor", "end").attr("font-size", fs).attr("font-family", c.mono).attr("fill", c.ink)
      .text((d) => (d[0].length > kes ? d[0].slice(0, kes - 1) + "…" : d[0])).append("title").text((d) => d[0]);
    const bid = "bg-" + (g.id || "x") + "-" + Math.round(W), bl = svg.append("defs").append("linearGradient").attr("id", bid);
    bl.append("stop").attr("offset", 0).attr("stop-color", c.k).attr("stop-opacity", 0.55);
    bl.append("stop").attr("offset", 1).attr("stop-color", c.k);
    r.append("rect").attr("x", M.l).attr("width", W - M.r - M.l).attr("height", bh).attr("rx", bh / 2).attr("fill", c.grid).attr("opacity", 0.7);
    r.append("path").attr("fill", (d) => (g.vurgu_kat && d[0] === g.vurgu_kat ? c.ink : `url(#${bid})`)).attr("d", (d) => {
      const x0 = x(Math.min(0, d[1])), w = Math.max(1, Math.abs(x(d[1]) - x(0))), rr = Math.min(bh / 2, w / 2);
      return d[1] >= 0 ? `M${x0},0h${w - rr}a${rr},${rr} 0 0 1 ${rr},${rr}v${bh - 2 * rr}a${rr},${rr} 0 0 1 -${rr},${rr}h-${w - rr}z`
        : `M${x0 + w},0h-${w - rr}a${rr},${rr} 0 0 0 -${rr},${rr}v${bh - 2 * rr}a${rr},${rr} 0 0 0 ${rr},${rr}h${w - rr}z`;
    });
    r.append("text").attr("x", (d) => x(Math.max(0, d[1])) + 7).attr("y", bh / 2 + fs * 0.35).attr("font-family", c.mono).attr("font-size", fs - 0.5).attr("font-weight", 600).attr("fill", c.ink).text((d) => kisa(d[1]));
    if (x.domain()[0] < 0) svg.append("line").attr("x1", x(0)).attr("x2", x(0)).attr("y1", 0).attr("y2", H).attr("stroke", c.muted);
    r.append("rect").attr("x", 0).attr("width", W).attr("y", -gap / 2).attr("height", bh + gap).attr("fill", "transparent")
      .on("pointermove", (e, d) => { const [mx, my] = d3.pointer(e, box); T.show(mx, my, `<b>${esc(d[0])}</b><br>${sayi(d[1], g.birim)} · ${donem(g.veri.donem).s}`); }).on("pointerleave", T.hide);
  }

  // ---------- harita ----------
  const norm = (s) => s.toLocaleLowerCase("tr").replace(/[^a-zçğıöşü]/g, "").replace(/^afyon$/, "afyonkarahisar").replace("kahramanmaras", "kahramanmaraş");
  let GEO;
  async function harita(box, g, card) {
    GEO = GEO || (await fetch(TK.kok + "il.json").then((r) => r.json()));
    const yan = box.clientWidth > 560 ? 190 : 0, c = C(card), T = tip(box);
    const W = box.clientWidth - 20 - yan, H = Math.max(150, box.clientHeight - 26);
    if (yan) {
      const il = g.veri.iller, sat = (d, i) => `<li><span>${i}. ${esc(d[1])}</span><b>${g.birim === "%" ? "%" : ""}${kisa(d[2]) === nf(0).format(d[2]) && d[2] % 1 ? nf(2).format(d[2]) : kisa(d[2])}</b></li>`;
      const r = document.createElement("div"); r.className = "tk-rank";
      r.innerHTML = `<h4>En yüksek 5 il</h4><ol>${il.slice(0, 5).map((d, i) => sat(d, i + 1)).join("")}</ol><h4>En düşük 5 il</h4><ol>${il.slice(-5).map((d, i) => sat(d, il.length - 4 + i)).join("")}</ol>`;
      box.append(r);
    }
    const deg = new Map(g.veri.iller.map(([kod, ad, v]) => [norm(ad), { ad, v }]));
    const vals = g.veri.iller.map((d) => d[2]);
    const col = d3.scaleQuantile().domain(vals).range(d3.quantize(d3.interpolateRgb(css("--grid"), c.k), 6).slice(1));
    const pr = d3.geoMercator().fitExtent([[0, 4], [W, H]], GEO), path = d3.geoPath(pr);
    const svg = d3.select(box).insert("svg", ".tk-tip").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", g.baslik).style("height", H + "px").style("width", W + "px");
    svg.append("g").selectAll("path").data(GEO.features).join("path").attr("d", path).attr("stroke", c.surf).attr("stroke-width", 0.8)
      .attr("fill", (f) => { const d = deg.get(norm(f.properties.ad)); return d ? col(d.v) : c.grid; })
      .on("pointermove", (e, f) => { const d = deg.get(norm(f.properties.ad)), [mx, my] = d3.pointer(e, box); d3.select(e.currentTarget).attr("stroke", c.ink).raise(); T.show(mx, my, `<b>${esc(f.properties.ad)}</b><br>${d ? sayi(d.v, g.birim) : "veri yok"}`); })
      .on("pointerleave", (e) => { d3.select(e.currentTarget).attr("stroke", c.surf); T.hide(); });
    const q = [d3.min(vals), ...col.quantiles(), d3.max(vals)];
    lejant(box, col.range().map((r, i) => [`${kisa(q[i])}–${kisa(q[i + 1])}`, r, "height:10px;width:16px"]), true).style.right = yan + 16 + "px";
  }

  // ---------- piramit ----------
  function piramit(box, g, card) {
    const v = g.veri, W = box.clientWidth - 20, H = Math.max(160, box.clientHeight - 4), n = v.yaslar.length, bh = (H - 24) / n - 2;
    const c = C(card), T = tip(box), mid = W / 2, lab = 44;
    const tot = d3.sum(v.erkek) + d3.sum(v.kadin), mx = d3.max([...v.erkek, ...v.kadin]);
    const x = d3.scaleLinear().domain([0, mx]).range([0, mid - lab / 2 - 8]);
    const svg = d3.select(box).insert("svg", ".tk-tip").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", g.baslik);
    v.yaslar.forEach((y, i) => {
      const yy = H - 22 - (i + 1) * (bh + 2), e = v.erkek[i], k = v.kadin[i];
      svg.append("rect").attr("x", mid - lab / 2 - x(e)).attr("y", yy).attr("width", x(e)).attr("height", bh).attr("rx", Math.min(3, bh / 2)).attr("fill", SLOT[0]);
      svg.append("rect").attr("x", mid + lab / 2).attr("y", yy).attr("width", x(k)).attr("height", bh).attr("rx", Math.min(3, bh / 2)).attr("fill", SLOT[1]);
      svg.append("text").attr("x", mid).attr("y", yy + bh / 2 + 3.5).attr("text-anchor", "middle").attr("font-family", c.mono).attr("font-size", 9.5).attr("fill", c.muted).text(y);
      svg.append("rect").attr("x", 0).attr("y", yy).attr("width", W).attr("height", bh + 2).attr("fill", "transparent")
        .on("pointermove", (ev) => { const [a, b] = d3.pointer(ev, box); T.show(a, b, `<b>${esc(y)} yaş</b><br>Erkek: ${sayi(e)}<br>Kadın: ${sayi(k)}<br>Nüfusun %${nf(1).format(((e + k) / tot) * 100)} kadarı`); })
        .on("pointerleave", T.hide);
    });
    svg.append("text").attr("x", mid - lab / 2 - 4).attr("y", H - 6).attr("text-anchor", "end").attr("font-family", c.mono).attr("font-size", 11).attr("fill", c.ink).text("◀ Erkek");
    svg.append("text").attr("x", mid + lab / 2 + 4).attr("y", H - 6).attr("font-family", c.mono).attr("font-size", 11).attr("fill", c.ink).text("Kadın ▶");
  }

  const CIZ = { cizgi, cubuk, harita, piramit };

  // ---------- gösterge kartı (KPI) ----------
  const kpiBirim = (b) => (["%", "‰", "$", "TL", "kg", "yıl", "ton", "litre", "çocuk"].includes(b) ? b : "");
  const oncekiYil = (p) => p.replace(/^(\d{4})/, (y) => String(+y - 1));
  function kpi(g) {
    const v = g.veri;
    if (g.tur === "cizgi") {
      let n;
      if (g.kpi_toplam) {
        const m = new Map();
        v.seriler.forEach((s) => s.noktalar.forEach(([p, x]) => m.set(p, (m.get(p) || 0) + x)));
        n = [...m].sort((a, b) => (a[0] < b[0] ? -1 : 1));
      } else n = (v.seriler.find((z) => z.ad === g.vurgu) || v.seriler[0]).noktalar;
      const [p, x] = n[n.length - 1], o = n.find((z) => z[0] === oncekiYil(p));
      let fark = "";
      if (o) {
        const d = g.birim === "%" ? x - o[1] : ((x - o[1]) / Math.abs(o[1])) * 100, ok = d > 0 ? "▲" : d < 0 ? "▼" : "■";
        const durum = !g.yon || Math.abs(d) < 0.05 ? "notr" : d * g.yon > 0 ? "iyi" : "kotu";
        fark = `<b class="d ${durum}" title="${durum === "iyi" ? "Olumlu yönde değişim" : durum === "kotu" ? "Olumsuz yönde değişim" : "Yön yorumu yok"}">${ok} ${g.birim === "%" ? nf(1).format(Math.abs(d)) + " puan" : "%" + nf(1).format(Math.abs(d))}</b> bir yılda · `;
      }
      return { v: sayi(x, kpiBirim(g.birim)), ctx: `${fark}${donem(p).s}`, seri: n.slice(-36) };
    }
    if (g.tur === "cubuk") {
      const [ad, x] = v.kategoriler[0];
      if (g.kpi_pay) { const t = d3.sum(v.kategoriler, (d) => d[1]); return { v: "%" + nf(0).format((x / t) * 100), ctx: `<b>${esc(ad)}</b> · ${donem(v.donem).s}` }; }
      return { v: sayi(x, kpiBirim(g.birim)), ctx: `<b>${esc(ad)}</b> · ${donem(v.donem).s}` };
    }
    if (g.tur === "harita") return { v: esc(v.iller[0][1]), ctx: `<b>${sayi(v.iller[0][2], g.birim)}</b> · ${donem(v.donem).s}` };
    return null;
  }
  function spark(seri, renk) {
    if (!seri || seri.length < 2) return "";
    const W = 200, H = 30, x = d3.scaleLinear().domain([0, seri.length - 1]).range([2, W - 4]), y = d3.scaleLinear().domain(d3.extent(seri, (p) => p[1])).range([H - 4, 4]);
    const p = d3.line().x((_, i) => x(i)).y((q) => y(q[1]))(seri);
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${p}" fill="none" stroke="${renk}" stroke-width="1.8" vector-effect="non-scaling-stroke"/></svg>`;
  }
  function kpiKart(g, renk, etiket, href, ust) {
    const k = kpi(g);
    if (!k) return "";
    const tag = href ? "a" : "div";
    return `<${tag} class="kpi" style="--c:${renk}"${href ? ` href="${href}"` : ""} title="${esc(g.baslik)}">${ust ? `<span class="ust">${esc(ust)}</span>` : ""}<span class="lab">${esc(etiket)}</span><span class="val">${k.v}</span><span class="ctx">${k.ctx}</span>${spark(k.seri, renk)}</${tag}>`;
  }

  function tabloHTML(g) {
    const v = g.veri;
    let bas, sat;
    if (g.tur === "cizgi") { bas = ["Dönem", ...v.seriler.map((s) => s.ad)]; const ps = [...new Set(v.seriler.flatMap((s) => s.noktalar.map((n) => n[0])))].sort().reverse(); sat = ps.map((p) => [donem(p).s, ...v.seriler.map((s) => { const n = s.noktalar.find((z) => z[0] === p); return n ? sayi(n[1], g.birim) : "–"; })]); }
    else if (g.tur === "cubuk") { bas = ["", "Değer"]; sat = v.kategoriler.map(([k, x]) => [k, sayi(x, g.birim)]); }
    else if (g.tur === "harita") { bas = ["İl", "Değer"]; sat = v.iller.map(([, a, x]) => [a, sayi(x, g.birim)]); }
    else { bas = ["Yaş", "Erkek", "Kadın"]; sat = v.yaslar.map((y, i) => [y, sayi(v.erkek[i]), sayi(v.kadin[i])]).reverse(); }
    return `<table><thead><tr>${bas.map((b) => `<th>${esc(b)}</th>`).join("")}</tr></thead><tbody>${sat.map((r) => `<tr>${r.map((x, i) => `<td${i ? ' class="n"' : ""}>${esc(x)}</td>`).join("")}</tr>`).join("")}</tbody></table>`;
  }

  // grafiği başlık ve kaynakla birlikte PNG yap
  function png(card, g) {
    const src = card.querySelector(".ch > svg"), [, , W, H] = src.getAttribute("viewBox").split(" ").map(Number);
    const ust = 58, alt = 40, NS = "http://www.w3.org/2000/svg", out = document.createElementNS(NS, "svg");
    out.setAttribute("xmlns", NS); out.setAttribute("width", W + 40); out.setAttribute("height", H + ust + alt);
    const lg = [...card.querySelectorAll(".tk-legend span")].map((s, i) => `<rect x="${20 + i * 130}" y="${ust - 14}" width="10" height="4" fill="${s.style.getPropertyValue("--c")}"/><text x="${34 + i * 130}" y="${ust - 9}" font-family="sans-serif" font-size="11" fill="${css("--ink-2")}">${esc(s.textContent)}</text>`).join("");
    out.innerHTML = `<rect width="100%" height="100%" fill="${css("--surface")}"/><rect width="6" height="100%" fill="${css("--k", card)}"/>` +
      `<text x="20" y="28" font-family="sans-serif" font-size="17" font-weight="600" fill="${css("--ink")}">${esc(g.baslik)}</text>${lg}` +
      `<g transform="translate(20,${ust})">${src.innerHTML}</g>` +
      `<text x="20" y="${H + ust + 26}" font-family="sans-serif" font-size="11" fill="${css("--muted")}">Kaynak: TÜİK, ${esc(g.kaynak)} (${g.akis}) · setosfk.github.io/analyses/tuik-gostergeler</text>`;
    const img = new Image();
    img.onload = () => { const s = 2, cv = document.createElement("canvas"); cv.width = (W + 40) * s; cv.height = (H + ust + alt) * s; const x = cv.getContext("2d"); x.scale(s, s); x.drawImage(img, 0, 0); const a = document.createElement("a"); a.download = `tuik-${g.id}.png`; a.href = cv.toDataURL("image/png"); a.click(); };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(out));
  }

  const IKON_TABLO = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="2" y="2.5" width="12" height="11" rx="1.5"/><path d="M2 6h12M2 9.5h12M6.5 6v7.5"/></svg>';
  function kutu(g, konu, renk) {
    const el = document.createElement("article");
    el.className = "tile" + (g.tur === "harita" || g.tur === "piramit" ? " harita" : g.genis ? " genis" : "");
    el.id = g.id;
    if (renk) el.style.setProperty("--k", renk);
    const dosya = `${TK.kok}veri/${konu}/${g.id}`;
    el.innerHTML = `<header><div><h3>${esc(g.baslik)}</h3><p class="cevap">${g.ozet || esc(g.alt || "")}</p></div>
        <div class="ic"><button type="button" class="tb" aria-pressed="false" title="Tabloyu göster" aria-label="Tabloyu göster">${IKON_TABLO}</button><a href="#${g.id}" title="Bu grafiğin bağlantısı" aria-label="Bu grafiğin bağlantısı">#</a></div></header>
      <div class="ch"></div>
      <div class="tbl">${tabloHTML(g)}</div>
      <footer><span class="src" title="${esc(g.alt || "")} Kaynak: TÜİK, ${esc(g.kaynak)} (${g.akis})">${g.ozet && g.alt ? esc(g.alt) + " " : ""}Kaynak: TÜİK, ${esc(g.kaynak)}</span>
        <span class="dl" aria-label="Bu veriyi indir"><a href="${dosya}.csv" download>CSV</a><a href="${dosya}.xlsx" download>Excel</a><button type="button" class="pn">PNG</button></span></footer>`;
    el.querySelector(".pn").onclick = () => png(el, g);
    el.querySelector(".tb").onclick = (e) => { const on = el.classList.toggle("tablo"); e.currentTarget.setAttribute("aria-pressed", on); };
    return el;
  }
  function ciz(el, g) {
    const box = el.querySelector(".ch");
    box.querySelectorAll("svg,.tk-legend,.tk-rank").forEach((n) => n.remove());
    CIZ[g.tur](box, g, el);
  }

  // ---------- kabuk ----------
  function saat(iso) { return new Date(iso.replace("Z", ":00Z")).toLocaleString("tr-TR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Istanbul" }); }
  function menu(O, aktif) {
    arama();
    document.getElementById("menu").innerHTML = `<button type="button" class="ara-btn" onclick="TK.ara()" title="Ara (⌘K)"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m13 13 4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span>Ara</span><kbd>⌘K</kbd></button>` +
      `<a href="${TK.kok}" style="--c:var(--ink-2)"${aktif ? "" : ' aria-current="page"'} title="Genel bakış"><i></i><span>Genel bakış</span></a>` +
      `<a href="${TK.kok}analizler/" style="--c:var(--ink-2)"${aktif === "analizler" ? ' aria-current="page"' : ""} title="Analizler ve ön görüler"><i class="yildiz"></i><span>Analizler ve ön görüler</span></a>` +
      `<a href="${TK.kok}olustur/" style="--c:var(--ink-2)"${aktif === "olustur" ? ' aria-current="page"' : ""} title="Karşılaştır ve rapor oluştur"><i class="arti"></i><span>Karşılaştır ve rapor</span></a><hr>` +
      O.konular.map((k) => `<a href="${TK.kok}${k.id}/" style="--c:${k.renk}"${k.id === aktif ? ' aria-current="page"' : ""} title="${esc(k.ad)}"><i></i><span>${esc(k.ad)}</span></a>`).join("");
    document.querySelector('#menu [aria-current="page"]')?.scrollIntoView({ inline: "center", block: "nearest" });
  }
  function panel() {
    const b = document.getElementById("daralt"), app = document.querySelector(".app");
    const ayarla = (dar) => { app.classList.toggle("dar", dar); b.setAttribute("aria-expanded", !dar); b.title = b.ariaLabel = dar ? "Menüyü aç" : "Menüyü daralt"; };
    let dar = false; try { dar = localStorage.getItem("tk-dar") === "1"; } catch (e) {}
    ayarla(dar && innerWidth > 860);
    b.onclick = () => { dar = !app.classList.contains("dar"); ayarla(dar); try { localStorage.setItem("tk-dar", dar ? "1" : "0"); } catch (e) {} setTimeout(() => dispatchEvent(new Event("resize")), 220); };
  }
  function tema() {
    panel();
    const b = document.getElementById("tema");
    const ayarla = () => { const d = document.documentElement.getAttribute("data-theme") === "dark"; b.textContent = d ? "Açık tema" : "Koyu tema"; };
    ayarla();
    b.onclick = () => {
      const d = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", d); try { localStorage.setItem("pd-theme", d); } catch (e) {}
      ayarla(); dispatchEvent(new Event("tk-tema"));
    };
  }
  function cizdir(kutular) {
    const hepsi = () => kutular.forEach(([el, g]) => { if (el.offsetParent) ciz(el, g); });
    hepsi();
    let t; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(hepsi, 150); });
    addEventListener("tk-tema", hepsi);
  }
  // bölüm başlığı: okuru adım adım götüren numaralı başlıklar
  function bolum(el, no, baslik, alt, link) {
    const h = document.createElement("h2"); h.className = "bolum";
    h.innerHTML = `<span class="no">${no}</span>${baslik}${link || ""}`;
    el.before(h);
    if (alt) { const p = document.createElement("p"); p.className = "bolum-alt"; p.textContent = alt; el.before(p); }
  }
  function ustYazi(metin) { const h = document.querySelector(".bar h1"); h.insertAdjacentHTML("beforebegin", `<span class="ust-yazi">${metin}</span>`); }
  function anlatim(grid, maddeler) {
    const s = document.createElement("section"); s.className = "anlat-blok";
    s.innerHTML = `<ol>${maddeler.map((m) => `<li${m.renk ? ` style="--c:${m.renk}"` : ""}><span>${m.konu ? `<span class="konu">${esc(m.konu)}</span>` : ""}${m.href ? `<a href="${m.href}">${m.metin}</a>` : m.metin}</span></li>`).join("")}</ol>`;
    grid.before(s);
    return s;
  }

  async function konuSayfasi(id) {
    const [K, O] = await Promise.all([fetch(`${TK.kok}veri/${id}.json`, { cache: "no-cache" }).then((r) => r.json()), fetch(`${TK.kok}veri/ozet.json`, { cache: "no-cache" }).then((r) => r.json())]);
    menu(O, id); tema();
    document.getElementById("guncel").textContent = "Güncellendi: " + saat(K.guncellendi);
    document.getElementById("say").textContent = `${K.grafikler.length} grafik · ${K.tum_setler.length} veri seti`;
    document.getElementById("kpis").innerHTML = K.grafikler.filter((g) => g.kpi).slice(0, 6).map((g) => kpiKart(g, K.renk, g.kpi, "#" + g.id)).join("");
    ustYazi("TÜİK verileriyle Türkiye · Konu");
    const grid = document.getElementById("grid"); grid.innerHTML = "";
    const kpis = document.getElementById("kpis");
    bolum(kpis, "01", "Bir bakışta", "En önemli göstergeler ve bir yıl önceye göre değişimleri. Yeşil iyi yönde, kırmızı kötü yönde değişim demek.");
    // ponytail: ayrı "Kısaca" listesi yok; her grafiğin başında kendi cümlesi var, tekrar olmasın
    try {
      const A = await fetch(`${TK.kok}veri/analizler.json`, { cache: "no-cache" }).then((r) => r.json());
      const bu = A.analizler.filter((a) => a.konu === id);
      if (bu.length) {
        const on = document.createElement("section"); on.className = "grid"; grid.before(on);
        const kut = bu.map((a) => { const [el, g] = analizKart(a, O, true); el.classList.add("yarim"); on.append(el); return [el, g]; });
        bolum(on, "", "Analiz ve ön görü", "Bu konunun verileri başka verilerle birlikte okununca çıkanlar.", `<a href="${TK.kok}analizler/#konu=${id}">Tüm analizler →</a>`);
        cizdir(kut);
      }
    } catch (e) {}
    bolum(grid, "02", "Grafikler ne anlatıyor?", "Her grafiğin başında ana bulgusu yazar, altında kaynağı. Verisini CSV, Excel ya da PNG olarak indirebilirsin.");
    const kutular = K.grafikler.map((g) => { const el = kutu(g, id); grid.append(el); return [el, g]; });
    cizdir(kutular);
    const var_ = new Set(K.grafikler.map((g) => g.akis));
    document.getElementById("setler").innerHTML = K.tum_setler.map((s) => `<li class="${var_.has(s.id) ? "var" : ""}">${esc(s.ad)}<code>${s.id}</code></li>`).join("");
    if (location.hash === "#setler") document.querySelector(".setler").open = true;
    if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
  }

  function analizKart(a, O, kisa) {
    const k = O.konular.find((x) => x.id === a.konu) || { renk: css("--ink-2"), ad: "" };
    const el = document.createElement("article");
    el.className = "tile analiz" + (kisa ? "" : " genis");
    el.id = "a-" + a.id; el.style.setProperty("--k", k.renk);
    el.innerHTML = `<header><div><span class="etiket"><i></i>${esc(k.ad)}</span><h3>${esc(a.baslik)}</h3></div>
        <div class="ic"><button type="button" class="tb" aria-pressed="false" title="Tabloyu göster" aria-label="Tabloyu göster">${IKON_TABLO}</button><a href="${TK.kok}analizler/#a-${a.id}" title="Bu analizin bağlantısı" aria-label="Bu analizin bağlantısı">#</a></div></header>
      <div class="govde"><div class="metin"><p class="bulgu">${a.bulgu}</p><div class="ongoru"><b>Ön görü</b><p>${a.ongoru}</p></div>${kisa ? "" : `<details class="yontem"><summary>Nasıl hesaplandı?</summary><p>${esc(a.yontem)}</p></details>`}</div><div class="ch"></div></div>
      <div class="tbl">${tabloHTML(a.grafik)}</div>
      <footer><span class="src">Kaynak: TÜİK, ${a.kaynaklar.map((x) => esc(x.ad)).join("; ")}</span><span class="dl">${a.kaynaklar.map((x, i) => `<a href="${TK.kok}${x.konu}/#${x.grafik}" title="Bu veriyi ilgili sayfada gör ve indir: ${esc(x.ad)}">Veri${a.kaynaklar.length > 1 ? " " + (i + 1) : ""}</a>`).join("")}<button type="button" class="pn">PNG</button></span></footer>`;
    const g = { ...a.grafik, baslik: a.baslik, kaynak: a.kaynaklar.map((x) => x.ad).join("; "), akis: a.kaynaklar.map((x) => x.akis).join(", "), id: a.id };
    el.querySelector(".pn").onclick = () => png(el, g);
    el.querySelector(".tb").onclick = (e) => { const on = el.classList.toggle("tablo"); e.currentTarget.setAttribute("aria-pressed", on); };
    return [el, g];
  }
  async function analizSayfasi() {
    const [A, O] = await Promise.all([fetch(`${TK.kok}veri/analizler.json`, { cache: "no-cache" }).then((r) => r.json()), fetch(`${TK.kok}veri/ozet.json`, { cache: "no-cache" }).then((r) => r.json())]);
    menu(O, "analizler"); tema();
    document.getElementById("guncel").textContent = "Güncellendi: " + saat(O.guncellendi);
    document.getElementById("say").textContent = `${A.analizler.length} analiz`;
    document.getElementById("kpis").remove();
    ustYazi("TÜİK verileriyle Türkiye · Analiz");
    const grid = document.getElementById("grid"); grid.innerHTML = "";
    const kutular = A.analizler.map((a) => { const [el, g] = analizKart(a, O, false); el.classList.replace("genis", "yarim"); el.dataset.konu = a.konu; grid.append(el); return [el, g]; });
    // konu seçici: kullanıcı ilgilendiği alanı seçer, yalnızca o konunun analizleri kalır
    const konular = O.konular.filter((k) => A.analizler.some((a) => a.konu === k.id));
    const sec = document.createElement("div"); sec.className = "secici"; sec.setAttribute("role", "group"); sec.ariaLabel = "Konuya göre süz";
    sec.innerHTML = `<button type="button" data-k="" style="--c:var(--ink)">Tümü <span>${A.analizler.length}</span></button>` +
      konular.map((k) => `<button type="button" data-k="${k.id}" style="--c:${k.renk}"><i></i>${esc(k.ad)} <span>${A.analizler.filter((a) => a.konu === k.id).length}</span></button>`).join("");
    grid.before(sec);
    bolum(sec, "", "İlgilendiğin konuyu seç", "Her kart iki şey söyler: veriler birlikte okununca ne görülüyor ve bu gidişle ne bekleniyor. Ön görüler resmî tahmin değildir.");
    const sur = (k) => {
      sec.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.k === k));
      kutular.forEach(([el]) => el.classList.toggle("gizli", !!k && el.dataset.konu !== k));
      history.replaceState(null, "", k ? "#konu=" + k : location.pathname);
      dispatchEvent(new Event("resize"));
    };
    sec.onclick = (e) => { const b = e.target.closest("button"); if (b) sur(b.dataset.k); };
    const ilk = /konu=([\w-]+)/.exec(location.hash);
    sur(ilk && konular.some((k) => k.id === ilk[1]) ? ilk[1] : "");
    cizdir(kutular);
    document.querySelector(".setler")?.remove();
    if (location.hash.startsWith("#a-")) document.querySelector(location.hash)?.scrollIntoView();
  }

  async function anaSayfa() {
    const O = await fetch(`${TK.kok}veri/ozet.json`, { cache: "no-cache" }).then((r) => r.json());
    menu(O, null); tema();
    document.getElementById("guncel").textContent = "Güncellendi: " + saat(O.guncellendi);
    document.getElementById("say").textContent = `${O.konular.length} konu · ${O.konular.reduce((a, k) => a + k.grafik_sayisi, 0)} grafik · ${O.konular.reduce((a, k) => a + k.set_sayisi, 0)} veri seti`;
    const V = O.konular.filter((k) => k.vitrin);
    ustYazi("Resmî istatistikler, sade bir dille");
    document.querySelector(".bar p").insertAdjacentHTML("afterend", `<button type="button" class="buyuk-ara" onclick="TK.ara()"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m13 13 4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span>Ne merak ediyorsun? Enflasyon, konut, işsizlik, nüfus…</span><kbd>⌘K</kbd></button><a class="buyuk-kars" href="olustur/">İki göstergeyi karşılaştır ve rapor oluştur →</a>`);
    const kpis = document.getElementById("kpis");
    kpis.innerHTML = V.map((k) => kpiKart(k.vitrin, k.renk, k.vitrin.kpi || k.vitrin.baslik, `${k.id}/`, k.ad)).join("");
    bolum(kpis, "01", "Türkiye bir bakışta", "Her konudan bir temel gösterge. Karta tıklayınca o konunun sayfası açılır.");
    try {
      const A = await fetch(`${TK.kok}veri/analizler.json`, { cache: "no-cache" }).then((r) => r.json());
      const on = document.getElementById("onegorus");
      on.innerHTML = `<div class="grid"></div>`;
      bolum(on.firstChild, "02", "Verileri birlikte okuyunca", "Farklı veri setlerini yan yana koyduğumuzda çıkan bulgular ve basit ön görüler.", `<a href="analizler/">Tüm analizler (${A.analizler.length}) →</a>`);
      const kut = A.analizler.slice(0, 3).map((a) => { const [el, g] = analizKart(a, O, true); on.querySelector(".grid").append(el); return [el, g]; });
      cizdir(kut);
    } catch (e) {}
    const grid = document.getElementById("grid");
    grid.innerHTML = "";
    const ak = anlatim(grid, V.filter((k) => k.kisaca[0]).map((k) => ({ metin: k.kisaca[0], konu: k.ad, renk: k.renk, href: `${k.id}/` })));
    bolum(ak, "03", "Her konudan bir cümle", "Konu sayfasına gitmek için cümleye tıkla.");
    bolum(grid, "04", "Konu konu grafikler", "Her konunun vitrin grafiği. Ayrıntı için sağ üstteki oka tıkla.");
    const kutular = V.map((k) => { const el = kutu(k.vitrin, k.id, k.renk); el.querySelector(".ic a").href = `${k.id}/`; el.querySelector(".ic a").title = el.querySelector(".ic a").ariaLabel = `${k.ad} sayfasına git`; el.querySelector(".ic a").textContent = "→"; grid.append(el); return [el, k.vitrin]; });
    cizdir(kutular);
  }

  // =================== katalog: tüm konuların grafikleri ve zaman serisi göstergeleri ===================
  let KAT;
  async function katalog() {
    if (KAT) return KAT;
    const al = (u) => fetch(TK.kok + u, { cache: "no-cache" }).then((r) => r.json());
    const O = await al("veri/ozet.json");
    const K = (await Promise.all(O.konular.map((k) => al(`veri/${k.id}.json`).catch(() => null)))).filter(Boolean);
    let A = [], MD = []; try { A = (await al("veri/analizler.json")).analizler; } catch (e) {}
    try { MD = await al("veri/tufe-maddeler.json"); } catch (e) {}
    let DZ = []; try { DZ = await al("veri/dizin.json"); } catch (e) {}
    const metrik = [];
    K.forEach((k) => k.grafikler.forEach((g) => {
      if (g.tur !== "cizgi") return;
      const ana = g.kpi || g.baslik, SS = g.veri.seriler;
      const ekle = (id, ad, n) => metrik.push({ id, ad, konu: k, g, n, birim: g.birim || "", fr: frek(n[0][0]) });
      const konu_ = (g.alt || ana).split(/[,(.:]/)[0].trim();
      SS.forEach((s, i) => { if (!s.kesik) ekle(`${k.id}.${g.id}.${i}`, SS.length > 1 && s.ad ? `${konu_}: ${s.ad}` : ana, s.noktalar); });
      if (g.kpi_toplam) {
        const m = new Map(), say = new Map(); SS.forEach((s) => s.noktalar.forEach(([p, x]) => { m.set(p, (m.get(p) || 0) + x); say.set(p, (say.get(p) || 0) + 1); }));
        ekle(`${k.id}.${g.id}.t`, `${konu_} (toplam)`, [...m].filter(([p]) => say.get(p) === SS.length).sort((a, b) => (a[0] < b[0] ? -1 : 1))); // yalnızca tüm serilerin olduğu dönemler
      }
    }));
    KAT = { O, K, A, metrik, MD, DZ };
    return KAT;
  }

  // =================== arama (⌘K veya /) ===================
  const nrm = (s) => String(s).replace(/<[^>]+>/g, "").toLocaleLowerCase("tr").replace(/ı/g, "i").normalize("NFD").replace(/[̀-ͯ]/g, "");
  // gündelik kelime -> TÜİK terimi (ponytail: küçük el yazımı sözlük; arama kayıtlarına göre büyütülebilir)
  const ES = { ev: ["konut", "ev"], araba: ["otomobil", "arac"], araç: ["arac", "otomobil"], zam: ["enflasyon", "fiyat"], pahalilik: ["enflasyon", "fiyat"], maas: ["gelir", "kazanc"], is: ["isgucu", "issiz", "istihdam", "is "], issiz: ["issiz"], benzin: ["benzin", "akaryakit"], dogalgaz: ["dogal gaz"], elektrik: ["elektrik"], bebek: ["dogum", "dogurgan"], yasli: ["yasli", "65 yas", "yaslanma"], turist: ["turizm", "ziyaretci"], kaza: ["kaza", "trafik"], ihracat: ["ihracat"], okul: ["egitim", "universite", "okul"], cop: ["atik"], hava: ["sera gazi", "emisyon"] };
  function eslesir(metin, q) {
    const h = nrm(metin), T = nrm(q).split(/\s+/).filter(Boolean);
    if (!T.length) return 0;
    let puan = 0;
    for (const t of T) {
      const alt = ES[t] || ES[t.replace(/(lar|ler|i|u|si|su|in|un)$/, "")] || [t];
      const k = alt.map((a) => h.indexOf(a)).filter((i) => i >= 0);
      if (!k.length) return 0;
      puan += 1 + (Math.min(...k) < 60 ? 1 : 0);
    }
    return puan;
  }
  function arama() {
    if (document.getElementById("ara")) return;
    const d = document.createElement("dialog"); d.id = "ara"; d.className = "ara";
    d.innerHTML = `<form method="dialog" class="ara-ust"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m13 13 4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><input type="search" placeholder="Ne merak ediyorsun? Enflasyon, konut, işsizlik, nüfus…" aria-label="Göstergelerde ara" autocomplete="off"><button value="kapat" aria-label="Kapat">esc</button></form><div class="ara-sonuc" role="listbox"></div><p class="ara-alt">↑ ↓ ile gez, Enter ile aç · Karşılaştır ile iki göstergeyi yan yana koy</p>`;
    document.body.append(d);
    const inp = d.querySelector("input"), out = d.querySelector(".ara-sonuc");
    let sec = 0, liste = [], SON = [];
    // sonuç seçilince sayfadan ayrılmadan küçük bir pencerede grafiği göster
    const ac_ = (el) => {
      const s = el.dataset.i != null ? SON[+el.dataset.i] : null;
      if (s && (s.g || s.madde)) { d.close(); onizle(s); return true; }
      if (s && s.dset) { d.close(); setOnizle(s.dset, inp.value); return true; }
      location.href = el.dataset.href || el.href; d.close(); return true;
    };
    const ciz_ = async () => {
      const q = inp.value.trim(), K = await katalog(), S = [];
      if (!q) {
        out.innerHTML = `<h4>Konular</h4>` + K.O.konular.map((k) => `<a class="ara-k" role="option" href="${TK.kok}${k.id}/" style="--c:${k.renk}"><i></i><b>${esc(k.ad)}</b><span>${esc(k.giris)}</span></a>`).join("");
      } else {
        K.K.forEach((k) => k.grafikler.forEach((g) => { const p = eslesir(`${g.baslik} ${g.kpi || ""} ${(g.veri.seriler || []).map((s) => s.ad).join(" ")} ${k.ad} ${g.alt || ""} ${g.ozet || ""}`, q); if (p) S.push({ p: p + 0.5, tip: "Grafik", k, g, href: `${TK.kok}${k.id}/#${g.id}`, metrik: g.tur === "cizgi" ? K.metrik.find((m) => m.g === g) : null }); }));
        // grafiklerin içindeki değerler: çubuk kategorileri, iller, seriler
        const bul = (ad) => eslesir(ad, q) >= nrm(q).split(/\s+/).filter(Boolean).length;
        K.K.forEach((k) => k.grafikler.forEach((g) => {
          const v = g.veri, D = g.tur === "cubuk" ? v.kategoriler.map(([a, x]) => [a, x, v.donem]) : g.tur === "harita" ? v.iller.map(([, a, x]) => [a, x, v.donem]) : g.tur === "cizgi" ? v.seriler.filter((s) => s.ad).map((s) => [s.ad, s.noktalar[s.noktalar.length - 1][1], s.noktalar[s.noktalar.length - 1][0]]) : [];
          const es = D.filter((d) => bul(d[0])).slice(0, 3);
          if (!es.length) return;
          const var_ = S.find((s) => s.g === g);
          const met = es.map((d) => `${esc(d[0])}: <b>${sayi(d[1], g.birim)}</b> (${donem(d[2]).s})`).join(" · ");
          if (var_) { var_.deger = met; var_.p += 1; } else S.push({ p: 1.5, tip: "Grafikteki değer", k, g, deger: met, href: `${TK.kok}${k.id}/#${g.id}`, metrik: g.tur === "cizgi" ? K.metrik.find((m) => m.g === g) : null });
        }));
        // TÜFE maddeleri (ekmek, süt, kira…): hangi grupta izlendiği ve o grubun son yıllık artışı
        const fg = (K.K.find((k) => k.id === "fiyatlar") || { grafikler: [] }).grafikler.find((g) => g.id === "gruplar");
        K.MD.filter((m) => bul(m.ad)).slice(0, 4).forEach((m) => {
          const gr = fg && fg.veri.kategoriler.find((c) => c[0] === m.grup);
          S.push({ p: 1.2, tip: "TÜFE maddesi", k: K.O.konular.find((x) => x.id === "fiyatlar") || {}, madde: m, href: `${TK.kok}fiyatlar/#gruplar`,
            metin: `TÜİK ${m.ad.toLocaleLowerCase("tr")} fiyatını tüketici fiyat endeksinde “${m.grup}” grubunda izliyor.${gr ? ` Bu grubun fiyatları son bir yılda %${nf(1).format(gr[1])} arttı (${donem(fg.veri.donem).s}).` : ""}` });
        });
        // TÜİK'in bu konudaki tüm veri setleri
        const dz = new Set();
        K.DZ.forEach((x) => {
          const ad = bul(x.ad), et = x.et.split("|").filter((e) => bul(e));
          if (!ad && !et.length) return;
          dz.add(x.id);
          S.push({ p: ad ? 1.4 : 1.3, tip: "TÜİK veri seti", k: K.O.konular.find((y) => y.id === x.konu) || {}, dset: x, es: et.slice(0, 3), href: `${TK.kok}${x.konu}/#setler` });
        });
        K.K.forEach((k) => (k.tum_setler || []).forEach((s) => { if (!dz.has(s.id) && bul(s.ad)) S.push({ p: 0.5, tip: "TÜİK veri seti", k: K.O.konular.find((x) => x.id === k.id) || k, set: { ...s, kullanilan: k.grafikler.some((g) => g.akis === s.id) }, href: `${TK.kok}${k.id}/#setler` }); }));
        K.A.forEach((a) => { const k = K.O.konular.find((x) => x.id === a.konu) || {}; const p = eslesir(`${a.baslik} ${a.bulgu} ${a.ongoru} ${k.ad || ""}`, q); if (p) S.push({ p, tip: "Analiz", k, a, href: `${TK.kok}analizler/#a-${a.id}` }); });
        S.sort((a, b) => b.p - a.p);
        SON = S.slice(0, 30);
        out.innerHTML = S.length ? SON.map((s, i) => {
          const g = s.g, x = g ? kpi(g) : null;
          const bas = g ? g.baslik : s.a ? s.a.baslik : s.madde ? s.madde.ad : s.dset ? s.dset.ad : s.set.ad;
          const oz = s.dset ? `${s.es.length ? `İçinde geçen: ${s.es.map((e) => `<b>${esc(e)}</b>`).join(", ")} · ` : ""}${nf(0).format(s.dset.n)} seri · son veri ${donem(s.dset.son).s}` : s.deger ? s.deger : esc((g ? g.ozet || g.alt || "" : s.a ? s.a.ongoru : s.madde ? s.metin : `TÜİK veri seti (${s.set.id}). Bu panoda ${s.set.kullanilan ? "kullanılıyor" : "henüz grafiği yok; TÜİK Veri Portalı'ndan indirilebilir"}.`).replace(/<[^>]+>/g, ""));
          return `<div class="ara-s" role="option" data-i="${i}" data-href="${s.href}" style="--c:${s.k.renk}"><a href="${s.href}"><span class="ust"><i></i>${esc(s.k.ad || "")} · ${s.tip}</span><b>${esc(bas)}</b><span class="oz">${oz}</span></a>${x ? `<span class="deger">${x.v}${spark(x.seri, s.k.renk)}</span>` : ""}${s.metrik ? `<a class="kars" href="${TK.kok}olustur/?a=${s.metrik.id}" title="Bu göstergeyi başka bir göstergeyle karşılaştır">Karşılaştır</a>` : ""}</div>`;
        }).join("") : `<p class="ara-bos">“${esc(q)}” için sonuç bulunamadı. Daha genel bir kelime dene: fiyat, nüfus, enerji…</p>`;
      }
      liste = [...out.querySelectorAll(".ara-s,.ara-k")]; sec = 0; isaretle();
    };
    const isaretle = () => liste.forEach((e, i) => { e.classList.toggle("sec", i === sec); if (i === sec) e.scrollIntoView({ block: "nearest" }); });
    let zz; inp.oninput = () => { clearTimeout(zz); zz = setTimeout(ciz_, 80); };
    inp.onkeydown = (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); sec = Math.max(0, Math.min(liste.length - 1, sec + (e.key === "ArrowDown" ? 1 : -1))); isaretle(); }
      if (e.key === "Enter" && liste[sec]) { e.preventDefault(); ac_(liste[sec]); }
    };
    d.addEventListener("click", (e) => {
      if (e.target === d) return d.close();
      const a = e.target.closest("a"); if (!a) return;
      if (a.classList.contains("kars")) return d.close();
      const s = a.closest(".ara-s"); if (s) { e.preventDefault(); ac_(s); } else d.close();
    });
    TK.ara = (q = "") => { inp.value = q; d.showModal(); inp.focus(); ciz_(); };
    addEventListener("keydown", (e) => {
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) { e.preventDefault(); TK.ara(); }
    });
  }

  function onizle(s) {
    const p = pencere();
    const k = s.k, gov = p.querySelector(".oz-govde");
    let g = s.g, not = "";
    if (s.madde) { // madde: kendi serisi yoksa grubunu vurgula
      const fy = KAT.K.find((x) => x.id === "fiyatlar"); g = fy && { ...fy.grafikler.find((x) => x.id === "gruplar"), vurgu_kat: s.madde.grup };
      not = `<p class="oz-not">${esc(s.metin)} TÜİK ${esc(s.madde.ad.toLocaleLowerCase("tr"))} için ayrı bir seri yayımlıyorsa panoya eklenecek; şimdilik grubunun verisi gösteriliyor.</p>`;
    }
    p.querySelector(".ust").innerHTML = `<i style="background:${k.renk}"></i>${esc(k.ad || "")}`;
    gov.innerHTML = not; if (!g) return;
    const el = kutu(g, s.madde ? "fiyatlar" : k.id, k.renk); el.classList.add("oz-kutu"); gov.append(el);
    const m = KAT.metrik.find((x) => x.g === s.g);
    p.querySelector(".oz-alt").innerHTML = `<a class="btn" href="${TK.kok}${s.madde ? "fiyatlar" : k.id}/#${g.id}">Konu sayfasında aç</a>${m ? `<a class="btn" href="${TK.kok}olustur/?a=${m.id}">Başka bir göstergeyle karşılaştır</a>` : ""}<button type="button" class="btn ana" data-geri>Aramaya dön</button>`;
    p.querySelector("[data-geri]").onclick = () => { p.close(); TK.ara(document.querySelector("#ara input").value); };
    p.showModal();
    p._ciz = () => ciz(el, g); p._ciz();
  }

  // veri seti penceresi: içeriği, son değerleri ve aranan kalemi vurgulayan grafik
  function pencere() {
    let p = document.getElementById("onizle");
    if (!p) {
      p = document.createElement("dialog"); p.id = "onizle"; p.className = "onizle";
      p.innerHTML = `<div class="oz-ust"><span class="ust"></span><button type="button" class="kapat" aria-label="Kapat">×</button></div><div class="oz-govde"></div><div class="oz-alt"></div>`;
      document.body.append(p);
      p.querySelector(".kapat").onclick = () => p.close();
      p.addEventListener("click", (e) => { if (e.target === p) p.close(); });
      addEventListener("resize", () => p.open && p._ciz && p._ciz());
    }
    return p;
  }
  async function setOnizle(x, q) {
    const p = pencere(), k = KAT.O.konular.find((y) => y.id === x.konu) || {}, gov = p.querySelector(".oz-govde");
    p.querySelector(".ust").innerHTML = `<i style="background:${k.renk}"></i>${esc(k.ad || "")} · TÜİK veri seti`;
    gov.innerHTML = `<p class="oz-not">Yükleniyor…</p>`; p._ciz = null;
    p.querySelector(".oz-alt").innerHTML = `<a class="btn" href="https://veriportali.tuik.gov.tr/" target="_blank" rel="noopener">TÜİK Veri Portalı</a><button type="button" class="btn ana" data-geri>Aramaya dön</button>`;
    p.querySelector("[data-geri]").onclick = () => { p.close(); TK.ara(q); };
    if (!p.open) p.showModal();
    const D = await fetch(`${TK.kok}veri/dizin/${x.id}.json`).then((r) => r.json());
    const B = D.boyut, es = (v) => q && eslesir(v, q) >= nrm(q).split(/\s+/).filter(Boolean).length;
    // aranan kelimenin geçtiği boyut; yoksa en çok değeri olan boyut grafiğin eksenine konur
    const say = B.map((_, j) => new Set(D.seriler.map((s) => s[0][j])).size);
    let ana = B.findIndex((_, j) => D.seriler.some((s) => es(s[0][j])));
    if (ana < 0) ana = say.indexOf(Math.max(...say));
    const sec = {}, diger = B.map((b, j) => j).filter((j) => j !== ana);
    diger.forEach((j) => { const v = [...new Set(D.seriler.map((s) => s[0][j]))]; sec[j] = v.find((z) => /yıllık/i.test(z)) || v[0]; });
    const kullan = KAT.K.flatMap((kk) => kk.grafikler.filter((g) => g.akis === x.id).map((g) => `<a href="${TK.kok}${kk.id}/#${g.id}">${esc(g.baslik)}</a>`));
    const ciz_ = () => {
      const R = D.seriler.filter((s) => diger.every((j) => s[0][j] === sec[j]));
      const m = new Map(); R.forEach((s) => m.set(s[0][ana], s));
      let kat = [...m.values()].sort((a, b) => b[1] - a[1]);
      const vur = kat.find((s) => es(s[0][ana]));
      const sira = vur ? kat.indexOf(vur) + 1 : 0;
      const ust = kat.slice(0, 18); if (vur && !ust.includes(vur)) ust.push(vur);
      const birim = diger.some((j) => /%/.test(sec[j])) ? "%" : "";
      const don = (vur || kat[0] || [, , ""])[2];
      const g = { id: "set-" + x.id, tur: "cubuk", birim, baslik: B[ana] || x.ad, vurgu_kat: vur && vur[0][ana], veri: { kategoriler: ust.map((s) => [s[0][ana], s[1]]), donem: don } };
      const el = gov.querySelector(".oz-kutu");
      el.querySelector("h3").textContent = B[ana] || "Değerler";
      el.querySelector(".cevap").innerHTML = vur ? `<b>${esc(vur[0][ana])}</b>: ${sayi(vur[1], birim)} (${donem(don).s}). ${kat.length} kalem arasında ${sira}. sırada.` : kat.length ? `En yüksek değer <b>${esc(kat[0][0][ana])}</b>: ${sayi(kat[0][1], birim)} (${donem(don).s}).` : "Bu seçim için değer yok.";
      el._veri = kat;
      if (kat.length) ciz(el, g); else el.querySelector(".ch").innerHTML = "";
    };
    gov.innerHTML = `<h2 class="oz-bas">${esc(x.ad)}</h2><p class="oz-not">TÜİK bu veri setinde ${nf(0).format(D.seriler.length)} seri yayımlıyor; en son veri ${donem(x.son).s}. ${Object.entries(D.sabit).slice(0, 4).map(([a, b]) => `${esc(a)}: ${esc(b)}`).join(" · ")}${kullan.length ? `<br>Panoda kullanıldığı grafik: ${kullan.join(", ")}.` : "<br>Bu veri seti henüz panoda grafiğe dönüştürülmedi; aşağıda TÜİK'in yayımladığı son değerler var."}</p>
      <div class="oz-sec">${diger.map((j) => { const v = [...new Set(D.seriler.map((s) => s[0][j]))]; return v.length > 1 ? `<label><span>${esc(B[j])}</span><select data-j="${j}">${v.map((z) => `<option${z === sec[j] ? " selected" : ""}>${esc(z)}</option>`).join("")}</select></label>` : ""; }).join("")}</div>
      <article class="tile oz-kutu"><header><div><h3></h3><p class="cevap"></p></div></header><div class="ch"></div><footer><span class="src">Kaynak: TÜİK, ${esc(x.ad)} (${x.id}) · son gözlemler</span><span class="dl"><button type="button" class="csv">CSV</button></span></footer></article>`;
    gov.querySelectorAll(".oz-sec select").forEach((s) => (s.onchange = () => { sec[s.dataset.j] = s.value; ciz_(); }));
    const kut = gov.querySelector(".oz-kutu");
    kut.querySelector(".csv").onclick = () => { const s = [[B[ana], "Değer", "Dönem"], ...kut._veri.map((z) => [z[0][ana], z[1], z[2]])].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\n"); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + s], { type: "text/csv" })); a.download = `tuik-${x.id}.csv`; a.click(); };
    p._ciz = ciz_; ciz_();
  }

  // =================== istatistik ===================
  function gammaln(x) {
    const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
    let y = x, t = x + 5.5; t -= (x + 0.5) * Math.log(t); let s = 1.000000000190015;
    for (const v of c) s += v / ++y;
    return -t + Math.log((2.5066282746310005 * s) / x);
  }
  function betacf(a, b, x) {
    let c = 1, d = 1 - ((a + b) * x) / (a + 1); if (Math.abs(d) < 1e-30) d = 1e-30; d = 1 / d; let h = d;
    for (let m = 1; m <= 200; m++) {
      const m2 = 2 * m; let aa = (m * (b - m) * x) / ((a - 1 + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d; h *= d * c;
      aa = (-(a + m) * (a + b + m) * x) / ((a + m2) * (a + 1 + m2));
      d = 1 + aa * d; if (Math.abs(d) < 1e-30) d = 1e-30; c = 1 + aa / c; if (Math.abs(c) < 1e-30) c = 1e-30; d = 1 / d;
      const del = d * c; h *= del; if (Math.abs(del - 1) < 3e-12) break;
    }
    return h;
  }
  function ibeta(a, b, x) {
    if (x <= 0) return 0; if (x >= 1) return 1;
    const bt = Math.exp(gammaln(a + b) - gammaln(a) - gammaln(b) + a * Math.log(x) + b * Math.log(1 - x));
    return x < (a + 1) / (a + b + 2) ? (bt * betacf(a, b, x)) / a : 1 - (bt * betacf(b, a, 1 - x)) / b;
  }
  // Pearson r ve iki yönlü p (t testi, df = n - 2)
  function korelasyon(x, y) {
    const n = x.length; if (n < 3) return null;
    const mx = d3.mean(x), my = d3.mean(y);
    let sxy = 0, sxx = 0, syy = 0;
    for (let i = 0; i < n; i++) { const a = x[i] - mx, b = y[i] - my; sxy += a * b; sxx += a * a; syy += b * b; }
    if (!sxx || !syy) return null;
    const r = Math.max(-1, Math.min(1, sxy / Math.sqrt(sxx * syy))), df = n - 2;
    const p = Math.abs(r) >= 1 ? 0 : ibeta(df / 2, 0.5, df / (df + (r * r * df) / (1 - r * r)));
    return { r, p, n, egim: sxy / sxx, kesen: my - (sxy / sxx) * mx };
  }
  const sira = (v) => { const s = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), R = []; for (let i = 0; i < s.length;) { let j = i; while (j + 1 < s.length && s[j + 1][0] === s[i][0]) j++; for (let k = i; k <= j; k++) R[s[k][1]] = (i + j) / 2 + 1; i = j + 1; } return R; };
  const spearman = (x, y) => korelasyon(sira(x), sira(y));

  // =================== seri dönüşümleri ===================
  function frek(p) { return /^\d{4}-\d{2}$/.test(p) ? "M" : /-Q/.test(p) ? "Q" : /-S/.test(p) ? "S" : "Y"; }
  function yillik(n) {
    const fr = frek(n[0][0]); if (fr === "Y") return n;
    const gerek = { M: 12, Q: 4, S: 2 }[fr], m = new Map();
    n.forEach(([p, v]) => { const y = p.slice(0, 4); (m.get(y) || m.set(y, []).get(y)).push(v); });
    return [...m].filter(([, v]) => v.length === gerek).map(([y, v]) => [y, d3.mean(v)]); // yarım yıl alınmaz
  }
  function degisim(n, puan) { const m = new Map(n); return n.map(([p, v]) => { const o = m.get(oncekiYil(p)); return o == null ? null : [p, puan ? v - o : o ? (v / o - 1) * 100 : null]; }).filter((z) => z && z[1] != null && isFinite(z[1])); }
  function sonraki(p) {
    const f = frek(p), y = +p.slice(0, 4);
    if (f === "Y") return String(y + 1);
    if (f === "M") { const a = +p.slice(5); return a === 12 ? `${y + 1}-01` : `${y}-${String(a + 1).padStart(2, "0")}`; }
    const t = f === "Q" ? 4 : 2, a = +p.slice(6); return a === t ? `${y + 1}-${f}1` : `${y}-${f}${a + 1}`;
  }
  const aralik = (m) => { const a = m.n[0][0].slice(0, 4), b = m.n[m.n.length - 1][0].slice(0, 4); return a === b ? a : `${a}–${b}`; };
  const nf2 = (v) => (Math.abs(v) >= 100 ? nf(0) : Math.abs(v) >= 1 ? nf(2) : nf(3)).format(v).replace(/^-/, "−");
  const pyaz = (p) => (p < 0.001 ? "0,001'den küçük" : nf(3).format(p));

  // =================== serpme grafiği ===================
  function serpme(box, g, card) {
    const c = C(card), T = tip(box), D = g.veri.noktalar;
    const W = box.clientWidth - 20, H = Math.max(180, box.clientHeight - 4), M = { t: 10, r: 18, b: 40, l: 52 };
    const x = d3.scaleLinear().domain(d3.extent(D, (d) => d[1])).nice(5).range([M.l, W - M.r]);
    const y = d3.scaleLinear().domain(d3.extent(D, (d) => d[2])).nice(5).range([H - M.b, M.t]);
    const svg = d3.select(box).insert("svg", ".tk-tip").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", g.baslik);
    const yt = y.ticks(5), xt = x.ticks(Math.max(3, Math.floor(W / 90)));
    svg.append("g").selectAll("line").data(yt).join("line").attr("x1", M.l).attr("x2", W - M.r).attr("y1", y).attr("y2", y).attr("stroke", c.grid).attr("stroke-dasharray", "2 4");
    svg.append("g").selectAll("text").data(yt).join("text").attr("x", M.l - 6).attr("y", (d) => y(d) + 3.5).attr("text-anchor", "end").attr("fill", c.muted).attr("font-size", 10.5).attr("font-family", c.mono).text(kisa);
    svg.append("g").selectAll("text").data(xt).join("text").attr("x", x).attr("y", H - M.b + 16).attr("text-anchor", "middle").attr("fill", c.muted).attr("font-size", 10.5).attr("font-family", c.mono).text(kisa);
    svg.append("text").attr("x", W - M.r).attr("y", H - 4).attr("text-anchor", "end").attr("fill", c.ink).attr("font-size", 11).attr("font-weight", 600).attr("font-family", c.mono).text("→ " + g.xad);
    svg.append("text").attr("x", M.l).attr("y", M.t + 2).attr("fill", c.ink).attr("font-size", 11).attr("font-weight", 600).attr("font-family", c.mono).attr("paint-order", "stroke").attr("stroke", c.surf).attr("stroke-width", 4).text("↑ " + g.yad);
    if (g.egim != null) { const [a, b] = x.domain(); svg.append("line").attr("x1", x(a)).attr("x2", x(b)).attr("y1", y(g.kesen + g.egim * a)).attr("y2", y(g.kesen + g.egim * b)).attr("stroke", c.ink).attr("stroke-width", 1.6).attr("stroke-dasharray", "6 4").attr("opacity", 0.6); }
    const op = d3.scaleLinear().domain([0, D.length - 1]).range([0.35, 1]);
    svg.append("g").selectAll("circle").data(D).join("circle").attr("cx", (d) => x(d[1])).attr("cy", (d) => y(d[2])).attr("r", 5).attr("fill", c.k).attr("fill-opacity", (d, i) => op(i)).attr("stroke", c.surf).attr("stroke-width", 1.5)
      .on("pointermove", (e, d) => { const [a, b] = d3.pointer(e, box); T.show(a, b, `<b>${donem(d[0]).s}</b><br>${esc(g.xad)}: ${nf2(d[1])}<br>${esc(g.yad)}: ${nf2(d[2])}`); }).on("pointerleave", T.hide);
    const s = D[D.length - 1];
    svg.append("text").attr("x", x(s[1]) + 8).attr("y", y(s[2]) - 8).attr("font-size", 11).attr("font-weight", 600).attr("fill", c.ink).attr("font-family", c.mono).attr("paint-order", "stroke").attr("stroke", c.surf).attr("stroke-width", 3).text(donem(s[0]).s);
  }
  CIZ.serpme = serpme;

  // =================== karşılaştırma motoru (arayüzden bağımsız) ===================
  function hizala(a, b, olcu) {
    const don = (m) => (olcu === "degisim" ? degisim(m.n, m.birim === "%") : m.n);
    let A = don(a), B = don(b);
    if (A.length && B.length && frek(A[0][0]) !== frek(B[0][0])) { A = yillik(A); B = yillik(B); }
    const mb = new Map(B);
    return A.filter(([p]) => mb.has(p)).map(([p, v]) => [p, v, mb.get(p)]);
  }
  function karsilastir(a, b, olcu) {
    const H = hizala(a, b, olcu), R = { a, b, olcu, H, kaynak: `Kaynak: TÜİK, ${a.g.kaynak} (${a.g.akis}); ${b.g.kaynak} (${b.g.akis})` };
    if (a.id === b.id || H.length < 4) return R;
    const x = H.map((h) => h[1]), y = H.map((h) => h[2]);
    R.k = korelasyon(x, y); if (!R.k) return R;
    R.sp = spearman(x, y);
    R.dk = olcu === "duzey" && H.length > 5 ? korelasyon(x.slice(1).map((v, i) => v - x[i]), y.slice(1).map((v, i) => v - y[i])) : null;
    let O = H.filter((h) => olcu === "degisim" || h[2]).map(([p, u, v]) => [p, olcu === "degisim" ? u - v : u / v]);
    // oran çok küçükse (ör. 0,008) ters çevir: okunur bir sayı olsun
    if (olcu === "duzey" && O.length && Math.abs(d3.median(O, (z) => z[1])) < 0.1 && H.every((h) => h[1])) { R.ters = true; O = H.map(([p, u, v]) => [p, v / u]); }
    R.O = O;
    if (O.length >= 4) { const m = Math.min(8, O.length), s = O.slice(-m), kk = korelasyon(s.map((_, i) => i), s.map((z) => z[1])); R.oran = { son: O[O.length - 1][1], m, sonraki: sonraki(O[O.length - 1][0]), tahmin: kk ? kk.kesen + kk.egim * m : null }; }
    R.ilk = H[0][0]; R.son = H[H.length - 1][0];
    R.yorum = yorumYaz(R);
    return R;
  }
  // çoklu test: Benjamini-Hochberg düzeltmesi (çok sayıda karşılaştırmada şans eseri "anlamlı" çıkanları ayıklar)
  function bh(ps) {
    const n = ps.length, s = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), q = new Array(n);
    let m = 1; for (let j = n - 1; j >= 0; j--) { m = Math.min(m, (s[j][0] * n) / (j + 1)); q[s[j][1]] = m; }
    return q;
  }
  const rYaz = (r) => nf(2).format(r).replace("-", "−");
  const gucAd = (r) => { const a = Math.abs(r); return a < 0.1 ? "yok denecek kadar zayıf" : a < 0.3 ? "zayıf" : a < 0.5 ? "orta" : a < 0.7 ? "güçlü" : "çok güçlü"; };
  function yorumYaz(R) {
    const { a, b, k, ilk, son, dk, oran, olcu } = R, r = k.r, ar = Math.abs(r), ne = olcu === "degisim" ? "yıllık değişimleri" : "değerleri";
    const P = [];
    P.push(`<b>${esc(a.ad)}</b> ile <b>${esc(b.ad)}</b> ${ne} ${k.n} ortak dönemde (${donem(ilk).s} – ${donem(son).s}) karşılaştırıldı. İkisi arasında <b>${gucAd(r)}</b>${ar >= 0.1 ? `, ${r > 0 ? "aynı yönde" : "ters yönde"}` : ""} bir ilişki var (r = ${rYaz(r)}). ${ar >= 0.1 ? (r > 0 ? "Biri yükselirken diğeri de genelde yükseliyor." : "Biri yükselirken diğeri genelde düşüyor.") : "Birinin hareketi diğeri hakkında neredeyse hiçbir şey söylemiyor."}`);
    P.push(k.p < 0.05
      ? `<b>Bu ilişki istatistiksel olarak anlamlı</b> (p = ${pyaz(k.p)}). Bunun anlamı şu: İki gösterge arasında gerçekte hiçbir bağ olmasaydı, bu kadar belirgin bir uyumu tesadüfen görme ihtimali ${k.p < 0.001 ? "binde birden az" : "%" + nf(1).format(k.p * 100)} olurdu. Bu ihtimal %5 sınırının altında olduğu için uyumu yalnızca şansa bağlamak zor.`
      : `<b>Bu ilişki istatistiksel olarak anlamlı değil</b> (p = ${pyaz(k.p)}). Gerçekte hiçbir bağ olmasa bile bu kadar uyum %${nf(0).format(k.p * 100)} ihtimalle tesadüfen ortaya çıkabilirdi. Bu yüzden eldeki veriler, iki gösterge arasında gerçek bir ilişki olduğunu söylemeye yetmiyor.`);
    if (dk) {
      if (k.p < 0.05 && dk.p >= 0.05) P.push(`<b>Dikkat:</b> Dönemden döneme değişimler karşılaştırıldığında ilişki kayboluyor (r = ${rYaz(dk.r)}, p = ${pyaz(dk.p)}). İki gösterge muhtemelen yalnızca zamanla birlikte büyüdüğü için uyumlu görünüyor. Bu tür ilişkiler çoğu zaman yanıltıcıdır. “Yıllık değişimler” seçeneğiyle bakmanı öneririm.`);
      else if (k.p < 0.05) P.push(`Dönemden döneme değişimler karşılaştırıldığında da ilişki sürüyor (r = ${rYaz(dk.r)}, p = ${pyaz(dk.p)}). Bu, bağın yalnızca ortak bir zaman eğiliminden kaynaklanmadığını gösterir.`);
    }
    if (k.p < 0.05) P.push(`Ortalamada ${esc(a.ad)} ${olcu === "degisim" ? "1 birim (puan) fazla değiştiğinde" : `1 ${esc(a.birim || "birim")} arttığında`}, ${esc(b.ad)} yaklaşık <b>${nf2(Math.abs(k.egim))}</b> ${olcu === "degisim" ? "birim" : esc(b.birim || "birim")} ${k.egim > 0 ? "artıyor" : "azalıyor"}.`);
    if (oran && oran.tahmin != null) P.push(`<b>Ön görü:</b> ${olcu === "degisim" ? "İki değişim arasındaki fark" : R.ters ? `${esc(b.ad)} ÷ ${esc(a.ad)} oranı` : `${esc(a.ad)} ÷ ${esc(b.ad)} oranı`} şu an ${nf2(oran.son)}. Son ${oran.m} dönemin eğilimi sürerse ${donem(oran.sonraki).s} döneminde yaklaşık <b>${nf2(oran.tahmin)}</b> olur. Bu basit bir doğrusal eğilim hesabıdır, resmî tahmin değildir.`);
    if (k.n < 10) P.push(`Ortak dönem sayısı az (${k.n}). Az sayıda gözlemle bulunan sonuçlar temkinli okunmalı.`);
    P.push("Unutma: İki göstergenin birlikte hareket etmesi, birinin diğerine yol açtığı anlamına gelmez. İkisini de etkileyen üçüncü bir etken olabilir.");
    return P;
  }
  const YONTEM = "Göstergeler ortak dönemlere hizalandı; frekansları farklıysa yalnızca tam yıllar için yıllık ortalama alındı. İlişki Pearson korelasyonu (r) ile ölçüldü; anlamlılık iki yönlü t testiyle (serbestlik derecesi n − 2) sınandı ve %5 sınırı kullanıldı. Ortak zaman eğiliminin yanıltıcı etkisini görmek için dönemden döneme farklarda da korelasyon hesaplandı. Çok sayıda karşılaştırma yapıldığında p değerleri Benjamini-Hochberg yöntemiyle düzeltildi (q). Ön görüler son dönemlerin doğrusal eğiliminin bir adım uzatılmasıdır, resmî tahmin değildir.";

  // =================== düzenlenebilir rapor: PDF, Word, HTML ===================
  function raporAc(baslik, govde) {
    let d = document.getElementById("rapor-d");
    if (!d) {
      d = document.createElement("dialog"); d.id = "rapor-d"; d.className = "rapor-d";
      d.innerHTML = `<div class="rapor-arac"><b>Rapor taslağı</b><span>Metnin üzerine tıklayıp düzenleyebilirsin.</span><button class="btn ana" data-i="pdf">PDF olarak kaydet</button><button class="btn" data-i="word">Word (.doc)</button><button class="btn" data-i="html">HTML</button><button class="btn" data-i="kapat">Kapat</button></div><article id="rapor-k" contenteditable="true" spellcheck="true"></article>`;
      document.body.append(d);
      d.querySelector(".rapor-arac").onclick = (e) => {
        const i = e.target.dataset.i; if (!i) return;
        if (i === "kapat") return d.close();
        if (i === "pdf") { document.body.classList.add("yazdir"); print(); setTimeout(() => document.body.classList.remove("yazdir"), 500); return; }
        const k = d.querySelector("#rapor-k"), stil = `body{font:15px/1.55 -apple-system,Segoe UI,Arial,sans-serif;color:#1d1d1f;max-width:900px;margin:32px auto;padding:0 20px}h1{font-size:30px;letter-spacing:-.02em;margin:4px 0}h2{font-size:19px;margin:26px 0 8px}table{border-collapse:collapse;width:100%;font-size:13px;margin:8px 0}th,td{border-bottom:1px solid #e5e5ea;padding:5px 8px;text-align:left}td.n{text-align:right}svg{max-width:100%;height:auto}.iki{display:grid;grid-template-columns:1fr 1fr;gap:18px}.ust{color:#6e6e73;font-size:13px}.evet{color:#248a3d;font-weight:600}.hayir{color:#86868b}footer{margin-top:28px;color:#6e6e73;font-size:12.5px}`;
        const html = `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${esc(k.dataset.baslik)}</title><style>${stil}</style></head><body>${k.innerHTML}</body></html>`;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob(["﻿" + html], { type: i === "word" ? "application/msword" : "text/html" }));
        a.download = `tuik-${k.dataset.baslik.toLocaleLowerCase("tr").replace(/[^a-z0-9çğıöşü]+/g, "-").slice(0, 50)}.${i === "word" ? "doc" : "html"}`; a.click();
      };
    }
    const k = d.querySelector("#rapor-k"); k.dataset.baslik = baslik;
    k.innerHTML = govde + `<footer><p>Yöntem: ${YONTEM}</p><p>Veriler: TÜİK resmi veri servisi. Hazırlayan: TÜİK verileriyle Türkiye panosu, ${new Date().toLocaleDateString("tr-TR", { dateStyle: "long" })}. ${location.href}</p></footer>`;
    d.showModal(); d.scrollTop = 0;
  }
  const svgAl = (el) => { const s = el?.querySelector(".ch > svg"); if (!s) return ""; const c = s.cloneNode(true); c.setAttribute("xmlns", "http://www.w3.org/2000/svg"); c.setAttribute("width", s.viewBox.baseVal.width); c.setAttribute("height", s.viewBox.baseVal.height); return c.outerHTML; };

  // =================== karşılaştır ve pano oluştur sayfası ===================
  async function olusturSayfasi() {
    const K = await katalog(); menu(K.O, "olustur"); tema();
    ustYazi("TÜİK verileriyle Türkiye · Oluştur");
    document.querySelector(".bar h1").innerHTML = "<i></i>Karşılaştır, tara, pano oluştur";
    document.querySelector(".bar p").textContent = "TÜİK göstergelerini istediğin gibi yan yana koy. İlişkilerin istatistiksel olarak anlamlı olup olmadığını gör, kendi panonu oluştur ve hepsini düzenlenebilir bir rapor olarak indir.";
    document.getElementById("guncel").textContent = "Güncellendi: " + saat(K.O.guncellendi);
    document.getElementById("say").textContent = `${K.metrik.length} gösterge`;
    document.querySelector(".setler")?.remove();
    const M = (id) => K.metrik.find((m) => m.id === id);
    const secHTML = (id) => `<select id="${id}">${K.K.map((k) => `<optgroup label="${esc(k.ad)}">${K.metrik.filter((m) => m.konu === k).map((m) => `<option value="${m.id}">${esc(m.ad)} · ${aralik(m)}</option>`).join("")}</optgroup>`).join("")}</select>`;
    const olcuHTML = (id) => `<select id="${id}"><option value="duzey">Değerlerin kendisi</option><option value="degisim">Yıllık değişimler</option></select>`;
    const q = new URLSearchParams(location.search);
    const kp = document.getElementById("kpis"), grid = document.getElementById("grid");
    // sekmeler
    const sek = document.createElement("div"); sek.className = "secici sekme"; sek.setAttribute("role", "tablist");
    const SK = [["kars", "İki göstergeyi karşılaştır"], ["tara", "Toplu tarama ve liste"], ["pano", "Otomatik pano oluştur"]];
    sek.innerHTML = SK.map(([id, ad]) => `<button type="button" role="tab" data-s="${id}">${ad}</button>`).join("");
    kp.replaceWith(sek);
    const P = {}; SK.forEach(([id]) => { P[id] = document.createElement("section"); P[id].className = "panel"; P[id].dataset.s = id; });
    grid.replaceWith(P.kars); P.kars.after(P.tara); P.tara.after(P.pano);
    const ac = (s) => { sek.querySelectorAll("button").forEach((b) => b.setAttribute("aria-selected", b.dataset.s === s)); Object.values(P).forEach((p) => (p.hidden = p.dataset.s !== s)); const u = new URL(location); u.searchParams.set("s", s); history.replaceState(null, "", u); dispatchEvent(new Event("resize")); };
    sek.onclick = (e) => { const b = e.target.closest("button"); if (b) ac(b.dataset.s); };
    const LISTE = []; // kullanıcının biriktirdiği karşılaştırmalar

    // ---------- 1. iki gösterge ----------
    P.kars.innerHTML = `<div class="kur"><label><span>1. gösterge</span>${secHTML("mA")}</label><span class="vs">ile</span><label><span>2. gösterge</span>${secHTML("mB")}</label><label><span>Neyi karşılaştıralım?</span>${olcuHTML("olcu")}</label>
      <div class="ornek"><span>Örnekler:</span><button type="button" data-o="ekonomi.konut-satis.t|ulastirma.arac-sayisi.0|duzey">Konut satışı ↔ Otomobil sayısı</button><button type="button" data-o="fiyatlar.enflasyon-yillik.0|ekonomi.tuketici-guven.0|duzey">Enflasyon ↔ Tüketici güveni</button><button type="button" data-o="fiyatlar.ufe.0|fiyatlar.enflasyon-yillik.0|duzey">Üretici ↔ Tüketici fiyatları</button><button type="button" data-o="nufus.dogum-sayisi.0|nufus.ilk-evlenme.1|duzey">Doğum ↔ Evlenme yaşı</button><button type="button" data-o="dis-ticaret.ihracat-miktar.0|dis-ticaret.ithalat-miktar.0|degisim">İhracat ↔ İthalat</button></div></div>
      <section class="kpis sonuc-k"></section><article class="yorum"></article><section class="grid"></section>
      <div class="eylem"><button class="btn ana" data-e="rapor" type="button">Rapor oluştur</button><button class="btn" data-e="liste" type="button">Listeye ekle</button><button class="btn" data-e="csv" type="button">Veriyi indir (CSV)</button><button class="btn" data-e="bag" type="button">Bağlantıyı kopyala</button></div>`;
    const mA = P.kars.querySelector("#mA"), mB = P.kars.querySelector("#mB"), ol = P.kars.querySelector("#olcu");
    mA.value = M(q.get("a")) ? q.get("a") : M("ekonomi.konut-satis.t") ? "ekonomi.konut-satis.t" : K.metrik[0].id;
    mB.value = M(q.get("b")) ? q.get("b") : mA.value === "ulastirma.arac-sayisi.0" ? "ekonomi.konut-satis.t" : "ulastirma.arac-sayisi.0";
    if (q.get("o") === "degisim") ol.value = "degisim";
    let R, kutular = [];
    const kutuYap = (baslik, cevap, sinif, kaynak) => { const el = document.createElement("article"); el.className = "tile " + (sinif || ""); el.innerHTML = `<header><div><h3>${baslik}</h3><p class="cevap">${cevap}</p></div></header><div class="ch"></div><footer><span class="src">${esc(kaynak)}</span></footer>`; return el; };
    const kpiK = (lab, val, ctx, renk) => `<div class="kpi" style="--c:${renk || "var(--k)"}"><span class="lab">${lab}</span><span class="val">${val}</span><span class="ctx">${ctx}</span></div>`;
    function kars() {
      R = karsilastir(M(mA.value), M(mB.value), ol.value);
      const u = new URL(location); u.searchParams.set("a", mA.value); u.searchParams.set("b", mB.value); u.searchParams.set("o", ol.value); history.replaceState(null, "", u);
      const so = P.kars.querySelector(".sonuc-k"), yo = P.kars.querySelector(".yorum"), gr = P.kars.querySelector(".grid");
      so.innerHTML = gr.innerHTML = ""; kutular = [];
      if (!R.k) {
        if (R.a.id === R.b.id) { yo.innerHTML = "<p>İki farklı gösterge seç.</p>"; return; }
        const kisa = [R.a, R.b].filter((m) => yillik(m.n).length < 6 || m.n.length < 6);
        yo.innerHTML = `<h3>Bu karşılaştırma için yeterli ortak dönem yok</h3><p>İki göstergenin ortak dönem sayısı ${R.H.length}. Anlamlılık testi için en az 4 ortak dönem gerekir.</p>` +
          `<p>${[R.a, R.b].map((m) => `<b>${esc(m.ad)}</b>: TÜİK'in veri servisinde ${aralik(m)} dönemi var (${m.n.length} ${{ M: "ay", Q: "çeyrek", S: "yarıyıl", Y: "yıl" }[m.fr]}).`).join(" ")}</p>` +
          `<p>${kisa.length ? `Sorun <b>${kisa.map((m) => esc(m.ad)).join(" ve ")}</b> serisinin kısa olması. TÜİK bu göstergeyi yeni yöntemle yalnızca son yıllar için yayımlıyor.` : "İki seri farklı dönemleri kapsıyor."} ${R.a.fr !== R.b.fr ? "Göstergelerin sıklığı farklı olduğu için yalnızca tam yıllar karşılaştırılabiliyor." : ""} Daha uzun geçmişi olan bir gösterge seçmeni öneririm; seçim listesinde her göstergenin yanında hangi yılları kapsadığı yazıyor.</p>`;
        if (R.H.length >= 2) {
          const poz = R.H.every((h) => h[1] > 0 && h[2] > 0), s = (i) => R.H.map((h) => [h[0], poz ? (h[i] / R.H[0][i]) * 100 : h[i]]);
          const el = kutuYap("Zaman içinde", `Ortak dönemlerdeki seyir${poz ? `, ${donem(R.H[0][0]).s} = 100` : ""}. Test yapılmadı.`, "genis", R.kaynak); gr.append(el);
          kutular = [[el, { id: "k-e", tur: "cizgi", sifirdan: false, esik: poz ? 100 : null, esik_adi: poz ? `${donem(R.H[0][0]).s} = 100` : "", veri: { seriler: [{ ad: R.a.ad, noktalar: s(1) }, { ad: R.b.ad, noktalar: s(2) }] } }]]; ciz(el, kutular[0][1]);
        }
        return;
      }
      const { k, sp, dk, oran, H, a, b, olcu } = R, anl = k.p < 0.05;
      so.innerHTML = kpiK("İlişkinin gücü (r)", rYaz(k.r), `${gucAd(k.r)}, ${k.r > 0 ? "aynı yönde" : "ters yönde"} · Spearman ${rYaz(sp.r)}`) +
        kpiK("İstatistiksel olarak anlamlı mı?", `<span class="rozet ${anl ? "evet" : "hayir"}">${anl ? "Evet" : "Hayır"}</span>`, `p = ${pyaz(k.p)} · sınır 0,05`) +
        kpiK("Ortak dönem", nf(0).format(k.n), `${donem(R.ilk).s} – ${donem(R.son).s}${frek(H[0][0]) === "Y" && (a.fr !== "Y" || b.fr !== "Y") ? " · yıllık ortalama" : ""}`) +
        (dk ? kpiK("Eğilimden arındırılmış r", rYaz(dk.r), dk.p < 0.05 ? "Değişimlerde de anlamlı" : "Değişimlerde anlamlı değil") : "");
      yo.innerHTML = `<h3>Otomatik yorum</h3>${R.yorum.map((s) => `<p>${s}</p>`).join("")}`;
      const poz = olcu === "duzey" && H.every((h) => h[1] > 0 && h[2] > 0);
      const seri = (i) => H.map((h) => [h[0], poz ? (h[i] / H[0][i]) * 100 : h[i]]);
      const gE = { id: "k-e", tur: "cizgi", sifirdan: false, esik: poz ? 100 : null, esik_adi: poz ? `${donem(H[0][0]).s} = 100` : "", veri: { seriler: [{ ad: a.ad, noktalar: seri(1) }, { ad: b.ad, noktalar: seri(2) }] } };
      const gO = { id: "k-o", tur: "cizgi", sifirdan: false, veri: { seriler: [{ ad: olcu === "degisim" ? "Fark" : "Oran", noktalar: R.O }, ...(oran && oran.tahmin != null ? [{ ad: "Eğilim (ön görü)", kesik: true, noktalar: [R.O[R.O.length - 1], [oran.sonraki, oran.tahmin]] }] : [])] } };
      const gS = { id: "k-s", tur: "serpme", veri: { noktalar: H }, xad: a.ad, yad: b.ad, egim: k.egim, kesen: k.kesen, baslik: "Serpme" };
      kutular = [[kutuYap("Zaman içinde", poz ? `İki gösterge ${donem(H[0][0]).s} = 100 alınarak aynı ölçeğe getirildi.` : olcu === "degisim" ? "İki göstergenin yıllık değişimleri." : "İki göstergenin değerleri.", "genis", R.kaynak), gE],
        [kutuYap("Serpme grafiği", "Her nokta bir dönem. Kesikli çizgi ortalama ilişkiyi gösterir; koyu noktalar daha yeni dönemler.", "", R.kaynak), gS],
        [kutuYap(olcu === "degisim" ? "Fark" : "Oran", olcu === "degisim" ? `${esc(a.ad)} değişimi eksi ${esc(b.ad)} değişimi.` : R.ters ? `${esc(b.ad)} ÷ ${esc(a.ad)}. Kesikli kısım basit eğilim ön görüsü.` : `${esc(a.ad)} ÷ ${esc(b.ad)}. Kesikli kısım basit eğilim ön görüsü.`, "genis", R.kaynak), gO]];
      kutular.forEach(([el]) => gr.append(el)); kutular.forEach(([el, g]) => el.offsetParent && ciz(el, g));
    }
    [mA, mB, ol].forEach((s) => (s.onchange = kars));
    P.kars.querySelector(".ornek").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const [x, y, o] = b.dataset.o.split("|"); mA.value = x; mB.value = y; ol.value = o; kars(); };
    const istatTablo = (S) => `<table class="tablo-s"><thead><tr><th>1. gösterge</th><th>2. gösterge</th><th>Ölçü</th><th class="n">n</th><th class="n">r</th><th class="n">p</th><th class="n">q (düzeltilmiş)</th><th>Anlamlı mı?</th></tr></thead><tbody>${S.map((s) => `<tr><td>${esc(s.a.ad)}</td><td>${esc(s.b.ad)}</td><td>${s.olcu === "degisim" ? "Yıllık değişim" : "Değer"}</td><td class="n">${s.k.n}</td><td class="n">${rYaz(s.k.r)}</td><td class="n">${pyaz(s.k.p)}</td><td class="n">${s.q != null ? pyaz(s.q) : "–"}</td><td><span class="${(s.q ?? s.k.p) < 0.05 ? "evet" : "hayir"}">${(s.q ?? s.k.p) < 0.05 ? "Evet" : "Hayır"}</span>${s.dk && s.k.p < 0.05 && s.dk.p >= 0.05 ? ' <span class="uyari" title="Değişimlerde ilişki kayboluyor: ortak eğilim kaynaklı olabilir">eğilim?</span>' : ""}</td></tr>`).join("")}</tbody></table>`;
    P.kars.querySelector(".eylem").onclick = (e) => {
      const i = e.target.dataset.e; if (!i || !R.k) return;
      if (i === "bag") { navigator.clipboard?.writeText(location.href); e.target.textContent = "Kopyalandı"; }
      if (i === "liste") { if (!LISTE.some((s) => s.a === R.a && s.b === R.b && s.olcu === R.olcu)) LISTE.push(R); listeCiz(); e.target.textContent = `Listeye eklendi (${LISTE.length})`; }
      if (i === "csv") { const s = [["Dönem", R.a.ad, R.b.ad], ...R.H].map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(";")).join("\n"); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + s], { type: "text/csv" })); a.download = "tuik-karsilastirma.csv"; a.click(); }
      if (i === "rapor") raporAc(`${R.a.ad} ile ${R.b.ad}`, `<p class="ust">TÜİK verileriyle Türkiye · Karşılaştırma raporu</p><h1>${esc(R.a.ad)} ile ${esc(R.b.ad)}</h1><p class="ust">${R.olcu === "degisim" ? "Yıllık değişimler" : "Değerlerin kendisi"} · ${R.k.n} ortak dönem · ${esc(R.kaynak)}</p>
        <h2>Özet</h2>${istatTablo([R])}<h2>Yorum</h2>${R.yorum.map((s) => `<p>${s}</p>`).join("")}<h2>Zaman içinde</h2>${svgAl(kutular[0][0])}<div class="iki"><div><h2>Serpme grafiği</h2>${svgAl(kutular[1][0])}</div><div><h2>${R.olcu === "degisim" ? "Fark" : "Oran"}</h2>${svgAl(kutular[2][0])}</div></div>
        <h2>Veri</h2><table><tr><th>Dönem</th><th>${esc(R.a.ad)}</th><th>${esc(R.b.ad)}</th></tr>${R.H.map(([p, u, v]) => `<tr><td>${donem(p).s}</td><td class="n">${nf2(u)}</td><td class="n">${nf2(v)}</td></tr>`).join("")}</table>`);
    };

    // ---------- 2. toplu tarama ve liste ----------
    P.tara.innerHTML = `<div class="kur"><label><span>Bu göstergeyi</span>${secHTML("tA")}</label><span class="vs">diğer tüm göstergelerle</span><label><span>Ölçü</span>${olcuHTML("tO").replace('value="degisim"', 'value="degisim" selected')}</label><button class="btn ana" id="tBas" type="button">Tara</button></div>
      <article class="yorum" id="tYorum"><h3>Nasıl çalışır?</h3><p>Seçtiğin göstergeyi panodaki diğer ${K.metrik.length - 1} göstergeyle tek tek karşılaştırır ve en anlamlı ilişkileri üstte listeler. Çok sayıda karşılaştırma yapınca bazıları şans eseri “anlamlı” çıkar; bu yüzden tabloda düzeltilmiş p değeri (q) de var ve karar q'ya göre verilir.</p></article>
      <div id="tSonuc"></div><h2 class="bolum">Karşılaştırma listem</h2><p class="bolum-alt">“İki göstergeyi karşılaştır” sekmesinde “Listeye ekle” dediğin karşılaştırmalar burada birikir.</p><div id="liste"></div>
      <div class="eylem"><button class="btn ana" data-e="rapor" type="button">Listeden rapor oluştur</button><button class="btn" data-e="csv" type="button">Listeyi indir (CSV)</button><button class="btn" data-e="bos" type="button">Listeyi temizle</button></div>`;
    function listeCiz() {
      const L = P.tara.querySelector("#liste");
      if (!LISTE.length) { L.innerHTML = `<p class="bos-k">Liste boş. Bir karşılaştırma yapıp “Listeye ekle”ye bas ya da tarama sonuçlarından ekle.</p>`; return; }
      const q = bh(LISTE.map((s) => s.k.p)); LISTE.forEach((s, i) => (s.q = LISTE.length > 1 ? q[i] : null));
      L.innerHTML = istatTablo(LISTE);
    }
    listeCiz();
    let TS = [];
    P.tara.querySelector("#tBas").onclick = () => {
      const a = M(P.tara.querySelector("#tA").value), o = P.tara.querySelector("#tO").value;
      TS = K.metrik.filter((m) => m !== a).map((b) => karsilastir(a, b, o)).filter((s) => s.k);
      const q = bh(TS.map((s) => s.k.p)); TS.forEach((s, i) => (s.q = q[i]));
      TS.sort((x, y) => x.q - y.q || Math.abs(y.k.r) - Math.abs(x.k.r));
      const an = TS.filter((s) => s.q < 0.05), tr = an.filter((s) => s.dk && s.dk.p >= 0.05);
      P.tara.querySelector("#tYorum").innerHTML = `<h3>Otomatik yorum</h3><p><b>${esc(a.ad)}</b> ${TS.length} göstergeyle karşılaştırıldı. Çoklu test düzeltmesinden sonra <b>${an.length}</b> ilişki istatistiksel olarak anlamlı çıktı.${an.length ? ` En güçlüsü <b>${esc(an[0].b.ad)}</b> ile (r = ${rYaz(an[0].k.r)}).` : ""}</p>${tr.length ? `<p>Bu anlamlı ilişkilerden ${tr.length} tanesi dönemden döneme değişimlere bakınca kayboluyor (tabloda “eğilim?” işaretli). Bunlar büyük olasılıkla iki göstergenin aynı dönemde birlikte büyümesinden kaynaklanıyor.</p>` : ""}<p>Satıra tıklayınca o karşılaştırma ayrıntılı açılır. İlişki, nedensellik anlamına gelmez.</p>`;
      P.tara.querySelector("#tSonuc").innerHTML = istatTablo(TS.slice(0, 25)).replace(/<tr><td>/g, (m, i) => m) + `<p class="bolum-alt">${TS.length > 25 ? `İlk 25 sonuç gösteriliyor. ` : ""}<button class="btn" id="tEkle" type="button">Anlamlı olanları listeme ekle</button></p>`;
      P.tara.querySelectorAll("#tSonuc tbody tr").forEach((tr, i) => { tr.tabIndex = 0; tr.onclick = () => { const s = TS[i]; mA.value = s.a.id; mB.value = s.b.id; ol.value = s.olcu; ac("kars"); kars(); scrollTo({ top: 0, behavior: "smooth" }); }; });
      P.tara.querySelector("#tEkle").onclick = (e) => { an.forEach((s) => LISTE.includes(s) || LISTE.push(s)); listeCiz(); e.target.textContent = `${an.length} karşılaştırma eklendi`; };
    };
    P.tara.querySelector(".eylem").onclick = (e) => {
      const i = e.target.dataset.e; if (!i) return;
      if (i === "bos") { LISTE.length = 0; listeCiz(); }
      if (i === "csv" && LISTE.length) { const s = [["1. gösterge", "2. gösterge", "Ölçü", "n", "r", "p", "q", "Anlamlı"], ...LISTE.map((s) => [s.a.ad, s.b.ad, s.olcu, s.k.n, s.k.r, s.k.p, s.q ?? "", (s.q ?? s.k.p) < 0.05 ? "Evet" : "Hayır"])].map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(";")).join("\n"); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + s], { type: "text/csv" })); a.download = "tuik-karsilastirma-listesi.csv"; a.click(); }
      if (i === "rapor" && LISTE.length) raporAc("Karşılaştırma listesi", `<p class="ust">TÜİK verileriyle Türkiye · Toplu karşılaştırma raporu</p><h1>${LISTE.length} karşılaştırma</h1><h2>Anlamlılık tablosu</h2>${istatTablo(LISTE)}<h2>Karşılaştırmalar tek tek</h2>${LISTE.map((s) => `<h3>${esc(s.a.ad)} ile ${esc(s.b.ad)}</h3>${s.yorum.slice(0, -1).map((x) => `<p>${x}</p>`).join("")}`).join("")}<p>İki göstergenin birlikte hareket etmesi, birinin diğerine yol açtığı anlamına gelmez.</p>`);
    };

    // ---------- 3. otomatik pano ----------
    P.pano.innerHTML = `<div class="kur kur-pano"><label class="genis-l"><span>Göstergeleri seç (en fazla 12)</span><input type="search" id="pF" placeholder="Süz: konut, fiyat, nüfus…" autocomplete="off"></label>
      <div class="secim" id="pSec">${K.K.map((k) => { const ms = K.metrik.filter((m) => m.konu === k); return ms.length ? `<div class="grup" style="--c:${k.renk}"><b class="gb"><i></i>${esc(k.ad)}</b>${ms.map((m) => `<label data-t="${esc(nrm(m.ad + " " + k.ad))}"><input type="checkbox" value="${m.id}"> ${esc(m.ad)}</label>`).join("")}</div>` : ""; }).join("")}</div>
      <div class="pano-alt"><span id="pSay">0 gösterge seçildi</span><button class="btn ana" id="pBas" type="button">Panoyu oluştur</button></div></div><div id="pano"></div>`;
    const pSec = P.pano.querySelector("#pSec"), pSay = P.pano.querySelector("#pSay");
    P.pano.querySelector("#pF").oninput = (e) => { const v = nrm(e.target.value); pSec.querySelectorAll("label").forEach((l) => (l.hidden = v && !l.dataset.t.includes(v))); pSec.querySelectorAll(".grup").forEach((f) => (f.hidden = ![...f.querySelectorAll("label")].some((l) => !l.hidden))); };
    const secili = () => [...pSec.querySelectorAll("input:checked")].map((i) => M(i.value));
    pSec.onchange = (e) => { const s = secili(); if (s.length > 12) { e.target.checked = false; } pSay.textContent = `${secili().length} gösterge seçildi`; };
    (q.get("m") || "").split(",").forEach((id) => { const i = pSec.querySelector(`input[value="${id}"]`); if (i) i.checked = true; });
    let PK = [];
    function panoKur() {
      const S = secili(), out = P.pano.querySelector("#pano");
      const u = new URL(location); u.searchParams.set("m", S.map((m) => m.id).join(",")); history.replaceState(null, "", u);
      if (S.length < 2) { out.innerHTML = `<p class="bos-k">Panoyu oluşturmak için en az iki gösterge seç.</p>`; return; }
      // tüm çiftler: değer düzeyinde ilişki, BH düzeltmesi
      const C2 = []; S.forEach((a, i) => S.slice(i + 1).forEach((b) => { const r = karsilastir(a, b, "duzey"); if (r.k) C2.push(r); }));
      const qq = bh(C2.map((s) => s.k.p)); C2.forEach((s, i) => (s.q = qq[i]));
      const an = C2.filter((s) => s.q < 0.05).sort((x, y) => Math.abs(y.k.r) - Math.abs(x.k.r)), tr = an.filter((s) => s.dk && s.dk.p >= 0.05);
      const ozet = [`Bu panoda ${S.length} gösterge ve aralarındaki ${C2.length} ilişki var.`];
      S.forEach((m) => { const x = kpi({ ...m.g, vurgu: null, kpi_toplam: false, veri: { seriler: [{ ad: "", noktalar: m.n }] } }); m._k = x; });
      if (an.length) ozet.push(`Düzeltilmiş p değerine göre ${an.length} ilişki istatistiksel olarak anlamlı. En güçlüsü <b>${esc(an[0].a.ad)}</b> ile <b>${esc(an[0].b.ad)}</b> arasında (r = ${rYaz(an[0].k.r)}, ${an[0].k.r > 0 ? "aynı yönde" : "ters yönde"}).`);
      else ozet.push("Seçilen göstergeler arasında istatistiksel olarak anlamlı bir ilişki bulunmadı.");
      if (tr.length) ozet.push(`Anlamlı ilişkilerden ${tr.length} tanesi dönemden döneme değişimlerde kayboluyor; bunlar büyük olasılıkla ortak bir zaman eğiliminden kaynaklanıyor.`);
      out.innerHTML = `<h2 class="bolum">Panon hazır</h2><p class="bolum-alt">Seçimin bağlantıya yazıldı; bağlantıyı paylaşan herkes aynı panoyu görür.</p>
        <section class="kpis">${S.map((m) => `<div class="kpi" style="--c:${m.konu.renk}"><span class="ust">${esc(m.konu.ad)}</span><span class="lab">${esc(m.ad)}</span><span class="val">${m._k.v}</span><span class="ctx">${m._k.ctx}</span>${spark(m._k.seri, m.konu.renk)}</div>`).join("")}</section>
        <article class="yorum"><h3>Otomatik özet</h3>${ozet.map((s) => `<p>${s}</p>`).join("")}</article><section class="grid" id="pGrid"></section>
        <div class="eylem"><button class="btn ana" data-e="rapor" type="button">Panoyu rapor olarak düzenle ve indir</button><button class="btn" data-e="bag" type="button">Bağlantıyı kopyala</button></div>`;
      const pg = out.querySelector("#pGrid");
      const mat = kutuYap("İlişki matrisi", "Her hücre iki göstergenin ilişkisini gösterir. Turuncu aynı yönde, mavi ters yönde; yıldız anlamlı ilişkiyi (düzeltilmiş) işaretler.", "genis matris", "Kaynak: TÜİK; hesaplama bu panoda yapıldı");
      PK = [[mat, { id: "matris", tur: "matris", S, C2 }]];
      S.forEach((m) => PK.push([kutuYap(esc(m.konu.ad), esc(m.ad), "", `Kaynak: TÜİK, ${m.g.kaynak} (${m.g.akis})`), { id: "p-" + m.id.replace(/\./g, "-"), tur: "cizgi", birim: m.birim, veri: { seriler: [{ ad: m.ad, noktalar: m.n }] } }]));
      PK.forEach(([el, g], i) => { if (i) el.style.setProperty("--k", S[i - 1].konu.renk); pg.append(el); });
      PK.forEach(([el, g]) => el.offsetParent && ciz(el, g));
      out.querySelector(".eylem").onclick = (e) => {
        const i = e.target.dataset.e; if (!i) return;
        if (i === "bag") { navigator.clipboard?.writeText(location.href); e.target.textContent = "Kopyalandı"; }
        if (i === "rapor") raporAc("Benim TÜİK panom", `<p class="ust">TÜİK verileriyle Türkiye · Otomatik pano</p><h1>Benim TÜİK panom</h1><h2>Göstergeler</h2><table><tr><th>Gösterge</th><th>Konu</th><th class="n">Son değer</th><th>Dönem ve değişim</th></tr>${S.map((m) => `<tr><td>${esc(m.ad)}</td><td>${esc(m.konu.ad)}</td><td class="n">${m._k.v}</td><td>${m._k.ctx.replace(/<[^>]+>/g, "")}</td></tr>`).join("")}</table>
          <h2>Özet</h2>${ozet.map((s) => `<p>${s}</p>`).join("")}<h2>İlişki matrisi</h2>${svgAl(mat)}<h2>Anlamlılık tablosu</h2>${istatTablo(C2.slice().sort((x, y) => x.q - y.q))}<h2>Grafikler</h2><div class="iki">${PK.slice(1).map(([el], i) => `<div><h3>${esc(S[i].ad)}</h3>${svgAl(el)}</div>`).join("")}</div>`);
      };
    }
    P.pano.querySelector("#pBas").onclick = panoKur;
    let t; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => [...kutular, ...PK].forEach(([el, g]) => el.offsetParent && ciz(el, g)), 150); });
    addEventListener("tk-tema", () => [...kutular, ...PK].forEach(([el, g]) => el.offsetParent && ciz(el, g)));
    ac(["kars", "tara", "pano"].includes(q.get("s")) ? q.get("s") : "kars");
    kars();
    if (q.get("m")) panoKur();
  }

  // ---------- ilişki matrisi (ısı haritası, ıraksak renk: mavi ters, turuncu aynı yön) ----------
  function matris(box, g, card) {
    const c = C(card), T = tip(box), S = g.S, n = S.length, W = box.clientWidth - 20;
    const lab = Math.min(260, W * 0.36), hc = Math.max(18, Math.min(52, (W - lab - 10) / n)), U = 20, H = n * hc + 8 + U;
    box.style.height = H + 12 + "px";
    const renk = d3.scaleLinear().domain([-1, 0, 1]).range([SLOT[0], c.grid, SLOT[1]]).interpolate(d3.interpolateRgb);
    const bul = (a, b) => g.C2.find((s) => (s.a === a && s.b === b) || (s.a === b && s.b === a));
    const svg = d3.select(box).insert("svg", ".tk-tip").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", "İlişki matrisi");
    const kes = Math.floor(lab / 6.4) - 3;
    S.forEach((a, i) => {
      svg.append("text").attr("x", lab + i * hc + hc / 2).attr("y", 13).attr("text-anchor", "middle").attr("font-size", 11).attr("font-weight", 600).attr("font-family", c.mono).attr("fill", c.muted).text(i + 1);
      svg.append("text").attr("x", lab - 8).attr("y", U + 4 + i * hc + hc / 2 + 4).attr("text-anchor", "end").attr("font-size", 11).attr("font-family", c.mono).attr("fill", c.ink).text(`${i + 1}. ` + (a.ad.length > kes ? a.ad.slice(0, kes - 1) + "…" : a.ad)).append("title").text(a.ad);
      S.forEach((b, j) => {
        const s = i === j ? null : bul(a, b), r = i === j ? 1 : s ? s.k.r : null;
        const x0 = lab + j * hc, y0 = U + 4 + i * hc;
        svg.append("rect").attr("x", x0 + 1).attr("y", y0 + 1).attr("width", hc - 2).attr("height", hc - 2).attr("rx", 6).attr("fill", r == null ? c.surf : i === j ? c.grid : renk(r)).attr("stroke", r == null ? c.grid : "none")
          .on("pointermove", (e) => { if (!s) return; const [mx, my] = d3.pointer(e, box); T.show(mx, my, `<b>${esc(a.ad)}</b><br>${esc(b.ad)}<br>r = ${rYaz(s.k.r)} · p = ${pyaz(s.k.p)} · q = ${pyaz(s.q)}<br>${s.k.n} ortak dönem`); }).on("pointerleave", T.hide);
        if (s && hc >= 28) svg.append("text").attr("x", x0 + hc / 2).attr("y", y0 + hc / 2 + 4).attr("text-anchor", "middle").attr("font-size", 10.5).attr("font-weight", 600).attr("font-family", c.mono).attr("fill", Math.abs(r) > 0.6 ? "#fff" : c.ink).attr("pointer-events", "none").text(rYaz(r) + (s.q < 0.05 ? "*" : ""));
      });
    });
  }
  CIZ.matris = matris;

  window.TK = { kok: "./", konuSayfasi, anaSayfa, analizSayfasi, olusturSayfasi, sayi, donem, istat: { korelasyon, spearman, ibeta, degisim, yillik, sonraki, bh } };
})();
