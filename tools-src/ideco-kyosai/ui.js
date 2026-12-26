{
  const $ = i => document.getElementById(i), yen = v => v.toLocaleString("ja-JP") + "円";
  const man = v => v === 0 ? "0円" : v < 10000 ? yen(v) : (v < 1e5 ? Math.round(v / 1000) / 10 : Math.round(v / 1e4)).toLocaleString("ja-JP") + "万円", about = v => v === 0 ? "0円" : "約" + man(v);
  // [id, 名前, 最小, 最大, 刻み(円。0なら年齢), 空欄のときに使う値]
  const F = [["from", "掛け始めた年齢", 20, 64, 0], ["monthly", "月の掛金", .5, 7, 1000], ["kAt", "共済を受け取る年齢", 26, 90, 0],
    ["dFrom", "iDeCoを始めた年齢", 20, 64, 0, v => v.from], ["dTo", "iDeCoを掛け終わる年齢", 26, 70, 0, v => Math.max(60, v.dFrom + 6)], ["dMonthly", "iDeCoの月の掛金", .5, 7.5, 1000, v => v.monthly],
    ["dAmount", "iDeCoの受け取る額", 0, 20000, 1, v => v.dMonthly * 12 * (v.dTo - v.dFrom)], ["kFrom", "共済を始めた年齢", 18, 84, 0, v => v.from], ["kMonthly", "共済の月の掛金", .1, 7, 500, v => v.monthly]];
  function read() {
    const v = {}, bad = [], ng = (id, m) => { $(id).setAttribute("aria-invalid", "true"); bad.push(m); if ($("more").contains($(id))) $("more").open = true; };
    for (const [id, name, lo, hi, step, auto] of F) {
      const el = $(id), t = el.value.trim(), n = Number(t); el.setAttribute("aria-invalid", "false");
      if (auto) { const a = auto(v); el.placeholder = a >= 0 ? (step ? a / 1e4 : a) : ""; if (t === "" && !el.validity.badInput) { v[id] = a; continue; } }
      v[id] = step ? Math.round(n * 1e4) : n;
      if (t === "" || !(n >= lo && n <= hi) || (!step && !Number.isInteger(n))) ng(id, `${name}は${lo}〜${hi.toLocaleString("ja-JP")}${step ? "万円" : "歳の整数"}で入れてください。`);
      else if (step > 1 && v[id] % step) ng(id, `${name}は${step.toLocaleString("ja-JP")}円きざみで入れてください。`);
    }
    if (bad.length) return { bad };
    const kind = $("kind").value;
    if (v.dTo - v.dFrom < 6) ng("dTo", "iDeCoは、掛ける期間が6年以上のときだけ計算できます。");
    if (v.kAt - v.kFrom < 6) ng("kAt", "共済は、掛ける期間が6年以上のときだけ計算できます。");
    if (kind !== "A" && v.kAt < 65) ng("kAt", "この受け取り方は、65歳以上のときだけです。");
    else if (kind === "B15" && v.kAt - v.kFrom < 15) ng("kAt", "仕事を続けながら受け取るには、15年以上の納付が要ります。");
    if (bad.length) return { bad };
    return { d: { from: v.dFrom, to: v.dTo, amount: v.dAmount }, k: { from: v.kFrom, to: v.kAt, at: v.kAt, amount: IK.kyosai(v.kMonthly, v.kAt - v.kFrom, kind[0]) }, lo: Math.max(IK.earliest(v.dFrom), v.dTo) };
  }
  const pick = a => a.reduce((m, x) => m && m.total <= x.total ? m : x, null);
  function why(r) {
    if (r.order === "same") return "同じ年に受け取るので、税金がかからない枠は1回分です。";
    if (r.gap >= r.need) return `${r.gap}年空くので、税金がかからない枠を、iDeCoと共済で別々に使えます。`;
    return `枠を別々に使うには${r.need}年空ける必要があります。この条件では${r.gap}年なので、${r.dup ? "重なった期間の枠は1回分です。" : "期間の重なりを調べて計算しています。"}`;
  }
  function draw(list, at, kAt) {
    const s = $("chart"), W = Math.max(260, s.clientWidth || 600), H = 250, L = 8, R = 8, T = 40, B = 48, top = Math.max(...list.map(x => x.total), 1), w = (W - L - R) / list.length, Y = v => T + (1 - v / top) * (H - T - B);
    let g = `<line class="grid" x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}"/>`, last = "";
    list.forEach((x, i) => {
      const cx = L + w * (i + .5), on = x.at === at, h = Math.max(3, H - B - Y(x.total)), bw = Math.min(40, w * .7), m = man(x.total);
      g += `<rect class="${on ? "on" : "bar"}" x="${cx - bw / 2}" y="${H - B - h}" width="${bw}" height="${h}" rx="2"/>`;
      if (m !== last) g += `<text ${on ? 'class="mt"' : ""} x="${Math.min(W - 30, Math.max(22, cx))}" y="${H - B - h - 8}" text-anchor="middle">${m}</text>`; last = m;
      if (w > 27 || x.at % 5 === 0) g += `<text ${on ? 'class="mt"' : ""} x="${cx}" y="${H - B + 18}" text-anchor="middle">${x.at}歳</text>`;
      if (x.at === kAt) g += `<text x="${Math.min(W - 50, Math.max(50, cx))}" y="${H - 8}" text-anchor="middle">▲ 共済と同じ年</text>`;
    });
    s.setAttribute("viewBox", `0 0 ${W} ${H}`); s.innerHTML = g;
    s.setAttribute("aria-label", "iDeCoを受け取る年齢ごとの税金。" + list.map(x => `${x.at}歳 ${man(x.total)}`).join("、"));
  }
  function show() {
    const { d, k, lo, bad } = read();
    $("err").hidden = !bad; $("out").hidden = !!bad;
    if (bad) { $("err").textContent = bad.join(" "); return; }
    const list = []; for (let a = lo; a <= 75; a++) list.push({ at: a, ...IK.receive({ ...d, at: a }, k) });
    const P = [["iDeCoが先", list.filter(x => x.at < k.at)], ["同じ年", list.filter(x => x.at === k.at)], ["共済が先", list.filter(x => x.at > k.at)]].map(([n, a]) => ({ n, r: pick(a) }));
    const best = pick(P.filter(p => p.r).map(p => p.r)), have = P.filter(p => p.r), all = have.every(p => p.r.total === best.total), worst = Math.max(...have.map(p => p.r.total));
    $("headline").textContent = all ? (have.length > 1 ? `どの順番でも、税金は${about(best.total)}です` : `税金は${about(best.total)}です`) : best.order === "same" ? `${k.at}歳で両方を受け取ると、税金は${about(best.total)}です` : best.order === "ideco" ? `iDeCoを先に、${best.at}歳で受け取ると、税金は${about(best.total)}です` : `共済を先に、${k.at}歳で受け取ると、税金は${about(best.total)}です`;
    $("why").textContent = all && best.total === 0 ? "受け取る額が、税金がかからない枠に収まる計算です。" : why(best) + (all ? "" : `いちばん高い順番との差は、約${man(worst - best.total)}です。`);
    $("cards").innerHTML = P.map(({ n, r }) => r ? `<li class="${!all && r.total === best.total ? "win" : ""}"><b>${n}</b><span>${r.order === "same" ? `${k.at}歳で両方` : r.order === "ideco" ? `iDeCo ${r.at}歳、<br>共済 ${k.at}歳` : `共済 ${k.at}歳、<br>iDeCo ${r.at}歳`}</span><strong>${about(r.total)}</strong></li>` : `<li class="no"><b>${n}</b><span>この条件では選べません</span></li>`).join("");
    $("amounts").textContent = `iDeCo ${man(d.amount)}、共済 ${man(k.amount)}を受け取る計算です。`;
    draw(list, best.at, k.at);
  }
  $("tool").addEventListener("input", show); $("tool").addEventListener("change", show); $("ages").addEventListener("toggle", show); addEventListener("resize", show); show();
}
