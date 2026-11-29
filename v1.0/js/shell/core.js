// 局外通用：画布缩放、切换界面（墨色转场）、音效（WebAudio 现合成，不用音频文件）、点击火星、卡片倾斜、提示和弹窗。
(function () {
  const BXY = window.BXY = window.BXY || {};
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const anim = (el, kf, o) => el.animate(kf, Object.assign({ fill: "both", easing: "ease" }, o));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---------- 画布：1600×900 等比缩放居中 ----------
  const stage = $("#stage");
  let scale = 1;
  function fit() {
    scale = Math.min(innerWidth / 1600, innerHeight / 900);
    stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
    stage.style.transformOrigin = "50% 50%";
  }
  addEventListener("resize", fit); fit();
  // 鼠标位置换成画布坐标
  function pt(e) {
    const r = stage.getBoundingClientRect();
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  }

  // ---------- 音效 ----------
  let ctx = null, master = null;
  function audio() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.connect(ctx.destination); } catch (e) { return null; }
    }
    if (ctx.state === "suspended") ctx.resume();
    master.gain.value = (BXY.Save ? BXY.Save.data.settings.sfx : 80) / 100;
    return ctx;
  }
  function tone(f, t0, dur, type = "sine", vol = .2, f2) {
    const a = audio(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + .005); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + .02);
  }
  let noiseBuf = null;
  function noise(t0, dur, vol = .2, freq = 1200, q = 1, type = "bandpass") {
    const a = audio(); if (!a) return;
    if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(master); s.start(t0); s.stop(t0 + dur + .02);
  }
  const SFX = {
    hover(t) { tone(1800, t, .05, "sine", .025); },
    click(t) { tone(520, t, .08, "triangle", .14, 300); noise(t, .04, .08, 2400, 2); },
    tok(t) { tone(240, t, .12, "sine", .3, 120); noise(t, .05, .12, 900, 3); },
    knock(t) { tone(150, t, .18, "sine", .45, 70); noise(t, .09, .3, 600, 1.5); },
    crack(t) { noise(t, .22, .3, 3200, .8, "highpass"); tone(90, t, .2, "sine", .25, 50); },
    flip(t) { noise(t, .16, .12, 1600, .7); },
    whoosh(t) { const a = audio(); if (!a) return; noise(t, .45, .16, 700, .6); },
    chime(t) { [880, 1320, 1760].forEach((f, i) => tone(f, t + i * .06, .9, "sine", .08)); },
    gold(t) { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, t + i * .07, 1.4, "sine", .09)); noise(t, .6, .05, 6000, .5, "highpass"); },
    purple(t) { [440, 554, 659, 880].forEach((f, i) => tone(f, t + i * .06, .9, "sine", .08)); },
    drum(t) { tone(110, t, .22, "sine", .55, 45); noise(t, .05, .12, 300, 1); },
    rim(t) { tone(820, t, .05, "square", .05); noise(t, .03, .1, 3000, 2); },
    perfect(t) { tone(1046, t, .18, "triangle", .12); tone(1568, t + .04, .2, "sine", .08); },
    good(t) { tone(784, t, .15, "triangle", .1); },
    miss(t) { tone(160, t, .2, "sawtooth", .06, 110); },
    fire(t) { noise(t, .5, .18, 500, .5, "lowpass"); },
    seal(t) { tone(180, t, .14, "sine", .4, 90); noise(t, .08, .2, 1500, 1); },
    coin(t) { tone(1500, t, .1, "square", .04); tone(2000, t + .06, .12, "square", .04); }
  };
  function sfx(name, delay = 0) {
    const a = audio(); if (!a || !SFX[name]) return;
    if (BXY.Save && BXY.Save.data.settings.sfx <= 0) return;
    SFX[name](a.currentTime + delay / 1000);
  }

  // ---------- 粒子：点击火星、爆开 ----------
  const fx = h("div"); fx.id = "fxlayer"; stage.append(fx);
  function ripple(x, y, color) {
    const r = h("div", "ripple"); r.style.left = x + "px"; r.style.top = y + "px";
    if (color) r.style.boxShadow = `0 0 0 2px ${color}, 0 0 14px ${color}`;
    fx.append(r);
    anim(r, [{ transform: "scale(.4)", opacity: 1 }, { transform: "scale(6)", opacity: 0 }], { duration: 520, easing: "cubic-bezier(.2,.7,.3,1)" }).onfinish = () => r.remove();
  }
  function burst(x, y, o = {}) {
    const n = o.count || 10, color = o.color || "#FFE3A8", glow = o.glow || "#FFB050", dist = o.dist || 46, size = o.size || 5, up = o.up || 0;
    for (let i = 0; i < n; i++) {
      const s = h("div", "spark"), a = Math.random() * Math.PI * 2, d = dist * (.4 + Math.random() * .8), sz = size * (.5 + Math.random());
      s.style.left = x + "px"; s.style.top = y + "px"; s.style.width = s.style.height = sz + "px";
      s.style.background = color; s.style.boxShadow = `0 0 6px ${glow}`;
      fx.append(s);
      anim(s, [{ transform: "translate(0,0)", opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d - up + d * .3}px)`, opacity: 0 }],
        { duration: (o.dur || 520) * (.7 + Math.random() * .6), easing: "cubic-bezier(.15,.8,.3,1)" }).onfinish = () => s.remove();
    }
  }
  function shake(el, amp = 6, dur = 320) {
    const k = [0, -1, .9, -.7, .5, -.3, 0].map(v => ({ transform: `translate(${v * amp}px, ${v * amp * .45}px)` }));
    return el.animate(k, { duration: dur, easing: "linear" });
  }

  // 全局：按下反馈和点击火星。凡是 .btn / .round / [data-hit] 都有
  stage.addEventListener("pointerdown", e => {
    audio();
    const el = e.target.closest(".btn, .round, [data-hit]");
    if (!el || el.disabled || el.classList.contains("off")) return;
    const p = pt(e);
    ripple(p.x, p.y);
    if (!el.hasAttribute("data-quiet")) { burst(p.x, p.y, { count: 7, dist: 34 }); sfx("click"); }
  });
  let lastHover = null;
  stage.addEventListener("pointerover", e => {
    const el = e.target.closest(".btn, .round, [data-hit], .card.hov");
    if (el && el !== lastHover && !el.classList.contains("off")) { lastHover = el; sfx("hover"); }
    if (!el) lastHover = null;
  });

  // ---------- 倾斜 + 跟随光：卡片、磁贴通用 ----------
  // 给元素设 --rx --ry（度）、--mx --my（百分比）、--o（0..1 悬停强度）。离开时 CSS 过渡回弹。
  function tilt(el, o = {}) {
    const max = reduced ? 0 : (o.max == null ? 12 : o.max);
    let raf = 0, last = null;
    const apply = () => {
      raf = 0; if (!last) return;
      const r = el.getBoundingClientRect();
      const px = Math.min(1, Math.max(0, (last.clientX - r.left) / r.width)), py = Math.min(1, Math.max(0, (last.clientY - r.top) / r.height));
      el.style.setProperty("--rx", ((.5 - py) * max).toFixed(2) + "deg");
      el.style.setProperty("--ry", ((px - .5) * max).toFixed(2) + "deg");
      el.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
      el.style.setProperty("--my", (py * 100).toFixed(1) + "%");
      el.style.setProperty("--px", (px - .5).toFixed(3));
      el.style.setProperty("--py", (py - .5).toFixed(3));
    };
    el.addEventListener("pointerenter", () => { el.classList.add("hovering"); el.style.setProperty("--o", 1); });
    el.addEventListener("pointermove", e => { last = e; if (!raf) raf = requestAnimationFrame(apply); });
    el.addEventListener("pointerleave", () => {
      el.classList.remove("hovering"); last = null;
      ["--rx", "--ry"].forEach(k => el.style.setProperty(k, "0deg"));
      el.style.setProperty("--mx", "50%"); el.style.setProperty("--my", "50%"); el.style.setProperty("--px", 0); el.style.setProperty("--py", 0);
      el.style.setProperty("--o", 0);
    });
    return el;
  }

  // ---------- 面板外框：沿内凹圆角走的一条细光边 ----------
  function framePath(w, h, r, i) {
    const R = r + i, s = Math.sqrt(R * R - i * i);
    return `M${s},${i} L${w - s},${i} A${R},${R} 0 0 0 ${w - i},${s} L${w - i},${h - s} A${R},${R} 0 0 0 ${w - s},${h - i}`
      + ` L${s},${h - i} A${R},${R} 0 0 0 ${i},${h - s} L${i},${s} A${R},${R} 0 0 0 ${s},${i} Z`;
  }
  function edge(el, r = 14) {
    const w = el.offsetWidth, ht = el.offsetHeight; if (!w) return;
    const old = $(":scope > svg.fr", el); if (old) old.remove();
    el.insertAdjacentHTML("beforeend", `<svg class="fr" viewBox="0 0 ${w} ${ht}"><path d="${framePath(w, ht, r, .75)}" fill="none" stroke="url(#edge)" stroke-width="1.5"/></svg>`);
  }

  // ---------- 切换界面 ----------
  const screens = {}; let cur = null, curName = null, busy = false;
  const wipe = h("div", null, `<div class="wm">窑</div>`); wipe.id = "wipe"; stage.append(wipe);
  function register(name, def) { screens[name] = def; }
  async function go(name, params = {}, from) {
    if (busy) return; busy = true;
    const x = from ? from.x : 800, y = from ? from.y : 450;
    const fast = !cur;
    if (!fast) {
      wipe.style.visibility = "visible";
      sfx("whoosh");
      await anim(wipe, [{ clipPath: `circle(0px at ${x}px ${y}px)` }, { clipPath: `circle(1900px at ${x}px ${y}px)` }], { duration: reduced ? 1 : 420, easing: "cubic-bezier(.6,0,.4,1)" }).finished;
      if (cur && screens[curName].leave) screens[curName].leave(cur);
      cur.remove();
    }
    const el = h("div", "screen s-" + name);
    stage.insertBefore(el, fx);
    cur = el; curName = name;
    await screens[name].enter(el, params);
    $$(".scoop", el).forEach(s => edge(s));
    if (!fast) {
      anim(el, [{ transform: "scale(1.035)", filter: "brightness(.7)" }, { transform: "none", filter: "none" }], { duration: 600, easing: "cubic-bezier(.2,.8,.25,1)" });
      await anim(wipe, [{ opacity: 1 }, { opacity: 0 }], { duration: reduced ? 1 : 380, easing: "ease-out" }).finished;
      wipe.getAnimations().forEach(a => a.cancel());
      wipe.style.visibility = "hidden";
    }
    busy = false;
  }

  // ---------- 提示、弹窗 ----------
  const toastBox = h("div"); toastBox.id = "toast"; stage.append(toastBox);
  function toast(text, ms = 1800) {
    const t = h("div", null, text); toastBox.append(t);
    anim(t, [{ opacity: 0, transform: "translateY(-8px) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "cubic-bezier(.34,1.56,.64,1)" });
    setTimeout(() => anim(t, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 }).onfinish = () => t.remove(), ms);
  }
  function modal(html, bind) {
    return new Promise(res => {
      const m = h("div", "modal", `<div class="box scoop">${html}</div>`);
      stage.insertBefore(m, toastBox);
      edge($(".box", m), 14);
      anim($(".box", m), [{ opacity: 0, transform: "translateY(14px) scale(.96)" }, { opacity: 1, transform: "none" }], { duration: 360, easing: "cubic-bezier(.34,1.56,.64,1)" });
      let done = false;
      // Esc 关最上面那个弹窗，等于点背景（11-30 整圈测试：设置弹窗按 Esc 关不掉）
      const esc = e => { if (e.key !== "Escape" || done) return; const all = $$(".modal", stage); if (all[all.length - 1] !== m) return; e.preventDefault(); e.stopPropagation(); close(null); };
      const close = v => { if (done) return; done = true; window.removeEventListener("keydown", esc, true); anim(m, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 }).onfinish = () => m.remove(); res(v); };
      window.addEventListener("keydown", esc, true);
      m.addEventListener("click", e => { const b = e.target.closest("[data-v]"); if (b) close(b.dataset.v); else if (e.target === m) close(null); });
      if (bind) bind(m, close);
    });
  }
  function confirm(title, text, ok = "确定", cancel = "算了") {
    return modal(`<h3>${title}</h3><p>${text}</p><div class="row"><button class="btn ghost" data-v="0">${cancel}</button><button class="btn" data-v="1">${ok}</button></div>`).then(v => v === "1");
  }

  // ---------- 顶栏资源、设置 ----------
  const ICONS = `<svg width="0" height="0" style="position:absolute"><defs>
    <linearGradient id="edge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="rgba(230,238,255,.55)"/><stop offset=".45" stop-color="rgba(230,238,255,.16)"/><stop offset="1" stop-color="rgba(230,238,255,.08)"/></linearGradient></defs>
    <symbol id="i-gear" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/><circle cx="12" cy="12" r="6.4"/></symbol>
    <symbol id="i-ingot" viewBox="0 0 24 24"><path d="M3 12c2 0 3-2 5-2h8c2 0 3 2 5 2l-2 6H5z"/><path d="M9 10c0-2 1.5-3 3-3s3 1 3 3"/></symbol>
    <symbol id="i-dish" viewBox="0 0 24 24"><ellipse cx="12" cy="11" rx="8" ry="3"/><path d="M4 11c0 4 3.6 7 8 7s8-3 8-7"/></symbol>
    <symbol id="i-go" viewBox="0 0 24 24"><path d="M5 12h13M12.5 6l6 6-6 6"/></symbol>
    <symbol id="i-back" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></symbol>
    <symbol id="i-close" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></symbol>
    <symbol id="i-book" viewBox="0 0 24 24"><path d="M4 5.5C6.5 4.2 9.5 4.2 12 5.8c2.5-1.6 5.5-1.6 8-.3V19c-2.5-1.3-5.5-1.3-8 .3-2.5-1.6-5.5-1.6-8-.3z"/><path d="M12 5.8v13.5"/></symbol>
    <symbol id="i-flame" viewBox="0 0 24 24"><path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5 1-8.5z"/></symbol>
  </svg>`;
  stage.insertAdjacentHTML("afterbegin", ICONS);
  function resBar() {
    const w = BXY.Save.data.wallet;
    return `<div class="res">
      <div class="pill glassy" title="银两"><span class="ic"><svg class="icon"><use href="#i-ingot"/></svg></span><b data-res="silver">${w.silver.toLocaleString()}</b><span>银两</span></div>
      <div class="pill glassy" title="彩料"><span class="ic"><svg class="icon"><use href="#i-dish"/></svg></span><b data-res="cailiao">${w.cailiao}</b><span>彩料</span></div>
      <button class="round glassy codexbtn" data-codex aria-label="图鉴" title="图鉴：瓷器、寒潮、窑上的说法"><svg class="icon"><use href="#i-book"/></svg><span>图鉴</span></button>
      <button class="round glassy" data-settings aria-label="设置"><svg class="icon gear"><use href="#i-gear"/></svg></button></div>`;
  }
  function refreshRes(bump) {
    const w = BXY.Save.data.wallet;
    $$("[data-res]", stage).forEach(b => {
      const v = b.dataset.res === "silver" ? w.silver.toLocaleString() : String(w[b.dataset.res]);
      if (b.textContent !== v) { b.textContent = v; if (bump) { b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump"); } }
    });
  }
  function topLeft(title, en, back = "home") {
    return `<div class="topl"><button class="round glassy" data-back="${back}" aria-label="返回"><svg class="icon back"><use href="#i-back"/></svg></button><div><h2>${title}</h2><div class="en">${en}</div></div></div>`;
  }
  stage.addEventListener("click", async e => {
    const b = e.target.closest("[data-back]");
    if (b) { const p = pt(e); BXY.UI.go(b.dataset.back, {}, p); return; }
    const s = e.target.closest("[data-settings]");
    if (s) openSettings();
    const c = e.target.closest("[data-codex]");
    if (c && curName !== "codex") { e.stopPropagation(); BXY.UI.go("codex", { from: curName }, pt(e)); }
  });
  function openSettings() {
    const st = BXY.Save.data.settings;
    modal(`<h3>设置</h3>
      <div class="set-row"><span>音效</span><input type="range" min="0" max="100" value="${st.sfx}" data-k="sfx" aria-label="音效音量"></div>
      <div class="row"><button class="btn ghost" data-reset>重置存档</button><button class="btn" data-v="ok">好了</button></div>`, (m, close) => {
      $$("input", m).forEach(i => i.addEventListener("input", () => BXY.Save.mut(d => { d.settings[i.dataset.k] = i.type === "checkbox" ? i.checked : +i.value; })));
      $("[data-reset]", m).addEventListener("click", async () => {
        close(null);
        if (await confirm("重置存档", "所有瓷器、银两和进度都会清空，不能恢复。", "清空", "不清")) { BXY.Save.reset(); BXY.UI.go("home"); toast("存档已清空"); }
      });
    });
  }
  // 周师傅说话
  function say(el, text) {
    const m = $(".master p", el); if (!m) return;
    const box = m.closest(".master");
    m.textContent = text; box.classList.remove("pop"); void box.offsetWidth; box.classList.add("pop");
  }
  const masterHTML = (text, cls = "") => `<div class="master glassy ${cls}"><div class="who">周守诚</div><p>${text}</p></div>`;

  // 出战卡上那一句「两路寒潮 · 27 只 · 有飞的」：从关卡数据现算，和战斗 HUD 的总数同一个算法（sim.js 的 foeTotal）——
  // 标了 pending 的寒潮不算（正式模型没好、战斗里不出），碎冰团把裂出来的碎冰也算上，冒笋点出的也算。
  // 11-29 夜总控：原来写死「24 只」，战斗里是 27 只；新寒潮上了以后还会变，现算就不用手改了
  // 关卡（11-30 第二关入口）：名字、季节、敌人叫法、底图；need = 通了哪一关才开。
  // 第二关 11-30 深夜用户定名「中秀渡」（景德镇老城昌江边的古渡口，出处见 docs/重做/局外/第二关关名候选.md）；季节仍是春、敌人仍叫春潮
  const LEVELS = [
    { id: "1-1", no: "第一关", name: "陶阳里", en: "Stage 1 · Taoyang Lane", season: "冬", foe: "寒潮", art: "assets/battle/l1_bg.webp", bg: "assets/ui/bg/level1.webp" },
    { id: "1-2", no: "第二关", name: "中秀渡", en: "Stage 2 · Zhongxiu Ferry", season: "春", foe: "春潮", art: "assets/battle/l2_bg.webp", bg: "assets/battle/l2_bg.webp", need: "1-1" }
  ];
  const level = id => LEVELS.find(l => l.id === id) || LEVELS[0];
  const levelTitle = id => { const L = level(id); return `${L.no} · ${L.name}`; };
  const levelOpen = id => { const L = level(id), lv = BXY.Save.data.levels; return !L.need || !!(lv[L.need] && lv[L.need].cleared); };
  // 这一关有没有能出场的敌人（正式模型没好的标 pending、战斗里不出）。一种都没有就不让进，免得开局就算赢（11-30 总控）
  const levelReady = id => {
    const L = window.BXY && BXY.LevelData && BXY.LevelData[id]; if (!L || !L.waves) return id === "1-1";
    const E = L.enemies || {}, ok = k => E[k] && !E[k].pending;
    return L.waves.some(w => ok(Array.isArray(w) ? w[3] : w.enemy)) || (L.sprouts || []).some(s => ok(s.enemy));
  };
  const levelPlay = id => levelOpen(id) && levelReady(id);
  // 首页、选关默认指哪一关：能打、还没打过的最前一关；都打过了就上次打的
  const levelNow = () => { const d = BXY.Save.data, fresh = LEVELS.find(l => levelPlay(l.id) && !d.levels[l.id]); return fresh ? fresh.id : (d.lastLevel && levelPlay(d.lastLevel) ? d.lastLevel : "1-1"); };
  function levelLine(id) {
    const L = window.BXY && BXY.LevelData && BXY.LevelData[id];
    if (!L || !L.waves) return "";
    const E = L.enemies || {}, ok = k => E[k] && !E[k].pending;
    const each = k => { const s = E[k].split; return 1 + (s ? (s.count != null ? s.count : s.n || 0) : 0); };
    const ws = L.waves.map(w => Array.isArray(w) ? { exit: w[2], enemy: w[3], count: w[4] } : w).filter(w => ok(w.enemy));
    const sp = (L.sprouts || []).filter(s => ok(s.enemy));
    const n = ws.reduce((a, w) => a + w.count * each(w.enemy), 0) + sp.reduce((a, s) => a + each(s.enemy), 0);
    const exits = new Set(ws.map(w => w.exit)).size;
    const fly = ws.some(w => E[w.enemy].fly);
    if (!n) return "";
    return `${["", "一", "两", "三", "四"][exits] || exits}路${level(id).foe} · ${n} 只${fly ? " · 有飞的" : ""}`;
  }

  // 站位按器型（11-30 新瓷器：灯笼尊是狙击但站路上）：用 porcelain_data.js 的 placeOf，没有就按职业。'ground' | 'high'
  const placeOf = kind => {
    const PD = BXY.PorcelainData, K = BXY.Porcelain.KINDS[kind];
    return PD && PD.placeOf && PD.kinds && PD.kinds[kind] ? PD.placeOf(kind) : ((K && K.place) || BXY.Porcelain.ROLES[K.role].place);
  };
  // 没进卡池的两种新瓷器（灯笼尊、青花大盘）：模型没做好之前玩家看不到；地址带 newkinds=1 时图鉴里也列出来，调界面用（11-30 总控）
  const NEW_KINDS = ["denglongzun", "qinghuapan"];
  const showNewKinds = () => /[?&]newkinds=1(&|$)/.test(location.search);
  // 图鉴、说明里列哪些器型：卡池里的（+ 调试时的新瓷器）
  const shownKinds = () => BXY.Porcelain.poolKinds().concat(showNewKinds() ? NEW_KINDS.filter(k => BXY.Porcelain.KINDS[k] && !BXY.Porcelain.poolKinds().includes(k)) : []);

  BXY.UI = { $, $$, h, anim, wait, pt, stage, sfx, audio, ripple, burst, shake, tilt, edge, register, go, toast, modal, confirm,
    resBar, refreshRes, topLeft, say, masterHTML, levelLine, LEVELS, level, levelTitle, levelOpen, levelReady, levelPlay, levelNow, placeOf, shownKinds, get scale() { return scale; }, get current() { return curName; }, reduced };
})();
