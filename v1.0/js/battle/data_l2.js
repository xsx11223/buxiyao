/*
 * 《不熄窑》第二关（1-2 · 春）的春潮、波次、冒笋点、春雨（2026-11-29 夜 · 总控）
 *
 * 加载：普通 <script>，挂到 window.BXY.LevelData['1-2']。地图、路线、飞线在 map_l2.js（从 art/layout/map_l2.json 的「甲」生成）。
 * 来源：docs/重做/第二关/02_新机制_交总控.md（第二关对话写的规则稿，提交 24e7ba8），用户 11-29 晚拍板「甲，设定可以加……按照最推荐的来做」。
 * 11-29 夜第二关对话验算后改了数（docs/重做/第二关/03_附_第二关验算.py，直接跑本文件和 sim.js）：典型组 100 队，
 * 对的摆法余量中位 ×1.30、三星 71%；全堆窑门三星 25%；堆在出口、不带术师、不带医疗都拿不到三星。改前的数在注释里写了「原」。
 * 11-29 深夜第二次改（口径照第一关 08 5.10：瓷器 ×0.8、典型组烧过第一窑再打；固定方案补了「中狙西挡」）：
 * 四种春潮的生命（连同笋将长节加的生命）统一 ×1.6。典型组 100 队对的摆法余量 ×0.80 / ×1.40 / ×2.10、三星 93%（第一关同口径 ×1.35、96%）。
 * 注释里「11-29 夜」是第一次改后的数，「原」是规则稿的数。
 */
