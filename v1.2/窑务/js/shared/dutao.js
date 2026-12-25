// 督陶官（本地数据驱动评鉴引擎：纯离线、零外部密钥，基于真实窑位/编队/战斗/复盘采样数据）
(function () {
  'use strict';
  window.BXY = window.BXY || {};

  const P = () => window.BXY && BXY.Porcelain;
  const F = () => window.BXY && BXY.Firing;
  const FM = () => window.BXY && BXY.Formation;
  const LD = () => window.BXY && BXY.LevelData;

  const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
  const num = n => Math.round(n || 0).toLocaleString('zh-CN');
  const fmtTick = tick => Math.floor(tick / 1200) + ':' + String(Math.floor(tick / 20) % 60).padStart(2, '0');
  const where = ([x, y]) => String.fromCharCode(65 + x) + (y + 1);
  const DIRS = { N: '北', S: '南', W: '西', E: '东' };

  const REC_LEVEL = { '1-1': 1, '1-2': 1, '1-3': 1.5, '2-1': 1.5, '2-2': 2, '2-3': 2, '2-4': 2 };

  // 1. 验窑评鉴
  function assessKiln(save, results, batch, qte = {}) {
    const list = results || [], main = list.find(p => p.id === batch?.focus);
    const yaobian = list.filter(p => p.grade === 'yaobian').length;
    const jingpin = list.filter(p => p.grade === 'jingpin').length;
    const trio = new Set(batch?.pieces?.map(x=>x.glaze)).size>=3;
    const grade = qte.route ? (qte.route.ember&&trio?'甲':'乙') : {perfect:'甲', good:'乙', normal:'丙', fast:'丙'}[qte.tier] || '丙';
    const comment = {perfect:'窑位合宜，银红止火，主烧至少是精品', good:!trio?'下窑试试三色同窑':qte.route?.ember?'三色同窑，火印已亮':'下回试试让火路经过火印',
      normal:'火候略过，幸好都成了器', fast:'新瓷入库，三色同窑可提高主烧窑变率'};
    const headline = main?.grade === 'yaobian' ? (qte.spirit ? '灵火入窑，' : '火里生奇，') +
      P().KINDS[main.kind].name+'烧出了'+P().yaobianTrait({...main,role:P().KINDS[main.kind].role}).name+'！' :
      (comment[qte.tier] || '新瓷已出窑')+'。';
    return { grade, headline, yaobian, jingpin, lines:[headline], matched:jingpin+yaobian, best:list.length, nextTip:'' };
  }

  // 2. 点将评鉴：结合关卡威胁模型、费率曲线、平均品阶、釉色多样性与窑变配置
  function assessFormation(save, levelId, teamIds, defense) {
    const Porc = P(), Form = FM();
    const list = (teamIds || []).map(id => (save?.porcelains || []).find(p => p.id === id && p.level > 0)).filter(Boolean);
    if (!list.length) {
      return { grade: '丙', score: 0, headline: '尚未点将入阵', notes: ['请先从右侧拣选烧成瓷器入队。'], action: '可点「一键编队」快速成阵。' };
    }
    const needs = Form?.levelNeeds ? Form.levelNeeds(levelId) : { fly: false, highDef: false, rangedOrElite: false, damp: false, jump: false, ground: 1, tightFire: true };
    const placeOf = k => (window.BXY?.UI?.placeOf ? BXY.UI.placeOf(k) : (Porc?.KINDS?.[k]?.place || Porc?.ROLES?.[Porc?.KINDS?.[k]?.role]?.place || 'ground'));

    let totalCost = 0, lvSum = 0, ground = 0, casters = 0, medics = 0, guards = 0, vanguards = 0, yaobian = 0;
    let opener, sniper;
    defense ??= Form?.airReport?.(list, save.porcelains, needs);
    const glazes = new Set();
    for (const p of list) {
      const s = Porc.stats(p);
      totalCost += s.cost;
      lvSum += p.level;
      if (placeOf(p.kind) === 'ground') {
        ground++;
        if (!opener || s.cost < opener.cost) opener = { name: Porc.KINDS[p.kind].name, cost: s.cost };
      }
      const role = Porc.KINDS[p.kind].role;
      if (!sniper && Form?.capability?.(p.kind).priority) sniper = Porc.KINDS[p.kind].name;
      if (role === 'caster') casters++;
      if (role === 'medic') medics++;
      if (role === 'guard') guards++;
      if (role === 'vanguard') vanguards++;
      if (p.grade === 'yaobian') yaobian++;
      if (p.glaze) glazes.add(p.glaze);
    }
    const avgCost = +(totalCost / list.length).toFixed(1);
    const avgLv = +(lvSum / list.length).toFixed(1);
    const recLv = REC_LEVEL[levelId] || 1;

    let score = 100;
    const issues = [];
    const strengths = [];

    if (ground === 0) { score -= 35; issues.push('全高台无地面阻挡，敌人将直穿窑门'); }
    if (opener && opener.cost > needs.fire0) { score -= 12; issues.push(`开局还差 ${opener.cost - needs.fire0} 薪火才能放${opener.name}`); }
    if (defense?.warning) { score -= defense.priority ? 14 : 24; issues.push(defense.warning); }
    if (needs.highDef && casters === 0) { score -= 16; issues.push('缺术师法伤破高甲壳'); }
    if (needs.rangedOrElite && medics === 0) { score -= 18; issues.push(needs.damp ? '缺医疗净瓶冲净受潮与续航' : '缺医疗稳住前排抗压'); }
    if (needs.jump && ground < needs.ground) { score -= 14; issues.push(`地面仅 ${ground} 件，难兼顾泥蛙二道防线或踩笋`); }
    if (levelId === '2-4' && (!guards || !medics)) { score -= 18; issues.push('2-4 石魔需重装承伤配医疗稳线'); }
    if (avgLv + 0.15 < recLv) { score -= 16; issues.push(`全队均级 ${avgLv} 级，低于本关推荐 ${recLv} 级`); }
    if (list.length < 4 && levelId !== '1-1') { score -= 15; issues.push(`仅携 ${list.length} 件上阵，容错偏窄`); }

    if (yaobian > 0) { score = Math.min(100, score + 6); strengths.push(`携 ${yaobian} 件窑变器入阵`); }
    if (glazes.size >= 3) strengths.push(`${glazes.size} 釉齐备`);
    if (avgLv >= recLv) strengths.push(`均级 ${avgLv} 级达标`);
    if (vanguards && medics && guards) strengths.push('攻守续航均衡');

    score = Math.max(0, Math.min(100, score));
    let grade = score >= 88 ? '甲' : score >= 68 ? '乙' : '丙';
    if (grade === '甲' && (avgLv + 0.15 < recLv || defense?.warning)) grade = '乙';
    const headline = grade === '甲' ? '阵型严整，可赴此役' : grade === '乙' ? '大体可用，宜补一处短板' : '防线有缺，慎勿轻进';
    const notes = [];
    notes.push(`均费 ${avgCost} · 均级 ${avgLv}/${recLv} · ${glazes.size} 种釉色${yaobian ? ` · 窑变 ${yaobian} 件` : ''}`);
    if (issues.length) notes.push(issues[0]);
    else if (strengths.length) notes.push(strengths.slice(0, 2).join('，') + '。');

    // 防空缺口已在编队警示栏显示，点将栏补充具体开局安排。
    const plan = issues.find(issue => issue !== defense?.warning);
    const action = plan || (needs.fly && sniper && opener
      ? `先放${opener.name}挡路，再让${sniper}守${levelId.startsWith('1-') ? '码头飞线' : '柳堤飞线'}。`
      : '先稳住地面，再让高台火力覆盖路口。');

    return { grade, score, headline, avgCost, avgLv, recLv, yaobian, glazes: glazes.size, notes, action };
  }

  // 3. 战后复盘评鉴：结合复盘采样数据 + 可选模拟器反事实推演（换一手试试）
  function assessBattle(run, save, altAnalysis) {
    const Porc = P(), LData = LD();
    const res = run?.result || {};
    const rows = Object.values(run?.rows || {});
    const used = rows.filter(r => r.deploy > 0);
    const totalDmg = used.reduce((s, r) => s + (r.damage || 0), 0);
    const totalHeal = used.reduce((s, r) => s + (r.heal || 0), 0);
    const totalCleans = used.reduce((s, r) => s + (r.cleans || 0), 0);
    const totalStoke = used.reduce((s, r) => s + (r.stoke || 0), 0);
    const totalUlt = used.reduce((s, r) => s + (r.ultimate || 0), 0);
    const totalBroken = used.reduce((s, r) => s + (r.broken || 0), 0);
    const unitOf = uid => (run.team || []).find(u => u.uid === uid);
    const kName = u => (u && Porc?.KINDS?.[u.kind]?.name) || u?.name || '瓷器';

    const byDmg = used.slice().sort((a, b) => (b.damage || 0) - (a.damage || 0));
    const top = byDmg[0];
    const topUnit = top ? unitOf(top.uid) : null;
    const topShare = top ? pct(top.damage, totalDmg) : 0;

    // 统计 Boss 与关键事件
    const evs = run?.events || [];
    const drainStarts = evs.filter(e => e.op === 'drainStart').length;
    const drainBreaks = evs.filter(e => e.op === 'drainBreak').length;
    const drainLosts = evs.filter(e => e.op === 'drainLost').length;
    const seals = evs.filter(e => e.op === 'sealFire').length;
    const firstLoss = evs.find(e => e.loss > 0);

    // 统计窑变器实战表现
    const ybUsed = used.filter(r => { const u = unitOf(r.uid); return u && (u.yaobian || u.grade === 'yaobian'); });
    const ybDmg = ybUsed.reduce((s, r) => s + (r.damage || 0), 0);
    const ybHeal = ybUsed.reduce((s, r) => s + (r.heal || 0), 0);

    // 计算总评品级
    let grade = '乙';
    if (!res.win) grade = '丙';
    else if (res.stars >= 3 && totalBroken === 0 && (run.capped || 0) < 18) grade = '甲上';
    else if (res.stars >= 3) grade = '甲';
    else if (res.stars === 2) grade = '乙';
    else grade = '丙';

    const title = grade === '甲上' ? '固若金汤，窑火无损'
      : grade === '甲' ? '守窑有法，三星完胜'
      : grade === '乙' ? '虽守窑门，尚可更进'
      : res.win ? '险守残火，亟待整饬' : '窑火未保，当查失机';

    const points = [];

    // 维度 1：核心输出与结构诊断
    if (top && totalDmg > 0) {
      const balanceNote = topShare >= 55
        ? '输出高度集中，若其受潮或遇高甲易现缺口'
        : topShare <= 35 && used.length >= 4 ? '多点协同均衡，防线容错良好' : '主副火力衔接得当';
      points.push(`主力输出：${kName(topUnit)} 造成 ${num(top.damage)} 伤（占全队 ${topShare}%），${balanceNote}。`);
    } else {
      points.push('本局尚未形成有效输出，开局宜尽早布下先锋与高台主力。');
    }

    // 维度 2：防线承压 / 治疗 / Boss 机制
    if (run.levelId === '2-4' && drainStarts > 0) {
      points.push(`石魔夺火 ${drainStarts} 次：打断 ${drainBreaks} 次、封火 ${seals} 次、被夺火 ${drainLosts} 次${totalBroken ? `，另碎器 ${totalBroken} 件` : '，前排未碎'}。`);
    } else if (firstLoss) {
      const foeName = LData?.[run.levelId]?.enemies?.[firstLoss.kind]?.name || '来敌';
      points.push(`首失火种在 ${fmtTick(firstLoss.tick)}（${foeName} −${firstLoss.loss} 火）；全队治疗 ${num(totalHeal)}${totalCleans ? `、解潮 ${totalCleans} 次` : ''}、碎器 ${totalBroken} 件。`);
    } else {
      points.push(`全程无漏火：累计治疗 ${num(totalHeal)}${totalCleans ? `、解潮 ${totalCleans} 次` : ''}，碎器 ${totalBroken} 件。`);
    }

    // 维度 3：薪火效率 / 主动技 / 窑变贡献
    if (ybUsed.length > 0) {
      const y0 = unitOf(ybUsed[0].uid);
      const yt = Porc?.yaobianTrait ? Porc.yaobianTrait(y0) : null;
      const ybNote = ybHeal > ybDmg ? `提供 ${num(ybHeal)} 治疗` : `贡献 ${num(ybDmg)} 伤（占 ${pct(ybDmg, totalDmg)}%）`;
      points.push(`窑变显威：${ybUsed.length} 件窑变器入战（${kName(y0)}「${yt ? yt.name : '窑变'}」），${ybNote}；添柴 ${totalStoke} 次、大招 ${totalUlt} 次。`);
    } else {
      const econ = (run.capped || 0) >= 8
        ? `薪火满溢 ${run.capped} 秒（添柴 ${totalStoke} 次、大招 ${totalUlt} 次），多余薪火可投入添柴强化`
        : `薪火运转紧凑（满溢仅 ${run.capped || 0} 秒），添柴 ${totalStoke} 次、大招 ${totalUlt} 次`;
      points.push(`火候调度：${econ}。`);
    }

    // 维度 4：若「换一手试试」模拟器已完成推演，直接引用实证结论
    let advice = '';
    if (altAnalysis && altAnalysis.status === 'done' && altAnalysis.change) {
      const { before, after } = altAnalysis.change;
      const u = unitOf(before.uid);
      const bRes = altAnalysis.baseline?.result || res;
      const aRes = altAnalysis.best?.result || {};
      const deltaText = !bRes.win && aRes.win ? `可反败为胜（剩 ${aRes.firesLeft} 火）`
        : aRes.firesLeft > bRes.firesLeft ? `火种由 ${bRes.firesLeft} 提至 ${aRes.firesLeft}`
        : bRes.leaked > aRes.leaked ? `漏敌由 ${bRes.leaked} 降至 ${aRes.leaked}`
        : (altAnalysis.baseline?.broken || 0) > (altAnalysis.best?.broken || 0) ? `碎器减少 ${(altAnalysis.baseline.broken - altAnalysis.best.broken)} 件`
        : `用时缩至 ${aRes.timeSec} 秒`;
      advice = `复盘实证：${fmtTick(before.tick)} 将 ${kName(u)} 从 ${where(before.cell)} 改至 ${where(after.cell)} 朝${DIRS[after.face]}，${deltaText}。`;
    } else if (drainLosts > 0) {
      advice = '石魔夺火切忌空放薪火：请预留 25 薪火点「封火」，并让高台火力同步集火打断。';
    } else if (firstLoss) {
      const foe = LData?.[run.levelId]?.enemies?.[firstLoss.kind];
      advice = foe?.fly ? '失火源自空路，下局优先在飞线旁落高台狙击。'
        : foe?.jump ? '泥蛙可越头排，建议在阻挡位后一格预留二道地面拦截。'
        : '建议在首失火种前 15 秒补齐阻挡或提前开「添柴」压缩敌群。';
    } else if ((run.capped || 0) >= 10 && totalStoke === 0) {
      advice = '全队薪火充裕却未用「添柴」，下次对高台主炮或净瓶添柴可大幅缩短收官时间。';
    } else if (totalBroken > 0) {
      advice = '前排承压略重，可将净瓶朝向覆盖主坦，或升阶提防以求零碎完胜。';
    } else {
      advice = altAnalysis?.status === 'done'
        ? `经 ${altAnalysis.valid} 种变阵推演，本局站位已属最优梯队，可安心备战下一程。`
        : '点左侧事件或右侧瓷器可细察射程，也可待「换一手试试」推演有无更优落子。';
    }

    const summary = `战果：${res.win ? '守住' : '失守'} · 火种 ${res.firesLeft ?? 0} · 击退 ${res.killed ?? 0} · 耗时 ${res.timeSec ?? 0} 秒`;
    return { grade, title, summary, points, advice };
  }

  // 4. 终章总评：用于春章终结仪式（2-4 通关后完整数据总结）
  function assessCampaign(save, lastRun) {
    const levels = save?.levels || {};
    const ids = ['1-1', '1-2', '1-3', '2-1', '2-2', '2-3', '2-4'];
    const cleared = ids.filter(id => levels[id]?.cleared).length;
    const stars = ids.reduce((s, id) => s + (levels[id]?.stars || 0), 0);
    const maxStars = ids.length * 3;
    const fired = (save?.porcelains || []).filter(p => p.level > 0);
    const yaobian = fired.filter(p => p.grade === 'yaobian').length;
    const jingpin = fired.filter(p => p.grade === 'jingpin').length;
    const lv3 = fired.filter(p => p.level >= 3).length;
    const notes = (save?.kiln?.notes || []).length;
    const totalNotes = F()?.LINES.flat().length ?? 0;
    const kilns = save?.kiln?.fired ?? 0;

    let rank = '乙等把桩';
    let epithet = '守火传薪，初成大器';
    if (stars >= maxStars && yaobian > 0) { rank = '御窑甲上'; epithet = '窑火不熄，天工大成'; }
    else if (stars >= 18) { rank = '甲等把桩'; epithet = '冬春双渡，寸火未寒'; }
    else if (cleared >= 7) { rank = '甲下把桩'; epithet = '历冬经春，终镇石魔'; }

    const commentary = [];
    commentary.push(`冬章陶阳里至春章中秀渡 ${cleared} / ${ids.length} 关告捷，共夺 ${stars} / ${maxStars} 颗守窑星火。`);
    commentary.push(`历 ${kilns} 窑炉火，成器 ${fired.length} 件（精品 ${jingpin} 件、窑变 ${yaobian} 件、三阶绝艺 ${lv3} 件），收《窑工手记》${notes} / ${totalNotes} 则。`);
    if (lastRun?.events) {
      const brk = lastRun.events.filter(e => e.op === 'drainBreak').length;
      const seal = lastRun.events.filter(e => e.op === 'sealFire').length;
      commentary.push(`中秀渡决战熄火石魔，封火 ${seal} 次、击破夺火 ${brk} 次，以 ${lastRun.result?.firesLeft ?? 0} 颗火种力保龙窑不灭。`);
    }

    return {
      rank, epithet,
      metrics: { cleared, totalLevels: ids.length, stars, maxStars, kilns, fired: fired.length, jingpin, yaobian, lv3, notes, totalNotes },
      commentary
    };
  }

  BXY.Dutao = { assessKiln, assessFormation, assessBattle, assessCampaign };
})();
