// 烧窑 v6（v4 用户 11-29 晚：「三个板块……更想要类似那种卡牌游戏……搭配组合的丰富度」；
//          v5 用户 11-29 夜试玩：「把烧制的时候的那个 QTE……去掉……当做一个策略选择」「我不能把我的青花梅瓶做成铜红梅瓶吗」；
//          v6 用户 11-29 夜：「那个就是指的最后指火那个操作，我没太搞明白」「用更有策略性的角度……但是也不能做的太难」，三个方向里选了甲「看火照，定止火」）
//   ① 满窑：每只坯点色点定釉色（青花 / 铜红 / 铜绿 / 影青）→ 点坯卡自动进窑位（也能拖），坯下面标「几更熟」→ 封窑门 → 满窑牌三选一
//   ② 烧窑：还原焰 / 氧化焰 + 火路牌三选一 → 看火照：一更到五更每膛的火照摆成一张表，点一列就是在那一更止火 → 一更一更烧到那一更，熄火
//   ③ 开窑：开窑牌三选一 → 点一下敲开一只匣钵，每只的成色各自开出来
// 三张牌各属一系（烈 / 坚 / 润），同系凑 2、3 张有搭配加成（porcelain.js 的 KILN.SETS）；火候的数在 KILN.FIRE。
// 成色分 q = 气氛 + 火候 + 牌和搭配；q 越高，开出精品、窑变的机会越大。烧窑这一步没有随机，只有算；不出现「赌」这类字。
// 第一窑师傅把他看好的那一更点亮、标「师傅看好」，照着点就能过；第二窑起师傅只说一句提示，不替玩家点。
// 能点的牌（烧窑牌、坯卡）外面都套一层不动的 .hit / .tcw 接点击和悬停，动的只是里面：
// 11-29 夜用户说「点卡片老是没反应、要点两下」，实测是牌悬停时上抬、倾斜，鼠标在牌边上时一按牌就跑开了。
// 文案先用这里的默认句子；反重力写好的放在 BXY.COPY（js/shell/copy.js），有就用它的。
(function () {
  const { $, $$, h, anim, wait, pt, go, sfx, burst, ripple, shake, resBar, topLeft, toast, masterHTML, say, confirm, audio } = BXY.UI;
  const P = BXY.Porcelain;
  const T = (k, d) => (BXY.COPY && BXY.COPY[k]) || d;
  const STEPS = ["满窑", "烧窑", "开窑"], NUM = "一二三";
  const ZONE_ORDER = ["dadu", "xiaodu", "yutang"];
  const ZONE_BOX = { dadu: [404, 800], xiaodu: [812, 1090], yutang: [1102, 1360] };
  const SLOT_X = { dadu: [462, 548, 634, 720], xiaodu: [866, 951, 1036], yutang: [1150, 1231, 1312] };
  const SLOT_Y = 566;
  const SK = [[322, 569], [429, 567], [533, 563], [637, 562], [741, 559], [952, 563], [1050, 565], [1146, 568], [1244, 574], [1347, 580]];
  const FRONT = { yaoqian: { hole: [450, 544] }, shaoyao: { hole: [620, 540] } };
  // 火照试片的图：生、将熟、熟各一张，稍过、过火共用「过」那张
  const HZ_IMG = { sheng: "sheng", jiangshu: "jiangshu", shu: "shu", shaoguo: "guo", guohuo: "guo" };
  const GENG = "一二三四五", gengName = t => GENG[t - 1] + "更";
  // 釉色说明：鼠标停在瓷器上才弹出（11-29 夜总控转用户：说明能删就删）
  const GLAZE_TIP = { qinghua: "耐火，熟得慢，熟了还能撑一更", tonghong: "娇气，熟的就那一更，过了火跑色",
    tonglv: "娇气，熟的就那一更，过了火跑色；要氧化焰", yingqing: "火候低，要的火不多" };
  const glazeTip = g => `${P.GLAZES[g].name}：${T("glaze.tip." + g, GLAZE_TIP[g])}`;
  const ZONE_TIP = { dadu: "大肚：前膛，火大，熟得快", xiaodu: "小肚：火不大不小", yutang: "余堂：后膛，火小，熟得慢" };
  const flames = z => `<span class="zf">${"<b></b>".repeat(P.KILN.FIRE.speed[z])}</span>`;
  // 两种气氛的叫法都走文案条目。11-30 总控派反重力考证：「紧火」在窑上指猛火急烧那一段，不是还原焰；「清火」查不到出处；
  // 镇窑没有风门，靠多投柴压出浓烟得还原焰、清渣孔进风烧掉煤烟。所以界面上直接叫还原焰、氧化焰（键名 jin / qing 是旧叫法留下的）
  const ATM = { jin: { name: "还原焰", desc: "多投柴、压浓烟，缺氧烧", say: "还原焰：多添柴压浓烟。青花、铜红、影青都好，铜绿每只 −1。" },
    qing: { name: "氧化焰", desc: "少投柴、多进风，明火烧", say: "氧化焰：少添柴多进风。铜绿正好，青花、铜红、影青每只 −1。" } };
  const atm = (a, k) => T(`atmos.${a}.${k}`, ATM[a][k]);
  // 铜绿和别的釉混在一窑：气氛总有一边吃亏（11-30 总控：接受这个规则，但玩家自己选了铜绿又装进满窑，要提示，不能让人吃了负分还不知道为什么）
  const isMixLv = list => list.some(r => r.glaze === "tonglv") && list.some(r => r.glaze !== "tonglv");
  const mixLine = () => T("master.tonglv.mix", "铜绿要的火和别的釉相反，混在一窑总有一边吃亏。铜绿最好单另一窑烧。");
  const DECK_NAME = { man: "满窑牌", fire: "火路牌", kai: "开窑牌" };
  let K = null, root = null, L = null, cleanup = [], frontBg = "yaoqian";
  const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); cleanup.push(() => t.removeEventListener(ev, fn, o)); };
  const loop = fn => { let id = 0, last = performance.now(); const f = now => { const dt = Math.min(.1, (now - last) / 1000); last = now; if (fn(dt, now) !== false) id = requestAnimationFrame(f); }; id = requestAnimationFrame(f); cleanup.push(() => cancelAnimationFrame(id)); };
  const timer = (ms, fn) => { const id = setTimeout(fn, ms); cleanup.push(() => clearTimeout(id)); };
  function clearStep() { cleanup.forEach(f => f()); cleanup = []; }
  const matVar = m => m === "qingliao" ? "var(--q)" : m === "tongliao" ? "var(--t)" : "var(--y)";
  const GZ = ["qinghua", "tonghong", "tonglv", "yingqing"];
  const gzColor = g => P.GLAZES[g].color;
  const isCu = g => g === "tonghong" || g === "tonglv";
  const setGlaze = (r, g) => { r.glaze = g; r.mat = P.KILN.GLAZE_MAT[g]; };
  // 包一层不动的外壳：点击、悬停、倾斜都挂在外壳上（CSS 变量往里传），里面的牌怎么抬、怎么斜都不影响点没点中
  const hitWrap = html => `<div class="hit">${html}</div>`;
  const picked = () => ["man", "fire", "kai"].map(k => K.pick[k]).filter(Boolean);
  const hasMod = (key) => picked().some(id => P.cardOf(id).mods.some(([k]) => k === key)) || P.setBonus(picked()).mods.some(m => m.k === key);

  function stepBar(cur) {
    return `<div class="ksteps">${STEPS.map((n, i) => `${i ? `<b class="${i <= cur ? "done" : ""}"></b>` : ""}<span class="${i < cur ? "done" : i === cur ? "cur" : ""}"><i>${NUM[i]}</i>${n}</span>`).join("")}</div>`;
  }
  function setStep(i, bg, html, cls) {
    clearStep();
    $(".kbar", root).innerHTML = i == null ? "" : stepBar(i);
    const imgs = $$(".kbg", root), next = imgs[0].classList.contains("on") ? imgs[1] : imgs[0], prev = next === imgs[0] ? imgs[1] : imgs[0];
    const src = `assets/ui/bg/${bg}.webp`;
    if (!next.src.endsWith(src)) next.src = src;
    if (!prev.src.endsWith(src) || !prev.classList.contains("on")) { next.classList.add("on"); prev.classList.remove("on"); }
    L.className = "klayer " + (cls || "");
    L.innerHTML = html;
    $$(".scoop", L).forEach(s => BXY.UI.edge(s));
    anim(L, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, fill: "backwards" });
  }
  const banner = (good, title, sub) => {
    L.insertAdjacentHTML("beforeend", `<div class="banner scoop ${good === true ? "ok" : good === false ? "bad" : ""}"><h3>${title}</h3><p>${sub}</p></div>`);
    const b = $(".banner:last-of-type", L); BXY.UI.edge(b);
    anim(b, [{ opacity: 0, transform: "translate(-50%, 20px) scale(.95)" }, { opacity: 1, transform: "translate(-50%, 0)" }], { duration: 420, easing: "cubic-bezier(.34,1.56,.64,1)" });
    return b;
  };

  // ======================= 入口 =======================
  function enter(el) {
    root = el;
    const d = BXY.Save.data;
    const blanks = d.porcelains.filter(p => p.level === 0);
    el.innerHTML = `<img class="kbg bg on" alt=""><img class="kbg bg" alt=""><div class="kshade"></div>
      ${topLeft("烧窑", "Firing")}${resBar()}<div class="kbar"></div><div class="klayer"></div><div class="kdeck"></div>
      <button class="khelp glassy" data-khelp data-tip="景德镇柴窑 · 一窑三步：每一步是什么、怎么做"><i>?</i>怎么烧</button>`;
    L = $(".klayer", el);
    BXY.Kaixia.preload(["k_sheng", "k_zheng", "k_jing", "k_yao"], "r");   // 开窑敲匣的帧先拉下来
    $("[data-back]", el).addEventListener("click", e => { e.stopImmediatePropagation(); leaveAsk(pt(e)); }, { capture: true });
    $("[data-khelp]", el).addEventListener("click", () => intro());
    const probe = new Image(); probe.onerror = () => { frontBg = "shaoyao"; }; probe.src = "assets/ui/bg/yaoqian.webp";
    if (!blanks.length) return empty();
    const first = d.kiln.fired === 0;
    K = { first, rack: blanks.map(p => { const r = { id: p.id, kind: p.kind, star: p.star, zone: null, slot: null }; setGlaze(r, P.defaultGlaze(p.kind)); return r; }),
      offer: { man: P.drawCards("man", first), fire: P.drawCards("fire", first), kai: P.drawCards("kai", first) }, pick: {},
      atmos: "jin", atmosSet: false, stop: null, fired: false };
    // 调试和截图：?kstep=intro / manpick / shaoyao / kanhuo / shaohuo / kaipick / kaiyao / chuyao（照师傅的装、每步挑第一张、止火挑师傅看好的那一更）
    const ks = new URLSearchParams(location.search).get("kstep");
    if (ks && ks !== "manyao") {
      if (ks === "intro") { manyao(); return intro(); }
      assignAll(); K.pieces = K.rack.filter(r => r.zone);
      if (ks === "manpick") return manPick();
      K.pick.man = K.offer.man[0];
      if (ks === "shaoyao") return shaoyao();
      K.pick.fire = K.offer.fire[0];
      if (ks === "kanhuo" || ks === "peichai") return kanhuo();
      K.stop = bestStop();
      if (ks === "shaohuo" || ks === "huozhao") { kanhuo(); return shaohuo(); }
      if (ks === "kaipick") return kaiPick();
      K.pick.kai = K.offer.kai[0]; computeResults();
      // 调试：&kgrades=sheng,zheng,jing,yao 把前几只的成色改成这些（看四种开匣光色）
      const kg = new URLSearchParams(location.search).get("kgrades");
      if (kg) kg.split(",").forEach((g, i) => { if (K.results[i]) K.results[i].grade = { sheng: "shengshao", zheng: "zhengpin", jing: "jingpin", yao: "yaobian" }[g] || K.results[i].grade; });
      if (ks === "kaiyao") return kaiyao();
      kaiyao(); return chuyao();
    }
    manyao();
    if (!d.flags.kilnIntro) intro(true);
  }
  function assignAll() {
    K.rack.filter(r => !r.zone).sort((a, b) => b.star - a.star).forEach(r => { const b = bestSlot(r); if (b) { r.zone = b.z; r.slot = b.i; } });
  }
  async function leaveAsk(p) {
    if (!K || K.done) return go("home", {}, p);
    if (await confirm("先不烧了？", "这一窑还没烧完。装进去的坯会放回坯架，下次接着烧。", '<span class="fb">回</span>窑场', "接着烧")) { clearStep(); go("home", {}, p); }
  }
  function empty() {
    setStep(null, "manyao", `<div class="kempty scoop"><h3>坯架是空的</h3><p>先去挑几只坯来。</p><button class="btn" data-gogacha>去挑坯</button></div>`, "empty");
    on($("[data-gogacha]", L), "click", e => go("gacha", {}, pt(e)));
  }

  // ======================= 介绍：景德镇柴窑 · 一窑三步 =======================
  function intro(firstTime) {
    if ($(".kintro", root)) return;
    // 每一步两段：窑上真实怎么做（culture），游戏里选什么有什么结果（game，列表）。字由反重力写在 copy.js，这里是兜底
    const col = (n, title, key, d) => `<div class="kin-c"><div class="kin-n"><i>${NUM[n]}</i>${title}</div><div class="kin-what">${T(key + ".what", d.what)}</div>
      <div class="kin-cul"><em>窑上怎么做</em><p>${T(key + ".culture", d.culture)}</p></div>
      <div class="kin-game"><em>游戏里</em><ul>${[].concat(T(key + ".game", d.game)).map(x => `<li>${x}</li>`).join("")}</ul></div></div>`;
    // 三系搭配不放这里了（面板太高）：挑牌时牌面、牌桌上都写着，图鉴「窑上说法」也有
    // 11-29 夜用户：「游戏设定会不会太长了，别人看起来不舒服，做的简略一点」：每栏一句窑上、三行游戏里
    const ov = h("div", "kintro", `<div class="kin scoop">
      <div class="kin-hd"><div><small>景德镇 · 柴窑</small><h2>${T("intro.title", "一窑三步")}</h2></div>
        <p>${T("intro.lead", "柴窑前热后凉。周师傅带你烧第一窑。")}</p></div>
      <div class="kin-cols">
        ${col(0, "满窑", "intro.s1", { what: "定釉色，装窑", culture: "坯装进匣钵，码进窑里。窑里前热后凉。",
          game: ["点色点换釉：青花、铜红、铜绿、影青", "大肚火大熟得快，余堂火小熟得慢", "装满十个位，火才走得匀"] })}
        ${col(1, "烧窑", "intro.s2", { what: "定气氛，看火照，定止火", culture: "把桩师傅钩出火照，看釉熟没熟，熟了就止火。铜红要还原焰，铜绿要氧化焰。",
          game: ["还原焰铜绿 −1，氧化焰其余 −1", "五更的火照摆成一张表，挑一更止火", "熟 +1，将熟、稍过 0，生、过火 −1"] })}
        ${col(2, "开窑", "intro.s3", { what: "凉窑，敲开匣钵", culture: "止火后等窑慢慢凉透，太急瓷器会炸。",
          game: ["三张开窑牌挑一张", "成色分越高，精品、窑变越多", "精品带 1 条词条，窑变带 2 条"] })}
      </div>
      <div class="kin-ft"><div class="kin-q">${T("intro.score", "成色分 = 气氛 + 火候 + 牌。第一窑师傅兜底，不出生烧。").replace(/^成色分/, "<b>成色分</b>")}<br>
        ${[-2, -1, 0, 1, 2].map(q => { const r = P.KILN.GRADE_ROLL[q]; return `<span><i>${q > 0 ? "+" + q : q}</i>精品 ${Math.round(r[2] * 100)}%${r[3] ? ` · 窑变 ${Math.round(r[3] * 100)}%` : ""}</span>`; }).join("")}</div>
        <button class="btn" data-kgo>${firstTime ? "开始满窑" : "接着烧"}</button></div></div>`);
    root.append(ov);
    $$(".scoop", ov).forEach(s => BXY.UI.edge(s, 18));
    anim(ov, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
    anim($(".kin", ov), [{ opacity: 0, transform: "translateY(24px) scale(.97)" }, { opacity: 1, transform: "none" }], { duration: 520, easing: "cubic-bezier(.2,.8,.25,1)" });
    $$(".kin-c", ov).forEach((c, i) => anim(c, [{ opacity: 0, transform: "translateY(18px)" }, { opacity: 1, transform: "none" }], { duration: 480, delay: 200 + i * 120, easing: "cubic-bezier(.2,.8,.25,1)", fill: "backwards" }));
    $$(".kin-c", ov).forEach(c => BXY.UI.tilt(c, { max: 3 }));
    const close = () => { BXY.Save.mut(d => { d.flags.kilnIntro = true; }); anim(ov, [{ opacity: 1 }, { opacity: 0 }], { duration: 260 }).onfinish = () => ov.remove(); };
    $("[data-kgo]", ov).addEventListener("click", close);
    ov.addEventListener("click", e => { if (e.target === ov) close(); });
  }

  // ======================= 牌：牌面、牌桌（已挑的牌和三系进度）=======================
  function cardHTML(deck, id) {
    const C = P.cardOf(id), G = P.KILN.TAGS[C.tag];
    const lines = P.cardLines(id).map(m => `<li class="${m.good === true ? "up" : m.good === false ? "dn" : "sp"}">${m.text}</li>`).join("");
    // 挑了它以后搭配会不会成套
    const before = P.setBonus(picked()).n[C.tag], after = before + 1, S = P.KILN.SETS[C.tag];
    const hint = after >= 2 && S[Math.min(3, after)] ? `<div class="sethint on">凑成 ${G.name}×${Math.min(3, after)}：${S[Math.min(3, after)].map(([k, v]) => P.modText({ k, v })).join("、")}</div>`
      : `<div class="sethint">${G.name}系 · 再凑一张：${S[2].map(([k, v]) => P.modText({ k, v })).join("、")}</div>`;
    return `<button class="fcard scoop rare${C.rare}" data-card="${id}" style="--tc:${G.color}"><span class="rr">${P.KILN.RARE[C.rare].name}</span><span class="tg">${G.name}</span>
      <h3>${C.name}</h3><p>${T("card." + id, C.text)}</p><ul>${lines}</ul>${hint}<span class="pick">挑这张</span></button>`;
  }
  function renderDeck(show) {
    const box = $(".kdeck", root); if (!box) return;
    if (!show) { box.classList.remove("on"); return; }
    const sb = P.setBonus(picked());
    box.innerHTML = `<div class="dslots">${["man", "fire", "kai"].map(k => { const id = K.pick[k], C = id && P.cardOf(id);
        return `<div class="dslot ${C ? "got" : ""}" style="--tc:${C ? P.KILN.TAGS[C.tag].color : "transparent"}" ${C ? `data-tip="${C.name}：${P.cardLines(id).map(m => m.text).join("、")}"` : ""}><small>${DECK_NAME[k]}</small>${C ? `<b>${C.name}</b><i>${P.KILN.TAGS[C.tag].name}</i>` : "<b class='no'>还没挑</b>"}</div>`; }).join("")}</div>
      <div class="dsets">${Object.keys(P.KILN.TAGS).map(t => { const n = sb.n[t], G = P.KILN.TAGS[t];
        return `<span class="${n >= 2 ? "on" : ""}" style="--tc:${G.color}"><i>${G.name}</i>${"●".repeat(n)}${"○".repeat(Math.max(0, 3 - n))}${n >= 2 ? `<em>${P.KILN.SETS[t][Math.min(3, n)].map(([k, v]) => P.modText({ k, v })).join("、")}</em>` : ""}</span>`; }).join("")}</div>`;
    box.classList.add("on");
  }
  // 三张牌摆开，点一张：牌飞进牌桌，接着走下一步
  function cardRow(deck, onPick) {
    const row = $(".pickfire", L);
    row.innerHTML = K.offer[deck].map(id => hitWrap(cardHTML(deck, id))).join("");
    $$(".scoop", row).forEach(s => BXY.UI.edge(s));
    $$(".hit", row).forEach((w, i) => {
      const b = $(".fcard", w);
      BXY.UI.tilt(w, { max: 9 });
      anim(b, [{ opacity: 0, transform: `translateY(60px) rotate(${(i - 1) * 6}deg) scale(.9)` }, { opacity: 1, transform: "none" }], { duration: 560, delay: 120 + i * 110, easing: "cubic-bezier(.2,.8,.25,1)", fill: "backwards" });
      on(w, "click", () => {
        if (K.pick[deck]) return;
        K.pick[deck] = b.dataset.card;
        sfx("seal");
        $$(".hit", row).forEach(c => { if (c !== w) anim(c, [{ opacity: 1 }, { opacity: 0, transform: "translateY(40px) scale(.92)" }], { duration: 320, fill: "forwards" }); });
        const r = w.getBoundingClientRect(), s = BXY.UI.stage.getBoundingClientRect(), sc = BXY.UI.scale;
        burst((r.left - s.left) / sc + r.width / sc / 2, (r.top - s.top) / sc + 120, { count: 26, dist: 120 });
        anim(w, [{ transform: "none" }, { transform: "translateY(-30px) scale(1.06)", offset: .4 }, { transform: "translateY(260px) scale(.4)", opacity: 0 }], { duration: 760, delay: 160, easing: "cubic-bezier(.5,0,.4,1)", fill: "forwards" });
        timer(800, () => { renderDeck(true); const sb = P.setBonus(picked()), tag = P.cardOf(K.pick[deck]).tag; if (sb.n[tag] >= 2) { sfx("gold"); toast(`凑成 ${P.KILN.TAGS[tag].name}×${sb.n[tag]}：${P.KILN.SETS[tag][Math.min(3, sb.n[tag])].map(([k, v]) => P.modText({ k, v })).join("、")}`, 2200); } });
        timer(1000, onPick);
      });
    });
    timer(500, () => sfx("flip"));
  }

  // ======================= ① 满窑：点一下自动装，也能拖 =======================
  function manyao() {
    const zonesHTML = ZONE_ORDER.map(z => { const Z = P.ZONES[z], [x0, x1] = ZONE_BOX[z];
      return `<div class="zone" data-zone="${z}" style="left:${x0}px;width:${x1 - x0}px;--zc:var(--${Z.mat === "qingliao" ? "q" : Z.mat === "tongliao" ? "t" : "y"})">
        <div class="zl glassy" data-tip="${T("zone.tip." + z, ZONE_TIP[z])}"><i></i>${Z.name}${flames(z)}<em>放${GZ.filter(g => P.KILN.GLAZE_MAT[g] === Z.mat).map(g => P.GLAZES[g].name).join("、")}</em><span class="full">满了</span></div><div class="floor"></div></div>`; }).join("");
    const slotsHTML = ZONE_ORDER.map(z => SLOT_X[z].map((x, i) => `<div class="slot empty" data-zone="${z}" data-i="${i}" style="left:${x}px;top:${SLOT_Y}px"><div class="a"></div></div>`).join("")).join("");
    setStep(0, "manyao", `${zonesHTML}${slotsHTML}<div class="rack"></div>
      <div class="mz-btns"><button class="btn ghost sm" data-auto>照师傅的装</button><button class="btn" data-seal disabled>封窑门</button></div>
      ${masterHTML(K.first ? T("master.manyao.first", "每只坯烧什么釉你来定：点坯卡下面的色点就换。再点坯卡，它自己进对的窑位：青花进大肚，铜红、铜绿进小肚，影青进余堂。") : T("master.manyao.later", "定好釉色再装窑。大肚只有四个位。"), "mz-m")}`, "mz");
    renderDeck(false);
    renderRack();
    on($("[data-auto]", L), "click", autoFill);
    on($("[data-seal]", L), "click", sealDoor);
    $$(".slot", L).forEach(s => on(s, "click", () => { const pc = K.rack.find(r => r.zone === s.dataset.zone && r.slot === +s.dataset.i); if (pc) unplace(pc); }));
    refreshKiln();
  }
  function renderRack() {
    const rack = $(".rack", L); if (!rack) return;
    const waiting = K.rack.filter(r => !r.zone);
    // 每张坯卡下面四个色点：点哪个就烧哪个釉（11-29 夜用户：「我不能把我的青花梅瓶做成铜红梅瓶吗」）
    rack.innerHTML = waiting.length ? waiting.map(r => `<div class="tcw" data-id="${r.id}"><div class="tc r${r.star}" style="--sc:${gzColor(r.glaze)}" data-tip="${P.KINDS[r.kind].name}坯 · ${glazeTip(r.glaze)}">
        <img src="assets/ui/porcelain/pi_${r.kind}.webp" alt="" draggable="false"><span class="nm">${P.KINDS[r.kind].name}<em>${P.GLAZES[r.glaze].name}</em></span>
        <div class="gz4">${GZ.map(g => `<button data-gz="${g}" class="${g === r.glaze ? "on" : ""}" style="--gc:${gzColor(g)}" aria-label="烧成${P.GLAZES[g].name}" data-tip="烧成${P.GLAZES[g].name}${P.KINDS[r.kind].name} · 进${P.ZONES[P.MATS[P.KILN.GLAZE_MAT[g]].zone].name}"></button>`).join("")}</div></div></div>`).join("")
      : `<div class="rack-empty">坯都装进去了</div>`;
    $$(".tcw", rack).forEach(w => {
      const r = K.rack.find(x => x.id === w.dataset.id);
      on(w, "pointerdown", e => { if (e.target.closest("[data-gz]")) return; startDrag(e, r, w); });
      $$("[data-gz]", w).forEach(b => on(b, "click", e => { e.stopPropagation(); if (r.glaze === b.dataset.gz) return; setGlaze(r, b.dataset.gz); sfx("tok"); renderRack(); refreshKiln();
        if (b.dataset.gz === "tonglv" && !K.lvWarned && isMixLv(K.rack)) { K.lvWarned = true; say(root, mixLine()); } }));
      BXY.UI.tilt(w, { max: 10 });
    });
    const hint = $(".rack-hint", L);
    if (hint) hint.style.display = waiting.length ? "" : "none";
  }
  const freeSlots = z => SLOT_X[z].map((_, i) => i).filter(i => !K.rack.some(x => x.zone === z && x.slot === i));
  // 点一下自动装：先进这种釉本来的窑位；满了，进一个它能烧熟的膛（青花别进余堂，铜釉、影青别进大肚），再不行随便哪个空位
  function bestSlot(r) {
    const home = P.MATS[r.mat].zone;
    const z = [home].concat(ZONE_ORDER.filter(zz => zz !== home && P.ripeGeng(r.glaze, zz).length), ZONE_ORDER).find(zz => freeSlots(zz).length);
    return z ? { z, i: freeSlots(z)[0] } : null;
  }
  function startDrag(e, r, card) {
    e.preventDefault();
    const p0 = pt(e);
    let ghost = null, x = p0.x, y = p0.y, vx = 0, near = null, moved = false;
    const lift = () => {
      ghost = h("div", `dragghost r${r.star}`, `<img src="assets/ui/porcelain/pi_${r.kind}.webp" alt="">`);
      ghost.style.setProperty("--sc", gzColor(r.glaze));
      L.append(ghost); card.classList.add("lifted");
      $$(".zone", L).forEach(z => z.classList.toggle("hot", P.ZONES[z.dataset.zone].mat === r.mat));
    };
    const move = ev => {
      const p = pt(ev);
      if (!moved && Math.hypot(p.x - p0.x, p.y - p0.y) < 8) return;
      if (!moved) { moved = true; lift(); }
      vx = vx * .6 + (p.x - x) * .4; x = p.x; y = p.y;
      ghost.style.transform = `translate(${x - 40}px, ${y - 60}px) rotate(${Math.max(-18, Math.min(18, vx * 1.6))}deg) scale(1.12)`;
      let best = null, bd = 90;
      $$(".slot.empty", L).forEach(s => { const sx = +s.style.left.slice(0, -2), sy = SLOT_Y + 42; const dd = Math.hypot(sx - x, sy - y); if (dd < bd) { bd = dd; best = s; } });
      if (best !== near) { if (near) near.classList.remove("near"); near = best; if (near) { near.classList.add("near"); sfx("hover"); } }
    };
    const up = () => {
      removeEventListener("pointermove", move); removeEventListener("pointerup", up);
      if (!moved) {
        const b = bestSlot(r); if (!b) { toast("窑里装满了"); return; }
        const cb = card.getBoundingClientRect(), s = BXY.UI.stage.getBoundingClientRect(), sc = BXY.UI.scale;
        const g = h("div", `dragghost r${r.star}`, `<img src="assets/ui/porcelain/pi_${r.kind}.webp" alt="">`); g.style.setProperty("--sc", gzColor(r.glaze));
        g.style.transform = `translate(${(cb.left - s.left) / sc}px, ${(cb.top - s.top) / sc}px)`; L.append(g); card.classList.add("lifted");
        return place(r, b.z, b.i, g, 340);
      }
      $$(".zone", L).forEach(z => z.classList.remove("hot"));
      card.classList.remove("lifted");
      if (near) { near.classList.remove("near"); place(r, near.dataset.zone, +near.dataset.i, ghost, 200); }
      else {
        const b = card.getBoundingClientRect(), s = BXY.UI.stage.getBoundingClientRect(), sc = BXY.UI.scale;
        anim(ghost, [{ transform: ghost.style.transform }, { transform: `translate(${(b.left - s.left) / sc}px, ${(b.top - s.top) / sc}px) scale(1)` }], { duration: 380, easing: "cubic-bezier(.34,1.56,.64,1)" }).onfinish = () => ghost.remove();
      }
    };
    addEventListener("pointermove", move); addEventListener("pointerup", up);
    cleanup.push(() => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); ghost && ghost.remove(); });
  }
  function place(r, zone, i, ghost, dur) {
    r.zone = zone; r.slot = i;
    const s = $(`.slot[data-zone="${zone}"][data-i="${i}"]`, L);
    const sx = +s.style.left.slice(0, -2);
    const done = () => {
      ghost && ghost.remove();
      sfx("tok"); burst(sx, SLOT_Y + 70, { count: 8, dist: 30, color: "#E8DCC4", glow: "#B8A880" });
      anim(s, [{ transform: "scale(1.18, .82)" }, { transform: "scale(.94, 1.06)", offset: .5 }, { transform: "none" }], { duration: 360, easing: "ease-out" });
      renderRack(); refreshKiln();
    };
    if (ghost) anim(ghost, [{ transform: ghost.style.transform || "none" }, { transform: `translate(${sx - 32}px, ${SLOT_Y}px) scale(.8)` }], { duration: dur || 200, easing: "cubic-bezier(.3,.7,.4,1)" }).onfinish = done;
    else done();
  }
  function unplace(r) { r.zone = null; r.slot = null; sfx("flip"); renderRack(); refreshKiln(); }
  function refreshKiln() {
    const mixed = isMixLv(K.rack.filter(x => x.zone));
    $$(".slot", L).forEach(s => {
      const r = K.rack.find(x => x.zone === s.dataset.zone && x.slot === +s.dataset.i);
      s.classList.toggle("empty", !r);
      s.style.setProperty("--sc", r ? gzColor(r.glaze) : "transparent");
      // 坯下面标这一膛几更熟（不算牌）：满窑时就看得出三膛熟的时候对不齐，挪一挪能让它们同一更熟
      const ripe = r ? P.ripeGeng(r.glaze, s.dataset.zone) : [];
      $(".a", s).innerHTML = r ? `<img src="assets/ui/porcelain/pi_${r.kind}.webp" alt="">` : "";
      let rp = $(".rp", s); if (!rp) { rp = h("span", "rp"); s.append(rp); }
      rp.className = `rp ${r ? "" : "off"} ${r && !ripe.length ? "no" : ""} ${r && mixed && r.glaze === "tonglv" ? "mix" : ""}`;
      rp.textContent = r ? (ripe.length ? ripe.map(t => GENG[t - 1]).join("") + "更熟" : "熟不了") : "";
      if (r) s.dataset.tip = `${P.KINDS[r.kind].name}坯 · ${glazeTip(r.glaze)}${mixed && r.glaze === "tonglv" ? " · " + mixLine() : ""}`; else delete s.dataset.tip;
    });
    ZONE_ORDER.forEach(z => { const full = K.rack.filter(r => r.zone === z).length >= P.ZONES[z].slots; $(`.zone[data-zone="${z}"]`, L).classList.toggle("isfull", full); });
    const n = K.rack.filter(r => r.zone).length;
    const seal = $("[data-seal]", L); seal.disabled = !n; seal.classList.toggle("breathe", n > 0 && !K.rack.some(r => !r.zone));
  }
  function autoFill() {
    let k = 0;
    K.rack.filter(r => !r.zone).sort((a, b) => b.star - a.star).forEach(r => {
      const b = bestSlot(r); if (!b) return;
      r.zone = b.z; r.slot = b.i;
      const s = $(`.slot[data-zone="${b.z}"][data-i="${b.i}"]`, L);
      timer(k++ * 90, () => { anim(s, [{ transform: "translateY(-30px) scale(.8)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 380, easing: "cubic-bezier(.34,1.56,.64,1)" }); sfx("tok"); });
    });
    renderRack(); refreshKiln();
    say(root, isMixLv(K.rack.filter(r => r.zone)) ? mixLine() : T("master.manyao.auto", "装好了。封上窑门。"));
  }
  async function sealDoor() {
    const left = K.rack.filter(r => !r.zone).length;
    const placed = K.rack.filter(r => r.zone).length, short = placed < P.KILN.FIRE.slots;
    const ask = (left ? `还有 ${left} 只坯没装，留在坯架上等下一窑。${short ? T("fire.partial.seal", "窑没装满，火走不匀，最多烧到将熟。") : ""}` : "") + (isMixLv(K.rack.filter(r => r.zone)) ? mixLine() : "");
    if (ask && !(await confirm("封窑门", ask, "封门", "再装装"))) return;
    K.pieces = K.rack.filter(r => r.zone);
    sfx("knock");
    const door = h("div", "door-close"); L.append(door);
    await anim(door, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 520, easing: "cubic-bezier(.6,0,.4,1)" }).finished;
    shake(root, 6);
    await wait(250);
    manPick();
  }
  // 封门以后：满窑牌三选一
  function manPick() {
    setStep(0, "manyao", `<div class="pickshade"></div><div class="picktitle"><small>第一步 · 满窑</small><h3>满窑牌</h3><p>三张挑一张 · 这一窑的瓷器都吃这张牌</p></div>
      <div class="pickfire center"></div>
      ${masterHTML(K.first ? T("master.manpick.first", "窑门封上了。挑一张满窑牌。牌分烈、坚、润三系，三步里同一系凑两张、三张，还有额外的好处。") : T("master.manpick.later", "挑一张满窑牌。"), "pk-m")}`, "pk");
    renderDeck(true);
    cardRow("man", shaoyao);
  }

  // ======================= ② 烧窑 · 还原焰 / 氧化焰 + 火路牌 =======================
  // 气氛按每只坯自己的釉算：还原焰铜绿 −1，氧化焰青花、铜红、影青 −1（porcelain.js 的 KILN.GLAZE_ATMOS）
  function atmosRows(atm) {
    const by = {}; K.pieces.forEach(r => { by[r.glaze] = (by[r.glaze] || 0) + 1; });
    return GZ.filter(g => by[g]).map(g => { const s = P.glazeAtmos(g, atm);
      return `<li style="--sc:${gzColor(g)}"><i></i>${P.GLAZES[g].name} ×${by[g]}${s < 0 ? `<em>每只 −1</em>` : `<b>正好</b>`}</li>`; }).join("");
  }
  function shaoyao(silent) {
    const F = FRONT[frontBg];
    const nLv = K.pieces.filter(r => r.glaze === "tonglv").length, nOther = K.pieces.length - nLv;
    if (!K.atmosSet) { K.atmos = nLv > nOther ? "qing" : "jin"; K.atmosSet = true; }   // 师傅先替你选扣分少的那边
    setStep(1, frontBg, `<div class="fireglow" style="left:${F.hole[0]}px;top:${F.hole[1]}px"></div>
      <div class="atmos glassy"><span class="lab">气氛</span>
        ${["jin", "qing"].map(a => `<button class="at ${K.atmos === a ? "on" : ""}" data-at="${a}"><b>${atm(a, "name")}</b><small>${atm(a, "desc")}</small><ul>${atmosRows(a)}</ul></button>`).join("")}</div>
      <div class="pickfire"></div>
      ${masterHTML((K.first ? T("master.shaoyao.first", `这一步管火。先定气氛：还原焰青花、铜红、影青都好，铜绿要氧化焰。${nLv && nOther ? "这窑两边都有，看哪边多。" : `这窑用${atm(K.atmos, "name")}正好。`}再挑一张火路牌，有的牌让火走得快些、慢些。`) : T("master.shaoyao.later", "还原焰还是氧化焰？再挑一张火路牌。")) + (nLv && nOther ? mixLine() : ""), "sy-m")}`, "sy");
    renderDeck(true);
    cardRow("fire", kanhuo);
    $$(".at", L).forEach(b => on(b, "click", () => { K.atmos = b.dataset.at; $$(".at", L).forEach(x => x.classList.toggle("on", x === b)); sfx(K.atmos === "jin" ? "knock" : "whoosh");
      say(root, atm(K.atmos, "say")); }));
    if (silent) $$(".fcard", L).forEach(c => c.getAnimations().forEach(a => a.finish()));
  }

  // ======================= ② 烧窑 · 看火照，定止火（v6，11-29 夜用户选了方向甲）=======================
  // 一更到五更、每膛钩出来的火照摆成一张表：一格是一膛在那一更的样子，格里一只瓷器一个色块（绿熟、灰将熟稍过、红生过火、金跑色）。
  // 点一列就是在那一更止火；鼠标停在哪一列，窑里每只瓷器下面就显示那一更的结果，膛上的火照也换成那一更的。
  const fxNow = () => P.fireFx(picked());
  const isFull = () => K.pieces.length >= P.KILN.FIRE.slots;
  const stOf = (r, t) => P.fireState(r.glaze, r.zone, t, fxNow(), isFull());
  const stCls = x => x.flip ? "flip" : x.s > 0 ? "ok" : x.s < 0 ? "bad" : "mid";
  const sgnS = v => v > 0 ? "+" + v : v < 0 ? "−" + -v : "0";
  const byZone = z => K.pieces.filter(r => r.zone === z).sort((a, b) => a.slot - b.slot);
  const mainGlaze = z => { const n = {}; byZone(z).forEach(r => { n[r.glaze] = (n[r.glaze] || 0) + 1; }); return Object.keys(n).sort((a, b) => n[b] - n[a])[0]; };
  function colSum(t) { let s = 0, neg = 0, fl = 0, ok = 0; K.pieces.forEach(r => { const x = stOf(r, t); s += x.s; if (x.s < 0) neg++; if (x.s > 0) ok++; if (x.flip) fl++; }); return { s, neg, fl, ok }; }
  // 师傅看好的那一更：合计最高；一样高时生和过火少的、跑色少的、早的
  function bestStop() {
    let best = 1, bk = -1e9;
    for (let t = 1; t <= P.KILN.FIRE.geng; t++) { const c = colSum(t), k = c.s * 100 - c.neg * 10 - c.fl; if (k > bk) { bk = k; best = t; } }
    return best;
  }
  // 第二窑起师傅只说一句提示，不替玩家挑：这窑哪一膛的哪种釉最多、它哪几更熟；有铜釉就提醒过火跑色
  function laterHint() {
    const z = ZONE_ORDER.slice().sort((a, b) => byZone(b).length - byZone(a).length)[0], g = mainGlaze(z), ripe = P.ripeGeng(g, z, fxNow());
    const cu = K.pieces.some(r => isCu(r.glaze)) ? T("master.fire.cu", "铜釉过了火要跑色。") : "";
    const def = "这窑{z}的{g}最多，{t}。{cu}挑一更止火。", tpl = T("master.fire.later", def);
    return (tpl.includes("{t}") ? tpl : def).replace("{z}", P.ZONES[z].name).replace("{g}", P.GLAZES[g].name)
      .replace("{t}", ripe.length ? ripe.map(t => GENG[t - 1]).join("") + "更熟" : "怎么烧都不熟").replace("{cu}", cu);
  }
  function kanhuo() {
    clearStep();
    const NG = P.KILN.FIRE.geng, rec = bestStop(), cols = Array.from({ length: NG }, (_, i) => i + 1);
    if (K.first && K.stop == null) K.stop = rec;
    const zones = ZONE_ORDER.filter(z => byZone(z).length);
    const zonesHTML = ZONE_ORDER.map(z => { const Z = P.ZONES[z], [x0, x1] = ZONE_BOX[z];
      return `<div class="zone khz ${byZone(z).length ? "" : "nil"}" data-zone="${z}" style="left:${x0}px;width:${x1 - x0}px;--zc:${matVar(Z.mat)}">
        <div class="zl glassy" data-tip="${T("zone.tip." + z, ZONE_TIP[z])}"><i></i>${Z.name}${flames(z)}</div><div class="zfire"></div><div class="floor"></div></div>`; }).join("");
    const slotsHTML = K.pieces.map(r => `<div class="slot khs r${r.star}" data-id="${r.id}" style="left:${SLOT_X[r.zone][r.slot]}px;top:${SLOT_Y}px;--sc:${gzColor(r.glaze)}" data-tip="${P.KINDS[r.kind].name} · ${glazeTip(r.glaze)}">
      <div class="a"><img src="assets/ui/porcelain/pi_${r.kind}.webp" alt=""></div><span class="st"></span></div>`).join("");
    const hzHTML = zones.map(z => { const [x0, x1] = ZONE_BOX[z]; return `<div class="hzmini kh" data-zone="${z}" style="left:${(x0 + x1) / 2}px"><img alt=""><b></b></div>`; }).join("");
    const part = isFull() ? "" : `<span class="khpart" data-tip="${T("fire.partial.tip", "装满 10 个窑位，火才走得匀。没装满，最多烧到将熟。")}">没装满</span>`;
    const cell = (z, t) => {
      const xs = byZone(z).map(r => [r, stOf(r, t)]), tip = {};
      xs.forEach(([r, x]) => { const k = `${P.GLAZES[r.glaze].name}${x.name}${x.flip ? "跑色" : ""}`; tip[k] = (tip[k] || 0) + 1; });
      return `<td class="c" data-t="${t}" data-tip="${P.ZONES[z].name} · ${gengName(t)}：${Object.keys(tip).map(k => `${k} ×${tip[k]}`).join("、")}">${xs.map(([, x]) => `<i class="b ${stCls(x)}"></i>`).join("")}</td>`;
    };
    const table = `<div class="khtl glassy scoop"><table>
      <tr><th class="rh">${part}</th>${cols.map(t => `<th data-t="${t}">${gengName(t)}${K.first && t === rec ? `<span class="khrec">师傅看好</span>` : ""}</th>`).join("")}</tr>
      ${zones.map(z => `<tr><td class="rh"><i style="--zc:${matVar(P.ZONES[z].mat)}"></i>${P.ZONES[z].name}</td>${cols.map(t => cell(z, t)).join("")}</tr>`).join("")}
      <tr class="sum"><td class="rh">合计</td>${cols.map(t => { const v = colSum(t).s; return `<td class="c ${v > 0 ? "pos" : v < 0 ? "neg" : ""}" data-t="${t}">${sgnS(v)}</td>`; }).join("")}</tr>
    </table></div>`;
    const msg = K.first ? T("master.fire.first", "前膛火大熟得快，后膛火小熟得慢，三膛等不齐。底下一格是一膛在那一更的火照，绿的越多越好。我看好{t}，照着止火就行。").replace("{t}", gengName(rec)) : laterHint();
    setStep(1, "manyao", `${zonesHTML}${slotsHTML}${hzHTML}${table}<div class="khgo"><button class="btn" data-stop></button></div>${masterHTML(msg, "kh-m")}`, "kh");
    renderDeck(false);
    on($(".khtl", L), "mouseleave", () => { if (!K.fired) show(K.stop); });
    $$(".khtl [data-t]", L).forEach(c => {
      on(c, "mouseenter", () => { if (!K.fired) show(+c.dataset.t); });
      on(c, "click", () => {
        if (K.fired) return;
        K.stop = +c.dataset.t; sfx("tok"); show(K.stop); upd();
        $$(`.khtl th[data-t="${K.stop}"]`, L).forEach(x => anim(x, [{ transform: "scale(1.12)" }, { transform: "none" }], { duration: 280, easing: "ease-out" }));
      });
    });
    on($("[data-stop]", L), "click", shaohuo);
    show(K.stop); upd();
    anim($(".khtl", L), [{ opacity: 0, transform: "translateY(24px)" }, { opacity: 1, transform: "none" }], { duration: 480, delay: 150, easing: "cubic-bezier(.2,.8,.25,1)", fill: "backwards" });
    $$(".hzmini.kh", L).forEach((el, i) => anim(el, [{ opacity: 0, transform: "translate(-50%, -60px) rotate(-6deg)" }, { opacity: 1, transform: "translate(-50%, 0)" }], { duration: 520, delay: 300 + i * 120, easing: "cubic-bezier(.34,1.56,.64,1)", fill: "backwards" }));
  }
  // 显示第 t 更（鼠标停着的那列，或者已经挑的那列）：每只瓷器下面的结果、每膛的火照、表上那一列
  function show(t) {
    $$(".khtl [data-t]", L).forEach(c => c.classList.toggle("on", +c.dataset.t === t));
    K.pieces.forEach(r => {
      const st = $(`.khs[data-id="${r.id}"] .st`, L); if (!st) return;
      if (!t) { st.className = "st"; st.innerHTML = ""; return; }
      const x = stOf(r, t);
      st.className = `st on ${stCls(x)}`; st.innerHTML = `${x.name}${x.flip ? "·跑色" : ""}<b>${sgnS(x.s)}</b>`;
    });
    $$(".hzmini.kh", L).forEach(el => {
      const z = el.dataset.zone, x = t ? P.fireState(mainGlaze(z), z, t, fxNow(), isFull()) : null;
      el.classList.toggle("off", !x); if (!x) return;
      el.classList.toggle("ok", x.s > 0); el.classList.toggle("bad", x.s < 0);
      const src = `assets/ui/misc/huozhao_${HZ_IMG[x.key]}.webp`, img = $("img", el);
      if (!img.src.endsWith(src)) img.src = src;
      $("b", el).textContent = x.name;
    });
  }
  function upd() {
    const b = $("[data-stop]", L); if (!b) return;
    b.disabled = !K.stop || K.fired;
    b.textContent = K.stop ? `${gengName(K.stop)}止火` : T("fire.pick", "挑一更止火");
    b.classList.toggle("breathe", !!K.stop && !K.fired);
    $$(".khtl [data-t]", L).forEach(c => c.classList.toggle("sel", +c.dataset.t === K.stop));
  }
  // 止火：从一更烧到挑的那一更，每更每膛钩一片火照；到那一更止火、封柴口和火眼，然后凉窑（11-30 考证：「封火门」查不到出处；「歇火」就是止火，凉的那一段叫凉窑）
  function shaohuo() {
    if (K.fired || !K.stop) return;
    K.fired = true;
    upd(); $(".khtl", L).classList.add("lock");
    const step = t => {
      $$(".zone.khz", L).forEach(z => { z.classList.add("burn"); z.style.setProperty("--heat", Math.min(1, P.fireHeat(z.dataset.zone, t, fxNow()) / 10)); });
      $$(".khtl [data-t]", L).forEach(c => c.classList.toggle("now", +c.dataset.t <= t));
      show(t); sfx("fire");
      $$(".hzmini.kh", L).forEach((el, i) => anim(el, [{ transform: "translate(-50%, -26px) rotate(-5deg)", opacity: .2 }, { transform: "translate(-50%, 0)", opacity: 1 }], { duration: 420, delay: i * 90, easing: "cubic-bezier(.34,1.56,.64,1)" }));
      if (t < K.stop) return timer(820, () => step(t + 1));
      timer(760, () => {
        const c = colSum(K.stop);
        sfx("knock"); sfx(c.s > 0 ? "chime" : "rim", 160); shake(root, 4);
        $$(".zone.khz", L).forEach(z => z.classList.remove("burn"));
        banner(c.s > 0 ? true : c.s < 0 ? false : null, `${gengName(K.stop)}止火`, `合计 <b>${sgnS(c.s)}</b>`);
        say(root, T("master.stop", "止火，封柴口、火眼。这一更熟了 {n} 只。").replace("{n}", c.ok));
        timer(1800, xiehuo);
      });
    };
    step(1);
  }
  // ======================= 凉窑 → ③ 开窑牌 =======================
  function xiehuo() {
    setStep(null, "kaiyao", `<div class="xh"><h2>${T("xiehuo.title", "凉窑")}</h2><p>${T("xiehuo.sub", "一两日 · 窑慢慢凉下来")}</p><div class="ln"></div></div>`, "xhs");
    renderDeck(false);
    anim($(".xh", L), [{ opacity: 0, letterSpacing: ".1em" }, { opacity: 1, letterSpacing: ".3em" }], { duration: 1200, easing: "ease-out" });
    anim($(".ln", L), [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 1800, easing: "ease-in-out" });
    anim($(".kshade", root), [{ opacity: 1, background: "rgba(4,6,14,.85)" }, { opacity: 1, background: "rgba(4,6,14,0)" }], { duration: 2400, fill: "none" });
    const go2 = () => { clearStep(); kaiPick(); };
    timer(2400, go2);
    on(L, "click", go2);
  }
  function kaiPick() {
    setStep(2, "kaiyao", `<div class="pickshade"></div><div class="picktitle"><small>第三步 · 开窑</small><h3>开窑牌</h3><p>三张挑一张 · 挑完再敲匣钵</p></div>
      <div class="pickfire center"></div>
      ${masterHTML(K.first ? T("master.kaipick.first", "窑凉了。开窑前还有最后一张牌：看看你前两张是什么系，凑成两张、三张同系，好处更大。") : T("master.kaipick.later", "挑一张开窑牌。"), "pk-m")}`, "pk");
    renderDeck(true);
    cardRow("kai", () => { computeResults(); kaiyao(); });
  }

  // ======================= 结果：成色、釉、词条 =======================
  function computeResults() {
    const ids = picked(), sb = P.setBonus(ids);
    const allMods = ids.flatMap(id => P.cardOf(id).mods.map(([k, v]) => ({ k, v }))).concat(sb.mods);
    const sum = k => allMods.filter(m => m.k === k).reduce((a, m) => a + m.v, 0);
    const cq = sum("q"), qok = sum("qok") > 0, extraAff = sum("aff"), noSheng = sum("noSheng") > 0, maxAff = sum("maxAff") > 0;
    const fx = P.fireFx(ids), full = K.pieces.length >= P.KILN.FIRE.slots, stop = K.stop || bestStop();
    const yb = Math.min(3, allMods.filter(m => m.k === "yb").reduce((a, m) => a * m.v, 1));
    const statMods = allMods.filter(m => P.STAT_KEYS.includes(m.k)).map(m => ({ k: m.k, v: m.v }));
    K.sets = sb;
    K.results = K.pieces.map(r => {
      const ok = P.ZONES[r.zone].mat === r.mat, st = P.fireState(r.glaze, r.zone, stop, fx, full);
      const parts = { atmos: P.glazeAtmos(r.glaze, K.atmos), fire: st.s, card: cq + (qok && ok ? 1 : 0) };
      const q = parts.atmos + parts.fire + parts.card;
      const grade = P.rollGrade(q, yb, K.first, null, noSheng);
      // 釉色是满窑时自己定的；铜红、铜绿过了火必跑色（不靠运气，看火照时表上就标出来了）
      let glaze = r.glaze, flipped = false;
      if (st.flip) { glaze = glaze === "tonghong" ? "tonglv" : "tonghong"; flipped = true; }
      return { id: r.id, kind: r.kind, star: r.star, mat: r.mat, want: r.glaze, glaze, flipped, grade, parts, q, fireName: st.name };
    });
    // 第一窑师傅兜底：至少两件精品，第一次就看得出成色有高有低
    if (K.first) {
      const good = () => K.results.filter(x => x.grade === "jingpin" || x.grade === "yaobian").length;
      const pool = K.results.filter(x => x.grade === "zhengpin").sort((a, b) => b.q - a.q || Math.random() - .5);
      while (good() < Math.min(2, K.results.length) && pool.length) { const x = pool.shift(); x.grade = "jingpin"; x.helped = true; }
    }
    K.results.forEach(x => { const n = P.KILN.GRADE_AFFIX[x.grade]; x.affixes = P.rollAffixes(n ? n + extraAff : 0, null, maxAff); });
    BXY.Save.mut(dd => {
      K.results.forEach(x => { const p = dd.porcelains.find(q => q.id === x.id); if (!p) return;
        Object.assign(p, { level: 1, glaze: x.glaze, grade: x.grade, fire: "ping", fireCard: K.pick.fire, kilnCards: ids.slice(), cardMods: statMods, affixes: x.affixes, glazeMat: x.mat }); });
      dd.kiln.fired += 1;
    });
    K.done = true;
  }

  // ======================= ③ 开窑：点一下敲开一只 =======================
  // 敲匣钵用和挑坯同一套逐帧开匣（js/shell/kaixia.js）：匣钵换成烧过的炭灰匣钵，光色按成色换（生烧暗、正品暖白、精品金、窑变紫带彩）。
  // 裂缝、崩开、碎块全部来自图片帧（11-30 用户：「不要程序化的裂痕」）；原来代码画的锯齿裂纹、光柱、碎屑粒子都去掉了。
  const GRADE_SET = { shengshao: "k_sheng", zhengpin: "k_zheng", jingpin: "k_jing", yaobian: "k_yao" };
  // 背景 kaiyao 里十只匣钵的 [盖顶, 罐底]（舞台像素，从原图量的；和 SK 一一对应）
  const SK_BAKED = [[569, 697], [563, 693], [560, 689], [557, 687], [556, 683], [558, 685], [561, 688], [565, 693], [571, 700], [577, 710]];
  function kaiyao() {
    const n = K.results.length;
    // 底图用 kaiyao_kai：背景里画的十只匣钵抹掉了（tools/build_kaiyao_clean.py），匣钵全由帧来画，崩开后才不会从罐口上方露出背景里的盖子
    setStep(2, "kaiyao_kai", `<div class="shelf"></div><div class="kxw" style="position:absolute;inset:0;z-index:5;pointer-events:none"></div>
      <div class="sks">${K.results.map((r, i) => `<div class="sk" data-i="${i}" data-hit data-quiet style="left:${SK[i][0]}px;top:${SK[i][1]}px"><div class="hl"></div></div>`).join("")}</div>
      <div class="ky-btns"><button class="btn ghost" data-all>全部敲开<span class="kb">空格</span></button><button class="btn" data-out disabled>出窑</button></div>
      ${masterHTML(K.first ? T("master.kaiyao.first", "点一只匣钵就敲开一只。光是金的是精品，紫的是窑变。") : "开窑。")}`, "ky");
    renderDeck(false);
    // 匣钵先摆上，停在封着那一帧（hold）；开出来是什么成色，就用那一套帧
    const jars = [];
    const lay = () => { const w = $(".kxw", L); if (!w || jars.length || !BXY.Kaixia.meta()) return;
      K.results.forEach((r, i) => { const [top, bot] = SK_BAKED[i], d = BXY.Kaixia.jar(GRADE_SET[r.grade] || "k_zheng", "r", SK[i][0], top, bot, true); d.style.zIndex = Math.round(bot); w.append(d); jars[i] = d;
        d._hold = $("img", d).animate([{ opacity: 1 }, { opacity: 1 }], { duration: 1e9 }); });
      // 十只的第一帧都加载好了再淡入（底图里的匣钵抹掉了，帧没到就是一片空地）
      w.style.opacity = 0;
      Promise.all(jars.map(d => BXY.Kaixia.firstFrame(d))).then(() => { w.style.opacity = ""; anim(w, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 }); }); };
    lay(); BXY.Kaixia.ready.then(lay);
    let opened = 0;
    const shelfPos = i => { const cols = Math.min(n, 10), w = 104, gap = 14, total = cols * w + (cols - 1) * gap; return [800 - total / 2 + i * (w + gap), 146]; };
    const knock = (i, auto) => {
      const s = $(`.sk[data-i="${i}"]`, L); if (!s || s.classList.contains("open")) return;
      const [x, y] = SK[i];
      s.classList.add("open"); opened++;
      const r = K.results[i];
      // 敲一下：裂缝很快爬满（约 0.3 秒），接着崩开；卡在崩开后从匣钵里升起来
      let rise = 120;
      if (jars[i]) {
        const st = BXY.Kaixia.steps(0, 330, .8), tb = BXY.Kaixia.burstAt(st);
        if (jars[i]._hold) jars[i]._hold.cancel();
        BXY.Kaixia.seq(jars[i], st); BXY.Kaixia.shake(jars[i], 0, 3, 180); rise = tb + 160;
      }
      sfx("knock"); sfx("crack", 90);
      if (r.grade === "jingpin") sfx("chime", rise + 80);
      if (r.grade === "yaobian") sfx("purple", rise + 80);
      const p = BXY.Save.data.porcelains.find(q => q.id === r.id);
      const c = BXY.Card.el(p, { w: 104, hideLv: true }); c.classList.add("rise");
      const [sx2, sy2] = shelfPos(i);
      c.style.left = sx2 + "px"; c.style.top = sy2 + "px";
      $(".shelf", L).append(c);
      anim(c, [{ transform: `translate(${x - sx2 - 52}px, ${y - sy2 - 80}px) scale(.3)`, opacity: 0 }, { transform: `translate(${x - sx2 - 52}px, ${y - sy2 - 260}px) scale(1.1)`, opacity: 1, offset: .45 }, { transform: "none", opacity: 1 }],
        { duration: auto ? 700 : 1000, delay: rise, easing: "cubic-bezier(.3,.7,.3,1)", fill: "backwards" });
      const seal = $(".gseal", c), sealAt = rise + (auto ? 700 : 1000);
      if (seal) anim(seal, [{ transform: "rotate(5deg) scale(2.4)", opacity: 0 }, { transform: "rotate(5deg) scale(.9)", opacity: 1, offset: .8 }, { transform: "rotate(5deg) scale(1)", opacity: 1 }], { duration: 320, delay: sealAt, easing: "ease-in" });
      timer(sealAt, () => sfx("seal"));
      c.dataset.tip = gradeWhy(r);
      if (opened === n) { const out = $("[data-out]", L); out.disabled = false; out.classList.add("breathe"); say(root, summaryLine()); $("[data-all]", L).disabled = true; }
    };
    $$(".sk", L).forEach(s => on(s, "click", () => knock(+s.dataset.i)));
    const all = () => { let t = 0; K.results.forEach((_, i) => { if ($(`.sk[data-i="${i}"]`, L).classList.contains("open")) return; timer(t, () => knock(i, true)); t += 160; }); };
    on($("[data-all]", L), "click", all);
    on(window, "keydown", e => { if (e.code === "Space") { e.preventDefault(); if (opened < n) all(); else chuyao(); } });
    on($("[data-out]", L), "click", chuyao);
  }
  const sgn = v => v > 0 ? "+" + v : v < 0 ? "−" + (-v) : "0";
  function gradeWhy(r) {
    const p = r.parts;
    const q = Math.max(-2, Math.min(2, r.q)), pr = P.KILN.GRADE_ROLL[q];
    const why = p.atmos < 0 ? `（${P.GLAZES[r.want].name}要${atm(r.want === "tonglv" ? "qing" : "jin", "name")}）` : "";
    return `气氛 ${sgn(p.atmos)}${why} · 火候 ${sgn(p.fire)}（${r.fireName}）${p.card ? ` · 牌和搭配 ${sgn(p.card)}` : ""} → 成色分 ${sgn(q)}（精品 ${Math.round(pr[2] * 100)}%、窑变 ${Math.round(pr[3] * 100)}%）→ 开出${P.GRADES[r.grade].name}${r.helped ? "（第一窑师傅帮你挑的）" : ""}`;
  }
  function summaryLine() {
    const c = g => K.results.filter(r => r.grade === g).length;
    const j = c("jingpin"), y = c("yaobian"), f = K.results.filter(r => r.flipped).length;
    return (y ? T("master.out.yaobian", `出了 ${y} 件窑变！`).replace("{n}", y) : "") + (j ? T("master.out.jingpin", `${j} 件精品。`).replace("{n}", j) : "") + (f ? T("master.out.flip", `有 ${f} 件铜釉过了火，颜色跑了。`).replace("{n}", f) : "") + (!j && !y ? T("master.out.none", "这窑没出精品。看看是哪一步差了。") : "");
  }

  // ======================= 出窑：一窑汇总 =======================
  function chuyao() {
    if (!K || K.shownOut) return; K.shownOut = true;
    const c = g => K.results.filter(r => r.grade === g).length;
    const d = BXY.Save.data, left = d.porcelains.filter(p => p.level === 0).length, first = d.kiln.fired === 1;
    const parts = ["yaobian", "jingpin", "zhengpin", "shengshao"].filter(g => c(g)).map(g => `${P.GRADES[g].name} ${c(g)}`).join(" · ");
    const stat = d.porcelains.find(p => p.id === K.results[0].id).cardMods || [];
    const sum = {}; stat.forEach(m => sum[m.k] = Math.round(((sum[m.k] || 0) + m.v) * 1000) / 1000);
    const statText = Object.keys(sum).filter(k => sum[k]).map(k => P.modText({ k, v: sum[k] })).join("、");
    const cardsLine = ["man", "fire", "kai"].map(k => { const Cd = P.cardOf(K.pick[k]); return Cd ? `<span style="--tc:${P.KILN.TAGS[Cd.tag].color}"><i>${P.KILN.TAGS[Cd.tag].name}</i>${Cd.name}</span>` : ""; }).join("");
    const setsLine = Object.keys(K.sets.n).filter(t => K.sets.n[t] >= 2).map(t => `${P.KILN.TAGS[t].name}×${K.sets.n[t]}`).join(" ");
    setStep(null, "kaiyao_kai", `<div class="cy"><h2>出窑</h2><p>一窑 ${K.results.length} 只 · ${parts}</p>
      <div class="cycards">${cardsLine}${setsLine ? `<b>成套 ${setsLine}</b>` : ""}${statText ? `<em>整窑：${statText}</em>` : ""}</div></div>
      <div class="cygrid"></div>
      <div class="cylegend glassy"><b>成色</b><span class="g0">生烧 ×0.85</span><span class="g1">正品 ×1</span><span class="g2">精品 ×1.15 · 多 1 条词条</span><span class="g3">窑变 ×1.15 · 多 2 条词条</span><small>鼠标移到瓷器上看成色分怎么来的</small></div>
      <div class="cy-btns"><button class="btn ghost" data-home>入库</button>${left ? `<button class="btn ghost" data-again>再烧一窑<small>坯架还有 ${left} 只</small></button>` : ""}<button class="btn ${first ? "breathe" : ""}" data-team>去编队</button></div>`, "cys");
    renderDeck(false);
    const grid = $(".cygrid", L);
    K.results.forEach((r, i) => {
      const p = d.porcelains.find(q => q.id === r.id);
      const cell = h("div", "cyc");
      cell.append(BXY.Card.el(p, { w: 140, hideLv: true }));
      const role = P.KINDS[p.kind].role;
      cell.insertAdjacentHTML("beforeend", `<div class="cyaff">${r.flipped ? `<span class="fl">火走偏 · 成了${P.GLAZES[r.glaze].name}</span>` : ""}${r.affixes.map(m => `<span class="${P.modGood(m) ? "up" : "dn"}">${P.modText(m, role)}</span>`).join("")}</div>`);
      cell.dataset.tip = gradeWhy(r);
      grid.append(cell);
      anim(cell, [{ opacity: 0, transform: "translateY(30px) scale(.9)" }, { opacity: 1, transform: "none" }], { duration: 500, delay: i * 60, easing: "cubic-bezier(.2,.8,.25,1)", fill: "backwards" });
    });
    on($("[data-home]", L), "click", e => go("home", {}, pt(e)));
    on($("[data-team]", L), "click", e => go("team", {}, pt(e)));
    const ag = $("[data-again]", L); if (ag) on(ag, "click", e => go("kiln", {}, pt(e)));
    if (first && BXY.Guide) timer(900, () => BXY.Guide.firstKilnOut(root));
  }

  BXY.UI.register("kiln", { enter, leave() { clearStep(); K = null; } });
})();
