// 战斗画面和操作（three.js r160，type="module"）。规则在 sim.js（BXY.BattleSim），这里只管画和操作。
// 入口（约定 07 第五节）：const b = BXY.Battle.mount(容器, { levelId, team: BattleUnit[], settings, onEnd(result) }); b.destroy();
// 画面：Blender 渲好的第一关背景图（固定机位俯 57°）+ 同一机位的 three.js 透明画布，瓷器、寒潮、特效画在上面。
// 模型：先用代码搭的占位；assets/models/ 下的 GLB 到了就换（models.js 里登记，base64 内嵌，双击打开也能读）。
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { createPorcelainFx, FX_PAL, makeIceShell } from './fx_porcelain3d.js';   // 三维特效（docs/重做/特效/器型普攻/说明.md）；二维旧版 fx_porcelain.js 已不用
import { createSpringState } from './fx_spring.js';   // 第二关春潮的特效状态层（受潮、春雨、冒笋点、漏门计数），画面等链路图确认了再挂

const Sim = window.BXY.BattleSim;
const PLAT_H = 0.72;                                           // 渲背景时的台高（fine_v6 --plath 0.72）
const CAM = { pos: [6.0, 12.24, 12.95], pitch: 57, fov: 34 }; // 和 fine_v6.py 的机位一致（Blender 坐标换成 y 朝上）
const SUN_TO = new THREE.Vector3(-0.695, 0.53, 0.486).normalize();
const GLAZE = {
  qinghua: { col: '#2f5fb8', fx: '#4f86e8', name: '青花' }, tonghong: { col: '#8c0f12', fx: '#e8433a', name: '铜红' },
  tonglv: { col: '#16834a', fx: '#45c27a', name: '铜绿' }, yingqing: { col: '#b4d6cb', fx: '#bfeee0', name: '影青' }
};
const FACE_YAW = { E: 0, W: Math.PI, S: -Math.PI / 2, N: Math.PI / 2 };
const FACE_ZH = { E: '东', W: '西', S: '南', N: '北' };
const SKILL_ZH = { tianxiang: '添香', zhenshou: '镇守', lianzhu: '连珠', youhuo: '釉火', ganlu: '甘露', manxian: '满弦', fengguan: '封罐' };
const ENEMY_ZH = { youshuang: '游霜', feihuiya: '飞灰鸦', dongxiabing: '冻匣兵', suibingtuan: '碎冰团', suibing: '碎冰', shuangling: '霜铃',
  niwa: '泥蛙', xu_e: '絮蛾', linpi: '淋坯', sunjiang: '笋将' };
const BG_OF = { '1-1': 'assets/battle/l1_bg.webp', '1-2': 'assets/battle/l2_bg.webp' };   // 关卡背景图（第二关 11-30 渲，art/blender/scene_l2.py）；没有的用调试格子
// 特效从瓶口出手：瓶口比瓷器脚下高多少（特效试验页按 WARE_SCALE 量的模型最高处，地面三件压到 0.55）；不在表里的器型照旧走二维飞珠
const MOUTH = { tianqiuping: 1.01, meiping: 0.96, hulu: 0.86, yuhuchun: 0.91, jingping: 0.96, xianglu: 0.55, cishi: 0.55, jiangjunguan: 0.55 };
const BAR_Y = { dongxiabing: 1.15, shuangling: 1.25, suibingtuan: 0.85, suibing: 0.45, niwa: 0.45, linpi: 0.85, sunjiang: 1.0 };   // 血条离地多高
// 新敌人小卡上的一句话（反重力写、第二关对话挑，11-30；原稿和备选在 docs/重做/战斗HUD/敌人一句话.md）
const ENEMY_TIP = { youshuang: '普通寒潮，挡住就行', feihuiya: '会飞挡不住，用远程打', dongxiabing: '两件才挡住，半血碎壳', suibingtuan: '打死会裂成三只',
  suibing: '血少跑得快', shuangling: '给寒潮罩冰甲，先打掉', niwa: '会跳过瓷器，只跳一次', xu_e: '成群飞，三只才灭一火', linpi: '扔泥拖慢出手，净瓶解', sunjiang: '压住就不长' };
// 局外界面那种四角内凹的面板（css/ui.css 的 .scoop）：遮罩、沿凹角走的细光边。战斗里自己画一份，不靠外壳的 #edge 渐变
const scoopMask = r => ['0 0', '100% 0', '0 100%', '100% 100%'].map((p, i) => `radial-gradient(circle at ${p},#0000 ${r}px,#000 ${r + 0.6}px) ${['top left', 'top right', 'bottom left', 'bottom right'][i]}`).join(',');
function scoopPath(w, h, r, i) {
  const R = r + i, s = Math.sqrt(R * R - i * i);
  return `M${s},${i} L${w - s},${i} A${R},${R} 0 0 0 ${w - i},${s} L${w - i},${h - s} A${R},${R} 0 0 0 ${w - s},${h - i}`
    + ` L${s},${h - i} A${R},${R} 0 0 0 ${i},${h - s} L${i},${s} A${R},${R} 0 0 0 ${s},${i} Z`;
}

// ---------------------------------------------------------------- 样式（只在战斗里用，挂一次）
function css() {
  if (document.getElementById('bx-css')) return;
  const s = document.createElement('style');
  s.id = 'bx-css';
  s.textContent = `
.bx-battle{position:absolute;inset:0;overflow:hidden;background:#11141a;user-select:none;-webkit-user-select:none;touch-action:none}
.bx-stage{position:absolute;overflow:hidden}
.bx-stage>img.bx-bg,.bx-stage>canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.bx-layer{position:absolute;inset:0;pointer-events:none}
.bx-num{position:absolute;font:700 18px/1 "LXGW WenKai","ZCOOL XiaoWei",serif;color:#fff3dc;text-shadow:0 1px 0 #000,0 0 6px rgba(0,0,0,.6);transform:translate(-50%,-50%);white-space:nowrap;animation:bxNum .8s ease-out forwards}
.bx-num.arts{color:#ffb24a}.bx-num.shell{color:#9aa3ad;font-size:13px}.bx-num.crit{color:#ff5a3c;font-size:26px}.bx-num.heal{color:#8ff0b0}.bx-num.hurt{color:#ff8a7a;font-size:14px}
@keyframes bxNum{0%{opacity:0;margin-top:6px;scale:.7}12%{opacity:1;scale:1.15}30%{scale:1}100%{opacity:0;margin-top:-34px}}
.bx-bar{position:absolute;width:44px;height:5px;transform:translate(-50%,-50%);background:rgba(10,12,16,.7);border-radius:3px;overflow:hidden;box-shadow:0 0 0 1px rgba(0,0,0,.35)}
.bx-bar>i{display:block;height:100%;background:#e8eef4;border-radius:3px;transition:width .15s}
.bx-bar.foe>i{background:#7fd6ff}.bx-bar.foe.boss>i{background:#5fb8ff}.bx-bar.ware>i{background:#9be27f}
.bx-bar.iced{box-shadow:0 0 0 1.5px #dff8ff,0 0 6px rgba(150,225,255,.8)}
.bx-bar.damp{box-shadow:0 0 0 1.5px #8a6a3e}.bx-bar.damp>i{background:#b99a62}
.bx-stage::after{content:"";position:absolute;inset:0;pointer-events:none;opacity:0;transition:opacity .8s;
  background:repeating-linear-gradient(104deg,rgba(210,225,240,.0) 0 14px,rgba(210,225,240,.16) 14px 15px),rgba(30,40,55,.22)}
.bx-rain .bx-stage::after{opacity:1}
.bx-num.fire{color:#ffb24a;font-size:12px}
.bx-bar>b{position:absolute;left:0;bottom:0;height:2px;background:#ffd86b}
.bx-skill{position:absolute;width:44px;height:44px;transform:translate(-50%,-100%);pointer-events:auto;cursor:pointer;border-radius:50%;
  background:url(assets/ui/battle/skill_frame.webp) center/cover;box-shadow:0 0 12px 3px rgba(255,190,80,.7),0 3px 6px rgba(0,0,0,.35);
  display:grid;place-items:center;font:700 19px/1 "Ma Shan Zheng","LXGW WenKai",serif;color:#ffd98a;text-shadow:0 1px 2px #000;animation:bxPulse 1s ease-in-out infinite}
@keyframes bxPulse{50%{transform:translate(-50%,-100%) scale(1.12)}}
.bx-dir{position:absolute;transform:translate(-50%,-50%);pointer-events:none}
.bx-dir>button{position:absolute;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;border:0;pointer-events:auto;cursor:pointer;
  background:rgba(28,20,14,.82);color:#ffe2a8;font:700 18px/1 "Ma Shan Zheng","LXGW WenKai",serif;box-shadow:0 0 0 2px #c9963c inset,0 4px 12px rgba(0,0,0,.4)}
.bx-dir>button.best{box-shadow:0 0 0 2px #ffd98a inset,0 0 10px 2px rgba(255,200,110,.75),0 4px 12px rgba(0,0,0,.4)}
.bx-dir>button:hover{background:#b8461f;color:#fff}
.bx-dir>button.x{width:34px;height:34px;margin:-17px 0 0 -17px;font-size:14px;background:rgba(40,40,40,.8);box-shadow:0 0 0 2px #888 inset}
.bx-pop{position:absolute;transform:translate(-50%,-100%);display:flex;gap:8px;pointer-events:auto}
.bx-pop>button{position:relative;width:96px;height:64px;border:0;border-radius:4px;padding:0;cursor:pointer;display:grid;place-content:center;
  background:url(assets/ui/battle/plaque_red.webp) center/100% 100%;box-shadow:0 4px 10px rgba(0,0,0,.4);
  font:700 27px/1 "Ma Shan Zheng","LXGW WenKai",serif;color:#ffd98a;text-shadow:0 1px 2px rgba(0,0,0,.6);transition:transform .08s,filter .12s}
.bx-pop>button:hover:not(:disabled){filter:brightness(1.12)}.bx-pop>button:active:not(:disabled){transform:scale(.95)}
.bx-pop>button:disabled{background-image:url(assets/ui/battle/plaque_wood.webp);color:rgba(255,226,180,.6);cursor:default}
.bx-pop>button small{display:block;margin-top:5px;font:500 11px/1 "LXGW WenKai",serif;opacity:.75}
.bx-pop>button.rt{background-image:url(assets/ui/battle/plaque_red_shouhui.webp)}
.bx-pop>button.rt>i{position:absolute;top:-7px;right:-7px;padding:3px 6px;border-radius:999px;font:700 12px/1 "LXGW WenKai",serif;font-style:normal;color:#ffd98a;background:#2a1a0c;box-shadow:0 0 0 1px #c9963c}
.bx-hud{position:absolute;inset:0;pointer-events:none;font-family:"LXGW WenKai","ZCOOL XiaoWei",serif;color:#fff3dc;text-shadow:0 1px 2px rgba(0,0,0,.7)}
.bx-hud .top{position:absolute;top:14px;left:50%;transform:translateX(-50%);display:flex;gap:18px;align-items:center;padding:6px 18px;border-radius:999px;background:rgba(20,16,12,.55)}
.bx-hud .fires{display:flex;gap:3px}.bx-hud .fires i{width:12px;height:16px;border-radius:50% 50% 45% 45%/60% 60% 40% 40%;background:radial-gradient(circle at 50% 70%,#ffe08a,#ff7a1c 60%,#b8320a);box-shadow:0 0 6px #ff8a2a}
.bx-hud .fires i.off{background:#3a3532;box-shadow:none}
.bx-hud .wave{font-size:18px}.bx-hud .dp{position:absolute;left:18px;bottom:20px;display:flex;align-items:baseline;gap:6px;padding:8px 16px;border-radius:14px;background:rgba(20,16,12,.6)}
.bx-hud .dp b{font:700 34px/1 "Cormorant Garamond",serif;color:#ffd27a}.bx-hud .dp span{font-size:15px}
.bx-hud .ctl{position:absolute;top:12px;right:14px;display:flex;gap:8px;pointer-events:auto}
.bx-hud .ctl button{border:0;border-radius:10px;min-width:44px;height:38px;cursor:pointer;font:700 15px/1 "LXGW WenKai",serif;color:#ffeccc;background:rgba(28,20,14,.75);box-shadow:0 0 0 2px #c9963c inset}
.bx-hud .ctl button.on{background:#a83a1a}
.bx-hud .left{position:absolute;top:14px;left:16px;font-size:15px;padding:6px 12px;border-radius:10px;background:rgba(20,16,12,.55)}
.bx-banner{position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);font:400 64px/1 "Ma Shan Zheng",serif;color:#ffe2a8;text-shadow:0 2px 0 #3a1c06,0 0 24px rgba(255,140,40,.6);opacity:0;transition:opacity .4s;pointer-events:none;white-space:nowrap}
.bx-banner.bx-on{opacity:1}
.bx-tray-host{position:absolute;left:0;right:0;bottom:0;height:0}
.bx-mini-tray{position:absolute;right:16px;bottom:12px;display:flex;gap:8px}
.bx-mini-tray .c{width:84px;height:112px;border-radius:10px;background:#2a2420 center/cover;box-shadow:0 0 0 2px #c9963c inset;position:relative;cursor:grab}
.bx-mini-tray .c b{position:absolute;left:4px;top:4px;padding:2px 6px;border-radius:8px;background:rgba(0,0,0,.6);color:#ffd27a;font:700 14px/1 sans-serif}
.bx-mini-tray .c.poor{filter:grayscale(.8) brightness(.7)}.bx-mini-tray .c.deployed,.bx-mini-tray .c.cooldown,.bx-mini-tray .c.broken{filter:brightness(.35);transform:translateY(16px)}
.bx-intro{position:absolute;top:60px;left:50%;display:flex;align-items:center;gap:12px;padding:9px 26px 10px 14px;white-space:nowrap;
  background:linear-gradient(160deg,rgba(28,46,90,.7),rgba(20,33,66,.58));backdrop-filter:blur(12px) saturate(1.15);-webkit-backdrop-filter:blur(12px) saturate(1.15);
  -webkit-mask:${scoopMask(12)};mask:${scoopMask(12)};-webkit-mask-size:51% 51%;mask-size:51% 51%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;
  opacity:0;transform:translate(-50%,-14px) scale(.94);transition:opacity .25s,transform .55s cubic-bezier(.34,1.56,.64,1)}
.bx-intro.bx-on{opacity:1;transform:translate(-50%,0) scale(1)}
.bx-intro.bx-warm{opacity:.01;transition:none}
.bx-intro>svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.bx-intro .seal{display:grid;place-items:center;flex:none;width:30px;height:30px;border-radius:50%;font:700 15px/1 "LXGW WenKai",serif;font-style:normal;color:#14213f;text-shadow:none;
  background:radial-gradient(circle at 34% 28%,rgba(255,255,255,.6),rgba(255,255,255,0) 58%),var(--acc);box-shadow:0 0 14px var(--acc)}
.bx-intro .nm{font:400 30px/1 "Ma Shan Zheng",serif;color:var(--acc);letter-spacing:.04em}
.bx-intro .tip{padding-left:13px;border-left:1px solid rgba(214,226,255,.26);font:500 18px/1.25 "LXGW WenKai",serif;color:#F3EFE7}
.bx-mark{position:absolute;left:0;top:0;transform:translate(-50%,-100%);display:flex;align-items:center;gap:7px;padding:4px 5px 4px 12px;border-radius:999px;white-space:nowrap;
  background:rgba(20,33,66,.76);box-shadow:inset 0 0 0 1.5px var(--mc),0 6px 14px rgba(0,0,0,.28);opacity:0;transition:opacity .3s}
.bx-mark.bx-on{opacity:1}
.bx-mark::after{content:"";position:absolute;left:50%;top:100%;width:2px;height:9px;margin-left:-1px;background:linear-gradient(var(--mc),rgba(0,0,0,0))}
.bx-mark.new{background:rgba(20,33,66,.86);box-shadow:inset 0 0 0 2px var(--mc),0 0 16px var(--mc),0 6px 14px rgba(0,0,0,.28)}
.bx-mark.under{transform:translate(-50%,0)}.bx-mark.under::after{top:auto;bottom:100%;background:linear-gradient(rgba(0,0,0,0),var(--mc))}
.bx-mark i{font:700 13px/1 "LXGW WenKai",serif;font-style:normal;color:var(--mc)}
.bx-mark b{font:400 20px/1 "Ma Shan Zheng",serif;color:#FFF1DE;letter-spacing:.06em}
.bx-mark em{display:grid;place-items:center;min-width:24px;height:24px;padding:0 4px;box-sizing:border-box;border-radius:999px;font:600 17px/1 "Cormorant Garamond",serif;font-style:normal;color:#1e1206;background:var(--mc);text-shadow:none}
.bx-pause{position:absolute;inset:0;z-index:60;display:grid;place-items:center;background:rgba(10,14,26,.46);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);opacity:0;pointer-events:none;transition:opacity .25s}
.bx-pause.bx-on{opacity:1;pointer-events:auto}.bx-pause.bx-warm{opacity:.01;transition:none}
.bx-pause .pp{position:relative;width:340px;padding:26px 30px 30px;display:flex;flex-direction:column;align-items:center;gap:14px;
  background:linear-gradient(160deg,rgba(28,46,90,.82),rgba(20,33,66,.7));backdrop-filter:blur(14px) saturate(1.15);-webkit-backdrop-filter:blur(14px) saturate(1.15);
  -webkit-mask:${scoopMask(18)};mask:${scoopMask(18)};-webkit-mask-size:51% 51%;mask-size:51% 51%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat;
  transform:scale(.9) translateY(10px);transition:transform .5s cubic-bezier(.34,1.56,.64,1)}
.bx-pause.bx-on .pp{transform:none}
.bx-pause .pp>svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;pointer-events:none}
.bx-pause .tt{font:400 40px/1 "Ma Shan Zheng",serif;letter-spacing:.3em;margin:0 -.3em 8px 0;color:#F3EFE7;text-shadow:0 2px 10px rgba(0,0,0,.4)}
.bx-pause .row{display:flex;gap:12px;width:100%}
.bx-pause .row button{flex:1}.bx-pause .menu>button{flex:none;width:100%}
.bx-pause button{flex:none;height:52px;border:0;border-radius:26px;cursor:pointer;font:400 21px/1 "ZCOOL XiaoWei","LXGW WenKai",serif;letter-spacing:.2em;color:#F3EFE7;
  background:rgba(14,24,50,.55);box-shadow:inset 0 0 0 1px rgba(214,226,255,.32);transition:transform .4s cubic-bezier(.34,1.56,.64,1),box-shadow .25s,background-color .25s}
.bx-pause button:hover{transform:translateY(-2px);background:rgba(24,38,76,.75);box-shadow:inset 0 0 0 1px rgba(255,230,190,.6),0 8px 20px rgba(0,0,0,.3)}
.bx-pause button:active{transform:scale(.95);transition-duration:.08s}
.bx-pause button.hot{height:58px;font-size:24px;color:#FFF6EA;background:radial-gradient(ellipse at 40% 20%,#F2A55C,#E58B3E 50%,#C2562A);
  box-shadow:inset 0 0 0 1px rgba(255,240,220,.4),0 0 0 5px rgba(229,139,62,.14),0 10px 26px rgba(194,86,42,.4)}
.bx-pause .ask{display:none;width:100%;flex-direction:column;align-items:center;gap:16px}
.bx-pause .ask p{margin:0;font:500 17px/1.5 "LXGW WenKai",serif;color:#E6E9F2;text-align:center}
.bx-pause.asking .ask{display:flex}.bx-pause.asking .menu{display:none}
.bx-pause .menu{display:flex;flex-direction:column;gap:12px;width:100%}
`;
  document.head.append(s);
}

