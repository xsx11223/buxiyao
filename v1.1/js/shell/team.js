// 编队：从烧成的瓷器里挑最多 8 件，顺序就是战斗托盘的顺序
(function () {
  const { $, $$, h, anim, pt, go, sfx, burst, resBar, topLeft, toast, masterHTML } = BXY.UI;
  const P = BXY.Porcelain;
  const MAX = 8;
  let root = null, team = [], roleF = "all", lvId = "1-1";

  // 按当前关卡数据动态分析敌人特性，供侧栏精准告警
  function levelNeeds(id) {
    const LD = window.BXY && BXY.LevelData && BXY.LevelData[id];
    if (!LD || !LD.enemies) {
      return { fly: false, flyName: "", highDef: false, rangedOrElite: false, damp: false, tightFire: true };
    }
    const E = LD.enemies;
    const active = new Set();
    (LD.waves || []).forEach(w => {
      const k = Array.isArray(w) ? w[3] : w.enemy;
      if (E[k] && !E[k].pending) active.add(k);
    });
    (LD.sprouts || []).forEach(s => {
      if (E[s.enemy] && !E[s.enemy].pending) active.add(s.enemy);
    });
    const foes = [...active].map(k => E[k]);
    const flyFoe = foes.find(e => e.fly);
    const jump = foes.some(e => e.jump);
    const lanes = new Set();
    for (const w of LD.waves || []) {
      const key = Array.isArray(w) ? w[3] : w.enemy;
      if (active.has(key) && !E[key].fly) lanes.add(Array.isArray(w) ? w[2] : w.exit);
    }
    const crossfire = !!flyFoe && jump && lanes.size >= 3;
    return {
      jump, crossfire,
      ground: jump ? (LD.sprouts?.length ? 4 : lanes.size >= 3 ? 3 : 2) : 1,
      fly: !!flyFoe,
      flyName: flyFoe ? flyFoe.name : "会飞的敌人",
      highDef: foes.some(e => (e.def || 0) >= 300),
      rangedOrElite: foes.some(e => e.attack === "ranged" || e.kind === "elite"),
      damp: foes.some(e => !!e.damp),
      tightFire: (LD.fire0 != null ? LD.fire0 : 10) <= 10
    };
  }

  // 先覆盖关键职责，再比较同一职责内的强度。逐件选取，库存不足时允许用现有瓷器补位。
  function recommend(all, id, focusId) {
    const n = levelNeeds(id), roles = Object.keys(P.ROLES);
    const pool = all.filter(p => p.level > 0).map(p => {
      const s = P.stats(p);
      return { p, role: P.KINDS[p.kind].role, ground: BXY.UI.placeOf(p.kind) === "ground",
        power: s.hp + s.atk * 3 + s.def * 2, cost: s.cost };
    }).sort((a,b) => Number(b.p.id === focusId) - Number(a.p.id === focusId) || b.power - a.power || a.cost - b.cost);
    const picked = [];
    function take(test) {
      const i = pool.findIndex(test);
      if (i < 0 || picked.length >= MAX) return false;
      picked.push(pool.splice(i, 1)[0]);
      return true;
    }
    const role = r => take(x => x.role === r);
    for (const r of roles) {
      if (r==='sniper' && n.fly && take(x=>x.role==='sniper' && !x.ground)) continue;
      role(r);
    }
    if (n.crossfire && !take(x => x.role === "sniper" && !x.ground)) role("caster");
    while (picked.filter(x => x.ground).length < n.ground) {
      if (!take(x => x.ground)) break;
    }
    if (n.highDef) role("caster");
    if (n.jump && picked.filter(x => !x.ground && x.role !== "medic").length < 3)
      take(x => !x.ground && x.role !== "medic");
    picked.push(...pool.slice(0, MAX - picked.length));
    return picked.sort((a,b) => roles.indexOf(a.role) - roles.indexOf(b.role)).map(x => x.p.id);
  }
  BXY.Formation = { recommend, levelNeeds };

  const learning=()=>lvId==='1-1'&&!BXY.Save.data.flags.battleGuide11&&!BXY.Save.data.levels['1-1']?.cleared;
  function starterProblem(ps) {
    if(!learning())return '';
    const [a,b]=BXY.Firing.openingPair(ps),all=BXY.Save.data.porcelains.filter(p=>p.level>0);
    const [front,back]=BXY.Firing.openingPair(all);
    if(!a&&front)return '需要挡路的瓷器。点「一键编队」带上'+P.displayName(front)+'。';
    if(!b&&back)return '需要高台火力。点「一键编队」带上'+P.displayName(back)+'。';
    if(a&&b&&a.glaze===b.glaze&&front&&back&&front.glaze!==back.glaze)return '换一对不同釉色才能合击。点「一键编队」配好两色。';
    return '';
  }
  function advised(d,focusId){
    const ids=recommend(d.porcelains,lvId,focusId);
    if(!learning())return ids;
    const pool=d.porcelains.filter(p=>p.level>0).sort((a,b)=>Number(b.role==='sniper')-Number(a.role==='sniper')||b.star-a.star);
    const pair=BXY.Firing.openingPair(pool).filter(Boolean).map(x=>x.id);
    return [...new Set([...pair,...ids])].slice(0,MAX);
  }

  function enter(el, params = {}) {
    root = el;
    const d = BXY.Save.data;
    lvId = [params.levelId, d.lastLevel].find(id => id && BXY.UI.levelPlay(id)) || "1-1";
    const L = BXY.UI.level(lvId), ch = BXY.UI.chapterOf(lvId);
    const backTo = params.from || "home";
    const fallBg = L.chapter === 1 ? "assets/battle/l1_bg.webp" : "assets/battle/l2_bg.webp";
    team = d.team.filter(id => d.porcelains.some(p => p.id === id && p.level > 0)).slice(0, MAX);
    roleF = "all";
    if ((params.focusId || learning()) && !team.length) team = advised(d,params.focusId);
    el.innerHTML = `<img class="bg tmbg" src="${L.bg}" onerror="this.onerror=null;this.src='${fallBg}'" alt=""><div class="tmshade"></div>${topLeft("编队", "Formation", backTo)}${resBar()}
      <div class="tabs tmtabs"></div><div class="tmlist"></div>
      <div class="tmside scoop"><div class="lvl"><small>${ch.no} · ${ch.season} · ${ch.name}</small><b>${BXY.UI.levelTitle(lvId)}</b><span>${BXY.UI.levelLine(lvId) || `${L.foe}来袭`}</span></div><div class="sum"></div>
        <button class="btn ghost sm" data-auto>一键编队</button></div>
      <div class="tmslots"></div>
      <button class="btn go" data-go>出战<svg class="icon" style="width:26px;height:26px"><use href="#i-go"/></svg></button>
      ${d.porcelains.some(p => p.level > 0) ? "" : masterHTML("还没有烧成的瓷器。先去挑坯、烧一窑。", "tm-m")}`;
    $("[data-auto]", el).addEventListener("click", () => auto(params.focusId));
    $("[data-go]", el).addEventListener("click", e => {
      if (!team.length) { toast("至少带一件瓷器"); BXY.UI.shake($(".tmslots", root), 6); return; }
      const problem=starterProblem(team.map(id=>d.porcelains.find(p=>p.id===id)).filter(Boolean));
      if(problem){toast(problem);return;}
      BXY.Save.mut(dd => { dd.team = team.slice(); dd.lastLevel = lvId; });
      go("battle", { levelId: lvId }, pt(e));
    });
    list(); slots();
  }
  function tabs(fired) {
    const roleOf = p => P.KINDS[p.kind].role, n = k => k === "all" ? fired.length : fired.filter(p => roleOf(p) === k).length;
    const box = $(".tmtabs", root);
    box.innerHTML = [["all", "全部"], ...P.roleEntries(BXY.Save.data).map(([k, r]) => [k, r.name])].map(([k, nm]) =>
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
    if (!fired.length) box.innerHTML = `<div class="kuempty">没有烧成的瓷器<button class="btn sm" data-k>去烧窑</button></div>`, $("[data-k]", box).onclick = e => go("kiln", {}, pt(e));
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
    // 汇总：总薪火、地面 / 高台、职业、按当前关卡动态检测的配队提醒
    const ps = team.map(id => d.porcelains.find(x => x.id === id)).filter(Boolean);
    const cost = ps.reduce((a, p) => a + P.stats(p).cost, 0);
    const ground = ps.filter(p => BXY.UI.placeOf(p.kind) === "ground").length;
    const roles = P.roleEntries(BXY.Save.data).map(([r]) => `<span class="${ps.some(p => p.role === r) ? "on" : ""}">${P.ROLES[r].name}</span>`).join("");

    const needs = levelNeeds(lvId);
    const rules=BXY.LevelData?.[lvId];
    const warns = [];
    const armed=new Set(ps.filter(p=>p.role!=='medic').map(p=>p.glaze)).size;
    if(ps.length&&rules?.coat&&armed<(rules.coat.thick?3:2))
      warns.push(rules.coat.thick?"金边盾要三种攻击釉色。少一色就留 20 薪火，点攻击瓷器添柴":"带两种攻击釉色，或靠添柴破甲");
    if (ps.length) {
      if (ground === 0) warns.push("没带地面瓷器，路上拦不住敌人");
      else if (needs.tightFire && !ps.some(p => p.role === "vanguard")) warns.push("没带先锋，开局薪火会很紧");
      const snipers = ps.filter(p => p.role === "sniper" && BXY.UI.placeOf(p.kind) === "high").length;
      if (needs.fly && !snipers) warns.push(`带上高台狙击，优先拦截${needs.flyName}`);
      else if (needs.crossfire && snipers < 2) warns.push("柳堤单留一件狙击，另一侧可让术师补防");
      if (needs.jump && ground < needs.ground) warns.push(needs.ground === 4 ? "留一件地面瓷器，踩住冒笋点十秒" : "泥蛙能越过头排，后面再摆一道防线");
      if (needs.highDef && !ps.some(p => p.role === "caster")) warns.push("带葫芦瓶或玉壶春，放高台用法术打冻匣兵");
      if (needs.rangedOrElite && !ps.some(p => p.role === "medic")) {
        warns.push(needs.damp ? "本关有淋坯会使瓷器受潮，建议带医疗及时冲净" : "本关有强敌压阵，建议带医疗稳住前排");
      }
    }

    const dt = BXY.Dutao ? BXY.Dutao.assessFormation(d, lvId, team) : null;
    const dtHtml = dt && ps.length ? `<div class="tm-dutao"><div class="dt-h"><span class="dt-g g-${dt.grade === "甲" ? "a" : dt.grade === "乙" ? "b" : "c"}">${dt.grade}</span><b>督陶官点将 · ${dt.headline}</b></div><small>${dt.notes[0]}</small><p>${dt.action}</p></div>` : "";

    $(".sum", root).innerHTML = `<div class="row"><span>编队 · 可上阵 ${rules?.deployMax||8} 件</span><b class="num">${team.length}<small> / ${MAX}</small></b></div>
      <div class="row"><span>薪火合计</span><b class="num">${cost}</b></div>
      <div class="row"><span>地面 · 高台</span><b class="num">${ground} · ${team.length - ground}</b></div>
      <div class="roles">${roles}</div>
      <p class="plan">${BXY.UI.level(lvId).desc}</p>
      ${warns.slice(0,1).map(w => `<p class="warn">${w}</p>`).join("")}
      ${dtHtml}`;
    const problem=starterProblem(ps);
    if(learning()&&d.porcelains.some(p=>p.level>0)){
      const [front,back]=BXY.Firing.openingPair(ps);
      const rows=[['路上挡怪',front],[back?.role==='caster'?'高台法术':'高台远射',back],['高台法术',ps.find(p=>p.role==='caster'&&p!==back)],['高台治疗',ps.find(p=>p.role==='medic')]];
      const plan=rows.filter(([,p])=>p).map(([label,p])=>'<div class="row"><span>'+label+'</span><b>'+P.displayName(p)+'</b></div>').join('');
      $(".sum",root).innerHTML='<div class="row"><span>已带 '+ps.length+' / 8 件</span><span>场上最多 '+rules.deployMax+' 件</span></div>'+plan+
        '<p class="plan">'+(problem||(!ps.length?'点「一键编队」把瓷器装进下方队伍。':'已为你配好。点「出战」学放瓷器。'))+'</p>';
      $("[data-auto]",root).classList.toggle("breathe",!!problem||!ps.length);
    }
    $("[data-go]", root).classList.toggle("breathe", team.length > 0&&!problem);
  }
  function toggle(id, card, p) {
    const k = team.indexOf(id);
    if (k >= 0) { team.splice(k, 1); sfx("flip"); }
    else {
      if (team.length >= MAX) { toast("最多带 8 件"); BXY.UI.shake(card, 5); return; }
      team.push(id); sfx("tok"); burst(p.x, p.y, { count: 10, dist: 40 });
      const ghost = card.cloneNode(true); ghost.classList.add("flyer");
      const r = card.getBoundingClientRect(), st = BXY.UI.stage.getBoundingClientRect(), sc = BXY.UI.scale;
      ghost.style.left = (r.left - st.left) / sc + "px"; ghost.style.top = (r.top - st.top) / sc + "px";
      root.append(ghost);
      const target=$$(".tslot",root)[team.length-1];
      BXY.Motion.fly(root,ghost,BXY.Motion.coords(card),BXY.Motion.coords(target));
    }
    BXY.Save.mut(d => { d.team = team.slice(); });
    setTimeout(() => { list(); slots(); }, k >= 0 ? 0 : 300);
  }
  // 自动推荐只在主动点击时生效，手动调整与存档顺序不受影响。
  function auto(focusId) {
    const d = BXY.Save.data;
    team = advised(d,focusId);
    BXY.Save.mut(dd => { dd.team = team.slice(); });
    sfx("chime"); list(); slots();
    $$(".tslot .card", root).forEach((c, i) => anim(c, [{ transform: "translateY(30px) scale(.8)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, delay: i * 50, easing: "cubic-bezier(.34,1.56,.64,1)", fill: "backwards" }));
  }
  BXY.UI.register("team", { enter });
})();
