// 首页 = 窑场（方案 B：青花瓷器做大背景，右边一组玻璃磁贴）
(function () {
  const { $, $$, h, tilt, go, pt, resBar, masterHTML, anim } = BXY.UI;
  const P = BXY.Porcelain;

  function enter(el) {
    const d = BXY.Save.data;
    const blanks = d.porcelains.filter(p => p.level === 0).length;
    const fired = d.porcelains.filter(p => p.level > 0);
    const canCai = fired.filter(p => p.level < 3).length;
    const team = d.team.filter(id => d.porcelains.some(p => p.id === id && p.level > 0));
    const firstTen = !d.gacha.firstTenDone;
    // 下一步该点哪：首次十连 → 烧窑 → 编队 → 出战
    // 出战磁贴指哪一关：开了还没打过的最前一关，都打过就上次打的（11-30 第二关入口）
    const lvNow = BXY.UI.levelNow(), L = BXY.UI.level(lvNow), lvFresh = fired.length && BXY.UI.LEVELS.some(l => BXY.UI.levelPlay(l.id) && !d.levels[l.id]);
    const next = firstTen ? "gacha" : blanks && !d.kiln.fired ? "kiln" : !team.length && fired.length ? "team" : lvFresh ? "go" : null;
    const T = (k, dft) => (BXY.COPY && BXY.COPY[k]) || dft;
    const tip = { gacha: "先去挑坯。第一次十连不要钱，五样器型都会有。", kiln: "坯挑好了，趁窑热，去烧第一窑。", team: "瓷器出窑了，挑几件编进队里。",
      go: lvNow === "1-1" ? "寒潮要来了，带上瓷器去守窑火。" : T("master.home.level2", "第一关守住了。开春了，第二关的春潮也要来了。") }[next];
    const roleShort = id => { const p = d.porcelains.find(x => x.id === id); return p ? P.ROLES[p.role].short : ""; };

    el.innerHTML = `<img class="bg" src="assets/ui/bg/home.webp" alt=""><div class="shade"></div>
      <div class="logo"><div class="seal">窑</div><div><div class="name">不熄窑</div><div class="en">The Undying Kiln</div></div></div>
      ${resBar()}
      <div class="keep glassy"><div class="lab">镇窑</div><div><b>青花梅瓶</b><div class="stars">★★★★</div></div></div>
      <div class="tiles"><div class="tilt">
        <div class="tile scoop lit t-go ${next === "go" ? "next" : ""}" data-to="stages" data-hit data-quiet><div class="lv"${lvNow === "1-1" ? "" : ` style="background-image:url('${L.art}')"`}></div>
          <div class="tx"><h3>出战</h3><div class="en">Sortie</div><div class="lvname"><b>${BXY.UI.levelTitle(lvNow)}</b><span>${BXY.UI.levelLine(lvNow) || `${L.foe}来袭`}</span></div></div>
          <div class="go-btn"><svg class="icon"><use href="#i-go"/></svg></div><div class="rule"></div></div>
        <div class="tile scoop lit ${next === "gacha" ? "next" : ""}" data-to="gacha" data-hit data-quiet><div class="art"><img src="assets/ui/misc/tile_xiabo.webp" alt=""></div>
          <div class="tx"><h3>挑坯</h3><div class="en">Pick Clay</div><div class="st">${firstTen ? "首次十连 <i>免费</i>" : `十连 · 银两 <i>${P.COST.ten}</i>`}</div></div>
          ${firstTen ? '<div class="tag">首次必出金</div>' : ""}</div>
        <div class="tile scoop lit ${next === "kiln" ? "next" : ""}" data-to="kiln" data-hit data-quiet><div class="art"><img src="assets/ui/misc/tile_yao.webp" alt=""></div>
          <div class="tx"><h3>烧窑</h3><div class="en">Fire the Kiln</div><div class="st">${blanks ? `<i>${blanks}</i> 只坯待烧` : "坯架是空的"}</div></div>
          ${blanks ? '<div class="tag">可开烧</div>' : ""}</div>
        <div class="tile scoop lit" data-to="collection" data-hit data-quiet><div class="art"><img src="assets/ui/misc/tile_ku.webp" alt=""></div>
          <div class="tx"><h3>瓷器库</h3><div class="en">Collection</div><div class="st"><i>${fired.length}</i> 件${canCai ? ` · <i>${canCai}</i> 件可彩烧` : ""}</div></div></div>
        <div class="tile scoop lit t-team ${next === "team" ? "next" : ""}" data-to="team" data-hit data-quiet>
          <div class="tx"><h3>编队</h3><div class="slots">${Array.from({ length: 8 }, (_, i) => team[i] ? `<span>${roleShort(team[i])}</span>` : '<span class="empty"></span>').join("")}</div></div>
          <div class="num">${team.length}<small> / 8</small></div></div>
      </div></div>
      ${tip ? masterHTML(tip, "home-m") : ""}`;

    $$(".tile", el).forEach((t, i) => {
      tilt(t, { max: 5 });
      t.addEventListener("click", e => {
        const to = t.dataset.to, p = pt(e);
        BXY.UI.sfx("tok"); BXY.UI.burst(p.x, p.y, { count: 12, dist: 60 });
        if (to === "stages" && !BXY.Save.data.porcelains.some(x => x.level > 0)) { BXY.UI.toast("还没有烧成的瓷器，先去挑坯、烧窑"); return; }
        go(to, {}, p);
      });
      anim(t, [{ opacity: 0, transform: "translateX(40px)" }, { opacity: 1, transform: "none" }], { duration: 620, delay: 120 + i * 70, easing: "cubic-bezier(.2,.8,.25,1)", fill: "backwards" });
    });
    anim($(".logo", el), [{ opacity: 0, transform: "translateY(-10px)" }, { opacity: 1, transform: "none" }], { duration: 700, delay: 80, fill: "backwards" });
  }
  BXY.UI.register("home", { enter });
})();
