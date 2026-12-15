// 瓷器库：左边大图和属性（配色跟着釉走），右边卡格；彩烧、第三烧点一下直接升（11-29）；「看招式」弹演示；名词鼠标移上去有说明
(function () {
  const { $, $$, h, anim, pt, go, sfx, burst, resBar, topLeft, toast, refreshRes, confirm, masterHTML } = BXY.UI;
  const P = BXY.Porcelain;
  const THEME = { qinghua: ["ku_qinghua", "none"], tonghong: ["ku_tonghong", "none"], yingqing: ["ku_yingqing", "none"], tonglv: ["ku_tonghong", "hue-rotate(115deg) saturate(.8)"] };
  let sel = null, filter = "all", root = null;

  function giftBook(el) {
    const d=BXY.Save.data;
    BXY.UI.modal(`<h3>师傅赠器</h3>
      <div class="gift-book">${Object.entries(P.GIFTS).map(([kind,g])=>{
        const held=d.porcelains.find(p=>p.kind===kind), ready=P.canClaim(d,kind);
        return `<section>
          <img src="assets/ui/unit/${kind}_${g.glaze}.webp" alt=""><article>
          <b>${P.KINDS[kind].name} <small>${P.GLAZES[g.glaze].name} · ${P.ROLES[P.KINDS[kind].role].name}</small></b>
          <p>${ready||held?g.quote:g.use}</p>
          <button data-gift="${kind}" ${held||ready?"":"disabled"}>${held?"在库中查看":ready?"收下赠器":"守住 "+BXY.UI.levelTitle(g.level)+" 后可领"}</button>
          </article></section>`;
      }).join("")}</div>
      <div class="row"><button class="btn ghost" data-v="ok">合上</button></div>`,(m,close)=>{
      $$("[data-gift]",m).forEach(b=>b.onclick=()=>{
        const kind=b.dataset.gift;
        let p=d.porcelains.find(p=>p.kind===kind);
        if(!p) {
          BXY.Save.mut(dd=>{p=P.claim(dd,kind);});
          if(!p)return;
          sfx("gold");toast("已收下「"+P.KINDS[kind].name+"」 · 可在编队里上阵");
        }
        close(null);filter="all";
        go("collection",{uid:p.id});
      });
    });
  }
  function enter(el, params) {
    root = el;
    const d = BXY.Save.data;
    const fired = d.porcelains.filter(p => p.level > 0);
    if (params && params.uid) {sel=params.uid;filter="all";}
    if(filter==="jianke" && !fired.some(p=>p.role==="jianke"))filter="all";
    const ready=Object.keys(P.GIFTS).filter(kind=>P.canClaim(d,kind)).length;
    if (!fired.find(p => p.id === sel)) sel = fired.length ? fired.sort((a, b) => b.star - a.star)[0].id : null;
    el.innerHTML = `<img class="bg kubg" alt=""><div class="kushade"></div>${topLeft("瓷器库", "Collection")}${resBar()}
      <button class="gift-link glassy ${ready?'ready':''}" data-gifts>师傅赠器 ${ready?'· '+ready+' 件待领':''}</button>
      <div class="kudetail"></div>
      <div class="kuright"><div class="tabs">${[["all", "全部"], ...P.roleEntries(d).map(([k, r]) => [k, r.name]), ["blank", "坯架"]].map(([k, n]) => `<button class="tab ${k === filter ? "on" : ""}" data-f="${k}">${n}</button>`).join("")}</div>
        <div class="kugrid"></div></div>`;
    $("[data-gifts]",el).onclick=()=>giftBook(el);
    $$(".tab", el).forEach(t => t.addEventListener("click", () => { filter = t.dataset.f; $$(".tab", el).forEach(x => x.classList.toggle("on", x === t)); sfx("flip"); grid(); }));
    grid(); detail();
    // 第一次进瓷器库：师傅带着看一遍
    if (fired.length && BXY.Guide) BXY.Guide.collectionFirst(el);
  }
  function grid() {
    const d = BXY.Save.data, g = $(".kugrid", root);
    let list = filter === "blank" ? d.porcelains.filter(p => p.level === 0) : d.porcelains.filter(p => p.level > 0 && (filter === "all" || p.role === filter));
    list = list.slice().sort((a, b) => b.star - a.star || b.level - a.level || a.kind.localeCompare(b.kind));
    g.innerHTML = "";
    if (!list.length) { g.innerHTML = `<div class="kuempty">${filter === "blank" ? "坯架是空的" : "还没有这一类的瓷器"}<button class="btn sm" data-go="${filter === "blank" ? "gacha" : "kiln"}">${filter === "blank" ? "去挑坯" : "去烧窑"}</button></div>`;
      $("[data-go]", g).addEventListener("click", e => go(e.target.closest("[data-go]").dataset.go, {}, pt(e))); return; }
    list.forEach((p, i) => {
      const c = BXY.Card.el(p, { w: 128 });
      if (p.id === sel) c.classList.add("sel");
      if (d.team.includes(p.id)) c.insertAdjacentHTML("beforeend", `<span class="badge">在队里</span>`);
      c.addEventListener("click", () => {
        if (p.level === 0) { toast("原胚要先烧成瓷器"); return; }
        sel = p.id; $$(".card", g).forEach(x => x.classList.toggle("sel", x === c)); sfx("tok"); detail(true);
      });
      g.append(c);
      anim(c, [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }], { duration: 380, delay: Math.min(i, 14) * 30, easing: "cubic-bezier(.2,.8,.25,1)", fill: "backwards" });
    });
  }
  function detail(swap) {
    const box = $(".kudetail", root), d = BXY.Save.data;
    const p = d.porcelains.find(x => x.id === sel);
    const bg = $(".kubg", root);
    if (!p) { box.innerHTML = `<div class="kunone"><h3>还没有瓷器</h3><p>挑坯、烧窑之后，烧成的瓷器会放在这里。</p><button class="btn" data-g>去挑坯</button></div>`; $("[data-g]", box).onclick = e => go("gacha", {}, pt(e)); bg.src = "assets/ui/bg/ku_qinghua.webp"; return; }
    const K = P.KINDS[p.kind], R = P.ROLES[K.role], G = P.GLAZES[p.glaze], s = P.stats(p), next = p.level < 3 ? P.stats(Object.assign({}, p, { level: p.level + 1 })) : null;
    const SK = P.skillOf(p.kind), UL = P.ultOf(p.kind);   // 小技能、大招按器型取（天球瓶满弦、将军罐封罐）
    const [img, filt] = THEME[p.glaze] || THEME.qinghua;
    bg.src = `assets/ui/bg/${img}.webp`; bg.style.filter = `blur(18px) brightness(.45) ${filt==="none"?"":filt}`;
    root.style.setProperty("--theme", G ? G.color : "#3E6FC4");
    const up = P.UPGRADE[p.level + 1];
    const row = (k, a, b, tip) => `<div class="st" ${tip ? `data-tip="${tip}"` : ""}><span>${k}</span><b class="num">${a}</b>${b != null && b !== a ? `<em class="num">→ ${b}</em>` : ""}</div>`;
    const FC = P.KILN.FIRECARDS[p.fireCard];
    const fireChip = FC ? `<span class="chip" data-tip="火路牌「${FC.name}」：${P.cardStatMods(p.fireCard).map(m => P.modText(m, K.role)).join("、") || "只管成色"}">${FC.name}</span>`
      : P.FIRES[p.fire] && p.fire !== "ping" ? `<span class="chip" data-tip="${p.fire === "meng" ? "猛火：攻击 +8%，生命 −5%" : "文火：生命、防御 +8%，攻击 −5%"}">${P.FIRES[p.fire].name}</span>` : "";
    const GT = { shengshao: "生烧：火候不够，属性 ×0.85", zhengpin: "正品：属性 ×1", jingpin: "精品：属性 ×1.15，多一条词条", yaobian: "天工窑变：属性 ×1.15，多两条词条，并觉醒专属釉色窑变奇能" };
    const yb = P.yaobianTrait ? P.yaobianTrait(p) : null;
    const aff = (p.affixes || []).map(m => `<span class="${P.modGood(m) ? "up" : "dn"}">${P.modText(m, K.role)}</span>`).join("");
    box.innerHTML = `<div class="hero r${K.star} ${p.kind==="qinghuapan"?"plate":""}"><img src="${p.kind==="qinghuapan"?P.img(p).replace("/porcelain/","/unit/"):P.img(p)}" alt=""><div class="shine"></div></div>
      <button class="see-piece" data-see>赏瓷　·　转动细看</button>
      <div class="info">
        <div class="crumb"><span data-tip="${P.TIERS[K.star].name}：${K.star} 星，星越多底子越好">${P.TIERS[K.star].name.replace("坯", "")}</span> · <span data-tip="${BXY.Guide.roleDo(p.kind)}">${R.name}</span> · ${BXY.UI.placeOf(p.kind) === "high" ? "高台" : "地面"}</div>
        <h2>${P.displayName(p)}</h2>
        <div class="stars r${K.star}">${BXY.Card.STARS(K.star)}</div>
        <div class="chips"><span class="chip lv" data-tip="1 级本烧 ×0.54 · 2 级彩烧 ×0.76 · 3 级第三烧 ×1.0，3 级解锁大招">${p.level} 级 · ${["", "本烧", "彩烧", "第三烧"][p.level]}</span><span class="chip g-${p.grade}" data-tip="${GT[p.grade]}">${P.GRADES[p.grade].name}</span>${fireChip}${p.caiBonus === "half" ? '<span class="chip warn">彩色发暗</span>' : ""}</div>
        ${aff ? `<div class="affs" data-tip="开窑时自带的词条，已经算进下面的属性里">${aff}</div>` : ""}
        <div class="trait" style="--gc:${G.color}"><i></i><b>${G.name} · ${P.traitText(p).name}</b><span>${P.traitText(p).desc}</span></div>
        ${yb ? `<div class="trait yb-trait" style="--gc:#f2be63;border-color:rgba(242,190,99,.55);background:linear-gradient(110deg,rgba(196,128,42,.22),rgba(74,148,186,.16))"><i></i><b>天工窑变 · ${yb.name}</b><span>${yb.desc}</span></div>` : ""}
        <div class="stats">${row("生命", s.hp, next && next.hp)}${row(R.dmgType === "heal" ? "治疗" : "攻击", s.atk, next && next.atk, R.dmgType === "arts" ? "法术伤害，不看防御，按法抗打折" : R.dmgType === "heal" ? "每次奶多少生命" : "物理伤害，打到寒潮身上要减去它的防御")}${row("防御", s.def, next && next.def, "挨寒潮打时减掉的伤害")}${row("薪火", s.cost, next && next.cost, "战斗里放这件瓷器要花的薪火")}${BXY.UI.placeOf(p.kind)==="high"?row("法抗",s.res,null,"减免的法术伤害百分比"):row("阻挡", s.block, null, "站在路上时能挡住几只寒潮")}${row("间隔", s.interval + " 秒", null, "两下攻击隔几秒，越短越快")}</div>
        <div class="skills">${(A => A ? `<div><b>${A.name}</b><span>普攻 · ${A.desc}</span></div>` : "")(P.attackOf(p.kind))}<div><b>${SK.name}</b><span>${SK.desc}</span></div><div class="${p.level >= 3 ? "" : "locked"}"><b>${UL.name}</b><span>${p.level >= 3 ? UL.desc : "第三烧后解锁 · " + UL.desc}</span></div></div>
        <div class="kubtns"><button class="btn ghost sm" data-demo>三维试招</button>
        ${up ? `<button class="btn up" data-up>${p.level === 1 ? "彩烧" : "第三烧"}<small>彩料 ${up.cailiao} · 银两 ${up.silver}</small></button>` : `<div class="maxed">已烧满三道</div>`}</div>
      </div>`;
    if (swap) anim(box, [{ opacity: 0, transform: "translateX(-14px)" }, { opacity: 1, transform: "none" }], { duration: 360, easing: "cubic-bezier(.2,.8,.25,1)" });
    $("[data-see]",box).onclick=e=>{
      if(!BXY.UI.galleryAvailable){toast("三维展示尚未就绪");return;}
      go("gallery",{uid:p.id},pt(e));
    };
    BXY.UI.tilt($(".hero", box), { max: 8 });
    const b = $("[data-up]", box); if (b) b.addEventListener("click", e => upgrade(p, pt(e)));
    $("[data-demo]", box).addEventListener("click", () => showDemo(p));
  }

  let trial;
  function showDemo(p) {
    if(!BXY.trialFX)return BXY.UI.toast("三维场景还在准备，请稍后再试");
    trial?.destroy();
    trial=BXY.trialFX(root,{kind:p.kind,glaze:p.glaze,grade:p.grade,exit(){trial=null;}});
  }

  // ---------- 彩烧 / 第三烧：点一下直接升（用户 11-29：取消交互）----------
  function upgrade(p) {
    const d = BXY.Save.data, up = P.UPGRADE[p.level + 1];
    if (d.wallet.cailiao < up.cailiao || d.wallet.silver < up.silver) { toast(d.wallet.cailiao < up.cailiao ? `彩料不够（要 ${up.cailiao}，有 ${d.wallet.cailiao}），打关卡能掉` : "银两不够"); BXY.UI.shake($("[data-up]", root), 5); return; }
    const third = p.level === 2, before = P.stats(p), to = p.level + 1;   // 先记下升到几级：p 就是存档里那件，下面一改 p.level 就变了（11-30：原来提示条多写了 1 级）
    BXY.Save.mut(dd => { dd.wallet.cailiao -= up.cailiao; dd.wallet.silver -= up.silver; dd.porcelains.find(x => x.id === p.id).level += 1; });
    refreshRes(true);
    const hero = $(".kudetail .hero", root), hb = hero.getBoundingClientRect(), sb = BXY.UI.stage.getBoundingClientRect(), sc = BXY.UI.scale;
    const hx = (hb.left - sb.left) / sc + hb.width / sc / 2, hy = (hb.top - sb.top) / sc + hb.height / sc / 2;
    sfx("fire"); sfx("gold", 260);
    const trigger=$('[data-up]',root);if(trigger)trigger.disabled=true;
    BXY.Motion.upgrade(root,hx,hy,p.glaze,third);
    setTimeout(() => {
      if (BXY.UI.current !== "collection"||!hero.isConnected) return;
      grid(); detail();
      const after = P.stats(BXY.Save.data.porcelains.find(x => x.id === p.id));
      $$(".kudetail .st", root).forEach((r, i) => { const k = ["hp", "atk", "def", "cost"][i]; if (!k || before[k] === after[k]) return; anim($("b", r), [{ color: "#FFD27A", transform: "scale(1.3)" }, { color: "#F3EFE7", transform: "none" }], { duration: 700, easing: "cubic-bezier(.34,1.56,.64,1)" }); });
      toast(`${third ? "第三烧" : "彩烧"}好了 · ${P.displayName(p)} 升到 ${to} 级${third ? `，解锁大招「${P.ultOf(p.kind).name}」` : ""}`, 2400);
    }, 520);
  }
  // 旧的转盘彩烧（11-29 用户要求取消交互，不再调用；留着以防要找回）
  async function upgradeDial(p, from) {
    const d = BXY.Save.data, up = P.UPGRADE[p.level + 1];
    const third = p.level === 2;
    BXY.Save.mut(dd => { dd.wallet.cailiao -= up.cailiao; dd.wallet.silver -= up.silver; });
    refreshRes(true);
    const band = third ? [772, 786] : [760, 780], DUR = (third ? 6.5 : 8) * (BXY.Save.data.settings.slowFire ? 1.15 : 1);
    const ov = h("div", "caishao", `<img class="bg" src="assets/ui/bg/minglu.webp" alt=""><div class="cs-shade"></div>
      <div class="cs-title"><h2>${third ? "第三烧" : "彩烧"}</h2><p>${P.displayName(p)} · 明炉 720–800℃</p></div>
      <div class="dial"><svg viewBox="-200 -200 400 400"><circle r="170" class="track"/><path class="band"/><g class="ticks"></g><line class="needle" x1="0" y1="0" x2="0" y2="-176"/><circle r="10" class="hub"/></svg>
        <div class="read"><span class="num">720</span><small>℃</small></div></div>
      <div class="keyhint" style="top:800px"><span><kbd>空格</kbd>或点一下：取出（只有一次）</span></div>
      ${masterHTML(third ? "斗彩更娇气，火候那一段更窄。" : "颜色清亮就取，晚了起惊，早了发暗。")}`);
    root.append(ov);
    const A = t => (-135 + (t - 720) / 80 * 270) * Math.PI / 180;
    const P2 = (t, r) => [r * Math.sin(A(t)), -r * Math.cos(A(t))];
    const [x0, y0] = P2(band[0], 170), [x1, y1] = P2(band[1], 170);
    $(".band", ov).setAttribute("d", `M${x0},${y0} A170,170 0 0 1 ${x1},${y1}`);
    $(".track", ov).setAttribute("stroke-dasharray", `${170 * Math.PI * 1.5} 999`);
    $(".track", ov).setAttribute("transform", "rotate(135)");
    let ticks = ""; for (let t = 720; t <= 800; t += 10) { const [a, b] = P2(t, 150), [c, e] = P2(t, 162); ticks += `<line x1="${a}" y1="${b}" x2="${c}" y2="${e}"/>`; const [tx, ty] = P2(t, 128); ticks += `<text x="${tx}" y="${ty + 5}">${t}</text>`; }
    $(".ticks", ov).innerHTML = ticks;
    anim(ov, [{ opacity: 0 }, { opacity: 1 }], { duration: 400 });
    const needle = $(".needle", ov), read = $(".read .num", ov);
    let t0 = performance.now() + 600, done = false, raf;
    const tick = now => {
      const T = 720 + Math.max(0, now - t0) / 1000 / DUR * 80;
      needle.setAttribute("transform", `rotate(${-135 + (Math.min(T, 800) - 720) / 80 * 270})`);
      read.textContent = Math.round(Math.min(T, 800));
      ov.classList.toggle("inband", T >= band[0] && T <= band[1]);
      if (T >= 800) return take(800, true);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const take = async (T, auto) => {
      if (done) return; done = true; cancelAnimationFrame(raf);
      removeEventListener("keydown", kd); ov.removeEventListener("pointerdown", pd);
      if (T == null) T = +read.textContent;
      const good = T >= band[0] && T <= band[1];
      sfx(good ? "gold" : "knock"); burst(800, 420, { count: good ? 30 : 10, dist: good ? 160 : 60 });
      BXY.Save.mut(dd => { const q = dd.porcelains.find(x => x.id === p.id); q.level += 1; if (!good) q.caiBonus = "half"; });
      const msg = good ? "颜色清亮" : T < band[0] ? "颜色发暗" : "起惊了";
      ov.insertAdjacentHTML("beforeend", `<div class="cs-res ${good ? "ok" : ""}"><h3>${msg}</h3><p>${P.displayName(p)} 升到 ${p.level + 1} 级${good ? "，属性涨满" : "，属性只涨一半"}${third ? ` · 解锁大招「${P.ultOf(p.kind).name}」` : ""}</p><button class="btn" data-ok>好</button></div>`);
      anim($(".cs-res", ov), [{ opacity: 0, transform: "translate(-50%, 20px) scale(.94)" }, { opacity: 1, transform: "translate(-50%, 0)" }], { duration: 420, easing: "cubic-bezier(.34,1.56,.64,1)" });
      $("[data-ok]", ov).onclick = () => { anim(ov, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }).onfinish = () => { ov.remove(); grid(); detail(true); }; };
    };
    const kd = e => { if (e.code === "Space") { e.preventDefault(); take(); } };
    const pd = e => { if (e.target.closest(".btn")) return; take(); };
    addEventListener("keydown", kd); ov.addEventListener("pointerdown", pd);
  }

  BXY.UI.register("collection", { enter, leave(){trial?.destroy();trial=null;} });
})();
