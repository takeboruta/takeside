// iDeCoと小規模企業共済を、どちらも一時金で受け取るときの税金の計算（2026年4月1日時点の法令）
const IK = (() => {
  // 小規模企業共済法施行令 別表第一。掛金月額500円(1口)あたりの基本共済金（円）。年数: [共済金A, 共済金B]
  const TABLE = { 3: [18370, 18250], 4: [24670, 24460], 5: [31070, 30730], 6: [37570, 37060], 7: [44160, 43450], 8: [50850, 49920], 9: [57640, 56450], 10: [64530, 63040], 11: [71520, 69700], 12: [78620, 76430], 13: [85820, 83230], 14: [93130, 90090], 15: [100550, 97020], 16: [108080, 104050], 17: [115720, 111160], 18: [123470, 118350], 19: [131340, 125600], 20: [139320, 132940], 21: [147420, 140340], 22: [155630, 147830], 23: [163970, 155390], 24: [172430, 163040], 25: [181010, 170760], 26: [189450, 178560], 27: [197480, 186440], 28: [204410, 194410], 29: [210930, 202460], 30: [217400, 210590], 31: [223950, 218810], 32: [230510, 227110], 33: [237210, 235500], 34: [244550, 243970], 35: [252540, 252540], 36: [261170, 261170], 37: [269890, 269890], 38: [278700, 278700], 39: [287600, 287600], 40: [296600, 296600] };
  const kyosai = (monthly, years, kind) => {
    const i = kind === "A" ? 0 : 1, unit = years <= 40 ? TABLE[years][i] : TABLE[40][i] + 750 * 12 * (years - 40);
    return Math.round(monthly / 500) * unit;
  };
  // 退職所得控除の表（所得税法30条3項）。最低額の80万円は deduct で当てる
  const base = y => y <= 20 ? 400000 * y : 8000000 + 700000 * (y - 20);
  const overlap = (a, b) => Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0]));
  // 所得税の速算表。1.021 は復興特別所得税などを足した率
  const RATE = [[1950000, .05, 0], [3300000, .1, 97500], [6950000, .2, 427500], [9000000, .23, 636000], [18000000, .33, 1536000], [40000000, .4, 2796000], [Infinity, .45, 4796000]];
  const income = t => { const k = Math.floor(t / 1000) * 1000, r = RATE.find(x => k < x[0]); return k * r[1] - r[2]; };
  const national = t => Math.floor(Math.round(income(t) * 1021) / 1000);
  const lumpTax = (amount, ded) => {
    const t = Math.floor(Math.max(0, amount - ded) / 2 / 1000) * 1000, h = r => Math.floor(t * r / 100 / 100) * 100;
    return { taxable: t, tax: national(t) + h(6) + h(4) };
  };
  // 前に受け取った一時金の期間。額が控除に満たないときは、使った分の年数だけに縮める（所得税法施行令70条2項）
  const used = p => {
    const y = p.to - p.from; if (p.amount >= Math.max(800000, base(y))) return [p.from, p.to];
    const n = p.amount <= 8000000 ? Math.floor(p.amount / 400000) : Math.floor((p.amount - 8000000) / 700000) + 20;
    return [p.from, p.from + Math.min(y, n)];
  };
  // d: {from,to(掛けた期間・年齢), at(受け取る年齢), amount}
  function receive(d, k) {
    const gap = k.at - d.at;
    if (gap === 0) {
      const years = (d.to - d.from) + (k.to - k.from) - overlap([d.from, d.to], [k.from, k.to]), ded = Math.max(800000, base(years));
      const r = lumpTax(d.amount + k.amount, ded);
      return { order: "same", gap, need: 0, dup: overlap([d.from, d.to], [k.from, k.to]), total: r.tax, rows: [{ who: "both", at: d.at, amount: d.amount + k.amount, ded, tax: r.tax }] };
    }
    const first = gap > 0 ? d : k, second = gap > 0 ? k : d, need = gap > 0 ? 10 : 20; // 前年以前9年内／19年内
    const dup = Math.abs(gap) < need ? overlap(used(first), [second.from, second.to]) : 0;
    const d1 = Math.max(800000, base(first.to - first.from)), d2 = Math.max(800000, base(second.to - second.from) - base(dup));
    const a = lumpTax(first.amount, d1), b = lumpTax(second.amount, d2), nm = x => x === d ? "ideco" : "kyosai";
    return { order: gap > 0 ? "ideco" : "kyosai", gap: Math.abs(gap), need, dup, total: a.tax + b.tax, rows: [{ who: nm(first), at: first.at, amount: first.amount, ded: d1, tax: a.tax }, { who: nm(second), at: second.at, amount: second.amount, ded: d2, tax: b.tax }] };
  }
  // iDeCoを受け取り始められる年齢（確定拠出年金法33条）
  const earliest = from => { if (from >= 60) return from + 5; const y = 60 - from; return y >= 10 ? 60 : y >= 8 ? 61 : y >= 6 ? 62 : y >= 4 ? 63 : y >= 2 ? 64 : 65; };
  // 1年に減る税金。所得は掛金を引く前の課税所得
  const cut = (taxable, paid) => { const p = Math.min(taxable, paid); return Math.round((income(taxable) - income(taxable - p)) * 1.021 + p * .1); };
  function saving(taxable, d, k) {
    let sum = 0, most = 0;
    for (let a = Math.min(d.from, k.from); a < Math.max(d.to, k.to); a++) {
      const c = cut(taxable, 12 * ((a >= d.from && a < d.to ? d.monthly : 0) + (a >= k.from && a < k.to ? k.monthly : 0)));
      sum += c; most = Math.max(most, c);
    }
    return { sum, most };
  }
  return { kyosai, base, lumpTax, receive, earliest, cut, saving };
})();
if (typeof module !== "undefined") module.exports = IK;
