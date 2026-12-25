// 只读取传入的御瓷行记录。导入前校验，不写浏览器存储，也不依赖游戏运行环境。
(() => {
  'use strict';
  const RUN = 'yuci.run.v1', TRIP = 'yuci.trip.v2', OPTIONS = 'yuci.options.v2';
  const vessels = ['meiping','xianglu','tianqiuping','hulu','cishi','yuhuchun','jingping','jiangjunguan'];
  const seals = ['1-3','1-9','2-9'];
  const own = (o,k) => Object.prototype.hasOwnProperty.call(o,k);
  const object = v => !!v && typeof v === 'object' && !Array.isArray(v);
  const bool = v => typeof v === 'boolean';
  const num = (v,lo=0,hi=1e7) => Number.isFinite(v) && v>=lo && v<=hi;
  const int = (v,lo=0,hi=1e7) => Number.isInteger(v) && num(v,lo,hi);
  const list = (v,limit) => Array.isArray(v) && v.length<=limit;
  const unique = (v,limit,fn) => list(v,limit) && new Set(v).size===v.length && v.every(fn);
  const fields = (v,keys,fn) => keys.split(' ').every(k => !own(v,k) || fn(v[k]));
  const only = (v,keys) => object(v) && Object.keys(v).every(k => keys.includes(k));
  const check = ok => { if (!ok) throw Error('御瓷行存档内容异常或版本不兼容'); };
  const stageOf = r => r.wave + (r.journey===2 && r.hard ? 9 : 0);
  const familyOf = r => r.family ?? r.first ?? r.bag[0].id;

  // 旧版会把记录拼入菜单，续行及试炼结算还会把字段复制到 Run 实例。
  // 限制整棵树（含旧版遗留字段），再逐项核对会参与计算和索引的结构。
  function decode(key,raw) {
    check(typeof raw==='string' && raw.length<=(key===TRIP?196608:key===RUN?32768:4096));
    let value;
    try { value=JSON.parse(raw); } catch { throw Error('无法读取御瓷行存档，请检查备份文件'); }
    let budget=12000;
    function visit(v,depth) {
      check(--budget>=0 && depth<=14);
      if (v===null || bool(v)) return;
      if (typeof v==='number') return check(num(v,-1e9,0xffffffff));
      if (typeof v==='string') return check(v.length<=256 && /^[\w\u3400-\u9fff　 #+%.,，。·、：？！…−×-]*$/.test(v));
      if (Array.isArray(v)) check(v.length<=256);
      else check(Object.keys(v).length<=160);
      for (const k of Object.keys(v)) {
        check(/^[a-zA-Z0-9_-]{1,48}$/.test(k) && !(k in Object.prototype) && k!=='prototype');
        visit(v[k],depth+1);
      }
    }
    check(object(value) && Object.keys(value).length);
    visit(value,0);
    if (key===RUN) checkRun(value);
    else if (key===TRIP) checkTrip(value);
    else check(only(value,['music','sfx','motion','numbers','tips','cinematic']) &&
      fields(value,'music sfx',n=>num(n,0,1)) && fields(value,'motion numbers tips cinematic',bool));
    return value;
  }

  function checkRun(s) {
    const counts='best wins journeys hardWins gilded', flags='mute toured learnWithZhou introStarted drillsDone';
    check(only(s,(counts+' '+flags+' furthest storyStage seen moves masters pairs guided').split(' ')));
    check(fields(s,counts,int) && fields(s,flags,bool) && fields(s,'furthest',n=>int(n,0,18)) &&
      fields(s,'storyStage',n=>int(n,0,19)));
    for (const [key,max] of [['moves',48],['masters',5],['pairs',8]]) {
      if (own(s,key)) check(unique(s[key],max,n=>int(n,0,max-1)));
    }
    if (own(s,'guided')) check(unique(s.guided,160,id=>typeof id==='string' && /^[\w-]{1,48}$/.test(id)));
    if (own(s,'seen')) check(unique(s.seen,32,id=>typeof id==='string' &&
      vessels.includes(id.split('_')[0]) && /^[a-z]+_(qinghua|tonghong|tonglv|yingqing)$/.test(id)));
  }

  function piece(w,family) {
    check(object(w) && int(w.id,0,7) && (family==null || w.id===family) &&
      int(w.g,0,3) && int(w.rank,1,3) && fields(w,'form',n=>int(n,0,5)) &&
      fields(w,'units',n=>int(n,1,9)) && fields(w,'uid',n=>int(n,1)) &&
      fields(w,'power paid chestResale hits',int) && fields(w,'cd heal healAt parryAt repeat',n=>num(n,-1e7)));
    check((w.mod==null || int(w.mod,0,family==null?2:1)) && (w.master==null || int(w.master,0,4)));
    if (own(w,'evo')) check(list(w.evo,4) && w.evo.every(n=>n===0 || n===1));
    if (family!=null) check(int(w.form,0,5));
  }
  function bag(items,family) {
    check(list(items,4) && items.length);
    const seen=new Set();
    for (const w of items) {
      piece(w,family);
      check(num(w.cd,-1e7) && int(w.hits) && num(w.heal,-1e7));
      if (w.uid!=null) { check(!seen.has(w.uid)); seen.add(w.uid); }
    }
  }
  function report(d) {
    check(object(d) && object(d.rows) && num(d.total,0,1e9) && num(d.seconds));
    check(Object.entries(d).every(([key,n])=>key==='rows' || num(n,-1e7,1e9)));
    for (const [k,row] of Object.entries(d.rows)) {
      check(object(row) && int(row.uid) && String(row.uid)===k && num(row.total,0,1e9) &&
        fields(row,'slot',n=>int(n,0,4)) && fields(row,'direct extra boss reaction kills crits',n=>num(n,0,1e9)));
      if (row.uid) piece(row,null);
    }
  }
  function choices(holder,family) {
    if (!own(holder,'savedChoices')) return;
    const a=holder.savedChoices;
    check(list(a,2) && a.length===2);
    a.forEach((c,i)=>{
      if (!i && c===null) return; // 首领招式在开箱时按当前空位重新生成。
      check(object(c) && c.slot===-1);
      if (c.kind==='relic') check(i===1 && int(c.item,0,11) && c.piece===null);
      else { check(c.kind==='piece'); piece(c.piece,family); }
    });
  }
  const point = p => object(p) && num(p.x,-8192,8192) && num(p.y,-8192,8192);
  const rocks = a => list(a,40) && a.every(q=>point(q) && num(q.r,1,1024));
  function yard(r,family) {
    const y=r.yard, c=y.challenge, h=y.hall;
    check(fields(y,'inside looted rare taken',bool) && (y.room==null || ['珍宝阁','藏珍阁','祭釉堂'].includes(y.room)));
    check(fields(y,'hold',n=>num(n,0,10)) && fields(y,'chosen near blocked',s=>s==null || typeof s==='string'));
    choices(y,family);
    if (h!=null) {
      check(object(h) && rocks(h.obstacles) && num(h.t) && list(h.counts,8) && h.counts.length && h.counts.every(n=>int(n)));
      report(h.report);
    }
    if (r.phase==='play') check(y.inside && c?.status==='active');
    if (y.inside && y.room==='珍宝阁') check(h && c);
    if (c==null) return;
    check(object(c) && ['active','won','lost'].includes(c.status) &&
      fields(c,'hits total cleared',n=>int(n,0,10000)) && fields(c,'elapsed strike',num) &&
      fields(c,'cutOff shown',bool) && fields(c,'result',s=>['won','time','hp','hits','retreat'].includes(s)));
    if (c.report!=null) report(c.report);
    choices(c,family);
    if (c.status!=='active') return check(!own(c,'before'));
    check(h && r.phase==='play' && y.inside && !r.atGate && r.waves?.marks?.length && int(c.total,1,128));
    const b=c.before;
    check(only(b,['bag','energy','hp','seed','critSeed','skillCD','reborn','linkCD','echoAt','lastMix','lastLink']));
    check(num(b.hp,1,r.p.max) && num(b.energy,0,100) && int(b.seed,0,0xffffffff) && bool(b.reborn) &&
      fields(b,'critSeed',n=>int(n,0,0xffffffff)) && fields(b,'skillCD',n=>num(n,-1e7)));
    bag(b.bag,family);
  }

  // 白名单防止覆盖原型上的 getter 和方法。末尾保留可由 restoreLineage 迁移的旧字段。
  const flags='hard focus reborn atGate warned fireDone extraAttack apprentice freeRefresh healed savedByCoal taughtMove taughtDash taughtSkill taughtDragon freeGlaze freeChange preJourney';
  const counts='wave kills coins level xp sitesCleared streak maxStreak serial shards totalChains openKills openCoins falls cracks rerolls packCount packsLeft picked';
  const clocks='time t chain energy dragon skillCD flare fissureAt rush fireTime frost advanceX refreshGuard earned';
  const emptyAtSave='shots zones drops hazards fx path', extended='weaponActs copies signatures';
  const keys=(flags+' '+counts+' '+clocks+' '+emptyAtSave+' '+extended+
    ' seed shopSeed lootSeed critSeed rules journey phase first family firstForm pattern room history routes bag cards items p report bless training boss sites obstacles enemies waves yard heart fires kilnSeals'+
    ' legacy skills crafts craftOffer pending practice mixCounts linkCounts reactions links openReactions openLinks echoAt linkCD lastLink lastMix duration spawnIn surge').split(' ');
  const room = q => object(q) && ['hunt','rift','elite','hoard','boss'].includes(q.kind) &&
    int(q.chapter,0,2) && typeof q.place==='string' && typeof q.name==='string' &&
    typeof q.tint==='string' && /^#[a-fA-F0-9]{6}$/.test(q.tint) && fields(q,'goal scout hint',s=>typeof s==='string') &&
    fields(q,'stage',n=>int(n,1,18)) && fields(q,'alt',bool) &&
    fields(q,'landmarks',a=>list(a,4) && a.every(s=>typeof s==='string'));
  function checkTrip(r) {
    check(only(r,keys) && fields(r,flags,bool) && fields(r,counts,int) && fields(r,clocks,n=>num(n,-1e7)));
    check(['play','shop'].includes(r.phase) && int(r.wave,1,9) && bool(r.hard) &&
      fields(r,'rules',n=>int(n,1,4)) && fields(r,'journey',n=>int(n,1,2)));
    check(room(r.room) && r.room.chapter===Math.floor((r.wave-1)/3) && (r.room.kind==='boss')===(r.wave%3===0) &&
      (r.room.stage==null || r.room.stage===stageOf(r)));
    check(int(r.seed,0,0xffffffff) && int(r.shopSeed,0,0xffffffff) &&
      fields(r,'lootSeed critSeed',n=>int(n,0,0xffffffff)) && int(r.level,1,1000) && int(r.coins) && int(r.kills) &&
      int(r.xp) && num(r.time) && num(r.t) && num(r.energy,0,100) && int(r.pattern,-1,2));
    check(point(r.p) && num(r.p.max,1,10000) && num(r.p.hp,1,r.p.max) &&
      fields(r.p,'safe face dash cd heading da trail',n=>num(n,-1e7)) && fields(r.p,'moving',bool));
    check(fields(r,'first family',n=>int(n,0,7)) && fields(r,'firstForm',n=>int(n,0,5)));
    const family=r.rules>=3?r.family:null;
    if (r.rules>=3) check(int(family,0,7) && r.journey===2);
    bag(r.bag,family);
    if (own(r,'kilnSeals')) check(unique(r.kilnSeals,3,v=>seals.includes(v)));
    if (own(r,'items')) check(unique(r.items,12,n=>int(n,0,11)));
    if (own(r,'cards')) {
      check(list(r.cards,4) && (!r.cards.length || r.cards.length===4));
      for (const c of r.cards) if (c!==null) {
        check(object(c) && int(c.price) && fields(c,'locked',bool));
        if (c.item!=null) check(int(c.item,0,11));
        else piece(family==null?{rank:1,...c}:c,family);
      }
    }
    // 九关版的岔路最多有三扇门。续行时由当前版本重建下一关路线。
    check(list(r.history,18) && r.history.every(room) && fields(r,'routes',a=>list(a,3) && a.every(room)));
    check(rocks(r.obstacles) && list(r.sites,8) && r.sites.every(s=>point(s) &&
      ['cache','well','bell','seal'].includes(s.kind) && num(s.r,1,1024) && typeof s.color==='string' &&
      /^#[a-fA-F0-9]{6}$/.test(s.color) && fields(s,'done',bool) && fields(s,'kills progress',num)));
    check(emptyAtSave.split(' ').every(k=>list(r[k],0)) &&
      fields(r,extended,v=>list(v,0)) && list(r.fires,16) && r.fires.every(point));
    check(list(r.enemies,128) && r.enemies.every(m=>point(m) && int(m.type,0,14) && num(m.hp,0,1e8)));
    if (r.phase==='shop') check(r.boss==null && !r.enemies.length && r.cards?.length===4 && int(r.earned));
    if (r.boss!=null) check(point(r.boss) && r.boss.type===6);
    if (r.phase==='play' && r.room.kind==='boss' && !r.yard) check(r.enemies.some(m=>m.type===6));
    if (r.waves!=null) {
      const spawn=q=>object(q) && int(q.type,0,14) && num(q.life,-100,1000) &&
        fields(q,'elite raider ridge vanguard',bool) && fields(q,'wait depth max lane',n=>num(n,-8192,8192));
      check(object(r.waves) && list(r.waves.marks,128) && r.waves.marks.every(q=>spawn(q) && point(q)) &&
        fields(r.waves,'pending',a=>list(a,128) && a.every(spawn)) &&
        fields(r.waves,'size cap',n=>int(n,0,128)) && fields(r.waves,'delay lead reached side',n=>num(n,-8192,8192)));
    }
    if (r.report!=null) report(r.report);
    if (r.bless!=null) check(only(r.bless,['power','armor','tempo','charge','stride','dash','safe']) &&
      fields(r.bless,'power tempo charge stride',n=>num(n,-.5,10)) &&
      fields(r.bless,'armor dash safe',n=>num(n,-20,50)));
    if (r.training!=null) check(object(r.training));
    if (r.yard!=null) { check(object(r.yard)); yard(r,family); }
    if (r.atGate) check(r.phase==='shop' && r.yard);
  }

  function validate(records) {
    check(object(records));
    const out={};
    for (const key of [RUN,TRIP,OPTIONS]) if (own(records,key)) {
      const raw=records[key];
      decode(key,raw);
      out[key]=raw;
    }
    return out;
  }
  // 首页和旧档补发分别读取记录与续行点，一项缺失或损坏不影响另一项。
  function read(records,key) {
    try { if (object(records) && own(records,key)) return decode(key,records[key]); } catch {}
    return null;
  }
  function progress(records) {
    const s=read(records,RUN)||{}, r=read(records,TRIP), at=r?stageOf(r):0;
    // 旧九关版也有 wins / hardWins。十八关版的最终胜利另记 journeys。
    const won=!!(s.journeys || s.gilded || s.storyStage===19);
    const first=!!(s.wins || s.hardWins);
    const furthest=Math.max(at,s.furthest||0,Math.min(s.storyStage||0,18),won?18:first?9:0);
    return {r,s,at,won,first,furthest};
  }
  function milestones(records) {
    const {r,at,won,first,furthest}=progress(records);
    // 进入首领关尚未过关。抵达下一关或进入首领战后的商店才可补发。
    const cleared=r?.phase==='shop' && r.room.kind==='boss'?at:0;
    if (won) return seals.slice();
    if (first || furthest>9 || cleared>=9) return seals.slice(0,2);
    if (furthest>3 || cleared>=3) return seals.slice(0,1);
    return [];
  }
  function summary(records) {
    const {s,r,at,furthest}=progress(records);
    return {hasTrip:!!r, stage:r?(at>9?'2-':'1-')+r.wave:'', kind:r?vessels[familyOf(r)]:'',
      wins:s.journeys||0, furthest};
  }
  const api=Object.freeze({validate,milestones,summary});
  if (typeof window!=='undefined') window.KilnTravel=api;
  if (typeof module!=='undefined' && module.exports) module.exports=api;
})();
