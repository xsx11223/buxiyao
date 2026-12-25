/*
 * 《不熄窑》第二章 · 春 · 中秀渡（2-1 惊蛰 / 2-2 谷雨 / 2-3 破土）春潮、波次、春雨与冒笋点数据
 *
 * 加载：普通 <script>，挂到 window.BXY.LevelData['2-1' | '2-2' | '2-3']。
 * 2-1：春章入门（封闭竹林口，双路泥蛙 + 柳堤絮蛾，4 波 30 只，无淋坯、无笋将、无春雨、无冒笋点）；
 * 2-2：三路全开 + 淋坯受潮首次登场 + 2 阵春雨（5 波 38 只，无笋将、无冒笋点）；
 * 2-3：春章终考，六波 43 只（含冒笋点、春雨、笋将、淋坯、泥蛙、絮蛾）。
 */
(function () {
  'use strict';
  var BXY = (window.BXY = window.BXY || {});
  BXY.LevelData = BXY.LevelData || {};

  // ---------------------------------------------------------------- 2-1 惊蛰（双路 + 泥蛙跳越 + 絮蛾）
  BXY.LevelData['2-1'] = {
    id: '2-1',
    coat: { from: 3, types: ['niwa'] },
    atmosphere: 'spring_morning',
    foeLabel: '春潮',
    map: 'art/layout/map_l2.json#2-1',
    exits: {
      pifang: { name: '坯房巷', spawn: '坯房巷', route: '坯房巷' },
      dukou: { name: '渡口', spawn: '渡口', route: '渡口' },
      liudi: { name: '柳堤', fly: '柳堤' }
    },

    fire0: 10, fireRate: 1.0, fireMax: 99, deployMax: 8, fires: 10,
    stars: { 3: 0, 2: 3 },

    enemies: {
      niwa: {
        name: '泥蛙', kind: 'normal', fly: false,
        hp: 2030, atk: 310, def: 60, res: 0,
        speed: 0.55, interval: 1.5,
        block: 1, weight: 0, fireCost: 1,
        attack: 'blocker-only',
        jump: { wait: 1.0, air: 0.5, times: 1 }
      },
      xu_e: {
        name: '絮蛾', kind: 'normal', fly: true,
        hp: 390, atk: 0, def: 0, res: 0,
        speed: 0.8, interval: 0,
        block: 0, weight: null,
        fireCost: 0, fireShare: 3,
        rainSpeedMul: 0.5,
        attack: 'none'
      }
    },

    // 4 波共 32 只：专心练泥蛙跳越两层拦防 + 絮蛾清群
    waves: [
      { wave: 1, t: 5, exit: 'dukou', enemy: 'niwa', count: 3, gap: 2.2 },
      { wave: 2, t: 28, exit: 'pifang', enemy: 'niwa', count: 3, gap: 1.8 },
      { wave: 2, t: 32, exit: 'dukou', enemy: 'niwa', count: 3, gap: 1.8 },
      { wave: 3, t: 56, exit: 'liudi', enemy: 'xu_e', count: 5, gap: 0.52 },
      { wave: 3, t: 60, exit: 'dukou', enemy: 'niwa', count: 4, gap: 1.3 },
      { wave: 4, t: 88, exit: 'pifang', enemy: 'niwa', count: 4, gap: 1.1 },
      { wave: 4, t: 90, exit: 'dukou', enemy: 'niwa', count: 3, gap: 1.2 },
      { wave: 4, t: 94, exit: 'liudi', enemy: 'xu_e', count: 5, gap: 0.52 }
    ]
  };

  // ---------------------------------------------------------------- 2-2 谷雨（三路 + 淋坯受潮 + 春雨）
  BXY.LevelData['2-2'] = {
    id: '2-2',
    coat: { from: 2, types: ['linpi'] },
    atmosphere: 'spring_drizzle',
    foeLabel: '春潮',
    map: 'art/layout/map_l2.json#2-2',
    exits: {
      pifang: { name: '坯房巷', spawn: '坯房巷', route: '坯房巷' },
      dukou: { name: '渡口', spawn: '渡口', route: '渡口' },
      zhulin: { name: '竹林口', spawn: '竹林口', route: '竹林口' },
      liudi: { name: '柳堤', fly: '柳堤' }
    },

    fire0: 10, fireRate: 1.0, fireMax: 99, deployMax: 8, fires: 10,
    stars: { 3: 0, 2: 3 },

    enemies: {
      niwa: {
        name: '泥蛙', kind: 'normal', fly: false,
        hp: 1690, atk: 350, def: 85, res: 0,
        speed: 0.55, interval: 1.5,
        block: 1, weight: 0, fireCost: 1,
        attack: 'blocker-only',
        jump: { wait: 1.0, air: 0.5, times: 1 }
      },
      xu_e: {
        name: '絮蛾', kind: 'normal', fly: true,
        hp: 300, atk: 0, def: 0, res: 0,
        speed: 0.8, interval: 0,
        block: 0, weight: null,
        fireCost: 0, fireShare: 3,
        rainSpeedMul: 0.5,
        attack: 'none'
      },
      linpi: {
        name: '淋坯', kind: 'normal', fly: false,
        hp: 2060, atk: 275, def: 110, res: 30,
        speed: 0.4, interval: 2.5,
        block: 1, weight: 1, fireCost: 1,
        attack: 'ranged',
        ranged: { range: 2.5, windup: 0.6, damage: 'magic' },
        damp: { duration: 4.0, intervalMul: 1.3 }
      }
    },

    // 5 波共 40 只：坯房巷先出淋坯，后两波转到竹林口，考查净瓶跨路治疗和冲净。
    waves: [
      { wave: 1, t: 5, exit: 'dukou', enemy: 'niwa', count: 3, gap: 2.0 },
      { wave: 2, t: 28, exit: 'pifang', enemy: 'niwa', count: 2, gap: 1.8 },
      { wave: 2, t: 33, exit: 'pifang', enemy: 'linpi', count: 2, gap: 4.0 },
      { wave: 3, t: 60, exit: 'liudi', enemy: 'xu_e', count: 5, gap: 0.52 },
      { wave: 3, t: 64, exit: 'dukou', enemy: 'niwa', count: 2, gap: 1.8 },
      { wave: 3, t: 72, exit: 'zhulin', enemy: 'niwa', count: 3, gap: 2.0 },
      { wave: 4, t: 96, exit: 'zhulin', enemy: 'linpi', count: 1, gap: 0.0 },
      { wave: 4, t: 98, exit: 'zhulin', enemy: 'niwa', count: 3, gap: 1.8 },
      { wave: 4, t: 102, exit: 'dukou', enemy: 'niwa', count: 3, gap: 1.6 },
      { wave: 5, t: 124, exit: 'pifang', enemy: 'niwa', count: 3, gap: 1.6 },
      { wave: 5, t: 126, exit: 'dukou', enemy: 'niwa', count: 3, gap: 1.5 },
      { wave: 5, t: 126, exit: 'zhulin', enemy: 'niwa', count: 2, gap: 1.8 },
      { wave: 5, t: 128, exit: 'liudi', enemy: 'xu_e', count: 5, gap: 0.52 },
      { wave: 5, t: 132, exit: 'zhulin', enemy: 'linpi', count: 1, gap: 0.0 }
    ],

    rain: [
      { t: 60, dur: 10, warn: 3 },
      { t: 128, dur: 10, warn: 3 }
    ]
  };

  // ---------------------------------------------------------------- 2-3 破土（春章终考 · 完整承接原 1-2）
  BXY.LevelData['2-3'] = {
    id: '2-3',
    coat: { from: 3, types: ['linpi'] },
    atmosphere: 'spring_storm',
    foeLabel: '春潮',
    map: 'art/layout/map_l2.json#甲',
    exits: {
      pifang: { name: '坯房巷', spawn: '坯房巷', route: '坯房巷' },
      dukou: { name: '渡口', spawn: '渡口', route: '渡口' },
      zhulin: { name: '竹林口', spawn: '竹林口', route: '竹林口' },
      liudi: { name: '柳堤', fly: '柳堤' }
    },

    fire0: 10, fireRate: 1.0, fireMax: 99, deployMax: 8, fires: 10,
    stars: { 3: 0, 2: 3 },

    enemies: {
      niwa: {
        name: '泥蛙', kind: 'normal', fly: false,
        hp: 1440, atk: 385, def: 85, res: 0,
        speed: 0.55, interval: 1.5,
        block: 1, weight: 0, fireCost: 1,
        attack: 'blocker-only',
        jump: { wait: 1.0, air: 0.5, times: 1 }
      },
      xu_e: {
        name: '絮蛾', kind: 'normal', fly: true,
        hp: 260, atk: 0, def: 0, res: 0,
        speed: 0.66, interval: 0,
        block: 0, weight: null,
        fireCost: 0, fireShare: 3,
        rainSpeedMul: 0.5,
        attack: 'none'
      },
      linpi: {
        name: '淋坯', kind: 'normal', fly: false,
        hp: 1890, atk: 245, def: 130, res: 30,
        speed: 0.4, interval: 2.5,
        block: 1, weight: 1, fireCost: 1,
        attack: 'ranged',
        ranged: { range: 2.5, windup: 0.6, damage: 'magic' },
        damp: { duration: 4.0, intervalMul: 1.3 }
      },
      sunjiang: {
        name: '笋将', kind: 'elite', fly: false,
        hp: 4850, atk: 535, def: 175, res: 35,
        speed: 0.35, interval: 2.2,
        block: 2, weight: 3, fireCost: 2,
        attack: 'blocker-only',
        grow: { every: 12.0, rainEvery: 6.0, max: 2, hp: 1040, atk: 60, def: 30 }
      }
    },

    waves: [
      { wave: 1, t: 5, exit: 'dukou', enemy: 'niwa', count: 3, gap: 2.0 },
      { wave: 2, t: 30, exit: 'pifang', enemy: 'niwa', count: 2, gap: 1.5 },
      { wave: 2, t: 34, exit: 'pifang', enemy: 'linpi', count: 1, gap: 0.0 },
      { wave: 3, t: 58, exit: 'liudi', enemy: 'xu_e', count: 5, gap: 0.52 },
      { wave: 3, t: 60, exit: 'dukou', enemy: 'niwa', count: 3, gap: 1.5 },
      { wave: 4, t: 85, exit: 'zhulin', enemy: 'sunjiang', count: 1, gap: 0.0 },
      { wave: 4, t: 88, exit: 'zhulin', enemy: 'niwa', count: 2, gap: 1.5 },
      { wave: 5, t: 115, exit: 'pifang', enemy: 'linpi', count: 2, gap: 4.0 },
      { wave: 5, t: 115, exit: 'dukou', enemy: 'niwa', count: 3, gap: 1.0 },
      { wave: 5, t: 125, exit: 'liudi', enemy: 'xu_e', count: 5, gap: 0.52 },
      { wave: 6, t: 150, exit: 'pifang', enemy: 'niwa', count: 3, gap: 1.5 },
      { wave: 6, t: 150, exit: 'dukou', enemy: 'niwa', count: 3, gap: 1.5 },
      { wave: 6, t: 150, exit: 'zhulin', enemy: 'sunjiang', count: 1, gap: 0.0 },
      { wave: 6, t: 153, exit: 'zhulin', enemy: 'niwa', count: 2, gap: 1.5 },
      { wave: 6, t: 156, exit: 'pifang', enemy: 'linpi', count: 1, gap: 0.0 },
      { wave: 6, t: 160, exit: 'liudi', enemy: 'xu_e', count: 5, gap: 0.52 }
    ],

    sprouts: [
      { id: 'sprout0', key: 0, cell: [3, 4], t: 126, warn: 6, hold: 10, enemy: 'sunjiang', wave: 5 }
    ],

    rain: [
      { t: 95, dur: 10, warn: 3 },
      { t: 160, dur: 10, warn: 3 }
    ]
  };
  // 春章末关。前半让玩家部署两侧防线，后半留薪火应对两次夺火。
  const spring = BXY.LevelData['2-3'];
  BXY.LevelData['2-4'] = {
    id:'2-4', atmosphere:'spring_storm', foeLabel:'春潮', map:spring.map,
    exits:spring.exits, fire0:12, fireRate:1.02, fireMax:99, deployMax:8, fires:10, stars:spring.stars,
    enemies:{
      ...spring.enemies,
      shimo:{
        name:'熄火石魔', kind:'boss', fly:false, hp:24500, atk:620, def:215, res:10,
        speed:.28, interval:2.05, block:2, weight:5, fireCost:10, attack:'blocker-only',
        drain:{ triggers:[.78,.36], targets:[3400,4400], duration:6, loss:2, cost:25, aid:1900, stagger:2.5, fracture:95, pulseDmg:320, pulseRadius:2.8 }
      }
    },
    waves:[
      {wave:1,t:5,exit:'dukou',enemy:'niwa',count:3,gap:2.2},
      {wave:1,t:15,exit:'pifang',enemy:'linpi',count:1,gap:0},
      {wave:2,t:28,exit:'liudi',enemy:'xu_e',count:6,gap:.55},
      {wave:2,t:30,exit:'pifang',enemy:'niwa',count:4,gap:1.6},
      {wave:3,t:48,exit:'zhulin',enemy:'niwa',count:3,gap:2.2},
      {wave:3,t:52,exit:'dukou',enemy:'linpi',count:2,gap:3.6},
      {wave:3,t:60,exit:'liudi',enemy:'xu_e',count:5,gap:.55},
      {wave:4,t:77,exit:'zhulin',enemy:'sunjiang',count:1,gap:0},
      {wave:4,t:79,exit:'pifang',enemy:'niwa',count:4,gap:1.4},
      {wave:4,t:85,exit:'dukou',enemy:'linpi',count:2,gap:3.2},
      {wave:5,t:104,exit:'pifang',enemy:'shimo',count:1,gap:0},
      {wave:5,t:109,exit:'liudi',enemy:'xu_e',count:6,gap:.5},
      {wave:5,t:113,exit:'zhulin',enemy:'niwa',count:3,gap:2.1},
      {wave:5,t:120,exit:'dukou',enemy:'niwa',count:3,gap:1.8}
    ],
    rain:[{t:55,dur:12,warn:3},{t:105,dur:15,warn:3}]
  };
})();
