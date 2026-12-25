// 编队：从烧成的瓷器里挑最多 8 件，顺序就是战斗托盘的顺序
(function () {
  const { $, $$, h, anim, pt, go, sfx, burst, resBar, topLeft, toast } = BXY.UI;
  const P = BXY.Porcelain;
  const MAX = 8;
  let replacement=null;
  let root = null, team = [], roleF = "all", lvId = "1-1", highlight, mode, closeMap, returnTrip;
  const rulesFor = (id, variant) => BXY.Ordeal?.level(id, variant) || BXY.LevelData?.[id] || {};

  // 按当前关卡数据动态分析敌人特性，供侧栏精准告警
  function levelNeeds(id, variant) {
    const LD = rulesFor(id, variant);
    const E = LD.enemies || {};
    const active = new Set();
    const lanes = new Set();
    let flyCount = 0, flock = false;
    (LD.waves || []).forEach(w => {
      const {enemy, exit, count = 1, gap = 0} = Array.isArray(w)
        ? {enemy:w[3], exit:w[2], count:w[4], gap:w[5]} : w;
      if (!E[enemy] || E[enemy].pending || count <= 0) return;
      active.add(enemy);
      if (!E[enemy].fly) lanes.add(exit);
      else {
        flyCount += count;
        if (count >= 3 && gap <= 1) flock = true;
      }
    });
    (LD.sprouts || []).forEach(s => {
      if (E[s.enemy] && !E[s.enemy].pending) active.add(s.enemy);
    });
    const foes = [...active].map(k => E[k]);
    const flyFoe = foes.find(e => e.fly);
    const jump = foes.some(e => e.jump);
    const crossfire = !!flyFoe && jump && lanes.size >= 3;
    const highDef = foes.some(e => (e.def || 0) >= 300);
    const fire0 = LD.fire0 ?? 10;
    // 密集飞群多留一个狙击替补。混合关要给第二件术师、踩笋地面位留地方。
    const snipers = flyFoe ? (highDef || LD.sprouts?.length || (flyCount < 6 && !flock) ? 2 : 3)
      : highDef ? 1 : 2;
    return {
      jump, crossfire, flyCount, snipers, fire0,
      ground: LD.sprouts?.length ? 4 : Math.min(3, Math.max(1, lanes.size)),
      fly: !!flyFoe,
      flyName: flyFoe ? flyFoe.name : "会飞的敌人",
      highDef,
      rangedOrElite: foes.some(e => e.attack === "ranged" || e.kind === "elite"),
      damp: foes.some(e => !!e.damp),
      tightFire: fire0 <= 10
    };
  }

  // 和战斗普攻选敌保持一致。地面狙击、青花大盘和医疗都不能算防空。
  function capability(kind) {
    const role = P.KINDS[kind].role;
    const ground = BXY.UI.placeOf(kind) === "ground";
    const attack = BXY.PorcelainData?.attackOf?.(kind);
    const air = !ground && role !== "medic" && !attack?.groundOnly && role !== "jianke";
    const priority = air && (attack?.prefer ? attack.prefer[0] === "fly" : role === "sniper");
    return { role, ground, air, priority };
  }

  // 先分配职责，再在同类中择优，避免用重装血量和狙击的输出直接比较。
  function recommend(all, id, focusId, variant) {
    const n = levelNeeds(id, variant), roles = Object.keys(P.ROLES);
    const pool = all.filter(p => p.level > 0).map(p => {
      const s = P.stats(p), cap = capability(p.kind);
      const power = cap.ground ? s.hp + s.def * 2 + s.atk : s.atk / s.interval;
      return { p, ...cap, power, cost: s.cost };
    }).sort((a,b) => Number(b.p.id === focusId) - Number(a.p.id === focusId) || b.power - a.power || a.cost - b.cost);
    const picked = [];
    function take(test) {
      const i = pool.findIndex(test);
      if (i < 0 || picked.length >= MAX) return false;
      picked.push(pool.splice(i, 1)[0]);
      return true;
    }
    const guard = x => x.role === "guard", caster = x => x.role === "caster";
    const sniper = x => x.priority, ground = x => x.ground;
    const affordable = x => x.ground && x.cost <= n.fire0;
    take(x => affordable(x) && x.role === "vanguard") || take(affordable)
      || take(x => x.role === "vanguard");
    take(guard);
    take(sniper);
    take(caster);
    take(x => x.role === "medic");
    // 三件地面含一件开局位，冒笋关再留一个机动位。
    while (picked.filter(ground).length < Math.max(3, n.ground)) {
      if (!take(guard) && !take(ground)) break;
    }
    while (picked.filter(sniper).length < n.snipers) {
      if (!take(sniper)) break;
    }
    // 缺狙击时先拿能补防的术师，再考虑只打地面的高台或额外前排。
    while (picked.length < MAX && pool.length) {
      take(caster) || take(x => x.air) || take(x => !x.ground && x.role !== "medic")
        || take(ground) || take(() => true);
    }
    return picked.sort((a,b) => roles.indexOf(a.role) - roles.indexOf(b.role)).map(x => x.p.id);
  }
  // 只统计普攻，术师能补防但不会为了拦鸟放弃临近窑门的地面目标。
  function airReport(ps, stock, needs) {
    const units = ps.map(p => capability(p.kind));
    const air = units.filter(x => x.air).length;
    const priority = units.filter(x => x.priority).length;
    const available = stock.filter(p => p.level > 0 && capability(p.kind).priority).length;
    let warning = "";
    if (needs.fly && priority < 2) {
      if (available > priority) warning = available >= 2 ? "建议换上两件高台狙击。" : "建议换上库中的高台狙击。";
      else if (air > priority) warning = "高台狙击不足，可由术师协防。";
      else warning = "对空不足，可烧梅瓶或天球瓶。";
    }
    return { air, priority, warning };
  }
  function readiness(ps, stock, id, variant, teaching = false) {
    if (!ps.length) return [];
    const n = levelNeeds(id, variant), rules = rulesFor(id, variant);
    const defense = airReport(ps, stock, n);
    const ground = ps.filter(p => capability(p.kind).ground);
    const armed = new Set(ps.filter(p => p.role !== 'medic').map(p=>p.glaze)).size;
    const checks = [];
    if (n.fly) checks.push({name:"防空", hint:defense.warning});
    let front = "";
    if (!ground.length) front = "缺少地面瓷器，无法阻挡敌人。";
    // 首战指引会补足两次部署所需的薪火，只有常规开局需要核对费用。
    else if (!teaching && !ground.some(p => P.stats(p).cost <= n.fire0)) front = "初始薪火不足，建议编入香炉。";
    else if (n.jump && ground.length < n.ground) front = rules.sprouts?.length ?
      "冒笋前占据笋点，留守 " + rules.sprouts[0].hold + " 秒。" : "泥蛙可跃过前排，建议增设后防。";
    checks.push({name:"阻挡", hint:front});
    if (rules.coat) {
      const colors = rules.coat.thick ? 3 : 2;
      checks.push({name:"异釉", hint:armed >= colors ? "" : colors === 3 ?
        "三色合击或添柴可破重釉甲。" : "两色合击或添柴可破普通釉甲。"});
    }
    if (n.highDef) checks.push({name:"法术", hint:ps.some(p=>p.role==="caster") ? "" : "建议以术师应对高防御敌人。"});
    if (n.rangedOrElite) checks.push({name:"医疗", hint:ps.some(p=>p.role==="medic") ? "" :
      n.damp ? "建议编入净瓶，解除受潮。" : "强敌来袭，建议编入医疗瓷器。"});
    return checks;
  }
  BXY.Formation = { recommend, levelNeeds, capability, airReport, readiness };

  const learning=()=>lvId==='1-1'&&!BXY.Save.data.flags.battleGuide11&&!BXY.Save.data.levels['1-1']?.cleared;
  function starterProblem(ps) {
    if(!learning())return '';
    const [a,b]=BXY.Firing.openingPair(ps),all=BXY.Save.data.porcelains.filter(p=>p.level>0);
    const [front,back]=BXY.Firing.openingPair(all);
    if(!a&&front)return '缺少地面阻挡，建议编入'+P.displayName(front)+'。';
    if(!b&&back)return '缺少高台火力，建议编入'+P.displayName(back)+'。';
    if(a&&b&&a.glaze===b.glaze&&front&&back&&front.glaze!==back.glaze)return '釉色相同，建议使用一键编队。';
    return '';
  }
  function advised(d,focusId){
    const ids=recommend(d.porcelains,lvId,focusId,mode);
    if(!learning())return ids;
    const pool=d.porcelains.filter(p=>p.level>0).sort((a,b)=>Number(b.role==='sniper')-Number(a.role==='sniper')||b.star-a.star);
    const pair=BXY.Firing.openingPair(pool).filter(Boolean).map(x=>x.id);
    return [...new Set([...pair,...ids])].slice(0,MAX);
  }

  function enter(el, params = {}) {
    root = el;
    const d = BXY.Save.data;
    // 图鉴通过通用返回键回到编队，不携带关卡与模式。只续接当前存档的这次往返。
    if (returnTrip?.save === d && !Object.keys(params).length) params = returnTrip.params;
    returnTrip = null;
    lvId = [params.levelId, d.lastLevel].find(id => id && BXY.UI.levelPlay(id)) || "1-1";
    const L = BXY.UI.level(lvId);
    mode = params.mode === "ordeal" && BXY.Ordeal?.unlocked(d, lvId) ? "ordeal" : undefined;
    const rule = mode && BXY.Ordeal.rule(lvId);
    const backTo = params.from || "home";
    const fallBg = L.chapter === 1 ? "assets/battle/l1_bg.webp" : "assets/battle/l2_bg.webp";
    team = d.team.filter(id => d.porcelains.some(p => p.id === id && p.level > 0)).slice(0, MAX);
    roleF = "all";replacement=null;
    if (!params.bring && (params.focusId || learning()) && !team.length) team = advised(d,params.focusId);
    if(params.addId && d.porcelains.some(p=>p.id===params.addId && p.level>0)){
      if(!team.includes(params.addId) && team.length<MAX)team.push(params.addId);
      if(team.includes(params.addId))BXY.Save.mut(dd=>{dd.team=team.slice();});
      else if(params.bring)replacement=params.addId;
      else toast("编队已满，请移出一件瓷器后再编入高亮瓷器。");
    }
    const fired = d.porcelains.some(p=>p.level>0), rules=rulesFor(lvId,mode);
    el.classList.toggle('tm-no-stock',!fired);
    const max=rules.deployMax||8;
    el.innerHTML = `<div class="tm-scenery" style="background-image:url('${L.bg}'),url('${fallBg}')"></div>
      ${topLeft("编队", "Formation", backTo)}${resBar()}
      <div class="tmtabs" role="group" aria-label="按职业筛选"></div>
      <div class="tm-scroll" hidden>
        <button class="tm-action" aria-label="上一行" data-scroll="-1"><svg class="icon"><use href="#i-back"/></svg></button>
        <button class="tm-action" aria-label="下一行" data-scroll="1"><svg class="icon"><use href="#i-back"/></svg></button>
      </div>
      <div class="tmlist" role="group" aria-label="可选瓷器"></div>
      <aside class="tm-destination">
        <h3>${L.no}　${L.name}${rule?`<strong class="tm-ordeal">峻考 · ${rule.name}</strong>`:''}</h3>
        <p>${rule?.desc || BXY.UI.levelLine(lvId,mode)}</p>
        <button class="tm-action tm-map" data-plan data-hit aria-haspopup="dialog">
          <span class="tm-land" style="background-image:url('${L.bg}'),url('${fallBg}')"></span>
          <span><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M3 7l9-4 8 4 9-4v22l-9 4-8-4-9 4zM12 3v22M20 7v22"/><path d="M6 19l5-6 9 4 5-6" stroke-dasharray="3 2"/></svg>布防图<svg class="icon" aria-hidden="true"><use href="#i-go"/></svg></span>
        </button>
        <div class="tm-readiness" role="status"></div>
      </aside>
      <div class="tm-lineup">
        <b aria-live="polite"></b><span class="tm-capacity">部署上限 ${max} 件</span>
        <button class="tm-action" data-auto data-hit data-quiet${fired?'':' disabled'}>
          <svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 7h4c6 0 9 14 15 14h5m-5-5 5 5-5 5M2 21h4c3 0 4-3 6-5M16 11c2-2 3-4 6-4h4m-5-5 5 5-5 5"/></svg>一键编队
        </button>
      </div>
      <div class="tmslots" role="group" aria-label="出阵顺序"></div>
      <button class="btn" data-go${fired?'':' disabled'}>出战<svg class="icon" aria-hidden="true"><use href="#i-go"/></svg></button>`;
    if (backTo === "stages") $("[data-back]", el).addEventListener("click", e => {
      e.stopPropagation();
      go("stages", { chapter: L.chapter, mode, levelId:lvId }, pt(e));
    });
    $("[data-codex]",el).addEventListener("click", () => {
      returnTrip = {save:d, params:{levelId:lvId, mode, from:backTo, focusId:params.focusId}};
    });
    $("[data-auto]", el).addEventListener("click", () => auto(params.focusId));
    $("[data-plan]",el).onclick=()=>{
      if(!BXY.TacticalMap || !BXY.BattleSim || !BXY.MapData?.[lvId]) {
        toast("布防图未能载入，请重新打开游戏。");
        return;
      }
      const current = roster();
      closeMap = BXY.TacticalMap.open(el, {
        id:lvId, mode, roster:current, checks:readiness(current,d.porcelains,lvId,mode,learning())
      });
    };
    $("[data-go]",el).onclick=e=>{
      if (!team.length) { toast("请至少编入一件瓷器。"); BXY.UI.shake($(".tmslots", el), 6); return; }
      const problem=starterProblem(roster());
      if(problem){toast(problem);return;}
      BXY.Save.mut(dd => { dd.team = team.slice(); dd.lastLevel = lvId; });
      go("battle", { levelId: lvId, mode }, pt(e));
    };
    highlight=params.addId;
    bindShelf(el);
    list(); slots();
  }

  const roster = ()=>team.map(id=>BXY.Save.data.porcelains.find(p=>p.id===id)).filter(Boolean);
  function tabs(fired) {
    const box=$('.tmtabs',root);
    const number=k=>k==='all'?fired.length:fired.filter(p=>P.KINDS[p.kind].role===k).length;
    const roles=[['all','全部'],...P.roleEntries(BXY.Save.data).map(([k,r])=>[k,r.name])];
    box.innerHTML=roles.map(([k,name])=>{
      const n=number(k);
      return `<button data-r="${k}" aria-pressed="${roleF===k}"${n?'':' disabled'}>${name}<small>${n}</small></button>`;
    }).join('');
    const buttons=$$('button',box);
    buttons.forEach(btn=>btn.onclick=()=>{
      if(roleF===btn.dataset.r)return;
      roleF=btn.dataset.r;
      buttons.forEach(b=>b.setAttribute('aria-pressed',String(roleF===b.dataset.r)));
      sfx('flip');
      list(false);
    });
  }

  // 陈列与出阵队列使用同一器型图，详细信息由图鉴和布防图提供。
  function makePiece(p, position=0) {
    const k=P.KINDS[p.kind], role=P.ROLES[k.role].name;
    const name=P.displayName(p), grade=P.GRADES[p.grade];
    const kind=capability(p.kind);
    const roleName=kind.ground && k.role==='sniper'?'地面狙击':role;
    const cost=P.stats(p).cost;
    const note=`${name}，${k.star} 星${grade?.name||''}，${p.level} 级，${roleName}，${cost} 薪火`;
    const c=h('button',position?'tm-order':'tm-piece');
    c.dataset.uid=p.id;
    c.title=position?`移出第 ${position} 位 · ${note}`:note;
    c.setAttribute('aria-label',c.title);
    const img=h('img','tm-vessel');
    img.alt='';img.draggable=false;
    img.addEventListener('error',()=>{img.src=`assets/ui/porcelain/pi_${p.kind}.webp`;},{once:true});
    img.src=P.portrait(p);
    c.append(img);
    if(position&&replacement){c.setAttribute('aria-label','用新瓷替换'+name);c.classList.add('swapSource')}
    if(position){
      c.insertAdjacentHTML('beforeend',`<span class="tm-place">${position}</span>
        <span class="tm-cost"><svg class="icon" aria-hidden="true"><use href="#i-flame"/></svg>${cost}</span>`);
    }else{
      const rare=p.grade==='yaobian'||p.grade==='jingpin';
      const seal=BXY.Craft.rank(p)===5?'传':rare?grade.short:'';
      c.classList.toggle('tm-highlight',p.id===highlight);
      c.insertAdjacentHTML('beforeend',`<span class="tm-star">${k.star}★</span>
        ${seal?`<i class="dp-stamp ${p.grade==='jingpin'?'tm-fine':''}">${seal}</i>`:''}
        <b>${name}</b><span class="tm-meta">${roleName} · ${p.level} 级</span>`);
    }
    c.onclick=e=>{
      const r=c.getBoundingClientRect();
      const at=e.detail?pt(e):pt({clientX:r.left+r.width/2,clientY:r.top+r.height/2});
      toggle(p.id,c,at,!e.detail);
    };
    return c;
  }

  function markSelection() {
    for(const c of $$('.tmlist [data-uid]',root)){
      const i=team.indexOf(c.dataset.uid);
      c.setAttribute('aria-pressed',String(i>=0));
      const badge=$('.badge',c);
      if(i<0)badge?.remove();
      else (badge || c.appendChild(h('span','badge'))).textContent=`第 ${i+1} 位`;
    }
  }
  // 列表可触摸滚动。库存较多时提供逐行翻看，焦点与已编入的次序不受筛选影响。
  function bindShelf(el) {
    const box=$('.tmlist',el), prev=$('[data-scroll="-1"]',el), next=$('[data-scroll="1"]',el);
    const arrows=$('.tm-scroll',el);
    box.onscroll=()=>{
      prev.disabled=box.scrollTop<=1;
      next.disabled=box.scrollHeight-box.clientHeight-box.scrollTop<=1;
      arrows.hidden=box.scrollHeight<=box.clientHeight+1;
    };
    for(const btn of [prev,next])btn.onclick=()=>{
      const items=box.children;
      if(items.length<=12)return;
      const height=items[6].offsetTop-items[0].offsetTop;
      const row=Math.round(box.scrollTop/height)+Number(btn.dataset.scroll);
      box.scrollTo({top:height*row,behavior:BXY.UI.reduced?'instant':'smooth'});
    };
    box.onkeydown=e=>{
      if(!e.target.dataset.uid)return;
      const step={ArrowLeft:-1,ArrowRight:1,ArrowDown:6,ArrowUp:-6}[e.key];
      if(!step)return;
      e.preventDefault();
      const current=Array.prototype.indexOf.call(box.children,e.target);
      const next=box.children[current+step];
      if(!next)return;
      next.focus({preventScroll:true});
      next.scrollIntoView({block:'nearest'});
    };
  }
  function list(initial=true) {
    const d=BXY.Save.data, box=$('.tmlist',root);
    const fired=d.porcelains.filter(p=>p.level>0);
    if(initial)tabs(fired);
    const all=fired.filter(p=>roleF==='all'||P.KINDS[p.kind].role===roleF)
      .sort((a,b)=>b.star-a.star || b.level-a.level);
    box.replaceChildren();
    box.scrollTop=0;
    box.classList.toggle('tm-single',all.length>0&&all.length<=6);
    if(!fired.length){
      const ready=d.porcelains.some(p=>p.level===0);
      box.innerHTML=`<div class="tm-none">暂无烧成的瓷器<button class="btn" data-k>${ready?'去烧窑':'去挑坯'}</button></div>`;
      $('[data-k]',box).onclick=e=>go(ready?'kiln':'gacha',{},pt(e));
      return;
    }
    const frag=document.createDocumentFragment();
    all.forEach((p,i)=>{
      const c=makePiece(p);
      if(i>=12)c.querySelector('img').loading='lazy';
      frag.append(c);
    });
    box.append(frag);
    markSelection();
    $('.tm-highlight',box)?.scrollIntoView({block:'nearest'});
    box.onscroll();
    if(!BXY.UI.reduced)Array.from(box.children).slice(0,12).forEach((c,i)=>{
      anim(c,[{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'none'}],{duration:220,delay:i*14,fill:'backwards'});
    });
  }

  function slots() {
    const d=BXY.Save.data, box=$('.tmslots',root), ps=roster();
    box.replaceChildren();
    for(let i=0;i<MAX;i++){
      const p=ps[i];
      const slot=h('div','tslot'+(p?' full':''),p?'':`<span class="tm-empty">${i+1}</span>`);
      if(p)slot.append(makePiece(p,i+1));
      box.append(slot);
    }
    $('.tm-lineup b',root).textContent=`出阵　${ps.length} / ${MAX}`;
    const ground=ps.filter(p=>capability(p.kind).ground).length;
    const n=levelNeeds(lvId,mode), air=airReport(ps,d.porcelains,n);
    const issue=starterProblem(ps);
    const warn=issue || readiness(ps,d.porcelains,lvId,mode,learning()).find(c=>c.hint)?.hint;
    const stats=[['地面',ground],['高台',ps.length-ground]];
    if(n.fly)stats.push(['对空',air.air],['优先对空',air.priority]);
    const summary=$('.tm-readiness',root);
    const stock=d.porcelains.some(p=>p.level>0);
    if(replacement){
      const pot=d.porcelains.find(p=>p.id===replacement)
      summary.innerHTML=`<p class="tm-alert">编入${P.displayName(pot)}<br>点下方要替换的队员</p><button data-cancel-swap>保留原阵容</button>`
      summary.querySelector('button').onclick=()=>{replacement=null;slots()}
      return
    }
    const hint=!ps.length&&stock?'选择瓷器，或使用一键编队。':warn;
    summary.innerHTML=`<div>${stats.map(([name,num])=>`<span>${name}<b>${num}</b></span>`).join('')}</div>
      ${hint?`<p class="${warn?'tm-alert':''}">${hint}</p>`:''}`;
    $('[data-auto]',root).classList.toggle('tm-suggest',!!issue||!ps.length);
  }
  function toggle(id, card, p, keyboard) {
    const k = team.indexOf(id);
    if (replacement){
      if(k<0){toast("请点下方要替换的瓷器，或保留原阵容。");return}
      team[k]=replacement;replacement=null;sfx("tok");
    }
    else if (k >= 0) { team.splice(k, 1); sfx("flip"); }
    else {
      if (team.length >= MAX) { toast("编队上限为 8 件。"); BXY.UI.shake(card, 5); return; }
      team.push(id); sfx("tok");
      if (!BXY.UI.reduced) {
        burst(p.x, p.y, { count: 10, dist: 40 });
        const ghost = card.cloneNode(true); ghost.classList.add("flyer");
        ghost.inert = true; ghost.setAttribute("aria-hidden", "true");
        const r = card.getBoundingClientRect(), st = BXY.UI.stage.getBoundingClientRect(), sc = BXY.UI.scale;
        ghost.style.left = (r.left - st.left) / sc + "px"; ghost.style.top = (r.top - st.top) / sc + "px";
        root.append(ghost);
        const target=$$(".tslot",root)[team.length-1];
        BXY.Motion.fly(root,ghost,BXY.Motion.coords(card),BXY.Motion.coords(target));
      }
    }
    BXY.Save.mut(d => { d.team = team.slice(); });
    markSelection();
    slots();
    if (keyboard && !root.inert) {
      const next = $$('.tmlist [data-uid]',root).find(el=>el.dataset.uid===id) || $('[data-auto]',root);
      next.focus({preventScroll:true});
      next.scrollIntoView({block:'nearest'});
    }
  }
  // 自动推荐只在主动点击时生效，手动调整与存档顺序不受影响。
  function auto(focusId) {
    replacement=null;
    const d = BXY.Save.data;
    team = advised(d,focusId);
    BXY.Save.mut(dd => { dd.team = team.slice(); });
    sfx("chime"); markSelection(); slots();
    if (BXY.UI.reduced) return;
    $$(".tslot .tm-order", root).forEach((c, i) => anim(c, [{ transform: "translateY(30px) scale(.8)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 420, delay: i * 50, easing: "cubic-bezier(.34,1.56,.64,1)", fill: "backwards" }));
  }
  BXY.UI.register("team", { enter, leave() {
    closeMap?.();
    closeMap = root = null;
  } });
})();
