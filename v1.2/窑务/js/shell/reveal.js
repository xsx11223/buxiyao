// 窑变演出只读本次烧成结果。开匣、跳过和切换展品均不再结算。
(function () {
  'use strict';
  const { h, $, $$, stage, sfx, reduced } = BXY.UI;
  const P = BXY.Porcelain;
  const glazes = {
    qinghua:  ['#8dc8f7','#123756','落笔时只画了一枝，出窑时，釉下竟多开了一朵花。'],
    tonghong: ['#ff9f73','#622819','窑火已熄，釉里还留着最后一缕火光。'],
    tonglv:   ['#96e4c7','#134641','转过这道光，便能看见孔雀尾羽上的翠色。'],
    yingqing: ['#c2f5f0','#214959','这一声轻响，像春水破冰。整场冬雪，都藏在釉里了。']
  };
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=(t,a,b)=>{const x=clamp((t-a)/(b-a));return x*x*(3-2*x);};
  const picture=p=>P.img(p).replace('/porcelain/','/unit/');
  const flag=p=>'reveal_'+p.kind+'_'+p.glaze;
  const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');

  // 四种釉各自的釉纹。沿盘心伸展，留出器身和底座的位置。
  function rosette(id){
    const motif={
      qinghua:'<path d="M0 -148Q-66 -237 0 -296Q29 -321 47 -304Q55 -296 39 -290M-24 -226Q-44 -269 -90 -267M-13 -273Q-28 -282 -48 -283"/>'+
        '<path fill="currentColor" fill-opacity=".38" d="M-29 -241Q-21 -259 -4 -252Q-6 -243 -29 -241M-16 -272Q-12 -292 -29 -299Q-31 -279 -16 -272"/>'+
        '<g transform="translate(0 -296)">'+repeat(5,j=>'<ellipse transform="rotate('+j*72+')" cy="-13" rx="9" ry="14" fill="currentColor" fill-opacity=".24"/>')+'<circle r="4" fill="#ffdf97"/></g>',
      tonghong:'<path fill="currentColor" fill-opacity=".19" d="M3 -191Q-45 -225 -10 -270Q-25 -239 4 -236C-26 -291 56 -294 16 -332C73 -300 21 -270 29 -245Q39 -261 51 -265Q56 -210 3 -191Z"/>'+
        '<path d="M5 -178Q-15 -222 15 -239Q9 -224 25 -213Q43 -235 35 -253"/>',
      tonglv:'<path d="M0 -152Q-3 -221 0 -290C-73 -261 -38 -318 0 -327C38 -318 73 -261 0 -290Z"/>'+
        '<path fill="currentColor" fill-opacity=".5" d="M0 -268C-54 -281 -10 -330 0 -308C26 -325 47 -279 0 -268Z"/>'+
        '<ellipse cy="-289" rx="12" ry="15" fill="#154166" stroke="#ffe195"/>'+
        repeat(6,j=>'<path d="M0 '+(-182-j*13)+'q-33 -10 -39 -32M0 '+(-182-j*13)+'q33 -10 39 -32"/>'),
      yingqing:'<path d="M0 -164L8 -220L0 -256V-331M7 -223L59 -264L69 -299M59 -264L106 -263M0 -256L-41 -279L-53 -309M-41 -279L-82 -280M-16 -258L-40 -213M0 -291L-23 -311M0 -291L23 -311M0 -318L11 -327M0 -318L-11 -327"/>'+
        '<path d="M0 -330L4 -338L0 -345L-4 -338Z" fill="white"/>'
    };
    const count={qinghua:12,tonghong:20,tonglv:17,yingqing:10}[id];
    return '<svg viewBox="-360 -360 720 720" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="1.6">'+
      '<circle r="328" stroke="#e6bd78" opacity=".5"/><circle r="334" stroke-dasharray="1 8" stroke-width="4"/><circle r="259" stroke="#e6bd78" opacity=".3"/>'+
      repeat(count,i=>'<g transform="rotate('+i*360/count+')">'+motif[id]+'</g>')+'</svg>';
  }
  function open(page,items,done){
    const list=items.filter(p=>p.grade==='yaobian').sort((a,b)=>Number(!!b.mainPiece)-Number(!!a.mainPiece)||b.star-a.star);
    if(!list.length){done('continue',items[0]);return;}
    if($('.yr-reveal',stage))return;
    const previous=document.activeElement,wasInert=page.inert;
    const box=h('section','yr-reveal',`
      <div class="yr-aura"></div><div class="yr-ornament"></div>
      <div class="yr-model" aria-hidden="true"></div><div class="yr-seam"></div>
      <div class="yr-rays" aria-hidden="true">${repeat(42,i=>`<i style="--angle:${i*137.5}deg;--reach:${208+i*47%272}px;--lag:${i%11*.072}s"></i>`)}</div>
      <div class="yr-calligraphy" aria-hidden="true">窑变</div>
      <div class="yr-whisper"><b>周守诚</b>且慢，匣中有声。</div>
      <button class="yr-skip" data-yr="skip">略过动画　›</button>
      <div class="yr-result" hidden>
        <div class="yr-copy" aria-live="polite"></div>
        <div class="yr-actions">
          <button data-yr="demo">三维试招</button><button data-yr="keep">设为镇窑器</button><button data-yr="team">加入编队</button>
        </div>
        <div class="yr-choose"></div>
        <div class="yr-footer">
          <img src="assets/ui/npc/zhou_shoucheng.webp" alt="">
          <div><b>周守诚</b><p></p></div>
          <button data-yr="continue">继续　›</button>
        </div>
      </div>`);
    box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','窑变揭晓');
    box.classList.toggle('yr-many',list.length>1);
    page.inert=true;
    stage.insertBefore(box,$('#toast',stage));
    const host=$('.yr-model',box),ornament=$('.yr-ornament',box),skip=$('.yr-skip',box);
    const result=$('.yr-result',box),actions=$('.yr-actions',box),chooser=$('.yr-choose',box);
    const flags=BXY.Save.data.flags;
    const short=!!flags[flag(list[0])];
    let model,frame,closed=false,ready=false,p=list[0],last=0,time=short?3.65:0;
    let fallback=false;
    function fallbackModel(){
      if(fallback||closed)return;
      fallback=true;
      model?.destroy();model=null;
      host.innerHTML='<img class="yr-jar" src="assets/ui/misc/jar.webp" alt=""><img class="yr-ware" alt="">';
      $('.yr-ware',host).src=picture(p);
      pose(ready?5:time);
    }
    function pose(t){
      const focus=ease(t,3.45,4.72), lift=ease(t,1.4,2.55), lid=1-ease(t,1.02,1.92);
      const jar=1-ease(t,1.82,2.91), size=356+64*lift-(list.length>1?33*focus:0);
      const y=646-(list.length>1?103:37)*focus;
      const x=800-382*focus+(t<1.21?Math.sin(44*t)*ease(t,0,1.15)*3:0);
      const rise=.49*Math.sin(lift*Math.PI);
      if(model)model.pose([{slot:0,size,x,y,piece:p,stand:.88*(1-jar),jar,cover:lid,lift:rise,
        tilt:lid*.012*Math.sin(t*33),pitch:.04*lift}],null,.85*Math.sin(lift*Math.PI));
      else if(fallback){
        const ware=$('.yr-ware',host),clay=$('.yr-jar',host);
        Object.assign(ware.style,{left:x+'px',top:(y-size*(1+rise))+'px',height:size+'px',width:size+'px',opacity:lift});
        Object.assign(clay.style,{left:x+'px',top:(y-400+95*lift)+'px',opacity:jar});
      }
      box.style.setProperty('--yr-x',x+'px');
      box.style.setProperty('--yr-lit',ease(t,.1,.9)*(1-ease(t,1.05,1.5)));
      ornament.style.opacity=ease(t,1.66,2.85)*.79;
      ornament.style.transform='scale('+(.41+.59*ease(t,1.4,3.1))+')';
    }
    function show(i){
      p=list[i];
      const [tone,ink,words]=glazes[p.glaze],gift=P.yaobianTrait(p),role=P.KINDS[p.kind].role;
      box.dataset.glaze=p.glaze;
      box.style.setProperty('--yr-tint',tone);box.style.setProperty('--yr-ink',ink);
      ornament.innerHTML=rosette(p.glaze);
      const fresh=!flags[flag(p)];
      $('.yr-copy',box).innerHTML=`
        <div class="yr-overline">${fresh?'初次烧成':'再逢窑变'}　·　${P.ROLES[role].name}　<span>${'★'.repeat(p.star)}</span></div>
        <h2>${P.displayName(p)}<small>窑变</small></h2>
        <div class="yr-gift"><small>专属奇能</small>${gift.name}</div>
        <p>${gift.desc}。</p>
        <div class="yr-affix">${BXY.Craft.affixes(p).map(m=>'<span>'+P.modText(m,role)+'</span>').join('')}</div>`;
      $('.yr-footer p',box).textContent=words;
      $('[data-yr=keep]',actions).disabled=BXY.Save.data.showpiece===p.id;
      $('[data-yr=team]',actions).disabled=BXY.Save.data.team.includes(p.id);
      if(fallback)$('.yr-ware',host).src=picture(p);
      if(list.length>1){
        if(!chooser.children.length)chooser.innerHTML=list.map((x,j)=>`<button data-piece="${j}" aria-label="${P.displayName(x)}"><img src="${picture(x)}" alt=""></button>`).join('');
        $$('button',chooser).forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
      }
      if(ready){pose(5);markSeen();}
    }
    function markSeen(){
      if(!flags[flag(p)])BXY.Save.mut(d=>{d.flags[flag(p)]=true;});
    }
    function reveal(){
      if(ready||closed)return;
      ready=true;cancelAnimationFrame(frame);pose(5);
      markSeen();skip.hidden=true;result.hidden=false;
      box.classList.add('yr-ready');
      $('[data-yr=continue]',box).focus({preventScroll:true});
    }
    function animate(now){
      if(closed||ready)return;
      const before=time;
      if(last&&!document.hidden)time+=Math.min(.1,(now-last)/1000);
      last=now;
      if(before<1.02&&time>=1.02)sfx('lid');
      if(before<1.88&&time>=1.88){sfx('whoosh');box.classList.add('yr-burst');}
      if(before<2.75&&time>=2.75){sfx('spirit');box.classList.add('yr-title');}
      if(time>=4.74){reveal();return;}
      pose(time);frame=requestAnimationFrame(animate);
    }
    function close(action){
      if(closed)return;
      closed=true;
      cancelAnimationFrame(frame);watch.disconnect();
      model?.destroy();box.remove();page.inert=wasInert;
      if(previous?.isConnected)previous.focus({preventScroll:true});
      if(action)done(action,p);
    }
    const watch=new MutationObserver(()=>{if(!page.isConnected||!box.isConnected)close();});
    watch.observe(stage,{childList:true});
    box.onclick=e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled)return;
      if(!ready){reveal();sfx('chime');return;}
      if(b.dataset.piece!=null){show(+b.dataset.piece);sfx('rim');return;}
      if(b.dataset.yr)close(b.dataset.yr);
    };
    box.onkeydown=e=>{
      if(e.key==='Escape'){e.preventDefault();ready?close('continue'):reveal();}
      if(e.key==='Tab'){
        const targets=$$('button:enabled',box).filter(b=>b.offsetWidth);
        if(!targets.length)return;
        e.preventDefault();
        const i=targets.indexOf(document.activeElement);
        targets[(i+(e.shiftKey?-1:1)+targets.length)%targets.length].focus({preventScroll:true});
      }
    };
    host.addEventListener('kiln-fallback',fallbackModel,{once:true});
    show(0);
    try { model=BXY.kilnStage?.(host,reduced); } catch { /* 非 WebGL 环境保留釉色、奇能和操作 */ }
    if(!model)fallbackModel();
    if(reduced){reveal();sfx('chime');}
    else{
      if(short){box.classList.add('yr-burst','yr-brief');sfx('gold');}
      else sfx('rim');
      skip.focus({preventScroll:true});frame=requestAnimationFrame(animate);
    }
  }
  BXY.Reveal={open};
})();
