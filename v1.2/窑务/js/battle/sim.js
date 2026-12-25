// 战斗规则模拟（不碰画面，node 里也能跑）。规则照 docs/重做/08_附_第一关平衡验算.py 的 run()，两边要对得上。
// 用法：
//   const S = BXY.BattleSim.create(map, level, team, { seed, withPending });   // team 是 BattleUnit[]（约定 07 第 3.3 节）
//   BXY.BattleSim.step(S, dt);  每帧调；S.ev 里是这一帧发生的事，画面拿去播，播完清空
//   BXY.BattleSim.canDeploy / deploy / retreat / skill / rangeCells
// 坐标：格子 (x, y)，y 往下是南；寒潮、瓷器的位置用格子中心 (x + 0.5, y + 0.5)。
// 11-29 晚（第三版，08 第十二节）：器型自己的普攻、范围、小技能（porcelain_data.js 的 kinds[].attack / range / skill）；
//   新寒潮碎冰团（打掉裂成 3 只碎冰）、霜铃（定时给身边罩冰甲，挡不住）。data_l1.js 里标了 pending 的寒潮不出（正式模型没做好），
//   create 时传 { withPending: true } 才出（调试用）。
// 11-29 夜（第二关 · 春，规则稿 docs/重做/第二关/02_新机制_交总控.md）：出口、路线、飞线按关卡数据（LevelData.exits）读，
//   飞线可以是二次贝塞尔（map.FLY）；新机制：跳（泥蛙）、远程打瓷器 + 受潮（淋坯）、成长（笋将）、三只一颗火种（絮蛾）、
//   冒笋点（LevelData.sprouts）、春雨（LevelData.rain）。第一关没有这些字段，规则一点不变（--对拍 600 局对得上）。
// 11-30（tasks/2026-11-30-新瓷器_灯笼尊_青花大盘.md）：器型普攻的 groundOnly（只打地面）、leakFirst（灯笼尊照路：先打没被挡住的）、
//   all（青花大盘盘旋：范围里的地面寒潮全打）；技能带 range 的「蓄满放大」（长焰、拉坯）。器型可以覆盖站位、阻挡（灯笼尊：狙击、站地面）。
(function () {
  const FACES = { E: [1, 0], W: [-1, 0], S: [0, 1], N: [0, -1] };
  const RECT43 = []; for (let dx = 0; dx < 4; dx++) for (const dy of [-1, 0, 1]) RECT43.push([dx, dy]);
  const CASTER = []; for (let dx = 0; dx < 3; dx++) for (const dy of [-1, 0, 1]) CASTER.push([dx, dy]); CASTER.push([3, 0]);
  const RANGE = { sniper: RECT43, medic: RECT43, caster: CASTER, vanguard: [[0, 0], [1, 0]], guard: [[0, 0], [1, 0]] };

  // 下面是 08 验算「旧」参数的默认值；porcelain_data.js、data_l1.js 写好后以它们为准（见 cfg()）
  const DEF = {
    enemies: {
      youshuang: { name: '游霜', hp: 1000, atk: 180, def: 40, res: 0, spd: 0.55, itv: 1.5, block: 1, weight: 0, fly: false, fire: 1 },
      feihuiya: { name: '飞灰鸦', hp: 900, atk: 0, def: 60, res: 30, spd: 0.6, itv: 0, block: 0, weight: null, fly: true, fire: 1 },
      dongxiabing: { name: '冻匣兵', hp: 4000, atk: 560, def: 650, res: 0, spd: 0.3, itv: 2.5, block: 2, weight: 3, fly: false, fire: 2,
        crack: 0.5, def2: 120, spd2: 0.45 }
    },
    waves: [   // [第几波, 开始秒, 出口 dock|village, 寒潮, 只数, 间隔秒]
      [1, 5, 'village', 'youshuang', 3, 3.0], [2, 35, 'dock', 'youshuang', 3, 1.5], [2, 37, 'village', 'youshuang', 2, 1.5],
      [3, 60, 'village', 'youshuang', 4, 1.0], [3, 65, 'dock', 'feihuiya', 3, 2.5],
      [4, 95, 'village', 'dongxiabing', 1, 0.0], [4, 97, 'village', 'youshuang', 2, 1.5],
      [5, 120, 'dock', 'dongxiabing', 1, 0.0], [5, 120, 'village', 'youshuang', 3, 1.0], [5, 122, 'dock', 'youshuang', 2, 1.5],
      [5, 125, 'dock', 'feihuiya', 3, 2.0]
    ],
    fires: 10, dp0: 10, dpRate: 1.0, dpMax: 99, deployMax: 8, redeploy: 70, hotRegen: 0.02, casterSplash: 0.5,
    glaze: {
      pierce: { depth: 1.0, width: 0.5, mul: 0.5 },
      crit: { chance: 0.2, mul: 1.6 },
      splash: { radius: 0.8, mul: 0.4 },
      slow: { mul: 0.7, dur: 2.0 }
    },
    healGlaze: { pierce: 0.5, splash: 0.4, shieldDur: 3.0, shieldMul: 0.85 },
    skills: {
      vanguard: { id: 'tianxiang', sp0: 10, cost: 30, auto: true, fire: 10 },
      guard: { id: 'zhenshou', sp0: 10, cost: 30, auto: false, dur: 15, defMul: 2.0 },
      sniper: { id: 'lianzhu', sp0: 0, cost: 5, auto: true, hits: 3, perAttack: true },
      caster: { id: 'youhuo', sp0: 10, cost: 25, auto: false, dur: 15, atkMul: 1.6 },
      medic: { id: 'ganlu', sp0: 10, cost: 30, auto: true, dur: 15, targets: 2 }
    }
  };

  // 取数：data_l1.js（BXY.LevelData）和 porcelain_data.js（BXY.PorcelainData）有就用，字段名照它们的写法转一下；没有用上面的默认
  function cfg(levelId, opts = {}) {
    const L = opts.level || window.BXY?.Ordeal?.level(levelId, opts.mode) || window.BXY?.LevelData?.[levelId] || {};
    const P = (window.BXY && BXY.PorcelainData) || {};
    const pick = (...xs) => xs.find(v => v !== undefined && v !== null);
    let enemies = DEF.enemies, waves = DEF.waves;
    if (L.enemies) {
      enemies = {};
      for (const [k, e] of Object.entries(L.enemies)) {
        const sh = e.shell || {}, sp = e.split, au = e.aura, rg = e.attack === 'ranged' && e.ranged;
        enemies[k] = { name: e.name, hp: e.hp, atk: e.atk, def: e.def, res: e.res || 0, spd: pick(e.speed, e.spd), itv: pick(e.interval, e.itv, 0),
          block: e.block || 0, weight: e.weight, fly: !!e.fly, fire: pick(e.fireCost, e.fire, 1),
          crack: pick(sh.breakAt, e.crack), def2: pick(sh.defAfter, e.def2), spd2: pick(sh.speedAfter, e.spd2),
          split: sp ? { into: sp.into, n: sp.count, spread: sp.spread } : null,
          aura: au ? { r: au.radius, every: au.every, first: au.first, shield: au.shield, dur: au.duration, wait: !!au.waitForBlocked } : null,
          // 第二关
          jump: e.jump ? { wait: e.jump.wait, air: e.jump.air, times: e.jump.times || 1 } : null,
          ranged: rg ? { range: rg.range, windup: rg.windup, type: rg.damage === 'magic' ? 'arts' : 'phys' } : null,
          damp: e.damp ? { dur: e.damp.duration, mul: e.damp.intervalMul } : null,
          grow: e.grow ? Object.assign({}, e.grow) : null,
          fireShare: e.fireShare || 0, rainSpd: e.rainSpeedMul || 1,
          drain:e.drain, pending: !!e.pending };
      }
    }
    if (L.waves) waves = L.waves.map(w => Array.isArray(w) ? w : [w.wave, w.t, w.exit, w.enemy, w.count, w.gap]);
    if (!opts.withPending) waves = waves.filter(w => !(enemies[w[3]] && enemies[w[3]].pending));   // 正式模型没做好的寒潮不出
    let sprouts = (L.sprouts || []).map(s => Object.assign({}, s));
    if (!opts.withPending) sprouts = sprouts.filter(s => !(enemies[s.enemy] && enemies[s.enemy].pending));
    const G = P.glazes || {}, glaze = JSON.parse(JSON.stringify(DEF.glaze)), healGlaze = Object.assign({}, DEF.healGlaze);
    if (G.qinghua) { glaze.pierce = { depth: G.qinghua.depth, width: G.qinghua.halfWidth, mul: G.qinghua.dmgMul }; if (G.qinghua.heal) healGlaze.pierce = G.qinghua.heal.mul; }
    if (G.tonghong) glaze.crit = { chance: G.tonghong.chance, mul: G.tonghong.mul };
    if (G.tonglv) { glaze.splash = { radius: G.tonglv.radius, mul: G.tonglv.atkMul }; if (G.tonglv.heal) healGlaze.splash = G.tonglv.heal.mul; }
    if (G.yingqing) { glaze.slow = { mul: G.yingqing.speedMul, dur: G.yingqing.duration }; if (G.yingqing.heal) { healGlaze.shieldDur = G.yingqing.heal.duration; healGlaze.shieldMul = G.yingqing.heal.dmgTakenMul; } }
    // 技能：按 id 存（职业的和器型自己的都在 P.skills 里），skills 照旧按职业存一份默认
    const conv = (id, s) => ({ id, sp0: s.spInit, cost: s.spCost, auto: !!s.auto, fire: s.fire, dur: s.duration, defMul: s.defMul, atkMul: s.atkMul,
      hits: s.hits, targets: s.targets, perAttack: s.spBy === 'attack', stage3: s.stage3, radius: s.radius,
      big: s.range || null, bigMul: s.mul });     // big：长焰、拉坯攒满后那一下的大范围（11-30）
    const skills = Object.assign({}, DEF.skills), skillsById = {};
    for (const s of Object.values(DEF.skills)) skillsById[s.id] = s;
    if (P.skills) for (const [id, s] of Object.entries(P.skills)) if (!s.ult) skillsById[id] = conv(id, s);
    if (P.roles) for (const [role, r] of Object.entries(P.roles)) if (skillsById[r.skill]) skills[role] = skillsById[r.skill];
    const st = L.stars || { 3: 0, 2: 3 };
    return {
      enemies, waves, coat: L.coat || null, mode: L.ordeal ? 'ordeal' : 'normal',
      fires: pick(L.fires, DEF.fires), dp0: pick(L.fire0, L.dp0, DEF.dp0), dpRate: pick(L.fireRate, L.dpRate, DEF.dpRate), dpMax: pick(L.fireMax, L.dpMax, DEF.dpMax),
      deployMax: pick(L.deployMax, DEF.deployMax), hotRegen: pick(L.hotGround && L.hotGround.regenPerSec, L.hotRegen, DEF.hotRegen),
      casterSplash: pick(P.roles && P.roles.caster && P.roles.caster.splash, DEF.casterSplash),
      redeploy: DEF.redeploy, redeployByStar: (P.redeploy && P.redeploy.byStar) || {}, costMul: (P.redeploy && P.redeploy.costMul) || [1, 1.5, 2],
      refund: pick(P.redeploy && P.redeploy.retreatRefund, 0.5), star3: st[3], star2: st[2],
      glaze, healGlaze, skills, skillsById, kinds: P.kinds || {},
      exits: L.exits || { dock: { route: '码头路' }, village: { route: '村口路' } },   // 出口 id → 地图里的路线（或飞线）
      flyLine: L.flyPath || { from: 'N', to: 'G' },                                   // 出口没给飞线时，飞的走这条直线（第一关）
      sprouts, rain: (L.rain || []).map(r => Object.assign({}, r))
    };
  }

  function rng32(seed) { let s = (seed >>> 0) || 1; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  const ctr = c => [c[0] + 0.5, c[1] + 0.5];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

  // 折线路径。cells 给的话（地面路线的格子），跳的时候按它找「下一格」
  function line(pts, cells) {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
    const L = cum[cum.length - 1];
    return {
      pts, L, cum, cells: cells || null,
      at(s) {
        s = Math.max(0, Math.min(s, L));
        for (let i = 0; i < pts.length - 1; i++) {
          if (s <= cum[i + 1] + 1e-9) {
            const a = pts[i], b = pts[i + 1], seg = cum[i + 1] - cum[i], f = seg === 0 ? 0 : (s - cum[i]) / seg;
            return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
          }
        }
        return pts[pts.length - 1];
      },
      dir(s) {   // 走到 s 时的朝向（单位向量），画面转身用
        const a = this.at(Math.max(0, s - 0.05)), b = this.at(Math.min(L, s + 0.05));
        const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
      }
    };
  }

  // 二次贝塞尔飞线（第二关柳堤）：采 64 段变成折线，按折线走就是按弧长匀速
  function bezier(B) {
    const pts = [];
    for (let i = 0; i <= 64; i++) {
      const u = i / 64, a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u;
      pts.push([a * B.p0[0] + b * B.ctrl[0] + c * B.p1[0], a * B.p0[1] + b * B.ctrl[1] + c * B.p1[1]]);
    }
    const p = line(pts);
    p.isFly = true;
    return p;
  }

  function restoreFire(S,amount) {
    const before = S.dp;
    S.dp = Math.min(S.C.dpMax, before + amount);
    return S.dp - before;
  }
  function hurtWare(S,w,damage) {
    if (S.t < w.ybShieldUntil) damage *= 0.75;
    else if (S.t < w.shieldUntil) damage *= S.C.healGlaze.shieldMul;
    const taken = damage * (1 - (w.u.reduction || 0));
    w.hp -= taken;
    return taken;
  }
  function dmgTo(atk, type, def, res) {
    if (type === 'phys') return Math.max(atk - def, 0.05 * atk);
    return Math.max(atk * (1 - res / 100), 0.05 * atk);
  }

  // 范围格子。第 4 个参数给器型（kind）的话，器型有自己的范围（梅瓶一条直线）就用它的
  // 职业没在 RANGE 里的（11-30 剑客），用 porcelain_data.js 职业的范围
  function rangeCells(cell, role, face, kind) {
    const PD = window.BXY && BXY.PorcelainData, K = kind && PD && PD.kinds && PD.kinds[kind];
    const offs = (K && K.range) || RANGE[role] || (PD && PD.roles && PD.roles[role] && PD.roles[role].range);
    return offsCells(cell, face, offs);
  }
  function offsCells(cell, face, offs) {     // 朝东时的格子偏移 → 转到这个朝向的格子
    const [fx, fy] = FACES[face], lx = -fy, ly = fx;
    return offs.map(([dx, dy]) => [cell[0] + dx * fx + dy * lx, cell[1] + dx * fy + dy * ly]);
  }
  const key = c => c[0] + ',' + c[1];

  function newFoe(S, kind, exit, path, s, t) {
    const d = S.C.enemies[kind];
    const f = {
      id: ++S.fid, kind, exit, fly: d.fly, path,
      hp: d.hp * S.hpMul, maxhp: d.hp * S.hpMul, atk: d.atk, def: d.def, res: d.res, spd: d.spd, itv: d.itv, block: d.block, fire: d.fire, weight: d.weight,
      s, cd: 0, blocker: null, cracked: false, slowUntil: -1, slowMul: 1, t0: t, crackable: !!d.crack,
      shield: 0, shieldMax: 0, shieldUntil: -1,                       // 霜铃罩的冰甲
      aura: d.aura, auraAt: d.aura ? t + d.aura.first : null, split: d.split,
      // 第二关：跳（被挡了多久、跳过几次、空中）、远程（站住扔泥）、成长（几节、进度）、几只一颗火种、雨天移速
      jump: d.jump, blockT: 0, jumps: 0, air: null, ranged: d.ranged, damp: d.damp, wind: null,
      grow: d.grow, nodes: 0, gp: 0, fireShare: d.fireShare, rainSpd: d.rainSpd
    };
    f.pos = f.path.at(s); f.cell = [Math.floor(f.pos[0]), Math.floor(f.pos[1])]; f.dir = f.path.dir(s);
    if (d.drain) {
      f.drain = d.drain;
      f.phase = 0;
      S.boss = f;
      S.trial = { breaks:0, lost:0, aids:0 };
    }
    S.foes.push(f);
    return f;
  }

  // 共享添柴冷却按战斗时间计算。强化只属于这次部署，不修改存档或基础釉色表。
  const STOKE = { cost: 20, dur: 8, cooldown: 18, pierceDepth: 2, crit: .55, radius: 1.3,
    slow: .5, healPierce: 1, healSplash: .8, shieldDur: 6 };
  function stokeText(w) {
    const heal = w.role === 'medic';
    switch (w.trait) {
      case 'pierce': return heal ? '分润治疗提高至主治疗量的 100%' : '向后穿透两格，最多再打两只';
      case 'crit': return (heal ? '暴愈' : '暴击') + '概率提高至 ' + Math.round(STOKE.crit * 100) + '%';
      case 'splash': return heal ? '漫润治疗提高至主治疗量的 80%' : '溅射半径扩大至 ' + STOKE.radius + ' 格';
      case 'slow': return heal ? '釉护延长至 ' + STOKE.shieldDur + ' 秒' : '命中使敌人移速减半';
      default: return '';
    }
  }
  function canStoke(S, w) {
    return !!w && !S.over && S.t >= S.stokeAt && S.dp >= STOKE.cost && S.wares.includes(w) && !!stokeText(w);
  }
  function stoke(S, uid) {
    const w = S.wares.find(x => x.uid === uid);
    if (!canStoke(S, w)) return false;
    S.dp -= STOKE.cost;
    w.stokedUntil = S.t + STOKE.dur;
    S.stokeAt = S.t + STOKE.cooldown;
    record(S,'stoke',uid);
    S.ev.push({ type: 'stoke', w });
    return true;
  }

  // 三级大招与自动小技能各自结算。薪火取自战场，冷却跟着那件瓷器走。
  // 夺火期间仍会挨打。判定读取生命净损失，涵盖普攻、釉色和所有大招。
  function drainLeft(f) {
    const c = f.channel;
    return c ? Math.max(0, Math.ceil(c.goal - (c.hp - f.hp) - (c.aided ? f.drain.aid : 0))) : 0;
  }
  function settleDrain(S,f,broken) {
    f.channel = null;
    f.phase++;
    if (broken) {
      f.stunUntil = Math.max(f.stunUntil || 0,S.t + f.drain.stagger);
      S.trial.breaks++;
    } else {
      S.fires -= f.drain.loss;
      S.trial.lost += f.drain.loss;
    }
    S.ev.push({type:broken ? 'drainBreak' : 'drainLost', f});
  }
  function sealFire(S) {
    const f = S.boss;
    if (S.over || !f?.channel || f.channel.aided || S.t >= f.channel.end ||
        f.hp <= 0 || !drainLeft(f) || S.dp < f.drain.cost) return false;
    S.dp -= f.drain.cost;
    S.trial.aids++;
    f.channel.aided = true;
    record(S,'sealFire');
    S.ev.push({type:'sealFire', f});
    if (!drainLeft(f)) settleDrain(S,f,true);
    return true;
  }
  function channelDrain(S,f) {
    const d = f.drain;
    // 久战时石甲碎裂，避免低攻击的先锋与净瓶在窑门前僵持数分钟。
    if (!f.fractured && S.t-f.t0>=d.fracture) {
      f.fractured = true;
      f.def = 0;
      f.atk = Math.round(f.atk*1.3);
      S.ev.push({type:'stoneCrack',f});
    }
    if (f.channel) {
      if (!drainLeft(f)) settleDrain(S,f,true);
      else if (S.t >= f.channel.end) settleDrain(S,f,false);
      return true;
    }
    if (f.phase >= d.triggers.length || f.hp > f.maxhp*d.triggers[f.phase] || S.t < f.stunUntil) return false;
    f.channel = { hp:f.hp, goal:Math.ceil(d.targets[f.phase]*S.hpMul), end:S.t+d.duration, aided:false };
    if (d.pulseDmg > 0 && d.pulseRadius > 0) {
      for (const w of S.wares) {
        if (w.hp <= 0 || dist(w.pos, f.pos) > d.pulseRadius) continue;
        const hv = hurtWare(S,w,dmgTo(d.pulseDmg, 'arts', 0, w.res));
        S.ev.push({ type: 'foeAttack', f, w, dmg: hv, pulse: true });
      }
    }
    S.ev.push({type:'drainStart',f});
    return true;
  }
  function ultOf(w) {
    if (!w || !(w.u.level >= 3)) return null;
    const P = window.BXY.PorcelainData;
    const id = P?.roles[w.role]?.ult, spec = P?.skills[id];
    return spec?.ult && spec.cost ? { ...spec, id } : null;
  }
  function ultCells(S, w, face = w.face) {
    const u = w.ult;
    if (!u || !Object.hasOwn(FACES,face)) return [];
    const offsets = [];
    if (u.id === 'luluqianzhuan') {
      for(let x=-2;x<=2;x++) for(let y=-2;y<=2;y++) if(x||y)offsets.push([x,y]);
    } else if (u.id === 'pusa') {
      for (let x=-u.radius; x<=u.radius; x++) for (let y=-u.radius; y<=u.radius; y++) {
        if (x*x+y*y <= u.radius*u.radius) offsets.push([x,y]);
      }
    } else {
      const end = u.id === 'yixiantian' ? Math.max(S.map.W,S.map.H) : u.id === 'chunshui' ? 4 : u.id === 'luhuo' ? 2 : 3;
      for (let x=0; x<=end; x++) {
        const radius = !x || u.id === 'yixiantian' ? 0 : u.id === 'chunshui' ? Math.floor(x/2) : 1;
        for (let y=-radius; y<=radius; y++) offsets.push([x,y]);
      }
    }
    return offsCells(w.cell,u.aim ? face : w.face,offsets)
      .filter(([x,y]) => x>=0 && y>=0 && x<S.map.W && y<S.map.H);
  }
  function inUlt(S, w, mask) {
    if (w.ult.id === 'pusa') return S.wares.filter(x => x.hp > 0 && (x.hp < x.maxhp || x.dampUntil > S.t) && mask.has(key(x.cell)));
    return S.foes.filter(f => f.hp > 0 && mask.has(key(f.cell)) && (w.ult.aim || (!f.fly && !f.air)));
  }
  function previewUlt(S, w, face = w.face) {
    const cells = ultCells(S,w,face), mask = new Set(cells.map(key));
    const targets = cells.length ? inUlt(S,w,mask) : [];
    const reason = !w.ult || !cells.length || !S.wares.includes(w) || S.over ? '无法释放'
      : S.t < w.ultAt ? '冷却 ' + Math.ceil(w.ultAt-S.t) + ' 秒'
      : S.dp < w.ult.cost ? '还差 ' + Math.ceil(w.ult.cost-S.dp) + ' 薪火'
      : !targets.length && !w.ult.duration ? (w.ult.id === 'pusa' ? '范围内无需治疗' : '范围内没有目标') : '';
    return { cells, mask, targets, reason };
  }
  // 每种攻击釉色在敌人身上保留 3 秒。双釉破普通甲，三釉破重甲，也可用薪火代替配色。
  // 按敌人和颜色分别计时，同色连射只能刷新自己的时限，不把另一个颜色续上。
  const COAT={window:3,pass:.15};
  function primed(f,t){
    return f.primes ? Object.keys(f.primes).filter(k=>f.primes[k]>=t) : [];
  }
  function coatHit(S,f,w,force){
    if(!f.coat)return false;
    const color=w.u.glaze;
    if(color)f.primes[color]=S.t+COAT.window;
    if(!force && primed(f,S.t).length<f.coat)return true;
    f.coat=0;f.primes=null;
    S.ev.push({type:'coatBreak',f,w,source:force||'pair'});
    return false;
  }
  // 合火不占普通攻击的冷却和技能。每波一次，出手时按实际射程取交集，
  // 每种釉色只派一件，优先拦截夺火首领和离窑最近的目标。
  const VOLLEY={limit:5, mul:1.88};
  function previewVolley(S) {
    if(S.over || !S.wave || S.volleyWave===S.wave) return [];
    const live=S.wares.filter(w=>w.hp>0 && w.u.glaze && w.role!=='medic');
    if(live.length<2)return [];
    const groups=[];
    for(const f of S.foes){
      if(f.hp<=0)continue;
      const colors=new Map(), cell=key(f.cell);
      for(const w of live){
        if((w.place==='ground'||w.A.groundOnly) && (f.fly||f.air))continue;
        if(!w.rngSet.has(cell) && f.blocker!==w)continue;
        const by=colors.get(w.u.glaze);
        if(!by || by.atk<w.atk)colors.set(w.u.glaze,w);
      }
      if(colors.size>=2)groups.push({f,casters:Array.from(colors.values())});
    }
    groups.sort((a,b)=>Number(!!b.f.channel)-Number(!!a.f.channel)||
      (a.f.path.L-a.f.s)-(b.f.path.L-b.f.s)||a.f.id-b.f.id);
    return groups.slice(0,VOLLEY.limit);
  }
  function volley(S){
    const groups=previewVolley(S);
    if(!groups.length)return false;
    record(S,'volley');
    S.volleyWave=S.wave; S.volleyCount++;
    const previous=S.killed.length;
    S.ev.push({type:'volley',groups});
    for(const group of groups){
      const {f,casters}=group;
      // 同时叠釉，先判破甲再结算本次齐射。双色仍需借助添柴才能直接破金边盾。
      let guarded=false;
      for(const w of casters)guarded=coatHit(S,f,w,S.t<w.stokedUntil?'stoke':null);
      group.hits=[];
      for(const w of casters){
        if(f.hp<=0)break;
        const mul=w.sk.atkMul && S.t<w.onUntil?w.sk.atkMul:1;
        const d=dmgTo(w.atk*mul*VOLLEY.mul,w.dmg==='arts'?'arts':'phys',f.def,f.res)*(guarded?COAT.pass:1);
        const before=f.hp,absorbed=takeHit(f,d,S.t);
        f.lastBy=w.uid;
        group.hits.push({w,guarded,absorbed,effective:Math.min(before,d-absorbed)});
        if(absorbed>0 && f.shield<=0)S.ev.push({type:'shieldBreak',f});
        crackIfNeeded(S,f,w);
      }
    }
    resolveDefeated(S,S.t);
    S.volleyBest=Math.max(S.volleyBest,S.killed.length-previous);
    return true;
  }

  function spellHit(S,w,f,dmgType) {
    coatHit(S,f,w,'ultimate');
    const before = f.hp;
    const raw = dmgTo(w.atk*w.ult.mul,dmgType,f.def,f.res);
    const absorbed = takeHit(f,raw,S.t);
    if (before > 0) f.lastBy = w.uid;
    if (absorbed > 0 && f.shield <= 0) S.ev.push({ type:'shieldBreak', f });
    crackIfNeeded(S,f,w);
    return { f, dmg:before-f.hp, effective:Math.min(before,before-f.hp), absorbed };
  }
  function crackIfNeeded(S,f,w) {
    const ed = S.C.enemies[f.kind];
    if (!ed.crack || f.cracked || f.hp > ed.crack*f.maxhp) return;
    f.cracked = true; f.def = ed.def2; f.spd = ed.spd2;
    S.ev.push({ type:'crack', f, by:w });
  }
  function pulse(S,w,targets) {
    if (!targets.length) return;
    const type = ['yixiantian','luluqianzhuan'].includes(w.ult.id) ? 'phys' : 'arts';
    const hits = targets.map(f => spellHit(S,w,f,type));
    S.ev.push({ type:'ultHit', w, hits });
  }
  function ultimate(S, uid, face) {
    const w = S.wares.find(x => x.uid === uid);
    if (!w?.ult) return false;
    const u = w.ult;
    if (!u.aim || face == null) face = w.face;
    const {cells,mask,targets,reason} = previewUlt(S,w,face);
    if (reason) return false;
    S.dp -= u.cost;
    w.ultAt = S.t + u.cooldown;
    S.units[uid].ultAt = w.ultAt;
    S.units[uid].casts = (S.units[uid].casts || 0)+1;
    record(S,'ultimate',uid,null,face);
    const cast = { type:'ultimate', id:u.id, w, face, cells, targets, heals:[] };
    S.ev.push(cast);
    if (u.id === 'pusa') {
      for (const x of targets) {
        const amt = Math.min(x.maxhp-x.hp,x.maxhp*u.healRatio);
        x.hp += amt;
        cast.heals.push([x,amt]);
        if (S.t < x.dampUntil) { x.dampUntil=-1; S.ev.push({type:'dry',w:x,by:w}); }
      }
    } else if (u.id === 'shihou') {
      for (const f of targets) {
        f.stunUntil = S.t + u.stun;
        if (f.wind) { f.wind = null; f.cd = f.itv; }
        if ((f.weight || 0) >= 3) continue;
        f.blocker = null; f.blockT = 0;
        moveTo(f,Math.max(0,f.s-u.push));
      }
    } else {
      if (u.duration) {
        w.field = { mask, end:S.t+u.duration, next:S.t+u.interval };
        if (u.id === 'luhuo') w.block = Math.max(w.block,3);
      }
      pulse(S,w,targets);
      resolveDefeated(S,S.t);
    }
    return true;
  }
  function tickFields(S) {
    for (const w of S.wares) {
      const field = w.field;
      if (!field) continue;
      if (S.t+1e-7 >= field.end) {
        w.field = null;
        if (w.ult.id === 'luhuo') {
          w.block = w.u.block;
          let used = 0;
          for (const f of S.foes) if (f.blocker === w) {
            if (used+f.block <= w.block) used += f.block;
            else { f.blocker=null; f.blockT=0; }
          }
        }
      } else if (S.t+1e-7 >= field.next) {
        field.next += w.ult.interval;
        pulse(S,w,inUlt(S,w,field.mask));
        resolveDefeated(S,S.t);
      }
    }
  }

  function record(S,op,uid,cell,face) {
    S.log?.push({tick:Math.round(S.t*20), op, uid, cell, face});
  }
  // 同一波次里有前锋、跟队和收尾。每个入口和怪种沿用原首发时刻，关键单体和冒笋事件不改。
  // 在同路下一组出现前收束队尾。只用波次表推导节奏，不消耗战斗随机流，复盘逐帧可重现。
  function marchOrders(C) {
    const out=[];
    const patterns=[[.79,1.29,.88,.84,1.42,.77,1.04],[1.19,.79,.93,1.45,.82,1.18,.87],[.88,.81,1.46,.84,1.14,.82,1.36]];
    for (const [index,[wave,t0,exit,kind,n,gap]] of C.waves.entries()){
      const d=C.enemies[kind],soft=d.fly,group=n>1&&gap>0;
      const rhythm=patterns[(wave+index+exit.length)%patterns.length];
      const next=C.waves.reduce((end,w)=>w[2]===exit&&w[1]>t0&&!!C.enemies[w[3]].fly===!!soft?Math.min(w[1],end):end,Infinity);
      const base=gap*(n-1);
      const span=group?Math.max(base,Math.min(
        Math.max(gap,soft?.71:1.415)*(n-1),base+(soft?2.03:5.03),next-t0-(soft?.65:1.04))):base;
      // 短组也有快慢，但保留长间隔里的部署时间。
      const gaps=Array.from({length:Math.max(0,n-1)},(_,j)=>rhythm[j%rhythm.length]);
      const weight=gaps.reduce((a,b)=>a+b,0)||1;
      let offset=0;
      for(let i=0;i<n;i++){
        const beat=group?Math.round((offset*span/weight-(i===1&&n===2&&gap>=1.45?.19:0))*20)/20:gap*i;
        // 飞行领队保持原到达时刻，给玩家完整的防空准备时间。后排轻微变速，队尾略慢。
        const lead=group ? (soft ? -i/(n-1) : 1-2*i/(n-1)) : 0;
        out.push({t:t0+beat,wave,exit,kind,pace:1+(soft?.046:.035)*lead,
          lane:group?((i+index)%2?1:-1)*(soft?.19:gap<1.5?.14:.091)*(.78+.32*Math.sin(i*1.95+index)):0,
          phase:group?((i%2)*.92+index*1.78+i*.41):0,pulse:group && !(soft && i===0) ? (soft ? .13 : .105) : 0});
        offset+=gaps[i]||0;
      }
    }
    return out.sort((a,b)=>a.t-b.t);
  }
  function create(map, levelId, team, opts = {}) {
    const C = cfg(levelId, opts);
    const routes = {};
    for (const [id, ex] of Object.entries(C.exits)) {
      if (ex.route && map.ROUTES && map.ROUTES[ex.route]) routes[id] = line(map.ROUTES[ex.route].map(ctr), map.ROUTES[ex.route]);
      else if (ex.fly && map.FLY && map.FLY[ex.fly]) routes[id] = bezier(map.FLY[ex.fly]);
    }
    if (C.flyLine && map[C.flyLine.from] && map[C.flyLine.to]) routes.fly = line([ctr(map[C.flyLine.from]), ctr(map[C.flyLine.to])]);
    const spawns = marchOrders(C);
    const sprouts = C.sprouts.map(sp => {
      const R = map.SPROUTS[sp.key].route;
      return Object.assign({}, sp, { state: 'idle', path: line(R.map(ctr), R), until: null });
    });
    // 一共要打几只（碎冰团裂出来的碎冰、冒笋点的笋将也算），HUD 显示用
    const countOf = kind => { const sl = C.enemies[kind].split; return 1 + (sl ? sl.n : 0); };
    const foeTotal = spawns.reduce((n, sp) => n + countOf(sp.kind), 0) + sprouts.reduce((n, sp) => n + countOf(sp.enemy), 0);
    const units = {};
    const PD = window.BXY && BXY.PorcelainData;
    team.forEach(u => {      // 交过来的数缺了（生命、攻击、薪火是 null），用数值表补上
      if (PD && PD.stats && (u.hp == null || u.atk == null || u.cost == null || u.block == null)) {
        const s = PD.stats(u.kind, u.level || 1, u.grade, u.fire);
        for (const k of Object.keys(s)) if (u[k] == null) u[k] = s[k];
      }
    });
    team.forEach(u => { units[u.uid] = { u, state: 'ready', readyAt: 0, times: 0, cost: u.cost }; });
    return {
      C, map, routes, spawns, si: 0, total: spawns.length, foeTotal, units, team,
      log:opts.record ? [] : null, seed:opts.seed || 1, levelId, mode:C.mode,
      t: 0, dp: C.dp0, fires: C.fires, foes: [], wares: [], fid: 0, rng: rng32(opts.seed || 1),
      hpMul: opts.hpMul || 1,     // 验算用：寒潮 / 春潮生命倍率（冰甲、笋将每节加的生命跟着乘），游戏里不传就是 1
      leaked: [], killed: [], broken: [], wave: 0, waveMax: Math.max(0, ...C.waves.map(w => w[0])),
      sprouts, rain: C.rain.map(r => Object.assign({}, r, { st: 0 })), raining: false, share: {},
      ev: [], over: false, result: null, stokeAt: 0, volleyWave: 0, volleyCount: 0, volleyBest: 0
    };
  }

  const redeployOf = (S, u) => u.redeploy || S.C.redeployByStar[u.star] || S.C.redeploy;
  const ed0 = f => f.crackable;
  function tileAt(S, c) { const r = S.map.MAP[c[1]]; return r ? r[c[0]] : undefined; }

  // ---- 玩家操作 ----
  function costOf(S, uid) {
    const it = S.units[uid];
    const cm = S.C.costMul;
    return Math.floor(it.u.cost * cm[Math.min(it.times, cm.length - 1)]);
  }
  function canDeploy(S, uid, cell) {
    const it = S.units[uid];
    if (!it || it.state !== 'ready' || S.over) return false;
    const tile = tileAt(S, cell);
    const okTile = it.u.place === 'ground' ? (tile === '.' || tile === '+') : tile === 'H';
    if (!okTile) return false;
    if (S.wares.some(w => w.cell[0] === cell[0] && w.cell[1] === cell[1])) return false;
    if (S.wares.length >= S.C.deployMax) return false;
    if (it.u.place === 'ground' && S.foes.some(f => !f.fly && f.cell[0] === cell[0] && f.cell[1] === cell[1] && f.blocker == null && f.block > it.u.block)) return false;
    return S.dp >= costOf(S, uid);
  }
  function deployCells(S, uid) {
    const it = S.units[uid], out = [];
    for (let y = 0; y < S.map.H; y++) for (let x = 0; x < S.map.W; x++) {
      const tile = S.map.MAP[y][x];
      const okTile = it.u.place === 'ground' ? (tile === '.' || tile === '+') : tile === 'H';
      if (okTile && !S.wares.some(w => w.cell[0] === x && w.cell[1] === y)) out.push([x, y]);
    }
    return out;
  }
  function skillOfUnit(S, u) {      // 器型自己的小技能（天球瓶满弦、将军罐封罐），没有照职业
    const K = S.C.kinds[u.kind];
    return (K && K.skill && S.C.skillsById[K.skill]) || S.C.skills[u.role];
  }
  function deploy(S, uid, cell, face) {
    if (!canDeploy(S, uid, cell)) return null;
    const it = S.units[uid], u = it.u, cost = costOf(S, uid);
    S.dp -= cost;
    const sk = skillOfUnit(S, u), K = S.C.kinds[u.kind] || {};
    const w = {
      uid, u, role: u.role, place: u.place, cell: [cell[0], cell[1]], face, pos: ctr(cell),
      hp: u.hp, maxhp: u.hp, atk: u.atk, def: u.def, res: u.res || 0, itv: u.interval, block: u.block,
      dmg: u.dmgType, trait: u.trait, yaobian: u.grade === 'yaobian' || !!u.yaobian,
      rng: rangeCells(cell, u.role, face, u.kind), sk, sp: sk.sp0, cd: 0, onUntil: -1, shieldUntil: -1, ybShieldUntil: -1,
      hot: tileAt(S, cell) === '+', paid: cost, stokedUntil: 0,
      A: K.attack || {}, stage: 0, full: 0,         // 器型普攻；天球瓶上一下是第几段、满弦还剩几下
      dampUntil: -1, dampMul: 1                     // 受潮（第二关淋坯）
    };
    w.rngSet = new Set(w.rng.map(key));
    if (sk.big) { w.rngBig = offsCells(cell, face, sk.big); w.bigSet = new Set(w.rngBig.map(key)); }   // 长焰、拉坯的大范围（画面显示用 rngBig）
    w.ult = ultOf(w);
    w.ultAt = it.ultAt || 0;
    S.wares.push(w);
    it.state = 'deployed'; it.times += 1;
    record(S,'deploy',uid,w.cell,face);
    S.ev.push({ type: 'deploy', w, cost });
    return w;
  }
  function removeWare(S, w) {
    S.wares.splice(S.wares.indexOf(w), 1);
    for (const f of S.foes) if (f.blocker === w) f.blocker = null;
  }
  function retreat(S, uid) {      // 收回：返还一半薪火（向下取整），进再部署冷却，下次照涨价
    const w = S.wares.find(x => x.uid === uid);
    if (!w) return false;
    removeWare(S, w);
    const back = Math.floor(w.paid * S.C.refund);
    S.dp = Math.min(S.C.dpMax, S.dp + back);
    const it = S.units[uid];
    it.state = 'cooldown'; it.readyAt = S.t + retreatDelay(S, it.u);
    record(S,'retreat',uid);
    S.ev.push({ type: 'retreat', w, back, cooldown: it.readyAt - S.t });
    return true;
  }
  // 地面主动转场允许补救一次失误。碎裂仍按原来的锔补时间，费用也照常递增。
  function retreatDelay(S,u) { return u.place==='ground' ? Math.min(18,redeployOf(S,u)) : redeployOf(S,u); }
  function skill(S, uid) {        // 手动技能（镇守、釉火、封罐）
    const w = S.wares.find(x => x.uid === uid);
    if (!w || w.sk.auto || S.t < w.onUntil || w.sp < w.sk.cost) return false;
    w.onUntil = S.t + w.sk.dur; w.sp = 0;
    record(S,'skill',uid);
    S.ev.push({ type: 'skill', w, id: w.sk.id, dur: w.sk.dur });
    return true;
  }

  // 减速不叠加：没在减速、或者新的更狠，就换成新的；一样狠就把时间续上；更弱的不管（和验算 apply_slow 一样）
  function applySlow(f, mul, dur, t) {
    if (t >= f.slowUntil || mul < f.slowMul) { f.slowMul = mul; f.slowUntil = t + dur; }
    else if (mul === f.slowMul) f.slowUntil = Math.max(f.slowUntil, t + dur);
  }
  // 先扣冰甲再扣生命，返回冰甲挡掉多少
  function takeHit(f, d, t) {
    let a = 0;
    if (f.shield > 0 && t < f.shieldUntil) { a = Math.min(f.shield, d); f.shield -= a; }
    f.hp -= d - a;
    return a;
  }
  function moveTo(f, s) { f.s = s; f.pos = f.path.at(s); f.cell = [Math.floor(f.pos[0]), Math.floor(f.pos[1])]; f.dir = f.path.dir(s); }

  // 封罐：3 格内开着封罐的将军罐（不是 b 那件）把寒潮的攻击拉过去，几件都开着就找最近的
  function tauntOf(S, f, b, t) {
    let tw = null, td = Infinity;
    for (const x of S.wares) {
      if (x === b || x.sk.id !== 'fengguan' || t >= x.onUntil) continue;
      const dd = dist(x.pos, f.pos);
      if (dd <= x.sk.radius && dd < td) { tw = x; td = dd; }
    }
    return tw;
  }
  const groundOn = (S, c) => S.wares.find(w => w.place === 'ground' && w.cell[0] === c[0] && w.cell[1] === c[1]) || null;
  const dampMul = (w, t) => (t < w.dampUntil ? w.dampMul : 1);

  // 跳（泥蛙）：落到挡它那格沿路线的下一格；下一格是窑门就落到终点（进窑）
  function jumpIndex(f) {
    if (!f?.jump || f.jumps >= f.jump.times || !f.blocker || !f.path?.cells) return -1;
    const cells = f.path.cells, cell = f.blocker.cell;
    const i = cells.findIndex(c => c[0] === cell[0] && c[1] === cell[1]);
    return i < 0 ? -1 : Math.min(i + 1, cells.length - 1);
  }
  function jumpLanding(f) {
    const i = jumpIndex(f);
    return i < 0 ? null : f.path.cells[i].slice();
  }
  function startJump(S, f, t) {
    const b = f.blocker, cells = f.path.cells, i = jumpIndex(f);
    if (i < 0) return false;
    const to = i === cells.length - 1 ? f.path.L : f.path.cum[i];
    f.blocker = null; f.blockT = 0; f.jumps += 1;
    f.air = { from: f.s, to, t0: t, dur: f.jump.air };
    f.landing=key(cells[i]);
    S.ev.push({ type: 'jump', f, from: b.cell.slice(), to: cells[i].slice(), over: b, air: f.jump.air });
    return true;
  }
  // 远程（淋坯）：冷却好了找目标（被挡打挡它的、封罐拉得过去就打将军罐；没被挡打射程内最近的一件），站住 windup 秒命中。
  // 返回 true = 这一帧站着不走
  function rangedAct(S, f, t, dt) {
    const R = f.ranged;
    f.cd -= dt;                    // 冷却从开始瞄准算起，站住的 0.6 秒也在走：每 itv 秒一团
    if (f.wind) {
      if (t < f.wind.at) return true;
      const w = f.wind.w; f.wind = null;
      if (!S.wares.includes(w)) { S.ev.push({ type: 'foeShot', f, w, miss: true }); return true; }   // 目标碎了、撤了：这一团落空
      const hv = hurtWare(S,w,dmgTo(f.atk, R.type, R.type === 'phys' ? w.def * ((w.sk.defMul && t < w.onUntil) ? w.sk.defMul : 1) : 0, w.res));
      if (f.damp) { w.dampUntil = t + f.damp.dur; w.dampMul = f.damp.mul; }
      S.ev.push({ type: 'foeShot', f, w, dmg: hv, damp: f.damp ? f.damp.dur : 0 });
      return true;
    }
    if (f.cd > 0) return false;
    let w = null;
    if (f.blocker) w = tauntOf(S, f, f.blocker, t) || f.blocker;
    else {
      let bd = Infinity;
      for (const x of S.wares) { const d = dist(x.pos, f.pos); if (d <= R.range && d < bd) { w = x; bd = d; } }
    }
    if (!w) return false;
    f.wind = { w, at: t + R.windup }; f.cd = f.itv;
    S.ev.push({ type: 'foeAim', f, w, windup: R.windup });
    return true;
  }
  // 走进窑门：灭火种。絮蛾这种 fireShare 的单独计数，每满几只多灭 1 颗（不进位）
  function leakCheck(S, f) {
    if (f.s < f.path.L) return false;
    S.foes.splice(S.foes.indexOf(f), 1);
    let lose = f.fire, share = null;
    if (f.fireShare) {
      const n = S.share[f.kind] = (S.share[f.kind] || 0) + 1;
      if (n % f.fireShare === 0) lose += 1;
      share = [n % f.fireShare, f.fireShare];
    }
    S.fires -= lose; S.leaked.push(f.kind);
    S.ev.push({ type: 'leak', f, fires: Math.max(S.fires, 0), lose, share });
    return true;
  }
  // 走到地面瓷器的格子上，阻挡位够就被挡住（阻挡 0 的霜铃挡不住；淋坯被挡不重置扔泥的冷却）
  function blockCheck(S, f) {
    if (f.fly) return;
    for (const w of S.wares) {
      if (w.place === 'ground' && w.cell[0] === f.cell[0] && w.cell[1] === f.cell[1]) {
        const used = S.foes.reduce((s, x) => s + (x.blocker === w ? x.block : 0), 0);
        if (f.block > 0 && used + f.block <= w.block) {
          f.blocker = w; if (!f.ranged) f.cd = 0.6;
          const unit=S.units[w.uid];
          // 同一件瓷器多次击退再挡同一只，只记一次。接蛙必须在实际落点格。
          if(!f.heldBy)f.heldBy=new Set();
          if(!f.heldBy.has(w.uid)){f.heldBy.add(w.uid);unit.blocks=(unit.blocks||0)+1;}
          const caught=f.jumps>0 && !f.caught && f.landing===key(w.cell);
          if(caught){f.caught=true;unit.catches=(unit.catches||0)+1;}
          S.ev.push({ type: 'block', f, w, caught });
        }
        break;
      }
    }
  }
  // 冒笋点钻出笋将
  function popSprout(S, sp, t, late) {
    sp.state = 'out';
    const f = newFoe(S, sp.enemy, sp.id, sp.path, 0, t);
    S.ev.push({ type: 'spawn', f, sprout: sp.id });
    S.ev.push({ type: 'sproutOut', sp, f, late });
  }

  // ---- 一帧 ----
  function step(S, dt) {
    if (S.over) return;
    const C = S.C, t = S.t, G = C.glaze;
    // 出怪
    while (S.si < S.total && S.spawns[S.si].t <= t) {
      const sp = S.spawns[S.si++];
      if (sp.wave > S.wave) { S.wave = sp.wave; S.ev.push({ type: 'wave', n: sp.wave, of: S.waveMax }); }
      const d = C.enemies[sp.kind], R = S.routes[sp.exit];
      const f = newFoe(S, sp.kind, sp.exit, d.fly ? (R && R.isFly ? R : S.routes.fly) : R, 0, t);
      f.pace=sp.pace;f.lane=sp.lane;f.stridePhase=sp.phase;f.pulse=sp.pulse;
      if(C.coat && sp.wave>=C.coat.from && C.coat.types.includes(sp.kind)){
        f.coat=sp.wave>=C.coat.thick?3:2;
        f.primes=Object.create(null);
      }
      S.ev.push({ type: 'spawn', f });
    }
    // 锔补 / 冷却好了
    for (const id in S.units) {
      const it = S.units[id];
      if ((it.state === 'cooldown' || it.state === 'broken') && t >= it.readyAt) { it.state = 'ready'; S.ev.push({ type: 'ready', uid: it.u.uid }); }
    }
    if (S.onTick) S.onTick(S, t);     // 测试用：对拍脚本在这里照验算的顺序自动部署（出怪之后、技能之前），游戏里没有
    if (S.over) return;
    // 春雨：预告 → 下 → 停
    for (const r of S.rain) {
      if (r.st === 0 && t >= r.t - r.warn) { r.st = 1; S.ev.push({ type: 'rainWarn', r, in: r.t - t }); }
      if (r.st === 1 && t >= r.t) { r.st = 2; S.ev.push({ type: 'rainStart', r, dur: r.dur }); }
      if (r.st === 2 && t >= r.t + r.dur) { r.st = 3; S.ev.push({ type: 'rainEnd', r }); }
    }
    S.raining = S.rain.some(r => r.st === 2);
    // 冒笋点：鼓包预告 → 判定（没人站就钻出来；有人站就憋着）→ 憋满 hold 秒算打掉，中途空了马上钻出来
    for (const sp of S.sprouts) {
      if (sp.state === 'idle' && t >= sp.t - sp.warn) { sp.state = 'warn'; S.ev.push({ type: 'sproutWarn', sp, in: sp.t - t }); }
      if (sp.state === 'warn' && t >= sp.t) {
        const w = groundOn(S, sp.cell);
        if (w) { sp.state = 'hold'; sp.until = sp.t + sp.hold; S.ev.push({ type: 'sproutHold', sp, w, dur: sp.hold }); }
        else popSprout(S, sp, t, false);
      } else if (sp.state === 'hold') {
        const w = groundOn(S, sp.cell);
        if (!w) popSprout(S, sp, t, true);
        else if (t >= sp.until) {
          sp.state = 'done';
          S.killed.push(sp.enemy);
          const ku = S.units[w.uid]; if (ku) ku.kills = (ku.kills || 0) + 1;
          S.ev.push({ type: 'sproutDone', sp, w });
        }
      }
    }
    // 霜铃罩冰甲：到点了就给身边的寒潮（不含自己、不含飞的）罩一层，不叠加，取大的、重新计时
    for (const f of S.foes) {
      if (!f.aura || t < f.auraAt || t < f.stunUntil) continue;
      const A = f.aura;
      f.auraAt += A.every;
      const got = [];
      for (const x of S.foes) {
        if (x === f || x.fly !== f.fly || dist(x.pos, f.pos) > A.r) continue;
        x.shield = Math.max(t < x.shieldUntil ? x.shield : 0, A.shield * S.hpMul); x.shieldMax = Math.max(x.shield, A.shield * S.hpMul);
        x.shieldUntil = t + A.dur;
        got.push(x);
      }
      S.ev.push({ type: 'aura', f, got, r: A.r });
    }
    tickFields(S);
    // 技能
    for (const w of S.wares) {
      const sk = w.sk, on = t < w.onUntil;
      if (!sk.perAttack && !on) w.sp = Math.min(sk.cost, w.sp + dt * (1 + (w.u.spBonus || 0)));
      if (sk.id === 'tianxiang' && w.sp >= sk.cost) {
        w.sp = 0;
        const fire = restoreFire(S,sk.fire + (w.u.fireBonus || 0));
        S.ev.push({ type: 'skill', w, id: sk.id, fire });
      } else if (sk.id === 'ganlu' && !on && w.sp >= sk.cost) {
        if (S.wares.some(x => x.hp < x.maxhp && w.rngSet.has(key(x.cell)))) {
          w.onUntil = t + sk.dur; w.sp = 0; S.ev.push({ type: 'skill', w, id: sk.id, dur: sk.dur });
        }
      } else if (!sk.auto && S.skillPolicy && !on && w.sp >= sk.cost && S.skillPolicy(S, w, t)) {   // 测试用：自动放手动技能
        w.onUntil = t + sk.dur; w.sp = 0; S.ev.push({ type: 'skill', w, id: sk.id, dur: sk.dur });
      }
    }
    // 瓷器出手
    for (const w of S.wares) {
      w.cd -= dt;
      if (w.cd > 0) continue;
      const on = t < w.onUntil, g = w.trait, stoked = t < w.stokedUntil, yb = !!w.yaobian;
      const critChance = (stoked ? STOKE.crit : G.crit.chance) + (yb && g === 'crit' ? 0.12 : 0);
      const critMul = (yb && g === 'crit') ? 1.85 : G.crit.mul;
      if (w.role === 'medic') {
        const hurt = S.wares.filter(x => x.hp < x.maxhp && w.rngSet.has(key(x.cell))).sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp);
        if (!hurt.length) continue;
        const n = on ? w.sk.targets : 1;
        let amt = w.atk, crit = false, fire = 0;
        if (g === 'crit' && S.rng() < critChance) {
          amt *= critMul; crit = true;
          if (yb) fire = restoreFire(S,1);
        }
        const main = hurt.slice(0, n), heals = [], dryList = main.slice();
        let bonusSp = false;
        for (const x of main) { const a = Math.min(amt, x.maxhp - x.hp); x.hp += a; heals.push([x, a]); }
        if (g === 'pierce' && hurt.length > n) {
          const mul = stoked ? STOKE.healPierce : (yb ? 0.75 : C.healGlaze.pierce);
          const x = hurt[n], a = Math.min(amt * mul, x.maxhp - x.hp); x.hp += a; heals.push([x, a]);
          if (yb) dryList.push(x);
        } else if (g === 'splash') {
          const mul = stoked ? (yb ? 0.9 : STOKE.healSplash) : (yb ? 0.65 : C.healGlaze.splash);
          if (yb) for (const x of main) if (x.sk && !x.sk.perAttack && t >= x.onUntil && x.sp < x.sk.cost) {
            x.sp = Math.min(x.sk.cost, x.sp + 1);
            bonusSp = true;
          }
          for (const x of S.wares) {
            if (main.includes(x) || x.hp >= x.maxhp) continue;
            if (main.some(m => Math.max(Math.abs(x.cell[0] - m.cell[0]), Math.abs(x.cell[1] - m.cell[1])) === 1)) {
              const a = Math.min(amt * mul, x.maxhp - x.hp); x.hp += a; heals.push([x, a]);
              if (yb && x.sk && !x.sk.perAttack && t >= x.onUntil) x.sp = Math.min(x.sk.cost, x.sp + 1);
            }
          }
        } else if (g === 'slow') {
          const dur = (stoked ? STOKE.shieldDur : C.healGlaze.shieldDur) + (yb ? 1.5 : 0);
          for (const x of main) {
            x.shieldUntil = Math.max(x.shieldUntil, t + dur);
            if (yb && t + dur >= x.ybShieldUntil) {
              x.ybShieldUntil = t + dur;
              x.ybShieldBy = w.uid;
            }
          }
        }
        const miracle = yb && (crit || g === 'slow' || bonusSp || heals.length > main.length);
        S.ev.push({ type: 'heal', w, heals, crit, trait: g, yaobian: yb, miracle, fire });
        for (const x of dryList) if (t < x.dampUntil) { x.dampUntil = -1; S.ev.push({ type: 'dry', w: x, by: w }); }
        w.cd = w.itv * dampMul(w, t);
        continue;
      }
      const A = w.A, left = f => f.path.L - f.s;
      // 长焰、拉坯（11-30）：技力攒满了，先看大范围里有没有地面寒潮；有，这一下就打大范围里的全部；没有就照平常打，技力留着
      let cand, big = false;
      if (w.bigSet && w.sp >= w.sk.cost) {
        cand = S.foes.filter(f => !f.fly && w.bigSet.has(key(f.cell)));
        big = cand.length > 0;
      }
      if (!big) {
        if (A.groundOnly) cand = S.foes.filter(f => !f.fly && w.rngSet.has(key(f.cell)));   // 灯笼尊、青花大盘：只打地面，不打飞的
        else if (w.place === 'ground') {
          cand = S.foes.filter(f => f.blocker === w);
          if (!cand.length) cand = S.foes.filter(f => !f.fly && w.rngSet.has(key(f.cell)));
        } else cand = S.foes.filter(f => w.rngSet.has(key(f.cell)));
      }
      if (!cand.length) continue;
      let tgt;
      if (A.leakFirst) {            // 照路（灯笼尊）：先打没被挡住的（往窑门走的），再打离窑门近的
        tgt = cand.reduce((a, b) => (((a.blocker ? 1 : 0) - (b.blocker ? 1 : 0)) || (left(a) - left(b))) <= 0 ? a : b);
      } else if (A.support) {
        const ally=f=>Number(!!f.blocker&&f.blocker!==w);
        tgt=cand.reduce((a,b)=>(ally(b)-ally(a)||left(a)-left(b))<=0?a:b);
      } else if (A.prefer) {        // 点射：先打 prefer 里排前面的（飞的、霜铃），再打离窑门近的
        const rank = f => { const i = A.prefer.findIndex(tag => (tag === 'fly' && f.fly) || (tag === 'aura' && f.aura)); return i < 0 ? A.prefer.length : i; };
        tgt = cand.reduce((a, b) => ((rank(a) - rank(b)) || (left(a) - left(b))) <= 0 ? a : b);
      } else if (w.role === 'sniper') tgt = cand.reduce((a, b) => ((a.fly ? 0 : 1) - (b.fly ? 0 : 1) || left(a) - left(b)) <= 0 ? a : b);
      else tgt = cand.reduce((a, b) => (left(a) <= left(b) ? a : b));
      const atk = w.atk * ((w.sk.atkMul && on) ? w.sk.atkMul : 1);
      let hits = 1, smul = 1, ssp = null, stage = 0;
      if (A.stages) {               // 天球瓶三段；满弦攒满了，接下来几下都打三段
        if (w.full > 0) { stage = 3; w.full -= 1; }
        else if (w.sp >= w.sk.cost) { w.sp = 0; w.full = w.sk.stage3 - 1; stage = 3; S.ev.push({ type: 'skill', w, id: w.sk.id }); }
        else { w.sp += 1; stage = w.stage % 3 + 1; }
        w.stage = stage;
        const sg = A.stages[stage - 1]; hits = sg.hits; smul = sg.mul; ssp = sg.splash || null;
      } else if (w.sk.perAttack) {  // 连珠
        if (w.sp >= w.sk.cost) { hits = w.sk.hits; w.sp = 0; S.ev.push({ type: 'skill', w, id: w.sk.id }); } else w.sp += 1;
      }
      if (big) { w.sp = 0; smul = w.sk.bigMul || 1; S.ev.push({ type: 'skill', w, id: w.sk.id, big: true, n: cand.length }); }
      const type = w.dmg === 'arts' ? 'arts' : 'phys';
      const tp = tgt.pos;
      const assisted=A.support&&tgt.blocker&&tgt.blocker!==w;
      const hl = [[tgt, assisted ? smul*A.support : smul, assisted?'support':'main']];
      if(A.branch&&cand.length>1){
        const other=cand.filter(f=>f!==tgt).reduce((a,b)=>left(a)<=left(b)?a:b);
        hl.push([other,smul*A.branch,'branch']);
      }
      const has = f => hl.some(h => h[0] === f);
      if (big || A.all) for (const f of cand) if (f !== tgt) hl.push([f, smul, big ? 'big' : 'sweep']);   // 盘旋：一圈全打；长焰、拉坯：大范围全打
      if (A.allBlocked) for (const f of S.foes) if (f.blocker === w && f !== tgt) hl.push([f, smul, 'aoe']);   // 罐口：挡住的全打
      const spl = A.splash !== undefined ? A.splash : (w.role === 'caster' ? C.casterSplash : 0);
      if (spl > 0) for (const f of S.foes) if (!has(f) && f.fly === tgt.fly && dist(f.pos, tp) <= spl) hl.push([f, smul*(A.splashMul??1), 'aoe']);
      if (ssp) for (const f of S.foes) if (!has(f) && f.fly === tgt.fly && dist(f.pos, tp) <= ssp.radius) hl.push([f, ssp.mul, 'bloom']);   // 三段「绽」
      if (g === 'splash') {
        const radius = (stoked ? STOKE.radius : G.splash.radius) + (yb ? 0.35 : 0);
        const splashMul = yb ? 0.6 : G.splash.mul;
        for (const f of S.foes) if (!has(f) && f.fly === tgt.fly && dist(f.pos, tp) <= radius) hl.push([f, splashMul * smul, 'splash']);
      } else if (g === 'pierce') {
        let vx = tp[0] - w.pos[0], vy = tp[1] - w.pos[1], L = Math.hypot(vx, vy);
        if (L < 0.3) { [vx, vy] = FACES[w.face]; L = 1; }
        const ux = vx / L, uy = vy / L;
        let best = null, next = null;
        const depth = (stoked ? STOKE.pierceDepth : G.pierce.depth) + (yb ? 0.8 : 0);
        const pierceMul = yb ? 0.75 : G.pierce.mul;
        for (const f of S.foes) {
          if (f === tgt || f.fly !== tgt.fly) continue;
          const dx = f.pos[0] - tp[0], dy = f.pos[1] - tp[1], a = dx * ux + dy * uy;
          if (a <= 0 || a > depth || Math.abs(dx * uy - dy * ux) > G.pierce.width || (stoked && has(f))) continue;
          if (!best || a < best[0]) { next = best; best = [a, f]; }
          else if (stoked && (!next || a < next[0])) next = [a, f];
        }
        if (best && !has(best[1])) hl.push([best[1], pierceMul * smul, 'pierce']);
        if (stoked && next) hl.push([next[1], pierceMul * smul, 'pierce']);
      }
      const hitsOut = [];
      let pierced = false;
      for (let k = 0; k < hits; k++) {
        let cm = 1, crit = false;
        if (g === 'crit' && S.rng() < critChance) { cm = critMul; crit = true; }
        for (const [f, m, why] of hl) {
          const shell = !!ed0(f) && !f.cracked;
          let d = dmgTo(atk * m, type, f.def, f.res) * cm;
          if (yb && g === 'slow' && t < f.slowUntil) d *= 1.15;
          if (f.vulnUntil && t < f.vulnUntil) d *= (f.vulnMul || 1.12);
          if (yb && g === 'crit' && crit) d += dmgTo(atk * 0.2 * m, 'arts', 0, f.res);
          if (f.fly && w.u.airBonus) d *= 1 + w.u.airBonus;
          const guarded=coatHit(S,f,w,stoked?'stoke':null);
          if(guarded)d*=COAT.pass;
          const life = Math.max(0,f.hp);
          const absorbed = takeHit(f, d, t);
          if (life > 0) f.lastBy = w.uid; // 同帧后续攻击不能覆盖致命一击
          if (g === 'slow') applySlow(f, stoked ? STOKE.slow : (yb ? 0.58 : G.slow.mul), G.slow.dur + (yb ? 1.2 : 0), t);
          if (A.slow && f === tgt) applySlow(f, A.slow.mul, A.slow.duration, t);
          if (yb && g === 'splash') { f.vulnUntil = Math.max(f.vulnUntil || -1, t + 2.0); f.vulnMul = 1.12; }
          if (why === 'pierce') pierced = true;
          hitsOut.push({ f, guarded, dmg: d - absorbed, effective:Math.min(life,d-absorbed), absorbed, crit, why, shell: shell && type === 'phys', k });
          if (absorbed > 0 && f.shield <= 0) S.ev.push({ type: 'shieldBreak', f });
          crackIfNeeded(S,f,w);
        }
      }
      if (yb && g === 'pierce' && pierced && w.sk && t >= w.onUntil) {
        w.sp = Math.min(w.sk.cost, w.sp + 1);
      }
      let knocked = false, fire = 0;
      const kn = A.knock;           // 拍击：活着、地上、不太重，才震得动
      if (kn && !tgt.fly && !tgt.air && tgt.hp > 0 && (tgt.weight || 0) <= kn.maxWeight && S.rng() < kn.chance) {
        moveTo(tgt, Math.max(0, tgt.s - kn.dist)); tgt.blocker = null; knocked = true;
      }
      if (A.fireOnHit) fire = restoreFire(S,A.fireOnHit);   // 一炉香
      // 一次出手只计一次奇能。铜绿即使只命中一个目标也会附加易伤。
      const miracle = yb && hitsOut.some(h => (h.effective > 0 || h.absorbed > 0) &&
        (g === 'slow' || g === 'splash' || h.crit || h.why === 'pierce'));
      S.ev.push({ type: 'attack', w, tgt, hits: hitsOut, dmgType: type, trait: g, multi: hits, stage, knocked, fire, big, miracle });
      w.cd = w.itv * dampMul(w, t);
    }
    resolveDefeated(S,t);
    // 寒潮行动
    for (const f of S.foes.slice()) {
      if (f.drain && channelDrain(S,f)) continue;
      if (t < f.stunUntil) continue;
      // 成长（笋将）：没被挡住时长节，下雨长得快；被挡住暂停（进度不清零）
      if (f.grow && !f.blocker && f.nodes < f.grow.max) {
        const g = f.grow;
        f.gp += dt / (S.raining ? g.rainEvery : g.every);
        while (f.gp >= 1 && f.nodes < g.max) {
          f.gp -= 1; f.nodes += 1;
          f.maxhp += g.hp * S.hpMul; f.hp += g.hp * S.hpMul; f.atk += g.atk; f.def += g.def;
          S.ev.push({ type: 'grow', f, nodes: f.nodes, max: g.max, maxhp: f.maxhp, atk: f.atk, def: f.def });
        }
      }
      // 空中（泥蛙跳）：挡不住、照常挨打，到点落地；落地那格有地面瓷器、阻挡位没满就再被挡住
      if (f.air) {
        const A = f.air;
        if (t < A.t0 + A.dur) { moveTo(f, A.from + (A.to - A.from) * (t - A.t0) / A.dur); continue; }
        moveTo(f, A.to); f.air = null;
        S.ev.push({ type: 'land', f });
        if (!leakCheck(S, f)) blockCheck(S, f);
        continue;
      }
      if (f.blocker) {
        f.blockT += dt;
        // 泥蛙被挡满 wait 秒就跳（跳过的不再跳，只打挡它的）
        if (f.jump && f.jumps < f.jump.times && f.blockT >= f.jump.wait && startJump(S, f, t)) continue;
        if (f.ranged) { rangedAct(S, f, t, dt); continue; }     // 淋坯被挡住也是站住扔泥，打挡它的（封罐拉得过去就打将军罐）
        let b = f.blocker;
        f.cd -= dt;
        if (f.cd <= 0 && f.atk > 0) {
          const tw = tauntOf(S, f, b, t);
          if (tw) b = tw;
          const dfv = b.def * ((b.sk.defMul && t < b.onUntil) ? b.sk.defMul : 1);
          const hv = hurtWare(S,b,dmgTo(f.atk, 'phys', dfv, b.res));
          f.cd = f.itv;
          S.ev.push({ type: 'foeAttack', f, w: b, dmg: hv, taunt: !!tw });
        }
        continue;
      }
      f.blockT = 0;
      if (f.ranged && rangedAct(S, f, t, dt)) continue;          // 淋坯站住扔泥
      // 霜铃：身边有被挡住的寒潮，停下来陪着
      if (f.aura && f.aura.wait && S.foes.some(x => x !== f && x.blocker && dist(x.pos, f.pos) <= f.aura.r)) { f.waiting = true; continue; }
      f.waiting = false;
      f.stride=(f.stride||0)+dt;
      const pace=f.pulse?f.pace+f.pulse*Math.sin(f.stridePhase+f.stride*1.64):1;
      f.walkSpeed=f.spd*pace * (t < f.slowUntil ? f.slowMul : 1) * (S.raining ? f.rainSpd : 1);
      moveTo(f, f.s + f.walkSpeed*dt);
      if (leakCheck(S, f)) continue;
      blockCheck(S, f);
    }
    // 热地回血、窑变冰裂护佑回血、瓷器碎掉
    for (const w of S.wares.slice()) {
      if (w.hot && w.hp > 0) w.hp = Math.min(w.maxhp, w.hp + C.hotRegen * w.maxhp * dt);
      if (w.ybShieldUntil > t && w.hp > 0 && w.hp < w.maxhp) {
        const before = w.hp;
        w.hp = Math.min(w.maxhp, w.hp + 0.015 * w.maxhp * dt);
        S.ev.push({ type:'shieldRegen', by:w.ybShieldBy, amount:w.hp - before });
      }
      if (w.hp <= 0) {
        removeWare(S, w);
        S.broken.push(w.u.kind);
        const it = S.units[w.uid];
        it.state = 'broken'; it.readyAt = t + redeployOf(S, w.u); it.broken = (it.broken || 0) + 1;
        S.ev.push({ type: 'broken', w, cooldown: it.readyAt - t });
      }
    }
    for (const id in S.units) { const it = S.units[id]; if (it.state === 'broken' && t >= it.readyAt) { it.state = 'ready'; S.ev.push({ type: 'ready', uid: it.u.uid }); } }
    S.dp = Math.min(C.dpMax, S.dp + C.dpRate * dt);
    S.t += dt;
    if (S.fires <= 0 || (S.si >= S.total && !S.foes.length && S.sprouts.every(sp => sp.state === 'out' || sp.state === 'done')) || S.t > 600) {
      S.over = true;
      const lost = C.fires - Math.max(S.fires, 0), win = S.fires > 0 && S.si >= S.total && !S.foes.length;
      S.result = {
        win, firesLeft: Math.max(S.fires, 0), firesMax: C.fires, stars: !win ? 0 : lost <= C.star3 ? 3 : lost <= C.star2 ? 2 : 1,
        killed: S.killed.length, leaked: S.leaked.length, timeSec: Math.round(S.t),
        ...(S.trial ? {trial:{...S.trial}} : {})
      };
      S.ev.push({ type: 'end', result: S.result });
    }
  }

  // 普攻与大招共用击杀归属和碎冰团分裂逻辑。
  function resolveDefeated(S,t) {
    for (const f of S.foes.filter(f => f.hp <= 0)) {
      if (f.channel) settleDrain(S,f,true);
      S.foes.splice(S.foes.indexOf(f), 1);
      S.killed.push(f.kind);
      const ku = f.lastBy && S.units[f.lastBy];
      if (ku) ku.kills = (ku.kills || 0) + 1;
      S.ev.push({ type: 'die', f, by: f.lastBy || null });
      if (f.split) {
        const kids = [];
        for (let i = 0; i < f.split.n; i++) {
          const c = newFoe(S, f.split.into, f.exit, f.path, Math.max(0, f.s - i * f.split.spread), t);
          kids.push(c);
          S.ev.push({ type: 'spawn', f: c, from: f });
        }
        S.ev.push({ type: 'split', f, kids });
      }
    }
  }
  window.BXY = window.BXY || {};
  BXY.BattleSim = { create, step, canDeploy, deploy, deployCells, retreat, retreatDelay, skill, rangeCells, costOf, FACES, DEF, cfg, jumpLanding,
    VOLLEY, previewVolley, volley, COAT, primed, STOKE, canStoke, stoke, stokeText, ultimate, previewUlt, ultCells, sealFire, drainLeft };
})();