// ---------------------------------------------------------------- 模型：先占位，GLB 到了再换
const loader = new GLTFLoader();
const MODEL_CACHE = {};
function b64ToBuf(b64) { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }
// 新瓷器（11-30，灯笼尊、青花大盘）正式模型还没做：不去找 pc_<器型>.glb（省得 404），用 placeholderPorcelain 的占位。模型到了从这里删掉
const PC_NO_MODEL = new Set(['pc_denglongzun', 'pc_qinghuapan']);
function loadGLB(name) {
  if (MODEL_CACHE[name]) return MODEL_CACHE[name];
  const reg = (window.BXY.ModelData || {})[name];
  if (!reg && PC_NO_MODEL.has(name)) return (MODEL_CACHE[name] = Promise.resolve(null));
  MODEL_CACHE[name] = new Promise(res => {
    const ok = g => res(g), bad = () => res(null);
    if (reg) loader.parse(b64ToBuf(reg), '', ok, bad);
    else if (location.protocol.startsWith('http')) loader.load(`assets/models/${name}.glb`, ok, undefined, bad);
    else res(null);
  });
  return MODEL_CACHE[name];
}
function glazeMat(glaze, tex) {
  const g = GLAZE[glaze];
  const m = new THREE.MeshPhysicalMaterial({ color: g ? g.col : '#e9e3d6', roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.55 });
  if (glaze === 'qinghua' && tex) { m.map = tex; m.color.set('#ffffff'); }
  return m;
}
const PROFILES = {   // 占位的回转体轮廓（半径, 高），米；GLB 到了就不用
  vase: [[0, 0], [0.1, 0], [0.13, 0.13], [0.19, 0.33], [0.2, 0.46], [0.16, 0.56], [0.07, 0.63], [0.06, 0.68], [0.075, 0.7], [0.05, 0.7]],
  bulb: [[0, 0], [0.1, 0], [0.18, 0.12], [0.22, 0.26], [0.19, 0.4], [0.07, 0.48], [0.05, 0.66], [0.07, 0.7], [0.05, 0.7]],
  jar: [[0, 0], [0.13, 0], [0.2, 0.15], [0.23, 0.35], [0.18, 0.48], [0.12, 0.52], [0.13, 0.6], [0.04, 0.66], [0, 0.68]],
  // 11-30 新瓷器占位：灯笼尊（直筒圆肩、短颈撇口、圈足，像灯笼）、青花大盘（浅盘、折沿）
  lantern: [[0, 0], [0.12, 0], [0.125, 0.03], [0.115, 0.045], [0.17, 0.09], [0.2, 0.16], [0.205, 0.3], [0.19, 0.4], [0.14, 0.46], [0.085, 0.49], [0.08, 0.54],
    [0.095, 0.58], [0.105, 0.6], [0.09, 0.6], [0, 0.57]],
  pan: [[0, 0], [0.1, 0], [0.11, 0.012], [0.24, 0.032], [0.31, 0.055], [0.33, 0.07], [0.315, 0.072], [0.25, 0.048], [0.11, 0.026], [0, 0.024]]
};
const KIND_PROFILE = { meiping: 'vase', tianqiuping: 'bulb', yuhuchun: 'bulb', hulu: 'bulb', jingping: 'bulb', jiangjunguan: 'jar', denglongzun: 'lantern' };
let panRingTex = null;
function panRings() {     // 青花大盘占位的盘面：沿车削剖面一圈圈青花带（中心一团、内圈、折沿两道）
  if (panRingTex) return panRingTex;
  const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#f3f1ea'; g.fillRect(0, 0, 4, 256);
  g.fillStyle = '#2b4f9a';
  for (const [a, b] of [[0, 34], [52, 60], [96, 150], [168, 176], [200, 214], [236, 256]]) g.fillRect(0, a, 4, b - a);
  panRingTex = new THREE.CanvasTexture(c); panRingTex.colorSpace = THREE.SRGBColorSpace;
  return panRingTex;
}
function placeholderPorcelain(kind, glaze, place) {
  const grp = new THREE.Group();
  const m = glazeMat(glaze);
  if (kind === 'xianglu') {
    const pts = [[0, 0.12], [0.18, 0.13], [0.25, 0.26], [0.23, 0.36], [0.24, 0.4], [0.19, 0.4], [0, 0.32]].map(p => new THREE.Vector2(p[0], p[1]));
    grp.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 32), m));
    for (let i = 0; i < 3; i++) {
      const a = -Math.PI / 2 + (i - 1) * 2.1;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.024, 0.16, 10), m);
      leg.position.set(Math.cos(a) * 0.16, 0.08, Math.sin(a) * 0.16); grp.add(leg);
    }
  } else if (kind === 'cishi') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.3), m); base.position.y = 0.05; grp.add(base);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 14), m); body.scale.set(1, 1.25, 0.9); body.position.y = 0.3; grp.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 14), m); head.position.set(0.08, 0.52, 0); grp.add(head);
  } else if (kind === 'qinghuapan') {
    // 青花大盘占位（11-30，正式模型没到）：一只大盘斜靠在矮木架上，从上往下看得到盘面；盘面一圈圈青花带
    // 先按盘面朝 +z 搭，整组转到朝 +x（和正式模型一样以东为正面）；摆上时 FIXED_FACE 固定转朝南，盘面就对着镜头
    const pg = new THREE.Group(); pg.rotation.y = Math.PI / 2; grp.add(pg);
    const wood = new THREE.MeshStandardMaterial({ color: '#5a3a24', roughness: 0.6 });
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.2), wood); foot.position.y = 0.075; pg.add(foot);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.04), wood); back.position.set(0, 0.2, -0.09); back.rotation.x = -0.5; pg.add(back);
    const pm = glazeMat(glaze); pm.map = panRings(); pm.color.set('#ffffff');
    const plate = new THREE.Mesh(new THREE.LatheGeometry(PROFILES.pan.map(p => new THREE.Vector2(p[0], p[1])), 48), pm);
    plate.rotation.x = 0.95; plate.position.set(0, 0.36, -0.03); pg.add(plate);    // 往后仰：盘面朝上偏前（镜头 57° 俯看）
  } else {
    const prof = PROFILES[KIND_PROFILE[kind] || 'vase'];
    const sh = place === 'high' ? 0.05 : 0;
    const v = new THREE.Mesh(new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1] + sh)), 40), m); grp.add(v);
    if (sh) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.135, sh, 32), new THREE.MeshStandardMaterial({ color: '#3a2216', roughness: 0.5 }));
      st.position.y = sh / 2; grp.add(st);
    }
  }
  grp.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return grp;
}
function placeholderEnemy(kind) {
  const grp = new THREE.Group(), parts = {};
  const ice = new THREE.MeshPhysicalMaterial({ color: '#1aa3dc', roughness: 0.15, clearcoat: 1, emissive: '#0c5f88', emissiveIntensity: 0.35 });
  if (kind === 'youshuang') {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2), ice); body.scale.set(1, 1.35, 0.9); grp.add(body); parts.body = body;
    for (const [x, z, h] of [[0, 0, 0.26], [0, 0.11, 0.18], [0, -0.11, 0.18]]) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.045, h, 6), ice); c.position.set(x, 0.24 + h / 2 - 0.04, z); body.add(c);
    }
    const mist = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.27, 32), new THREE.MeshBasicMaterial({ color: '#2f7f9c', transparent: true, opacity: 0.45 }));
    mist.rotation.x = -Math.PI / 2; mist.position.y = 0.01; grp.add(mist);
  } else if (kind === 'feihuiya') {
    const fly = new THREE.Group(); fly.position.y = 1.6; grp.add(fly); parts.fly = fly;
    const ash = new THREE.MeshStandardMaterial({ color: '#3b4049', roughness: 0.9 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), ash); body.scale.set(1.2, 0.65, 0.65); fly.add(body);
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.z = s * 0.04; fly.add(w); parts['wing' + s] = w;
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.42), ash); plate.position.z = s * 0.22; w.add(plate);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.035, 0.08), ice); tip.position.z = s * 0.45; w.add(tip);
    }
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.28, 24), new THREE.MeshBasicMaterial({ color: '#4a5468', transparent: true, opacity: 0.35 }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.01; grp.add(shadow);
  } else if (kind === 'suibingtuan' || kind === 'suibing') {
    // 新寒潮（11-29 晚）的调试占位，照设定图 E4 乙：冰晶刺球 + 一圈碎碗瓷片；碎冰是一片瓷片拖一束冰刺。正式模型到了就换
    const shard = new THREE.MeshStandardMaterial({ color: '#d9dcdf', roughness: 0.55 }), shardDk = new THREE.MeshStandardMaterial({ color: '#8f979e', roughness: 0.7 });
    const iceF = new THREE.MeshPhysicalMaterial({ color: '#56c4f0', roughness: 0.12, clearcoat: 1, emissive: '#0d6c99', emissiveIntensity: 0.35, flatShading: true });
    const eyeM = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    if (kind === 'suibingtuan') {
      const body = new THREE.Group(); body.position.y = 0.27; grp.add(body); parts.body = body;
      body.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.19, 0), iceF));
      const dirs = [[1, 0.3, 0.6], [1, 0.2, -0.7], [-0.7, 0.5, 0.8], [-0.8, 0.4, -0.6], [0.1, 1, 0.2], [0.2, -0.6, 1], [0.1, -0.5, -1], [-1, -0.3, 0]];
      dirs.forEach(([x, y, z], i) => {
        const d = new THREE.Vector3(x, y, z).normalize();
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.035, 0.11), i % 3 ? shard : shardDk);
        p.position.copy(d.clone().multiplyScalar(0.2)); p.lookAt(d.clone().multiplyScalar(2)); p.rotateX(Math.PI / 2); body.add(p);
      });
      for (const z of [-0.06, 0.06]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), eyeM); e.position.set(0.18, 0.04, z); body.add(e); }
    } else {
      const body = new THREE.Group(); body.position.y = 0.07; grp.add(body); parts.body = body;
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.09, 0.13), shard); p.rotation.z = -0.3; p.position.x = 0.04; body.add(p);
      for (const [z, y, l] of [[0, 0.01, 0.2], [0.04, 0.03, 0.15], [-0.04, 0.02, 0.15]]) {
        const c = new THREE.Mesh(new THREE.ConeGeometry(0.025, l, 5), iceF); c.rotation.z = Math.PI / 2; c.position.set(-0.01 - l / 2, y, z); body.add(c);
      }
      for (const z of [-0.03, 0.03]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), eyeM); e.position.set(0.095, 0.02, z); body.add(e); }
    }
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(kind === 'suibing' ? 0.1 : 0.26, 24), new THREE.MeshBasicMaterial({ color: '#4a5468', transparent: true, opacity: 0.3, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.006; grp.add(shadow);
  } else if (kind === 'shuangling') {
    // 调试占位，照设定图 E5 甲：一片平檐瓦，下面横挂三只冰铃，悬空
    const fl = new THREE.Group(); fl.position.y = 0.42; grp.add(fl); parts.fly = fl;
    const tile = new THREE.MeshStandardMaterial({ color: '#7d858c', roughness: 0.75 }), snowM = new THREE.MeshStandardMaterial({ color: '#f4f2f0', roughness: 0.9 });
    const eave = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.5), tile); eave.position.y = 0.22; fl.add(eave);
    for (let i = -2; i <= 2; i++) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.17, 10), tile); c.rotation.z = Math.PI / 2; c.position.set(0, 0.255, i * 0.1); fl.add(c); }
    const sn = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, 0.46), snowM); sn.position.y = 0.29; fl.add(sn);
    const bellM = new THREE.MeshPhysicalMaterial({ color: '#9fdcf5', roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.9, emissive: '#1b7fae', emissiveIntensity: 0.25, flatShading: true });
    const tongueM = new THREE.MeshBasicMaterial({ color: '#dff8ff' });
    const prof = [[0.001, 0.0], [0.07, 0.0], [0.075, 0.02], [0.06, 0.06], [0.045, 0.11], [0.02, 0.135], [0.001, 0.14]].map(p => new THREE.Vector2(p[0], p[1]));
    parts.bells = [];
    for (const z of [-0.16, 0, 0.16]) {
      const b = new THREE.Group(); b.position.set(0, 0.2, z); fl.add(b); parts.bells.push(b);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 6), tile); cord.position.y = -0.025; b.add(cord);
      const bell = new THREE.Mesh(new THREE.LatheGeometry(prof, 8), bellM); bell.position.y = -0.19; b.add(bell);
      const tg = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), tongueM); tg.position.y = -0.2; b.add(tg);
    }
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.24, 24), new THREE.MeshBasicMaterial({ color: '#4a5468', transparent: true, opacity: 0.28, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.006; grp.add(shadow);
  } else if (kind === 'niwa' || kind === 'linpi' || kind === 'sunjiang' || kind === 'xu_e') {
    // 第二关春潮的调试占位（11-29 夜）：只为看清机制，正式模型等建模
    const mud = new THREE.MeshStandardMaterial({ color: '#6b5236', roughness: 0.9 }), mudL = new THREE.MeshStandardMaterial({ color: '#8d7350', roughness: 0.85 });
    const eyeM = new THREE.MeshBasicMaterial({ color: '#f4ecd8' });
    const body = new THREE.Group(); grp.add(body); parts.body = body;
    if (kind === 'niwa') {             // 泥蛙：扁圆泥团 + 两只鼓眼
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 14), mud); b.scale.set(1.15, 0.7, 1); b.position.y = 0.14; body.add(b);
      for (const z of [-0.08, 0.08]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), mudL); e.position.set(0.1, 0.27, z); body.add(e); const p = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), eyeM); p.position.set(0.14, 0.28, z); body.add(p); }
    } else if (kind === 'linpi') {     // 淋坯：滴泥的歪坯罐
      const pts = [[0.001, 0], [0.17, 0], [0.22, 0.12], [0.2, 0.3], [0.12, 0.42], [0.13, 0.48], [0.001, 0.48]].map(p => new THREE.Vector2(p[0], p[1]));
      const b = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), mudL); b.rotation.z = 0.12; body.add(b);
      for (const [x, z] of [[0.15, 0.08], [-0.05, 0.17], [0.02, -0.18]]) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), mud); d.scale.y = 1.6; d.position.set(x, 0.1, z); body.add(d); }
      for (const z of [-0.06, 0.06]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), eyeM); e.position.set(0.19, 0.3, z); body.add(e); }
    } else if (kind === 'sunjiang') {  // 笋将：一层层笋壳，长一节高一截（每帧按节数缩放）
      const shell = new THREE.MeshStandardMaterial({ color: '#8a6a3a', roughness: 0.8 }), tip = new THREE.MeshStandardMaterial({ color: '#9fbf5a', roughness: 0.7 });
      for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.26 - i * 0.05, 0.3, 10), i === 3 ? tip : shell); c.position.y = 0.15 + i * 0.17; body.add(c); }
      for (const z of [-0.07, 0.07]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), eyeM); e.position.set(0.19, 0.3, z); body.add(e); }
    } else {                           // 絮蛾：一团白絮 + 两片薄翅，飞
      const fly = new THREE.Group(); fly.position.y = 1.5; grp.add(fly); parts.fly = fly;
      const fluff = new THREE.MeshStandardMaterial({ color: '#f3efe4', roughness: 1 });
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), fluff); b.scale.set(1.3, 0.8, 0.8); fly.add(b);
      for (const s of [-1, 1]) {
        const w = new THREE.Group(); fly.add(w); parts['wing' + s] = w;
        const plate = new THREE.Mesh(new THREE.CircleGeometry(0.16, 12), new THREE.MeshStandardMaterial({ color: '#e9e1cf', roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
        plate.rotation.x = -Math.PI / 2; plate.position.z = s * 0.16; w.add(plate);
      }
    }
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(kind === 'xu_e' ? 0.16 : 0.26, 24), new THREE.MeshBasicMaterial({ color: '#4a5468', transparent: true, opacity: 0.3, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.006; grp.add(shadow);
  } else {
    const clay = new THREE.MeshStandardMaterial({ color: '#646d74', roughness: 0.85 });
    let y = 0.13;
    for (const [r, h] of [[0.235, 0.195], [0.25, 0.195], [0.232, 0.19]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24), clay); c.position.y = y + h / 2; grp.add(c); y += h; }
    const core = new THREE.Mesh(new THREE.CircleGeometry(0.19, 24), new THREE.MeshBasicMaterial({ color: '#7fe4ff' })); core.rotation.x = -Math.PI / 2; core.position.y = y + 0.005; grp.add(core);
    const shell = new THREE.Group(); grp.add(shell); parts.shell = shell;
    for (const [x, y2, z, r] of [[0, 0.47, 0.3, 0.1], [0, 0.47, -0.3, 0.1], [0.12, 0.25, 0.33, 0.11], [0.12, 0.25, -0.33, 0.13]]) {
      const c = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), ice); c.position.set(x, y2, z); shell.add(c);
    }
  }
  grp.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  return { obj: grp, parts };
}

