// 战斗底栏托盘：卡和局外同一种卡，缩小。托盘归界面对话；接线、格子高亮、3D 预览、落地演出归战斗
// （分工和接口见 docs/重做/协作_1128晚_总控回界面.md）。
//
// const tray = BXY.UI.Tray.mount(容器, BattleUnit[], {
//   onDragStart(uid) {},
//   onDragMove(uid, clientX, clientY) { return { overMap: true } },  // overMap 为真时托盘藏起跟手的剪影，由战斗画 3D 预览
//   onDrop(uid, clientX, clientY) { return true },                   // 返回 false：放不下，卡弹回托盘
//   onCancel(uid) {}
// });
// tray.setFire(n)  tray.setState(uid, 'ready'|'deployed'|'cooldown'|'broken')  tray.setCooldown(uid, 秒)
// tray.setCost(uid, n)  tray.flash(uid, 'nofire')  tray.setTime(局内秒，每帧给；冷却读秒跟着它走)  tray.destroy()
// 坐标都是浏览器视口坐标（clientX / clientY）。
(function () {
  const { $, h, anim, pt, sfx } = BXY.UI;
  function mount(container, units, H = {}) {
    const el = h("div", "tray");
    container.append(el);
    const S = {};   // uid -> { unit, card, state, cost, cdEnd, cdTotal }
    let fire = 0;
    units.forEach(u => {
      const p = { id: u.uid, kind: u.kind, level: u.level, glaze: u.glaze, grade: u.grade };
      const c = BXY.Card.el(p, { w: 110, hideLv: true, noTilt:true, battle:u });
      c.dataset.glaze=u.glaze;
      c.classList.add("tcard");
      const P = BXY.Porcelain, attack = P.attackOf(u.kind), skill = P.skillOf(u.kind), trait = P.traitText(u);
      const describe = x => x && `<b>${x.name}</b>　${x.desc.replaceAll("寒潮", "敌人")}`;
      const where = u.place === "ground" ? "地面" : "高台";
      c.dataset.tip = [`<b>${P.displayName(p)}</b>　${where} · ${P.ROLES[P.KINDS[p.kind].role].name} · ${P.GRADES[p.grade]?.name || ""}`, ...[attack, skill, trait].map(describe)].filter(Boolean).join("<br>");
      c.insertAdjacentHTML("beforeend", `<span class="cost"><svg class="icon"><use href="#i-flame"/></svg><b>${u.cost}</b></span><div class="cd"><canvas></canvas></div>`);
      el.append(c);
      const cv = $(".cd canvas", c);
      S[u.uid] = { unit: u, card: c, state: "ready", cost: u.cost, cdEnd: 0, cdTotal: 1, cv, g: cv.getContext("2d", { willReadFrequently: true }), cdKey: "" };
      c.addEventListener("pointerdown", e => startDrag(e, u.uid));
    });
    const canUse = uid => S[uid].state === "ready" && fire >= S[uid].cost;
    function refresh() {
      Object.values(S).forEach(s => {
        s.card.classList.toggle("poor", s.state === "ready" && fire < s.cost);
        s.card.classList.toggle("ok", s.state === "ready" && fire >= s.cost);
        if(s.card.dataset.state !== s.state) s.card.dataset.state = s.state;
      });
    }
    function flash(uid, why) {
      const s = S[uid]; if (!s) return;
      BXY.UI.shake(s.card, 4, 240); sfx("miss");
      if (why === "nofire") { const c = $(".cost", s.card); c.classList.remove("red"); void c.offsetWidth; c.classList.add("red"); }
    }
    // 两种放法：按住拖到格子上；或者点一下卡（选中，卡抬起来），再点格子。
    // 11-29 夜用户：「点这个卡片老是容易没有反应或者需要点击两下」——原来只认拖，点一下松开等于原地放下，卡又弹回去。
    let selected = null;
    function startDrag(e, uid) {
      if(H.accepts && !H.accepts(uid))return;
      if (selected) { const same = selected.uid === uid; cancelSelect(); if (same) return; }
      const s = S[uid];
      if (s.state !== "ready") return;
      if (fire < s.cost) return flash(uid, "nofire");
      e.preventDefault();
      const p0 = pt(e);
      let moved = false;
      const ghost = h("div", "tghost", `<img src="${$(".art",s.card).src}" alt="">`);
      container.append(ghost);
      s.card.classList.add("lifted");
      H.onDragStart && H.onDragStart(uid);
      sfx("flip");
      const move = ev => {
        const p = pt(ev);
        if (!moved && Math.hypot(p.x - p0.x, p.y - p0.y) >= 8) moved = true;
        ghost.style.transform = `translate(${p.x - 44}px, ${p.y - 70}px)`;
        const r = H.onDragMove ? H.onDragMove(uid, ev.clientX, ev.clientY) : null;
        ghost.style.opacity = r && r.overMap ? 0 : 1;
      };
      move(e);
      const up = ev => {
        removeEventListener("pointermove", move); removeEventListener("pointerup", up);
        s.card.classList.remove("lifted");
        if (!moved) return enterSelect(uid, ghost);
        const ok = H.onDrop ? H.onDrop(uid, ev.clientX, ev.clientY) : false;
        if (ok) { ghost.remove(); setState(uid, "deployed"); return; }
        // 放不下：剪影飞回托盘里那张卡
        const b = s.card.getBoundingClientRect(), st = BXY.UI.stage.getBoundingClientRect(), sc = BXY.UI.scale;
        ghost.style.opacity = 1;
        anim(ghost, [{ transform: ghost.style.transform }, { transform: `translate(${(b.left - st.left) / sc}px, ${(b.top - st.top) / sc}px) scale(.9)`, opacity: .3 }], { duration: 300, easing: "cubic-bezier(.34,1.56,.64,1)" });
        setTimeout(() => ghost.remove(), 300);
        H.onCancel && H.onCancel(uid);
      };
      addEventListener("pointermove", move); addEventListener("pointerup", up);
    }
    // 点一下选中：剪影跟着鼠标，地图上照样有战斗画的预览；再点一下地图就放（松手时才放，免得朝向键刚出来就被这一下点到）
    function enterSelect(uid, ghost) {
      const s = S[uid];
      s.card.classList.add("picked");
      ghost.style.opacity = .85;
      sfx("tok");
      const move = ev => {
        const p = pt(ev);
        ghost.style.transform = `translate(${p.x - 44}px, ${p.y - 70}px)`;
        const r = H.onDragMove ? H.onDragMove(uid, ev.clientX, ev.clientY) : null;
        ghost.style.opacity = r && r.overMap ? 0 : .85;
      };
      const down = ev => {
        if (ev.button !== 0) return;
        const t = ev.target && ev.target.closest ? ev.target : null;
        if (t && t.closest(".tcard")) return;                                  // 点托盘里的卡：交给 startDrag（同一张就取消，别的就换一张）
        if (t && t.closest("button, [data-back], .modal")) { cancelSelect(); return; }   // 倍速、暂停这些按钮照常用
        ev.stopPropagation(); ev.preventDefault();
        const x = ev.clientX, y = ev.clientY;
        const up = e2 => { removeEventListener("pointerup", up, true); e2.stopPropagation(); swallowClick(); finishSelect(uid, x, y); };
        addEventListener("pointerup", up, true);
      };
      const key = ev => { if (ev.key === "Escape") cancelSelect(); };
      addEventListener("pointermove", move); addEventListener("pointerdown", down, true); addEventListener("keydown", key);
      selected = { uid, ghost, off() { removeEventListener("pointermove", move); removeEventListener("pointerdown", down, true); removeEventListener("keydown", key); s.card.classList.remove("picked"); } };
    }
    function swallowClick() {
      const f = e => { e.stopPropagation(); e.preventDefault(); removeEventListener("click", f, true); };
      addEventListener("click", f, true); setTimeout(() => removeEventListener("click", f, true), 400);
    }
    function finishSelect(uid, x, y) {
      const sel = selected; if (!sel) return; selected = null; sel.off(); sel.ghost.remove();
      const ok = H.onDrop ? H.onDrop(uid, x, y) : false;
      if (ok) { setState(uid, "deployed"); return; }
      H.onCancel && H.onCancel(uid);
    }
    function cancelSelect() {
      const sel = selected; if (!sel) return; selected = null; sel.off(); sel.ghost.remove();
      H.onCancel && H.onCancel(sel.uid);
    }
    // 冷却读秒用哪个钟：战斗每帧 setTime(局内秒)，读秒跟着局内时间走（暂停停、二倍速快、拖卡慢放慢），能放上去以战斗说的为准；
    // 没人给时间（局外的占位战斗）就用真实时间，读秒归零托盘自己亮。11-30 总控：原来一律用真实时间，暂停时读秒照走、归零了却放不上去
    let gameT = null;
    const clock = () => gameT != null ? gameT : performance.now() / 1000;
    function setTime(t) { gameT = t; }
    function setState(uid, st) {
      const s = S[uid]; if (!s) return;
      if (st === "ready" && (s.state === "cooldown" || s.state === "broken")) sfx("chime");
      s.state = st;
      s.card.getAnimations().forEach(a => a.cancel());
      if (st === "deployed") anim(s.card, [{ transform: "translateY(-6px)" }, { transform: "translateY(5px)" }], { duration: 230, fill: "forwards" });
      if (st === "cooldown" || st === "broken") paintCd(s);
      refresh();
    }
    // 冷却遮罩：从 12 点顺时针一块深色扇形是还剩的时间，中间读秒。画在一张 2D 画布里，浏览器用 CPU 画，显卡只多贴一张图。
    // 11-30 总控派：原来是 CSS 的 conic-gradient 背景 + 读秒 text-shadow 模糊，全局第一次显示时显卡要现编绘制管线，
    // 冷启动卡一下（battle_dev 实测 121 毫秒：锥形渐变约 90、模糊阴影约 20；正式流程 115 毫秒）。样子照原来的 CSS 画。
    const CD_FONT = '600 30px "Cormorant Garamond", serif';
    const CD_INK = getComputedStyle(document.documentElement).getPropertyValue("--paper").trim() || "#F3EFE7";
    if (document.fonts && document.fonts.load) document.fonts.load(CD_FONT).catch(() => {});
    function paintCd(s) {
      const W = s.card.offsetWidth, H = s.card.offsetHeight; if (!W || !H) return;
      const left = Math.max(0, s.cdEnd - clock()), n = Math.max(1, Math.ceil(left));   // 还没能放就不显示 0
      const p = s.cdTotal > 0 ? Math.min(1, left / s.cdTotal) : 0;
      const k = Math.min(4, (window.devicePixelRatio || 1) * (BXY.UI.scale || 1));   // 舞台缩放 × 屏幕倍率，画布按实际像素画，不糊
      const pw = Math.round(W * k), ph = Math.round(H * k), key = `${pw}x${ph}|${p.toFixed(3)}|${n}`;
      if (key === s.cdKey) return;
      s.cdKey = key;
      const cv = s.cv, g = s.g;
      if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, pw, ph); g.setTransform(k, 0, 0, k, 0, 0);
      g.save();
      // 扇面只盖住器物，保留器名与部署位置，避免在场时把同类器物认错。
      const frameH=H-46, cy=frameH*.58;
      g.beginPath(); g.roundRect(2, 2, W-4, frameH-2, [W/2-2,W/2-2,2,2]); g.clip();
      g.fillStyle = "rgba(6,14,28,.24)"; g.fillRect(0, 0, W, frameH);
      if (p > 0) {
        const cx = W / 2, a0 = -Math.PI / 2;
        g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, Math.hypot(W, H), a0, a0 + p * Math.PI * 2); g.closePath();
        g.fillStyle = "rgba(6,15,27,.57)"; g.fill();
      }
      g.restore();
      // 读秒：原来是格子居中的一行字、text-shadow: 0 2px 6px #000。画布的阴影不跟着缩放走，要自己乘 k
      g.font = CD_FONT; g.textAlign = "center"; g.textBaseline = "alphabetic";
      const m = g.measureText(String(n)), A = m.fontBoundingBoxAscent || 24, D = m.fontBoundingBoxDescent || 8;
      g.shadowColor = "#000"; g.shadowOffsetX = 0; g.shadowOffsetY = 2 * k; g.shadowBlur = 6 * k;
      g.fillStyle = CD_INK; g.fillText(String(n), W / 2, cy + (A - D) / 2);
      g.shadowColor = "transparent";
    }
    const cdTimer = setInterval(() => {
      const now = clock();
      Object.values(S).forEach(s => {
        if (s.state !== "cooldown" && s.state !== "broken") return;
        paintCd(s);
        if (gameT == null && s.cdEnd - now <= 0) setState(s.unit.uid, "ready");   // 有战斗给时间时，等战斗说能放（它发 ready）
      });
    }, 200);
    function setCooldown(uid, sec) { const s = S[uid]; if (!s) return; s.cdEnd = clock() + sec; s.cdTotal = sec; if (s.state !== "broken") setState(uid, "cooldown"); else paintCd(s); }
    function setCost(uid, n) { const s = S[uid]; if (!s) return; s.cost = n; $(".cost b", s.card).textContent = n; refresh(); }
    function setFire(n) { fire = n; refresh(); }
    refresh();
    return { el, setFire, setState, setCooldown, setCost, setTime, flash, destroy() { clearInterval(cdTimer); el.remove(); } };
  }
  BXY.UI.Tray = { mount };
})();
