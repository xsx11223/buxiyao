// 天球瓶以外的瓷器普攻、技能、冰甲（2026-11-29 晚 · 特效对话）。three.js r160，ES module。
// 做法和天球瓶一样（见 fx_porcelain3d.js 开头）：真的三维网格，吃场景的光、投影子，亮靠点光源。
// 器型的出手方式照总控 11-29 晚定的（js/shared/porcelain_data.js 的 kinds[].attack），用户原话「每个武器之间都可以个性化」：
//   葫芦瓶「收」、玉壶春「春水」、梅瓶「点射」、香炉「一炉香」、瓷狮「拍击」、将军罐「罐口」、净瓶「一瓶」；
//   技能：天球瓶「满弦」、将军罐「封罐」、术师「釉火」；新寒潮：霜铃罩冰甲、冰壳、破冰。
// 术师是法术：用「窑火」表示（自发光的火芯、橙色的灯），和狙击冷冷的瓷针分开；釉火开着时火更大、拖火尾、命中冒火苗。
// 这个文件不单独用：fx_porcelain3d.js 把公共零件（K）传进 defineWares，接口从 createPorcelainFx 返回的对象上调。
import * as THREE from 'three';

const FIRE = { core: '#fff3c4', mid: '#ff9b30', tip: '#b8320c', light: '#ffa04a' };
const ICE_LIGHT = '#bfeaff', HEAL_LIGHT = '#a8f5c8', WARM = '#ffe9cc';
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- 共用网格（不分釉）
const OCTA = new THREE.OctahedronGeometry(1, 0);
const SHAFT = new THREE.CylinderGeometry(1, 1, 1, 8).rotateX(Math.PI / 2);         // 沿 Z，长 1，中心在原点
const DOME = new THREE.SphereGeometry(1, 28, 12, 0, TAU, 0, Math.PI / 2);           // 上半球（罐盖）
const TORUS = new THREE.TorusGeometry(1, 0.09, 8, 40).rotateX(Math.PI / 2);          // 平躺的圈
const SPIKE = new THREE.ConeGeometry(1, 1, 6).translate(0, 0.5, 0);                  // 六棱冰刺，底在 y=0
// 贴地环的横截面 [外扩, 高, mark]
const RIPPLE = [[-0.045, 0, 0], [-0.025, 0.014, 0], [0, 0.02, 0], [0.025, 0.014, 0], [0.045, 0, 0]];       // 水波
const QUAKE = [[-0.06, 0, 0], [-0.035, 0.018, 0], [-0.01, 0.026, 1], [0.015, 0.024, 1], [0.04, 0.014, 0], [0.06, 0, 0]];   // 罐口一震
const WALL = [[-0.05, 0, 0], [-0.045, 0.045, 0], [-0.02, 0.07, 1], [0.02, 0.07, 2], [0.045, 0.045, 0], [0.05, 0, 0]];  // 封罐的范围
const SNOWP = [[-0.06, 0, 1], [-0.03, 0.02, 1], [0, 0.026, 1], [0.03, 0.016, 1], [0.06, 0, 1]];              // 雪尘一圈
const ICO = new THREE.IcosahedronGeometry(1, 0);                                                                  // 雪块（低多边形）
const ICE_RING = [[-0.045, 0, 0], [-0.02, 0.032, 0], [0, 0.045, 0], [0.02, 0.032, 0], [0.045, 0, 0]];
const BOXG = new THREE.BoxGeometry(1, 1, 1);                                                                       // 瓷狮拍出的地面裂纹（一段一段的扁条）

// ---------------------------------------------------------------- 冰甲（给战斗挂在寒潮身上，顶替 index.js 里的半透明多面体占位）
// 照 Neon 的材质图「冰甲」格：浅青、透、晶面之间一道道白棱。r 半径，y 中心高（和 index.js 的 ICE_SHELL 表一样）
const ICE_GEO = new THREE.IcosahedronGeometry(1, 1);
const ICE_EDGES = new THREE.EdgesGeometry(ICE_GEO, 1);
export function makeIceShell(r = 0.3, y = 0.2) {
  const g = new THREE.Group(); g.position.y = y;
  const mat = new THREE.MeshPhysicalMaterial({ color: '#cdefff', roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, transparent: true, opacity: 0.42,
    flatShading: true, emissive: '#3aa9d8', emissiveIntensity: 0.16, depthWrite: false, envMapIntensity: 1.3 });
  const shell = new THREE.Mesh(ICE_GEO, mat); shell.scale.set(r, r * 0.9, r); shell.renderOrder = 2;
  shell.rotation.set(Math.random() * 3, Math.random() * 3, 0);
  const lineMat = new THREE.LineBasicMaterial({ color: '#f4fdff', transparent: true, opacity: 0.38, depthWrite: false });
  const edges = new THREE.LineSegments(ICE_EDGES, lineMat); edges.scale.copy(shell.scale); edges.rotation.copy(shell.rotation); edges.renderOrder = 3;
  g.add(shell, edges);
  // k：冰甲还剩多少（0..1）。白棱压淡：冻匣兵那种大冰壳上棱线太实会像一个网格球（11-29 夜进战斗后看的）
  g.userData.setStrength = k => { mat.opacity = 0.16 + 0.3 * k; lineMat.opacity = 0.1 + 0.28 * k; };
  g.userData.dispose = () => { mat.dispose(); lineMat.dispose(); };
  return g;
}

