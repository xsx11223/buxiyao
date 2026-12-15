// 结算：火种、三星、掉落（银两、彩料）、章节梯度奖励与「冬→春」章节过渡
(function () {
  const { $, $$, h, anim, pt, go, sfx, burst, resBar, refreshRes, edge } = BXY.UI;
  let transTimer = null;
  let closeReview = null;

  // 按关卡与章节梯度计算掉落：
  // 打通 1-1 + 1-2 即得约 3100~3650 银两 & 32~39 彩料，足以在瓷器库彩烧升级 2~3 件主力再去挑战 1-3
  const DROP_CFG = {
    "1-1": { sBase: 900,  sStar: 250, cBase: 8,  cStar: 3, lose: 300 },
    "1-2": { sBase: 1100, sStar: 300, cBase: 10, cStar: 4, lose: 320 },
    "1-3": { sBase: 1400, sStar: 400, cBase: 12, cStar: 5, lose: 360 },
    "2-1": { sBase: 1500, sStar: 400, cBase: 14, cStar: 5, lose: 400 },
    "2-2": { sBase: 1700, sStar: 450, cBase: 16, cStar: 6, lose: 420 },
    "2-3": { sBase: 2000, sStar: 500, cBase: 20, cStar: 6, lose: 460 },
    "2-4": { sBase: 2400, sStar: 600, cBase: 24, cStar: 7, lose: 480 }
  };

  function drops(r) {
    if (r.gaveUp) return { silver: 0, cailiao: 0 };
    const cfg = DROP_CFG[r.levelId] || DROP_CFG["1-1"];
    if (!r.win) return { silver: cfg.lose, cailiao: 0 };
    const st = Math.max(1, Math.min(3, r.stars || 1));
    return {
      silver: cfg.sBase + cfg.sStar * st,
      cailiao: cfg.cBase + cfg.cStar * st
    };
  }

  function showSpringTransition(el, nextLv) {
    if ($(".ch-trans-wrap", el)) return;
    const wrap = h("div", "ch-trans-wrap", `
      <div class="ch-trans scoop">
        <div class="ch-t-badge"><span>冬</span><i>→</i><span class="sp">春</span></div>
        <h3>冬去春来 · 移窑中秀渡</h3>
        <div class="en">Chapter II Unlocked · Zhongxiu Ferry</div>
        <div class="ch-dlg">
          <p><b class="w-zhou">周守诚</b>「陶阳里的寒潮总算挡住了，腊月这把窑火，没熄。」</p>
          <p><b class="w-shen">沈清晏</b>「昌江开了冻，中秀渡的新泥正润。不过下游来了春潮，泥蛙和春雨，怕是不比冬雪好对付。」</p>
          <p><b class="w-zhou">周守诚</b>「正好，挑几件趁手的瓷器，咱们开春移窑，去中秀渡接着守。」</p>
        </div>
        <div class="ch-t-btns">
          <button class="btn ghost sm" data-tclose>先留在此页</button>
          <button class="btn" data-tgo>前往第二章 · ${nextLv.no}</button>
        </div>
      </div>`);
    el.append(wrap);
    edge($(".ch-trans", wrap), 18);
    sfx("gold");
    anim(wrap, [{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: "ease-out" });
    anim($(".ch-trans", wrap), [{ opacity: 0, transform: "translateY(22px) scale(.95)" }, { opacity: 1, transform: "none" }], {
      duration: 560, easing: "cubic-bezier(.2,.8,.25,1)"
    });
    const closeCard = () => {
      anim(wrap, [{ opacity: 1 }, { opacity: 0 }], { duration: 240 }).onfinish = () => wrap.remove();
    };
    $("[data-tclose]", wrap).onclick = closeCard;
    wrap.addEventListener("click", e => { if (e.target === wrap) closeCard(); });
    $("[data-tgo]", wrap).onclick = e => {
      BXY.Save.mut(dd => { dd.lastLevel = nextLv.id; });
      go("team", { levelId: nextLv.id, from: "stages" }, pt(e));
    };
  }

  function showSpringFinale(el, r) {
    if ($(".ch-trans-wrap", el)) return;
    const camp = BXY.Dutao ? BXY.Dutao.assessCampaign(BXY.Save.data, r.review) : null;
    const m = camp?.metrics;
    const dtHtml = camp ? `
      <div class="fin-dutao">
        <div class="fin-dt-head">
          <span class="fin-seal">${camp.rank}</span>
          <div><strong>督陶官终章总评 · ${camp.epithet}</strong>
            <small>冬春星火 ${m.stars}/${m.maxStars} · 开窑 ${m.kilns} 炉 · 成器 ${m.fired} 件（精品 ${m.jingpin} / 窑变 ${m.yaobian}） · 手记 ${m.notes}/${m.totalNotes}</small>
          </div>
        </div>
        <ul>${camp.commentary.map(c => `<li>${c}</li>`).join("")}</ul>
      </div>` : "";
    const wrap = h("div", "ch-trans-wrap", `
      <div class="ch-trans fin-card scoop">
        <div class="ch-t-badge"><span>冬</span><i>→</i><span class="sp">春</span><i>✦</i><span class="fi">火</span></div>
        <h3>春窑不熄 · 窑火相传</h3>
        <div class="en">Spring Chapter Finale · Zhongxiu Ferry · Jingdezhen Porcelain Heritage</div>
        <div class="ch-dlg fin-dlg">
          <p><b class="w-zhou">周守诚</b>「熄火石魔伏诛，中秀渡这口龙窑的松柴火，连着陶阳里一起守住了。你如今已是独当一面的把桩人。」</p>
          <p><b class="w-shen">沈清晏</b>「从腊月飞雪到春雨满堤，青花、郎红、铜绿、影青，每一件瓷器都在炉火与战火里见了真章。」</p>
          <p><b class="w-lin">林砚</b>「这一卷冬春记事，我都录进了《窑工手记》。待暑气起时，景德镇还有『夏 · 窑夏』与『秋 · 澄泥』等着咱们去守。」</p>
        </div>
        ${dtHtml}
        <blockquote class="fin-quote">「白如玉、明如镜、薄如纸、声如磬——入窑一色，出窑万彩，唯火不熄。」<span>致敬景德镇千年柴窑非遗 · 续章《夏 · 窑夏》《秋 · 澄泥》敬请期待</span></blockquote>
        <div class="ch-t-btns">
          ${r.review ? '<button class="btn ghost sm" data-frev>守窑复盘</button>' : ""}
          <button class="btn ghost sm" data-fclose>暂留结算</button>
          <button class="btn" data-fhome>回窑场赏瓷</button>
        </div>
      </div>`);
    el.append(wrap);
    edge($(".ch-trans", wrap), 18);
    sfx("gold");
    anim(wrap, [{ opacity: 0 }, { opacity: 1 }], { duration: 480, easing: "ease-out" });
    anim($(".ch-trans", wrap), [{ opacity: 0, transform: "translateY(24px) scale(.95)" }, { opacity: 1, transform: "none" }], {
      duration: 600, easing: "cubic-bezier(.2,.8,.25,1)"
    });
    const closeCard = () => {
      anim(wrap, [{ opacity: 1 }, { opacity: 0 }], { duration: 240 }).onfinish = () => wrap.remove();
    };
    $("[data-fclose]", wrap).onclick = closeCard;
    wrap.addEventListener("click", e => { if (e.target === wrap) closeCard(); });
    if (r.review && $("[data-frev]", wrap)) {
      $("[data-frev]", wrap).onclick = () => { closeCard(); closeReview = BXY.openReview(el, r.review); };
    }
    $("[data-fhome]", wrap).onclick = e => go("home", {}, pt(e));
  }

  function enter(el, r) {
    if (transTimer) { clearTimeout(transTimer); transTimer = null; }
    if (!r || r.win == null) r = { levelId: "1-1", win: true, stars: 3, firesLeft: 10, firesMax: 10, killed: 16, leaked: 0, timeSec: 98, units: [] };
    if (!r.levelId) r.levelId = "1-1";
    const d = BXY.Save.data, got = drops(r), L = BXY.UI.level(r.levelId);
    const fallBg = L.chapter === 1 ? "assets/battle/l1_bg.webp" : "assets/battle/l2_bg.webp";
    const prev = d.levels[r.levelId];
    const openBefore = BXY.UI.LEVELS.filter(l => BXY.UI.levelPlay(l.id)).map(l => l.id);
    BXY.Save.mut(dd => {
      dd.wallet.silver += got.silver; dd.wallet.cailiao += got.cailiao;
      if (r.win && !r.gaveUp) dd.levels[r.levelId] = { cleared: true, stars: Math.max(r.stars, prev ? prev.stars : 0) };
    });
    const opened = BXY.UI.LEVELS.filter(l => BXY.UI.levelPlay(l.id) && !openBefore.includes(l.id));
    const unlockSpring = !!(r.win && !r.gaveUp && r.levelId === "1-3" && opened.some(o => o.id === "2-1"));
    const springFinale = !!(r.win && !r.gaveUp && r.levelId === "2-4");
    const firstFinale = springFinale && !(prev && prev.cleared);
    const nextLv = opened[0] || null;
    const T = (k, dft) => (BXY.COPY && BXY.COPY[k]) || dft;
    const mvp = r.gaveUp ? null : (r.units || []).slice().sort((a, b) => b.kills - a.kills)[0];
    const anchor=(r.units||[]).filter(u=>u.blocks).sort((a,b)=>b.catches-a.catches||b.blocks-a.blocks)[0];
    const keeper=anchor&&d.porcelains.find(p=>p.id===anchor.uid);
    const mp = mvp && mvp.kills > 0 && d.porcelains.find(p => p.id === mvp.uid);

    const unlockLabel = unlockSpring
      ? "冬去春来 · 第二章「中秀渡」已开放"
      : (nextLv ? T("result.unlock", "{lv} 开放了").replace("{lv}", BXY.UI.levelTitle(nextLv.id)) : "");
    const gift=Object.keys(BXY.Porcelain.GIFTS).find(kind=>BXY.Porcelain.GIFTS[kind].level===r.levelId && BXY.Porcelain.canClaim(d,kind));
    const nextBtnText = unlockSpring
      ? `前往第二章 · ${nextLv.no}`
      : (nextLv ? `去 ${nextLv.no} · ${nextLv.name}` : "");

    el.innerHTML = `<img class="bg" src="${L.bg}" onerror="this.onerror=null;this.src='${fallBg}'" alt=""><div class="rsshade ${r.win ? "" : "lose"}"></div>${resBar()}
      <div class="rs">
        <h2>${r.gaveUp ? "放弃本局" : r.win ? (L.id === "2-4" ? "春窑不熄" : "守住了") : "火种灭了"}</h2>
        <div class="flames">${[0, 1, 2].map(i => `<i class="${i < r.stars ? "on" : ""}"><svg class="icon"><use href="#i-flame"/></svg></i>`).join("")}</div>
        ${r.gaveUp ? `<p class="line">${BXY.UI.levelTitle(r.levelId)} · 这一局不计星级，没有奖励</p>` : `<p class="line">${BXY.UI.levelTitle(r.levelId)} · 火种 <b class="num">${r.firesLeft}</b> / ${r.firesMax} · 击退${L.foe} <b class="num">${r.killed}</b> · 用时 <b class="num">${Math.floor(r.timeSec / 60)}:${String(r.timeSec % 60).padStart(2, "0")}</b></p>`}
        <div class="drops">${got.silver ? `<div class="drop"><span class="ic"><svg class="icon"><use href="#i-ingot"/></svg></span><b class="num">+${got.silver}</b><small>银两</small></div>` : ""}${got.cailiao ? `<div class="drop"><span class="ic"><svg class="icon"><use href="#i-dish"/></svg></span><b class="num">+${got.cailiao}</b><small>彩料</small></div>` : ""}</div>
        <div class="mvp"></div>
        ${r.trial ? `<p class="unlock">打断夺火 ${r.trial.breaks} 次 · 封火 ${r.trial.aids} 次 · 石魔夺走 ${r.trial.lost} 颗火种</p>` : ""}
        ${unlockLabel ? `<p class="unlock ${unlockSpring ? "spring" : ""}">${unlockLabel}${gift?" · 瓷器库可领"+BXY.Porcelain.KINDS[gift].name:""}</p>` : ""}
        <div class="rs-btns">${r.review ? '<button class="btn ghost" data-review>守窑复盘</button>' : ''}${springFinale ? '<button class="btn ghost" data-finale>春章终结</button>' : ''}<button class="btn ghost" data-again>再打一次</button>${nextLv
          ? `<button class="btn ghost" data-home><span class="fb">回</span>窑场</button><button class="btn" data-next>${nextBtnText}</button>`
          : `<button class="btn" data-home><span class="fb">回</span>窑场</button>`}</div>
      </div>`;
    if (mp) { const c = BXY.Card.el(mp, { w: 120 }); $(".mvp", el).append(c); $(".mvp", el).insertAdjacentHTML("afterbegin", `<span>击退最多 · ${mvp.kills} 只</span>`); }
    if(keeper&&!r.gaveUp){
      const note=document.createElement('div');note.className='rs-keeper';
      note.textContent=BXY.Porcelain.KINDS[keeper.kind].name+'拦住 '+anchor.blocks+' 只'+(anchor.catches?' · 接住 '+anchor.catches+' 只泥蛙':'');
      $('.mvp',el).append(note);
    }
    anim($(".rs h2", el), [{ opacity: 0, letterSpacing: ".1em" }, { opacity: 1, letterSpacing: ".3em" }], { duration: 900, easing: "ease-out" });
    BXY.Motion.awards(el,$$(".flames i",el),$$(".drop",el));
    if (got.silver || got.cailiao) setTimeout(() => { if(!el.isConnected)return; refreshRes(true); sfx("coin"); }, 1700);
    if (r.review) $("[data-review]",el).onclick=()=>{
      if(transTimer){ clearTimeout(transTimer); transTimer=null; }
      closeReview=BXY.openReview(el,r.review);
    };
    if (springFinale) $("[data-finale]", el).onclick = () => {
      if (transTimer) { clearTimeout(transTimer); transTimer = null; }
      showSpringFinale(el, r);
    };
    $("[data-home]", el).onclick = e => go("home", {}, pt(e));
    $("[data-again]", el).onclick = e => go("team", { levelId: r.levelId, from: "stages" }, pt(e));
    if (nextLv) {
      $("[data-next]", el).onclick = e => {
        if (unlockSpring) { showSpringTransition(el, nextLv); return; }
        BXY.Save.mut(dd => { dd.lastLevel = nextLv.id; });
        go("team", { levelId: nextLv.id, from: "stages" }, pt(e));
      };
      anim($(".rs .unlock", el), [{ opacity: 0, transform: "translateY(10px) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 600, delay: 2000, easing: "cubic-bezier(.34,1.56,.64,1)", fill: "backwards" });
    }
    if (unlockSpring && nextLv) {
      transTimer = setTimeout(() => {
        transTimer = null;
        if (BXY.UI.current === "result" && document.body.contains(el)) showSpringTransition(el, nextLv);
      }, 2200);
    } else if (firstFinale) {
      transTimer = setTimeout(() => {
        transTimer = null;
        if (BXY.UI.current === "result" && document.body.contains(el)) showSpringFinale(el, r);
      }, 2200);
    }
  }
  function leave() {
    closeReview?.(); closeReview=null;
    if (transTimer) { clearTimeout(transTimer); transTimer = null; }
  }
  BXY.UI.register("result", { enter, leave });
  BXY.Rewards = { drops };
})();
