// 瓷器普攻特效 · 三维版（第三版，2026-11-29 晚 · 特效对话）。three.js r160，ES module。
// 用户看了第二版说：大致可以，但像 2D 游戏的特效，和 Blender 建出来的三维画风不搭。
// 看了一段的三维小样又说：光影可以更 3D 一点，二段、三段也照着改。
// 这一版每样东西都是真的三维网格，和场景里的瓷器、敌人吃同一套光：
//   瓷针、瓷刺、瓷莲、瓷盘沿、碎瓷片：有厚度（或有弧度）的瓷，外面上釉（MeshPhysicalMaterial + clearcoat，和瓷器同一种釉面），
//     碎片断口是不上釉的素胎；
//   釉线、釉弧、釉环：沿路径现铺的管子，两头尖，有亮面暗面和高光；
//   釉滴：会往下掉，落地摊成一小摊亮釉，过一会儿渗进雪里。
// 光影（11-29 晚第二轮加强）：
//   亮：不用 2D 发光，用场景里预先放好的点光源。命中的灯放在针飞来的那一侧，敌人一边是蓝光、一边是太阳的暖光，明暗分得开；
//       地面是预渲染底图，照不亮，就在底图上按「底图颜色 ×（1 + 光）」补一圈亮，白雪上往灯的颜色偏一点；
//   影：所有网格都投太阳的影子；另外给针、瓷片、釉滴、瓷莲加贴身的接触影（离地越近越小越深），看得出离地多高。
//
// 用法（和第二版一样）：
//   const fx = createPorcelainFx(scene, camera, { scale: 1, floorAt: (x, z) => 地面高, bgUrl: 底图 });
//   fx.attack(段 1|2|3, { from, target: () => 点, ground: () => 脚下, glaze, onHit(段, 点), onRelease(段), quick });
//   每帧 fx.update(dt)；开局可选 fx.warm(renderer) 先把着色器编好，免得第一下卡一帧；
//   fx.prepare([{ kind, glaze }]) 按本局队伍先下载碎瓷花纹（11-30 加，下载到了就传上显卡）
//   fx.broken({ at, glaze, kind, ground })：at 是器身中心，ground 可传瓷器脚下的台面高度
// 11-29 夜加：其余器型 fx.play(器型, opts)、净瓶 fx.heal、技能 fx.skill / fx.endSkill、冰甲 fx.aura / fx.shieldBreak / fx.split、
//   冰壳 makeIceShell(r, y)。实现在 fx_wares.js，每个参数和战斗里怎么接见 docs/重做/特效/器型普攻/说明.md
import * as THREE from 'three';
import { defineWares, makeIceShell } from './fx_wares.js';
import { defineSpring } from './fx_spring3d.js';      // 第二关春潮（11-30）：接口在 pfx.spring 上
export { makeIceShell };
export { DEPLOY_TIMING } from './fx_wares.js';

// 釉色（sRGB 写法，three 会自己换到线性空间）
export const FX_PAL = {
  qinghua: { glaze: '#1f52c4', deep: '#0b215e', light: '#9ec0ff', tip: '#f7f9ff' },
  tonghong: { glaze: '#b8161d', deep: '#52050a', light: '#ffb8a0', tip: '#fff6f1' },
  tonglv: { glaze: '#1f9356', deep: '#093f23', light: '#b6f5d0', tip: '#f4fff8' },
  yingqing: { glaze: '#7cc3b3', deep: '#2a766d', light: '#dcfff5', tip: '#f8fffd' }
};
const WHITE = '#f2efe7', BISQUE = '#e3d2b6', GOLD = '#c99a3e';
const TAU = Math.PI * 2;
const clamp01 = t => Math.min(1, Math.max(0, t));
const easeOut = t => 1 - Math.pow(1 - clamp01(t), 3);
const easeIn = t => Math.pow(clamp01(t), 2);
const easeBack = t => { const x = clamp01(t) - 1; return 1 + 2.7 * x * x * x + 1.7 * x * x; };
const rnd = (a, b) => a + Math.random() * (b - a);
const X_AXIS = new THREE.Vector3(1, 0, 0), Y_AXIS = new THREE.Vector3(0, 1, 0), Z_AXIS = new THREE.Vector3(0, 0, 1);

// ---------------------------------------------------------------- 共用网格
// 有「釉 / 白瓷 / 金」花样的网格都带一个 mark 属性：0 釉色，1 白瓷，2 金；材质里按釉色混，换釉不用换几何体
// 瓷针：一根细长的纺锤，尖朝 +Z，尾巴一颗小珠（像簪子）。长约 0.47 米
const NEEDLE_GEO = (() => {
  const prof = [[0, 0.24], [0.006, 0.2], [0.016, 0.12], [0.027, 0.03], [0.03, -0.01], [0.025, -0.07], [0.015, -0.14], [0.011, -0.165],
    [0.021, -0.18], [0.023, -0.2], [0.016, -0.222], [0, -0.232]];
  const g = new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), 14);
  const pos = g.attributes.position, mark = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    mark[i] = ((y > -0.005 && y < 0.035) || (y > -0.095 && y < -0.075) || y < -0.168) ? 0 : 1;   // 两道钴蓝箍、钴蓝尾珠
  }
  g.setAttribute('mark', new THREE.BufferAttribute(mark, 1));
  g.rotateX(Math.PI / 2);   // 轴从 +Y 转到 +Z，lookAt 直接对准目标
  return g;
})();
const SPHERE = new THREE.SphereGeometry(1, 14, 10);
const DISC = new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2);
const QUAD = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

