// 一份存档保存窑场、行程与已经领过的回礼。两个旧版的键只在用户选择导入时读取。
(() => {
  'use strict';
  const FORMAT = 'buxiyao-unified-1', KEY = 'buxiyao.courtyard.v1';
  const GUARD = 'buxiyao3.save', TRIP = 'yuci.trip.v2';
  const ROUTE = ['yuci.run.v1', TRIP, 'yuci.options.v2'];
  const SEALS = ['1-3', '1-9', '2-9'];
  const FALLBACK = KEY + '.lastGood', PRIOR = KEY + '.beforeImport';
  const MAX = 8 * 1024 * 1024;
  const fresh = () => ({
    format:FORMAT, guard:BXY.Save.fresh(), journey:{}, earned:[], pending:[], unused:0, muted:false
  });
  const check = ok => { if (!ok) throw new Error('存档内容不完整或版本不兼容'); };
  const object = x => x!==null && typeof x==='object' && !Array.isArray(x);
  const clone = x => JSON.parse(JSON.stringify(x));
  const read = raw => {
    check(typeof raw==='string' && raw.length<=MAX);
    return JSON.parse(raw.replace(/^\uFEFF/,''));
  };
  let disk, lastRaw=null, current, issue=null, revision=0, temporary=false, memoryPrior=null;
  function warn(kind) {
    if(issue===kind)return;
    issue=kind;
    window.dispatchEvent(new CustomEvent('bxy-storage',{detail:kind}));
  }
  function milestoneSet(list) {
    check(Array.isArray(list) && list.length<=SEALS.length &&
      list.every(x=>SEALS.includes(x)) && new Set(list).size===list.length);
    return list.slice();
  }
  const guardData = raw => BXY.Save.decode(BXY.Save.encode(raw));
  function entire(input) {
    check(input?.format===FORMAT && object(input.guard) && object(input.journey));
    check(Object.keys(input.journey).every(k=>ROUTE.includes(k)));
    const guard=guardData(input.guard);
    const journey=KilnTravel.validate(input.journey);
    const earned=milestoneSet(input.earned), pending=milestoneSet(input.pending);
    check(pending.every(key=>earned.includes(key)));
    const unused=input.unused;
    check(Number.isInteger(unused) && unused>=0 && unused<=earned.length && unused<=guard.wallet.kilnMarks);
    return {format:FORMAT,guard,journey,earned,pending,unused,muted:input.muted===true};
  }
  function prior(key=PRIOR) {
    if(key===PRIOR && temporary)return memoryPrior && clone(memoryPrior);
    try { return entire(read(disk.getItem(key))); } catch { return null; }
  }
  function init() {
    current=fresh();
    try {
      disk=window.localStorage;
      lastRaw=disk.getItem(KEY);
    } catch {
      temporary=true;
      warn('blocked');return;
    }
    if(lastRaw===null)return;
    try { current=entire(read(lastRaw)); }
    catch {
      const safe=prior(FALLBACK)||prior();
      if(safe)current=safe;
      warn(safe?'recovered':'damaged');
    }
  }
  function stale() {
    if (issue==='conflict')return true;
    if (disk.getItem(KEY)===lastRaw)return false;
    warn('conflict');
    return true;
  }
  window.addEventListener('storage',e=>{
    if(current && (e.key===KEY || e.key===null) && e.storageArea===disk){
      try{stale();}catch{warn('blocked');}
    }
  });

  // 切换备份前一定先保留原件。普通存盘的恢复点写失败不回滚已经成功的主档。
  function commit(next, {replace=false,recover=false,strict=false}={}) {
    // A blocked embed may have no writable store at all. Import in this session
    // only, with one undo slot. Never replace the disk unless retry succeeds.
    if(replace && temporary && issue==='blocked' && lastRaw===null){
      memoryPrior=clone(current);
      current=next;
      revision++;
      return true;
    }
    const mustSave=replace || recover;
    const raw=JSON.stringify(next);
    let saved=false, priorWritten=false, previous;
    try {
      if (!disk && recover)disk=window.localStorage;
      if (!disk || stale() || (issue && !mustSave))throw Error('无法写入进度');
      const old=lastRaw;
      if(raw===old && !issue)return true;
      if(mustSave){
        if(['damaged','recovered'].includes(issue) && old!==null)disk.setItem(KEY+'.damaged',old);
        previous=disk.getItem(PRIOR);
        disk.setItem(PRIOR,JSON.stringify(temporary && memoryPrior || current));
        priorWritten=true;
      }
      disk.setItem(KEY,raw);
      saved=true; lastRaw=raw; temporary=false; memoryPrior=null;
      if(issue)warn(null);
      try{disk.setItem(FALLBACK, mustSave || old===null ? raw : old);}catch{}
    } catch {
      if (priorWritten && !saved) {
        try {
          if(previous===null)disk.removeItem(PRIOR);else disk.setItem(PRIOR,previous);
        }catch{}
      }
      if (!issue)warn('blocked');
      if (issue==='blocked' && lastRaw===null)temporary=true;
      if (mustSave || (strict&&!temporary))return false;
    }
    current=next;
    revision++;
    return saved;
  }

  // 塔防的原存档代码保持原有内存态、试学隔离和数据校验。合并版统一负责落盘。
  const guardStore = {
    getItem(k) { return k===GUARD ? JSON.stringify(current.guard) : null; },
    setItem(k,v) {
      if(k!==GUARD)return;
      const guard=JSON.parse(v);
      const spent=Math.max(0,current.guard.wallet.kilnMarks-guard.wallet.kilnMarks);
      commit({...current,guard,unused:Math.max(0,current.unused-spent)});
    }
  };

  function travelWrite(k,v) {
    check(ROUTE.includes(k) && !BXY.Save.trial);
    if((current.journey[k]??null)===v)return;
    const journey={...current.journey};
    if(v===null)delete journey[k];else journey[k]=v;
    // 不允许把尚未写成功的新旅程当成可恢复的旧行程。
    if(!commit({...current,journey},{strict:k===TRIP}) && k===TRIP && !temporary)
      throw new Error('远行进度无法保存，请回窑场备份');
  }
  const storage = Object.freeze({
    getItem(k){return ROUTE.includes(k)?current.journey[k]??null:null;},
    setItem(k,v){travelWrite(k,String(v));},
    removeItem(k){travelWrite(k,null);}
  });

  // 里程碑和钱包同次提交。复烧／改釉先消耗远行印，保证仅换入旧守窑档时不会再发。
  function credit(item,key) {
    if(!SEALS.includes(key) || item.earned.includes(key))return false;
    item.earned.push(key);
    item.pending.push(key);
    ++item.unused;
    ++item.guard.wallet.kilnMarks;
    return true;
  }
  function milestone(key) {
    if(BXY.Save.trial || !SEALS.includes(key) || current.earned.includes(key))return false;
    const next=clone(current);
    credit(next,key);
    commit(next);
    BXY.Save.load();
    return true;
  }
  function takeMail() {
    if(BXY.Save.trial || !current.pending.length)return [];
    const mail=current.pending.slice();
    commit({...current,pending:[]});
    return mail;
  }
  function voice(muted) {
    if(!BXY.Save.trial && current.muted!==!!muted)commit({...current,muted:!!muted});
  }
  function legacy(records) {
    check(object(records));
    if(Object.hasOwn(records,GUARD)){
      const original=records[GUARD];
      check(typeof original==='string' && original.length<=MAX);
      const old=read(original);
      check(old?.v===1 && old.wallet && Array.isArray(old.porcelains));
      const guard=old.levelSchema===2?guardData(old):BXY.Save.readLegacy(original);
      return prepareGuard(guard);
    }
    const keys=ROUTE.filter(k=>Object.hasOwn(records,k));
    check(keys.some(key=>key!=='yuci.options.v2'));
    const journey=KilnTravel.validate(Object.fromEntries(keys.map(k=>[k,records[k]])));
    const next=clone(current);
    next.journey=journey;
    // On an otherwise empty profile, keep a returning travel player's audio preferences.
    if(!lastRaw && !revision){
      const prefs=JSON.parse(journey['yuci.options.v2']||'{}');
      const run=JSON.parse(journey['yuci.run.v1']||'{}');
      next.muted=run.mute===true;
      for(const k of ['music','sfx'])if(Number.isFinite(prefs[k]))next.guard.settings[k]=Math.round(100*prefs[k]);
      if(typeof prefs.motion==='boolean')next.guard.settings.reduceMotion=!prefs.motion;
    }
    for(const key of KilnTravel.milestones(journey))credit(next,key);
    return prepare(next,'journey');
  }
  function prepareGuard(guard) {
    const next=clone(current);
    next.guard=guard;
    next.guard.wallet.kilnMarks+=next.unused;
    return prepare(next,'guard');
  }
  function prepare(next,part) {
    return {next,part,revision,details:describe(next)};
  }
  function parse(doc) {
    const data=read(doc);
    if(data?.format===FORMAT)return prepare(entire(data),'all');
    if(data?.format==='buxiyao3-portable-1')return prepareGuard(BXY.Save.decode(JSON.stringify(data)));
    if(data?.format==='yuci-portable-1')return legacy(data.records);
    if(data?.v===1 && data.wallet)return legacy({[GUARD]:doc});
    if(object(data) && ROUTE.some(k=>Object.hasOwn(data,k)))return legacy(data);
    throw new Error('无法识别备份');
  }
  function prepareLocal(part) {
    const records={};
    for(const k of part==='guard'?[GUARD]:ROUTE){
      const raw=window.localStorage.getItem(k);
      if(raw!==null)records[k]=raw;
    }
    return Object.keys(records).length?legacy(records):null;
  }
  function describe(data=current) {
    const d=data.guard;
    return {pieces:d.porcelains.length,levels:Object.values(d.levels).filter(l=>l.cleared).length,
      silver:d.wallet.silver,marks:d.wallet.kilnMarks,earned:data.earned.length,
      journey:KilnTravel.summary(data.journey)};
  }
  function apply(plan) {
    if(BXY.Save.trial || !plan || plan.revision!==revision || issue==='conflict')return false;
    const next=entire(plan.next);
    if(!commit(next,{replace:true}))return false;
    BXY.Save.load();
    return true;
  }
  function recover() {
    if(BXY.Save.trial || !['blocked','recovered'].includes(issue))return false;
    if(!commit(current,{recover:true}))return false;
    BXY.Save.load();
    return true;
  }
  function encode() {
    // export also works while a non-writable browser is holding a session in memory
    check(!BXY.Save.trial);
    const doc={...current,savedAt:new Date().toISOString()};
    return JSON.stringify(doc);
  }
  window.KilnArchive=Object.freeze({
    init,guardStore,storage,milestone,takeMail,describe,voice,parse,legacy,prepareLocal,apply,recover,encode,
    get issue(){return issue;},
    get temporary(){return temporary;},
    get muted(){return !!current?.muted;},
    get prior(){const data=prior();return data?prepare(data,'all'):null;},
    newGame(){return prepare(fresh(),'all');},
    attained:k=>!BXY.Save.trial && current.earned.includes(k)
  });
})();
