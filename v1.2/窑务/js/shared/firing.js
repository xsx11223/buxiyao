// 留火路。抽坯、成色和词条分别抽样，换釉和挪匣不会重掷。
(function () {
  "use strict";
  const R = {}, P = BXY.Porcelain;
  function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hashStr(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
  R.rngOf = (seed, tag) => { const r = mulberry((Math.imul(seed >>> 0, 2654435761) ^ hashStr(tag)) >>> 0); r(); r(); return r; };
  R.newSeed = () => 1 + Math.floor(Math.random() * 999999);

  R.MAX_BATCH = 5;
  R.ZONE_ORDER = ["dadu", "xiaodu", "yutang"]; // 旧存档的窑位枚举
  R.STEPS = ["装匣", "满窑", "烧成", "开窑"];
  R.LINES = [
    ["套进匣钵，挡住烟灰和风火直冲，釉面才干净。", "匣底先垫块渣饼，烧热了，坯足才不粘匣。", "装匣下手要轻，拿重了，烧出来器口会歪。"],
    ["匣钵在窑里排成垛，垛与垛之间留出火路。", "火路相通，热气才能从窑头走到窑尾。"],
    ["起火先烧小火叫溜火，慢慢烘干水气，釉才亮。", "从火眼盯紧匣钵颜色，烧到发银红，火就够了。", "景德镇的把桩师傅看火照，就知道这窑瓷熟没熟。"],
    ["古时开窑匣钵还泛紫红，窑工裹湿布进去搬。", "瓷器出匣要逐件拣选，分出上色、二色和脚货。", "火性变幻难测，有时会烧出天然的窑变。"]
  ];
  // 秒、工序、镜头、师傅的话、音效。三维和低动态演示共用一条时间线。
  R.FILM = [
    [0,0,'装匣','将瓷坯安放于垫饼上，以匣钵隔绝烟灰，保护釉面。','rim'],
    [3.7,1,'满窑','匣钵层层叠放，形成匣柱。柱间留出的空隙，便是火路。','knock'],
    [7.6,2,'封门','火路已通。以砖封闭窑门，只留投柴口。','seal'],
    [10.1,2,'溜火','以小火缓慢烘去坯中水分，防止瓷坯开裂。','feed'],
    [13.4,2,'紧火','增添松柴，窑火穿过匣柱，自窑头直达窑尾。','fire'],
    [16.9,2,'看火照','窑中试片称为「火照」。取出火照，观察釉面，便可判断火候。','slide'],
    [20.6,2,'停火候凉','火候已足，停止投柴。待窑温自然下降，方可开窑。','fired'],
    [23.4,3,'开窑','入窑时灰暗的青料，经烈火烧炼，已显出清透的青花。','chime']
  ];
  R.filmEnd=26.8;
  R.TIERS = {perfect:"天工把桩", good:"火候纯青", normal:"平稳出窑", fast:"旧版速烧"};
  R.KINDS = P.KINDS;
  R.GLAZES = Object.fromEntries(Object.entries(P.GLAZES).map(([id,g]) => [id, g.name]));
  R.GRADES = Object.fromEntries(Object.entries(P.GRADES).map(([id,g]) => [id, g.name]));

  // 新手先准备能在同一路口合击的一对，医疗不计入攻击釉色。
  R.openingPair = pieces => {
    const type = p => P.KINDS[p.kind], place = p => type(p).place || P.ROLES[type(p).role].place;
    const ground = pieces.filter(p => place(p)==='ground');
    const high = pieces.filter(p => place(p)==='high' && type(p).role!=='medic');
    for(const a of ground) for(const b of high) if(a.glaze!==b.glaze)return [a,b];
    return [ground[0],high[0]];
  };
  R.prepare = d => {
    // 同星保留入库顺序。仅首窑从各职业组挑一件，再按星级补齐空位。
    const blanks = d.porcelains.filter(p => p.level === 0).sort((a,b) => b.star-a.star);
    const selected = new Set();
    if (d.kiln.fired === 0) {
      for (const roles of [["vanguard","guard"],["sniper"],["caster"],["medic"]]) {
        const p = blanks.find(x => roles.includes(P.KINDS[x.kind].role));
        if (p) selected.add(p);
      }
      // 第五位为下一关备防空。没有第二件高台狙击就优先补输出。
      const spare = blanks.filter(x => !selected.has(x) && P.KINDS[x.kind].role !== 'medic');
      const extra = spare.find(x => {
        const k = P.KINDS[x.kind];
        return k.role==='sniper' && (k.place || P.ROLES[k.role].place)==='high';
      }) || spare[0];
      if (extra) selected.add(extra);
    }
    for (const p of blanks) {
      if (selected.size >= R.MAX_BATCH) break;
      selected.add(p);
    }
    const pieces = [...selected].map(({id,kind,star}) => {
      const starter = {vanguard:'tonghong',guard:'tonghong',sniper:'qinghua',caster:'tonglv',medic:'yingqing'};
      const glaze = (d.kiln.fired===0 && starter[P.KINDS[kind].role]) || P.defaultGlaze(kind);
      return {id,kind,star,glaze,original:glaze};
    });
    if (!pieces.length) return null;
    const focus = pieces.reduce((a,b) => b.star > a.star ? b : a).id;
    return {seed:d.kiln.seed || R.newSeed(), n:d.kiln.fired+1, pieces, focus, total:pieces.length};
  };
  R.focus = (batch,id,glaze) => {
    const p = batch.pieces.find(x => x.id === id);
    if (!p || !Object.hasOwn(R.GLAZES,glaze)) return;
    // 每件独立保留釉色，只有主烧资格随点选切换。
    if(batch.refire && id===batch.focus)return;
    if(!batch.refire)batch.focus = id;
    p.glaze = glaze;
  };
  R.addPiece = (d,batch,id) => {
    if (!batch || batch.pieces.length >= R.MAX_BATCH || batch.pieces.some(x => x.id === id)) return false;
    const raw = d.porcelains.find(p => p.id === id && p.level === 0);
    if (!raw) return false;
    const glaze = P.defaultGlaze(raw.kind);
    batch.pieces.push({id:raw.id, kind:raw.kind, star:raw.star, glaze, original:glaze});
    batch.total = batch.pieces.length;
    if (!batch.focus) batch.focus = raw.id;
    return true;
  };
  R.removePiece = (batch,id) => {
    if (!batch || (batch.refire && id===batch.focus)) return false;
    const idx = batch.pieces.findIndex(x => x.id === id);
    if (idx < 0) return false;
    batch.pieces.splice(idx,1);
    batch.total = batch.pieces.length;
    if (batch.focus === id) {
      batch.focus = batch.pieces[0]?.id || null;
      // 换主烧时，陪烧的釉也保留。
    }
    return true;
  };

  // 千分数。每行依次为窑变、收灵火后的窑变、精品。
  const mainRates = {
    perfect:[[220,400],[280,460],[350,550]],
    good:[[50,150,300],[100,220,450],[150,300,600]],
    normal:[[15,65,120]], fast:[[10,10,80]]
  };
  const sideRates = {perfect:[50,70,300], good:[15,30,150], normal:[5,10,60], fast:[3,3,50]};
  R.ratesFor = (tier,star,isMain,spirit) => {
    const rows = mainRates[tier];
    const [base,boost,jp] = isMain ? rows[star-4] || rows[0] : sideRates[tier];
    const y = spirit ? boost : base, j = jp ?? 1000-y;
    return {yaobian:y/1000, jingpin:j/1000, zhengpin:(1000-y-j)/1000};
  };
  R.spiritChance = star => star === 6 ? 2/3 : star === 5 ? 1/2 : 1/3;
  // 火印是这一件坯的游戏提示，不把釉色和窑位硬绑定。换釉/退出重进都不会重掷。
  R.heatZone = (batch,id) => Math.floor(R.rngOf(batch.seed,'position-'+id)()*3);
  R.fireLine = { silver:.68, goldLo:.79, goldHi:.91, seconds:4.4 };
  R.firePlan = batch => {
    const piece = batch?.pieces?.find(p => p.id === batch.focus);
    if(!piece)return null;
    return { want:R.heatZone(batch,piece.id), offered:R.rngOf(batch.seed,'spirit-'+batch.n)() < R.spiritChance(piece.star) };
  };
  R.judgeFire = (batch, zone, heat) => {
    const plan=R.firePlan(batch),line=R.fireLine;
    if (!plan || !Number.isFinite(heat) || heat < line.silver || heat>1 || !Number.isInteger(zone) || !R.ZONE_ORDER[zone]) return null;
    const {want,offered}=plan;
    const score=Number(zone===want) + Number(heat<1);
    return {tier:['normal','good','perfect'][score], zone, spirit:offered && heat>=line.goldLo && heat<=line.goldHi};
  };
  // 旧版控火模拟仍供数值工具复测。实际界面只用上面的配位和火色判定。
  R.WARMUP = .6;
  R.OVERTIME = 20;
  R.TIME_LIMIT = 28;
  R.newQte = batch => {
    const focus = batch?.pieces?.find(p => p.id === batch.focus);
    if (!focus) return null;
    const star = focus.star, i = star-3;
    return {time:0, progress:.3, perfect:true, tier:null, spirit:false, charge:0,
      offered:R.rngOf(batch.seed,'spirit-'+batch.n)() < R.spiritChance(star),
      gold:null, trip:null, transit:0, center:.20, velocity:0, core:.20, target:.20, turn:R.WARMUP,
      size:.34, speed:[.14,.22,.31,.40][i],
      interval:[1.55,1.15,.82,.58][i], dash:[0,.10,.22,.32][i],
      random:R.rngOf(batch.seed,'motion-'+batch.n)};
  };

  // 每个物理步采样一次。离火后只有完整的去程、收火、回程才能保住天工。
  R.track = (q,dt,hit,gold) => {
    if (q.tier || q.time < R.WARMUP) return;
    if (q.perfect && !hit && !q.trip) {
      if (q.gold == null || q.spirit) q.perfect = false;
      else q.trip = 'out';
    }
    if (q.trip === 'out') {
      if (hit) q.perfect = false;
      else if (gold) { q.trip = 'charge'; q.transit = 0; }
      else if ((q.transit += dt) > .7) q.perfect = false;
    }
    if (!q.spirit) {
      q.charge = Math.min(1,Math.max(0,q.charge + (gold ? .5 : -.12)*dt));
      if (q.trip === 'charge' && !gold && (hit || (q.transit += dt) > .7)) q.perfect = false;
      if (q.charge >= 1-1e-9) {
        q.spirit = true;
        q.charge = 1;
        if (q.trip) { q.trip = 'back'; q.transit = 0; }
      }
    }
    if (q.trip === 'back') {
      if (hit) q.trip = null;
      else if ((q.transit += dt) > .7) q.perfect = false;
    }
    // 只加速火候条，灵火仍按实际秒数计。拉锯到时仍未满则平稳出窑。
    const scale = 1 + Math.max(0,q.time-R.OVERTIME)/(R.TIME_LIMIT-R.OVERTIME);
    q.progress = Math.min(1,Math.max(0,q.progress + (hit ? .115 : gold ? -.055 : -.09)*dt*scale));
    if (q.progress === 1) {
      if (q.trip) q.perfect = false;
      q.tier = q.perfect ? 'perfect' : 'good';
    } else if (!q.progress || q.time >= R.TIME_LIMIT-1e-9) q.tier = 'normal';
  };
  R.tick = (q,dt,held) => {
    if (q.tier) return;
    q.time += dt;
    const half = q.size/2;
    q.velocity = (q.velocity + (held ? 2.35 : -1.95)*dt) * Math.pow(.955, dt*60);
    q.velocity = Math.max(-.92,Math.min(.92,q.velocity));
    q.center += q.velocity*dt;
    if (q.center < half) { q.center = half; q.velocity *= -.18; }
    if (q.center > 1-half) { q.center = 1-half; q.velocity = 0; }
    if (q.time >= q.turn) {
      q.turn = q.time + q.interval*(.75+.5*q.random());
      // 首次向上游动，避免绿框停在底部也能全程命中。
      q.target = q.pace == null ? .60+.24*q.random() : .07+.86*q.random();
      q.pace = q.speed*(q.random() < q.dash ? 1.65 : 1);
    }
    const step = (q.pace || 0)*dt;
    q.core += Math.max(-step,Math.min(step,q.target-q.core));
    if (q.offered && q.gold == null && q.time >= 2)
      q.gold = q.core + (q.core < .5 ? .43 : -.43);
    R.track(q,dt,Math.abs(q.center-q.core)<=half,
      q.gold != null && Math.abs(q.center-q.gold)<=half);
  };

  // 两项奖励是游戏规则。先从正品转到窑变，若遇特殊档位，最多把余量转完。
  R.chance = (batch,p,q) => {
    const main = p.id===batch.focus;
    const base = R.ratesFor(q.tier,p.star,main,q.spirit);
    const trio = new Set(batch.pieces.map(x=>x.glaze)).size>=3;
    const add = main && q.route ? Math.min(base.zhengpin,(trio?.10:0)+(q.route.ember?.15:0)) : 0;
    return {...base,yaobian:base.yaobian+add,zhengpin:base.zhengpin-add,trio};
  };
  // 复烧只晋一品，原件独占主烧位。窑印到结算时才扣，取消、回退、重看不消费。
  R.refireBatch = (d,id) => {
    const p=d.porcelains.find(x=>x.id===id);
    if(!BXY.Craft.canRefire(p)||!(d.wallet.kilnMarks>=1))return null;
    const piece={id,kind:p.kind,star:p.star,glaze:p.glaze,original:p.glaze};
    return {n:d.kiln.fired+1,seed:d.kiln.seed||R.newSeed(),total:1,focus:id,pieces:[piece],
      refire:{id,grade:p.grade,misses:p.refires||0,next:p.grade==='zhengpin'?'jingpin':'yaobian'}};
  };
  // 改釉独占一窑。保留品级、原词条和晋品保底，须以火印定色，不能与晋品同时发生。
  R.reglazeBatch = (d,id,glaze) => {
    const p=d.porcelains.find(x=>x.id===id);
    if(!BXY.Craft.canReglaze(p) || !(d.wallet.kilnMarks>=1) || !Object.hasOwn(R.GLAZES,glaze) || glaze===p.glaze) return null;
    const piece={id,kind:p.kind,star:p.star,glaze,original:p.glaze};
    return {n:d.kiln.fired+1,seed:d.kiln.seed||R.newSeed(),total:1,focus:id,pieces:[piece],
      reglaze:{id,glaze,from:p.glaze,grade:p.grade}};
  };
  function finishGlaze(d,batch,q) {
    const change=batch.reglaze;
    if(!change || q.legacy || batch.refire || q.spirit || q.tier!=='good' || q.route?.ember!==true ||
       batch.focus!==change.id || batch.total!==1 || batch.pieces?.length!==1)return null;
    const next=R.reglazeBatch(d,change.id,change.glaze);
    if(!next || next.reglaze.from!==change.from || next.reglaze.grade!==change.grade ||
       !['id','kind','star','glaze','original'].every(k=>next.pieces[0][k]===batch.pieces[0]?.[k]))return null;
    const p=d.porcelains.find(x=>x.id===change.id);
    p.glaze=change.glaze;p.glazeMat=P.KILN.GLAZE_MAT[p.glaze];
    p.kilnNumber=batch.n;p.kilnSlot=1;p.mainPiece=true;p.routeEmber=true;
    p.kilnZone=R.ZONE_ORDER[R.heatZone(batch,p.id)];
    d.wallet.kilnMarks--;
    d.kiln.fired=batch.n;d.kiln.last=p.id;
    return [{...next.pieces[0],grade:p.grade,zone:p.kilnZone}];
  }
  R.promotion = (batch,rates) => batch.refire.misses>=2 ? 1 :
    batch.refire.grade==='jingpin' ? rates.yaobian : 1-rates.zhengpin;
  R.results = (batch,q) => batch.pieces.map(p => {
    const rates = R.chance(batch,p,q);
    const roll = R.rngOf(batch.seed,'grade-'+batch.n+'-'+p.id)();
    const ref=batch.refire;
    const grade = ref && p.id===ref.id ? (roll<R.promotion(batch,rates)?ref.next:ref.grade) :
      roll < rates.yaobian ? 'yaobian' : roll < 1-rates.zhengpin ? 'jingpin' : 'zhengpin';
    const pos = p.id===batch.focus && R.ZONE_ORDER[q.zone] ? q.zone : R.heatZone(batch,p.id);
    return {...p, grade, zone:R.ZONE_ORDER[pos]};
  });

  // 每次结算只允许写入当前匣钵，禁止旧版批处理继续烧制余坯。
  R.finish = (d,batch,q) => {
    if (!batch || !q || q.legacy || !Object.hasOwn(R.TIERS,q.tier) || d.kiln.fired+1 !== batch.n) return null;
    if(batch.reglaze) return finishGlaze(d,batch,q);
    const byId = new Map(d.porcelains.map(p => [p.id,p]));
    const ids = batch.pieces.map(p => p.id);
    const ref=batch.refire;
    if(ref){
      const fresh=R.refireBatch(d,ref.id);
      if(!fresh||batch.focus!==ref.id||ids[0]!==ref.id||batch.pieces[0].glaze!==fresh.pieces[0].glaze||
         ref.grade!==fresh.refire.grade||ref.misses!==fresh.refire.misses||ref.next!==fresh.refire.next||
         q.legacy||q.tier!=='good'||!q.route||q.spirit)return null;
    }
    if (!ids.length || ids.length > R.MAX_BATCH || !ids.includes(batch.focus) ||
        ids.length !== batch.total || new Set(ids).size !== ids.length ||
        batch.pieces.some(p => (p.id!==ref?.id && byId.get(p.id)?.level !== 0) || byId.get(p.id).kind !== p.kind ||
          byId.get(p.id).star !== p.star || !Object.hasOwn(R.GLAZES,p.glaze))) return null;
    const results = R.results(batch,q);
    const fired = results.map((x,i) => {
      const original=ref && x.id===ref.id ? byId.get(x.id):null;
      const rng=R.rngOf(batch.seed,'affix-'+batch.n+'-'+x.id);
      const same=original && ref.grade===x.grade;
      return {
        ...(original ? {refires:same?ref.misses+1:0} :
          {level:1,glaze:x.glaze,fire:'ping',glazeMat:P.KILN.GLAZE_MAT[x.glaze],kilnCards:[],cardMods:[],mastery:0,refires:0}),
        grade:x.grade,kilnNumber:batch.n,kilnZone:x.zone,kilnSlot:i+1,routeEmber:!!q.route?.ember,mainPiece:x.id===batch.focus,
        affixes:same ? original.affixes||[] : P.rollAffixes(P.KILN.GRADE_AFFIX[x.grade],rng,false,P.KINDS[x.kind].role,original?.affixes)
      };
    });
    if(ref)d.wallet.kilnMarks--;
    results.forEach((x,i) => Object.assign(byId.get(x.id),fired[i]));
    d.kiln.fired = batch.n;
    d.kiln.last = batch.focus;

    return results;
  };
  BXY.Firing = R;
})();
