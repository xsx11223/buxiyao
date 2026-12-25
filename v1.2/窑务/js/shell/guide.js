// 首窑教学。器物概览与火印可详细查阅，装匣和移托均由玩家亲手完成。
(function () {
  const { $, h, anim, go, stage } = BXY.UI;
  const P = BXY.Porcelain;
  const T = (k, d) => (BXY.COPY && BXY.COPY[k]) || d;
  const ROLE_DO = {
    vanguard: T("role.vanguard", "地面部署，适合先行拦截，技能可恢复薪火。"),
    guard: T("role.guard", "地面部署，防御较高，可提供三个阻挡位。"),
    sniper: T("role.sniper", "高台狙击优先攻击空中目标，射程因器型而异。"),
    caster: T("role.caster", "高台部署，以法术攻击对付高防御敌人。"),
    medic: T("role.medic", "高台部署，优先治疗范围内生命比例最低的瓷器。"),
    // 11-30 新职业剑客（青花大盘）。不可枚举的 P.ROLES.jianke 照样取得到这一句
    jianke: T("role.jianke", "高台部署，攻击周围八格内的地面敌人，不受朝向限制。")
  };
  // 器型自己的职业说明（11-30 总控：灯笼尊是狙击但站路上，不能套狙击那句「站在高台」），文案键 kind.<器型>.role
  const KIND_DO = { denglongzun: T("kind.denglongzun.role", "地面狙击，可阻挡一名敌人。攻击前方扇形区域，优先拦截未受阻挡的地面敌人。") };
  const roleDo = kind => P.GIFTS[kind]?.use || KIND_DO[kind] || ROLE_DO[P.KINDS[kind].role];

  const rectOf = (el) => { const r = el.getBoundingClientRect(), s = stage.getBoundingClientRect(), sc = BXY.UI.scale; return { x: (r.left - s.left) / sc, y: (r.top - s.top) / sc, w: r.width / sc, h: r.height / sc }; };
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
          <dt>釉</dt><dd>${fired ? `<b>${P.GLAZES[glaze].name}</b>「${tt.name}」：${tt.desc}` : `入窑前可选青花、铜红、铜绿或影青。`}</dd></dl>
        ${fired ? "" : `<p class="pi-n">瓷坯经施釉烧制后方可上阵。</p>`}</div></div>
      <div class="row"><button class="btn ghost" data-v="0">关闭</button><button class="btn" data-v="codex">三维试招</button></div>`).then(v => {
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
    if (BXY.Save.data.flags.guidePick) return;
    BXY.Apprentice.open(el,'primer',{done(){
      BXY.Save.mut(d=>{d.flags.guidePick=true;});
      // 既有主烧和配釉不随教学切换，焦点落回实际主烧。
      const chosen=$('[data-focus][aria-pressed="true"]',el);
      chosen?.focus({preventScroll:true});
    }});
  }
  function firstKilnOut(el,result,done) {
    if (BXY.Save.data.flags.guideKilnOut) return done?.();
    const [front,back]=BXY.Firing.openingPair(result);
    const ready=front&&back&&front.glaze!==back.glaze;
    const button=$(ready?'[data-act=team]':'[data-act=again]',el);
    const speaker=$('.talk',el), words=$('.words',el);
    if (button && speaker && words) {
      speaker.hidden=false;
      words.textContent=ready?'地面拦敌，高台支援。两种釉色协力，可破来敌的釉甲。':'再备一窑，选用不同釉色的地面与高台瓷器，便于合击破甲。';
      button.classList.add('kr-suggest');
    }
    BXY.Save.mut(d=>{d.flags.guideKilnOut=true;});
    done?.();
  }
  function collectionFirst(el) {
    if(BXY.Save.data.flags.guideKu)return;
    const demo=$('[data-demo]',el);
    if(!demo)return;
    demo.dataset.tip='可预览普攻、技能与三级大招，试招无需消耗薪火。';
    demo.classList.add('kr-suggest');
    BXY.Save.mut(d=>{d.flags.guideKu=true;});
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

  // 示意图只解释火路，不改变窑托位置。首次教学中间留给玩家一次实际操作。
  function routeBook(page, lesson) {
    if($('.kr-lesson',stage))return;
    // 首步继续操作实盘；真正移动后，再照亮本窑火印，显示实际概率差。
    if(lesson&&!lesson.mark){
      lesson.done(false);
      const words=$('.words',page);
      if (words && !$('.kr-inline',words)) {
        const hint=h('span','kr-inline','窑火由左至右穿行，须为它留出通路。');
        hint.dataset.route='path';
        words.prepend(hint);
      }
      return;
    }
    $('.kr-inline',page)?.remove();
    const old=document.activeElement;
    const box=h('section','kr-lesson');
    box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');
    box.setAttribute('aria-label','师傅手记 · 留火路');
    page.inert=true;
    stage.insertBefore(box,$('#toast',stage));
    const life=new MutationObserver(()=>{
      if(!page.isConnected||!box.isConnected){
        life.disconnect();box.remove();if(page.isConnected)page.inert=false;
      }
    });
    life.observe(stage,{childList:true});
    function finish(skip){
      life.disconnect();
      if(!box.isConnected)return;
      box.remove();page.inert=false;
      if(old?.isConnected)old.focus({preventScroll:true});
      if(lesson)lesson.done(skip);
    }
    function draw(mark){
      const from=lesson?.from||'15%', to=lesson?.to||'30%';
      const pin=lesson&&mark, title=mark?'引火过印':'疏通火路';
      box.dataset.route=mark?'mark':'path';
      box.classList.toggle('kr-replay',!lesson);
      if(pin){
        box.style.setProperty('--x',lesson.x+'px');
        box.style.setProperty('--y',lesson.y+'px');
        box.classList.toggle('kr-right',lesson.x<800);
      }
      box.innerHTML=(pin?'<i class="kr-pin"></i>':'')+
        '<article><div class="kr-author"><img src="assets/ui/npc/zhou_shoucheng.webp" alt="">周守诚　·　把桩师傅</div>'+
        '<h2>'+title+'</h2><p>'+(mark?'<b>火印</b>标出窑中火力汇聚之处。火路经此通往窑尾，主烧窑变率提高 <b>15 个百分点</b>。':'窑火自左侧窑头进入，沿空隙流向右侧窑尾。顺箭头移动窑托，<b>贯通火路</b>即可点火。')+'</p>'+
        '<div class="kr-diagram" aria-hidden="true"><span>窑头</span><i></i>'+(mark?'<b><em>火</em></b>':'')+'<span>窑尾</span></div>'+
        (mark?'<div class="kr-example">'+(lesson?'本窑':'示例')+' · 主烧窑变率　'+from+'　→　<strong>'+to+'</strong></div><small>'+(lesson?'未经过火印，仍可正常烧制。':'普通烧制可绕过火印，改釉则须经过火印。')+'</small>':'')+
        '<div class="kr-actions">'+
        '<button class="btn sm" data-kr="next">'+(lesson?'继续疏通':(mark?'返回窑场':'认识火印'))+'</button></div></article>';
      $('[data-kr=next]',box).focus({preventScroll:true});
      box.onclick=e=>{
        const act=e.target.closest('button')?.dataset.kr;
        if(!act)return;
        if(act==='next'&&!lesson&&!mark)draw(true);
        else finish(act==='skip');
      };
    }
    box.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();e.preventDefault();finish(true);}};
    draw(lesson?.mark||false);
  }

  BXY.Guide = { routeBook, pieceInfo, afterFirstPull, kilnFirst, firstKilnOut, collectionFirst, ROLE_DO, roleDo };
})();
