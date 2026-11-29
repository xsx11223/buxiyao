// 第二关春潮的三维特效（特效对话 11-30 夜，用户确认链路图后写的：docs/重做/特效/第二关春潮/链路图/）。three.js r160。
// 和第一关一样：真的三维网格，吃场景的光、投影子，亮靠点光源；不用 2D 贴片。这个文件不单独用：
// fx_porcelain3d.js 把公共零件（K）传进 defineSpring，接口挂在 pfx.spring 上，index.js 从 sim 事件和 fx_spring.js 的状态层调。
//
//   淋坯扔泥   mudAim({ at, dur })、mudShot({ from, to, onHit })；受潮 dampOn(key, obj)、dampOff(key, 原因)：dry 冲净 / expire 干掉 / gone 收掉
//   泥蛙跳     charge({ at, dur })、jump({ at, dir, follow, air })、land({ at, dir })
//   笋将长节   grow({ at, h })
//   冒笋点     sprout(id, 阶段, { c, dur, ware })、sproutTick(id, { phase, k, left })
//   春雨       setup({ road, W, H, G }) 开局建一次；rain(各层的量)；雨里絮蛾掉水 drip(at)
//   漏门       seedShow(开不开)、seedLeak({ from, n, of, lost })：窑门上方三瓣火种，几只算一颗
//
// 链路图上说好的改动（11-30 发总控的那几条）：窑火不灭，只熄三瓣火种；尘、记号、烟按格子收小；发光用自发光加小灯；
// 冲净用净瓶回血那道弧（index.js 照旧调 pfx.heal），这里只做水从上往下冲、泥掉下来；泥只挂在肩上，还认得出是哪件瓷器。
import * as THREE from 'three';

// 泥色：总控 11-30「图里的泥偏亮，像巧克力，3D 里往偏灰的湿泥褐压，和建模对话做淋坯材质用同一个色」。
// 11-30 夜和建模对齐（总控转）：淋坯主色 #6B5E54、流泥深一档 #54493F；泥蛙是青灰瓷泥，主色 #4b5357、泥条 #596266
// 11-30 凌晨再对齐建模 497887d（原来的灰褐在游戏里被压成灰石头色，往暖拉）：淋坯主色 #6f5236（挂在肩上的泥块、甩出的泥点），流泥和泥团 #4a3424（扔出去的泥团、往下流的泥、地上那摊）
export const MUD = { wet: '#6f5236', dark: '#4a3424', dry: '#8d8070', dust: '#b2a38c', soil: '#4b3b2d', frog: '#4b5357', frogDark: '#3e4548' };
const SPROUT = { col: '#a9d64c', glow: '#c6ef5a', em: '#7cb81e' };
const SEED = { col: '#f08a2a', em: '#ff5a0a', ash: '#8b8580' };
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- 共用网格
const ICO = new THREE.IcosahedronGeometry(1, 0);
const LUMP = new THREE.IcosahedronGeometry(1, 1);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CONE = new THREE.ConeGeometry(1, 1, 6).translate(0, 0.5, 0);
const RIP = new THREE.TorusGeometry(1, 0.045, 3, 28).rotateX(Math.PI / 2);
const STREAK = new THREE.CylinderGeometry(1, 1, 1, 3, 1, true);
const SHELL = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, -0.5, 0);      // 顶在 y=0，往下长 1
const PETAL = (() => {        // 一瓣火：水滴形，尖朝上
  const pts = [[0, 0], [0.032, 0.012], [0.05, 0.045], [0.052, 0.08], [0.04, 0.12], [0.022, 0.16], [0, 0.2]].map(p => new THREE.Vector2(p[0], p[1]));
  return new THREE.LatheGeometry(pts, 14);
})();
// 晾干用的噪声：一片一片干（值噪声，64×64 线性插值）
const NOISE = (() => {
  const n = 64, d = new Uint8Array(n * n * 4), g = 8, rnd = [];
  for (let i = 0; i < (g + 1) * (g + 1); i++) rnd.push(Math.random());
  const at = (x, y) => rnd[(y % (g + 1)) * (g + 1) + (x % (g + 1))];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const fx = x / n * g, fy = y / n * g, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const v = (at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx) * (1 - sy) + (at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx) * sy;
    const i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = Math.round(30 + v * 225); d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
})();

// 冒笋点石板的顶面：直接取背景图上「这块石板平放时」那几个像素（贴在石板上跟着动），平放时和背景一模一样；翘起来按朝向明暗一点
const SLAB_VS = `uniform mat4 uRest; varying vec2 vS; varying vec3 vN;
void main(){ vec4 r = projectionMatrix * viewMatrix * uRest * vec4(position, 1.0); vS = r.xy / r.w * 0.5 + 0.5;
  vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SLAB_FS = `precision highp float; uniform sampler2D uBg; uniform vec4 uView; uniform vec3 uL; varying vec2 vS; varying vec3 vN;
