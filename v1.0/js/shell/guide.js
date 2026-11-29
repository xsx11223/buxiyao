// 新手指引（用户 11-29：「缺少一些新手指引，特别是在抽完之后」「很多地方我都看不懂在干嘛」）
// 1. run()：师傅带着点——压暗全屏，挖亮要看的地方，旁边一个说话框，「下一步 / 知道了 / 跳过」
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
    sniper: T("role.sniper", "站在高台打前方 4×3 格，先打会飞的。"),
    caster: T("role.caster", "站在高台，法术伤害不看防御，专破冰壳，还能溅到旁边。"),
    medic: T("role.medic", "站在高台，奶血量最低的瓷器。"),
    // 11-30 新职业剑客（青花大盘）。不可枚举的 P.ROLES.jianke 照样取得到这一句
    jianke: T("role.jianke", "站在高台，打周围一圈的地面寒潮，不打飞的。")
  };
  // 器型自己的职业说明（11-30 总控：灯笼尊是狙击但站路上，不能套狙击那句「站在高台」），文案键 kind.<器型>.role
  const KIND_DO = { denglongzun: T("kind.denglongzun.role", "狙击里站在路上的一种：挡 1 只，往前喷火，先打没被挡住、往窑门走的；不打飞的。") };
  const roleDo = kind => KIND_DO[kind] || ROLE_DO[P.KINDS[kind].role];
  const G = (k, n, title, text) => ({ title: T(`guide.${k}.${n}.title`, title), text: T(`guide.${k}.${n}.body`, text) });

  // ---------------- 分步指引 ----------------
  const rectOf = (el) => { const r = el.getBoundingClientRect(), s = stage.getBoundingClientRect(), sc = BXY.UI.scale; return { x: (r.left - s.left) / sc, y: (r.top - s.top) / sc, w: r.width / sc, h: r.height / sc }; };
  function run(steps, flag, done) {
    const d = BXY.Save.data;
    if (flag && d.flags[flag]) { done && done(); return; }
    if ($(".guide", stage)) return;
    const g = h("div", "guide", `<div class="ghole"></div><div class="gbub glassy"><div class="who">周守诚</div><h4></h4><p></p><div class="grow"><button class="gskip">跳过</button><span class="gn"></span><button class="btn sm gnext">下一步</button></div></div>`);
    stage.insertBefore(g, $("#toast", stage));
    let i = -1;
    const hole = $(".ghole", g), bub = $(".gbub", g);
    const finish = () => { if (flag) BXY.Save.mut(dd => { dd.flags[flag] = true; }); anim(g, [{ opacity: 1 }, { opacity: 0 }], { duration: 240 }).onfinish = () => { g.remove(); done && done(); }; };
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
    $(".gskip", g).addEventListener("click", finish);
    anim(g, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
    next();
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
      <div class="row"><button class="btn ghost" data-v="0">好</button><button class="btn" data-v="codex">看招式演示</button></div>`).then(v => {
      if (v === "codex") go("codex", { tab: "porcelain", kind: p.kind, glaze, from: BXY.UI.current });
    });
  }

  // ---------------- 各处的第一次 ----------------
  // 第一次十连开完
  function afterFirstPull(el) {
    const card = () => $(".cards .card.shown", el) || $(".cards .card", el);
    run([
      Object.assign({ el: card, side: "right" }, G("pull", 1, "这是坯", "十只匣钵里开出来的是坯：捏好、还没上釉的胎。卡上写着器型和星级，星越多越难得、底子越好。")),
      Object.assign({ el: () => $(".front .role", card()), pad: 8, round: 10, side: "right" }, G("pull", 2, "职业", "先锋、重装站在路上挡寒潮；狙击、术师、医疗站在高台上打、奶。")),
      Object.assign({ el: () => $("[data-codex]", el), pad: 6, round: 30 }, G("pull", 3, "看不懂就点这里", "右上角的图鉴：每种瓷器的招式演示、三种寒潮、窑上的说法都在里面。")),
      Object.assign({ el: () => $("[data-tokiln]", el), pad: 8, round: 34, side: "top", last: "去烧窑" }, G("pull", 4, "下一步：烧窑", "坯要进窑烧过，才有釉色、成色，才能上阵。"))
    ], "guidePull");
  }
  function firstKilnOut(el) {
    run([
      Object.assign({ el: () => $(".cyc", el), side: "right" }, G("out", 1, "成色是各自开出来的", "同一窑出来，有的正品、有的精品。精品、窑变下面这几行绿字是它自带的词条。")),
      Object.assign({ el: () => $(".cylegend", el), pad: 6, round: 20, side: "top" }, G("out", 2, "成色差多少", "生烧 ×0.85、正品 ×1、精品 ×1.15 外加一条词条、窑变 ×1.15 外加两条。")),
      Object.assign({ el: () => $("[data-team]", el), pad: 8, round: 34, side: "top", last: "好" }, G("out", 3, "去编队", "挑最多 8 件带上战场。不知道带谁，先点「一键编队」。"))
    ], "guideKilnOut");
  }
  function collectionFirst(el) {
    run([
      Object.assign({ el: () => $(".kudetail .chips", el), pad: 8, side: "right" }, G("ku", 1, "这件瓷器的底细", "几级、成色、火路。鼠标移到这些字上，会告诉你是什么意思。")),
      Object.assign({ el: () => $(".kudetail .trait", el), pad: 8, side: "right" }, G("ku", 2, "釉的被动", "青花穿透、铜红暴击、铜绿溅射、影青减速。医疗瓷器换成治疗的版本。")),
      Object.assign({ el: () => $("[data-demo]", el), pad: 8, round: 30, side: "right" }, G("ku", 3, "招式演示", "点这里看它的普攻、小技能、三级大招是怎么打的。")),
      Object.assign({ el: () => $("[data-up]", el) || $(".kudetail .maxed", el), pad: 8, round: 34, side: "right", last: "知道了" }, G("ku", 4, "升级", "花彩料和银两，点一下就升一级。升到 3 级解锁大招。"))
    ], "guideKu");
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

  BXY.Guide = { run, pieceInfo, afterFirstPull, firstKilnOut, collectionFirst, ROLE_DO, roleDo };
})();
