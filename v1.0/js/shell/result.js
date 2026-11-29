// 结算：火种、三星、掉落（银两、彩料）。掉落按关卡和星数算，战斗不管（约定 07 第五节）
(function () {
  const { $, $$, h, anim, pt, go, sfx, burst, resBar, refreshRes } = BXY.UI;
  const P = BXY.Porcelain;
  // 放弃（战斗暂停面板，结果带 gaveUp）不给奖励、不记星级，免得开局放弃反复刷（11-30 总控）；正常打输照旧给 300 银两
  function drops(r) { return r.gaveUp ? { silver: 0, cailiao: 0 } : r.win ? { silver: 1200 + 400 * r.stars, cailiao: 6 + 4 * r.stars } : { silver: 300, cailiao: 0 }; }
  function enter(el, r) {
    if (!r || r.win == null) r = { levelId: "1-1", win: true, stars: 3, firesLeft: 10, firesMax: 10, killed: 24, leaked: 0, timeSec: 168, units: [] };
    if (!r.levelId) r.levelId = "1-1";
    const d = BXY.Save.data, got = drops(r), L = BXY.UI.level(r.levelId);   // 掉落第二关照第一关的规则（11-30 总控）
    const prev = d.levels[r.levelId];
    const openBefore = BXY.UI.LEVELS.filter(l => BXY.UI.levelPlay(l.id)).map(l => l.id);
    BXY.Save.mut(dd => {
      dd.wallet.silver += got.silver; dd.wallet.cailiao += got.cailiao;
      if (r.win && !r.gaveUp) dd.levels[r.levelId] = { cleared: true, stars: Math.max(r.stars, prev ? prev.stars : 0) };
    });
    const opened = BXY.UI.LEVELS.filter(l => BXY.UI.levelPlay(l.id) && !openBefore.includes(l.id));   // 能打的才报「开放了」（敌人全在建模的不报）   // 这一局打通以后新开的关
    const T = (k, dft) => (BXY.COPY && BXY.COPY[k]) || dft;
    const mvp = r.gaveUp ? null : (r.units || []).slice().sort((a, b) => b.kills - a.kills)[0];
    const mp = mvp && mvp.kills > 0 && d.porcelains.find(p => p.id === mvp.uid);   // 一只都没打掉就不评「打得最多」
    el.innerHTML = `<img class="bg" src="${L.bg}" alt=""><div class="rsshade ${r.win ? "" : "lose"}"></div>${resBar()}
      <div class="rs">
        <h2>${r.gaveUp ? "放弃本局" : r.win ? "守住了" : "火种灭了"}</h2>
        <div class="flames">${[0, 1, 2].map(i => `<i class="${i < r.stars ? "on" : ""}"><svg class="icon"><use href="#i-flame"/></svg></i>`).join("")}</div>
        ${r.gaveUp ? `<p class="line">${BXY.UI.levelTitle(r.levelId)} · 这一局不计星级，没有奖励</p>` : `<p class="line">${BXY.UI.levelTitle(r.levelId)} · 火种 <b class="num">${r.firesLeft}</b> / ${r.firesMax} · 击退${L.foe} <b class="num">${r.killed}</b> · 用时 <b class="num">${Math.floor(r.timeSec / 60)}:${String(r.timeSec % 60).padStart(2, "0")}</b></p>`}
        <div class="drops">${got.silver ? `<div class="drop"><span class="ic"><svg class="icon"><use href="#i-ingot"/></svg></span><b class="num">+${got.silver}</b><small>银两</small></div>` : ""}${got.cailiao ? `<div class="drop"><span class="ic"><svg class="icon"><use href="#i-dish"/></svg></span><b class="num">+${got.cailiao}</b><small>彩料</small></div>` : ""}</div>
        <div class="mvp"></div>
        ${opened.length ? `<p class="unlock">${T("result.unlock", "{lv} 开放了").replace("{lv}", BXY.UI.levelTitle(opened[0].id))}</p>` : ""}
        <div class="rs-btns"><button class="btn ghost" data-again>再打一次</button>${opened.length
          // 这一局刚开放了下一关（第一次通关）：「去下一关」做主按钮放最右，「回窑场」退成次按钮；以后再通（下一关早开了）还是「回窑场」做主按钮（11-30 总控）
          ? `<button class="btn ghost" data-home><span class="fb">回</span>窑场</button><button class="btn" data-next>去${opened[0].no}</button>`
          : `<button class="btn" data-home><span class="fb">回</span>窑场</button>`}</div>
      </div>`;
    if (mp) { const c = BXY.Card.el(mp, { w: 120 }); $(".mvp", el).append(c); $(".mvp", el).insertAdjacentHTML("afterbegin", `<span>这一关打得最多</span>`); }
    anim($(".rs h2", el), [{ opacity: 0, letterSpacing: ".1em" }, { opacity: 1, letterSpacing: ".3em" }], { duration: 900, easing: "ease-out" });
    $$(".flames i", el).forEach((f, i) => {
      anim(f, [{ transform: "scale(0)", opacity: 0 }, { transform: "scale(1.3)", opacity: 1, offset: .7 }, { transform: "scale(1)", opacity: 1 }], { duration: 420, delay: 500 + i * 320, easing: "ease-out", fill: "backwards" });
      if (f.classList.contains("on")) setTimeout(() => { sfx(i === 2 ? "gold" : "chime"); const b = f.getBoundingClientRect(), s = BXY.UI.stage.getBoundingClientRect(), sc = BXY.UI.scale; burst((b.left - s.left + b.width / 2) / sc, (b.top - s.top + b.height / 2) / sc, { count: 18, dist: 70 }); }, 760 + i * 320);
    });
    $$(".drop", el).forEach((x, i) => anim(x, [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: 400, delay: 1600 + i * 160, fill: "backwards" }));
    if (got.silver || got.cailiao) setTimeout(() => { refreshRes(true); sfx("coin"); }, 1700);
    $("[data-home]", el).onclick = e => go("home", {}, pt(e));
    $("[data-again]", el).onclick = e => go("team", { levelId: r.levelId }, pt(e));
    if (opened.length) {
      $("[data-next]", el).onclick = e => { BXY.Save.mut(dd => { dd.lastLevel = opened[0].id; }); go("team", { levelId: opened[0].id }, pt(e)); };
      anim($(".rs .unlock", el), [{ opacity: 0, transform: "translateY(10px) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 600, delay: 2000, easing: "cubic-bezier(.34,1.56,.64,1)", fill: "backwards" });
    }
  }
  BXY.UI.register("result", { enter });
})();
