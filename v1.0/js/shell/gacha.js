// 挑坯（抽卡）。动画「开匣」按每次抽到的结果自动编排：
// 裂光颜色 = 每只的星级；最高星决定预兆（5 星紫、6 星金）和满屏闪光；6 星留到最后单独演，几张就演几次；跳过也照样给出金特写。
(function () {
  const { $, $$, h, anim, pt, go, sfx, burst, resBar, topLeft, toast, refreshRes } = BXY.UI;
  const P = BXY.Porcelain;
  // 十只匣钵盖子在 1600×900 画面里的位置（从 bg_tiaopi 量的）
  const SAG = [[403, 576], [494, 567], [584, 559], [673, 555], [765, 555], [936, 555], [1041, 559], [1142, 567], [1236, 573], [1337, 582]];
  const CW = 172, CH = 280;
  const gridPos = (i, n) => n === 1 ? [800 - 120, 210] : [310 + (i % 5) * 202, 156 + Math.floor(i / 5) * 292];
  const SHOW = { tianqiuping: "assets/ui/bg/show6_tianqiuping.webp" };
  let timers = [], seedRng = null;
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  let playSeq = 0;                                       // 第几次开匣钵，首抽指引用来判断还是不是同一次

  // ===== 开匣：逐帧图片动画（js/shell/kaixia.js，和开窑敲匣共用）=====
  // 用户（11-30）：「不要程序化的裂痕，要直接做图片……看起来最自然」，看过两版样片选了逐帧版。原来代码画的裂纹、盖光、光柱（.sags 里的 svg、beam、lid）不再用，
  // .sags 只留没开始时鼠标移上去封泥发亮的热点。
  // 修偏移：匣钵帧放在 .xbw 里，和背景 .bgw 用同一个推近动画，一起放大，不再错位。
  const KX = BXY.Kaixia;
  const KX_SET = { 3: "white", 4: "blue", 5: "purple", 6: "gold" };   // 星级 → 哪套光色（同一套动作，像一个系列）
  // 背景 bg_tiaopi 里十只匣钵的 [盖顶, 罐底]（舞台像素，从原图量的；和 SAG 一一对应）
  const XB_BAKED = [[565, 683], [556, 672], [549, 663], [544, 656], [542, 653], [544, 657], [547, 662], [554, 672], [563, 683], [571, 697]];
  function xbStyle() {
    if (document.getElementById("xb-style")) return;
    const s = document.createElement("style"); s.id = "xb-style";
    s.textContent = `.xbw{position:absolute;inset:0;z-index:3;pointer-events:none;transform-origin:50% 64%}
      .show .xbhero{position:absolute;inset:0;z-index:6;pointer-events:none;background:#000;overflow:hidden}
      .show .xbflash{position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse 45% 55% at 50% 45%,#FFF4D6,rgba(255,196,92,.5) 35%,transparent 75%)}
      .show .xbbloom{position:absolute;left:0;top:0;width:1600px;height:900px;z-index:7;pointer-events:none;opacity:0;transform-origin:800px 470px;
        background:radial-gradient(ellipse 50% 50% at 800px 470px,#FFF8E6 0,#FFE9B8 38%,rgba(255,206,120,.85) 58%,rgba(255,180,80,0) 100%)}`;
    document.head.append(s);
  }
  const rnd = () => (seedRng || Math.random)();

  function idleHTML(d) {
    const first = !d.gacha.firstTenDone;
    // 保底：数值表是「50 抽不出六星，之后每抽 +2%」，占位是「第 60 抽必出」
    const pi = P.pityInfo(), since = d.gacha.sinceSix;
    const pity = !pi ? `再挑<b>${P.PITY - since}</b>次必出六星`
      : since < pi.sixAfter ? `再挑<b>${pi.sixAfter - since}</b>次，六星概率开始往上涨`
      : `六星概率已涨到<b>${Math.round(P.sixRate(since) * 100)}%</b>`;
    return `<div class="idleui">${topLeft("挑坯", "Pick Clay")}${resBar()}
      <div class="pool"><div class="k">常驻坯房</div><h3>陶阳里</h3><div class="en">Taoyang Lane</div>
        <div class="rates">${P.rates().map(([s, r]) => `<div class="r${s}"><i></i>${["", "", "", "三星 · 民窑", "四星 · 官搭", "五星 · 官窑", "六星 · 御窑"][s]}<b>${Math.round(r * 100)}%</b></div>`).join("")}</div>
        <div class="pity">${pity}</div>
        <div class="kinds">${P.poolKinds().map(k => `<span class="r${P.KINDS[k].star}" data-kind="${k}" data-tip="${P.KINDS[k].name} · ${P.ROLES[P.KINDS[k].role].name}：${(A => A ? `普攻「${A.name}」，${A.desc}。` : BXY.Guide.ROLE_DO[P.KINDS[k].role])(P.attackOf(k))}点一下看详细">${P.KINDS[k].name}</span>`).join("")}</div></div>
      <div class="tp-btns">
        <button class="btn ghost" data-pull="1" ${first ? "disabled" : ""}><span class="t">挑一次</span><small>银两 ${P.COST.one}</small></button>
        <button class="btn ${first ? "breathe" : ""}" data-pull="10">${first ? '<span class="ribbon">首次十连必出金</span>' : ""}<span class="t">挑十次</span><small>${first ? "这次不要钱" : "银两 " + P.COST.ten}</small></button></div>
      ${first ? BXY.UI.masterHTML("十只匣钵，封泥一裂就知道里面是什么坯。头一回，五样器型我都给你备着。") : ""}</div>`;
  }

  function build(el) {
    const d = BXY.Save.data;
    el.innerHTML = `<div class="world"><div class="bgw"><img class="bg" src="assets/ui/bg/tiaopi.webp" alt=""></div><div class="shade"></div><div class="dim"></div>
      <div class="sags"></div><div class="cards"></div></div>
      ${idleHTML(d)}<div class="flash"></div>
      <div class="resui" style="opacity:0;visibility:hidden"><div class="topl"><button class="round glassy" data-back="home" aria-label="返回"><svg class="icon back"><use href="#i-back"/></svg></button></div><div class="reveal-title"><h2>开坯</h2><p></p></div>
        <div class="tp-res-btns"><button class="btn ghost" data-codex>图鉴</button><button class="btn ghost" data-again>再挑十次</button><button class="btn" data-tokiln>去烧窑</button></div><div class="tp-hint">点卡片看它是干什么的</div></div>
      <button class="skip glassy" style="display:none">跳过 ›</button>
      <div class="show"><img class="bg" alt=""><div class="sx"><div class="crumb"></div><h2></h2><div class="bigstars"></div><div class="line">原胚 · 还没上釉 · 去烧窑定釉色</div><div class="yuseal">御窑坯</div></div><div class="hint">点一下继续</div></div>`;
    // 匣钵位置上的「热点」：没开始时鼠标移上去，封泥会微微发亮
    const sags = $(".sags", el);
    SAG.forEach(([x, y], i) => {
      const s = h("div", "sag"); s.style.left = x + "px"; s.style.top = y + "px";
      s.innerHTML = `<div class="idleglow"></div>`;   // 开匣动画是逐帧图片（kaixia.js），这里只留没开始时的悬停发亮
      sags.append(s);
    });
    $$("[data-pull]", el).forEach(b => b.addEventListener("click", e => pull(el, +b.dataset.pull, pt(e))));
    $$(".kinds [data-kind]", el).forEach(k => k.addEventListener("click", () => BXY.Guide.pieceInfo({ kind: k.dataset.kind, level: 0 })));
  }

  function pull(el, n, from) {
    const d = BXY.Save.data;
    const cost = n === 10 && !d.gacha.firstTenDone ? 0 : (n === 10 ? P.COST.ten : P.COST.one);
    if (d.wallet.silver < cost) { toast("银两不够"); BXY.UI.shake($(".tp-btns", el), 5); return; }
    const r = P.commitPull(n, seedRng || undefined);
    if (r.error) { toast(r.error); return; }
    refreshRes(true);
    KX.ready.then(() => { if (el.isConnected) play(el, r.items); });   // 开匣帧的 meta 一般进挑坯时早就到了；没到就等它（几十毫秒）
  }

  // 时间轴（毫秒），按抽到几只、最高几星算出来
  function timeline(items) {
    const n = items.length, max = Math.max(...items.map(p => p.star));
    const step = n === 1 ? 0 : 135, crack = 520, crackEnd = crack + (n - 1) * step + 500;
    const omen = max >= 5 ? crackEnd + 100 : null;                  // 预兆：高星匣钵再亮一下
    const flash = (omen ? omen + (max === 6 ? 460 : 320) : crackEnd + 60);
    const fly = flash + 320, flip = fly + 720, flipStep = n === 1 ? 0 : 150;
    const lows = items.filter(p => p.star < 6).length;
    const gold = flip + Math.max(0, lows - 1) * flipStep + (lows ? 900 : 200);
    const sixes = items.filter(p => p.star === 6).length;
    const goldGap = 1500;
    // 有 6 星：第一张 6 星卡背抖到最热（gold + 700）就切到特写开匣，后面几张在特写底下照常翻开，回来时都已翻好
    const end = sixes ? gold + 700 : flip + Math.max(0, lows - 1) * flipStep + 700;
    return { n, max, step, crack, omen, flash, fly, flip, flipStep, gold, goldGap, end };
  }

  function play(el, items, freezeAt) {
    clearTimers();
    const T = timeline(items), n = T.n;
    const W = $(".world", el), bgw = $(".bgw", el), bg = $(".bgw .bg", el), dim = $(".dim", el);
    const idle = $(".idleui", el), flash = $(".flash", el), resui = $(".resui", el), skip = $(".skip", el);
    const sagEls = $$(".sag", el), cardsBox = $(".cards", el);
    // 每次重来先把上一次的清干净
    el.getAnimations({ subtree: true }).forEach(a => a.cancel());
    // 卡池面板只是变透明，子元素（器型小标签、抽卡按钮）原来还在接点击，挡住了左边第一张卡（11-29 夜用户：「点卡片老是没反应」）
    cardsBox.innerHTML = ""; resui.style.visibility = "hidden"; idle.style.pointerEvents = "none"; idle.classList.add("gone");
    flash.className = `flash r${T.max}`;
    skip.style.display = "";
    // 用哪几只匣钵：十连十只，单抽用中间那只
    const sagIdx = i => n === 1 ? 4 : i;
    sagEls.forEach((s, i) => { s.className = "sag"; s.style.display = (n === 1 && i !== 4) ? "none" : ""; });
    items.forEach((p, i) => sagEls[sagIdx(i)].classList.add("r" + p.star));

    // ① 界面退下，推近
    anim(idle, [{ opacity: 1 }, { opacity: 0 }], { duration: 420 });
    anim(bgw, [{ transform: "scale(1)" }, { transform: "scale(1.07)" }], { duration: T.flash, easing: "cubic-bezier(.3,.1,.3,1)" });
    // ② 开匣：十只（单抽一只）匣钵换成逐帧开匣（kaixia.js），和背景同一个推近。按星级用那一套光色
    //    开裂一只接一只（裂缝爬开、透光，停在裂满那一帧等）；崩开几乎同时（从左到右差 28ms），赶在满屏闪光之前让人看清，但不早于本只裂完
    $$(".xbw", el).forEach(x => x.remove()); $(".sags", el).style.display = "none";
    if (KX.meta()) {
      xbStyle();
      const w = h("div", "xbw"); W.append(w);
      items.forEach((p, i) => {
        const j = sagIdx(i), [top, bot] = XB_BAKED[j], d = KX.jar(KX_SET[p.star] || "white", "r", SAG[j][0], top, bot, true);
        d.style.zIndex = Math.round(bot); w.append(d);
        const t0 = T.crack + i * T.step, tb = Math.max(T.flash - 450 + i * 28, t0 + 560);
        KX.seq(d, KX.steps(t0, tb));
        // 预兆：最高星那几只崩开前抖一下（只动位置，画面还是图片帧）
        if (T.omen && p.star === T.max) KX.shake(d, T.omen + 120, 4);
      });
      anim(w, [{ opacity: 0 }, { opacity: 1 }], { duration: 260 });
      anim(w, [{ transform: "scale(1)" }, { transform: "scale(1.07)" }], { duration: T.flash, easing: "cubic-bezier(.3,.1,.3,1)" });
      anim(w, [{ filter: "brightness(1)" }, { filter: "brightness(.5)" }], { delay: T.flash + 120, duration: 500 });   // 跟背景一起压暗，卡才是主角
      anim(w, [{ opacity: 1 }, { opacity: 0 }], { delay: T.fly + 300, duration: 500 });   // 卡飞出来以后匣钵退下（背景已经虚化压暗）
    }
    items.forEach((p, i) => later(T.crack + i * T.step, () => sfx(p.star >= 5 ? "crack" : "rim")));
    // ③ 预兆：出了 5 星以上，画面一震
    if (T.omen) {
      const amp = T.max === 6 ? 7 : 4;
      anim(W, [0, -1, .86, -.57, .43, 0].map(x => ({ transform: `translate(${x * amp}px, ${x * amp * .4}px)` })), { delay: T.omen + 300, duration: 320, easing: "linear" });
      later(T.omen, () => sfx("knock")); later(T.omen + 300, () => sfx(T.max === 6 ? "crack" : "knock"));
    }
    // ④ 满屏一闪，背景虚化（闪得比原来淡：崩开那几帧本身就亮，闪太白会把它盖掉）
    anim(flash, [{ opacity: 0 }, { opacity: T.max >= 5 ? .55 : .4, offset: .32 }, { opacity: 0 }], { delay: T.flash, duration: 760 });
    anim(bg, [{ filter: "blur(0px) brightness(1)" }, { filter: "blur(8px) brightness(.5) saturate(.9)" }], { delay: T.flash + 120, duration: 500 });
    anim(dim, [{ opacity: 0 }, { opacity: 1 }], { delay: T.flash + 120, duration: 500 });
    later(T.flash, () => sfx("whoosh"));
    // ⑤ 卡背从匣钵里飞出来排好
    const cards = items.map((p, i) => {
      const c = BXY.Card.el(p, { flip: true, isNew: p.isNew, w: n === 1 ? 240 : CW });
      const [gx, gy] = gridPos(i, n); c.style.position = "absolute"; c.style.left = gx + "px"; c.style.top = gy + "px";
      c.insertAdjacentHTML("afterbegin", `<div class="fx"><div class="rays"></div><div class="aura"></div><div class="ring"></div></div>`);
      cardsBox.append(c);
      const cw = n === 1 ? 240 : CW, ch = cw * 1.63, [sx, sy] = SAG[sagIdx(i)];
      const dx = sx - (gx + cw / 2), dy = sy - (gy + ch / 2);
      anim(c, [{ opacity: 0, transform: `translate(${dx}px, ${dy}px) scale(.22)` }, { opacity: 1, offset: .25 }, { opacity: 1, transform: "translate(0,0) scale(1)" }],
        { delay: T.fly + i * 45, duration: 560, easing: "cubic-bezier(.2,.8,.25,1)" });
      // 翻开以后点卡片：看这只坯的职业、技能、大招
      c.addEventListener("click", () => { if (c.classList.contains("shown") && !$(".show.on", el)) BXY.Guide.pieceInfo(p); });
      return c;
    });
    later(T.fly, () => sfx("flip"));
    // ⑥ 依次翻面（6 星留到最后）
    let k = 0;
    items.forEach((p, i) => {
      if (p.star === 6) return;
      const c = cards[i], t0 = T.flip + (k++) * T.flipStep;
      anim($(".fl", c), [{ transform: "rotateY(0deg)" }, { transform: "rotateY(180deg)" }], { delay: t0, duration: 420, easing: "cubic-bezier(.4,0,.2,1)" });
      later(t0 + 200, () => { c.classList.add("shown"); sfx(p.star === 5 ? "purple" : "flip"); });
      if (p.star === 5) {
        anim($(".ring", c), [{ opacity: 0, transform: "scale(.5)" }, { opacity: 1, offset: .2 }, { opacity: 0, transform: "scale(1.9)" }], { delay: t0 + 260, duration: 700, easing: "ease-out" });
        anim($(".aura", c), [{ opacity: 0 }, { opacity: 1, offset: .3 }, { opacity: .55 }], { delay: t0 + 200, duration: 900 });
      }
      if (p.star === 4) anim($(".aura", c), [{ opacity: 0 }, { opacity: .5, offset: .3 }, { opacity: 0 }], { delay: t0 + 200, duration: 700 });
    });
    // ⑦ 6 星：卡背发烫抖动 → 切到特写演开匣（showSixes）→ 回来时这张已经翻开。几张就演几次
    //    卡背上原来代码画的金纹不画了（11-30 用户：裂痕不要程序化的）
    const sixIdx = items.map((p, i) => p.star === 6 ? i : -1).filter(i => i >= 0);
    sixIdx.forEach((i, j) => {
      const c = cards[i], fl = $(".fl", c), back = $(".back", c), G = T.gold + j * T.goldGap, burstT = G + 700;
      anim(c, [{ zIndex: 2 }, { zIndex: 9 }], { delay: G - 10, duration: 1 });
      anim($(".hot", back), [{ opacity: 0 }, { opacity: 1 }], { delay: G + 200, duration: 500 });
      anim(c, [{ transform: "rotate(0deg)" }, { transform: "rotate(-1.4deg) scale(1.04)", offset: .3 }, { transform: "rotate(1.5deg) scale(1.06)", offset: .5 }, { transform: "rotate(-1.4deg) scale(1.08)", offset: .7 }, { transform: "rotate(1deg) scale(1.1)", offset: .86 }, { transform: "rotate(0deg) scale(1)" }],
        { delay: G + 120, duration: 640, easing: "linear", composite: "add" });
      anim($(".aura", c), [{ opacity: 0 }, { opacity: .7, offset: .5 }, { opacity: 1 }], { delay: G + 100, duration: 700 });
      anim(fl, [{ transform: "rotateY(0deg)" }, { transform: "rotateY(180deg)" }], { delay: burstT, duration: 520, easing: "cubic-bezier(.3,0,.2,1)" });
      anim(flash, [{ opacity: 0 }, { opacity: .7, offset: .2 }, { opacity: 0 }], { delay: burstT - 40, duration: 700, composite: "add" });
      anim($(".ring", c), [{ opacity: 0, transform: "scale(.5)" }, { opacity: 1, offset: .15 }, { opacity: 0, transform: "scale(2.6)" }], { delay: burstT, duration: 900, easing: "ease-out" });
      const rays = $(".rays", c);
      anim(rays, [{ opacity: 0 }, { opacity: 1 }], { delay: burstT, duration: 500 });
      rays.animate([{ rotate: "0deg" }, { rotate: "360deg" }], { duration: 30000, iterations: Infinity, delay: burstT });
      const fx = $(".fx", c);
      for (let q = 0; q < 46; q++) {
        const a = rnd() * Math.PI * 2, dd = 120 + rnd() * 230, s = 2 + rnd() * 5, ptc = h("span", "pt");
        ptc.style.width = ptc.style.height = s + "px"; fx.append(ptc);
        anim(ptc, [{ opacity: 0, transform: "translate(-50%,-50%)" }, { opacity: 1, offset: .05 }, { opacity: 0, transform: `translate(calc(-50% + ${Math.cos(a) * dd}px), calc(-50% + ${Math.sin(a) * dd + 40}px))` }],
          { delay: burstT + rnd() * 120, duration: 900 + rnd() * 700, easing: "cubic-bezier(.12,.75,.3,1)" });
      }
      $$(".front .stars i", c).forEach((s, q) => anim(s, [{ opacity: 0, transform: "scale(2.2)" }, { opacity: 1, transform: "scale(.9)", offset: .7 }, { opacity: 1, transform: "scale(1)" }],
        { delay: burstT + 520 + q * 90, duration: 300, easing: "ease-out" }));
      later(G, () => sfx("crack")); later(G + 300, () => sfx("knock")); later(burstT, () => { sfx("gold"); c.classList.add("shown"); });
      $$(".front .stars i", c).forEach((s, q) => later(burstT + 520 + q * 90, () => sfx("rim")));
    });
    // ⑧ 结果标题和按钮
    const first = items.length === 10 && BXY.Save.data.gacha.pulls === 10;
    // 第一次十连：金特写看完以后，师傅带着认卡（新手指引）
    // 400ms 里已经离开挑坯、或者又挑了一次，就不弹了（不然指引会盖在下一次开匣钵上，11-30 走查试玩包发现）
    const seq = ++playSeq;
    el._afterShows = first ? () => setTimeout(() => { if (el.isConnected && seq === playSeq) BXY.Guide.afterFirstPull(el); }, 400) : null;
    $(".reveal-title p", resui).textContent = `${n === 10 ? "十连" : "单抽"} · 得原胚 ${n} 只 · 去烧窑定釉色`;
    $("[data-again]", resui).textContent = n === 10 ? "再挑十次" : "再挑一次";
    // 结果按钮等淡入时才能点：原来一开抽就 visible，动画里看不见也点得到，
    // 评委等动画时随手点屏幕下方会再扣 3000 银两抽一次、或者直接跳去烧窑（11-30 走查试玩包发现）
    later(T.flip - 300, () => { resui.style.visibility = "visible"; });
    anim(resui, [{ opacity: 0 }, { opacity: 1 }], { delay: T.flip - 300, duration: 500 });
    anim(skip, [{ opacity: 1 }, { opacity: 0 }], { delay: T.end - 300, duration: 200 });
    later(T.end, () => { skip.style.display = "none"; showSixes(el, items, 0); });
    skip.onclick = () => finish(el, items);
    $("[data-again]", resui).onclick = e => { const d = BXY.Save.data; if (d.wallet.silver < (n === 10 ? P.COST.ten : P.COST.one)) { toast("银两不够"); return; } pull(el, n, pt(e)); };
    $("[data-tokiln]", resui).onclick = e => go("kiln", {}, pt(e));
    if (freezeAt != null) { clearTimers(); resui.style.visibility = freezeAt >= T.flip - 300 ? "visible" : "hidden"; el.getAnimations({ subtree: true }).forEach(a => { a.pause(); a.currentTime = freezeAt; }); }
  }

  // 跳过：动画全部走完，但出金特写照样演（别人家抽卡的通行做法）
  function finish(el, items) {
    clearTimers();
    el.getAnimations({ subtree: true }).forEach(a => { if (a.effect && a.effect.getComputedTiming().endTime !== Infinity) a.finish(); });
    $$(".card", el).forEach(c => c.classList.add("shown"));
    $(".skip", el).style.display = "none";
    $(".resui", el).style.visibility = "visible";        // 上面 clearTimers 把「按钮可点」那一下也清了，这里补上
    showSixes(el, items, 0);
  }

  // 出金特写：每张 6 星一屏，先放大演一遍开匣（约 2.7 秒，整段是图片帧），罐口的光涨满一屏，退开时瓷器已经在了；点一下下一张
  // 开匣那段随时能跳：点画面或点「跳过」，直接到出瓷器（noHero）。特写里的定时器都绑在这一屏的序号上，跳过后旧的不再响
  function showSixes(el, items, from, noHero) {
    const six = items.filter(p => p.star === 6);
    const show = $(".show", el), skip = $(".skip", el);
    const tok = show._tok = (show._tok || 0) + 1, at = (ms, fn) => later(ms, () => { if (show._tok === tok) fn(); });
    if (from >= six.length) { show.classList.remove("on"); skip.style.display = "none"; anim(show, [{ opacity: getComputedStyle(show).opacity }, { opacity: 0 }], { duration: 350 }); if (el._afterShows) { const f = el._afterShows; el._afterShows = null; f(); } return; }
    const p = six[from], K = P.KINDS[p.kind];
    show.getAnimations({ subtree: true }).forEach(a => a.cancel());
    $$(".dust, .xbhero, .xbbloom", show).forEach(d => d.remove());
    const img = $(".bg", show); img.src = SHOW[p.kind] || P.cardArt(p.kind); img.classList.toggle("contain", !SHOW[p.kind]);
    $(".crumb", show).textContent = `御窑坯 · ${P.ROLES[K.role].name} · ${BXY.UI.placeOf(p.kind) === "high" ? "高台" : "地面"}`;   // 站位按器型（11-30 灯笼尊站路上）
    $("h2", show).textContent = K.name + "坯";
    $(".bigstars", show).innerHTML = BXY.Card.STARS(6);
    const hero = !noHero && KX.meta();
    const S = hero ? 2700 : 0;
    if (hero) {
      xbStyle();
      // 匣钵在特写里高约 470（舞台像素），罐底在 y=820；整幅帧比屏幕宽，左右边在屏幕外
      const hb = h("div", "xbhero"), d = KX.jar("gold", "h", 800, 818 - 470 / 1.04, 818, false), fl = h("div", "xbflash"), bl = h("div", "xbbloom");
      hb.append(d, fl); show.append(hb, bl);
      anim(show, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
      anim(d, [{ transform: "scale(.97)" }, { transform: "scale(1.02)" }], { duration: 2400, easing: "ease-out" });
      const st = KX.steps(320, 1080, 1.15), tb = KX.burstAt(st);
      KX.seq(d, st, 55);
      KX.shake(d, tb - 300, 5);                           // 崩开前憋一下：轻抖（只动位置）
      anim(fl, [{ opacity: 0 }, { opacity: .5, offset: .3 }, { opacity: 0 }], { delay: tb + 160, duration: 800 });   // 光柱最亮时轻轻一闪，不盖住开匣
      // 收尾：罐口的光涨满一屏（S-280 到 S+20 全白盖满），匣钵换瓷器就在这段里的 S-100，不让匣钵和瓷器叠着淡入淡出
      anim(bl, [{ opacity: 0, transform: "scale(.3)" }, { opacity: 1, transform: "scale(1.4)", offset: .35 }, { opacity: 1, transform: "scale(2.6)", offset: .6 }, { opacity: 0, transform: "scale(3.2)" }],
        { delay: S - 700, duration: 1200, easing: "linear" });
      anim(hb, [{ opacity: 1 }, { opacity: 0 }], { delay: S - 100, duration: 60 });
      anim(img, [{ opacity: 0 }, { opacity: 1 }], { delay: S - 100, duration: 60 });
      at(320, () => sfx("crack")); at(tb - 300, () => sfx("knock")); at(tb, () => sfx("gold"));
      // 开匣这段「跳过」照样能点
      skip.getAnimations().forEach(a => a.cancel()); skip.style.display = ""; skip.onclick = () => showSixes(el, items, from, true);
      at(S - 100, () => { skip.style.display = "none"; });
    } else {
      skip.style.display = "none";
      anim(show, [{ opacity: noHero ? 1 : 0 }, { opacity: 1 }], { duration: noHero ? 1 : 500 });
    }
    anim(img, [{ transform: "scale(1.08)" }, { transform: "scale(1)" }], { delay: S, duration: 2600, easing: "cubic-bezier(.2,.7,.3,1)" });
    anim($(".crumb", show), [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { delay: S + 300, duration: 500 });
    anim($("h2", show), [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0 0% 0 0)" }], { delay: S + 420, duration: 800, easing: "cubic-bezier(.5,0,.3,1)" });
    $$(".bigstars i", show).forEach((s, j) => { anim(s, [{ opacity: 0, transform: "scale(2.4) translateY(-6px)" }, { opacity: 1, transform: "scale(.92)", offset: .7 }, { opacity: 1, transform: "scale(1)" }], { delay: S + 1250 + j * 120, duration: 340, easing: "ease-out" }); at(S + 1250 + j * 120, () => sfx("rim")); });
    anim($(".yuseal", show), [{ opacity: 0, transform: "rotate(4deg) scale(2.2)" }, { opacity: 1, transform: "rotate(4deg) scale(.94)", offset: .75 }, { opacity: 1, transform: "rotate(4deg) scale(1)" }], { delay: S + 2050, duration: 360, easing: "ease-in" });
    at(S + 2250, () => sfx("seal"));
    at(S + 200, () => sfx("chime"));
    anim($(".line", show), [{ opacity: 0 }, { opacity: 1 }], { delay: S + 2300, duration: 500 });
    $(".hint", show).animate([{ opacity: 0 }, { opacity: 0, offset: .01 }, { opacity: .9, offset: .5 }, { opacity: .3 }], { duration: 1800, iterations: Infinity, delay: S + 2800, fill: "backwards" });
    for (let j = 0; j < 34; j++) {
      const dd = h("span", "dust"), s = 2 + rnd() * 4; dd.style.width = dd.style.height = s + "px";
      dd.style.left = (230 + rnd() * 420) + "px"; dd.style.top = (300 + rnd() * 520) + "px"; show.append(dd);
      dd.animate([{ opacity: 0, transform: "translate(0,0)" }, { opacity: .9, offset: .3 }, { opacity: 0, transform: `translate(${(rnd() - .5) * 60}px, -${120 + rnd() * 200}px)` }],
        { duration: 3000 + rnd() * 2500, iterations: Infinity, delay: S + rnd() * 2500, fill: "backwards" });
    }
    show.classList.add("on");
    // 开匣那段点画面 = 跳到出瓷器；出瓷器后 0.7 秒内点不算（防手快连点跳过整张），之后点一下下一张
    let heroOn = !!hero; if (hero) at(S - 100, () => { heroOn = false; });
    show.onclick = () => { if (heroOn) return showSixes(el, items, from, true); if (show.dataset.lock) return; showSixes(el, items, from + 1); };
    show.dataset.lock = 1; at(S + 700, () => delete show.dataset.lock);
  }

  function enter(el, params) {
    const q = new URLSearchParams(location.search);
    if (q.get("seed")) { let s = +q.get("seed"); seedRng = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
    build(el);
    KX.preload(["white", "blue", "purple", "gold"], "r"); KX.preload(["gold"], "h");   // 开匣帧先拉下来
    // 调试和截图：?go=gacha&auto=10&t=4000 自动抽并冻结在 4 秒那一帧；&stars=3456 把抽到的前几只改成这些星级（看四档光色）
    const auto = +q.get("auto");
    if (auto) {
      const r = P.commitPull(auto, seedRng || undefined);
      if (q.get("stars")) [...q.get("stars")].forEach((c, i) => { if (r.items && r.items[i]) r.items[i] = Object.assign({}, r.items[i], { star: +c }); });
      if (!r.error) { refreshRes(); KX.ready.then(() => { play(el, r.items, q.get("t") != null ? +q.get("t") : null); if (q.get("final")) finish(el, r.items); }); }
    }
  }
  BXY.UI.register("gacha", { enter, leave() { clearTimers(); } });
})();
