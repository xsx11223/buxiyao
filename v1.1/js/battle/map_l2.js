// 《不熄窑》第二章 · 春 · 中秀渡（2-1、2-2、2-3）地图数据
// 2-1 封闭竹林口（CLOSED_EXITS 供 index.js 绘制 3D 竹篱路障，无 SPROUTS）；2-2 三路无 SPROUTS；2-3 全三路含 SPROUTS
(function () {
  'use strict';
  window.BXY = window.BXY || {};
  BXY.MapData = BXY.MapData || {};

  var MAP_L2_BASE = {
    W: 16,
    H: 9,
    MAP: [
      "################",
      "##########KKK#.Z",
      "P..######HKGK#.#",
      "##.H###......H.H",
      "#H......H###.#.#",
      "####H.H#####...#",
      "#####.#######H##",
      "#####.##########",
      "~~~~~D~~~~~~~~~~"
    ],
    H_TOP: 0.55,
    G: [11, 2],
    SPAWNS: {
      "坯房巷": [0, 2],
      "渡口": [5, 8],
      "竹林口": [15, 1]
    },
    ROUTES: {
      "坯房巷": [[0, 2], [1, 2], [2, 2], [2, 3], [2, 4], [3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [7, 3], [8, 3], [9, 3], [10, 3], [11, 3], [11, 2]],
      "渡口": [[5, 8], [5, 7], [5, 6], [5, 5], [5, 4], [6, 4], [7, 4], [7, 3], [8, 3], [9, 3], [10, 3], [11, 3], [11, 2]],
      "竹林口": [[15, 1], [14, 1], [14, 2], [14, 3], [14, 4], [14, 5], [13, 5], [12, 5], [12, 4], [12, 3], [11, 3], [11, 2]]
    },
    FLY: {
      "柳堤": { p0: [16.3, 8.9], ctrl: [9.6, 7.4], p1: [11.5, 2.75] }
    },
    SPROUTS: [
      { cell: [3, 4], route: [[3, 4], [4, 4], [5, 4], [6, 4], [7, 4], [7, 3], [8, 3], [9, 3], [10, 3], [11, 3], [11, 2]] }
    ],
    CAM: { pos: [8.0, 12.245, 13.952], pitch: 57, fov: 34 }
  };

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  // 2-1 惊蛰：封闭竹林口，仅留坯房巷、渡口与柳堤飞线，不含冒笋点
  var m21 = clone(MAP_L2_BASE);
  // 竹林口未开放时保留石路和高台，避免误放在不通行的地砖上。
  for (const [x,y] of m21.ROUTES['竹林口']) {
    if(x<=11) continue;
    const row=m21.MAP[y];
    m21.MAP[y]=row.slice(0,x)+'c'+row.slice(x+1);
  }
  delete m21.SPAWNS["竹林口"];
  delete m21.ROUTES["竹林口"];
  delete m21.SPROUTS;
  m21.CLOSED_EXITS = [[15, 1], [14, 1]];
  BXY.MapData['2-1'] = m21;

  // 2-2 谷雨：三路全开，不启用冒笋点
  var m22 = clone(MAP_L2_BASE);
  delete m22.SPROUTS;
  BXY.MapData['2-2'] = m22;

  // 2-3 破土：完整中秀渡三路 + 冒笋点
  BXY.MapData['2-3'] = clone(MAP_L2_BASE);
  BXY.MapData['2-4'] = clone(MAP_L2_BASE);
  BXY.MapData['2-4'].SPROUTS = [];
})();
