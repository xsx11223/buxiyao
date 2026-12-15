// 瓷器普攻特效（第二版：天球瓶三段普攻）。three.js r160，ES module。
// 学的是英雄联盟「青花瓷千珏」普攻的节奏：出手前先聚气 → 一道带柔光的长箭、箭头一点亮 →
// 命中时一团柔光 + 一圈月牙弧 + 往前飞的碎片，再慢慢散掉。只学做法，造型和纹样是我们自己的。
// 我们的地面是白雪，发光叠在白底上看不见，所以每样东西都拆成两层：
//   底下一层「水墨晕」：淡淡的钴蓝，边上深一圈（顶替发光的柔光）；
//   上面一层「釉」：白芯、钴蓝身、深蓝描边（清楚的形状）。
// 形状全部在 shader 里现算（星芒、月牙、花瓣、卷草、瓷莲），不用贴图，放大缩小都清楚。
// 用法：const fx = createPorcelainFx(scene, camera, { scale: 1 });
//       fx.attack(段 1|2|3, { from: 瓶口 Vector3, target: () => 打在身上的点, ground: () => 脚下, glaze: 'qinghua', onHit(段, 点), onRelease(段) });
//       每帧 fx.update(dt)
import * as THREE from 'three';

// 釉色。直接写 sRGB（shader 不过色调映射，写什么颜色就显示什么颜色）
export const FX_PAL = {
  qinghua: { core: '#ffffff', mid: '#3d78e2', deep: '#123583', paper: '#f8f6f0', gold: '#d6ae58' },
  tonghong: { core: '#fff5ee', mid: '#de4430', deep: '#73101a', paper: '#fbf4ef', gold: '#d6ae58' },
  tonglv: { core: '#f3fff6', mid: '#2cab66', deep: '#0d532f', paper: '#f3f8f2', gold: '#d6ae58' },
  yingqing: { core: '#ffffff', mid: '#6fc4b3', deep: '#226f6a', paper: '#f4fbf9', gold: '#c9b77e' }
};
const v3c = hex => { const n = parseInt(hex.slice(1), 16); return new THREE.Vector3((n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
const palU = g => { const P = FX_PAL[g] || FX_PAL.qinghua; return { uCore: { value: v3c(P.core) }, uMid: { value: v3c(P.mid) }, uDeep: { value: v3c(P.deep) }, uPaper: { value: v3c(P.paper) }, uGold: { value: v3c(P.gold) } }; };

// ---------------------------------------------------------------- shader 公共部分
const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const COMMON = `
precision highp float;
varying vec2 vUv;
uniform vec3 uCore, uMid, uDeep, uPaper, uGold;
const float PI = 3.14159265, TAU = 6.2831853;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
// d < 0 在里面；按屏幕像素做一像素的抗锯齿
float fill(float d){ float w = max(fwidth(d), 1e-4); return clamp(0.5 - d / w, 0.0, 1.0); }
float line(float d, float hw){ return fill(abs(d) - hw); }
// 叠一层（直通透明度）
void over(inout vec3 c, inout float a, vec3 c2, float a2){ float na = a2 + a * (1.0 - a2); c = (c2 * a2 + c * a * (1.0 - a2)) / max(na, 1e-4); a = na; }
mat2 rot(float t){ float s = sin(t), k = cos(t); return mat2(k, -s, s, k); }
// 星芒：pts 个尖，body 中心团半径，tip 尖长，sub 夹在中间的小尖（占 tip 的比例）
float starD(vec2 p, float pts, float body, float tip, float sub){
  float r = length(p), ang = atan(p.y, p.x);
  float m = pow(abs(cos(ang * pts * 0.5)), 26.0);
  float s = pow(abs(sin(ang * pts * 0.5)), 46.0);
  float R = body + max(tip - body, 0.0) * m + max(tip * sub - body, 0.0) * s;
  return r - R;
}
`;
function mat(frag, uniforms, vs = VS) {
  return new THREE.ShaderMaterial({
    vertexShader: vs, fragmentShader: COMMON + frag, uniforms,
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.NormalBlending, side: THREE.DoubleSide
  });
}

// 出手：瓶口一颗旋转的星 + 一圈小花瓣（三段多一圈卷草，往里收）
const GLINT = `
uniform float uT, uPet, uSpin, uA, uRing;
void main(){
  vec2 p = vUv * 2.0 - 1.0; float r = length(p);
  vec3 c = vec3(0); float a = 0.0;
  float grow = smoothstep(0.0, 0.3, uT), fade = 1.0 - smoothstep(0.65, 1.0, uT);
  vec2 q = rot(uSpin) * p;
  // 底：一小团水墨晕
  over(c, a, uMid, exp(-r * r * 9.0) * 0.28 * grow);
  // 小花瓣一圈（往外开）
  if (uPet > 0.5) {
    float ang = atan(q.y, q.x); float sec = TAU / uPet; float la = mod(ang + sec * 0.5, sec) - sec * 0.5;
    vec2 lp = vec2(cos(la), sin(la)) * r - vec2(0.5 * grow + 0.12 * uT, 0.0);
    float d = length(lp * vec2(1.0, 2.6)) - 0.15 * grow * (1.0 - 0.5 * uT);
    over(c, a, uDeep, fill(d));
    over(c, a, mix(uPaper, uMid, 0.25), fill(d + 0.03));
  }
  // 卷草圈：从外往瓶口收
  if (uRing > 0.0) {
    float ang = atan(p.y, p.x);
    float R = mix(0.95, 0.42, uRing);
    float w = R + sin(ang * 9.0 + uSpin * 2.0) * 0.05;
    float ring = line(r - w, 0.02) * (1.0 - smoothstep(0.75, 1.0, uRing));
    over(c, a, uDeep, ring);
    over(c, a, uGold, line(r - R - 0.08, 0.009) * (1.0 - smoothstep(0.6, 0.9, uRing)));
  }
  // 星
  float tip = 0.95 * grow;
  float d = starD(q, 4.0, 0.12 * grow, tip, 0.45);
  over(c, a, uDeep, fill(d - 0.025));
  over(c, a, uMid, fill(d));
  over(c, a, uCore, fill(starD(q, 4.0, 0.08 * grow, tip * 0.7, 0.4)));
  gl_FragColor = vec4(c, a * fade * uA);
}`;

// 釉针（带状网格，CPU 每帧铺顶点）：aT 0 尾 → 1 头，aS 横向 -1..1。uMode 0 主针，1 螺旋细股，2 底下的水墨晕
const NEEDLE_VS = `
attribute float aT; attribute float aS;
varying vec2 vUv; varying float vT; varying float vS;
void main(){ vUv = vec2(aT, aS); vT = aT; vS = aS; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const NEEDLE = `
varying float vT; varying float vS;
uniform float uA, uSeed, uDry, uLen, uMode;
void main(){
  float y = abs(vS);
  float n = noise(vec2(vT * uLen * 12.0 + uSeed, vS * 3.0 + uSeed));
  // 尾巴：飞白，像毛笔拖出去；打中以后从尾往头散
  float dry = smoothstep(0.0, 0.5, vT * 1.1 + (n - 0.5) * 0.55 - uDry);
  if (uMode > 1.5) {
    // 水墨晕：中间浓、两边淡，边上有颗粒
    float g = exp(-y * y * 3.2);
    float gran = 0.65 + 0.35 * noise(vec2(vT * uLen * 30.0 - uSeed, vS * 6.0));
    float a = g * (0.12 + 0.26 * smoothstep(0.0, 1.0, vT)) * gran * dry * smoothstep(0.0, 0.25, vT);
    gl_FragColor = vec4(mix(uMid, uDeep, 0.25), a * uA);
    return;
  }
  float edge = 1.0 - smoothstep(0.84, 1.0, y);
  float rim = smoothstep(0.56, 0.8, y);
  // 头部白芯宽、尾部白芯窄，尾巴整体偏钴蓝
  float coreW = mix(0.08, 0.5, smoothstep(0.2, 0.95, vT));
  float core = 1.0 - smoothstep(coreW * 0.5, coreW, y);
  vec3 col = mix(uMid, uCore, core);
  if (uMode > 0.5) col = mix(uCore, uMid, smoothstep(0.0, 0.55, y));
  col = mix(col, uDeep, rim);
  // 身上一道道细纹（青花描线的感觉），只在中段
  float stripe = line(fract(vT * uLen * 5.0 - uSeed) - 0.5, 0.06) * smoothstep(0.15, 0.4, y) * (1.0 - rim) * step(vT, 0.85);
  col = mix(col, uMid, stripe * 0.5);
  float tip = smoothstep(0.88, 1.0, vT) * (1.0 - smoothstep(0.0, 0.55, y));
  col = mix(col, uCore, tip);
  float a = edge * dry * uA * mix(0.55, 1.0, smoothstep(0.0, 0.45, vT));
  if (a < 0.01) discard;
  gl_FragColor = vec4(col, a);
}`;

// 命中星芒：尖越拉越长、中心团越缩越小
const FLASH = `
uniform float uT, uA, uPts;
void main(){
  vec2 p = vUv * 2.0 - 1.0;
  float k = uT;
  float grow = 1.0 - pow(1.0 - clamp(k * 3.5, 0.0, 1.0), 2.0);
  float body = mix(0.26, 0.05, smoothstep(0.15, 1.0, k)) * grow;
  float tip = mix(0.6, 1.0, smoothstep(0.0, 0.5, k)) * grow;
  float d = starD(p, uPts, body, tip, 0.5);
  vec3 c = vec3(0); float a = 0.0;
  over(c, a, uDeep, fill(d - 0.03));
  over(c, a, uMid, fill(d));
  over(c, a, uCore, fill(starD(p, uPts, body * 0.7, tip * 0.72, 0.4)));
  gl_FragColor = vec4(c, a * (1.0 - smoothstep(0.55, 1.0, k)) * uA);
}`;

// 水墨晕：一团不规则的淡钴蓝，边上深一圈、带颗粒；往外化开，中间先空
const WASH = `
uniform float uR, uHole, uSeed, uA;
void main(){
  vec2 p = vUv * 2.0 - 1.0; float r = length(p);
  vec2 dir = p / max(r, 1e-4);
  float n = noise(dir * 2.0 + uSeed) * 0.6 + noise(dir * 5.0 + uSeed * 1.7) * 0.4;
  float R = uR * (0.7 + 0.4 * n);
  float d = r - R;
  float body = 1.0 - smoothstep(-0.03, 0.03, d);
  float rim = exp(-pow(d / 0.06, 2.0));
  float gran = 0.7 + 0.3 * noise(p * 15.0 + uSeed);
  float a = body * (0.13 + 0.22 * rim) * gran;
  a *= smoothstep(uHole - 0.15, uHole, r);
  gl_FragColor = vec4(mix(uMid, uDeep, rim * 0.5), a * uA);
}`;

// 光线：从中心往外射的细线，外端尖
const RAYS = `
uniform float uT, uN, uSeed, uA;
void main(){
  vec2 p = vUv * 2.0 - 1.0; float r = length(p); float ang = atan(p.y, p.x);
  float ext = 1.0 - pow(1.0 - clamp(uT * 2.4, 0.0, 1.0), 3.0);
  float s = (ang + PI) / TAU * uN; float id = floor(s); float f = fract(s) - 0.5;
  float h = hash(vec2(id, uSeed));
  float L = mix(0.45, 1.0, h) * ext;
  float r0 = L * smoothstep(0.3, 1.0, uT) + 0.12;
  float dl = abs(f + (h - 0.5) * 0.3) / uN * TAU * r;
  float w = 0.028 * (1.0 - r / max(L, 1e-3)) * (0.6 + 0.7 * h);
  float on = step(r, L) * step(r0, r);
  vec3 c = vec3(0); float a = 0.0;
  over(c, a, uDeep, fill(dl - w - 0.01) * on);
  over(c, a, uCore, fill(dl - w * 0.45) * on);
  gl_FragColor = vec4(c, a * uA);
}`;

// 月牙：一道两头尖的弧形笔触，像毛笔勾出来的花瓣边。uHead / uTail 控制笔画画到哪、收到哪
const CRESC = `
uniform float uA, uSpan, uW, uHead, uTail;
void main(){
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p); float ang = atan(p.y, p.x);
  float u = ang / uSpan + 0.5;
  float seg = clamp((u - uTail) / max(uHead - uTail, 1e-3), 0.0, 1.0);
  float inA = step(uTail, u) * step(u, uHead);
  float prof = pow(sin(seg * PI), 0.65) * mix(0.6, 1.0, seg);   // 头粗尾细
  float hw = uW * prof;
  float d = abs(r - 0.72) - hw;
  vec3 c = vec3(0); float a = 0.0;
  over(c, a, uDeep, fill(d) * inA);
  over(c, a, uMid, fill(d + 0.014) * inA);
  over(c, a, uCore, fill(abs(r - 0.72 - hw * 0.3) - hw * 0.32) * inA);
  gl_FragColor = vec4(c, a * uA);
}`;

// 碎片：0 瓷瓣（根部钴蓝、尖端白，翻到背面偏蓝），1 釉屑（菱形），2 钴蓝水点，3 小亮星
const SHARD = `
uniform float uKind, uA, uBack;
void main(){
  vec2 p = vUv * 2.0 - 1.0;
  vec3 c = vec3(0); float a = 0.0;
  if (uKind < 0.5) {
    float x = clamp((p.x + 0.95) / 1.9, 0.0, 1.0);
    float w = 0.46 * pow(sin(x * PI * 0.94 + 0.06), 0.75) * (0.55 + 0.45 * x);
    float d = max(abs(p.y + 0.06 * sin(x * PI)) - w, abs(p.x) - 0.95);
    vec3 body = mix(uMid, uPaper, smoothstep(-0.85, 0.45, p.x));
    body = mix(body, mix(uMid, uDeep, 0.2), uBack * 0.75);
    over(c, a, uDeep, fill(d));
    over(c, a, body, fill(d + 0.08));
    float vein = abs(p.y + 0.06 * sin(x * PI) - 0.04 * sin(x * 7.0)) - 0.035 * (1.0 - x);
    over(c, a, uMid, fill(vein) * step(-0.8, p.x) * step(p.x, 0.5) * (1.0 - uBack));
  } else if (uKind < 1.5) {
    float d = (abs(p.x) / 0.95 + abs(p.y) / 0.42) - 1.0;
    over(c, a, uDeep, fill(d * 0.4));
    over(c, a, mix(uPaper, uMid, uBack), fill(d * 0.4 + 0.06));
  } else if (uKind < 2.5) {
    float d = length(vec2(p.x * 0.55, p.y * 1.5)) - 0.5;
    over(c, a, uDeep, fill(d));
    over(c, a, uMid, fill(d + 0.07));
    over(c, a, uCore, fill(length(vec2((p.x - 0.28) * 1.4, p.y * 3.0)) - 0.18));
  } else {
    float r = length(p);
    over(c, a, uMid, exp(-r * r * 10.0) * 0.35);
    float d = starD(p, 4.0, 0.1, 0.95, 0.42);
    over(c, a, uDeep, fill(d - 0.06));
    over(c, a, uMid, fill(d));
    over(c, a, uCore, fill(starD(p, 4.0, 0.07, 0.62, 0.35)));
  }
  gl_FragColor = vec4(c, a * uA);
}`;

// 青花瓷莲（三段命中）：外 8 瓣、内 5 瓣，白地深蓝描边，每瓣一笔青花，中心金圈；最后从外往里碎掉
const LOTUS = `
uniform float uOpen, uDiss, uRot, uA;
float petal(vec2 p, float k, float R, out float la){
  float ang = atan(p.y, p.x); float sec = TAU / k;
  la = mod(ang + sec * 0.5, sec) - sec * 0.5;
  float prof = pow(max(cos(la * k * 0.5), 0.0), 0.75);
  return length(p) - R * prof;
}
void main(){
  vec2 p = rot(uRot) * (vUv * 2.0 - 1.0); float r = length(p);
  vec3 c = vec3(0); float a = 0.0;
  float o = uOpen;
  float la;
  float d1 = petal(p, 8.0, 0.95 * o, la);
  over(c, a, uDeep, fill(d1));
  vec3 inner = mix(uPaper, mix(uPaper, uMid, 0.35), smoothstep(0.6 * o, 0.05, r));
  over(c, a, inner, fill(d1 + 0.045));
  // 每瓣两道描线（双钩）
  float vein1 = abs(abs(la) * r - 0.05 * r) - 0.012 * (1.0 - r / max(0.85 * o, 1e-3));
  over(c, a, uMid, fill(vein1) * step(0.2, r) * step(r, 0.78 * o));
  vec2 p2 = rot(TAU / 10.0) * p;
  float la2;
  float d2 = petal(p2, 5.0, 0.56 * o, la2);
  over(c, a, uDeep, fill(d2));
  over(c, a, mix(uMid, uPaper, smoothstep(0.1, 0.5 * o, length(p2))), fill(d2 + 0.04));
  float vein2 = abs(la2) * length(p2) - 0.022 * (1.0 - length(p2) / max(0.5 * o, 1e-3));
  over(c, a, uDeep, fill(vein2) * step(0.12, r) * step(r, 0.46 * o));
  over(c, a, uGold, line(r - 0.15 * o, 0.018));
  over(c, a, uDeep, fill(r - 0.1 * o));
  over(c, a, uCore, fill(r - 0.055 * o));
  float n = noise(p * 7.0 + 3.1) * 0.6 + noise(p * 19.0) * 0.25 + (1.0 - r) * 0.15;
  a *= step(uDiss, n);
  gl_FragColor = vec4(c, a * uA);
}`;

// 地上的青花瓷盘圈（三段命中）：外金线、内深蓝线，中间一道卷草
const PLATE = `
uniform float uR, uA, uSpin;
void main(){
  vec2 p = vUv * 2.0 - 1.0; float r = length(p); float ang = atan(p.y, p.x);
  vec3 c = vec3(0); float a = 0.0;
  float R = uR;
  over(c, a, uMid, (fill(r - R * 0.99) - fill(r - R * 0.78)) * 0.18);
  over(c, a, uGold, line(r - R * 0.985, 0.012));
  over(c, a, uDeep, line(r - R * 0.79, 0.011));
  float wv = R * 0.885 + sin(ang * 16.0 + uSpin) * R * 0.05;
  over(c, a, uMid, line(r - wv, 0.014));
  float sec = TAU / 16.0; float la = mod(ang + uSpin / 16.0 + sec * 0.25, sec) - sec * 0.5;
  vec2 cp = vec2(cos(la), sin(la)) * r - vec2(R * 0.93, 0.0);
  over(c, a, uMid, line(length(cp) - R * 0.028, 0.009));
  gl_FragColor = vec4(c, a * uA);
}`;

// ---------------------------------------------------------------- 工具
const clamp01 = t => Math.min(1, Math.max(0, t));
const easeOut = t => 1 - Math.pow(1 - clamp01(t), 3);
const easeIn = t => Math.pow(clamp01(t), 2);
const rnd = (a, b) => a + Math.random() * (b - a);
const QUAD = new THREE.PlaneGeometry(1, 1);

export function createPorcelainFx(scene, camera, { scale = 1 } = {}) {
  const live = [];          // 每帧 update(dt)，返回 false 就删
  const group = new THREE.Group(); scene.add(group);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), camPos = new THREE.Vector3();
  const R = new THREE.Vector3(), U = new THREE.Vector3();
  const camAxes = () => { R.set(1, 0, 0).applyQuaternion(camera.quaternion); U.set(0, 1, 0).applyQuaternion(camera.quaternion); };
  const spawn = update => live.push({ update });

  function billboard(m, sx, ang = 0, sy = sx) {
    m.quaternion.copy(camera.quaternion);
    if (ang) m.rotateZ(ang);
    m.scale.set(sx, sy, 1);
  }
  function quad(frag, glaze, extra, pos, size, order = 20) {
    const m = new THREE.Mesh(QUAD, mat(frag, Object.assign(palU(glaze), extra)));
    m.position.copy(pos); m.renderOrder = order; m.frustumCulled = false;
    group.add(m); billboard(m, size);
    return m;
  }
  function kill(m) { group.remove(m); m.material.dispose(); if (m.geometry !== QUAD) m.geometry.dispose(); }
  function later(sec, fn) { let t = 0; spawn(dt => { t += dt; if (t >= sec) { fn(); return false; } return true; }); }
  // 屏幕上 a → b 的方向（单位向量，x 右 y 上）
  function screenDir(a, b) {
    tmp.copy(a).project(camera); tmp2.copy(b).project(camera);
    return new THREE.Vector2((tmp2.x - tmp.x) * camera.aspect, tmp2.y - tmp.y).normalize();
  }

  // ---- 出手前聚气：几颗小亮星从四周旋进瓶口
  function charge(pos, glaze, { dur = 0.1, n = 5, radius = 0.3, size = 0.07, spiral = 1.2 }) {
    camAxes();
    const r0v = R.clone(), u0v = U.clone();
    for (let i = 0; i < n; i++) {
      const a0 = i / n * Math.PI * 2 + rnd(-0.3, 0.3), r0 = radius * rnd(0.7, 1.15), delay = rnd(0, dur * 0.35);
      const m = quad(SHARD, glaze, { uKind: { value: 3 }, uA: { value: 0 }, uBack: { value: 0 } }, pos, size, 22);
      let t = 0;
      spawn(dt => {
        t += dt; const k = (t - delay) / (dur - delay);
        if (k < 0) return true;
        const e = easeIn(k), r = r0 * (1 - e), a = a0 + spiral * e;
        m.position.copy(pos).addScaledVector(r0v, Math.cos(a) * r).addScaledVector(u0v, Math.sin(a) * r);
        m.material.uniforms.uA.value = Math.min(1, k * 4);
        billboard(m, size * (1 - 0.45 * e), t * 6);
        if (k >= 1) { kill(m); return false; } return true;
      });
    }
  }

  // ---- 出手星
  function glint(pos, glaze, { life = 0.12, size = 0.32, petals = 6, ring = 0, spin = 2 }) {
    const m = quad(GLINT, glaze, { uT: { value: 0 }, uPet: { value: petals }, uSpin: { value: 0 }, uA: { value: 1 }, uRing: { value: 0 } }, pos, size, 22);
    let t = 0;
    spawn(dt => {
      t += dt; const k = t / life; const u = m.material.uniforms;
      u.uT.value = Math.min(1, k); u.uSpin.value = t * spin; u.uRing.value = ring ? easeOut(k * 1.2) : 0;
      billboard(m, size * (0.85 + 0.25 * k));
      if (k >= 1) { kill(m); return false; } return true;
    });
  }

  // ---- 粒子：瓷瓣、釉屑、水点、小亮星。dir：屏幕上大致往哪边飞
  function particles(pos, glaze, { n = 4, kind = 0, speed = 2.2, size = 0.16, life = 0.4, gravity = 4, drag = 2.2, spread = Math.PI * 2, dir = null, up = 0.8, flip = 0, delay = 0 }) {
    camAxes();
    const r0v = R.clone(), u0v = U.clone();
    for (let i = 0; i < n; i++) {
      const base = dir ? Math.atan2(dir.y, dir.x) : rnd(0, 6.28);
      const a = base + (n > 1 ? (i / (n - 1) - 0.5) * spread : 0) + rnd(-0.5, 0.5) * (spread / n);
      const sp = speed * rnd(0.65, 1.3);
      const v = new THREE.Vector3().addScaledVector(r0v, Math.cos(a) * sp).addScaledVector(u0v, Math.sin(a) * sp + up);
      let ang = a, av = rnd(-12, 12), t = -delay, ph = rnd(0, 6.28);
      const fr = flip * rnd(0.7, 1.3);
      const lf = life * rnd(0.8, 1.25), sz = size * rnd(0.75, 1.25);
      const m = quad(SHARD, glaze, { uKind: { value: kind }, uA: { value: delay > 0 ? 0 : 1 }, uBack: { value: 0 } }, pos, sz, kind === 3 ? 23 : 21);
      spawn(dt => {
        t += dt; if (t < 0) return true;
        const k = t / lf;
        v.y -= gravity * dt; v.multiplyScalar(1 - drag * dt);
        m.position.addScaledVector(v, dt);
        let sy = sz;
        if (kind === 2) {        // 水点顺着速度拉长
          tmp.copy(m.position).project(camera); tmp2.copy(m.position).add(v).project(camera);
          ang = Math.atan2(tmp2.y - tmp.y, (tmp2.x - tmp.x) * camera.aspect);
        } else {
          ang += av * dt; av *= 1 - 1.5 * dt;
          if (fr) { ph += fr * dt; const cs = Math.cos(ph); sy = sz * (0.12 + 0.88 * Math.abs(cs)); m.material.uniforms.uBack.value = cs < 0 ? 1 : 0; }
        }
        m.material.uniforms.uA.value = 1 - Math.max(0, (k - 0.5) / 0.5);
        const shrink = kind === 3 ? 1 - 0.6 * k : 1 - 0.2 * k;
        billboard(m, sz * shrink, ang, sy * shrink);
        if (k >= 1) { kill(m); return false; } return true;
      });
    }
  }

  // ---- 釉针：沿路径飞；底下一层水墨晕；箭头一颗亮星；一路掉小亮星；打中以后尾巴往前收、飞白散掉
  // path(s) → 世界坐标，s 0 出手 → 1 命中
  function needle(path, glaze, { travel = 0.1, width = 0.07, tail = 0.6, linger = 0.15, strands = 0, motes = true, onHit }) {
    const N = 34;
    const mk = (mode, order) => {
      const g = new THREE.BufferGeometry();
      const pos = new Float32Array((N + 1) * 2 * 3), aT = new Float32Array((N + 1) * 2), aS = new Float32Array((N + 1) * 2), idx = [];
      for (let i = 0; i <= N; i++) { aT[i * 2] = aT[i * 2 + 1] = i / N; aS[i * 2] = -1; aS[i * 2 + 1] = 1; if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aT', new THREE.BufferAttribute(aT, 1)); g.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
      g.setIndex(idx);
      const m = new THREE.Mesh(g, mat(NEEDLE, Object.assign(palU(glaze), { uA: { value: 1 }, uSeed: { value: Math.random() * 50 }, uDry: { value: 0 }, uLen: { value: 1 }, uMode: { value: mode } }), NEEDLE_VS));
      m.renderOrder = order; m.frustumCulled = false; group.add(m);
      return m;
    };
    const halo = mk(2, 19), body = mk(0, 21), helix = [];
    for (let i = 0; i < strands; i++) helix.push(mk(1, 22));
    const spark = quad(SHARD, glaze, { uKind: { value: 3 }, uA: { value: 1 }, uBack: { value: 0 } }, path(0), width * 3, 23);
    let t = 0, hit = false, acc = 0, sparkGone = false;
    const P = new THREE.Vector3(), T = new THREE.Vector3(), side = new THREE.Vector3();
    const lay = (m, s0, s1, w, off, ph) => {
      const arr = m.geometry.attributes.position.array;
      camera.getWorldPosition(camPos);
      for (let i = 0; i <= N; i++) {
        const tt = i / N, s = s0 + (s1 - s0) * tt;
        P.copy(path(s)); T.copy(path(Math.min(1, s + 0.01))).sub(path(Math.max(0, s - 0.01))).normalize();
        side.copy(camPos).sub(P).normalize().cross(T).normalize();
        const prof = tt > 0.86 ? (1 - tt) / 0.14 : Math.pow(tt / 0.86, 0.5);
        let hw = w * 0.5 * Math.max(0.0, prof);
        if (off) {   // 螺旋：绕主针摆
          const swing = Math.sin(s * 20 + ph + t * 28) * off * Math.sin(Math.PI * tt);
          P.addScaledVector(side, swing);
          hw *= 0.5;
        }
        arr[i * 6] = P.x - side.x * hw; arr[i * 6 + 1] = P.y - side.y * hw; arr[i * 6 + 2] = P.z - side.z * hw;
        arr[i * 6 + 3] = P.x + side.x * hw; arr[i * 6 + 4] = P.y + side.y * hw; arr[i * 6 + 5] = P.z + side.z * hw;
      }
      m.geometry.attributes.position.needsUpdate = true;
    };
    const tailAt = (head, after, L) => { const t0 = Math.max(0, head - tail); return t0 + Math.min(1, after / L) * (head - t0); };
    const hl = linger * 2.4;
    spawn(dt => {
      t += dt;
      const head = Math.min(1, Math.pow(t / travel, 1.15));
      const after = Math.max(0, t - travel);
      const ts = tailAt(head, after, linger), th = tailAt(head, after, hl);
      lay(body, ts, head, width, 0, 0);
      lay(halo, th, head, width * 3.6, 0, 0);
      const ub = body.material.uniforms, uh = halo.material.uniforms;
      ub.uDry.value = Math.min(0.95, after / linger); ub.uLen.value = Math.max(0.2, head - ts) * 3;
      uh.uDry.value = Math.min(0.95, after / hl); uh.uLen.value = Math.max(0.2, head - th) * 3;
      helix.forEach((m, i) => { lay(m, ts, head, width * 0.9, width * 1.3, i * Math.PI); m.material.uniforms.uDry.value = ub.uDry.value; m.material.uniforms.uLen.value = ub.uLen.value; });
      // 箭头亮星
      if (!sparkGone) {
        spark.position.copy(path(head));
        const k = after / 0.06;
        spark.material.uniforms.uA.value = 1 - clamp01(k);
        billboard(spark, width * 3 * (1 + 0.15 * Math.sin(t * 70)) * (1 + k), t * 9);
        if (k >= 1) { kill(spark); sparkGone = true; }
      }
      // 一路掉小亮星
      if (motes && head < 1) {
        acc += dt;
        while (acc > 0.016) {
          acc -= 0.016;
          particles(tmp2.copy(path(Math.max(0, head - rnd(0, 0.06)))), glaze, { n: 1, kind: 3, speed: 0.35, size: width * rnd(0.8, 1.3), life: rnd(0.22, 0.4), gravity: 0.8, drag: 3, up: 0.1 });
        }
      }
      if (head >= 1 && !hit) { hit = true; onHit && onHit(); }
      if (after >= hl) { kill(body); kill(halo); helix.forEach(kill); if (!sparkGone) kill(spark); return false; }
      return true;
    });
  }

  // ---- 命中件
  function flash(pos, glaze, { life = 0.14, size = 0.55, pts = 4, ang = rnd(0, 1.57) }) {
    const m = quad(FLASH, glaze, { uT: { value: 0 }, uA: { value: 1 }, uPts: { value: pts } }, pos, size, 24);
    let t = 0;
    spawn(dt => { t += dt; const k = t / life; m.material.uniforms.uT.value = Math.min(1, k); billboard(m, size * (0.9 + 0.2 * k), ang + k * 0.3); if (k >= 1) { kill(m); return false; } return true; });
  }
  function wash(pos, glaze, { life = 0.3, size = 0.75 }) {
    const m = quad(WASH, glaze, { uR: { value: 0.3 }, uHole: { value: 0 }, uSeed: { value: Math.random() * 40 }, uA: { value: 1 } }, pos, size, 18);
    let t = 0;
    spawn(dt => {
      t += dt; const k = t / life, u = m.material.uniforms;
      u.uR.value = 0.35 + 0.5 * easeOut(k * 1.8); u.uHole.value = 0.95 * easeOut((k - 0.15) / 0.85);
      u.uA.value = 1 - Math.max(0, (k - 0.4) / 0.6);
      if (k >= 1) { kill(m); return false; } return true;
    });
  }
  function rays(pos, glaze, { life = 0.16, size = 0.62, n = 8 }) {
    const m = quad(RAYS, glaze, { uT: { value: 0 }, uN: { value: n }, uSeed: { value: Math.random() * 9 }, uA: { value: 1 } }, pos, size, 20);
    const ang = rnd(0, 3.14);
    let t = 0;
    spawn(dt => { t += dt; const k = t / life; m.material.uniforms.uT.value = Math.min(1, k); m.material.uniforms.uA.value = 1 - Math.max(0, (k - 0.7) / 0.3); billboard(m, size, ang); if (k >= 1) { kill(m); return false; } return true; });
  }
  // 一圈月牙（像几笔勾出的花瓣边）：angs 每道朝向（屏幕上的角度）
  function crescents(pos, glaze, { angs, size = 0.62, grow = 0.35, life = 0.28, span = 1.6, w = 0.07, spin = 0.8, draw = 0.35 }) {
    for (const [i, a0] of angs.entries()) {
      const sz = size * rnd(0.85, 1.12), sp = span * rnd(0.85, 1.15), dl = i * 0.012;
      const m = quad(CRESC, glaze, { uA: { value: 1 }, uSpan: { value: sp }, uW: { value: w }, uHead: { value: 0 }, uTail: { value: 0 } }, pos, sz, 21);
      let t = -dl;
      spawn(dt => {
        t += dt; const k = Math.max(0, t) / life, u = m.material.uniforms;
        u.uHead.value = easeOut(k / draw); u.uTail.value = easeIn((k - draw * 0.8) / (1 - draw * 0.8));
        billboard(m, sz * (1 + grow * easeOut(k)), a0 + spin * easeOut(k));
        if (k >= 1) { kill(m); return false; } return true;
      });
    }
  }
  function lotus(pos, glaze, { size = 0.95, open = 0.12, hold = 0.14, shatter = 0.24 }) {
    const m = quad(LOTUS, glaze, { uOpen: { value: 0 }, uDiss: { value: 0 }, uRot: { value: 0 }, uA: { value: 1 } }, pos, size, 22);
    let t = 0, broke = false;
    const life = open + hold + shatter;
    spawn(dt => {
      t += dt; const u = m.material.uniforms;
      const ko = Math.min(1, t / open);
      u.uOpen.value = ko < 1 ? easeOut(ko) * 1.1 : 1.1 - 0.1 * Math.min(1, (t - open) / hold);
      u.uRot.value = 0.4 * easeOut(t / life);
      if (t > open + hold) {
        const ks = (t - open - hold) / shatter;
        u.uDiss.value = Math.min(1, ks * 1.1);
        if (!broke) { broke = true; particles(pos, glaze, { n: 8, kind: 0, speed: 2.8 * scale, size: 0.22 * scale, life: 0.6, gravity: 2.8 * scale, drag: 2.6, up: 0.55 * scale, flip: 9 }); }
      }
      billboard(m, size);
      if (t >= life) { kill(m); return false; } return true;
    });
  }
  function plate(pos, glaze, { size = 1.9, life = 0.55 }) {
    const m = new THREE.Mesh(QUAD, mat(PLATE, Object.assign(palU(glaze), { uR: { value: 0.3 }, uA: { value: 1 }, uSpin: { value: 0 } })));
    m.rotation.x = -Math.PI / 2; m.position.copy(pos); m.position.y += 0.015; m.scale.set(size, size, 1); m.renderOrder = 17; m.frustumCulled = false;
    group.add(m);
    let t = 0;
    spawn(dt => {
      t += dt; const k = t / life, u = m.material.uniforms;
      u.uR.value = 0.35 + 0.6 * easeOut(k * 1.3); u.uSpin.value = k * 2.0;
      u.uA.value = 1 - Math.max(0, (k - 0.45) / 0.55);
      if (k >= 1) { kill(m); return false; } return true;
    });
  }

  // ---------------------------------------------------------------- 三段普攻
  // 尺寸按游戏机位调的（一格 1 米，屏幕上约 90 像素一米）；S 是总缩放
  // quick：战斗里用，蓄力缩短到六成（伤害在出手那一刻已经算了，命中画面别拖太久）
  function attack(stage, { from, target, ground, glaze = 'qinghua', onHit, onRelease, quick = false }) {
    const A = from.clone(), S = scale, T = quick ? 0.6 : 1;
    if (stage === 1) {            // 一段「点」：一根直的釉针，命中开一颗星、三笔月牙、瓷瓣往前飞
      charge(A, glaze, { dur: 0.1 * T, n: 5, radius: 0.4 * S, size: 0.1 * S, spiral: 1.3 });
      later(0.1 * T, () => {
        glint(A, glaze, { life: 0.12, size: 0.4 * S, petals: 5, spin: 3 });
        onRelease && onRelease(1);
        const B = target().clone();
        needle(s => tmp.copy(A).lerp(B, s), glaze, { travel: 0.11, width: 0.11 * S, tail: 0.6, linger: 0.16, onHit: () => {
          const d = screenDir(A, B), da = Math.atan2(d.y, d.x);
          flash(B, glaze, { size: 0.75 * S, life: 0.14, pts: 4, ang: da + 0.785 });
          wash(B, glaze, { size: 0.9 * S, life: 0.3 });
          rays(B, glaze, { size: 0.88 * S, life: 0.16, n: 9 });
          crescents(B, glaze, { angs: [da, da + 2.1, da - 2.1], size: 0.8 * S, life: 0.26, span: 1.5, w: 0.06, grow: 0.3 });
          particles(B, glaze, { n: 4, kind: 0, speed: 2.6 * S, size: 0.22 * S, spread: Math.PI * 0.9, dir: d, up: 0.6 * S, gravity: 3 * S, life: 0.5, flip: 10 });
          particles(B, glaze, { n: 3, kind: 2, speed: 3.4 * S, size: 0.13 * S, spread: Math.PI * 0.7, dir: d, up: 1.1 * S, gravity: 8 * S, life: 0.32 });
          particles(B, glaze, { n: 4, kind: 3, speed: 1.8 * S, size: 0.1 * S, spread: Math.PI * 2, up: 0.5 * S, gravity: 0.8 * S, drag: 3, life: 0.4 });
          onHit && onHit(1, B);
        } });
      });
    } else if (stage === 2) {     // 二段「双钩」：左右两根弯的，前后脚到；命中是一对钩形月牙
      charge(A, glaze, { dur: 0.08 * T, n: 4, radius: 0.34 * S, size: 0.09 * S, spiral: -1.6 });
      for (const [k, delay] of [[1, 0.08], [-1, 0.16]]) {
        later(delay * T, () => {
          glint(A, glaze, { life: 0.1, size: 0.32 * S, petals: 4, spin: -4 * k });
          onRelease && onRelease(2);
          const B = target().clone().add(new THREE.Vector3(rnd(-0.05, 0.05), rnd(-0.05, 0.05), 0));
          const mid = A.clone().lerp(B, 0.5);
          const perp = new THREE.Vector3().subVectors(B, A); perp.set(-perp.z, 0, perp.x).normalize();
          const C = mid.addScaledVector(perp, 0.55 * k).add(new THREE.Vector3(0, 0.28, 0));
          const bez = s => tmp.set(0, 0, 0).addScaledVector(A, (1 - s) * (1 - s)).addScaledVector(C, 2 * s * (1 - s)).addScaledVector(B, s * s);
          needle(bez, glaze, { travel: 0.13, width: 0.085 * S, tail: 0.55, linger: 0.13, onHit: () => {
            const d = screenDir(C, B), da = Math.atan2(d.y, d.x);
            const second = k < 0;
            flash(B, glaze, { size: (second ? 0.62 : 0.52) * S, life: 0.12, pts: 4, ang: da });
            wash(B, glaze, { size: (second ? 0.72 : 0.6) * S, life: 0.26 });
            crescents(B, glaze, { angs: [da + 1.57 * k, da - 1.57 * k + 3.14], size: 0.76 * S, life: 0.26, span: 2.4, w: 0.085, spin: 1.2 * k, grow: 0.25 });
            particles(B, glaze, { n: 2, kind: 0, speed: 2.4 * S, size: 0.2 * S, spread: Math.PI * 0.6, dir: d, up: 0.55 * S, gravity: 3 * S, life: 0.45, flip: 11 });
            particles(B, glaze, { n: 3, kind: 1, speed: 2.9 * S, size: 0.11 * S, spread: Math.PI * 0.8, dir: d, up: 1.0 * S, gravity: 4 * S, life: 0.32, flip: 14 });
            particles(B, glaze, { n: 2, kind: 3, speed: 1.6 * S, size: 0.09 * S, up: 0.4 * S, gravity: 0.8 * S, drag: 3, life: 0.35 });
            onHit && onHit(2, B);
          } });
        });
      }
    } else {                      // 三段「绽」：卷草圈收进瓶口，带螺旋的粗釉针，命中开瓷莲、一圈月牙、地上推瓷盘
      charge(A, glaze, { dur: 0.3 * T, n: 12, radius: 0.6 * S, size: 0.1 * S, spiral: 2.6 });
      glint(A, glaze, { life: 0.36 * T, size: 0.68 * S, petals: 8, ring: 1, spin: 5 });
      later(0.3 * T, () => {
        onRelease && onRelease(3);
        const B = target().clone();
        needle(s => tmp.copy(A).lerp(B, s), glaze, { travel: 0.13, width: 0.13 * S, tail: 0.8, linger: 0.22, strands: 2, onHit: () => {
          const d = screenDir(A, B), da = Math.atan2(d.y, d.x);
          flash(B, glaze, { size: 1.0 * S, life: 0.18, pts: 8, ang: da });
          wash(B, glaze, { size: 1.15 * S, life: 0.45 });
          lotus(B, glaze, { size: 0.92 * S });
          rays(B, glaze, { size: 1.05 * S, life: 0.2, n: 14 });
          crescents(B, glaze, { angs: [0, 1, 2, 3, 4, 5].map(i => da + i * 1.047), size: 0.98 * S, life: 0.36, span: 1.3, w: 0.06, spin: 0.9, grow: 0.45 });
          if (ground) plate(ground(), glaze, { size: 1.9 * S, life: 0.6 });
          particles(B, glaze, { n: 5, kind: 2, speed: 3.2 * S, size: 0.13 * S, spread: Math.PI * 1.2, dir: d, up: 1.0 * S, gravity: 7 * S, life: 0.4 });
          particles(B, glaze, { n: 5, kind: 1, speed: 2.6 * S, size: 0.11 * S, spread: Math.PI * 2, up: 0.9 * S, gravity: 4 * S, life: 0.42, flip: 14 });
          particles(B, glaze, { n: 8, kind: 3, speed: 1.9 * S, size: 0.1 * S, spread: Math.PI * 2, up: 0.5 * S, gravity: 0.5 * S, drag: 2.6, life: 0.55 });
          onHit && onHit(3, B);
        } });
      });
    }
  }

  return {
    attack,
    update(dt) { for (let i = live.length - 1; i >= 0; i--) if (!live[i].update(dt)) live.splice(i, 1); },
    clear() { live.length = 0; while (group.children.length) kill(group.children[0]); },
    get count() { return group.children.length; }
  };
}
