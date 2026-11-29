/*
 * 《不熄窑》第一关（1-1）的寒潮和波次（2026-11-28 晚 · 地图对话）
 *
 * 加载：普通 <script>，挂到 window.BXY.LevelData['1-1']，不用 ES module（约定 07 第二节）。
 * 路线和格子不写在这里，战斗从 art/layout/map_v5.json 读（N 码头口、S 村口、G 窑门、ROUTES）。
 * 改数：先改 docs/重做/08_附_第一关平衡验算.py 的 PARAMS['新']，重跑验算，再改这里；
 *       改完跑 `python docs/重做/08_附_第一关平衡验算.py --核对数据` 逐项对数。
 *
 * 来源：docs/重做/08_第一关敌人设计.md（第一节总表、第三节波次、5.5 新规则重跑）。
 * 「08 旧」= 11-28 中午那版的数，5.5 改过的在注释里写了「旧 → 新」。所有数都是推断，没在真游戏里跑过。
 */
(function () {
  'use strict';
  var BXY = (window.BXY = window.BXY || {});
  BXY.LevelData = BXY.LevelData || {};

  BXY.LevelData['1-1'] = {
    id: '1-1',
    map: 'art/layout/map_v5.json',
    exits: {                          // 出口 → map_v5.json 里的出生点和路线
      dock: { name: '码头口', spawn: 'N', route: '码头路' },
      village: { name: '村口', spawn: 'S', route: '村口路' }
    },
    flyPath: { from: 'N', to: 'G' },  // 飞的寒潮走码头口中心到窑门中心的直线（08 2.2）

    // ------------------------------------------------------------ 开局
    fire0: 10,          // 开局薪火（V3 5.1）
    fireRate: 1.0,      // 每秒 +1（V3 5.1）
    fireMax: 99,        // 上限（V3 第二节）
    deployMax: 8,       // 同时上场最多 8 件（V3 第二节）
    fires: 10,          // 火种（V3 第二节：第一章 10 颗）
    stars: { 3: 0, 2: 3 },   // 灭 0 颗三星；灭 1–3 颗二星；灭 4 颗以上、没灭光一星（08 第三节，二星一星是推断）
    hotGround: { regenPerSec: 0.02 },   // 窑前热地（地图符号 +）：站上去每秒回 2% 生命（08 假设 6）

    // ------------------------------------------------------------ 寒潮（08 第一节，5.5 改过的标了；后面三种是 11-29 晚加的）
    // speed：格/秒（V3 的方舟写法 ×2）；interval：攻击间隔秒；block：占几个阻挡位；
    // weight：重量（3 级瓷狮「狮吼」推不动 ≥3 的）；fireCost：走进窑门灭几颗火种
    enemies: {
      youshuang: {
        name: '游霜', kind: 'normal', fly: false,
        hp: 1300,        // 08 旧 1000 → 1300（5.5：第一波压力 0.48 → 0.6）
        atk: 180, def: 40, res: 0,            // 08
        speed: 0.55, interval: 1.5,           // 08
        block: 1, weight: 0, fireCost: 1,     // 08
        attack: 'blocker-only'                // 只打挡住它的那件
      },
      feihuiya: {
        name: '飞灰鸦', kind: 'normal', fly: true,
        hp: 1550,        // 08 旧 900 → 1550（5.5：1 级天球瓶在 (6,2) 要 4 下打掉，放 (7,5) 来不及）
        atk: 0, def: 60, res: 30,             // 08；不攻击
        speed: 0.6, interval: 0,              // 08
        block: 0, weight: null, fireCost: 1,  // 挡不住
        attack: 'none'
      },
      dongxiabing: {
        name: '冻匣兵', kind: 'elite', fly: false,
        hp: 7200,        // 08 旧 4000 → 7200（5.5：8 件瓷器的物理保底加起来会磨穿旧的壳）
        atk: 760,        // 08 旧 560 → 760（5.5：堆 3–4 件地面拖时间也拖不住）
        def: 650, res: 0,                     // 08：带壳时
        speed: 0.3, interval: 2.5,            // 08：带壳时
        block: 2, weight: 3, fireCost: 2,     // 08
        attack: 'blocker-only',
        shell: {                              // 两段：生命第一次掉到 breakAt 时破壳（08 2.3）
          breakAt: 0.5,                       // 生命比例
          defAfter: 120,                      // 破壳后防御
          speedAfter: 0.45                    // 破壳后移速
        }
      },

      // ---------------------------------------------------------- 新寒潮（11-29 晚，用户拍板「碎冰团 + 霜铃」，08 第十二节）
      // pending: true = 正式模型还没做好，战斗里不出（用户：必须新模型，不用换色顶替；12-01 前只好一种就只上一种）。
      //   模型进了 assets/models/ 就把这一行删掉。调试时 BattleSim.create(..., { withPending: true }) 照样出（画面是代码搭的占位）
      suibingtuan: {
        name: '碎冰团', kind: 'normal', fly: false,
        hp: 1600, atk: 200, def: 60, res: 20,
        speed: 0.45, interval: 1.5,
        block: 1, weight: 1, fireCost: 2,     // 走进窑门灭 2 颗（本来要裂成 3 只）
        attack: 'blocker-only',
        split: { into: 'suibing', count: 3, spread: 0.3 },   // 被打掉时裂成 3 只碎冰，沿路往回各错开 0.3 格
        // 11-30 正式模型 en_suibingtuan.glb 已进 assets/models/，去掉 pending（建模对话 949171f）
      },
      suibing: {                              // 只从碎冰团裂出来，波次表里没有
        name: '碎冰', kind: 'minion', fly: false,
        hp: 260, atk: 90, def: 0, res: 0,
        speed: 0.85, interval: 1.0,
        block: 1, weight: 0, fireCost: 1,
        attack: 'blocker-only',
        // 11-30 正式模型 en_suibing.glb 已进 assets/models/，去掉 pending（建模对话 048e038）
      },
      shuangling: {
        name: '霜铃', kind: 'support', fly: false,
        hp: 900, atk: 0, def: 30, res: 40,
        speed: 0.5, interval: 0,
        block: 0, weight: 0, fireCost: 1,     // 挡不住；地面瓷器够得着也能打
        attack: 'none',
        aura: {                               // 每 6 秒给身边 1.5 格内的寒潮（不含自己、不含飞的）罩 350 点冰甲，8 秒，不叠加
          radius: 1.5, every: 6, first: 1.5, shield: 350, duration: 8,
          waitForBlocked: true                // 身边有被挡住的寒潮时停下来陪着
        }
        // 11-29 正式模型 en_shuangling.glb 已进 assets/models/，去掉 pending（建模对话 2db162a）
      }
    },

    // ------------------------------------------------------------ 波次（08 第三节；t 是开打后第几秒出第一只，gap 是同一批每只隔几秒）
    // 同一秒出的按这张表的顺序出（验算第三版也这样排）
    waves: [
      { wave: 1, t: 5, exit: 'village', enemy: 'youshuang', count: 3, gap: 3.0 },
      { wave: 2, t: 35, exit: 'dock', enemy: 'youshuang', count: 3, gap: 1.5 },
      { wave: 2, t: 37, exit: 'village', enemy: 'youshuang', count: 2, gap: 1.5 },
      { wave: 2, t: 42, exit: 'dock', enemy: 'suibingtuan', count: 1, gap: 0.0 },      // 新：先单独认识碎冰团
      { wave: 3, t: 60, exit: 'village', enemy: 'youshuang', count: 4, gap: 1.0 },
      { wave: 3, t: 61.5, exit: 'village', enemy: 'shuangling', count: 1, gap: 0.0 },  // 新：霜铃夹在游霜里
      { wave: 3, t: 65, exit: 'dock', enemy: 'feihuiya', count: 3, gap: 1.8 },        // 08 旧间隔 2.5 → 1.8（5.5）
      { wave: 4, t: 95, exit: 'village', enemy: 'dongxiabing', count: 1, gap: 0.0 },
      { wave: 4, t: 96, exit: 'village', enemy: 'shuangling', count: 1, gap: 0.0 },    // 新：霜铃陪冻匣兵
      { wave: 4, t: 97, exit: 'village', enemy: 'youshuang', count: 2, gap: 1.5 },
      { wave: 5, t: 120, exit: 'dock', enemy: 'dongxiabing', count: 1, gap: 0.0 },
      { wave: 5, t: 120, exit: 'village', enemy: 'youshuang', count: 3, gap: 1.0 },
      { wave: 5, t: 122, exit: 'dock', enemy: 'youshuang', count: 2, gap: 1.5 },
      { wave: 5, t: 125, exit: 'dock', enemy: 'feihuiya', count: 3, gap: 1.8 },        // 08 旧间隔 2.0 → 1.8（5.5）
      { wave: 5, t: 128, exit: 'village', enemy: 'suibingtuan', count: 2, gap: 2.5 }   // 新：最后两只碎冰团
    ]
  };
})();