void main(){ vec3 bg = texture2D(uBg, uView.xy + vS * uView.zw).rgb;
  float sh = clamp(dot(normalize(vN), uL) / max(uL.y, 0.2), 0.62, 1.25);
  gl_FragColor = vec4(min(bg * sh, vec3(1.0)), 1.0); }`;

export function defineSpring(K, { bgColorAt = null, compileNow = null, bgView = null } = {}) {
  const { scale: S, group, spawn, later, add, kill, glow, body, blob, floorAt, phys, quietN } = K;
  const { SPHERE, DISC } = K.G;
  const { clamp01, easeOut, easeIn, rnd, Y_AXIS } = K.U;
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const scene = group.parent;

  // 材质（不分釉，共用不销毁）
  const M = {
    mud: phys({ color: MUD.wet, roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.14, envMapIntensity: 0.7 }),
    mudDark: phys({ color: MUD.dark, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.8 }),
    dust: new THREE.MeshStandardMaterial({ color: MUD.dust, roughness: 1, envMapIntensity: 0.4 }),
    soil: new THREE.MeshStandardMaterial({ color: MUD.soil, roughness: 0.95, flatShading: true }),
    husk: new THREE.MeshStandardMaterial({ color: '#8a6a3e', roughness: 0.7, side: THREE.DoubleSide }),
    sprout: new THREE.MeshStandardMaterial({ color: SPROUT.col, emissive: SPROUT.em, emissiveIntensity: 0.45, roughness: 0.45 }),
    water: new THREE.MeshPhysicalMaterial({ color: '#e4f5ef', roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.5,
      depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.4 }),
    drop: phys({ color: '#dff2ee', roughness: 0.03, envMapIntensity: 1.5 }),
    smoke: new THREE.MeshStandardMaterial({ color: '#a29d97', roughness: 1 }),
    fluff: new THREE.MeshStandardMaterial({ color: '#efebe3', roughness: 1 }),
    ember: new THREE.MeshStandardMaterial({ color: '#ff8a2a', emissive: '#ff7a1a', emissiveIntensity: 2.2, roughness: 0.5 }),
    frog: phys({ color: MUD.frog, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.14, envMapIntensity: 0.7 }),       // 泥蛙甩出来的青灰瓷泥
    frogDark: phys({ color: MUD.frogDark, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.8 })
  };

  // ---------------------------------------------------------------- 小零件
  // 一蓬尘 / 烟：几团实心的球，长大、往上飘一点、再缩没（不靠透明，和第一关的雪尘一样）
  function puff(at, mat, { n = 6, R = 0.12, size = 0.05, up = 0.25, out = 0.4, life = 0.55, ring = false, y0 = 0.02 } = {}) {
    n = quietN(at, n);
    for (let i = 0; i < n; i++) {
      const a = ring ? i / n * TAU + rnd(-0.2, 0.2) : rnd(0, TAU), r = ring ? R : R * Math.sqrt(Math.random());
      const p = V3(at.x + Math.cos(a) * r * S, at.y + y0 * S, at.z + Math.sin(a) * r * S);
      const s = size * S * rnd(0.7, 1.3), m = add(SPHERE, mat, p, s * 0.3); m.castShadow = false; m.receiveShadow = true;
      const v = V3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(out * S * rnd(0.6, 1.2)); v.y = up * S * rnd(0.6, 1.3);
      const L = life * rnd(0.75, 1.25); let t = 0;
      spawn(dt => {
        t += dt; const k = t / L;
        m.position.addScaledVector(v, dt); v.multiplyScalar(Math.max(0, 1 - 3.2 * dt));
        m.scale.setScalar(s * (k < 0.25 ? 0.3 + 0.7 * easeOut(k / 0.25) : 1 - easeIn((k - 0.25) / 0.75)) * (1 + 0.6 * k));
        if (k >= 1) { kill(m); return false; } return true;
      });
    }
  }
  // 土块、泥块：会落地弹两下
  function clods(at, mat, { n = 6, dir = null, spread = TAU, sp = [0.6, 1.4], up = [1.0, 2.0], size = [0.02, 0.04], floor = 0, life = [0.7, 1.0], side = 0 } = {}) {
    n = quietN(at, n);
    for (let i = 0; i < n; i++) {
      const s = S * rnd(size[0], size[1]), m = add(ICO, mat, at, s); m.receiveShadow = true;
      m.rotation.set(rnd(0, TAU), rnd(0, TAU), rnd(0, TAU));
      let v;
      if (side && dir) { const sgn = i % 2 ? 1 : -1; v = V3(-dir.z * sgn, 0, dir.x * sgn).addScaledVector(dir, rnd(-0.3, 0.5)).normalize(); }   // 往行进方向的左右两边甩
      else if (dir) v = dir.clone().applyAxisAngle(Y_AXIS, rnd(-spread / 2, spread / 2));
      else { const a = rnd(0, TAU); v = V3(Math.cos(a), 0, Math.sin(a)); }
      v.multiplyScalar(rnd(sp[0], sp[1]) * S); v.y = rnd(up[0], up[1]) * S;
      blob(m, s * 1.1, { floor });
      body(m, { v, w: V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(8, 16)), floor, rest: s * 0.6, bounce: 0.25, drag: 0.6, life: rnd(life[0], life[1]), shrinkAt: 0.7 });
    }
  }
  // 地上一摊泥：摊开 → 停 hold 秒 → 缩没
  function mudSplat(p, r, { hold = 1.2, mat = M.mudDark } = {}) {
    const m = add(DISC, mat, V3(p.x, p.y + 0.003 + Math.random() * 0.002, p.z), 0.001); m.castShadow = false; m.receiveShadow = true; m.rotation.y = rnd(0, TAU);
    const sx = r * S * rnd(0.85, 1.2), sz = r * S * rnd(0.65, 0.95), grow = 0.1, fade = 0.5;
    let t = 0;
    spawn(dt => {
      t += dt;
      const s = t < grow ? easeOut(t / grow) : t < grow + hold ? 1 : 1 - easeIn((t - grow - hold) / fade);
      m.scale.set(sx * Math.max(0.001, s), 1, sz * Math.max(0.001, s));
      if (t >= grow + hold + fade) { kill(m); return false; } return true;
    });
  }
  // 一滴泥（或水）往下掉，落地一小摊
  function mudDrop(p, { v = V3(), r = 0.012, floor = 0, mat = M.mud, splatMat = M.mudDark, hold = 0.8 } = {}) {
    const m = add(SPHERE, mat, p, r * S); m.receiveShadow = true;
    blob(m, r * S * 1.3, { floor });
    body(m, { v, floor, rest: 0, life: 1.6, stretch: 0.12, drag: 0.4, onLand: q => mudSplat(q, r * rnd(1.8, 2.6), { hold, mat: splatMat }) });
  }

  // ---------------------------------------------------------------- 淋坯扔泥
  // 蓄力：罐口的泥往外鼓，晃着长大；dur 秒后由 mudShot 接走
  const aims = new Map();
  function mudAim({ key, at, dur = 0.6 }) {
    const m = add(LUMP, M.mudDark, at(), 0.001); m.receiveShadow = true;
    const o = { m, done: false }; if (key != null) { const old = aims.get(key); if (old) old.done = true; aims.set(key, o); }
    let t = 0;
    spawn(dt => {
      t += dt; if (o.done || t > dur + 0.4) { kill(m); if (key != null && aims.get(key) === o) aims.delete(key); return false; }
      const k = clamp01(t / dur), w = Math.sin(t * 22) * 0.12 * (1 - k);
      m.position.copy(at()); m.scale.set(0.08 * S * easeOut(k) * (1 + w), 0.072 * S * easeOut(k) * (1 - w), 0.08 * S * easeOut(k) * (1 + w));
      if (Math.random() < dt * 5 * k) mudDrop(m.position.clone(), { r: 0.008, floor: floorAt(m.position.x, m.position.z) });
      return true;
    });
  }
  // 扔出去：一团湿泥走抛物线，甩泥点；打中溅一圈泥，onHit 在那一刻调
  function mudShot({ key, from, to, onHit, dur = 0.5 }) {
    if (key != null) { const a = aims.get(key); if (a) a.done = true; }
    const A = from.clone(), m = add(LUMP, M.mudDark, A, 0.075 * S); m.receiveShadow = true;
    blob(m, 0.07 * S);
    let t = 0, dropT = 0; const B = V3(), P = V3(), spin = V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize();
    spawn(dt => {
      t += dt; const k = Math.min(1, t / dur);
      B.copy(to());
      P.copy(A).lerp(B, k); P.y += Math.sin(k * Math.PI) * (0.45 + 0.25 * A.distanceTo(B) / 3) * S;
      m.position.copy(P); m.rotateOnAxis(spin, dt * 9);
      const w = Math.sin(t * 30) * 0.1; m.scale.set(0.075 * S * (1 + w), 0.075 * S * (1 - w), 0.075 * S);
      if ((dropT -= dt) <= 0) { dropT = 0.045; mudDrop(P.clone(), { r: rnd(0.007, 0.012), v: V3(rnd(-0.2, 0.2), rnd(-0.2, 0.1), rnd(-0.2, 0.2)), floor: floorAt(P.x, P.z) }); }
      if (k >= 1) {
        kill(m);
        const fl = floorAt(B.x, B.z), dir = V3(B.x - A.x, 0, B.z - A.z).normalize();
        for (let i = 0; i < quietN(B, 9); i++) {        // 溅开的泥：往四周、偏前
          const a = i / 9 * TAU + rnd(-0.3, 0.3), v = V3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(rnd(0.5, 1.2) * S).addScaledVector(dir, 0.6 * S); v.y = rnd(0.8, 1.8) * S;
          mudDrop(B.clone(), { r: rnd(0.012, 0.02), v, floor: fl, hold: 1.4 });
        }
        mudSplat(V3(B.x, fl, B.z), 0.14, { hold: 1.6 });
        glow(o => o.copy(B), '#e8c8a0', { peak: 0.5, dist: 1.0, attack: 0.01, release: 0.2 });
        if (onHit) onHit();
        return false;
      }
      return true;
    });
  }

  // ---------------------------------------------------------------- 受潮：泥挂在肩上往下流、瓷器发暗、底下滴泥水
  const damps = new Map();
  const TINT = new THREE.Color('#8b7a69'), SHEEN = new THREE.Color('#ffffff');
  function bounds(obj) {
    const b = new THREE.Box3().setFromObject(obj), c = V3(); b.getCenter(c);
    return { R: Math.max(b.max.x - b.min.x, b.max.z - b.min.z) / 2, H: b.max.y - b.min.y, y0: b.min.y, c };
  }
  const isWare = m => m.isMesh && m.visible && m.material && !m.userData.springPart && !/stand|wood/i.test(m.material.name || '') && !/stand/i.test(m.name || '');
  // 瓷器的外轮廓（瓷器自己的坐标）：按高度分 20 段，每段离中轴多远（取每段里 8 成的那个，壶嘴、把手不算进来）。泥贴着它挂，不悬在半空
  function profile(obj) {
    obj.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert(), mx = new THREE.Matrix4(), v = V3(), P = [];
    obj.traverse(m => {
      if (!isWare(m) || !m.geometry.attributes.position) return;
      const pa = m.geometry.attributes.position, st = Math.max(1, Math.floor(pa.count / 2500));
      mx.multiplyMatrices(inv, m.matrixWorld);
      for (let i = 0; i < pa.count; i += st) { v.fromBufferAttribute(pa, i).applyMatrix4(mx); P.push(v.x, v.y, v.z); }
    });
    const n = P.length / 3; if (n < 12) return null;
    let y0 = Infinity, y1 = -Infinity, cx = 0, cz = 0;
    for (let i = 0; i < n; i++) { y0 = Math.min(y0, P[i * 3 + 1]); y1 = Math.max(y1, P[i * 3 + 1]); cx += P[i * 3]; cz += P[i * 3 + 2]; }
    cx /= n; cz /= n;
    const N = 20, H = Math.max(1e-4, y1 - y0), bins = Array.from({ length: N }, () => []);
    for (let i = 0; i < n; i++) bins[Math.min(N - 1, Math.floor((P[i * 3 + 1] - y0) / H * N))].push(Math.hypot(P[i * 3] - cx, P[i * 3 + 2] - cz));
    const r = bins.map(b => { if (!b.length) return 0; b.sort((p, q) => p - q); return b[Math.floor(b.length * 0.8)]; });
    for (let b = 1; b < N; b++) if (!r[b]) r[b] = r[b - 1];
    const rAt = y => { const f = clamp01((y - y0) / H) * N - 0.5, b = Math.max(0, Math.min(N - 2, Math.floor(f))), k = clamp01(f - b); return r[b] * (1 - k) + r[b + 1] * k; };
    return { y0, H, cx, cz, rAt };
  }
  function dampOn(key, obj) {
    let d = damps.get(key);
    if (d) { d.t = 0; return; }                         // 再中：重新计时，泥不加
    const pf = profile(obj); if (!pf) return;
    const inv = 1 / obj.scale.x;
    d = { obj, t: 0, k: 0, out: null, parts: [], mats: [], dripT: 0.3, inv };
    obj.traverse(m => {        // 瓷器本身暗一点、偏泥色（只压一半，还认得出是哪件），木头底座不算
      if (!isWare(m) || !m.material.color) return;
      d.mats.push({ m, c0: m.material.color.clone(), ct: m.material.color.clone().lerp(m.material.color.clone().multiply(TINT), 0.5), e0: m.material.emissive ? m.material.emissive.clone() : null });
    });
    // 肩上几团泥：贴着轮廓，压扁、朝外（在瓷器自己的坐标里，跟着它动）
    const ys = pf.y0 + pf.H * 0.74, nrm = V3();
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU + rnd(-0.3, 0.3), y = ys + rnd(-0.03, 0.03) * pf.H, r = pf.rAt(y);
      const m = new THREE.Mesh(LUMP, M.mud); m.userData.springPart = true;
      m.position.set(pf.cx + Math.cos(a) * r * 0.97, y, pf.cz + Math.sin(a) * r * 0.97);
      m.quaternion.setFromUnitVectors(Y_AXIS, nrm.set(Math.cos(a), 0.55, Math.sin(a)).normalize());
      const w = rnd(0.045, 0.062) * S * inv; m.userData.s = V3(w, w * 0.4, w * rnd(0.75, 1.05));
      m.scale.setScalar(0.001); m.castShadow = true; obj.add(m); d.parts.push(m);
    }
    // 往下流的三道泥：每道四截，顺着瓶身的轮廓往下
    for (let i = 0; i < 3; i++) {
      const a = rnd(0, TAU), L = pf.H * rnd(0.22, 0.38);
      for (let j = 0; j < 4; j++) {
        const y = ys - L * (j + 0.5) / 4, r = pf.rAt(y), m = new THREE.Mesh(SPHERE, M.mudDark);   // 流泥用深的那个色
        Object.assign(m.userData, { springPart: true, streak: true, j, seg: L / 4, w: 0.017 * S * inv * (1 - 0.14 * j) });
        m.position.set(pf.cx + Math.cos(a) * r * 0.99, y, pf.cz + Math.sin(a) * r * 0.99);
        m.scale.setScalar(0.001); obj.add(m); d.parts.push(m);
      }
    }
    damps.set(key, d);
  }
  function restoreMats(d, k) {   // k：泥色还剩多少（1 全挂着，0 干净）
    for (const { m, c0, ct } of d.mats) m.material.color.copy(c0).lerp(ct, k);
  }
  function dampOff(key, reason) {
    const d = damps.get(key); if (!d || d.out) return;
    if (reason === 'gone') { d.parts.forEach(p => p.parent && p.parent.remove(p)); restoreMats(d, 0); damps.delete(key); return; }
    d.out = { reason, t: 0 };
    const wp = V3(); d.obj.getWorldPosition(wp);
    const bb = bounds(d.obj), fl = floorAt(wp.x, wp.z);
    if (reason === 'dry') {
      // 一层清水从上往下冲（套在瓷器外面的开口圆筒，顶在瓶口，往下长到底，再收没）
      const sh = new THREE.Mesh(SHELL, M.water); sh.position.set(bb.c.x, bb.y0 + bb.H * 1.02, bb.c.z); sh.scale.set(bb.R * 1.08, 0.001, bb.R * 1.08); sh.renderOrder = 3; group.add(sh);
      let t = 0;
      spawn(dt => {
        t += dt; const k = t / 0.42;
        if (k < 1) sh.scale.y = bb.H * 1.02 * easeOut(k);
        else { const f = clamp01((k - 1) / 0.6); sh.scale.set(bb.R * 1.08 * (1 - f * 0.4), bb.H * 1.02 * (1 - f), bb.R * 1.08 * (1 - f * 0.4)); sh.position.y = bb.y0 + bb.H * 1.02 * (1 - f * 0.0); }
        if (k >= 1.6) { kill(sh); return false; } return true;
      });
      later(0.32, () => {       // 冲到底：脚下溅一圈清水
        for (let i = 0; i < quietN(wp, 10); i++) {
          const a = i / 10 * TAU + rnd(-0.25, 0.25), v = V3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(rnd(0.5, 1.1) * S); v.y = rnd(0.6, 1.4) * S;
          mudDrop(V3(bb.c.x, bb.y0 + 0.04, bb.c.z), { r: rnd(0.01, 0.016), v, floor: fl, mat: M.drop, splatMat: M.water, hold: 0.5 });
        }
        mudSplat(V3(bb.c.x, fl, bb.c.z), bb.R * 2.2, { hold: 0.8, mat: M.water });
      });
      // 泥被冲下去：脱开瓷器，往下掉
      d.parts.forEach((p, i) => later(0.08 + i * 0.03, () => {
        if (!p.parent) return;
        const q = V3(); p.getWorldPosition(q); const s = V3(); p.getWorldScale(s);
        p.parent.remove(p); p.position.copy(q); p.scale.copy(s); group.add(p);
        body(p, { v: V3(rnd(-0.3, 0.3), -0.2, rnd(-0.3, 0.3)).multiplyScalar(S), floor: fl, rest: 0.004, bounce: 0.1, life: 0.9, shrinkAt: 0.55 });
      }));
      glow(o => o.set(bb.c.x, bb.y0 + bb.H * 0.6, bb.c.z), '#c9f2e2', { peak: 0.7, dist: 1.2, attack: 0.08, hold: 0.1, release: 0.4 });
    }
  }
  function updateDamp(dt) {
    for (const [key, d] of damps) {
      d.t += dt;
      if (!d.obj.parent) { d.parts.forEach(p => p.parent && p.parent.remove(p)); damps.delete(key); continue; }
      if (d.out) {                     // 冲净：0.5 秒褪回本色，釉面亮一下；干掉：泥块缩没
        d.out.t += dt; const f = clamp01(d.out.t / 0.5);
        restoreMats(d, (1 - f) * d.k);
        for (const { m, e0 } of d.mats) if (e0 && d.out.reason === 'dry') m.material.emissive.copy(e0).lerp(SHEEN, 0.22 * Math.sin(f * Math.PI));
        if (d.out.reason !== 'dry') d.parts.forEach(p => { if (p.parent === d.obj) p.scale.multiplyScalar(Math.max(0, 1 - dt * 5)); });
        if (f >= 1) { d.parts.forEach(p => { if (p.parent === d.obj) d.obj.remove(p); }); for (const { m, e0 } of d.mats) if (e0) m.material.emissive.copy(e0); restoreMats(d, 0); damps.delete(key); }
        continue;
      }
      d.k = Math.min(1, d.k + dt / 0.25);
      restoreMats(d, d.k);
      for (const p of d.parts) {
        if (p.userData.streak) {       // 泥往下流：一截一截往下长（2.8 秒流到底）
          const u = p.userData, g = easeOut(clamp01(clamp01(d.t / 2.8) * 4 - u.j));
          p.scale.set(u.w * Math.max(0.05, g), Math.max(0.001, u.seg * 0.62 * g), u.w * Math.max(0.05, g));
        } else p.scale.copy(p.userData.s).multiplyScalar(easeOut(d.k));
      }
      if ((d.dripT -= dt) <= 0) {      // 底下往下滴泥水
        d.dripT = rnd(0.35, 0.6);
        const bb = bounds(d.obj), a = rnd(0, TAU);
        mudDrop(V3(bb.c.x + Math.cos(a) * bb.R * 0.6, bb.y0 + bb.H * 0.12, bb.c.z + Math.sin(a) * bb.R * 0.6), { r: 0.009, floor: floorAt(bb.c.x, bb.c.z), hold: 0.6 });
      }
    }
  }

  // ---------------------------------------------------------------- 泥蛙跳
  // 蓄力：一盏黄绿的小灯匀着亮起来（身上的自发光、压扁由 index.js 按 blockT 做）
  function charge({ at, dur = 1 }) {
    glow(at, SPROUT.glow, { peak: 1.0, dist: 1.1, attack: dur, ramp: true, hold: 0.05, release: 0.2 });
  }
  // 起跳：离地那一下尘最大最浓、泥块往后甩，脚下一摊泥；空中往下掉泥点
  function jump({ at, dir, follow, air = 0.5 }) {
    const fl = floorAt(at.x, at.z), back = dir.clone().multiplyScalar(-1);
    puff(V3(at.x, fl, at.z), M.dust, { n: 9, R: 0.14, size: 0.075, up: 0.35, out: 0.55, life: 0.6 });
    clods(V3(at.x, fl + 0.03, at.z), M.frog, { n: 6, dir: back, spread: 2.2, sp: [0.5, 1.2], up: [1.2, 2.0], size: [0.016, 0.03], floor: fl });
    mudSplat(V3(at.x, fl, at.z), 0.16, { hold: 2.5, mat: M.frogDark });
    let t = 0, dT = 0;
    spawn(dt => {
      t += dt; if (t > air) return false;
      if ((dT -= dt) <= 0) { dT = 0.06; const p = follow(); mudDrop(p.clone().setY(p.y + 0.04), { r: rnd(0.008, 0.013), floor: floorAt(p.x, p.z), mat: M.frog, splatMat: M.frogDark }); }
      return true;
    });
  }
  // 落地：贴地一圈尘、泥块往左右两边甩、地上留一个湿泥印
  function land({ at, dir }) {
    const fl = floorAt(at.x, at.z);
    puff(V3(at.x, fl, at.z), M.dust, { n: 10, R: 0.2, size: 0.06, up: 0.12, out: 0.7, life: 0.55, ring: true });
    clods(V3(at.x, fl + 0.03, at.z), M.frog, { n: 6, dir: dir || V3(1, 0, 0), side: 1, sp: [0.6, 1.2], up: [0.8, 1.5], size: [0.016, 0.03], floor: fl });
    mudSplat(V3(at.x, fl, at.z), 0.2, { hold: 3, mat: M.frogDark });
  }

  // ---------------------------------------------------------------- 笋将长节：泥土碎屑、笋壳崩开几片、嫩芽一亮
  // h：笋尖顶离地（0.91 + 0.15 × 节数）；seg()：新长的那节中间（骨头 seg{n} 往上 0.075），tip()：笋尖上面（骨头 tip 往上 0.37），没有就按 h 估。
  // 和建模对齐（497887d）：新的一节约 0.3 秒从 0 放大出来，碎屑在这 0.3 秒里分三拨崩出来，芽光在放大完那一刻最亮
  const GROW_T = 0.3;
  function grow({ at, h = 1, seg = null, tip = null }) {
    const p = at(), fl = floorAt(p.x, p.z);
    const mid = seg || (() => at().setY(fl + (h - 0.455) * S)), top = tip || (() => at().setY(fl + h * S));   // 第 n 节底 0.38 + 0.15n，中间再往上 0.075
    for (let k = 0; k < 3; k++) later(k * GROW_T / 3, () => {          // 节一边长一边往外崩土
      clods(mid(), M.soil, { n: 3, sp: [0.5, 1.1], up: [0.8, 1.6], size: [0.015, 0.028], floor: fl });
    });
    later(GROW_T * 0.5, () => {                        // 笋壳碎片：节长到一半，薄片打着转飞出去
      const c = mid();
      for (let i = 0; i < quietN(c, 5); i++) {
        const m = add(BOX, M.husk, c, 1); m.scale.set(0.05 * S, 0.004 * S, 0.035 * S); m.rotation.set(rnd(0, TAU), rnd(0, TAU), rnd(0, TAU));
        const a = rnd(0, TAU); blob(m, 0.03 * S, { floor: fl });
        body(m, { v: V3(Math.cos(a) * rnd(0.6, 1.1), rnd(1.0, 1.8), Math.sin(a) * rnd(0.6, 1.1)).multiplyScalar(S), w: V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(14), floor: fl, rest: 0.004, bounce: 0.15, drag: 1.2, life: 1.0 });
      }
    });
    glow(o => o.copy(top()), SPROUT.glow, { peak: 1.4, dist: 1.5, attack: GROW_T, ramp: true, hold: 0.12, release: 0.6 });
    later(GROW_T * 0.8, () => {                        // 嫩芽尖上冒几粒亮点，慢慢往上飘
      for (let i = 0; i < quietN(top(), 6); i++) {
        const q = top(), m = add(SPHERE, M.sprout, V3(q.x + rnd(-0.05, 0.05) * S, q.y - 0.05 * S, q.z + rnd(-0.05, 0.05) * S), 0.012 * S); m.castShadow = false;
        body(m, { v: V3(rnd(-0.15, 0.15), rnd(0.3, 0.6), rnd(-0.15, 0.15)).multiplyScalar(S), g: -0.2, drag: 1.5, floor: null, life: rnd(0.6, 0.9), shrinkAt: 0.4 });
      }
    });
  }

  // ---------------------------------------------------------------- 冒笋点
  // 那一格铺四块石板（颜色从背景图上那一格取），鼓包时往上拱、缝里冒芽；踩住时一下一下顶；钻出时石板翻飞；憋回时落平
  const sprouts = new Map();
  const SUN_L = V3(0.3, 0.85, 0.45).normalize();
  const slabTopMat = bv => new THREE.ShaderMaterial({ vertexShader: SLAB_VS, fragmentShader: SLAB_FS,
    uniforms: { uRest: { value: new THREE.Matrix4() }, uBg: { value: bv.tex }, uView: { value: bv.view }, uL: { value: SUN_L } } });
  function makeSproutCell(c) {
    const g = new THREE.Group(); g.position.copy(c); scene.add(g);
    const col = bgColorAt ? bgColorAt(c) : new THREE.Color('#c9a27e');
    const slabMat = new THREE.MeshStandardMaterial({ color: col.clone().multiplyScalar(0.82), roughness: 0.85, flatShading: true });   // 侧面（翘起来才看得见）；钻出时崩出来的石块也用它（平着色，看得出棱面）
    const bv = bgView && bgView();
    const hole = new THREE.Mesh(DISC, M.soil); hole.scale.setScalar(0.001); hole.position.y = 0.006; hole.receiveShadow = true; g.add(hole);
    const slabs = [];
    for (let i = 0; i < 4; i++) {          // 2×2 四块，中心朝里翘
      const sx = i % 2 ? 1 : -1, sz = i < 2 ? -1 : 1;
      const pivot = new THREE.Group(); pivot.position.set(sx * 0.46, 0, sz * 0.46); g.add(pivot);
      const top = bv && bv.tex ? slabTopMat(bv) : null, mats = top ? [slabMat, slabMat, top, slabMat, slabMat, slabMat] : slabMat;
      const m = new THREE.Mesh(BOX, mats); m.scale.set(0.44, 0.05, 0.44); m.position.set(-sx * 0.23, 0.026, -sz * 0.23); m.castShadow = true; m.receiveShadow = !top;
      pivot.add(m); slabs.push({ pivot, m, sx, sz, top });
    }
    g.updateMatrixWorld(true);
    for (const sl of slabs) if (sl.top) sl.top.uniforms.uRest.value.copy(sl.m.matrixWorld);   // 平放时的位置：顶面一直取这里的背景
    const buds = [];
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(CONE, M.sprout); const a = i / 6 * TAU + rnd(-0.3, 0.3), r = i === 0 ? 0 : rnd(0.06, 0.18);
      m.position.set(Math.cos(a) * r, 0.01, Math.sin(a) * r); m.scale.setScalar(0.001); m.rotation.set(rnd(-0.25, 0.25), 0, rnd(-0.25, 0.25)); g.add(m); buds.push(m);
    }
    return { g, slabs, buds, hole, slabMat, lift: 0, push: 0, phase: 'bulge', t: 0 };
  }
  // lift：中心拱起多高（米）。每块绕自己外角那条边转，靠里的角翘起来（绕 x 转 φ 抬 -z 那边，绕 z 转 θ 抬 -x 那边）
  function setLift(s, lift) {
    const ang = Math.atan2(lift, 0.46) * 0.72;
    for (const sl of s.slabs) sl.pivot.rotation.set(sl.sz * ang, 0, -sl.sx * ang);
    s.hole.scale.setScalar(Math.max(0.001, Math.min(0.42, lift * 3)) * S);
  }
  // ware：踩在上面的瓷器（index.js 的 wareViews 里那个 obj），rest() 给它本来该在的高度
  function freeWare(s) { if (s.ware) { s.ware.rotation.z = 0; s.ware = null; } }
  function sprout(id, phase, { c, dur = 6, ware = null, rest = null } = {}) {
    let s = sprouts.get(id);
    if (!s) { s = makeSproutCell(c); sprouts.set(id, s); }
    freeWare(s);
    s.phase = phase; s.t = 0; s.k = 0; s.ware = phase === 'hold' ? ware : null; s.rest = rest; s.dur = dur;
    if (phase === 'out') {
      // 钻出：每块石板崩成一块带厚度的碎石、两块土疙瘩往外翻飞，土往上喷
      // （11-30 凌晨总控：原来整块薄石板飞出去，57° 俯看像纸板。改成有厚度、有棱面的块，宽厚比 1.5 上下）
      const fl = c.y;
      for (const sl of s.slabs) {
        const q = V3(); sl.m.getWorldPosition(q);
        for (let j = 0; j < 3; j++) {
          const sz = (j ? rnd(0.06, 0.085) : rnd(0.1, 0.13)) * S, p = q.clone().add(V3(rnd(-0.09, 0.09) * S, 0.04 * S, rnd(-0.09, 0.09) * S));
          const m = add(ICO, j ? M.soil : s.slabMat, p, 1); m.receiveShadow = true;
          m.scale.set(sz * rnd(1.0, 1.25), sz * (j ? rnd(0.75, 0.95) : rnd(0.55, 0.7)), sz * rnd(0.85, 1.1)); m.rotation.set(rnd(-0.4, 0.4), rnd(0, TAU), rnd(-0.4, 0.4));
          blob(m, sz * 1.3, { floor: fl });
          const out = V3(sl.sx + rnd(-0.45, 0.45), 0, sl.sz + rnd(-0.45, 0.45)).normalize().multiplyScalar(rnd(0.6, 1.1) * S); out.y = rnd(1.5, 2.3) * S;
          body(m, { v: out, w: V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(5, 9)), floor: fl, rest: sz * 0.55, bounce: 0.2, drag: 0.5, life: rnd(1.1, 1.4), shrinkAt: 0.75 });
        }
        sl.m.visible = false;
      }
      puff(V3(c.x, fl, c.z), M.dust, { n: 10, R: 0.2, size: 0.08, up: 0.5, out: 0.5, life: 0.7 });
      clods(V3(c.x, fl + 0.05, c.z), M.soil, { n: 12, sp: [0.4, 1.2], up: [1.6, 2.8], size: [0.018, 0.035], floor: fl });
      glow(o => o.set(c.x, fl + 0.4, c.z), SPROUT.glow, { peak: 1.2, dist: 1.6, attack: 0.03, hold: 0.1, release: 0.5 });
    }
    if (phase === 'done') puff(V3(c.x, c.y, c.z), M.dust, { n: 5, R: 0.15, size: 0.04, up: 0.15, out: 0.3, life: 0.45 });
  }
  function sproutTick(id, { phase, k }) { const s = sprouts.get(id); if (s && s.phase === phase) s.k = k; }
  function updateSprouts(dt) {
    for (const [id, s] of sprouts) {
      s.t += dt; const k = s.k || 0;
      if (s.phase === 'bulge') {
        // 一下一下往上拱：每秒一次，越来越高
        const beat = (s.t % 1) / 1, kick = beat < 0.18 ? Math.sin(beat / 0.18 * Math.PI) : 0;
        s.lift = 0.02 + 0.09 * k + 0.035 * kick * (0.4 + k);
        if (beat < dt * 1.2 && s.t > 0.2) puff(V3(s.g.position.x, s.g.position.y, s.g.position.z), M.dust, { n: 3, R: 0.25, size: 0.03, up: 0.15, out: 0.25, life: 0.4 });
        s.buds.forEach((b, i) => b.scale.set(0.014 * S, (0.02 + 0.07 * k) * S * (i ? 0.8 : 1.2), 0.014 * S));
      } else if (s.phase === 'hold') {
        // 被踩住：压低一点，每 2 秒往上顶一下，上面的瓷器跟着抖
        const beat = (s.t % 2) / 2, kick = beat < 0.1 ? Math.sin(beat / 0.1 * Math.PI) : 0;
        s.lift = 0.045 + 0.03 * kick;
        if (s.ware) {        // 顶一下：抬起一点（index.js 每帧会把瓷器落回本来的高度），晃一下
          if (!s.ware.parent) s.ware = null;
          else { if (kick > 0 && s.rest) s.ware.position.y = Math.max(s.ware.position.y, s.rest() + 0.02 * kick * S); s.ware.rotation.z = 0.025 * kick * Math.sin(s.t * 40); }
        }
        if (beat < dt * 1.2 && s.t > 0.1) puff(s.g.position.clone(), M.dust, { n: 4, R: 0.32, size: 0.03, up: 0.12, out: 0.3, life: 0.4 });
        s.buds.forEach((b, i) => b.scale.set(0.014 * S, 0.06 * S * (1 - 0.6 * k) * (i ? 0.8 : 1.2), 0.014 * S));
      } else if (s.phase === 'done') {
        // 憋回去：石板落平、嫩芽缩回、土洞合上，0.8 秒后收掉（背景图上本来就有石板）
        const f = clamp01(s.t / 0.6);
        s.lift = 0.045 * (1 - easeOut(f));
        s.buds.forEach(b => b.scale.multiplyScalar(Math.max(0, 1 - dt * 6)));
        if (s.t > 0.9) { scene.remove(s.g); sprouts.delete(id); continue; }
      } else if (s.phase === 'out') {
        s.buds.forEach(b => b.scale.multiplyScalar(Math.max(0, 1 - dt * 8)));
        s.hole.scale.setScalar(Math.max(0.001, 0.42 * S * (1 - clamp01((s.t - 2) / 1.5))));
        if (s.t > 3.6) { scene.remove(s.g); sprouts.delete(id); }
        continue;
      }
      setLift(s, s.lift);
    }
  }

  // ---------------------------------------------------------------- 春雨
  let R = null;     // setup 以后：{ rain, rip, wet, ... }
  const RAIN_N = 700, RIP_N = 110;
  function setup({ road = [], W = 16, H = 9 } = {}) {
    if (R) return;
    const rainMat = new THREE.MeshBasicMaterial({ color: '#d4dde8', transparent: true, opacity: 0, depthWrite: false });
    const rain = new THREE.InstancedMesh(STREAK, rainMat, RAIN_N); rain.frustumCulled = false; rain.count = 0; rain.castShadow = false;
    const ripMat = new THREE.MeshBasicMaterial({ color: '#eef4f8', transparent: true, opacity: 0, depthWrite: false });
    const rip = new THREE.InstancedMesh(RIP, ripMat, RIP_N); rip.frustumCulled = false; rip.count = 0; rip.renderOrder = 2;
    // 湿路面：路格铺一层，暗、亮滑；按噪声一片一片干
    const pos = [], uv = [], idx = [];
    for (const [x, z] of road) {
      const y = floorAt(x + 0.5, z + 0.5) + 0.004, i0 = pos.length / 3, e = 0.02;
      pos.push(x + e, y, z + e, x + 1 - e, y, z + e, x + 1 - e, y, z + 1 - e, x + e, y, z + 1 - e);
      uv.push(x / 3, z / 3, (x + 1) / 3, z / 3, (x + 1) / 3, (z + 1) / 3, x / 3, (z + 1) / 3);
      idx.push(i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2);
    }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); wg.setIndex(idx); wg.computeVertexNormals();
    const wetMat = new THREE.MeshPhysicalMaterial({ color: '#2b3036', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 0, depthWrite: false,
      alphaMap: NOISE, envMapIntensity: 1.6 });
    const uDry = { value: 0 };
    wetMat.onBeforeCompile = sh => {
      sh.uniforms.uDry = uDry;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDry;')
        .replace('#include <alphamap_fragment>', 'float nz = texture2D( alphaMap, vAlphaMapUv ).g; if ( nz < uDry ) discard; diffuseColor.a *= smoothstep( uDry, uDry + 0.12, nz );');
    };
    wetMat.customProgramCacheKey = () => 'spring-wet';
    const wet = new THREE.Mesh(wg, wetMat); wet.renderOrder = -1; wet.visible = false; wet.receiveShadow = true;
    scene.add(rain, rip, wet);
    // 水洼：在路上挑十几处，雨里一圈圈起涟漪
    const puddles = [];
    for (let i = 0; i < 16 && road.length; i++) { const [x, z] = road[Math.floor(Math.random() * road.length)]; puddles.push({ x: x + rnd(0.25, 0.75), z: z + rnd(0.25, 0.75), y: floorAt(x + 0.5, z + 0.5) + 0.006, t: rnd(0, 1) }); }
    const drops = Array.from({ length: RAIN_N }, () => ({ x: rnd(-1, W + 1), z: rnd(-1, H + 2), y: rnd(0, 7), v: rnd(10, 13) }));
    const rips = [];      // { x, y, z, t, life, r }
    R = { rain, rip, wet, wetMat, uDry, rainMat, ripMat, puddles, drops, rips, road, W, H, amt: 0, lv: { dark: 0, rain: 0, gloss: 0, wetDark: 0 } };
    // 先编一次着色器（下雨时才第一次用会卡一帧）
    rain.count = 1; rip.count = 1; wet.visible = true; if (compileNow) compileNow(); rain.count = 0; rip.count = 0; wet.visible = false;
  }
  const mtx = new THREE.Matrix4(), q0 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.12), sc = V3(), ps = V3();
  function rainLv(lv) { if (R) Object.assign(R.lv, lv); }
  function updateRain(dt) {
    if (!R) return;
    const lv = R.lv;
    R.amt += (lv.rain - R.amt) * (1 - Math.exp(-dt / 0.35));
    // 雨丝：细长的圆柱，斜着往下落
    const n = Math.round(RAIN_N * R.amt);
    R.rain.count = n; R.rainMat.opacity = 0.42 * Math.min(1, R.amt * 1.5);
    for (let i = 0; i < n; i++) {
      const d = R.drops[i];
      d.y -= d.v * dt; d.x += d.v * dt * 0.12;
      if (d.y < 0) {
        if (Math.random() < 0.18) addRip(d.x, 0.006, d.z, 0.05, 0.35);
        d.y += 7; d.x = rnd(-1, R.W + 1); d.z = rnd(-1, R.H + 2);
      }
      mtx.compose(ps.set(d.x, d.y + 0.2, d.z), q0, sc.set(0.0045, 0.42, 0.0045)); R.rain.setMatrixAt(i, mtx);
    }
    if (n) R.rain.instanceMatrix.needsUpdate = true;
    // 水洼的涟漪：两层错开时间
    if (R.amt > 0.05) for (const p of R.puddles) { p.t -= dt; if (p.t <= 0) { p.t = rnd(0.35, 0.8) / R.amt; addRip(p.x + rnd(-0.12, 0.12), p.y, p.z + rnd(-0.12, 0.12), 0.11, 0.7); } }
    let m = 0;
    for (let i = R.rips.length - 1; i >= 0; i--) {
      const r = R.rips[i]; r.t += dt; const k = r.t / r.life;
      if (k >= 1 || m >= RIP_N) { R.rips.splice(i, 1); continue; }
      const rad = r.r * (0.2 + 0.8 * easeOut(k)), th = 1 - k;
      mtx.compose(ps.set(r.x, r.y, r.z), new THREE.Quaternion(), sc.set(rad, th, rad)); R.rip.setMatrixAt(m++, mtx);
    }
    R.rip.count = m; if (m) R.rip.instanceMatrix.needsUpdate = true;
    R.ripMat.opacity = 0.55 * Math.max(R.amt, Math.min(1, lv.gloss));
    // 湿路面：暗色按 wetDark，亮滑按 gloss（反光先没、暗色后退）；一片一片干
    R.wet.visible = lv.wetDark > 0.01;
    R.wetMat.opacity = 0.34 * Math.min(1, lv.wetDark * 1.4);
    R.wetMat.roughness = 0.1 + 0.6 * (1 - lv.gloss);
    R.wetMat.clearcoat = lv.gloss;
    R.uDry.value = lv.rain > 0.5 ? 0 : Math.max(0, 1 - lv.wetDark) * 0.98;
  }
  function addRip(x, y, z, r, life) { if (R && R.rips.length < RIP_N) R.rips.push({ x, y, z, r: r * S, life, t: 0 }); }
  function drip(at) { mudDrop(at.clone(), { r: 0.007, floor: floorAt(at.x, at.z), mat: M.drop, splatMat: M.water, hold: 0.3 }); }

  // ---------------------------------------------------------------- 漏门：窑门上方三瓣火种
  let seed = null;
  function makeSeed(at) {
    const g = new THREE.Group(); g.position.copy(at); g.scale.setScalar(0.001); scene.add(g);
    const petals = [];
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.MeshStandardMaterial({ color: SEED.col, emissive: SEED.em, emissiveIntensity: 0.7, roughness: 0.4 });
      const piv = new THREE.Group(); piv.rotation.y = i / 3 * TAU + Math.PI / 6; g.add(piv);
      const m = new THREE.Mesh(PETAL, mat); m.position.set(0.02, 0, 0); m.rotation.z = -0.45; m.scale.setScalar(1.4); m.castShadow = true; piv.add(m);
      petals.push({ m, mat, off: 0, k: 0 });
    }
    const core = new THREE.Mesh(SPHERE, new THREE.MeshStandardMaterial({ color: '#fff0c4', emissive: '#ffb340', emissiveIntensity: 0.9 })); core.scale.setScalar(0.035); core.position.y = 0.03; g.add(core);
    return { g, petals, core, show: 0, want: 0, t: 0, n: 0, relight: 0 };
  }
  const COL = { on: new THREE.Color(SEED.col), em: new THREE.Color(SEED.em), ash: new THREE.Color(SEED.ash), black: new THREE.Color('#000000') };
  function seedSetup(at) { if (!seed) seed = makeSeed(at); }
  function seedShow(on) { if (seed) seed.want = on ? 1 : 0; }
  function seedLeak({ from, n, of = 3, lost }) {
    if (!seed) return;
    seed.want = 1;
    const tgt = seed.g.position.clone(), A = from.clone();
    // 一缕絮：几团白絮从窑门往上飘到火种
    for (let i = 0; i < 5; i++) {
      const m = add(SPHERE, M.fluff, A, 0.035 * S); m.castShadow = false;
      const C = A.clone().lerp(tgt, 0.5); C.y += 0.5; let t = -i * 0.05;
      spawn(dt => {
        t += dt; if (t < 0) return true; const k = Math.min(1, t / 0.55);
        m.position.set(0, 0, 0).addScaledVector(A, (1 - k) * (1 - k)).addScaledVector(C, 2 * k * (1 - k)).addScaledVector(tgt, k * k);
        m.position.x += Math.sin(t * 9 + i) * 0.04; m.scale.setScalar(0.035 * S * (1 - 0.6 * k));
        if (k >= 1) { kill(m); return false; } return true;
      });
    }
    puff(V3(A.x, A.y - 0.2, A.z), M.smoke, { n: 4, R: 0.12, size: 0.05, up: 0.4, out: 0.2, life: 0.6 });    // 窑门口冒一小股烟，窑火照旧
    later(0.55, () => {
      if (!seed) return;
      const off = lost ? of : n;
      seed.petals.forEach((p, i) => { p.off = i < off ? 1 : 0; });
      const top = seed.g.position;
      if (lost) {      // 第三只：整颗熄了，冒一股烟、掉几粒火星，1.6 秒后重新点亮
        puff(top.clone(), M.smoke, { n: 9, R: 0.12, size: 0.07, up: 0.5, out: 0.3, life: 0.9, y0: 0 });
        clods(top.clone(), M.ember, { n: 5, sp: [0.2, 0.5], up: [0.2, 0.6], size: [0.008, 0.014], floor: floorAt(top.x, top.z), life: [0.6, 0.9] });
        seed.relight = 1.6;
      } else puff(top.clone(), M.smoke, { n: 3, R: 0.05, size: 0.035, up: 0.35, out: 0.1, life: 0.6, y0: 0 });
    });
  }
  function updateSeed(dt) {
    if (!seed) return;
    seed.t += dt;
    seed.show += (seed.want - seed.show) * (1 - Math.exp(-dt / 0.25));
    seed.g.scale.setScalar(Math.max(0.001, seed.show) * S);
    seed.g.visible = seed.show > 0.01;
    if (seed.relight > 0) { seed.relight -= dt; if (seed.relight <= 0) seed.petals.forEach(p => { p.off = 0; }); }
    seed.petals.forEach((p, i) => {
      p.k += (p.off - p.k) * (1 - Math.exp(-dt / 0.18));
      p.mat.color.copy(COL.on).lerp(COL.ash, p.k);
      p.mat.emissive.copy(COL.em).lerp(COL.black, p.k);
      p.mat.emissiveIntensity = 0.7 * (1 - p.k) * (0.9 + 0.1 * Math.sin(seed.t * 9 + i * 2));
      p.m.scale.set(1.4, 1.4 * (1 - 0.25 * p.k) * (1 + 0.05 * Math.sin(seed.t * 7 + i)), 1.4);
    });
    const lit = seed.petals.reduce((s, p) => s + (1 - p.k), 0) / 3;
    seed.core.material.emissiveIntensity = 0.9 * lit; seed.core.scale.setScalar(0.035 * (0.5 + 0.5 * lit));
    seed.g.rotation.y += dt * 0.4;
  }

  // ---------------------------------------------------------------- 对外
  function update(dt) { updateDamp(dt); updateSprouts(dt); updateRain(dt); updateSeed(dt); }
  function reset() {
    for (const d of damps.values()) d.parts.forEach(p => p.parent && p.parent.remove(p));
    damps.clear(); aims.clear();
    for (const s of sprouts.values()) { freeWare(s); scene.remove(s.g); } sprouts.clear();
    if (R) { R.rips.length = 0; R.amt = 0; Object.assign(R.lv, { dark: 0, rain: 0, gloss: 0, wetDark: 0 }); }
  }
  // 预热：要编的材质各来一个
  const warmList = () => [M.mud, M.mudDark, M.frog, M.frogDark, M.dust, M.soil, M.husk, M.sprout, M.water, M.drop, M.smoke, M.fluff, M.ember].map(m => new THREE.Mesh(SPHERE, m))
    .concat([new THREE.Mesh(BOX, slabTopMat({ tex: null, view: new THREE.Vector4(0, 0, 1, 1) }))]);
  // 预热时在镜头外演一遍（编着色器、建好用到的网格）
  function rehearse(at) {
    const A = at(0, 0.5, 0), B = () => at(1.5, 0.6, 0);
    mudAim({ at: () => A, dur: 0.3 }); mudShot({ from: A, to: B, dur: 0.3 });
    jump({ at: at(0, 0, 1), dir: V3(1, 0, 0), follow: () => at(0.5, 0.4, 1), air: 0.3 }); land({ at: at(1, 0, 1), dir: V3(1, 0, 0) });
    grow({ at: () => at(2, 0, 2), h: 1 });
  }
  return { mudAim, mudShot, dampOn, dampOff, charge, jump, land, grow, sprout, sproutTick, setup, rain: rainLv, drip, seedSetup, seedShow, seedLeak, update, reset, warmList, rehearse, MUD };
}
