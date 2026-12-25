// 瓷器规则：器型表、抽卡（含首次十连保底）、成色和釉怎么定、系数、toBattleUnit（约定 07 第三节）。
// 基础数值以 js/shared/porcelain_data.js（地图对话管）为准；它还没写时，用这里 BASE 的占位数（V3 5.2）。
(function () {
  // skill / skillName 是职业默认；天球瓶、将军罐有自己的小技能，界面一律用下面的 skillOf(kind) 取（11-29 夜）
  const ROLES = {
    vanguard: { name: "先锋", short: "锋", place: "ground", skill: "tianxiang", ult: "luhuo", skillName: "添香", ultName: "炉火通红", dmgType: "phys" },
    guard:    { name: "重装", short: "重", place: "ground", skill: "zhenshou", ult: "shihou", skillName: "镇守", ultName: "狮吼", dmgType: "phys" },
    sniper:   { name: "狙击", short: "狙", place: "high", skill: "lianzhu", ult: "yixiantian", skillName: "连珠", ultName: "一线天", dmgType: "phys" },
    caster:   { name: "术师", short: "术", place: "high", skill: "youhuo", ult: "chunshui", skillName: "釉火", ultName: "春水", dmgType: "arts" },
    medic:    { name: "医疗", short: "医", place: "high", skill: "ganlu", ult: "pusa", skillName: "甘露", ultName: "普洒", dmgType: "heal" }
  };
  // 剑客（11-30 新职业，青花大盘）：先设成不可枚举。收藏页、编队页按 Object.entries(ROLES) 出职业标签，
  // 可枚举的话会多一个空的「剑客」标签；ROLES.jianke 直接取照样取得到（toBattleUnit、skillOf 用）。
  // 青花大盘进卡池那天，把这一条挪进上面的字面量（界面对话做，顺手看一眼标签排版）
  Object.defineProperty(ROLES, "jianke", { enumerable: false, value: { name: "剑客", short: "剑", place: "high", skill: "lapi", ult: "luluqianzhuan", skillName: "拉坯", ultName: "辘轳千转", dmgType: "phys" } });
  const SKILL_DESC = {
    tianxiang: "攒满 30 技力，回 10 点薪火", luhuo: "前方一片寒潮持续灼烧，自己挡 3 个",
    zhenshou: "一段时间内防御大涨", shihou: "前方三格内的寒潮全部推后一格并晕住",
    lianzhu: "下一次攻击打三下", yixiantian: "朝选定方向打一条直线，穿透所有寒潮",
    youhuo: "攻击力上升，打的范围变大", chunshui: "选定方向扇形范围持续法术伤害",
    ganlu: "一段时间内同时治疗两件瓷器", pusa: "周围一大圈瓷器回满一半生命",
    lapi: "攒满后，下一圈甩远一圈，打周围两圈", luluqianzhuan: "盘子连转好几圈，周围两圈的寒潮一直挨打",
    changyan: "攒满后，下一下喷一道长焰，里面的地面寒潮都烧一下"
  };
  // pool: 12-01 的抽卡池只放有图的 8 种（约定 07 第 3.1 节）
  const KINDS = {
    guaner:       { name:"贯耳瓶",star:4,role:"sniper",mat:"qingliao",pool:false,place:"ground" },
    zhihu:        { name:"执壶",star:4,role:"vanguard",mat:"yingqingyou",pool:false,place:"ground" },
    xianglu:      { name: "香炉",   star: 3, role: "vanguard", mat: "tongliao",    pool: true },
    denglongzun:  { name: "灯笼尊", star: 4, role: "sniper",   mat: "tongliao",    pool: false, place: "ground" },   // 11-30：狙击、站地面（原先锋、青料）
    cishi:        { name: "瓷狮",   star: 4, role: "guard",    mat: "qingliao",    pool: true },
    jiangjunguan: { name: "将军罐", star: 5, role: "guard",    mat: "tongliao",    pool: true },
    meiping:      { name: "梅瓶",   star: 4, role: "sniper",   mat: "qingliao",    pool: true },
    shangping:    { name: "赏瓶",   star: 5, role: "sniper",   mat: "qingliao",    pool: false },
    tianqiuping:  { name: "天球瓶", star: 6, role: "sniper",   mat: "qingliao",    pool: true },
    hulu:         { name: "葫芦瓶", star: 3, role: "caster",   mat: "yingqingyou", pool: true },
    yuhuchun:     { name: "玉壶春", star: 5, role: "caster",   mat: "tongliao",    pool: true },
    taibaizun:    { name: "太白尊", star: 5, role: "caster",   mat: "tongliao",    pool: false },
    jingping:     { name: "净瓶",   star: 4, role: "medic",    mat: "yingqingyou", pool: true },
    guanyinping:  { name: "观音瓶", star: 6, role: "medic",    mat: "yingqingyou", pool: false },
    qinghuapan:   { name: "青花大盘", star: 5, role: "jianke", mat: "qingliao",    pool: false }   // 11-30 新加，模型没做，不进池
  };
  const TIERS = { 3: { name: "民窑坯", color: "素白" }, 4: { name: "官搭坯", color: "青" }, 5: { name: "官窑坯", color: "紫" }, 6: { name: "御窑坯", color: "金" } };
  const GLAZES = {
    // heal*：医疗的出手是治疗，釉的被动走 porcelain_data.js 的 glazes[釉].heal（约定 07 第 3.3 节）；数值多是推断，文案不写死数字
    qinghua:  { name: "青花", trait: "pierce", traitName: "穿透", desc: "目标后方一格的敌人受到一半伤害", healName: "分润", healDesc: "同时为范围内另一件受损瓷器恢复部分生命", color: "#3E6FC4" },
    tonghong: { name: "铜红", trait: "crit",   traitName: "暴击", desc: "攻击有一定概率造成暴击", healName: "暴愈", healDesc: "治疗时有一定概率提高恢复量", color: "#B3362B" },
    tonglv:   { name: "铜绿", trait: "splash", traitName: "溅射", desc: "命中时对目标周围的敌人造成溅射伤害", healName: "漫润", healDesc: "同时治疗目标周围的瓷器", color: "#3F9A6E" },
    yingqing: { name: "影青", trait: "slow",   traitName: "减速", desc: "命中后降低目标的移动速度", healName: "釉护", healDesc: "短时间内降低受治疗瓷器所承受的伤害", color: "#9CC8C4" }
  };
  const YAOBIAN_TRAITS = {
    qinghua:  { name: "窑光贯阵", desc: "穿透距离增加 0.8 格，穿透伤害提高至 75%。穿透命中后恢复 1 点技力", healName: "窑光分润", healDesc: "次要目标获得 75% 的治疗量，并解除受潮" },
    tonghong: { name: "郎红炽焰", desc: "暴击率提高 12 个百分点。暴击造成 1.85 倍伤害，另附攻击力 20% 的法术伤害", healName: "郎红生辉", healDesc: "暴愈率提高 12 个百分点。暴愈时治疗量增至 1.85 倍，并恢复 1 点薪火" },
    tonglv:   { name: "孔雀流翠", desc: "溅射半径增加 0.35 格，溅射伤害提高至 60%。命中的敌人在 2 秒内多承受 12% 伤害", healName: "孔雀润泽", healDesc: "周围瓷器获得 65% 的治疗量。受疗瓷器若正随时间恢复技力，额外恢复 1 点" },
    yingqing: { name: "冰裂凝霜", desc: "敌人移速降至原速的 58%，减速时间延长 1.2 秒。对已减速的敌人增伤 15%", healName: "冰裂护佑", healDesc: "釉护期间减伤 25%，每秒恢复 1.5% 的最大生命值。持续时间延长 1.5 秒" }
  };
  const yaobianTrait = (p, preview) => {
    if (!p || (!preview && p.grade !== "yaobian")) return null;
    const Y = YAOBIAN_TRAITS[p.glaze]; if (!Y) return null;
    const heal = p.role === "medic" || (KINDS[p.kind] && KINDS[p.kind].role === "medic");
    return { name: heal ? Y.healName : Y.name, desc: heal ? Y.healDesc : Y.desc };
  };
  // 这件瓷器的釉被动叫什么、怎么说（医疗用 heal 那层）
  const traitText = p => {
    const G = GLAZES[p.glaze]; if (!G) return null;
    const heal = KINDS[p.kind] && KINDS[p.kind].role === "medic";
    return { name: heal ? G.healName : G.traitName, desc: heal ? G.healDesc : G.desc };
  };
  // 釉料：满窑时选；三种釉料对三个窑位（烧窑链路第一节）
  const MATS = {
    qingliao:    { name: "青料",   zone: "dadu",   jin: ["qinghua", 0],  qing: ["qinghua", -1], qingNote: "发灰" },
    tongliao:    { name: "铜料",   zone: "xiaodu", jin: ["tonghong", 0], qing: ["tonglv", 0],   qingNote: "" },
    yingqingyou: { name: "影青釉", zone: "yutang", jin: ["yingqing", 0], qing: ["yingqing", -1], qingNote: "泛黄" }
  };
  const ZONES = {
    dadu:   { name: "大肚", temp: "1300–1320℃", mat: "qingliao",    slots: 4 },
    xiaodu: { name: "小肚", temp: "1260–1300℃", mat: "tongliao",    slots: 3 },
    yutang: { name: "余堂", temp: "1170–1260℃", mat: "yingqingyou", slots: 3 }
  };
  const GRADES = { shengshao: { name: "生烧", short: "生", k: 0.85 }, zhengpin: { name: "正品", short: "正", k: 1.0 }, jingpin: { name: "精品", short: "精", k: 1.15 }, yaobian: { name: "窑变", short: "变", k: 1.15 } };
  const FIRES = { meng: { name: "猛火" }, wen: { name: "文火" }, ping: { name: "不偏" } };
  const LEVEL_K = { 1: 0.6, 2: 0.8, 3: 1.0 }, STAR_K = { 3: 0.8, 4: 0.9, 5: 1.0, 6: 1.08 };
  // 占位基础数值：V3 5.2，5 星 3 级正品；同职业的器型共用
  const BASE = {
    vanguard: { hp: 1950, atk: 530, def: 340, res: 0,  interval: 1.05, block: 2, cost: 12 },
    guard:    { hp: 3200, atk: 590, def: 580, res: 10, interval: 1.2,  block: 3, cost: 21 },
    sniper:   { hp: 1600, atk: 810, def: 160, res: 0,  interval: 1.0,  block: 1, cost: 14 },
    caster:   { hp: 1550, atk: 630, def: 120, res: 20, interval: 1.6,  block: 1, cost: 20 },
    medic:    { hp: 1550, atk: 460, def: 130, res: 5,  interval: 2.85, block: 1, cost: 17 },
    jianke:   { hp: 1450, atk: 1000, def: 150, res: 10, interval: 1.5, block: 1, cost: 16 }   // 11-30，同 porcelain_data.js 的剑客
  };
  const RATES = [[6, 0.02], [5, 0.08], [4, 0.50], [3, 0.40]];
  const PITY = 60;               // 连续 60 次没出六星，第 60 次必出
  const COST = { one: 300, ten: 3000 };
  const UPGRADE = { 2: { cailiao: 10, silver: 800 }, 3: { cailiao: 30, silver: 2400 } };

  // 地图对话的数值表（js/shared/porcelain_data.js）。有就以它为准：数值、卡池、概率、保底、首次十连都照它，
  // 这样游戏里抽出来、打出来的和 08 平衡验算对得上；没有时用这里的占位。
  const D = () => (window.BXY && BXY.PorcelainData && BXY.PorcelainData.gacha) ? BXY.PorcelainData : null;
  const poolKinds = () => D() && D().gacha.pool1201 ? D().gacha.pool1201.filter(k => KINDS[k]) : Object.keys(KINDS).filter(k => KINDS[k].pool);
  const rates = () => D() ? Object.keys(D().gacha.starRate).map(s => [+s, D().gacha.starRate[s]]).sort((a, b) => b[0] - a[0]) : RATES;
  const pick = (arr, rng) => arr[Math.floor(rng() * arr.length) % arr.length];

  // 这一抽出六星的概率。数值表：50 抽不出六星，之后每抽 +2%；占位：第 60 抽必出
  function sixRate(sinceSix) {
    const base = rates().find(r => r[0] === 6)[1];
    if (!D() || !D().gacha.pity) return sinceSix + 1 >= PITY ? 1 : base;
    const p = D().gacha.pity;
    return Math.min(1, base + Math.max(0, sinceSix - p.sixAfter + 1) * p.sixStep);
  }
  // 六星概率涨了，其他星级按比例让出来
  function rollStar(sinceSix, rng) {
    const R = rates(), base6 = R.find(r => r[0] === 6)[1], p6 = sixRate(sinceSix), k = (1 - p6) / (1 - base6);
    let r = rng(), acc = 0;
    for (const [s, p] of R) { acc += s === 6 ? p6 : p * k; if (r < acc) return s; }
    return 3;
  }
  // 按「这一档概率 ÷ 这一档有几种」的权重，在候选器型里挑一种（数值表 firstTen 的 perRole 规则）
  function weightedKind(cands, rng) {
    const R = {}, pool = poolKinds();
    rates().forEach(([s, p]) => R[s] = p);
    const w = cands.map(k => R[KINDS[k].star] / pool.filter(x => KINDS[x].star === KINDS[k].star).length);
    let r = rng() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < cands.length; i++) { r -= w[i]; if (r <= 0) return cands[i]; }
    return cands[cands.length - 1];
  }
  // 首次十连：天球瓶与梅瓶、四个职业各一件、四件随机。五星保底只调整职业位。
  function firstTen(rng) {
    const ft = (D() && D().gacha.firstTen) || { guaranteedStar: 5, fixed: ["tianqiuping","meiping"], perRole: ["vanguard", "guard", "caster", "medic"], free: 4, shuffle: true };
    const pool = poolKinds();
    const kinds = ft.fixed.slice();
    ft.perRole.forEach(role => kinds.push(weightedKind(pool.filter(k => KINDS[k].role === role), rng)));
    for (let i = 0; i < ft.free; i++) kinds.push(kindOfStar(rollStar(0, rng), rng));
    const star = ft.guaranteedStar;
    if (!kinds.some(k => KINDS[k].star === star)) {
      // 只提升同职业的低星坯，保留两件赠坯和所有随机抽取的结果。
      const slot = k => ft.fixed.length + ft.perRole.indexOf(KINDS[k].role);
      const upgrades = pool.filter(k => KINDS[k].star === star &&
        ft.perRole.includes(KINDS[k].role) && KINDS[kinds[slot(k)]].star < star);
      const bonus = pick(upgrades, rng);
      kinds[slot(bonus)] = bonus;
    }
    if (ft.shuffle) for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
    return kinds;
  }
  function kindOfStar(star, rng) {
    const ks = poolKinds().filter(k => KINDS[k].star === star);
    return ks.length ? pick(ks, rng) : pick(poolKinds(), rng);
  }
  function blank(save, kind) {
    const d = save, K = KINDS[kind];
    return { id: "p" + (d.nextId++), kind, star: K.star, role: K.role, level: 0, glazeMat: null, glaze: null, grade: null, fire: null,
      mutation: null, from: "gacha", got: new Date().toISOString() };
  }
  // 抽 n 次（1 或 10）。首次十连照 firstTen()：五个职业齐、必有五星、天球瓶和梅瓶（约定 07 第六节、数值表 gacha.firstTen）。
  // 只算结果、改计数，不扣钱也不入库；入库由调用方做（BXY.Porcelain.commitPull）。
  function roll(save, n, rng) {
    rng = rng || Math.random;
    const g = save.gacha, first = n === 10 && !g.firstTenDone;
    let since = g.sinceSix, kinds = [];
    if (first) {
      kinds = firstTen(rng);
      const last = kinds.map(k => KINDS[k].star).lastIndexOf(6);   // 打乱后最后一只六星之后又抽了几次
      since = last < 0 ? since + n : n - 1 - last;
    } else {
      for (let i = 0; i < n; i++) {
        const s = rollStar(since, rng);
        since = s === 6 ? 0 : since + 1;
        kinds.push(kindOfStar(s, rng));
      }
    }
    return { kinds, sinceSix: since, first };
  }
  // 抽完写进存档：扣钱、加坯、改计数。返回新坯（带 isNew：这种器型第一次拿到）。
  function commitPull(n, rng) {
    const S = BXY.Save, d = S.data;
    if(n!==1&&n!==10)return {error:"请选择一件或十件。"};
    const free = n === 10 && !d.gacha.firstTenDone;
    if (d.porcelains.length+n>10000) return {error:"瓷器库已满，本次未扣除银两。"};
    const cost = free ? 0 : (n === 10 ? COST.ten : COST.one);
    if (d.wallet.silver < cost) return { error: "银两不够" };
    const r = roll(d, n, rng);
    const owned = new Set(d.porcelains.map(p => p.kind));
    const items = r.kinds.map(k => { const b = blank(d, k); b.isNew = !owned.has(k); owned.add(k); return b; });
    d.wallet.silver -= cost;
    d.gacha.pulls += n; d.gacha.sinceSix = r.sinceSix;
    if (n === 10) d.gacha.firstTenDone = true;
    items.forEach(b => { const c = Object.assign({}, b); delete c.isNew; d.porcelains.push(c); });
    S.save();
    return { items, free, cost };
  }

  // ---- 烧窑：釉和成色（烧窑链路「成色算法」） ----
  function glazeOf(mat, atmos) { return MATS[mat][atmos === "qing" ? "qing" : "jin"][0]; }
  function atmosScore(mat, atmos) { return MATS[mat][atmos === "qing" ? "qing" : "jin"][1]; }
  function placeScore(mat, zone) { return ZONES[zone] && ZONES[zone].mat === mat ? 0 : -1; }
  function gradeOf(score, firstKiln) {
    let g = score >= 1 ? "jingpin" : score === 0 ? "zhengpin" : "shengshao";
    if (firstKiln && g === "shengshao") g = "zhengpin";
    return g;
  }

  // ---- 烧窑 v3（11-29 用户：三步、加随机、成色参差不齐）----
  // 词条：k 是改哪一项。atk / hp / def / itv 按百分比（itv 是出手间隔，负的 = 出手更快）；res（法抗）、cost（部署薪火）加减整数。
  // q（成色）、yb（窑变）只在烧窑时起作用，不进属性。
  const MOD_NAME = { atk: "攻击", hp: "生命", def: "防御", res: "法抗", itv: "出手", cost: "部署薪火", q: "成色", yb: "窑变" };
  // 火路牌：每窑随机发三张，挑一张。rare 1 常见 / 2 少见 / 3 难得
  const FIRECARDS = {
    songchai:   { name: "松柴猛火", rare: 1, text: "松柴火焰长，窑温冲得快", mods: [["atk", .08], ["hp", -.05]] },
    chachai:    { name: "槎柴文火", rare: 1, text: "杂木柴火软，慢慢养透", mods: [["hp", .08], ["def", .08], ["atk", -.05]] },
    junhuo:     { name: "匀火",     rare: 1, text: "柴投得匀，哪里都不偏", mods: [["atk", .03], ["hp", .03], ["def", .03]] },
    mantang:    { name: "满膛火",   rare: 1, text: "火走遍窑膛每个角", mods: [["heatYt", 1], ["hp", .10], ["atk", -.04]] },
    jihuo:      { name: "急火快烧", rare: 2, text: "抢火候，瓷胎烧得紧", mods: [["itv", -.06], ["def", -.06]] },
    menhuo:     { name: "闷火养釉", rare: 2, text: "釉层养得厚，寒气透不进", mods: [["res", 10], ["atk", -.03]] },
    shengchai:  { name: "省柴",     rare: 2, text: "少烧半夜柴，器身轻", mods: [["heat", -1], ["cost", -1], ["hp", -.04]] },
    houyou:     { name: "厚釉慢冷", rare: 2, text: "釉厚身沉，挨得住打", mods: [["def", .10], ["itv", .04]] },
    wanghuo:    { name: "旺火冲顶", rare: 3, text: "一口气冲到一千三百二十度", mods: [["heat", 1], ["atk", .12], ["itv", .05]] },
    jiyao:      { name: "祭窑神",   rare: 3, text: "开烧前拜风火仙师童宾", mods: [["q", 1]] },
    duyao:      { name: "催窑变",   rare: 3, text: "火走险路，可能烧出奇色", mods: [["yb", 2]], notFirst: true }   // 11-29 夜用户：界面不能出现「赌」字，原名「赌窑变」
  };
  // v4（11-29 晚，用户：「三个板块……更想要类似那种卡牌游戏，选择可以有很多不同的属性……搭配组合的丰富度」）：
  // 三步都发三张挑一张；每张牌属于一系（烈 / 坚 / 润），同系凑 2 张、3 张有搭配加成。
  // 特殊词：qok 放对窑位的成色分 +1；aff 精品窑变多一条词条；noSheng 生烧算正品；maxAff 词条取最高档
  // v6 改火的词：heat 三膛火候 ±1；heatYt 余堂火候 +1；win 稍过也算熟（每种釉熟的火候上限 +1）。v5 的 chai（柴 ±1 捆）、noMis（装偏不扣分）不用了
  Object.assign(FIRECARDS.songchai, { tag: "lie" }); Object.assign(FIRECARDS.jihuo, { tag: "lie" }); Object.assign(FIRECARDS.wanghuo, { tag: "lie" });
  Object.assign(FIRECARDS.chachai, { tag: "jian" }); Object.assign(FIRECARDS.mantang, { tag: "jian" }); Object.assign(FIRECARDS.houyou, { tag: "jian" });
  ["junhuo", "menhuo", "shengchai", "jiyao", "duyao"].forEach(id => FIRECARDS[id].tag = "run");
  const MANCARDS = {
    xiabohou: { name: "匣钵加厚", rare: 1, tag: "jian", text: "匣钵壁厚一指，胎骨受热匀", mods: [["def", .06]] },
    zhuangmi: { name: "装得密实", rare: 1, tag: "jian", text: "一摞摞码紧，火不乱窜", mods: [["hp", .05]] },
    dianbing: { name: "垫饼垫稳", rare: 2, tag: "jian", text: "坯底垫上耐火饼，不粘不歪", mods: [["res", 6]] },
    qianghuo: { name: "抢火位", rare: 1, tag: "lie", text: "往火头前挪半步", mods: [["atk", .04], ["hp", -.02]] },
    liufeng: { name: "窑口留缝", rare: 2, tag: "lie", text: "留一道缝，火走得快", mods: [["itv", -.03]] },
    guoshai: { name: "釉浆过筛", rare: 1, tag: "run", text: "釉浆细筛三遍", mods: [["qok", 1]] },
    // v6：「大肚添一位」（装偏不扣分）没用了（装偏不再扣分），换成这张。满窑时火照插在砂匣里、放在火眼旁，放得多，看火看得准
    // 11-30 反重力考证：「多摆火照」不是行话，《景德镇陶录》等多用「置」「放」「插」，改叫「多放火照」
    duohz: { name: "多放火照", rare: 2, tag: "run", text: "火眼旁多放几片火照", mods: [["win", 1]] },
    shangla: { name: "匣钵抹釉", rare: 3, tag: "run", text: "匣钵里抹一层釉，回光养瓷", mods: [["aff", 1]] }
  };
  const KAICARDS = {
    manleng: { name: "慢冷三天", rare: 1, tag: "jian", text: "多歇两天火，一只都不炸", mods: [["noSheng", 1]] },
    luodi: { name: "落地开光", rare: 1, tag: "jian", text: "出窑先落地，再擦亮", mods: [["hp", .03], ["def", .03]] },
    chenre: { name: "趁热开窑", rare: 2, tag: "lie", text: "窑还烫手就开", mods: [["atk", .05], ["def", -.03]] },
    lengfeng: { name: "冷风过窑", rare: 1, tag: "lie", text: "开门放一阵冷风", mods: [["itv", -.03]] },
    kanyou: { name: "看釉挑件", rare: 2, tag: "run", text: "迎着光看釉面", mods: [["maxAff", 1]] },
    dala: { name: "打蜡上光", rare: 1, tag: "run", text: "细布打蜡，釉面透亮", mods: [["q", 1]] },
    qiyao: { name: "祈窑变", rare: 3, tag: "run", text: "开窑前再拜一拜", mods: [["yb", 2]] }
  };
  const TAGS = { lie: { name: "烈", desc: "火力", color: "#F08A5A" }, jian: { name: "坚", desc: "胎骨", color: "#C9B08A" }, run: { name: "润", desc: "釉色", color: "#8FD3C8" } };
  // 同系凑 2 张 / 3 张（只算最高那档）
  const SETS = {
    lie: { 2: [["atk", .03]], 3: [["atk", .06], ["itv", -.03]] },
    jian: { 2: [["hp", .04]], 3: [["hp", .08], ["def", .06]] },
    run: { 2: [["q", 1]], 3: [["q", 1], ["aff", 1]] }
  };
  const DECKS = { man: MANCARDS, fire: FIRECARDS, kai: KAICARDS };
  const RARE = { 1: { name: "常见", w: 60 }, 2: { name: "少见", w: 30 }, 3: { name: "难得", w: 10 } };
  // 精品、窑变开窑时自带的词条（每件各抽各的）
  const AFFIXES = [
    { k: "atk", v: [.04, .06, .08], w: 3 }, { k: "hp", v: [.05, .08, .10], w: 3 }, { k: "def", v: [.06, .09, .12], w: 3 },
    { k: "res", v: [5, 8, 10], w: 2 }, { k: "itv", v: [-.03, -.05, -.07], w: 2 }, { k: "cost", v: [-1], w: 1 }
  ];
  const AFFIX_TIER_W = [.5, .35, .15];
  const GRADE_ORDER = ["shengshao", "zhengpin", "jingpin", "yaobian"];
  // 成色分 q（−2..2）→ [生烧, 正品, 精品, 窑变] 的机会
  const GRADE_ROLL = { "-2": [.55, .40, .05, 0], "-1": [.30, .55, .14, .01], "0": [.10, .62, .25, .03], "1": [.03, .42, .48, .07], "2": [0, .25, .63, .12] };
  const GRADE_AFFIX = { shengshao: 0, zhengpin: 0, jingpin: 1, yaobian: 2 };
  // v4 以前：投柴不稳时铜釉跑色的机会（heat 是投柴那一项的分）。v5 改成配柴差两捆必跑色，v6 改成铜釉过火必跑色（fireState 的 flip），这张表只留给旧的验算脚本
  const FLIP = { 1: 0, 0: .12, "-1": .3 };
  // ---- 烧窑 v5（用户 11-29 夜试玩：去掉投柴音游，改成策略选择；每件坯自己定釉色）----
  // 釉色 → 用哪种釉料（决定进哪个窑位：青料大肚、铜料小肚、影青釉余堂）
  const GLAZE_MAT = { qinghua: "qingliao", tonghong: "tongliao", tonglv: "tongliao", yingqing: "yingqingyou" };
  // 整窑气氛对每种釉的分：还原焰青花、铜红、影青都好，铜绿要氧化焰。代码里的 jin / qing 是旧叫法「紧火」「清火」留下的键名；
  // 11-30 反重力考证：「紧火」在窑上指猛火急烧那一段（《陶说》「既曰紧火，欲孰于火」），不是还原焰；「清火」查不到出处，界面上改叫还原焰、氧化焰
  const GLAZE_ATMOS = { qinghua: { jin: 0, qing: -1 }, tonghong: { jin: 0, qing: -1 }, tonglv: { jin: -1, qing: 0 }, yingqing: { jin: 0, qing: -1 } };
  // ---- 烧窑 v6（11-29 夜用户在三个方向里选了甲「看火照，定止火」，原话：「现在这个按照你推荐的来吧」）----
  // 起因：v5 的「止火」只是个继续按钮，用户看不懂（「那个就是指的最后指火那个操作，我没太搞明白」），又要「更有策略性……也不能做的太难」。
  // 配柴、装偏扣分去掉。窑里前热后凉：大肚每更火候 +3、小肚 +2、余堂 +1，一共烧五更，玩家挑在哪一更止火。
  // 每种釉要的火候（win）：青花 6–9（耐火，熟了还能撑一更），铜红、铜绿 4–5（娇气），影青 4–5（火候低）。
  // 止火那一更，每只瓷器的火候分：在 win 里「熟」+1；差 1 是「将熟」「稍过」0；差更多是「生」「过火」−1；铜红、铜绿过火还会跑色（互换）。
  // 三膛熟的时候对不齐，早停后膛生、晚停前膛过：挑哪一更，就是挑让哪一膛吃亏；满窑时把坯挪到别的膛、换釉色，能让它们同一更熟。
  // 没装满 10 个窑位：火走不匀，「熟」只算「将熟」（0）。这样一窑拆成几窑烧，每窑都没装满，最多 0 分；
  // 穷举满窑 286 种配比：不带铜绿的满窑，最好那一更都 ≥ 0，拆了不会更好；带铜绿的满窑还原焰、氧化焰两头扣，有 120 种最好也是负分，单拿出来另烧能回到 0（窑上本来也分开烧）。
  // 牌：满膛火 余堂火候 +1；旺火冲顶 三膛火候 +1；省柴 三膛火候 −1；多放火照（满窑牌）稍过也算熟。
  // 默认釉、照师傅的装，最好的那一更合计 +4（和 v5 一样）；08 的典型组随机挑牌，第一窑正品 48%、精品 45%、窑变 7%（v5 是 49 / 44 / 7）。
  const FIRE = { geng: 5, slots: 10, speed: { dadu: 3, xiaodu: 2, yutang: 1 }, win: { qinghua: [6, 9], tonghong: [4, 5], tonglv: [4, 5], yingqing: [4, 5] } };
  const FIRE_STATE = { sheng: { name: "生", s: -1 }, jiangshu: { name: "将熟", s: 0 }, shu: { name: "熟", s: 1 }, shaoguo: { name: "稍过", s: 0 }, guohuo: { name: "过火", s: -1 } };
  const KILN = { MOD_NAME, FIRECARDS, MANCARDS, KAICARDS, DECKS, TAGS, SETS, RARE, AFFIXES, AFFIX_TIER_W, GRADE_ORDER, GRADE_ROLL, GRADE_AFFIX, FLIP,
    GLAZE_MAT, GLAZE_ATMOS, FIRE, FIRE_STATE };
  const glazeAtmos = (glaze, atmos) => (GLAZE_ATMOS[glaze] || { jin: 0, qing: 0 })[atmos === "qing" ? "qing" : "jin"];
  // 这一膛烧到第 geng 更的火候（fx 是牌改的火：heat 三膛都加、heatYt 只加余堂）
  const fireHeat = (zone, geng, fx) => FIRE.speed[zone] * geng + ((fx && fx.heat) || 0) + (zone === "yutang" ? (fx && fx.heatYt) || 0 : 0);
  // 这种釉放在这一膛、第 geng 更止火，烧成什么样：{ key, name, s（火候分）, flip（跑色）, uneven（没装满，熟只算将熟） }。full 传 false 表示没装满
  function fireState(glaze, zone, geng, fx, full) {
    const [lo, hi0] = FIRE.win[glaze], hi = hi0 + ((fx && fx.win) || 0), h = fireHeat(zone, geng, fx);
    let key = h < lo - 1 ? "sheng" : h === lo - 1 ? "jiangshu" : h <= hi ? "shu" : h === hi + 1 ? "shaoguo" : "guohuo";
    const uneven = key === "shu" && full === false;
    if (uneven) key = "jiangshu";
    return { key, name: FIRE_STATE[key].name, s: FIRE_STATE[key].s, flip: (glaze === "tonghong" || glaze === "tonglv") && key === "guohuo", uneven };
  }
  // 不吃牌时，这种釉放在这一膛哪几更熟（满窑时坯下面标的「二三更熟」）
  const ripeGeng = (glaze, zone, fx) => Array.from({ length: FIRE.geng }, (_, i) => i + 1).filter(t => fireState(glaze, zone, t, fx).key === "shu");
  // 一种坯默认烧什么釉（器型原来的釉料在还原焰下的釉）
  const defaultGlaze = kind => MATS[KINDS[kind].mat].jin[0];

  const wPick = (list, w, rng) => { let r = rng() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < list.length; i++) { r -= w[i]; if (r <= 0) return list[i]; } return list[list.length - 1]; };
  // 从某一叠牌里发三张不同的（deck：man 满窑 / fire 火路 / kai 开窑）
  function drawCards(deck, first, rng) {
    rng = rng || Math.random;
    const D = DECKS[deck];
    let pool = Object.keys(D).filter(id => !(first && D[id].notFirst));
    const out = [];
    while (out.length < 3 && pool.length) { const id = wPick(pool, pool.map(i => RARE[D[i].rare].w), rng); out.push(id); pool = pool.filter(x => x !== id); }
    return out;
  }
  const drawFireCards = (first, rng) => drawCards("fire", first, rng);
  const cardOf = id => MANCARDS[id] || FIRECARDS[id] || KAICARDS[id] || null;
  // 挑过的几张牌 → 各系几张、搭配加成（只算最高那档）
  function setBonus(ids) {
    const n = { lie: 0, jian: 0, run: 0 };
    ids.forEach(id => { const C = cardOf(id); if (C && C.tag) n[C.tag]++; });
    const mods = [];
    Object.keys(n).forEach(t => { const lv = n[t] >= 3 ? 3 : n[t] >= 2 ? 2 : 0; if (lv) SETS[t][lv].forEach(([k, v]) => mods.push({ k, v, set: t })); });
    return { n, mods };
  }
  // 挑过的牌里改火的那几项：{ heat, heatYt, win }
  function fireFx(ids) {
    const fx = { heat: 0, heatYt: 0, win: 0 };
    ids.forEach(id => { const C = cardOf(id); if (C) C.mods.forEach(([k, v]) => { if (k in fx) fx[k] += v; }); });
    return fx;
  }
  // 一件瓷器开出来的成色：q 是气氛 + 火候 + 牌（v6 起；v5 是装位 + 气氛 + 配柴 + 牌），yb 是窑变倍数；noSheng 生烧算正品
  function rollGrade(q, yb, first, rng, noSheng) {
    rng = rng || Math.random;
    const p = GRADE_ROLL[String(Math.max(-2, Math.min(2, q)))].slice();
    if (yb > 1) { const add = p[3] * (yb - 1); p[3] += add; p[0] += .10; p[1] = Math.max(0, p[1] - add - .10); }
    let g = wPick(GRADE_ORDER, p, rng);
    if ((first || noSheng) && g === "shengshao") g = "zhengpin";
    return g;
  }
  const specialties = {
    airBonus: {role:'sniper',label:'对空增伤',v:[.06,.09,.12]},
    reduction: {role:'guard',label:'受击减伤',v:[.03,.05,.07]},
    fireBonus: {role:'vanguard',label:'技能回火',v:[1]},
    spBonus: {role:'caster',label:'技力回复',v:[.06,.09,.12]}
  };
  const preferred = {
    sniper:['atk','itv','airBonus'], guard:['hp','def','reduction'],
    vanguard:['cost','itv','fireBonus'], caster:['atk','itv','spBonus'],
    medic:['atk','itv','cost'], jianke:['atk','itv']
  };
  function rollAffixes(n, rng, top, role, existing=[]) {
    rng = rng || Math.random;
    const out = existing.slice(), pool=AFFIXES.slice(), core=preferred[role]||[];
    for(const [k,s] of Object.entries(specialties)) if(role===s.role)pool.push({k,v:s.v,w:3});
    while (out.length < n && out.length < pool.length) {
      const must=n>=2 && !out.some(o=>core.includes(o.k)) && core.length;
      const left = pool.filter(a => !out.some(o => o.k === a.k) && (!must||core.includes(a.k)));
      const a = wPick(left, left.map(x => x.w*(core.includes(x.k)?4:1)), rng);
      const tier = a.v.length === 1 ? 0 : top ? a.v.length - 1 : wPick([0, 1, 2], AFFIX_TIER_W, rng);
      out.push({ k: a.k, v: a.v[Math.min(tier, a.v.length - 1)] });
    }
    return out;
  }
  const thresholds=[0,2,5,9,14];
  const trainable=p=>p?.grade==='jingpin'||p?.grade==='yaobian';
  const rank=p=>trainable(p)?1+thresholds.slice(1).filter(n=>(p.mastery||0)>=n).length:0;
  const stories={
    xianglu:'窑边那只香炉总比鸡鸣早一刻亮起。学徒循着那点红光，给夜班的师傅换了第一壶热茶。',
    cishi:'小瓷狮原来蹲在坯房门口。雪夜过后，门槛外多了一串爪印，屋里一只坯也没冻裂。',
    jiangjunguan:'雪压塌棚角那晚，匠人拿它顶住横梁。后来每逢寒潮，它总把最厚的一面朝向来路。',
    meiping:'瓶里那枝腊梅，早在上一个冬天就谢了。如今灰鸦掠过时，瓶肩仍会落下几片梅花。',
    tianqiuping:'老把桩说，瓶腹里藏着一片天。窑门前第一群灰鸦飞过时，徒弟看见那片天上多了一道亮痕。',
    hulu:'一场春雨冲走了小桥。葫芦瓶在水面打着转儿，硬是把最后一篮瓷坯送到了岸边。',
    yuhuchun:'师傅往瓶中灌过一回春水。此后每次开窑，瓶口都会漾开一圈涟漪，连隔壁的匣钵也跟着响。',
    jingping:'净瓶从前装着修瓷用的清水。谁家的碗磕破了口，孩子们就抱着它跑遍陶阳里。'
  };
  // 强化只在读取时计算，存档保留原词条，反复导入或升阶不会叠乘。
  function affixes(p) {
    const list=p.affixes||[];
    if(!list.length||rank(p)<3)return list;
    const {k,v}=list[0];
    const step={cost:-1,res:2,fireBonus:1,itv:-.02}[k]??.02;
    return [{k,v:Math.round((v+step)*1000)/1000},...list.slice(1)];
  }
  window.BXY = window.BXY || {};
  BXY.Craft={
    thresholds,rank,affixes,preferred,specialties,stages:['初醒','通灵','凝神','化境','传世'],
    canReglaze:p=>!!p?.level && p.star>=4 && p.star<=6 && KINDS[p.kind]?.pool===true &&
      Object.hasOwn(GLAZES,p.glaze) && ['zhengpin','jingpin','yaobian'].includes(p.grade),
    canRefire:p=>!!p?.level && (p.star===5||p.star===6) && ['zhengpin','jingpin'].includes(p.grade),
    story:p=>stories[p.kind]||'守窑人把它摆在窗前。天刚蒙蒙亮，釉面就映出了远处第一缕炊烟。',
    gain(p,win){
      if(!trainable(p)||!p.level)return 0;
      const old=p.mastery||0;
      p.mastery=Math.min(thresholds.at(-1),old+(win?2:1));
      return p.mastery-old;
    }
  };
  // 词条写成一句话：「攻击 +8%」「出手快 5%」「法抗 +10」「部署薪火 −1」
  function modText(m, role) {
    const k = m.k, v = m.v, pct = x => Math.round(Math.abs(x) * 100) + "%", sign = x => x < 0 ? "−" : "+";
    if (k === "itv") return v < 0 ? `出手快 ${pct(v)}` : `出手慢 ${pct(v)}`;
    if (k === "res") return `法抗 ${sign(v)}${Math.abs(v)}`;
    if (k === "cost") return `部署薪火 ${sign(v)}${Math.abs(v)}`;
    if (specialties[k]) return specialties[k].label+' +'+(k==='fireBonus'?v:pct(v));
    if (k === "q") return `成色分 +${v}`;
    if (k === "qok") return "放对窑位的成色分 +1";
    if (k === "heat") return `三膛火候 ${sign(v)}${Math.abs(v)}`;
    if (k === "heatYt") return `余堂火候 ${sign(v)}${Math.abs(v)}`;
    if (k === "win") return "稍过也算熟";
    if (k === "aff") return "精品、窑变多 1 条词条";
    if (k === "noSheng") return "生烧都算正品";
    if (k === "maxAff") return "词条都取最高档";
    if (k === "yb") return "窑变机会翻倍";
    return `${k === "atk" && role === "medic" ? "治疗" : MOD_NAME[k]} ${sign(v)}${pct(v)}`;
  }
  const STAT_KEYS = ["atk", "hp", "def", "res", "itv", "cost"];
  const modGood = m => m.k === "itv" || m.k === "cost" ? m.v < 0 : m.v > 0;
  // 牌里会进属性的那几条（成色、窑变这些只在烧窑时用）
  const cardStatMods = id => { const C = cardOf(id); return C ? C.mods.filter(([k]) => STAT_KEYS.includes(k)).map(([k, v]) => ({ k, v })) : []; };
  // 一张牌的效果，每条一句（催窑变另外说明生烧也会多；火候加减不分好坏，只是熟得早晚，用特殊色）
  const cardLines = id => { const C = cardOf(id); return C ? C.mods.map(([k, v]) => ({ k, v, text: id === "duyao" ? "窑变机会翻倍，生烧也多" : modText({ k, v }), good: STAT_KEYS.includes(k) ? modGood({ k, v }) : null })) : []; };

  // ---- 数值 ----
  // 上阵数值。有数值表就用它的 stats()（和 08 验算同一套乘法和取整，含 6 星加价、锔补秒数），没有才用占位 BASE
  function stats(p) {
    const lv = Math.max(1, p.level || 1);
    const PD = window.BXY && BXY.PorcelainData;
    let s;
    if (PD && PD.stats && PD.kinds && PD.kinds[p.kind]) {
      const x = PD.stats(p.kind, lv, GRADES[p.grade] ? p.grade : "zhengpin", FIRES[p.fire] ? p.fire : "ping");
      s = { hp: x.hp, atk: x.atk, def: x.def, res: x.res, interval: x.interval, block: x.block, cost: x.cost };   // 再部署战斗自己读，不进 BattleUnit（约定 07 第 3.3 节）
    } else {
      const b = BASE[KINDS[p.kind].role], K = KINDS[p.kind];
      const k = LEVEL_K[lv] * STAR_K[K.star] * (GRADES[p.grade] ? GRADES[p.grade].k : 1);
      let hp = b.hp * k, atk = b.atk * k, def = b.def * k;
      if (p.fire === "meng") { atk *= 1.08; hp *= 0.95; }
      if (p.fire === "wen") { hp *= 1.08; def *= 1.08; atk *= 0.95; }
      s = { hp: Math.round(hp), atk: Math.round(atk), def: Math.round(def), res: b.res, interval: b.interval, block: b.block,
        cost: b.cost - (lv === 1 ? 4 : lv === 2 ? 2 : 0) };
    }
    if (p.caiBonus === "half" && lv >= 2) ["hp", "atk", "def"].forEach(key => s[key] = Math.round(s[key] * 0.95));   // 旧存档：彩烧发暗或起惊，只涨一半（近似）
    // 烧窑 v3：火路牌 + 精品 / 窑变自带的词条，乘在最后（战斗拿到的就是这个数，不用改战斗）
    const mods = (p.cardMods || []).concat(affixes(p));
    if (mods.length) {
      const pc = { atk: 0, hp: 0, def: 0, itv: 0 }; let res = 0, cost = 0;
      mods.forEach(m => { if (m.k in pc) pc[m.k] += m.v; else if (m.k === "res") res += m.v; else if (m.k === "cost") cost += m.v; });
      s.atk = Math.round(s.atk * (1 + pc.atk)); s.hp = Math.round(s.hp * (1 + pc.hp)); s.def = Math.round(s.def * (1 + pc.def));
      s.interval = Math.round(s.interval * (1 + pc.itv) * 100) / 100;
      s.res = (s.res || 0) + res; s.cost = Math.max(1, s.cost + cost);
      for(const {k,v} of mods)if(specialties[k]?.role===KINDS[p.kind].role)s[k]=v;
    }
    return s;
  }
  function displayName(p) {
    const K = KINDS[p.kind];
    if (!p.level) return K.name + "坯";
    const gz = GLAZES[p.glaze] ? GLAZES[p.glaze].name : "";
    return (gz && K.name.startsWith(gz) ? "" : gz) + K.name;   // 器型名已经带釉名的（青花大盘）不再叠一遍，免得「青花青花大盘」（11-30 总控）
  }
  function img(p) {
    if (!p.level || !p.glaze) return `assets/ui/porcelain/pi_${p.kind}.webp`;
    return `assets/ui/porcelain/${p.kind}_${p.glaze}.webp`;
  }
  // 战斗、拖动和局外卡牌共用同一份器型渲染。赠器只有其指定釉色。
  function portrait(p) {
    const k = KINDS[p.kind], gift = GIFTS[p.kind];
    if (!p.level || !GLAZES[p.glaze] || !(gift ? gift.glaze === p.glaze : k?.pool)) return img(p);
    return `assets/ui/portraits/${p.kind}_${p.glaze}.webp`;
  }
  function cardArt(kind) { return `assets/ui/card/${kind}.webp`; }
  // 器型自己的普攻、小技能、大招（11-29 夜总控：「狙击手之间也应该有不同的攻击方式、招式组合」，天球瓶「满弦」、将军罐「封罐」是器型的）。
  // 数在 porcelain_data.js（attackOf / skillOf），这里只换成界面要的 { id, name, desc }；ROLES 的 skillName、ultName 只是数值表没加载时的兜底
  const PDx = () => window.BXY && BXY.PorcelainData;
  function skillOf(kind) {
    const R = ROLES[KINDS[kind].role], PD = PDx(), sk = PD && PD.skillOf ? PD.skillOf(kind) : null;
    const id = (PD && PD.kinds && PD.kinds[kind] && PD.kinds[kind].skill) || R.skill;
    return { id, name: sk ? sk.name : R.skillName, desc: (sk && sk.note) || SKILL_DESC[id] || "" };
  }
  function ultOf(kind) {
    const R = ROLES[KINDS[kind].role], PD = PDx(), u = PD && PD.skills ? PD.skills[R.ult] : null;
    return { id: R.ult, name: u ? u.name : R.ultName, desc: (u && u.note) || SKILL_DESC[R.ult] || "" };
  }
  function attackOf(kind) {
    const PD = PDx(), a = PD && PD.attackOf ? PD.attackOf(kind) : null;
    return a ? { id: a.id, name: a.name, desc: a.note || "" } : null;
  }
  function toBattleUnit(p) {
    const K = KINDS[p.kind], R = ROLES[K.role], s = stats(p);
    // 站位：器型可以覆盖职业的（11-30 灯笼尊是狙击、站地面）；阻挡在 stats() 里已经按器型取了
    const PD = PDx(), place = (PD && PD.placeOf && PD.kinds && PD.kinds[p.kind]) ? PD.placeOf(p.kind) : (K.place || R.place);
    return Object.assign({
      uid: p.id, kind: p.kind, mastery:p.mastery||0, name: TIERS[K.star].name.replace("坯", "") + displayName(p),
      place, role: K.role, star: K.star, level: p.level, glaze: p.glaze, grade: p.grade, yaobian: p.grade === "yaobian",
      dmgType: R.dmgType, skill: skillOf(p.kind).id, ult: p.level >= 3 ? R.ult : null,
      trait: GLAZES[p.glaze] ? GLAZES[p.glaze].trait : null, card: portrait(p)
    }, s);
  }

  // 师傅赠器只用已完成的固定釉色，不参与挑坯或消耗抽取保底。
  const GIFTS = {
    guaner:{level:'1-2',glaze:'qinghua',quote:'青花贯耳，直望三格。将它安置在瓷狮身后，便能合守一路。',use:'地面直射三格，优先支援拦敌的友军。'},
    denglongzun:{level:'1-3',glaze:'tonghong',quote:'雪夜里，窑口总得留一盏灯。带上这件灯笼尊，照着脚下的路。',use:'部署在路上，优先截击漏过前排的地面敌人。'},
    zhihu:{level:'2-1',glaze:'yingqing',quote:'壶嘴引水，沿路分流。放在交叉口，能同时拖慢两只地面敌人。',use:'部署于路口，水流可分袭两名地面敌人并使其减速。'},
    qinghuapan:{level:'2-2',glaze:'qinghua',quote:'你看盘心的青花，从里到外一圈圈转开。手上这道功夫，也能用来守窑。',use:'部署在高台，横扫周围一圈的地面敌人。'}
  };
  // 常备瓷坯按单件银两定价，不纳入随机挑坯计数。仅开放基础职业，不售赠器。
  const SUPPLIES=Object.freeze({3:2*COST.one,4:4*COST.one});
  const stockKinds=()=>poolKinds().filter(k=>Object.hasOwn(SUPPLIES,KINDS[k].star));
  function buyStock(d,kind) {
    if(!d.levels['1-1']?.cleared || !d.gacha.firstTenDone || !stockKinds().includes(kind))return null;
    const cost=SUPPLIES[KINDS[kind].star];
    if(d.wallet.silver<cost || d.porcelains.length>=10000)return null;
    const p=blank(d,kind);
    d.wallet.silver-=cost;
    d.porcelains.push(p);
    return p;
  }
  // 老玩家仍可使用原队伍，同时补齐新版首窑提供的防空瓷坯。
  function supplyMeiping(d) {
    if (!d.gacha.firstTenDone || d.porcelains.length<10 || d.porcelains.length>=10000 ||
        d.flags.airSupply || d.porcelains.some(p=>p.kind==='meiping')) return false;
    d.porcelains.push(blank(d,'meiping'));
    d.flags.airSupply=true;
    return true;
  }
  function canClaim(d,kind) {
    return Object.hasOwn(GIFTS,kind) && !!d.levels[GIFTS[kind].level]?.cleared &&
      !d.porcelains.some(p=>p.kind===kind) && !d.flags['gift_'+kind];
  }
  function claim(d,kind) {
    if (!canClaim(d,kind)) return null;
    const g=GIFTS[kind];
    const p=Object.assign(blank(d,kind),{level:1,grade:'zhengpin',glaze:g.glaze,glazeMat:KILN.GLAZE_MAT[g.glaze],fire:'ping',from:'master'});
    d.porcelains.push(p);
    d.flags['gift_'+kind]=true;
    return p;
  }
  function roleEntries(d) {
    const all=Object.entries(ROLES);
    if(d.porcelains.some(p=>p.role==='jianke' && p.level>0))all.push(['jianke',ROLES.jianke]);
    return all;
  }
  BXY.Porcelain = { ROLES, KINDS, TIERS, GLAZES, YAOBIAN_TRAITS, MATS, ZONES, GRADES, FIRES, RATES, PITY, COST, UPGRADE, SKILL_DESC,
    GIFTS, canClaim, claim, roleEntries, supplyMeiping, SUPPLIES, stockKinds, buyStock,
    poolKinds, rates, sixRate, traitText, yaobianTrait, pityInfo: () => D() && D().gacha.pity ? D().gacha.pity : null, roll, commitPull, glazeOf, atmosScore, placeScore, gradeOf, stats, displayName, img, portrait, cardArt, toBattleUnit,
    KILN, drawCards, drawFireCards, cardOf, setBonus, cardLines, rollGrade, rollAffixes, modText, modGood, cardStatMods, STAT_KEYS,
    glazeAtmos, fireHeat, fireState, ripeGeng, fireFx, defaultGlaze, skillOf, ultOf, attackOf };
})();
