/*
 * 《不熄窑》瓷器数据：器型、职业、系数、技能、釉、抽卡（2026-11-28 晚 · 地图对话）
 *
 * 归谁：地图对话（约定 07 第一节）。界面对话的 porcelain.js、战斗 js/battle/ 都只读这里。
 * 加载：普通 <script>，挂到 window.BXY.PorcelainData，不用 ES module（约定 07 第二节）。
 * 改数：先改 docs/重做/08_附_第一关平衡验算.py 里对应的数，重跑验算，再改这里；
 *       改完跑 `python docs/重做/08_附_第一关平衡验算.py --核对数据`，脚本会逐项对数。
 *
 * 来源缩写：
 *   V3      = docs/不熄窑_游戏设定V3.md（5.2 数值、5.3 技能和釉、第二节抽卡）
 *   交接    = docs/重做/局外/瓷器设定_交接总控.md（12 种器型、星级、默认釉料）
 *   烧窑    = docs/重做/局外/烧窑链路.md
 *   08      = docs/重做/08_第一关敌人设计.md（5.5 是这一版的平衡验算）
 *   map_v5  = art/layout/map_v5.py 的 RANGE
 *   推断    = 地图对话定的，没有出处，可以改
 * 所有数值都没在真游戏里跑过，只在 08 的简化模拟里跑过。
 */
