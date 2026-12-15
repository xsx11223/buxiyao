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
    // 手机浏览器可能把尚未缩放的 1600px 舞台计入 innerWidth。
    // 始终按实际排版视口计算，避免横竖屏切换时用上一次的溢出宽度放大。
    const viewport = document.documentElement;
    scale = Math.min(viewport.clientWidth / 1600, viewport.clientHeight / 900);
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
  // 瓷、匣钵、柴火各有一组材质声。高频操作合并，提示音先于普通碰撞。
  let ctx, master, mix, grain, lastVolume;
  const recent = new Map();
  function volume(){
    if (!master) return;
    const value = (BXY.Save?.data?.settings.sfx ?? 80) / 100;
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(value,ctx.currentTime,.006);
  }
  function audio() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        mix=ctx.createGain();
        const bass=ctx.createBiquadFilter(), air=ctx.createBiquadFilter();
        bass.type="highpass";bass.frequency.value=175;bass.Q.value=.55;
        air.type="lowpass";air.frequency.value=3920;air.Q.value=.57;
        const soft=ctx.createDynamicsCompressor();
        soft.threshold.value=-18;soft.knee.value=12;soft.ratio.value=4;
        soft.attack.value=.003;soft.release.value=.16;
        master=ctx.createGain();
        master.gain.value=(BXY.Save?.data?.settings.sfx ?? 80)/100;
        mix.connect(bass).connect(air).connect(soft).connect(master).connect(ctx.destination);
        // 窑房短反射，只让余音带一点空间，不把连击连成一片。
        const room=ctx.createDelay(.1),send=ctx.createGain();
        send.gain.value=.083;room.delayTime.value=.032;
        bass.connect(send).connect(room).connect(air);
        grain=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
        const d=grain.getChannelData(0);
        for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
      }catch {ctx=null;return null;}
    }
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    const setting=(BXY.Save?.data?.settings.sfx??80)/100;
    if(setting!==lastVolume){lastVolume=setting;volume();}
    return ctx;
  }
  function voice(node,t,len,level,rise){
    const env=ctx.createGain(),g=env.gain;
    g.setValueAtTime(0,t);
    g.linearRampToValueAtTime(level,t+rise);
    g.exponentialRampToValueAtTime(level*.10,t+len*.48+rise*.52);
    g.exponentialRampToValueAtTime(.000012,t+len);
    node.connect(env).connect(mix);
  }
  // 不做音高下滑。敲在胎体、口沿上的泛音比例、起音和衰减速度不同。
  function ring(t,hz,level,len,shape='glaze'){
    const modes=shape==='earthen' ? [[1,1,1],[1.68,.43,.9],[2.32,.16,.53]] :
      shape==='wood' ? [[1,1,1],[1.49,.47,.58],[2.01,.19,.34]] :
      [[1,1,1],[1.005,.37,.72],[2.21,.31,.54],[3.87,.086,.35]];
    for(const [ratio,strength,tail] of modes){
      const osc=ctx.createOscillator();
      osc.frequency.value=hz*ratio;
      voice(osc,t,len*tail,level*strength,shape==='glaze' ? .006:.004);
      osc.start(t);osc.stop(t+len*tail+.01);
    }
  }
  function brush(t,hz,level,len,rise=.008,q=.75,to=0){
    const v=ctx.createBufferSource(),bp=ctx.createBiquadFilter();
    v.buffer=grain;bp.type='bandpass';bp.frequency.value=hz;bp.Q.value=q;
    if(to){
      bp.frequency.setValueAtTime(hz,t);
      bp.frequency.exponentialRampToValueAtTime(to,t+len*.68);
    }
    v.connect(bp);voice(bp,t,len,level,rise);v.start(t,Math.random()*.72);v.stop(t+len+.01);
  }
  // 长按时让同一团火持续燃烧，松手或退出立即收声，不按固定节拍重放。
  function hearth(){
    if(!BXY.Save?.data?.settings.sfx || !audio())return ()=>{};
    const src=ctx.createBufferSource(), low=ctx.createBiquadFilter(), gain=ctx.createGain();
    const t=ctx.currentTime;
    src.buffer=grain;src.loop=true;
    low.type='lowpass';low.frequency.value=660;low.Q.value=.42;
    low.frequency.linearRampToValueAtTime(1180,t+3.4);
    gain.gain.value=0;gain.gain.setTargetAtTime(.063,t,.16);
    src.connect(low).connect(gain).connect(mix);src.start(t);
    const drift=ctx.createOscillator(),depth=ctx.createGain();
    drift.frequency.value=1.37;depth.gain.value=.009;
    drift.connect(depth).connect(gain.gain);drift.start(t);
    return ()=>{
      const end=ctx.currentTime;
      depth.gain.setTargetAtTime(0,end,.02);
      gain.gain.cancelScheduledValues(end);gain.gain.setTargetAtTime(0,end,.047);
      src.stop(end+.24);drift.stop(end+.24);
    };
  }
  function glaze(t,f,v,d){ring(t,f,v,d);}
  function clay(t,k,v=1){
    brush(t,1220*k,.061*v,.127,.004);
    ring(t,528*k,.022*v,.164,'earthen');
    glaze(t+.009,1284*k,.011*v,.175);
  }
  function reveal(t,k,rich){
    glaze(t,587*k,.037,.66);
    glaze(t+.104,880*k,.029,.71);
    if(rich)glaze(t+.238,1174*k,.018,.79);
  }
  // 釉面细碎声放在接触点后十几毫秒，主声不扫向低音，避免连射变成鼓点。
  function chip(t,k,color,gain=1){
    const [pitch,tail]=({qinghua:[1070,.21],tonghong:[677,.16],tonglv:[845,.25],yingqing:[1290,.31]})[color]||[974,.22];
    brush(t,2060*k,.065*gain,.058,.0015,1.09,1230*k);
    brush(t+.006,524*k,.089*gain,.14,.007,.72,361*k);
    glaze(t+.003,pitch*k,.009*gain,tail);
    if(color==='tonghong')brush(t+.014,823*k,.052*gain,.131,.004);
    else if(color==='yingqing')glaze(t+.028,pitch*1.44*k,.005*gain,.23);
    else if(color==='tonglv')brush(t+.019,1170*k,.035*gain,.17,.01,1.9,2350*k);
    else brush(t+.019,2711*k,.023*gain,.083,.005);
  }
  const sounds = {
    click(t,k){brush(t,1600*k,.060,.087);glaze(t,1143*k,.012,.149);},
    tok(t,k){clay(t,k*1.13,.77);},
    pick(t,k){brush(t,2110*k,.039,.1);glaze(t,917*k,.026,.224);},
    lid(t,k){brush(t,1160*k,.086,.26,.021);clay(t+.064,k,.72);glaze(t+.079,1090*k,.016,.31);},
    clay, knock(t,k){clay(t,k,.78);},
    slide(t,k){brush(t,622*k,.061,.42,.076);brush(t+.063,1524*k,.042,.26,.048);},
    flip(t,k){brush(t,1670*k,.068,.19,.024);},
    whoosh(t,k){brush(t,770*k,.069,.485,.112);},
    rim(t,k){brush(t,2070*k,.049,.077);ring(t,936*k,.018,.126,'earthen');},
    crack(t,k){brush(t,1670*k,.085,.18);brush(t+.047,2500*k,.052,.121);ring(t,855*k,.016,.115,'earthen');},
    feed(t,k){
      brush(t,560*k,.113,.94,.16,.6);
      brush(t+.1,1400*k,.038,.71,.17);
      for(let i=0;i<4;i++)brush(t+.09+.56*Math.random(),1200+1400*Math.random(),.042,.031,.002,1.5);
    },
    ember(t,k){brush(t,1590*k,.026,.052,.003,1.5);brush(t+.048,1130*k,.014,.055,.002);},
    fired(t){glaze(t,784,.026,.64);},
    fire(t,k){sounds.feed(t,k);},
    seal(t,k){clay(t,k,.9);},
    coin(t,k){glaze(t,1174*k,.018,.15);glaze(t+.048,1320*k,.014,.21);},
    chime(t){glaze(t,784,.023,.39);},
    gold(t){reveal(t,1,true);},
    purple(t){glaze(t,660,.025,.31);},
    good(t){glaze(t,880,.023,.31);},
    spirit(t){reveal(t,1.12,true);},
    miss(t,k){brush(t,730,.085,.237,.02);ring(t,367*k,.02,.16,'wood');},
    // 短促的釉裂声与碰撞同帧，收紧尾音，破甲和击杀留出单独的听觉空间。
    place(t,k){clay(t,k,.63);glaze(t+.016,963*k,.015,.47);},
    hit(t,k,color){chip(t,k,color);},
    hitArts(t,k,color){chip(t,k,color,.94);brush(t+.006,760*k,.047,.19,.021,1.7,2100*k);},
    crit(t,k,color){
      chip(t,k,color,1.22);
      brush(t+.016,2190*k,.046,.155,.006,1.29,1310*k);
      glaze(t+.02,1470*k,.013,.236);glaze(t+.052,1093*k,.008,.17);
    },
    guard(t,k){brush(t,972*k,.058,.225,.02,1.2,430*k);ring(t,635*k,.007,.159,'earthen');},
    kill(t,k){brush(t,1430*k,.049,.33,.028,1.2,530*k);brush(t+.042,2380*k,.014,.15);glaze(t+.037,1050*k,.007,.38);},
    skill(t,k){brush(t,1180*k,.032,.23,.037);glaze(t,880,.012,.35);},
    heal(t,k){brush(t,1740*k,.021,.35,.056);glaze(t+.012,784*k,.014,.36);},
    break(t,k){
      brush(t,2340*k,.067,.115,.002);brush(t+.012,620*k,.084,.164,.009);
      [1380,1954,1530].forEach((f,i)=>glaze(t+[.004,.032,.085][i],k*f,.013/(1+i*.6),.24));
    },
    leak(t){brush(t,760,.07,.46,.08);ring(t,523,.043,.43,'wood');ring(t+.14,392,.037,.58,'wood');},
    stoke(t,k){brush(t,680*k,.11,.41,.065);glaze(t+.07,660,.025,.35);},
    ultimate(t,k){brush(t,840*k,.093,.59,.1);ring(t,440,.023,.68,'wood');glaze(t+.04,659,.022,.66);glaze(t+.11,880,.016,.68);}
  };
  const limits={click:.105,flip:.134,whoosh:.29,pick:.106,knock:.155,crack:.18,rim:.17,good:.19,feed:.63,lid:.17,
    tok:.11,chime:.38,place:.18,hit:.128,hitArts:.154,guard:.28,crit:.219,heal:.45,kill:.265,skill:.29,break:.29,leak:.46,ultimate:.52};
  const softGroup=new Set(['hit','hitArts','guard','heal','kill']);
  const featured=new Set(['place','crit','skill','leak','ultimate','break','gold','spirit']);
  let nextSoft=0;
  function sfx(name,delay=0,variant){
    if(!Object.hasOwn(sounds,name)||!BXY.Save?.data?.settings.sfx)return;
    const a=audio();if(!a)return;
    const t=a.currentTime+delay/1000;
    if(t<(recent.get(name)??-1)+(limits[name]||.074))return;
    if(softGroup.has(name)){
      if(t<nextSoft)return;
      nextSoft=t+.118;
    }else if(featured.has(name))nextSoft=Math.max(nextSoft,t+(name==='ultimate' ? .39:.155));
    recent.set(name,t);
    sounds[name](t,.95+Math.random()*.10,variant);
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
    if (busy || !screens[name]) return; busy = true;
    try {
      const x = from ? from.x : 800, y = from ? from.y : 450;
      const fast = !cur;
      if (!fast) {
        wipe.style.visibility = "visible";
        sfx("whoosh");
        await BXY.Motion.wipe(wipe,x,y,false);
        if (cur && screens[curName].leave) screens[curName].leave(cur);
        cur.remove();
      }
      const el = h("div", "screen s-" + name);
      stage.insertBefore(el, fx);
      cur = el; curName = name;
      await screens[name].enter(el, params);
      if(name==='home')BXY.Motion.home(el);
      $$(".scoop", el).forEach(s => edge(s));
      if (!fast) {
        await BXY.Motion.wipe(wipe,800,450,true);
        wipe.style.visibility = "hidden";
      }
    } finally {
      wipe.style.visibility="hidden";wipe.style.pointerEvents='none';busy = false;
    }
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
    const saves=BXY.Save, st=saves.data.settings;
    const describe=d=>d.porcelains.length+" 件器坯与瓷器 · 已烧 "+d.kiln.fired+" 窑 · 已守住 "+Object.values(d.levels).filter(r=>r.cleared).length+" 关";
    const prior=saves.previous();
    modal(`<h3>设置</h3>
      <div class="set-row"><span>音效</span><input type="range" min="0" max="100" value="${st.sfx}" data-k="sfx" aria-label="音效音量"></div>
      <div class="archive">
        <b>窑场存档</b>
        <p>${describe(saves.data)}</p>
        ${saves.trial ? '<p>试烧不存档，刷新可从首窑重来。</p>' : saves.memOnly ? '<p class="volatile">浏览器暂时无法保存，请导出进度。</p>' : ''}
        <div><button data-export>导出备份</button><button data-import>导入备份</button>${prior?'<button data-prev>换回上份</button>':''}</div>
        <input type="file" accept=".json,application/json" data-file hidden>
        <small>导入或重置前，自动保留当前进度。可换回最近一份。</small>
      </div>
      <div class="row"><button class="btn ghost" data-reset>重置存档</button><button class="btn" data-v="ok">好了</button></div>`, (m, close) => {
      $$("input[data-k]", m).forEach(i => i.addEventListener("input", () => {
        saves.mut(d => { d.settings[i.dataset.k] = i.type === "checkbox" ? i.checked : +i.value; });
        volume();
      }));
      if(saves.trial){
        $$('.archive div,.archive small,[data-reset]',m).forEach(x=>x.remove());
        return;
      }
      const file=$("[data-file]",m);
      $("[data-export]",m).onclick=()=>{
        const doc=saves.encode();
        try { saves.decode(doc); } catch { toast("当前存档含有无法识别的内容，备份仅供排查"); }
        const a=document.createElement("a");
        a.download="不熄窑_存档_"+new Date().toISOString().replace(/[:.]/g,"-")+".json";
        a.href=URL.createObjectURL(new Blob([doc],{type:"application/json"}));
        a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),30000);
      };
      async function switchTo(next,title,action){
        close(null);
        const msg="切换后为 "+describe(next)+"。<br>当前进度会保留为上份存档。";
        if(!await confirm(title,msg,action,"取消")) return;
        if(!saves.replace(next)){ toast("备份写入失败，当前进度未改变。请先导出存档。",3200); return; }
        await go("home"); toast(action+"完成");
      }
      $("[data-import]",m).onclick=()=>file.click();
      file.onchange=async ()=>{
        const src=file.files[0]; file.value="";
        if(!src) return;
        if(src.size>5*1024*1024){ toast("备份文件过大，未导入"); return; }
        let next;
        try { next=saves.decode(await src.text()); }
        catch { toast("无法识别此备份，当前进度未改变",2800); return; }
        if(m.isConnected) switchTo(next,"导入窑场存档","导入");
      };
      if(prior) $("[data-prev]",m).onclick=()=>switchTo(prior,"换回上份进度","换回");
      $("[data-reset]",m).onclick=()=>switchTo(saves.fresh(),"重置存档","重置");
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
  // 章节与关卡（2 大章 × 每章 3 关 = 6 关；另有夏、秋敬请期待章展示四季格局）
  const CHAPTERS = [
    { id: 1, no: "第一章", season: "冬", name: "陶阳里", en: "Chapter I · Winter · Taoyang Lane", foe: "寒潮", desc: "雪封古窑，初试阵势，守住岁末窑火。", art: "assets/battle/l1_kiln.webp", need: null },
    { id: 2, no: "第二章", season: "春", name: "中秀渡", en: "Chapter II · Spring · Zhongxiu Ferry", foe: "春潮", desc: "冬去春来，移窑昌江渡口，迎战春潮与春雨。", art: "assets/battle/l2_kiln.webp", need: "1-3" },
    { id: 3, no: "第三章", season: "夏", name: "南山坞", en: "Chapter III · Summer", foe: "暑瘴", soon: true },
    { id: 4, no: "第四章", season: "秋", name: "御窑厂", en: "Chapter IV · Autumn", foe: "秋霜", soon: true }
  ];
  const LEVELS = [
    { id: "1-1", chapter: 1, no: "1-1", name: "初寒", en: "Stage 1-1 · First Frost", season: "冬", foe: "寒潮", art: "assets/battle/l1_1_kiln.webp", bg: "assets/battle/l1_1_kiln.webp", need: null, desc: "香炉守转角，高台朝它打" },
    { id: "1-2", chapter: 1, no: "1-2", name: "凛风", en: "Stage 1-2 · Bitter Gale", season: "冬", foe: "寒潮", art: "assets/battle/l1_kiln.webp", bg: "assets/battle/l1_kiln.webp", need: "1-1", desc: "带狙击防飞鸦，重装拦碎冰" },
    { id: "1-3", chapter: 1, no: "1-3", name: "冰封", en: "Stage 1-3 · Deep Freeze", season: "冬", foe: "寒潮", art: "assets/battle/l1_kiln.webp", bg: "assets/battle/l1_kiln.webp", need: "1-2", desc: "带重装挡冻匣兵，术师破冰壳" },
    { id: "2-1", chapter: 2, no: "2-1", name: "惊蛰", en: "Stage 2-1 · Awakening", season: "春", foe: "春潮", art: "assets/battle/l2_kiln.webp", bg: "assets/battle/l2_kiln.webp", need: "1-3", desc: "带两件地面瓷器，在高台射程里接蛙" },
    { id: "2-2", chapter: 2, no: "2-2", name: "谷雨", en: "Stage 2-2 · Spring Rain", season: "春", foe: "春潮", art: "assets/battle/l2_kiln.webp", bg: "assets/battle/l2_kiln.webp", need: "2-1", desc: "带净瓶洗泥，狙击守柳堤" },
    { id: "2-3", chapter: 2, no: "2-3", name: "破土", en: "Stage 2-3 · Breaking Earth", season: "春", foe: "春潮", art: "assets/battle/l2_kiln.webp", bg: "assets/battle/l2_kiln.webp", need: "2-2", desc: "用重装压住冒笋点，带净瓶续航" },
    { id: "2-4", chapter: 2, no: "2-4", name: "夺火", en: "Stage 2-4 · Ember Thief", season: "春", foe: "春潮", art: "assets/battle/l2_kiln.webp", bg: "assets/battle/l2_kiln.webp", need: "2-3", desc: "重装挡石魔，留 25 薪火封火" }
  ];
  const level = id => LEVELS.find(l => l.id === id) || LEVELS[0];
  const chapter = ch => CHAPTERS.find(c => c.id === ch) || CHAPTERS[0];
  const chapterOf = id => chapter(level(id).chapter);
  const levelsInChapter = ch => LEVELS.filter(l => l.chapter === ch);
  const nextLevel = id => { const i = LEVELS.findIndex(l => l.id === id); return i >= 0 && i + 1 < LEVELS.length ? LEVELS[i + 1] : null; };
  const chapterOpen = ch => { const C = chapter(ch), lv = BXY.Save.data.levels; return !C.soon && (!C.need || !!(lv[C.need] && lv[C.need].cleared)); };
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
    if (!n) return "";
    const groundExits = new Set(ws.filter(w => !E[w.enemy].fly).map(w => w.exit)).size;
    const exits = groundExits || new Set(ws.map(w => w.exit)).size;
    const fly = ws.some(w => E[w.enemy].fly);
    const rain = (L.rain || []).length > 0;
    const elite = ws.some(w => E[w.enemy].kind === "elite") || sp.some(s => E[s.enemy].kind === "elite");
    if (E.shimo) return `共 ${n} 只 · 留 25 薪火封火`;
    const parts = [`${["", "一", "两", "三", "四"][exits] || exits}路${level(id).foe}`, `${n} 只`];
    if (fly) parts.push("飞行");
    if (rain) parts.push("春雨");
    if (elite) parts.push("精英");
    return parts.join(" · ");
  }

  // 站位按器型（11-30 新瓷器：灯笼尊是狙击但站路上）：用 porcelain_data.js 的 placeOf，没有就按职业。'ground' | 'high'
  const placeOf = kind => {
    const PD = BXY.PorcelainData, K = BXY.Porcelain.KINDS[kind];
    return PD && PD.placeOf && PD.kinds && PD.kinds[kind] ? PD.placeOf(kind) : ((K && K.place) || BXY.Porcelain.ROLES[K.role].place);
  };
  // 图鉴展示普通卡池和固定釉色的师傅赠器。
  const shownKinds = () => [...new Set([...BXY.Porcelain.poolKinds(),...Object.keys(BXY.Porcelain.GIFTS)])];


  BXY.UI = { $, $$, h, anim, wait, pt, stage, sfx, audio, hearth, ripple, burst, shake, tilt, edge, register, go, toast, modal, confirm,
    resBar, refreshRes, topLeft, say, masterHTML, levelLine, CHAPTERS, LEVELS, chapter, chapterOf, chapterOpen, levelsInChapter, nextLevel, level, levelTitle, levelOpen, levelReady, levelPlay, levelNow, placeOf, shownKinds, get scale() { return scale; }, get current() { return curName; }, reduced };
})();
