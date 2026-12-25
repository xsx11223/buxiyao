// 挑坯。开匣、金光、卡片离匣、素坯转台共用一个可中止的时钟，只有抽取时会写一次结果。
(()=>{
  const { $, $$, h, pt, go, sfx, resBar, topLeft, toast, refreshRes }=BXY.UI,P=BXY.Porcelain;
  const K=window.KilnChamber;
  let end=null,rolling=false;
  const clamp=t=>Math.max(0,Math.min(1,t)),smooth=t=>(t=clamp(t),t*t*(3-2*t)),ease=(x,l,r)=>smooth((x-l)/(r-l));
  const TAU=Math.PI*2;
  function star(c,x,y,s){
    c.save();c.translate(x,y);c.beginPath();c.moveTo(0,-s);
    for(let i=0;i<4;i++){c.quadraticCurveTo(0,0,s,0);c.rotate(Math.PI/2);}
    c.fillStyle='#ffefb5';c.fill();c.restore();
  }
  function rings(c,x,y,r,t,k){
    c.save();c.translate(x,y);c.scale(r/300,r/300);c.globalAlpha=k;
    c.strokeStyle='#ffe6ac';c.lineWidth=1.7;
    for(let i=0;i<3;i++){c.beginPath();c.arc(0,0,265+16*i,0,TAU);c.stroke();}
    c.rotate(.12*t);c.lineWidth=1.3;
    for(let j=0;j<20;j++){c.rotate(Math.PI/10);c.beginPath();c.moveTo(-47,-277);c.quadraticCurveTo(-10,-278,0,-314);c.quadraticCurveTo(10,-278,47,-277);c.stroke();star(c,0,-282,5.3);}
    c.restore();
  }
  function sparks(c,x,y,heat,t,amount=22,size=1){
    if(heat<=0)return;c.save();c.globalCompositeOperation='lighter';
    for(let i=0;i<amount;i++){
      const phase=(t*(.55+.32*Math.sin(i))+i*.618)%1;
      const a=i*2.4+t*2+phase*2;
      const px=x+Math.cos(a)*(14+74*phase)*size,py=y-(25+195*phase)*size;
      const amp=heat*Math.sin(phase*Math.PI);
      K.spot(c,K.amber,px,py,18*size,14*size,amp*.47);
      star(c,px,py,(i%3?3:7)*size*amp);
    }
    c.restore();
  }
  function rates() {
    return '<div class="rates">'+P.rates().map(([star,r])=>
      '<div class="r'+star+'"><i></i>'+star+' 星 · '+P.TIERS[star].name+'<b>'+Math.round(r*100)+'%</b></div>').join('')+'</div>';
  }
  function rules() {
    const {firstTen,pity}=BXY.PorcelainData.gacha;
    const guarantees=firstTen.fixed.map(k=>P.KINDS[k].name).join('、');
    const roles=firstTen.perRole.map(k=>P.ROLES[k].name).join('、');
    BXY.UI.modal(`<div class="tp-rules"><h3>挑坯规则</h3>
      <p>首次十连免费，必得${guarantees}各一件，另含至少一件五星瓷坯。${roles}各一件，余下 ${firstTen.free} 件按常规概率获取。</p>
      ${rates()}
      <p>同星级内各器型等概率。连续 ${pity.sixAfter} 次未获六星，之后每次提高 ${Math.round(pity.sixStep*100)} 个百分点，直至获得六星。常备瓷坯不计入次数。</p>
      <div class="row"><button class="btn ghost" data-v="close">返回窑市</button></div></div>`);
  }
  const stars=k=>'<span aria-label="'+P.KINDS[k].star+' 星">'+'★'.repeat(P.KINDS[k].star)+'</span>';
  const number=n=>n.toLocaleString('zh-CN');
  const cost=n=>'<svg class="icon" aria-hidden="true"><use href="#i-ingot"/></svg>'+number(n);
  const catalog=()=>P.poolKinds().sort((a,b)=>P.KINDS[b].star-P.KINDS[a].star);
  function idleHTML(d) {
    const first=!d.gacha.firstTenDone, since=d.gacha.sinceSix, pi=P.pityInfo();
    const stock=!first&&d.levels['1-1']?.cleared;
    const rate=Math.round(P.sixRate(since)*100);
    const pity=pi && since<pi.sixAfter?'再挑 '+(pi.sixAfter-since)+' 件后提升':'';
    const kinds=first?BXY.PorcelainData.gacha.firstTen.fixed:catalog();
    const item=k=>{const p=P.KINDS[k];return `<button class="market-kind r${p.star}" data-kind="${k}" title="${p.name} · ${P.ROLES[p.role].name}">
      <img src="${P.portrait({kind:k,glaze:P.defaultGlaze(k),level:1})}" alt=""><span>${p.name}${first?stars(k):''}</span></button>`;};
    const ticket=(n,label,primary=false)=>{
      const value=n===1?P.COST.one:P.COST.ten, ok=d.wallet.silver>=value;
      return `<button class="btn${primary?'':' ghost'}" data-pull="${n}" ${ok?'':'disabled'} aria-label="${label}，${value} 银两${ok?'':'，余额不足'}">
        ${label}<small>${cost(value)}</small></button>`;
    };
    const supply=k=>{
      const p=P.KINDS[k], price=P.SUPPLIES[p.star];
      return `<button class="market-offer r${p.star}" data-offer="${k}" aria-pressed="false">
        <img src="${P.portrait({kind:k,level:1,glaze:P.defaultGlaze(k)})}" alt="">
        <b>${p.name}</b>${stars(k)}<em>${P.ROLES[p.role].name}</em><small>${cost(price)}</small></button>`;
    };
    return `<div class="idleui${first?' opening':''}">
      ${topLeft("窑市")}${resBar()}
      ${stock?`<nav class="market-tabs" aria-label="窑市">
        <button data-shop="draw" aria-pressed="true">挑坯</button>
        <button data-shop="stock" aria-pressed="false">常备</button>
      </nav>`:''}
      <div class="market-piece" aria-hidden="true"><img alt=""><div></div></div>
      <button class="market-detail" data-sample-info></button>
      <section class="market-buy" data-counter="draw">
        <div class="market-head"><h3>${first?'首窑赠坯':'随机挑坯'}</h3>
          <button class="market-policy" data-policy>规则<svg class="icon" aria-hidden="true"><use href="#i-book"/></svg></button></div>
        ${first?'<p class="pair-due">双瓶必得 · 另含五星瓷坯</p>':''}
        <div class="market-preview${first?' tp-pair':''}">${kinds.map(item).join('')}</div>
        ${first?'':`<p class="market-rate">下次六星 <b>${rate}%</b>${pity?'<em>'+pity+'</em>':''}</p>`}
        <div class="market-actions">${first?'<button class="btn" data-pull="10">免费领取 · 十件</button>':
          ticket(1,'挑一件',d.wallet.silver<P.COST.ten)+ticket(10,'挑十件',d.wallet.silver>=P.COST.ten)}</div>
      </section>
      ${stock?`<section class="market-buy" data-counter="stock" hidden>
        <div class="market-head"><h3>常备瓷坯</h3></div>
        <div class="market-list">${P.stockKinds().map(supply).join('')}</div>
        <div class="market-actions"><button class="btn" data-purchase></button></div>
      </section>`:''}
    </div>`;
  }
  function fitCounter(el,d){
    const space=$('.market-piece',el), image=$('img',space), mount=$('div',space);
    const life=new AbortController();
    let kind=null, stock=false, turntable, tick=0, sale=false;
    const release=()=>{life.abort();tick++;turntable?.dispose();turntable=null;};
    end=release;
    async function present(){
      const id=++tick;
      space.classList.remove('lit-up');
      if(!BXY.homeWare||life.signal.aborted)return;
      try{
        turntable ||= BXY.homeWare(mount,BXY.UI.reduced);
        const ready=await turntable.show({kind,glaze:'biscuit',grade:'zhengpin'}, {onTable:true});
        if(ready && id===tick && !life.signal.aborted)space.classList.add('lit-up');
      }catch(e){if(id===tick){turntable?.dispose();turntable=null;}}
    }
    const info=$('[data-sample-info]',el);
    info.onclick=()=>BXY.Guide.pieceInfo({kind,level:0});
    function select(k){
      kind=k;
      const p=P.KINDS[k];
      info.innerHTML=`<b>${p.name}坯</b><span>${p.star} 星 · ${P.ROLES[p.role].name}</span><svg class="icon" aria-hidden="true"><use href="#i-back"/></svg>`;
      image.src=P.portrait({kind:k,level:1,glaze:P.defaultGlaze(k)});
      for(const b of $$('[data-offer],[data-kind]',el))b.setAttribute('aria-pressed',String((b.dataset.offer||b.dataset.kind)===kind));
      if(stock){
        const buy=$('[data-purchase]',el),price=P.SUPPLIES[p.star],short=price-d.wallet.silver,full=d.porcelains.length>=10000;
        buy.innerHTML=full?'瓷器库已满':short>0?'尚缺 '+number(short)+' 银两':'购入'+p.name+'坯 <small>'+cost(price)+'</small>';
        buy.disabled=full||short>0;
      }
      present();
    }
    function tab(name){
      stock=name==='stock';
      for(const b of $$('[data-shop]',el))b.setAttribute('aria-pressed',String(b.dataset.shop===name));
      for(const section of $$('[data-counter]',el))section.hidden=section.dataset.counter!==name;
      select(stock?P.stockKinds()[0]:BXY.PorcelainData.gacha.firstTen.fixed[0]);
    }
    $$('[data-shop]',el).forEach(b=>b.onclick=()=>tab(b.dataset.shop));
    $$('[data-kind],[data-offer]',el).forEach(b=>b.onclick=()=>select(b.dataset.offer||b.dataset.kind));
    $('[data-policy]',el).onclick=rules;
    const buy=$('[data-purchase]',el);
    if(buy)buy.onclick=async()=>{
      if(!stock || sale || rolling || !el.isConnected)return;
      const choice=kind, name=P.KINDS[choice].name, price=P.SUPPLIES[P.KINDS[choice].star];
      sale=true;
      try{
        const ok=await BXY.UI.confirm('购入'+name+'坯','银两　'+number(d.wallet.silver)+'　→　'+number(d.wallet.silver-price),'购入');
        if(!ok || !el.isConnected || BXY.Save.data!==d)return;
        const p=P.buyStock(d,choice);
        if(!p){toast('未能购入，银两未扣除。');return;}
        BXY.Save.save();
        refreshRes(true);select(choice);
        const action=await BXY.UI.modal(`<div class="market-receipt"><img src="${P.portrait({kind:p.kind,glaze:P.defaultGlaze(p.kind),level:1})}" alt=""><h3>${name}坯已入库</h3></div>
          <div class="row"><button class="btn ghost" data-v="back">返回窑市</button><button class="btn" data-v="kiln">入窑烧制</button></div>`);
        if(action==='kiln' && el.isConnected)go('kiln',{focusId:p.id});
      }finally{sale=false;}
    };
    tab('draw');
    if(!BXY.homeWare)window.addEventListener('bxy-battle-ready',present,{once:true,signal:life.signal});
  }

  function build(el) {
    const d = BXY.Save.data;
    el.innerHTML = `<div class="world"><div class="bgw"><img class="bg" src="assets/ui/bg/yaoshi.webp" alt=""></div><div class="shade"></div><div class="dim"></div>
      <div class="sags"></div><div class="cards"></div></div>
      ${idleHTML(d)}<div class="flash"></div>
      <div class="resui" hidden><div class="topl"><button class="round glassy" data-back="home" aria-label="返回"><svg class="icon back"><use href="#i-back"/></svg></button></div><div class="reveal-title"><h2>开坯</h2><p></p></div>
        <div class="tp-res-btns"><button class="btn ghost" data-codex>图鉴</button><button class="btn ghost" data-again>再挑十件</button><button class="btn" data-tokiln>前往烧窑</button></div></div>
      <button class="skip glassy" style="display:none">略过动画　›</button>
      <div class="show" hidden></div>`;
    $$("[data-pull]", el).forEach(b => b.addEventListener("click", e => pull(el, +b.dataset.pull, pt(e))));
    fitCounter(el,d);
  }


  function pull(el,n){
    if(rolling || !el.isConnected)return;
    const d=BXY.Save.data;
    const rng=BXY.Save.trial&&!d.gacha.firstTenDone&&n===10?BXY.Firing.rngOf(37,'trial'):undefined;
    const r=P.commitPull(n,rng);
    if(r.error){toast(r.error);return;}
    rolling=true;refreshRes(true);play(el,r.items,r.free);
  }
  function play(el,items,free){
    end?.();
    const idle=$('.idleui',el),world=$('.world',el),box=$('.cards',el),res=$('.resui',el),show=$('.show',el),skip=$('.skip',el),n=items.length;
    const six=items.filter(p=>p.star===6);
    // 工序切换后移出布局及焦点顺序，防止画面淡入时保留上一页的交互层。
    idle.hidden=true;res.hidden=true;show.hidden=true;show.classList.remove('on');box.replaceChildren();el.classList.add('kf-open');
    const air=h('div','kf-pull'),sky=document.createElement('canvas'),stars=document.createElement('canvas'),mount=h('div','kf-turn');
    for(const m of [sky,stars]){m.width=1600;m.height=900;}
    air.append(sky,mount,stars);world.insertBefore(air,box);
    const back=sky.getContext('2d'),c=stars.getContext('2d'),reduced=BXY.UI.reduced;
    let stage;
    try{if(BXY.kilnStage && !reduced)stage=BXY.kilnStage(mount,false);}catch{}
    const colors={3:'#cfdfeb',4:'#70c8fd',5:'#ebb08d',6:'#ffca60'};
    let closed=false,raf=0,last=performance.now(),t=0,idx=-1,phase='draw';
    const pos=i=>n===1?[800,631,232]:[800+(i%5-2)*222,i<5?416:698,154];
    const cards=items.map((p,i)=>{
      const card=BXY.Card.el(p,{w:n===1?240:168,flip:true,isNew:p.isNew});
      const x=n===1?680:316+(i%5)*200,y=n===1?225:151+Math.floor(i/5)*288;
      card.style.cssText+=';position:absolute;left:'+x+'px;top:'+y+'px;opacity:0;pointer-events:none';
      box.append(card);card.setAttribute('role','button');card.setAttribute('aria-label',p.star+'星'+P.KINDS[p.kind].name+'坯，查看详情');
      card.onclick=()=>{if(phase==='done')BXY.Guide.pieceInfo(p);};
      card.onkeydown=e=>{if((e.key==='Enter'||e.key===' ')&&!e.repeat){e.preventDefault();card.click();}};
      return {card,face:$('.fl',card),x:x+(n===1?120:84),y:y+(n===1?195:137),lift:false,sound:false};
    });
    function release(){
      cancelAnimationFrame(raf);air.remove();stage?.destroy();stage=null;
    }
    end=()=>{closed=true;release();};
    function done(){
      if(closed||phase==='done')return;
      phase='done';rolling=false;release();end=null;
      show.hidden=true;show.classList.remove('on');show.onclick=null;show.replaceChildren();skip.style.display='none';
      box.style.visibility='visible';res.hidden=false;
      for(const {card,face} of cards){card.tabIndex=0;card.style.opacity=1;card.style.pointerEvents='auto';card.style.transform='';face.style.transform='rotateY(180deg)';card.classList.add('shown');}
      $('.reveal-title p',res).textContent=n+' 件入库';
      const again=$('[data-again]',res), cost=n===10?P.COST.ten:P.COST.one;
      again.textContent=(n===10?'再挑十件':'再挑一件')+' · '+cost+' 银两';
      again.hidden=BXY.Save.data.wallet.silver<cost || BXY.Save.data.porcelains.length+n>10000;
      // 减弱动效时会立即返回结果页。阻止同一次双击、按键连发再次扣款。
      const shown=performance.now();
      again.onclick=e=>{
        if(e.detail>1 || performance.now()-shown<450)return;
        pull(el,n);
      };
      again.onkeydown=e=>{if(e.repeat && (e.key==='Enter'||e.key===' '))e.preventDefault();};
      $('[data-tokiln]',res).onclick=e=>go('kiln',n===1?{focusId:items[0].id}:{},pt(e));
      if(free)BXY.Guide.afterFirstPull(el);
      $('[data-tokiln]',res).focus({preventScroll:true});
      if(!reduced)res.animate([{opacity:0},{opacity:1}],{duration:260});
    }
    function hero(){
      if(++idx>=six.length){done();return;}
      phase='hero';t=reduced?2.5:0;
      const p=six[idx],k=P.KINDS[p.kind];
      box.style.visibility='hidden';show.hidden=false;show.classList.add('on');show.style.opacity=1;
      show.innerHTML='<div class="kf-gold"><b>御窑坯　·　'+P.ROLES[k.role].name+'</b><h2>'+k.name+'坯</h2><div class="bigstars">'+BXY.Card.STARS(p.star)+'</div>'+
       '<button class="btn">'+(idx+1===six.length?'查看全部':'下一件')+'　›</button></div>';
      if(!stage){const img=h('img','kf-alt');img.src=P.cardArt(p.kind);show.append(img);}
      show.onclick=()=>{if(t<1.24)t=1.45;else hero();};
      skip.style.display='none';$('button',show).focus({preventScroll:true});sfx('gold');
      drawHero();
    }
    function drawHero(){
      const p=six[idx],f=ease(t,0,1.04),lift=Math.sin(Math.PI*f);
      back.clearRect(0,0,1600,900);c.clearRect(0,0,1600,900);
      const x=560-f*123,y=713-f*43;
      K.spot(back,K.amber,456,435,680,700,.49);
      K.spot(back,K.sun,456,435,387,385,.32);
      rings(back,442,424,246+68*f,t,.88*f);
      const pulse=ease(t,.28,.57)*(1-ease(t,.57,1.32));
      stage?.pose([{slot:0,x,y,size:326+153*f,stand:f,jar:1-ease(t,.26,.79),cover:1-ease(t,.06,.32),lift:.39*lift,pitch:.06*lift,piece:{...p,glaze:'biscuit'}}],null,.4*pulse);
      K.spot(c,K.sun,x,412,442,441,.4*pulse);
      sparks(back,439,768,.8,t,58,3.81);
      sparks(c,446,730,.22,t,14,3.17);
      const text=$('.kf-gold',show),u=ease(t,.51,1.15);
      text.style.opacity=u;text.style.transform='translateX('+((1-u)*42)+'px)';
      $$('.bigstars i',text).forEach((a,j)=>{const s=ease(t,.82+j*.071,1.12+j*.071);a.style.opacity=s;a.style.transform='scale('+(1+.7*(1-s))+')';});
    }
    const finish=n===1?3.08:4.54;
    function drawLot(){
      const shots=[];
      back.clearRect(0,0,1600,900);c.clearRect(0,0,1600,900);
      const reveal=ease(t,0,.55);
      rings(back,800,448,330+28*reveal,t,.29*reveal);
      for(const [i,p] of items.entries()){
        const [x,y,s]=pos(i),delay=i*.085,a=t-delay,up=ease(a,0,.45),open=ease(a,.56,1.12),fly=ease(a,1.02,1.98),entry=cards[i];
        const heat=ease(a,.44,.97)*(1-ease(a,1.22,1.98));
        const yy=y+77*(1-up)-17*Math.sin(up*Math.PI);
        if(a>.63&&!entry.lift){entry.lift=true;if(i%2===0)sfx('rim');}
        if(fly<1&&up>.02)shots.push({slot:i,x,y:yy,size:s*(.48+.52*up)*(1-.85*fly),pitch:.104,jar:1,stand:0,cover:1-open,tilt:.062*(1-up)});
        if(heat>0){
          back.save();back.globalCompositeOperation='lighter';
          const hue=colors[p.star],h=s*1.5*heat,ty=y-s*.82;
          back.translate(x,ty);back.scale(s*.66,h);
          const g=back.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,hue+'d5');g.addColorStop(.42,hue+'52');g.addColorStop(1,hue+'00');
          back.fillStyle=g;back.fillRect(-1,-1,2,1.25);
          for(let j=-4;j<=4;j++){
            const dx=j*.14+.033*Math.sin(t*6+i+j);
            const sweep=back.createLinearGradient(0,0,0,-.9);sweep.addColorStop(0,hue+'8c');sweep.addColorStop(1,hue+'00');
            back.fillStyle=sweep;back.beginPath();back.moveTo(dx-.04,0);back.lineTo(dx*1.28,-1);back.lineTo(dx*1.23+.17,-1);back.lineTo(dx+.05,0);back.fill();
          }
          back.restore();
          K.spot(c,p.star>=5?K.sun:K.amber,x,ty,150,71,heat*.84);
          sparks(c,x,ty+23,heat,t+i,18);
        }
        const {card,face}=entry;
        const v=ease(t,2.01+i*.117,2.54+i*.117);
        const dx=x-entry.x,dy=y-s*.86-entry.y,curve=Math.sin(Math.PI*fly);
        card.style.transform='perspective(1100px) translate('+(dx*(1-fly)+curve*(x-800)*.121)+'px,'+(dy*(1-fly)-129*curve)+'px) rotateZ('+((i%2?9:-9)*curve)+'deg) rotateX('+(-42*(1-fly))+'deg) scale('+(.17+.83*fly+.125*curve)+')';
        card.style.opacity=ease(a,1.03,1.42);
        face.style.transform='rotateY('+(180*v+Math.sin(Math.PI*v)*9)+'deg)';
        if(v>.49&&!entry.sound){entry.sound=true;card.classList.add('shown');if(i%2===0)sfx('flip');}
      }
      stage?.pose(shots,null,.24);
      air.style.opacity=1-ease(t,finish-.72,finish-.14);
      if(t>=finish){air.style.opacity=1;hero();}
    }
    let prevFrame=-1;
    function draw(now){
      if(closed||phase==='done')return;
      raf=requestAnimationFrame(draw);if(document.hidden){last=now;return;}
      if(now-prevFrame<17)return;prevFrame=now;
      t+=Math.max(0,Math.min(.09,(now-last)/1000));last=now;
      if(phase==='hero'){if(!reduced)drawHero();}else drawLot();
    }
    skip.style.display='';skip.onclick=done;
    if(reduced)done();else{skip.focus({preventScroll:true});raf=requestAnimationFrame(draw);sfx('pick');}
  }
  function enter(el){
    rolling=false;build(el);
  }
  BXY.UI.register('gacha',{enter,leave(){end?.();end=null;rolling=false;}});
})();
