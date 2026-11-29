// 编队：从烧成的瓷器里挑最多 8 件，顺序就是战斗托盘的顺序
(function () {
  const { $, $$, h, anim, pt, go, sfx, burst, resBar, topLeft, toast, masterHTML } = BXY.UI;
  const P = BXY.Porcelain;
  const MAX = 8;
  let root = null, team = [], roleF = "all", lvId = "1-1";   // lvId：这次打哪一关（选关传进来；直接从首页「编队」进来就用上次那关，11-30 第二关入口）   // roleF：按职业筛（11-29 夜用户：「编队的时候你可以加一个分类……哪些是狙……」）

  function enter(el, params = {}) {
    root = el;
    const d = BXY.Save.data;
    lvId = [params.levelId, d.lastLevel].find(id => id && BXY.UI.levelPlay(id)) || "1-1";
    const L = BXY.UI.level(lvId);
    team = d.team.filter(id => d.porcelains.some(p => p.id === id && p.level > 0)).slice(0, MAX);
    el.innerHTML = `<img class="bg tmbg" src="${L.bg}" alt=""><div class="tmshade"></div>${topLeft("编队", "Formation")}${resBar()}
      <div class="tabs tmtabs"></div><div class="tmlist"></div>
      <div class="tmside scoop"><div class="lvl"><small>出战</small><b>${BXY.UI.levelTitle(lvId)}</b><span>${BXY.UI.levelLine(lvId) || `${L.foe}来袭`}</span></div><div class="sum"></div>
        <button class="btn ghost sm" data-auto>一键编队</button></div>
      <div class="tmslots"></div>
      <button class="btn go" data-go>出战<svg class="icon" style="width:26px;height:26px"><use href="#i-go"/></svg></button>
      ${d.porcelains.some(p => p.level > 0) ? "" : masterHTML("还没有烧成的瓷器。先去挑坯、烧一窑。", "tm-m")}`;
    $("[data-auto]", el).addEventListener("click", auto);
    $("[data-go]", el).addEventListener("click", e => {
      if (!team.length) { toast("至少带一件瓷器"); BXY.UI.shake($(".tmslots", root), 6); return; }
      BXY.Save.mut(dd => { dd.team = team.slice(); dd.lastLevel = lvId; });
      go("battle", { levelId: lvId }, pt(e));
    });
    list(); slots();
  }
  function tabs(fired) {
    const roleOf = p => P.KINDS[p.kind].role, n = k => k === "all" ? fired.length : fired.filter(p => roleOf(p) === k).length;
    const box = $(".tmtabs", root);
    box.innerHTML = [["all", "全部"], ...Object.entries(P.ROLES).map(([k, r]) => [k, r.name])].map(([k, nm]) =>
      `<button class="tab ${k === roleF ? "on" : ""} ${n(k) ? "" : "none"}" data-r="${k}"${k === "all" ? "" : ` data-tip="${BXY.Guide ? BXY.Guide.ROLE_DO[k] : ""}"`}>${nm}<small>${n(k)}</small></button>`).join("");
    $$(".tab", box).forEach(t => t.addEventListener("click", () => { if (roleF === t.dataset.r) return; roleF = t.dataset.r; sfx("flip"); list(); }));
  }
  function list() {
    const d = BXY.Save.data, box = $(".tmlist", root);
    const fired = d.porcelains.filter(p => p.level > 0);
    tabs(fired);
    const all = fired.filter(p => roleF === "all" || P.KINDS[p.kind].role === roleF).sort((a, b) => b.star - a.star || b.level - a.level);
    box.innerHTML = "";
    if (fired.length && !all.length) box.innerHTML = `<div class="kuempty">还没有${P.ROLES[roleF].name}瓷器</div>`;
    all.forEach((p, i) => {
      const c = BXY.Card.el(p, { w: 118 });
      const k = team.indexOf(p.id);
      if (k >= 0) { c.classList.add("dim"); c.insertAdjacentHTML("beforeend", `<span class="badge">第 ${k + 1} 位</span>`); }
      const s = P.stats(p);
      c.insertAdjacentHTML("beforeend", `<span class="cost"><svg class="icon"><use href="#i-flame"/></svg>${s.cost}</span>`);
      c.addEventListener("click", e => toggle(p.id, c, pt(e)));
      box.append(c);
      anim(c, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], { duration: 360, delay: Math.min(i, 16) * 25, fill: "backwards" });
    });
    if (!all.length) box.innerHTML = `<div class="kuempty">没有烧成的瓷器<button class="btn sm" data-k>去烧窑</button></div>`, $("[data-k]", box).onclick = e => go("kiln", {}, pt(e));
  }
  function slots() {
    const d = BXY.Save.data, box = $(".tmslots", root);
    box.innerHTML = "";
    for (let i = 0; i < MAX; i++) {
      const id = team[i], p = id && d.porcelains.find(x => x.id === id);
      const s = h("div", "tslot" + (p ? " full" : ""), `<span class="no">${i + 1}</span>`);
      if (p) {
        const c = BXY.Card.el(p, { w: 96, hideLv: true });
        c.insertAdjacentHTML("beforeend", `<span class="cost"><svg class="icon"><use href="#i-flame"/></svg>${P.stats(p).cost}</span>`);
        c.addEventListener("click", e => toggle(id, c, pt(e)));
        s.append(c);
      }
      box.append(s);
    }
    // 汇总：总薪火、地面 / 高台、职业
    const ps = team.map(id => d.porcelains.find(x => x.id === id));
    const cost = ps.reduce((a, p) => a + P.stats(p).cost, 0);
    const ground = ps.filter(p => BXY.UI.placeOf(p.kind) === "ground").length;   // 站位按器型（11-30 灯笼尊是狙击但站路上）
    const roles = Object.keys(P.ROLES).map(r => `<span class="${ps.some(p => p.role === r) ? "on" : ""}">${P.ROLES[r].name}</span>`).join("");
    $(".sum", root).innerHTML = `<div class="row"><span>件数</span><b class="num">${team.length}<small> / ${MAX}</small></b></div>
      <div class="row"><span>薪火合计</span><b class="num">${cost}</b></div>
      <div class="row"><span>地面 · 高台</span><b class="num">${ground} · ${team.length - ground}</b></div>
      <div class="roles">${roles}</div>
      ${team.length && !ps.some(p => p.role === "vanguard") ? '<p class="warn">没带先锋，开局薪火会很紧</p>' : ""}
      ${team.length && !ps.some(p => p.role === "sniper") ? '<p class="warn">没带狙击，飞灰鸦会漏过去</p>' : ""}`;
    $("[data-go]", root).classList.toggle("breathe", team.length > 0);
  }
  function toggle(id, card, p) {
    const k = team.indexOf(id);
    if (k >= 0) { team.splice(k, 1); sfx("flip"); }
    else {
      if (team.length >= MAX) { toast("最多带 8 件"); BXY.UI.shake(card, 5); return; }
      team.push(id); sfx("tok"); burst(p.x, p.y, { count: 10, dist: 40 });
      // 卡飞进托盘的那一格
      const ghost = card.cloneNode(true); ghost.classList.add("flyer");
      const r = card.getBoundingClientRect(), st = BXY.UI.stage.getBoundingClientRect(), sc = BXY.UI.scale;
      ghost.style.left = (r.left - st.left) / sc + "px"; ghost.style.top = (r.top - st.top) / sc + "px";
      root.append(ghost);
      const tx = 248 + (team.length - 1) * 118, ty = 718;
      anim(ghost, [{ transform: "none", opacity: 1 }, { transform: `translate(${tx - (r.left - st.left) / sc}px, ${ty - (r.top - st.top) / sc}px) scale(.81)`, opacity: .2 }], { duration: 380, easing: "cubic-bezier(.5,0,.3,1)" });
      setTimeout(() => ghost.remove(), 380);
    }
    BXY.Save.mut(d => { d.team = team.slice(); });
    setTimeout(() => { list(); slots(); }, k >= 0 ? 0 : 300);
  }
  // 一键编队：每个职业先挑最强的一件，再按强度补满
  function auto() {
    const d = BXY.Save.data;
    const all = d.porcelains.filter(p => p.level > 0);
    const power = p => { const s = P.stats(p); return s.hp + s.atk * 3 + s.def * 2; };
    const pick = [];
    Object.keys(P.ROLES).forEach(r => { const best = all.filter(p => p.role === r).sort((a, b) => power(b) - power(a))[0]; if (best) pick.push(best.id); });
    all.filter(p => !pick.includes(p.id)).sort((a, b) => power(b) - power(a)).forEach(p => { if (pick.length < MAX) pick.push(p.id); });
    // 托盘顺序：先锋、重装、狙击、术师、医疗
    const order = Object.keys(P.ROLES);
    team = pick.map(id => d.porcelains.find(p => p.id === id)).sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role)).map(p => p.id);
    BXY.Save.mut(dd => { dd.team = team.slice(); });
    sfx("chime"); list(); slots();
    $$(".tslot .card", root).forEach((c, i) => anim(c, [{ transform: "translateY(30px) scale(.8)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, delay: i * 50, easing: "cubic-bezier(.34,1.56,.64,1)", fill: "backwards" }));
  }
  BXY.UI.register("team", { enter });
})();