// 碎瓷片：一块弯的壳（外凸），外面一面上釉、带花纹，里面和断口是素胎。单位大小约 1，用时缩放
function makeShardGeo() {
  const n = 5 + Math.floor(Math.random() * 3), rim = [];
  const ell = rnd(0.55, 0.85);
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + rnd(-0.3, 0.3) * TAU / n, r = rnd(0.6, 1.0);
    rim.push([Math.cos(a) * r, Math.sin(a) * r * ell]);
    const a2 = (i + 0.5) / n * TAU, r2 = r * rnd(0.55, 1.05);        // 断口锯齿
    rim.push([Math.cos(a2) * r2, Math.sin(a2) * r2 * ell]);
  }
  const k = 0.28, th = 0.13;
  const zOut = (x, y) => -k * (x * x + y * y);
  const P = [], UV = [], idx = [], out = [], inn = [];
  const u0 = rnd(0.34, 0.6), v0 = rnd(0.52, 0.74), su = 0.07, sv = 0.07;   // 从瓶身那块取花纹（贴图是正面照，瓶身在中间偏下）
  const add = (x, y, z, u = 0, v = 0) => { P.push(x, y, z); UV.push(u, v); return P.length / 3 - 1; };
  const c0 = add(0, 0, 0, u0, v0);
  for (const [x, y] of rim) out.push(add(x, y, zOut(x, y), u0 + x * su, v0 + y * sv));
  for (let i = 0; i < rim.length; i++) idx.push(c0, out[i], out[(i + 1) % rim.length]);
  const outCount = idx.length;
  const c1 = add(0, 0, -th);
  for (const [x, y] of rim) inn.push(add(x, y, zOut(x, y) - th));
  for (let i = 0; i < rim.length; i++) idx.push(c1, inn[(i + 1) % rim.length], inn[i]);
  for (let i = 0; i < rim.length; i++) {
    const [x0, y0] = rim[i], [x1, y1] = rim[(i + 1) % rim.length];
    const a = add(x0, y0, zOut(x0, y0)), b = add(x1, y1, zOut(x1, y1)), c = add(x1, y1, zOut(x1, y1) - th), d = add(x0, y0, zOut(x0, y0) - th);
    idx.push(a, d, b, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  g.setIndex(idx);
  g.addGroup(0, outCount, 0); g.addGroup(outCount, idx.length - outCount, 1);
  g.computeVertexNormals();
  return g;
}
const SHARD_GEOS = Array.from({ length: 12 }, makeShardGeo);
const SHARD_KINDS = new Set(['tianqiuping', 'hulu', 'yuhuchun', 'meiping', 'xianglu', 'cishi', 'jiangjunguan', 'jingping']);
const SHARD_SINGLE_GLAZE = new Map([['denglongzun', 'tonghong'], ['qinghuapan', 'qinghua'],['guaner','qinghua'],['zhihu','yingqing']]);

// 瓷莲花瓣：一片有弧度的薄瓷（双面），沿 +Y 长，凹面朝 -X（装上去以后凹面朝花心），尖往外翘。
// 青花的「双钩」画法：钴蓝勾边、中间一道筋、根部一抹钴蓝，其余白瓷
function makePetalGeo(L, W, cup, curl) {
  const nu = 12, nv = 12, P = [], MK = [], idx = [];
  for (let i = 0; i <= nu; i++) {
    const u = i / nu, w = W * Math.pow(Math.sin(Math.PI * (0.03 + 0.97 * u)), 0.8) * (1 - 0.2 * u);
    for (let j = 0; j <= nv; j++) {
      const v = j / nv * 2 - 1;
      P.push(cup * (1 - v * v) * w + curl * u * u * L, u * L, v * w);
      const edge = Math.abs(v) > 0.8 || u > 0.93, base = u < 0.2, vein = j === nv / 2 && u > 0.15 && u < 0.7;
      MK.push(edge ? 0 : base ? 0.25 + u * 3 : vein ? 0.35 : 1);
    }
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('mark', new THREE.Float32BufferAttribute(MK, 1));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const PETAL_OUT = makePetalGeo(0.5, 0.17, 0.42, 0.16), PETAL_IN = makePetalGeo(0.32, 0.13, 0.5, 0.08);

// 管子：沿路径每帧现铺，半径按 tt（0 尾 → 1 头）给。colFn(tt) 给每一圈的颜色
class Tube {
  constructor(mat, { N = 30, M = 8, colFn = null } = {}) {
    this.N = N; this.M = M;
    const V = (N + 1) * (M + 1);
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(V * 3), 3); this.pos.setUsage(THREE.DynamicDrawUsage);
    this.nor = new THREE.BufferAttribute(new Float32Array(V * 3), 3); this.nor.setUsage(THREE.DynamicDrawUsage);
    const col = new Float32Array(V * 3), c = new THREE.Color('#ffffff');
    for (let i = 0; i <= N; i++) { if (colFn) colFn(i / N, c); for (let j = 0; j <= M; j++) c.toArray(col, (i * (M + 1) + j) * 3); }
    const idx = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    g.setIndex(idx); g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.castShadow = true; this.mesh.frustumCulled = false; this.mesh.userData.ownGeo = true;
    this._P = new THREE.Vector3(); this._Q = new THREE.Vector3(); this._R = new THREE.Vector3(); this._T = new THREE.Vector3();
    this._A = new THREE.Vector3(); this._B = new THREE.Vector3(); this._n = new THREE.Vector3();
  }
  // path(s, out)：s 0..1 → 世界坐标；ref：给横截面定方向的参考轴（弧线用弧所在平面的法线）
  lay(path, s0, s1, rad, ref) {
    const { N, M } = this, p = this.pos.array, q = this.nor.array, P = this._P, T = this._T, A = this._A, B = this._B, n = this._n;
    const e = 0.004;
    for (let i = 0; i <= N; i++) {
      const tt = i / N, s = s0 + (s1 - s0) * tt;
      path(Math.min(1, s + e), this._Q); path(Math.max(0, s - e), this._R);
      T.subVectors(this._Q, this._R); if (T.lengthSq() < 1e-12) T.set(0, 0, 1); T.normalize();
      path(s, P);
      A.crossVectors(T, ref); if (A.lengthSq() < 1e-6) A.crossVectors(T, Math.abs(T.x) < 0.9 ? X_AXIS : Z_AXIS);
      A.normalize(); B.crossVectors(T, A);
      const r = Math.max(0, rad(tt));
      for (let j = 0; j <= M; j++) {
        const th = j / M * TAU, cs = Math.cos(th), sn = Math.sin(th), k = (i * (M + 1) + j) * 3;
        n.set(A.x * cs + B.x * sn, A.y * cs + B.y * sn, A.z * cs + B.z * sn);
        p[k] = P.x + n.x * r; p[k + 1] = P.y + n.y * r; p[k + 2] = P.z + n.z * r;
        q[k] = n.x; q[k + 1] = n.y; q[k + 2] = n.z;
      }
    }
    this.pos.needsUpdate = true; this.nor.needsUpdate = true;
  }
}

// 贴地的环（瓷盘沿、水波、冰圈、封罐的范围）：横截面 prof 绕圆心转一圈，[外扩, 高, mark]。
// 半径每帧变，横截面不变（不能直接缩放，缩放会把唇也拉宽）。motif(角度) 返回那一圈哪个截面点改成釉色（画波纹）
// 瓷盘沿（三段）：一圈低低的圆唇，里沿钴蓝、顶上白瓷带一道钴蓝波纹（卷草的意思）、外沿一道金
const PLATE_PROF = [[-0.1, 0, 0], [-0.094, 0.032, 0], [-0.07, 0.058, 1], [-0.035, 0.07, 1], [0, 0.074, 1], [0.035, 0.07, 1], [0.068, 0.056, 1], [0.088, 0.034, 2], [0.1, 0, 2]];
const PLATE_MOTIF = th => 4 + Math.round(Math.sin(th * 10) * 1.4);
class LatheRing {
  constructor(mat, prof = PLATE_PROF, { seg = 112, motif = null } = {}) {
    const np = prof.length, V = (seg + 1) * np;
    this.seg = seg; this.np = np; this.prof = prof;
    this.n2 = prof.map((p, k) => {
      const a = prof[Math.max(0, k - 1)], b = prof[Math.min(np - 1, k + 1)];
      const tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
      return [-ty / l, tx / l];
    });
    const mark = new Float32Array(V), idx = [];
    for (let s = 0; s <= seg; s++) {
      const th = s / seg * TAU, wave = motif ? motif(th) : -1;
      for (let k = 0; k < np; k++) mark[s * np + k] = k === wave ? 0.1 : prof[k][2];
    }
    for (let s = 0; s < seg; s++) for (let k = 0; k < np - 1; k++) { const a = s * np + k, b = a + np, c = a + 1, d = b + 1; idx.push(a, b, c, c, b, d); }
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(V * 3), 3); this.pos.setUsage(THREE.DynamicDrawUsage);
    this.nor = new THREE.BufferAttribute(new Float32Array(V * 3), 3); this.nor.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('normal', this.nor); g.setAttribute('mark', new THREE.BufferAttribute(mark, 1)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.userData.ownGeo = true;
  }
  set(c, R, hs, wide = 1) {
    const { seg, np } = this, p = this.pos.array, q = this.nor.array;
    for (let s = 0; s <= seg; s++) {
      const th = s / seg * TAU, cs = Math.cos(th), sn = Math.sin(th);
      for (let k = 0; k < np; k++) {
        const i = (s * np + k) * 3, rr = R + this.prof[k][0] * wide, n = this.n2[k];
        p[i] = c.x + rr * cs; p[i + 1] = c.y + this.prof[k][1] * hs * wide; p[i + 2] = c.z + rr * sn;
        const nx = n[0] * Math.max(0.2, hs), ny = n[1], l = Math.hypot(nx, ny) || 1;
        q[i] = nx / l * cs; q[i + 1] = ny / l; q[i + 2] = nx / l * sn;
      }
    }
    this.pos.needsUpdate = true; this.nor.needsUpdate = true;
  }
}

// 地上的补光：在底图上把这一圈按「底图颜色 ×（1 + 光）」提亮；白雪本来就满了，往灯的颜色偏一点。画在影子层下面，影子照样压在上面
const FLAT_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const POOL_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uBg; uniform vec2 uRes; uniform vec4 uView; uniform vec3 uCol; uniform float uI;
void main(){
  vec2 p = vUv * 2.0 - 1.0; float r2 = dot(p, p);
  if (r2 > 1.0) discard;
  float f = 1.0 - r2; f = f * f;
  vec2 s = gl_FragCoord.xy / uRes;
  vec3 bg = texture2D(uBg, uView.xy + s * uView.zw).rgb;
  float k = uI * f;
  vec3 lit = min(bg * (1.0 + uCol * k) + uCol * k * 0.05, vec3(1.0));
  float full = smoothstep(0.72, 0.92, min(min(bg.r, bg.g), bg.b));
  vec3 tint = bg * mix(vec3(1.0), uCol / max(max(uCol.r, uCol.g), max(uCol.b, 1e-3)), 0.4 * min(k, 1.0));
  gl_FragColor = vec4(mix(lit, tint, full), smoothstep(0.0, 0.04, k));
}`;
// 接触影：一团往外淡的暗色，一个 InstancedMesh 画全部
const BLOB_VS = `attribute float aA; varying vec2 vUv; varying float vA;
void main(){ vUv = uv; vA = aA; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`;
const BLOB_FS = `precision highp float; varying vec2 vUv; varying float vA;
void main(){ float r = length(vUv * 2.0 - 1.0); float a = vA * (1.0 - smoothstep(0.15, 1.0, r)); if (a < 0.003) discard; gl_FragColor = vec4(0.05, 0.07, 0.13, a); }`;

export function createPorcelainFx(scene, camera, { scale = 1, floorAt = () => 0, bgUrl = 'assets/battle/l1_bg.webp', texBase = 'assets/ui/porcelain/' } = {}) {
  const live = [];
  const group = new THREE.Group(); group.name = 'fx3d'; scene.add(group);
  const spawn = update => live.push({ update });
  const later = (sec, fn) => { let t = 0; spawn(dt => { t += dt; if (t >= sec) { fn(); return false; } return true; }); };
  // 让位区（11-30 总控：碎冰团裂开那一下被别的打击特效盖住了）：某处要让玩家看清的那一小会儿，
  // 落在附近的命中碎片、水花、火星、水冠只出 3 成，命中灯也暗一些
  const quiets = [];
  const quietK = p => { for (const q of quiets) if (Math.hypot(p.x - q.c.x, p.z - q.c.z) < q.r) return 0.3; return 1; };
  const quietN = (p, n) => (n > 0 ? Math.max(1, Math.round(n * quietK(p))) : n);
  function quiet(c, r, dur) { const q = { c: c.clone(), r: r * scale }; quiets.push(q); later(dur, () => { const i = quiets.indexOf(q); if (i >= 0) quiets.splice(i, 1); }); }
  const tmp = new THREE.Vector3(), camPos = new THREE.Vector3();
  const CR = new THREE.Vector3(), CU = new THREE.Vector3();
  const camAxes = () => { CR.set(1, 0, 0).applyQuaternion(camera.quaternion); CU.set(0, 1, 0).applyQuaternion(camera.quaternion); camera.getWorldPosition(camPos); };
  const toCamOf = p => new THREE.Vector3().subVectors(camPos, p).normalize();

  // ---- 材质：每种釉一套，共用不销毁
  const white1 = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white1.needsUpdate = true; white1.colorSpace = THREE.SRGBColorSpace;
  // 下载来的贴图（关卡底图、碎瓷花纹）一到就传上显卡（11-30 总控查卡顿：不然要等第一次画出来才传，
  // 底图 1920×1080 在第一次出手那帧传，卡 28 毫秒）。renderer 在 warm 时记下
  let R = null;
  const upTex = t => { if (R) try { R.initTexture(t); } catch (e) { /* 传不上就等第一次画的时候再传 */ } };
  const matCache = {};
  const phys = o => new THREE.MeshPhysicalMaterial(Object.assign({ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.75 }, o));
  // 带 mark 的瓷：0 釉色、1 白瓷、2 金
  function wareMat(P, side) {
    const m = phys({ color: '#ffffff', roughness: 0.14, side });
    const u = { uGlz: { value: new THREE.Color(P.glaze) }, uWht: { value: new THREE.Color(WHITE) }, uGld: { value: new THREE.Color(GOLD) } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float mark; varying float vMark;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMark = mark;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vMark; uniform vec3 uGlz; uniform vec3 uWht; uniform vec3 uGld;')
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vMark <= 1.0 ? mix(uGlz, uWht, vMark) : mix(uWht, uGld, vMark - 1.0);');
    };
    m.customProgramCacheKey = () => 'fx3d-ware';
    return m;
  }
  // 碎瓷片外面的花纹取那件瓷器自己的贴图（assets/ui/porcelain/<器型>_<釉>.webp）
  const shardCache = {};
  function mats(glaze, kind = 'tianqiuping') {
    const g = FX_PAL[glaze] ? glaze : 'qinghua', key = kind + '_' + g;
    if (shardCache[key]) return shardCache[key];
    const M = baseMats(g);
    const shardOut = phys({ color: g === 'qinghua' ? WHITE : M.P.glaze, map: white1, roughness: 0.16 });
    if (SHARD_KINDS.has(kind) || SHARD_SINGLE_GLAZE.get(kind) === g) {
      new THREE.TextureLoader().load(`${texBase}${key}.webp`, t => {
        t.colorSpace = THREE.SRGBColorSpace; t.flipY = false;
        shardOut.map = t; shardOut.color.set('#ffffff'); upTex(t);
      });
    }
    return (shardCache[key] = { ...M, shardOut });
  }
  function baseMats(glaze) {
    if (matCache[glaze]) return matCache[glaze];
    const P = FX_PAL[glaze] || FX_PAL.qinghua;
    return (matCache[glaze] = {
      P,
      tube: phys({ color: '#ffffff', vertexColors: true, roughness: 0.1, emissive: P.glaze, emissiveIntensity: 0.05 }),
      drop: phys({ color: P.glaze, roughness: 0.06, emissive: P.glaze, emissiveIntensity: 0.04 }),
      splat: phys({ color: P.glaze, roughness: 0.04, clearcoatRoughness: 0.02 }),
      white: phys({ color: WHITE, roughness: 0.18 }),
      bisque: new THREE.MeshStandardMaterial({ color: BISQUE, roughness: 0.78, envMapIntensity: 0.6 }),
      ware: wareMat(P, THREE.FrontSide), wareDS: wareMat(P, THREE.DoubleSide)
    });
  }
  const tubeCol = P => {
    const g = new THREE.Color(P.glaze), d = new THREE.Color(P.deep), w = new THREE.Color(P.tip);
    return (tt, c) => { if (tt > 0.86) c.copy(g).lerp(w, (tt - 0.86) / 0.14); else c.copy(d).lerp(g, Math.pow(tt / 0.86, 0.6)); };
  };

  // ---- 网格的增删
  function add(geo, mat, pos, s = 1, parent = group) {
    const m = new THREE.Mesh(geo, mat); m.position.copy(pos); m.scale.setScalar(s);
    m.castShadow = true; m.frustumCulled = false; parent.add(m); return m;
  }
  function kill(m) {
    if (!m.parent) return;
    m.parent.remove(m);
    if (m.userData.ownGeo) m.geometry.dispose();
    if (m.userData.ownMat) m.material.dispose();
  }

  // ---- 点光源池：开局就放进场景（中途加灯会让所有材质重编着色器，卡一下）
  const pools = [];
  let bgTex = null, groundLight = true;
  const viewRect = new THREE.Vector4(0, 0, 1, 1);
  if (bgUrl) new THREE.TextureLoader().load(bgUrl, t => { t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; bgTex = t; for (const o of pools) o.pool.material.uniforms.uBg.value = t; upTex(t); });
  const resV = new THREE.Vector2();
  for (let i = 0; i < 5; i++) {
    const L = new THREE.PointLight('#ffffff', 0, 2, 2); L.castShadow = false; scene.add(L);
    const pool = new THREE.Mesh(QUAD, new THREE.ShaderMaterial({ vertexShader: FLAT_VS, fragmentShader: POOL_FS, transparent: true, depthWrite: false,
      uniforms: { uBg: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uView: { value: viewRect }, uCol: { value: new THREE.Color() }, uI: { value: 0 } } }));
    pool.renderOrder = -2; pool.visible = false; pool.frustumCulled = false;
    pool.onBeforeRender = r => { r.getDrawingBufferSize(resV); pool.material.uniforms.uRes.value.copy(resV); };
    scene.add(pool);
    pools.push({ L, pool, busy: false });
  }
  function takeLight() {
    let o = pools.find(p => !p.busy);
    if (!o) o = pools.reduce((a, b) => (a.L.intensity <= b.L.intensity ? a : b));
    o.busy = true; o.L.intensity = 0; o.owner = {}; return o;   // 灯都占着时借走最暗的那盏；owner 换了，原来那盏光自己停手
  }
  // 一盏会亮会灭的灯：at(out) 给位置；attack 秒亮起（ramp 为真时匀着亮，聚气用），hold 秒保持，release 秒衰减
  function glow(at, color, { peak = 1, dist = 1.6, attack = 0.02, hold = 0, release = 0.2, ramp = false, paintGround = true }) {
    const o = takeLight(), L = o.L, me = o.owner; L.color.set(color); L.distance = dist * scale;
    o.paintGround = paintGround;
    const dim = () => {
      if (o.owner !== me) return;
      L.intensity = 0;
      o.busy = false;
      o.owner = null;
    };
    let t = 0;
    spawn(dt => {
      if (o.owner !== me) return false;
      t += dt; at(L.position);
      let k;
      if (t < attack) k = ramp ? Math.pow(t / attack, 1.6) : easeOut(t / attack);
      else if (t < attack + hold) k = 1;
      else k = Math.exp(-4.5 * (t - attack - hold) / release) * (1 - clamp01((t - attack - hold - release * 0.8) / (release * 0.2)));
      L.intensity = peak * k;
      if (t >= attack + hold + release) { dim(); return false; }
      return true;
    });
    return dim;
  }
  function updatePools() {
    for (const o of pools) {
      const { L, pool } = o, u = pool.material.uniforms;
      if (!groundLight || !o.paintGround || !bgTex || L.intensity <= 0.001) { pool.visible = false; continue; }
      const fl = floorAt(L.position.x, L.position.z), h = Math.max(0.2, L.position.y - fl), d = L.distance;
      if (h >= d * 0.9) { pool.visible = false; continue; }
      const R = Math.min(0.95 * scale, Math.sqrt(d * d - h * h) * 0.62);
      pool.visible = true; pool.position.set(L.position.x, fl + 0.006, L.position.z); pool.scale.set(R * 2, 1, R * 2);
      u.uCol.value.copy(L.color); u.uI.value = Math.min(0.8, L.intensity / (h * h) * 0.12);
    }
  }

  // ---- 接触影：登记要有影子的网格，每帧在它正下方的地上画一团（离地越近越小越深）
  const BLOB_MAX = 220;
  const blobGeo = QUAD.clone(), blobA = new THREE.InstancedBufferAttribute(new Float32Array(BLOB_MAX), 1);
  blobA.setUsage(THREE.DynamicDrawUsage); blobGeo.setAttribute('aA', blobA);
  const blobs = new THREE.InstancedMesh(blobGeo, new THREE.ShaderMaterial({ vertexShader: BLOB_VS, fragmentShader: BLOB_FS, transparent: true, depthWrite: false }), BLOB_MAX);
  blobs.instanceMatrix.setUsage(THREE.DynamicDrawUsage); blobs.frustumCulled = false; blobs.renderOrder = -1; blobs.count = 0; scene.add(blobs);
  const casters = [];
  const blob = (m, r, { floor = null, ref = null, dark = 1 } = {}) => casters.push({ m, r, floor, ref: ref || m.scale.x, dark });
  const bm = new THREE.Matrix4(), bp = new THREE.Vector3();
  function updateBlobs() {
    let n = 0;
    for (let i = casters.length - 1; i >= 0; i--) {
      const c = casters[i];
      if (!c.m.parent) { casters.splice(i, 1); continue; }
      if (!c.m.visible || n >= BLOB_MAX) continue;
      c.m.getWorldPosition(bp);
      const fl = c.floor !== null ? c.floor : floorAt(bp.x, bp.z), h = Math.max(0, bp.y - fl);
      const k = clamp01(c.m.scale.x / c.ref);
      const a = 0.42 * c.dark * Math.pow(clamp01(1 - h / (1.6 * scale)), 1.5) * Math.min(1, k * 1.5);
      if (a < 0.01) continue;
      const s = 2 * c.r * k * (1 + 1.1 * h / scale);
      bm.makeScale(s, 1, s).setPosition(bp.x, fl + 0.004, bp.z);
      blobs.setMatrixAt(n, bm); blobA.setX(n, a); n++;
    }
    blobs.count = n; blobs.instanceMatrix.needsUpdate = true; blobA.needsUpdate = true;
  }

  // ---- 会落地的小东西：v 速度，w 角速度（轴 × 弧度/秒），floor 地面高，rest 落地时离地多高
  function body(m, { v, w = null, g = 9.8, drag = 0.4, floor = 0, rest = 0.01, bounce = 0.3, life = 0.8, shrinkAt = 0.72, onLand = null, stretch = 0 }) {
    let t = 0; const s0 = m.scale.clone(), q = new THREE.Quaternion(), ax = new THREE.Vector3();
    spawn(dt => {
      t += dt;
      v.y -= g * dt; v.multiplyScalar(Math.max(0, 1 - drag * dt));
      m.position.addScaledVector(v, dt);
      if (w && w.lengthSq() > 1e-6) { q.setFromAxisAngle(ax.copy(w).normalize(), w.length() * dt); m.quaternion.premultiply(q); }
      if (stretch) {    // 釉滴顺着速度拉长
        const sp = v.length();
        if (sp > 0.05) m.quaternion.setFromUnitVectors(Z_AXIS, ax.copy(v).divideScalar(sp));
        m.scale.set(s0.x, s0.y, s0.z * (1 + sp * stretch));
      }
      if (floor !== null && m.position.y < floor + rest && v.y < 0) {
        if (onLand) { onLand(m.position.clone().setY(floor)); kill(m); return false; }
        m.position.y = floor + rest; v.y = -v.y * bounce; v.x *= 0.45; v.z *= 0.45; if (w) w.multiplyScalar(0.4);
      }
      const k = t / life;
      if (k > shrinkAt && !stretch) m.scale.copy(s0).multiplyScalar(Math.max(0.001, 1 - (k - shrinkAt) / (1 - shrinkAt)));
      if (k >= 1) { kill(m); return false; }
      return true;
    });
  }
  // 地上一小摊釉：摊开 → 停一会 → 缩小渗进去
  function splat(p, M, r) {
    const m = add(DISC, M.splat, tmp.copy(p).setY(p.y + 0.004 + Math.random() * 0.002), 0.001);
    m.castShadow = false; m.receiveShadow = true; m.rotation.y = rnd(0, TAU);
    const sx = r * rnd(0.85, 1.25), sz = r * rnd(0.7, 1.0), life = rnd(0.45, 0.7);
    let t = 0;
    spawn(dt => {
      t += dt; const k = t / life;
      const s = k < 0.12 ? easeOut(k / 0.12) : 1 - easeIn((k - 0.55) / 0.45);
      m.scale.set(sx * Math.max(0.001, s), 1, sz * Math.max(0.001, s));
      if (k >= 1) { kill(m); return false; } return true;
    });
  }
  function drop(p, M, { r, v, floor, life = 1.2, stretch = 0.09, g = 9.8, splatOn = true }) {
    const m = add(SPHERE, M.drop, p, r); m.receiveShadow = true;
    blob(m, r * 1.3, { floor });
    body(m, { v, floor, rest: 0, life, stretch, g, drag: 0.6, onLand: splatOn ? q => splat(q, M, r * rnd(1.6, 2.4)) : () => {} });
  }
  // 碎瓷片一把：往 fwd 那边飞，pat 比例带花纹，其余白瓷
  function shards(at, fwd, M, { n, pat = 0.7, spread = 1.1, sp = [1.6, 3.2], up = [1.4, 2.8], size = [0.085, 0.12], floor, out = null, mat = null, life = [0.75, 1.0] }) {
    n = quietN(at, n);
    for (let i = 0; i < n; i++) {
      const isPat = Math.random() < pat;
      const s = scale * rnd(size[0], size[1]) * (isPat ? 1.1 : 0.85);
      const m = add(SHARD_GEOS[Math.floor(Math.random() * SHARD_GEOS.length)], mat || [isPat ? M.shardOut : M.white, M.bisque], at, s);
      m.receiveShadow = true;
      m.quaternion.setFromEuler(new THREE.Euler(rnd(0, TAU), rnd(0, TAU), rnd(0, TAU)));
      const v = out ? out(i).multiplyScalar(rnd(sp[0], sp[1]) * scale) : fwd.clone().applyAxisAngle(Y_AXIS, rnd(-spread, spread)).multiplyScalar(rnd(sp[0], sp[1]) * scale);
      v.y += rnd(up[0], up[1]) * scale;
      const w = new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(14, 26));
      blob(m, s * 0.9, { floor });
      body(m, { v, w, floor, rest: 0.008 * scale, bounce: 0.32, drag: 0.5, life: rnd(life[0], life[1]), shrinkAt: 0.72 });
    }
  }
  // 釉溅一圈：往四周、偏前
  function splash(at, fwd, M, { n, floor, sp = [0.9, 2.0], up = [1.6, 3.0], r = 0.021, ahead = [0.6, 1.4] }) {
    n = quietN(at, n);
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + rnd(-0.3, 0.3), s = rnd(sp[0], sp[1]) * scale;
      const v = new THREE.Vector3(Math.cos(a) * s, rnd(up[0], up[1]) * scale, Math.sin(a) * s).addScaledVector(fwd, rnd(ahead[0], ahead[1]) * scale);
      drop(at.clone(), M, { r: r * scale * rnd(0.8, 1.4), v, floor });
    }
  }
  // 聚釉：n 颗釉珠从四周螺旋收进瓶口
  function gather(A, M, { n, dur, r0, spiral, size = 0.024, rise = [-0.05, 0.18] }) {
    for (let i = 0; i < n; i++) {
      const a0 = i / n * TAU + rnd(-0.3, 0.3), rr0 = r0 * scale * rnd(0.8, 1.15), y0 = rnd(rise[0], rise[1]) * scale, rr = size * scale * rnd(0.8, 1.2), dl = rnd(0, dur * 0.3);
      const m = add(SPHERE, M.drop, A, rr * 0.001);
      let t = -dl;
      spawn(dt => {
        t += dt; if (t < 0) return true;
        const k = t / (dur - dl), e = easeIn(k), a = a0 + spiral * e, r = rr0 * (1 - e);
        m.position.set(A.x + Math.cos(a) * r, A.y + y0 * (1 - e), A.z + Math.sin(a) * r);
        m.scale.setScalar(rr * (0.5 + 0.5 * Math.min(1, k * 3)) * (1 - 0.4 * e));
        if (k >= 1) { kill(m); return false; } return true;
      });
    }
  }
  // 一圈釉环（垂直于 dir），半径从 r0 推到 r1，同时变细
  function ring(c, dir, M, { r0, r1, thick, life, push = 0.12 }) {
    const tube = new Tube(M.tube, { N: 28, M: 6, colFn: tubeCol(M.P) }); group.add(tube.mesh);
    const u = new THREE.Vector3().crossVectors(dir, Math.abs(dir.y) < 0.9 ? Y_AXIS : X_AXIS).normalize(), w = new THREE.Vector3().crossVectors(dir, u);
    let t = 0; const ph = rnd(0, TAU);
    spawn(dt => {
      t += dt; const k = t / life, R = r0 + (r1 - r0) * easeOut(k), pz = push * scale * easeOut(k);
      tube.lay((s, o) => o.copy(c).addScaledVector(dir, pz).addScaledVector(u, Math.cos(s * TAU + ph) * R).addScaledVector(w, Math.sin(s * TAU + ph) * R),
        0, 1, tt => thick * (1 - easeIn(k)) * (0.75 + 0.25 * Math.sin(tt * TAU * 3)), dir);
      if (k >= 1) { kill(tube.mesh); return false; } return true;
    });
  }
  // 命中的灯：放在针飞来的那一侧、稍高，敌人朝攻击方向那面被照亮，背面还是太阳光
  function hitLight(B, dir, P, { peak, dist, release }) {
    const at = B.clone().addScaledVector(dir, -0.32 * scale); at.y += 0.24 * scale;
    glow(o => o.copy(at), P.light, { peak: peak * (0.35 + 0.65 * quietK(B)), dist, attack: 0.012, release });
  }

  // ---- 一根瓷针连釉线飞过去。path(s, out)：0 出手 → 1 命中；onArrive(到达时的飞行方向) 在针头到达那一帧调
  function shot(M, { A, B, path, NS, rmax, travel, linger, tail = 0.62, strands = 0, lightPeak = 1.1, dripGap = 0.02, onArrive }) {
    const P = M.P;
    let len = 0; { const a = new THREE.Vector3(), b = new THREE.Vector3(); path(0, a); for (let i = 1; i <= 16; i++) { path(i / 16, b); len += a.distanceTo(b); a.copy(b); } }
    const nd = add(NEEDLE_GEO, M.ware, A, NS);
    blob(nd, 0.05 * NS, { dark: 0.8 });
    const trail = new Tube(M.tube, { N: 34, M: 8, colFn: tubeCol(P) }); group.add(trail.mesh);
    const helix = [];
    for (let k = 0; k < strands; k++) { const tb = new Tube(M.tube, { N: 40, M: 5, colFn: tubeCol(P) }); group.add(tb.mesh); helix.push(tb); }
    const st = { s: 0 };
    glow(o => { path(st.s, o).y += 0.05; }, P.light, { peak: lightPeak, dist: 1.5, attack: 0.03, hold: travel, release: 0.06 });
    const P0 = new THREE.Vector3(), Pa = new THREE.Vector3(), Pb = new THREE.Vector3(), tan = new THREE.Vector3();
    const dirN = new THREE.Vector3().subVectors(B, A).normalize();
    const hu = new THREE.Vector3().crossVectors(dirN, Math.abs(dirN.y) < 0.95 ? Y_AXIS : X_AXIS).normalize(), hw = new THREE.Vector3().crossVectors(dirN, hu);
    let t = 0, hit = false, acc = 0, spin = rnd(0, TAU);
    spawn(dt => {
      t += dt;
      const hs = Math.min(1, Math.pow(t / travel, 1.1)), after = Math.max(0, t - travel);
      st.s = hs;
      if (!hit) {
        path(hs, P0); path(Math.min(1, hs + 0.01), Pa); path(Math.max(0, hs - 0.01), Pb); tan.subVectors(Pa, Pb).normalize();
        nd.position.copy(P0).addScaledVector(tan, -0.24 * NS);
        nd.lookAt(Pa.copy(nd.position).add(tan)); spin += dt * 45; nd.rotateZ(spin);
      }
      const front = hit ? 1 : Math.max(0, hs - 0.47 * NS * 0.85 / len);
      const back0 = Math.max(0, hs - tail);
      const back = back0 + (front - back0) * easeIn(after / linger);
      const thin = 1 - easeIn(after / linger) * 0.9;
      trail.lay(path, back, front, tt => rmax * thin * Math.pow(tt, 0.75) * (0.45 + 0.55 * Math.min(1, (1 - tt) / 0.1)), Y_AXIS);
      // 两股细釉绕着主釉线拧（三段）
      helix.forEach((tb, k) => {
        const off = rmax * 2.4, span = Math.max(1e-3, front - back);
        tb.lay((s, o) => {
          path(s, o);
          const th = s * len * 7 + k * Math.PI + t * 30, e = Math.sin(Math.PI * clamp01((s - back) / span));
          return o.addScaledVector(hu, Math.cos(th) * off * e).addScaledVector(hw, Math.sin(th) * off * e);
        }, back, front, tt => rmax * 0.42 * thin * Math.pow(Math.sin(Math.PI * tt), 0.5), dirN);
      });
      // 釉线一路往下滴
      if (!hit && hs > 0.1 && dripGap) {
        acc += dt;
        while (acc > dripGap) {
          acc -= dripGap;
          const q = path(rnd(back, front), new THREE.Vector3());
          drop(q, M, { r: 0.018 * scale * rnd(0.8, 1.3), v: new THREE.Vector3(rnd(-0.4, 0.4), rnd(-0.3, 0.6), rnd(-0.4, 0.4)).addScaledVector(tan, rnd(0.8, 1.8)), floor: floorAt(q.x, q.z) });
        }
      }
      if (hs >= 1 && !hit) {
        hit = true; kill(nd);
        path(1, Pa); path(0.97, Pb);
        onArrive && onArrive(new THREE.Vector3().subVectors(Pa, Pb).normalize());
      }
      if (after >= linger) { kill(trail.mesh); helix.forEach(h => kill(h.mesh)); return false; }
      return true;
    });
  }

  // ---- 命中件
  // 瓷刺：方向大致铺在面朝镜头的平面里（远看是一颗星），再往镜头和四周歪一点（转起来看得出是立体的）
  function spikes(c, toCam, M, { n, len, life }) {
    n = quietN(c, n);
    const a0 = rnd(0, TAU);
    for (let i = 0; i < n; i++) {
      const a = a0 + i / n * TAU + rnd(-0.15, 0.15);
      const d = new THREE.Vector3().addScaledVector(CR, Math.cos(a)).addScaledVector(CU, Math.sin(a)).addScaledVector(toCam, rnd(-0.35, 0.5)).normalize();
      const L = len * (i % 2 ? 0.62 : 1) * rnd(0.9, 1.1);
      const m = add(NEEDLE_GEO, M.ware, c, 0.001);
      m.lookAt(tmp.copy(c).add(d));
      let t = 0;
      spawn(dt => {
        t += dt; const k = t / life;
        const grow = k < 0.25 ? easeOut(k / 0.25) : 1 - easeIn((k - 0.25) / 0.75);
        const s = Math.max(0.001, grow) * L / 0.47;
        m.scale.set(s * 0.6, s * 0.6, s);
        m.position.copy(c).addScaledVector(d, 0.235 * s + 0.04 * scale);   // 尾巴贴着命中点，尖朝外
        if (k >= 1) { kill(m); return false; } return true;
      });
    }
  }
  // 釉弧：在法线为 nrm 的平面里绕 c 甩一笔。curl > 0 时越往前半径越小，卷成钩（二段）
  function arc(c, nrm, M, { R, a0, span, rmax, life, delay = 0, draw = 0.32, spin = 0.9, curl = 0, dirSign = 1 }) {
    if (quietK(c) < 1) { R *= 0.7; rmax *= 0.5; }      // 让位区里：弧小一圈、细一半
    const u = new THREE.Vector3().crossVectors(nrm, Math.abs(nrm.y) < 0.95 ? Y_AXIS : X_AXIS).normalize(), w = new THREE.Vector3().crossVectors(nrm, u);
    const tube = new Tube(M.tube, { N: 30, M: 7, colFn: tubeCol(M.P) }); tube.mesh.visible = false; group.add(tube.mesh);
    let t = -delay;
    spawn(dt => {
      t += dt; if (t < 0) return true;
      tube.mesh.visible = true;
      const k = t / life, head = easeOut(k / draw), tail = easeIn((k - draw * 0.6) / (1 - draw * 0.6));
      const rr = R * (0.75 + 0.45 * easeOut(k)), off = spin * easeOut(k);
      tube.lay((s, o) => { const a = a0 + dirSign * (off + span * s), r = rr * (1 - curl * s); return o.copy(c).addScaledVector(u, Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r); },
        tail, Math.max(tail + 1e-3, head), tt => rmax * Math.pow(Math.sin(Math.PI * tt), 0.6) * (0.55 + 0.45 * tt), nrm);
      if (k >= 1) { kill(tube.mesh); return false; } return true;
    });
  }
  // 歪着的平面法线：大致朝镜头，往 phi 方向歪
  const tilted = (toCam, phi, k = 0.85) => toCam.clone().addScaledVector(CR, Math.cos(phi) * k).addScaledVector(CU, Math.sin(phi) * k).normalize();

  // 青花瓷莲（三段）：外 8 瓣、内 5 瓣，从花苞弹开 → 停一下 → 每瓣碎成瓷片飞出去
  function lotus(C, axis, M, { open = 0.12, hold = 0.14, floor }) {
    if (quietK(C) < 1) return;                          // 让位区里：瓷莲整朵不开（它最大、最挡）
    const S = scale;
    const g = new THREE.Group(); g.position.copy(C); g.quaternion.setFromUnitVectors(Y_AXIS, axis); g.scale.setScalar(S * 0.3); group.add(g);
    const spin = new THREE.Group(); g.add(spin);
    const petals = [];
    for (const [n, geo, r0, phiC, phiO, off, big] of [[8, PETAL_OUT, 0.05, 0.22, 1.2, 0, 1], [5, PETAL_IN, 0.03, 0.1, 0.62, 0.31, 0]]) {
      for (let i = 0; i < n; i++) {
        const pv = new THREE.Object3D(); pv.rotation.y = i / n * TAU + off; spin.add(pv);
        const m = add(geo, M.wareDS, new THREE.Vector3(r0, 0, 0), 1, pv); m.receiveShadow = true;
        petals.push({ m, phiC, phiO, big, d: i * 0.008 });
      }
    }
    const bead = add(SPHERE, M.drop, new THREE.Vector3(0, 0.04, 0), 0.06, spin);
    blob(g, 0.42 * S, { floor, ref: S, dark: 0.9 });
    let t = 0;
    const wp = new THREE.Vector3();
    spawn(dt => {
      t += dt;
      g.scale.setScalar(S * (0.3 + 0.7 * easeOut(t / open)));
      spin.rotation.y = 0.45 * easeOut(t / (open + hold));
      for (const p of petals) { const e = easeBack((t - p.d) / open); p.m.rotation.z = -(p.phiC + (p.phiO - p.phiC) * e); }
      bead.scale.setScalar(0.06 * (1 + 0.15 * Math.sin(t * 40)));
      if (t >= open + hold) {
        // 碎：外瓣每瓣一片带花纹的瓷片往外飞，内瓣化成釉滴
        for (const p of petals) {
          p.m.localToWorld(wp.set(0.03, p.big ? 0.25 : 0.16, 0));
          const out = wp.clone().sub(C); out.y = Math.max(0, out.y); out.normalize();
          if (p.big) shards(wp, out, M, { n: 1, pat: 1, sp: [1.6, 2.6], up: [1.0, 2.0], size: [0.11, 0.14], floor, out: () => out.clone() });
          else drop(wp.clone(), M, { r: 0.024 * S, v: out.clone().multiplyScalar(rnd(1, 1.8) * S).setY(rnd(1.2, 2.2) * S), floor });
        }
        kill(g); return false;
      }
      return true;
    });
  }
  // 地上的瓷盘沿（三段）：从地里冒出来，往外推开，再沉下去
  function plate(c, M, { R0, R1, life }) {
    if (quietK(c) < 1) R1 *= 0.6;
    const pr = new LatheRing(M.ware, PLATE_PROF, { motif: PLATE_MOTIF }); group.add(pr.mesh);
    let t = 0;
    spawn(dt => {
      t += dt; const k = t / life;
      const hs = k < 0.12 ? easeOut(k / 0.12) : 1 - easeIn((k - 0.55) / 0.45);
      pr.set(c, (R0 + (R1 - R0) * easeOut(k * 1.25)) * scale, Math.max(0.02, hs), scale * 1.15);
      if (k >= 1) { kill(pr.mesh); return false; } return true;
    });
  }

  // ---------------------------------------------------------------- 一段「点」：一根直针，命中一颗瓷刺星、三道釉弧、碎瓷往前飞
  function dian({ from, target, ground, glaze = 'qinghua', onHit, onRelease, quick = false }) {
    const M = mats(glaze), P = M.P, S = scale, T = quick ? 0.6 : 1, A = from.clone();
    const cd = 0.1 * T;
    gather(A, M, { n: 5, dur: cd, r0: 0.34, spiral: 1.6 });
    glow(o => { o.copy(A).y += 0.08; }, P.light, { peak: 0.9, dist: 1.4, attack: cd, release: 0.06, ramp: true });
    later(cd, () => {
      onRelease && onRelease(1);
      const B = target().clone(), dir = new THREE.Vector3().subVectors(B, A).normalize();
      const floorB = ground ? ground().y : floorAt(B.x, B.z);
      ring(A.clone().addScaledVector(dir, 0.06 * S), dir, M, { r0: 0.06 * S, r1: 0.32 * S, thick: 0.028 * S, life: 0.16 });
      glow(o => o.copy(A).addScaledVector(dir, 0.12), P.light, { peak: 2.0, dist: 1.6, attack: 0.012, release: 0.16 });
      shot(M, { A, B, path: (s, o) => o.copy(A).lerp(B, s), NS: 1.5 * S, rmax: 0.032 * S, travel: 0.11, linger: 0.17, lightPeak: 1.1,
        onArrive: d => {
          camAxes();
          const toCam = toCamOf(B), fwd = new THREE.Vector3(d.x, 0, d.z).normalize();
          hitLight(B, d, P, { peak: 2.4, dist: 2.0, release: 0.3 });
          spikes(B, toCam, M, { n: 6, len: 0.85 * S, life: 0.17 });
          shards(B, fwd, M, { n: 7, pat: 0.7, floor: floorB });
          splash(B, fwd, M, { n: 10, floor: floorB });
          const da = rnd(0, TAU);
          for (let i = 0; i < 3; i++) {
            const phi = da + i * TAU / 3 + rnd(-0.25, 0.25);
            arc(B, tilted(toCam, phi), M, { R: 0.4 * S * rnd(0.9, 1.12), a0: phi + Math.PI * 0.5 + rnd(-0.3, 0.3), span: rnd(1.7, 2.2), rmax: 0.03 * S, life: 0.32, delay: i * 0.015 });
          }
          onHit && onHit(1, B);
        } });
    });
  }

  // ---------------------------------------------------------------- 二段「双钩」：左右两根弯针前后脚到，每下一对往里卷的钩
  function shuanggou({ from, target, ground, glaze = 'qinghua', onHit, onRelease, quick = false }) {
    const M = mats(glaze), P = M.P, S = scale, T = quick ? 0.6 : 1, A = from.clone();
    const cd = 0.08 * T;
    gather(A, M, { n: 4, dur: cd, r0: 0.3, spiral: -1.8 });
    glow(o => { o.copy(A).y += 0.08; }, P.light, { peak: 0.8, dist: 1.4, attack: cd, release: 0.05, ramp: true });
    for (const [k, delay] of [[1, 0.08], [-1, 0.16]]) {
      later(delay * T, () => {
        onRelease && onRelease(2);
        const B = target().clone().add(new THREE.Vector3(rnd(-0.05, 0.05), rnd(-0.03, 0.05), rnd(-0.05, 0.05)));
        const floorB = ground ? ground().y : floorAt(B.x, B.z);
        const dir = new THREE.Vector3().subVectors(B, A).normalize();
        const perp = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
        const C = A.clone().lerp(B, 0.5).addScaledVector(perp, 0.6 * k * S).add(new THREE.Vector3(0, 0.3 * S, 0));
        const bez = (s, o) => o.set(0, 0, 0).addScaledVector(A, (1 - s) * (1 - s)).addScaledVector(C, 2 * s * (1 - s)).addScaledVector(B, s * s);
        const d0 = new THREE.Vector3().subVectors(C, A).normalize();
        ring(A.clone().addScaledVector(d0, 0.05 * S), d0, M, { r0: 0.05 * S, r1: 0.24 * S, thick: 0.022 * S, life: 0.13 });
        glow(o => o.copy(A).addScaledVector(d0, 0.1), P.light, { peak: 1.5, dist: 1.4, attack: 0.012, release: 0.12 });
        shot(M, { A, B, path: bez, NS: 1.3 * S, rmax: 0.027 * S, travel: 0.13, linger: 0.13, tail: 0.55, lightPeak: 0.9, dripGap: 0.03,
          onArrive: d => {
            camAxes();
            const second = k < 0, big = second ? 1.2 : 1;
            const toCam = toCamOf(B), fwd = new THREE.Vector3(d.x, 0, d.z).normalize();
            hitLight(B, d, P, { peak: 1.9 * big, dist: 1.8, release: 0.26 });
            spikes(B, toCam, M, { n: second ? 5 : 4, len: 0.62 * S * big, life: 0.15 });
            // 一对钩：两笔方向相反、各自往里卷，像青花「双钩」两笔勾一个花瓣
            const phi = Math.atan2(d.y, d.x) + (second ? 0.6 : -0.6);
            for (const j of [0, 1]) {
              arc(B, tilted(toCam, phi + j * Math.PI, 0.7), M, { R: 0.36 * S * big, a0: phi + j * Math.PI + Math.PI * 0.5, span: 2.5, rmax: 0.032 * S, life: 0.3, curl: 0.55, spin: 1.1, dirSign: k, delay: j * 0.02 });
            }
            shards(B, fwd, M, { n: second ? 4 : 3, pat: 0.7, spread: 0.8, floor: floorB });
            splash(B, fwd, M, { n: second ? 6 : 5, floor: floorB });
            onHit && onHit(2, B);
          } });
      });
    }
  }

  // ---------------------------------------------------------------- 三段「绽」：卷草釉环绕瓶身收进瓶口，粗针带两股拧着的细釉，命中开瓷莲、地上推瓷盘沿
  function zhan({ from, target, ground, glaze = 'qinghua', onHit, onRelease, quick = false }) {
    const M = mats(glaze), P = M.P, S = scale, T = quick ? 0.6 : 1, A = from.clone();
    const cd = 0.3 * T;
    gather(A, M, { n: 12, dur: cd, r0: 0.6, spiral: 2.6, rise: [-0.3, 0.2] });
    // 卷草釉环：从瓶身外一圈往上收进瓶口，边收边转；瓶口的灯越来越亮，把瓶身照蓝
    {
      const vine = new Tube(M.tube, { N: 64, M: 6, colFn: tubeCol(P) }); group.add(vine.mesh);
      let t = 0;
      spawn(dt => {
        t += dt; const e = easeIn(t / cd) * 0.6 + clamp01(t / cd) * 0.4;
        const R = (0.6 * (1 - e) + 0.05 * e) * S, y = A.y - 0.42 * S * Math.pow(1 - e, 1.4), ph = t * 9;
        vine.lay((s, o) => { const a = s * TAU; const r = R * (1 + 0.13 * Math.sin(a * 9 + ph)); return o.set(A.x + Math.cos(a) * r, y + 0.035 * S * Math.sin(a * 9 + ph + 1.2), A.z + Math.sin(a) * r); },
          0, 1, () => (0.02 - 0.008 * e) * S, Y_AXIS);
        if (t >= cd) { kill(vine.mesh); return false; } return true;
      });
    }
    glow(o => { o.copy(A).y += 0.02; }, P.light, { peak: 1.8, dist: 1.6, attack: cd, release: 0.1, ramp: true });
    later(cd, () => {
      onRelease && onRelease(3);
      const B = target().clone(), dir = new THREE.Vector3().subVectors(B, A).normalize();
      const floorB = ground ? ground().y : floorAt(B.x, B.z);
      ring(A.clone().addScaledVector(dir, 0.06 * S), dir, M, { r0: 0.08 * S, r1: 0.44 * S, thick: 0.038 * S, life: 0.2, push: 0.18 });
      glow(o => o.copy(A).addScaledVector(dir, 0.12), P.light, { peak: 3.0, dist: 1.8, attack: 0.012, release: 0.2 });
      shot(M, { A, B, path: (s, o) => o.copy(A).lerp(B, s), NS: 1.9 * S, rmax: 0.042 * S, travel: 0.13, linger: 0.22, tail: 0.8, strands: 2, lightPeak: 1.4, dripGap: 0.016,
        onArrive: d => {
          camAxes();
          const toCam = toCamOf(B), fwd = new THREE.Vector3(d.x, 0, d.z).normalize();
          hitLight(B, d, P, { peak: 3.4, dist: 2.6, release: 0.5 });
          spikes(B, toCam, M, { n: 8, len: 1.05 * S, life: 0.2 });
          const axis = new THREE.Vector3(0, 0.62, 0).addScaledVector(toCam, 0.5).normalize();
          lotus(B.clone().addScaledVector(toCam, 0.12 * S), axis, M, { floor: floorB });
          if (ground) plate(ground(), M, { R0: 0.42, R1: 1.0, life: 0.7 });
          const da = rnd(0, TAU);
          for (let i = 0; i < 5; i++) {
            const phi = da + i * TAU / 5 + rnd(-0.2, 0.2);
            arc(B, tilted(toCam, phi, 0.9), M, { R: 0.56 * S * rnd(0.92, 1.1), a0: phi + Math.PI * 0.5, span: rnd(1.3, 1.7), rmax: 0.03 * S, life: 0.4, delay: i * 0.012, spin: 1.0 });
          }
          shards(B, fwd, M, { n: 4, pat: 0.5, floor: floorB });
          splash(B, fwd, M, { n: 14, floor: floorB, up: [1.8, 3.4] });
          onHit && onHit(3, B);
        } });
    });
  }

  // ---------------------------------------------------------------- 别的器型、技能、冰甲（fx_wares.js）
  const K = {
    THREE, scale, group, spawn, later, add, kill, mats, baseMats, tubeCol, Tube, LatheRing, PLATE_PROF, PLATE_MOTIF, glow, body, splat, drop, shards, splash, gather, ring, hitLight,
    spikes, arc, tilted, blob, camAxes, toCamOf, floorAt, phys, CR, CU, camPos, quiet, quietN,
    G: { NEEDLE_GEO, SPHERE, DISC, QUAD, SHARD_GEOS, PETAL_OUT, PETAL_IN },
    U: { clamp01, easeOut, easeIn, easeBack, rnd, TAU, X_AXIS, Y_AXIS, Z_AXIS }
  };
  const W = defineWares(K);
  // 第二关春潮（fx_spring3d.js）。bgColorAt：取底图上某个世界坐标点的颜色（冒笋点的石板要和背景图上那一格一个色）
  let bgPix = null;
  function bgColorAt(p) {
    const img = bgTex && bgTex.image, c = new THREE.Color('#c9a27e');
    if (!img) return c;
    const Wd = 384, Hd = 216;
    if (!bgPix) { const cv = document.createElement('canvas'); cv.width = Wd; cv.height = Hd; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, Wd, Hd); bgPix = g.getImageData(0, 0, Wd, Hd).data; }
    const v = p.clone().project(camera), u = viewRect.x + (v.x + 1) / 2 * viewRect.z, w = 1 - (viewRect.y + (v.y + 1) / 2 * viewRect.w);
    const cx = Math.round(u * Wd), cy = Math.round(w * Hd); let r = 0, gg = 0, b = 0, n = 0;
    for (let y = cy - 3; y <= cy + 3; y++) for (let x = cx - 3; x <= cx + 3; x++) {
      if (x < 0 || y < 0 || x >= Wd || y >= Hd) continue; const i = (y * Wd + x) * 4; r += bgPix[i]; gg += bgPix[i + 1]; b += bgPix[i + 2]; n++;
    }
    return n ? c.setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace) : c;
  }
  const SP = defineSpring(K, { bgColorAt, compileNow: () => { if (R) R.compile(scene, camera); }, bgView: () => ({ tex: bgTex, view: viewRect }) });

  // ---------------------------------------------------------------- 对外
  // 天球瓶：attack(段, opts)。opts.key 传瓷器 uid 时，满弦蓄的环会在出手时收进瓶口一个
  function attack(stage, opts) {
    if (opts.key != null) W.useCharge(opts.key, opts.from);
    if (stage === 1) return dian(opts);
    if (stage === 2) return shuanggou(opts);
    return zhan(opts);
  }
  // 开局把要用的着色器先编好（可选）
  function warm(renderer) {
    R = renderer;
    const M = mats('qinghua'), tmpG = new THREE.Group();
    const t = new Tube(M.tube, { N: 2, M: 3 }), pr = new LatheRing(M.ware, PLATE_PROF, { seg: 4 });
    tmpG.add(new THREE.Mesh(SPHERE, M.drop), new THREE.Mesh(DISC, M.splat), new THREE.Mesh(NEEDLE_GEO, M.ware), new THREE.Mesh(PETAL_OUT, M.wareDS),
      new THREE.Mesh(SHARD_GEOS[0], [M.shardOut, M.bisque]), new THREE.Mesh(SHARD_GEOS[0], [M.white, M.bisque]), t.mesh, pr.mesh, ...W.warmList(), ...SP.warmList());
    scene.add(tmpG); renderer.compile(scene, camera); scene.remove(tmpG); t.mesh.geometry.dispose(); pr.mesh.geometry.dispose();
    // 11-29 夜进战斗后补：只编上面这几样不够，香炉、梅瓶第一下出手和第一次开釉火、封罐各卡 120–150 毫秒（火、烟、雪块、水、冰、地面补光都是第一次用才编）。
    // 所以部署、出手、技能和冰甲都在镜头外（-30, -30）演一遍，边推时间边编译，演完全部清掉
    const far = new THREE.Vector3(-30, 0, -30), at = (x, y, z) => () => new THREE.Vector3(far.x + x, y, far.z + z);
    const o = { from: new THREE.Vector3(far.x, 1, far.z), target: at(1.5, 0.35, 0), ground: at(1.5, 0, 0), glaze: 'qinghua', quick: true, key: '_warm',
      targets: [at(2.2, 0.35, 0.4)], fire: 1, knocked: true, boosted: true, slowDur: 0.5 };
    [1, 2, 3].forEach(st => attack(st, o));
    for (const k of ['hulu', 'yuhuchun', 'meiping', 'xianglu', 'cishi', 'jiangjunguan']) W.play(k, o);
    W.play('meiping', { ...o, ground: null });
    W.heal({ from: o.from, to: [{ at: at(1, 0.6, 1), foot: at(1, 0, 1) }] });
    W.skill('manxian', { at: o.from, base: far, glaze: 'qinghua', key: '_warm' });
    W.skill('fengguan', { at: o.from, base: far, glaze: 'qinghua', key: '_warm', radius: 3, dur: 1.5 });
    W.skill('youhuo', { at: o.from, glaze: 'qinghua', key: '_warm', dur: 1.5 });
    for (const id of ['tianxiang', 'zhenshou', 'lianzhu', 'ganlu']) W.skill(id, { at: o.from, base: far, glaze: 'qinghua', key: '_warm' });
    W.aura({ at: far, r: 1.5, got: [at(1, 0, 0)] }); W.shieldBreak({ at: at(1, 0.2, 0), r: 0.3 }); W.split({ at: at(1, 0.25, 0), r: 0.4, kids: [at(1.5, 0, 0)] });
    W.deploy({ at: far, glaze: 'qinghua' });
    W.leak({ at: at(0, 0.8, 1)(), lose: true, kind: 'youshuang' });
    W.broken({ at: at(0, 0.38, 1)(), glaze: 'qinghua', kind: 'tianqiuping' });
    const deaths = [
      ['dongxiabing', 0.5, false], ['feihuiya', 1.6, true], ['niwa', 0.2, false],
      ['linpi', 0.35, false], ['sunjiang', 0.45, false], ['xu_e', 1.4, true]
    ];
    for (const [i, [kind, y, fly]] of deaths.entries()) {
      const x = i * 1.2;
      W.foeDie({ at: at(x, y, 4), kind, fly, ground: at(x, 0, 4) });
    }
    SP.rehearse((x, y, z) => new THREE.Vector3(far.x + x, y, far.z + z));      // 第二关春潮：扔泥、跳、长节
    const ice = makeIceShell(); ice.position.copy(far); group.add(ice);
    for (let i = 0; i < 75; i++) {                 // 推 2.5 秒（特效时间），命中以后才冒出来的东西也编到
      update(1 / 30);
      if (i % 5 === 0) { for (const p of pools) p.pool.visible = true; renderer.compile(scene, camera); }
    }
    group.remove(ice);   // 不 dispose：刚编好没画过就释放，之后每帧会报 WebGL 警告「glGetProgramiv: Program object expected」（实测 24 条）；只多留一份冰壳材质
    clear();
  }
  // 开战时按本局队伍下载普攻和打碎会用到的碎瓷花纹（warm 只演青花）。
  function prepare(list) { for (const u of list || []) if (u) mats(u.glaze, u.kind); }
  function update(dt) {
    for (let i = live.length - 1; i >= 0; i--) if (!live[i].update(dt)) live.splice(i, 1);
    SP.update(dt);
    updatePools(); updateBlobs();
  }
  function clear() {
    live.length = 0; while (group.children.length) kill(group.children[0]);
    for (const o of pools) { o.L.intensity = 0; o.busy = false; o.pool.visible = false; }
    casters.length = 0; blobs.count = 0; quiets.length = 0; W.reset(); SP.reset();
  }
  return {
    get backgroundTexture() { return bgTex; },
    attack, warm, prepare, update, clear,
    deploy: W.deploy, play: W.play, heal: W.heal, skill: W.skill, endSkill: W.endSkill, aura: W.aura, shieldBreak: W.shieldBreak, split: W.split, leak: W.leak, broken: W.broken, foeDie: W.foeDie,
    spring: SP,                                    // 第二关春潮（fx_spring3d.js 开头有接口）
    // 地上补光开关（近看机位有真的雪地网格，点光源直接照得到，就关掉）
    setGroundLight(on) { groundLight = !!on; },
    // 画面只渲染了底图的一部分时（试验页的「放大」），告诉补光取底图哪一块：x, y 从左下角算，都是 0..1
    setViewRect(x, y, w, h) { viewRect.set(x, y, w, h); },
    get count() { return group.children.length; }
  };
}
