/* TÜİK panosu: ortak çizim kodu. Ana sayfa ve konu sayfaları veri/*.json dosyalarını okur.
   Grafik türleri: cizgi (zaman serisi), cubuk (son dönem sıralaması), harita (il), piramit (yaş-cinsiyet). */
(function () {
  // dil: Türkçe varsayılan; İngilizce modda arayüz ve grafik metinleri *_en alanlarından gelir
  const EN = document.documentElement.lang === "en", LOC = EN ? "en-GB" : "tr-TR";
  const T = (t, e) => (EN ? e : t);
  const L = (o, k) => (o ? (EN && o[k + "_en"]) || o[k] : "");
  const AY = EN ? ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
    : ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
  const nf = (d) => new Intl.NumberFormat(LOC, { minimumFractionDigits: d, maximumFractionDigits: d });
  const css = (v, el = document.documentElement) => getComputedStyle(el).getPropertyValue(v).trim();
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // İngilizce modda veri dosyalarındaki *_en alanlarını asıl alanların yerine koy (kategori adları TÜİK'te yalnızca Türkçe)
  const SERI_EN = { Toplam: "Total", Erkek: "Men", Kadın: "Women", Malzeme: "Materials", İşçilik: "Labour", "15 yaş ve üstü": "Age 15+", "15-24 yaş": "Age 15-24",
    "Atıl işgücü oranı": "Underutilisation rate", "Eksik istihdam + işsiz": "Underemployed + unemployed", "İşsiz + potansiyel işgücü": "Unemployed + potential labour force",
    "İşsizlik oranı": "Unemployment rate", Tarım: "Agriculture", "Tarım dışı": "Non-agriculture", "0-14 yaş": "Age 0-14", "15-64 yaş": "Age 15-64", "65 yaş ve üstü": "Age 65+",
    "İkinci el": "Second-hand", "İlk el": "New", Benzin: "Petrol", Motorin: "Diesel", "Doğal gaz": "Natural gas", Elektrik: "Electricity", "Hizmet ihracatı": "Service exports",
    "Hizmet ithalatı": "Service imports", Otomobil: "Cars", Motosiklet: "Motorcycles", Kamyonet: "Vans", Traktör: "Tractors", Kamyon: "Lorries", Otobüs: "Buses", Minibüs: "Minibuses",
    "Hastanede (30 gün içinde)": "In hospital (within 30 days)", "Kaza yerinde": "At the scene", "Türkiye'de yaşayanlar": "Residents", "Yabancı ziyaretçiler": "Foreign visitors",
    "Eğilim sürerse": "If the trend continues", "Yıllık enflasyon": "Annual inflation", "Son 3 ayın hızı, yıla yayılmış": "Last 3 months, annualised" };
  const yerelG = (g) => {
    if (!g) return g;
    ["baslik", "alt", "ozet", "kpi"].forEach((k) => { if (g[k + "_en"]) g[k] = g[k + "_en"]; });
    if (g.vurgu) g.vurgu = SERI_EN[g.vurgu] || g.vurgu;
    g.veri?.seriler?.forEach((x) => (x.ad = SERI_EN[x.ad] || x.ad));
    return g;
  };
  function yerel(d) {
    if (!EN || !d || typeof d !== "object") return d;
    if (d.grafikler) { d.grafikler.forEach(yerelG); if (d.kisaca) d.kisaca = d.grafikler.filter((g) => g.ozet).map((g) => g.ozet).slice(0, d.kisaca.length); }
    ["ad", "giris"].forEach((k) => { if (d[k + "_en"]) d[k] = d[k + "_en"]; });
    if (d.konular) d.konular.forEach((k) => { ["ad", "giris"].forEach((x) => { if (k[x + "_en"]) k[x] = k[x + "_en"]; }); if (k.vitrin) { yerelG(k.vitrin); k.kisaca = [k.vitrin.ozet]; } });
    if (d.analizler) d.analizler.forEach((a) => { ["baslik", "bulgu", "ongoru", "yontem", "sonuc"].forEach((k) => { if (a[k + "_en"]) a[k] = a[k + "_en"]; }); yerelG(a.grafik); });
    return d;
  }
  const oku = (u, nc = true) => fetch(u, nc ? { cache: "no-cache" } : {}).then((r) => r.json()).then(yerel);

  // "2026-11" | "2026-Q3" | "2026-S1" | "2026" -> tarih + okunur ad
  function donem(p) {
    let m;
    if ((m = /^(\d{4})-(\d{2})$/.exec(p))) return { t: new Date(+m[1], +m[2] - 1), s: `${AY[+m[2] - 1]} ${m[1]}` };
    if ((m = /^(\d{4})-Q(\d)$/.exec(p))) return { t: new Date(+m[1], (+m[2] - 1) * 3 + 1), s: EN ? `Q${m[2]} ${m[1]}` : `${m[1]} ${m[2]}. çeyrek` };
    if ((m = /^(\d{4})-S(\d)$/.exec(p))) return { t: new Date(+m[1], (+m[2] - 1) * 6 + 2), s: EN ? `H${m[2]} ${m[1]}` : `${m[1]} ${m[2]}. yarıyıl` };
    if ((m = /^(\d{4})$/.exec(p))) return { t: new Date(+m[1], 6), s: m[1] };
    return { t: new Date(p), s: p };
  }
  // büyük sayıları okunur kısalt: 86.092.168 -> 86,1 milyon
  function sayi(v, birim) {
    const a = Math.abs(v);
    let s;
    if (birim === "%" || birim === "‰") s = nf(1).format(v);
    else if (a >= 1e9) s = nf(1).format(v / 1e9) + T(" milyar", " billion");
    else if (a >= 1e6) s = nf(1).format(v / 1e6) + T(" milyon", " million");
    else if (a >= 1e4) s = nf(0).format(v);
    else s = nf(a < 10 && v % 1 ? 2 : a < 100 && v % 1 ? 1 : 0).format(v);
    s = s.replace(/^-/, "−");
    if (birim === "%") return EN ? s + "%" : "%" + s;
    return birim && birim !== "sayı" ? `${s} ${EN ? BIRIM_EN[birim] ?? birim : birim}` : s;
  }
  const BIRIM_EN = { kişi: "people", bebek: "births", çocuk: "children", yaş: "years", yıl: "years", konut: "homes", araç: "vehicles", kaza: "crashes", traktör: "tractors", ton: "tonnes", litre: "litres", puan: "pts", "milyon $": "million $", "milyon TL": "million TL" };
  const kisa = (v) => { const a = Math.abs(v); return (a >= 1e9 ? nf(1).format(v / 1e9) + T(" mr", " bn") : a >= 1e6 ? nf(1).format(v / 1e6) + T(" mn", " m") : a >= 1e4 ? nf(0).format(v / 1e3) + T(" bin", "k") : nf(a < 10 && v % 1 ? 1 : 0).format(v)).replace(/,0 /, " ").replace(/^-/, "−"); };

  // Çok serili grafikler için sabit sıralı palet (theme.css --s1..--s5; renk körlüğü modunda Okabe-Ito).
  // Tek seri vurgu rengini (--accent) alır. Renk körlüğü modunda çizgiler ayrıca kesik desenle ayrılır.
  const SL = () => [1, 2, 3, 4, 5].map((i) => css("--s" + i));
  const RK = () => document.documentElement.dataset.cvd === "1";
  const DESEN = ["", "7 4", "2 3", "10 3 2 3", "4 4"];
  // Renk körlüğü modunda her seri ayrıca kendi şekliyle işaretlenir (renk tek ayırt edici olmasın).
  const SEKIL = [[d3.symbolCircle, "●"], [d3.symbolSquare, "■"], [d3.symbolTriangle, "▲"], [d3.symbolDiamond, "◆"], [d3.symbolCross, "✚"]];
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
    lg.innerHTML = ogeler.map(([ad, renk, stil, isr]) => `<span style="--c:${renk}">${isr ? `<b class="isr" style="color:${renk}">${isr}</b>` : ""}<i${stil ? ` style="${stil}"` : ""}></i>${esc(ad)}</span>`).join("");
    box.append(lg);
    return lg;
  }

  // ---------- çizgi ----------
  function cizgi(box, g, card) {
    const cok = g.veri.seriler.length > 1;
    const c = C(card), TP = tip(box);
    // renk varlığa bağlı: Erkek/Kadın/Toplam her grafikte aynı renk
    const P = SL(), sabit = { Toplam: c.ink, Erkek: P[1], Kadın: P[0], Total: c.ink, Men: P[1], Women: P[0] }, kalan = P.filter((r) => !g.veri.seriler.some((s) => sabit[s.ad] === r));
    let j = 0, n = 0, m = 0;
    const rk = RK() && cok;
    const S = g.veri.seriler.map((s) => ({ sekil: rk && !s.kesik ? SEKIL[m++ % SEKIL.length] : null, ad: s.ad, kesik: s.kesik, desen: s.kesik ? "5 5" : RK() && cok ? DESEN[n++ % DESEN.length] : "", renk: !cok ? c.k : s.kesik ? c.muted : sabit[s.ad] || kalan[j++ % kalan.length], d: s.noktalar.map(([p, v]) => ({ ...donem(p), p, v })) }));
    const lgH = cok ? lejant(box, S.map((s) => [s.ad, s.renk, s.desen ? `background:none;border-top:2.5px ${s.kesik || s.desen.startsWith("2") ? "dotted" : "dashed"} ${s.renk};width:18px;height:0;border-radius:0` : "", s.sekil && s.sekil[1]])).offsetHeight + 8 : 0;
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
    const alanli = []; // ponytail: alan dolgusu kaldırıldı; çizgi tek başına daha okunur
    const defs = svg.append("defs");
    alanli.forEach((s, i) => {
      const lg = defs.append("linearGradient").attr("id", gid + i).attr("x1", 0).attr("x2", 0).attr("y1", 0).attr("y2", 1);
      lg.append("stop").attr("offset", 0).attr("stop-color", s.renk).attr("stop-opacity", cok ? 0.16 : 0.32);
      lg.append("stop").attr("offset", 1).attr("stop-color", s.renk).attr("stop-opacity", 0);
      svg.append("path").datum(s.d).attr("fill", `url(#${gid}${i})`).attr("d", d3.area().defined((d) => d.v != null).x((d) => x(d.t)).y0(H - M.b).y1((d) => y(d.v)).curve(egri));
    });
    S.forEach((s) => svg.append("path").datum(s.d).attr("fill", "none").attr("stroke", s.renk).attr("stroke-width", s.kesik ? 1.6 : rk ? 2.6 : 2).attr("stroke-linejoin", "round").attr("stroke-linecap", s.desen ? "butt" : "round").attr("stroke-dasharray", s.desen || null).attr("d", line));
    // renk körlüğü: her seride aralıklı şekil işaretleri
    if (rk) S.forEach((s, i) => {
      if (!s.sekil) return;
      const d = s.d.filter((z) => z.v != null), adim = Math.max(1, Math.round(d.length / 7)), kay = Math.round((adim * i) / S.length);
      svg.append("g").selectAll("path").data(d.filter((z, k) => (k + kay) % adim === 0)).join("path")
        .attr("transform", (z) => `translate(${x(z.t)},${y(z.v)})`).attr("d", d3.symbol(s.sekil[0], 46)).attr("fill", s.renk).attr("stroke", c.surf).attr("stroke-width", 1.5);
    });
    // seri sonlarında değer etiketi (çakışmayı it)
    const ends = S.map((s) => ({ s, y: y(s.d[s.d.length - 1].v), last: s.d[s.d.length - 1] })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
    ends.forEach((e) => {
      if (e.s.sekil) svg.append("path").attr("transform", `translate(${x(e.last.t)},${y(e.last.v)})`).attr("d", d3.symbol(e.s.sekil[0], 80)).attr("fill", e.s.renk).attr("stroke", c.surf).attr("stroke-width", 2);
      else svg.append("circle").attr("cx", x(e.last.t)).attr("cy", y(e.last.v)).attr("r", 4).attr("fill", e.s.renk).attr("stroke", c.surf).attr("stroke-width", 2);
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
        TP.show(10 + x(t) * k, d3.min(satir, (z) => y(z[1].v)) * k, `<b>${satir[0][1].s}</b><br>` + satir.map(([s, d]) => `${s.sekil ? `<span style="color:${s.renk}">${s.sekil[1]}</span> ` : ""}${cok ? esc(s.ad) + ": " : ""}${sayi(d.v, g.birim)}`).join("<br>"));
      }).on("pointerleave", () => { dot.style("display", "none"); TP.hide(); });
  }

  // ---------- çubuk ----------
  function cubuk(box, g, card) {
    const W = box.clientWidth - 20, Hk = Math.max(120, box.clientHeight - 4);
    const sigar = Math.max(3, Math.floor(Hk / 19)), K = g.veri.kategoriler.slice(0, sigar);
    const gap = 5, bh = Math.max(9, Math.min(26, Hk / K.length - gap)), fs = bh < 13 ? 10.5 : 12;
    const lw = Math.min(220, Math.max(110, W * 0.45)), M = { t: 2, r: 70, l: lw };
    const H = Math.max(Hk, M.t + K.length * (bh + gap));
    const c = C(card), TP = tip(box);
    const x = d3.scaleLinear().domain([Math.min(0, d3.min(K, (d) => d[1])), d3.max(K, (d) => d[1])]).range([M.l, W - M.r]);
    const svg = d3.select(box).insert("svg", ".tk-tip").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", g.baslik);
    const r = svg.selectAll("g").data(K).join("g").attr("transform", (d, i) => `translate(0,${M.t + i * (bh + gap)})`);
    const kes = Math.floor(lw / (fs * 0.52));
    r.append("text").attr("x", M.l - 8).attr("y", bh / 2 + fs * 0.35).attr("text-anchor", "end").attr("font-size", fs).attr("font-family", c.mono).attr("fill", c.ink)
      .text((d) => (d[0].length > kes ? d[0].slice(0, kes - 1) + "…" : d[0])).append("title").text((d) => d[0]);
    r.append("path").attr("fill", (d) => (g.vurgu_kat && d[0] === g.vurgu_kat ? c.ink : c.k)).attr("d", (d) => {
      const x0 = x(Math.min(0, d[1])), w = Math.max(1, Math.abs(x(d[1]) - x(0))), rr = Math.min(3, bh / 2, w / 2);
      return d[1] >= 0 ? `M${x0},0h${w - rr}a${rr},${rr} 0 0 1 ${rr},${rr}v${bh - 2 * rr}a${rr},${rr} 0 0 1 -${rr},${rr}h-${w - rr}z`
        : `M${x0 + w},0h-${w - rr}a${rr},${rr} 0 0 0 -${rr},${rr}v${bh - 2 * rr}a${rr},${rr} 0 0 0 ${rr},${rr}h${w - rr}z`;
    });
    r.append("text").attr("x", (d) => x(Math.max(0, d[1])) + 7).attr("y", bh / 2 + fs * 0.35).attr("font-family", c.mono).attr("font-size", fs - 0.5).attr("font-weight", 600).attr("fill", c.ink).text((d) => kisa(d[1]));
    if (x.domain()[0] < 0) svg.append("line").attr("x1", x(0)).attr("x2", x(0)).attr("y1", 0).attr("y2", H).attr("stroke", c.muted);
    r.append("rect").attr("x", 0).attr("width", W).attr("y", -gap / 2).attr("height", bh + gap).attr("fill", "transparent")
      .on("pointermove", (e, d) => { const [mx, my] = d3.pointer(e, box); TP.show(mx, my, `<b>${esc(d[0])}</b><br>${sayi(d[1], g.birim)} · ${donem(g.veri.donem).s}`); }).on("pointerleave", TP.hide);
  }

  // ---------- harita ----------
  const norm = (s) => s.toLocaleLowerCase("tr").replace(/[^a-zçğıöşü]/g, "").replace(/^afyon$/, "afyonkarahisar").replace("kahramanmaras", "kahramanmaraş");
  let GEO;
  async function harita(box, g, card) {
    GEO = GEO || (await fetch(TK.kok + "il.json").then((r) => r.json()));
    const yan = box.clientWidth > 560 ? 190 : 0, c = C(card), TP = tip(box);
    const W = box.clientWidth - 20 - yan, H = Math.max(150, box.clientHeight - 26);
    if (yan) {
      const il = g.veri.iller, sat = (d, i) => `<li><span>${i}. ${esc(d[1])}</span><b>${g.birim === "%" ? "%" : ""}${kisa(d[2]) === nf(0).format(d[2]) && d[2] % 1 ? nf(2).format(d[2]) : kisa(d[2])}</b></li>`;
      const r = document.createElement("div"); r.className = "tk-rank";
      r.innerHTML = `<h4>${T("En yüksek 5 il", "Top 5 provinces")}</h4><ol>${il.slice(0, 5).map((d, i) => sat(d, i + 1)).join("")}</ol><h4>${T("En düşük 5 il", "Bottom 5 provinces")}</h4><ol>${il.slice(-5).map((d, i) => sat(d, il.length - 4 + i)).join("")}</ol>`;
      box.append(r);
    }
    const deg = new Map(g.veri.iller.map(([kod, ad, v]) => [norm(ad), { ad, v }]));
    const vals = g.veri.iller.map((d) => d[2]);
    const col = d3.scaleQuantile().domain(vals).range(RK() ? d3.quantize((t) => d3.interpolateCividis(1 - t * 0.92), 5) : d3.quantize(d3.interpolateRgb(css("--grid"), c.k), 6).slice(1));
    const pr = d3.geoMercator().fitExtent([[0, 4], [W, H]], GEO), path = d3.geoPath(pr);
    const svg = d3.select(box).insert("svg", ".tk-tip").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", g.baslik).style("height", H + "px").style("width", W + "px");
    svg.append("g").selectAll("path").data(GEO.features).join("path").attr("d", path).attr("stroke", c.surf).attr("stroke-width", 0.8)
      .attr("fill", (f) => { const d = deg.get(norm(f.properties.ad)); return d ? col(d.v) : c.grid; })
      .on("pointermove", (e, f) => { const d = deg.get(norm(f.properties.ad)), [mx, my] = d3.pointer(e, box); d3.select(e.currentTarget).attr("stroke", c.ink).raise(); TP.show(mx, my, `<b>${esc(f.properties.ad)}</b><br>${d ? sayi(d.v, g.birim) : "veri yok"}`); })
      .on("pointerleave", (e) => { d3.select(e.currentTarget).attr("stroke", c.surf); TP.hide(); });
    const q = [d3.min(vals), ...col.quantiles(), d3.max(vals)];
    lejant(box, col.range().map((r, i) => [`${kisa(q[i])}–${kisa(q[i + 1])}`, r, "height:10px;width:16px"]), true).style.right = yan + 16 + "px";
  }

  // ---------- piramit ----------
  function piramit(box, g, card) {
    const v = g.veri, W = box.clientWidth - 20, H = Math.max(160, box.clientHeight - 4), n = v.yaslar.length, bh = (H - 24) / n - 2;
    const c = C(card), TP = tip(box), mid = W / 2, lab = 44;
    const tot = d3.sum(v.erkek) + d3.sum(v.kadin), mx = d3.max([...v.erkek, ...v.kadin]);
    const x = d3.scaleLinear().domain([0, mx]).range([0, mid - lab / 2 - 8]);
    const svg = d3.select(box).insert("svg", ".tk-tip").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", g.baslik);
    let erkF = SL()[1];
    if (RK()) {
      const pid = "tar-" + Math.random().toString(36).slice(2);
      const pt = svg.append("defs").append("pattern").attr("id", pid).attr("patternUnits", "userSpaceOnUse").attr("width", 6).attr("height", 6).attr("patternTransform", "rotate(45)");
      pt.append("rect").attr("width", 6).attr("height", 6).attr("fill", SL()[1]);
      pt.append("rect").attr("width", 2.2).attr("height", 6).attr("fill", c.surf).attr("opacity", 0.75);
      erkF = `url(#${pid})`;
    }
    v.yaslar.forEach((y, i) => {
      const yy = H - 22 - (i + 1) * (bh + 2), e = v.erkek[i], k = v.kadin[i];
      svg.append("rect").attr("x", mid - lab / 2 - x(e)).attr("y", yy).attr("width", x(e)).attr("height", bh).attr("rx", Math.min(3, bh / 2)).attr("fill", erkF);
      svg.append("rect").attr("x", mid + lab / 2).attr("y", yy).attr("width", x(k)).attr("height", bh).attr("rx", Math.min(3, bh / 2)).attr("fill", SL()[0]);
      svg.append("text").attr("x", mid).attr("y", yy + bh / 2 + 3.5).attr("text-anchor", "middle").attr("font-family", c.mono).attr("font-size", 9.5).attr("fill", c.muted).text(y);
      svg.append("rect").attr("x", 0).attr("y", yy).attr("width", W).attr("height", bh + 2).attr("fill", "transparent")
        .on("pointermove", (ev) => { const [a, b] = d3.pointer(ev, box); TP.show(a, b, `<b>${esc(y)} ${T("yaş", "years")}</b><br>${T("Erkek", "Men")}: ${sayi(e)}<br>${T("Kadın", "Women")}: ${sayi(k)}<br>${T("Nüfusun", "Share of population:")} ${sayi(((e + k) / tot) * 100, "%")}`); })
        .on("pointerleave", TP.hide);
    });
    svg.append("text").attr("x", mid - lab / 2 - 4).attr("y", H - 6).attr("text-anchor", "end").attr("font-family", c.mono).attr("font-size", 11).attr("fill", c.ink).text(RK() ? T("◀ Erkek (taralı)", "◀ Men (hatched)") : T("◀ Erkek", "◀ Men"));
    svg.append("text").attr("x", mid + lab / 2 + 4).attr("y", H - 6).attr("font-family", c.mono).attr("font-size", 11).attr("fill", c.ink).text(T("Kadın ▶", "Women ▶"));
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
        fark = `<b class="d ${durum}" title="${durum === "iyi" ? T("Olumlu yönde değişim", "Change for the better") : durum === "kotu" ? T("Olumsuz yönde değişim", "Change for the worse") : T("Yön yorumu yok", "No judgement on direction")}">${ok} ${g.birim === "%" ? nf(1).format(Math.abs(d)) + T(" puan", " pts") : sayi(Math.abs(d), "%")}</b> ${T("bir yılda", "in a year")} · `;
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
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${p}" fill="none" style="stroke:${renk}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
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
    if (g.tur === "cizgi") { bas = [T("Dönem", "Period"), ...v.seriler.map((s) => s.ad)]; const ps = [...new Set(v.seriler.flatMap((s) => s.noktalar.map((n) => n[0])))].sort().reverse(); sat = ps.map((p) => [donem(p).s, ...v.seriler.map((s) => { const n = s.noktalar.find((z) => z[0] === p); return n ? sayi(n[1], g.birim) : "–"; })]); }
    else if (g.tur === "cubuk") { bas = ["", T("Değer", "Value")]; sat = v.kategoriler.map(([k, x]) => [k, sayi(x, g.birim)]); }
    else if (g.tur === "harita") { bas = [T("İl", "Province"), T("Değer", "Value")]; sat = v.iller.map(([, a, x]) => [a, sayi(x, g.birim)]); }
    else { bas = [T("Yaş", "Age"), T("Erkek", "Men"), T("Kadın", "Women")]; sat = v.yaslar.map((y, i) => [y, sayi(v.erkek[i]), sayi(v.kadin[i])]).reverse(); }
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
      `<text x="20" y="${H + ust + 26}" font-family="sans-serif" font-size="11" fill="${css("--muted")}">${T("Kaynak", "Source")}: TÜİK, ${esc(g.kaynak)} (${g.akis}) · setosfk.github.io/analyses/tuik-gostergeler</text>`;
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
        <div class="ic"><button type="button" class="tb" aria-pressed="false" title="${T("Tabloyu göster", "Show table")}" aria-label="${T("Tabloyu göster", "Show table")}">${IKON_TABLO}</button><a href="#${g.id}" title="${T("Bu grafiğin bağlantısı", "Link to this chart")}" aria-label="${T("Bu grafiğin bağlantısı", "Link to this chart")}">#</a></div></header>
      <div class="ch"></div>
      <div class="tbl">${tabloHTML(g)}</div>
      <footer><span class="src" title="${esc(g.alt || "")} ${T("Kaynak", "Source")}: TÜİK, ${esc(g.kaynak)} (${g.akis})">${g.ozet && g.alt ? esc(g.alt) + " " : ""}${T("Kaynak", "Source")}: TÜİK, ${esc(g.kaynak)}</span>
        <span class="dl" aria-label="${T("Bu veriyi indir", "Download this data")}"><a href="${dosya}.csv" download>CSV</a><a href="${dosya}.xlsx" download>Excel</a><button type="button" class="pn">PNG</button></span></footer>`;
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
  function saat(iso) { return T("Güncellendi: ", "Updated: ") + new Date(iso.replace("Z", ":00Z")).toLocaleString(LOC, { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Istanbul" }); }
  function menu(O, aktif) {
    arama();
    document.getElementById("menu").innerHTML = `<button type="button" class="ara-btn" onclick="TK.ara()" title="${T("Ara", "Search")} (⌘K)"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m13 13 4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span>${T("Ara", "Search")}</span><kbd>⌘K</kbd></button>` +
      `<a href="${TK.kok}" style="--c:var(--ink-2)"${aktif ? "" : ' aria-current="page"'} title="${T("Genel bakış", "Overview")}"><i></i><span>${T("Genel bakış", "Overview")}</span></a>` +
      `<a href="${TK.kok}analizler/" style="--c:var(--ink-2)"${aktif === "analizler" ? ' aria-current="page"' : ""} title="${T("Bulgular ve eğilimler", "Findings and trends")}"><i class="yildiz"></i><span>${T("Bulgular ve eğilimler", "Findings and trends")}</span></a>` +
      `<a href="${TK.kok}olustur/" style="--c:var(--ink-2)"${aktif === "olustur" ? ' aria-current="page"' : ""} title="${T("Göstergeleri karşılaştır ve rapor oluştur", "Compare indicators and build a report")}"><i class="arti"></i><span>${T("Karşılaştır ve rapor", "Compare and report")}</span></a><hr>` +
      O.konular.map((k) => `<a class="konu-l" href="${TK.kok}${k.id}/" style="--c:${k.renk}"${k.id === aktif ? ' aria-current="page"' : ""} title="${esc(k.ad)}"><i></i><span>${esc(k.ad)}</span></a>`).join("");
    document.querySelector('#menu [aria-current="page"]')?.scrollIntoView({ inline: "center", block: "nearest" });
  }
  function panel() {
    const b = document.getElementById("daralt"), app = document.querySelector(".app");
    const ayarla = (dar) => { app.classList.toggle("dar", dar); b.setAttribute("aria-expanded", !dar); b.title = b.ariaLabel = dar ? T("Menüyü aç", "Open menu") : T("Menüyü daralt", "Collapse menu"); };
    let dar = false; try { dar = localStorage.getItem("tk-dar") === "1"; } catch (e) {}
    ayarla(dar && innerWidth > 860);
    // Telefonda menü üst çubukta açılır kapanır bir liste olur; arama ayrı bir düğmeyle hep elde.
    const mob = matchMedia("(max-width: 860px)");
    if (!document.querySelector(".ara-mob")) {
      const a = document.createElement("button"); a.type = "button"; a.className = "ara-mob"; a.ariaLabel = a.title = T("Ara", "Search");
      a.innerHTML = `<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m13 13 4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
      a.onclick = () => TK.ara(); b.before(a);
    }
    const ikon = b.innerHTML, carpi = `<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3.5 3.5l9 9M12.5 3.5l-9 9"/></svg>`;
    const ac = (v) => { app.classList.toggle("acik", v); b.innerHTML = v ? carpi : ikon; b.setAttribute("aria-expanded", v); b.title = b.ariaLabel = v ? T("Menüyü kapat", "Close menu") : T("Menüyü aç", "Open menu"); };
    if (mob.matches) ac(false);
    document.getElementById("menu").addEventListener("click", (e) => { if (mob.matches && e.target.closest("a")) ac(false); });
    addEventListener("keydown", (e) => { if (e.key === "Escape" && app.classList.contains("acik")) { ac(false); b.focus(); } });
    b.onclick = () => { if (mob.matches) return ac(!app.classList.contains("acik")); dar = !app.classList.contains("dar"); ayarla(dar); try { localStorage.setItem("tk-dar", dar ? "1" : "0"); } catch (e) {} setTimeout(() => dispatchEvent(new Event("resize")), 220); };
  }
  // ayarlar: tema, renk körlüğü modu, dil. Hepsi tarayıcıda saklanır.
  function tema() {
    panel();
    const h = document.documentElement, eski = document.getElementById("tema");
    const ay = document.createElement("div"); ay.className = "ayar"; ay.setAttribute("role", "group"); ay.ariaLabel = T("Görünüm ayarları", "Display settings");
    ay.innerHTML = `<button class="btn" type="button" data-a="tema"></button><button class="btn" type="button" data-a="cvd" title="${T("Renk körlüğüne uygun palet; çizgiler desen ve şekille, haritalar renk körlüğüne uygun skalayla ayrılır", "Colour-blind safe palette; lines get patterns and shapes, maps a colour-blind safe scale")}"></button><button class="btn" type="button" data-a="dil" lang="${EN ? "tr" : "en"}">${EN ? "Türkçe" : "English"}</button>`;
    eski.replaceWith(ay);
    const yaz = () => {
      const d = h.getAttribute("data-theme") === "dark", c = h.dataset.cvd === "1";
      ay.querySelector('[data-a="tema"]').textContent = d ? T("Açık tema", "Light") : T("Koyu tema", "Dark");
      const cb = ay.querySelector('[data-a="cvd"]'); cb.textContent = T("Renk körlüğü", "Colour-blind"); cb.setAttribute("aria-pressed", c);
    };
    yaz();
    const sakla = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
    ay.onclick = (e) => {
      const a = e.target.closest("button")?.dataset.a; if (!a) return;
      if (a === "dil") { sakla("tk-dil", EN ? "tr" : "en"); return location.reload(); }
      if (a === "tema") { const d = h.getAttribute("data-theme") === "dark" ? "light" : "dark"; h.setAttribute("data-theme", d); sakla("pd-theme", d); }
      if (a === "cvd") { const c = h.dataset.cvd === "1"; if (c) delete h.dataset.cvd; else h.dataset.cvd = "1"; sakla("tk-cvd", c ? "0" : "1"); }
      yaz(); dispatchEvent(new Event("tk-tema"));
    };
    if (EN) {
      const br = document.querySelector(".brand"); br.querySelector("b").textContent = "TÜİK Dashboard"; br.querySelector("span").textContent = "Türkiye's official statistics";
      const al = document.querySelector('.side .alt a[download]'); if (al) al.textContent = "All data (Excel)";
      const hz = document.querySelector(".side .alt span"); if (hz) hz.firstChild.textContent = "Made by ";
      document.querySelectorAll("[data-en]").forEach((n) => (n.innerHTML = n.dataset.en));
    }
  }
  // grafikler ekrana yaklaşınca çizilir: 100'ü aşkın kartlı sayfa da hızlı açılsın
  function cizdir(kutular) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      const k = kutular.find(([el]) => el === e.target);
      if (k && k[0].offsetParent) { ciz(k[0], k[1]); k[0]._cizildi = true; io.unobserve(k[0]); }
    }), { rootMargin: "600px 0px" });
    kutular.forEach(([el]) => io.observe(el));
    const hepsi = () => kutular.forEach(([el, g]) => { if (el._cizildi && el.offsetParent) ciz(el, g); });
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
    const [K, O] = await Promise.all([oku(`${TK.kok}veri/${id}.json`), oku(`${TK.kok}veri/ozet.json`)]);
    menu(O, id); tema();
    // "Güncellendi" yerine iki ayrı bilgi: son kontrol (günde iki kez) ve verinin en son değiştiği gün.
    const gun = (iso) => new Date(iso.replace("Z", ":00Z")).toLocaleDateString(LOC, { day: "numeric", month: "long", timeZone: "Europe/Istanbul" });
    document.getElementById("guncel").textContent = saat(O.guncellendi).replace(T("Güncellendi", "Updated"), T("Son kontrol", "Last checked")) + (gun(K.guncellendi) !== gun(O.guncellendi) ? T(` · Yeni veri en son ${gun(K.guncellendi)} tarihinde geldi`, ` · Last new data on ${gun(K.guncellendi)}`) : "");
    document.getElementById("say").textContent = T(`${K.grafikler.length} grafik · ${K.tum_setler.length} veri seti`, `${K.grafikler.length} charts · ${K.tum_setler.length} datasets`);
    if (EN) { document.querySelector(".bar h1").innerHTML = "<i></i>" + esc(K.ad); document.querySelector(".bar p").textContent = K.giris; document.title = `${K.ad} · TÜİK Dashboard`; }
    document.getElementById("kpis").innerHTML = K.grafikler.filter((g) => g.kpi).slice(0, 6).map((g) => kpiKart(g, K.renk, g.kpi, "#" + g.id)).join("");
    ustYazi(T("TÜİK verileriyle Türkiye", "Türkiye in TÜİK's numbers"));
    const grid = document.getElementById("grid"); grid.innerHTML = "";
    const kpis = document.getElementById("kpis");
    bolum(kpis, "01", T("Bir bakışta", "At a glance"), RK() ? T("Konunun temel göstergeleri ve bir yıl önceye göre değişimleri. Mavi iyi yönde, turuncu kötü yönde bir değişimi gösterir; ok, değişimin yönünü gösterir.", "The topic's key indicators and their change on a year earlier. Blue marks a change for the better, orange for the worse; the arrow shows the direction.") : T("Konunun temel göstergeleri ve bir yıl önceye göre değişimleri. Yeşil iyi yönde, kırmızı kötü yönde bir değişimi gösterir.", "The topic's key indicators and their change on a year earlier. Green marks a change for the better, red for the worse."));
    // ponytail: ayrı "Kısaca" listesi yok; her grafiğin başında kendi cümlesi var, tekrar olmasın
    try {
      const A = await oku(`${TK.kok}veri/analizler.json`);
      const hepsi = A.analizler.filter((a) => a.konu === id || a.konu2 === id);
      // önce elle yazılmış analizler, sonra anlamlı çıkan farklar ve ilişkiler; en fazla dört kart
      const bu = [...hepsi.filter((a) => a.tur === "ozel"), ...hepsi.filter((a) => a.tur !== "ozel" && a.tur !== "egilim" && a.p < 0.05)].slice(0, 4);
      if (bu.length) {
        const on = document.createElement("section"); on.className = "grid"; grid.before(on);
        const kut = bu.map((a) => { const [el, g] = analizKart(a, O, true); el.classList.add("yarim"); on.append(el); return [el, g]; });
        bolum(on, "", T("Öne çıkan bulgular", "Key findings"), T("Bu konunun verileri tek başına ve başka verilerle birlikte okunduğunda ortaya çıkanlar.", "What this topic's data show on their own and read alongside other data."), `<a href="${TK.kok}analizler/#konu=${id}">${T(`Bu konudaki tüm bulgular (${hepsi.length})`, `All findings on this topic (${hepsi.length})`)} →</a>`);
        cizdir(kut);
      }
    } catch (e) {}
    bolum(grid, "02", T("Grafikler", "Charts"), T("Her grafiğin üstünde ana bulgusu, altında kaynağı yazar. Verileri CSV, Excel ya da PNG olarak indirebilirsiniz.", "Each chart states its main finding above and its source below. Download the data as CSV, Excel or PNG."));
    const kutular = K.grafikler.map((g) => { const el = kutu(g, id); grid.append(el); return [el, g]; });
    cizdir(kutular);
    const var_ = new Set(K.grafikler.map((g) => g.akis));
    document.getElementById("setler").innerHTML = K.tum_setler.map((s) => `<li class="${var_.has(s.id) ? "var" : ""}">${esc(s.ad)}<code>${s.id}</code></li>`).join("");
    if (location.hash === "#setler") document.querySelector(".setler").open = true;
    if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
  }

  const TUR = { ozel: ["Seçilmiş analiz", "Featured analysis"], egilim: ["Eğilim", "Trend"], fark: ["Grup farkı", "Group gap"], iliski: ["İlişki", "Relationship"] };
  function analizKart(a, O, kisa) {
    const k = O.konular.find((x) => x.id === a.konu) || { renk: css("--ink-2"), ad: "" };
    const k2 = a.konu2 && a.konu2 !== a.konu ? O.konular.find((x) => x.id === a.konu2) : null;
    const el = document.createElement("article");
    el.className = "tile analiz" + (kisa ? "" : " genis");
    el.id = "a-" + a.id; el.style.setProperty("--k", k.renk);
    const anl = a.tur === "ozel" ? "" : a.p < 0.05 ? `<span class="anl evet" title="${T("Bu sonucun şans eseri çıkma ihtimali %5'ten az.", "Less than a 5% chance this result is a fluke.")}">${T("tesadüf değil", "not chance")}</span>` : `<span class="anl hayir" title="${T("Bu sonuç şans eseri de ortaya çıkmış olabilir.", "This result could be a fluke.")}">${T("tesadüf olabilir", "could be chance")}</span>`;
    el.innerHTML = `<header><div><span class="etiket"><i></i>${esc(k.ad)}${k2 ? " · " + esc(k2.ad) : ""} · ${T(...(TUR[a.tur] || TUR.ozel))}${anl}</span><h3>${esc(a.baslik)}</h3></div>
        <div class="ic"><button type="button" class="tb" aria-pressed="false" title="${T("Tabloyu göster", "Show table")}" aria-label="${T("Tabloyu göster", "Show table")}">${IKON_TABLO}</button><a href="${TK.kok}analizler/#a-${a.id}" title="${T("Bu analizin bağlantısı", "Link to this analysis")}" aria-label="${T("Bu analizin bağlantısı", "Link to this analysis")}">#</a></div></header>
      <div class="govde"><div class="metin"><p class="bulgu">${a.bulgu}</p><div class="ongoru"><b>${a.tur === "egilim" || a.tur === "ozel" ? T("Öngörü", "Outlook") : T("Ne anlama geliyor?", "What it means")}</b><p>${a.ongoru}</p></div>${a.teknik && !kisa ? `<div class="yorum-ic">${tek(a.sonuc, a.teknik.map(([ad, k]) => [ad === "t" ? T("Eşleştirilmiş t testi", "Paired t-test") : ad, SOZ[k] || ""]))}</div>` : ""}${kisa ? "" : `<details class="yontem"><summary>${T("Nasıl hesaplandı?", "How was this calculated?")}</summary><p>${esc(a.yontem)}</p></details>`}</div><div class="ch"></div></div>
      <div class="tbl">${tabloHTML(a.grafik)}</div>
      <footer><span class="src">${T("Kaynak", "Source")}: TÜİK, ${a.kaynaklar.map((x) => esc(x.ad)).join("; ")}</span><span class="dl">${a.kaynaklar.map((x, i) => `<a href="${TK.kok}${x.konu}/#${x.grafik}" title="${T("Bu veriyi ilgili sayfada görün ve indirin", "See and download this data on its page")}: ${esc(x.ad)}">${T("Veri", "Data")}${a.kaynaklar.length > 1 ? " " + (i + 1) : ""}</a>`).join("")}<button type="button" class="pn">PNG</button></span></footer>`;
    const g = { ...a.grafik, baslik: a.baslik, kaynak: a.kaynaklar.map((x) => x.ad).join("; "), akis: a.kaynaklar.map((x) => x.akis).join(", "), id: a.id };
    el.querySelector(".pn").onclick = () => png(el, g);
    el.querySelector(".tb").onclick = (e) => { const on = el.classList.toggle("tablo"); e.currentTarget.setAttribute("aria-pressed", on); };
    return [el, g];
  }
  // Bulgular sayfası: türe, konuya ve anlamlılığa göre süzülebilen analiz panosu
  async function analizSayfasi() {
    const [A, O] = await Promise.all([oku(`${TK.kok}veri/analizler.json`), oku(`${TK.kok}veri/ozet.json`)]);
    menu(O, "analizler"); tema();
    const AN = A.analizler, oz = A.ozet || {};
    document.getElementById("guncel").textContent = saat(O.guncellendi);
    document.getElementById("say").textContent = T(`${AN.length} analiz`, `${AN.length} analyses`);
    document.getElementById("kpis").remove();
    ustYazi(T(`${AN.length} analiz · her biri istatistiksel testle`, `${AN.length} analyses · each with a statistical test`));
    document.querySelector(".bar h1").innerHTML = "<i></i>" + T("Bulgular ve eğilimler", "Findings and trends");
    document.querySelector(".bar p").innerHTML = T(
      `Göstergeler tek başına ve birlikte okunduğunda ne söylüyor? Bu sayfadaki analizlerin ${AN.length - (oz.ozel || 0)} tanesi her güncellemede verilerden kendiliğinden yeniden hesaplanır: her göstergenin uzun vadeli eğilimi, gruplar (kadın-erkek, ilk el-ikinci el…) arasındaki farklar ve konular arası ilişkiler. Her kartta testin sonucu, ne anlama geldiği ve nasıl hesaplandığı yazar. Öngörüler geçmiş eğilimin uzatılmasıdır, resmî tahmin değildir.`,
      `What do the indicators say on their own and together? ${AN.length - (oz.ozel || 0)} of these analyses are recalculated from the data at every update: each indicator's long-run trend, gaps between groups (women and men, new and second-hand homes…) and links across topics. Each card shows the test result, what it means and how it was calculated. Outlooks extend past trends and are not official forecasts.`);
    const grid = document.getElementById("grid"); grid.innerHTML = "";
    const kutular = AN.map((a) => { const [el, g] = analizKart(a, O, false); el.classList.replace("genis", "yarim"); el.dataset.konu = a.konu; el.dataset.konu2 = a.konu2 || ""; el.dataset.tur = a.tur; el.dataset.anl = a.tur === "ozel" || a.p < 0.05 ? "1" : ""; grid.append(el); return [el, g]; });
    // süzgeçler: tür (sekme), konu (liste), yalnızca anlamlı olanlar
    const turler = ["ozel", "iliski", "fark", "egilim"].filter((t) => AN.some((a) => a.tur === t));
    const konular = O.konular.filter((k) => AN.some((a) => a.konu === k.id || a.konu2 === k.id));
    const sec = document.createElement("div"); sec.className = "suzgec";
    sec.innerHTML = `<div class="secici" role="group" aria-label="${T("Türe göre süz", "Filter by type")}"><button type="button" data-t="">${T("Tümü", "All")} <span>${AN.length}</span></button>${turler.map((t) => `<button type="button" data-t="${t}">${T(...TUR[t])} <span>${AN.filter((a) => a.tur === t).length}</span></button>`).join("")}</div>
      <label class="sz"><span>${T("Konu", "Topic")}</span><select id="szK"><option value="">${T("Bütün konular", "All topics")}</option>${konular.map((k) => `<option value="${k.id}">${esc(k.ad)}</option>`).join("")}</select></label>
      <label class="sz-c"><input type="checkbox" id="szA"> ${T("Yalnızca tesadüf olmayan bulgular", "Only results that are not chance")}</label><p class="sz-say" id="szS" aria-live="polite"></p>`;
    grid.before(sec);
    bolum(sec, "", T("Ne arıyorsunuz?", "What are you looking for?"), T("Seçilmiş analizler elle yazılmış ayrıntılı incelemelerdir. Eğilim kartları bir göstergenin yıllar içinde düzenli olarak artıp azalmadığını, grup farkı kartları iki ya da daha fazla grubun birbirinden gerçekten ayrışıp ayrışmadığını, ilişki kartları farklı konulardaki iki göstergenin birlikte hareket edip etmediğini sınar.", "Featured analyses are detailed, hand-written pieces. Trend cards test whether an indicator rose or fell steadily over the years; group-gap cards test whether two or more groups really differ; relationship cards test whether two indicators from different topics move together."));
    let st = { t: "", k: "", a: false };
    const sur = () => {
      sec.querySelectorAll("[data-t]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.t === st.t));
      let n = 0;
      kutular.forEach(([el]) => { const gor = (!st.t || el.dataset.tur === st.t) && (!st.k || el.dataset.konu === st.k || el.dataset.konu2 === st.k) && (!st.a || el.dataset.anl); el.classList.toggle("gizli", !gor); n += gor; });
      sec.querySelector("#szS").textContent = T(`${n} analiz gösteriliyor`, `Showing ${n} analyses`);
      const h = new URLSearchParams(); if (st.t) h.set("tur", st.t); if (st.k) h.set("konu", st.k); if (st.a) h.set("anlamli", "1");
      history.replaceState(null, "", h.toString() ? "#" + h : location.pathname);
      dispatchEvent(new Event("resize"));
    };
    sec.querySelector(".secici").onclick = (e) => { const b = e.target.closest("button"); if (b) { st.t = b.dataset.t; sur(); } };
    sec.querySelector("#szK").onchange = (e) => { st.k = e.target.value; sur(); };
    sec.querySelector("#szA").onchange = (e) => { st.a = e.target.checked; sur(); };
    const h = new URLSearchParams(location.hash.slice(1));
    st = { t: turler.includes(h.get("tur")) ? h.get("tur") : "", k: konular.some((k) => k.id === h.get("konu")) ? h.get("konu") : "", a: h.get("anlamli") === "1" };
    sec.querySelector("#szK").value = st.k; sec.querySelector("#szA").checked = st.a;
    sur();
    cizdir(kutular);
    document.querySelector(".setler")?.remove();
    if (location.hash.startsWith("#a-")) document.querySelector(location.hash)?.scrollIntoView();
  }

  async function anaSayfa() {
    const O = await oku(`${TK.kok}veri/ozet.json`);
    menu(O, null); tema();
    document.getElementById("guncel").textContent = saat(O.guncellendi);
    document.getElementById("say").textContent = T(`${O.konular.length} konu · ${O.konular.reduce((a, k) => a + k.grafik_sayisi, 0)} grafik · ${O.konular.reduce((a, k) => a + k.set_sayisi, 0)} veri seti`, `${O.konular.length} topics · ${O.konular.reduce((a, k) => a + k.grafik_sayisi, 0)} charts · ${O.konular.reduce((a, k) => a + k.set_sayisi, 0)} datasets`);
    const V = O.konular.filter((k) => k.vitrin);
    ustYazi(T("Resmî istatistikler, sade bir dille", "Official statistics in plain language"));
    document.querySelector(".bar p").insertAdjacentHTML("afterend", `<button type="button" class="buyuk-ara" onclick="TK.ara()"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m13 13 4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span>${T("Ne merak ediyorsunuz? Enflasyon, konut, işsizlik, ekmek…", "What are you curious about? Inflation, housing, jobs…")}</span><kbd>⌘K</kbd></button><a class="buyuk-kars" href="olustur/">${T("Göstergeleri karşılaştırın, rapor oluşturun", "Compare indicators and build a report")} →</a>`);
    const kpis = document.getElementById("kpis");
    kpis.innerHTML = V.map((k) => kpiKart(k.vitrin, k.renk, k.vitrin.kpi || k.vitrin.baslik, `${k.id}/`, k.ad)).join("");
    bolum(kpis, "01", T("Türkiye bir bakışta", "Türkiye at a glance"), T("Her konudan bir temel gösterge. Karta tıklayınca konunun sayfası açılır.", "One key indicator per topic. Click a figure to open its topic."));
    try {
      const A = await oku(`${TK.kok}veri/analizler.json`), AN = A.analizler;
      const on = document.getElementById("onegorus");
      on.innerHTML = `<div class="grid"></div>`;
      bolum(on.firstChild, "02", T("Veriler birlikte ne söylüyor?", "What the data say together"), T("Bulgular sayfasından seçilmiş üç örnek: bir inceleme, istatistiksel olarak anlamlı çıkan bir grup farkı ve bir ilişki.", "Three picks from the findings page: an in-depth piece, a significant gap between groups and a significant relationship."), `<a href="analizler/">${T(`Tüm bulgular (${AN.length})`, `All findings (${AN.length})`)} →</a>`);
      const sec = [AN.find((a) => a.tur === "ozel"), AN.find((a) => a.tur === "fark" && a.p < 0.05), AN.find((a) => a.tur === "iliski" && a.p < 0.05)].filter(Boolean);
      const kut = sec.map((a) => { const [el, g] = analizKart(a, O, true); on.querySelector(".grid").append(el); return [el, g]; });
      cizdir(kut);
    } catch (e) {}
    const grid = document.getElementById("grid");
    grid.innerHTML = "";
    // ponytail: "her konudan bir cümle" listesi kaldırıldı; aynı cümleler aşağıdaki grafiklerin başında zaten var
    bolum(grid, "03", T("Konu konu", "Topic by topic"), T("Her konunun öne çıkan grafiği. Konunun bütün grafikleri için sağ üstteki oka tıklayın.", "The lead chart of each topic. Click the arrow for all of the topic's charts."));
    const kutular = V.map((k) => { const el = kutu(k.vitrin, k.id, k.renk); const a = el.querySelector(".ic a"); a.href = `${k.id}/`; a.title = a.ariaLabel = T(`${k.ad} sayfasına git`, `Go to ${k.ad}`); a.textContent = "→"; el.querySelector("h3").textContent = k.ad; grid.append(el); return [el, k.vitrin]; });
    cizdir(kutular);
  }

  // =================== katalog: tüm konuların grafikleri ve zaman serisi göstergeleri ===================
  let KAT;
  async function katalog() {
    if (KAT) return KAT;
    const al = (u) => oku(TK.kok + u);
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
        ekle(`${k.id}.${g.id}.t`, `${konu_} (${T("toplam", "total")})`, [...m].filter(([p]) => say.get(p) === SS.length).sort((a, b) => (a[0] < b[0] ? -1 : 1))); // yalnızca tüm serilerin olduğu dönemler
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
    d.innerHTML = `<form method="dialog" class="ara-ust"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m13 13 4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><input type="search" placeholder="${T("Ne merak ediyorsunuz? Enflasyon, konut, işsizlik, ekmek…", "What are you curious about? Inflation, housing, jobs…")}" aria-label="${T("Göstergelerde ara", "Search indicators")}" autocomplete="off"><button value="kapat" aria-label="${T("Kapat", "Close")}">esc</button></form><div class="ara-sonuc" role="listbox"></div><p class="ara-alt">${T("↑ ↓ ile gezinin, Enter ile açın · “Karşılaştır” iki göstergeyi yan yana koyar", "Move with ↑ ↓, open with Enter · “Compare” puts two indicators side by side")}</p>`;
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
        out.innerHTML = `<h4>${T("Konular", "Topics")}</h4>` + K.O.konular.map((k) => `<a class="ara-k" role="option" href="${TK.kok}${k.id}/" style="--c:${k.renk}"><i></i><b>${esc(k.ad)}</b><span>${esc(k.giris)}</span></a>`).join("");
      } else {
        K.K.forEach((k) => k.grafikler.forEach((g) => { const p = eslesir(`${g.baslik} ${g.kpi || ""} ${(g.veri.seriler || []).map((s) => s.ad).join(" ")} ${k.ad} ${g.alt || ""} ${g.ozet || ""}`, q); if (p) S.push({ p: p + 0.5, tip: T("Grafik", "Chart"), k, g, href: `${TK.kok}${k.id}/#${g.id}`, metrik: g.tur === "cizgi" ? K.metrik.find((m) => m.g === g) : null }); }));
        // grafiklerin içindeki değerler: çubuk kategorileri, iller, seriler
        const bul = (ad) => eslesir(ad, q) >= nrm(q).split(/\s+/).filter(Boolean).length;
        K.K.forEach((k) => k.grafikler.forEach((g) => {
          const v = g.veri, D = g.tur === "cubuk" ? v.kategoriler.map(([a, x]) => [a, x, v.donem]) : g.tur === "harita" ? v.iller.map(([, a, x]) => [a, x, v.donem]) : g.tur === "cizgi" ? v.seriler.filter((s) => s.ad).map((s) => [s.ad, s.noktalar[s.noktalar.length - 1][1], s.noktalar[s.noktalar.length - 1][0]]) : [];
          const es = D.filter((d) => bul(d[0])).slice(0, 3);
          if (!es.length) return;
          const var_ = S.find((s) => s.g === g);
          const met = es.map((d) => `${esc(d[0])}: <b>${sayi(d[1], g.birim)}</b> (${donem(d[2]).s})`).join(" · ");
          if (var_) { var_.deger = met; var_.p += 1; } else S.push({ p: 1.5, tip: T("Grafikteki değer", "Value in a chart"), k, g, deger: met, href: `${TK.kok}${k.id}/#${g.id}`, metrik: g.tur === "cizgi" ? K.metrik.find((m) => m.g === g) : null });
        }));
        // TÜFE maddeleri (ekmek, süt, kira…): hangi grupta izlendiği ve o grubun son yıllık artışı
        const fg = (K.K.find((k) => k.id === "fiyatlar") || { grafikler: [] }).grafikler.find((g) => g.id === "gruplar");
        K.MD.filter((m) => bul(m.ad)).slice(0, 4).forEach((m) => {
          const gr = fg && fg.veri.kategoriler.find((c) => c[0] === m.grup);
          S.push({ p: 1.2, tip: T("TÜFE maddesi", "CPI item"), k: K.O.konular.find((x) => x.id === "fiyatlar") || {}, madde: m, href: `${TK.kok}fiyatlar/#gruplar`,
            metin: T(`TÜİK ${m.ad.toLocaleLowerCase("tr")} fiyatını tüketici fiyat endeksinde “${m.grup}” grubunda izliyor.${gr ? ` Bu grubun fiyatları son bir yılda %${nf(1).format(gr[1])} arttı (${donem(fg.veri.donem).s}).` : ""}`, `TÜİK tracks the price of “${m.ad}” in the CPI group “${m.grup}”.${gr ? ` Prices in this group rose ${nf(1).format(gr[1])}% in a year (${donem(fg.veri.donem).s}).` : ""}`) });
        });
        // TÜİK'in bu konudaki tüm veri setleri
        const dz = new Set();
        K.DZ.forEach((x) => {
          const ad = bul(x.ad), et = x.et.split("|").filter((e) => bul(e));
          if (!ad && !et.length) return;
          dz.add(x.id);
          S.push({ p: ad ? 1.4 : 1.3, tip: T("TÜİK veri seti", "TÜİK dataset"), k: K.O.konular.find((y) => y.id === x.konu) || {}, dset: x, es: et.slice(0, 3), href: `${TK.kok}${x.konu}/#setler` });
        });
        K.K.forEach((k) => (k.tum_setler || []).forEach((s) => { if (!dz.has(s.id) && bul(s.ad)) S.push({ p: 0.5, tip: T("TÜİK veri seti", "TÜİK dataset"), k: K.O.konular.find((x) => x.id === k.id) || k, set: { ...s, kullanilan: k.grafikler.some((g) => g.akis === s.id) }, href: `${TK.kok}${k.id}/#setler` }); }));
        K.A.forEach((a) => { const k = K.O.konular.find((x) => x.id === a.konu) || {}; const p = eslesir(`${a.baslik} ${a.bulgu} ${a.ongoru} ${k.ad || ""}`, q); if (p) S.push({ p, tip: T("Analiz", "Analysis"), k, a, href: `${TK.kok}analizler/#a-${a.id}` }); });
        S.sort((a, b) => b.p - a.p);
        SON = S.slice(0, 30);
        out.innerHTML = S.length ? SON.map((s, i) => {
          const g = s.g, x = g ? kpi(g) : null;
          const bas = g ? g.baslik : s.a ? s.a.baslik : s.madde ? s.madde.ad : s.dset ? s.dset.ad : s.set.ad;
          const oz = s.dset ? `${s.es.length ? `${T("İçinde geçen", "Contains")}: ${s.es.map((e) => `<b>${esc(e)}</b>`).join(", ")} · ` : ""}${nf(0).format(s.dset.n)} ${T("seri", "series")} · ${T("son veri", "latest")} ${donem(s.dset.son).s}` : s.deger ? s.deger : esc((g ? g.ozet || g.alt || "" : s.a ? s.a.ongoru : s.madde ? s.metin : T(`TÜİK veri seti (${s.set.id}). Bu panoda ${s.set.kullanilan ? "kullanılıyor" : "henüz grafiği yok; TÜİK Veri Portalı'ndan indirilebilir"}.`, `TÜİK dataset (${s.set.id}). ${s.set.kullanilan ? "Used on this dashboard" : "Not charted here yet; available on the TÜİK Data Portal"}.`)).replace(/<[^>]+>/g, ""));
          return `<div class="ara-s" role="option" data-i="${i}" data-href="${s.href}" style="--c:${s.k.renk}"><a href="${s.href}"><span class="ust"><i></i>${esc(s.k.ad || "")} · ${s.tip}</span><b>${esc(bas)}</b><span class="oz">${oz}</span></a>${x ? `<span class="deger">${x.v}${spark(x.seri, s.k.renk)}</span>` : ""}${s.metrik ? `<a class="kars" href="${TK.kok}olustur/?a=${s.metrik.id}" title="${T("Bu göstergeyi başka bir göstergeyle karşılaştırın", "Compare this indicator with another")}">${T("Karşılaştır", "Compare")}</a>` : ""}</div>`;
        }).join("") : `<p class="ara-bos">${T(`“${esc(q)}” için sonuç bulunamadı. Daha genel bir kelime deneyin: fiyat, nüfus, enerji…`, `No results for “${esc(q)}”. Try a broader word: prices, population, energy…`)}</p>`;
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
      not = `<p class="oz-not">${esc(s.metin)} ${T("Aşağıda maddenin bulunduğu grubun verisi var.", "Below is the data for the item's group.")}</p>`;
    }
    p.querySelector(".ust").innerHTML = `<i style="background:${k.renk}"></i>${esc(k.ad || "")}`;
    gov.innerHTML = not; if (!g) return;
    const el = kutu(g, s.madde ? "fiyatlar" : k.id, k.renk); el.classList.add("oz-kutu"); gov.append(el);
    const m = KAT.metrik.find((x) => x.g === s.g);
    p.querySelector(".oz-alt").innerHTML = `<a class="btn" href="${TK.kok}${s.madde ? "fiyatlar" : k.id}/#${g.id}">${T("Konu sayfasında aç", "Open on topic page")}</a>${m ? `<a class="btn" href="${TK.kok}olustur/?a=${m.id}">${T("Başka bir göstergeyle karşılaştır", "Compare with another indicator")}</a>` : ""}<button type="button" class="btn ana" data-geri>${T("Aramaya dön", "Back to search")}</button>`;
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
    p.querySelector(".ust").innerHTML = `<i style="background:${k.renk}"></i>${esc(k.ad || "")} · ${T("TÜİK veri seti", "TÜİK dataset")}`;
    gov.innerHTML = `<p class="oz-not">${T("Yükleniyor…", "Loading…")}</p>`; p._ciz = null;
    p.querySelector(".oz-alt").innerHTML = `<a class="btn" href="https://veriportali.tuik.gov.tr/" target="_blank" rel="noopener">${T("TÜİK Veri Portalı", "TÜİK Data Portal")}</a><button type="button" class="btn ana" data-geri>${T("Aramaya dön", "Back to search")}</button>`;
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
      el.querySelector("h3").textContent = B[ana] || T("Değerler", "Values");
      el.querySelector(".cevap").innerHTML = vur ? `<b>${esc(vur[0][ana])}</b>: ${sayi(vur[1], birim)} (${donem(don).s}). ${T(`${kat.length} kalem arasında ${sira}. sırada.`, `Ranked ${sira} of ${kat.length}.`)}` : kat.length ? `${T("En yüksek değer", "Highest")} <b>${esc(kat[0][0][ana])}</b>: ${sayi(kat[0][1], birim)} (${donem(don).s}).` : T("Bu seçim için değer yok.", "No values for this selection.");
      el._veri = kat;
      if (kat.length) ciz(el, g); else el.querySelector(".ch").innerHTML = "";
    };
    gov.innerHTML = `<h2 class="oz-bas">${esc(x.ad)}</h2><p class="oz-not">${T(`TÜİK bu veri setinde ${nf(0).format(D.seriler.length)} seri yayımlıyor; en son veri ${donem(x.son).s}.`, `TÜİK publishes ${nf(0).format(D.seriler.length)} series in this dataset; latest data ${donem(x.son).s}.`)} ${Object.entries(D.sabit).slice(0, 4).map(([a, b]) => `${esc(a)}: ${esc(b)}`).join(" · ")}${kullan.length ? `<br>${T("Panoda kullanıldığı grafik", "Charted on this dashboard as")}: ${kullan.join(", ")}.` : "<br>" + T("Bu veri seti henüz panoda grafiğe dönüştürülmedi; aşağıda TÜİK'in yayımladığı son değerler var.", "Not yet charted on this dashboard; below are the latest values TÜİK published.")}</p>
      <div class="oz-sec">${diger.map((j) => { const v = [...new Set(D.seriler.map((s) => s[0][j]))]; return v.length > 1 ? `<label><span>${esc(B[j])}</span><select data-j="${j}">${v.map((z) => `<option${z === sec[j] ? " selected" : ""}>${esc(z)}</option>`).join("")}</select></label>` : ""; }).join("")}</div>
      <article class="tile oz-kutu"><header><div><h3></h3><p class="cevap"></p></div></header><div class="ch"></div><footer><span class="src">${T("Kaynak", "Source")}: TÜİK, ${esc(x.ad)} (${x.id}) · ${T("son gözlemler", "latest observations")}</span><span class="dl"><button type="button" class="csv">CSV</button></span></footer></article>`;
    gov.querySelectorAll(".oz-sec select").forEach((s) => (s.onchange = () => { sec[s.dataset.j] = s.value; ciz_(); }));
    const kut = gov.querySelector(".oz-kutu");
    kut.querySelector(".csv").onclick = () => { const s = [[B[ana], T("Değer", "Value"), T("Dönem", "Period")], ...kut._veri.map((z) => [z[0][ana], z[1], z[2]])].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\n"); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + s], { type: "text/csv" })); a.download = `tuik-${x.id}.csv`; a.click(); };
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
  // ki-kare üst kuyruk olasılığı (düzenlenmiş üst eksik gama)
  function pKi(x, df) {
    const a = df / 2, z = x / 2; if (z <= 0) return 1;
    const on = -z + a * Math.log(z) - gammaln(a);
    if (z < a + 1) { let t = 1 / a, s = t, n = a; for (let i = 0; i < 500; i++) { n++; t *= z / n; s += t; if (t < s * 1e-14) break; } return Math.max(0, 1 - s * Math.exp(on)); }
    let b = z + 1 - a, c = 1e300, d = 1 / b, h = d;
    for (let i = 1; i < 500; i++) { const an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300; c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; h *= d * c; if (Math.abs(d * c - 1) < 1e-14) break; }
    return Math.exp(on) * h;
  }
  // eşleştirilmiş t testi: aynı dönemlerdeki iki serinin farkı sıfırdan ayrı mı?
  function esliT(a, b) {
    const d = a.map((x, i) => x - b[i]), n = d.length, m = d3.mean(d), sd = d3.deviation(d);
    if (!sd) return { m, p: m ? 0 : 1, n };
    const t = m / (sd / Math.sqrt(n)), df = n - 1;
    return { m, t, p: ibeta(df / 2, 0.5, df / (df + t * t)), n };
  }
  // Friedman testi: her dönem (blok) içinde göstergeleri sırala; ortalama sıralar farklı mı? + Kendall W (tutarlılık)
  function friedman(M) {
    const n = M.length, k = M[0].length, R = new Array(k).fill(0);
    M.forEach((row) => sira(row).forEach((r, j) => (R[j] += r)));
    const ki = (12 / (n * k * (k + 1))) * d3.sum(R, (r) => r * r) - 3 * n * (k + 1);
    return { ki, p: pKi(ki, k - 1), W: ki / (n * (k - 1)), R: R.map((r) => r / n), n, k };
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
  const pyaz = (p) => (p < 0.001 ? T("0,001'den küçük", "< 0.001") : nf(3).format(p));

  // =================== serpme grafiği ===================
  function serpme(box, g, card) {
    const c = C(card), TP = tip(box), D = g.veri.noktalar;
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
      .on("pointermove", (e, d) => { const [a, b] = d3.pointer(e, box); TP.show(a, b, `<b>${donem(d[0]).s}</b><br>${esc(g.xad)}: ${nf2(d[1])}<br>${esc(g.yad)}: ${nf2(d[2])}`); }).on("pointerleave", TP.hide);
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
  // =================== ikiden fazla göstergeyi birlikte karşılaştırma ===================
  // Ölçü "degisim": her göstergenin yıllık değişimi (oranlarda puan, diğerlerinde %); farklı birimleri adil kıyaslar.
  // Ölçü "duzey": değerlerin kendisi; yalnızca birimler aynıysa anlamlı.
  function cokluKarsilastir(MS, olcu) {
    const Y = MS.map((m) => { const n = m.fr === "Y" ? m.n : yillik(m.n); return new Map(olcu === "degisim" ? degisim(n, m.birim === "%") : n); });
    const ortak = [...Y[0].keys()].filter((p) => Y.every((y) => y.has(p))).sort();
    const R = { MS, olcu, ortak, birimFarkli: new Set(MS.map((m) => m.birim)).size > 1 };
    if (MS.length < 3 || ortak.length < 4) return R;
    const M = ortak.map((p) => Y.map((y) => y.get(p)));
    R.M = M; R.f = friedman(M);
    R.ort = MS.map((_, j) => d3.mean(M, (r) => r[j]));
    R.ciftler = [];
    MS.forEach((a, i) => MS.forEach((b, j) => { if (j > i) R.ciftler.push({ a, b, i, j, ...esliT(M.map((r) => r[i]), M.map((r) => r[j])) }); }));
    bh(R.ciftler.map((c) => c.p)).forEach((q, x) => (R.ciftler[x].q = q));
    R.sira = MS.map((_, j) => j).sort((x, y) => R.ort[y] - R.ort[x]);
    R.kaynak = `${T("Kaynak", "Source")}: TÜİK, ` + MS.map((m) => `${m.g.kaynak} (${m.g.akis})`).join("; ");
    R.yorum = cokluYorum(R);
    return R;
  }
  // Tesadüf ihtimalini herkesin anlayacağı biçimde yazar.
  const sans = (p) => (p < 0.001 ? T("binde birden az", "less than 1 in 1,000") : p < 0.01 ? T("yüzde birden az", "less than 1%") : `${T("%", "")}${nf(0).format(p * 100)}${T("", "%")}`);
  // Teknik ayrıntılar: resmî sonuç + her sayının sade açıklaması.
  const SOZ = {
    r: T("İki göstergenin ne kadar birlikte hareket ettiğini gösteren sayı (Pearson korelasyonu). −1 ile 1 arasındadır: 1’e yakınsa biri artınca diğeri de artar, −1’e yakınsa biri artınca diğeri azalır, 0’a yakınsa aralarında bağ yoktur.", "How closely two indicators move together (Pearson correlation), from −1 to 1: near 1 they rise together, near −1 one rises as the other falls, near 0 there is no link."),
    p: T("Gerçekte hiçbir bağ ya da fark yokken bu sonucu yalnızca şans eseri görme ihtimali. 0,05’ten (%5) küçükse sonuç “istatistiksel olarak anlamlı” sayılır.", "The chance of seeing this result by luck alone if there were no real link or difference. Below 0.05 (5%) the result is called “statistically significant”."),
    dr: T("Göstergelerin kendileri yerine her yılki değişimleri karşılaştırıldığında bulunan r. İki gösterge yalnızca aynı yıllarda büyüdüğü için oluşan yanıltıcı bağı ayıklar.", "r computed on year-to-year changes instead of the values. It removes misleading links that appear only because both grew over the same years."),
    q: T("Çok sayıda karşılaştırma aynı anda yapıldığında bazıları şans eseri anlamlı çıkar. q, buna göre sıkılaştırılmış p değeridir (Benjamini-Hochberg yöntemi). 0,05’ten küçükse sonuç anlamlıdır.", "When many comparisons are made at once, some come out significant by luck. q is the p-value tightened for this (Benjamini-Hochberg method). Below 0.05 the result is significant."),
    ki: T("Friedman testinin sonucu. Test her yıl göstergeleri büyükten küçüğe sıralar ve aynı göstergelerin hep önde olup olmadığına bakar. Sayı büyüdükçe sıralama daha düzenlidir.", "The Friedman test result. The test ranks the indicators within each year and checks whether the same ones always lead. The larger the number, the more regular the ranking."),
    W: T("Sıralamanın yıllar boyunca ne kadar aynı kaldığını gösterir (Kendall W). 0 her yıl farklı, 1 her yıl aynı demektir.", "How much the ranking stays the same across years (Kendall's W). 0 means different every year, 1 means the same every year."),
    mk: T("Mann-Kendall testi: her yılı sonraki bütün yıllarla karşılaştırır. Artışlar düşüşlerden düzenli olarak fazlaysa (ya da tersi) göstergenin gerçek bir yönü olduğunu söyler.", "Mann-Kendall test: compares every year with all later years. If rises regularly outnumber falls (or the reverse), the indicator has a real direction."),
    sen: T("Yıllık ortalama değişim hızı (Sen eğimi): her iki yıl arasındaki değişimlerin ortancası. Tek bir uç yıldan etkilenmez.", "Average yearly rate of change (Sen's slope): the median of the changes between every two years. A single extreme year does not distort it."),
    t: T("İkili karşılaştırmalar eşleştirilmiş t testiyle yapıldı: iki gösterge aynı yıllar üzerinden karşılaştırılır ve aradaki ortalama farkın sıfırdan gerçekten farklı olup olmadığı sınanır.", "Pairs were compared with a paired t-test: two indicators are compared year by year and the test checks whether the average gap really differs from zero."),
  };
  const tek = (sonuc, satir) => `<div class="tek"><b>${T("Teknik ayrıntılar", "Technical details")}</b><p class="tek-s">${sonuc}</p><dl>${satir.map(([ad, ac]) => `<dt>${ad}</dt><dd>${ac}</dd>`).join("")}</dl></div>`;
  const pw = (s) => (s.startsWith("<div") ? s : `<p>${s}</p>`);
  const anlamli = (p, ne) => (EN ? `${ne} is ${p < 0.05 ? "" : "not "}statistically significant at the 5% level.` : `${ne} %5 düzeyinde istatistiksel olarak anlamlı${p < 0.05 ? "dır" : " değildir"}.`);
  const NEDEN = T("Örneğin hem nüfus hem de fiyatlar yıllarca artarsa, aralarında hiçbir bağ yokken de birlikte hareket ediyormuş gibi görünürler.", "For example, if both population and prices rise for years, they look linked even when they are not.");
  function cokluYorum(R) {
    const { MS, f, ort, sira: S, ciftler, ortak, olcu } = R, P = [], deg = olcu === "degisim";
    const v = (j) => (deg ? (MS[j].birim === "%" ? `${nf(1).format(ort[j])} ${T("puan", "pts")}` : sayi(ort[j], "%")) : sayi(ort[j], MS[j].birim));
    const an = ciftler.filter((c) => c.q < 0.05), sabit = f.W > 0.6 ? 2 : f.W > 0.3 ? 1 : 0;
    if (!EN) {
      P.push(`${MS.length} göstergenin ${deg ? "yıllık değişimlerini" : "değerlerini"} ${ortak.length} ortak yılda (${ortak[0]}–${ortak[ortak.length - 1]}) yan yana koyduk. Ortalamada en yüksekten en düşüğe sıralama şöyle: ${S.map((j) => `<b>${esc(MS[j].ad)}</b> (${v(j)})`).join(", ")}.`);
      P.push(f.p < 0.05
        ? `<b>Bu sıralama tesadüf değil.</b> Her yılı ayrı ayrı sıraladığımızda aynı göstergeler düzenli olarak öne çıkıyor. Gerçekte hiçbir fark olmasaydı bu düzeni şans eseri görme ihtimali ${sans(f.p)} olurdu.`
        : `<b>Göstergeler arasında kalıcı bir fark olduğunu söyleyemeyiz.</b> Ortalamalar farklı görünse de sıralama yıldan yıla değişiyor. Bu kadar fark, gerçekte hiçbir fark olmasa da ${sans(f.p)} ihtimalle şans eseri ortaya çıkabilir.`);
      P.push(["Sıralama yıldan yıla sık sık değişiyor.", "Sıralama yıldan yıla kısmen değişiyor.", "Sıralama neredeyse her yıl aynı kalıyor."][sabit]);
      if (f.p < 0.05) P.push(an.length ? `Birbirinden gerçekten ayrışan ikililer: ${an.slice(0, 6).map((c) => `<b>${esc(c.a.ad)}</b> ile <b>${esc(c.b.ad)}</b>`).join("; ")}.` : "Tek tek ikililere bakınca hiçbiri kendi başına belirgin bir fark göstermiyor; fark, genel sıralamadan geliyor.");
      if (R.birimFarkli && !deg) P.push("<b>Dikkat:</b> Seçilen göstergelerin birimleri farklı (ör. kişi ve yüzde). Değerleri doğrudan kıyaslamak yanıltıcı olur; “Yıllık değişim” ölçüsünü seçmenizi öneririz.");
      if (ortak.length < 8) P.push(`Elimizde yalnızca ${ortak.length} ortak yıl var. Az veriyle bulunan sonuçları temkinle okuyun.`);
      P.push("Göstergelerin farklı hızlarda değişmesi, birinin diğerini etkilediği anlamına gelmez.");
      P.push(tek(anlamli(f.p, "Göstergeler arasındaki fark") + (an.length ? ` Düzeltilmiş p değerine göre ${an.length} ikili arasındaki fark anlamlıdır.` : " Düzeltilmiş p değerine göre hiçbir ikili arasındaki fark anlamlı değildir."), [[`Friedman χ² = ${nf(2).format(f.ki)}`, SOZ.ki], [`p = ${pyaz(f.p)}`, SOZ.p], [`Kendall W = ${nf(2).format(f.W)}`, SOZ.W], [T("Eşleştirilmiş t testi", "Paired t-test"), SOZ.t], [T("q (düzeltilmiş p)", "q (adjusted p)"), SOZ.q]]));
    } else {
      P.push(`We put the ${deg ? "annual changes" : "values"} of ${MS.length} indicators side by side over ${ortak.length} common years (${ortak[0]}–${ortak[ortak.length - 1]}). From highest to lowest average: ${S.map((j) => `<b>${esc(MS[j].ad)}</b> (${v(j)})`).join(", ")}.`);
      P.push(f.p < 0.05
        ? `<b>This ranking is not chance.</b> Ranking each year separately, the same indicators keep coming out ahead. With no real difference, the chance of seeing this pattern would be ${sans(f.p)}.`
        : `<b>We cannot say there is a lasting difference.</b> The averages differ, but the ranking changes from year to year; this much difference could appear by chance (${sans(f.p)}).`);
      P.push(["The ranking changes often.", "The ranking changes somewhat from year to year.", "The ranking is almost the same every year."][sabit]);
      if (f.p < 0.05) P.push(an.length ? `Pairs that really differ: ${an.slice(0, 6).map((c) => `<b>${esc(c.a.ad)}</b> and <b>${esc(c.b.ad)}</b>`).join("; ")}.` : "No single pair stands out on its own; the difference comes from the overall ranking.");
      if (R.birimFarkli && !deg) P.push("<b>Note:</b> the indicators use different units (e.g. people and percent). Comparing values directly misleads; choose “Annual change”.");
      if (ortak.length < 8) P.push(`Only ${ortak.length} common years. Read with caution.`);
      P.push("Indicators changing at different speeds does not mean one affects another.");
      P.push(tek(anlamli(f.p, "The difference between the indicators") + (an.length ? ` After adjustment, ${an.length} pairs differ significantly.` : " After adjustment, no pair differs significantly."), [[`Friedman χ² = ${nf(2).format(f.ki)}`, SOZ.ki], [`p = ${pyaz(f.p)}`, SOZ.p], [`Kendall's W = ${nf(2).format(f.W)}`, SOZ.W], ["Paired t-test", SOZ.t], ["q (adjusted p)", SOZ.q]]));
    }
    return P;
  }

  // çoklu test: Benjamini-Hochberg düzeltmesi (çok sayıda karşılaştırmada şans eseri "anlamlı" çıkanları ayıklar)
  function bh(ps) {
    const n = ps.length, s = ps.map((p, i) => [p, i]).sort((a, b) => a[0] - b[0]), q = new Array(n);
    let m = 1; for (let j = n - 1; j >= 0; j--) { m = Math.min(m, (s[j][0] * n) / (j + 1)); q[s[j][1]] = m; }
    return q;
  }
  const rYaz = (r) => nf(2).format(r).replace("-", "−");
  const gucAd = (r) => { const a = Math.abs(r); return a < 0.1 ? T("yok denecek kadar zayıf", "negligible") : a < 0.3 ? T("zayıf", "weak") : a < 0.5 ? T("orta", "moderate") : a < 0.7 ? T("güçlü", "strong") : T("çok güçlü", "very strong"); };
  function yorumYaz(R) {
    const { a, b, k, ilk, son, dk, oran, olcu } = R, r = k.r, ar = Math.abs(r), anl = k.p < 0.05, P = [];
    if (EN) {
      P.push(`We put <b>${esc(a.ad)}</b> and <b>${esc(b.ad)}</b> side by side over ${k.n} common periods (${donem(ilk).s} – ${donem(son).s}). ` + (ar < 0.1 ? "They move independently; one says nothing about the other." : `When one rises, the other usually ${r > 0 ? "rises too" : "falls"}. The link is <b>${gucAd(r)}</b>.`));
      P.push(anl ? `<b>This link is not chance.</b> With no real link, the chance of seeing this much agreement would be ${sans(k.p)}. Below 5%, we treat the link as real.` : `<b>We cannot say this link is real.</b> Even with no link at all, this much agreement would appear by chance ${sans(k.p)} of the time. That is above 5%, so we draw no conclusion.`);
      if (dk && anl) P.push(dk.p >= 0.05 ? `<b>Note:</b> they may only look linked because both grew over the same years. ${NEDEN} Comparing year-to-year changes, the link disappears; try “Annual changes”.` : "The link holds in year-to-year changes too, so they do not just grow over the same years; they really move together.");
      if (anl) P.push(`On average, when ${esc(a.ad)} ${olcu === "degisim" ? "changes 1 unit more" : `rises by 1 ${esc(a.birim || "unit")}`}, ${esc(b.ad)} ${k.egim > 0 ? "rises" : "falls"} by about <b>${nf2(Math.abs(k.egim))}</b> ${olcu === "degisim" ? "units" : esc(b.birim || "units")}.`);
      if (oran && oran.tahmin != null) P.push(`<b>Projection:</b> the ${olcu === "degisim" ? "gap between the two changes" : "ratio"} is now ${nf2(oran.son)}. If the trend of the last ${oran.m} periods continues it reaches about <b>${nf2(oran.tahmin)}</b> in ${donem(oran.sonraki).s}. This simply extends the past trend; it is not an official forecast.`);
      if (k.n < 10) P.push(`Only ${k.n} common periods; read with caution.`);
      P.push("Two indicators moving together does not mean one causes the other; a third factor may drive both.");
      P.push(tek(anlamli(k.p, "The relationship") + (dk ? " " + anlamli(dk.p, "In year-to-year changes, the relationship") : ""), [[`r = ${rYaz(r)}`, SOZ.r], [`p = ${pyaz(k.p)}`, SOZ.p], ...(dk ? [[`${T("değişimlerde", "in changes")} r = ${rYaz(dk.r)}, p = ${pyaz(dk.p)}`, SOZ.dr]] : [])]));
      return P;
    }
    P.push(`<b>${esc(a.ad)}</b> ile <b>${esc(b.ad)}</b> için ${k.n} ortak dönemi (${donem(ilk).s} – ${donem(son).s}) yan yana koyduk. ` + (ar < 0.1 ? "İkisi birbirinden bağımsız hareket ediyor; birine bakarak diğeri hakkında bir şey söylenemez." : `Biri arttığında diğeri genelde ${r > 0 ? "artıyor" : "azalıyor"}. Bu bağ <b>${gucAd(r)}</b>.`));
    P.push(anl
      ? `<b>Bu bağ tesadüf değil.</b> Gerçekte hiçbir bağ olmasaydı, bu kadar uyumu şans eseri görme ihtimali ${sans(k.p)} olurdu. Bu ihtimal %5'ten küçük olduğunda bağı gerçek kabul ediyoruz.`
      : `<b>Bu bağın gerçek olduğunu söyleyemeyiz.</b> Hiçbir bağ olmasa bile bu kadar uyum ${sans(k.p)} ihtimalle şans eseri görülebilirdi. Bu ihtimal %5'in üzerinde olduğu için kesin bir şey söylemiyoruz.`);
    if (dk && anl) P.push(dk.p >= 0.05 ? `<b>Dikkat:</b> İki gösterge yalnızca aynı yıllarda birlikte büyüdüğü için bağlıymış gibi görünüyor olabilir. ${NEDEN} Yıldan yıla değişimlere bakınca bu bağ kayboluyor. “Yıllık değişimler” seçeneğiyle bakmanızı öneririz.` : "Yıldan yıla değişimlere bakınca da bağ sürüyor. Yani ikisi yalnızca aynı yıllarda büyüdüğü için değil, gerçekten birlikte hareket ediyor.");
    if (anl) P.push(`Ortalamada ${esc(a.ad)} ${olcu === "degisim" ? "1 birim (puan) fazla değiştiğinde" : `1 ${esc(a.birim || "birim")} arttığında`}, ${esc(b.ad)} yaklaşık <b>${nf2(Math.abs(k.egim))}</b> ${olcu === "degisim" ? "birim" : esc(b.birim || "birim")} ${k.egim > 0 ? "artıyor" : "azalıyor"}.`);
    if (oran && oran.tahmin != null) P.push(`<b>Öngörü:</b> ${olcu === "degisim" ? "İki değişim arasındaki fark" : R.ters ? `${esc(b.ad)} ÷ ${esc(a.ad)} oranı` : `${esc(a.ad)} ÷ ${esc(b.ad)} oranı`} şu an ${nf2(oran.son)}. Son ${oran.m} dönemin gidişi sürerse ${donem(oran.sonraki).s} döneminde yaklaşık <b>${nf2(oran.tahmin)}</b> olur. Bu, geçmişteki gidişin uzatılmasıdır; resmî tahmin değildir.`);
    if (k.n < 10) P.push(`Elimizde yalnızca ${k.n} ortak dönem var. Az veriyle bulunan sonuçları temkinle okuyun.`);
    P.push("Unutmayın: İki göstergenin birlikte hareket etmesi, birinin diğerine yol açtığı anlamına gelmez. İkisini de etkileyen üçüncü bir etken olabilir.");
    P.push(tek(anlamli(k.p, "İlişki") + (dk ? " " + anlamli(dk.p, "Yıldan yıla değişimlerde ilişki") : ""), [[`r = ${rYaz(r)}`, SOZ.r], [`p = ${pyaz(k.p)}`, SOZ.p], ...(dk ? [[`${T("değişimlerde", "in changes")} r = ${rYaz(dk.r)}, p = ${pyaz(dk.p)}`, SOZ.dr]] : [])]));
    return P;
  }
  const YONTEM = EN ? "Indicators were aligned on common periods; where frequencies differ, annual averages of complete years were used. Relationships use Pearson correlation (r), tested with a two-sided t-test (n − 2 degrees of freedom) at the 5% level, and repeated on period-to-period changes to expose shared trends. More than two indicators are compared with the Friedman test (Kendall W for consistency) and paired t-tests. With many comparisons, p-values are adjusted with Benjamini-Hochberg (q). Projections extend the recent linear trend by one step and are not official forecasts." : "Göstergeler ortak dönemlere hizalandı; frekansları farklıysa yalnızca tam yıllar için yıllık ortalama alındı. İlişki Pearson korelasyonu (r) ile ölçüldü; anlamlılık iki yönlü t testiyle (serbestlik derecesi n − 2) sınandı ve %5 sınırı kullanıldı. Ortak zaman eğiliminin yanıltıcı etkisini görmek için dönemden döneme farklarda da korelasyon hesaplandı. Çok sayıda karşılaştırma yapıldığında p değerleri Benjamini-Hochberg yöntemiyle düzeltildi (q). İkiden fazla gösterge Friedman testiyle (tutarlılık için Kendall W) ve eşleştirilmiş t testleriyle karşılaştırıldı. Öngörüler, son dönemlerin doğrusal eğiliminin bir adım uzatılmasıdır; resmî tahmin değildir.";

  // =================== düzenlenebilir rapor: PDF, Word, HTML ===================
  function raporAc(baslik, govde) {
    let d = document.getElementById("rapor-d");
    if (!d) {
      d = document.createElement("dialog"); d.id = "rapor-d"; d.className = "rapor-d";
      d.innerHTML = `<div class="rapor-arac"><b>${T("Rapor taslağı", "Draft report")}</b><span>${T("Metnin üzerine tıklayarak düzenleyebilirsiniz.", "Click the text to edit it.")}</span><button class="btn ana" data-i="pdf">${T("PDF olarak kaydet", "Save as PDF")}</button><button class="btn" data-i="word">Word (.doc)</button><button class="btn" data-i="html">HTML</button><button class="btn" data-i="kapat">${T("Kapat", "Close")}</button></div><article id="rapor-k" contenteditable="true" spellcheck="true"></article>`;
      document.body.append(d);
      d.querySelector(".rapor-arac").onclick = (e) => {
        const i = e.target.dataset.i; if (!i) return;
        if (i === "kapat") return d.close();
        if (i === "pdf") { document.body.classList.add("yazdir"); print(); setTimeout(() => document.body.classList.remove("yazdir"), 500); return; }
        const k = d.querySelector("#rapor-k"), stil = `body{font:15px/1.55 -apple-system,Segoe UI,Arial,sans-serif;color:#1d1d1f;max-width:900px;margin:32px auto;padding:0 20px}h1{font-size:30px;letter-spacing:-.02em;margin:4px 0}h2{font-size:19px;margin:26px 0 8px}table{border-collapse:collapse;width:100%;font-size:13px;margin:8px 0}th,td{border-bottom:1px solid #e5e5ea;padding:5px 8px;text-align:left}td.n{text-align:right}svg{max-width:100%;height:auto}.iki{display:grid;grid-template-columns:1fr 1fr;gap:18px}.ust{color:#6e6e73;font-size:13px}.evet{color:#248a3d;font-weight:600}.hayir{color:#86868b}footer{margin-top:28px;color:#6e6e73;font-size:12.5px}`;
        const html = `<!doctype html><html lang="${EN ? "en" : "tr"}"><head><meta charset="utf-8"><title>${esc(k.dataset.baslik)}</title><style>${stil}</style></head><body>${k.innerHTML}</body></html>`;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob(["﻿" + html], { type: i === "word" ? "application/msword" : "text/html" }));
        a.download = `tuik-${k.dataset.baslik.toLocaleLowerCase("tr").replace(/[^a-z0-9çğıöşü]+/g, "-").slice(0, 50)}.${i === "word" ? "doc" : "html"}`; a.click();
      };
    }
    const k = d.querySelector("#rapor-k"); k.dataset.baslik = baslik;
    k.innerHTML = govde + `<footer><p>${T("Yöntem", "Method")}: ${YONTEM}</p><p>${T("Veriler: TÜİK resmî veri servisi. Hazırlayan: TÜİK verileriyle Türkiye panosu", "Data: TÜİK official data service. Prepared with: Türkiye in TÜİK data")}, ${new Date().toLocaleDateString(LOC, { dateStyle: "long" })}. ${location.href}</p></footer>`;
    d.showModal(); d.scrollTop = 0;
  }
  const svgAl = (el) => { const s = el?.querySelector(".ch > svg"); if (!s) return ""; const c = s.cloneNode(true); c.setAttribute("xmlns", "http://www.w3.org/2000/svg"); c.setAttribute("width", s.viewBox.baseVal.width); c.setAttribute("height", s.viewBox.baseVal.height); return c.outerHTML; };

  // =================== karşılaştır ve pano oluştur sayfası ===================
  async function olusturSayfasi() {
    const K = await katalog(); menu(K.O, "olustur"); tema();
    ustYazi(T("TÜİK verileriyle Türkiye · Karşılaştır", "Türkiye in TÜİK data · Compare"));
    document.querySelector(".bar h1").innerHTML = "<i></i>" + T("Karşılaştırın, tarayın, pano oluşturun", "Compare, scan, build a dashboard");
    document.querySelector(".bar p").textContent = T("TÜİK göstergelerini dilediğiniz gibi yan yana koyun. Aradaki ilişkinin ya da farkın istatistiksel olarak anlamlı olup olmadığını görün, kendi panonuzu oluşturun ve sonucu düzenlenebilir bir rapor olarak indirin.", "Put any TÜİK indicators side by side. See whether a relationship or a difference is statistically significant, build your own dashboard and download the result as an editable report.");
    document.getElementById("guncel").textContent = saat(K.O.guncellendi);
    document.getElementById("say").textContent = T(`${K.metrik.length} gösterge`, `${K.metrik.length} indicators`);
    document.querySelector(".setler")?.remove();
    const M = (id) => K.metrik.find((m) => m.id === id);
    const secHTML = (id) => `<select id="${id}">${K.K.map((k) => `<optgroup label="${esc(k.ad)}">${K.metrik.filter((m) => m.konu === k).map((m) => `<option value="${m.id}">${esc(m.ad)} · ${aralik(m)}</option>`).join("")}</optgroup>`).join("")}</select>`;
    const olcuHTML = (id) => `<select id="${id}"><option value="duzey">${T("Değerlerin kendisi", "The values themselves")}</option><option value="degisim">${T("Yıllık değişimler", "Annual changes")}</option></select>`;
    const q = new URLSearchParams(location.search);
    const kp = document.getElementById("kpis"), grid = document.getElementById("grid");
    // sekmeler
    const sek = document.createElement("div"); sek.className = "secici sekme"; sek.setAttribute("role", "tablist");
    const SK = [["kars", T("İki göstergeyi karşılaştır", "Compare two indicators")], ["coklu", T("İkiden fazla göstergeyi karşılaştır", "Compare more than two")], ["tara", T("Toplu tarama ve liste", "Scan and list")], ["pano", T("Otomatik pano oluştur", "Build a dashboard")]];
    sek.innerHTML = SK.map(([id, ad]) => `<button type="button" role="tab" data-s="${id}">${ad}</button>`).join("");
    kp.replaceWith(sek);
    const P = {}; SK.forEach(([id]) => { P[id] = document.createElement("section"); P[id].className = "panel"; P[id].dataset.s = id; });
    grid.replaceWith(P.kars); P.kars.after(P.coklu); P.coklu.after(P.tara); P.tara.after(P.pano);
    const ac = (s) => { sek.querySelectorAll("button").forEach((b) => b.setAttribute("aria-selected", b.dataset.s === s)); Object.values(P).forEach((p) => (p.hidden = p.dataset.s !== s)); const u = new URL(location); u.searchParams.set("s", s); history.replaceState(null, "", u); dispatchEvent(new Event("resize")); };
    sek.onclick = (e) => { const b = e.target.closest("button"); if (b) ac(b.dataset.s); };
    const LISTE = []; // kullanıcının biriktirdiği karşılaştırmalar
    // Seçim ekranı: seçilenler üstte çip olarak görünür; "oluştur" denince ekran tek satırlık özete kapanır.
    const secimAkis = (kur, sec, max, yaz) => {
      const cip = document.createElement("div"); cip.className = "secilen"; kur.querySelector(".genis-l").after(cip);
      const oz = document.createElement("div"); oz.className = "sec-ozet"; kur.prepend(oz);
      const secili = () => [...sec.querySelectorAll("input:checked")];
      const say = () => {
        cip.innerHTML = secili().map((i) => `<button type="button" class="cip" data-v="${i.value}" title="${T("Çıkar", "Remove")}">${esc(M(i.value).ad)}<span aria-hidden="true">×</span></button>`).join("");
        sec.querySelectorAll("label").forEach((l) => l.classList.toggle("on", l.querySelector("input").checked));
        yaz(secili().length);
      };
      cip.onclick = (e) => { const b = e.target.closest(".cip"); if (!b) return; sec.querySelector(`input[value="${b.dataset.v}"]`).checked = false; say(); };
      sec.addEventListener("change", (e) => { if (secili().length > max) e.target.checked = false; say(); });
      return {
        say,
        kapat(sonuc) {
          oz.innerHTML = `<span>${T("Seçilen göstergeler", "Selected indicators")}: <b>${secili().map((i) => esc(M(i.value).ad)).join(", ")}</b></span><button class="btn" type="button">${T("Seçimi değiştir", "Change selection")}</button>`;
          oz.querySelector("button").onclick = () => { kur.classList.remove("kapali"); kur.scrollIntoView({ behavior: "smooth", block: "start" }); };
          kur.classList.add("kapali");
          sonuc?.scrollIntoView({ behavior: "smooth", block: "start" });
        },
      };
    };

    // ---------- 1. iki gösterge ----------
    P.kars.innerHTML = `<div class="kur"><label><span>${T("1. gösterge", "Indicator 1")}</span>${secHTML("mA")}</label><span class="vs">${T("ile", "and")}</span><label><span>${T("2. gösterge", "Indicator 2")}</span>${secHTML("mB")}</label><label><span>${T("Neyi karşılaştıralım?", "What to compare?")}</span>${olcuHTML("olcu")}</label>
      <div class="ornek"><span>${T("Örnekler:", "Examples:")}</span><button type="button" data-o="ekonomi.konut-satis.t|ulastirma.arac-sayisi.0|duzey">${T("Konut satışı ↔ Otomobil sayısı", "House sales ↔ Cars")}</button><button type="button" data-o="fiyatlar.enflasyon-yillik.0|ekonomi.tuketici-guven.0|duzey">${T("Enflasyon ↔ Tüketici güveni", "Inflation ↔ Consumer confidence")}</button><button type="button" data-o="fiyatlar.ufe.0|fiyatlar.enflasyon-yillik.0|duzey">${T("Üretici ↔ Tüketici fiyatları", "Producer ↔ Consumer prices")}</button><button type="button" data-o="nufus.dogum-sayisi.0|nufus.ilk-evlenme.1|duzey">${T("Doğum ↔ Evlenme yaşı", "Births ↔ Age at marriage")}</button><button type="button" data-o="dis-ticaret.ihracat-miktar.0|dis-ticaret.ithalat-miktar.0|degisim">${T("İhracat ↔ İthalat", "Exports ↔ Imports")}</button></div></div>
      <section class="kpis sonuc-k"></section><article class="yorum"></article><section class="grid"></section>
      <div class="eylem"><button class="btn ana" data-e="rapor" type="button">${T("Rapor oluştur", "Create report")}</button><button class="btn" data-e="liste" type="button">${T("Listeye ekle", "Add to list")}</button><button class="btn" data-e="csv" type="button">${T("Veriyi indir (CSV)", "Download data (CSV)")}</button><button class="btn" data-e="bag" type="button">${T("Bağlantıyı kopyala", "Copy link")}</button></div>`;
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
        if (R.a.id === R.b.id) { yo.innerHTML = `<p>${T("İki farklı gösterge seçin.", "Choose two different indicators.")}</p>`; return; }
        const kisa = [R.a, R.b].filter((m) => yillik(m.n).length < 6 || m.n.length < 6);
        yo.innerHTML = EN ? `<h3>Not enough common periods</h3><p>The two indicators share ${R.H.length} periods; the test needs at least 4. ${[R.a, R.b].map((m) => `<b>${esc(m.ad)}</b> covers ${aralik(m)}.`).join(" ")} Choose an indicator with a longer history; the list shows the years each one covers.</p>` : `<h3>Bu karşılaştırma için yeterli ortak dönem yok</h3><p>İki göstergenin ortak dönem sayısı ${R.H.length}. Anlamlılık testi için en az 4 ortak dönem gerekir.</p>` +
          `<p>${[R.a, R.b].map((m) => `<b>${esc(m.ad)}</b>: TÜİK'in veri servisinde ${aralik(m)} dönemi var (${m.n.length} ${{ M: "ay", Q: "çeyrek", S: "yarıyıl", Y: "yıl" }[m.fr]}).`).join(" ")}</p>` +
          `<p>${kisa.length ? `Sorun <b>${kisa.map((m) => esc(m.ad)).join(" ve ")}</b> serisinin kısa olması. TÜİK bu göstergeyi yeni yöntemle yalnızca son yıllar için yayımlıyor.` : "İki seri farklı dönemleri kapsıyor."} ${R.a.fr !== R.b.fr ? "Göstergelerin sıklığı farklı olduğu için yalnızca tam yıllar karşılaştırılabiliyor." : ""} Daha uzun geçmişi olan bir gösterge seçmenizi öneririz; seçim listesinde her göstergenin yanında hangi yılları kapsadığı yazıyor.</p>`;
        if (R.H.length >= 2) {
          const poz = R.H.every((h) => h[1] > 0 && h[2] > 0), s = (i) => R.H.map((h) => [h[0], poz ? (h[i] / R.H[0][i]) * 100 : h[i]]);
          const el = kutuYap(T("Zaman içinde", "Over time"), T(`Ortak dönemlerdeki seyir${poz ? `, ${donem(R.H[0][0]).s} = 100` : ""}. Test yapılmadı.`, `Common periods${poz ? `, ${donem(R.H[0][0]).s} = 100` : ""}. No test was run.`), "genis", R.kaynak); gr.append(el);
          kutular = [[el, { id: "k-e", tur: "cizgi", sifirdan: false, esik: poz ? 100 : null, esik_adi: poz ? `${donem(R.H[0][0]).s} = 100` : "", veri: { seriler: [{ ad: R.a.ad, noktalar: s(1) }, { ad: R.b.ad, noktalar: s(2) }] } }]]; ciz(el, kutular[0][1]);
        }
        return;
      }
      const { k, sp, dk, oran, H, a, b, olcu } = R, anl = k.p < 0.05;
      so.innerHTML = kpiK(T("Birlikte hareket ediyorlar mı?", "Do they move together?"), gucAd(k.r).replace(/^./, (c) => c.toLocaleUpperCase(LOC)), Math.abs(k.r) < 0.1 ? T("bağ yok denecek kadar zayıf", "almost no link") : k.r > 0 ? T("biri artınca diğeri de artıyor", "when one rises, so does the other") : T("biri artınca diğeri azalıyor", "when one rises, the other falls")) +
        kpiK(T("Bağ gerçek mi?", "Is the link real?"), `<span class="rozet ${anl ? "evet" : "hayir"}">${anl ? T("Evet", "Yes") : T("Belli değil", "Unclear")}</span>`, `${T("tesadüf ihtimali", "chance of a fluke")}: ${sans(k.p)}`) +
        kpiK(T("Ortak dönem", "Common periods"), nf(0).format(k.n), `${donem(R.ilk).s} – ${donem(R.son).s}${frek(H[0][0]) === "Y" && (a.fr !== "Y" || b.fr !== "Y") ? T(" · yıllık ortalama", " · annual average") : ""}`) +
        (dk ? kpiK(T("Yıldan yıla değişimlerde", "In year-to-year changes"), dk.p < 0.05 ? T("Bağ sürüyor", "Link holds") : T("Bağ kayboluyor", "Link disappears"), dk.p < 0.05 ? T("yalnızca aynı yıllarda büyüdükleri için değil", "not just growing over the same years") : T("aynı yıllarda büyüdükleri için bağlı görünüyor olabilirler", "they may only look linked because both grew")) : "");
      yo.innerHTML = `<h3>${T("Otomatik yorum", "Automatic interpretation")}</h3>${R.yorum.map(pw).join("")}`;
      const poz = olcu === "duzey" && H.every((h) => h[1] > 0 && h[2] > 0);
      const seri = (i) => H.map((h) => [h[0], poz ? (h[i] / H[0][i]) * 100 : h[i]]);
      const gE = { id: "k-e", tur: "cizgi", sifirdan: false, esik: poz ? 100 : null, esik_adi: poz ? `${donem(H[0][0]).s} = 100` : "", veri: { seriler: [{ ad: a.ad, noktalar: seri(1) }, { ad: b.ad, noktalar: seri(2) }] } };
      const gO = { id: "k-o", tur: "cizgi", sifirdan: false, veri: { seriler: [{ ad: olcu === "degisim" ? T("Fark", "Difference") : T("Oran", "Ratio"), noktalar: R.O }, ...(oran && oran.tahmin != null ? [{ ad: T("Eğilim (öngörü)", "Trend (projection)"), kesik: true, noktalar: [R.O[R.O.length - 1], [oran.sonraki, oran.tahmin]] }] : [])] } };
      const gS = { id: "k-s", tur: "serpme", veri: { noktalar: H }, xad: a.ad, yad: b.ad, egim: k.egim, kesen: k.kesen, baslik: T("Serpme", "Scatter") };
      kutular = [[kutuYap(T("Zaman içinde", "Over time"), poz ? T(`İki gösterge ${donem(H[0][0]).s} = 100 alınarak aynı ölçeğe getirildi.`, `Both indexed to ${donem(H[0][0]).s} = 100.`) : olcu === "degisim" ? T("İki göstergenin yıllık değişimleri.", "Annual changes of both indicators.") : T("İki göstergenin değerleri.", "Values of both indicators."), "genis", R.kaynak), gE],
        [kutuYap(T("Serpme grafiği", "Scatter plot"), T("Her nokta bir dönemi gösterir. Kesikli çizgi ortalama ilişkiyi, koyu noktalar daha yeni dönemleri gösterir.", "Each dot is a period. The dashed line shows the average relationship; darker dots are more recent."), "", R.kaynak), gS],
        [kutuYap(olcu === "degisim" ? T("Fark", "Difference") : T("Oran", "Ratio"), olcu === "degisim" ? T(`${esc(a.ad)} değişimi eksi ${esc(b.ad)} değişimi.`, `Change in ${esc(a.ad)} minus change in ${esc(b.ad)}.`) : (R.ters ? `${esc(b.ad)} ÷ ${esc(a.ad)}. ` : `${esc(a.ad)} ÷ ${esc(b.ad)}. `) + T("Kesikli kısım, basit eğilimin bir adım uzatılmasıdır.", "The dashed part extends the simple trend by one step."), "genis", R.kaynak), gO]];
      kutular.forEach(([el]) => gr.append(el)); kutular.forEach(([el, g]) => el.offsetParent && ciz(el, g));
    }
    [mA, mB, ol].forEach((s) => (s.onchange = kars));
    P.kars.querySelector(".ornek").onclick = (e) => { const b = e.target.closest("button"); if (!b) return; const [x, y, o] = b.dataset.o.split("|"); mA.value = x; mB.value = y; ol.value = o; kars(); };
    const istatTablo = (S) => `<table class="tablo-s"><thead><tr><th>${T("1. gösterge", "Indicator 1")}</th><th>${T("2. gösterge", "Indicator 2")}</th><th>${T("Ölçü", "Measure")}</th><th class="n">n</th><th class="n">r</th><th class="n">p</th><th class="n">${T("q (düzeltilmiş p)", "q (adjusted p)")}</th><th>${T("Bağ gerçek mi?", "Real link?")}</th></tr></thead><tbody>${S.map((s) => `<tr><td>${esc(s.a.ad)}</td><td>${esc(s.b.ad)}</td><td>${s.olcu === "degisim" ? T("Yıllık değişim", "Annual change") : T("Değer", "Value")}</td><td class="n">${s.k.n}</td><td class="n">${rYaz(s.k.r)}</td><td class="n">${pyaz(s.k.p)}</td><td class="n">${s.q != null ? pyaz(s.q) : "–"}</td><td><span class="${(s.q ?? s.k.p) < 0.05 ? "evet" : "hayir"}">${(s.q ?? s.k.p) < 0.05 ? T("Evet", "Yes") : T("Belli değil", "Unclear")}</span>${s.dk && s.k.p < 0.05 && s.dk.p >= 0.05 ? ' <span class="uyari" title="' + T("Değişimlerde ilişki kayboluyor; ortak bir eğilimden kaynaklanıyor olabilir.", "The link disappears in changes; it may come from a shared trend.") + '">' + T("eğilim?", "trend?") + '</span>' : ""}</td></tr>`).join("")}</tbody></table><p class="bolum-alt tablo-not">${T("Tablo nasıl okunur? r, iki göstergenin ne kadar birlikte hareket ettiğini gösterir: 1’e yakınsa birlikte artarlar, −1’e yakınsa biri artarken diğeri azalır, 0 bağ yok demektir. p, sonucun tesadüf olma ihtimalidir. Çok sayıda karşılaştırma yapınca bazıları şans eseri bağlıymış gibi görünür; q bu yüzden sıkılaştırılmış p değeridir. q 0,05’ten küçükse bağı gerçek sayıyoruz.", "How to read the table: r shows how closely two indicators move together (near 1: rise together; near −1: one rises as the other falls; 0: no link). p is the chance the result is a fluke. With many comparisons some look linked by chance, so q is a stricter p. Below 0.05 we treat the link as real.")}</p>`;
    P.kars.querySelector(".eylem").onclick = (e) => {
      const i = e.target.dataset.e; if (!i || !R.k) return;
      if (i === "bag") { navigator.clipboard?.writeText(location.href); e.target.textContent = T("Kopyalandı", "Copied"); }
      if (i === "liste") { if (!LISTE.some((s) => s.a === R.a && s.b === R.b && s.olcu === R.olcu)) LISTE.push(R); listeCiz(); e.target.textContent = T(`Listeye eklendi (${LISTE.length})`, `Added (${LISTE.length})`); }
      if (i === "csv") { const s = [[T("Dönem", "Period"), R.a.ad, R.b.ad], ...R.H].map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(";")).join("\n"); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + s], { type: "text/csv" })); a.download = "tuik-karsilastirma.csv"; a.click(); }
      if (i === "rapor") raporAc(`${R.a.ad} ${T("ile", "and")} ${R.b.ad}`, `<p class="ust">${T("TÜİK verileriyle Türkiye · Karşılaştırma raporu", "Türkiye in TÜİK data · Comparison report")}</p><h1>${esc(R.a.ad)} ${T("ile", "and")} ${esc(R.b.ad)}</h1><p class="ust">${R.olcu === "degisim" ? T("Yıllık değişimler", "Annual changes") : T("Değerlerin kendisi", "The values themselves")} · ${R.k.n} ${T("ortak dönem", "common periods")} · ${esc(R.kaynak)}</p>
        <h2>${T("Özet", "Summary")}</h2>${istatTablo([R])}<h2>${T("Yorum", "Interpretation")}</h2>${R.yorum.map(pw).join("")}<h2>${T("Zaman içinde", "Over time")}</h2>${svgAl(kutular[0][0])}<div class="iki"><div><h2>${T("Serpme grafiği", "Scatter plot")}</h2>${svgAl(kutular[1][0])}</div><div><h2>${R.olcu === "degisim" ? T("Fark", "Difference") : T("Oran", "Ratio")}</h2>${svgAl(kutular[2][0])}</div></div>
        <h2>${T("Veri", "Data")}</h2><table><tr><th>${T("Dönem", "Period")}</th><th>${esc(R.a.ad)}</th><th>${esc(R.b.ad)}</th></tr>${R.H.map(([p, u, v]) => `<tr><td>${donem(p).s}</td><td class="n">${nf2(u)}</td><td class="n">${nf2(v)}</td></tr>`).join("")}</table>`);
    };

    // ---------- 2. toplu tarama ve liste ----------
    P.tara.innerHTML = `<div class="kur"><label><span>${T("Bu göstergeyi", "This indicator")}</span>${secHTML("tA")}</label><span class="vs">${T("diğer tüm göstergelerle", "against all others")}</span><label><span>${T("Ölçü", "Measure")}</span>${olcuHTML("tO").replace('value="degisim"', 'value="degisim" selected')}</label><button class="btn ana" id="tBas" type="button">${T("Tara", "Scan")}</button></div>
      <article class="yorum" id="tYorum"><h3>${T("Nasıl çalışır?", "How does it work?")}</h3><p>${T(`Seçtiğiniz gösterge, panodaki diğer ${K.metrik.length - 1} göstergeyle tek tek karşılaştırılır ve onunla en belirgin biçimde birlikte hareket edenler üstte listelenir. Bu kadar çok karşılaştırma yapınca bazı ikililer şans eseri bağlıymış gibi görünür; bu yüzden daha sıkı bir ölçüt kullanılır.`, `The chosen indicator is compared with each of the other ${K.metrik.length - 1} indicators, and those moving most clearly with it are listed first. With so many comparisons some pairs look linked by luck, so a stricter test is used.`)}</p></article>
      <div id="tSonuc"></div><h2 class="bolum">${T("Karşılaştırma listem", "My comparison list")}</h2><p class="bolum-alt">${T("“İki göstergeyi karşılaştır” sekmesinde listeye eklediğiniz karşılaştırmalar burada birikir.", "Comparisons you add in the “Compare two indicators” tab collect here.")}</p><div id="liste"></div>
      <div class="eylem"><button class="btn ana" data-e="rapor" type="button">${T("Listeden rapor oluştur", "Report from list")}</button><button class="btn" data-e="csv" type="button">${T("Listeyi indir (CSV)", "Download list (CSV)")}</button><button class="btn" data-e="bos" type="button">${T("Listeyi temizle", "Clear list")}</button></div>`;
    function listeCiz() {
      const L = P.tara.querySelector("#liste");
      if (!LISTE.length) { L.innerHTML = `<p class="bos-k">${T("Liste boş. Bir karşılaştırma yapıp “Listeye ekle” düğmesine basın ya da tarama sonuçlarından ekleyin.", "The list is empty. Run a comparison and press “Add to list”, or add from scan results.")}</p>`; return; }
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
      P.tara.querySelector("#tYorum").innerHTML = EN ? `<h3>Automatic interpretation</h3><p><b>${esc(a.ad)}</b> was compared with ${TS.length} indicators. <b>${an.length}</b> of them move together with it clearly enough not to be chance.${an.length ? ` The closest is <b>${esc(an[0].b.ad)}</b>.` : ""}</p>${tr.length ? `<p>${tr.length} of these may only look linked because both grew over the same years (marked “trend?”). ${NEDEN}</p>` : ""}<p>With so many comparisons, some pairs look linked by luck, so we use a stricter test (adjusted p). Click a row to open that comparison. Moving together does not mean one causes the other.</p>`
        : `<h3>Otomatik yorum</h3><p><b>${esc(a.ad)}</b> göstergesini ${TS.length} göstergeyle tek tek karşılaştırdık. Bunlardan <b>${an.length}</b> tanesi onunla tesadüf sayılamayacak kadar belirgin biçimde birlikte hareket ediyor.${an.length ? ` En yakın hareket eden <b>${esc(an[0].b.ad)}</b>.` : ""}</p>${tr.length ? `<p>Bunlardan ${tr.length} tanesi yalnızca aynı yıllarda birlikte büyüdükleri için bağlıymış gibi görünüyor olabilir (tabloda “eğilim?” işaretli). ${NEDEN}</p>` : ""}<p>Bu kadar çok karşılaştırma yapınca bazı ikililer şans eseri bağlıymış gibi görünür. Bu yüzden daha sıkı bir ölçüt kullanıyoruz (düzeltilmiş p değeri). Bir satıra tıkladığınızda o karşılaştırma ayrıntılı olarak açılır. İki göstergenin birlikte hareket etmesi, birinin diğerine yol açtığını göstermez.</p>`;
      P.tara.querySelector("#tYorum").insertAdjacentHTML("beforeend", tek(EN ? `By adjusted p, ${an.length} of ${TS.length} relationships are statistically significant at the 5% level; ${TS.length - an.length} are not.` : `Düzeltilmiş p değerine göre ${TS.length} ilişkiden ${an.length} tanesi %5 düzeyinde istatistiksel olarak anlamlıdır, ${TS.length - an.length} tanesi anlamlı değildir.`, [["r", SOZ.r], ["p", SOZ.p], [T("q (düzeltilmiş p)", "q (adjusted p)"), SOZ.q], [T("“eğilim?” işareti", "“trend?” mark"), SOZ.dr]]));
      P.tara.querySelector("#tSonuc").innerHTML = istatTablo(TS.slice(0, 25)).replace(/<tr><td>/g, (m, i) => m) + `<p class="bolum-alt">${TS.length > 25 ? T("İlk 25 sonuç gösteriliyor. ", "Showing the first 25. ") : ""}<button class="btn" id="tEkle" type="button">${T("Anlamlı olanları listeme ekle", "Add significant ones to my list")}</button></p>`;
      P.tara.querySelectorAll("#tSonuc tbody tr").forEach((tr, i) => { tr.tabIndex = 0; tr.onclick = () => { const s = TS[i]; mA.value = s.a.id; mB.value = s.b.id; ol.value = s.olcu; ac("kars"); kars(); scrollTo({ top: 0, behavior: "smooth" }); }; });
      P.tara.querySelector("#tEkle").onclick = (e) => { an.forEach((s) => LISTE.includes(s) || LISTE.push(s)); listeCiz(); e.target.textContent = T(`${an.length} karşılaştırma eklendi`, `${an.length} added`); };
    };
    P.tara.querySelector(".eylem").onclick = (e) => {
      const i = e.target.dataset.e; if (!i) return;
      if (i === "bos") { LISTE.length = 0; listeCiz(); }
      if (i === "csv" && LISTE.length) { const s = [[T("1. gösterge", "Indicator 1"), T("2. gösterge", "Indicator 2"), T("Ölçü", "Measure"), "n", "r", "p", "q", T("Anlamlı", "Significant")], ...LISTE.map((s) => [s.a.ad, s.b.ad, s.olcu, s.k.n, s.k.r, s.k.p, s.q ?? "", (s.q ?? s.k.p) < 0.05 ? T("Evet", "Yes") : T("Hayır", "No")])].map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(";")).join("\n"); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + s], { type: "text/csv" })); a.download = "tuik-karsilastirma-listesi.csv"; a.click(); }
      if (i === "rapor" && LISTE.length) raporAc(T("Karşılaştırma listesi", "Comparison list"), `<p class="ust">${T("TÜİK verileriyle Türkiye · Toplu karşılaştırma raporu", "Türkiye in TÜİK data · Comparison report")}</p><h1>${T(`${LISTE.length} karşılaştırma`, `${LISTE.length} comparisons`)}</h1><h2>${T("Anlamlılık tablosu", "Significance table")}</h2>${istatTablo(LISTE)}<h2>${T("Karşılaştırmalar tek tek", "Each comparison")}</h2>${LISTE.map((s) => `<h3>${esc(s.a.ad)} ${T("ile", "and")} ${esc(s.b.ad)}</h3>${s.yorum.map(pw).join("")}`).join("")}<p>${T("İki göstergenin birlikte hareket etmesi, birinin diğerine yol açtığını göstermez.", "Two indicators moving together does not mean one causes the other.")}</p>`);
    };

    // ponytail: en fazla 5 gösterge, çünkü palette 5 renk var; renkler döngüye girmesin.
    // ---------- 3. ikiden fazla gösterge (Friedman) ----------
    P.coklu.innerHTML = `<div class="kur kur-pano"><label class="genis-l"><span>${T("Karşılaştırılacak göstergeleri seçin (en az 3, en fazla 5)", "Choose the indicators to compare (3 to 5)")}</span><input type="search" id="cF" placeholder="${T("Süzün: konut, fiyat, nüfus…", "Filter: housing, price, population…")}" autocomplete="off"></label>
      <div class="secim" id="cSec">${K.K.map((k) => { const ms = K.metrik.filter((m) => m.konu === k); return ms.length ? `<div class="grup"><b class="gb"><i></i>${esc(k.ad)}</b>${ms.map((m) => `<label data-t="${esc(nrm(m.ad + " " + k.ad))}"><input type="checkbox" value="${m.id}"> ${esc(m.ad)} <small>${aralik(m)}</small></label>`).join("")}</div>` : ""; }).join("")}</div>
      <div class="pano-alt"><label><span>${T("Ölçü", "Measure")}</span><select id="cO"><option value="degisim">${T("Yıllık değişim", "Annual change")}</option><option value="duzey">${T("Değerlerin kendisi", "The values themselves")}</option></select></label><span id="cSay"></span><button class="btn ana" id="cBas" type="button">${T("Karşılaştır", "Compare")}</button></div></div>
      <article class="yorum" id="cYorum"><h3>${T("Nasıl çalışır?", "How does it work?")}</h3><p>${T("Seçtiğiniz göstergelerin aynı yıllardaki değerleri yan yana konur ve her yıl büyükten küçüğe sıralanır. Aynı göstergeler yıllar boyunca hep öndeyse aralarında kalıcı bir fark var demektir; sıralama sürekli değişiyorsa fark tesadüf olabilir. Ardından göstergeler ikişer ikişer de karşılaştırılır.", "The indicators' values for the same years are put side by side and ranked each year. If the same ones always lead, there is a lasting difference; if the order keeps changing, the difference may be chance. Then the indicators are also compared two at a time.")}</p><p>${T("Birimleri farklı göstergeleri karşılaştırırken “Yıllık değişim” ölçüsünü kullanın. Böylece örneğin konut satışı ile enflasyon aynı ölçekte kıyaslanır.", "Use “Annual change” when the units differ, so that, for example, house sales and inflation are compared on the same scale.")}</p></article>
      <div id="cSonuc"></div>`;
    const cSec = P.coklu.querySelector("#cSec"), cSay = P.coklu.querySelector("#cSay"), cO = P.coklu.querySelector("#cO");
    const cSecili = () => [...cSec.querySelectorAll("input:checked")].map((i) => M(i.value));
    P.coklu.querySelector("#cF").oninput = (e) => { const v = nrm(e.target.value); cSec.querySelectorAll("label").forEach((l) => (l.hidden = v && !l.dataset.t.includes(v))); cSec.querySelectorAll(".grup").forEach((f) => (f.hidden = ![...f.querySelectorAll("label")].some((l) => !l.hidden))); };
    const cAkis = secimAkis(P.coklu.querySelector(".kur-pano"), cSec, 5, (n) => (cSay.textContent = T(`${n} gösterge seçildi`, `${n} selected`)));
    ((q.get("c") || "fiyatlar.enflasyon-yillik.0,ekonomi.konut-satis.t,dis-ticaret.ihracat-miktar.0,dis-ticaret.ithalat-miktar.0").split(",")).forEach((id) => { const i = cSec.querySelector(`input[value="${id}"]`); if (i) i.checked = true; });
    if (q.get("co") === "duzey") cO.value = "duzey";
    cAkis.say();
    let CK = [], CR = null;
    function cokluKur() {
      const S = cSecili(), out = P.coklu.querySelector("#cSonuc");
      const u = new URL(location); u.searchParams.set("c", S.map((m) => m.id).join(",")); u.searchParams.set("co", cO.value); history.replaceState(null, "", u);
      CK = []; CR = null;
      if (S.length < 3) { out.innerHTML = `<p class="bos-k">${T("En az üç gösterge seçin. İki gösterge için “İki göstergeyi karşılaştır” sekmesini kullanın.", "Choose at least three indicators. For two, use the “Compare two indicators” tab.")}</p>`; return; }
      const R = cokluKarsilastir(S, cO.value);
      if (!R.f) { out.innerHTML = `<p class="bos-k">${T(`Seçilen göstergelerin ortak yıl sayısı ${R.ortak.length}. Test için en az 4 ortak yıl gerekir. Daha uzun geçmişi olan göstergeler seçin; listede her göstergenin kapsadığı yıllar yazıyor.`, `The chosen indicators share ${R.ortak.length} years. The test needs at least 4. Choose indicators with longer histories; the list shows the years each one covers.`)}</p>`; return; }
      CR = R;
      const anl = R.f.p < 0.05, deg = R.olcu === "degisim", bir = deg ? (S.every((m) => m.birim === "%") ? T("puan", "pts") : "%") : S[0].birim;
      out.innerHTML = `<section class="kpis">${kpiK(T("Kalıcı bir fark var mı?", "Is there a lasting difference?"), `<span class="rozet ${anl ? "evet" : "hayir"}">${anl ? T("Evet", "Yes") : T("Belli değil", "Unclear")}</span>`, `${T("tesadüf ihtimali", "chance of a fluke")}: ${sans(R.f.p)}`)}${kpiK(T("En yüksek ortalama", "Highest average"), esc(S[R.sira[0]].ad), deg ? T("yıllık değişimde", "in annual change") : T("değerde", "in value"))}${kpiK(T("Sıralama her yıl aynı mı?", "Same ranking every year?"), R.f.W > 0.6 ? T("Büyük ölçüde", "Mostly") : R.f.W > 0.3 ? T("Kısmen", "Partly") : T("Hayır", "No"), R.f.W > 0.6 ? T("aynı göstergeler hep önde", "the same ones lead") : T("sıralama yıldan yıla değişiyor", "the order changes from year to year"))}${kpiK(T("Ortak yıl", "Common years"), nf(0).format(R.ortak.length), `${R.ortak[0]}–${R.ortak[R.ortak.length - 1]}`)}</section>
        <article class="yorum"><h3>${T("Otomatik yorum", "Automatic interpretation")}</h3>${R.yorum.map(pw).join("")}</article><section class="grid" id="cGrid"></section>
        <h2 class="bolum">${T("İkili karşılaştırmalar", "Pairwise comparisons")}</h2><p class="bolum-alt">${T("Göstergeleri ikişer ikişer karşılaştırdık. p, farkın tesadüf olma ihtimalidir. Çok sayıda karşılaştırma yapınca bazıları şans eseri farklı görünür; bu yüzden q adında sıkılaştırılmış bir p değeri kullanıyoruz. q 0,05’ten küçükse fark gerçektir.", "We compared the indicators two at a time. p is the chance the difference is a fluke. With many comparisons some differ by chance, so we use a stricter value, q. Below 0.05 the difference is real.")}</p>
        <table class="tablo-s"><thead><tr><th>${T("1. gösterge", "Indicator 1")}</th><th>${T("2. gösterge", "Indicator 2")}</th><th class="n">${T("Ortalama fark", "Mean difference")}</th><th class="n">p</th><th class="n">q</th><th>${T("Gerçek fark mı?", "Real difference?")}</th></tr></thead><tbody>${R.ciftler.slice().sort((x, y) => x.q - y.q).map((c) => `<tr><td>${esc(c.a.ad)}</td><td>${esc(c.b.ad)}</td><td class="n">${nf2(c.m)}</td><td class="n">${pyaz(c.p)}</td><td class="n">${pyaz(c.q)}</td><td><span class="${c.q < 0.05 ? "evet" : "hayir"}">${c.q < 0.05 ? T("Evet", "Yes") : T("Belli değil", "Unclear")}</span></td></tr>`).join("")}</tbody></table>
        <div class="eylem"><button class="btn ana" data-e="rapor" type="button">${T("Rapor oluştur", "Create report")}</button><button class="btn" data-e="csv" type="button">${T("Veriyi indir (CSV)", "Download data (CSV)")}</button><button class="btn" data-e="bag" type="button">${T("Bağlantıyı kopyala", "Copy link")}</button></div>`;
      const cg = out.querySelector("#cGrid");
      const gZ = { id: "c-z", tur: "cizgi", sifirdan: false, birim: deg ? "" : S[0].birim, veri: { seriler: S.map((m, j) => ({ ad: m.ad, noktalar: R.ortak.map((p, x) => [p, R.M[x][j]]) })) } };
      const gO = { id: "c-o", tur: "cubuk", birim: deg ? "" : S[0].birim, veri: { donem: `${R.ortak[0]}–${R.ortak[R.ortak.length - 1]}`, kategoriler: R.sira.map((j) => [S[j].ad, R.ort[j]]) } };
      CK = [[kutuYap(T("Yıllara göre", "By year"), deg ? T(`Her göstergenin yıllık değişimi (${bir}).`, `Annual change of each indicator (${bir}).`) : T("Göstergelerin ortak yıllardaki değerleri.", "Values in the common years."), "genis", R.kaynak), gZ],
        [kutuYap(T("Ortalamalar", "Averages"), T(`${R.ortak.length} ortak yılın ortalaması, büyükten küçüğe.`, `Average over ${R.ortak.length} common years, largest first.`), "genis", R.kaynak), gO]];
      CK[1][0].style.height = `${130 + S.length * 34}px`; // kısa çubuk listesi için boş alan bırakma
      CK.forEach(([el]) => cg.append(el)); CK.forEach(([el, g]) => el.offsetParent && ciz(el, g));
      cAkis.kapat(out);
      out.querySelector(".eylem").onclick = (e) => {
        const i = e.target.dataset.e; if (!i) return;
        if (i === "bag") { navigator.clipboard?.writeText(location.href); e.target.textContent = T("Kopyalandı", "Copied"); }
        if (i === "csv") { const s = [[T("Yıl", "Year"), ...S.map((m) => m.ad)], ...R.ortak.map((p, x) => [p, ...R.M[x]])].map((r) => r.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(";")).join("\n"); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + s], { type: "text/csv" })); a.download = "tuik-coklu-karsilastirma.csv"; a.click(); }
        if (i === "rapor") raporAc(T("Çoklu karşılaştırma", "Multi-indicator comparison"), `<p class="ust">${T("TÜİK verileriyle Türkiye · Çoklu karşılaştırma raporu", "Türkiye in TÜİK data · Multi-indicator comparison")}</p><h1>${S.map((m) => esc(m.ad)).join(", ")}</h1><p class="ust">${deg ? T("Yıllık değişim", "Annual change") : T("Değerlerin kendisi", "Values")} · ${R.ortak.length} ${T("ortak yıl", "common years")} · ${esc(R.kaynak)}</p>
          <h2>${T("Yorum", "Interpretation")}</h2>${R.yorum.map(pw).join("")}<h2>${T("Yıllara göre", "By year")}</h2>${svgAl(CK[0][0])}<h2>${T("Ortalamalar", "Averages")}</h2>${svgAl(CK[1][0])}${out.querySelector("table").outerHTML.replace(/^/, `<h2>${T("İkili karşılaştırmalar", "Pairwise comparisons")}</h2>`)}`);
      };
    }
    P.coklu.querySelector("#cBas").onclick = cokluKur;

    // ---------- 4. otomatik pano ----------
    P.pano.innerHTML = `<div class="kur kur-pano"><label class="genis-l"><span>${T("Göstergeleri seçin (en fazla 12)", "Choose indicators (up to 12)")}</span><input type="search" id="pF" placeholder="${T("Süzün: konut, fiyat, nüfus…", "Filter: housing, price, population…")}" autocomplete="off"></label>
      <div class="secim" id="pSec">${K.K.map((k) => { const ms = K.metrik.filter((m) => m.konu === k); return ms.length ? `<div class="grup" style="--c:${k.renk}"><b class="gb"><i></i>${esc(k.ad)}</b>${ms.map((m) => `<label data-t="${esc(nrm(m.ad + " " + k.ad))}"><input type="checkbox" value="${m.id}"> ${esc(m.ad)}</label>`).join("")}</div>` : ""; }).join("")}</div>
      <div class="pano-alt"><span id="pSay">${T("0 gösterge seçildi", "0 selected")}</span><button class="btn ana" id="pBas" type="button">${T("Panoyu oluştur", "Build dashboard")}</button></div></div><div id="pano"></div>`;
    const pSec = P.pano.querySelector("#pSec"), pSay = P.pano.querySelector("#pSay");
    P.pano.querySelector("#pF").oninput = (e) => { const v = nrm(e.target.value); pSec.querySelectorAll("label").forEach((l) => (l.hidden = v && !l.dataset.t.includes(v))); pSec.querySelectorAll(".grup").forEach((f) => (f.hidden = ![...f.querySelectorAll("label")].some((l) => !l.hidden))); };
    const secili = () => [...pSec.querySelectorAll("input:checked")].map((i) => M(i.value));
    (q.get("m") || "").split(",").forEach((id) => { const i = pSec.querySelector(`input[value="${id}"]`); if (i) i.checked = true; });
    const pAkis = secimAkis(P.pano.querySelector(".kur-pano"), pSec, 12, (n) => (pSay.textContent = T(`${n} gösterge seçildi`, `${n} selected`)));
    pAkis.say();
    let PK = [];
    function panoKur() {
      const S = secili(), out = P.pano.querySelector("#pano");
      const u = new URL(location); u.searchParams.set("m", S.map((m) => m.id).join(",")); history.replaceState(null, "", u);
      if (S.length < 2) { out.innerHTML = `<p class="bos-k">${T("Panoyu oluşturmak için en az iki gösterge seçin.", "Choose at least two indicators.")}</p>`; return; }
      // tüm çiftler: değer düzeyinde ilişki, BH düzeltmesi
      const C2 = []; S.forEach((a, i) => S.slice(i + 1).forEach((b) => { const r = karsilastir(a, b, "duzey"); if (r.k) C2.push(r); }));
      const qq = bh(C2.map((s) => s.k.p)); C2.forEach((s, i) => (s.q = qq[i]));
      const an = C2.filter((s) => s.q < 0.05).sort((x, y) => Math.abs(y.k.r) - Math.abs(x.k.r)), tr = an.filter((s) => s.dk && s.dk.p >= 0.05);
      const ozet = [T(`Bu panoda ${S.length} gösterge var. Bunları ikişer ikişer eşleştirdik ve toplam ${C2.length} ikiliyi inceledik: iki gösterge birlikte artıp azalıyor mu?`, `This dashboard has ${S.length} indicators. We paired them up and checked ${C2.length} pairs: do they rise and fall together?`)];
      S.forEach((m) => { const x = kpi({ ...m.g, vurgu: null, kpi_toplam: false, veri: { seriler: [{ ad: "", noktalar: m.n }] } }); m._k = x; });
      if (an.length) ozet.push(EN ? `In <b>${an.length}</b> pairs the two clearly move together; this is not chance. The closest pair is <b>${esc(an[0].a.ad)}</b> and <b>${esc(an[0].b.ad)}</b>: when one rises, the other usually ${an[0].k.r > 0 ? "rises too" : "falls"}.` : `<b>${an.length}</b> ikilide iki gösterge belirgin biçimde birlikte hareket ediyor; bu tesadüf değil. En yakın hareket eden ikili <b>${esc(an[0].a.ad)}</b> ile <b>${esc(an[0].b.ad)}</b>: biri arttığında diğeri genelde ${an[0].k.r > 0 ? "artıyor" : "azalıyor"}.`);
      else ozet.push(T("Seçilen göstergelerin hiçbiri bir diğeriyle tesadüf sayılamayacak kadar belirgin biçimde birlikte hareket etmiyor.", "None of the chosen indicators moves together with another clearly enough to rule out chance."));
      ozet.push(T("Bu kadar çok ikiliye birden bakınca bazıları şans eseri bağlıymış gibi görünebilir. Bu yüzden daha sıkı bir ölçüt kullandık; istatistikte buna “düzeltilmiş p değeri” denir. Bir bağa ancak bu sıkı ölçütü geçerse “tesadüf değil” diyoruz.", "When many pairs are checked at once, some look linked by luck. So we used a stricter test, called an “adjusted p-value”; a link counts only if it passes."));
      if (tr.length) ozet.push(EN ? `<b>But:</b> ${tr.length === an.length ? "all of these" : `${tr.length} of these`} may only look linked because both grew or shrank over the same years. ${NEDEN} Looking at year-to-year changes, ${tr.length === 1 ? "this link disappears" : "these links disappear"}.` : `<b>Ancak:</b> Bunlardan ${tr.length === an.length ? "hepsi" : `${tr.length} tanesi`}, yalnızca aynı yıllarda birlikte arttıkları ya da azaldıkları için bağlıymış gibi görünüyor olabilir. ${NEDEN} Yıldan yıla değişimlere bakınca bu ${tr.length === 1 ? "bağ kayboluyor" : "bağlar kayboluyor"}.`);
      { const e = an[0] || C2.slice().sort((x, y) => x.q - y.q)[0];
        if (e) ozet.push(tek(EN ? `By adjusted p, ${an.length} of ${C2.length} relationships are statistically significant at the 5% level.${an.length ? ` Strongest: ${esc(e.a.ad)} and ${esc(e.b.ad)} (r = ${rYaz(e.k.r)}, q = ${pyaz(e.q)}).` : ""}` : `Düzeltilmiş p değerine göre ${C2.length} ilişkiden ${an.length} tanesi %5 düzeyinde istatistiksel olarak anlamlıdır${C2.length - an.length ? `, ${C2.length - an.length} tanesi anlamlı değildir` : ""}.${an.length ? ` En güçlüsü: ${esc(e.a.ad)} ile ${esc(e.b.ad)} (r = ${rYaz(e.k.r)}, q = ${pyaz(e.q)}).` : ""}`,
          [["r", SOZ.r], ["p", SOZ.p], [T("q (düzeltilmiş p)", "q (adjusted p)"), SOZ.q], ...(tr.length ? [[T("Yıldan yıla değişimlerde r", "r in year-to-year changes"), SOZ.dr]] : [])])); }
      out.innerHTML = `<h2 class="bolum">${T("Panonuz hazır", "Your dashboard is ready")}</h2><p class="bolum-alt">${T("Seçiminiz bağlantıya yazıldı. Bağlantıyı açan herkes aynı panoyu görür.", "Your selection is saved in the link; anyone who opens it sees the same dashboard.")}</p>
        <section class="kpis">${S.map((m) => `<div class="kpi" style="--c:${m.konu.renk}"><span class="ust">${esc(m.konu.ad)}</span><span class="lab">${esc(m.ad)}</span><span class="val">${m._k.v}</span><span class="ctx">${m._k.ctx}</span>${spark(m._k.seri, m.konu.renk)}</div>`).join("")}</section>
        <article class="yorum"><h3>${T("Otomatik özet", "Automatic summary")}</h3>${ozet.map(pw).join("")}</article><section class="grid" id="pGrid"></section>
        <div class="eylem"><button class="btn ana" data-e="rapor" type="button">${T("Panoyu rapor olarak düzenleyip indirin", "Edit and download as report")}</button><button class="btn" data-e="bag" type="button">${T("Bağlantıyı kopyala", "Copy link")}</button></div>`;
      const pg = out.querySelector("#pGrid");
      const mat = kutuYap(T("İlişki matrisi", "Correlation matrix"), T("Her kutu iki göstergeyi eşleştirir. Kırmızımsı kutularda ikisi birlikte artıyor, mavi kutularda biri artarken diğeri azalıyor. Renk koyulaştıkça bağ güçlenir; yıldız, bağın tesadüf olmadığını gösterir.", "Each cell shows how two indicators move together. Warm cells move in the same direction, blue cells in opposite directions; a star marks a link that stays significant after adjustment."), "genis matris", T("Kaynak: TÜİK; hesaplama bu sayfada yapıldı", "Source: TÜİK; computed on this page"));
      PK = [[mat, { id: "matris", tur: "matris", S, C2 }]];
      S.forEach((m) => PK.push([kutuYap(esc(m.konu.ad), esc(m.ad), "", `${T("Kaynak", "Source")}: TÜİK, ${m.g.kaynak} (${m.g.akis})`), { id: "p-" + m.id.replace(/\./g, "-"), tur: "cizgi", birim: m.birim, veri: { seriler: [{ ad: m.ad, noktalar: m.n }] } }]));
      PK.forEach(([el, g], i) => { if (i) el.style.setProperty("--k", S[i - 1].konu.renk); pg.append(el); });
      PK.forEach(([el, g]) => el.offsetParent && ciz(el, g));
      pAkis.kapat(out);
      out.querySelector(".eylem").onclick = (e) => {
        const i = e.target.dataset.e; if (!i) return;
        if (i === "bag") { navigator.clipboard?.writeText(location.href); e.target.textContent = T("Kopyalandı", "Copied"); }
        if (i === "rapor") raporAc(T("TÜİK panom", "My TÜİK dashboard"), `<p class="ust">${T("TÜİK verileriyle Türkiye · Otomatik pano", "Türkiye in TÜİK data · Dashboard")}</p><h1>${T("TÜİK panom", "My TÜİK dashboard")}</h1><h2>${T("Göstergeler", "Indicators")}</h2><table><tr><th>${T("Gösterge", "Indicator")}</th><th>${T("Konu", "Topic")}</th><th class="n">${T("Son değer", "Latest")}</th><th>${T("Dönem ve değişim", "Period and change")}</th></tr>${S.map((m) => `<tr><td>${esc(m.ad)}</td><td>${esc(m.konu.ad)}</td><td class="n">${m._k.v}</td><td>${m._k.ctx.replace(/<[^>]+>/g, "")}</td></tr>`).join("")}</table>
          <h2>${T("Özet", "Summary")}</h2>${ozet.map(pw).join("")}<h2>${T("İlişki matrisi", "Correlation matrix")}</h2>${svgAl(mat)}<h2>${T("Anlamlılık tablosu", "Significance table")}</h2>${istatTablo(C2.slice().sort((x, y) => x.q - y.q))}<h2>${T("Grafikler", "Charts")}</h2><div class="iki">${PK.slice(1).map(([el], i) => `<div><h3>${esc(S[i].ad)}</h3>${svgAl(el)}</div>`).join("")}</div>`);
      };
    }
    P.pano.querySelector("#pBas").onclick = panoKur;
    let t; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(() => [...kutular, ...CK, ...PK].forEach(([el, g]) => el.offsetParent && ciz(el, g)), 150); });
    addEventListener("tk-tema", () => [...kutular, ...CK, ...PK].forEach(([el, g]) => el.offsetParent && ciz(el, g)));
    ac(["kars", "coklu", "tara", "pano"].includes(q.get("s")) ? q.get("s") : "kars");
    kars();
    if (q.get("s") === "coklu" || q.get("c")) cokluKur();
    if (q.get("m")) panoKur();
  }

  // ---------- ilişki matrisi (ısı haritası, ıraksak renk: mavi ters, turuncu aynı yön) ----------
  function matris(box, g, card) {
    const c = C(card), TP = tip(box), S = g.S, n = S.length, W = box.clientWidth - 20;
    const lab = Math.min(260, W * 0.36), hc = Math.max(18, Math.min(52, (W - lab - 10) / n)), U = 20, H = n * hc + 8 + U;
    box.style.height = H + 12 + "px";
    const renk = d3.scaleLinear().domain([-1, 0, 1]).range([SL()[1], c.grid, SL()[0]]).interpolate(d3.interpolateRgb);
    const bul = (a, b) => g.C2.find((s) => (s.a === a && s.b === b) || (s.a === b && s.b === a));
    const svg = d3.select(box).insert("svg", ".tk-tip").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", T("İlişki matrisi", "Correlation matrix"));
    const kes = Math.floor(lab / 6.4) - 3;
    S.forEach((a, i) => {
      svg.append("text").attr("x", lab + i * hc + hc / 2).attr("y", 13).attr("text-anchor", "middle").attr("font-size", 11).attr("font-weight", 600).attr("font-family", c.mono).attr("fill", c.muted).text(i + 1);
      svg.append("text").attr("x", lab - 8).attr("y", U + 4 + i * hc + hc / 2 + 4).attr("text-anchor", "end").attr("font-size", 11).attr("font-family", c.mono).attr("fill", c.ink).text(`${i + 1}. ` + (a.ad.length > kes ? a.ad.slice(0, kes - 1) + "…" : a.ad)).append("title").text(a.ad);
      S.forEach((b, j) => {
        const s = i === j ? null : bul(a, b), r = i === j ? 1 : s ? s.k.r : null;
        const x0 = lab + j * hc, y0 = U + 4 + i * hc;
        svg.append("rect").attr("x", x0 + 1).attr("y", y0 + 1).attr("width", hc - 2).attr("height", hc - 2).attr("rx", 6).attr("fill", r == null ? c.surf : i === j ? c.grid : renk(r)).attr("stroke", r == null ? c.grid : "none")
          .on("pointermove", (e) => { if (!s) return; const [mx, my] = d3.pointer(e, box); TP.show(mx, my, `<b>${esc(a.ad)}</b><br>${esc(b.ad)}<br>r = ${rYaz(s.k.r)} · p = ${pyaz(s.k.p)} · q = ${pyaz(s.q)}<br>${s.k.n} ${T("ortak dönem", "common periods")}`); }).on("pointerleave", TP.hide);
        if (s && hc >= 28) svg.append("text").attr("x", x0 + hc / 2).attr("y", y0 + hc / 2 + 4).attr("text-anchor", "middle").attr("font-size", 10.5).attr("font-weight", 600).attr("font-family", c.mono).attr("fill", Math.abs(r) > 0.6 ? "#fff" : c.ink).attr("pointer-events", "none").text(rYaz(r) + (s.q < 0.05 ? "*" : ""));
      });
    });
  }
  CIZ.matris = matris;

  window.TK = { kok: "./", konuSayfasi, anaSayfa, analizSayfasi, olusturSayfasi, sayi, donem, istat: { korelasyon, spearman, ibeta, degisim, yillik, sonraki, bh } };
})();