// 环境反光用的天空：一个大球，顶上淡蓝、地平线暖白、底下雪白，西南方向一块暖光（太阳）
function skyEnv() {
  const s = new THREE.Scene();
  const g = new THREE.SphereGeometry(10, 48, 24), col = [], c = new THREE.Color();
  const top = new THREE.Color('#9fb8e0'), hor = new THREE.Color('#f3ece2'), bot = new THREE.Color('#e8e2da');
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 10;
    if (y > 0) c.copy(hor).lerp(top, Math.pow(y, 0.6)); else c.copy(hor).lerp(bot, Math.min(1, -y * 3));
    col.push(c.r * 0.42, c.g * 0.42, c.b * 0.42);      // 只当反光和一点环境光用，别把颜色冲淡
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const sunP = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe2c0').multiplyScalar(2.2) }));
  sunP.position.copy(SUN_TO).multiplyScalar(9); s.add(sunP);
  return s;
}

// ---------------------------------------------------------------- 托盘（界面对话的 BXY.UI.Tray 不在时的简版）
function miniTray(host, units, H) {
  const el = document.createElement('div'); el.className = 'bx-mini-tray'; host.append(el);
  const S = {}; let fire = 0;
  units.forEach(u => {
    const c = document.createElement('div'); c.className = 'c'; c.style.backgroundImage = `url(${u.card})`; c.innerHTML = `<b>${u.cost}</b>`;
    el.append(c); S[u.uid] = { u, c, state: 'ready', cost: u.cost };
    c.addEventListener('pointerdown', e => {
      if (S[u.uid].state !== 'ready' || fire < S[u.uid].cost) return;
      e.preventDefault(); H.onDragStart && H.onDragStart(u.uid);
      const mv = ev => H.onDragMove && H.onDragMove(u.uid, ev.clientX, ev.clientY);
      const up = ev => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); const ok = H.onDrop && H.onDrop(u.uid, ev.clientX, ev.clientY); if (!ok && H.onCancel) H.onCancel(u.uid); };
      addEventListener('pointermove', mv); addEventListener('pointerup', up);
    });
  });
  const refresh = () => Object.values(S).forEach(s => { s.c.className = 'c ' + s.state + (s.state === 'ready' && fire < s.cost ? ' poor' : ''); s.c.querySelector('b').textContent = s.cost; });
  return {
    setFire(n) { fire = n; refresh(); }, setState(uid, st) { S[uid].state = st; refresh(); }, setCooldown() {}, setCost(uid, n) { S[uid].cost = n; refresh(); },
    flash() {}, destroy() { el.remove(); }
  };
}

