// 战斗入口。地图对话的 BXY.Battle 接上以后走真战斗；没接上时，用这个占位：
// 能看托盘、拖卡上场（匣钵落地开匣）、收回冷却、薪火涨，最后点「模拟打完」去结算。
(function () {
  const { $, $$, h, anim, pt, go, sfx, burst, ripple, shake, topLeft, toast } = BXY.UI;
  const P = BXY.Porcelain;
  let tray = null, tick = null, battle = null, recall = null;

  // 战斗脚本是 module，比普通脚本晚一拍；直接 ?go=battle 进来时等它的就绪信号，最多 4 秒，没等到就走占位。
  // 双击打开（file://）时浏览器不让加载 module，不用等，直接走占位；加载出错（index.html 里 onerror 记了旗子）也不等。
  const battleReady = () => BXY.Battle && BXY.Battle.mount ? Promise.resolve()
    : location.protocol === "file:" || window.BXY_BATTLE_FAILED || !document.querySelector('script[src="js/battle/index.js"]') ? Promise.resolve()
    : new Promise(r => { addEventListener("bxy-battle-ready", r, { once: true }); addEventListener("bxy-battle-failed", r, { once: true }); setTimeout(r, 12000); });

  async function enter(el, params) {
    const d = BXY.Save.data;
    const units = d.team.map(id => d.porcelains.find(p => p.id === id)).filter(p => p && p.level > 0).map(P.toBattleUnit);
    if (!(BXY.Battle && BXY.Battle.mount)) {
      el.innerHTML = `<img class="bg" src="assets/ui/bg/level1.webp" alt=""><div class="btshade"></div><span class="stub" style="position:absolute;left:40px;bottom:40px">战斗加载中…</span>`;
      await battleReady();
      if (BXY.UI.current !== "battle") return;   // 等的时候已经离开了
    }
    if (BXY.Battle && BXY.Battle.mount) {
      el.innerHTML = "";
      // onRestart：暂停面板里点「重新开始」→ 同一关、同一队重新进一次战斗（leave 里会先把这局 destroy 掉）（11-30 第二关对话，总控准改这一处）
      battle = BXY.Battle.mount(el, { levelId: params.levelId || "1-1", team: units, settings: d.settings, onEnd: r => go("result", r), onRestart: () => go("battle", params) });
      return;
    }
    el.innerHTML = `<img class="bg" src="assets/ui/bg/level1.webp" alt=""><div class="btshade"></div>${topLeft("第一关 · 陶阳里", "Stage 1-1", "team")}
      <div class="bthud"><div class="fire glassy"><svg class="icon"><use href="#i-flame"/></svg><b class="num">10</b><span>薪火</span></div>
        <div class="seeds glassy">火种 <b class="num">10</b> / 10</div><span class="stub">战斗占位</span></div>
      <div class="field"></div>
      <div class="btsim"><button class="btn ghost sm" data-lose>模拟失败</button><button class="btn sm" data-win>模拟打完 · 三星</button></div>`;
    let fire = 10;
    const field = $(".field", el);
    const cost = {}; units.forEach(u => cost[u.uid] = u.cost);
    // 占位场景沿用地面主动换位的短冷却。
    recall = (u, tok) => {
      fire = Math.min(99, fire + Math.floor(cost[u.uid] / 2)); $(".fire b", el).textContent = fire;
      cost[u.uid] = Math.round(cost[u.uid] * 1.5);
      const seconds=u.place==="ground" ? 18 : 70;
      tray.setCost(u.uid, cost[u.uid]); tray.setCooldown(u.uid, seconds); tray.setFire(fire);
      sfx("flip"); tok.style.display = "none"; toast(`收回${u.name} · ${seconds} 秒后能再放，再放要 ${cost[u.uid]} 薪火`);
    };
    tray = BXY.UI.Tray.mount(el, units, {
      onDragStart() { field.classList.add("show"); },
      // 托盘给的是视口坐标，这里换成画布坐标
      onDragMove(uid, cx, cy) { const { y } = pt({ clientX: cx, clientY: cy }); field.classList.toggle("over", y < 690 && y > 130); return { overMap: false }; },
      onDrop(uid, cx, cy) {
        const { x, y } = pt({ clientX: cx, clientY: cy });
        field.classList.remove("show", "over");
        if (y >= 690 || y <= 130) return false;
        const u = units.find(q => q.uid === uid);
        fire -= cost[uid]; tray.setFire(fire); $(".fire b", el).textContent = fire;
        deploy(el, u, x, y);
        return true;
      },
      onCancel() { field.classList.remove("show", "over"); }
    });
    tray.setFire(fire);
    tick = setInterval(() => { fire = Math.min(99, fire + 1); tray.setFire(fire); const b = $(".fire b", el); if (b) b.textContent = fire; }, 1000);
    $("[data-win]", el).onclick = e => go("result", { levelId: "1-1", win: true, firesLeft: 10, firesMax: 10, stars: 3, killed: 24, leaked: 0, timeSec: 168, units: units.map(u => ({ uid: u.uid, deployed: 1, broken: 0, kills: Math.floor(Math.random() * 6) })) }, pt(e));
    $("[data-lose]", el).onclick = e => go("result", { levelId: "1-1", win: false, firesLeft: 0, firesMax: 10, stars: 0, killed: 11, leaked: 13, timeSec: 121, units: [] }, pt(e));
    if (!units.length) toast("队里没有瓷器，先去编队");
    else if (location.protocol === "file:") toast("双击打开只能玩占位战斗；真战斗要用「开始游戏.bat」打开");
  }
  // 上场演出：匣钵从天上落下 → 封泥裂开 → 瓷器升起（接上抽卡的「开匣」）
  function deploy(el, u, x, y) {
    const tok = h("div", "token", `<div class="sag"></div><img src="${u.card}" alt=""><span>${u.name}</span>`);
    tok.style.left = x + "px"; tok.style.top = y + "px";
    el.append(tok);
    const sag = $(".sag", tok), img = $("img", tok);
    anim(sag, [{ transform: "translate(-50%, -420px) scale(.9)", opacity: 0 }, { transform: "translate(-50%, 0) scale(1)", opacity: 1, offset: .7 }, { transform: "translate(-50%, 0) scale(1.08, .9)" }, { transform: "translate(-50%, 0)" }], { duration: 420, easing: "cubic-bezier(.5,0,.8,.6)" });
    setTimeout(() => { sfx("knock"); shake(el, 5, 220); burst(x, y + 20, { count: 16, dist: 70, color: "#D8CCB4", glow: "#8A7A60" }); ripple(x, y + 20); }, 300);
    setTimeout(() => { sfx("crack"); anim(sag, [{ opacity: 1 }, { opacity: 0, transform: "translate(-50%, 10px) scale(1.2)" }], { duration: 300, fill: "forwards" }); }, 620);
    anim(img, [{ transform: "translate(-50%, 30px) scale(.4)", opacity: 0 }, { transform: "translate(-50%, -10px) scale(1.05)", opacity: 1, offset: .7 }, { transform: "translate(-50%, 0) scale(1)", opacity: 1 }], { duration: 520, delay: 640, easing: "cubic-bezier(.3,.7,.3,1)" });
    setTimeout(() => sfx("chime"), 700);
    // 点一下收回，返还一半薪火。
    tok.title = "点一下收回";
    tok.addEventListener("click", () => recall(u, tok));
  }
  BXY.UI.register("battle", { enter, leave() { if (tick) clearInterval(tick); if (tray) tray.destroy(); if (battle) battle.destroy(); tray = tick = battle = null; } });
})();
