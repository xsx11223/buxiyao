// 首页 = 窑场（方案 B：青花瓷器做大背景，右边一组玻璃磁贴）
(function () {
  const { $, $$, tilt, go, pt, resBar, masterHTML, anim } = BXY.UI;
  const P = BXY.Porcelain;

  // 周师傅按当前进度 lvNow 给出的精准提示语
  const GO_TIPS = {
    "1-1": "初寒来了。两种釉色同守路口，合力破甲。",
    "1-2": "飞灰鸦会越过路障。带上天球瓶或梅瓶，放到飞线旁的高台。",
    "1-3": "冻匣兵不怕普通攻击。瓷狮挡路，高台放葫芦瓶或玉壶春，用法术打它。",
    "2-1": "开春移窑中秀渡，泥蛙会跳过前排、絮蛾成群飞，先去 2-1「惊蛰」摸清春潮的脾气。",
    "2-2": "谷雨三路齐发，淋坯会扔泥让人受潮，带上净瓶及时冲干净。",
    "2-3": "早派重装拦住笋将，冒笋点鼓包时派地面瓷器站上去压住。",
    "2-4": "熄火石魔从坯房巷来。让重装和净瓶配合，夺火时集中打它，留 25 薪火封火。"
  };

  // 只为玩家亲手选中的镇窑器开转台。加载期间或不支持 WebGL 时保留原图。
  function exhibit(el, piece) {
    const panel = $(".home-collection", el), viewer = $(".home-turntable", panel);
    const life = new AbortController();
    let stand, drag;
    el.tearDown = () => { life.abort(); stand?.dispose(); };
    async function mount() {
      if (life.signal.aborted || !el.isConnected) return;
      try {
        stand = BXY.homeWare(viewer, BXY.UI.reduced);
        if (!await stand.show(piece) || life.signal.aborted) { stand.dispose(); return; }
      } catch {
        stand?.dispose();
        return;
      }
      panel.classList.add("live");
      viewer.tabIndex = 0;
      viewer.setAttribute("role", "button");
      viewer.setAttribute("aria-label", P.displayName(piece) + "，拖动或按左右键旋转，按回车赏瓷");
      const open = () => $(".keep", el).click();
      viewer.onpointerdown = e => {
        if (e.button !== 0 || drag) return;
        viewer.setPointerCapture(e.pointerId);
        drag = { id:e.pointerId, x:e.clientX, y:e.clientY, time:e.timeStamp, moved:0 };
        stand.grab();
      };
      viewer.onpointermove = e => {
        if (e.pointerId !== drag?.id) return;
        const dx = (e.clientX - drag.x) / BXY.UI.scale;
        drag.moved += Math.hypot(dx, (e.clientY - drag.y) / BXY.UI.scale);
        stand.turn(dx, e.timeStamp - drag.time);
        drag.x = e.clientX;
        drag.y = e.clientY;
        drag.time = e.timeStamp;
      };
      viewer.onpointerup = e => { if (e.pointerId === drag?.id && drag.moved < 6) open(); };
      viewer.onlostpointercapture = () => { drag = null; stand.release(); };
      viewer.onkeydown = e => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          stand.turn(e.key === "ArrowLeft" ? -32 : 32, 500);
          stand.release();
        }
      };
    }
    if (BXY.homeWare) mount();
    else window.addEventListener("bxy-battle-ready", mount, { once:true, signal:life.signal });
  }

  function enter(el) {
    const d = BXY.Save.data;
    const blanks = d.porcelains.filter(p => p.level === 0).length;
    const fired = d.porcelains.filter(p => p.level > 0);
    const hasGift=Object.keys(P.GIFTS).some(kind=>P.canClaim(d,kind));
    const canCai = fired.filter(p => p.level < 3).length;
    const team = d.team.filter(id => d.porcelains.some(p => p.id === id && p.level > 0));
    const kept=fired.find(x=>x.id===d.showpiece);
    const firstTen = !d.gacha.firstTenDone;
    // 下一步该点哪：首次十连 → 烧窑 → 编队 → 出战
    const lvNow = BXY.UI.levelNow(), L = BXY.UI.level(lvNow), ch = BXY.UI.chapterOf(lvNow);
    const lvFresh = fired.length && BXY.UI.LEVELS.some(l => BXY.UI.levelPlay(l.id) && !d.levels[l.id]);
    const next = firstTen ? "gacha" : blanks && !d.kiln.fired ? "kiln" : !team.length && fired.length ? "team" : lvFresh ? "go" : null;
    const tip = {
      gacha: "点「挑坯」领十件坯，烧成瓷器守窑。",
      kiln: "点「烧窑」。先烧四件，剩下的留在坯架上。",
      team: "点「编队」带上瓷器。地面拦怪，高台远射。",
      go: GO_TIPS[lvNow] || `${ch.no}「${ch.name}」的${L.foe}要来了，带上瓷器去守窑火。`
    }[next];
    const roleShort = id => { const p = d.porcelains.find(x => x.id === id); return p ? P.ROLES[p.role].short : ""; };
    const fallArt = L.chapter === 1 ? "assets/battle/l1_bg.webp" : "assets/battle/l2_bg.webp";
    const lvBg = L.art === fallArt ? `url('${L.art}')` : `url('${L.art}'), url('${fallArt}')`;

    el.innerHTML = `<img class="bg" src="assets/ui/bg/home.webp" alt=""><div class="shade"></div>
      <div class="logo"><div class="seal">窑</div><div><div class="name">不熄窑</div><div class="en">The Undying Kiln</div></div></div>
      ${resBar()}
      <div class="keep glassy"><div class="lab">镇窑</div><div><b>青花梅瓶</b><div class="stars">★★★★</div></div></div>
      <div class="tiles"><div class="tilt">
        <div class="tile scoop lit t-go ${next === "go" ? "next" : ""}" data-to="stages" data-hit data-quiet><div class="lv" style="background-image:${lvBg}"></div>
          <div class="tx"><h3>出战</h3><div class="en">Sortie · ${ch.no} · ${ch.season}</div><div class="lvname"><b>${BXY.UI.levelTitle(lvNow)}</b><span>${BXY.UI.levelLine(lvNow) || `${L.foe}来袭`}</span></div></div>
          <div class="go-btn"><svg class="icon"><use href="#i-go"/></svg></div><div class="rule"></div></div>
        <div class="tile scoop lit ${next === "gacha" ? "next" : ""}" data-to="gacha" data-hit data-quiet><div class="art"><img src="assets/ui/misc/tile_xiabo.webp" alt=""></div>
          <div class="tx"><h3>挑坯</h3><div class="en">Pick Clay</div><div class="st">${firstTen ? "首次十连 <i>免费</i>" : `十连 · 银两 <i>${P.COST.ten}</i>`}</div></div>
          ${firstTen ? '<div class="tag">首次必出金</div>' : ""}</div>
        <div class="tile scoop lit ${next === "kiln" ? "next" : ""}" data-to="kiln" data-hit data-quiet><div class="art"><img src="assets/ui/misc/tile_yao.webp" alt=""></div>
          <div class="tx"><h3>烧窑</h3><div class="en">Fire the Kiln</div><div class="st">${blanks ? `<i>${blanks}</i> 只坯待烧` : "坯架是空的"}</div></div>
          ${blanks ? '<div class="tag">可开烧</div>' : ""}</div>
        <div class="tile scoop lit" data-to="collection" data-hit data-quiet><div class="art"><img src="assets/ui/misc/tile_ku.webp" alt=""></div>
          <div class="tx"><h3>瓷器库</h3><div class="en">Collection</div><div class="st"><i>${fired.length}</i> 件${hasGift ? " · 师傅赠器待领" : canCai ? ` · <i>${canCai}</i> 件可彩烧` : ""}</div></div></div>
        <div class="tile scoop lit t-team ${next === "team" ? "next" : ""}" data-to="team" data-hit data-quiet>
          <div class="tx"><h3>编队</h3><div class="slots">${Array.from({ length: 8 }, (_, i) => team[i] ? `<span>${roleShort(team[i])}</span>` : '<span class="empty"></span>').join("")}</div></div>
          <div class="num">${team.length}<small> / 8</small></div></div>
      </div></div>
      ${tip ? masterHTML(tip, "home-m") : ""}`;

    if(kept){
      el.classList.add("has-piece");
      $(".bg",el).remove();
      $(".shade",el).insertAdjacentHTML("afterend",`<div class="home-collection"><img src="${P.img(kept).replace("/porcelain/","/unit/")}" alt=""><div class="home-turntable"></div></div>`);
      exhibit(el,kept);
      $(".keep b",el).textContent=P.displayName(kept);
      $(".keep .stars",el).textContent="★".repeat(kept.star);
    }
    if(fired.length){
      const keep=$(".keep",el);
      keep.classList.add("can-see");keep.tabIndex=0;keep.setAttribute("role","button");
      $(".stars",keep).insertAdjacentHTML("beforeend","<small>赏瓷　›</small>");
      keep.onclick=e=>{
        if(!BXY.UI.galleryAvailable){go("collection",{},pt(e));return;}
        go("gallery",{from:"home",uid:kept?.id||d.kiln.last||fired[0].id},pt(e));
      };
      keep.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();keep.click();}};
    }
    $$(".tile", el).forEach((t, i) => {
      tilt(t, { max: 5 });
      t.addEventListener("click", e => {
        const to = t.dataset.to, p = pt(e);
        BXY.UI.sfx("tok"); BXY.UI.burst(p.x, p.y, { count: 12, dist: 60 });
        if (to === "stages" && !BXY.Save.data.porcelains.some(x => x.level > 0)) { BXY.UI.toast("还没有烧成的瓷器，先去挑坯、烧窑"); return; }
        go(to, to === "team" ? {levelId:lvNow} : {}, p);
      });
      anim(t, [{ opacity: 0, transform: "translateX(40px)" }, { opacity: 1, transform: "none" }], { duration: 620, delay: 120 + i * 70, easing: "cubic-bezier(.2,.8,.25,1)", fill: "backwards" });
    });
    anim($(".logo", el), [{ opacity: 0, transform: "translateY(-10px)" }, { opacity: 1, transform: "none" }], { duration: 700, delay: 80, fill: "backwards" });
  }
  BXY.UI.register("home", { enter, leave(el) { el.tearDown?.(); } });
})();
