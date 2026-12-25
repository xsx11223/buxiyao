// 复盘从本局的模拟事件采样，改摆试算在新的模拟器里跑，不读写钱包、关卡和库存。
(function(){
  'use strict';
  const Sim=BXY.BattleSim;
  const important=new Set(['wave','leak','broken','ultimate','drainStart','drainLost','drainBreak','sealFire',
    'volley','deploy','retreat','stoke','sproutOut','sproutDone','stoneCrack','rainStart']);
  function capture(S){
    const frames=[], events=[], team=S.team.map(u=>({...u}));
    const rows=Object.fromEntries(team.map((u,i)=>[u.uid,{
      index:i+1, uid:u.uid, damage:0, shield:0, heal:0, blocks:0, cleans:0, kills:0, deploy:0,
      stoke:0, ultimate:0, broken:0, fuel:0, skill:0, splash:0, crit:0, pierce:0, slow:0,
      airKills:0, miracles:0
    }]));
    let capped=0, last=-1;
    function snapshot(){
      const tick=Math.round(S.t*20);
      const data={
        tick, wave:S.wave||1, fires:Math.max(S.fires,0), dp:Math.floor(S.dp),
        wares:S.wares.map(w=>[rows[w.uid].index,...w.cell,w.face,Math.max(0,w.hp/w.maxhp)]),
        foes:S.foes.map(f=>[f.kind,...f.pos,!!(f.fly||f.air),!!f.channel,f.id])
      };
      if(frames.at(-1)?.tick===tick)frames.pop();
      frames.push(data);
    }
    function observe(){
      const tick=Math.round(S.t*20);
      if(last!==tick && S.dp>=S.C.dpMax && tick>0)capped++;
      last=tick;
      let note=false;
      for(const e of S.ev){
        const row=rows[e.w?.uid];
        if(important.has(e.type)){
          note=true;
          events.push({tick,wave:S.wave||1,op:e.type,foeId:e.f?.id,kind:e.f?.kind,uid:e.w?.uid,id:e.id,
            face:e.face||e.w?.face,cell:e.w?.cell,loss:e.lose??(e.type==='drainLost'?e.f.drain.loss:0)});
        }
        if(e.type==='volley'){
          for(const g of e.groups)for(const h of g.hits){
            rows[h.w.uid].damage+=h.effective;
            rows[h.w.uid].shield+=h.absorbed;
          }
        }
        if(e.type==='die' && e.f.fly && rows[e.by]) rows[e.by].airKills++;
        if(e.type==='shieldRegen' && rows[e.by]) rows[e.by].heal += e.amount;
        if(!row) continue;
        if(e.miracle) row.miracles++;
        if(['deploy','stoke','ultimate','skill','broken'].includes(e.type)) row[e.type]++;
        if(e.type==='block') row.blocks++;
        if(e.type==='dry' && e.by) rows[e.by.uid].cleans++;
        if(e.fire && ['skill','attack','heal'].includes(e.type)) row.fuel+=e.fire;
        if(e.heals) for(const [,n] of e.heals) row.heal+=n;
        if(e.type==='attack'||e.type==='ultHit') for(const h of e.hits){
          row.damage+=h.effective;
          row.shield+=h.absorbed;
          if(h.crit) row.crit++;
          if(h.why==='pierce') row.pierce++;
          if(h.why==='splash') row.splash++;
          if(e.trait==='slow') row.slow++;
        }
      }
      if(note || tick%10===0) snapshot();
    }
    snapshot();
    return {observe,finish(result){
      snapshot();
      for(const r of Object.values(rows)) r.kills=S.units[r.uid].kills||0;
      return {frames,events,rows,team,seed:S.seed,levelId:S.levelId,mode:S.mode,steps:Math.round(S.t*20),
        capped:Math.floor(capped/20), log:S.log||[], result:{...result}};
    }};
  }
  // 用固定 50 ms 帧重新执行所有成功的操作。改动后若有后续指令失效，就放弃该候选。
  function execute(S,a) {
    switch(a.op){
      case 'tutorial': S.dp=a.cost;return true;
      case 'deploy': return Sim.deploy(S,a.uid,a.cell,a.face);
      case 'sealFire': return Sim.sealFire(S);
      case 'ultimate': return Sim.ultimate(S,a.uid,a.face);
      case 'volley': return Sim.volley(S);
      case 'stoke': return Sim.stoke(S,a.uid);
      case 'skill': return Sim.skill(S,a.uid);
      case 'retreat': return Sim.retreat(S,a.uid);
      default: return false;
    }
  }
  function replay(run,change=null,trace=false){
    const s=Sim.create(BXY.MapData[run.levelId],run.levelId,run.team.map(x=>({...x})),{seed:run.seed,mode:run.mode,record:trace});
    const tape=trace?capture(s):null;
    let cursor=0,tick=0;
    while(!s.over){
      while(cursor<run.log.length && run.log[cursor].tick===tick){
        const command=cursor===change?.index?change.after:run.log[cursor];
        if(!execute(s,command)) return null;
        cursor++;
      }
      Sim.step(s,.05);
      tape?.observe();
      s.ev.length=0;
      tick++;
    }
    if(cursor!==run.log.length) return null;
    const broken=s.broken.length;
    return {result:s.result,steps:tick,broken,trace:tape?.finish(s.result)};
  }
  function identical(run,r){
    return !!r && r.steps===run.steps && ['win','killed','leaked','firesLeft','stars'].every(k=>run.result[k]===r.result[k]);
  }
  const delta=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]);
  function candidates(run){
    const firstLoss=run.events.find(e=>e.loss>0)?.tick??Infinity;
    const list=[],map=BXY.MapData[run.levelId];
    const taken=new Set();
    run.log.forEach((before,index)=>{
      if(before.op!=='deploy'||taken.has(before.uid)) return;
      taken.add(before.uid);
      const u=run.team.find(x=>x.uid===before.uid);
      // 剑客固定朝向。不能在复盘里给他无法在战场选择的方向。
      const faces=u.role==='jianke'?[before.face]:Object.keys(Sim.FACES);
      const moves=[];
      for(let y=0;y<map.H;y++)for(let x=0;x<map.W;x++){
        const tile=map.MAP[y][x],cell=[x,y],d=delta(before.cell,cell);
        if(d>4 || (u.place==='ground'?!'.+'.includes(tile):tile!=='H'))continue;
        for(const face of faces){
          if(d===0 && face===before.face)continue;
          const range=new Set(Sim.rangeCells(cell,u.role,face,u.kind).map(c=>c.join(',')));
          let coverage=0;
          for(const frame of run.frames){
            if(frame.tick<before.tick || !frame.wares.some(w=>w[0]===run.rows[u.uid].index)) continue;
            if(u.role==='medic'){
              for(const [i,c,r,,hp] of frame.wares) if(i!==run.rows[u.uid].index && hp<1 && range.has(c+','+r))coverage+=1-hp;
            }else{
              for(const [,fx,fy,fly] of frame.foes){
                if(u.place==='ground' && fly)continue;
                if(range.has(Math.floor(fx)+','+Math.floor(fy))) coverage+=fly && u.role==='sniper'?1.6:1;
              }
            }
          }
          moves.push({index,before,after:{...before,cell,face},score:coverage-d*.45});
        }
      }
      moves.sort((a,b)=>b.score-a.score);
      const rotate=moves.find(m=>delta(m.before.cell,m.after.cell)===0);
      const options=[...new Set([moves[0],rotate,...moves.slice(1,4)].filter(Boolean))];
      list.push({moves:options,late:before.tick>firstLoss});
    });
    list.sort((a,b)=>Number(a.late)-Number(b.late));
    return Array.from({length:4},(_,i)=>list.map(row=>row.moves[i]).filter(Boolean)).flat();
  }
  function better(a,b){
    if(!a)return false;
    if(!b)return true;
    const x=a.result,y=b.result;
    if(x.win!==y.win)return x.win;
    if(!x.win) return false;
    if(x.firesLeft!==y.firesLeft)return x.firesLeft>y.firesLeft;
    if(x.leaked!==y.leaked)return x.leaked<y.leaked;
    if(a.broken!==b.broken)return a.broken<b.broken;
    return x.timeSec+2<y.timeSec;
  }
  async function analyze(run,signal,progress){
    const pause=()=>new Promise(r=>setTimeout(r,12));
    if(run.result.gaveUp || !run.log.some(x=>x.op==='deploy')) return {status:'empty'};
    await pause();
    if(signal?.aborted) return null;
    const baseline=replay(run);
    if(!identical(run,baseline))return {status:'mismatch'};
    const plans=candidates(run);
    let best=baseline,change=null,valid=0;
    for(let i=0;i<plans.length;i++){
      if(signal?.aborted)return null;
      const attempt=replay(run,plans[i]);
      if(attempt) valid++;
      if(better(attempt,best)){best=attempt;change=plans[i];}
      progress?.(i+1,plans.length);
      await pause();
    }
    if(signal?.aborted)return null;
    return {status:'done',valid,change,baseline,best,alternate:change?replay(run,change,true).trace:null};
  }
  BXY.Review={capture,replay,identical,candidates,analyze};
})();
