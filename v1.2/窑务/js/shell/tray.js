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
      const P = BXY.Porcelain;
      const where = u.place === "ground" ? "地面" : "高台";
      const cap = BXY.Formation?.capability(u.kind);
      const aim = cap?.priority ? "优先攻击空中敌人" : cap?.air ? "可对空，优先攻击靠近窑门的敌人" : u.role==="medic" ? "治疗友方瓷器，不参与攻击" : "仅攻击地面敌人";
      const description=P.displayName(p)+"，"+where+"，"+aim;
      c.setAttribute("aria-label",description+"，"+u.cost+" 薪火");
      c.insertAdjacentHTML("beforeend", `<span class="cost"><svg class="icon"><use href="#i-flame"/></svg><b>${u.cost}</b></span><div class="cd"><canvas></canvas></div>`);
      el.append(c);
      const cv = $(".cd canvas", c);
      S[u.uid] = { unit: u, card: c, description, state: "ready", cost: u.cost, cdEnd: 0, cdTotal: 1, cv, g: cv.getContext("2d", { willReadFrequently: true }), cdKey: "" };
      c.setAttribute("role","button");
      c.tabIndex=0;
      c.addEventListener("pointerdown", e => startDrag(e, u.uid));
      c.addEventListener("keydown", e => {
        if (!["Enter","Space"].includes(e.code) || e.repeat || selected) return;
        e.preventDefault(); e.stopPropagation(); select(u.uid);
      });
    });
    const canUse = uid => S[uid].state === "ready" && fire >= S[uid].cost;
    function refresh() {
      Object.values(S).forEach(s => {
        s.card.classList.toggle("poor", s.state === "ready" && fire < s.cost);
        s.card.classList.toggle("ok", s.state === "ready" && fire >= s.cost);
        if(s.card.dataset.state !== s.state || s.lastCost!==s.cost){
          s.card.dataset.state=s.state;s.lastCost=s.cost;
          const state={deployed:'在场',cooldown:'收回中',broken:'修复中'}[s.state]||s.cost+' 薪火';
          s.card.setAttribute('aria-label',s.description+'，'+state);
        }
      });
    }
    function flash(uid, why) {
      const s = S[uid]; if (!s) return;
      BXY.UI.shake(s.card, 4, 240); sfx("miss");
      if (why === "nofire") { const c = $(".cost", s.card); c.classList.remove("red"); void c.offsetWidth; c.classList.add("red"); }
    }
    // 所有跨元素的输入都随手势或场景释放。失焦、系统中断和双指触摸不能把旧卡留到下一局。
    let selected=null, drag=null, swallowing=null, closed=false;
    const ghostOf=s=>h("div","tghost",`<img src="${$(".art",s.card).src}" alt="">`);
    function cancel(){
      const job=drag || selected;
      if(!job)return;
      drag=selected=null;
      job.off(); job.ghost.remove();
      H.onCancel?.(job.uid);
    }
    function prepare(uid){
      if(closed || drag)return false;
      if(selected){
        const same=selected.uid===uid;
        cancel();
        if(same)return false;
      }
      const s=S[uid];
      if(s?.state==="deployed"){H.inspect?.(uid);return false;}
      if(!s || s.state!=="ready")return false;
      if(H.accepts && !H.accepts(uid))return false;
      if(!canUse(uid)){flash(uid,"nofire");return false;}
      H.onDragStart?.(uid);sfx("flip");
      return true;
    }
    function startDrag(e,uid){
      if(e.button!==0 || !e.isPrimary || !prepare(uid))return;
      e.preventDefault();
      const s=S[uid],p0=pt(e),ghost=ghostOf(s);
      container.append(ghost);
      s.card.classList.add("lifted");
      let moved=false;
      const controls=new AbortController(), {signal}=controls;
      drag={uid,ghost,off(){controls.abort();s.card.classList.remove("lifted");}};
      const move=ev=>{
        if(ev.pointerId!==e.pointerId)return;
        const p=pt(ev);
        if(!moved && Math.hypot(p.x-p0.x,p.y-p0.y)>=8)moved=true;
        ghost.style.transform=`translate(${p.x-44}px,${p.y-70}px)`;
        const r=H.onDragMove?.(uid,ev.clientX,ev.clientY);
        ghost.style.opacity=r?.overMap?0:1;
      };
      move(e);
      addEventListener("pointermove",move,{signal});
      addEventListener("pointercancel",ev=>{if(ev.pointerId===e.pointerId)cancel();},{signal});
      addEventListener("pointerup",ev=>{
        if(ev.pointerId!==e.pointerId)return;
        drag.off();drag=null;
        if(!moved)return enterSelect(uid,ghost);
        if(H.onDrop?.(uid,ev.clientX,ev.clientY)){ghost.remove();setState(uid,"deployed");return;}
        const b=s.card.getBoundingClientRect(),st=BXY.UI.stage.getBoundingClientRect(),sc=BXY.UI.scale;
        ghost.style.opacity=1;
        anim(ghost,[{transform:ghost.style.transform},{transform:`translate(${(b.left-st.left)/sc}px,${(b.top-st.top)/sc}px) scale(.9)`,opacity:0}],{duration:300,easing:"cubic-bezier(.34,1.56,.64,1)"});
        setTimeout(()=>ghost.remove(),300);
        H.onCancel?.(uid);
      },{signal});
    }
    function select(uid){
      if(!prepare(uid))return;
      const ghost=ghostOf(S[uid]); container.append(ghost);
      enterSelect(uid,ghost);H.onSelect?.(uid);
    }
    function enterSelect(uid,ghost){
      const s=S[uid];
      s.card.classList.add("picked");
      ghost.style.opacity=0;
      const controls=new AbortController(), {signal}=controls;
      selected={uid,ghost,off(){controls.abort();s.card.classList.remove("picked");}};
      function move(ev){
        if(!ev.isPrimary)return;
        const p=pt(ev);
        ghost.style.transform=`translate(${p.x-44}px,${p.y-70}px)`;
        const r=H.onDragMove?.(uid,ev.clientX,ev.clientY);
        ghost.style.opacity=r?.overMap||ev.pointerType==="touch"?0:.85;
      }
      addEventListener("pointermove",move,{signal});
      addEventListener("pointerdown",ev=>{
        if(ev.button!==0 || !ev.isPrimary || ev.target.closest?.(".tcard"))return;
        if(ev.target.closest?.("button, [data-back], .modal")){cancel();return;}
        ev.stopPropagation();ev.preventDefault();
        // 触屏没有 hover。手指落下即显示射程，滑动修正，松开后才进入选向。
        move(ev);
        addEventListener("pointercancel",e=>{if(e.pointerId===ev.pointerId)cancel();},{signal,capture:true});
        addEventListener("pointerup",e=>{
          if(e.pointerId!==ev.pointerId)return;
          e.stopPropagation();swallowClick();finishSelect(e.clientX,e.clientY);
        },{signal,capture:true});
      },{signal,capture:true});
    }
    function swallowClick(){
      // 仅拦截本次松手合成的 click，避免快速点击朝向键时被当成上一次操作。
      swallowing?.abort();
      const controls=swallowing=new AbortController();
      addEventListener("click",e=>{e.stopPropagation();e.preventDefault();controls.abort();},{capture:true,signal:controls.signal});
      setTimeout(()=>controls.abort(),0);
    }
    function finishSelect(x,y){
      const sel=selected;if(!sel)return;
      selected=null;sel.off();sel.ghost.remove();
      if(H.onDrop?.(sel.uid,x,y))setState(sel.uid,"deployed");
      else H.onCancel?.(sel.uid);
    }
    function onBlur(){cancel();}
    addEventListener("blur",onBlur);
    const onKey=e=>{if(e.key==="Escape")cancel();};
    addEventListener("keydown",onKey);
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
    function setFire(n) { if(fire===n)return;fire=n;refresh(); }
    refresh();
    return {
      el, setFire, setState, setCooldown, setCost, setTime, flash, cancel,
      choose(index){const u=units[index];if(u)select(u.uid);},
      get picked(){return selected?.uid;},finishSelect,
      destroy(){
        if(closed)return;
        closed=true;cancel();swallowing?.abort();
        removeEventListener("blur",onBlur);removeEventListener("keydown",onKey);
        clearInterval(cdTimer);el.remove();
      }
    };
  }
  BXY.UI.Tray = { mount };
})();