(function () {
  'use strict';
  var BXY = (window.BXY = window.BXY || {});
  BXY.LevelData = BXY.LevelData || {};

  BXY.LevelData['1-2'] = {
    id: '1-2',
    map: 'art/layout/map_l2.json#甲',
    exits: {                          // 出口 → map_l2.json 甲 的 SPAWNS / ROUTES / FLY
      pifang: { name: '坯房巷', spawn: '坯房巷', route: '坯房巷' },
      dukou: { name: '渡口', spawn: '渡口', route: '渡口' },
      zhulin: { name: '竹林口', spawn: '竹林口', route: '竹林口' },
      liudi: { name: '柳堤', fly: '柳堤' }   // 飞线：二次贝塞尔，按弧长匀速飞（规则稿 3.5）
    },

    // ------------------------------------------------------------ 开局（和第一关一样）
    fire0: 10, fireRate: 1.0, fireMax: 99, deployMax: 8, fires: 10,
    stars: { 3: 0, 2: 3 },

    // ------------------------------------------------------------ 春潮（规则稿第二节）
    // pending: true = 正式模型还没做好，战斗里不出（用户：新怪必须正式建模）。11-30 四种春潮的正式模型都已进游戏，现在都没有 pending；
    //   以后再加没建模的新怪，照样标 pending，调试用 battle_dev.html?level=1-2&pending=1
    enemies: {
      niwa: {
        name: '泥蛙', kind: 'normal', fly: false,
        hp: 1440, atk: 160, def: 40, res: 0,     // 11-29 夜 900；原 1300 / 200
        speed: 0.55, interval: 1.5,
        block: 1, weight: 0, fireCost: 1,
        attack: 'blocker-only',
        jump: { wait: 1.0, air: 0.5, times: 1 },   // 被挡满 1 秒跳到挡它那格的下一格，空中 0.5 秒，只跳一次（3.1）
        // 11-30 正式模型 en_niwa.glb 已进 assets/models/，去掉 pending（建模对话）
      },
      xu_e: {
        name: '絮蛾', kind: 'normal', fly: true,
        hp: 288, atk: 0, def: 0, res: 0,         // 11-29 夜 180；原 300
        speed: 0.8, interval: 0,                // 原 0.9
        block: 0, weight: null,
        fireCost: 0, fireShare: 3,            // 漏进窑门的絮蛾每满 3 只灭 1 颗火种，不进位（3.6）
        rainSpeedMul: 0.5,                    // 下雨时移速 ×0.5（3.8）
        attack: 'none',
        // 11-30 正式模型 en_xu_e.glb 已进 assets/models/，去掉 pending（建模对话）
      },
      linpi: {
        name: '淋坯', kind: 'normal', fly: false,
        hp: 1680, atk: 200, def: 100, res: 30,   // 11-29 夜 1050；原 2000 / 300
        speed: 0.4, interval: 2.5,
        block: 1, weight: 1, fireCost: 1,
        attack: 'ranged',
        ranged: { range: 2.5, windup: 0.6, damage: 'magic' },   // 2.5 格内最近的一件（高台也打），站住 0.6 秒命中（3.2）
        damp: { duration: 4.0, intervalMul: 1.3 },              // 打中的瓷器受潮 4 秒，出手间隔 ×1.3，不叠加，奶到就解除（3.3）
        // 11-30 正式模型 en_linpi.glb 已进 assets/models/，去掉 pending（建模对话）
      },
      sunjiang: {
        name: '笋将', kind: 'elite', fly: false,
        hp: 4480, atk: 450, def: 150, res: 40,   // 11-29 夜 2800；原 5000 / 550 / 200
        speed: 0.35, interval: 2.2,
        block: 2, weight: 3, fireCost: 2,
        attack: 'blocker-only',
        grow: { every: 12.0, rainEvery: 6.0, max: 2, hp: 1040, atk: 60, def: 30 },   // 没被挡住时长节，被挡住暂停（3.4）；每节生命 11-29 夜 650；原 8 / 4 秒、3 节、+1000 / 80 / 40
        // 11-30 正式模型 en_sunjiang.glb 已进 assets/models/，去掉 pending（建模对话）
      }
    },

    // ------------------------------------------------------------ 波次（规则稿第四节，46 只含冒笋点那只）。同一秒的按表里顺序出
    waves: [
      { wave: 1, t: 5, exit: 'dukou', enemy: 'niwa', count: 3, gap: 2.0 },
      { wave: 2, t: 30, exit: 'pifang', enemy: 'niwa', count: 2, gap: 1.5 },
      { wave: 2, t: 34, exit: 'pifang', enemy: 'linpi', count: 1, gap: 0.0 },
      { wave: 3, t: 58, exit: 'liudi', enemy: 'xu_e', count: 6, gap: 0.3 },
      { wave: 3, t: 60, exit: 'dukou', enemy: 'niwa', count: 3, gap: 1.5 },
      { wave: 4, t: 85, exit: 'zhulin', enemy: 'sunjiang', count: 1, gap: 0.0 },
      { wave: 4, t: 88, exit: 'zhulin', enemy: 'niwa', count: 2, gap: 1.5 },
      { wave: 5, t: 115, exit: 'pifang', enemy: 'linpi', count: 2, gap: 4.0 },
      { wave: 5, t: 115, exit: 'dukou', enemy: 'niwa', count: 3, gap: 1.0 },
      { wave: 5, t: 125, exit: 'liudi', enemy: 'xu_e', count: 6, gap: 0.3 },
      { wave: 6, t: 150, exit: 'pifang', enemy: 'niwa', count: 3, gap: 1.5 },
      { wave: 6, t: 150, exit: 'dukou', enemy: 'niwa', count: 3, gap: 1.5 },
      { wave: 6, t: 150, exit: 'zhulin', enemy: 'sunjiang', count: 1, gap: 0.0 },
      { wave: 6, t: 153, exit: 'zhulin', enemy: 'niwa', count: 2, gap: 1.5 },
      { wave: 6, t: 156, exit: 'pifang', enemy: 'linpi', count: 1, gap: 0.0 },
      { wave: 6, t: 160, exit: 'liudi', enemy: 'xu_e', count: 6, gap: 0.3 }
    ],

    // ------------------------------------------------------------ 冒笋点（3.7）：key 是 map_l2.json 甲.SPROUTS 的下标（路线从那里读）
    // t - warn 起鼓包预告；t 时这格没有地面瓷器就钻出笋将；有就憋着，hold 秒里一直有人站着算打掉，中途空了马上钻出来
    sprouts: [
      { id: 'sprout0', key: 0, cell: [3, 4], t: 126, warn: 6, hold: 10, enemy: 'sunjiang', wave: 5 }
    ],

    // ------------------------------------------------------------ 一阵春雨（3.8）：t - warn 起预告，下 dur 秒
    rain: [
      { t: 95, dur: 10, warn: 3 },
      { t: 160, dur: 10, warn: 3 }
    ]
  };
})();
