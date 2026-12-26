// node 試験/test.js
const S = require("../calc.js"), { execFileSync } = require("child_process"); let bad = 0;
const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) bad++; console.log(ok ? "ok" : "NG", n, a, ok ? "" : "正しくは " + b); };
// 中小機構「制度のしおり」にある共済金の額
eq("共済金A 月1万円15年", S.kyosai(10000, 15, "A"), 2011000); eq("共済金A 月1万円20年", S.kyosai(10000, 20, "A"), 2786400); eq("共済金A 月1万円30年", S.kyosai(10000, 30, "A"), 4348000); eq("40年を超える分", S.kyosai(500, 41, "A"), 305600);
// しおりの節税額（課税所得400万円、百円未満は四捨五入）
for (const [m, v] of [[10000, 36500], [30000, 109500], [50000, 182500]]) eq("節税 月" + m, Math.round(S.cut(4000000, m * 12) / 100) * 100, v);
// 国税庁 No.2732 の例1・例2（所得税の分）
const nat = (a, d) => { const r = S.lumpTax(a, d); return r.tax - r.taxable / 10; };
eq("国税庁 例1", nat(8000000, S.base(11)), 91890); eq("国税庁 例2", nat(23000000, S.base(30)), 380322);
const d = { from: 40, to: 60, amount: 8000000 }, k = { from: 40, to: 70, at: 70, amount: 13044000 }, T = at => S.receive({ ...d, at }, k).total;
eq("記事の例 60歳", T(60), 0); eq("記事の例 70歳", T(70), 511098); eq("記事の例 75歳", T(75), 658642);
eq("9年と10年の境目", [S.receive({ ...d, at: 61 }, k).dup, S.receive({ ...d, at: 60 }, k).dup], [20, 0]);
eq("19年と20年の境目", [56, 55].map(a => S.receive({ from: 25, to: 60, at: 75, amount: 2e7 }, { from: 25, to: a, at: a, amount: 2e7 }).dup > 0), [true, false]);
eq("受け取れる年齢", [40, 50, 51, 53, 55, 57, 59, 60, 64].map(S.earliest), [60, 60, 61, 62, 63, 64, 65, 65, 69]);
let s = 7; const R = (a, b) => { s = (s * 1103515245 + 12345) % 2147483648; return a + Math.floor(s / 2147483648 * (b - a + 1)); }, L = [];
while (L.length < 20000) { const f = R(20, 64), t = R(f + 6, 70); if (t < f + 6) continue; const lo = Math.max(t, S.earliest(f)); if (lo > 75) continue; const g = R(18, 70), h = R(g + 6, 90); L.push([{ from: f, to: t, at: R(lo, 75), amount: R(0, 6000) * 10000 }, { from: g, to: h, at: h, amount: S.kyosai(R(2, 140) * 500, h - g, R(0, 1) ? "A" : "B") }]); }
const P = JSON.parse(execFileSync("python3", [__dirname + "/別実装.py"], { input: JSON.stringify(L), maxBuffer: 1e8 }));
const n = L.filter(([a, b], i) => S.receive(a, b).total !== P[i]); eq("別の書き方との一致(20,000通りの不一致)", n.length, 0); if (n.length) console.log(JSON.stringify(n[0]));
console.log("NG", bad); process.exit(bad ? 1 : 0);
