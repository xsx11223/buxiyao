// 存档读写（约定 07 第四节）。只有这里碰 localStorage；读写失败就只记在内存里，游戏照常玩。
(function () {
  const KEY = "buxiyao3.save";
  const VALID_LEVELS = new Set(["1-1", "1-2", "1-3", "2-1", "2-2", "2-3", "2-4"]);
  const fresh = () => ({
    v: 1,
    levelSchema: 2,
    wallet: { silver: 9800, cailiao: 36, qiliao: { macangtu: 0 } },
    porcelains: [],
    nextId: 1,
    team: [],
    gacha: { pulls: 0, sinceSix: 0, firstTenDone: false },
    kiln: { fired: 0 },
    levels: {},
    flags: { introSeen: false, battleGuide11: false },
    settings: { music: 60, sfx: 80, slowFire: true }
  });
  let data = null, memOnly = false, trial = false;

  // 烧窑改版后阶段编号不再通用，按当前手记原文归档并去重。
  function migrateNotes(notes) {
    const seen = new Set(notes.map(x => x?.t));
    return BXY.Firing.LINES.flatMap((lines,s) => lines.filter(t => seen.has(t)).map(t => ({s,t})));
  }

  // 旧存档迁移（levelSchema < 2）：原两关制（1-1 冬 / 1-2 春）→ 新六关两章制（1-1~1-3 冬 / 2-1~2-3 春）
  function migrate(d, rawObj) {
    const base = fresh();
    d.wallet = Object.assign(base.wallet, d.wallet || {});
    d.wallet.qiliao = Object.assign(base.wallet.qiliao, d.wallet.qiliao || {});
    d.gacha = Object.assign(base.gacha, d.gacha || {});
    d.kiln = Object.assign(base.kiln, d.kiln || {});
    d.levels = d.levels && typeof d.levels === "object" ? d.levels : {};
    d.flags = Object.assign(base.flags, d.flags || {});
    d.settings = Object.assign(base.settings, d.settings || {});
    if (!Array.isArray(d.porcelains)) d.porcelains = [];
    if (!Array.isArray(d.team)) d.team = [];

    const oldSchema = rawObj && typeof rawObj.levelSchema === "number" ? rawObj.levelSchema : 1;
    let changed = false;
    if (Array.isArray(d.kiln.notes) && BXY.Firing) {
      const notes = migrateNotes(d.kiln.notes);
      if (JSON.stringify(notes) !== JSON.stringify(d.kiln.notes)) {
        d.kiln.notes = notes;
        changed = true;
      }
    }
    if (rawObj && oldSchema < 2) {
      const lv = d.levels;
      // 旧存档有 1-2（旧春关）且无 1-3：视为已通关冬章，平滑解锁到 2-1
      if (lv["1-2"] && !lv["1-3"]) {
        const s1 = (lv["1-1"] && lv["1-1"].stars) || 3;
        lv["1-1"] = { cleared: true, stars: s1 };
        lv["1-2"] = { cleared: true, stars: s1 };
        lv["1-3"] = { cleared: true, stars: s1 };
        if (d.lastLevel === "1-2" || !VALID_LEVELS.has(d.lastLevel)) d.lastLevel = "2-1";
      }
      d.levelSchema = 2;
      changed = true;
    }
    if (d.lastLevel && !VALID_LEVELS.has(d.lastLevel)) {
      d.lastLevel = "1-1";
      changed = true;
    }
    return changed;
  }

  function load(options) {
    // 试烧只活在本页中。离开窑场后，设置里的重置和恢复也不能改到正式存档。
    if (trial || options?.trial) {
      trial = memOnly = true;
      return data = fresh();
    }
    try {
      const raw = localStorage.getItem(KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      data = parsed && typeof parsed === "object" ? Object.assign(fresh(), parsed) : fresh();
      const changed = migrate(data, parsed);
      if (changed) save();
    } catch (e) {
      memOnly = true;
      data = fresh();
    }
    return data;
  }
  function save() {
    if (memOnly) return;
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { memOnly = true; }
  }
  function reset() {
    data = fresh();
    if (trial) return data;
    try { localStorage.removeItem(KEY); } catch (e) {}
    save();
    return data;
  }

  // 只接收自己的备份格式。重新构造每个对象，未识别字段、外部文案、原型属性不进入界面。
  const BACKUP = KEY + '.beforeReplace', FORMAT = 'buxiyao3-portable-1';
  function check(ok) { if (!ok) throw new Error('存档内容不完整或版本不兼容'); }
  function count(x, max=1e9) {
    check(Number.isSafeInteger(x) && x>=0 && x<=max);
    return x;
  }
  function validate(raw) {
    const d=fresh(), P=BXY.Porcelain, R=BXY.Firing;
    check(raw?.v===1 && raw.levelSchema===2 && Array.isArray(raw.porcelains) && raw.porcelains.length<=10000);
    for (const key of ['silver','cailiao']) d.wallet[key]=count(raw.wallet[key]);
    d.wallet.qiliao.macangtu=count(raw.wallet.qiliao?.macangtu ?? 0);
    d.gacha.pulls=count(raw.gacha.pulls);
    d.gacha.sinceSix=count(raw.gacha.sinceSix);
    d.gacha.firstTenDone=raw.gacha.firstTenDone===true;
    d.kiln.fired=count(raw.kiln.fired);
    if(raw.kiln.seed) d.kiln.seed=count(raw.kiln.seed);
    if(Array.isArray(raw.kiln.notes)){
      d.kiln.notes=migrateNotes(raw.kiln.notes);
    }
    d.nextId=count(raw.nextId);
    const seen=new Set(), fired=new Set();
    const mods=list=>{
      check(Array.isArray(list) && list.length<=30);
      return list.map(({k,v})=>{
        check(['atk','hp','def','itv','cost','res'].includes(k) && Number.isFinite(v) && Math.abs(v)<=100);
        return {k,v};
      });
    };
    const cards=Object.values(P.KILN.DECKS);
    for(const x of raw.porcelains) {
      check(typeof x.id==='string' && /^p[1-9]\d{0,8}$/.test(x.id) && !seen.has(x.id));
      check(typeof x.kind==='string' && Object.hasOwn(P.KINDS,x.kind));
      seen.add(x.id);
      d.nextId=Math.max(d.nextId,Number(x.id.slice(1))+1);
      const {star,role}=P.KINDS[x.kind], level=count(x.level,3);
      const p={id:x.id,kind:x.kind,star,role,level,glaze:null,grade:null,glazeMat:null,fire:null,mutation:null,from:'gacha'};
      if(typeof x.got==='string' && /^\d{4}-[\dTZ:.+-]{10,28}$/.test(x.got)) p.got=x.got;
      if(level) {
        fired.add(x.id);
        for(const [k,dict] of [['glaze',P.GLAZES],['grade',P.GRADES],['fire',P.FIRES]]) {
          check(typeof x[k]==='string' && Object.hasOwn(dict,x[k]));
          p[k]=x[k];
        }
        p.glazeMat=P.KILN.GLAZE_MAT[p.glaze];
        if(Object.hasOwn(P.GIFTS,p.kind)){
          check(p.glaze===P.GIFTS[p.kind].glaze);
          p.from='master';
        }
        p.affixes=mods(x.affixes ?? []);
        p.cardMods=mods(x.cardMods ?? []);
        check(Array.isArray(x.kilnCards ?? []) && (x.kilnCards?.length || 0)<=3);
        p.kilnCards=(x.kilnCards || []).map(id=>{
          check(typeof id==='string' && cards.some(deck=>Object.hasOwn(deck,id)));
          return id;
        });
        if(typeof x.fireCard==='string' && Object.hasOwn(P.KILN.FIRECARDS,x.fireCard)) p.fireCard=x.fireCard;
        if(x.caiBonus==='half') p.caiBonus=x.caiBonus;
        if(x.kilnNumber) {
          p.kilnNumber=count(x.kilnNumber);
          check(R.ZONE_ORDER.includes(x.kilnZone));
          p.kilnZone=x.kilnZone;
          p.mainPiece=x.mainPiece===true;
          if(x.kilnSlot!=null){
            check(Number.isInteger(x.kilnSlot)&&x.kilnSlot>=1&&x.kilnSlot<=R.MAX_BATCH);
            p.kilnSlot=x.kilnSlot;
            p.routeEmber=x.routeEmber===true;
          }
        }
        const stats=P.stats(p);
        check([stats.hp,stats.atk,stats.interval,stats.cost].every(n=>Number.isFinite(n) && n>0) && stats.def>=0);
      }
      d.porcelains.push(p);
    }
    if(fired.has(raw.showpiece)) d.showpiece=raw.showpiece;
    if(fired.has(raw.kiln.last)) d.kiln.last=raw.kiln.last;
    check(d.nextId>=1 && Array.isArray(raw.team) && raw.team.length<=8 && raw.team.every(id=>fired.has(id)));
    d.team=[...new Set(raw.team)];
    check(d.team.length===raw.team.length);
    for(const [id,rec] of Object.entries(raw.levels)) {
      check(VALID_LEVELS.has(id) && typeof rec.cleared==='boolean');
      d.levels[id]={cleared:rec.cleared,stars:count(rec.stars,3)};
    }
    if(VALID_LEVELS.has(raw.lastLevel)) d.lastLevel=raw.lastLevel;
    for(const [k,v] of Object.entries(raw.flags || {})) if(/^[a-zA-Z][a-zA-Z0-9_-]{0,40}$/.test(k) && !Object.hasOwn(Object.prototype,k) && typeof v==='boolean') d.flags[k]=v;
    for(const k of ['music','sfx']) d.settings[k]=count(raw.settings[k],100);
    d.settings.slowFire=raw.settings.slowFire!==false;
    return d;
  }
  function encode(d=data) {
    return JSON.stringify({format:FORMAT, savedAt:new Date().toISOString(), save:d});
  }
  function decode(text) {
    check(typeof text==='string' && text.length<=5*1024*1024);
    const doc=JSON.parse(text);
    check(doc?.format===FORMAT);
    return validate(doc.save);
  }
  function previous() {
    if (trial) return null;
    try { return decode(localStorage.getItem(BACKUP)); } catch (_) { return null; }
  }
  function replace(next) {
    if (trial) return false;
    const clean=validate(next);
    // 任一写入失败都保留当前进度。切回旧进度时仍可撤回。
    try {
      const backup=encode(data);
      decode(backup);
      localStorage.setItem(BACKUP,backup);
      localStorage.setItem(KEY,JSON.stringify(clean));
    } catch (_) { return false; }
    data=clean;
    memOnly=false;
    return true;
  }
  window.BXY = window.BXY || {};
  BXY.Save = {
    get data() { return data || load(); },
    load, save, reset, encode, decode, previous, replace, fresh,
    get trial() { return trial; },
    get memOnly() { return memOnly; },
    // 一次改几项再存：BXY.Save.mut(d => { d.wallet.silver -= 300; })
    mut(fn) { fn(this.data); save(); return this.data; }
  };
})();
