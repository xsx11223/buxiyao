// 结算里的守窑复盘。时间轴按局内时间播放，地图只读，不占用 WebGL 上下文。
(function(){
  'use strict';
  const {h,$,$$,sfx,levelTitle}=BXY.UI, P=BXY.Porcelain;
  const dirs={N:'北',S:'南',W:'西',E:'东'}, arrow={N:'↑',S:'↓',W:'←',E:'→'};
  const time=tick=>Math.floor(tick/1200)+':'+String(Math.floor(tick/20)%60).padStart(2,'0');
  const name=u=>P.KINDS[u.kind].name;
  const where=([x,y])=>String.fromCharCode(65+x)+(y+1);
  const number=n=>Math.round(n).toLocaleString('zh-CN');
  const visual=(u)=>P.img({...u,level:1}).replace("/porcelain/","/unit/");
  // 仅缓存最近这次结算的计算。离开结算页后由浏览器回收。
  const cache=new WeakMap();
  function format(e,run){
    const E=BXY.LevelData[run.levelId].enemies, u=run.team.find(x=>x.uid===e.uid);
    const who=u?name(u):'';
    switch(e.op){
      case 'wave': return '第 '+e.wave+' 波';
      case 'leak': return (E[e.kind]?.name||'敌人')+' 入窑'+(e.loss?' −'+e.loss:'');
      case 'sproutDone': return '压住笋将';
      case 'sproutOut': return '笋将破土';
      case 'stoneCrack':return '石甲崩解';
      case 'drainStart':return '石魔夺火';
      case 'drainLost':return '夺火 −'+e.loss;
      case 'drainBreak':return '打断夺火';
      case 'sealFire':return '封火';
      case 'rainStart':return '春雨';
      case 'deploy':return who+' · '+where(e.cell)+arrow[e.face];
      case 'retreat':return '收回'+who;
      case 'broken':return who+' 破碎';
      case 'volley':return '合火齐射';
      case 'stoke':return who+' 添柴';
      case 'ultimate':return BXY.PorcelainData.skills[e.id]?.name||'大招';
      default:return '';
    }
  }
  function tips(run,loss){
    if(!loss)return '';
    const foe=BXY.LevelData[run.levelId].enemies[loss.kind];
    return time(loss.tick)+'　'+(loss.op==='drainLost'?'石魔夺火':(foe?.name||'来敌')+'入窑')+'　火种 −'+loss.loss;
  }
  function board(map,run){
    const tile={'.':'road','=':'road','+':'warm',H:'high','~':'stream',K:'wall',G:'gate'};
    const {routes,starts,sprouts}=BXY.TacticalMap.inspect(run.levelId,run.mode);
    const closed=new Set((map.CLOSED_EXITS||[]).map(c=>c.join(',')));
    let html='';
    for(let y=-1;y<map.H;y++) for(let x=-1;x<map.W;x++){
      if(y<0||x<0){
        html+='<span class="axis">'+(x>=0?String.fromCharCode(65+x):y>=0?y+1:'')+'</span>';
        continue;
      }
      const t=map.MAP[y][x],key=x+','+y;
      const kind=starts.has(key)?'spawn':closed.has(key)?'closed':sprouts.has(key)?'sprout':tile[t]||'void';
      const label={spawn:'出',gate:'窑',high:'台',sprout:'笋',closed:'封',warm:'暖'}[kind]||'';
      html+=`<span class="square ${kind}" data-pos="${x},${y}">${label}</span>`;
    }
    const path=[...routes.values()].filter(r=>r.fly).map(({path})=>{
      const line=path.pts.map(p=>p.map(n=>+n.toFixed(3)).join(' ')).join('L');
      return `<path d="M${line}" fill="none" stroke="#ffc976" stroke-width=".052" stroke-dasharray=".13 .13" opacity=".9"/>`;
    }).join('');
    return html+`<div class="rv-field"><svg viewBox="0 0 ${map.W} ${map.H}" preserveAspectRatio="none">${path}</svg><div class="pieces"></div></div>`;
  }
  function openReview(parent,original){
    const map=BXY.MapData[original.levelId], signal=new AbortController();
    const tile=Math.min(808/(map.W+1),456/(map.H+1));
    let run=original, playing=false, timer=null, tick=0, active=null, analysis=null, highlight=null;
    const firstBad=run.events.find(e=>e.loss);
    const focus=firstBad?firstBad.tick-40:run.events.find(e=>e.op==='drainStart')?.tick||run.steps*.74;
    const modal=h('div','rv-wrap',`
      <section class="rv-box" role="dialog" aria-modal="true" aria-label="守窑复盘">
        <header class="rv-head">
          <h2>守窑复盘</h2><b>${run.mode==='ordeal'?'峻考 · '+BXY.Ordeal.rule(run.levelId).name:levelTitle(run.levelId)}</b><div class="rv-switch"><button class="on" data-base>实战</button><button data-alt hidden>试摆</button></div>
          <span class="rv-final"></span>
          <button class="rv-close" data-review-adjust>调整编队</button>
          <button class="rv-close rv-go" data-retry>原阵再战</button>
          <button class="rv-close" data-close>返回结算　×</button>
        </header>
        <div class="rv-body">
          <section class="rv-left">
            <div class="rv-status"><strong></strong><span>● 地面　<em>◆ 飞行</em>　<i>■ 瓷器</i></span></div>
            <div class="rv-surface"><div class="rv-board" style="--w:${map.W};--h:${map.H};--tile:${tile}px">${board(map,run)}</div></div>
            <div class="rv-player"><button data-play>▶ 回放</button><span></span><input type="range" aria-label="回放进度" min="0" step="1"><button data-rate>×2</button></div>
            <div class="rv-events"></div>
            <p class="rv-tip"></p>
          </section>
          <section class="rv-right">
            <div class="rv-ledger"></div>
            <p class="rv-detail"></p>
            <aside class="rv-dutao" aria-label="督陶官评鉴"></aside>
            <aside class="rv-try"></aside>
          </section>
        </div>
      </section>`);
    const outcome=$('.outcome',parent);
    if(outcome)outcome.inert=true;
    modal.style.setProperty('--field','url("'+new URL(BXY.UI.level(original.levelId).art,document.baseURI).href+'")');
    parent.append(modal);
    const q=sel=>$(sel,modal), qa=sel=>$$(sel,modal), slider=q('input');
    const status=q('.rv-status strong'), screen=q('.pieces'), clock=q('.rv-player span'), plan=q('.rv-try'), dutaoBox=q('.rv-dutao');
    function renderDutao(a){
      if(!dutaoBox)return;
      if(!BXY.Dutao){dutaoBox.hidden=true;return;}
      const d=BXY.Dutao.assessBattle(original,BXY.Save?.data,a);
      dutaoBox.hidden=false;
      dutaoBox.innerHTML=`<header><span class="dt-seal g-${d.grade==='甲上'?'s':d.grade==='甲'?'a':d.grade==='乙'?'b':'c'}">${d.grade}</span>
        <strong>${d.title}</strong></header>
        `;
    }
    const play=q('[data-play]'), rateBtn=q('[data-rate]'), alt=q('[data-alt]'), base=q('[data-base]');
    const cells=new Map(qa('[data-pos]').map(e=>[e.dataset.pos,e]));
    const point=(x,y)=>`left:${100*x/map.W}%;top:${100*y/map.H}%`;
    let frame=null, speed=2, lastEvent=null, eventEls=[], losses=[], trackedLoss=null;
    function detail(){
      const r=run.rows[active];
      if(!r){q('.rv-detail').textContent='';return;}
      const u=run.team[r.index-1];
      const details=[['解潮',r.cleans],['暴击',r.crit],['溅射',r.splash],['穿透',r.pierce],['减速',r.slow],['添柴',r.stoke],['技能',r.skill],['大招',r.ultimate],['破碎',r.broken]];
      const extra=details.filter(([,v])=>v>0).map(([k,v])=>k+' '+v).join('　');
      q('.rv-detail').textContent=P.displayName({...u,level:u.level||1})+'　'+extra;
    }
    function render(){
      const t=Number(slider.value);
      clock.textContent=time(t)+' / '+time(run.steps);
      let l=0,r=run.frames.length;
      while(l<r-1){const mid=(l+r)>>1;if(run.frames[mid].tick<=t)l=mid;else r=mid;}
      const f=run.frames[l];
      if(f===frame)return;
      frame=f;
      status.textContent='第 '+f.wave+' 波　火种 '+f.fires+'　薪火 '+f.dp;
      for(const e of cells.values())e.classList.remove('coverage','mark');
      const pick=f.wares.find(([i])=>run.team[i-1].uid===active);
      if(pick){
        const [i,x,y,face]=pick,u=run.team[i-1];
        for(const c of BXY.BattleSim.rangeCells([x,y],u.role,face,u.kind))cells.get(c.join(','))?.classList.add('coverage');
      }
      if(highlight)cells.get(highlight.join(','))?.classList.add('mark');
      const nextLoss=losses.find(e=>e.tick>=f.tick);
      const focusLoss=trackedLoss||nextLoss||losses.at(-1);
      q('.rv-tip').textContent=tips(run,focusLoss);
      const danger=focusLoss&&focusLoss.tick-f.tick<=60&&focusLoss.tick>=f.tick?focusLoss.foeId:null;
      screen.innerHTML=f.foes.map(([kind,x,y,air,drain,id])=>`<i class="dot ${id!=null && id===danger?'danger':''} ${air?'air':''} ${kind==='shimo'?'boss':''} ${drain?'draining':''}" style="${point(x,y)}"></i>`).join('')+
        f.wares.map(([i,x,y,face,hp])=>`<button data-piece="${i}" class="stone ${run.team[i-1].uid===active?'chosen':''}" style="${point(x+.5,y+.5)}"><b>${i}</b>${arrow[face]}<u style="width:${hp*100}%"></u></button>`).join('');
      let index=run.events.length-1;
      while(index>=0 && run.events[index].tick>t)index--;
      const chip=trackedLoss?eventEls[run.events.indexOf(trackedLoss)]:eventEls[index];
      if(chip!==lastEvent){
        lastEvent?.classList.remove('now');
        if(chip){
          chip.classList.add('now');
          chip.parentElement.scrollLeft=chip.offsetLeft-chip.parentElement.clientWidth*.4;
        }
        lastEvent=chip;
      }
    }
    function seek(to){
      tick=Math.max(0,Math.min(run.steps,Math.round(to)));
      slider.value=tick;
      render();
    }
    function pause(){
      playing=false;clearInterval(timer);play.textContent='▶ 回放';
    }
    function select(i,jump){
      const u=run.team[i-1];active=u.uid;
      qa('.rv-row[data-i]').forEach(e=>{
        e.classList.toggle('picked',Number(e.dataset.i)===i);
        e.setAttribute('aria-pressed',String(Number(e.dataset.i)===i));
      });
      let to=tick;
      if(jump && !frame?.wares.some(w=>w[0]===i)){
        pause();trackedLoss=null;
        to=run.events.find(e=>e.op==='deploy'&&e.uid===active)?.tick??tick;
      }
      frame=null;seek(to);detail();
    }
    function show(next,to){
      pause();run=next;active=null;frame=null;lastEvent=null;
      const other=run!==original, result=run.result;
      base.classList.toggle('on',!other);alt.classList.toggle('on',other);
      base.setAttribute('aria-pressed',String(!other));alt.setAttribute('aria-pressed',String(other));
      q('.rv-final').textContent=(result.win?'守窑成功':'守窑失利')+'　'+result.firesLeft+' 火种 · '+result.timeSec+' 秒';
      const row=(r)=>{const u=run.team[r.index-1];
        return `<button class="rv-row" data-i="${r.index}">
          <span>${r.index}</span><b><img src="${visual(u)}" alt="">${name(u)}</b>
          <span>${number(r.damage)}</span><span>${number(r.heal)}</span><span>${r.kills}</span><span>${r.blocks}</span></button>`;};
      const used=Object.values(run.rows).filter(r=>r.deploy);
      q('.rv-ledger').innerHTML='<div class="rv-row cap"><span></span><span>上阵瓷器</span><span>伤害</span><span>治疗</span><span>击退</span><span>阻挡</span></div>'+
        (used.map(row).join('')||'<p>本局没有瓷器上阵。</p>');
      q('.rv-events').innerHTML=run.events.map((e,i)=>`<button data-event="${i}" class="${e.loss?'loss':e.op==='wave'?'wave':''}"><small>${time(e.tick)}</small>${format(e,run)}</button>`).join('');
      eventEls=qa('[data-event]');
      slider.max=run.steps||1;
      losses=run.events.filter(e=>e.loss);trackedLoss=losses[0]?.tick===to+40?losses[0]:null;
      seek(to);
      const first=used.find(row=>frame.wares.some(w=>w[0]===row.index))||used[0];
      if(first)select(first.index,false);else detail();
      if(analysis?.change) select(run.rows[analysis.change.before.uid].index,false);
    }
    function explain(a){
      if(!a || signal.signal.aborted)return;
      analysis=a;
      renderDutao(a);
      if(!a.change){
        const line=a.status==='mismatch'?'未能完整重现本局，保留实战记录。':a.status==='empty'?'缺少部署记录。':
          a.valid?'已比较 '+a.valid+' 种站位，当前部署较优。':'后续部署受限，暂无可用方案。';
        plan.innerHTML='<h3>变阵试算</h3><p>'+line+'</p>';
        return;
      }
      const {before,after}=a.change;
      const u=original.team.find(x=>x.uid===before.uid);
      const x=a.baseline.result,y=a.best.result;
      const gain=!x.win?'变阵后守住了 '+y.firesLeft+' 颗火种':y.firesLeft>x.firesLeft?'剩余火种 '+x.firesLeft+' → '+y.firesLeft:
        x.leaked>y.leaked?'漏过 '+x.leaked+' → '+y.leaked+' 只':a.baseline.broken>a.best.broken?'破碎 '+a.baseline.broken+' → '+a.best.broken+' 次':'通关用时 '+x.timeSec+' → '+y.timeSec+' 秒';
      const placement=a=>where(a.cell)+' 朝'+dirs[a.face];
      plan.innerHTML=`<h3>变阵试算 <small>${a.valid} 种站位</small></h3>
        <p>${time(before.tick)}　${name(u)}　${placement(before)} → <b>${placement(after)}</b></p>
        <footer><strong>${gain}</strong><button data-view>查看试摆　→</button></footer>`;
      alt.hidden=false;
      q('[data-view]').onclick=()=>switchRun(true);
    }
    function switchRun(other){
      if(!analysis?.change)return;
      highlight=other?analysis.change.after.cell:analysis.change.before.cell;
      const next=other?analysis.alternate:original;
      // 按同一时间点对照，尽量显示敌人已靠近这件瓷器的一刻。
      const t0=analysis.change.before.tick;
      const [x,y]=analysis.change.after.cell;
      const meeting=analysis.alternate.frames.find(f=>f.tick>=t0 && f.foes.some(([,a,b])=>Math.hypot(a-x-.5,b-y-.5)<2.2));
      show(next,meeting?.tick??t0+2);
      q('[data-view]').textContent=other?'重看试摆':'查看试摆　→';
    }
    base.onclick=()=>switchRun(false);
    alt.onclick=()=>switchRun(true);
    slider.oninput=()=>{pause();if(trackedLoss){trackedLoss=null;frame=null;}tick=Number(slider.value);render();};
    rateBtn.onclick=()=>{speed=speed===2?4:speed===4?8:2; rateBtn.textContent='×'+speed;};
    play.onclick=()=>{
      if(playing){pause();return;}
      if(tick>=run.steps){trackedLoss=null;seek(0);}
      play.textContent='Ⅱ 暂停';playing=true;
      timer=setInterval(()=>{if(trackedLoss && tick>trackedLoss.tick+10)trackedLoss=null;seek(tick+speed*2);if(tick>=run.steps)pause();},100);
    };
    modal.addEventListener('click',e=>{
      const target=e.target.closest('button');
      if(!target)return;
      const d=target.dataset;
      if(d.i)select(+d.i,true);
      if(d.piece)select(+d.piece,false);
      if(d.event!=null){
        pause();
        const event=run.events[+d.event];
        trackedLoss=event.loss?event:null;
        frame=null;
        seek(event.tick-(trackedLoss?40:0));
      }
    });
    function close(){
      if(signal.signal.aborted)return;
      if(outcome)outcome.inert=false;
      pause();signal.abort();modal.remove();
      $('button[data-review]',parent)?.focus();
    }
    q('[data-close]').onclick=close;
    for (const [button,target] of [['[data-review-adjust]','[data-adjust]'],['[data-retry]','[data-again]']]) {
      const action=$(target,parent), control=q(button);
      if(!action)control.hidden=true;
      else control.onclick=()=>{close();action.click();};
    }
    window.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.stopPropagation();close();return;}
      if(e.key!=='Tab')return;
      const fields=qa('button:enabled,input:enabled').filter(x=>x.tabIndex!==-1&&x.getClientRects().length);
      if(!fields.length)return;
      if(!modal.contains(document.activeElement)||document.activeElement===(e.shiftKey?fields.at(0):fields.at(-1))){
        e.preventDefault();(e.shiftKey?fields.at(-1):fields.at(0)).focus();
      }
    }, {signal:signal.signal,capture:true});
    sfx('flip');show(original,focus);renderDutao(null);
    q('[data-close]').focus();
    if(cache.has(original))explain(cache.get(original));
    else {
      plan.innerHTML='<h3>变阵试算</h3><p>正在比较站位与朝向…</p><progress></progress>';
      const meter=q('progress');
      BXY.Review.analyze(original,signal.signal,(n,total)=>{meter.max=total;meter.value=n;}).then(a=>{
        if(a)cache.set(original,a);
        explain(a);
      }).catch(()=>explain({status:'mismatch'}));
    }
    return close;
  }
  BXY.openReview=openReview;
})();