// ---------------------------------------------------------------- 挂载
function mount(container, opts) {
  css();
  const levelId = opts.levelId || '1-1';
  const map = window.BXY.MapData[levelId];
  const team = opts.team || [];
  const S = Sim.create(map, levelId, team, { seed: (Date.now() & 0xffff) || 7, withPending: !!opts.withPending });   // withPending：调试时让模型还没做好的新寒潮也出
  const sfx = (n) => { try { window.BXY.UI && window.BXY.UI.sfx && window.BXY.UI.sfx(n); } catch (e) { /* 没声音也照常 */ } };

  // DOM
  const root = document.createElement('div'); root.className = 'bx-battle';
  const stage = document.createElement('div'); stage.className = 'bx-stage';
  const bg = document.createElement('img'); bg.className = 'bx-bg'; bg.alt = '';
  if (BG_OF[levelId]) bg.src = BG_OF[levelId]; else bg.style.display = 'none';
  const cam = map.CAM || CAM;          // 镜头按关卡（第二关 map_l2.js 带 CAM；第一关用上面那个）
  const layer = document.createElement('div'); layer.className = 'bx-layer';
  const hud = document.createElement('div'); hud.className = 'bx-hud';
  hud.innerHTML = `<div class="left">${levelId === '1-2' ? '春潮' : '寒潮'} <b class="foes">0</b> / ${S.foeTotal}</div>
    <div class="top"><span class="wave">第 1 / ${S.waveMax} 波</span><span class="fires"></span></div>
    <div class="ctl"><button class="spd" title="倍速">×1</button><button class="pause" title="暂停（空格）">暂停</button></div>
    <div class="dp"><b>0</b><span>薪火</span></div><div class="bx-banner"></div>`;
  const firesEl = hud.querySelector('.fires');
  for (let i = 0; i < S.C.fires; i++) firesEl.append(document.createElement('i'));
  stage.append(bg, layer, hud);
  const trayHost = document.createElement('div'); trayHost.className = 'bx-tray-host';
  root.append(stage, trayHost);
  container.append(root);

  // three
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.35;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.insertBefore(renderer.domElement, layer);
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(skyEnv(), 0.02).texture;   // 釉面的环境反光：上面淡蓝的天、下面暖白的雪，和场景一致
  const camera = new THREE.PerspectiveCamera(cam.fov, 16 / 9, 0.1, 100);
  camera.position.set(...cam.pos);
  camera.rotation.set(-cam.pitch * Math.PI / 180, 0, 0);
  // 瓷器出手、技能、冰甲的三维特效。floorAt 给特效落地、摊釉用（直接读地图：高台 PLAT_H，其余 0；不用下面的 tileH，warm 时它还没定义）；
  // bgUrl 给地面补光取底图颜色，没底图的关卡传 null 就不补
  const pfx = createPorcelainFx(scene, camera, { floorAt: (x, z) => (map.MAP[Math.floor(z)] && map.MAP[Math.floor(z)][Math.floor(x)] === 'H') ? PLAT_H : 0, bgUrl: BG_OF[levelId] || null });
  scene.add(new THREE.HemisphereLight('#c9d6ee', '#efe6da', 0.9));
  const sun = new THREE.DirectionalLight('#ffd6ae', 2.6);
  const mc = levelId === '1-1' ? [6, 4] : [map.W / 2, map.H / 2], sh = Math.max(9, Math.ceil(Math.max(map.W, map.H) * 0.62));   // 第一关照旧
  sun.position.copy(SUN_TO).multiplyScalar(20).add(new THREE.Vector3(mc[0], 0, mc[1]));
  sun.target.position.set(mc[0], 0, mc[1]);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -sh, right: sh, top: sh, bottom: -sh, near: 1, far: 50 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.035;                       // 曲面自遮挡的黑斑（shadow acne）
  scene.add(sun, sun.target);
  pfx.warm(renderer);                                  // 灯都放好了再把特效的着色器先编好，免得第一下出手卡一帧
  pfx.prepare(team.map(u => ({ kind: u.kind, glaze: u.glaze })));   // 本局队伍要用的碎瓷花纹先下载、到了就传上显卡（11-30）
  const spring = createSpringState();                  // 第二关春潮：sim 事件先接成状态，口子见 fx_spring.js 开头（11-30，画面等用户确认链路图）
  // 第二关春潮的三维画面挂在状态层的口子上（特效对话 11-30 夜，用户确认了链路图；画面在 fx_spring3d.js）
  const SPR = pfx.spring;
  if (S.rain && S.rain.length) {        // 春雨：路面湿、雨丝、水洼涟漪；天暗用背景上一层压暗（在三维画布下面），太阳和天光跟着暗
    const road = new Map();
    for (const r of [...Object.values(map.ROUTES || {}), ...(map.SPROUTS || []).map(s => s.route)]) for (const c of r) road.set(c[0] + ',' + c[1], c);
    SPR.setup({ road: [...road.values()], W: map.W, H: map.H });
  }
  const rainShade = document.createElement('div'), rainFlash = document.createElement('div');
  rainShade.style.cssText = 'position:absolute;inset:0;pointer-events:none;background:#1b2531;opacity:0';
  rainFlash.style.cssText = 'position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 70%,#e6eef8,rgba(230,238,248,0) 70%);opacity:0';
  bg.after(rainShade, rainFlash);
  const hemi = scene.children.find(o => o.isHemisphereLight), sun0 = sun.intensity, hemi0 = hemi ? hemi.intensity : 0;
  let thunderAt = -99;
  spring.on('rain', o => { if (o.phase === 'warn') thunderAt = S.t; });
  spring.on('rainTick', lv => {
    SPR.rain(lv);
    const th = S.t - thunderAt, bolt = (th > 0.5 && th < 0.75 ? Math.sin((th - 0.5) / 0.25 * Math.PI) : 0) + (th > 0.85 && th < 1.25 ? 0.6 * Math.sin((th - 0.85) / 0.4 * Math.PI) : 0);   // 闷雷：地上淡淡闪两下
    rainShade.style.opacity = (0.34 * lv.dark * (1 - 0.5 * bolt)).toFixed(3);
    rainFlash.style.opacity = (0.16 * bolt).toFixed(3);
    sun.intensity = sun0 * (1 - 0.42 * lv.dark); if (hemi) hemi.intensity = hemi0 * (1 - 0.25 * lv.dark + 0.3 * bolt);
  });
  if (S.spawns.some(sp => S.C.enemies[sp.kind] && S.C.enemies[sp.kind].fireShare)) SPR.seedSetup(new THREE.Vector3(map.G[0] + 0.5, 1.05, map.G[1] + 0.7));   // 絮蛾：窑门上方三瓣火种
  spring.on('damp', (w, o) => { if (o.phase === 'off') SPR.dampOff(w.uid, o.reason); });
  spring.on('sprout', (sp, o) => {
    const wv = o.w && wareViews.get(o.w.uid);
    SPR.sprout(sp.id, o.phase, { c: new THREE.Vector3(sp.cell[0] + 0.5, tileH(sp.cell), sp.cell[1] + 0.5), dur: o.dur, ware: wv ? wv.obj : null, rest: o.w ? () => worldOfWare(o.w)[1] : null });
    if (o.phase === 'out') shake = Math.max(shake, 0.2);
  });
  spring.on('sproutTick', (sp, o) => SPR.sproutTick(sp.id, o));
  spring.on('share', (kind, o) => SPR.seedLeak({ from: new THREE.Vector3(map.G[0] + 0.5, 0.5, map.G[1] + 0.5), n: o.n, of: o.of, lost: o.lost }));
  // 接影子：地面一大片，高台每格一块（ShadowMaterial：只显影子，别的透明，下面的背景图露出来）
  const shMat = new THREE.ShadowMaterial({ opacity: 0.28 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(map.W + 4, map.H + 4), shMat);
  ground.rotation.x = -Math.PI / 2; ground.position.set(map.W / 2, 0.002, map.H / 2); ground.receiveShadow = true; scene.add(ground);
  for (let y = 0; y < map.H; y++) for (let x = 0; x < map.W; x++) if (map.MAP[y][x] === 'H') {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.88), shMat); p.rotation.x = -Math.PI / 2; p.position.set(x + 0.5, PLAT_H + 0.003, y + 0.5); p.receiveShadow = true; scene.add(p);
  }
  // 没有背景图的关卡（第二关还没渲）：按地图符号铺调试格子，只为能开打看机制
  if (!BG_OF[levelId]) {
    stage.style.background = '#2b3326';
    const TILE = { '.': ['#c8b48e', 0], H: ['#93a07c', PLAT_H], '#': ['#56704c', 0.02], '~': ['#4f84a8', -0.02], K: ['#7f5638', 0.5], G: ['#d0542a', 0.06], P: ['#b03a2e', 0.04], D: ['#b03a2e', 0.04], Z: ['#b03a2e', 0.04] };
    const mats = {};
    for (let y = 0; y < map.H; y++) for (let x = 0; x < map.W; x++) {
      const [col, h] = TILE[map.MAP[y][x]] || ['#444', 0];
      const m = mats[col] || (mats[col] = new THREE.MeshStandardMaterial({ color: col, roughness: 0.95 }));
      const hh = Math.max(0.02, h);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.96, hh, 0.96), m); b.position.set(x + 0.5, (h < 0 ? h : 0) + hh / 2 - 0.02, y + 0.5); b.receiveShadow = true; scene.add(b);
    }
    for (const sp of (S.C.sprouts || [])) {     // 冒笋点：一直标着一圈嫩绿
      const m = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.42, 32), new THREE.MeshBasicMaterial({ color: '#9fdc4a', transparent: true, opacity: 0.85, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(sp.cell[0] + 0.5, 0.025, sp.cell[1] + 0.5); scene.add(m);
    }
  }
  // 格子高亮：能放的格子（金）、要放的那格（亮白）、攻击范围（青花蓝，呼吸）、范围里有寒潮（铜红）、治疗范围（影青绿）
  const hiGroup = new THREE.Group(); scene.add(hiGroup);
  const hiGeo = new THREE.PlaneGeometry(0.9, 0.9);
  const mkCellTex = fillA => {  // 圆角方块：里面半透明，边一圈实的，颜色由材质染
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const rr = (i, r) => { g.beginPath(); g.roundRect(i, i, 64 - 2 * i, 64 - 2 * i, r); };
    rr(4, 9); g.fillStyle = `rgba(255,255,255,${fillA})`; g.fill();
    rr(5, 8); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const cellTex = mkCellTex(0.42), solidTex = mkCellTex(0.72);
  const cellMat = (color, opacity, tex) => new THREE.MeshBasicMaterial({ map: tex || cellTex, color, transparent: true, opacity, depthWrite: false });
  // 高台和雪是白的：金色要偏深才看得见
  const hiMat = { ok: cellMat('#eaa53a', 0.85), hover: cellMat('#ff9a1f', 1, solidTex), range: cellMat('#3f86ff', 0.9),
    hot: cellMat('#ff4d2e', 1), heal: cellMat('#3fcf8e', 0.9),
    bigDim: cellMat('#cfe0ff', 0.45), big: cellMat('#4fc3ff', 0.95) };   // 11-30 长焰、拉坯的大范围：没攒满淡淡一层，攒满了亮起来（范围变大）
  const tileH = c => (map.MAP[c[1]] && map.MAP[c[1]][c[0]] === 'H') ? PLAT_H : 0;
  function showCells(cells, mat) {
    const out = [];
    for (const c of cells) { const q = new THREE.Mesh(hiGeo, mat); q.rotation.x = -Math.PI / 2; q.position.set(c[0] + 0.5, tileH(c) + 0.012, c[1] + 0.5); q.renderOrder = 2; hiGroup.add(q); out.push(q); }
    return out;
  }
  let rangeShown = [];          // 正在显示的攻击范围格：[{ q, key, heal }]，每帧看有没有寒潮站在上面
  const clearCells = () => { while (hiGroup.children.length) hiGroup.remove(hiGroup.children[0]); rangeShown = []; };
  const ckey = c => c[0] + ',' + c[1];
  function showRange(cell, role, face, skip, kind) {      // skip：这些格子不画（比如要放的那格自己）；kind：器型（梅瓶是一条直线）
    const heal = role === 'medic', sk = new Set((skip || []).map(ckey));
    const cells = Sim.rangeCells(cell, role, face, kind).filter(c => !sk.has(ckey(c)) && map.MAP[c[1]] && map.MAP[c[1]][c[0]] !== undefined);
    showCells(cells, heal ? hiMat.heal : hiMat.range).forEach((q, i) => rangeShown.push({ q, key: ckey(cells[i]), heal }));
    return cells;
  }
  // 长焰（灯笼尊）、拉坯（青花大盘）攒满后那一下打的大范围（11-30 新瓷器）。big：格子；owner：已上场的那件（每帧看攒没攒满），
  // 没有 owner（拖卡、选朝向时）就一直淡着。和普通范围重叠的格子不再画
  const bigOffsOf = u => { const K = S.C.kinds[u.kind], s = (K && K.skill && S.C.skillsById[K.skill]) || S.C.skills[u.role]; return (s && s.big) || null; };   // 同 sim.js skillOfUnit：器型没有就用职业的（拉坯挂在剑客上）
  const rotOffs = (cell, face, offs) => { const [fx, fy] = Sim.FACES[face]; return offs.map(([dx, dy]) => [cell[0] + dx * fx - dy * fy, cell[1] + dx * fy + dy * fx]); };   // 同 sim.js offsCells
  function showBig(big, shown, owner) {
    if (!big) return;
    const own = new Set(shown.map(ckey));
    const cells = big.filter(c => !own.has(ckey(c)) && map.MAP[c[1]] && map.MAP[c[1]][c[0]] !== undefined);
    showCells(cells, hiMat.bigDim).forEach((q, i) => rangeShown.push({ q, key: ckey(cells[i]), big: owner || true }));
  }
  const showBigOf = (u, c, face) => { const o = bigOffsOf(u); if (o) showBig(rotOffs(c, face, o), Sim.rangeCells(c, u.role, face, u.kind).concat([c])); };
  // 默认朝向：范围里路最多的那个方向（治疗看能站瓷器的格子）
  function bestFace(cell, role, kind) {
    let best = 'E', n = -1;
    for (const f of ['E', 'S', 'W', 'N']) {
      const k = Sim.rangeCells(cell, role, f, kind).filter(c => { const t = map.MAP[c[1]] && map.MAP[c[1]][c[0]]; return role === 'medic' ? (t === '.' || t === '+' || t === 'H') : (t === '.' || t === '+'); }).length;
      if (k > n) { n = k; best = f; }
    }
    return best;
  }
  function updateRange(now) {   // 呼吸；有寒潮站着的格子变铜红
    if (!rangeShown.length) return;
    const k = 0.5 + 0.5 * Math.sin(now / 1000 * 3.4);
    hiMat.range.opacity = 0.7 + 0.3 * k; hiMat.heal.opacity = 0.7 + 0.3 * k; hiMat.hot.opacity = 0.85 + 0.15 * k;
    hiMat.big.opacity = 0.75 + 0.25 * k;
    const occ = new Set(S.foes.map(f => ckey(f.cell)));
    for (const r of rangeShown) {
      if (r.heal) continue;
      if (r.big) {                // 大范围：攒满了才算范围（亮、站了寒潮变铜红），没攒满淡着
        const full = r.big !== true && r.big.sp >= r.big.sk.cost;
        r.q.material = !full ? hiMat.bigDim : occ.has(r.key) ? hiMat.hot : hiMat.big;
      } else r.q.material = occ.has(r.key) ? hiMat.hot : hiMat.range;
    }
  }

  // 尺寸：16:9 舞台，装进容器（四周留黑边）
  let SW = 1600, SH = 900;
  function fit() {
    // 用缩放前的大小排版（界面对话的 #stage 是 1600×900 再整体 CSS 缩放）；清晰度按屏幕上实际的大小给
    const W0 = root.clientWidth || 1600, H0 = root.clientHeight || 900;
    const k = Math.min(W0 / 16, H0 / 9);
    SW = Math.floor(k * 16); SH = Math.floor(k * 9);
    Object.assign(stage.style, { width: SW + 'px', height: SH + 'px', left: Math.floor((W0 - SW) / 2) + 'px', top: Math.floor((H0 - SH) / 2) + 'px' });
    const shown = root.getBoundingClientRect().width / W0 || 1;
    renderer.setPixelRatio(Math.min(2.5, (window.devicePixelRatio || 1) * shown));
    renderer.setSize(SW, SH, false);
    camera.aspect = SW / SH; camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(fit); ro.observe(root); fit();

  // 屏幕坐标 ↔ 世界
  const v3 = new THREE.Vector3();
  function toScreen(x, y, z) { v3.set(x, y, z).project(camera); return [(v3.x + 1) / 2 * SW, (1 - v3.y) / 2 * SH]; }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pickCell(cx, cy, place) {
    const r = stage.getBoundingClientRect();
    ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const h = place === 'high' ? PLAT_H : 0;
    const t = (h - ray.ray.origin.y) / ray.ray.direction.y;
    if (!(t > 0)) return null;
    const p = ray.ray.at(t, new THREE.Vector3());
    const c = [Math.floor(p.x), Math.floor(p.z)];
    if (c[0] < 0 || c[1] < 0 || c[0] >= map.W || c[1] >= map.H) return null;
    return c;
  }

  // ---- 瓷器、寒潮的画面对象 ----
  const wareViews = new Map();   // uid -> {obj, bar, w}
  const foeViews = new Map();    // f.id -> {obj, parts, mixer, actions, bar, f, flash}
  const fxList = [];             // {update(dt) → false 时删掉}
  const texCache = {};
  function qinghuaTex(kind) {
    if (texCache[kind] !== undefined) return texCache[kind];
    const url = `assets/ui/porcelain/${kind}_qinghua.webp`;
    const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false;
    return (texCache[kind] = t);
  }
  const WARE_SCALE = { cishi: 1.45, xianglu: 1.3, jiangjunguan: 1.3, qinghuapan: 1.05 };   // 游戏里放大一点好认（台宽 0.88 米）；大盘直径 0.66，再放就出台子
  // 摆上时固定朝向（11-30）：青花大盘朝南，盘面对着镜头（镜头在南边往北俯看，朝北只看得到盘背）。
  // 剑客的范围是周围一圈、拉坯是周围两圈，四个朝向判定一样，所以剑客摆放时不弹选方向，直接按这个朝向放
  const FIXED_FACE = { qinghuapan: 'S' };
  const fixedFace = u => FIXED_FACE[u.kind] || (u.role === 'jianke' ? 'S' : null);
  function makeWareObj(u) {
    const holder = new THREE.Group();
    holder.scale.setScalar(WARE_SCALE[u.kind] || 1.25);
    const ph = placeholderPorcelain(u.kind, u.glaze, u.place); holder.add(ph);
    loadGLB('pc_' + u.kind).then(g => {
      if (!g || !holder.parent) return;
      const o = g.scene.clone(true);
      // 换釉放过：木架（材质名带 wood、节点名带 stand，如大盘的 pan_stand）、灯笼尊正面的开光窗（kaiguang，不放过换铜红时窗子会被盖成一片红）（11-30 总控转建模对话）
      o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; if (!/stand|wood|kaiguang/i.test((m.material.name || '') + ' ' + (m.name || ''))) m.material = glazeMat(u.glaze, u.glaze === 'qinghua' ? (m.material.map || qinghuaTex(u.kind)) : null); } });
      if (u.place !== 'high') o.traverse(m => { if (m.isMesh && /stand/i.test(m.name)) m.visible = false; });
      holder.remove(ph); holder.add(o);
    });
    return holder;
  }
  function makeFoeObj(f) {
    const v = placeholderEnemy(f.kind);
    const holder = new THREE.Group(); holder.add(v.obj);
    const rec = { obj: holder, parts: v.parts, f, mixer: null, actions: null, flash: 0, bob: Math.random() * 6 };
    const gname = 'en_' + f.kind;          // 模型文件 assets/models/en_<寒潮 id>.glb
    const pend = S.C.enemies[f.kind] && S.C.enemies[f.kind].pending;   // 正式模型还没做好的不去找文件（省得 404）
    (pend ? Promise.resolve(null) : loadGLB(gname)).then(g => {
      if (!g || !holder.parent) return;
      const o = SkeletonUtils.clone(g.scene);
      const fades = [];
      o.traverse(m => {
        if (!m.isMesh) return;
        const mn = (m.material && m.material.name) || '';
        if (/en_mist|en_shadow/i.test(mn)) { fades.push(m); return; }          // 冷雾、圆影：换成往外淡的圆片（GLB 里带不了径向透明）
        m.castShadow = true;
        if (/ice|shell|frost|core|eye|wet/i.test(mn)) {                     // 冰：清漆反光；春潮带 wet 的湿泥也是（湿亮）
          const s = m.material;
          m.material = new THREE.MeshPhysicalMaterial({ color: s.color, roughness: s.roughness, clearcoat: 1, clearcoatRoughness: 0.05, emissive: s.emissive, emissiveIntensity: s.emissiveIntensity, name: mn });
          if (/ice_bell$/i.test(mn)) { m.material.transparent = true; m.material.opacity = 0.75; m.material.depthWrite = false; }   // 霜铃的冰铃半透明：57° 俯看时铃舌藏在铃身后面，要透出来
        } else m.material = m.material.clone();
      });
      for (const m of fades) {
        const mist = /mist/i.test(m.material.name);
        m.visible = false;
        if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
        const d = new THREE.Mesh(new THREE.CircleGeometry(mist ? 0.27 : Math.min(0.3, m.geometry.boundingSphere.radius * 1.25), 32), new THREE.MeshBasicMaterial({ map: radialTex, color: mist ? '#2f7f9c' : '#4a5468', transparent: true, opacity: mist ? 0.55 : 0.4, depthWrite: false }));   // 圆影按 GLB 里那块的大小（絮蛾小），最大 0.3
        d.rotation.x = -Math.PI / 2; d.position.y = 0.006; o.add(d);
        (rec.discs = rec.discs || []).push(d);                            // 泥蛙跳起来时圆影留在地上（每帧往下抵掉跳的高度）
      }
      holder.remove(v.obj); holder.add(o);
      rec.parts = {};
      o.traverse(n => {
        if (/crow_fly/i.test(n.name)) rec.parts.fly = n;
        if (/crow_wing_l/i.test(n.name)) rec.parts['wing1'] = n;
        if (/crow_wing_r/i.test(n.name)) rec.parts['wing-1'] = n;
        if (/frost_body/i.test(n.name)) rec.parts.body = n;
        if (/shell/i.test(n.name) && n.isMesh) (rec.parts.shells = rec.parts.shells || []).push(n);
        if (/saggar_body2|en_core/i.test(n.name) && n.isMesh) rec.parts.core = n;
        if (/niwa_dry/i.test(n.name)) rec.parts.dry = n;                   // 泥蛙背上的干裂泥壳：跳过一次、落地后才显示（预热那只也显示，好把它的着色器编上）
        if (/niwa_coil/i.test(n.name)) rec.parts.coil = n;                 // 泥蛙背上的湿泥条：干泥壳盖上来时藏掉
        if (/wetmud|wetcoil/i.test(n.material && n.material.name)) (rec.glow = rec.glow || []).push(n.material);   // 泥蛙蓄力时身上发黄绿光
        if (/fluff/i.test(n.material && n.material.name)) (rec.fluff = rec.fluff || []).push([n.material, n.material.color.clone(), n.material.roughness]);   // 絮蛾的絮：下雨打湿
        if (n.isBone && /^(seg1|seg2|lift)$/.test(n.name)) rec.parts[n.name] = n;   // 笋将：两节、顶笋尖的骨头
      });
      if (rec.parts.seg1 && rec.parts.seg2 && rec.parts.lift)             // 笋将插节：每长一节，lift 往上顶「seg2 头 - seg1 头」（一节高，跟着笋身歪），见 sjNodes
        rec.sj = { p0: rec.parts.lift.position.clone(), d: rec.parts.seg2.position.clone().sub(rec.parts.seg1.position), gk: f.nodes || 0 };
      if (rec.parts.dry) rec.parts.dry.visible = !!f.jumps || /^warm_/.test(f.id);
      if (rec.parts.coil) rec.parts.coil.visible = !f.jumps;
      if (g.animations && g.animations.length) {
        rec.mixer = new THREE.AnimationMixer(o);
        rec.mixer.addEventListener('finished', () => { if (rec.dying === undefined) { rec.oneShot = false; play(rec, baseAct(rec)); } });
        rec.actions = {};
        for (const clip of g.animations) rec.actions[clip.name] = rec.mixer.clipAction(clip);
        play(rec, baseAct(rec));
        if (rec.emergeT !== undefined) emerge(rec);
      }
      if (f.cracked) crackLook(rec);
    });
    return rec;
  }
  function play(rec, name, once) {
    if (!rec.actions || !rec.actions[name]) return;
    const a = rec.actions[name];
    if (rec.cur === a && !once) return;
    if (!once && rec.oneShot) return;                   // 一次性的动作（受击、攻击、破壳）播完再回到走 / 站
    rec.oneShot = !!once;
    a.reset();
    if (once || HOLD[name]) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } else a.setLoop(THREE.LoopRepeat, Infinity);
    const f = rec.f;                                    // 蓄力、跳中途被打断再接上：从已经过去的时间接着播，和 sim 的起跳、落地对齐
    if (name === 'charge' && f.blockT) a.time = Math.min(f.blockT, a.getClip().duration);
    if (name === 'jump' && f.air) a.time = Math.min(Math.max(0, S.t - f.air.t0), a.getClip().duration);
    a.play();
    if (rec.cur && rec.cur !== a) rec.cur.crossFadeTo(a, 0.12, false);
    rec.cur = a;
  }
  // 春潮（11-30 建模对话）：泥蛙被挡住、还没跳过时播蓄力（1.0 秒 = sim 的 jump.wait，第 0.6 秒 sim 打一下挡它的瓷器，动作里那一下顶撞对上了），
  // 在空中播跳（0.5 秒 = jump.air）。这两段播一次停在最后一帧，不算一次性动作（受击、攻击打断后回来接着播）
  const HOLD = { charge: 1, jump: 1 };
  const WET_FLUFF = new THREE.Color('#8b8a86');       // 絮蛾雨中打湿的柳絮（材质图「雨中打湿的柳絮」）
  function baseAct(rec) {
    const f = rec.f, A = rec.actions || {};
    if (f.air && A.jump) return 'jump';
    if (f.blocker && f.jump && f.jumps < f.jump.times && A.charge) return 'charge';
    return f.blocker ? 'idle' : 'walk';
  }
  const busyAct = r => { const n = r.cur && r.cur.getClip().name; return n === 'charge' || n === 'jump' || n === 'land' || n === 'emerge'; };   // 这几段不让受击、攻击打断
  function emerge(rec) {                              // 笋将从冒笋点钻出来：播一次「钻出来」（1 秒，从地面往上长出来）；模型中途才加载好的，从已经过去的时间接着播
    const a = rec.actions && rec.actions.emerge, t = S.t - rec.emergeT;
    if (!a || !(t < 1)) return;
    if (rec.cur) rec.cur.stop();                      // 不和走路交叉淡入，免得第一帧整只先冒出来
    rec.cur = null; rec.oneShot = false;
    play(rec, 'emerge', true); a.time = t;
  }
  function sjNodes(r, vdt) {                          // 笋将插节（在 mixer.update 之后）：新的一节从 0 放大出来（约 0.3 秒），笋尖跟着往上顶一节
    const sj = r.sj, P = r.parts;
    if (vdt) sj.gk += ((r.f.nodes || 0) - sj.gk) * Math.min(1, vdt * 8);
    P.seg1.scale.setScalar(Math.max(1e-3, Math.min(1, sj.gk)));
    P.seg2.scale.setScalar(Math.max(1e-3, Math.min(1, sj.gk - 1)));
    P.lift.position.copy(sj.p0).addScaledVector(sj.d, sj.gk);
  }
  function foeAnim(e) {                               // 泥蛙跳、落地的动作（落地后背上干裂发白）；跳和落地的特效在 handle 的 switch 里
    const r = e.f && foeViews.get(e.f.id); if (!r || !r.actions) return;
    if (e.type === 'jump') { r.oneShot = false; play(r, 'jump'); }
    else if (e.type === 'land') {
      if (r.parts.dry) r.parts.dry.visible = true;
      if (r.parts.coil) r.parts.coil.visible = false;
      r.oneShot = false; play(r, 'land', true);
    } else if (e.type === 'grow' && !busyAct(r)) play(r, 'grow', true);   // 笋将长节：一缩一挺（新的一节由 sjNodes 放大出来）
  }
  function crackLook(rec) {
    if (rec.parts.shell) rec.parts.shell.visible = false;
    (rec.parts.shells || []).forEach(m => { m.visible = false; });
  }
  // ---- 寒潮预热（11-30 总控：霜铃第 61.7 秒第一次出场卡 150 毫秒，那时才解析模型、编着色器）
  // 开战时把这一关会出场的每种寒潮（波次、冒笋点，加上裂出来的）各生成一只，镜头外放着等模型解析完，然后：
  //   主画面的着色器用 renderer.compile 编；影子的着色器（带骨架的那种）compile 编不到，用一台什么都看不见的相机往离屏贴图上渲一次，
  //   主画面一个都不画、影子那一遍照常画；每段动作各播一下，把动作绑定也建好。最后移走，材质不释放（刚编好没画过就释放会报 WebGL 警告，特效那边踩过）
  let warmInfo = null;
  async function warmFoes() {
    const t0 = performance.now();
    const kinds = new Set([...S.C.waves.map(w => w[3]), ...(S.C.sprouts || []).map(s => s.enemy)]);
    for (let grew = true; grew;) {
      grew = false;
      for (const k of [...kinds]) { const sp = S.C.enemies[k] && S.C.enemies[k].split; if (sp && !kinds.has(sp.into)) { kinds.add(sp.into); grew = true; } }
    }
    const list = [...kinds].filter(k => S.C.enemies[k]);
    const recs = list.map(k => {
      const rec = makeFoeObj({ id: 'warm_' + k, kind: k, blocker: false, cracked: false, fly: S.C.enemies[k].fly, pos: [0, 0], dir: [1, 0] });
      rec.obj.position.set(-30, 0, -30); scene.add(rec.obj);           // 镜头外，模型到之前也看不见
      return rec;
    });
    await Promise.all(list.map(k => (S.C.enemies[k].pending ? null : loadGLB('en_' + k))));   // makeFoeObj 的换模型先跑（先登记的先跑）
    if (!alive) return;
    const t1 = performance.now();
    recs.forEach((r, i) => r.obj.position.set(mc[0] + (i % 4) * 0.6 - 0.9, 0, mc[1] + Math.floor(i / 4) * 0.6));   // 挪进影子相机的范围
    renderer.compile(scene, camera);
    const rt = new THREE.WebGLRenderTarget(4, 4), blind = new THREE.PerspectiveCamera(10, 1, 0.1, 0.2);
    blind.position.set(0, -100, 0); blind.lookAt(0, -200, 0);
    renderer.setRenderTarget(rt); renderer.render(scene, blind); renderer.setRenderTarget(null); rt.dispose();
    for (const r of recs) {
      if (r.mixer) { for (const a of Object.values(r.actions)) a.play(); r.mixer.update(1 / 30); r.mixer.stopAllAction(); }
      scene.remove(r.obj);
    }
    warmInfo = { kinds: list, ms: Math.round(performance.now() - t0), blockMs: Math.round(performance.now() - t1) };
  }
  warmFoes();
  // ---- 瓷器预热（11-30 总控：一件一件摆时，每种瓷器第一次摆下要现解析模型、编着色器、把模型贴图传上显卡，卡 15–50 毫秒）
  // 照上面 warmFoes 的做法：本局队伍里每种「器型 × 釉 × 高台 / 地面」各摆一件到镜头外，等模型换好以后，
  //   贴图先传上显卡（initTexture）；主画面着色器用 compile 编；影子那一遍用看不见的相机往离屏贴图渲一次；
  //   摆下时那团闪光（Sprite）也带一个一起编。最后移走，材质不释放。
  // 普攻、技能的三维特效在 pfx.warm 里已经整套演过一遍，碎瓷花纹由 pfx.prepare 下载，这里不重复
  let warmWareInfo = null;
  async function warmWares() {
    const t0 = performance.now();
    const us = [...new Map(team.map(u => [u.kind + '|' + u.glaze + '|' + u.place, u])).values()];
    const objs = us.map(u => { const o = makeWareObj(u); o.position.set(-30, 0, -30); scene.add(o); return o; });
    await Promise.all(us.map(u => loadGLB('pc_' + u.kind)));          // makeWareObj 的换模型先跑（先登记的先跑）
    if (!alive) return;
    const t1 = performance.now();
    objs.forEach((o, i) => o.position.set(mc[0] + (i % 4) * 0.9 - 1.35, 0, mc[1] + Math.floor(i / 4) * 0.9));   // 挪进影子相机的范围
    const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, color: '#ffb35a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    fl.position.set(mc[0], 0.3, mc[1]); scene.add(fl);
    const texs = new Set([flashTex]);
    for (const o of objs) o.traverse(m => { if (m.isMesh) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) if (m.material[k]) texs.add(m.material[k]); });
    for (const t of texs) if (t.image) renderer.initTexture(t);
    const t2 = performance.now();
    renderer.compile(scene, camera);
    const t3 = performance.now();
    const rt = new THREE.WebGLRenderTarget(4, 4), blind = new THREE.PerspectiveCamera(10, 1, 0.1, 0.2);
    blind.position.set(0, -100, 0); blind.lookAt(0, -200, 0);
    renderer.setRenderTarget(rt); renderer.render(scene, blind); renderer.setRenderTarget(null); rt.dispose();
    objs.forEach(o => scene.remove(o)); scene.remove(fl);
    const t4 = performance.now(), r0 = x => Math.round(x);
    warmWareInfo = { kinds: us.map(u => u.kind + '/' + u.glaze), ms: r0(t4 - t0), blockMs: r0(t4 - t1), steps: { tex: r0(t2 - t1), compile: r0(t3 - t2), shadow: r0(t4 - t3) } };
  }
  warmWares();
  function bar(cls) { const b = document.createElement('div'); b.className = 'bx-bar ' + cls; b.innerHTML = '<i></i>'; layer.append(b); return b; }
  // 飘字。11-30 起（总控：碎冰团裂开那一刻伤害数字叠成一团）：0.35 秒内落点太近（屏幕上 34×18 像素以内）的往上错开一行，最多错 3 行
  const recentNums = [];
  function num(x, y, z, text, cls) {
    let [sx, sy] = toScreen(x, y, z);
    const now = performance.now();
    while (recentNums.length && now - recentNums[0].t > 350) recentNums.shift();
    for (let k = 0; k < 3 && recentNums.some(q => Math.abs(q.x - sx) < 34 && Math.abs(q.y - sy) < 18); k++) sy -= 20;
    recentNums.push({ x: sx, y: sy, t: now });
    const n = document.createElement('div'); n.className = 'bx-num ' + (cls || ''); n.textContent = text;
    n.style.left = (sx + (Math.random() - 0.5) * 18) + 'px'; n.style.top = sy + 'px';
    layer.append(n); n._t = setTimeout(() => n.remove(), 820);
    return n;
  }
  // 伤害数字：同一只寒潮 0.35 秒内挨的几下合并成一个数往上加，重新弹一下（几件瓷器同时打一只时不叠成一团）
  const dmgNums = new Map();     // 寒潮 id -> { el, sum, t, crit }
  function dmgNum(f, p, dmg, crit, cls) {
    const now = performance.now(), d = dmgNums.get(f.id);
    if (d && now - d.t < 350 && d.el.isConnected) {
      d.sum += dmg; d.t = now; d.crit = d.crit || crit;
      d.el.textContent = Math.round(d.sum) + (d.crit ? '!' : '');
      if (d.crit) d.el.className = 'bx-num crit';
      d.el.style.animation = 'none'; void d.el.offsetWidth; d.el.style.animation = '';
      clearTimeout(d.el._t); d.el._t = setTimeout(() => d.el.remove(), 820);
      return;
    }
    dmgNums.set(f.id, { el: num(p[0], p[1], p[2], Math.round(dmg) + (crit ? '!' : ''), cls), sum: dmg, t: now, crit });
  }
  function worldOfWare(w) { return [w.cell[0] + 0.5, tileH(w.cell), w.cell[1] + 0.5]; }
  // 寒潮画在哪：优先用画面对象的位置（两步之间插过值、霜铃挤进人堆往前挪过的），没有画面对象时退回 sim 的 f.pos。
  // 命中点、伤害数字、特效都落在画出来的寒潮身上；只管画，不进规则（11-29 夜总控）
  function worldOfFoe(f) { const r = foeViews.get(f.id); return r ? [r.obj.position.x, 0, r.obj.position.z] : [f.pos[0], 0, f.pos[1]]; }
  // 三维特效用：瓶口（出手点）；跟着寒潮走的点（传函数，特效飞的途中寒潮还在动；飞的固定 1.6 高）
  function mouthOf(w) { const p = worldOfWare(w); return new THREE.Vector3(p[0], p[1] + (MOUTH[w.u.kind] ?? (w.place === 'high' ? 0.8 : 0.35)), p[2]); }
  const foeAt = (f, y) => () => { const p = worldOfFoe(f); return new THREE.Vector3(p[0], f.fly ? 1.6 : y, p[2]); };

  // ---- 特效（简版：釉珠弹道、命中闪光、治疗光点、近身撞击）----
  const flashTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  function flash(pos, color, size, life) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.position.set(...pos); s.scale.setScalar(size); scene.add(s);
    let t = 0;
    fxList.push({ update(dt) { t += dt; const k = t / life; s.material.opacity = Math.max(0, 1 - k); s.scale.setScalar(size * (0.7 + 0.6 * k)); if (k >= 1) { scene.remove(s); s.material.dispose(); return false; } return true; } });
  }
  // 地上一圈往外扩、慢慢淡掉的环（霜铃罩冰甲、封罐的范围）
  const ringGeo = new THREE.RingGeometry(0.9, 1, 64);
  function ring(x, z, r, color, life, y = 0.02) {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 3; scene.add(m);
    let t = 0;
    fxList.push({ update(dt) { t += dt; const k = Math.min(1, t / life), e = 1 - (1 - k) * (1 - k); m.scale.setScalar(r * (0.25 + 0.75 * e)); m.material.opacity = 0.9 * (1 - k); if (k >= 1) { scene.remove(m); m.material.dispose(); return false; } return true; } });
  }
  // 冰甲：罩在寒潮身上的一层半透明冰壳（[半径, 中心高]）；冰壳本身是 fx_wares.js 的 makeIceShell（原来这里的占位多面体已换掉）
  const ICE_SHELL = { youshuang: [0.26, 0.16], dongxiabing: [0.46, 0.42], suibingtuan: [0.37, 0.27], suibing: [0.15, 0.08] };
  const radialTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.6, 'rgba(255,255,255,.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const beadGeo = new THREE.SphereGeometry(0.06, 14, 10);
  function bead(from, to, color, onHit, big) {
    const m = new THREE.Mesh(beadGeo, new THREE.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: 1.6, roughness: 0.1, clearcoat: 1 }));
    m.scale.setScalar(big ? 1.5 : 1);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.setScalar(0.32); m.add(glow);
    scene.add(m);
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), d = a.distanceTo(b), life = Math.min(0.32, 0.1 + d * 0.045);
    let t = 0;
    fxList.push({ update(dt) {
      t += dt; const k = Math.min(1, t / life);
      m.position.lerpVectors(a, b, k); m.position.y += Math.sin(k * Math.PI) * Math.min(0.5, d * 0.12);
      if (k >= 1) { scene.remove(m); m.material.dispose(); onHit && onHit(); return false; }
      return true; } });
  }

  // ---- 托盘 ----
  const TrayLib = (window.BXY.UI && window.BXY.UI.Tray) || null;
  let dragUid = null, pending = null;   // pending：已经松手、在选朝向的那件
  let timeScale = 1, paused = false, speed = 1;
  const ghost = new THREE.Group(); scene.add(ghost); ghost.visible = false;
  let ghostUid = null;
  function setGhost(uid, cell) {
    if (ghostUid !== uid) {
      while (ghost.children.length) ghost.remove(ghost.children[0]);
      const u = S.units[uid].u; const o = placeholderPorcelain(u.kind, u.glaze, u.place);
      o.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = 0.55; m.castShadow = false; } });
      const ff = fixedFace(u); if (ff) o.rotation.y = FACE_YAW[ff];   // 大盘的影子也朝南（不然是侧着的一条边）
      ghost.add(o); ghostUid = uid;
    }
    ghost.visible = !!cell;
    if (cell) ghost.position.set(cell[0] + 0.5, tileH(cell), cell[1] + 0.5);
  }
  const handlers = {
    onDragStart(uid) { dragUid = uid; hoverWare = null; closePop(); timeScale = 0.25; clearCells(); showCells(Sim.deployCells(S, uid), hiMat.ok); },
    onDragMove(uid, x, y) {
      const u = S.units[uid].u, c = pickCell(x, y, u.place);
      const ok = c && Sim.canDeploy(S, uid, c);
      clearCells();
      if (ok) {           // 还没松手就按默认朝向画出范围，范围盖住的能放格子不再画金色
        const fc = fixedFace(u) || bestFace(c, u.role, u.kind), bo = bigOffsOf(u);   // bo：长焰、拉坯的大范围也算进去（淡着画）
        const rc = new Set(Sim.rangeCells(c, u.role, fc, u.kind).concat(bo ? rotOffs(c, fc, bo) : []).map(ckey));
        showCells(Sim.deployCells(S, uid).filter(d => !rc.has(ckey(d)) && ckey(d) !== ckey(c)), hiMat.ok);
        showRange(c, u.role, fc, [c], u.kind);
        showBigOf(u, c, fc);
        showCells([c], hiMat.hover);
      } else showCells(Sim.deployCells(S, uid), hiMat.ok);
      setGhost(uid, ok ? c : null);
      return { overMap: !!ok };
    },
    onDrop(uid, x, y) {
      const u = S.units[uid].u, c = pickCell(x, y, u.place);
      dragUid = null;
      if (!c || !Sim.canDeploy(S, uid, c)) { cancelPick(); return false; }
      const ff = fixedFace(u);
      if (ff) { const w = Sim.deploy(S, uid, c, ff); cancelPick(true); return !!w; }   // 剑客：不选方向，松手就放（放不下返回 false，托盘把卡收回）
      pickFace(uid, c);
      return true;
    },
    onCancel() { cancelPick(); }
  };
  const tray = TrayLib ? TrayLib.mount(root, team, handlers) : miniTray(trayHost, team, handlers);
  if (TrayLib) trayHost.style.height = '0';

  // 选朝向：格子四周四个方向键，鼠标移上去预览范围，点了就放下；点中间的 × 或按 Esc 取消
  let dirEl = null;
  function pickFace(uid, c) {
    pending = { uid, c };
    const u = S.units[uid].u, [sx, sy] = toScreen(c[0] + 0.5, tileH(c) + 0.3, c[1] + 0.5);
    dirEl = document.createElement('div'); dirEl.className = 'bx-dir'; dirEl.style.left = sx + 'px'; dirEl.style.top = sy + 'px';
    const R = 62, dirs = { E: [R, 0], W: [-R, 0], S: [0, R * 0.8], N: [0, -R * 0.8] };
    const f0 = bestFace(c, u.role, u.kind);
    const preview = f => { clearCells(); showRange(c, u.role, f, [c], u.kind); showBigOf(u, c, f); showCells([c], hiMat.hover); };
    for (const [f, [dx, dy]] of Object.entries(dirs)) {
      const b = document.createElement('button'); b.textContent = FACE_ZH[f]; b.style.left = dx + 'px'; b.style.top = dy + 'px';
      if (f === f0) b.classList.add('best');
      b.onpointerenter = () => preview(f);
      b.onclick = e => { e.stopPropagation(); confirmPick(f); };
      dirEl.append(b);
    }
    const x = document.createElement('button'); x.className = 'x'; x.textContent = '×'; x.style.left = '0px'; x.style.top = '0px'; x.onclick = e => { e.stopPropagation(); cancelPick(); };
    dirEl.append(x);
    layer.append(dirEl);
    preview(f0);
    setGhost(uid, c);
  }
  function confirmPick(face) {
    if (!pending) return;
    const { uid, c } = pending;
    const w = Sim.deploy(S, uid, c, face);
    cancelPick(true);
    if (!w) { tray.setState(uid, 'ready'); return; }
  }
  function cancelPick(placed) {
    if (pending && !placed) tray.setState(pending.uid, 'ready');
    pending = null; dragUid = null;
    if (dirEl) { dirEl.remove(); dirEl = null; }
    clearCells(); ghost.visible = false; timeScale = 1;
  }

  // 点已放下的瓷器：技能 / 收回
  let popEl = null, hoverWare = null;
  function closePop() {
    if (popEl) { popEl.remove(); popEl = null; timeScale = pending ? 0.25 : 1; }
    if (!pending && !dragUid) { clearCells(); hoverWare = null; }
  }
  function wareAt(cx, cy) {
    for (const place of ['high', 'ground']) {
      const c = pickCell(cx, cy, place);
      const w = c && S.wares.find(x => x.cell[0] === c[0] && x.cell[1] === c[1] && x.place === place);
      if (w) return w;
    }
    return null;
  }
  function showWareRange(w) {
    clearCells(); showRange(w.cell, w.role, w.face, [w.cell], w.u.kind);
    if (w.rngBig) showBig(w.rngBig, w.rng.concat([w.cell]), w);   // 长焰、拉坯：攒满了大范围亮起来（updateRange 每帧看）
    showCells([w.cell], hiMat.hover);
  }
  // 鼠标停在已上场的瓷器上：显示它的范围
  stage.addEventListener('pointermove', e => {
    if (dragUid || pending || popEl || e.pointerType === 'touch') return;
    const w = e.target.closest('.bx-skill,.ctl,.bx-hud') ? null : wareAt(e.clientX, e.clientY);
    if (w === hoverWare) return;
    hoverWare = w;
    if (w) showWareRange(w); else clearCells();
  });
  stage.addEventListener('pointerleave', () => { if (hoverWare && !popEl && !pending && !dragUid) { hoverWare = null; clearCells(); } });
  stage.addEventListener('pointerdown', e => {
    if (e.target.closest('.bx-pop,.bx-dir,.bx-skill,.ctl')) return;
    if (pending) { cancelPick(); return; }
    closePop();
    {
      const w = wareAt(e.clientX, e.clientY);
      if (!w) return;
      const c = w.cell;
      showWareRange(w);
      const [sx, sy] = toScreen(c[0] + 0.5, tileH(c) + 1.0, c[1] + 0.5);
      popEl = document.createElement('div'); popEl.className = 'bx-pop'; popEl.style.left = sx + 'px'; popEl.style.top = sy + 'px';
      const manual = !w.sk.auto, ready = manual && S.t >= w.onUntil && w.sp >= w.sk.cost;
      const skName = SKILL_ZH[w.sk.id] || '技能';
      popEl.innerHTML = `<button class="main sk" ${ready ? '' : 'disabled'}>${skName}${manual ? '' : '<small>自动</small>'}</button><button class="rt" aria-label="收回，返还 ${Math.floor(w.paid / 2)} 薪火"><i>+${Math.floor(w.paid / 2)}</i></button>`;
      popEl.querySelector('.sk').onclick = () => { Sim.skill(S, w.uid); closePop(); };
      popEl.querySelector('.rt').onclick = () => { Sim.retreat(S, w.uid); closePop(); };
      layer.append(popEl); timeScale = 0.2;
      return;
    }
  });
  const onKey = e => {
    if (e.key === 'Escape') { if (pending) cancelPick(); closePop(); }
    if (e.key === ' ' && !e.repeat) { e.preventDefault(); togglePause(); }
  };
  addEventListener('keydown', onKey);
  const spdBtn = hud.querySelector('.spd'), pauseBtn = hud.querySelector('.pause');
  spdBtn.onclick = () => { speed = speed === 1 ? 2 : 1; spdBtn.textContent = '×' + speed; spdBtn.classList.toggle('on', speed === 2); };
  function togglePause() { if (ended) return; paused = !paused; pauseBtn.textContent = paused ? '继续' : '暂停'; pauseBtn.classList.toggle('on', paused); pausePanel(paused); }   // 暂停时弹面板（HUD 段）
  pauseBtn.onclick = togglePause;

  // ---- 把 sim 的事件播成画面 ----
  const skillIcons = new Map();   // uid -> el
  function handle(e) {
    spring.event(e, S);
    foeAnim(e);
    switch (e.type) {
      case 'deploy': {
        const w = e.w, obj = makeWareObj(w.u); const [x, y, z] = worldOfWare(w);
        obj.position.set(x, y + 0.6, z); obj.rotation.y = FACE_YAW[FIXED_FACE[w.u.kind] || w.face]; scene.add(obj);
        const v = { obj, w, bar: bar('ware'), drop: 0 };
        wareViews.set(w.uid, v);
        flash([x, y + 0.15, z], '#ffb35a', 1.1, 0.45);
        tray.setState(w.uid, 'deployed'); sfx('place');
        break;
      }
      case 'retreat': case 'broken': {
        pfx.endSkill(e.w.uid);           // 封罐、釉火、没用完的满弦环马上收掉
        const v = wareViews.get(e.w.uid); if (!v) break;
        const [x, y, z] = worldOfWare(e.w);
        if (e.type === 'broken') { flash([x, y + 0.35, z], '#f6efe2', 1.4, 0.5); num(x, y + 0.9, z, '碎', 'crit'); sfx('break'); }
        scene.remove(v.obj); v.bar.remove(); wareViews.delete(e.w.uid);
        const ic = skillIcons.get(e.w.uid); if (ic) { ic.remove(); skillIcons.delete(e.w.uid); }
        tray.setState(e.w.uid, e.type === 'broken' ? 'broken' : 'cooldown'); tray.setCooldown(e.w.uid, Math.round(e.cooldown));
        tray.setCost && tray.setCost(e.w.uid, Sim.costOf(S, e.w.uid));
        break;
      }
      case 'ready': tray.setState(e.uid, 'ready'); tray.setCost && tray.setCost(e.uid, Sim.costOf(S, e.uid)); break;
      case 'spawn': {
        const rec = makeFoeObj(e.f); rec.bar = bar('foe' + (e.f.kind === 'dongxiabing' ? ' boss' : '')); scene.add(rec.obj); foeViews.set(e.f.id, rec);
        if (e.sprout) { rec.emergeT = S.t; emerge(rec); }                  // 冒笋点钻出来的笋将（模型还没加载好的，加载好了再接着播）
        if (e.from) { rec.pop = 0.3; rec.obj.scale.setScalar(0.3); rec.glint = 0.8; }     // 碎冰团裂出来的：从小弹到正常大小，同时亮 0.8 秒冰白（11-30，让人看清裂成了几只）
        break;
      }
      case 'split': {             // 碎冰团裂开
        const p = worldOfFoe(e.f); num(p[0], 0.9, p[2], '裂', 'shell'); shake = Math.max(shake, 0.12); sfx('break');
        pfx.split({ at: foeAt(e.f, 0.25), r: (ICE_SHELL[e.f.kind] || [0.4])[0], kids: (e.kids || []).map(x => foeAt(x, 0)) });   // 三维：整团炸成冰片，冰块抛到每只小碎冰身上
        break;
      }
      case 'aura': {              // 霜铃罩冰甲：脚下一圈往外扩，罩上的寒潮各闪一下
        const p = worldOfFoe(e.f);
        pfx.aura({ at: new THREE.Vector3(p[0], 0, p[2]), r: e.r, got: e.got.map(x => foeAt(x, 0)) });   // 三维：一圈冰扩到半径 r、冰刺长出来，罩上的各冒冰刺、冰壳一闪
        const r = foeViews.get(e.f.id); if (r) { r.ringT = 0.6; play(r, 'cast', true); }   // 正式模型：三只铃猛摆、铃舌亮一下（0.6 秒）
        break;
      }
      case 'shieldBreak': {
        const p = worldOfFoe(e.f); num(p[0], 1.0, p[2], '破冰', 'shell');
        pfx.shieldBreak({ at: foeAt(e.f, (ICE_SHELL[e.f.kind] || [0, 0.2])[1]), r: (ICE_SHELL[e.f.kind] || [0.3])[0] });   // 三维：冰壳碎成冰片四散
        break;
      }
      case 'block': { const r = foeViews.get(e.f.id); if (r && r.actions) play(r, baseAct(r)); break; }   // 泥蛙没跳过的：蓄力
      case 'attack': {
        const w = e.w, v = wareViews.get(w.uid); if (!v) break;
        const col = (GLAZE[w.trait && w.u.glaze] || {}).fx || '#ffe2a8';
        const from = worldOfWare(w); from[1] += w.place === 'high' ? 0.8 : 0.35;
        const tg = e.tgt, to = worldOfFoe(tg); to[1] = tg.fly ? 1.6 : 0.35;
        const fx3 = MOUTH[w.u.kind] != null;
        const land = () => {
          for (const h of e.hits) {
            const p = worldOfFoe(h.f); p[1] = h.f.fly ? 1.75 : 0.6;
            dmgNum(h.f, p, h.dmg, h.crit, h.crit ? 'crit' : h.shell ? 'shell' : (e.dmgType === 'arts' ? 'arts' : ''));
            const r = foeViews.get(h.f.id); if (r) { r.flash = 0.12; if (h.f.hp > 0 && !busyAct(r)) play(r, 'hit', true); }
            if (h.why !== 'aoe' && !fx3) flash([p[0], p[1] - 0.15, p[2]], h.why === 'pierce' ? '#4f86e8' : h.why === 'splash' ? '#45c27a' : col, h.crit ? 1.2 : 0.7, 0.25);
          }
          sfx(e.dmgType === 'arts' ? 'hitArts' : 'hit');
        };
        const fireNum = () => { const p = worldOfWare(w); num(p[0], p[1] + 0.95, p[2], '+' + e.fire, 'fire'); };   // 一炉香回薪火
        if (e.fire && !fx3) fireNum();                     // 三维特效在：等那颗火星飞回炉口再出（特效对话 11-30，fx_wares.js returnFire 的 onFire）
        if (e.knocked && !fx3) { const p = worldOfFoe(tg); flash([p[0], 0.3, p[2]], '#ffe2a8', 0.9, 0.25); }   // 拍击震退
        // 三维特效（8 种器型各有出手，docs/重做/特效/器型普攻/说明.md）：命中那一帧调 onHit，伤害数字、受击动画这时才出
        if (fx3) {
          const k = w.u.kind, st = e.stage || 1;
          let landed = false;
          const o = { from: mouthOf(w), target: foeAt(tg, 0.35), ground: tg.fly ? null : foeAt(tg, 0), glaze: FX_PAL[w.u.glaze] ? w.u.glaze : 'qinghua', quick: true,
            onHit: () => { if (!landed) { landed = true; land(); } },
            onRelease: () => { if (w.place === 'ground') v.lunge = 0.18; else { v.recoil = 0.14; v.recoilAmt = st === 3 ? 0.08 : 0.045; } } };
          if (k === 'tianqiuping') { pfx.attack(st, { ...o, key: w.uid }); break; }   // 天球瓶三段，第几段由 sim 定；key 让满弦的釉环一下收一道
          Object.assign(o, {
            key: k === 'hulu' ? 'f' + tg.id : w.uid,                                       // 葫芦瓶：减速圈跟着被打中的那只，再中就续上
            slowDur: (w.A.slow && w.A.slow.duration) || 1.5,
            boosted: w.sk.id === 'youhuo' && S.t < w.onUntil,                              // 术师开着釉火
            targets: e.hits.filter(h => h.f !== tg).map(h => foeAt(h.f, 0.35)),            // 玉壶春范围里、将军罐一起挡住的其他寒潮
            fire: e.fire, onFire: e.fire ? fireNum : null, knocked: !!e.knocked });
          pfx.play(k, o);
          for (let i = 1; i < (e.multi || 1); i++) setTimeout(() => pfx.play(k, { ...o, onHit: null, onRelease: null }), i * 90);   // 梅瓶连珠：连着几支
          break;
        }
        if (w.place === 'ground') { v.lunge = 0.18; flash([to[0], to[1], to[2]], '#ffe2a8', 0.8, 0.2); land(); }
        else for (let k = 0; k < (e.multi || 1); k++) setTimeout(() => bead(from, to, w.dmg === 'arts' ? '#ff9a3c' : col, k === 0 ? land : null, w.dmg === 'arts'), k * 90);
        break;
      }
      case 'heal': {
        const show = ([x, a]) => { const p = worldOfWare(x); num(p[0], p[1] + 0.9, p[2], '+' + Math.round(a), 'heal'); };
        const hv = e.w && MOUTH[e.w.u.kind] != null && wareViews.get(e.w.uid);
        if (hv) {      // 净瓶「一瓶」三维特效：釉滴和柳叶抛到被奶的瓷器上，落到了才出数字
          pfx.heal({ from: mouthOf(e.w), quick: true, onRelease: () => { hv.recoil = 0.14; hv.recoilAmt = 0.045; },
            to: e.heals.map(([x]) => { const p = worldOfWare(x); return { at: () => new THREE.Vector3(p[0], p[1] + (MOUTH[x.u.kind] ?? 0.6), p[2]), foot: () => new THREE.Vector3(p[0], p[1], p[2]) }; }),
            onHit: i => show(e.heals[i]) });
          break;
        }
        for (const [x, a] of e.heals) { show([x, a]); const p = worldOfWare(x); flash([p[0], p[1] + 0.4, p[2]], '#8ff0b0', 0.9, 0.4); }
        break;
      }
      case 'foeAttack': {
        const r = foeViews.get(e.f.id); if (r && !busyAct(r)) play(r, 'attack', true);   // 泥蛙蓄力那 0.6 秒打的一下，蓄力动作里自带顶撞
        const p = worldOfWare(e.w); num(p[0], p[1] + 0.8, p[2], '-' + Math.round(e.dmg), 'hurt');
        const v = wareViews.get(e.w.uid); if (v) v.hurt = 0.15;
        break;
      }
      case 'crack': {
        const r = foeViews.get(e.f.id); if (!r) break;
        play(r, 'shell_break', true); setTimeout(() => { crackLook(r); if (r.actions) play(r, r.f.blocker ? 'idle' : 'walk'); }, 600);
        if (!r.actions) crackLook(r);
        const p = worldOfFoe(e.f); num(p[0], 1.2, p[2], '破壳', 'crit');
        pfx.shieldBreak({ at: foeAt(e.f, 0.42), r: 0.46 });     // 三维：冻匣兵的冰匣碎成冰片四散（和破冰同一种，大一号）
        hitStop = 0.09; shake = 0.25; sfx('break');
        break;
      }
      case 'die': {
        const r = foeViews.get(e.f.id); if (!r) break;
        r.dying = r.actions ? 1.5 : 0.9; r.oneShot = false; r.bar.remove(); play(r, 'death', true);
        const p = worldOfFoe(e.f); flash([p[0], e.f.fly ? 1.6 : 0.4, p[2]], '#d9f4ff', 1.0, 0.4);
        break;
      }
      case 'leak': {
        const r = foeViews.get(e.f.id); if (r) { scene.remove(r.obj); r.bar.remove(); foeViews.delete(e.f.id); }
        if (!e.share) flash([map.G[0] + 0.5, 0.8, map.G[1] + 0.5], '#ffffff', e.lose ? 2.4 : 1.2, 0.6);    // 絮蛾那种几只一颗的：三维火种（spring 的 share 口子）
        if (e.lose) { shake = 0.35; sfx('leak'); }
        if (e.share) num(map.G[0] + 0.5, 1.3, map.G[1] + 0.5, e.share[0] ? `${e.share[0]}/${e.share[1]}` : '灭一颗', e.share[0] ? 'shell' : 'crit');   // 絮蛾三只一颗火种
        break;
      }
      // ---- 第二关春潮（特效对话 11-30 夜，三维，fx_spring3d.js）。冒笋点、春雨、受潮的持续画面挂在 spring 状态层的口子上（mount 里 SPR 那一段）----
      case 'jump': {              // 泥蛙起跳：尘最大、泥块往后甩，空中掉泥点
        const r = foeViews.get(e.f.id), p = worldOfFoe(e.f);
        const dir = new THREE.Vector3(e.to[0] - e.from[0], 0, e.to[1] - e.from[1]); if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0); dir.normalize();
        SPR.jump({ at: new THREE.Vector3(p[0], 0, p[2]), dir, air: e.air, follow: () => (r ? r.obj.position.clone() : new THREE.Vector3(p[0], 0.4, p[2])) });
        break;
      }
      case 'land': {              // 落地：贴地一圈尘、泥块往两边甩、湿泥印
        const p = worldOfFoe(e.f);
        SPR.land({ at: new THREE.Vector3(p[0], 0, p[2]), dir: new THREE.Vector3(e.f.dir[0], 0, e.f.dir[1]) }); shake = Math.max(shake, 0.08);
        break;
      }
      case 'foeAim': {            // 淋坯举泥：正式模型 attack 动作手上捏着泥团（建模做）；占位模型没有，罐口鼓一团泥代替
        const r = foeViews.get(e.f.id); if (r) play(r, 'attack', true);
        if (!r || !r.mixer) SPR.mudAim({ key: e.f.id, at: foeAt(e.f, 0.52), dur: e.windup });
        break;
      }
      case 'foeShot': {           // 淋坯扔泥：attack 第 0.6 秒手上的泥团消失（建模 11-30），这一刻从手上飞出一团湿泥，落到瓷器上溅泥、掉血、挂泥受潮
        if (e.miss) break;
        const w = e.w, rv = foeViews.get(e.f.id), ball = rv && rv.mixer && rv.obj.getObjectByName('ball');   // 手上那团泥的骨头（建模 497887d：第 18 帧出手、同一帧藏掉）
        const from = ball ? (rv.obj.updateMatrixWorld(true), ball.getWorldPosition(new THREE.Vector3())) : foeAt(e.f, 0.39)();   // 没有骨头的占位模型：离地 0.39
        SPR.mudShot({ key: e.f.id, from, to: () => mouthOf(w).setY(mouthOf(w).y - 0.22), dur: 0.4, onHit: () => {
          if (!S.wares.includes(w)) return;
          const p = worldOfWare(w); num(p[0], p[1] + 0.8, p[2], '-' + Math.round(e.dmg), 'hurt');
          const v = wareViews.get(w.uid); if (v) { v.hurt = 0.15; if (e.damp && S.t < w.dampUntil) SPR.dampOn(w.uid, v.obj); }   // 飞的这 0.4 秒里被净瓶冲净了就不挂泥
        } });
        break;
      }
      case 'dry': break;          // 冲净：spring 的 damp 口子（原因 dry）放水冲泥；那道清水弧是净瓶回血本身（pfx.heal）
      case 'grow': {              // 笋将长节：泥土碎屑、笋壳崩开、嫩芽一亮
        const r = foeViews.get(e.f.id), bone = (n, dy) => { const b = r && r.sj && r.obj.getObjectByName(n); return b ? () => { const q = b.getWorldPosition(new THREE.Vector3()); q.y += dy; return q; } : null; };
        SPR.grow({ at: () => { const p = worldOfFoe(e.f); return new THREE.Vector3(p[0], 0, p[2]); }, h: 0.91 + 0.15 * e.nodes,   // 笋尖顶离地（建模 497887d）
          seg: bone('seg' + Math.max(1, Math.min(2, e.nodes)), 0.075), tip: bone('tip', 0.37) });   // 碎屑挂在新长的那节中间，芽光挂在笋尖上
        if (r) r.sproutGlow = 1;
        break;
      }
      case 'sproutWarn': banner('冒笋点在鼓包', 1400); break;
      case 'sproutOut': banner('笋将钻出来了', 1200); break;
      case 'rainWarn': banner('一阵春雨要来了', 1400); break;
      case 'skill': {
        const v = wareViews.get(e.w.uid); if (!v) break;
        const p = worldOfWare(e.w);
        // 满弦、封罐、釉火有三维特效（满弦三道釉环、罐盖扣下 + 半径几格的瓷墙、瓶口一圈火）；天香、镇守、连珠、甘露照旧
        const fx3 = (e.id === 'manxian' || e.id === 'fengguan' || e.id === 'youhuo') && MOUTH[e.w.u.kind] != null;
        if (fx3) pfx.skill(e.id, { at: mouthOf(e.w), base: new THREE.Vector3(...p), glaze: FX_PAL[e.w.u.glaze] ? e.w.u.glaze : 'qinghua', key: e.w.uid, radius: e.w.sk.radius, dur: e.dur });
        else flash([p[0], p[1] + 0.5, p[2]], e.id === 'tianxiang' ? '#ffb24a' : e.id === 'ganlu' ? '#8ff0b0' : e.id === 'youhuo' ? '#ff7a2a' : e.id === 'manxian' ? '#7fb2ff' : '#ffe2a8', 1.6, 0.6);
        if (e.id === 'tianxiang') num(p[0], p[1] + 1.0, p[2], '+' + e.fire + ' 薪火', 'arts');
        if (e.id === 'fengguan') { if (!fx3) ring(p[0], p[2], e.w.sk.radius, '#e0894a', 0.9); num(p[0], p[1] + 1.0, p[2], '封罐', 'arts'); }
        if (e.id === 'manxian') num(p[0], p[1] + 1.1, p[2], '满弦', 'arts');
        if (e.big) num(p[0], p[1] + 1.1, p[2], e.id === 'lapi' ? '拉坯' : '长焰', 'arts');   // 11-30 新瓷器：攒满那一下打大范围（三维特效归特效对话，这里先用通用闪光）
        break;
      }
      case 'wave': banner(`第 ${e.n} 波`, 1200); hud.querySelector('.wave').textContent = `第 ${e.n} / ${e.of} 波`; break;
      case 'end': endGame(e.result); break;
    }
  }
  let hitStop = 0, shake = 0;
  const bannerEl = hud.querySelector('.bx-banner');
  function banner(text, ms) { bannerEl.textContent = text; bannerEl.classList.add("bx-on"); clearTimeout(banner._t); banner._t = setTimeout(() => bannerEl.classList.remove("bx-on"), ms); }

  // ---- HUD：新敌人小卡、开波前的出怪标记（第二关对话 11-30，第一关、第二关共用） ----
  // 小卡：每种敌人这一局第一次出场，顶上弹一张「名字 + 一句话」，停 2 秒自己收（按真实时间，不暂停游戏）；几种挨着来就排队一张张弹
  const introEl = document.createElement('div'); introEl.className = 'bx-intro';
  introEl.style.setProperty('--acc', levelId === '1-1' ? '#A8D0D2' : '#BCD98C');      // 点缀色：冬天青瓷、春天嫩绿
  // 光边 SVG 开战就建好、一直留着，弹卡时只改尺寸和路径；开战先在几乎全透明的状态画两帧（预热）。
  // 11-30 夜量到：每次现插带渐变描边的 SVG，第一张小卡出来那一帧卡 130–250 毫秒（藏掉光边只剩 18 毫秒）
  introEl.innerHTML = '<i class="seal">新</i><b class="nm"></b><span class="tip"></span><svg preserveAspectRatio="none"><defs><linearGradient id="bx-ie" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="rgba(230,238,255,.6)"/><stop offset=".45" stop-color="rgba(230,238,255,.18)"/><stop offset="1" stop-color="rgba(230,238,255,.08)"/></linearGradient></defs><path fill="none" stroke="url(#bx-ie)" stroke-width="1.5"/></svg>';
  hud.append(introEl);
  const introSvg = introEl.querySelector('svg'), introPath = introSvg.querySelector('path');
  const introQ = [], introSeen = new Set(); let introT = 0, introGap = 0;
  function introFill(name, tip) {
    introEl.querySelector('.nm').textContent = name; introEl.querySelector('.tip').textContent = tip;
    const w = introEl.offsetWidth, h = introEl.offsetHeight;
    if (w) { introSvg.setAttribute('viewBox', `0 0 ${w} ${h}`); introPath.setAttribute('d', scoopPath(w, h, 12, 0.75)); }
  }
  function introShow(kind) { introFill(ENEMY_ZH[kind] || kind, ENEMY_TIP[kind]); introEl.classList.add('bx-on'); introT = 2; }
  introFill('游霜', ENEMY_TIP.youshuang); introEl.classList.add('bx-warm');
  requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => introEl.classList.remove('bx-warm'))));
  // 路线指引（11-30 夜总控派，换掉开波标记的平面箭头）：每波开打前，把这一波要走的路线从出怪口一路画到窑门，旁边挂地名和倒计时。
  // 地面沿 map.ROUTES 的格子（拐角倒圆），飞的沿飞线（第二关 map.FLY 的贝塞尔、第一关 N→G），冒笋点沿 map.SPROUTS 那条路；全从 sim 的 spawns / routes / sprouts 算，不写死。
  // 这一波第一次用到的路线：粗、亮，开波前 10 秒出；以前用过的：细、淡，开波前 6 秒出。标到这条路出第一只敌人，再 0.8 秒淡掉。冒笋点标到开始鼓包（鼓包归特效对话）。
  // 两种样子，都是三维、贴地、清漆高光、投影子：bead「釉珠滚路」（默认）一串釉珠开波前从出怪口滚一趟进窑门，滚完就没了，只是提醒；
  // line「青花描线」一颗笔头珠从出怪口往窑门一笔描出凸起的釉线（1.4 秒），描完白瓷珠顺线滚，一直挂到出怪（调试开关）。
  // 用户 11-30 看了对比图定：「用 b 吧，而且是滚一下就消失做个提醒就消失，然后颜色可以和地图做适配不用全是蓝色」
  // 默认 ROUTE_DEFAULT；调试：网址加 ?route=line 或 ?route=bead（或 mount 的 opts.routeStyle）
  const ROUTE_DEFAULT = 'bead';
  const routeAsk = opts.routeStyle || new URLSearchParams(location.search).get('route');
  const routeStyle = routeAsk === 'line' || routeAsk === 'bead' ? routeAsk : ROUTE_DEFAULT;
  const ROUTE_PAL = {      // 珠色按关配，和地图搭、在路面上看得清（都压深：场景光亮、AgX 会把亮色冲成粉）
    '1-1': { gate: '#9a1f1f', fly: '#2a52a8', sprout: '#1f7a45' },     // 第一关雪地、暖白石板：地面铜红（配红梅）、飞线青花蓝
    '1-2': { gate: '#b0305e', fly: '#23479a', sprout: '#1f7a45' }      // 第二关草绿、暖石板：地面胭脂红（配桃花）、飞线霁蓝、冒笋点铜绿
  };
  const GLAZE_OF = ROUTE_PAL[levelId] || ROUTE_PAL['1-1'];
  const TAG_OF = {};                                                     // 牌子描边：珠色往白里调一半
  for (const k in GLAZE_OF) TAG_OF[k] = '#' + new THREE.Color(GLAZE_OF[k]).lerp(new THREE.Color('#ffffff'), 0.5).getHexString();
  const routes = {}, shows = [];
  (() => {
    const t0 = {}, seen = new Set();
    for (const sp of S.spawns) t0[sp.wave] = Math.min(t0[sp.wave] ?? Infinity, sp.t);
    for (const sp of S.sprouts) t0[sp.wave] = Math.min(t0[sp.wave] ?? Infinity, sp.t - (sp.warn || 0));
    const add = (key, wave, t, mk) => {
      if (!routes[key]) routes[key] = Object.assign(mk(), { key, firstWave: wave });
      if (seen.has(wave + '|' + key)) return; seen.add(wave + '|' + key);
      const isNew = routes[key].firstWave === wave;
      shows.push({ key, wave, isNew, from: Math.max(0, t0[wave] - (isNew ? 10 : 6)), to: t });
    };
    for (const sp of S.spawns) {                         // S.spawns 已按时间排好：每波每条路第一只出来的时间就是标到的时间
      const d = S.C.enemies[sp.kind], R = S.routes[sp.exit], ownFly = !!(R && R.isFly);
      const type = d.fly ? 'fly' : 'gate', path = d.fly ? (ownFly ? R : S.routes.fly) : R;
      if (path) add(type + ':' + (d.fly && !ownFly ? '' : sp.exit), sp.wave, sp.t, () => ({ type, path, name: (S.C.exits[sp.exit] || {}).name || '' }));
    }
    for (const sp of S.sprouts) add('sprout:' + sp.cell, sp.wave, sp.t - (sp.warn || 0), () => ({ type: 'sprout', path: sp.path, name: '冒笋点' }));
  })();
  function routeCurve(P, y, round) {     // sim 的折线 → 三维曲线；地面路线拐角倒圆（半径 0.34 格）
    const src = P.pts, v = [];
    const push = (x, z) => { const q = v[v.length - 1]; if (!q || Math.hypot(q.x - x, q.z - z) > 0.02) v.push(new THREE.Vector3(x, y, z)); };
    push(src[0][0], src[0][1]);
    for (let i = 1; i < src.length - 1; i++) {
      const a = src[i - 1], b = src[i], c = src[i + 1];
      const d1 = Math.hypot(b[0] - a[0], b[1] - a[1]), d2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
      if (!round || d1 < 1e-6 || d2 < 1e-6) { push(b[0], b[1]); continue; }
      const r = Math.min(0.34, d1 / 2, d2 / 2);
      const p1 = [b[0] - (b[0] - a[0]) / d1 * r, b[1] - (b[1] - a[1]) / d1 * r], p2 = [b[0] + (c[0] - b[0]) / d2 * r, b[1] + (c[1] - b[1]) / d2 * r];
      for (let k = 0; k <= 4; k++) { const u = k / 4; push((1 - u) * (1 - u) * p1[0] + 2 * (1 - u) * u * b[0] + u * u * p2[0], (1 - u) * (1 - u) * p1[1] + 2 * (1 - u) * u * b[1] + u * u * p2[1]); }
    }
    push(src[src.length - 1][0], src[src.length - 1][1]);
    return new THREE.CatmullRomCurve3(v, false, 'centripetal');
  }
  const cvsTex = (w, h, draw, srgb) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const beadTexs = {};
  const beadTexOf = (type, white) => beadTexs[type + white] || (beadTexs[type + white] = cvsTex(128, 64, (g, w, h) => {   // 釉珠：一种釉色底、一圈另一种颜色的腰线、几点，滚起来看得出在转；white：白瓷底、釉色腰线
    const a = white ? '#f4f0e8' : GLAZE_OF[type], c = white ? GLAZE_OF[type] : '#f4f0e8';
    g.fillStyle = a; g.fillRect(0, 0, w, h);
    g.fillStyle = c; g.fillRect(0, h * 0.40, w, h * 0.035); g.fillRect(0, h * 0.565, w, h * 0.035);   // 两道细弦纹，中间一行小点（像瓷器上的纹饰，珠子放大了也不像玩具球）
    for (let i = 0; i < 12; i++) { g.beginPath(); g.arc((i + 0.5) * w / 12, h * 0.5, 1.7, 0, Math.PI * 2); g.fill(); }
    for (let i = 0; i < 6; i++) { g.beginPath(); g.arc((i + 0.25) * w / 6, h * (i % 2 ? 0.2 : 0.8), 2.2, 0, Math.PI * 2); g.fill(); }
  }, true));
  const trailTex = cvsTex(64, 16, (g, w, h) => {     // 拖尾的透明度：横向（沿路）从尾 0 到头 1，竖向两边虚
    for (let y = 0; y < h; y++) { const e = Math.sin((y + 0.5) / h * Math.PI); const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#000'); gr.addColorStop(1, `rgb(${255 * e | 0},${255 * e | 0},${255 * e | 0})`); g.fillStyle = gr; g.fillRect(0, y, w, 1); }
  });
  const glazeMatH = o => new THREE.MeshPhysicalMaterial(Object.assign({ roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1, envMapIntensity: 0.35, transparent: true, opacity: 0 }, o));   // 环境反光压低，细长的东西掠射角才不发白
  function buildViz(R, isNew) {
    const g = new THREE.Group(); g.visible = false; scene.add(g);
    const fly = R.type === 'fly', rad = isNew ? 0.075 : 0.05, v = { g, mats: [] };
    if (routeStyle === 'line') {
      const curve = routeCurve(R.path, (fly ? 1.05 : 0) + rad, !fly), L = curve.getLength(), segs = Math.max(24, Math.ceil(L * 14));
      const m = glazeMatH({ color: GLAZE_OF[R.type] });
      const geo = new THREE.TubeGeometry(curve, segs, rad, 10, false), tube = new THREE.Mesh(geo, m);
      tube.castShadow = true; g.add(tube);
      const caps = [0, 1].map(u => { const cap = new THREE.Mesh(new THREE.SphereGeometry(rad, 12, 8), m); cap.position.copy(curve.getPointAt(u)); cap.castShadow = true; g.add(cap); return cap; });
      const pm = glazeMatH({ color: '#ffffff', map: beadTexOf(R.type, 1) }), pr = rad * 1.7, pgap = 2.2, pn = Math.ceil(L / pgap) + 2;   // 白瓷珠：笔头 + 描完后顺线滚
      const pim = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 12), pm, pn);
      pim.castShadow = true; pim.frustumCulled = false; g.add(pim);
      Object.assign(v, { geo, segs, capB: caps[1], curve, L, pim, pr, pgap, pn, ph: 0 }); v.mats.push(m, pm);
    } else {
      const curve = routeCurve(R.path, 0, !fly), L = curve.getLength();
      const r = isNew ? 0.21 : 0.09, gap = r * 2.3, n = isNew ? 7 : 4, spd = Math.max(2.2, L / 4);   // 一串：新路线 7 颗大的（总控：要余光扫得到）、老路线 4 颗小的；长路滚得快一点，4 秒左右滚完
      const m = glazeMatH({ color: '#ffffff', map: beadTexOf(R.type), emissive: GLAZE_OF[R.type], emissiveIntensity: isNew ? 0.35 : 0.12 });
      const im = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), m, n);
      im.castShadow = true; im.frustumCulled = false; g.add(im);
      // 拖尾：珠子滚过的地方贴着留一道淡淡的釉色，0.3 秒滚过的那一段从有到无（每帧按珠子位置重排顶点）
      const TN = 28, tgeo = new THREE.BufferGeometry(), tidx = [];
      tgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((TN + 1) * 6), 3));
      tgeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((TN + 1) * 4), 2));
      for (let q = 0; q < TN; q++) { const a = q * 2; tidx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      tgeo.setIndex(tidx);
      const tm = new THREE.MeshBasicMaterial({ color: GLAZE_OF[R.type], alphaMap: trailTex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
      const trail = new THREE.Mesh(tgeo, tm); trail.frustumCulled = false; trail.renderOrder = 2; g.add(trail);
      Object.assign(v, { im, r, gap, n, spd, curve, L, trail, TN, tm }); v.mats.push(m);
    }
    if (!fly) {                          // 出怪口：地上一圈同釉色的瓷环，呼吸
      const p = R.path.at(0), m2 = glazeMatH({ color: GLAZE_OF[R.type], emissive: GLAZE_OF[R.type], emissiveIntensity: 0.25 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(isNew ? 0.36 : 0.28, isNew ? 0.06 : 0.04, 12, 48), m2);
      ring.rotation.x = -Math.PI / 2; ring.position.set(p[0], isNew ? 0.06 : 0.04, p[1]); ring.castShadow = true; g.add(ring);
      v.ring = ring; v.mats.push(m2);
    }
    return v;
  }
  // 开局先把这一局会用到的路线都建好、着色器编好，免得第一次出现时卡一帧
  for (const s of shows) { const R = routes[s.key]; R.viz = R.viz || []; if (!R.viz[+s.isNew]) R.viz[+s.isNew] = buildViz(R, s.isNew); }
  for (const key in routes) for (const v of routes[key].viz || []) if (v) v.g.visible = true;
  renderer.compile(scene, camera);
  for (const key in routes) for (const v of routes[key].viz || []) if (v) v.g.visible = false;
  const _m4 = new THREE.Matrix4(), _q4 = new THREE.Quaternion(), _p3 = new THREE.Vector3(), _s3 = new THREE.Vector3(), _ax3 = new THREE.Vector3(), UP3 = new THREE.Vector3(0, 1, 0);
  function rollAt(im, i, curve, L, s, r, y0, sc) {     // 第 i 颗珠子放在曲线弧长 s 处，按走过的路程滚（不打滑）
    const u = Math.min(1, s / L), p = curve.getPointAt(u), tg = curve.getTangentAt(u);
    _ax3.crossVectors(UP3, tg).normalize(); _q4.setFromAxisAngle(_ax3, s / r);
    _p3.set(p.x, y0 === null ? p.y + r * sc * 0.55 : y0, p.z); _s3.setScalar(Math.max(0.0001, r * sc));
    _m4.compose(_p3, _q4, _s3); im.setMatrixAt(i, _m4);
  }
  function vizTick(R, v, env, isNew, dt, k, run) {     // run：这次显示开始后过了几秒（局内时间）
    const prog = Math.min(1, Math.max(0, run / 1.4));
    v.g.visible = true;
    for (const m of v.mats) m.opacity = env * (isNew ? 1 : 0.88);
    if (v.ring) v.ring.scale.setScalar(0.92 + 0.12 * (0.5 + 0.5 * Math.sin(k * 4)));
    if (v.geo) {                         // 青花描线：笔头珠从出怪口往窑门描（prog 0→1），描完白瓷珠每 2.2 格一颗顺线滚，每秒 1.1 格
      v.geo.setDrawRange(0, Math.floor(prog * v.segs) * 60); v.capB.visible = prog >= 1;
      v.ph = (v.ph + dt * 1.1) % v.pgap;
      const head = prog * v.L; let i = 0;
      if (prog < 1) rollAt(v.pim, i++, v.curve, v.L, head, v.pr, null, 1.25);
      for (let q = v.ph; q <= Math.min(head, v.L) && i < v.pn; q += v.pgap) rollAt(v.pim, i++, v.curve, v.L, q, v.pr, null, Math.min(1, q / 0.4, (v.L - q) / 0.6));
      for (; i < v.pn; i++) { _m4.makeScale(0, 0, 0); v.pim.setMatrixAt(i, _m4); }
      v.pim.instanceMatrix.needsUpdate = true;
    }
    if (v.im) {                          // 釉珠滚路：一串从出怪口滚一趟进窑门，滚完就没了；领头那颗最大，后面一颗比一颗小
      const fly = R.type === 'fly', head = Math.max(0, run) * v.spd;
      for (let i = 0; i < v.n; i++) {
        const s = head - i * v.gap;
        if (s < 0 || s > v.L) { _m4.makeScale(0, 0, 0); v.im.setMatrixAt(i, _m4); continue; }
        const u = s / v.L, p = v.curve.getPointAt(u), tg = v.curve.getTangentAt(u);
        const sc = v.r * (i ? 1 - 0.45 * i / v.n : 1.3) * Math.max(0.0001, Math.min(1, s / 0.35, (v.L - s) / 0.5));   // 领头那颗再大一点；出口那头长出来，到窑门缩进去
        _ax3.crossVectors(UP3, tg).normalize(); _q4.setFromAxisAngle(_ax3, s / v.r);   // 往前滚（不打滑）
        _p3.set(p.x, fly ? 1.05 + Math.sin(k * 2.2 + i) * 0.03 : sc, p.z); _s3.setScalar(sc);
        _m4.compose(_p3, _q4, _s3); v.im.setMatrixAt(i, _m4);
      }
      v.im.instanceMatrix.needsUpdate = true;
      const fade = v.spd * 0.3, s0 = Math.max(0, head - (v.n - 1) * v.gap - fade), s1 = Math.min(v.L, head);
      v.trail.visible = s1 - s0 > 0.05;
      if (v.trail.visible) {
        const P = v.trail.geometry.attributes.position, U = v.trail.geometry.attributes.uv, hw = v.r * (isNew ? 0.55 : 0.5);
        for (let q = 0; q <= v.TN; q++) {
          const sq = s0 + (s1 - s0) * q / v.TN, u = sq / v.L, p = v.curve.getPointAt(u), tg = v.curve.getTangentAt(u);
          const nl = Math.hypot(tg.x, tg.z) || 1, nx = -tg.z / nl * hw, nz = tg.x / nl * hw, y = fly ? 1.05 - v.r * 0.3 : 0.014;
          P.setXYZ(q * 2, p.x + nx, y, p.z + nz); P.setXYZ(q * 2 + 1, p.x - nx, y, p.z - nz);
          const a = Math.min(1, (sq - (head - (v.n - 1) * v.gap - fade)) / fade); U.setXY(q * 2, a, 0); U.setXY(q * 2 + 1, a, 1);
        }
        P.needsUpdate = true; U.needsUpdate = true;
        v.tm.opacity = env * (isNew ? 0.42 : 0.26);
      }
    }
  }
  function routesTick(t, k, dt) {
    for (const key in routes) { routes[key].env = 0; routes[key].cur = null; }
    for (const s of shows) {
      if (t < s.from || t > s.to + 0.8) continue;
      const env = Math.min(1, (t - s.from) / 0.6) * (t <= s.to ? 1 : 1 - (t - s.to) / 0.8), R = routes[s.key];
      if (env > R.env) { R.env = env; R.cur = s; }
    }
    for (const key in routes) {
      const R = routes[key], s = R.cur;
      (R.viz || []).forEach((v, i) => { if (v && (!s || +s.isNew !== i)) v.g.visible = false; });
      if (!s) { if (R.el) R.el.classList.remove('bx-on'); continue; }
      vizTick(R, R.viz[+s.isNew], R.env, s.isNew, dt, k, t - s.from);
      if (!R.el) {
        R.el = document.createElement('div'); R.el.className = 'bx-mark'; R.el.style.setProperty('--mc', TAG_OF[R.type]);
        R.el.innerHTML = (R.type === 'fly' ? '<i>飞</i>' : '') + `<b>${R.name}</b><em></em>`; hud.append(R.el); R.em = R.el.querySelector('em'); R.n = -1;
      }
      R.el.classList.toggle('bx-on', t < s.to); R.el.classList.toggle('new', s.isNew);
      if (!R.anchor) {
        if (R.type !== 'fly') { const p = R.path.at(0); R.anchor = [p[0], 0.5, p[1]]; }
        else {                         // 飞线：牌子挂在中段进画面的地方（第一关起点在画面最上头会压住小卡；柳堤起点在画面外），避开顶上小卡和底下托盘
          for (let q = R.path.L * 0.3; q <= R.path.L * 0.75 && !R.anchor; q += 0.25) { const p = R.path.at(q), [sx, sy] = toScreen(p[0], 1.4, p[1]); if (sx > SW * 0.08 && sx < SW * 0.92 && sy > SH * 0.22 && sy < SH * 0.72) R.anchor = [p[0], 1.4, p[1]]; }
          if (!R.anchor) { const p = R.path.at(R.path.L / 2); R.anchor = [p[0], 1.4, p[1]]; }
        }
      }
      const [sx, sy] = toScreen(...R.anchor), lx = Math.max(70, Math.min(SW - 70, sx));
      const under = sy - 10 < SH * 0.2 && Math.abs(lx - SW / 2) < SW * 0.19;     // 顶上正中是小卡的地方：牌子翻到点的下面
      R.el.classList.toggle('under', under);
      R.el.style.left = lx + 'px'; R.el.style.top = (under ? sy + 12 : Math.max(SH * 0.08, Math.min(SH - 16, sy - 10))) + 'px';
      const n = Math.max(0, Math.ceil(s.to - t)); if (n !== R.n) { R.n = n; R.em.textContent = n; }
    }
  }
  // 暂停面板：继续 / 重新开始 / 放弃（11-30 夜总控派）。重新开始、放弃不可逆，先问一句。
  // 重新开始：外壳传了 opts.onRestart 就交给外壳重新进战斗（同关同队）；没传（调试页）就刷新页面。放弃：按失败结算，结果多带 gaveUp: true
  const pauseEl = document.createElement('div'); pauseEl.className = 'bx-pause';
  pauseEl.innerHTML = `<div class="pp"><b class="tt">暂停</b>
    <div class="menu"><button class="hot" data-k="go">继续</button><div class="row"><button data-k="re">重新开始</button><button data-k="gu">放弃</button></div></div>
    <div class="ask"><p></p><div class="row"><button class="hot" data-k="yes"></button><button data-k="no">再想想</button></div></div>
    <svg preserveAspectRatio="none"><defs><linearGradient id="bx-pe" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="rgba(230,238,255,.6)"/><stop offset=".45" stop-color="rgba(230,238,255,.18)"/><stop offset="1" stop-color="rgba(230,238,255,.08)"/></linearGradient></defs><path fill="none" stroke="url(#bx-pe)" stroke-width="1.5"/></svg></div>`;
  root.append(pauseEl);
  const pausePP = pauseEl.querySelector('.pp'), pauseSvg = pausePP.querySelector(':scope>svg'), pausePath = pauseSvg.querySelector('path');
  pauseEl.classList.add('bx-warm');                    // 同小卡：光边 SVG 一直留着，开战先几乎全透明地画几帧，第一次点暂停不现编
  requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => pauseEl.classList.remove('bx-warm'))));
  let asking = null;
  const ASK = { re: ['从头再打这一关，这局进度不保留', '重新开始'], gu: ['这一局按失败结算', '放弃'] };   // 一行放得下（面板内宽 280px、17px 字）；原来那句「留」字单独掉到第二行
  function pausePanel(on) {
    asking = null; pauseEl.classList.remove('asking'); pauseEl.classList.toggle('bx-on', on);
    if (!on) return;
    const w = pausePP.offsetWidth, h = pausePP.offsetHeight;
    if (w) { pauseSvg.setAttribute('viewBox', `0 0 ${w} ${h}`); pausePath.setAttribute('d', scoopPath(w, h, 18, 0.75)); }
  }
  function giveUp() {
    if (ended) return;
    S.over = true;
    S.result = { win: false, firesLeft: Math.max(S.fires, 0), firesMax: S.C.fires, stars: 0, killed: S.killed.length, leaked: S.leaked.length, timeSec: Math.round(S.t), gaveUp: true };
    endGame(S.result);
  }
  pauseEl.addEventListener('click', e => {
    const k = e.target.closest('button') && e.target.closest('button').dataset.k; if (!k) return;
    sfx('click');
    if (k === 'go') togglePause();
    else if (k === 're' || k === 'gu') { asking = k; pauseEl.querySelector('.ask p').textContent = ASK[k][0]; pauseEl.querySelector('[data-k=yes]').textContent = ASK[k][1]; pauseEl.classList.add('asking'); }
    else if (k === 'no') { asking = null; pauseEl.classList.remove('asking'); }
    else if (k === 'yes') {
      const what = asking; pausePanel(false);
      if (what === 'gu') { paused = false; giveUp(); }
      else if (opts.onRestart) opts.onRestart(); else location.reload();
    }
  });
  const onPauseKey = e => {           // Esc：在问的时候退回菜单，不然继续打
    if (!root.isConnected) { removeEventListener('keydown', onPauseKey); return; }
    if (e.key === 'Escape' && paused && !ended) { if (asking) { asking = null; pauseEl.classList.remove('asking'); } else togglePause(); }
  };
  addEventListener('keydown', onPauseKey);
  function hudEv(e) { if (e.type === 'spawn' && !introSeen.has(e.f.kind)) { introSeen.add(e.f.kind); if (ENEMY_TIP[e.f.kind]) introQ.push(e.f.kind); } }
  function hudTick(dt, now) {
    if (introT > 0) { introT -= dt; if (introT <= 0) { introEl.classList.remove('bx-on'); introGap = 0.45; } }
    else if (introGap > 0) introGap -= dt;
    else if (introQ.length) introShow(introQ.shift());
    routesTick(S.t, now / 1000, dt);                     // 路线指引
  }

  // ---- 每帧 ----
  let last = performance.now(), raf = 0, alive = true, ended = false;
  const FIXED = 0.05;     // sim 固定步长，和验算一致
  let acc = 0;
  function frame(now) {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    let dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (hitStop > 0) { hitStop -= dt; dt = 0; }
    const simDt = paused || ended ? 0 : dt * timeScale * speed;
    acc += simDt;
    while (acc >= FIXED) {
      for (const r of foeViews.values()) { r.px = r.f.pos[0]; r.pz = r.f.pos[1]; }   // 这一步之前的位置，画的时候在两步之间插值
      Sim.step(S, FIXED); acc -= FIXED; for (const e of S.ev) { handle(e); hudEv(e); } S.ev.length = 0;
    }
    const alpha = Math.min(1, acc / FIXED);
    const vdt = paused ? 0 : dt * (timeScale < 1 ? timeScale : 1) * speed;
    if (hoverWare && !S.wares.includes(hoverWare)) { hoverWare = null; if (!popEl && !pending && !dragUid) clearCells(); }
    updateRange(now);
    // 瓷器
    for (const [uid, v] of wareViews) {
      const w = v.w, [x, y, z] = worldOfWare(w);
      if (v.obj.position.y > y) v.obj.position.y = Math.max(y, v.obj.position.y - 6 * dt);   // 落下来
      let ox = 0, oz = 0;
      if (v.lunge > 0) { v.lunge -= vdt; const k = Math.sin(Math.max(0, v.lunge) / 0.18 * Math.PI) * 0.12, d = Sim.FACES[w.face]; ox = d[0] * k; oz = d[1] * k; }
      v.obj.position.x = x + ox; v.obj.position.z = z + oz;
      const s0 = v.s0 || (v.s0 = v.obj.scale.x);
      const hk = s0 * (v.hurt > 0 ? 1 - 0.06 * Math.sin((v.hurt -= vdt) / 0.15 * Math.PI) : 1);
      if (v.recoil > 0) { v.recoil -= vdt; const q = Math.sin(Math.max(0, v.recoil) / 0.14 * Math.PI) * v.recoilAmt; v.obj.scale.set(hk * (1 + q * 0.6), hk * (1 - q), hk * (1 + q * 0.6)); }   // 出手瓶身一压
      else v.obj.scale.setScalar(hk);
      const [sx, sy] = toScreen(x, y + (w.place === 'high' ? 0.98 : 0.72), z);
      v.bar.style.left = sx + 'px'; v.bar.style.top = sy + 'px'; v.bar.firstChild.style.width = Math.max(0, w.hp / w.maxhp * 100) + '%';
      v.bar.classList.toggle('damp', S.t < w.dampUntil);      // 受潮（第二关淋坯）
      // 手动技能攒满了：头顶冒图标
      const manual = !w.sk.auto, ready = manual && S.t >= w.onUntil && w.sp >= w.sk.cost;
      let ic = skillIcons.get(uid);
      if (ready && !ic) {
        ic = document.createElement('div'); ic.className = 'bx-skill'; ic.textContent = { zhenshou: '镇', youhuo: '釉', fengguan: '封' }[w.sk.id] || '技';
        ic.onclick = e => { e.stopPropagation(); Sim.skill(S, uid); }; layer.append(ic); skillIcons.set(uid, ic);
      } else if (!ready && ic) { ic.remove(); skillIcons.delete(uid); }
      if (ic) { ic.style.left = sx + 'px'; ic.style.top = (sy - 8) + 'px'; }
    }
    // 寒潮
    for (const [id, r] of foeViews) {
      const f = r.f;
      if (r.dying !== undefined) {
        r.dying -= vdt;
        if (!r.mixer) { r.obj.scale.setScalar(Math.max(0.01, r.dying / 0.9)); r.obj.position.y -= vdt * 0.4; }
        if (r.mixer) r.mixer.update(vdt);
        if (r.sj) sjNodes(r, 0);                       // 笋将倒下时节数不变（mixer 会把节放回原样）
        if (r.dying <= 0) { scene.remove(r.obj); foeViews.delete(id); }
        continue;
      }
      // 战斗逻辑每秒只算 20 次：在上一步和这一步的位置之间按时间插值，不然寒潮一顿一顿地跳
      const x = r.px === undefined ? f.pos[0] : r.px + (f.pos[0] - r.px) * alpha;
      const z = r.pz === undefined ? f.pos[1] : r.pz + (f.pos[1] - r.pz) * alpha;
      const air = f.air ? Math.sin(Math.min(1, Math.max(0, (S.t - f.air.t0) / f.air.dur)) * Math.PI) * 0.7 : 0;   // 泥蛙跳：抛一道弧
      // 霜铃挤进人堆（离别的地面寒潮不到 0.45 格）时，画面上往镜头那边（+z，南）挪，最多 0.3 格，按距离平滑、按时间缓动，站到人堆前面不被冰壳挡住。
      // 只挪画面：sim 的 f.pos 不动，点选、出手、命中特效照旧按 sim 的位置（11-29 总控）
      let zv = z;
      if (f.kind === 'shuangling') {
        let d = 9;
        for (const g of S.foes) if (g !== f && !g.fly && g.kind !== 'shuangling') d = Math.min(d, Math.hypot(g.pos[0] - f.pos[0], g.pos[1] - f.pos[1]));
        const t = Math.max(0, Math.min(1, 1 - d / 0.45)), want = 0.3 * t * t * (3 - 2 * t);
        r.dz = (r.dz || 0) + (want - (r.dz || 0)) * (1 - Math.exp(-vdt * 5));
        zv = z + r.dz;
      }
      r.obj.position.set(x, air, zv);
      if (f.kind === 'sunjiang') r.obj.scale.setScalar(r.sj ? 1 : 1 + 0.16 * f.nodes);                           // 笋将长一节高一截（正式模型不缩放，插节见 sjNodes）
      if (f.kind === 'xu_e') { const fa = Math.sin(r.bob * 16) * 0.7; if (r.parts.wing1) r.parts.wing1.rotation.x = -fa; if (r.parts['wing-1']) r.parts['wing-1'].rotation.x = fa; }
      const yaw = Math.atan2(-f.dir[1], f.dir[0]);
      r.obj.rotation.y += ((yaw - r.obj.rotation.y + Math.PI * 3) % (Math.PI * 2) - Math.PI) * Math.min(1, dt * 8);
      if (r.mixer) r.mixer.update(vdt * (f.cracked ? 1.5 : 1));
      if (r.sj) sjNodes(r, vdt);
      r.bob += vdt;
      if (r.parts.body && f.kind === 'youshuang') { const s = Math.sin(r.bob * 7); r.parts.body.scale.set(1 + 0.05 * s, 1 - 0.07 * s, 1 + 0.05 * s); }
      if (f.kind === 'feihuiya') {
        const fa = Math.sin(r.bob * 6) * 0.5;
        if (r.parts.wing1) r.parts.wing1.rotation.x = -fa; if (r.parts['wing-1']) r.parts['wing-1'].rotation.x = fa;
        if (r.parts.fly) r.parts.fly.position.y = (r.parts.fly.userData.y0 ?? (r.parts.fly.userData.y0 = r.parts.fly.position.y)) + Math.sin(r.bob * 2) * 0.05;
      }
      if (!r.mixer) {             // 新寒潮的占位动作（正式模型带动画后不走这里）
        if (f.kind === 'suibingtuan' && r.parts.body && !f.blocker) r.parts.body.rotation.z -= vdt * f.spd / 0.27;   // 往前滚
        if (f.kind === 'suibing' && r.parts.body) r.parts.body.position.y = 0.07 + Math.abs(Math.sin(r.bob * 14)) * 0.025;   // 一蹦一蹦地窜
        if (f.kind === 'shuangling') {
          if (r.parts.fly) r.parts.fly.position.y = 0.42 + Math.sin(r.bob * 2.2) * 0.04;
          const sw = (r.ringT > 0 ? (r.ringT -= vdt) / 0.6 : 0) * 0.5 + 0.12;   // 罩冰甲那一下铃铛摆得大
          (r.parts.bells || []).forEach((b, i) => { b.rotation.x = Math.sin(r.bob * 5 + i * 1.3) * sw; });
        }
      }
      if (r.pop > 0) { r.pop = Math.max(0, r.pop - vdt); r.obj.scale.setScalar(1 - r.pop / 0.3 * 0.7); }
      const iced = f.shield > 0 && S.t < f.shieldUntil;      // 霜铃罩的冰甲
      if (iced && !r.ice) { r.ice = makeIceShell(...(ICE_SHELL[f.kind] || [0.3, 0.2])); r.obj.add(r.ice); }   // 三维冰壳：浅青透明、晶面间白棱（特效对话 fx_wares.js）
      if (r.ice) { r.ice.visible = iced; if (iced) r.ice.userData.setStrength(Math.min(1, f.shield / (f.shieldMax || 1))); }   // 冰甲越薄越透
      r.bar.classList.toggle('iced', iced);
      if (r.flash > 0) { r.flash -= dt; }
      if (r.glint > 0) { r.glint -= vdt; }
      if (r.flash > 0 || r.glint > 0 || r.flashOn) {     // 受击闪白：自发光临时调成白；裂出来的小碎冰：冰白，0.8 秒褪掉
        const on = r.flash > 0 || r.glint > 0; r.flashOn = on;
        const gk = r.glint > 0 ? r.glint / 0.8 : 0;
        r.obj.traverse(m => { if (m.isMesh && m.material && m.material.emissive) {
          if (!m.userData.e0) m.userData.e0 = [m.material.emissive.clone(), m.material.emissiveIntensity];
          if (on && gk > 0) { m.material.emissive.set('#d8f4ff'); m.material.emissiveIntensity = 0.3 + 1.2 * gk; }
          else if (on) { m.material.emissive.set('#ffffff'); m.material.emissiveIntensity = 0.18; } else { m.material.emissive.copy(m.userData.e0[0]); m.material.emissiveIntensity = m.userData.e0[1]; } } });   // 闪白 0.55 → 0.18：0.55 会把整只刷白、三维受光看不出来（11-29 夜总控同意）
      }
      if (r.actions && !r.oneShot) play(r, baseAct(r));
      if (r.glow && !r.flashOn) {                          // 泥蛙蓄力：身上越来越亮的黄绿光（被挡满 1 秒起跳）
        const want = r.cur && r.cur.getClip().name === 'charge' ? 0.06 + 0.3 * Math.min(1, (f.blockT || 0) / ((f.jump && f.jump.wait) || 1)) : 0;
        r.glowK = (r.glowK || 0) + (want - (r.glowK || 0)) * Math.min(1, vdt * 10);
        for (const m of r.glow) { m.emissive.set('#a6d62a'); m.emissiveIntensity = r.glowK; }
      }
      // ---- 第二关春潮（特效对话 11-30 夜）：笋将长节嫩芽一亮。泥蛙蓄力的光、絮蛾下雨打湿（絮压暗、扇翅变慢）归建模（上面 r.glow、r.fluff）
      if (r.sproutGlow > 0 && !r.flashOn) {
        r.sproutGlow = Math.max(0, r.sproutGlow - vdt * 1.3); const sg = r.sproutGlow;
        r.obj.traverse(m => { if (m.isMesh && m.material && m.material.emissive && (!r.sj || /tip/i.test(m.name))) {   // 正式模型只亮笋尖（11-30 凌晨：整只发绿太重）
          if (!m.userData.e0) m.userData.e0 = [m.material.emissive.clone(), m.material.emissiveIntensity];
          if (sg > 0) { m.material.emissive.set('#c6ef5a'); m.material.emissiveIntensity = (r.sj ? 0.9 : 0.45) * sg * sg; } else { m.material.emissive.copy(m.userData.e0[0]); m.material.emissiveIntensity = m.userData.e0[1]; } } });
      }
      if (r.discs) for (const d of r.discs) { d.position.y = 0.006 - air; d.scale.setScalar(1 - Math.min(0.45, air * 0.6)); }   // 圆影贴在地上，跳得越高越小
      if (r.fluff) {                                       // 絮蛾下雨：絮打湿发暗、少了绒感，翅膀扇得慢（sim 里下雨飞得慢一半）
        r.wetK = (r.wetK || 0) + ((S.raining ? 1 : 0) - (r.wetK || 0)) * Math.min(1, vdt * 1.5);
        for (const [m, c0, r0] of r.fluff) { m.color.copy(c0).lerp(WET_FLUFF, 0.6 * r.wetK); m.roughness = r0 - 0.45 * r.wetK; }
        if (r.actions && r.actions.walk) r.actions.walk.timeScale = 1 - 0.4 * r.wetK;
      }
      const [sx, sy] = toScreen(x, f.fly ? (f.kind === 'xu_e' ? 1.78 : 2.05) : (BAR_Y[f.kind] || 0.75) * (f.kind === 'sunjiang' ? (r.sj ? 1 + 0.15 * r.sj.gk : 1 + 0.16 * f.nodes) : 1) + air, zv);   // 血条跟着画面位置（霜铃挪过的）
      r.bar.style.left = sx + 'px'; r.bar.style.top = sy + 'px'; r.bar.firstChild.style.width = Math.max(0, f.hp / f.maxhp * 100) + '%';
    }
    for (let i = fxList.length - 1; i >= 0; i--) if (!fxList[i].update(vdt || dt * 0.25)) fxList.splice(i, 1);
    pfx.update(paused ? 0 : (vdt || dt * 0.25));
    spring.update(S);
    // 震屏
    if (shake > 0) { shake -= dt; const k = shake * 0.06; camera.position.set(cam.pos[0] + (Math.random() - 0.5) * k, cam.pos[1] + (Math.random() - 0.5) * k, cam.pos[2]); bg.style.transform = `translate(${(Math.random() - 0.5) * k * 60}px,${(Math.random() - 0.5) * k * 60}px)`; }
    else { camera.position.set(...cam.pos); bg.style.transform = ''; }
    // HUD
    hud.querySelector('.dp b').textContent = Math.floor(S.dp);
    hud.querySelector('.foes').textContent = S.killed.length + S.leaked.length;
    [...firesEl.children].forEach((el, i) => el.classList.toggle('off', i >= S.fires));
    hudTick(dt, now);                                    // 新敌人小卡、开波标记
    tray.setFire(Math.floor(S.dp));
    if (tray.setTime) tray.setTime(S.t);                 // 托盘冷却读秒按局内时间走：暂停、二倍速、拖卡慢放时和能不能放对得上（11-30 界面对话）
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);
  banner('守住窑火', 1500);

  function endGame(result) {
    ended = true;
    banner(result.gaveUp ? '放弃本局' : result.win ? (result.stars === 3 ? '窑火不熄' : '守住了') : '窑火灭了', 4000);
    // 结算页读的字段（约定 07 第五节）：每件上场几次、碎了几次、打死几只
    const units = team.map(u => { const it = S.units[u.uid]; return { uid: u.uid, deployed: it.times, broken: it.broken || 0, kills: it.kills || 0 }; });
    setTimeout(() => { opts.onEnd && opts.onEnd(Object.assign({ levelId, units }, result)); }, 2600);
  }

  return {
    destroy() {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('keydown', onKey);
      pfx.clear(); spring.clear(); tray.destroy(); renderer.dispose(); root.remove();
    },
    _S: S, pause: togglePause,
    get _warm() { return warmInfo; },                   // 调试：寒潮预热了哪几种、从开始到编完多少毫秒（ms）、其中卡住主线程多少毫秒（blockMs）
    get _warmWares() { return warmWareInfo; },          // 调试：瓷器预热，同上
    get _spring() { return spring.snapshot; },          // 调试：第二关春潮状态（受潮、春雨、冒笋点、漏门计数）和事件记录
    _cellScreen: c => toScreen(c[0] + 0.5, tileH(c), c[1] + 0.5)    // 调试：格子中心在舞台上的屏幕坐标（测试脚本模拟拖卡用）
  };
}

window.BXY = window.BXY || {};
window.BXY.Battle = { mount };
window.dispatchEvent(new Event('bxy-battle-ready'));
