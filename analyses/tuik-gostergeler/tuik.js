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
    document.getElementById("menu").innerHTML = `<a href="${TK.kok}" style="--c:var(--ink-2)"${aktif ? "" : ' aria-current="page"'} title="Genel bakış"><i></i><span>Genel bakış</span></a>` +
      `<a href="${TK.kok}analizler/" style="--c:var(--ink-2)"${aktif === "analizler" ? ' aria-current="page"' : ""} title="Analizler ve ön görüler"><i class="yildiz"></i><span>Analizler ve ön görüler</span></a><hr>` +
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

  window.TK = { kok: "./", konuSayfasi, anaSayfa, analizSayfasi, sayi, donem };
})();
