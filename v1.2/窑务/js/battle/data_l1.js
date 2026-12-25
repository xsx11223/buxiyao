/*
 * 《不熄窑》第一章 · 冬 · 陶阳里（1-1 初寒 / 1-2 凛风 / 1-3 冰封）寒潮与波次数据
 *
 * 加载：普通 <script>，挂到 window.BXY.LevelData['1-1' | '1-2' | '1-3']。
 * 1-1：单路教学关（游霜，3 波 12 只）；
 * 1-2：双路 + 碎冰团分裂 + 飞灰鸦首次防空（4 波，不含霜铃与冻匣兵）；
 * 1-3：冬章终考，五波，精英间穿插少量普通怪。
 */
(function () {
  'use strict';
  var BXY = (window.BXY = window.BXY || {});
  BXY.LevelData = BXY.LevelData || {};

  // ---------------------------------------------------------------- 1-1 初寒（单路教学）
  BXY.LevelData['1-1'] = {
    id: '1-1',
    atmosphere: 'winter_sun',
    foeLabel: '寒潮',
    map: 'map_l1#1-1',
    exits: {
      village: { name: '村口', spawn: 'S', route: '村口路' }
    },
    flyPath: null,

    fire0: 14,
    fireRate: 1.0,
    fireMax: 99,
    deployMax: 5,
    fires: 6,
    // 初次教学只需两种釉色。三星后的峻考才要求应对重釉甲。
    coat: { from: 2, types: ['youshuang'] },
    stars: { 3: 0, 2: 3 },
    hotGround: { regenPerSec: 0.02 },

    enemies: {
      youshuang: {
        name: '游霜', kind: 'normal', fly: false,
        hp: 1250, atk: 210, def: 30, res: 0,
        speed: 0.50, interval: 1.5,
        block: 1, weight: 0, fireCost: 1,
        attack: 'blocker-only'
      }
    },

    waves: [
      { wave: 1, t: 6, exit: 'village', enemy: 'youshuang', count: 2, gap: 4.6 },
      { wave: 2, t: 26, exit: 'village', enemy: 'youshuang', count: 4, gap: 2.9 },
      { wave: 3, t: 50, exit: 'village', enemy: 'youshuang', count: 6, gap: 1.25 }
    ]
  };

  // ---------------------------------------------------------------- 1-2 凛风（双路 + 分裂 + 首次防空）
  BXY.LevelData['1-2'] = {
    id: '1-2',
    atmosphere: 'winter_dusk',
    foeLabel: '寒潮',
    map: 'art/layout/map_v5.json',
    exits: {
      dock: { name: '码头口', spawn: 'N', route: '码头路' },
      village: { name: '村口', spawn: 'S', route: '村口路' }
    },
    flyPath: { from: 'N', to: 'G' },

    fire0: 10,
    fireRate: 1.0,
    fireMax: 99,
    deployMax: 5,
    fires: 6,
    coat: { from: 2, thick: 4, types: ['suibingtuan'] },
    stars: { 3: 0, 2: 3 },
    hotGround: { regenPerSec: 0.02 },

    enemies: {
      youshuang: {
        name: '游霜', kind: 'normal', fly: false,
        hp: 2100, atk: 260, def: 40, res: 0,
        speed: 0.55, interval: 1.5,
        block: 1, weight: 0, fireCost: 1,
        attack: 'blocker-only'
      },
      feihuiya: {
        name: '飞灰鸦', kind: 'normal', fly: true,
        hp: 1080, atk: 0, def: 50, res: 20,
        speed: 0.45, interval: 0,
        block: 0, weight: null, fireCost: 1,
        attack: 'none'
      },
      suibingtuan: {
        name: '碎冰团', kind: 'normal', fly: false,
        hp: 2340, atk: 270, def: 65, res: 20,
        speed: 0.45, interval: 1.5,
        block: 1, weight: 1, fireCost: 2,
        attack: 'blocker-only',
        split: { into: 'suibing', count: 3, spread: 0.3 }
      },
      suibing: {
        name: '碎冰', kind: 'minion', fly: false,
        hp: 260, atk: 125, def: 0, res: 0,
        speed: 0.85, interval: 1.0,
        block: 1, weight: 0, fireCost: 1,
        attack: 'blocker-only'
      }
    },

    // 4 波共 44 只（含碎冰团裂出的 12 只碎冰）；后两波拉开飞灰鸦间隔，留出单狙击连续拦截的时间。
    waves: [
      { wave: 1, t: 5, exit: 'village', enemy: 'youshuang', count: 3, gap: 2.8 },
      { wave: 1, t: 14, exit: 'dock', enemy: 'youshuang', count: 2, gap: 2.5 },
      { wave: 2, t: 32, exit: 'dock', enemy: 'feihuiya', count: 2, gap: 2.6 },
      { wave: 2, t: 44, exit: 'village', enemy: 'suibingtuan', count: 1, gap: 0.0 },
      { wave: 3, t: 64, exit: 'village', enemy: 'youshuang', count: 5, gap: 1.4 },
      { wave: 3, t: 66, exit: 'dock', enemy: 'suibingtuan', count: 1, gap: 0.0 },
      { wave: 3, t: 72, exit: 'dock', enemy: 'feihuiya', count: 2, gap: 5.0 },
      { wave: 4, t: 96, exit: 'dock', enemy: 'youshuang', count: 6, gap: 1.24 },
      { wave: 4, t: 96, exit: 'village', enemy: 'suibingtuan', count: 2, gap: 1.4 },
      { wave: 4, t: 102, exit: 'dock', enemy: 'feihuiya', count: 2, gap: 5.0 }
    ]
  };

  // ---------------------------------------------------------------- 1-3 冰封（冬章终考 · 完整承接原 1-1）
  BXY.LevelData['1-3'] = {
    id: '1-3',
    atmosphere: 'winter_night',
    foeLabel: '寒潮',
    map: 'art/layout/map_v5.json',
    exits: {
      dock: { name: '码头口', spawn: 'N', route: '码头路' },
      village: { name: '村口', spawn: 'S', route: '村口路' }
    },
    flyPath: { from: 'N', to: 'G' },

    fire0: 10,
    fireRate: 1.0,
    fireMax: 99,
    deployMax: 6,
    fires: 7,
    coat: { from: 3, thick: 5, types: ['shuangling','dongxiabing'] },
    stars: { 3: 0, 2: 3 },
    hotGround: { regenPerSec: 0.02 },

    enemies: {
      youshuang: {
        name: '游霜', kind: 'normal', fly: false,
        hp: 2285, atk: 310, def: 60, res: 0,
        speed: 0.55, interval: 1.5,
        block: 1, weight: 0, fireCost: 1,
        attack: 'blocker-only'
      },
      feihuiya: {
        name: '飞灰鸦', kind: 'normal', fly: true,
        hp: 1270, atk: 0, def: 55, res: 25,
        speed: 0.6, interval: 0,
        block: 0, weight: null, fireCost: 1,
        attack: 'none'
      },
      dongxiabing: {
        name: '冻匣兵', kind: 'elite', fly: false,
        hp: 10900, atk: 640, def: 525, res: 0,
        speed: 0.3, interval: 2.15,
        block: 2, weight: 3, fireCost: 2,
        attack: 'blocker-only',
        shell: { breakAt: 0.5, defAfter: 120, speedAfter: 0.45 }
      },
      suibingtuan: {
        name: '碎冰团', kind: 'normal', fly: false,
        hp: 2750, atk: 320, def: 75, res: 20,
        speed: 0.45, interval: 1.5,
        block: 1, weight: 1, fireCost: 2,
        attack: 'blocker-only',
        split: { into: 'suibing', count: 3, spread: 0.3 }
      },
      suibing: {
        name: '碎冰', kind: 'minion', fly: false,
        hp: 385, atk: 150, def: 0, res: 0,
        speed: 0.85, interval: 1.0,
        block: 1, weight: 0, fireCost: 1,
        attack: 'blocker-only'
      },
      shuangling: {
        name: '霜铃', kind: 'support', fly: false,
        hp: 1310, atk: 0, def: 40, res: 40,
        speed: 0.5, interval: 0,
        block: 0, weight: 0, fireCost: 1,
        attack: 'none',
        aura: { radius: 1.5, every: 6, first: 1.5, shield: 350, duration: 8, waitForBlocked: true }
      }
    },

    waves: [
      { wave: 1, t: 5, exit: 'village', enemy: 'youshuang', count: 3, gap: 3.0 },
      { wave: 2, t: 35, exit: 'dock', enemy: 'youshuang', count: 3, gap: 1.5 },
      { wave: 2, t: 37, exit: 'village', enemy: 'youshuang', count: 2, gap: 1.5 },
      { wave: 2, t: 42, exit: 'dock', enemy: 'suibingtuan', count: 1, gap: 0.0 },
      { wave: 3, t: 60, exit: 'village', enemy: 'youshuang', count: 3, gap: 1.45 },
      { wave: 3, t: 61.5, exit: 'village', enemy: 'shuangling', count: 1, gap: 0.0 },
      { wave: 3, t: 65, exit: 'dock', enemy: 'feihuiya', count: 2, gap: 2.4 },
      { wave: 4, t: 95, exit: 'village', enemy: 'dongxiabing', count: 1, gap: 0.0 },
      { wave: 4, t: 96, exit: 'village', enemy: 'shuangling', count: 1, gap: 0.0 },
      { wave: 4, t: 97, exit: 'village', enemy: 'youshuang', count: 2, gap: 1.5 },
      { wave: 5, t: 120, exit: 'dock', enemy: 'dongxiabing', count: 1, gap: 0.0 },
      { wave: 5, t: 120, exit: 'village', enemy: 'youshuang', count: 2, gap: 1.55 },
      { wave: 5, t: 122, exit: 'dock', enemy: 'youshuang', count: 2, gap: 1.5 },
      { wave: 5, t: 125, exit: 'dock', enemy: 'feihuiya', count: 2, gap: 2.4 },
      { wave: 5, t: 128, exit: 'village', enemy: 'suibingtuan', count: 2, gap: 2.5 }
    ]
  };
})();
