// 3D basemap for the transit story. map.js still builds its drawing as SVG-like elements;
// here those elements are plain objects, and sync() turns them into MapLibre layers on an
// OpenStreetMap 3D basemap (OpenFreeMap tiles). So the chapter logic did not have to change.
window.GL = (D, C) => {
  const R = Math.PI / 180;
  const PJ = C.proj ? [C.proj[0], C.proj[1], C.proj[2], Math.cos(C.proj[1] * R)] : [27.95, 41.6, 1400, Math.cos(41.05 * R)];
  const ll = (x, y) => [x / (PJ[3] * PJ[2]) + PJ[0], PJ[1] - y / PJ[2]];
  const wrap = document.querySelector('.map'), svg = document.getElementById('svg');
  const div = document.createElement('div'); div.id = 'gl'; wrap.insertBefore(div, wrap.firstChild);
  svg.style.visibility = 'hidden'; svg.style.pointerEvents = 'none';
  const [bx0, by0, bx1, by1] = D.bbox, c0 = ll((bx0 + bx1) / 2, (by0 + by1) / 2);
  const map = new maplibregl.Map({ container: div, style: 'https://tiles.openfreemap.org/styles/liberty', center: c0, zoom: 10, pitch: 45, maxPitch: 70,
    cooperativeGestures: true, attributionControl: { compact: true },
    locale: { 'CooperativeGesturesHandler.WindowsHelpText': 'Yakınlaştırmak için Ctrl tuşuna basılı tutup kaydırın',
              'CooperativeGesturesHandler.MacHelpText': 'Yakınlaştırmak için ⌘ tuşuna basılı tutup kaydırın',
              'CooperativeGesturesHandler.MobileHelpText': 'Haritayı iki parmakla hareket ettirin' } });

  // ---- SVG-like objects ----
  const reg = [];
  function F(tag, a = {}, p) {
    const cls = new Set(String(a.class || '').split(' ').filter(Boolean));
    const e = { fake: 1, tag, a: { ...a }, style: {}, dataset: {}, kids: [], h: null, cls, _t: '',
      classList: { toggle(c, on) { (on === undefined ? !cls.has(c) : on) ? cls.add(c) : cls.delete(c); }, add(c) { cls.add(c); }, remove(c) { cls.delete(c); }, contains: c => cls.has(c) },
      setAttribute(k, v) { this.a[k] = v; if (k === 'class') { cls.clear(); String(v).split(' ').filter(Boolean).forEach(c => cls.add(c)); } },
      getAttribute(k) { return this.a[k]; },
      appendChild(c) { if (c.parent) c.parent.kids.splice(c.parent.kids.indexOf(c), 1); c.parent = this; this.kids.push(c); return c; },
      addEventListener(t, f) { if (t === 'click') { this.h = f; this.hid = reg.push(this) - 1; } },
      querySelectorAll(t) { return this.kids.filter(k => k.tag === t); } };
    Object.defineProperty(e, 'textContent', { get() { return e._t; }, set(v) { e.kids.forEach(k => k.parent = null); e.kids = []; e._t = v; } });
    if (p) p.appendChild(e);
    return e;
  }
  const ORDER = ['d', 'r', 'f', 'x', 'h', 'o', 'v', 'n', 't'], groups = {};
  const group = n => (groups[n] = F('g', { id: n }));

  // ---- geometry ----
  function parse(d) {  // M/L/Q/Z path -> list of rings/lines in lon/lat
    const out = []; let cur = null, last = null;
    for (const [, c, args] of d.matchAll(/([MLQZ])([^MLQZ]*)/g)) {
      const n = (args.match(/-?[\d.]+(?:e-?\d+)?/g) || []).map(Number);
      if (c === 'M') { cur = [ll(n[0], n[1])]; out.push(cur); last = n.slice(0, 2); for (let i = 2; i < n.length; i += 2) { cur.push(ll(n[i], n[i + 1])); last = [n[i], n[i + 1]]; } }
      else if (c === 'L') for (let i = 0; i < n.length; i += 2) { cur.push(ll(n[i], n[i + 1])); last = [n[i], n[i + 1]]; }
      else if (c === 'Q') { const [qx, qy, x, y] = n; for (let t = .1; t <= 1.001; t += .1) { const u = 1 - t; cur.push(ll(u * u * last[0] + 2 * u * t * qx + t * t * x, u * u * last[1] + 2 * u * t * qy + t * t * y)); } last = [x, y]; }
      else if (c === 'Z' && cur) cur.push(cur[0]);
    }
    return out.filter(l => l.length > 1);
  }
  const pcache = new Map(), P = d => { let v = pcache.get(d); if (!v) pcache.set(d, v = parse(d)); return v; };
  const num = v => v === undefined || v === '' ? undefined : parseFloat(v);

  // element -> feature (colours follow the old style.css rules)
  function feat(e, k, gop) {
    const c = e.cls, a = e.a, s = e.style, dim = c.has('dim') ? .1 : 1, hid = e.h ? e.hid : -1;
    if (e.tag === 'circle' || e.tag === 'rect') {
      let fill = a.fill, op = num(a['fill-opacity']) ?? 1, sc = a.stroke || '#fff', sw = 1, r = e.tag === 'rect' ? num(a.width) / 2 : num(a.r);
      if (c.has('halo')) { sc = c.has('sel') ? '#1d1d1f' : a.stroke; sw = c.has('sel') ? 2.5 : 1; }
      else if (c.has('sd')) { fill = c.has('nod') ? '#f4f2eb' : '#fff'; sc = c.has('nod') ? '#9aa1a8' : c.has('con') ? '#b5b0a5' : a.stroke; sw = c.has('con') ? 1 : 1.8; if (c.has('con')) op = 0; }
      else if (c.has('pier')) { fill = '#fff'; sc = '#0f766e'; sw = 1.5; }
      else if (c.has('bus-live')) { fill = c.has('y1') ? '#fde047' : '#f59e0b'; sc = '#111827'; sw = 1.5; }
      else if (c.has('xstop')) { fill = '#c2410c'; op = .45; sw = .5; }
      else if (c.has('xnode')) { sw = 1.5; }
      if (!(r > 0)) return null;
      return { type: 'Feature', properties: { k: 'c', fill: fill || '#888', op: op * dim * gop, sop: dim * gop, sc: sc || '#fff', sw, r: r / k, hid }, geometry: { type: 'Point', coordinates: ll(num(a.cx ?? (num(a.x) + num(a.width) / 2)), num(a.cy ?? (num(a.y) + num(a.height) / 2))) } };
    }
    if (e.tag === 'text') {
      const t = e._t; if (!t) return null;
      return { type: 'Feature', properties: { k: 't', t, sz: (parseFloat(s.fontSize) || 12 * k) / k, col: c.has('sea') ? '#0f766e' : c.has('lbl') ? '#1d1d1f' : '#2d3339', b: c.has('lbl') ? 1 : 0, mid: a['text-anchor'] === 'middle' ? 1 : 0 }, geometry: { type: 'Point', coordinates: ll(num(a.x), num(a.y)) } };
    }
    let col, w, op = 1, dash = 0;
    if (e.tag === 'line') { col = '#0d9488'; op = .75; w = parseFloat(s.strokeWidth) || 1;
      return { type: 'Feature', properties: { k: 'l', col, w, op: op * dim * gop, dash, hid }, geometry: { type: 'LineString', coordinates: [ll(num(a.x1), num(a.y1)), ll(num(a.x2), num(a.y2))] } }; }
    if (e.tag !== 'path') return null;
    if (c.has('dist')) { if (!s.fill) return null; return { type: 'Feature', properties: { k: 'p', col: s.fill, op: .8 * gop }, geometry: { type: 'Polygon', coordinates: P(a.d) } }; }
    if (c.has('rl')) { col = s.stroke || a.stroke || '#888'; w = parseFloat(s.strokeWidth) || 3.2; if (c.has('con')) { col = '#a7a39a'; w = 1.6; dash = 1; } if (c.has('hi')) w += 1.5; }
    else if (c.has('ferry')) { col = c.has('priv') ? '#3b9fc0' : c.has('car') ? '#0f766e' : '#0d9488'; op = c.has('priv') ? .3 : .45; w = 1.2; dash = c.has('priv') || c.has('car') ? 1 : 0; if (c.has('hi')) { op = 1; w = 3; dash = 0; } }
    else if (c.has('bus')) { col = s.stroke || (c.has('on') ? '#1d4ed8' : c.has('all') ? '#6b7280' : '#9c978d'); w = parseFloat(s.strokeWidth) || (c.has('on') ? 2.6 : c.has('all') ? .9 : .6); op = num(s.opacity) ?? (c.has('on') ? .9 : c.has('all') ? .7 : .45); }
    else if (c.has('xarc')) { col = '#7c3aed'; op = .55; w = parseFloat(s.strokeWidth) || 2; }
    else return null;
    return { type: 'Feature', properties: { k: 'l', col, w, op: op * dim * gop, dash, hid }, geometry: { type: 'MultiLineString', coordinates: P(a.d) } };
  }

  // ---- layers ----
  let ready = false, pending = false;
  map.on('load', () => {
    const set = (id, p, v) => { try { map.setPaintProperty(id, p, v); } catch (e) {} };
    map.getStyle().layers.forEach(l => {  // Apple-like palette: pale land, bright water, soft parks, light grey buildings
      if (l.type === 'background') set(l.id, 'background-color', '#f5f4f0');
      if (/water/.test(l.id) && l.type === 'fill') set(l.id, 'fill-color', '#7fcdf5');
      if (/park|grass|wood|forest|landcover|cemetery|pitch|garden/.test(l.id) && l.type === 'fill') { set(l.id, 'fill-color', '#c4e8b2'); set(l.id, 'fill-opacity', 1); }
      if (/landuse/.test(l.id) && l.type === 'fill' && !/park|grass/.test(l.id)) set(l.id, 'fill-opacity', .25);
      if (l.type === 'line' && /road|street|highway|tunnel|bridge/.test(l.id)) set(l.id, 'line-color', '#ffffff');
      if (l.type === 'fill-extrusion') { set(l.id, 'fill-extrusion-color', ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 0], 0, '#ececec', 60, '#dedede', 200, '#cfcfcf']); set(l.id, 'fill-extrusion-opacity', .92); }
      if (l.type === 'symbol' && /poi/.test(l.id)) map.setLayoutProperty(l.id, 'visibility', 'none');
      else if (l.type === 'symbol' && l.layout && l.layout['text-field']) map.setLayoutProperty(l.id, 'text-field', ['coalesce', ['get', 'name:tr'], ['get', 'name']]);
    });
    const bld = map.getStyle().layers.find(l => l.type === 'fill-extrusion')?.id;
    const E = { type: 'FeatureCollection', features: [] };
    ORDER.forEach(g => {
      map.addSource('g' + g, { type: 'geojson', data: E });
      const f = k => ['==', ['get', 'k'], k], under = ['d', 'r', 'f'].includes(g) ? bld : undefined;
      map.addLayer({ id: g + 'p', type: 'fill', source: 'g' + g, filter: f('p'), paint: { 'fill-color': ['get', 'col'], 'fill-opacity': ['get', 'op'] } }, under);
      map.addLayer({ id: g + 'l', type: 'line', source: 'g' + g, filter: ['all', f('l'), ['==', ['get', 'dash'], 0]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': ['get', 'col'], 'line-width': ['get', 'w'], 'line-opacity': ['get', 'op'] } }, under);
      map.addLayer({ id: g + 'ld', type: 'line', source: 'g' + g, filter: ['all', f('l'), ['==', ['get', 'dash'], 1]], paint: { 'line-color': ['get', 'col'], 'line-width': ['get', 'w'], 'line-opacity': ['get', 'op'], 'line-dasharray': [2, 2] } }, under);
      map.addLayer({ id: g + 'c', type: 'circle', source: 'g' + g, filter: f('c'), paint: { 'circle-radius': ['get', 'r'], 'circle-color': ['get', 'fill'], 'circle-opacity': ['get', 'op'],
        'circle-stroke-color': ['get', 'sc'], 'circle-stroke-width': ['get', 'sw'], 'circle-stroke-opacity': ['get', 'sop'], 'circle-pitch-alignment': 'map' } });
      map.addLayer({ id: g + 't', type: 'symbol', source: 'g' + g, filter: f('t'), layout: { 'text-field': ['get', 't'], 'text-size': ['get', 'sz'], 'text-font': ['case', ['==', ['get', 'b'], 1], ['literal', ['Noto Sans Bold']], ['literal', ['Noto Sans Regular']]],
        'text-anchor': ['case', ['==', ['get', 'mid'], 1], 'center', 'bottom-left'], 'symbol-sort-key': ['-', 0, ['get', 'sz']], 'text-padding': 1 },
        paint: { 'text-color': ['get', 'col'], 'text-halo-color': '#fff', 'text-halo-width': 1.6 } });
    });
    const LM = (window.LANDMARKS || {})[C.id ?? ''];
    if (LM) {
      // landmarks are drawn larger than life when zoomed out, so they stand out in the city view (Apple Maps style)
      const lmS = () => Math.min(7, Math.max(1, 2 ** (16.5 - map.getZoom()))); // footprint stops at 4.2x so Ayasofya and Sultanahmet don't merge; height keeps growing
      const scaled = S => ({ type: 'FeatureCollection', features: LM.features.map(f => { const a = f.properties.anc; if (!a) return f;
        return { ...f, properties: { ...f.properties, b: f.properties.b * S, t: f.properties.t * S }, geometry: { type: 'Polygon', coordinates: f.geometry.coordinates.map(R => R.map(([x, y]) => [a[0] + (x - a[0]) * Math.min(S, 4.2), a[1] + (y - a[1]) * Math.min(S, 4.2)])) } }; }) });
      let curS = lmS(); map.addSource('lm', { type: 'geojson', data: scaled(curS) });
      map.on('zoomend', () => { const S = lmS(); if (Math.abs(S - curS) / curS > .08) { curS = S; map.getSource('lm').setData(scaled(S)); gone.clear(); if (bl) map.setFilter(bl.id, f0 || null); } });
      // ponytail: OSM building ids under each landmark, rescanned when the map goes idle; fine for a handful of landmarks
      const bl = map.getStyle().layers.find(l => l.type === 'fill-extrusion'), f0 = bl && bl.filter, gone = new Set();
      if (bl) map.on('idle', () => { const n = gone.size;
        map.querySourceFeatures(bl.source, { sourceLayer: bl['source-layer'] }).forEach(f => { if (f.id == null || gone.has(f.id)) return;
          const c = f.geometry.coordinates.flat(Infinity); let x = 0, y = 0; for (let i = 0; i < c.length; i += 2) { x += c[i]; y += c[i + 1]; } x /= c.length / 2; y /= c.length / 2;
          const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [];
          const inside = (px, py) => polys.some(pg => { let k = false; const R = pg[0]; for (let i = 0, j = R.length - 1; i < R.length; j = i++) if ((R[i][1] > py) !== (R[j][1] > py) && px < (R[j][0] - R[i][0]) * (py - R[i][1]) / (R[j][1] - R[i][1]) + R[i][0]) k = !k; return k; });
          if (LM.hide.some(([lo, la, r]) => Math.hypot((x - lo) * 111320 * Math.cos(la * Math.PI / 180), (y - la) * 111320) < r * Math.min(curS, 4.2) || inside(lo, la))) gone.add(f.id); });
        if (gone.size > n) map.setFilter(bl.id, ['all', f0 || true, ['!', ['in', ['id'], ['literal', [...gone]]]]]); });
      map.addLayer({ id: 'lm', type: 'fill-extrusion', source: 'lm', minzoom: 10, paint: { 'fill-extrusion-color': ['get', 'col'], 'fill-extrusion-base': ['get', 'b'], 'fill-extrusion-height': ['get', 't'], 'fill-extrusion-opacity': 1, 'fill-extrusion-vertical-gradient': true } }, 'xp'); }
    ready = true; if (pending) sync();
  });
  const clickable = () => ORDER.flatMap(g => [g + 'c', g + 'l', g + 'ld']).filter(id => map.getLayer(id));
  let swallow = false;
  map.on('click', e => {
    const f = map.queryRenderedFeatures([[e.point.x - 4, e.point.y - 4], [e.point.x + 4, e.point.y + 4]], { layers: clickable() }).find(f => f.properties.hid >= 0);
    if (f) reg[f.properties.hid].h({ stopPropagation() {} }); else if (GL.onEmpty) GL.onEmpty();
  });
  map.on('mousemove', e => { const n = map.queryRenderedFeatures(e.point, { layers: clickable() }).some(f => f.properties.hid >= 0); map.getCanvas().style.cursor = n ? 'pointer' : ''; });

  // SVG units per screen pixel at the current zoom (map.js sizes everything in these units)
  const px = () => { const z = map.getZoom(), lat = map.getCenter().lat; return 40075016.686 * Math.cos(lat * R) / (512 * 2 ** z) / (111320 / PJ[2]); };
  function sync() {
    if (!ready) { pending = true; return; }
    const k = px();
    ORDER.forEach(g => { const G = groups[g]; if (!G) return; const gop = G.style.opacity === undefined || G.style.opacity === '' ? 1 : +G.style.opacity;
      const fs = []; G.kids.forEach(e => { const f = feat(e, k, gop); if (f) fs.push(f); });
      map.getSource('g' + g).setData({ type: 'FeatureCollection', features: fs }); });
  }
  // fit a rectangle of map units into the part of the screen the text card leaves free
  function frame([x, y, w, h], fast) {
    const W0 = div.clientWidth, H0 = div.clientHeight, mob = window.innerWidth <= 900, lg = document.getElementById('legend');
    const t = mob && lg && lg.offsetParent ? lg.offsetTop + lg.offsetHeight + 8 : 40;
    const pad = mob ? { top: t, bottom: H0 * .42, left: 10, right: 10 } : { top: 50, bottom: 50, left: Math.min(430, W0 * .45), right: 70 };
    if (W0 - pad.left - pad.right < 50 || H0 - pad.top - pad.bottom < 50) return;
    map.fitBounds([ll(x, y + h), ll(x + w, y)], { padding: pad, pitch: map.getPitch(), bearing: map.getBearing(), duration: fast ? 0 : 1400, essential: true });
  }
  const GL = { F, group, sync, frame, px, map, ll, onEmpty: null };
  return GL;
};
