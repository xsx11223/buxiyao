// 同一章共用一幅窑场。关卡图标直接进入编队，鼠标悬停或键盘聚焦时只切换下方军情。
(function () {
  'use strict';
  const { $, $$, go, pt, sfx, topLeft, resBar, toast, shake } = BXY.UI;
  const lock = '<svg class="route-lock" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';
  const stars = n => '<span class="route-stars" aria-hidden="true">'+[1,2,3].map(i=>`<i class="${i<=n?'lit-star':''}">★</i>`).join('')+'</span>';
  const covers = { '1-1':'youshuang', '1-2':'feihuiya', '1-3':'dongxiabing', '2-1':'niwa', '2-2':'linpi', '2-3':'sunjiang', '2-4':'shimo' };
  // 坐标为足下的光圈。控制点随场景起伏，避免穿过关名、星级和顶栏。
  const trails = {
    1: [[266,515], [774,406,'C480 562 541 343'], [1315,504,'C987 467 1023 558']],
    2: [[211,514], [587,400,'C376 578 383 340'], [1001,516,'C783 454 767 583'], [1372,443,'C1170 460 1137 386']]
  };
  let returnTrip;

  function stageInfo(L, d, mode) {
    const exam = mode==='ordeal', rule = exam ? BXY.Ordeal.rule(L.id) : null;
    const open = BXY.UI.levelPlay(L.id) && (!exam || BXY.Ordeal.unlocked(d,L.id));
    const record = (exam ? d.ordeals : d.levels)?.[L.id];
    const need = L.need && BXY.UI.level(L.need);
    const reason = exam ? `正篇 ${L.no} 获得三星后开放` : need ? `守住 ${need.no}「${need.name}」后开放` : '关卡暂未开放';
    const desc = rule?.desc || (L.id==='2-4' ? '重装拦截石魔，集火打断夺火' : L.desc);
    return { L, open, reason, record, title:rule?.name || L.name, desc };
  }
  function marker({L, open, record, title, desc, reason}, [x,y]) {
    const progress = record?.stars || 0;
    const label = open ? `${progress} 星，${desc}，前往编队` : reason;
    return `<button class="route-node${!open?' is-locked':''}${L.id==='2-4'?' is-boss':''}" style="left:${x}px;top:${y}px"
        data-lv="${L.id}" data-hit data-quiet aria-disabled="${!open}" aria-label="${L.no} ${title}，${label}">
      <span class="route-aura"></span>
      <img class="route-enemy" src="assets/ui/enemy/${covers[L.id]}.webp" alt="" draggable="false">
      <span class="route-label"><span>${L.no}</span><b>${title}</b>${L.id==='2-4'?'<i class="dp-stamp">首领</i>':''}</span>
      ${open?stars(progress):lock}
    </button>`;
  }
  function routeLine(points, infos) {
    return `<svg class="route-line" viewBox="0 0 1600 900" fill="none" aria-hidden="true">${points.slice(1).map(([x,y,curve],i)=>{
      const [a,b] = points[i];
      const path = `M${a} ${b}${curve} ${x} ${y}`;
      return `<g class="${infos[i+1].open?'':'pending'}"><path d="${path}"/><path d="${path}"/></g>`;
    }).join('')}</svg>`;
  }

  function enter(el, params={}) {
    const d=BXY.Save.data, now=BXY.UI.levelNow(), UI=BXY.UI;
    if(returnTrip?.save===d && !Object.keys(params).length) params=returnTrip;
    returnTrip=null;
    const chapters=UI.CHAPTERS.filter(c=>!c.soon);
    let chapter=chapters.find(c=>c.id===params.chapter)?.id || UI.chapterOf(now).id;
    let mode=params.mode==='ordeal'?'ordeal':'normal', active;
    el.innerHTML=`<div class="route-land"></div><div class="route-wash"></div>
      ${topLeft('出战','Sortie')}${resBar()}
      <div class="route-nav">
        <div class="route-chapters" role="group" aria-label="选择章节"></div>
        <div class="route-modes" role="group" aria-label="战斗模式">
          <button data-mode="normal">正篇</button><button data-mode="ordeal">峻考</button>
        </div>
        <button data-drill data-hit><svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true"><path d="M13 25C4 25 1 17 6 10q0 5 3 5c-1-4 6-7 4-13 8 5 4 7 7 10l2-4c5 11 1 17-6 17"/><path d="M14 25c-5-3-3-6 1-11 0 4 6 7 1 11"/></svg>合火试阵${d.flags.volleyDone?'<i aria-label="已通过">✓</i>':''}</button>
      </div>
      <div class="route-board"></div>
      <footer class="route-foot">
        <div class="route-brief" aria-live="polite"></div>
        <button class="btn" data-march>前往编队<svg class="icon" aria-hidden="true"><use href="#i-go"/></svg></button>
      </footer>`;
    const field=$('.route-board',el), index=$('.route-chapters',el), march=$('[data-march]',el);
    function marchTo(info, e) {
      if(!info.open){
        sfx('miss');
        shake($(`[data-lv="${info.L.id}"] .route-label`,field),5,220);
        toast(info.reason);
        return;
      }
      const point=e.detail ? pt(e) : undefined;
      if(point)UI.burst(point.x,point.y,{count:9,dist:48});
      sfx('tok');
      BXY.Save.mut(save=>{ save.lastLevel=info.L.id; });
      go('team',{levelId:info.L.id,from:'stages',mode},point);
    }
    function preview(info) {
      if(active===info)return;
      active=info;
      const {L,desc,open,reason,record}=info;
      for(const btn of $$('[data-lv]',field)){
        const selected=btn.dataset.lv===L.id;
        btn.classList.toggle('preview',selected);
        btn.setAttribute('aria-current',String(selected));
      }
      const reward=mode==='ordeal' ? record?.cleared?'峻考已通过':'首次通过获 2 枚窑印' : '';
      const sub=open ? [UI.levelLine(L.id,mode),reward].filter(Boolean).join('　·　') : reason;
      $('.route-brief',el).innerHTML=`<b>${desc}</b><span>${sub}</span>`;
      march.disabled=!open;
      march.setAttribute('aria-label',open?`${L.no} ${info.title}，前往编队`:reason);
    }
    function render(preferred) {
      const C=UI.chapter(chapter), exam=mode==='ordeal';
      const infos=UI.levelsInChapter(chapter).map(l=>stageInfo(l,d,mode));
      const points=trails[chapter];
      el.classList.toggle('show-ordeals',exam);
      $('.route-land',el).style.backgroundImage=`url("${C.art}"),url("assets/battle/l${chapter}_bg.webp")`;
      index.innerHTML=chapters.map(c=>{
        const list=UI.levelsInChapter(c.id);
        const got=list.reduce((n,l)=>n+(exam ? Number(!!d.ordeals?.[l.id]?.cleared) : d.levels[l.id]?.stars||0),0);
        const total=`${got}/${list.length*(exam?1:3)}`, unlocked=UI.chapterOpen(c.id);
        const stat=unlocked ? `<small>${exam?'通过':'★'} ${total}</small>` : lock;
        const label=unlocked ? (exam?'已通过':'星数')+total : '未解锁';
        return `<button data-ch="${c.id}" data-hit aria-pressed="${c.id===chapter}" aria-label="${c.no} ${c.name}，${label}">
          <i class="dp-stamp">${c.season}</i>${c.name}${stat}</button>`;
      }).join('');
      for(const btn of $$('[data-mode]',el))btn.setAttribute('aria-pressed',String(btn.dataset.mode===mode));
      field.innerHTML=routeLine(points,infos)+infos.map((info,i)=>marker(info,points[i])).join('');
      const nodes=$$('[data-lv]',field);
      nodes.forEach((node,i)=>{
        const info=infos[i];
        node.onpointerenter=e=>{if(e.pointerType!=='touch')preview(info);};
        node.onfocus=()=>preview(info);
        node.onclick=e=>{preview(info);marchTo(info,e);};
        node.onkeydown=e=>{
          const step={ArrowLeft:-1,ArrowRight:1}[e.key];
          if(step){e.preventDefault();nodes[(i+step+nodes.length)%nodes.length].focus({preventScroll:true});}
        };
      });
      const first=infos.find(x=>x.L.id===preferred && x.open)
        || (exam ? infos.find(x=>x.open&&!x.record?.cleared) : infos.find(x=>x.L.id===now&&x.open))
        || infos.find(x=>x.open) || infos[0];
      preview(first);
    }
    index.onclick=e=>{
      const btn=e.target.closest('[data-ch]');
      if(!btn||chapter===Number(btn.dataset.ch))return;
      chapter=Number(btn.dataset.ch);
      sfx('flip');render();
      $(`[data-ch="${chapter}"]`,index).focus({preventScroll:true});
    };
    for(const btn of $$('[data-mode]',el))btn.onclick=()=>{
      if(mode===btn.dataset.mode)return;
      mode=btn.dataset.mode;
      sfx('flip');render();
    };
    $('[data-codex]',el).addEventListener('click',()=>{returnTrip={save:d,chapter,mode,levelId:active.L.id};});
    $('[data-drill]',el).onclick=e=>go('volley',{chapter,returnMode:mode},pt(e));
    march.onclick=e=>marchTo(active,e);
    render(params.levelId);
  }
  BXY.UI.register('stages',{enter});
})();
