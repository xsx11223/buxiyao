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
      ${first ? BXY.UI.masterHTML("先挑十件坯。每窑最多烧四件，剩下的留在坯架上。") : ""}</div>`;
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
    $$("[data-pull]", el).forEach(b => b.addEventListener("click", e => pull(el, +b.dataset.pull, pt(e))));
    $$(".kinds [data-kind]", el).forEach(k => k.addEventListener("click", () => BXY.Guide.pieceInfo({ kind: k.dataset.kind, level: 0 })));
  }


  function pull(el,n){
    if(rolling)return;
    const d=BXY.Save.data;
    const rng=BXY.Save.trial&&!d.gacha.firstTenDone&&n===10?BXY.Firing.rngOf(37,'trial'):undefined;
    const r=P.commitPull(n,rng);
    if(r.error){toast(r.error);return;}
    rolling=true;refreshRes(true);play(el,r.items);
  }
  function play(el,items){
    end?.();
    const idle=$('.idleui',el),world=$('.world',el),box=$('.cards',el),res=$('.resui',el),show=$('.show',el),skip=$('.skip',el),n=items.length;
    const six=items.filter(p=>p.star===6);
    idle.style.visibility='hidden';res.style.visibility='hidden';show.classList.remove('on');box.replaceChildren();el.classList.add('kf-open');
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
      box.append(card);card.onclick=()=>{if(phase==='done')BXY.Guide.pieceInfo(p);};
      return {card,face:$('.fl',card),x:x+(n===1?120:84),y:y+(n===1?195:137),lift:false,sound:false};
    });
    function release(){
      cancelAnimationFrame(raf);air.remove();stage?.destroy();stage=null;
    }
    end=()=>{closed=true;release();};
    function done(){
      phase='done';rolling=false;release();end=null;
      show.classList.remove('on');show.style.opacity=0;skip.style.display='none';
      box.style.visibility='visible';res.style.visibility='visible';res.style.opacity=1;
      for(const {card,face} of cards){card.style.opacity=1;card.style.pointerEvents='auto';card.style.transform='';face.style.transform='rotateY(180deg)';card.classList.add('shown');}
      $('.reveal-title p',res).textContent='拿到 '+n+' 件素坯。每窑最多烧 4 件，烧成后才能上阵。';
      const again=$('[data-again]',res);again.textContent=n===10?'再挑十次':'再挑一次';
      again.onclick=()=>pull(el,n);
      $('[data-tokiln]',res).onclick=e=>go('kiln',{},pt(e));
      if(n===10&&BXY.Save.data.gacha.pulls===10){
        again.style.display='none';
        BXY.Guide.afterFirstPull(el);
      }
      if(!reduced)res.animate([{opacity:0},{opacity:1}],{duration:260});
    }
    function hero(){
      if(++idx>=six.length){done();return;}
      phase='hero';t=reduced?2.5:0;
      const p=six[idx],k=P.KINDS[p.kind];
      box.style.visibility='hidden';show.classList.add('on');show.style.opacity=1;
      show.innerHTML='<div class="kf-gold"><b>御窑坯　·　'+P.ROLES[k.role].name+'</b><h2>'+k.name+'坯</h2><div class="bigstars">'+BXY.Card.STARS(p.star)+'</div>'+
       '<p>素坯未上釉，进窑后定釉色。</p><button class="btn">'+(idx+1===six.length?'查看全部':'下一件')+'　›</button></div>';
      if(!stage){const img=h('img','kf-alt');img.src=P.cardArt(p.kind);show.append(img);}
      show.onclick=()=>{if(t<1.24)t=1.45;else hero();};
      skip.style.display='none';sfx('gold');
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
    const first=n===10&&BXY.Save.data.gacha.pulls===10;
    skip.style.display=first?'none':'';skip.onclick=first?null:done;
    if(reduced)done();else{raf=requestAnimationFrame(draw);sfx('pick');}
  }
  function enter(el){
    rolling=false;build(el);
    const q=new URLSearchParams(location.search);
    if(BXY.Save.trial&&[1,10].includes(+q.get('auto')))pull(el,+q.get('auto'));
  }
  BXY.UI.register('gacha',{enter,leave(){end?.();end=null;rolling=false;}});
})();
