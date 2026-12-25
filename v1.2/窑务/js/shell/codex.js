// 图鉴各页只读当前存档和关卡配置。切换试招、查阅峻考不写入玩家进度。
(function () {
  const { $, $$, anim, sfx, resBar, topLeft, tilt } = BXY.UI;
  const P = BXY.Porcelain;
  const PD = () => BXY.PorcelainData;
  let root = null, st = null, demo = null, waiting = null;
  function stopDemo() {
    waiting?.abort();waiting=null;
    demo?.destroy();demo=null;
  }
  // 三维展台与当前图鉴处在同一屏。暂时隔离底层按钮，退出后恢复到原来的开关。
  function focusShowcase(){
    const layer=$(':scope > .yaoLab',root);
    if(!layer)return ()=>{};
    const behind=[...root.children].filter(x=>x!==layer&&!x.inert);
    behind.forEach(x=>x.inert=true);
    layer.setAttribute('role','dialog');
    layer.setAttribute('aria-modal','true');
    layer.setAttribute('aria-label',layer.classList.contains('cb')?'三维图录':'放大试招');
    const back=$('[data-lab=exit],[data-cmd=back]',layer);
    back.setAttribute('aria-label','返回图鉴');
    back.innerHTML='<svg class="icon" aria-hidden="true"><use href="#i-back"/></svg>';
    back.focus({preventScroll:true});
    const replay=$('[data-lab=play]',layer);
    if(replay)replay.textContent='重新演示';
    for(const b of $$('.labSkills button[data-kind]',layer)){
      const kind=b.dataset.kind,K=P.KINDS[kind];
      b.setAttribute('aria-label',K.name+'，'+P.ROLES[K.role].name);
      $('img',b).src=P.portrait({kind,level:1,glaze:P.GIFTS[kind]?.glaze||P.defaultGlaze(kind)});
    }
    return ()=>behind.forEach(x=>x.inert=false);
  }
  const ROLE_ORDER = ["vanguard", "guard", "sniper", "caster", "jianke", "medic"];   // 11-30 加剑客（青花大盘）
  const T = (key, fallback) => BXY.COPY[key] ?? fallback;
  const ROLE_DESC=BXY.Guide.ROLE_DO, roleDesc=BXY.Guide.roleDo;
  const fmtNum = v => typeof v === "number" ? String(Number.isInteger(v) ? v : +v.toFixed(2)) : v;
  function foeVal(p, k, L) {
    const dig = (o, path) => path.reduce((x, s) => x == null ? x : x[s], o), ps = p.split(".");
    const enemy=L.enemies[k];
    if (p === 'triggerList') return enemy.drain.triggers.map(n=>Math.round(n*100)+'%').join('、');
    if (p === 'targetList') return enemy.drain.targets.join('、');
    if (p === 'shellPercent') return Math.round(enemy.shell.breakAt*100);
    if (p === "wave.count") { const ws = (L.waves || []).filter(w => w.enemy === k); return ws.length ? Math.max(...ws.map(w => w.count)) : null; }
    if (ps[0] === "role") return dig(PD() && PD().roles, ps.slice(1));
    return dig(L.enemies[k], ps);
  }
  const fillFoe = (s, k, L) => typeof s !== "string" || !L ? s : s.replace(/\{([\w.]+)\}/g, (m, p) => { const v = foeVal(p, k, L); return v == null ? m : fmtNum(v); });
  function foeCopy(k,L) {
    const fill=s=>fillFoe(s,k,L);
    const tag=T('foe.'+k+'.tag',''), traits=T('foe.'+k+'.traits',[]).map(fill);
    const e=L.enemies[k];
    let how=fill(T('foe.'+k+'.how',''));
    if(e.rainSpeedMul && L.rain?.length)
      traits.push('春雨中移速降至平时的 '+Math.round(e.rainSpeedMul*100)+'%。');
    if(e.jump?.times>1) how='每次越过防线后仍可再次起跳。让高台沿路追击，以影青减慢行进速度。';
    const sprouts=L.sprouts?.filter(s=>s.enemy===k);
    if (sprouts?.length) {
      const waves=sprouts.map(s=>s.wave).join('、');
      traits.push('第 '+waves+' 波有冒笋预警。笋点持续驻守 '+sprouts[0].hold+' 秒可将其压制。');
    }
    if(L.coat?.types.includes(k)) {
      const waves=L.waves.filter(w=>w.enemy===k && w.wave>=L.coat.from).map(w=>w.wave);
      const light=waves.filter(w=>!(w>=L.coat.thick));
      const thick=waves.filter(w=>w>=L.coat.thick);
      const line=(a,n)=>a.length?'第 '+[...new Set(a)].join('、')+' 波'+n:'';
      if (waves.length) traits.push([line(light,'需双釉破甲'),line(thick,'需三釉破甲')].filter(Boolean).join('，')+'。');
    }
    return {tag, traits, how};
  }
  const FOE_IMG = { dongxiabing: { po: "dongxiabing_po", arrow: "破壳" }, suibingtuan: { kids: "suibing", arrow: "分裂为 {split.count} 只" }, niwa: { po: "niwa_dry", arrow: "跃过防线" },
    linpi: { po: "linpi_ni", arrow: "投掷泥浆" }, sunjiang: { a: "sunjiang_0", po: "sunjiang_2", arrow: "长到 {grow.max} 节" } };
  // 图鉴只列入正式关卡中登场的敌人，不收录试阵或开发用的临时敌人。
  const FOE_ART = new Set(["shimo", "youshuang", "feihuiya", "dongxiabing", "suibingtuan", "suibing", "shuangling", "niwa", "xu_e", "linpi", "sunjiang"]);

  function enter(el, params) {
    root = el;
    st = Object.assign({ tab: "porcelain", kind: null, glaze: null, level: 1, mode: "atk", foe: null, from: "home" }, params || {});
    const owned = new Set(BXY.Save.data.porcelains.filter(p => p.level > 0).map(p => p.kind));
    // 普通瓷坯与师傅赠器一并列出。
    const kinds = BXY.UI.shownKinds().slice().sort((a, b) => ROLE_ORDER.indexOf(P.KINDS[a].role) - ROLE_ORDER.indexOf(P.KINDS[b].role) || P.KINDS[a].star - P.KINDS[b].star);
    if (!st.kind || !P.KINDS[st.kind]) st.kind = kinds[0];
    if (!P.GLAZES[st.glaze]) st.glaze=P.defaultGlaze(st.kind);
    if(st.mode==="ult")st.level=3;
    el.innerHTML = `<div class="cxshade" aria-hidden="true"></div>
      ${topLeft("器谱", "", st.from)}${resBar()}
      <div class="cxtabs">${[["porcelain", "器物"], ["foe", "敌情图录"], ["terms", "守窑手册"]].map(([k, n]) => `<button class="${k === st.tab ? "on" : ""}" data-tab="${k}" aria-pressed="${k===st.tab}">${n}</button>`).join("")}</div>
      <div class="cxbody"></div>`;
    BXY.Courtyard.travelBook(el, st);
    const tabs=$$('.cxtabs [data-tab]',el);
    for(const b of tabs)b.onclick=()=>{
      if(st.tab===b.dataset.tab)return;
      st.tab=b.dataset.tab;
      for(const x of tabs){
        x.classList.toggle('on',x===b);
        x.setAttribute('aria-pressed',String(x===b));
      }
      sfx('flip');render(kinds,owned);
    };
    render(kinds, owned);
  }
  function render(kinds, owned) {
    stopDemo();
    const body = $(".cxbody", root);
    if (st.tab === "porcelain") porcelainTab(body, kinds, owned);
    else if (st.tab === "foe") foeTab(body);
    else termsTab(body);
    const list=$('.cxlist',body);
    if(list){
      // 列表边缘渐隐，保留可滚动提示。首尾已完整时保持字形清晰。
      const edge=()=>{
        list.classList.toggle('cx-above',list.scrollTop>1);
        list.classList.toggle('cx-below',list.scrollTop<list.scrollHeight-list.clientHeight-1);
      };
      list.addEventListener('scroll',edge,{passive:true});edge();
    }
    anim(body, [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 360, easing: "cubic-bezier(.2,.8,.25,1)" });
  }

  // ---------------- 瓷器 ----------------
  function porcelainTab(body, kinds, owned) {
    body.innerHTML = `<nav class="cxlist" aria-label="器型">${kinds.map(k => {
      const K=P.KINDS[k], glaze=P.GIFTS[k]?.glaze||P.defaultGlaze(k);
      return `<button class="cxk r${K.star}" data-k="${k}" data-owned="${owned.has(k)}" aria-label="${K.name}，${K.star} 星，${P.ROLES[K.role].name}，${owned.has(k)?'已收录':'未收录'}">
        <img src="${P.portrait({kind:k,glaze,level:1})}" alt="">
        <span><b>${K.name}</b><i aria-label="${K.star} 星">${"★".repeat(K.star)}</i>
          <small>${P.ROLES[K.role].name}</small></span></button>`;
    }).join("")}</nav>
      <div class="cxdetail cxctl"></div>`;
    const kindsList=$$('.cxk',body);
    function select(){
      for(const b of kindsList){
        const on=b.dataset.k===st.kind;
        b.classList.toggle('on',on);
        b.setAttribute('aria-pressed',String(on));
        if(on)b.scrollIntoView({block:'nearest'});
      }
    }
    for(const b of kindsList)b.onclick=()=>{
      if(st.kind===b.dataset.k)return;
      st.kind=b.dataset.k;
      st.glaze=P.defaultGlaze(st.kind);
      select();sfx('tok');detail(true);
    };
    select();
    detail();
  }
  function placementTip(kind,role,place) {
    return kind==='guaner'?'部署在重装身后，让直线射程覆盖拦截处。':
      kind==='zhihu'?'部署在路口，放缓地面敌人的脚步，再由重装拦截。':
      role==='medic'?'宜覆盖前排。治疗可解除受潮，无法参与合击破甲。':
      place==='ground'?'扼守路口，引敌进入另一种釉色的高台火力范围。':
      role==='jianke'?'适合转角高台，协助清除地面敌人，空中目标交由狙击。':
      role==='sniper'?'面向来敌，让射程同时覆盖飞行路线与地面拦截处。':
      '面向重装拦截处，优先以法术突破高防御。';
  }
  function detail(swap) {
    waiting?.abort();waiting=null;
    const box = $(".cxdetail", root), K = P.KINDS[st.kind], role = K.role, RO = P.ROLES[role], R = PD().roles[role], place = BXY.UI.placeOf(st.kind);   // 站位按器型（11-30 灯笼尊）
    const gift=P.GIFTS[st.kind];
    if(gift) st.glaze=gift.glaze;
    const piece = { kind: st.kind, level: st.level, grade: "zhengpin", fire: "ping", glaze: st.glaze };
    const lv = [1, 2, 3].map(l => P.stats(Object.assign({}, piece, { level: l })));
    const sk = P.skillOf(st.kind), ult = P.ultOf(st.kind), A = P.attackOf(st.kind);   // 按器型（11-29 夜：天球瓶满弦、将军罐封罐，梅瓶一条直线）
    const trait=P.traitText(piece);
    const glazeChoices=(gift?[gift.glaze]:Object.keys(P.GLAZES)).map(g=>{
      const G=P.GLAZES[g];
      return `<button class="cx-glaze ${g===st.glaze?"on":""}" data-g="${g}" style="--gc:${G.color}">
        <i></i><span>${G.name}<small>${P.traitText({...piece,glaze:g}).name}</small></span></button>`;
    }).join("");
    const properties=[RO.name,place==="high"?"高台":"地面",R.dmgType==="heal"?"治疗":R.dmgType==="arts"?"法术伤害":"物理伤害"];
    if(place==="ground")properties.push("阻挡 "+lv[0].block);
    box.innerHTML=`<header class="cxhd">
        <img src="${P.portrait(piece)}" alt="">
        <div><div class="cx-name"><h2>${K.name}</h2>
          <button data-open-level aria-haspopup="dialog">${st.level} 级　属性对照 <span aria-hidden="true">›</span></button></div>
          <p>${properties.join(" · ")}</p></div>
        <div class="glz" role="group" aria-label="试招釉色">${gift?'<span class="cx-fixed">师傅赠器 · 固定釉色</span>':""}${glazeChoices}</div>
      </header>
      <div class="cxstage"></div>
      <div class="cx-tools">
        <div class="cx-moves" role="group" aria-label="招式">
          ${[["atk","普攻"],["skill","小技能"],["ult","三级大招"]].map(([m,n])=>
            `<button class="md ${m===st.mode?"on":""}" data-m="${m}">${n}</button>`).join("")}
        </div>
        <div class="cx-lab-buttons"><button data-spd>半速演示</button><button data-full>放大试招 ↗</button></div>
      </div>
      <div class="cxexp" aria-live="polite"></div>`;
    BXY.Courtyard.tryout($('.cx-lab-buttons',box), piece, {screen:'codex', params:{...st}});
    const stage=$(".cxstage",box), speed=$("[data-spd]",box), full=$("[data-full]",box);
    const opts={kind:piece.kind,glaze:piece.glaze,initial:st.mode==='ult'?'ultimate':st.mode==='skill'?'skill':'normal',inline:true};
    const unavailable=()=>{
      waiting?.abort();waiting=null;
      if(!stage.isConnected)return;
      demo?.destroy();demo=null;
      stage.innerHTML=`<div class="cx-unavailable"><img src="assets/ui/unit/${piece.kind}_${piece.glaze}.webp" alt=""><span>三维试招暂不可用，仍可查阅属性与招式。</span></div>`;
      speed.disabled=full.disabled=true;
    };
    const attach=()=>{
      waiting?.abort();waiting=null;
      if(!stage.isConnected)return;
      if(!BXY.trialFX)return unavailable();
      if(demo?.set)demo.set(stage,opts);
      else{demo?.destroy();stage.replaceChildren();demo=BXY.trialFX(stage,opts);}
      if(!demo?.speed)return unavailable();
      const replay=$('.trial-replay',stage);
      if(replay)replay.textContent='重新演示';
      speed.disabled=full.disabled=false;
      speed.textContent=demo.slow?'恢复原速':'半速演示';
    };
    if(BXY.trialFX)attach();
    else if(window.BXY_BATTLE_FAILED)unavailable();
    else{
      stage.textContent='正在准备三维试招…';
      speed.disabled=full.disabled=true;
      waiting=new AbortController();
      window.addEventListener('bxy-battle-ready',attach,{once:true,signal:waiting.signal});
      window.addEventListener('bxy-battle-failed',unavailable,{once:true,signal:waiting.signal});
    }
    speed.onclick=()=>{speed.textContent=demo?.speed?.()===.5?'恢复原速':'半速演示';};
    full.onclick=()=>{
      let restore;
      demo?.destroy();
      demo=BXY.trialFX(root,{...opts,inline:false,exit:()=>{
        restore?.();demo=null;attach();full.focus({preventScroll:true});
      }});
      if(!demo?.speed)return unavailable();
      restore=focusShowcase();
    };
    const data=PD().skills[sk.id], ultData=PD().skills[ult.id];
    const move=st.mode==='ult'?ult:st.mode==='skill'?sk:A||trait;
    const rule=st.mode==='ult'?`三级解锁，消耗 ${ultData.cost} 薪火，冷却 ${ultData.cooldown} 秒。`:
      st.mode==='skill'?`技力达到 ${data.spCost} 点后${data.auto?'自动施展':'可手动施展'}，${data.spBy==='attack'?'随攻击积累技力':'技力随时间恢复'}。`:'';
    const sentence=s=>s&&!/[。！？]$/.test(s)?s+'。':s;
    const info=rule?['施展条件',rule]:[P.GLAZES[piece.glaze].name+' · '+trait.name,trait.desc];
    $(".cxexp",box).innerHTML=`<p><b>${move.name}</b>${sentence(move.desc)}</p>`+
      (move===trait?'':`<p><b>${info[0]}</b>${sentence(info[1])}</p>`);
    // 实战等级与图鉴试招相互独立，切换此处等级只改变对照列和可选招式。
    $('[data-open-level]',box).onclick=async()=>{
      const rows=[["生命","hp"],[R.dmgType==="heal"?"治疗":"攻击","atk"],["防御","def"],["部署薪火","cost"]];
      const collected=$('.cxk[aria-pressed=true]',root)?.dataset.owned==='true';
      const instructions=gift?`${collected?'师傅赠器。':'守住 '+gift.level+' 后在瓷器库领取。'}${gift.use}`:roleDesc(piece.kind);
      const result=await BXY.UI.modal(`<section class="cx-grade">
        <header><img alt="" src="${P.portrait(piece)}">
          <div><h3>${K.name} · 属性对照</h3><span>${P.TIERS[K.star].name.replace("坯","")}　${K.star} 星　·　正品　·　出手间隔 ${lv[0].interval} 秒　·　${collected?'已收录':'未收录'}</span></div>
          <button data-v="" aria-label="关闭属性对照" class="cx-dismiss">×</button></header>
        <table><thead><tr><th scope="col">试招等级</th>${lv.map((_,i)=>`<th scope="col"><button class="lvb ${i+1===st.level?'on':''}" aria-pressed="${i+1===st.level}" data-l="${i+1}" data-v="${i+1}">${i+1} 级</button></th>`).join("")}</tr></thead>
          <tbody>${rows.map(([label,key])=>`<tr><th scope="row">${label}</th>${lv.map((s,i)=>`<td class="${i+1===st.level?'on':''}">${s[key]}</td>`).join("")}</tr>`).join("")}</tbody></table>
        <p>${instructions}</p><p><b>部署要领</b>${placementTip(piece.kind,role,place)}</p>
      </section>`,el=>$('.lvb.on',el).focus({preventScroll:true}));
      if(!result||!box.isConnected||st.level===+result)return;
      st.level=+result;
      if(st.level<3&&st.mode==='ult')st.mode='atk';
      sfx('tok');detail();
      $('[data-open-level]',box).focus({preventScroll:true});
    };
    for(const b of $$('[data-m],[data-g]',box)){
      b.setAttribute('aria-pressed',String(b.classList.contains('on')));
      b.onclick=()=>{
        const {m,g}=b.dataset;
        if(m){
          st.mode=m;
          if(m==='ult')st.level=3;
        }else st.glaze=g;
        sfx(m?'flip':'tok');detail();
        $('[data-'+(m?'m':'g')+'="'+(m||g)+'"]',box)?.focus({preventScroll:true});
      };
    }
    tilt($(".cxhd img", box), { max: 10 });
    if (swap && !BXY.UI.reduced) anim(box, [{ opacity: 0, transform: "translateX(-12px)" }, { opacity: 1, transform: "none" }], { duration: 340, easing: "cubic-bezier(.2,.8,.25,1)" });
  }

  // 一种来敌只列一次，详情可切换该敌人出现过的所有关卡。
  function foeGroups() {
    const groups=[], seen=new Map();
    for(const lv of BXY.UI.LEVELS){
      const L=BXY.LevelData?.[lv.id];
      if(!L)continue;
      const group=lv.id==='2-4'?'章末 · 夺火':BXY.UI.chapter(lv.chapter).no+' · '+lv.foe;
      const arrivals=[...(L.waves||[]),...(L.sprouts||[])].sort((a,b)=>a.t-b.t);
      for(const order of arrivals) {
        for(const key of [order.enemy,L.enemies[order.enemy]?.split?.into]){
          if(!key || L.enemies[key]?.pending || !FOE_ART.has(key)) continue;
          if(seen.has(key)) { seen.get(key).ids.add(lv.id); continue; }
          let g=groups.find(g=>g.title===group);
          if(!g){ g={title:group,sea:lv.chapter===1?'w':'s',foes:[]};groups.push(g); }
          const entry={key,name:L.enemies[key].name,sea:g.sea,ids:new Set([lv.id])};
          g.foes.push(entry);seen.set(key,entry);
        }
      }
    }
    return groups;
  }
  // 从哪来、第几波：照波次表算（碎冰这种裂出来的写母体）
  function foeFrom(L, k) {
    const ws = (L.waves || []).filter(w => w.enemy === k), sp = (L.sprouts || []).filter(s => s.enemy === k);
    if (!ws.length && !sp.length) {
      const p = Object.keys(L.enemies).find(x => L.enemies[x].split && L.enemies[x].split.into === k);
      return p ? `由${L.enemies[p].name}分裂而来` : "";
    }
    const ex = [...new Set(ws.map(w => (L.exits[w.exit] || {}).name || w.exit))].concat(sp.length ? ["冒笋点"] : []);
    const wv = [...new Set(ws.map(w => w.wave).concat(sp.map(s => s.wave)))].sort((a, b) => a - b);
    const run = wv.length >= 3 && wv[wv.length - 1] - wv[0] === wv.length - 1;
    return `${ex.join("、")} · 第 ${run ? `${wv[0]}–${wv[wv.length - 1]}` : wv.join("、")} 波`;
  }
  function foeTab(body) {
    const groups=foeGroups(), all=groups.flatMap(g=>g.foes);
    if(!all.some(f=>f.key===st.foe))st.foe=all[0]?.key;
    body.innerHTML=`<div class="cxlist foel">${groups.map(g=>`<div class="cxg sea-${g.sea}">${g.title}</div>
      ${g.foes.map(f=>`<button class="cxk fk sea-${g.sea}" data-f="${f.key}"><img src="assets/ui/enemy/${f.key}.webp" alt=""><span><b>${f.name}</b><small>${T('foe.'+f.key+'.tag','')}</small></span></button>`).join('')}`).join('')}</div>
      <div class="cxdetail foed"></div>`;
    function select(key,swap) {
      const foe=all.find(f=>f.key===key);
      if(!foe)return;
      st.foe=foe.key;
      if(!foe.ids.has(st.foeLevel)) st.foeLevel=foe.ids.values().next().value;
      for(const x of $$('.fk',body)){
        const on=x.dataset.f===key;
        x.classList.toggle('on',on);
        x.setAttribute('aria-pressed',String(on));
        if(on)x.scrollIntoView({block:'nearest'});
      }
      foeDetail(foe,swap);
    }
    for(const row of $$('.fk',body)) row.onclick=()=>{
      if(row.dataset.f===st.foe)return;
      sfx('tok');select(row.dataset.f,true);
    };
    select(st.foe,false);
  }
  function foeDetail(entry,swap) {
    const box=$('.cxdetail',root), k=entry.key, id=st.foeLevel, lv=BXY.UI.level(id);
    const hasChallenge=BXY.Ordeal?.unlocked(BXY.Save.data,id);
    const mode=hasChallenge && st.foeMode==='ordeal'?'ordeal':'normal';
    const L=BXY.Ordeal?.level(id,mode)||BXY.LevelData[id], e=L.enemies[k];
    const F=foeCopy(k,L), X=FOE_IMG[k], src=n=>'assets/ui/enemy/'+n+'.webp';
    const variants=[...entry.ids].map(at=>`<button data-appearance="${at}" aria-pressed="${at===id}">${at}</button>`).join('');
    const challenge=hasChallenge?`<button class="cx-ordeal" data-cx-ordeal aria-pressed="${mode==='ordeal'}">峻考</button>`:'';
    const one = (n, cls = "") => `<img class="${cls}" src="${src(n)}" alt="" onerror="this.style.visibility='hidden'">`;
    const art = X && X.po ? `${one(X.a || k)}<span class="arrow">${fillFoe(X.arrow, k, L)}<i>→</i></span>${one(X.po, "po")}`
      : X && X.kids ? `${one(k)}<span class="arrow">${fillFoe(X.arrow, k, L)}<i>→</i></span><span class="kids">${Array.from({ length: Math.min(4, (e.split && e.split.count) || 3) }, (_, i) => one(X.kids, "k" + i)).join("")}</span>`
      : one(k);
    const stat = (n, v) => v == null ? "" : `<div><span>${n}</span><b class="cx-num">${v}</b></div>`;
    const fire = e.fireShare ? `每 ${e.fireShare} 只扣 1` : e.fireCost;
    const chips = [F.tag, e.fly ? "飞行" : "地面", !e.fly && !e.block ? "无法阻挡" : e.block > 1 ? `占 ${e.block} 个阻挡位` : ""].filter(Boolean);
    box.className = `cxdetail foed sea-${entry.sea}`;
    box.innerHTML = `<div class="fart ${X ? "pair" : ""}">${art}</div>
      <div class="fin"><div class="cx-appear" role="group" aria-label="关卡数据">${variants}${challenge}<span>${L.ordeal?.name||lv.name}</span></div>
        <h2>${e.name}</h2>
        <div class="cx-tags">${chips.map((c, i) => `<span class="${i ? "" : "tg"}">${c}</span>`).join("")}</div>
        <div class="from">${foeFrom(L, k)}</div>
        ${L.ordeal?`<div class="cx-rule">${L.ordeal.desc}</div>`:''}
        <div class="fst">${stat("生命", e.hp)}${stat("攻击", e.atk || "不攻击")}${stat("防御", e.def)}${stat("法抗", e.res)}${stat("速度", e.speed != null ? e.speed + " 格/秒" : null)}${stat("火种损失", fire)}</div>
        <ul>${(F.traits || []).map(t => `<li>${t}</li>`).join("")}</ul>${F.how ? `<div class="how"><em>应对策略</em>${F.how}</div>` : ""}</div>`;
    for(const b of $$('.cx-appear button',box))b.onclick=()=>{
      if(b.dataset.appearance){
        st.foeLevel=b.dataset.appearance;
        if(!BXY.Ordeal?.unlocked(BXY.Save.data,st.foeLevel))st.foeMode='normal';
      }else st.foeMode=mode==='ordeal'?'normal':'ordeal';
      sfx('tok');foeDetail(entry,false);
      $(b.dataset.appearance?'[data-appearance="'+st.foeLevel+'"]':'[data-cx-ordeal]',box)?.focus({preventScroll:true});
    };
    const drawing=$(".fart",box);
    drawing.insertAdjacentHTML('beforeend','<button class="cx-real" data-study>三维图鉴 ↗</button>');
    $("[data-study]",drawing).onclick=()=>{
      if(!BXY.cabinet)return BXY.UI.toast('三维图录尚未就绪，仍可查阅敌情。');
      try{
        let restore;
        demo=BXY.cabinet(root,{kind:k,exit(){
          restore?.();demo=null;$('[data-study]',drawing)?.focus({preventScroll:true});
        }});
        restore=focusShowcase();
      }catch(error){
        // 不支持 WebGL 时，三维展台会在创建渲染器时停止，清理未就绪的图层。
        $('.yaoLab.cb',root)?.remove();
        BXY.UI.toast('无法显示三维图鉴，请查看平面图录。');
      }
    };
    tilt(drawing, { max: 6 });
    if (swap && !BXY.UI.reduced) anim(box, [{ opacity: 0, transform: "translateX(-12px)" }, { opacity: 1, transform: "none" }], { duration: 340, easing: "cubic-bezier(.2,.8,.25,1)" });
  }

  // 一次只展开一页。战斗、烧窑和养器的数字尽量直接取自对应规则。
  function handbook() {
    const sim=BXY.BattleSim, cfg=sim.cfg('1-1'), craft=BXY.Craft, R=BXY.Firing, D=PD();
    const high=star=>sim.retreatDelay({C:cfg},{star,place:'high'});
    const ground=sim.retreatDelay({C:cfg},{star:3,place:'ground'});
    const ult=D.skills.luhuo, stoke=sim.STOKE;
    const rates=Object.fromEntries(P.rates()), pct=n=>Math.round(n*100)+'%';
    const sample={id:1,star:5,glaze:'qinghua'};
    const trio={focus:1,pieces:[sample,{glaze:'tonghong'},{glaze:'tonglv'}]};
    const chance=ember=>R.chance(trio,sample,{tier:'good',spirit:false,route:{ember}}).yaobian;
    const base=R.ratesFor('good',sample.star,true,false).yaobian;
    const note=R.STEPS.map((name,i)=>{
      const seen=R.LINES[i].filter(t=>BXY.Save.data.kiln.notes?.some(v=>v.s===i && v.t===t));
      return [name,seen.join('')||R.FILM.find(f=>f[1]===i)?.[3]];
    });
    const levelCost=l=>'消耗 '+P.UPGRADE[l].silver+' 银两、'+P.UPGRADE[l].cailiao+' 彩料。';
    return [
      ['defense','开局布防','cishi_tonghong','先拦住地面来敌，再为高台留出射界。',[
        ['防线','香炉部署费用低，适合先行拦截。多路交汇处宜由瓷狮驻守，可同时阻挡三名普通敌人。'],
        ['对空','飞灰鸦会越过地面防线。让天球瓶与梅瓶分守高台，射程沿飞行路线衔接。'],
        ['治疗','以净瓶的治疗范围覆盖前排，既可恢复生命，也可解除受潮。'],
        ['峻考','常规关卡三星通关后，可在原地形挑战新的敌情。战前可查阅「敌情图录」。']
      ]],
      ['roles','职业分工','guaner_qinghua','器型决定站位与射程。编队时，须兼顾地面与高台。',ROLE_ORDER.map(r=>[P.ROLES[r].name,ROLE_DESC[r]])],
      ['volley','合火与破甲','meiping_qinghua','让不同釉色的火力交汇在同一处。',[
        ['釉甲','破甲前，普通攻击仅造成 '+pct(sim.COAT.pass)+' 伤害。'+sim.COAT.window+' 秒内以两种釉色命中同一目标，可破普通釉甲。治疗不计。'],
        ['重釉甲','金边重釉甲需三种釉色。1-1 常规只需双釉，峻考末波与 1-2 末波均有重釉甲。'],
        ['合火','每波一次。至少两种釉色可攻击同一敌人时，发动合火可齐射至多 '+sim.VOLLEY.limit+' 个目标。每个目标每色限一件出手。'],
        ['添柴','消耗 '+stoke.cost+' 薪火，强化一件瓷器的釉色 '+stoke.dur+' 秒。强化后的攻击可直接破甲，添柴冷却 '+stoke.cooldown+' 秒，全队共用。']
      ]],
      ['skills','技能与调度','xianglu_tonghong','主动收回受损瓷器，便于及时调整防线。',[
        ['小技能','技力蓄满后，重装与术师可主动施展技能。其余职业自动施展。'],
        ['大招','升至三级解锁。每次消耗 '+ult.cost+' 薪火，每件独立冷却 '+ult.cooldown+' 秒。攻击型大招命中后可直接破甲。'],
        ['主动收回','返还本次部署费用的 '+pct(cfg.refund)+'，向下取整。地面瓷器等待 '+ground+' 秒即可再部署。'],
        ['高台收回','三星至五星等待 '+high(5)+' 秒，六星等待 '+high(6)+' 秒。瓷器破碎后，无论站位，均按此时长修复。'],
        ['再次部署','第二次费用为初次的 '+cfg.costMul[1]+' 倍，第三次起为 '+cfg.costMul[2]+' 倍，均向下取整。']
      ]],
      ['route','留火路','yuhuchun_tonghong','火印标出窑中火力汇聚之处。',[
        ['装匣','每窑选一至 '+R.MAX_BATCH+' 件瓷坯，指定一件主烧。其余瓷坯可留作下次烧制。'],
        ['满窑','沿箭头移动窑托，使窑头与窑尾之间的空隙相连。火路贯通后方可点火。'],
        ['三色同窑','同窑备齐至少三种釉色，主烧窑变率提高 '+Math.round((chance(false)-base)*100)+' 个百分点。'],
        ['经过火印','引火路穿过火印，主烧窑变率再提高 '+Math.round((chance(true)-chance(false))*100)+' 个百分点。普通烧制即使绕过火印，仍可点火。'],
        ['五星主烧','窑变率从 '+pct(base)+' 起，三色同窑为 '+pct(chance(false))+'，再经过火印可达 '+pct(chance(true))+'。']
      ]],
      ['glaze','四种釉色','jingping_yingqing','同一种釉色，用于攻击和治疗各有不同。',Object.values(P.GLAZES).map(g=>[g.name,'<b>'+g.traitName+'</b>　'+g.desc+'。<br><b>'+g.healName+'</b>　'+g.healDesc+'。',g.color])],
      ['level','星级与等级','tianqiuping_qinghua','星级随器型而定。等级可在瓷器库提升。',[
        ['星级',Object.keys(P.TIERS).map(s=>s+' 星'+P.TIERS[s].name).join('、')+'。'],
        ['普通抽取',Object.keys(P.TIERS).map(s=>s+' 星 '+pct(rates[s])).join('　')+'。首十连必得五星和六星瓷坯。'],
        ['一级','出窑时为一级。每升一级，部署费用增加 '+D.cost.levelStep+' 点薪火。'],
        ['二级',levelCost(2)+'基础属性系数由 '+D.coef.level[1]+' 提升至 '+D.coef.level[2]+'。'],
        ['三级',levelCost(3)+'基础属性系数提升至 '+D.coef.level[3]+'，并解锁大招。']
      ]],
      ['grade','品级与养器','jiangjunguan_tonglv','品级决定属性与词条，实战可积累熟练度。',[
        ['正品','具备基础属性，无额外词条。'],
        ['精品','基础属性提高 '+pct(D.coef.grade.jingpin-1)+'，获得 '+P.KILN.GRADE_AFFIX.jingpin+' 条额外词条。'],
        ['窑变','基础属性与精品相同，获得 '+P.KILN.GRADE_AFFIX.yaobian+' 条额外词条，并强化本釉特性。'],
        ['养器','精品、窑变实际部署后，守住得 2 点熟练度，失守得 1 点。仅编队或中途放弃均不计。'],
        ['五阶',craft.stages.map((name,i)=>i?craft.thresholds[i]+' 点'+name:name).join('、')+'。凝神强化首条词条，化境解锁登场特效，传世获得印章与金座。']
      ]],
      ['refire','复烧与改釉','hulu_tonglv','每次复烧或改釉消耗一枚窑印。',[
        ['窑印','守住常规关或峻考可得 1 枚，各关峻考首胜另得 1 枚。合火试阵首次合火获胜可得 1 枚。御瓷行首次通过 1-3、1-9、2-9，各得 1 枚。'],
        ['复烧','五星、六星正品或精品可作主烧，另带至多 '+(R.MAX_BATCH-1)+' 件瓷坯。保留原器的釉色、等级、词条及熟练度。'],
        ['晋品','正品可升为精品，精品可升为窑变。每次至多晋一品，绝不降品。同一件连续两次未晋品，下次必升。'],
        ['改釉','普通抽取的四至六星成器可单独改釉，须使火路经过火印。品级与养成进度保留。师傅赠器的釉色固定。']
      ]],
      ['craft','窑工手记','meiping_tonghong','柴窑四序，始于装匣，终于开窑。',note]
    ];
  }
  function termsTab(body) {
    const pages=handbook();
    body.innerHTML=`<nav class="cx-index" aria-label="手册目录">${pages.map(([id,title],i)=>
      `<button data-article="${id}"><span>${String(i+1).padStart(2,'0')}</span>${title}</button>`).join('')}</nav>
      <article class="cx-sheet" aria-live="polite"></article>`;
    const box=$('.cx-sheet',body), buttons=$$('[data-article]',body);
    function show(id) {
      const [key,title,art,intro,lines]=pages.find(p=>p[0]===id)||pages[0];
      const [kind,glaze]=art.split('_');
      st.article=key;
      for(const b of buttons)b.setAttribute('aria-pressed',String(key===b.dataset.article));
      box.innerHTML=`<figure><img src="${P.portrait({kind,glaze,level:1})}" alt="">
        <figcaption>${P.GLAZES[glaze].name}${P.KINDS[kind].name}</figcaption></figure>
        <div class="cx-page"><h2>${title}</h2><p>${intro}</p>
          <dl>${lines.map(([name,desc,color])=>`<div><dt${color?' style="--glaze:'+color+'"':''}>${name}</dt><dd>${desc}</dd></div>`).join('')}</dl>
        </div>`;
      if(!BXY.UI.reduced)anim($('.cx-page',box),[{opacity:0,transform:'translateX(10px)'},{opacity:1,transform:'none'}],{duration:210,easing:'ease-out'});
    }
    for(const b of buttons)b.onclick=()=>{if(b.dataset.article!==st.article){sfx('flip');show(b.dataset.article);}};
    show(st.article);
  }

  BXY.UI.register("codex", { enter, leave:stopDemo });
})();
