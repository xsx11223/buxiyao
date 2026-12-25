// 瓷器库。列表只负责选器，所有预览共用正式上阵数值。查阅、试招和转台均不写档。
(function () {
  'use strict';
  const { $, $$, go, sfx, pt, toast, resBar, topLeft, refreshRes, modal, anim } = BXY.UI;
  const P = BXY.Porcelain, C = BXY.Craft, S = BXY.Save;
  const GRADE = {shengshao:0,zhengpin:1,jingpin:2,yaobian:3};
  const LEVEL = ['瓷坯','本烧','彩烧','第三烧'];
  const COLORS = {qinghua:'#81b2d7',tonghong:'#e28863',tonglv:'#75c6a1',yingqing:'#a3d9d3'};
  const unit = p => 'assets/ui/unit/'+p.kind+'_'+p.glaze+'.webp';
  const stars = p => `<span class="at-stars" aria-label="${p.star}星">${'★'.repeat(p.star)}</span>`;
  const name = p => P.KINDS[p.kind].name;
  const role = p => P.ROLES[P.KINDS[p.kind].role];
  const place = p => BXY.UI.placeOf(p.kind)==='high'?'高台':'地面';
  const statLabel = p => role(p).dmgType==='heal'?'治疗':'攻击';
  const fmt = n => Number(n).toLocaleString('zh-CN');
  const icon = id => `<svg class="icon" aria-hidden="true"><use href="#i-${id}"/></svg>`;
  const paths = {
    eye:'M1.6 12Q12 -2 22.4 12Q12 26 1.6 12ZM15.8 12a3.8 3.8 0 1 1-7.6 0 3.8 3.8 0 0 1 7.6 0',
    demo:'M5 3L19 12 5 21ZM21 4v16',
    filter:'M3 5h18L14 13v6l-4 2v-8Z',
    sort:'M4 5h11M4 11h8M4 17h5M18 6v14M14 16l4 4 4-4',
    hp:'M12 21Q2 14 2 8a5 5 0 0 1 10 0 5 5 0 0 1 10 0q0 6-10 13ZM6 12h3l2-3 2 6 2-3h3',
    atk:'M10 16L4 22l-2-2 6-6M4 11l9 9M8 13L17 4l5-2-2 5-9 9M12 12l6-6',
    def:'M12 2C9 5 6 5 3 5v6q0 6 9 11 9-5 9-11V5c-3 0-6 0-9-3ZM12 6v12',
    heal:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
    gift:'M4 10v11h16V10M2 6.5h20v4H2ZM12 7v14M12 6.5Q5 6 6 3q3-4 6 3.5Q19 6 18 3q-3-4-6 3.5',
    leaf:'M3 21C7 13 12 7 18 5M7 16Q2 4 22 2q-1 18-15 14M12 12l5-1',
    facet:'M12 2L3 8l9 14 9-14ZM3 8h18M9 8l3-6 3 6-3 14Z',
    arrow:'M2 12h19M15 6l6 6-6 6',
    down:'M5 9l7 7 7-7'
  };
  const line = k => `<svg class="at-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[k]}"/></svg>`;
  let root, life, viewer, trial, ticket=0, chosen, inventory=[], roleFilter='all', order='star', shelf='ready';
  let pending=0, feedback=0;
  const selection = {ready:null,blank:null};

  // 一只转台复用于所有器物。异步加载时用同釉立绘，过期的模型不得覆盖新选择。
  function showPiece(p) {
    const stage=$('.at-stage',root), art=$('.at-art',root), host=$('.at-model',root);
    const stamp=++ticket;
    stage.classList.toggle('is-blank',!p.level);
    stage.classList.toggle('is-rare',p.grade==='yaobian');
    stage.classList.toggle('is-heirloom',C.rank(p)===5);
    art.src=p.level?unit(p):P.cardArt(p.kind);
    art.alt=P.displayName(p);
    host.classList.remove('is-ready');
    host.removeAttribute('tabindex');
    if(!BXY.homeWare)return;
    function dispose() {
      viewer?.dispose(); viewer=null;
      host.classList.remove('is-ready');host.removeAttribute('tabindex');
    }
    async function present() {
      if(!viewer) {
        viewer=BXY.homeWare(host,BXY.UI.reduced);
        const canvas=$('canvas',host);
        canvas.addEventListener('webglcontextlost',()=>{
          if(host.contains(canvas))dispose();
        },{once:true,signal:life.signal});
      }
      // 矮腹器沿展台底线摆放，避免窑托与器足之间出现大段空隙。
      const onTable=['xianglu','zhihu','denglongzun','jiangjunguan'].includes(p.kind);
      const ok=await viewer.show(p.level?p:{kind:p.kind,glaze:'biscuit',grade:'zhengpin'},{onTable});
      if(stamp!==ticket || !host.isConnected || !viewer)return;
      if(!ok)return dispose();
      host.classList.add('is-ready');host.tabIndex=0;
      host.setAttribute('aria-label',P.displayName(p)+'，拖动或按左右键旋转');
    }
    present().catch(()=>{if(stamp===ticket)dispose();});
  }

  function bindTurn() {
    const host=$('.at-model',root);
    let drag;
    host.onpointerdown=e=>{
      if(!viewer||e.button!==0||drag)return;
      host.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x:e.clientX,t:e.timeStamp};
      viewer.grab();
    };
    host.onpointermove=e=>{
      if(!viewer||!drag||e.pointerId!==drag.id)return;
      viewer.turn((e.clientX-drag.x)/BXY.UI.scale,e.timeStamp-drag.t);
      drag.x=e.clientX;drag.t=e.timeStamp;
    };
    host.onlostpointercapture=()=>{drag=null;viewer?.release();};
    host.onkeydown=e=>{
      if(!viewer||!['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();viewer.turn(e.key==='ArrowLeft'?-32:32,500);viewer.release();
    };
    if(!BXY.homeWare)window.addEventListener('bxy-battle-ready',()=>{
      if(chosen)showPiece(chosen);
    },{once:true,signal:life.signal});
  }

  // 细金环和山岚只负责衬托器物，不拦截任何操作。
  function scenery(){
    return `<div class="at-air" aria-hidden="true">
      <svg class="at-hills" viewBox="0 0 1600 620" preserveAspectRatio="none">
        <defs>
          <linearGradient id="at-fog" x1="0" y1="0" x2="0" y2="1">
            <stop stop-color="#89b6bb" stop-opacity=".34"/><stop offset="1" stop-color="#1c4859" stop-opacity="0"/>
          </linearGradient>
        </defs>
        <path fill="url(#at-fog)" d="M0 520L220 378 344 338 399 302 421 287 448 292 492 236 536 258 574 226 590 229 630 186 664 235 684 221 735 260 806 238 865 186 883 197 911 176 971 202 1034 125 1058 176 1098 169 1147 243 1206 212 1337 320 1600 407V554H0Z"/>
        <path fill="url(#at-fog)" opacity=".82" d="M0 460L250 397 302 304 370 333 400 311 444 324 496 286 558 356 596 347 624 368 705 321 742 350 809 307 838 322 896 256 948 283 961 263 976 275 1025 222 1065 251 1103 238 1178 275 1215 271 1270 331 1600 460V615H0Z"/>
        <path fill="#091e29" opacity=".67" d="M0 378L245 284 363 229 420 273 438 260 464 340 503 352 556 413 620 439 680 434 733 471 866 413 961 381 1002 334 1017 342 1050 286 1084 292 1135 208 1199 274 1249 256 1334 290 1600 333V620H0Z"/>
      </svg></div>`;
  }
  function stageHTML(){
    return `<section class="at-stage" hidden>
      <div class="at-sun" aria-hidden="true"><i></i></div>
      <div class="at-ripple" aria-hidden="true"></div>
      <div class="at-view"><img class="at-art" alt=""><div class="at-model" role="group"></div></div>
      <div class="at-flash" role="status"></div>
      <div class="at-actions"></div>
    </section>`;
  }

  function enter(el, params={}) {
    root=el;life=new AbortController();
    const d=S.data, all=d.porcelains;
    const count=all.filter(p=>p.level>0).length;
    const requested=all.find(p=>p.id===params?.uid);
    if(requested) {
      shelf=requested.level?'ready':'blank';selection[shelf]=requested.id;roleFilter='all';
    }else if(!count || count===all.length){
      shelf=!count&&all.length?'blank':'ready';roleFilter='all';
    }
    const roles=P.roleEntries(d).filter(([r])=>all.some(p=>p.role===r));
    if(!roles.some(([r])=>r===roleFilter))roleFilter='all';
    const gifts=Object.keys(P.GIFTS).filter(k=>P.canClaim(d,k)).length;
    el.innerHTML=`${scenery()}${topLeft('瓷器库','Collection')}${resBar()}
      <nav class="at-tabs" aria-label="藏品分类">
        <button data-f="all">成器<small>${count}</small></button>
        <button data-f="blank">坯架<small>${all.length-count}</small></button>
        <button data-gifts aria-haspopup="dialog">${line('gift')}师傅赠器${gifts?' <em>'+gifts+'</em>':''}</button>
      </nav>
      <aside class="at-shelf">
        <div class="at-filters">
          <label>${line('filter')}<select data-role aria-label="筛选职业"><option value="all">全部职业</option>
            ${roles.map(([k,r])=>`<option value="${k}">${r.name}</option>`).join('')}</select>${line('down')}</label>
          <label>${line('sort')}<select data-sort aria-label="藏品排序">
            <option value="star">星级优先</option><option value="level">等级优先</option>
            <option value="grade">品级优先</option><option value="recent">最近入库</option>
          </select>${line('down')}</label>
        </div>
        <div class="kugrid" role="group" aria-label="藏品列表"></div>
      </aside>
      ${stageHTML()}<article class="at-info"></article>`;
    bindTurn();
    $('[data-role]',el).value=roleFilter;
    $('[data-sort]',el).value=order;
    $('[data-role]',el).onchange=e=>{roleFilter=e.target.value;sfx('flip');refresh();};
    $('[data-sort]',el).onchange=e=>{order=e.target.value;sfx('flip');refresh();};
    for(const b of $$('.at-tabs [data-f]',el))b.onclick=()=>{
      shelf=b.dataset.f==='blank'?'blank':'ready';
      roleFilter='all';$('[data-role]',el).value=roleFilter;
      sfx('flip');refresh();
    };
    $('[data-gifts]',el).onclick=giftBook;
    $('.kugrid',el).onclick=e=>{
      const row=e.target.closest('[data-uid]');
      if(!row||row.dataset.uid===chosen?.id)return;
      const p=inventory.find(v=>v.id===row.dataset.uid);
      if(!p)return;
      sfx('tok');
      for(const n of $$('.card.sel',el)){n.classList.remove('sel');n.setAttribute('aria-pressed','false');}
      row.classList.add('sel');row.setAttribute('aria-pressed','true');
      select(p);
    };
    refresh();
    if(count&&BXY.Guide)BXY.Guide.collectionFirst(el);
    if(params?.gifts===true)giftBook();
  }

  function rowHTML(p,team) {
    const on=p.id===selection[shelf];
    const grade=p.level?P.GRADES[p.grade].name:'';
    return `<button class="card at-row ${on?'sel':''}" data-uid="${p.id}" aria-pressed="${on}">
      <img loading="lazy" decoding="async" class="${p.level?'':'at-clay'}" src="${p.level?unit(p):P.cardArt(p.kind)}" alt="">
      <span class="at-row-title"><b>${P.displayName(p)}</b>
        <span>${stars(p)}${team.has(p.id)?'<i>在队</i>':''}</span>
      </span>
      <span class="at-row-rank">${p.level?`<b>${p.level} 级</b><span class="at-${p.grade}">${grade}</span>`:role(p).name}</span>
    </button>`;
  }
  const byStar=(a,b)=>b.star-a.star||GRADE[b.grade]-GRADE[a.grade]||b.level-a.level;
  const byGrade=(a,b)=>GRADE[b.grade]-GRADE[a.grade]||byStar(a,b);
  const byLevel=(a,b)=>b.level-a.level||byStar(a,b);
  function refresh(){
    const d=S.data, blanks=shelf==='blank';
    for(const b of $$('.at-tabs [data-f]',root))b.setAttribute('aria-pressed',String((b.dataset.f==='blank')===blanks));
    const sort=$('[data-sort]',root);
    for(const o of sort.options)o.disabled=blanks&&['grade','level'].includes(o.value);
    sort.value=blanks&&['grade','level'].includes(order)?'star':order;
    inventory=d.porcelains.filter(p=>(p.level===0)===blanks && (roleFilter==='all'||p.role===roleFilter));
    const comparator={star:byStar,level:byLevel,grade:byGrade}[sort.value];
    if(comparator)inventory.sort(comparator);else inventory.reverse();
    const item=inventory.find(p=>p.id===selection[shelf])||inventory[0];
    if(item)selection[shelf]=item.id;
    renderRows();
    select(item);
  }
  function renderRows(){
    const grid=$('.kugrid',root),team=new Set(S.data.team);
    grid.innerHTML=inventory.map(p=>rowHTML(p,team)).join('')||'<div class="at-none">暂无藏品</div>';
    const active=$('.sel',grid);
    if(active)active.scrollIntoView({block:'nearest'});
  }

  function select(p) {
    chosen=p;clearTimeout(feedback);
    $('.at-flash',root).replaceChildren();
    const box=$('.at-info',root);
    $('.at-stage',root).hidden=!p;
    if(!p){
      ++ticket;
      const hasFilter=roleFilter!=='all', hasClay=S.data.porcelains.some(x=>!x.level);
      box.classList.add('at-empty');
      box.innerHTML=`<img src="assets/ui/unit/meiping_qinghua.webp" alt="">
        <h3>${hasFilter?'暂无此类藏品':shelf==='blank'?'坯架空置':'尚无成器'}</h3>
        <button class="btn" data-go="${hasFilter?'clear':hasClay?'kiln':'gacha'}">${hasFilter?'查看全部':hasClay?'前往烧窑':'前往挑坯'}</button>`;
      $('[data-go]',box).onclick=e=>{
        const target=e.currentTarget.dataset.go;
        if(target!=='clear')return go(target,{},pt(e));
        roleFilter='all';$('[data-role]',root).value='all';refresh();
      };
      return;
    }
    box.classList.remove('at-empty');
    selection[shelf]=p.id;
    root.style.setProperty('--tone',COLORS[p.glaze]||'#d2ad77');
    showPiece(p);
    $('.at-actions',root).innerHTML=p.level?
      `<button data-see>${line('eye')}赏瓷</button><button data-demo>${line('demo')}试招</button>`:'';
    if(p.level){
      $('[data-see]',root).onclick=e=>{
        if(!BXY.UI.galleryAvailable)return toast('三维展示尚未就绪');
        go('gallery',{uid:p.id},pt(e));
      };
      $('[data-demo]',root).onclick=()=>showDemo(p);
      BXY.Courtyard.tryout($('.at-actions',root),p,{screen:'collection',params:{uid:p.id}});
    }
    info(p);
    if(!BXY.UI.reduced)anim(box,[{opacity:.55,transform:'translateX(8px)'},{opacity:1,transform:'none'}],{duration:210,easing:'ease-out'});
  }

  function heading(p){
    const G=P.GLAZES[p.glaze], trait=p.level?P.traitText(p):null;
    return `<header class="at-title">
      <div class="at-rarity">${stars(p)}<span>${P.TIERS[p.star].name.replace('坯','')}</span></div>
      <div class="at-name"><h2>${P.displayName(p)}</h2>${p.level?`<b class="at-seal">${P.GRADES[p.grade].name}</b>`:''}</div>
      <div class="at-type">${place(p)}　${role(p).name}${G?`<span><i style="--gc:${G.color}"></i>${G.name} · ${trait.name}</span>`:''}</div>
    </header>`;
  }

  function info(p) {
    const box=$('.at-info',root);
    if(!p.level){
      box.innerHTML=`${heading(p)}
        <div class="at-blank-info">
          <h3>普攻 · ${P.attackOf(p.kind)?.name||role(p).name}</h3><p>${P.attackOf(p.kind)?.desc||BXY.Guide.roleDo(p.kind)}</p>
          <h3>技能 · ${P.skillOf(p.kind).name}</h3><p>${P.skillOf(p.kind).desc}</p>
          <h3>三级大招 · ${P.ultOf(p.kind).name}</h3><p>${P.ultOf(p.kind).desc}</p>
        </div><button class="btn at-primary" data-go="kiln">设为主烧　${icon('go')}</button>`;
      $('[data-go]',box).onclick=e=>go('kiln',{focusId:p.id},pt(e));
      return;
    }
    const rank=C.rank(p), refire=C.canRefire(p), up=P.UPGRADE[p.level+1];
    const before=P.stats(p), after=up?P.stats({...p,level:p.level+1}):null;
    const row=(key,title)=>{
      const delta=after?after[key]-before[key]:0;
      return `<div class="at-stat" data-stat="${key}">
        <span>${key==='cost'?icon('flame'):line(key==='atk'&&title==='治疗'?'heal':key)}${title}</span>
        <b data-now>${before[key]}</b>
        ${after?`${line('arrow')}<b data-after>${after[key]}</b><small>${delta>0?'+':''}${delta}</small>`:''}
      </div>`;
    };
    const mat=(key,label,id)=>{
      const have=S.data.wallet[key];
      return `<span data-cost="${key}" class="${have<up[key]?'short':''}">${icon(id)}${label}
        <b>${fmt(up[key])}</b>${have<up[key]?`<small>缺 ${fmt(up[key]-have)}</small>`:''}</span>`;
    };
    const short=up&&(S.data.wallet.silver<up.silver||S.data.wallet.cailiao<up.cailiao);
    const nurture=rank?(refire?'养器与复烧':'养器 · '+C.stages[rank-1]):'复烧';
    box.innerHTML=`${heading(p)}
      <nav class="at-links" aria-label="器物操作">
        <button data-abilities aria-haspopup="dialog">${icon('book')}详情</button>
        ${rank||refire?`<button data-nurture aria-haspopup="dialog">${line('leaf')}${nurture}</button>`:''}
        ${C.canReglaze(p)?`<button data-reglaze aria-haspopup="dialog">${line('facet')}改釉</button>`:''}
      </nav>
      <section class="at-stats ${up?'':'at-maximum'}">
        <h3><span>${up?'强化':'属性'}</span><b>${p.level} 级</b>${up?`${line('arrow')}<b>${p.level+1} 级</b>`:''}</h3>
        ${row('atk',statLabel(p))}${row('hp','生命')}${row('def','防御')}${row('cost','部署薪火')}
      </section>
      ${p.level===2?`<p class="at-unlock">解锁大招　${P.ultOf(p.kind).name}</p>`:''}
      <footer class="at-up">
        ${up?`<div class="at-price">${mat('cailiao','彩料','dish')}${mat('silver','银两','ingot')}</div>
          <button class="btn at-primary" data-up aria-disabled="${!!short}" ${pending?'disabled':''}>
           ${LEVEL[p.level+1]}</button>`:
          `<div class="at-finished"><span>${line('facet')}已达满级</span><small>大招「${P.ultOf(p.kind).name}」已解锁</small></div>`}
      </footer>`;
    const open=$('[data-abilities]',box);
    open.onclick=()=>abilities(p);
    const nurtureButton=$('[data-nurture]',box);
    if(nurtureButton)nurtureButton.onclick=()=>openNurture(p);
    const reglazeButton=$('[data-reglaze]',box);
    if(reglazeButton)reglazeButton.onclick=()=>chooseGlaze(p);
    const action=$('[data-up]',box);
    if(action) {
      const level=p.level;
      action.onclick=()=>upgrade(p,level);
    }
  }

  function showDemo(p){
    if(!BXY.trialFX)return toast('三维场景尚未就绪。');
    trial?.destroy();
    trial=BXY.trialFX(root,{kind:p.kind,glaze:p.glaze,grade:p.grade,exit(){
      trial=null;$('[data-demo]',root)?.focus({preventScroll:true});
    }});
  }

  // 扣款与升级同步完成。动画仅展示结果，快速连续按键、切换选择或离场都不重复结算。
  function upgrade(p,level) {
    const d=S.data, up=P.UPGRADE[level+1];
    if(pending||chosen!==p||p.level!==level||!up||!d.porcelains.includes(p))return;
    const lack=[];
    if(d.wallet.cailiao<up.cailiao)lack.push((up.cailiao-d.wallet.cailiao)+' 份彩料');
    if(d.wallet.silver<up.silver)lack.push(fmt(up.silver-d.wallet.silver)+' 银两');
    if(lack.length){
      toast('尚缺 '+lack.join('、')+'，守窑可获得。');
      if(!BXY.UI.reduced)BXY.UI.shake($('[data-up]',root),4);
      return;
    }
    const active=document.activeElement===$('[data-up]',root);
    S.mut(data=>{
      data.wallet.cailiao-=up.cailiao;
      data.wallet.silver-=up.silver;
      p.level++;
    });
    refreshRes(true);
    const max=p.level===3;
    // 短暂锁定同一强化操作；切换藏品期间旧回调不会重绘新选择。
    pending=setTimeout(()=>{
      pending=0;
      const button=$('[data-up]',root);
      if(button)button.disabled=false;
      if(active&&chosen===p&&document.activeElement===document.body)
        (button||$('[data-abilities]',root))?.focus({preventScroll:true});
    },BXY.UI.reduced?360:720);
    if(order!=='recent')inventory.sort({level:byLevel,star:byStar,grade:byGrade}[order]);
    renderRows();info(p);
    const flash=$('.at-flash',root);
    flash.innerHTML=`<strong>${LEVEL[p.level]}完成</strong><span>${max?'解锁大招「'+P.ultOf(p.kind).name+'」':P.displayName(p)+'　升至 '+p.level+' 级'}</span>`;
    clearTimeout(feedback);
    feedback=setTimeout(()=>flash.replaceChildren(),2450);
    sfx('fire');sfx('gold',260);
    if(BXY.UI.reduced)return;
    BXY.Motion.upgrade(root,727,421,p.glaze,max);
    anim(flash,[{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none',offset:.14},{opacity:1,offset:.86},{opacity:0}],{duration:2450,easing:'ease-out'});
    for(const b of $$('.at-stat [data-now]',root))
      anim(b,[{color:'#a7fce6',transform:'scale(1.26)'},{color:'#f7efdc',transform:'none'}],{duration:800,easing:'ease-out'});
  }

  const closeButton=`<button class="at-close" aria-label="关闭" data-v="close">${icon('close')}</button>`;
  const sheetTitle=(title,meta)=>`${closeButton}<header><h3>${title}</h3><span>${meta}</span></header>`;
  function abilities(p){
    const G=P.GLAZES[p.glaze], stats=P.stats(p), affixes=C.affixes(p);
    const yb=P.yaobianTrait(p), sk=P.skillOf(p.kind), ult=P.ultOf(p.kind);
    const sd=BXY.PorcelainData.skills[sk.id], ud=BXY.PorcelainData.skills[ult.id];
    const row=(key,value)=>`<div><dt>${key}</dt><dd>${value}</dd></div>`;
    const move=(label,item)=>item?row(label,`<b>${item.name}</b>${item.desc}`):'';
    const mod=m=>P.modText(m,P.KINDS[p.kind].role);
    const fire=P.KILN.FIRECARDS[p.fireCard];
    const oldMods=(p.cardMods||[]).map(mod);
    const origin=p.from==='master'?'师傅赠器':p.kilnNumber?'第 '+p.kilnNumber+' 窑 · '+(p.mainPiece?'主烧':'陪烧'):'窑场旧藏';
    const pages={
      stats:['属性',[
        row('器型',place(p)+' · '+role(p).name+'　　'+P.TIERS[p.star].name+' · '+p.star+' 星'),row('出处',origin),
        row('防御',stats.def+'　　法抗　'+stats.res+'%'),
        row('阻挡',(place(p)==='高台'?'不可阻挡':stats.block)+'　　出手间隔　'+stats.interval+' 秒'),
        row(G.name,P.traitText(p).desc),move('窑变奇能',yb)
      ].join('')],
      moves:['招式',[
        move('普攻',P.attackOf(p.kind)),move(sd.auto?'自动技能':'主动技能',sk),
        row('技力',sd.spCost+' 点，'+(sd.spBy==='attack'?'随攻击积累':'随时间恢复')),
        move('三级大招',ult),row('消耗',ud.cost+' 薪火　　冷却　'+ud.cooldown+' 秒')
      ].join('')],
      affix:['词条',[
        row('品级',P.GRADES[p.grade].name+'　　基础属性 ×'+P.GRADES[p.grade].k),
        ...affixes.map((m,i)=>row(!i&&C.rank(p)>=3?'凝神强化':'词条 '+(i+1),mod(m))),
        affixes.length?'':row('附加词条','无'),
        fire?row('火路牌',fire.name):p.fire&&p.fire!=='ping'&&P.FIRES[p.fire]?row('火法',P.FIRES[p.fire].name):'',
        oldMods.length?row('火路加成',oldMods.join('、')):'',
        p.caiBonus==='half'?row('彩烧','彩色发暗'):'',
        affixes.length?row('养器','凝神后首条词条增强，增益已计入属性。'):'',
        move('窑变奇能',yb)
      ].join('')]
    };
    modal(`<section class="at-sheet at-details">${sheetTitle(P.displayName(p),P.GRADES[p.grade].name+' · '+p.level+' 级')}
      <nav>${Object.entries(pages).map(([id,[tab]])=>`<button data-info="${id}">${tab}</button>`).join('')}</nav>
      <dl aria-live="polite"></dl></section>`,m=>{
      const tabs=$$('[data-info]',m);
      function change(id){
        for(const b of tabs)b.setAttribute('aria-pressed',String(b.dataset.info===id));
        const page=$('dl',m);page.innerHTML=pages[id][1];page.scrollTop=0;
      }
      for(const b of tabs)b.onclick=()=>{sfx('tok');change(b.dataset.info);};
      change('stats');tabs[0].focus({preventScroll:true});
    });
  }

  async function chooseGlaze(p){
    if(!C.canReglaze(p))return;
    let target=p.glaze;
    const marks=S.data.wallet.kilnMarks||0;
    const options=Object.entries(P.GLAZES).map(([id,g])=>{
      const next={...p,glaze:id};
      return `<button data-glaze-choice="${id}" aria-pressed="${id===p.glaze}" style="--ink:${COLORS[id]}">
        <img src="${unit(next)}" alt=""><b>${g.name}</b><span>${P.traitText(next).name}</span>
        ${id===p.glaze?'<em>原釉</em>':''}
      </button>`;
    }).join('');
    const result=await modal(`<section class="at-sheet at-glazes">
      ${sheetTitle('改釉　'+name(p),P.GRADES[p.grade].name+' · '+p.level+' 级')}
      <div class="at-showcase">${options}</div>
      <div class="at-effect" aria-live="polite"></div>
      <footer><div>须引火经过火印。品级、词条与养器进度保留。<small>持有 ${marks} 枚窑印，定色后扣除。</small></div>
        <button class="btn" data-kiln data-v="commit" disabled>${marks?'入窑 · 1 窑印':'窑印不足'}</button></footer>
    </section>`,m=>{
      const choices=$$('[data-glaze-choice]',m);
      function change(key) {
        target=key;
        for(const b of choices)b.setAttribute('aria-pressed',String(b.dataset.glazeChoice===key));
        const next={...p,glaze:key}, trait=P.yaobianTrait(next)||P.traitText(next);
        $('.at-effect',m).innerHTML=`<b>${trait.name}</b>${trait.desc}`;
        $('[data-kiln]',m).disabled=key===p.glaze||!marks;
      }
      for(const b of choices)b.onclick=()=>{sfx('tok');change(b.dataset.glazeChoice);};
      change(p.glaze);
      choices.find(b=>b.dataset.glazeChoice===p.glaze).focus({preventScroll:true});
    });
    if(result==='commit'&&BXY.Firing.reglazeBatch(S.data,p.id,target))
      go('kiln',{reglazeId:p.id,glaze:target});
  }

  async function openNurture(p){
    const rank=C.rank(p), current=p.mastery||0, marks=S.data.wallet.kilnMarks||0;
    const refire=C.canRefire(p), next=p.grade==='jingpin'?'窑变':'精品';
    const remaining=Math.max(1,3-(p.refires||0));
    const progress=['初启养器','解锁器物志','强化首条词条','登场特效','传世印与金座'];
    const mod=m=>P.modText(m,P.KINDS[p.kind].role);
    const preview=p.affixes?.length?
      `<p><b>凝神${rank>=3?'已生效':'预览'}</b>${mod(p.affixes[0])}　→　${mod(C.affixes({...p,mastery:C.thresholds[2]})[0])}</p>`:'';
    const due=remaining===1?'下次必得'+next:'至多再烧 '+remaining+' 次可晋为'+next;
    const result=await modal(`<section class="at-sheet at-growth">
      ${sheetTitle(P.displayName(p),P.GRADES[p.grade].name+(rank?' · '+C.stages[rank-1]:' · 复烧'))}
      ${rank?`<div class="at-progress">熟练度　<b>${current}${rank<5?' / '+C.thresholds[rank]:' · 已满阶'}</b><small>部署后，守住得 2 点，失守得 1 点。</small></div>
        <ol>${C.stages.map((stage,i)=>`<li class="${i<rank?'earned':''}" ${i===rank-1?'aria-current="step"':''}>
          <i></i><b>${stage}</b><span>${C.thresholds[i]} 点</span><small>${progress[i]}</small>
        </li>`).join('')}</ol>
        ${preview}<p><b>器物志</b>${rank>=2?C.story(p):'养至「通灵」后解锁。'}</p>`:''}
      ${refire?`<div class="at-promote"><strong>复烧　${due}</strong><span>每次至多晋一品，保留等级、词条与养器进度。</span>
        ${rank?'':'<span>晋为精品后，即可上场养器。</span>'}</div>
        <footer><div>持有 ${marks} 枚窑印<small>每次守窑胜利可得 1 枚。</small></div>
          <button class="btn" data-v="refire" data-refire ${marks?'':'disabled'}>${marks?'复烧 · 1 窑印':'窑印不足'}</button></footer>`:''}
    </section>`);
    if(result==='refire'&&BXY.Firing.refireBatch(S.data,p.id))go('kiln',{refireId:p.id});
  }

  function giftBook(){
    const d=S.data;
    const gifts=Object.entries(P.GIFTS).map(([kind,g])=>{
      const held=d.porcelains.find(p=>p.kind===kind), ready=P.canClaim(d,kind);
      const label=held?'查看藏品':ready?'收下赠器':'守住 '+g.level+' 后可领';
      const item={kind,glaze:g.glaze,level:1};
      return `<article>
        <img src="${unit(item)}" alt=""><b>${P.displayName(item)}</b><small>${place(item)} · ${role(item).name}</small>
        <p>${ready||held?g.quote:g.use}</p>
        <button data-gift="${kind}" class="btn ${ready?'':'ghost'}" ${held||ready?'':'disabled'}>${label}</button>
      </article>`;
    }).join('');
    modal(`<section class="at-sheet at-gifts">${sheetTitle('师傅赠器','周守诚')}<div>${gifts}</div></section>`,(m,close)=>{
      for(const b of $$('[data-gift]',m))b.onclick=()=>{
        const kind=b.dataset.gift;
        let item=d.porcelains.find(p=>p.kind===kind);
        if(!item){
          if(!P.canClaim(d,kind))return;
          S.mut(dd=>{item=P.claim(dd,kind);});
          if(!item)return;
          sfx('gold');toast(P.displayName(item)+'已入库。');
        }
        close(null);
        // 结算页也能直达赠器。留在本页刷新，避免领取时再次转场、重建三维展台。
        const list=$('[data-role]',root);
        if(!Array.from(list.options).some(o=>o.value===item.role))
          list.add(new Option(role(item).name,item.role));
        list.value=roleFilter='all';
        shelf='ready';selection.ready=item.id;
        $('.at-tabs [data-f=all] small',root).textContent=d.porcelains.filter(x=>x.level).length;
        const badge=$('[data-gifts] em',root);
        if(badge){
          const remaining=Object.keys(P.GIFTS).filter(k=>P.canClaim(d,k)).length;
          if(remaining)badge.textContent=remaining;else badge.remove();
        }
        refresh();
        $('.kugrid .card.sel',root)?.focus({preventScroll:true});
      };
    });
  }

  function leave(){
    life?.abort();++ticket;
    viewer?.dispose();viewer=null;trial?.destroy();trial=null;
    clearTimeout(pending);clearTimeout(feedback);pending=feedback=0;
    chosen=null;inventory=[];
  }
  BXY.UI.register('collection',{enter,leave});
})();
