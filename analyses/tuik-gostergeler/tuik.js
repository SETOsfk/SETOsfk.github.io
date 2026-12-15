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
  const kisa = (v) => { const a = Math.abs(v); return a >= 1e9 ? nf(1).format(v / 1e9) + " mr" : a >= 1e6 ? nf(1).format(v / 1e6) + " mn" : a >= 1e4 ? nf(0).format(v / 1e3) + " bin" : nf(a < 10 && v % 1 ? 1 : 0).format(v); };

  // konu rengi + 6 uyumlu ton (çok serili grafikler için)
  function palet(el) {
    const k = css("--k", el), ink = css("--ink-2"), m = css("--muted");
    return [k, ink, "#c08a2b", "#4f7f8f", "#9b5e8a", m, "#6c8a3a", "#a8643a"];
  }
  function C(el) { return { ink: css("--ink-2"), muted: css("--muted"), grid: css("--grid"), line: css("--line"), k: css("--k", el), surf: css("--surface"), mono: css("--f-mono") }; }

  function tip(box) {
    let t = box.querySelector(".tk-tip");
    if (!t) { t = document.createElement("div"); t.className = "tk-tip"; box.append(t); }
    return {
      show(x, y, html) { t.innerHTML = html; t.style.display = "block"; t.style.left = x + "px"; t.style.top = y + "px"; },
      hide() { t.style.display = "none"; },
    };
  }

  // ---------- çizgi ----------
  function cizgi(box, g, card) {
    const W = box.clientWidth, H = Math.max(230, Math.min(320, W * 0.52)), M = { t: 12, r: 96, b: 26, l: 46 };
    const c = C(card), pal = palet(card), T = tip(box);
    const S = g.veri.seriler.map((s, i) => ({ ad: s.ad, renk: pal[i % pal.length], d: s.noktalar.map(([p, v]) => ({ ...donem(p), p, v })) }));
    const all = S.flatMap((s) => s.d);
    const x = d3.scaleTime().domain(d3.extent(all, (d) => d.t)).range([M.l, W - M.r]);
    const lo = d3.min(all, (d) => d.v), hi = d3.max(all, (d) => d.v);
    const sifir = g.sifirdan !== false && lo >= 0 && (hi - lo) / hi > 0.35;
    const y = d3.scaleLinear().domain([sifir ? 0 : lo, hi]).nice(5).range([H - M.b, M.t]);
    const svg = d3.select(box).insert("svg", ".tk-tip").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", g.baslik);
    svg.append("g").selectAll("line").data(y.ticks(5)).join("line").attr("x1", M.l).attr("x2", W - M.r).attr("y1", y).attr("y2", y).attr("stroke", c.grid);
    svg.append("g").selectAll("text").data(y.ticks(5)).join("text").attr("x", M.l - 6).attr("y", (d) => y(d) + 3.5).attr("text-anchor", "end").attr("fill", c.muted).attr("font-family", c.mono).attr("font-size", 10).text(kisa);
    const yt = x.ticks(Math.max(2, Math.floor((W - M.l - M.r) / 70)));
    svg.append("g").selectAll("text").data(yt).join("text").attr("x", x).attr("y", H - 7).attr("text-anchor", "middle").attr("fill", c.muted).attr("font-family", c.mono).attr("font-size", 10).text((d) => (S[0].d.length > 40 || yt.length > 1 && yt[1] - yt[0] > 2e10 ? d.getFullYear() : d3.timeFormat("%m/%y")(d)));
    if (lo < 0) svg.append("line").attr("x1", M.l).attr("x2", W - M.r).attr("y1", y(0)).attr("y2", y(0)).attr("stroke", c.ink);
    if (g.esik != null) {
      svg.append("line").attr("x1", M.l).attr("x2", W - M.r).attr("y1", y(g.esik)).attr("y2", y(g.esik)).attr("stroke", c.ink).attr("stroke-dasharray", "4 4");
      svg.append("text").attr("x", M.l + 4).attr("y", y(g.esik) - 4).attr("fill", c.ink).attr("font-family", c.mono).attr("font-size", 10).text(g.esik_adi || "");
    }
    const line = d3.line().defined((d) => d.v != null).x((d) => x(d.t)).y((d) => y(d.v));
    if (S.length === 1) svg.append("path").datum(S[0].d).attr("fill", c.k).attr("opacity", 0.07).attr("d", d3.area().x((d) => x(d.t)).y0(y(y.domain()[0])).y1((d) => y(d.v)));
    S.forEach((s, i) => svg.append("path").datum(s.d).attr("fill", "none").attr("stroke", s.renk).attr("stroke-width", i === 0 ? 2.2 : 1.6).attr("d", line));
    // seri sonlarında doğrudan etiket (çakışmayı it)
    const ends = S.map((s) => ({ s, y: y(s.d[s.d.length - 1].v), last: s.d[s.d.length - 1] })).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
    ends.forEach((e) => {
      svg.append("circle").attr("cx", x(e.last.t)).attr("cy", y(e.last.v)).attr("r", 3.5).attr("fill", e.s.renk);
      const lab = svg.append("text").attr("x", x(e.last.t) + 7).attr("y", e.y + 3.5).attr("font-family", c.mono).attr("font-size", 10.5).attr("fill", e.s.renk);
      lab.append("tspan").attr("font-weight", 600).text(kisa(e.last.v));
      if (S.length > 1) lab.append("tspan").attr("fill", c.muted).text(" " + (e.s.ad.length > 12 ? e.s.ad.slice(0, 11) + "…" : e.s.ad));
    });
    const dot = svg.append("g").style("display", "none");
    const vl = dot.append("line").attr("y1", M.t).attr("y2", H - M.b).attr("stroke", c.muted).attr("stroke-dasharray", "2 3");
    const tarih = all.map((d) => +d.t).filter((v, i, a) => a.indexOf(v) === i).sort((a, b) => a - b);
    svg.append("rect").attr("x", M.l).attr("y", M.t).attr("width", W - M.l - M.r).attr("height", H - M.t - M.b).attr("fill", "transparent")
      .on("pointermove", (e) => {
        const t0 = x.invert(d3.pointer(e)[0]), t = tarih[d3.bisector((d) => d).center(tarih, +t0)];
        const satir = S.map((s) => [s, s.d.find((d) => +d.t === t)]).filter((z) => z[1]);
        if (!satir.length) return;
        dot.style("display", null); vl.attr("x1", x(t)).attr("x2", x(t));
        const r = box.getBoundingClientRect(), k = r.width / W;
        T.show(x(t) * k, d3.min(satir, (z) => y(z[1].v)) * k, `<b>${satir[0][1].s}</b><br>` + satir.map(([s, d]) => `${S.length > 1 ? esc(s.ad) + ": " : ""}${sayi(d.v, g.birim)}`).join("<br>"));
      }).on("pointerleave", () => { dot.style("display", "none"); T.hide(); });
    if (S.length > 1) {
      const lg = document.createElement("div"); lg.className = "tk-legend";
      lg.innerHTML = S.map((s) => `<span style="--c:${s.renk}"><i></i>${esc(s.ad)}</span>`).join("");
      box.append(lg);
    }
  }

  // ---------- çubuk ----------
  function cubuk(box, g, card) {
    const K = g.veri.kategoriler, W = box.clientWidth, bh = 22, gap = 7;
    const lw = Math.min(200, Math.max(110, W * 0.36)), M = { t: 4, r: 74, l: lw };
    const H = M.t + K.length * (bh + gap);
    const c = C(card), T = tip(box);
    const x = d3.scaleLinear().domain([Math.min(0, d3.min(K, (d) => d[1])), d3.max(K, (d) => d[1])]).range([M.l, W - M.r]);
    const svg = d3.select(box).insert("svg", ".tk-tip").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", g.baslik);
    const r = svg.selectAll("g").data(K).join("g").attr("transform", (d, i) => `translate(0,${M.t + i * (bh + gap)})`);
    r.append("text").attr("x", M.l - 8).attr("y", bh / 2 + 4).attr("text-anchor", "end").attr("font-size", 12).attr("fill", c.ink)
      .text((d) => (d[0].length > lw / 6.3 ? d[0].slice(0, Math.floor(lw / 6.3) - 1) + "…" : d[0])).append("title").text((d) => d[0]);
    r.append("rect").attr("x", (d) => x(Math.min(0, d[1]))).attr("width", (d) => Math.max(1, Math.abs(x(d[1]) - x(0)))).attr("height", bh).attr("fill", (d, i) => (i === 0 ? c.k : c.k)).attr("opacity", (d, i) => (i === 0 ? 1 : 0.55));
    r.append("text").attr("x", (d) => x(Math.max(0, d[1])) + 6).attr("y", bh / 2 + 4).attr("font-family", c.mono).attr("font-size", 11).attr("fill", c.ink).text((d) => sayi(d[1], g.birim));
    r.on("pointermove", (e, d) => { const b = box.getBoundingClientRect(), [mx, my] = d3.pointer(e, box); T.show(mx, my, `<b>${esc(d[0])}</b><br>${sayi(d[1], g.birim)} · ${donem(g.veri.donem).s}`); }).on("pointerleave", T.hide);
  }

  // ---------- harita ----------
  const norm = (s) => s.toLocaleLowerCase("tr").replace(/[^a-zçğıöşü]/g, "").replace("afyonkarahisar", "afyon").replace("afyon", "afyonkarahisar").replace("kahramanmaras", "kahramanmaraş");
  let GEO;
  async function harita(box, g, card) {
    GEO = GEO || (await fetch(TK.kok + "il.json").then((r) => r.json()));
    const W = box.clientWidth, H = W * 0.47, c = C(card), T = tip(box);
    const deg = new Map(g.veri.iller.map(([kod, ad, v]) => [norm(ad), { ad, v }]));
    const vals = g.veri.iller.map((d) => d[2]);
    const col = d3.scaleQuantile().domain(vals).range(d3.quantize(d3.interpolateRgb(css("--surface-2"), c.k), 6).slice(1));
    const pr = d3.geoMercator().fitSize([W, H], GEO), path = d3.geoPath(pr);
    const svg = d3.select(box).insert("svg", ".tk-tip").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", g.baslik);
    svg.append("g").selectAll("path").data(GEO.features).join("path").attr("d", path).attr("stroke", c.surf).attr("stroke-width", 0.7)
      .attr("fill", (f) => { const d = deg.get(norm(f.properties.ad)); return d ? col(d.v) : c.grid; })
      .on("pointermove", (e, f) => { const d = deg.get(norm(f.properties.ad)), [mx, my] = d3.pointer(e, box); d3.select(e.currentTarget).attr("stroke", c.ink).raise(); T.show(mx, my, `<b>${esc(f.properties.ad)}</b><br>${d ? sayi(d.v, g.birim) : "veri yok"}`); })
      .on("pointerleave", (e) => { d3.select(e.currentTarget).attr("stroke", c.surf); T.hide(); });
    // lejant: 5 dilim
    const q = [d3.min(vals), ...col.quantiles(), d3.max(vals)];
    const lg = document.createElement("div"); lg.className = "tk-legend";
    lg.innerHTML = col.range().map((r, i) => `<span style="--c:${r}"><i style="height:10px;width:18px"></i>${kisa(q[i])}–${kisa(q[i + 1])}</span>`).join("");
    box.append(lg);
  }

  // ---------- piramit ----------
  function piramit(box, g, card) {
    const v = g.veri, W = box.clientWidth, n = v.yaslar.length, bh = Math.max(9, Math.min(16, 300 / n)), H = n * (bh + 2) + 26;
    const c = C(card), T = tip(box), mid = W / 2, lab = 44;
    const tot = d3.sum(v.erkek) + d3.sum(v.kadin), mx = d3.max([...v.erkek, ...v.kadin]);
    const x = d3.scaleLinear().domain([0, mx]).range([0, mid - lab / 2 - 8]);
    const svg = d3.select(box).insert("svg", ".tk-tip").attr("viewBox", `0 0 ${W} ${H}`).attr("role", "img").attr("aria-label", g.baslik);
    v.yaslar.forEach((y, i) => {
      const yy = H - 22 - (i + 1) * (bh + 2), e = v.erkek[i], k = v.kadin[i];
      svg.append("rect").attr("x", mid - lab / 2 - x(e)).attr("y", yy).attr("width", x(e)).attr("height", bh).attr("fill", c.ink).attr("opacity", 0.75);
      svg.append("rect").attr("x", mid + lab / 2).attr("y", yy).attr("width", x(k)).attr("height", bh).attr("fill", c.k);
      svg.append("text").attr("x", mid).attr("y", yy + bh / 2 + 3.5).attr("text-anchor", "middle").attr("font-family", c.mono).attr("font-size", 9.5).attr("fill", c.muted).text(y);
      svg.append("rect").attr("x", 0).attr("y", yy).attr("width", W).attr("height", bh + 2).attr("fill", "transparent")
        .on("pointermove", (ev) => { const [a, b] = d3.pointer(ev, box); T.show(a, b, `<b>${esc(y)} yaş</b><br>Erkek: ${sayi(e)}<br>Kadın: ${sayi(k)}<br>Nüfusun %${nf(1).format(((e + k) / tot) * 100)}'i`); })
        .on("pointerleave", T.hide);
    });
    svg.append("text").attr("x", mid - lab / 2 - 4).attr("y", H - 6).attr("text-anchor", "end").attr("font-family", c.mono).attr("font-size", 11).attr("fill", c.ink).text("◀ Erkek");
    svg.append("text").attr("x", mid + lab / 2 + 4).attr("y", H - 6).attr("font-family", c.mono).attr("font-size", 11).attr("fill", c.k).text("Kadın ▶");
  }

  const CIZ = { cizgi, cubuk, harita, piramit };

  // son değer ve kısa bağlam (kart başındaki büyük sayı)
  function buyuk(g) {
    const v = g.veri;
    if (g.tur === "cizgi") {
      const s = v.seriler.find((z) => z.ad === g.vurgu) || v.seriler[0], [p, x] = s.noktalar[s.noktalar.length - 1];
      return { v: sayi(x, g.birim), d: `${v.seriler.length > 1 ? s.ad + " · " : ""}${donem(p).s}` };
    }
    if (g.tur === "cubuk") return { v: sayi(v.kategoriler[0][1], g.birim), d: `${v.kategoriler[0][0]} · ${donem(v.donem).s}` };
    if (g.tur === "harita") return { v: sayi(v.iller[0][2], g.birim), d: `En yüksek: ${v.iller[0][1]} · ${donem(v.donem).s}` };
    if (g.tur === "piramit") return { v: sayi(d3.sum(v.erkek) + d3.sum(v.kadin)), d: `Toplam nüfus · ${donem(v.donem).s}` };
  }

  function tabloHTML(g) {
    const v = g.veri;
    let bas, sat;
    if (g.tur === "cizgi") { bas = ["Dönem", ...v.seriler.map((s) => s.ad)]; const ps = [...new Set(v.seriler.flatMap((s) => s.noktalar.map((n) => n[0])))].sort().reverse(); sat = ps.map((p) => [donem(p).s, ...v.seriler.map((s) => { const n = s.noktalar.find((z) => z[0] === p); return n ? sayi(n[1], g.birim) : "–"; })]); }
    else if (g.tur === "cubuk") { bas = ["", "Değer"]; sat = v.kategoriler.map(([k, x]) => [k, sayi(x, g.birim)]); }
    else if (g.tur === "harita") { bas = ["İl", "Değer"]; sat = v.iller.map(([, a, x]) => [a, sayi(x, g.birim)]); }
    else { bas = ["Yaş", "Erkek", "Kadın"]; sat = v.yaslar.map((y, i) => [y, sayi(v.erkek[i]), sayi(v.kadin[i])]).reverse(); }
    return `<div class="tbl"><table><thead><tr>${bas.map((b) => `<th>${esc(b)}</th>`).join("")}</tr></thead><tbody>${sat.map((r) => `<tr>${r.map((x, i) => `<td${i ? ' class="n"' : ""}>${esc(x)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  }

  // grafiği başlık ve kaynakla birlikte PNG yap
  function png(card, g) {
    const src = card.querySelector(".tk-chart svg"), [, , W, H] = src.getAttribute("viewBox").split(" ").map(Number);
    const pad = 64, NS = "http://www.w3.org/2000/svg", out = document.createElementNS(NS, "svg");
    out.setAttribute("xmlns", NS); out.setAttribute("width", W + 40); out.setAttribute("height", H + pad + 46);
    out.innerHTML = `<rect width="100%" height="100%" fill="${css("--surface")}"/><rect width="100%" height="5" fill="${css("--k", card)}"/>` +
      `<text x="20" y="36" font-family="Georgia,serif" font-size="19" font-weight="600" fill="${css("--ink")}">${esc(g.baslik)}</text>` +
      `<g transform="translate(20,${pad - 8})">${src.innerHTML}</g>` +
      `<text x="20" y="${H + pad + 26}" font-family="monospace" font-size="11" fill="${css("--muted")}">Kaynak: TÜİK, ${esc(g.kaynak)} (${g.akis}) · setosfk.github.io/analyses/tuik-gostergeler</text>`;
    const img = new Image();
    img.onload = () => { const s = 2, cv = document.createElement("canvas"); cv.width = (W + 40) * s; cv.height = (H + pad + 46) * s; const x = cv.getContext("2d"); x.scale(s, s); x.drawImage(img, 0, 0); const a = document.createElement("a"); a.download = `tuik-${g.id}.png`; a.href = cv.toDataURL("image/png"); a.click(); };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(out));
  }

  function kart(g, i, konu) {
    const el = document.createElement("article");
    el.className = "tk-card" + (g.tur === "harita" || g.tur === "piramit" || g.genis ? " genis" : "");
    el.id = g.id;
    const b = buyuk(g), dosya = `${TK.kok}veri/${konu}/${g.id}`;
    el.innerHTML = `<div class="no">${String(i + 1).padStart(2, "0")} · ${{ cizgi: "Zaman içinde", cubuk: "Karşılaştırma", harita: "İllere göre", piramit: "Yaş ve cinsiyet" }[g.tur]}</div>
      <h3>${esc(g.baslik)}</h3><p class="alt">${esc(g.alt || "")}</p>
      <div class="tk-big"><b>${b.v}</b><span>${esc(b.d)}</span></div>
      ${g.ozet ? `<p class="ozet">${g.ozet}</p>` : ""}
      <div class="tk-chart"></div>
      <details><summary>Tabloyu göster</summary>${tabloHTML(g)}</details>
      <div class="tk-src">Kaynak: TÜİK, ${esc(g.kaynak)} (<code>${g.akis}</code>). Bu veriyi indirebilirsin.
        <div class="tk-dl"><a href="${dosya}.csv" download>CSV</a><a href="${dosya}.xlsx" download>Excel</a><button type="button">Grafik (PNG)</button><a href="#${g.id}" title="Bu grafiğin bağlantısı">#</a></div></div>`;
    el.querySelector("button").onclick = () => png(el, g);
    return el;
  }

  function ciz(el, g) {
    const box = el.querySelector(".tk-chart");
    box.querySelectorAll("svg,.tk-legend").forEach((n) => n.remove());
    CIZ[g.tur](box, g, el);
  }

  function nav(konular, aktif) {
    const n = document.querySelector(".tk-nav .in");
    if (!n) return;
    n.innerHTML = `<a href="${TK.kok}" ${aktif ? "" : 'aria-current="page"'} style="--c:var(--ink)"><i></i>Genel bakış</a>` +
      konular.map((k) => `<a href="${TK.kok}${k.id}/" style="--c:${k.renk}" ${k.id === aktif ? 'aria-current="page"' : ""}><i></i>${esc(k.ad)}</a>`).join("");
    n.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: "center", block: "nearest" });
  }

  function saat(iso) { return new Date(iso.replace("Z", ":00Z")).toLocaleString("tr-TR", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Istanbul" }); }

  // ---------- sayfalar ----------
  async function konuSayfasi(id) {
    const [K, O] = await Promise.all([fetch(`${TK.kok}veri/${id}.json`, { cache: "no-cache" }).then((r) => r.json()), fetch(`${TK.kok}veri/ozet.json`, { cache: "no-cache" }).then((r) => r.json())]);
    nav(O.konular, id);
    const sira = O.konular.findIndex((k) => k.id === id);
    document.getElementById("tk-sira").textContent = `Konu ${sira + 1} / ${O.konular.length}`;
    document.getElementById("tk-guncel").textContent = "Son veri değişikliği: " + saat(K.guncellendi);
    document.getElementById("tk-say").textContent = `${K.grafikler.length} grafik · ${K.tum_setler.length} veri seti`;
    document.getElementById("tk-kisaca").innerHTML = K.kisaca.map((s) => `<li><span>${s}</span></li>`).join("");
    const grid = document.getElementById("tk-grid"); grid.innerHTML = "";
    const kartlar = K.grafikler.map((g, i) => { const el = kart(g, i, id); grid.append(el); return [el, g]; });
    const hepsi = () => kartlar.forEach(([el, g]) => ciz(el, g));
    hepsi();
    let t; addEventListener("resize", () => { clearTimeout(t); t = setTimeout(hepsi, 150); }); PD.on("theme", hepsi);
    const var_ = new Set(K.grafikler.map((g) => g.akis));
    document.getElementById("tk-setler").innerHTML = K.tum_setler.map((s) => `<li class="${var_.has(s.id) ? "var" : ""}">${esc(s.ad)}<code>${s.id}</code></li>`).join("");
    if (location.hash) document.querySelector(location.hash)?.scrollIntoView();
  }

  function spark(g, renk) {
    if (!g || g.tur !== "cizgi") return "";
    const d = (g.veri.seriler.find((z) => z.ad === g.vurgu) || g.veri.seriler[0]).noktalar.slice(-40), W = 130, H = 32;
    const x = d3.scaleLinear().domain([0, d.length - 1]).range([2, W - 4]), y = d3.scaleLinear().domain(d3.extent(d, (p) => p[1])).range([H - 3, 3]);
    const p = d3.line().x((_, i) => x(i)).y((q) => y(q[1]))(d);
    return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><path d="${p}" fill="none" stroke="${renk}" stroke-width="1.6"/><circle cx="${x(d.length - 1)}" cy="${y(d[d.length - 1][1])}" r="2.6" fill="${renk}"/></svg>`;
  }

  async function anaSayfa() {
    const O = await fetch(`${TK.kok}veri/ozet.json`, { cache: "no-cache" }).then((r) => r.json());
    nav(O.konular, null);
    document.getElementById("tk-guncel").textContent = "Son veri değişikliği: " + saat(O.guncellendi);
    document.getElementById("tk-say").textContent = `${O.konular.length} konu · ${O.konular.reduce((a, k) => a + k.grafik_sayisi, 0)} grafik · ${O.konular.reduce((a, k) => a + k.set_sayisi, 0)} veri seti`;
    document.getElementById("tk-defter").innerHTML = O.konular.filter((k) => k.vitrin).map((k) => {
      const b = buyuk(k.vitrin);
      return `<tr style="--c:${k.renk}" onclick="location.href='${k.id}/'"><td class="k"><i></i><a href="${k.id}/">${esc(k.ad)}</a></td><td class="v">${b.v}</td><td class="s">${spark(k.vitrin, k.renk)}</td><td class="t">${k.kisaca[0] || esc(k.vitrin.baslik)}</td></tr>`;
    }).join("");
    document.getElementById("tk-tiles").innerHTML = O.konular.map((k) => `<a class="tk-tile" href="${k.id}/" style="--c:${k.renk}"><h2>${esc(k.ad)}</h2><p>${esc(k.giris)}</p><div class="say"><span><b>${k.grafik_sayisi}</b> grafik</span><span>${k.set_sayisi} veri seti →</span></div></a>`).join("");
  }

  window.TK = { kok: "./", konuSayfasi, anaSayfa, sayi, donem };
})();
