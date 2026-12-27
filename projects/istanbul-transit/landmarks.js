// Landmarks built from simple solids (cylinders, cones, stepped domes, boxes) as MapLibre
// fill-extrusions. No outside models: sizes come from published dimensions, positions from OpenStreetMap.
window.LANDMARKS = (() => {
  const M = 111320, L = {}; let out, mask, anc = null; // anc: point a landmark is scaled around (bridges keep real size)
  const city = id => { L[id] = { type: 'FeatureCollection', features: out = [], hide: mask = [] }; };
  const off = (lat, lon, dx, dy) => [lon + dx / (M * Math.cos(lat * Math.PI / 180)), lat + dy / M];
  const rot = (dx, dy, a) => { const r = a * Math.PI / 180; return [dx * Math.cos(r) - dy * Math.sin(r), dx * Math.sin(r) + dy * Math.cos(r)]; };
  const add = (ring, b, t, col, name) => out.push({ type: 'Feature', properties: { b, t, col, name, anc }, geometry: { type: 'Polygon', coordinates: [[...ring, ring[0]]] } });
  const circle = (lat, lon, r, n = 28) => Array.from({ length: n }, (_, i) => off(lat, lon, r * Math.cos(2 * Math.PI * i / n), r * Math.sin(2 * Math.PI * i / n)));
  const rect = (lat, lon, w, d, a = 0, cx = 0, cy = 0) => [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([x, y]) => off(lat, lon, ...rot(x + cx, y + cy, a)));
  const at = (lat, lon, a, x, y) => { const [dx, dy] = rot(x, y, a); return off(lat, lon, dx, dy).reverse(); }; // [lat, lon] of a point in the building's own axes
  const cyl = (lat, lon, r, b, t, col, nm) => add(circle(lat, lon, r), b, t, col, nm);
  const cone = (lat, lon, r, b, t, col, nm, k = 7) => { for (let i = 0; i < k; i++) add(circle(lat, lon, r * (1 - i / k)), b + (t - b) * i / k, b + (t - b) * (i + 1) / k, col, nm); };
  const dome = (lat, lon, r, b, col, nm, k = 8) => { for (let i = 0; i < k; i++) { const a0 = Math.PI / 2 * i / k, a1 = Math.PI / 2 * (i + 1) / k; add(circle(lat, lon, Math.max(r * Math.cos(a0), .6)), b + r * Math.sin(a0), b + r * Math.sin(a1), col, nm); } };
  const minaret = (lat, lon, h, nm) => { cyl(lat, lon, 2, 0, h, '#f7f5f0', nm); cyl(lat, lon, 2.8, h * .62, h * .64, '#f7f5f0', nm); cyl(lat, lon, 2.8, h * .8, h * .82, '#f7f5f0', nm); cone(lat, lon, 2, h, h + 9, '#c9ced6', nm, 5); };
  const STONE = '#eadfc8', LEAD = '#8e99a8', WHITE = '#f8f7f3';
  const hide = (lat, lon, r) => { if (!mask.length || !anc) anc = [lon, lat]; mask.push([lon, lat, r]); }; // basemap buildings whose centre falls inside are hidden

  city(''); // İstanbul
  anc = null; { const [la, lo] = [41.025630, 28.974160], n = 'Galata Kulesi'; // 62.6 m (OSM), conical roof
    hide(la, lo, 14);
    cyl(la, lo, 8.4, 0, 50, STONE, n); cyl(la, lo, 9.6, 47, 49, STONE, n); cyl(la, lo, 8, 49, 56, WHITE, n); cone(la, lo, 8.4, 56, 66, '#9aa4b0', n, 8); }
  anc = null; { const [la, lo] = [41.021120, 29.004080], n = 'Kız Kulesi';
    hide(la, lo, 30);
    add(rect(la, lo, 46, 24, 20), 0, 2.5, '#e8e2d6', n); add(rect(la, lo, 14, 11, 20, -6, 0), 2.5, 12, WHITE, n);
    cyl(la, lo, 3.6, 2.5, 20, WHITE, n); cyl(la, lo, 4.2, 18, 19, WHITE, n); cone(la, lo, 3.8, 20, 27, '#9aa4b0', n, 6); }
  anc = null; { const [la, lo, a] = [41.008530, 28.980050, -33], n = 'Ayasofya'; // main dome ~56 m, 4 minarets
    hide(la, lo, 66);
    add(rect(la, lo, 78, 72, a), 0, 24, STONE, n); add(rect(la, lo, 40, 40, a), 24, 31, STONE, n);
    cyl(...at(la, lo, a, 0, 0), 16.5, 31, 40, STONE, n); dome(...at(la, lo, a, 0, 0), 16, 40, LEAD, n);
    [-21, 21].forEach(x => dome(...at(la, lo, a, x, 0), 13, 27, LEAD, n, 6));
    [[-41, -38], [41, -38], [-41, 38], [41, 38]].forEach(([x, y]) => minaret(...at(la, lo, a, x, y), 58, n)); }
  anc = null; { const [la, lo, a] = [41.005420, 28.976820, -38], n = 'Sultanahmet Camii'; // dome 43 m, six minarets
    hide(la, lo, 52); hide(...at(la, lo, a, 0, -62), 50);
    add(rect(la, lo, 56, 54, a), 0, 22, STONE, n); add(rect(la, lo, 64, 56, a, 0, -58), 0, 11, STONE, n);
    cyl(...at(la, lo, a, 0, 0), 13, 22, 31, STONE, n); dome(...at(la, lo, a, 0, 0), 12, 31, LEAD, n);
    [[-17, 0], [17, 0], [0, -17], [0, 17]].forEach(([x, y]) => dome(...at(la, lo, a, x, y), 9, 22, LEAD, n, 6));
    [[-15, -15], [15, -15], [-15, 15], [15, 15]].forEach(([x, y]) => dome(...at(la, lo, a, x, y), 5, 22, LEAD, n, 4));
    [[-30, 29], [30, 29], [-30, -29], [30, -29], [-34, -88], [34, -88]].forEach(([x, y]) => minaret(...at(la, lo, a, x, y), 60, n)); }
  // suspension bridges: two pylons, a deck in the air, main cables as short segments
  anc = null;
  function bridge(n, [la1, lo1], [la2, lo2], H, deck, s1, s2) {
    const L = Math.hypot((lo2 - lo1) * M * Math.cos(la1 * Math.PI / 180), (la2 - la1) * M), ang = Math.atan2((la2 - la1) * M, (lo2 - lo1) * M * Math.cos(la1 * Math.PI / 180)) * 180 / Math.PI;
    const P = t => [la1 + (la2 - la1) * t, lo1 + (lo2 - lo1) * t], cl = Math.cos(la1 * Math.PI / 180);
    add(rect(...P(.5), L, 33, ang), deck - 3, deck, '#e2e4e8', n);
    const t1 = s1 / L, t2 = 1 - s2 / L;
    [t1, t2].forEach(t => { [-15, 15].forEach(y => add(rect(...P(t), 7, 6, ang, 0, y), 0, H, '#eeeeee', n)); add(rect(...P(t), 7, 36, ang), H - 8, H - 3, '#eeeeee', n); add(rect(...P(t), 7, 36, ang), deck + 6, deck + 10, '#eeeeee', n); });
    const hAt = t => t < t1 ? deck + 2 + (H - deck - 2) * t / t1 : t > t2 ? deck + 2 + (H - deck - 2) * (1 - t) / (1 - t2) : (() => { const u = (t - t1) / (t2 - t1) * 2 - 1; return deck + 3 + (H - deck - 3) * u * u; })();
    for (let i = 0; i < 90; i++) { const t = (i + .5) / 90, h = hAt(t); [-15, 15].forEach(y => add(rect(...P(t), L / 90 + 1, 1.6, ang, 0, y), h - 1, h + 1, '#9aa1aa', n)); }
  }
  anc = null; bridge('15 Temmuz Şehitler Köprüsü', [41.05098, 29.02866], [41.04000, 29.04011], 165, 64, 231, 255);
  bridge('Fatih Sultan Mehmet Köprüsü', [41.09130, 29.05427], [41.09162, 29.06806], 105, 64, 210, 210);

  city('izmir');
  anc = null; { const [la, lo] = [38.418885, 27.128718], n = 'Saat Kulesi'; // 25 m, octagonal, four storeys (1901)
    hide(la, lo, 10); add(circle(la, lo, 7, 8), 0, 1.2, '#e9e4da', n);
    [[0, 9, 3.4], [9, 15, 3], [15, 20, 2.6], [20, 23, 2.1]].forEach(([b, t, r], i) => { add(circle(la, lo, r, 8), b, t, i % 2 ? '#e7d9bd' : STONE, n); add(circle(la, lo, r + .5, 8), t - .5, t, WHITE, n); });
    dome(la, lo, 2, 23, LEAD, n, 4); cyl(la, lo, .3, 25, 27, LEAD, n);
    [0, 90, 180, 270].forEach(d => cyl(...at(la, lo, d, 0, 5.2), 1, 1.2, 3, '#d8d2c6', n)); }
  city('konya');
  anc = null; { const [la, lo] = [37.870698, 32.504985], n = 'Mevlâna Müzesi'; // turquoise fluted drum and cone (Kubbe-i Hadra), ~25 m
    hide(la, lo, 40);
    add(rect(la, lo, 62, 30, 0, -6, 0), 0, 9, STONE, n); add(rect(la, lo, 20, 44, 0, 22, 4), 0, 7, STONE, n);
    [[-30, 0], [-18, 0], [-6, 0]].forEach(([x, y]) => dome(...at(la, lo, 0, x, y), 5, 9, LEAD, n, 5));
    cyl(la, lo, 6, 9, 15, '#2fa58f', n); add(circle(la, lo, 6.6, 16), 9, 15.6, '#33b39b', n); cone(la, lo, 5.6, 15.6, 26, '#2fa58f', n, 8);
    minaret(...at(la, lo, 0, -34, 13), 30, n); }
  return L;
})();