(function () {
  'use strict';
  var BXY = (window.BXY = window.BXY || {});

  // ---------------------------------------------------------------- 职业：同职业的器型共用一套战斗行为
  // range：朝东时的格子偏移 [往前, 往两边]，转向规则同 map_v5.py 的 covered()：
  //   朝向向量 (fx, fy)（东 1,0 / 西 -1,0 / 南 0,1 / 北 0,-1；y 向下），侧向 (-fy, fx)；
  //   格子 = (x + 往前*fx + 往两边*(-fy), y + 往前*fy + 往两边*fx)
  var RECT43 = [];
  for (var dx = 0; dx < 4; dx++) for (var dy = -1; dy <= 1; dy++) RECT43.push([dx, dy]);
  var CASTER = [];
  for (dx = 0; dx < 3; dx++) for (dy = -1; dy <= 1; dy++) CASTER.push([dx, dy]);
  CASTER.push([3, 0]);
  // 剑客（11-30，tasks/2026-11-30-新瓷器_灯笼尊_青花大盘.md）：台子周围一圈 8 格 / 两圈 24 格，不看朝向
  var RING8 = [], RING24 = [];
  for (dx = -2; dx <= 2; dx++) for (dy = -2; dy <= 2; dy++) {
    if (dx === 0 && dy === 0) continue;
    RING24.push([dx, dy]);
    if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) RING8.push([dx, dy]);
  }

  var roles = {
    vanguard: {
      name: '先锋',
      place: 'ground',            // V3 3.2
      block: 2,                   // V3 5.2（香炉）
      interval: 1.05,             // 秒；V3 5.2（香炉）。器型的实际间隔见 kinds[].base.interval
      dmgType: 'phys',            // V3 5.2
      range: [[0, 0], [1, 0]],    // 自己这格 + 正前方 1 格（08 假设 1，推断）
      target: 'blocked-first',    // 先打自己挡住的，再打范围里离窑门最近的（08 假设 1、4）
      cost: 12,                   // 3 级的薪火（V3 5.2）；1 级、2 级见 cost.levelStep
      skill: 'tianxiang', ult: 'luhuo'      // 约定 07 第 3.3 节
    },
    guard: {
      name: '重装',
      place: 'ground',            // V3 3.2
      block: 3,                   // V3 5.2（瓷狮）
      interval: 1.2,              // V3 5.2（瓷狮）
      dmgType: 'phys',
      range: [[0, 0], [1, 0]],    // 同先锋（08 假设 1，推断）
      target: 'blocked-first',
      cost: 21,                   // V3 5.2
      skill: 'zhenshou', ult: 'shihou'
    },
    sniper: {
      name: '狙击',
      place: 'high',              // V3 3.2
      block: 1,                   // V3 5.2；站高台不挡路，这个数只是照表抄
      interval: 1.0,              // V3 5.2（梅瓶）
      dmgType: 'phys',
      range: RECT43,              // 4×3（map_v5）
      target: 'flying-first',     // 先打飞的，再打离窑门最近的（08 假设 4）
      canHitFlying: true,         // V3 3.2
      cost: 14,                   // V3 5.2
      skill: 'lianzhu', ult: 'yixiantian'
    },
    caster: {
      name: '术师',
      place: 'high',
      block: 1,
      interval: 1.6,              // V3 5.2（玉壶春）
      dmgType: 'arts',
      range: CASTER,              // 3×3 再往前 1 格（map_v5）
      target: 'closest-to-gate',  // 打离窑门最近的（08 假设 4）
      splash: 0.5,                // 普攻小范围：目标周围 0.5 格内其他寒潮吃同样伤害（08 假设 3，推断）
      canHitFlying: true,         // 08：玉壶春打得到飞灰鸦
      cost: 20,                   // V3 5.2
      skill: 'youhuo', ult: 'chunshui'
    },
    medic: {
      name: '医疗',
      place: 'high',
      block: 1,
      interval: 2.85,             // V3 5.2（净瓶）
      dmgType: 'heal',            // atk 当治疗量用
      range: RECT43,              // 同狙击，有朝向（08 假设 2，推断）
      target: 'lowest-hp-ratio',  // 奶范围里血量比例最低的一件（08 假设 2）
      cost: 17,                   // V3 5.2
      skill: 'ganlu', ult: 'pusa'
    },
    // 11-30 新职业（用户：「放在台子上的卡也不一定全是法师，也可以有远程剑客这种」）。基础数是推断，08 5.12 验过
    jianke: {
      name: '剑客',
      place: 'high',
      block: 1,                   // 高台不挡路，照表抄
      interval: 1.5,
      dmgType: 'phys',
      range: RING8,               // 台子周围一圈，不看朝向
      target: 'all-ground',       // 范围里的地面寒潮全打，不打飞的
      cost: 16,
      skill: 'lapi', ult: 'luluqianzhuan'
    }
  };

  // ---------------------------------------------------------------- 13 种器型（11-30 加了青花大盘）
  // base：5 星 3 级正品的量级，已经乘过器型个性，取整；上阵时再乘 coef（见 stats()）
  // 11-29 晚（第三版，08 第十二节）：所有职业的攻击、生命都 ×0.9（用户说瓷器数值超标；验算典型阵容余量 ×1.6 → ×1.3），
  //   括号里是 V3 5.2 的原数。新器型 = 同职业那一行 × 个性（推断），个性写在注释里
  // 11-29 夜（08 5.10，用户拍板「瓷器降到0.8」）：×0.9 改 ×0.8。×1.3 是拿全正品量的，玩家的瓷器都过了第一窑
  //   （师傅兜底两件精品），实际余量 ×1.65；×0.8 时典型阵容第一窑后余量中位 ×1.35（08 5.9.5）
  // glazeMat：满窑时「照师傅的装」用的默认釉料（交接 第二节）
  // attack / range / skill：器型自己的普攻、范围、小技能（11-29 晚，用户拍板「按草案做」，
  //   tasks/2026-11-29-数值_新寒潮_器型个性.md 2.3）。没写的照职业（roles）。战斗规则在 js/battle/sim.js
  var LINE7 = [];
  for (dx = 0; dx <= 6; dx++) LINE7.push([dx, 0]);   // 自己这格 + 正前方 6 格（梅瓶）
  // 灯笼尊（11-30）：尊口喷火，自己这格、前 1 格，前 2、3 格各 3 宽；长焰再往正前方长 2 格
  var FAN8 = [[0, 0], [1, 0], [2, -1], [2, 0], [2, 1], [3, -1], [3, 0], [3, 1]];
  var FAN_LONG = FAN8.concat([[4, 0], [5, 0]]);
  // place / block：器型可以覆盖职业的站位、阻挡（11-30，灯笼尊是狙击但站地面）
  // pool1201: false 的（灯笼尊、青花大盘、赏瓶、太白尊、观音瓶）不进卡池；灯笼尊、青花大盘的规则已经接进 sim.js，模型还没做
  var kinds = {
    xianglu: { name: '香炉', role: 'vanguard', star: 3, glazeMat: 'tongliao', pool1201: true,          // 交接
      base: { hp: 1560, atk: 424, def: 340, res: 0, interval: 1.05 },                                 // V3 5.2（1950 / 530）× 0.8
      attack: { id: 'yilu', name: '一炉香', note: '打挡住的、再打前方 1 格；每出手一下回 1 点薪火', fireOnHit: 1 } },
    // 灯笼尊（11-30 改，tasks/2026-11-30-新瓷器_灯笼尊_青花大盘.md）：狙击，站地面挡 1 只，专打往窑门漏的。
    //   原来是先锋（交接「新补的，待用户确认」）；归狙击是为了不分走首次十连的先锋保底。釉料青料 → 铜料（灯笼红、喷火，推断）
    denglongzun: { name: '灯笼尊', role: 'sniper', place: 'ground', block: 1, star: 4, glazeMat: 'tongliao', pool1201: false,
      base: { hp: 1600, atk: 842, def: 280, res: 0, interval: 1.0 },                                 // 推断：狙击 × 0.8，再生命 ×1.25、攻击 ×1.3、防御 ×1.75（08 5.12：攻击 ×0.8 第二关太弱）
      range: FAN8,
      attack: { id: 'zhaolu', name: '照路', note: '从尊口往前喷窑火，打前方扇形里的地面寒潮；先打没被挡住、往窑门走的',
        groundOnly: true, leakFirst: true },
      skill: 'changyan' },
    cishi: { name: '瓷狮', role: 'guard', star: 4, glazeMat: 'qingliao', pool1201: true,
      base: { hp: 2560, atk: 472, def: 580, res: 10, interval: 1.2 },                                 // V3 5.2（3200 / 590）× 0.8
      attack: { id: 'paiji', name: '拍击', note: '20% 把目标震退 0.3 格（重量 3 以上的推不动）',
        knock: { chance: 0.2, dist: 0.3, maxWeight: 2 } } },
    jiangjunguan: { name: '将军罐', role: 'guard', star: 5, glazeMat: 'tongliao', pool1201: true,
      base: { hp: 2816, atk: 425, def: 580, res: 10, interval: 1.2 },                                 // 推断：生命 ×1.1、攻击 ×0.9（罐身厚）
      attack: { id: 'guankou', name: '罐口', note: '同时打所有被它挡住的寒潮', allBlocked: true },
      skill: 'fengguan' },
    meiping: { name: '梅瓶', role: 'sniper', star: 4, glazeMat: 'qingliao', pool1201: true,
      base: { hp: 1280, atk: 518, def: 160, res: 0, interval: 0.7 },                                 // V3 5.2 × 0.8；点射：攻击再 ×0.8、间隔 1.0 → 0.7
      range: LINE7,
      attack: { id: 'dianshe', name: '点射', note: '一条直线打前方 6 格，出手快；先打飞的，再打霜铃', prefer: ['fly', 'aura'] } },
    shangping: { name: '赏瓶', role: 'sniper', star: 5, glazeMat: 'qingliao', pool1201: false,
      base: { hp: 1344, atk: 616, def: 160, res: 0, interval: 1.0 } },                                // 推断：生命 ×1.05、攻击 ×0.95
    tianqiuping: { name: '天球瓶', role: 'sniper', star: 6, glazeMat: 'qingliao', pool1201: true,
      base: { hp: 1408, atk: 648, def: 160, res: 0, interval: 1.0 },                                  // 推断：只加生命 ×1.1，攻击不加（08 5.5）；再 × 0.8
      attack: { id: 'sanduan', name: '三段', note: '一段单发；二段两发各 60%；三段「绽」主目标 140%，命中点 0.8 格内溅射 60%',
        stages: [{ hits: 1, mul: 1.0 }, { hits: 2, mul: 0.6 }, { hits: 1, mul: 1.4, splash: { radius: 0.8, mul: 0.6 } }] },
      skill: 'manxian' },
    hulu: { name: '葫芦瓶', role: 'caster', star: 3, glazeMat: 'yingqingyou', pool1201: true,
      base: { hp: 1240, atk: 454, def: 120, res: 20, interval: 1.44 },                                // 推断：攻击 ×0.9、间隔 ×0.9（出手快、每下轻）；再 × 0.8
      attack: { id: 'shou', name: '收', note: '单体法术，打中的寒潮减速 30%、1.5 秒', splash: 0, slow: { mul: 0.7, duration: 1.5 } } },
    yuhuchun: { name: '玉壶春', role: 'caster', star: 5, glazeMat: 'tongliao', pool1201: true,
      base: { hp: 1240, atk: 504, def: 120, res: 20, interval: 1.6 },                                 // V3 5.2（1550 / 630）× 0.8
      attack: { id: 'chunshuiAtk', name: '春水', note: '目标周围 1 格内的寒潮都吃全额法术伤害', splash: 1.0 } },
    taibaizun: { name: '太白尊', role: 'caster', star: 5, glazeMat: 'tongliao', pool1201: false,     // 交接（新补的，待用户确认）
      base: { hp: 1240, atk: 529, def: 120, res: 20, interval: 1.68 } },                              // 推断：攻击 ×1.05、间隔 ×1.05
    jingping: { name: '净瓶', role: 'medic', star: 4, glazeMat: 'yingqingyou', pool1201: true,
      base: { hp: 1240, atk: 368, def: 130, res: 5, interval: 2.85 },                                 // V3 5.2（1550 / 460）× 0.8
      attack: { id: 'yiping', name: '一瓶', note: '奶范围里血量比例最低的一件' } },
    guanyinping: { name: '观音瓶', role: 'medic', star: 6, glazeMat: 'yingqingyou', pool1201: false,
      base: { hp: 1302, atk: 368, def: 130, res: 5, interval: 2.85 } },                               // 推断：生命 ×1.05
    // 青花大盘（11-30 新加）：剑客，高台上把盘子旋着甩出去绕台子一圈，周围 8 格的地面寒潮全打，再飞回来
    qinghuapan: { name: '青花大盘', role: 'jianke', star: 5, glazeMat: 'qingliao', pool1201: false,
      base: { hp: 1160, atk: 800, def: 150, res: 10, interval: 1.5 },                                // 推断：剑客 × 0.8，没有器型个性（08 5.12：职业攻击 700 → 1000）
      attack: { id: 'panxuan', name: '盘旋', note: '盘子绕台子转一圈再飞回来，周围 8 格的地面寒潮每只都挨一下；不打飞的',
        groundOnly: true, all: true } }
  };

  // ---------------------------------------------------------------- 系数
  var coef = {
    level: { 1: 0.6, 2: 0.8, 3: 1.0 },                        // V3 5.2
    star: { 3: 0.8, 4: 0.9, 5: 1.0, 6: 1.08 },                // V3 5.2；08 5.5 试过压缩，最弱组变差，保持不变
    grade: { shengshao: 0.85, zhengpin: 1.0, jingpin: 1.15, yaobian: 1.15 },   // V3 5.2；窑变同精品再加特性
    fire: {                                                    // V3 5.2 火法
      ping: {},
      meng: { atk: 1.08, hp: 0.95 },
      wen: { hp: 1.08, def: 1.08, atk: 0.95 }
    }
  };

  var cost = {
    levelStep: 2,                         // 1 级 = 3 级 − 4，2 级 = 3 级 − 2（V3 5.2）
    starExtra: { 3: 0, 4: 0, 5: 0, 6: 2 } // 6 星加价 2（08 5.5，推断；V3 原写「星级不影响」）
  };

  var redeploy = {
    byStar: { 3: 70, 4: 70, 5: 70, 6: 80 }, // 碎了锔补几秒（V3 第二节 70 秒；6 星 80 是 08 5.5 推断）
    costMul: [1, 1.5, 2],                   // 第 1 / 2 / 3 次起部署的价钱倍数，向下取整（V3 第二节）
    retreatRefund: 0.5                      // 收回返还一半薪火，向下取整（V3 第二节）
  };

  // ---------------------------------------------------------------- 技能（id 见约定 07 第 3.3 节）
  // spBy：time 每秒回 1 技力 / attack 每出手一次回 1；技能开着时不回技力（08 假设 5）
  var skills = {
    // note：图鉴、看招式用的一句话（11-29 晚补）
    tianxiang: { name: '添香', role: 'vanguard', spBy: 'time', spInit: 10, spCost: 30, auto: true, fire: 10, note: '每 30 秒自动回 10 点薪火' },   // V3 5.3；初始 10 推断
    zhenshou: { name: '镇守', role: 'guard', spBy: 'time', spInit: 10, spCost: 30, auto: false, duration: 15, defMul: 2.0, note: '手动：15 秒内防御翻倍' },   // 08 假设 5，推断
    lianzhu: { name: '连珠', role: 'sniper', spBy: 'attack', spInit: 0, spCost: 5, auto: true, hits: 3, note: '每打 5 下，下一下连打 3 次' },        // 08 假设 5
    youhuo: { name: '釉火', role: 'caster', spBy: 'time', spInit: 10, spCost: 25, auto: false, duration: 15, atkMul: 1.6, note: '手动：15 秒内攻击 ×1.6' },   // 08 假设 5；V3 写的「范围变大」没算
    ganlu: { name: '甘露', role: 'medic', spBy: 'time', spInit: 10, spCost: 30, auto: true, duration: 15, targets: 2, note: '15 秒内一次奶两件' },       // 08 假设 5
    // 器型自己的小技能（11-29 晚，草案 2.3；数是补的，08 第十二节验过）
    manxian: { name: '满弦', kind: 'tianqiuping', spBy: 'attack', spInit: 0, spCost: 6, auto: true, stage3: 3,
      note: '每出手一下攒 1 点，攒满 6 点，接下来 3 下都按三段「绽」打' },
    fengguan: { name: '封罐', kind: 'jiangjunguan', spBy: 'time', spInit: 10, spCost: 25, auto: false, duration: 6, radius: 3,
      note: '手动：6 秒内，3 格内被别的瓷器挡住的寒潮都改打将军罐' },
    // 11-30「蓄满放大」（长焰、拉坯共用，sim.js 出手那段）：技力按秒回，攒满后这一下先看 range（大范围）里有没有地面寒潮，
    //   有就全打（伤害 × mul）、技力清零；没有就照平常打，技力留着。range 的格子偏移和器型范围一样转向
    changyan: { name: '长焰', kind: 'denglongzun', spBy: 'time', spInit: 5, spCost: 15, auto: true, range: FAN_LONG, mul: 1.0,
      note: '每 15 秒攒满，下一下喷一道长焰：扇形再往前长 2 格，里面的地面寒潮都烧一下' },   // 松柴火焰长（推断：描述，不是窑上行话）
    lapi: { name: '拉坯', role: 'jianke', spBy: 'time', spInit: 5, spCost: 18, auto: true, range: RING24, mul: 1.0,
      note: '每 18 秒攒满，下一圈借辘轳的转劲甩远一圈，打周围两圈' },                         // 盘是圆器，拉坯成型（docs/调研/景德镇器型.md）
    // 大招：3 级解锁，12-01 版只有 1 级瓷器，先留 id 和一句话（V3 5.3）
    luhuo: { name: '炉火通红', role: 'vanguard', ult: true, note: '前方一片寒潮持续灼烧，自己挡 3 个' },
    shihou: { name: '狮吼', role: 'guard', ult: true, note: '前方三格内的寒潮推后一格并晕住；推不动重量 ≥3 的' },
    yixiantian: { name: '一线天', role: 'sniper', ult: true, note: '朝选定方向打一条直线，穿透所有寒潮' },
    chunshui: { name: '春水', role: 'caster', ult: true, note: '选定方向扇形范围持续法术伤害' },
    pusa: { name: '普洒', role: 'medic', ult: true, note: '周围一大圈瓷器回满一半生命' },
    luluqianzhuan: { name: '辘轳千转', role: 'jianke', ult: true, note: '盘子连转好几圈，周围两圈的寒潮一直挨打' }   // 辘轳：拉坯的转轮（11-30）
  };

  // ---------------------------------------------------------------- 釉的被动（V3 5.3 定了「是什么」，数值是 08 5.5 定的）
  // 打出伤害的职业用上面那层；医疗的出手是治疗，用 heal 那层
  var glazes = {
    qinghua: {
      name: '青花', trait: 'pierce',
      depth: 1.0,        // 沿出手方向（瓷器格心 → 目标；两者太近就用瓷器朝向）往后 1 格以内（11-28 定）
      halfWidth: 0.5,    // 离那条线两边各 0.5 格以内（推断）
      dmgMul: 0.5,       // 最近的一只吃攻击力 50% 的伤害，再走伤害公式（11-28 定「一半」，推断成乘在攻击力上）
      heal: { mul: 0.5 } // 医疗：范围里第二低血的一件也回 50%（推断）
    },
    tonghong: {
      name: '铜红', trait: 'crit',
      chance: 0.2,       // 每一下 20% 机会（推断）
      mul: 1.6,          // 伤害 ×1.6（推断）
      on: 'dmg',         // 乘在打出来的伤害上，不乘攻击力：暴击打不穿冻匣兵的冰壳（08 5.5）
      heal: { chance: 0.2, mul: 1.6 }   // 医疗：治疗暴击（推断）
    },
    tonglv: {
      name: '铜绿', trait: 'splash',
      radius: 0.8,       // 目标周围 0.8 格内的其他寒潮（推断）
      atkMul: 0.4,       // 吃攻击力 40% 的伤害；术师自带的 0.5 格满额溅射照旧，同一只不重复吃（推断）
      heal: { mul: 0.4, ring: 1 }   // 医疗：被奶那件周围一圈（八格）里掉血的瓷器回 40%（推断）
    },
    yingqing: {
      name: '影青', trait: 'slow',
      speedMul: 0.7,     // 打中的寒潮移速 ×0.7（推断）
      duration: 2.0,     // 持续 2 秒，不叠加，再打中就重新计时（推断）
      heal: { dmgTakenMul: 0.85, duration: 3.0 }   // 医疗「釉护」：被奶的瓷器 3 秒内挨打 ×0.85（推断）
    }
  };

  // 釉料 → 烧出来的釉（烧窑 第三节）。qingDown：选清火时成色降一档
  var glazeMats = {
    qingliao: { name: '青料', jin: 'qinghua', qing: 'qinghua', qingDown: true },
    tongliao: { name: '铜料', jin: 'tonghong', qing: 'tonglv', qingDown: false },
    yingqingyou: { name: '影青釉', jin: 'yingqing', qing: 'yingqing', qingDown: true }
  };

  // ---------------------------------------------------------------- 抽卡
  var gacha = {
    starRate: { 6: 0.02, 5: 0.08, 4: 0.50, 3: 0.40 },   // V3 第二节「寻访」（照方舟）
    sameStar: 'even',                                     // 同星级的器型平分这一档（推断）
    pool1201: ['xianglu', 'cishi', 'jiangjunguan', 'meiping', 'tianqiuping', 'hulu', 'yuhuchun', 'jingping'],   // 交接、协作 第一节第 5 条
    pity: { sixAfter: 50, sixStep: 0.02 },                // 50 抽不出 6 星，之后每抽 +2%（V3 第二节）
    // 首次十连（协作 第一节第 6 条；验算按这个抽，见 08 5.5）：
    //   1. 先出保底的 5 只：fixed 里的 1 只（天球瓶，必出 6 星，狙击也就保住了）
    //      + perRole 里每个职业 1 只（在这个职业的池内器型里，按 starRate / 同星级件数的权重挑）；
    //   2. 再出 free 只，照 starRate 在整个池子里随机；
    //   3. 打乱顺序（开匣动画照打乱后的顺序）。
    //   不另送入门瓷器；十只坯在第一窑全部烧成；第一关前编队最多带 8 件。
    firstTen: { fixed: ['tianqiuping'], perRole: ['vanguard', 'guard', 'caster', 'medic'], free: 5, shuffle: true }
  };

  // ---------------------------------------------------------------- 算一件瓷器上阵的数（给 porcelain.js 的 toBattleUnit 用，也给战斗调试用）
  // 和验算脚本 make() 一样：round(base × 等级 × 星级 × 成色 × 火法)，乘的顺序不要改（四舍五入会差 1）
  function stats(kindId, level, grade, fire) {
    var k = kinds[kindId];
    var r = roles[k.role];
    var m = coef.level[level] * coef.star[k.star] * coef.grade[grade || 'zhengpin'];
    var f = coef.fire[fire || 'ping'] || {};
    function s(key) { return Math.round(k.base[key] * m * (f[key] || 1)); }
    return {
      hp: s('hp'), atk: s('atk'), def: s('def'), res: k.base.res,
      interval: k.base.interval, block: k.block != null ? k.block : r.block,      // 器型可以覆盖职业的阻挡、站位（11-30 灯笼尊）
      cost: r.cost - (3 - level) * cost.levelStep + (cost.starExtra[k.star] || 0),
      redeploy: redeploy.byStar[k.star],
      place: k.place || r.place, role: k.role, dmgType: r.dmgType, skill: k.skill || r.skill,
      attack: k.attack ? k.attack.id : null
    };
  }
  // 器型的范围、普攻、小技能：器型自己有就用自己的，没有照职业（图鉴、看招式、战斗都从这里取）
  function rangeOf(kindId) { var k = kinds[kindId]; return (k && k.range) || roles[k.role].range; }
  function placeOf(kindId) { var k = kinds[kindId]; return (k && k.place) || roles[k.role].place; }   // 'ground' | 'high'（11-30）
  function attackOf(kindId) { var k = kinds[kindId]; return (k && k.attack) || null; }
  function skillOf(kindId) { var k = kinds[kindId]; return skills[(k && k.skill) || roles[k.role].skill]; }

  BXY.PorcelainData = {
    version: '2026-11-30-newkinds',
    roles: roles,
    kinds: kinds,
    coef: coef,
    cost: cost,
    redeploy: redeploy,
    skills: skills,
    glazes: glazes,
    glazeMats: glazeMats,
    gacha: gacha,
    stats: stats,
    rangeOf: rangeOf,
    placeOf: placeOf,
    attackOf: attackOf,
    skillOf: skillOf
  };
})();
