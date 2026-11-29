// 图鉴（用户 11-29：「没有怪物图鉴，也没有瓷器种类的图鉴……术士、铜红、青瓷这些是什么意思？我没搞懂」）
// 三页：瓷器（每种器型的职业、数值、招式演示）/ 寒潮 · 春潮（每关的敌人：特性和怎么打，11-30 加了新寒潮和春潮）/ 窑上说法（星级、职业、釉、成色、火路牌、升级、战斗里的词）
// 进来：BXY.UI.go("codex", { tab: "porcelain" | "foe" | "terms", kind, glaze, foe, from })
(function () {
  const { $, $$, h, anim, go, sfx, resBar, topLeft, tilt } = BXY.UI;
  const P = BXY.Porcelain;
  const PD = () => BXY.PorcelainData;
  let root = null, st = null, demo = null;
  const ROLE_ORDER = ["vanguard", "guard", "sniper", "caster", "jianke", "medic"];   // 11-30 加剑客（青花大盘）
  // 文案由反重力写（js/shell/copy.js），没有时用这里的默认句子
  const T = (k, d) => (BXY.COPY && BXY.COPY[k]) || d;
  const ROLE_DESC = {
    vanguard: T("role.vanguard", "站在路上，挡住 2 只寒潮。部署最便宜，小技能能回薪火，开局先放它攒钱。"),
    guard: T("role.guard", "站在路上，挡住 3 只寒潮。血厚、防御高，专门顶住冻匣兵这种硬的。"),
    sniper: T("role.sniper", "站在高台上，打前方 4×3 格。物理伤害，先打飞的，飞灰鸦主要靠它。"),
    caster: T("role.caster", "站在高台上，法术伤害，不看防御只看法抗，冻匣兵的冰壳就怕它；打一下周围半格也挨同样的伤害。"),
    medic: T("role.medic", "站在高台上，不打寒潮，奶范围里血量比例最低的那件瓷器。"),
    jianke: T("role.jianke", "站在高台上，把台子周围一圈 8 格里的地面寒潮每只都打一下，不看朝向，不打飞的。")
  };
  // 器型自己的职业说明（11-30 总控：灯笼尊是狙击但站路上，不能套狙击那句「站在高台上」），文案键 kind.<器型>.role
  const KIND_DESC = { denglongzun: T("kind.denglongzun.role", "狙击里站在路上的一种：挡 1 只寒潮，从尊口往前喷火，先打没被挡住、往窑门走的；不打飞的。") };
  const roleDesc = kind => KIND_DESC[kind] || ROLE_DESC[P.KINDS[kind].role];
  // 敌人文案里的机制数写成占位符，显示时从关卡数据里填（11-30 总控：数改了文字不用跟着改）。
  //   {def} {shell.defAfter} {aura.every} …：这只敌人在 LevelData 里的字段；{sprout.hold} 这类：冒笋点表里它那一条；
  //   {wave.count}：波次表里它一批最多几只；{role.guard.block}：瓷器职业数据（porcelain_data.js）。填不出的原样留着
  const fmtNum = v => typeof v === "number" ? String(Number.isInteger(v) ? v : +v.toFixed(2)) : v;
  function foeVal(p, k, L) {
    const dig = (o, path) => path.reduce((x, s) => x == null ? x : x[s], o), ps = p.split(".");
    if (ps[0] === "sprout") return dig((L.sprouts || []).find(s => s.enemy === k), ps.slice(1));
    if (p === "wave.count") { const ws = (L.waves || []).filter(w => w.enemy === k); return ws.length ? Math.max(...ws.map(w => w.count)) : null; }
    if (ps[0] === "role") return dig(PD() && PD().roles, ps.slice(1));
    return dig(L.enemies[k], ps);
  }
  const fillFoe = (s, k, L) => typeof s !== "string" || !L ? s : s.replace(/\{([\w.]+)\}/g, (m, p) => { const v = foeVal(p, k, L); return v == null ? m : fmtNum(v); });
  const foeCopy = (k, d, L) => {
    const traits = T(`foe.${k}.traits`, d.traits);
    return { tag: fillFoe(T(`foe.${k}.tag`, d.tag), k, L), traits: Array.isArray(traits) ? traits.map(s => fillFoe(s, k, L)) : traits, how: fillFoe(T(`foe.${k}.how`, d.how), k, L) };
  };
  // 敌人的默认句子（反重力的文案进了 copy.js 就用那边的）。出处、波次、数从关卡数据里算，这里不写
  const FOE_DEF = {
    youshuang: { tag: "普通 · 地面", traits: ["一路走向窑门，只打挡住它的那件瓷器", "数量最多，一波好几只"], how: "先锋、重装挡住，狙击和术师在高台上打。" },
    feihuiya: { tag: "会飞", traits: ["从天上直线飞向窑门，地面的瓷器挡不住", "不攻击，只管往窑门冲", "法抗 {res}，术师打它要打点折扣"], how: "只有狙击、术师打得到。狙击会先打飞的，放在它飞过的地方。" },
    dongxiabing: { tag: "精英 · 地面", traits: ["背着冰壳，防御 {def}，1 级瓷器的物理攻击基本打不动", "生命掉到一半冰壳裂开，防御降到 {shell.defAfter}，走得更快", "身子重（重量 {weight}），重装的大招「狮吼」推不动它", "占 {block} 个阻挡位，走进窑门一次灭 {fireCost} 颗火种"], how: "术师的法术伤害不看防御，专门破壳；重装挡住它，医疗在后面奶。" },
    suibingtuan: { tag: "会裂开", traits: ["被打掉时裂成 {split.count} 只碎冰，接着往窑门走", "走进窑门一次灭 {fireCost} 颗火种"], how: "离窑门远一点就把它打掉，留出地方收拾碎冰；术师、铜绿溅射一下打一片。" },
    suibing: { tag: "碎冰团裂的", traits: ["只从碎冰团裂出来", "很脆，但走得最快"], how: "路上留一件先锋挡住，高台随手就能清掉。" },
    shuangling: { tag: "给寒潮罩冰甲", traits: ["自己不攻击，也挡不住，会从挡路的瓷器旁边走过去", "每 {aura.every} 秒给身边的寒潮罩一层冰甲，先吸 {aura.shield} 点伤害", "身边有寒潮被挡住，它就停下来陪着"], how: "先打它。梅瓶的点射打完飞的就打霜铃。" },
    niwa: { tag: "会跳", traits: ["被挡住满 {jump.wait} 秒，就跳过挡它的那件，落到后面一格", "只跳一次，跳过以后背上的泥壳干裂发白"], how: "路上挡两层：第一件逼它跳，后面那件接住；高台趁它落地打。" },
    xu_e: { tag: "成群飞", traits: ["{wave.count} 只一群，从柳堤沿弧线飞向窑门，不攻击", "漏进窑门每满 {fireShare} 只灭 1 颗火种", "下雨时飞得只有平时一半快"], how: "狙击、术师放在它飞过的地方；术师一下能打一片。" },
    linpi: { tag: "远程打", traits: ["{ranged.range} 格内打最近的一件瓷器，高台上的也打", "被打中的瓷器受潮 {damp.duration} 秒，出手变慢"], how: "医疗奶一下就解受潮；术师打它不怕它的防御。" },
    sunjiang: { tag: "会长节", traits: ["没被挡住就长节，最多长 {grow.max} 节，每节更硬", "下雨时长得更快", "冒笋点没人站着，就会钻出一只"], how: "早点用重装挡住它，挡住就不长；冒笋点放一件地面瓷器压住。" }
  };
  // 两段的图：冻匣兵破壳、碎冰团裂成碎冰、泥蛙跳过一次以后干裂、淋坯扔泥、笋将长节
  // a：左边那张另用一个文件（笋将列表里用紧裁的 0 节，并排时用缩到 2 节比例、底对齐的 0 节，才看得出长高了）
  // 笋将右边那张是 2 节的渲染图；grow.max 改了要重渲一张
  const FOE_IMG = { dongxiabing: { po: "dongxiabing_po", arrow: "破壳" }, suibingtuan: { kids: "suibing", arrow: "打掉裂成 {split.count} 只" }, niwa: { po: "niwa_dry", arrow: "跳过一次" },
    linpi: { po: "linpi_ni", arrow: "扔泥" }, sunjiang: { a: "sunjiang_0", po: "sunjiang_2", arrow: "长到 {grow.max} 节" } };
  const FOE_LV = [{ id: "1-1", sea: "w" }, { id: "1-2", sea: "s" }];
  // 有图鉴图的（assets/ui/enemy/，用建模对话拿正式模型渲的单件图裁的）。新敌人的渲染图到了，裁好图再加进来
  const FOE_ART = new Set(["youshuang", "feihuiya", "dongxiabing", "suibingtuan", "suibing", "shuangling", "niwa", "xu_e", "linpi", "sunjiang"]);

  function enter(el, params) {
    root = el;
    st = Object.assign({ tab: "porcelain", kind: null, glaze: null, level: 1, mode: "atk", foe: null, from: "home" }, params || {});
    const owned = new Set(BXY.Save.data.porcelains.filter(p => p.level > 0).map(p => p.kind));
    // 卡池里的；地址带 newkinds=1 时加上没进池的两种新瓷器（调试用）
    const kinds = BXY.UI.shownKinds().slice().sort((a, b) => ROLE_ORDER.indexOf(P.KINDS[a].role) - ROLE_ORDER.indexOf(P.KINDS[b].role) || P.KINDS[a].star - P.KINDS[b].star);
    if (!st.kind || !P.KINDS[st.kind]) st.kind = kinds[0];
    if (!st.glaze) st.glaze = P.MATS[P.KINDS[st.kind].mat].jin[0];
    el.innerHTML = `<img class="bg" src="assets/ui/bg/ku_qinghua.webp" alt="" style="filter:blur(22px) brightness(.32)"><div class="cxshade"></div>
      ${topLeft("图鉴", "Codex", st.from)}${resBar()}
      <div class="cxtabs">${[["porcelain", "瓷器"], ["foe", foeGroups().map(g => g.Lv.foe).join(" · ") || "寒潮"], ["terms", "窑上说法"]].map(([k, n]) => `<button class="tab ${k === st.tab ? "on" : ""}" data-tab="${k}">${n}</button>`).join("")}</div>
      <div class="cxbody"></div>`;
    $$("[data-tab]", el).forEach(b => b.addEventListener("click", () => { st.tab = b.dataset.tab; $$("[data-tab]", el).forEach(x => x.classList.toggle("on", x === b)); sfx("flip"); render(kinds, owned); }));
    render(kinds, owned);
  }
  function render(kinds, owned) {
    if (demo) { demo.destroy(); demo = null; }
    const body = $(".cxbody", root);
    if (st.tab === "porcelain") porcelainTab(body, kinds, owned);
    else if (st.tab === "foe") foeTab(body);
    else termsTab(body);
    anim(body, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 360, easing: "cubic-bezier(.2,.8,.25,1)" });
  }

  // ---------------- 瓷器 ----------------
  function porcelainTab(body, kinds, owned) {
    body.innerHTML = `<div class="cxlist">${kinds.map(k => { const K = P.KINDS[k]; return `<button class="cxk r${K.star} ${k === st.kind ? "on" : ""}" data-k="${k}">
        <img src="assets/ui/porcelain/${k}_${P.MATS[K.mat].jin[0]}.webp" alt="" onerror="this.style.visibility='hidden'"><span><b>${K.name}</b><i>${"★".repeat(K.star)}</i><small>${P.ROLES[K.role].name}${owned.has(k) ? "" : " · 还没有"}</small></span></button>`; }).join("")}</div>
      <div class="cxdetail scoop"></div>`;
    $$(".cxk", body).forEach(b => b.addEventListener("click", () => { st.kind = b.dataset.k; st.glaze = P.MATS[P.KINDS[st.kind].mat].jin[0]; $$(".cxk", body).forEach(x => x.classList.toggle("on", x === b)); sfx("tok"); detail(true); }));
    detail();
  }
  function detail(swap) {
    const box = $(".cxdetail", root), K = P.KINDS[st.kind], role = K.role, RO = P.ROLES[role], R = PD().roles[role], place = BXY.UI.placeOf(st.kind);   // 站位按器型（11-30 灯笼尊）
    const piece = { kind: st.kind, level: st.level, grade: "zhengpin", fire: "ping", glaze: st.glaze };
    const lv = [1, 2, 3].map(l => P.stats(Object.assign({}, piece, { level: l })));
    const sk = P.skillOf(st.kind), ult = P.ultOf(st.kind), A = P.attackOf(st.kind);   // 按器型（11-29 夜：天球瓶满弦、将军罐封罐，梅瓶一条直线）
    box.innerHTML = `<div class="cxhd"><img src="assets/ui/porcelain/${st.kind}_${st.glaze}.webp" alt="" onerror="this.style.visibility='hidden'">
        <div><div class="crumb r${K.star}">${P.TIERS[K.star].name.replace("坯", "")} · ${"★".repeat(K.star)}</div><h2>${K.name}</h2>
          <div class="chips"><span class="chip" data-tip="${roleDesc(st.kind)}">${RO.name}</span><span class="chip">${place === "high" ? "放高台" : "放地面（路上）"}</span><span class="chip">${R.dmgType === "heal" ? "治疗" : R.dmgType === "arts" ? "法术伤害" : "物理伤害"}</span>${place === "ground" ? `<span class="chip">挡 ${lv[0].block} 只</span>` : ""}</div>
          <p class="rd">${roleDesc(st.kind)}</p></div>
        <table class="lvt"><tr><th></th><th>1 级</th><th>2 级</th><th>3 级</th></tr>
          ${[["生命", "hp"], [R.dmgType === "heal" ? "治疗" : "攻击", "atk"], ["防御", "def"], ["部署薪火", "cost"]].map(([n, k]) => `<tr><td>${n}</td>${lv.map((s, i) => `<td class="${i + 1 === st.level ? "on" : ""}">${s[k]}</td>`).join("")}</tr>`).join("")}
          <tr><td colspan="4" class="cap">正品、不带词条的数；出手间隔 ${lv[0].interval} 秒</td></tr></table></div>
      <div class="cxdemo"><div class="cxstage"></div>
        <div class="cxctl">
          <div class="modes">${[["atk", "普攻", A ? A.name : ""], ["skill", "小技能", sk.name], ["ult", "三级大招", ult.name]].map(([m, n, s]) => `<button class="md ${m === st.mode ? "on" : ""}" data-m="${m}"><b>${n}</b>${s ? `<small>${s}</small>` : ""}</button>`).join("")}</div>
          <div class="sub">换釉看被动</div>
          <div class="glz">${Object.keys(P.GLAZES).map(g => `<button class="gz ${g === st.glaze ? "on" : ""}" data-g="${g}" style="--gc:${P.GLAZES[g].color}"><i></i>${P.GLAZES[g].name}<small>${P.traitText({ kind: st.kind, glaze: g }).name}</small></button>`).join("")}</div>
          <div class="sub">按几级的数演</div>
          <div class="lvs">${[1, 2, 3].map(l => `<button class="lvb ${l === st.level ? "on" : ""}" data-l="${l}">${l} 级</button>`).join("")}</div>
          ${BXY.Demo.speedBtn()}
        </div>
        <div class="cxexp"></div></div>`;
    demo = BXY.Demo.mount($(".cxstage", box), { piece, mode: st.mode });
    BXY.Demo.wireSpeed($("[data-spd]", box));
    $(".cxexp", box).innerHTML = BXY.Demo.explain(piece, st.mode);
    BXY.UI.edge(box);
    $$("[data-m]", box).forEach(b => b.addEventListener("click", () => { st.mode = b.dataset.m; if (st.mode === "ult" && st.level < 3) st.level = 3; sfx("flip"); detail(); }));
    $$("[data-g]", box).forEach(b => b.addEventListener("click", () => { st.glaze = b.dataset.g; sfx("tok"); detail(); }));
    $$("[data-l]", box).forEach(b => b.addEventListener("click", () => { st.level = +b.dataset.l; if (st.level < 3 && st.mode === "ult") st.mode = "atk"; sfx("tok"); detail(); }));
    tilt($(".cxhd img", box), { max: 10 });
    if (swap) anim(box, [{ opacity: 0, transform: "translateX(-12px)" }, { opacity: 1, transform: "none" }], { duration: 340, easing: "cubic-bezier(.2,.8,.25,1)" });
  }

  // ---------------- 寒潮 ----------------
  // 11-30：第一关加了碎冰团、碎冰、霜铃，第二关有春潮，三张卡并排放不下，改成和瓷器页一样左边列表、右边详情。
  // 列表按关分组，组里按第一次出场的先后排（裂出来的跟在母体后面）；pending（正式模型还没进来）的、还没有图鉴图的不列。
  function foeGroups() {
    const out = [];
    for (const G of FOE_LV) {
      const L = BXY.LevelData && BXY.LevelData[G.id]; if (!L || !L.enemies) continue;
      const E = L.enemies, first = {};
      const seen = (k, t) => { if (first[k] == null || t < first[k]) first[k] = t; };
      (L.waves || []).forEach(w => seen(w.enemy, w.t));
      (L.sprouts || []).forEach(s => seen(s.enemy, s.t));
      Object.keys(E).forEach(k => { const sp = E[k].split; if (sp && first[k] != null) seen(sp.into, first[k] + 0.01); });
      const ks = Object.keys(E).filter(k => !E[k].pending && FOE_ART.has(k) && first[k] != null).sort((a, b) => first[a] - first[b]);
      if (ks.length) out.push({ G, L, Lv: BXY.UI.level(G.id), ks });
    }
    return out;
  }
  // 从哪来、第几波：照波次表算（碎冰这种裂出来的写母体）
  function foeFrom(L, k) {
    const ws = (L.waves || []).filter(w => w.enemy === k), sp = (L.sprouts || []).filter(s => s.enemy === k);
    if (!ws.length && !sp.length) {
      const p = Object.keys(L.enemies).find(x => L.enemies[x].split && L.enemies[x].split.into === k);
      return p ? `${L.enemies[p].name}被打掉时裂出来` : "";
    }
    const ex = [...new Set(ws.map(w => (L.exits[w.exit] || {}).name || w.exit))].concat(sp.length ? ["冒笋点"] : []);
    const wv = [...new Set(ws.map(w => w.wave).concat(sp.map(s => s.wave)))].sort((a, b) => a - b);
    const run = wv.length >= 3 && wv[wv.length - 1] - wv[0] === wv.length - 1;
    return `从${ex.join("、")}来 · 第 ${run ? `${wv[0]}–${wv[wv.length - 1]}` : wv.join("、")} 波`;
  }
  function foeTab(body) {
    const groups = foeGroups(), all = groups.flatMap(g => g.ks);
    if (!st.foe || !all.includes(st.foe)) st.foe = all[0];
    body.innerHTML = `<div class="cxlist foel">${groups.map(g => `<div class="cxg sea-${g.G.sea}">${g.Lv.no} · ${g.Lv.foe}</div>
      ${g.ks.map(k => `<button class="cxk fk sea-${g.G.sea} ${k === st.foe ? "on" : ""}" data-f="${k}"><img src="assets/ui/enemy/${k}.webp" alt="" onerror="this.style.visibility='hidden'"><span><b>${g.L.enemies[k].name}</b><small>${foeCopy(k, FOE_DEF[k] || {}, g.L).tag || ""}</small></span></button>`).join("")}`).join("")}</div>
      <div class="cxdetail foed scoop"></div>`;
    $$(".fk", body).forEach(b => b.addEventListener("click", () => { if (b.dataset.f === st.foe) return; st.foe = b.dataset.f; $$(".fk", body).forEach(x => x.classList.toggle("on", x === b)); sfx("tok"); foeDetail(groups, true); }));
    foeDetail(groups);
  }
  function foeDetail(groups, swap) {
    const box = $(".cxdetail", root), g = groups.find(x => x.ks.includes(st.foe)), k = st.foe, e = g.L.enemies[k];
    const F = foeCopy(k, FOE_DEF[k] || { tag: "", traits: [], how: "" }, g.L), X = FOE_IMG[k], src = n => `assets/ui/enemy/${n}.webp`;
    const one = (n, cls = "") => `<img class="${cls}" src="${src(n)}" alt="" onerror="this.style.visibility='hidden'">`;
    const art = X && X.po ? `${one(X.a || k)}<span class="arrow">${fillFoe(X.arrow, k, g.L)}<i>→</i></span>${one(X.po, "po")}`
      : X && X.kids ? `${one(k)}<span class="arrow">${fillFoe(X.arrow, k, g.L)}<i>→</i></span><span class="kids">${Array.from({ length: Math.min(4, (e.split && e.split.count) || 3) }, (_, i) => one(X.kids, "k" + i)).join("")}</span>`
      : one(k);
    const stat = (n, v) => v == null ? "" : `<div><span>${n}</span><b class="num">${v}</b></div>`;
    const fire = e.fireShare ? `${e.fireShare} 只灭 1` : e.fireCost;
    const chips = [F.tag, e.fly ? "会飞" : "地面", !e.fly && !e.block ? "挡不住" : e.block > 1 ? `占 ${e.block} 个阻挡位` : ""].filter(Boolean);
    box.className = `cxdetail foed scoop sea-${g.G.sea}`;
    box.innerHTML = `<div class="fart ${X ? "pair" : ""}">${art}</div>
      <div class="fin"><div class="crumb">${g.Lv.no} · ${g.Lv.name} · ${g.Lv.foe}</div><h2>${e.name}</h2>
        <div class="chips">${chips.map((c, i) => `<span class="chip ${i ? "" : "tg"}">${c}</span>`).join("")}</div>
        <div class="from">${foeFrom(g.L, k)}</div>
        <div class="fst">${stat("生命", e.hp)}${stat("攻击", e.atk || "不攻击")}${stat("防御", e.def)}${stat("法抗", e.res)}${stat("速度", e.speed != null ? e.speed + " 格/秒" : null)}${stat("灭火种", fire)}</div>
        <ul>${(F.traits || []).map(t => `<li>${t}</li>`).join("")}</ul>${F.how ? `<div class="how"><em>怎么打</em>${F.how}</div>` : ""}</div>`;
    BXY.UI.edge(box);
    tilt($(".fart", box), { max: 6 });
    if (swap) anim(box, [{ opacity: 0, transform: "translateX(-12px)" }, { opacity: 1, transform: "none" }], { duration: 340, easing: "cubic-bezier(.2,.8,.25,1)" });
  }

  // ---------------- 窑上说法 ----------------
  function termsTab(body) {
    const D = PD(), C = P.KILN.FIRECARDS;
    const sec = (title, inner, cls = "") => `<section class="cxs scoop ${cls}"><h3>${title}</h3>${inner}</section>`;
    const rates = Object.fromEntries(P.rates());
    const lead = (k, d) => `<p class="lead">${T("terms." + k, d)}</p>`;
    const deckList = (deck) => { const Dk = P.KILN.DECKS[deck]; return `<ul class="cards">${Object.keys(Dk).map(id => { const Cd = Dk[id], G = P.KILN.TAGS[Cd.tag];
      return `<li class="rare${Cd.rare}"><b>${Cd.name}</b><i>${P.KILN.RARE[Cd.rare].name}</i><em class="tg" style="--tc:${G.color}">${G.name}</em><span>${P.cardLines(id).map(m => m.text).join("、")}</span></li>`; }).join("")}</ul>`; };
    const battle = T("terms.battle", ["薪火：放瓷器要花，开局 10，每秒 +1", "火种：窑门一共 10 颗，寒潮走进窑门就灭，灭光就输", "阻挡：站在路上的瓷器能挡住几只寒潮", "技力：攒满了放小技能", "防御和法抗：防御减物理伤害，法抗减法术伤害", "出手间隔：两下攻击隔几秒，越短越快"]);
    body.innerHTML = `<div class="cxterms">
      ${sec("星级 · 坯从哪个窑口来", `${lead("star", "星越多越难出、底子越好。")}<ul class="tl">${[3, 4, 5, 6].map(s => `<li class="r${s}"><b>${P.TIERS[s].name.replace("坯", "")}</b><i>${"★".repeat(s)}</i><span>${s} 星 · 挑坯出的机会 ${Math.round((rates[s] || 0) * 100)}% · 属性 ×${D.coef.star[s]}</span></li>`).join("")}</ul>`)}
      ${sec("职业 · 上了战场干什么", `${lead("role", "")}<ul class="tl">${ROLE_ORDER.filter(r => BXY.UI.shownKinds().some(k => P.KINDS[k].role === r)).map(r => `<li><b>${P.ROLES[r].name}</b><span>${ROLE_DESC[r]}</span></li>`).join("")}</ul>`, "wide")}
      ${sec("成色 · 开窑时各自开出来", `${lead("grade", "")}<ul class="tl">${["shengshao", "zhengpin", "jingpin", "yaobian"].map((g, i) => `<li><b class="g${i}">${P.GRADES[g].name}</b><span>属性 ×${D.coef.grade[g]}${P.KILN.GRADE_AFFIX[g] ? ` · 多 ${P.KILN.GRADE_AFFIX[g]} 条随机词条` : ""}</span></li>`).join("")}</ul><p>词条：攻击 +4～8%、生命 +5～10%、防御 +6～12%、法抗 +5～10、出手快 3～7%、部署薪火 −1。</p>`)}
      ${sec("釉 · 烧出来是什么颜色，带什么被动", `${lead("glaze", "")}<ul class="tl">${Object.keys(P.GLAZES).map(g => { const G = P.GLAZES[g], mats = Object.keys(P.MATS).filter(m => P.MATS[m].jin[0] === g || P.MATS[m].qing[0] === g);
        const from = mats.map(m => `${P.MATS[m].name}${P.MATS[m].jin[0] === g && P.MATS[m].qing[0] === g ? "" : P.MATS[m].jin[0] === g ? "＋" + ((BXY.COPY && BXY.COPY["atmos.jin.name"]) || "还原焰") : "＋" + ((BXY.COPY && BXY.COPY["atmos.qing.name"]) || "氧化焰")}`).join("、");
        return `<li><b style="color:${G.color === "#9CC8C4" ? "#BFE6E2" : G.color}">${G.name}</b><span>${from}烧出来。打寒潮：<em>${G.traitName}</em>，${G.desc}；医疗：<em>${G.healName}</em>，${G.healDesc}。</span></li>`; }).join("")}</ul><p>「青瓷」这一版就是影青：青白色的薄釉。</p>`, "wide")}
      ${sec("升级 · 一件瓷器烧三道", `${lead("level", "")}<ul class="tl"><li><b>本烧</b><span>1 级，属性 ×${D.coef.level[1]}</span></li><li><b>彩烧</b><span>2 级，×${D.coef.level[2]}，彩料 ${P.UPGRADE[2].cailiao}、银两 ${P.UPGRADE[2].silver}</span></li><li><b>第三烧</b><span>3 级，×${D.coef.level[3]}，彩料 ${P.UPGRADE[3].cailiao}、银两 ${P.UPGRADE[3].silver}</span></li></ul>`)}
      ${sec("烧窑的牌 · 三步各挑一张", `${lead("cards", "满窑、火路、开窑各挑一张；同系凑 2、3 张有搭配加成。")}<div class="setrow">${Object.keys(P.KILN.TAGS).map(t => { const G = P.KILN.TAGS[t], S = P.KILN.SETS[t];
        return `<span style="--tc:${G.color}"><i>${G.name}</i>两张：${S[2].map(([k, v]) => P.modText({ k, v })).join("、")} · 三张：${S[3].map(([k, v]) => P.modText({ k, v })).join("、")}</span>`; }).join("")}</div>
        <h4>满窑牌</h4>${deckList("man")}<h4>火路牌</h4>${deckList("fire")}<h4>开窑牌</h4>${deckList("kai")}`, "full")}
      ${sec("战斗里的词", `<ul class="tl">${battle.map(s => { const [a, b] = s.split("："); return `<li><b>${a}</b><span>${b || ""}</span></li>`; }).join("")}</ul>`, "wide")}
    </div>`;
    $$(".cxs", body).forEach((s, i) => { BXY.UI.edge(s); anim(s, [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: 420, delay: i * 50, easing: "cubic-bezier(.2,.8,.25,1)", fill: "backwards" }); });
  }

  BXY.UI.register("codex", { enter, leave() { if (demo) demo.destroy(); demo = null; } });
})();
