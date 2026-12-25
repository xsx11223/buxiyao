// 峻考复用原地形。每局按关卡生成新配置，战前、战斗、复盘使用同一规则。
(function () {
  'use strict';
  const rules = {
    '1-1': {
      name: '重釉封门', desc: '末波游霜披三色重釉甲。', hint: '三釉交击，或以添柴破甲。',
      apply(l) { l.coat.thick = 3; l.fires = 4; l.deployMax = 4; }
    },
    '1-2': {
      name: '暮鸦成阵', desc: '飞灰鸦加速，每队增至四只。', hint: '让两座高台的射程交叠。',
      apply(l) {
        l.enemies.feihuiya.speed = .80;
        for (const w of l.waves) if (w.enemy === 'feihuiya') { w.count = 4; w.gap = 1.5; }
      }
    },
    '1-3': {
      name: '孤窑守雪', desc: '同时在场的瓷器限五件。', hint: '术师兼顾两路，保留轮换之机。',
      apply(l) { l.deployMax = 5; }
    },
    '2-1': {
      name: '连跃过堤', desc: '泥蛙可连续跃过两道防线。', hint: '延长沿途火力，放缓泥蛙脚步。',
      apply(l) { l.enemies.niwa.jump.times = 2; }
    },
    '2-2': {
      name: '泥雨连绵', desc: '淋坯攻势加快，受潮持续更久。', hint: '净瓶为前线解潮，尽早击破淋坯。',
      apply(l) {
        const e = l.enemies.linpi;
        e.interval = Math.round(e.interval * 7.5) / 10;
        e.damp.duration += 3;
      }
    },
    '2-3': {
      name: '春笋再生', desc: '第四波与第六波各有一轮冒笋。', hint: '预警时派重装占住笋点，压制后撤回，下一轮再部署。',
      apply(l) {
        const s = l.sprouts[0];
        l.sprouts = [{...s, id:'first', wave:4, t:91}, {...s, id:'second', wave:6, t:155}];
      }
    },
    '2-4': {
      name: '三夺薪火', desc: '石魔将发动三次夺火。', hint: '留足薪火，将大招分配给后两次夺火。',
      apply(l) {
        const boss = l.enemies.shimo;
        boss.drain.triggers = [.82,.54,.26];
        boss.drain.targets = [3400,4100,4800];
        boss.hp = 29200;
      }
    }
  };
  const rule = id => Object.hasOwn(rules, id) ? rules[id] : null;
  function level(id, mode) {
    const base = BXY.LevelData?.[id], r = rule(id);
    if (mode !== 'ordeal' || !base || !r) return base;
    const l = JSON.parse(JSON.stringify(base));
    r.apply(l);
    l.ordeal = {name:r.name, desc:r.desc, hint:r.hint};
    return l;
  }
  function unlocked(d,id) {
    return !!(rule(id) && d?.levels?.[id]?.cleared && d.levels[id].stars === 3);
  }
  BXY.Ordeal = { rule, level, unlocked };
})();