export function defineWares(K) {
  const { scale: S, group, spawn, later, add, kill, mats, baseMats, tubeCol, Tube, LatheRing, glow, body, splat, drop, shards, splash, gather, ring, hitLight,
    blob, camAxes, floorAt, phys, quiet, quietN } = K;
  const { SPHERE, DISC } = K.G;
  const { clamp01, easeOut, easeIn, easeBack, rnd, X_AXIS, Y_AXIS, Z_AXIS } = K.U;
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const tmp = V3();
  const bez = (A, C, B) => (s, o) => o.set(0, 0, 0).addScaledVector(A, (1 - s) * (1 - s)).addScaledVector(C, 2 * s * (1 - s)).addScaledVector(B, s * s);
  const flat = (a, b) => { const d = V3(b.x - a.x, 0, b.z - a.z); if (d.lengthSq() < 1e-6) d.set(1, 0, 0); return d.normalize(); };

  // 自己的材质（不分釉）
  const X = {
    ember: new THREE.MeshStandardMaterial({ color: '#ff8a2a', emissive: '#ff7a1a', emissiveIntensity: 2.4, roughness: 0.5 }),
    flame: new THREE.MeshBasicMaterial({ vertexColors: true }),                       // 火本身就是光源，不受光
    smoke: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, envMapIntensity: 0.5 }),
    snow: new THREE.MeshStandardMaterial({ color: '#f3f5f7', roughness: 0.92 }),
    clump: new THREE.MeshStandardMaterial({ color: '#f5f7f9', roughness: 0.9, flatShading: true }),
    ice: phys({ color: '#c4ecff', roughness: 0.06, flatShading: true, emissive: '#2b8fc4', emissiveIntensity: 0.14, envMapIntensity: 1.1 }),
    gold: new THREE.MeshPhysicalMaterial({ color: '#d9a948', metalness: 0.85, roughness: 0.28, clearcoat: 0.6, envMapIntensity: 1.0 }),
    leaf: phys({ color: '#8fd6a6', roughness: 0.2, side: THREE.DoubleSide, emissive: '#2f7a4c', emissiveIntensity: 0.08 }),
    // 11-30 夜照链路图加强（docs/重做/特效/器型普攻/链路图/）
    ash: new THREE.MeshStandardMaterial({ color: '#cbc3b7', roughness: 1, envMapIntensity: 0.5 }),                                        // 香炉命中的香灰烟团
    crackW: new THREE.MeshStandardMaterial({ color: '#fff4e2', emissive: '#ffe2b8', emissiveIntensity: 1.3, roughness: 0.4 }),           // 瓷狮拍出的裂纹：暖白
    crackC: new THREE.MeshStandardMaterial({ color: '#e4f4ea', emissive: '#b4e6cc', emissiveIntensity: 1.1, roughness: 0.4 }),           // 和豆青（不用电光蓝，用户 11-30 定）
    bubble: phys({ color: '#d4f4e0', roughness: 0.02, transparent: true, opacity: 0.55, depthWrite: false, envMapIntensity: 1.5, emissive: '#7fd3a4', emissiveIntensity: 0.12 }),   // 净瓶升起来的大釉泡
    celadon: phys({ color: '#bfe6cc', roughness: 0.05, transparent: true, opacity: 0.7, depthWrite: false, envMapIntensity: 1.3 })                                              // 净瓶脚下的豆青釉盘
  };
  const C3 = { core: new THREE.Color(FIRE.core), mid: new THREE.Color(FIRE.mid), tip: new THREE.Color(FIRE.tip), ash: new THREE.Color('#e9e4dc'), emb: new THREE.Color('#ff8a2a') };
  const fireCol = (tt, c) => { if (tt < 0.35) c.copy(C3.core).lerp(C3.mid, tt / 0.35); else c.copy(C3.mid).lerp(C3.tip, (tt - 0.35) / 0.65); };
  const fireTail = (tt, c) => fireCol(1 - tt, c);
  const smokeCol = (tt, c) => c.copy(C3.ash).lerp(C3.emb, Math.pow(tt, 4));

  // ---------------------------------------------------------------- 小零件
  // 一簇火苗：从 base(out) 往上长、晃，最后缩回去
  function flame(base, { h = 0.28, r = 0.045, life = 0.5, grow = 0.1, lean = null, seed = rnd(0, 20), st = null }) {
    const tb = new Tube(X.flame, { N: 12, M: 6, colFn: fireCol }); tb.mesh.castShadow = false; group.add(tb.mesh);
    const b = V3(), fade = Math.min(0.4, life * 0.3); let t = 0, stopT = null;
    spawn(dt => {
      t += dt;
      if (st && st.stop && stopT === null) stopT = t;                    // 技能提前停：从这一刻开始收
      const end = stopT !== null ? Math.min(life, stopT + fade) : life;
      const hk = easeOut(t / grow) * (1 - easeIn((t - (end - fade)) / fade)) * (0.86 + 0.14 * Math.sin(t * 31 + seed));
      base(b);
      tb.lay((s, o) => {
        o.copy(b); o.y += h * S * hk * s;
        o.x += Math.sin(s * 5 + t * 17 + seed) * 0.025 * S * s + (lean ? lean.x * s * s * h * S * hk : 0);
        o.z += Math.cos(s * 4 + t * 14 + seed) * 0.02 * S * s + (lean ? lean.z * s * s * h * S * hk : 0);
        return o;
      }, 0, 1, tt => r * S * Math.max(0.05, hk) * (tt < 0.22 ? Math.sqrt(tt / 0.22) : Math.pow(1 - (tt - 0.22) / 0.78, 1.25)), X_AXIS);
      if (t >= end) { kill(tb.mesh); return false; } return true;
    });
  }
  // 火星：往上飘、慢慢变小
  function embers(at, { n = 6, sp = 1.0, up = 1.0, life = 0.5, r = 0.016, g = -1.2 } = {}) {
    n = quietN(at, n);
    for (let i = 0; i < n; i++) {
      const m = add(SPHERE, X.ember, at, r * S * rnd(0.7, 1.3)); m.castShadow = false;
      const a = rnd(0, TAU), s = rnd(0.3, 1) * sp * S;
      body(m, { v: V3(Math.cos(a) * s, rnd(0.3, 1) * up * S, Math.sin(a) * s), g, drag: 2.5, floor: null, life: life * rnd(0.7, 1.3), shrinkAt: 0.3 });
    }
  }
  // 跟着移动物体的拖尾管：push(点) 每帧记一下，lay 沿最近几个点铺
  function trailer(mat, colFn, n = 12) {
    const tb = new Tube(mat, { N: 20, M: 6, colFn }); if (mat === X.flame) tb.mesh.castShadow = false; group.add(tb.mesh);
    const hist = [];
    const at = (s, o) => {
      if (hist.length < 2) return o.copy(hist[0] || tmp);
      const f = (1 - s) * (hist.length - 1), i = Math.floor(f), k = f - i;
      return o.copy(hist[i]).lerp(hist[Math.min(hist.length - 1, i + 1)], k);
    };
    return { push(p) { hist.unshift(p.clone()); if (hist.length > n) hist.pop(); }, lay(rad) { if (hist.length >= 2) tb.lay(at, 0, 1, rad, Y_AXIS); }, kill() { kill(tb.mesh); } };
  }
  // 贴地环跑一遍：半径 R0 → R1，高度 1 → 0
  function groundRing(c, mat, prof, { R0, R1, life, delay = 0, h = 1, wide = 1, motif = null, onR = null }) {
    const lr = new LatheRing(mat, prof, { seg: 96, motif }); lr.mesh.visible = false; group.add(lr.mesh);
    let t = -delay;
    spawn(dt => {
      t += dt; if (t < 0) return true;
      lr.mesh.visible = true;
      const k = t / life, R = (R0 + (R1 - R0) * easeOut(k)) * S;
      onR && onR(R);
      const wk = k < 0.15 ? 0.5 + 0.5 * easeOut(k / 0.15) : 1 - 0.8 * easeIn((k - 0.4) / 0.6);
      lr.set(c, R, Math.max(0.02, h * (k < 0.1 ? easeOut(k / 0.1) : 1 - easeIn((k - 0.3) / 0.7))), S * wide * wk);
      if (k >= 1) { kill(lr.mesh); return false; } return true;
    });
  }
  // 一圈雪尘：白团往外滚、变大再变小
  function puffs(c, { n, R, sp, life = 0.55, size = 0.06 }) {
    n = quietN(c, n);
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + rnd(-0.2, 0.2);
      const m = add(ICO, X.clump, V3(c.x + Math.cos(a) * R, c.y + 0.03 * S, c.z + Math.sin(a) * R), 0.001); m.receiveShadow = true;
      m.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3));
      const v = V3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(sp * S * rnd(0.6, 1.2)); v.y = rnd(0.2, 0.6) * S;
      const sz = size * S * rnd(0.7, 1.3), lf = life * rnd(0.8, 1.2); let t = 0;
      blob(m, sz, { floor: c.y, dark: 0.5 });
      spawn(dt => {
        t += dt; const k = t / lf; v.multiplyScalar(Math.max(0, 1 - 4 * dt)); m.position.addScaledVector(v, dt);
        const s = Math.max(0.001, sz * (k < 0.25 ? easeOut(k / 0.25) : 1 - easeIn((k - 0.35) / 0.65)));
        m.scale.set(s * 1.15, s * 0.75, s * 1.15); m.rotation.y += dt * 3;
        if (k >= 1) { kill(m); return false; } return true;
      });
    }
  }
  // 地上一摊（釉 / 水），摊开 → 停 → 缩
  function puddle(c, mat, { R, life }) {
    const m = add(DISC, mat, V3(c.x, c.y + 0.003, c.z), 0.001); m.castShadow = false; m.receiveShadow = true;
    let t = 0;
    spawn(dt => {
      t += dt; const k = t / life, s = Math.max(0.001, R * S * (k < 0.25 ? easeOut(k / 0.25) : 1 - easeIn((k - 0.5) / 0.5)));
      m.scale.set(s, 1, s);
      if (k >= 1) { kill(m); return false; } return true;
    });
  }
  // 瓶口一圈火苗（釉火）
  function fireCrown(A, n, life, R = 0.07, st = null) {
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU, lean = V3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(0.7);
      flame(q => q.set(A.x + Math.cos(a) * R * S, A.y - 0.02 * S, A.z + Math.sin(a) * R * S), { h: 0.22, r: 0.034, life, lean, seed: i * 1.7, st });
    }
  }
  const statuses = new Map();
  const waterCache = {};
  const waterMat = M => waterCache[M.P.glaze] || (waterCache[M.P.glaze] = phys({ color: new THREE.Color(M.P.glaze).lerp(new THREE.Color('#ffffff'), 0.62), roughness: 0.03, clearcoatRoughness: 0.02, envMapIntensity: 1.3 }));

  // ---------------------------------------------------------------- 术师：法术珠（窑火芯 + 两道釉环）、水珠，抛物线飞过去
  function makeOrb(M, size = 1) {
    const pos = V3(), core = add(SPHERE, X.ember, pos, 0.042 * S * size);
    const rings = [0, 1].map(() => { const tb = new Tube(M.tube, { N: 22, M: 5, colFn: tubeCol(M.P) }); group.add(tb.mesh); return tb; });
    const ax = [V3(1, 0.3, 0).normalize(), V3(-0.2, 0.4, 1).normalize()], u = V3(), w = V3(), n = V3();
    blob(core, 0.06 * S * size);
    return {
      pos,
      update(t) {
        core.position.copy(pos); core.scale.setScalar(0.042 * S * size * (1 + 0.12 * Math.sin(t * 40)));
        rings.forEach((tb, i) => {
          n.copy(ax[i]).applyAxisAngle(Y_AXIS, t * (i ? -9 : 11)).applyAxisAngle(X_AXIS, t * 5);
          u.crossVectors(n, Math.abs(n.y) < 0.9 ? Y_AXIS : X_AXIS).normalize(); w.crossVectors(n, u);
          const R = 0.085 * S * size;
          tb.lay((s, o) => o.copy(pos).addScaledVector(u, Math.cos(s * TAU) * R).addScaledVector(w, Math.sin(s * TAU) * R), 0, 1, () => 0.013 * S * size, n);
        });
      },
      kill() { kill(core); rings.forEach(tb => kill(tb.mesh)); }
    };
  }
  function makeWater(M, size = 1) {
    const pos = V3(), R = 0.085 * S * size, ball = add(SPHERE, M.drop, pos, R); ball.receiveShadow = true;
    const sat = [0, 1, 2].map(() => add(SPHERE, M.drop, pos, 0.024 * S * size));
    blob(ball, R * 1.2);
    return {
      pos,
      update(t) {
        ball.position.copy(pos);
        ball.scale.set(R * (1 + 0.12 * Math.sin(t * 30)), R * (1 - 0.1 * Math.sin(t * 30)), R * (1 + 0.08 * Math.cos(t * 26)));
        sat.forEach((m, i) => { const a = t * 12 + i * TAU / 3; m.position.set(pos.x + Math.cos(a) * R * 1.7, pos.y + Math.sin(a * 1.3) * R * 0.6, pos.z + Math.sin(a) * R * 1.7); });
      },
      kill() { kill(ball); sat.forEach(kill); }
    };
  }
  function lob(M, { path, travel, size = 1, boost = false, water = false, onArrive }) {
    const orb = water ? makeWater(M, size) : makeOrb(M, size);
    const tr = boost ? trailer(X.flame, fireTail, 12) : trailer(M.tube, tubeCol(M.P), water ? 9 : 7);
    glow(o => o.copy(orb.pos), boost ? FIRE.light : (water ? M.P.light : FIRE.light), { peak: boost ? 1.6 : 1.0, dist: 1.5, attack: 0.03, hold: travel, release: 0.05 });
    let t = 0, acc = 0, done = false, after = 0;
    const Pa = V3(), Pb = V3();
    path(0, orb.pos); orb.update(0);
    spawn(dt => {
      t += dt;
      if (done) {     // 到了以后拖尾往终点收
        after += dt; tr.push(Pa); tr.lay(tt => (boost ? 0.05 : 0.024) * S * size * Math.pow(tt, 0.8) * (1 - after / 0.1));
        if (after >= 0.1) { tr.kill(); return false; } return true;
      }
      const k = Math.min(1, t / travel);
      path(k, orb.pos); orb.update(t); tr.push(orb.pos);
      tr.lay(tt => (boost ? 0.05 : 0.024) * S * size * Math.pow(tt, 0.8));
      acc += dt;
      while (acc > 0.03) {
        acc -= 0.03;
        if (water) drop(orb.pos.clone(), M, { r: 0.016 * S, v: V3(rnd(-0.3, 0.3), rnd(-0.4, 0.2), rnd(-0.3, 0.3)), floor: floorAt(orb.pos.x, orb.pos.z) });
        if (!water || boost) embers(orb.pos, { n: boost ? 2 : 1, sp: 0.4, up: 0.6, life: 0.35, r: boost ? 0.018 : 0.012 });
      }
      if (k >= 1) { done = true; orb.kill(); path(1, Pa); path(0.96, Pb); onArrive(V3().subVectors(Pa, Pb).normalize()); }
      return true;
    });
  }

  // 葫芦瓶「收」：单体法术，打中减速。命中：一道釉螺旋绕着敌人往里收紧；几粒冰晶从敌人身上被吸回葫芦口；减速期间脚下一圈釉环、一摊釉跟着走
  function hulu(o) {
    const M = mats(o.glaze, 'hulu'), T = o.quick ? 0.6 : 1, A = o.from.clone(), boost = !!o.boosted, BK = boost ? 1.25 : 1;
    const cd = 0.12 * T;
    gather(A, M, { n: 3, dur: cd, r0: 0.26, spiral: 2.2 });
    glow(q => { q.copy(A).y += 0.05; }, FIRE.light, { peak: 0.9 * BK, dist: 1.3, attack: cd, release: 0.08, ramp: true });
    if (boost) fireCrown(A, 5, cd + 0.3);
    later(cd, () => {
      o.onRelease && o.onRelease('hulu');
      const B = o.target().clone();
      const C = A.clone().lerp(B, 0.5); C.y = Math.max(A.y, B.y) + 0.45 * S;
      ring(A.clone(), V3().subVectors(C, A).normalize(), M, { r0: 0.05 * S, r1: 0.2 * S, thick: 0.02 * S, life: 0.12, push: 0.05 });
      lob(M, { path: bez(A, C, B), travel: 0.2, size: BK, boost, onArrive: d => {
        camAxes();
        hitLight(B, d, { light: boost ? FIRE.light : M.P.light }, { peak: 2.0 * BK, dist: 1.9, release: 0.3 });
        if (!boost) glow(q => q.copy(B), FIRE.light, { peak: 0.8, dist: 1.2, attack: 0.01, release: 0.15 });
        embers(B, { n: boost ? 12 : 6, sp: 1.6, up: 1.4, life: 0.5 });
        if (boost) for (let i = 0; i < 4; i++) { const off = V3(rnd(-0.14, 0.14), -0.22, rnd(-0.14, 0.14)); flame(q => q.copy(o.target()).addScaledVector(off, S), { h: 0.32, r: 0.05, life: 0.45, seed: i * 3 }); }
        coil(o.target, o.ground, M, { life: 0.42, R0: 0.48, R1: 0.27 });
        collar(o.target, M, { R0: 0.52, R1: 0.25, life: 0.5 });                       // 链路图「飞行 / 命中」：一只青花釉环从上面套下来、往里收紧
        wisps(o.target, A, { n: 5 });
        slowMark(o.key, o.target, o.ground, M, o.slowDur || 1.5);
        o.onHit && o.onHit('hulu', B);
      } });
    });
  }
  function coil(target, ground, M, { life, R0, R1, turns = 2.2, h = 0.6 }) {
    const tb = new Tube(M.tube, { N: 48, M: 6, colFn: tubeCol(M.P) }); group.add(tb.mesh);
    const c = V3(); let t = 0; const ph = rnd(0, TAU);
    spawn(dt => {
      t += dt; const k = t / life;
      if (ground) c.copy(ground()); else { c.copy(target()); c.y -= 0.3 * S; }
      const R = (R0 + (R1 - R0) * easeOut(k * 1.4)) * S, head = easeOut(k / 0.35), tail = easeIn((k - 0.45) / 0.55);
      tb.lay((s, o) => { const a = ph + s * turns * TAU + t * 6, r = R * (1 - 0.15 * s); return o.set(c.x + Math.cos(a) * r, c.y + 0.06 * S + s * h * S, c.z + Math.sin(a) * r); },
        tail, Math.max(tail + 1e-3, head), tt => 0.022 * S * Math.pow(Math.sin(Math.PI * tt), 0.5), Y_AXIS);
      if (k >= 1) { kill(tb.mesh); return false; } return true;
    });
  }
  function collar(target, M, { R0, R1, life }) {
    const m = add(TORUS, M.drop, target(), 0.001); m.receiveShadow = true;
    const band = add(TORUS, M.white, target(), 0.001); band.castShadow = false;
    let t = 0; const ph = rnd(0, TAU);
    spawn(dt => {
      t += dt; const k = t / life, c = target();
      const R = (R0 + (R1 - R0) * easeOut(Math.min(1, k / 0.45))) * S * (k > 0.7 ? 1 - easeIn((k - 0.7) / 0.3) : 1);
      const dropY = (1 - easeOut(Math.min(1, k / 0.35))) * 0.35 * S;
      m.position.set(c.x, c.y + dropY - 0.05 * S, c.z); band.position.copy(m.position); band.position.y += 0.012 * S;
      m.scale.set(Math.max(0.001, R), Math.max(0.001, R * 1.6), Math.max(0.001, R)); band.scale.set(Math.max(0.001, R * 0.97), Math.max(0.001, R * 0.5), Math.max(0.001, R * 0.97));
      m.rotation.set(0.18 * Math.sin(t * 9 + ph), t * 5, 0.18 * Math.cos(t * 9 + ph)); band.rotation.copy(m.rotation);
      if (k >= 1) { kill(m); kill(band); return false; } return true;
    });
  }
  function wisps(target, mouth, { n = 5, delay = 0.06 }) {
    for (let i = 0; i < n; i++) later(delay + i * 0.035, () => {
      const P0 = target().add(V3(rnd(-0.18, 0.18), rnd(-0.1, 0.25), rnd(-0.18, 0.18)).multiplyScalar(S));
      const C = P0.clone().lerp(mouth, 0.5).add(V3(rnd(-0.4, 0.4), 0.5 + rnd(0, 0.3), rnd(-0.4, 0.4)).multiplyScalar(S));
      const path = bez(P0, C, mouth.clone()), m = add(OCTA, X.ice, P0, 0.035 * S), tr = 0.34 + rnd(0, 0.08);
      blob(m, 0.04 * S, { dark: 0.6 });
      let t = 0;
      spawn(dt => {
        t += dt; const k = Math.min(1, t / tr);
        path(easeIn(k) * 0.6 + k * 0.4, m.position); m.rotation.x += dt * 9; m.rotation.y += dt * 7; m.scale.setScalar(0.035 * S * (1 - 0.6 * k));
        if (k >= 1) { kill(m); if (i === 0) glow(q => q.copy(mouth), ICE_LIGHT, { peak: 0.9, dist: 1.2, attack: 0.02, release: 0.2 }); return false; }
        return true;
      });
    });
  }
  function slowMark(key, target, ground, M, dur) {
    const id = 'slow' + key;
    if (key != null && statuses.has(id)) { statuses.get(id).t = 0; return; }
    const st = { t: 0 }; if (key != null) statuses.set(id, st);
    const loop = new Tube(M.tube, { N: 40, M: 6, colFn: tubeCol(M.P) }); group.add(loop.mesh);
    const pud = ground ? add(DISC, waterMat(M), V3(), 0.001) : null; if (pud) { pud.castShadow = false; pud.receiveShadow = true; }
    const beads = [0, 1, 2].map(() => add(SPHERE, M.drop, V3(), 0.001));
    const c = V3();
    spawn(dt => {
      st.t += dt; const k = st.t / dur, t = st.t;
      const f = k < 0.12 ? easeOut(k / 0.12) : 1 - easeIn((k - 0.75) / 0.25);
      if (ground) c.copy(ground()); else { c.copy(target()); c.y -= 0.3 * S; }
      const R = 0.3 * S * (0.92 + 0.08 * Math.sin(t * 5));
      loop.lay((s, o) => { const a = s * TAU + t * 1.5; return o.set(c.x + Math.cos(a) * R, c.y + 0.07 * S + Math.sin(a * 3 + t * 4) * 0.03 * S, c.z + Math.sin(a) * R); }, 0, 1, () => 0.017 * S * f, Y_AXIS);
      if (pud) { pud.position.set(c.x, c.y + 0.004, c.z); pud.scale.set(Math.max(0.001, 0.3 * S * f), 1, Math.max(0.001, 0.3 * S * f)); }
      beads.forEach((b, i) => { const a = -t * 3 + i * TAU / 3; b.position.set(c.x + Math.cos(a) * R, c.y + 0.1 * S + Math.sin(t * 6 + i) * 0.04 * S, c.z + Math.sin(a) * R); b.scale.setScalar(Math.max(0.001, 0.022 * S * f)); });
      if (k >= 1) {
        kill(loop.mesh); if (pud) kill(pud); beads.forEach(kill); if (key != null) statuses.delete(id);
        if (ground) shards(V3(c.x, c.y + 0.08 * S, c.z), V3(rnd(-1, 1), 0, rnd(-1, 1)).normalize(), M, { n: 5, pat: 0.7, sp: [0.4, 0.9], up: [0.6, 1.1], size: [0.03, 0.05], floor: c.y, spread: Math.PI });   // 链路图「余韵」：釉环碎了落地
        return false;
      }
      return true;
    });
  }

  // 玉壶春「春水」：目标周围 1 格全额法术。瓶口先旋起一股水，抛出一颗晃动的大水珠；落地一圈水冠、三道水波推到 1 格多，范围里的寒潮脚下各溅一下
  function yuhuchun(o) {
    const M = mats(o.glaze, 'yuhuchun'), T = o.quick ? 0.6 : 1, A = o.from.clone(), boost = !!o.boosted, BK = boost ? 1.25 : 1;
    const cd = 0.14 * T;
    swirl(A, M, cd + 0.05);
    glow(q => { q.copy(A).y += 0.06; }, M.P.light, { peak: 1.0 * BK, dist: 1.3, attack: cd, release: 0.08, ramp: true });
    if (boost) fireCrown(A, 6, cd + 0.35);
    later(cd, () => {
      o.onRelease && o.onRelease('yuhuchun');
      const B = o.target().clone(), onGround = !!o.ground, G0 = onGround ? o.ground().clone() : B.clone();
      const C = A.clone().lerp(G0, 0.5); C.y = Math.max(A.y, G0.y) + 0.95 * S;
      lob(M, { path: bez(A, C, G0.clone().setY(G0.y + 0.05)), travel: 0.3, size: 1.1 * BK, boost, water: true, onArrive: d => {
        camAxes();
        const fl = onGround ? G0.y : floorAt(G0.x, G0.z);
        glow(q => q.copy(G0).setY(G0.y + 0.35 * S).addScaledVector(d, -0.25 * S), M.P.light, { peak: 2.2 * BK, dist: 2.2, attack: 0.012, release: 0.4 });
        if (boost) glow(q => q.copy(G0).setY(G0.y + 0.25 * S), FIRE.light, { peak: 2.0, dist: 2.0, attack: 0.012, release: 0.35 });
        if (onGround) {
          crown(G0, M, { n: 16, r: 0.14 * S, floor: fl });
          column(G0.clone().setY(fl), M, { H: 0.72 * S * BK, life: 0.6 });               // 链路图「命中」：中心溅起一柱釉水
          for (let i = 0; i < 3; i++) {
            let curR = 0.12 * S;
            groundRing(G0, waterMat(M), RIPPLE, { R0: 0.12, R1: 1.25, life: 0.7, delay: i * 0.1, h: 1.2 - i * 0.25, onR: r => { curR = r; } });
            if (boost && i === 0) for (let j = 0; j < 8; j++) { const a = j / 8 * TAU; flame(q => q.set(G0.x + Math.cos(a) * curR, fl, G0.z + Math.sin(a) * curR), { h: 0.3, r: 0.045, life: 0.55, seed: j * 2.3 }); }
          }
          puddle(G0, waterMat(M), { R: 0.5, life: 0.8 });
        } else crown(G0, M, { n: 12, r: 0.05 * S, floor: fl, up: [0.4, 1.4], out: [0.8, 1.6] });
        for (const tf of (o.targets || [])) {
          const q = tf(), qf = onGround ? q.clone().setY(fl) : q.clone();
          later(0.08, () => { crown(qf, M, { n: 6, r: 0.08 * S, floor: fl, up: [1.2, 2.0] }); if (onGround) groundRing(qf, waterMat(M), RIPPLE, { R0: 0.06, R1: 0.42, life: 0.4 }); if (boost) embers(qf, { n: 4, life: 0.4 }); });
        }
        if (boost) embers(G0.clone().setY(fl + 0.1 * S), { n: 14, sp: 1.8, up: 1.6, life: 0.6 });
        o.onHit && o.onHit('yuhuchun', B);
      } });
    });
  }
  function column(c, M, { H, life }) {
    const tb = new Tube(waterMat(M), { N: 16, M: 8 }); group.add(tb.mesh);
    let t = 0, crowned = false;
    spawn(dt => {
      t += dt; const k = t / life, head = easeOut(Math.min(1, k / 0.32)), tail = easeIn(clamp01((k - 0.3) / 0.7));
      tb.lay((s, o) => o.set(c.x + Math.sin(s * 7 + t * 20) * 0.02 * S * s, c.y + s * H, c.z + Math.cos(s * 6 + t * 18) * 0.02 * S * s),
        tail, Math.max(tail + 1e-3, head), tt => 0.055 * S * (1 - 0.55 * tt) * (0.85 + 0.15 * Math.sin(tt * 9 + t * 30)), Y_AXIS);
      if (!crowned && k > 0.3) { crowned = true; crown(V3(c.x, c.y + H, c.z), M, { n: 8, r: 0.04 * S, floor: c.y, up: [0.2, 0.8], out: [0.5, 1.1] }); }
      if (k >= 1) { kill(tb.mesh); return false; } return true;
    });
  }
  function swirl(A, M, life) {
    const tb = new Tube(M.tube, { N: 30, M: 6, colFn: tubeCol(M.P) }); group.add(tb.mesh); let t = 0;
    spawn(dt => {
      t += dt; const k = t / life;
      tb.lay((s, o) => { const a = s * TAU * 1.6 + t * 14, r = (0.2 - 0.14 * s) * S * (1 - 0.5 * k); return o.set(A.x + Math.cos(a) * r, A.y - 0.15 * S + s * 0.3 * S, A.z + Math.sin(a) * r); },
        easeIn(k) * 0.6, Math.min(1, 0.4 + k), tt => 0.016 * S * Math.sin(Math.PI * tt), Y_AXIS);
      if (k >= 1) { kill(tb.mesh); return false; } return true;
    });
  }
  function crown(c, M, { n, r, floor, up = [2.0, 3.0], out = [0.5, 1.0] }) {
    n = quietN(c, n);
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + rnd(-0.15, 0.15), v = V3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(rnd(out[0], out[1]) * S); v.y = rnd(up[0], up[1]) * S;
      drop(V3(c.x + Math.cos(a) * r, c.y + 0.02, c.z + Math.sin(a) * r), M, { r: 0.022 * S * rnd(0.8, 1.3), v, floor });
    }
  }

  // 梅瓶「点射」：细杆头上一朵梅花，直线飞，比天球瓶的针快一倍多、拖的是细而短的直线；命中梅花瓣散开，飘下来落在地上
  function plumArrow(M) {
    const g = new THREE.Group(); group.add(g);
    const shaft = new THREE.Mesh(SHAFT, M.white); shaft.scale.set(0.008, 0.008, 0.34); shaft.position.z = -0.17; shaft.castShadow = true; g.add(shaft);
    const head = new THREE.Group(); head.position.z = 0.005; g.add(head);
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * TAU, p = new THREE.Mesh(SPHERE, M.white);
      p.scale.set(0.032, 0.03, 0.01); p.position.set(Math.cos(a) * 0.032, Math.sin(a) * 0.032, 0); p.rotation.z = a; p.castShadow = true; head.add(p);
    }
    const ctr = new THREE.Mesh(SPHERE, M.drop); ctr.scale.setScalar(0.016); ctr.position.z = 0.006; head.add(ctr);
    g.scale.setScalar(S * 1.7);
    return { g, head };
  }
  function meiping(o) {
    const M = mats(o.glaze, 'meiping'), T = o.quick ? 0.6 : 1, A = o.from.clone();
    const cd = 0.05 * T;
    gather(A, M, { n: 5, dur: cd, r0: 0.16, spiral: 1.2, size: 0.014, rise: [0, 0.06] });
    later(cd, () => {
      o.onRelease && o.onRelease('meiping');
      const B = o.target().clone(), d = V3().subVectors(B, A), L = d.length(); d.divideScalar(L);
      const floorB = o.ground ? o.ground().y : floorAt(B.x, B.z);
      glow(q => q.copy(A).addScaledVector(d, 0.1), M.P.light, { peak: 1.2, dist: 1.2, attack: 0.01, release: 0.1 });
      for (let i = 0; i < 3; i++) later(i * 0.022, () => ring(A.clone().addScaledVector(d, (0.05 + i * 0.13) * S), d, M, { r0: 0.03 * S, r1: (0.15 - i * 0.025) * S, thick: 0.012 * S, life: 0.11, push: 0.06 }));   // 链路图「出手」：三道同心环沿射向推出去
      const ar = plumArrow(M), trail = new Tube(M.tube, { N: 6, M: 6, colFn: tubeCol(M.P) }); group.add(trail.mesh);
      ar.g.position.copy(A); ar.g.lookAt(tmp.copy(A).add(d));
      const travel = Math.max(0.05, L / (30 * S)), linger = 0.09, aL = 0.58 * S / L;
      blob(ar.g, 0.05 * S, { dark: 0.7 });
      glow(q => q.copy(ar.g.position), M.P.light, { peak: 0.6, dist: 1.0, attack: 0.01, hold: travel, release: 0.04 });
      let t = 0, hit = false;
      const H = V3(), line = (s, out) => out.copy(A).addScaledVector(d, L * s);
      spawn(dt => {
        t += dt; const k = Math.min(1, t / travel), after = Math.max(0, t - travel);
        if (!hit) { line(k, H); ar.g.position.copy(H); ar.g.lookAt(tmp.copy(H).add(d)); ar.head.rotation.z += dt * 30; }
        const front = hit ? 1 : Math.max(0, k - aL), back0 = Math.max(0, k - 0.55), back = back0 + (front - back0) * easeIn(after / linger);
        trail.lay(line, back, Math.max(back + 1e-3, front), tt => 0.015 * S * (0.4 + 0.6 * tt) * (1 - 0.8 * easeIn(after / linger)), Y_AXIS);
        if (k >= 1 && !hit) {
          hit = true; camAxes();
          const ps = []; ar.head.children.slice(0, 5).forEach(p => ps.push(p.getWorldPosition(V3())));
          kill(ar.g);
          hitLight(B, d, M.P, { peak: 1.3, dist: 1.4, release: 0.18 });
          ring(B.clone(), d, M, { r0: 0.08 * S, r1: 0.34 * S, thick: 0.018 * S, life: 0.18, push: 0.03 });
          ps.forEach(p => {   // 五片梅花瓣：往外散，慢慢飘下来落地
            const m = add(SPHERE, M.white, p, 1); m.scale.set(0.055 * S, 0.05 * S, 0.014 * S); m.receiveShadow = true;
            const v = V3().subVectors(p, B).normalize().multiplyScalar(rnd(0.8, 1.4) * S).addScaledVector(d, 0.8 * S); v.y += rnd(0.8, 1.4) * S;
            blob(m, 0.035 * S, { floor: floorB });
            body(m, { v, w: V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(8, 14)), g: 4.5, drag: 2.2, floor: floorB, rest: 0.004 * S, bounce: 0.05, life: rnd(1.0, 1.3), shrinkAt: 0.8 });
          });
          splash(B, flat(A, B), M, { n: 3, floor: floorB, up: [0.6, 1.4], sp: [0.5, 1.2] });
          shards(B.clone(), d, M, { n: 3, pat: 0.7, sp: [0.8, 1.6], up: [0.8, 1.5], size: [0.035, 0.055], floor: floorB, spread: 1.2 });
          const b0 = 0.45, NS = 9;            // 链路图「余韵」：身后那条细釉线从尾巴往头一节节碎成小瓷屑
          for (let j = 0; j < NS; j++) later(j * 0.014, () => {
            const sj = b0 + (1 - b0) * (j + 0.5) / NS, p = line(sj, V3()), m = add(SPHERE, j % 2 ? M.white : M.drop, p, 1); m.castShadow = false;
            m.quaternion.setFromUnitVectors(Z_AXIS, d); m.scale.set(0.009 * S, 0.009 * S, L * (1 - b0) / NS * 0.4);
            body(m, { v: V3(rnd(-0.3, 0.3), rnd(-0.2, 0.3), rnd(-0.3, 0.3)).multiplyScalar(S), w: V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(10), g: 3, drag: 2, floor: null, life: 0.32, shrinkAt: 0.2 });
          });
          o.onHit && o.onHit('meiping', B);
        }
        if (after >= linger) { kill(trail.mesh); return false; }
        return true;
      });
    });
  }

  // 香炉「一炉香」：近身打挡住的、再打前方 1 格；每下回 1 薪火。两缕带火星的香烟甩过敌人、再往前一格；回薪火：一颗火星飞回炉里，炉一亮，一缕香往上卷
  function xianglu(o) {
    const M = mats(o.glaze, 'xianglu'), A = o.from.clone(), B = o.target().clone(), d = flat(A, B);
    const F = B.clone().addScaledVector(d, 1.0 * S), perp = V3(-d.z, 0, d.x);
    o.onRelease && o.onRelease('xianglu');
    glow(q => { q.copy(A).y += 0.1 * S; }, FIRE.light, { peak: 1.2, dist: 1.3, attack: 0.02, release: 0.2 });
    let done = false;
    [-1, 1].forEach((side, j) => {
      const C = A.clone().lerp(B, 0.45).addScaledVector(perp, side * 0.38 * S); C.y += 0.45 * S;
      const E = F.clone().addScaledVector(perp, -side * 0.15 * S); E.y = B.y + 0.05 * S;
      const path = bez(A.clone(), C, E);
      const tb = new Tube(X.smoke, { N: 36, M: 6, colFn: smokeCol }); group.add(tb.mesh);
      const head = add(SPHERE, X.ember, A, 0.034 * S); head.castShadow = false;
      const life = 0.42, draw = 0.16; let t = -j * 0.03;
      spawn(dt => {
        t += dt; if (t < 0) return true;
        const k = t / life, hs = easeOut(t / draw), ts = easeIn((t - draw * 0.5) / (life - draw * 0.5));
        tb.lay((s, out) => { path(s, out); out.y += Math.sin(s * 9 + t * 12 + j) * 0.03 * S; return out; }, ts, Math.max(ts + 1e-3, hs), tt => 0.036 * S * Math.pow(Math.sin(Math.PI * tt), 0.6), Y_AXIS);
        path(hs, head.position); head.scale.setScalar(0.034 * S * (1 - easeIn((k - 0.5) / 0.5)) + 0.001);
        if (!done && hs > 0.6) { done = true; impact(); }
        if (k >= 1) { kill(tb.mesh); kill(head); return false; } return true;
      });
    });
    function impact() {
      camAxes();
      hitLight(B, d, { light: FIRE.light }, { peak: 2.0, dist: 1.8, release: 0.28 });
      embers(B, { n: 16, sp: 1.6, up: 1.8, life: 0.6, r: 0.022 });
      for (let i = 0; i < 4; i++) { const off = V3(rnd(-0.14, 0.14), -0.15, rnd(-0.14, 0.14)); flame(q => q.copy(o.target()).addScaledVector(off, S), { h: 0.34, r: 0.05, life: 0.4, seed: i * 2 }); }
      later(0.05, () => { embers(F, { n: 6, sp: 1.0, up: 1.2, life: 0.45 }); glow(q => { q.copy(F).y += 0.2 * S; }, FIRE.light, { peak: 0.9, dist: 1.2, attack: 0.02, release: 0.2 }); });
      ashBurst(B, d);                                                          // 链路图「命中」：一团香灰烟鼓开
      o.onHit && o.onHit('xianglu', B);
      if (o.fire) later(0.08, () => returnFire(B, A, o.onFire));
    }
  }
  // 香灰烟团：灰白的几团往外、往上鼓开，变大再散
  function ashBurst(c, d, { n = 14, R = 0.1, up = 0.7, life = 0.75, size = 0.056 } = {}) {
    n = quietN(c, n);
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + rnd(-0.3, 0.3), dir = V3(Math.cos(a), 0, Math.sin(a)).addScaledVector(d, 0.5).normalize();
      const m = add(SPHERE, X.ash, V3(c.x + dir.x * R * S, c.y + rnd(-0.08, 0.08) * S, c.z + dir.z * R * S), 0.001); m.castShadow = false;
      const v = dir.multiplyScalar(rnd(0.5, 1.1) * S); v.y = rnd(0.3, 1.0) * up * S;
      const sz = size * S * rnd(0.7, 1.4), lf = life * rnd(0.8, 1.2); let t = -rnd(0, 0.05);
      spawn(dt => {
        t += dt; if (t < 0) return true;
        const k = t / lf; v.multiplyScalar(Math.max(0, 1 - 3.5 * dt)); v.y += 0.25 * S * dt; m.position.addScaledVector(v, dt);
        const s = sz * (k < 0.2 ? easeOut(k / 0.2) : 1 + 0.5 * (k - 0.2) / 0.8) * (1 - easeIn(clamp01((k - 0.5) / 0.5)));
        m.scale.set(Math.max(0.001, s * 1.1), Math.max(0.001, s * 0.9), Math.max(0.001, s * 1.1));
        if (k >= 1) { kill(m); return false; } return true;
      });
    }
  }
  // 一缕香火回炉（链路图「回收」，用户 11-30 改：火星是一颗会发光的球带一缕烟，先停一下、往回缩一下，再飞回去）：
  // 从敌人身上升起 → 停住呼吸两下 → 往后一缩 → 沿弧线飞回炉口，身后一缕螺旋青烟 → 炉口一亮、香往上卷，onFire（「+1」薪火数字由 index.js 在这时出）
  function returnFire(B, A, onFire) {
    const m = add(SPHERE, X.ember, B, 0.001); m.castShadow = false;
    const back = flat(A, B), P0 = B.clone(), P1 = B.clone().setY(B.y + 0.28 * S), P2 = P1.clone().addScaledVector(back, 0.1 * S); P2.y += 0.04 * S;
    const C = P2.clone().lerp(A, 0.5); C.y = Math.max(P2.y, A.y) + 0.55 * S;
    const fly = bez(P2, C, A.clone().setY(A.y + 0.05 * S));
    const fireTr = trailer(X.flame, fireTail, 8), smokeTr = trailer(X.smoke, smokeCol, 24);
    const T1 = 0.18, T2 = 0.16, T3 = 0.1, T4 = 0.42;
    glow(q => q.copy(m.position), FIRE.light, { peak: 0.9, dist: 1.0, attack: 0.08, hold: T1 + T2 + T3 + T4 - 0.08, release: 0.05 });
    let t = 0; const sp = V3();
    spawn(dt => {
      t += dt; let r;
      if (t < T1) { const k = easeOut(t / T1); m.position.lerpVectors(P0, P1, k); r = 0.06 * k; }
      else if (t < T1 + T2) { const k = (t - T1) / T2; m.position.copy(P1); m.position.y += Math.sin(k * Math.PI) * 0.015 * S; r = 0.06 * (1 + 0.22 * Math.sin(k * TAU)); }
      else if (t < T1 + T2 + T3) { m.position.lerpVectors(P1, P2, easeOut((t - T1 - T2) / T3)); r = 0.064; }
      else {
        const k = Math.min(1, (t - T1 - T2 - T3) / T4); fly(easeIn(k) * 0.4 + k * 0.6, m.position); r = 0.058;
        fireTr.push(m.position); fireTr.lay(tt => 0.02 * S * tt);
        if (k >= 1) { kill(m); fireTr.kill(); smokeTr.kill(); arrive(); return false; }
      }
      m.scale.setScalar(Math.max(0.001, r * S));
      const a = t * 16; sp.copy(m.position); sp.x += Math.cos(a) * 0.03 * S; sp.z += Math.sin(a) * 0.03 * S; sp.y += Math.sin(a * 0.5) * 0.012 * S;   // 青烟绕着火星打转
      smokeTr.push(sp); smokeTr.lay(tt => 0.013 * S * Math.pow(tt, 0.5));
      return true;
    });
    function arrive() {
      glow(q => { q.copy(A).y += 0.15 * S; }, FIRE.light, { peak: 1.8, dist: 1.4, attack: 0.02, release: 0.35 });
      incense(A);
      for (let i = 0; i < 3; i++) { const ox = rnd(-0.05, 0.05), oz = rnd(-0.05, 0.05); flame(q => q.set(A.x + ox * S, A.y - 0.03 * S, A.z + oz * S), { h: 0.2, r: 0.03, life: 0.4, seed: i }); }
      onFire && onFire();
    }
  }
  function incense(A) {
    const tb = new Tube(X.smoke, { N: 40, M: 5, colFn: (tt, c) => c.copy(C3.emb).lerp(C3.ash, Math.min(1, tt * 5)) }); group.add(tb.mesh);
    let t = 0; const life = 0.95;
    spawn(dt => {
      t += dt; const k = t / life, head = easeOut(k / 0.6), tail = easeIn((k - 0.3) / 0.7);
      tb.lay((s, o) => { const a = s * 7 + t * 3, r = 0.06 * S * s; return o.set(A.x + Math.cos(a) * r + s * 0.1 * S, A.y + s * 1.1 * S, A.z + Math.sin(a) * r); },
        tail, Math.max(tail + 1e-3, head), tt => 0.02 * S * (0.5 + 0.5 * Math.sin(Math.PI * tt)), Y_AXIS);
      if (k >= 1) { kill(tb.mesh); return false; } return true;
    });
  }

  // 瓷狮「拍击」：一只瓷爪抬起、拍下，地上推开一圈雪尘、溅几片冰；震退那下爪更大、拍两圈、地上犁出三道雪痕
  function makePaw(M, k) {
    const g = new THREE.Group(); group.add(g);
    const part = (mat, x, y, z, sx, sy, sz) => { const m = new THREE.Mesh(SPHERE, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = true; g.add(m); return m; };
    part(M.white, 0, 0, 0, 0.15, 0.075, 0.17);
    [-1.5, -0.5, 0.5, 1.5].forEach(i => {
      const z = 0.15 - Math.abs(i) * 0.02;
      part(M.white, i * 0.065, -0.01, z, 0.05, 0.045, 0.06);
      part(M.drop, i * 0.065, -0.03, z + 0.05, 0.02, 0.018, 0.024);    // 爪尖一点釉色
    });
    part(M.drop, 0, 0.06, -0.02, 0.07, 0.02, 0.08);                     // 背上一抹釉
    g.scale.setScalar(S * k);
    return g;
  }
  function cishi(o) {
    const M = mats(o.glaze, 'cishi'), A = o.from.clone(), B = o.target().clone(), knock = !!o.knocked, KK = knock ? 1.35 : 1;
    const G0 = o.ground ? o.ground().clone() : V3(B.x, floorAt(B.x, B.z), B.z), d = flat(A, B);
    o.onRelease && o.onRelease('cishi');
    const paw = makePaw(M, 1.25 * KK), s0 = paw.scale.x;
    paw.visible = false;
    blob(paw, 0.22 * S * KK, { floor: G0.y, ref: s0 });
    const top = G0.y + 0.48 * S, up = top + 0.55 * S * KK;
    const P0 = V3(G0.x, up - 0.18 * S, G0.z).addScaledVector(d, -0.3 * S), P1 = V3(G0.x, up, G0.z).addScaledVector(d, -0.2 * S), P2 = V3(G0.x, top, G0.z).addScaledVector(d, 0.02 * S);
    const rise = 0.1, slam = 0.07, hold = 0.1, out = 0.14; let t = 0, hit = false, pitch = 0;
    // 链路图「拍下」：从身后高处到落点划一道弯的釉色弧，头先画到落点，尾巴随后收进去
    const swipe = new Tube(M.tube, { N: 24, M: 6, colFn: tubeCol(M.P) }); swipe.mesh.visible = false; group.add(swipe.mesh);
    const Q1 = P2.clone().addScaledVector(d, 0.14 * S * KK), Q0 = P1.clone().addScaledVector(d, -0.22 * S * KK), Qc = P1.clone().addScaledVector(d, 0.22 * S * KK); Qc.y += 0.12 * S * KK;
    const swPath = bez(Q0, Qc, Q1), swN = V3().crossVectors(d, Y_AXIS).normalize(); let swipeK = 1;
    spawn(dt => {
      t += dt;
      paw.visible = true;
      if (t < rise) { const k = easeOut(t / rise); paw.position.lerpVectors(P0, P1, k); paw.scale.setScalar(s0 * (0.4 + 0.6 * k)); pitch = -0.55 * k; }
      else if (t < rise + slam) { const k = easeIn((t - rise) / slam); paw.position.lerpVectors(P1, P2, k); pitch = -0.55 + 0.65 * k; }
      if (swipeK > 0 && t > rise * 0.4) {
        const head = easeIn(clamp01((t - rise * 0.4) / (rise * 0.6 + slam))), tail = easeIn(clamp01((t - rise - slam) / 0.16));
        swipe.mesh.visible = true;
        swipe.lay(swPath, tail, Math.max(tail + 1e-3, head), tt => 0.06 * S * KK * Math.pow(Math.sin(Math.PI * Math.min(0.999, tt * 0.85 + 0.15)), 0.6), swN);
        if (tail >= 1) { swipeK = 0; kill(swipe.mesh); }
      }
      if (t >= rise + slam) {
        if (!hit) { hit = true; impact(); }
        const k = (t - rise - slam - hold) / out;
        if (k > 0) { paw.scale.setScalar(Math.max(0.001, s0 * (1 - easeIn(k)))); paw.position.y = top + 0.08 * S * easeOut(k); }
        if (k >= 1) { kill(paw); if (swipeK > 0) kill(swipe.mesh); return false; }
      }
      paw.quaternion.setFromUnitVectors(Z_AXIS, d); paw.rotateX(pitch);
      return true;
    });
    function impact() {
      camAxes();
      glow(q => q.copy(G0).setY(G0.y + 0.55 * S).addScaledVector(d, -0.35 * S), WARM, { peak: knock ? 2.6 : 1.5, dist: 1.8, attack: 0.01, release: 0.25 });
      cracks(G0, { n: knock ? 10 : 7, len: knock ? 0.62 : 0.46, life: knock ? 0.75 : 0.6, w: knock ? 1.4 : 1.25 });   // 从接触点往外：裂纹 → 雪 → 贴地环
      groundRing(G0, X.snow, SNOWP, { R0: 0.2, R1: knock ? 1.0 : 0.7, life: 0.35 });
      if (knock) groundRing(G0, X.snow, SNOWP, { R0: 0.25, R1: 1.3, life: 0.45, delay: 0.07, h: 1.3 });
      puffs(G0, { n: knock ? 14 : 9, R: 0.28 * S, sp: knock ? 1.4 : 0.9 });
      shards(V3(G0.x, G0.y + 0.25 * S, G0.z), d, M, { n: knock ? 6 : 3, mat: [X.ice, X.ice], pat: 0, sp: [1.0, 2.2], up: [1.0, 2.0], size: [0.05, 0.08], floor: G0.y, spread: 1.6 });
      if (knock) {        // 震退那下更重：雪块往四周崩、地上犁三道雪痕
        shards(V3(G0.x, G0.y + 0.08 * S, G0.z), d, M, { n: 8, mat: [X.clump, X.clump], pat: 0, sp: [1.2, 2.4], up: [1.2, 2.2], size: [0.045, 0.08], floor: G0.y, spread: Math.PI });
        streaks(G0, d);
      }
      o.onHit && o.onHit('cishi', B);
    }
  }
  // 地上的裂纹：从 c 往外几道折线，暖白和豆青两色自发光，一节一节裂出去，停一下再变细没掉（像瓷器开片）
  function cracks(c, { n, len, life = 0.55, w = 1 }) {
    n = quietN(c, n);
    for (let i = 0; i < n; i++) {
      let a = i / n * TAU + rnd(-0.25, 0.25), x = 0, z = 0;
      const L = len * rnd(0.6, 1.1) * S, segs = 3, mat = i % 2 ? X.crackW : X.crackC;
      for (let s = 0; s < segs; s++) {
        const sl = L / segs * rnd(0.8, 1.2); a += rnd(-0.45, 0.45);
        const x2 = x + Math.cos(a) * sl, z2 = z + Math.sin(a) * sl;
        const m = add(BOXG, mat, V3(c.x + x, c.y + 0.006, c.z + z), 0.001); m.castShadow = false;
        m.rotation.y = -a;
        const w0 = (0.014 - s * 0.003) * S * w, x0 = c.x + x, z0 = c.z + z, ca = Math.cos(a), sa = Math.sin(a); let t = -s * 0.035;
        spawn(dt => {
          t += dt; if (t < 0) return true;
          const k = t / life, grow = easeOut(Math.min(1, t / 0.05)), ww = w0 * (k < 0.35 ? 1 : 1 - easeIn((k - 0.35) / 0.65));
          m.position.set(x0 + ca * sl * grow / 2, c.y + 0.006, z0 + sa * sl * grow / 2);
          m.scale.set(Math.max(0.001, sl * grow), 0.004 * S, Math.max(0.001, ww));
          if (k >= 1) { kill(m); return false; } return true;
        });
        x = x2; z = z2;
      }
    }
  }
  function streaks(c, d) {
    for (let i = -1; i <= 1; i++) {
      const off = V3(-d.z, 0, d.x).multiplyScalar(i * 0.13 * S), m = add(DISC, X.snow, c, 0.001); m.castShadow = false; m.receiveShadow = true;
      m.rotation.y = Math.atan2(d.x, d.z);
      let t = 0; const life = 0.6, L = rnd(0.3, 0.42) * S;
      spawn(dt => {
        t += dt; const k = t / life, l = L * easeOut(k / 0.25), w = 0.045 * S * (1 - easeIn((k - 0.5) / 0.5));
        m.position.copy(c).add(off).addScaledVector(d, l * 0.9); m.position.y = c.y + 0.006;
        m.scale.set(Math.max(0.001, w), 1, Math.max(0.001, l));
        if (k >= 1) { kill(m); return false; } return true;
      });
    }
  }

  // 将军罐「罐口」：同时打所有挡住的。罐口炸开一圈釉环，几团釉同时飞向每个被挡住的寒潮，脚下推开一圈
  function jiangjunguan(o) {
    const M = mats(o.glaze, 'jiangjunguan'), A = o.from.clone(), base = V3(A.x, floorAt(A.x, A.z), A.z);
    const tgts = [o.target, ...(o.targets || [])];
    o.onRelease && o.onRelease('jiangjunguan');
    // 链路图（用户 11-30 改：盖子不飞）：罐口一亮、一圈釉环震开 → 一道扇形釉浪贴地扫过被挡住的几只，扫到哪只哪只溅开，碎釉往扇形外缘飞
    glow(q => { q.copy(A).y += 0.12 * S; }, M.P.light, { peak: 1.8, dist: 1.6, attack: 0.015, release: 0.24 });
    ring(A.clone().setY(A.y + 0.04 * S), Y_AXIS.clone(), M, { r0: 0.08 * S, r1: 0.42 * S, thick: 0.03 * S, life: 0.18, push: 0.06 });
    groundRing(base, M.ware, QUAKE, { R0: 0.2, R1: 0.8, life: 0.4, h: 1.0 });
    puffs(base, { n: 6, R: 0.3 * S, sp: 0.8, size: 0.06 });
    const pts = tgts.map(tf => tf().clone());
    const a0 = Math.atan2(pts[0].z - base.z, pts[0].x - base.x);
    const angs = pts.map(B => { const a = Math.atan2(B.z - base.z, B.x - base.x); return a0 + Math.atan2(Math.sin(a - a0), Math.cos(a - a0)); });
    const pad = pts.length > 1 ? 0.36 : 0.5, lo = Math.min(...angs) - pad, hi = Math.max(...angs) + pad;
    const far = Math.max(...pts.map(B => Math.hypot(B.x - base.x, B.z - base.z)));
    let first = true;
    fanWave(base, M, { th0: lo, th1: hi, rIn: 0.24 * S, rOut: far + 0.38 * S, H: 0.42 * S, sweep: 0.24, at: angs, onPass: i => {
      const B = tgts[i]().clone(), out = flat(base, B), fl = floorAt(B.x, B.z), side = V3(-out.z, 0, out.x).multiplyScalar(Math.sign(hi - lo));
      camAxes();
      hitLight(B, out, M.P, { peak: 1.6, dist: 1.6, release: 0.22 });
      splash(B, out.clone().addScaledVector(side, 0.6).normalize(), M, { n: 7, floor: fl, up: [1.0, 2.0], sp: [0.7, 1.5] });
      shards(V3(B.x, B.y, B.z), out, M, { n: 3, pat: 0.7, sp: [1.2, 2.2], up: [0.9, 1.7], size: [0.05, 0.08], floor: fl, spread: 0.9 });
      splat(V3(B.x, fl, B.z), M, 0.14 * S);
      if (first) { first = false; o.onHit && o.onHit('jiangjunguan', B); }
    } });
  }
  // 扇形釉浪：以 c 为圆心、半径 rIn..rOut、角度从 th0 扫到 th1 的一片隆起的釉面（中间一道白浪尖、几道白纹，其余釉色），
  // 前沿最高、往后渐低；前沿扫过 at[i] 那个角度时调 onPass(i)。扫完后沿跟上、整片落下去
  function fanWave(c, M, { th0, th1, rIn, rOut, H, sweep, at = [], onPass }) {
    const NA = 40, NR = 9, V = (NA + 1) * (NR + 1), idx = [];
    for (let i = 0; i < NA; i++) for (let j = 0; j < NR; j++) { const a = i * (NR + 1) + j, b = a + NR + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(new Float32Array(V * 3), 3), ma = new THREE.BufferAttribute(new Float32Array(V), 1);
    pa.setUsage(THREE.DynamicDrawUsage); ma.setUsage(THREE.DynamicDrawUsage);
    g.setIndex(idx); g.setAttribute('position', pa); g.setAttribute('mark', ma);
    const m = new THREE.Mesh(g, M.wareDS); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.userData.ownGeo = true; group.add(m);
    const dir = Math.sign(th1 - th0) || 1, passed = new Set(), life = sweep + 0.34; let t = 0, dropT = 0;
    spawn(dt => {
      t += dt;
      const lead = th0 + (th1 - th0) * easeOut(Math.min(1, t / sweep));
      const tail = th0 + (th1 - th0) * easeIn(clamp01((t - 0.08) / (sweep + 0.18)));
      const amp = (t < 0.05 ? easeOut(t / 0.05) : 1) * (1 - easeIn(clamp01((t - sweep) / 0.34)));
      const p = pa.array, mk = ma.array;
      for (let i = 0; i <= NA; i++) {
        const s = i / NA, th = tail + (lead - tail) * s, env = Math.pow(Math.sin(Math.PI * Math.min(0.97, s * 0.92 + 0.05)), 0.5) * (0.35 + 0.65 * s);
        const cs = Math.cos(th), sn = Math.sin(th);
        for (let j = 0; j <= NR; j++) {
          const u = j / NR, r = rIn + (rOut - rIn) * u, hump = Math.pow(Math.sin(Math.PI * u), 0.8);
          const k = (i * (NR + 1) + j), y = H * amp * env * hump * (1 + 0.12 * Math.sin(u * 6 + t * 22 + th * 5));
          const lean = 0.1 * S * hump * env * dir;            // 浪尖往扫的方向卷过去一点
          p[k * 3] = c.x + cs * r - sn * lean; p[k * 3 + 1] = c.y + 0.01 * S + y; p[k * 3 + 2] = c.z + sn * r + cs * lean;
          mk[k] = Math.min(1, Math.max(clamp01(1 - Math.abs(u - 0.55) * 5) * 0.95, Math.sin(th * 18 - u * 5 + t * 8) > 0.6 ? 0.75 : 0));
        }
      }
      pa.needsUpdate = true; ma.needsUpdate = true; g.computeVertexNormals();
      if (t < sweep && (dropT -= dt) <= 0) {            // 前沿浪尖甩出釉滴
        dropT = 0.022; const th = lead - dir * 0.05, u = rnd(0.35, 0.75), r = rIn + (rOut - rIn) * u, cs = Math.cos(th), sn = Math.sin(th);
        const q = V3(c.x + cs * r, c.y + H * amp * 0.9, c.z + sn * r), v = V3(-sn * dir, 0, cs * dir).multiplyScalar(rnd(0.6, 1.3) * S).addScaledVector(V3(cs, 0, sn), rnd(0.2, 0.6) * S); v.y = rnd(0.8, 1.6) * S;
        drop(q, M, { r: rnd(0.012, 0.02) * S, v, floor: floorAt(q.x, q.z), life: 0.9 });
      }
      at.forEach((a, i) => { if (!passed.has(i) && (lead - a) * dir >= 0) { passed.add(i); onPass && onPass(i); } });
      if (t >= life) { kill(m); return false; } return true;
    });
  }
  // 封罐：盖子从上面落下封住罐口，罐口一亮；地上 3 格外立起一圈低矮的瓷墙，6 秒内一圈圈往外扫，完了墙沉下去、盖子飞走
  function fengguan(o) {
    const M = mats(o.glaze, 'jiangjunguan'), A = o.at.clone(), base = o.base ? o.base.clone() : V3(A.x, floorAt(A.x, A.z), A.z);
    const R = (o.radius || 3) * S, dur = o.dur || 6, id = 'feng' + o.key;
    if (statuses.has(id)) statuses.get(id).stop = true;
    const st = { t: 0, stop: false }; statuses.set(id, st);
    const lid = new THREE.Group(); group.add(lid);
    const dome = new THREE.Mesh(DOME, M.white); dome.scale.set(0.17, 0.11, 0.17); dome.castShadow = true;
    const rim = new THREE.Mesh(TORUS, X.gold); rim.scale.setScalar(0.17); rim.castShadow = true;
    const knob = new THREE.Mesh(SPHERE, M.drop); knob.scale.setScalar(0.04); knob.position.y = 0.12; knob.castShadow = true;
    lid.add(dome, rim, knob); lid.scale.setScalar(S * 1.2); lid.position.set(A.x, A.y + 1.1 * S, A.z);
    blob(lid, 0.2 * S, { floor: base.y, ref: lid.scale.x });
    const wall = new LatheRing(M.ware, WALL, { seg: 160 }); group.add(wall.mesh);
    let landed = false, lastSweep = -1;
    spawn(dt => {
      st.t += dt; const t = st.t;
      const endAt = st.stop ? Math.min(dur, t) : dur;
      // 盖子
      const fall = 0.22;
      if (t < fall) { const k = easeIn(t / fall); lid.position.set(A.x, A.y + 1.1 * S * (1 - k), A.z); lid.rotation.y = (1 - k) * 3; }
      else {
        if (!landed) {
          landed = true;
          glow(q => q.copy(A).setY(A.y + 0.2 * S), M.P.light, { peak: 2.4, dist: 1.8, attack: 0.01, release: 0.4 });
          ring(A.clone(), Y_AXIS.clone(), M, { r0: 0.12 * S, r1: 0.5 * S, thick: 0.03 * S, life: 0.22, push: 0.02 });
          puffs(base, { n: 10, R: 0.3 * S, sp: 1.0, size: 0.08 });
        }
        const bob = Math.max(0, 1 - (t - fall) / 0.15) * Math.sin((t - fall) * 40) * 0.02 * S;
        lid.position.set(A.x, A.y + bob, A.z);
        if (t > endAt - 0.3) { const k = clamp01((t - (endAt - 0.3)) / 0.3); lid.position.y = A.y + 0.6 * S * easeIn(k); lid.scale.setScalar(Math.max(0.001, S * 1.2 * (1 - k))); }
      }
      // 墙
      const rise = easeOut(t / 0.3) * (1 - easeIn((t - (endAt - 0.4)) / 0.4));
      wall.set(base, R, Math.max(0.02, rise * (1 + 0.08 * Math.sin(t * 5))), S * 1.2);
      // 每 1.2 秒一圈往外扫
      const n = Math.floor(t / 1.2);
      if (n !== lastSweep && t < endAt - 0.6) { lastSweep = n; groundRing(base, waterMat(M), RIPPLE, { R0: 0.3, R1: R / S, life: 0.9, h: 0.8 }); }
      if (t >= endAt) { kill(lid); kill(wall.mesh); if (statuses.get(id) === st) statuses.delete(id); return false; }
      return true;
    });
  }

  // 净瓶「一瓶」（照旧奶一件）：一串玉色釉滴加两片柳叶抛到被奶的瓷器上，一道玉色螺旋绕着它往上升，叶子飘下来
  function heal(o) {
    const M = baseMats('yingqing'), A = o.from.clone(), T = o.quick ? 0.6 : 1;
    const cd = 0.12 * T;
    gather(A, M, { n: 4, dur: cd, r0: 0.25, spiral: -1.6, size: 0.02 });
    glow(q => { q.copy(A).y += 0.05; }, HEAL_LIGHT, { peak: 0.9, dist: 1.3, attack: cd, release: 0.1, ramp: true });
    later(cd, () => {
      o.onRelease && o.onRelease('jingping');
      (o.to || []).forEach((tg, i) => {
        const B = tg.at().clone(), C = A.clone().lerp(B, 0.5); C.y = Math.max(A.y, B.y) + 0.7 * S;
        const path = bez(A, C, B);
        stream(path, M, { travel: 0.32, life: 0.62 });                                // 链路图「出手 / 飞行」：一道连着的玉色慢弧
        for (let j = 0; j < 9; j++) later(j * 0.028, () => dew(M, path, 0.32, j === 0 ? () => { bloom(tg, M); o.onHit && o.onHit(i, B); } : null));
        for (let j = 0; j < 2; j++) later(0.02 + j * 0.07, () => leafFly(path, 0.42));
      });
    });
  }
  function stream(path, M, { travel, life }) {
    const tb = new Tube(waterMat(M), { N: 28, M: 6 }); group.add(tb.mesh); let t = 0;
    spawn(dt => {
      t += dt; const head = easeOut(Math.min(1, t / travel)), tail = easeIn(clamp01((t - travel * 0.5) / (life - travel * 0.5)));
      tb.lay(path, tail, Math.max(tail + 1e-3, head), tt => 0.02 * S * Math.pow(Math.sin(Math.PI * Math.min(0.999, tt * 0.9 + 0.1)), 0.5), Y_AXIS);
      if (t >= life) { kill(tb.mesh); return false; } return true;
    });
  }
  function dew(M, path, travel, onArrive) {
    const m = add(SPHERE, M.drop, path(0, V3()), 0.032 * S); blob(m, 0.04 * S, { dark: 0.6 });
    let t = 0;
    spawn(dt => { t += dt; const k = Math.min(1, t / travel); path(k, m.position); if (k >= 1) { kill(m); onArrive && onArrive(); return false; } return true; });
  }
  function leafFly(path, travel) {
    const m = add(SPHERE, X.leaf, path(0, V3()), 1); m.scale.set(0.065 * S, 0.009 * S, 0.026 * S);
    const ax = V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); let t = 0;
    spawn(dt => { t += dt; const k = Math.min(1, t / travel); path(k, m.position); m.position.y += Math.sin(t * 20) * 0.03 * S; m.rotateOnAxis(ax, dt * 14); if (k >= 1) { kill(m); return false; } return true; });
  }
  function bloom(tg, M) {
    const top = tg.at(), foot = tg.foot ? tg.foot() : top.clone().setY(top.y - 0.45 * S);
    glow(q => q.copy(top).add(V3(0, 0.2 * S, 0.35 * S)), HEAL_LIGHT, { peak: 1.8, dist: 1.6, attack: 0.03, release: 0.5 });
    const tb = new Tube(M.tube, { N: 48, M: 6, colFn: tubeCol(M.P) }); group.add(tb.mesh);
    let t = 0; const life = 0.6, H = (top.y - foot.y) + 0.35 * S;
    spawn(dt => {
      t += dt; const k = t / life, head = easeOut(k / 0.6), tail = easeIn((k - 0.25) / 0.75);
      tb.lay((s, o) => { const a = s * TAU * 2 + t * 4, r = 0.34 * S * (1 - 0.35 * s); return o.set(foot.x + Math.cos(a) * r, foot.y + 0.05 * S + s * H, foot.z + Math.sin(a) * r); },
        tail, Math.max(tail + 1e-3, head), tt => 0.028 * S * Math.sin(Math.PI * tt), Y_AXIS);
      if (k >= 1) { kill(tb.mesh); return false; } return true;
    });
    groundRing(foot, waterMat(M), RIPPLE, { R0: 0.15, R1: 0.6, life: 0.5 });
    puddle(foot, X.celadon, { R: 0.42, life: 1.1 });                                  // 链路图「命中」：脚下现出豆青釉盘
    for (let i = 0; i < 5; i++) later(0.05 + i * 0.09, () => {                        // 几颗大釉泡慢慢升起来、到顶一缩没了
      const a = rnd(0, TAU), r0 = rnd(0.12, 0.3) * S, b = add(SPHERE, X.bubble, V3(foot.x + Math.cos(a) * r0, foot.y + rnd(0.15, 0.45) * S, foot.z + Math.sin(a) * r0), 0.001);
      b.castShadow = false; b.renderOrder = 2;
      const sz = rnd(0.035, 0.06) * S, life = rnd(1.0, 1.4), y0 = b.position.y; let t = 0;
      spawn(dt => {
        t += dt; const k = t / life;
        b.position.y = y0 + 0.4 * S * k; b.position.x += Math.sin(t * 5 + a) * 0.04 * S * dt;
        b.scale.setScalar(Math.max(0.001, sz * (k < 0.15 ? easeOut(k / 0.15) : 1) * (k > 0.85 ? 1 - easeIn((k - 0.85) / 0.15) : 1)));
        if (k >= 1) { kill(b); return false; } return true;
      });
    });
    for (let i = 0; i < 4; i++) {
      const m = add(SPHERE, X.leaf, V3(foot.x + rnd(-0.2, 0.2) * S, top.y + 0.4 * S, foot.z + rnd(-0.2, 0.2) * S), 1); m.scale.set(0.045 * S, 0.007 * S, 0.018 * S);
      blob(m, 0.03 * S, { floor: foot.y, dark: 0.6 });
      body(m, { v: V3(rnd(-0.4, 0.4), rnd(0.2, 0.6), rnd(-0.4, 0.4)).multiplyScalar(S), w: V3(rnd(-1, 1), 1, rnd(-1, 1)).normalize().multiplyScalar(6), g: 1.6, drag: 2.5, floor: foot.y, rest: 0.004, bounce: 0, life: 1.1, shrinkAt: 0.75 });
    }
  }

  // ---------------------------------------------------------------- 技能
  // 满弦（天球瓶）：瓶身绕起三道釉环；之后每出手一次，最上面那道收进瓶口（attack 传了 key 才会收）；6 秒没用完自己散掉
  const charges = new Map();
  function manxian(o) {
    const M = mats(o.glaze), A = o.at.clone(), base = o.base ? o.base.clone() : A.clone().setY(A.y - 0.8 * S), key = o.key != null ? o.key : 'manxian';
    if (charges.has(key)) charges.get(key).rings.forEach(r => { r.alive = false; kill(r.tb.mesh); });
    glow(q => q.copy(A).setY(A.y - 0.25 * S).add(V3(0, 0, 0.3 * S)), M.P.light, { peak: 2.6, dist: 1.8, attack: 0.05, release: 0.6 });
    ring(V3(A.x, (A.y + base.y) / 2, A.z), Y_AXIS.clone(), M, { r0: 0.2 * S, r1: 0.6 * S, thick: 0.03 * S, life: 0.3, push: 0.1 });
    const st = { left: 3, t: 0, rings: [] };
    const h = A.y - base.y;
    for (let i = 0; i < 3; i++) { const tb = new Tube(M.tube, { N: 40, M: 6, colFn: tubeCol(M.P) }); group.add(tb.mesh); st.rings.push({ tb, y: base.y + h * (0.32 + i * 0.2), ph: i * 2.1, alive: true, k: -i * 0.08 }); }
    const u = V3(), w = V3(), n = V3();
    spawn(dt => {
      st.t += dt;
      st.rings.forEach((r, i) => {
        if (!r.alive) return;
        r.k = Math.min(1, r.k + dt / 0.25); if (r.k <= 0) return;
        const R = (0.36 - 0.035 * i) * S;
        n.set(Math.sin(st.t * 0.8 + r.ph) * 0.3, 1, Math.cos(st.t * 1.1 + r.ph) * 0.25).normalize();
        u.crossVectors(n, X_AXIS).normalize(); w.crossVectors(n, u);
        const c = V3(A.x, r.y, A.z), sp = st.t * (3 + i);
        r.tb.lay((s, o) => o.copy(c).addScaledVector(u, Math.cos(s * TAU + sp) * R).addScaledVector(w, Math.sin(s * TAU + sp) * R), 0, Math.max(1e-3, easeOut(r.k)), () => 0.02 * S, n);
      });
      if (st.t > 6 || st.rings.every(r => !r.alive)) { st.rings.forEach(r => { if (r.alive) kill(r.tb.mesh); }); if (charges.get(key) === st) charges.delete(key); return false; }
      return true;
    });
    charges.set(key, st);
  }
  function useCharge(key, mouth) {
    const st = charges.get(key); if (!st || st.left <= 0) return;
    st.left--;
    const r = [...st.rings].reverse().find(x => x.alive); if (!r) return;
    r.alive = false;
    const tb = r.tb, y0 = r.y; let t = 0;
    spawn(dt => {
      t += dt; const k = Math.min(1, t / 0.14), R = 0.33 * S * (1 - k) + 0.03 * S * k, y = y0 + (mouth.y - y0) * easeIn(k);
      tb.lay((s, o) => o.set(mouth.x + Math.cos(s * TAU + t * 20) * R, y, mouth.z + Math.sin(s * TAU + t * 20) * R), 0, 1, () => 0.02 * S * (1 - 0.5 * k), Y_AXIS);
      if (k >= 1) { kill(tb.mesh); return false; } return true;
    });
  }
  // 釉火（术师）：开的那一下瓶口火一窜、火星四溅；开着的 dur 秒里瓶口一圈火苗一直烧着
  function youhuo(o) {
    const A = o.at.clone(), dur = o.dur || 15, id = 'fire' + o.key;
    if (statuses.has(id)) statuses.get(id).stop = true;
    const st = { stop: false }; statuses.set(id, st);
    glow(q => { q.copy(A).y += 0.15 * S; }, FIRE.light, { peak: 2.6, dist: 1.8, attack: 0.02, release: 0.5 });
    embers(A, { n: 14, sp: 1.4, up: 2.0, life: 0.7 });
    for (let i = 0; i < 4; i++) { const ox = rnd(-0.05, 0.05), oz = rnd(-0.05, 0.05); flame(q => q.set(A.x + ox * S, A.y, A.z + oz * S), { h: 0.5, r: 0.05, life: 0.5, seed: i * 4 }); }
    fireCrown(A, 6, dur, 0.075, st);
    later(dur, () => { if (statuses.get(id) === st) statuses.delete(id); });
  }
  function skill(id, o) {
    if (id === 'manxian') return manxian(o);
    if (id === 'fengguan') return fengguan(o);
    if (id === 'youhuo') return youhuo(o);
  }
  // 技能提前结束（瓷器收回 / 碎了）：封罐、釉火马上收掉
  function endSkill(key) {
    for (const p of ['feng', 'fire']) { const st = statuses.get(p + key); if (st) st.stop = true; }
    const c = charges.get(key); if (c) c.rings.forEach(r => { if (r.alive) { r.alive = false; kill(r.tb.mesh); } });
  }

  // ---------------------------------------------------------------- 冰甲
  // 霜铃罩冰甲：一圈冰往外扩到半径 r，冰刺沿着那一圈从地里长出来；罩上的寒潮脚边各冒几根冰刺、冰壳一闪成形
  function iceSpike(p, { h, r, life, lean = null }) {
    const m = add(SPIKE, X.ice, p, 1); m.scale.set(r, 0.001, r);
    if (lean) m.quaternion.setFromUnitVectors(Y_AXIS, V3(lean.x * 0.6, 1, lean.z * 0.6).normalize());
    m.rotateY(rnd(0, TAU));
    let t = 0;
    spawn(dt => {
      t += dt; const k = t / life, s = k < 0.2 ? easeBack(k / 0.2) : 1 - easeIn((k - 0.6) / 0.4);
      m.scale.set(r * Math.max(0.05, s), h * Math.max(0.001, s), r * Math.max(0.05, s));
      if (k >= 1) { kill(m); return false; } return true;
    });
  }
  function aura(o) {
    const c = o.at.clone(), R = (o.r || 1.5) * S;
    glow(q => q.copy(c).setY(c.y + 0.5 * S), ICE_LIGHT, { peak: 2.0, dist: 2.4, attack: 0.03, release: 0.5 });
    groundRing(c, X.ice, ICE_RING, { R0: 0.15, R1: R / S, life: 0.7, h: 1.4 });
    for (let i = 0; i < 18; i++) {
      const a = i / 18 * TAU + rnd(-0.1, 0.1), rr = R * rnd(0.5, 1.0);
      later(0.42 * Math.pow(rr / R, 1.3), () => iceSpike(V3(c.x + Math.cos(a) * rr, c.y, c.z + Math.sin(a) * rr), { h: rnd(0.12, 0.26) * S, r: rnd(0.03, 0.05) * S, life: 0.6, lean: V3(Math.cos(a), 0, Math.sin(a)) }));
    }
    for (const gf of (o.got || [])) later(0.22, () => {
      const p = gf();
      glow(q => q.copy(p).setY(p.y + 0.3 * S), ICE_LIGHT, { peak: 1.0, dist: 1.2, attack: 0.02, release: 0.3 });
      for (let j = 0; j < 5; j++) { const a = j / 5 * TAU; iceSpike(V3(p.x + Math.cos(a) * 0.24 * S, p.y, p.z + Math.sin(a) * 0.24 * S), { h: 0.2 * S, r: 0.035 * S, life: 0.5, lean: V3(-Math.cos(a), 0, -Math.sin(a)) }); }
      const sh = makeIceShell(0.3 * S, 0); sh.position.copy(p).setY(p.y + 0.2 * S); group.add(sh);
      let t = 0;
      spawn(dt => {
        t += dt; const k = t / 0.35; sh.scale.setScalar(Math.max(0.001, easeBack(k * 1.4) * (1 - easeIn((k - 0.7) / 0.3) * 0.1)));
        sh.userData.setStrength(1 - easeIn((k - 0.5) / 0.5));
        if (k >= 1) { group.remove(sh); sh.userData.dispose(); return false; } return true;
      });
    });
  }
  // 破冰：冰壳碎成冰片四散，脚下一圈雪尘
  function shieldBreak(o) {
    const p = (typeof o.at === 'function' ? o.at() : o.at).clone(), r = (o.r || 0.3) * S, fl = floorAt(p.x, p.z);
    glow(q => q.copy(p).setY(p.y + 0.2 * S), ICE_LIGHT, { peak: 2.2, dist: 1.8, attack: 0.01, release: 0.3 });
    const n = o.n || 12;
    shards(p, V3(1, 0, 0), {}, { n, mat: [X.ice, X.ice], pat: 0, out: i => { const a = i / n * TAU; return V3(Math.cos(a), 0.15, Math.sin(a)).normalize(); },
      sp: [1.2, 2.4], up: [1.2, 2.4], size: [0.06, 0.1], floor: fl, life: [0.8, 1.1] });
    puffs(V3(p.x, fl, p.z), { n: o.puffs || 8, R: r, sp: 0.8, size: 0.07 });
  }
  // 碎冰团裂开：整团炸成冰片，脚下一圈冰往外推；每只裂出来的小碎冰，先是一块冰从团心抛到它身上，落地时脚下一亮、冒三根往外斜的小冰刺。
  // 11-30 总控：裂开那一刻多件瓷器的打击特效、伤害数字叠成一团，三只碎冰被盖住。所以这里自己的碎片减量，
  // 并在团心 0.9 格里开 0.7 秒「让位区」（quiet）：别的命中碎片、水花、火星只出 3 成
  function split(o) {
    const p = (typeof o.at === 'function' ? o.at() : o.at).clone(), r = (o.r || 0.4) * S, fl = floorAt(p.x, p.z);
    shieldBreak({ at: p.clone().setY(p.y + 0.1 * S), r, n: 7, puffs: 4 });
    quiet(p, 0.9, 0.7);
    groundRing(V3(p.x, fl, p.z), X.ice, ICE_RING, { R0: 0.1, R1: 0.75, life: 0.45, h: 1.1 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + rnd(-0.2, 0.2); iceSpike(V3(p.x + Math.cos(a) * 0.3 * S, fl, p.z + Math.sin(a) * 0.3 * S), { h: rnd(0.14, 0.22) * S, r: 0.04 * S, life: 0.5, lean: V3(Math.cos(a), 0, Math.sin(a)) }); }
    (o.kids || []).forEach((kf, i) => later(0.03 + i * 0.05, () => {
      const B0 = kf().clone(), A = p.clone().setY(fl + 0.35 * S), C = A.clone().lerp(B0, 0.5); C.y = Math.max(A.y, B0.y) + 0.5 * S;
      const path = bez(A, C, B0), m = add(ICO, X.ice, path(0, V3()), 0.09 * S); blob(m, 0.08 * S);
      const ax = V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), off = V3(); let t = 0;
      spawn(dt => {
        t += dt; const k = Math.min(1, t / 0.3), B = kf();
        path(k, m.position); m.position.addScaledVector(off.subVectors(B, B0).setY(0), k);   // 小碎冰在走，冰块跟着它落
        m.rotateOnAxis(ax, dt * 10);
        if (k >= 1) {
          kill(m); const fb = floorAt(B.x, B.z), foot = V3(B.x, fb, B.z);
          // 不加落点冰环：三只碎冰只隔 0.3 格，环一圈圈套在它们身上反而挡住（11-30 试过）
          glow(q => q.copy(foot).setY(fb + 0.25 * S), ICE_LIGHT, { peak: 0.9, dist: 0.9, attack: 0.01, release: 0.25 });
          for (let j = 0; j < 3; j++) { const a = j / 3 * TAU + rnd(-0.3, 0.3); iceSpike(V3(B.x + Math.cos(a) * 0.13 * S, fb, B.z + Math.sin(a) * 0.13 * S), { h: 0.13 * S, r: 0.028 * S, life: 0.45, lean: V3(Math.cos(a), 0, Math.sin(a)) }); }
          return false;
        }
        return true;
      });
    }));
  }

  // ---------------------------------------------------------------- 对外
  const PLAY = { hulu, yuhuchun, meiping, xianglu, cishi, jiangjunguan };
  return {
    // play(器型, opts)：天球瓶以外的普攻。opts 见 docs/重做/特效/器型普攻/说明.md
    play(kind, o) { const f = PLAY[kind]; if (f) f(o); },
    heal, skill, endSkill, aura, shieldBreak, split, useCharge,
    reset() { statuses.clear(); charges.clear(); },
    warmList: () => [new THREE.Mesh(SPHERE, X.ember), new THREE.Mesh(SPHERE, X.snow), new THREE.Mesh(SPIKE, X.ice), new THREE.Mesh(SPHERE, X.leaf), new THREE.Mesh(TORUS, X.gold)]
  };
}
