// 見本.html を開いて、画面の表示・エラー・計算との一致を確かめる
const { chromium } = require("playwright"), S = require("../calc.js");
(async () => {
  const b = await chromium.launch(); let bad = 0; const ck = (n, c, x = "") => { if (!c) bad++; console.log(c ? "ok" : "NG", n, x); };
  for (const [w, h, d] of [[1280, 900, "pc"], [390, 844, "sp"], [320, 700, "s"]]) {
    const p = await b.newPage({ viewport: { width: w, height: h } }), er = []; p.on("pageerror", e => er.push("" + e));
    await p.goto("file://" + __dirname + "/../見本.html"); await p.waitForTimeout(600);
    const t = i => p.textContent("#" + i), cards = () => p.$$eval("#cards li", a => a.map(x => x.innerText.replace(/\s+/g, " ")));
    const set = async o => { if (Object.keys(o).some(i => !["from", "monthly", "kAt"].includes(i))) await p.evaluate(() => { document.getElementById("more").open = true; }); for (const i in o) i === "kind" ? await p.selectOption("#kind", o[i]) : await p.fill("#" + i, "" + o[i]); };
    const wide = () => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    ck(d + " 初期", /60歳.*0円/.test(await t("headline")), [await t("headline"), await t("why"), await t("amounts"), ...await cards()].join(" / ")); ck("最初の入力は3つ", (await p.$$eval("#tool input,#tool select", a => a.filter(x => x.checkVisibility()).length)) === 3); ck(d + " 横はみ出しなし", await wide());
    await p.screenshot({ path: `/tmp/live/${d}.png`, fullPage: true });
    await p.click("#ages summary"); await p.waitForTimeout(100); ck("グラフを開いても、はみ出さない", await wide() && (await p.$$("#chart rect")).length === 16); await p.screenshot({ path: `/tmp/live/${d}-open.png` , fullPage: true });
    await set({ dAmount: 800 }); ck("記事の例と同じ", /0円/.test((await cards())[0]) && /約51万円/.test((await cards())[1]) && /約66万円/.test((await cards())[2]), (await cards()).join(" / "));
    await set({ dAmount: 20000 }); ck("大きい額でも、はみ出さない", await wide(), await t("headline")); await set({ dAmount: "" });
    for (const [o, x] of [[{ kAt: 60 }, "iDeCoが先は選べない"], [{ kAt: 80 }, "共済が先は選べない"], [{ monthly: 1, kAt: 65 }, "少ない掛金"], [{ from: 55, kAt: 70 }, "55歳から"]]) { await set(o); console.log("  ", x, await t("headline"), await t("why"), (await cards()).join(" / ")); ck(x, !(await p.isVisible("#err")) && await p.isVisible("#out")); }
    for (const [o, re] of [[{ from: "" }, /20〜64/], [{ from: 40, monthly: 0 }, /0.5〜7/], [{ monthly: 3, kAt: 45 }, /6年以上/], [{ kAt: 70, kMonthly: 3.03 }, /500円きざみ/], [{ kMonthly: "", kAt: 60, kind: "B" }, /65歳以上/], [{ kFrom: 60, kAt: 70, kind: "B15" }, /15年以上/], [{ kFrom: "", kind: "A", dTo: 45 }, /6年以上/]]) { await set(o); ck("エラー " + re, re.test(await t("err")) && !(await p.isVisible("#out")), await t("err")); }
    await set({ dTo: "" }); let ok = 0; const N = 40;
    for (let i = 0; i < N; i++) {
      const f = 22 + i, m = 1 + i % 7, ka = Math.max(f + 6, 55 + (i * 7) % 26); await set({ from: f, monthly: m, kAt: ka });
      const to = Math.max(60, f + 6), lo = Math.max(to, S.earliest(f)); let best = Infinity; for (let a = lo; a <= 75; a++) best = Math.min(best, S.receive({ from: f, to, at: a, amount: m * 12e4 * (to - f) }, { from: f, to: ka, at: ka, amount: S.kyosai(m * 1e4, ka - f, "A") }).total);
      const s = best === 0 ? "は0円" : best < 1e4 ? best.toLocaleString() + "円" : (best < 1e5 ? Math.round(best / 1e3) / 10 : Math.round(best / 1e4)).toLocaleString() + "万円"; if ((await t("headline")).includes(s)) ok++; else console.log(f, m, ka, await t("headline"), s);
    } ck("画面と計算の一致", ok === N, ok); ck(d + " エラーなし", !er.length, er.join()); await p.close();
  }
  console.log("NG", bad); await b.close(); process.exit(bad ? 1 : 0);
})();
