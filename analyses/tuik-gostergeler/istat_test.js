// İstatistik çekirdeğinin küçük denetimi: node istat_test.js
global.window = {}; global.d3 = { mean: (a) => a.reduce((x, y) => x + y, 0) / a.length };
require("./tuik.js");
const I = window.TK.istat, ok = (k, v, b) => { if (Math.abs(v - b) > 1e-3) throw new Error(`${k}: ${v} != ${b}`); };
ok("p(t=2.306, df=8)", I.ibeta(4, 0.5, 8 / (8 + 2.306 ** 2)), 0.05);
ok("p(t=3.169, df=10)", I.ibeta(5, 0.5, 10 / (10 + 3.169 ** 2)), 0.01);
ok("r", I.korelasyon([1, 2, 3, 4, 5], [2, 4, 5, 4, 5]).r, 0.7746);
ok("bh", I.bh([0.01, 0.04, 0.03, 0.005])[2], 0.04);
console.log("istatistik denetimi geçti");
