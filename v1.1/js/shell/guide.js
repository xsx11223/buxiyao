// 新手指引（用户 11-29：「缺少一些新手指引，特别是在抽完之后」「很多地方我都看不懂在干嘛」）
// 1. run()：师傅带着点——压暗全屏，挖亮要看的地方，旁边一个说话框，「下一步 / 知道了」
// 2. pieceInfo()：点一只坯或瓷器，弹一张说明：职业干什么、放哪、技能、大招，能跳到图鉴看招式演示
// 3. [data-tip]：鼠标移上去出一行说明（瓷器库、图鉴里的名词）
// 每段指引只出一次，记在存档 flags 里；想再看去图鉴。
(function () {
  const { $, $$, h, anim, go, sfx, stage, pt } = BXY.UI;
  const P = BXY.Porcelain;
  // 文案由反重力写（js/shell/copy.js），没有时用这里的默认句子
  const T = (k, d) => (BXY.COPY && BXY.COPY[k]) || d;
  const ROLE_DO = {
    vanguard: T("role.vanguard", "站在路上挡住 2 只寒潮。部署便宜，小技能回薪火。"),
    guard: T("role.guard", "站在路上挡住 3 只寒潮，血厚防高，顶住硬的。"),
    sniper: T("role.sniper", "通常站在高台，优先攻击飞行敌人。射程随器型而变。"),
    caster: T("role.caster", "站在高台，法术伤害不看防御，专破冰壳，还能溅到旁边。"),
    medic: T("role.medic", "站在高台，奶血量最低的瓷器。"),
    // 11-30 新职业剑客（青花大盘）。不可枚举的 P.ROLES.jianke 照样取得到这一句
    jianke: T("role.jianke", "站在高台，打周围一圈的地面寒潮，不打飞的。")
  };
  // 器型自己的职业说明（11-30 总控：灯笼尊是狙击但站路上，不能套狙击那句「站在高台」），文案键 kind.<器型>.role
  const KIND_DO = { denglongzun: T("kind.denglongzun.role", "狙击里站在路上的一种：挡 1 只，往前喷火，先打没被挡住、往窑门走的；不打飞的。") };
  const roleDo = kind => P.GIFTS[kind]?.use || KIND_DO[kind] || ROLE_DO[P.KINDS[kind].role];

  // ---------------- 分步指引 ----------------
  const rectOf = (el) => { const r = el.getBoundingClientRect(), s = stage.getBoundingClientRect(), sc = BXY.UI.scale; return { x: (r.left - s.left) / sc, y: (r.top - s.top) / sc, w: r.width / sc, h: r.height / sc }; };
  function run(steps, flag, done) {
    const d = BXY.Save.data;
    if (flag && d.flags[flag]) { done && done(); return; }
    if ($(".guide", stage)) return;
    const g = h("div", "guide", `<div class="ghole"></div><div class="gbub glassy"><div class="who">周守诚</div><h4></h4><p></p><div class="grow"><span class="gn"></span><button class="btn sm gnext">下一步</button></div></div>`);
    stage.insertBefore(g, $("#toast", stage));
    const page = $(".screen", stage);
    if(page)page.inert=true;
    g.setAttribute('role','dialog');g.setAttribute('aria-modal','true');g.setAttribute('aria-label','周师傅指引');
    let i = -1, finished=false;
    const hole = $(".ghole", g), bub = $(".gbub", g);
    const finish = () => { if(finished)return;finished=true;if(page)page.inert=false; if (flag) BXY.Save.mut(dd => { dd.flags[flag] = true; }); anim(g, [{ opacity: 1 }, { opacity: 0 }], { duration: 240 }).onfinish = () => { g.remove(); done && done(); }; };
    const next = () => {
      i++;
      if (i >= steps.length) return finish();
      const s = steps[i], el = typeof s.el === "function" ? s.el() : typeof s.el === "string" ? $(s.el, stage) : s.el;
      const pad = s.pad == null ? 10 : s.pad;
      let r = el ? rectOf(el) : { x: 800, y: 450, w: 0, h: 0 };
      r = { x: r.x - pad, y: r.y - pad, w: r.w + pad * 2, h: r.h + pad * 2 };
      Object.assign(hole.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px", borderRadius: (s.round || 16) + "px", opacity: el ? 1 : 0 });
      $("h4", bub).textContent = s.title || ""; $("h4", bub).style.display = s.title ? "" : "none";
      $("p", bub).innerHTML = s.text;
      $(".gn", bub).textContent = `${i + 1} / ${steps.length}`;
      $(".gnext", bub).textContent = i === steps.length - 1 ? (s.last || "知道了") : "下一步";
      // 说话框放在亮处的旁边：下面放得下放下面，不然放上面；左右不出画面
      const bw = 460, bh = 210;
      let bx = Math.min(1600 - bw - 24, Math.max(24, r.x + r.w / 2 - bw / 2)), by = r.y + r.h + 18;
      if (s.side === "left") { bx = Math.max(24, r.x - bw - 20); by = Math.min(900 - bh - 24, Math.max(24, r.y)); }
      else if (s.side === "right") { bx = Math.min(1600 - bw - 24, r.x + r.w + 20); by = Math.min(900 - bh - 24, Math.max(24, r.y)); }
      else if (by + bh > 880 || s.side === "top") by = Math.max(24, r.y - bh - 18);
      if (!el) { bx = 800 - bw / 2; by = 340; }
      Object.assign(bub.style, { left: bx + "px", top: by + "px" });
      anim(bub, [{ opacity: 0, transform: "translateY(8px) scale(.97)" }, { opacity: 1, transform: "none" }], { duration: 320, easing: "cubic-bezier(.34,1.56,.64,1)" });
      if (el) anim(hole, [{ boxShadow: "0 0 0 9999px rgba(4,7,16,.72), 0 0 0 2px rgba(255,214,150,.0)" }, { boxShadow: "0 0 0 9999px rgba(4,7,16,.72), 0 0 0 3px rgba(255,214,150,.9), 0 0 30px rgba(255,170,90,.6)" }], { duration: 500, fill: "forwards" });
      sfx("tok");
      s.on && s.on(el);
    };
    $(".gnext", g).addEventListener("click", next);

    anim(g, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
    next();
    $(".gnext",g).focus({preventScroll:true});
  }

  // ---------------- 坯 / 瓷器说明卡 ----------------
  function pieceInfo(p) {
    const K = P.KINDS[p.kind], role = K.role, RO = P.ROLES[role], fired = p.level > 0;
    const A = P.attackOf(p.kind), SK = P.skillOf(p.kind), UL = P.ultOf(p.kind);   // 普攻、小技能按器型（11-29 夜，器型个性）
    const glaze = fired ? p.glaze : P.MATS[K.mat].jin[0];
    const tt = P.traitText({ kind: p.kind, glaze });
    BXY.UI.modal(`<div class="pinfo"><img src="${fired ? P.img(p) : P.cardArt(p.kind)}" alt="">
      <div class="pi-r"><div class="crumb r${K.star}">${P.TIERS[K.star].name} · ${"★".repeat(K.star)}</div><h3>${fired ? P.displayName(p) : K.name + "坯"}</h3>
        <dl><dt>职业</dt><dd><b>${RO.name}</b>：${roleDo(p.kind)}</dd>
          ${A ? `<dt>普攻</dt><dd><b>${A.name}</b>：${A.desc}</dd>` : ""}
          <dt>小技能</dt><dd><b>${SK.name}</b>：${SK.desc}</dd>
          <dt>三级大招</dt><dd><b>${UL.name}</b>：${UL.desc}</dd>
          <dt>釉</dt><dd>${fired ? `<b>${P.GLAZES[glaze].name}</b>「${tt.name}」：${tt.desc}` : `进窑时自己定：青花、铜红、铜绿、影青，各带一种被动`}</dd></dl>
        ${fired ? "" : `<p class="pi-n">现在还是坯（捏好、没上釉的胎），要进窑烧过才能上阵。</p>`}</div></div>
      <div class="row"><button class="btn ghost" data-v="0">好</button><button class="btn" data-v="codex">三维试招</button></div>`).then(v => {
      if (v === "codex") go("codex", { tab: "porcelain", kind: p.kind, glaze, from: BXY.UI.current });
    });
  }

  // ---------------- 各处的第一次 ----------------
  // 第一次十连开完
  function afterFirstPull(el) {
    if (BXY.Save.data.flags.guidePull) return;
    const b=$("[data-tokiln]",el);
    if (!b) return;
    b.classList.add("breathe");
    b.addEventListener("click", () => BXY.Save.mut(d => { d.flags.guidePull=true; }), {once:true});
  }
  function kilnFirst(el) {
    run([
      {el:()=>$(".kf-slots",el),side:"left",title:"每窑最多烧四件",text:"打勾的进窑，其他的留着下次烧。<b>点选，再点取消。</b>师傅已经选好了挡路、远射、法术和治疗。"},
      {el:()=>$(".kf-tune",el),side:"left",title:"给守同一路口的瓷器配两色",text:"点器名选主烧，更容易出窑变。下方可改釉色。已配好<b>铜红挡路、青花远射</b>，合击就能破甲。",last:"我来装匣"}
    ],"guidePick");
  }
  function firstKilnOut(el) {
    run([
      {el:()=>$(".kf-row",el),side:"left",title:"这些瓷器可以出战了",text:"点小图看每件的属性。正品有基础能力，精品多一条词条，窑变有两条和专属能力。"},
      {el:()=>$("[data-act=team]",el),side:"top",title:"先用这一窑守住第一关",text:"点<b>去编队</b>，刚烧好的瓷器会自动入队。剩下的坯留到下次，从第二窑起可以一键烧。",last:"去看看"}
    ],"guideKilnOut");
  }
  function collectionFirst(el) {
    run([
      {el:()=>$(".kudetail .trait",el),side:"right",title:"先看这件瓷器能帮什么忙",text:"要拦怪就选地面瓷器，打飞怪就选高台狙击。想破甲，让两件不同釉色的攻击瓷器打同一只怪。"},
      {el:()=>$("[data-demo]",el),side:"right",title:"不确定怎么用？直接试招",text:"点<b>三维试招</b>看普攻、小技能和大招，不花薪火。实战要升到三级才能开大招。",last:"我来试试"}
    ],"guideKu");
  }

  // ---------------- 悬停说明 ----------------
  const tip = h("div", "tipbox"); tip.style.display = "none"; stage.append(tip);
  let tipFor = null;
  stage.addEventListener("pointerover", e => {
    const t = e.target.closest("[data-tip]");
    if (!t || t === tipFor) { if (!t) { tip.style.display = "none"; tipFor = null; } return; }
    tipFor = t; tip.innerHTML = t.dataset.tip; tip.style.display = "block";
    const r = rectOf(t), w = Math.min(380, tip.offsetWidth || 300);
    tip.style.left = Math.min(1600 - w - 16, Math.max(16, r.x + r.w / 2 - w / 2)) + "px";
    tip.style.top = (r.y > 120 ? r.y - tip.offsetHeight - 10 : r.y + r.h + 10) + "px";
    anim(tip, [{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], { duration: 180 });
  });
  stage.addEventListener("pointerdown", () => { tip.style.display = "none"; tipFor = null; });

  BXY.Guide = { run, pieceInfo, afterFirstPull, kilnFirst, firstKilnOut, collectionFirst, ROLE_DO, roleDo };
})();
