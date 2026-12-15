// 瓷器 3D 模型与贴图 UV 精修（ES module，自动被 pack_offline.py 打包）
// 1. 修复 7 件回转体瓷器（梅瓶/天球瓶/葫芦/玉壶春/净瓶/将军罐/香炉）平面投影导致的侧面竖直拉丝糊带
// 2. 博物馆级精修青花瓷狮（pc_cishi）：保留原模庄重威严的明清御窑石狮正面彩绘与身姿，
//    剔除背后低模大球/侧耳凸球/拉丝底座，擦除贴图水平拉丝，对核心部件做 Loop 曲面细分平滑，
//    并配以背面卷鬃螺髻、火焰狮尾与 360° 无缝青花如意云纹八角须弥座。
import * as THREE from 'three';

const LATHE_VASES = new Set([
  'pc_meiping', 'pc_tianqiuping', 'pc_hulu', 'pc_yuhuchun',
  'pc_jingping', 'pc_jiangjunguan', 'pc_xianglu'
]);

// 按每个高度环 y 的原始有效纹饰范围 [uMin(y), uMax(y)]（向内收缩避开外缘背景拉丝），
// 重映射为 360° 连续对称圆柱 UV：s = |atan2(z, x)| / π。
function fixLatheCylindricalUV(mesh, insetRatio = 0.09) {
  const geo = mesh.geometry;
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (!pos || !uv) return;

  const rings = new Map();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const u = uv.getX(i), r = Math.hypot(x, z);
    const key = Math.round(y * 500);
    let rec = rings.get(key);
    if (!rec) { rec = { minU: u, maxU: u, maxR: r }; rings.set(key, rec); }
    else {
      if (u < rec.minU) rec.minU = u;
      if (u > rec.maxU) rec.maxU = u;
      if (r > rec.maxR) rec.maxR = r;
    }
  }

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const key = Math.round(y * 500);
    const rec = rings.get(key);
    if (!rec || rec.maxR < 0.012) continue;
    const span = rec.maxU - rec.minU;
    if (span < 0.025) continue;
    const margin = span * insetRatio;
    const uLo = rec.minU + margin;
    const uHi = rec.maxU - margin;
    const theta = Math.atan2(z, x);
    const s = Math.abs(theta) / Math.PI;
    uv.setX(i, uHi - (uHi - uLo) * s);
  }
  uv.needsUpdate = true;
  geo.computeVertexNormals();
}

// 收缩附属小件（香炉耳足、净瓶短嘴）UV 到器身纯净釉色区
function clampPartUV(mesh, uMin = 0.34, uMax = 0.66, vMin = 0.24, vMax = 0.78) {
  const uv = mesh.geometry?.attributes?.uv;
  if (!uv) return;
  for (let i = 0; i < uv.count; i++) {
    const u = Math.max(uMin, Math.min(uMax, uv.getX(i)));
    const v = Math.max(vMin, Math.min(vMax, uv.getY(i)));
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

// ---------------------------------------------------------------- 青花瓷狮（pc_cishi）庄重石狮精修
// 1. 擦除原贴图（pc_cishi.webp）左右外缘与底部的水平拉丝条纹，保留 100% 威严狮首、铜铃、祥云与狮爪彩绘
function cleanCishiSourceTexture(origTex) {
  const img = origTex?.image;
  if (!img || !img.width || !img.height) return origTex;
  const W = img.width, H = img.height;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, W, H);
  const id = g.getImageData(0, 0, W, H);
  const d = id.data;

  // 温润景德镇影白瓷底色（与原图狮身白胎釉色严格一致）
  const baseR = 240, baseG = 240, baseB = 236;

  for (let y = 0; y < H; y++) {
    const rowOff = y * W * 4;
    // 底部原底座与地面区域（v > 0.79）整行清为纯净瓷白，避免爪底沾到杂色
    if (y >= H * 0.795) {
      for (let x = 0; x < W; x++) {
        const k = rowOff + x * 4;
        d[k] = baseR; d[k + 1] = baseG; d[k + 2] = baseB; d[k + 3] = 255;
      }
      continue;
    }

    // 从最左端向右扫描水平拉丝（每行颜色几乎恒定），最多不超过狮身左安全界
    const r0 = d[rowOff], g0 = d[rowOff + 1], b0 = d[rowOff + 2];
    const maxL = Math.round(W * (y < H * 0.42 ? 0.335 : 0.315));
    let xL = 0;
    while (xL < maxL) {
      const k = rowOff + xL * 4;
      const diff = Math.abs(d[k] - r0) + Math.abs(d[k + 1] - g0) + Math.abs(d[k + 2] - b0);
      if (diff > 34) break;
      xL++;
    }
    if (xL > 10) {
      const cutL = Math.min(maxL, xL + 4);
      const feather = 6;
      for (let x = 0; x < cutL + feather && x < W; x++) {
        const k = rowOff + x * 4;
        const t = x < cutL ? 1 : 1 - (x - cutL) / feather;
        d[k]     = Math.round(d[k] * (1 - t) + baseR * t);
        d[k + 1] = Math.round(d[k + 1] * (1 - t) + baseG * t);
        d[k + 2] = Math.round(d[k + 2] * (1 - t) + baseB * t);
      }
    }

    // 从最右端向左扫描水平拉丝，最多不侵入狮身右安全界
    const rk = rowOff + (W - 1) * 4;
    const r1 = d[rk], g1 = d[rk + 1], b1 = d[rk + 2];
    const minR = Math.round(W * (y < H * 0.41 ? 0.625 : 0.685));
    let xR = W - 1;
    while (xR > minR) {
      const k = rowOff + xR * 4;
      const diff = Math.abs(d[k] - r1) + Math.abs(d[k + 1] - g1) + Math.abs(d[k + 2] - b1);
      if (diff > 34) break;
      xR--;
    }
    if (W - 1 - xR > 10) {
      const cutR = Math.max(minR, xR - 4);
      const feather = 6;
      for (let x = W - 1; x >= cutR - feather && x >= 0; x--) {
        const k = rowOff + x * 4;
        const t = x > cutR ? 1 : 1 - (cutR - x) / feather;
        d[k]     = Math.round(d[k] * (1 - t) + baseR * t);
        d[k + 1] = Math.round(d[k + 1] * (1 - t) + baseG * t);
        d[k + 2] = Math.round(d[k + 2] * (1 - t) + baseB * t);
      }
    }
  }

  g.putImageData(id, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

// 2. 底座 / 背面 / 卷鬃螺髻与火焰尾配套 1024×1024 御窑青花图集（色阶严格对齐 pc_cishi.webp）
//   y 0..256   (v 0.00..0.25): 八角须弥座青花如意卷云纹带（360° 水平无缝循环）
//   y 256..512 (v 0.25..0.50): 狮背温润白瓷 + 雅致青花祥云纹
//   y 512..768 (v 0.50..0.75): 深浅分水钴蓝螺髻卷鬃 & 火焰狮尾纹理
//   y 768..1024(v 0.75..1.00): 底座顶面纯净白胎与青花边线
let cachedBackAtlas = null;
function makeImperialBackAtlas() {
  if (cachedBackAtlas) return cachedBackAtlas;
  const W = 1024, H = 1024;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');

  // 与原图完全一致的影白瓷胎色
  g.fillStyle = '#f0f0ec';
  g.fillRect(0, 0, W, H);

  for (let i = 0; i < 2000; i++) {
    const x = (i * 197) % W, y = (i * 353) % H;
    g.fillStyle = i % 2 ? 'rgba(198,210,228,0.08)' : 'rgba(255,255,255,0.10)';
    g.fillRect(x, y, 3, 3);
  }

  const drawImperialCloud = (cx, cy, sc) => {
    g.save();
    g.translate(cx, cy);
    g.scale(sc, sc);
    // 浓淡分水青花晕染（贴合原图底座云纹的饱满釉色）
    const rg = g.createRadialGradient(0, -4, 6, 0, 2, 56);
    rg.addColorStop(0, '#729ce0');
    rg.addColorStop(0.55, '#2b55a8');
    rg.addColorStop(0.88, '#17367a');
    rg.addColorStop(1, 'rgba(20,52,122,0)');
    g.fillStyle = rg;
    g.beginPath();
    g.arc(0, -14, 27, 0, Math.PI * 2);
    g.arc(-28, 3, 21, 0, Math.PI * 2);
    g.arc(28, 3, 21, 0, Math.PI * 2);
    g.arc(0, 12, 18, 0, Math.PI * 2);
    g.fill();

    // 高光留白
    g.fillStyle = '#e7effa';
    g.beginPath();
    g.arc(-2, -16, 10, 0, Math.PI * 2);
    g.arc(-26, 2, 8, 0, Math.PI * 2);
    g.arc(26, 2, 8, 0, Math.PI * 2);
    g.fill();

    // 沉稳浓钴勾线
    g.strokeStyle = '#122c6b';
    g.lineWidth = 4.6;
    g.lineCap = 'round';
    g.beginPath(); g.arc(0, -14, 26, Math.PI * 0.85, Math.PI * 2.15); g.stroke();
    g.beginPath(); g.arc(-28, 3, 19, Math.PI * 0.35, Math.PI * 1.92); g.stroke();
    g.beginPath(); g.arc(28, 3, 19, Math.PI * 1.08, Math.PI * 2.65); g.stroke();
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(-45, 16); g.quadraticCurveTo(-58, 28, -68, 8);
    g.moveTo(45, 16); g.quadraticCurveTo(58, 28, 68, 8);
    g.stroke();
    g.restore();
  };

  // ---- Band 0 (y 0..256): 八角须弥座如意卷云纹带（360° 无缝） ----
  const b0 = g.createLinearGradient(0, 0, 0, 256);
  b0.addColorStop(0, '#e5ebf4');
  b0.addColorStop(0.16, '#f1f1ed');
  b0.addColorStop(0.84, '#e9edf4');
  b0.addColorStop(1, '#d3dceb');
  g.fillStyle = b0;
  g.fillRect(0, 0, W, 256);
  g.strokeStyle = '#1a3f8c';
  g.lineWidth = 6.5;
  g.beginPath(); g.moveTo(0, 22); g.lineTo(W, 22); g.moveTo(0, 36); g.lineTo(W, 36); g.stroke();
  g.beginPath(); g.moveTo(0, 220); g.lineTo(W, 220); g.moveTo(0, 234); g.lineTo(W, 234); g.stroke();
  for (let i = 0; i < 8; i++) {
    drawImperialCloud((i + 0.5) * (W / 8), 132, 1.12);
  }

  // ---- Band 1 (y 256..512): 狮背纯净影白瓷 + 淡雅青花祥云 ----
  const b1 = g.createLinearGradient(0, 256, 0, 512);
  b1.addColorStop(0, '#f1f1ed');
  b1.addColorStop(0.55, '#ecece9');
  b1.addColorStop(1, '#e1e6ee');
  g.fillStyle = b1;
  g.fillRect(0, 256, W, 256);
  // 只在脊背正中与双肩处点缀疏朗淡雅的青花云纹，侧面留白以无缝衔接正面影白瓷
  for (const [cx, cy, sc] of [[512, 378, 0.78]]) {
    drawImperialCloud(cx, cy, sc);
  }

  // ---- Band 2 (y 512..768): 仿原图手绘分水青花螺髻（白釉高光 + 钴蓝深浅分水旋涡） ----
  const mg = g.createLinearGradient(0, 512, 0, 768);
  mg.addColorStop(0, '#c6d8f2');
  mg.addColorStop(0.5, '#8bb0e4');
  mg.addColorStop(1, '#5884cc');
  g.fillStyle = mg;
  g.fillRect(0, 512, W, 256);
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 8; col++) {
      const cx = 64 + col * 128, cy = 576 + row * 128;
      // 柔和的球面瓷白受光渐变，贴合原图狮首两侧的立体青花鬃毛质感
      const rg = g.createRadialGradient(cx - 14, cy - 16, 6, cx, cy, 60);
      rg.addColorStop(0, '#f4f7fc');
      rg.addColorStop(0.45, '#9abae8');
      rg.addColorStop(0.82, '#2d58ad');
      rg.addColorStop(1, '#193b85');
      g.fillStyle = rg;
      g.beginPath(); g.arc(cx, cy, 58, 0, Math.PI * 2); g.fill();
      // 浓青花勾勒螺旋卷纹
      g.strokeStyle = '#17377d';
      g.lineWidth = 5.2;
      g.lineCap = 'round';
      g.beginPath();
      for (let t = 0.2; t < 3.4 * Math.PI; t += 0.14) {
        const rr = 5 + t * 4.5;
        const px = cx + Math.cos(t) * rr, py = cy + Math.sin(t) * rr;
        if (t === 0.2) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke();
      // 沿卷脊补一笔白瓷留白高光
      g.strokeStyle = 'rgba(246,249,255,0.92)';
      g.lineWidth = 3.8;
      g.beginPath();
      for (let t = 0; t < 3.1 * Math.PI; t += 0.14) {
        const rr = 2.5 + t * 4.4;
        const px = cx + Math.cos(t) * rr, py = cy + Math.sin(t) * rr;
        if (t === 0) g.moveTo(px, py); else g.lineTo(px, py);
      }
      g.stroke();
    }
  }

  // ---- Band 3 (y 768..1024): 底座上缘纯白瓷面 + 细双弦边 ----
  g.fillStyle = '#eff0ec';
  g.fillRect(0, 768, W, 256);
  g.strokeStyle = '#244c9c';
  g.lineWidth = 4;
  g.beginPath(); g.moveTo(0, 788); g.lineTo(W, 788); g.moveTo(0, 1004); g.lineTo(W, 1004); g.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  cachedBackAtlas = tex;
  return tex;
}

function mapUVRect(geo, u0, u1, v0, v1) {
  const uv = geo.attributes.uv;
  if (!uv) return geo;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
  }
  uv.needsUpdate = true;
  return geo;
}

// 单次 Loop 曲面细分（位置平滑细分，UV 严格保真线性插值，彻底消除 42 顶点低模多边形棱角）
function loopSubdivide(positions, uvs, indices) {
  const nV = positions.length / 3;
  const nT = indices.length / 3;

  // 邻接与边表
  const adj = Array.from({ length: nV }, () => new Set());
  const edgeMap = new Map(); // "lo_hi" -> { a, b, opp: [], mid: -1 }
  const edgeKey = (a, b) => (a < b ? `${a}_${b}` : `${b}_${a}`);

  for (let t = 0; t < nT; t++) {
    const i0 = indices[t * 3], i1 = indices[t * 3 + 1], i2 = indices[t * 3 + 2];
    const pairs = [[i0, i1, i2], [i1, i2, i0], [i2, i0, i1]];
    for (const [a, b, c] of pairs) {
      adj[a].add(b);
      adj[b].add(a);
      const k = edgeKey(a, b);
      let e = edgeMap.get(k);
      if (!e) { e = { a: Math.min(a, b), b: Math.max(a, b), opp: [], mid: -1 }; edgeMap.set(k, e); }
      e.opp.push(c);
    }
  }

  const newPos = new Float32Array((nV + edgeMap.size) * 3);
  const newUv = new Float32Array((nV + edgeMap.size) * 2);

  // 1. 平滑原顶点位置（原顶点 UV 完全不动，保证正面五官纹样零位移）
  for (let i = 0; i < nV; i++) {
    const nb = [...adj[i]];
    const n = nb.length;
    let x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2];
    if (n >= 3) {
      const beta = n === 3 ? 3 / 16 : (5 / 8 - Math.pow(3 / 8 + 0.25 * Math.cos((2 * Math.PI) / n), 2)) / n;
      let sx = 0, sy = 0, sz = 0;
      for (const j of nb) { sx += positions[j * 3]; sy += positions[j * 3 + 1]; sz += positions[j * 3 + 2]; }
      const selfW = 1 - n * beta;
      x = selfW * x + beta * sx;
      y = selfW * y + beta * sy;
      z = selfW * z + beta * sz;
    }
    newPos[i * 3] = x; newPos[i * 3 + 1] = y; newPos[i * 3 + 2] = z;
    newUv[i * 2] = uvs[i * 2]; newUv[i * 2 + 1] = uvs[i * 2 + 1];
  }

  // 2. 生成边中点
  let nextIdx = nV;
  for (const e of edgeMap.values()) {
    e.mid = nextIdx++;
    const a = e.a, b = e.b;
    let mx, my, mz;
    if (e.opp.length === 2) {
      const c = e.opp[0], d = e.opp[1];
      mx = 0.375 * (positions[a * 3] + positions[b * 3]) + 0.125 * (positions[c * 3] + positions[d * 3]);
      my = 0.375 * (positions[a * 3 + 1] + positions[b * 3 + 1]) + 0.125 * (positions[c * 3 + 1] + positions[d * 3 + 1]);
      mz = 0.375 * (positions[a * 3 + 2] + positions[b * 3 + 2]) + 0.125 * (positions[c * 3 + 2] + positions[d * 3 + 2]);
    } else {
      mx = 0.5 * (positions[a * 3] + positions[b * 3]);
      my = 0.5 * (positions[a * 3 + 1] + positions[b * 3 + 1]);
      mz = 0.5 * (positions[a * 3 + 2] + positions[b * 3 + 2]);
    }
    newPos[e.mid * 3] = mx; newPos[e.mid * 3 + 1] = my; newPos[e.mid * 3 + 2] = mz;
    newUv[e.mid * 2] = 0.5 * (uvs[a * 2] + uvs[b * 2]);
    newUv[e.mid * 2 + 1] = 0.5 * (uvs[a * 2 + 1] + uvs[b * 2 + 1]);
  }

  // 3. 每个原三角形一分为四
  const newIdx = new Uint32Array(nT * 12);
  let ptr = 0;
  for (let t = 0; t < nT; t++) {
    const i0 = indices[t * 3], i1 = indices[t * 3 + 1], i2 = indices[t * 3 + 2];
    const m01 = edgeMap.get(edgeKey(i0, i1)).mid;
    const m12 = edgeMap.get(edgeKey(i1, i2)).mid;
    const m20 = edgeMap.get(edgeKey(i2, i0)).mid;
    newIdx[ptr++] = i0;  newIdx[ptr++] = m01; newIdx[ptr++] = m20;
    newIdx[ptr++] = m01; newIdx[ptr++] = i1;  newIdx[ptr++] = m12;
    newIdx[ptr++] = m20; newIdx[ptr++] = m12; newIdx[ptr++] = i2;
    newIdx[ptr++] = m01; newIdx[ptr++] = m12; newIdx[ptr++] = m20;
  }

  return { positions: newPos, uvs: newUv, indices: newIdx };
}

// 计算平滑顶点法线（用于前后分材时严格共享边界法线，杜绝明暗接缝）
function computeSmoothNormals(positions, indices) {
  const nV = positions.length / 3;
  const norms = new Float32Array(nV * 3);
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t], b = indices[t + 1], c = indices[t + 2];
    const ax = positions[a * 3], ay = positions[a * 3 + 1], az = positions[a * 3 + 2];
    const ux = positions[b * 3] - ax, uy = positions[b * 3 + 1] - ay, uz = positions[b * 3 + 2] - az;
    const vx = positions[c * 3] - ax, vy = positions[c * 3 + 1] - ay, vz = positions[c * 3 + 2] - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    norms[a * 3] += nx; norms[a * 3 + 1] += ny; norms[a * 3 + 2] += nz;
    norms[b * 3] += nx; norms[b * 3 + 1] += ny; norms[b * 3 + 2] += nz;
    norms[c * 3] += nx; norms[c * 3 + 1] += ny; norms[c * 3 + 2] += nz;
  }
  for (let i = 0; i < nV; i++) {
    const nx = norms[i * 3], ny = norms[i * 3 + 1], nz = norms[i * 3 + 2];
    const len = Math.hypot(nx, ny, nz) || 1;
    norms[i * 3] = nx / len; norms[i * 3 + 1] = ny / len; norms[i * 3 + 2] = nz / len;
  }
  return norms;
}

// 带倒角的明清八角须弥座（360° 无缝青花如意卷云纹，彻底替代原拉丝底座）
function makeOctagonPlinth() {
  const makeOctProfile = (rx, rz, chamfer) => {
    const s = new THREE.Shape();
    const a = rx - chamfer, b = rz - chamfer;
    s.moveTo(-a, -rz);
    s.lineTo(a, -rz);
    s.lineTo(rx, -b);
    s.lineTo(rx, b);
    s.lineTo(a, rz);
    s.lineTo(-a, rz);
    s.lineTo(-rx, b);
    s.lineTo(-rx, -b);
    s.closePath();
    return s;
  };
  const wrapPlinthUV = (geo, v0, v1, topIsWhite) => {
    const pos = geo.attributes.position;
    geo.computeVertexNormals();
    const norm = geo.attributes.normal;
    const uv = new Float32Array(pos.count * 2);
    geo.computeBoundingBox();
    const minY = geo.boundingBox.min.y, maxY = geo.boundingBox.max.y, dy = Math.max(1e-4, maxY - minY);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const ny = norm.getY(i);
      if (topIsWhite && Math.abs(ny) > 0.72) {
        // 顶/底平面用 Band 3 洁白瓷面
        uv[i * 2] = 0.5 + x * 1.5;
        uv[i * 2 + 1] = 0.88;
      } else {
        const u = (Math.atan2(z, x) / (Math.PI * 2) + 1) % 1;
        const v = v1 - ((y - minY) / dy) * (v1 - v0);
        uv[i * 2] = u;
        uv[i * 2 + 1] = v;
      }
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    return geo;
  };

  // 下缘座脚 (y: 0.000..0.026)
  const botGeo = new THREE.ExtrudeGeometry(makeOctProfile(0.162, 0.214, 0.044), { depth: 0.018, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.005, bevelSegments: 3 });
  botGeo.rotateX(-Math.PI / 2);
  botGeo.translate(0, 0.005, 0);
  wrapPlinthUV(botGeo, 0.77, 0.84, true);

  // 中腰青花如意云纹台身 (y: 0.024..0.094)
  const midGeo = new THREE.ExtrudeGeometry(makeOctProfile(0.148, 0.200, 0.040), { depth: 0.064, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.004, bevelSegments: 3 });
  midGeo.rotateX(-Math.PI / 2);
  midGeo.translate(0, 0.026, 0);
  wrapPlinthUV(midGeo, 0.015, 0.242, false);

  // 上承莲台面 (y: 0.090..0.110，狮爪稳坐其上)
  const topGeo = new THREE.ExtrudeGeometry(makeOctProfile(0.156, 0.208, 0.042), { depth: 0.014, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.004, bevelSegments: 3 });
  topGeo.rotateX(-Math.PI / 2);
  topGeo.translate(0, 0.092, 0);
  wrapPlinthUV(topGeo, 0.77, 0.84, true);

  return [botGeo, midGeo, topGeo];
}

// 精修原 pc_cishi.glb：手术级去瑕疵 + Loop 细分平滑 + 背面防重影 + 庄重螺髻后鬃/火焰尾/八角须弥座
function repairImperialCishi(gltf) {
  let srcMesh = null;
  gltf.scene.traverse(m => {
    if (m.isMesh && !srcMesh) srcMesh = m;
  });
  if (!srcMesh || !srcMesh.geometry) return gltf;

  const geo = srcMesh.geometry;
  const posAttr = geo.attributes.position;
  const uvAttr = geo.attributes.uv;
  const idxAttr = geo.index;
  if (!posAttr || !uvAttr || !idxAttr) return gltf;

  const nVerts = posAttr.count;
  const parent = new Int32Array(nVerts);
  for (let i = 0; i < nVerts; i++) parent[i] = i;
  const find = x => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  const unite = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[a] = b; };

  // 按位置焊接同一组件内的重合顶点
  const posKeyMap = new Map();
  for (let i = 0; i < nVerts; i++) {
    const k = `${posAttr.getX(i).toFixed(4)},${posAttr.getY(i).toFixed(4)},${posAttr.getZ(i).toFixed(4)}`;
    if (posKeyMap.has(k)) unite(i, posKeyMap.get(k));
    else posKeyMap.set(k, i);
  }
  for (let t = 0; t < idxAttr.count; t += 3) {
    unite(idxAttr.getX(t), idxAttr.getX(t + 1));
    unite(idxAttr.getX(t + 1), idxAttr.getX(t + 2));
  }

  // 统计各连通组件包围盒与三角形
  const comps = new Map();
  for (let i = 0; i < nVerts; i++) {
    const r = find(i);
    let c = comps.get(r);
    if (!c) {
      c = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity], tris: [] };
      comps.set(r, c);
    }
    const x = posAttr.getX(i), y = posAttr.getY(i), z = posAttr.getZ(i);
    if (x < c.min[0]) c.min[0] = x; if (x > c.max[0]) c.max[0] = x;
    if (y < c.min[1]) c.min[1] = y; if (y > c.max[1]) c.max[1] = y;
    if (z < c.min[2]) c.min[2] = z; if (z > c.max[2]) c.max[2] = z;
  }
  for (let t = 0; t < idxAttr.count; t += 3) {
    const a = idxAttr.getX(t), b = idxAttr.getX(t + 1), c = idxAttr.getX(t + 2);
    comps.get(find(a)).tris.push(a, b, c);
  }

  // 过滤组件：剔除旧底座、背后大鼓包、外凸侧耳球、空白耳块、块状旧尾
  const frontPos = [], frontNorm = [], frontUv = [];
  const backBodyPos = [], backBodyNorm = [], backBodyUv = [];
  const backManePos = [], backManeNorm = [], backManeUv = [];

  const pushTri = (arrP, arrN, arrU, p, n, u, i0, i1, i2, customUV) => {
    for (const idx of [i0, i1, i2]) {
      const x = p[idx * 3], y = p[idx * 3 + 1], z = p[idx * 3 + 2];
      arrP.push(x, y, z);
      arrN.push(n[idx * 3], n[idx * 3 + 1], n[idx * 3 + 2]);
      if (customUV) {
        const [cu, cv] = customUV(x, y, z);
        arrU.push(cu, cv);
      } else {
        arrU.push(u[idx * 2], u[idx * 2 + 1]);
      }
    }
  };

  // 先清理贴图，并提取灰度浮雕采样器（让单色铜红/铜绿/影青釉也能显出石狮眉目卷鬃的立体雕刻感！）
  const cleanedFrontTex = cleanCishiSourceTexture(srcMesh.material?.map);
  let reliefImg = null;
  if (cleanedFrontTex?.image && cleanedFrontTex.image.getContext) {
    const c = cleanedFrontTex.image;
    reliefImg = c.getContext('2d').getImageData(0, 0, c.width, c.height);
  }
  const sampleLuma = (u, v) => {
    if (!reliefImg) return 0.5;
    const W = reliefImg.width, H = reliefImg.height, d = reliefImg.data;
    const cx = Math.max(2, Math.min(W - 3, Math.round(u * (W - 1))));
    const cy = Math.max(2, Math.min(H - 3, Math.round(v * (H - 1))));
    let sum = 0, cnt = 0;
    for (let dy = -2; dy <= 2; dy += 2) {
      for (let dx = -2; dx <= 2; dx += 2) {
        const k = ((cy + dy) * W + (cx + dx)) * 4;
        sum += (0.30 * d[k] + 0.59 * d[k + 1] + 0.11 * d[k + 2]) / 255;
        cnt++;
      }
    }
    return sum / cnt;
  };

  for (const c of comps.values()) {
    const dx = c.max[0] - c.min[0], dy = c.max[1] - c.min[1], dz = c.max[2] - c.min[2];
    const cx = (c.min[0] + c.max[0]) * 0.5;
    const cy = (c.min[1] + c.max[1]) * 0.5;
    const cz = (c.min[2] + c.max[2]) * 0.5;

    // 1. 剔除原拉丝底座 (comp 0, 1)
    if (c.max[1] <= 0.125) continue;
    // 2. 剔除背后巨型低模八角球 (comp 10)
    if (cy > 0.36 && (dy > 0.28 || dz > 0.30)) continue;
    // 3. 剔除头部后侧与左右外凸的米老鼠式圆球 (comp 11..19)
    if (cy > 0.36 && cx < 0.01 && dy < 0.14) continue;
    // 4. 剔除超出彩绘轮廓的纯白耳块 (comp 22, 23)
    if (cy > 0.53 && Math.abs(cz) > 0.08 && dy < 0.10) continue;
    // 5. 剔除低模旧尾巴块 (comp 24)，改用精雕火焰尾
    if (cx < -0.11 && cy > 0.24 && dy < 0.20) continue;

    // 焊接当前组件的唯一顶点表（平面投影下同位置 UV 相同）
    const localMap = new Map();
    const lPos = [], lUv = [], lIdx = [];
    const isHead = cy > 0.38;
    // 识别原柱状前腿 (comp 4, 7)：开口柱体不做 Loop 收缩，避免上端捏尖
    const isLegCyl = !isHead && dy > 0.16 && dx < 0.09 && dz < 0.09;

    for (const origI of c.tris) {
      const x = posAttr.getX(origI), y = posAttr.getY(origI), z = posAttr.getZ(origI);
      const k = `${x.toFixed(5)},${y.toFixed(5)},${z.toFixed(5)}`;
      let ni = localMap.get(k);
      if (ni === undefined) {
        ni = lPos.length / 3;
        localMap.set(k, ni);
        lPos.push(x, y, z);
        let u = uvAttr.getX(origI), v = uvAttr.getY(origI);
        // 将狮首横向 UV 精准收束进原图彩绘头像区间 [0.312..0.618]，消除右侧空白新月边
        if (isHead) {
          const t = Math.max(0, Math.min(1, (u - 0.334) / (0.684 - 0.334)));
          u = 0.314 + t * (0.616 - 0.314);
        }
        lUv.push(u, v);
      }
      lIdx.push(ni);
    }

    let sub = { positions: new Float32Array(lPos), uvs: new Float32Array(lUv), indices: new Uint32Array(lIdx) };
    if (!isLegCyl) {
      // 狮首与吻部做 2 次 Loop 细分，躯干/爪/绣球做 1 次 Loop 细分
      sub = loopSubdivide(sub.positions, sub.uvs, sub.indices);
      if (isHead) sub = loopSubdivide(sub.positions, sub.uvs, sub.indices);
    }

    let norms = computeSmoothNormals(sub.positions, sub.indices);

    // 对高细分狮首正面的顶点施加柔和的石雕浮雕微起伏（暗青凹刻、亮白微凸），四釉下皆显庄重立体五官
    if (isHead && reliefImg) {
      const nV = sub.positions.length / 3;
      for (let i = 0; i < nV; i++) {
        const nx = norms[i * 3];
        if (nx > 0.12) {
          const lum = sampleLuma(sub.uvs[i * 2], sub.uvs[i * 2 + 1]);
          const w = Math.min(1, (nx - 0.12) / 0.45);
          const disp = (lum - 0.62) * 0.0095 * w;
          sub.positions[i * 3]     += norms[i * 3] * disp;
          sub.positions[i * 3 + 1] += norms[i * 3 + 1] * disp;
          sub.positions[i * 3 + 2] += norms[i * 3 + 2] * disp;
        }
      }
      norms = computeSmoothNormals(sub.positions, sub.indices);
    }

    // 按三角形平均法线 X 分量分离正侧面与纯背面（狮首与躯干的边界隐藏在卷鬃/留白侧腹之下）
    const backCut = isHead ? -0.14 : -0.22;
    for (let t = 0; t < sub.indices.length; t += 3) {
      const i0 = sub.indices[t], i1 = sub.indices[t + 1], i2 = sub.indices[t + 2];
      const avgNx = (norms[i0 * 3] + norms[i1 * 3] + norms[i2 * 3]) / 3;
      if (avgNx >= backCut) {
        pushTri(frontPos, frontNorm, frontUv, sub.positions, norms, sub.uvs, i0, i1, i2, null);
      } else if (isHead) {
        pushTri(backManePos, backManeNorm, backManeUv, sub.positions, norms, sub.uvs, i0, i1, i2,
          (x, y, z) => [0.5 + z * 3.0, 0.52 + Math.max(0, Math.min(1, (0.58 - y) / 0.25)) * 0.22]);
      } else {
        pushTri(backBodyPos, backBodyNorm, backBodyUv, sub.positions, norms, sub.uvs, i0, i1, i2,
          (x, y, z) => [0.5 + Math.atan2(z, -x) / (Math.PI * 2), 0.27 + Math.max(0, Math.min(1, (0.44 - y) / 0.34)) * 0.21]);
      }
    }
  }

  const makeBufGeo = (p, n, u) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
    return g;
  };

  const backAtlasTex = makeImperialBackAtlas();

  const frontMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', map: cleanedFrontTex, roughness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 0.55
  });
  frontMat.name = 'M_cishi_front_qinghua';

  const backMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', map: backAtlasTex, roughness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 0.55
  });
  backMat.name = 'M_cishi_back_qinghua';

  const root = new THREE.Group();
  root.name = 'PCX_cishi_imperial';

  const addMesh = (g, mat, name) => {
    const m = new THREE.Mesh(g, mat);
    m.name = name;
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };

  // A. 精修原模正侧面（100% 保留庄严威武的青花石狮五官、铜铃、云肩、虎爪）
  if (frontPos.length) addMesh(makeBufGeo(frontPos, frontNorm, frontUv), frontMat, 'cishi_front_sculpt');
  // B. 精修狮背温润白瓷祥云面
  if (backBodyPos.length) addMesh(makeBufGeo(backBodyPos, backBodyNorm, backBodyUv), backMat, 'cishi_back_body');
  // C. 精修后脑深钴蓝螺髻底壳
  if (backManePos.length) addMesh(makeBufGeo(backManePos, backManeNorm, backManeUv), backMat, 'cishi_back_mane');

  // D. 紧凑庄重的明清御窑八角须弥座 (y: 0..0.110)
  for (const g of makeOctagonPlinth()) {
    addMesh(g, backMat, 'cishi_plinth');
  }

  // E. 贴合后脑与项背的紧致青花螺髻卷鬃（顺沿正面彩绘耳后自然衔接，侧面/背面呈现庄重饱满的石狮卷鬃）
  const curlGeo = new THREE.SphereGeometry(0.027, 16, 12);
  mapUVRect(curlGeo, 0.01, 0.125, 0.51, 0.74);
  const hx = 0.056, hy = 0.460;
  const maneRings = [
    // 顶冠后沿
    { y: hy + 0.080, rad: 0.082, count: 6, a0: 0.58 * Math.PI, a1: 1.42 * Math.PI, sc: 0.88 },
    // 颞侧至后枕上环（微包住前后材质过渡线）
    { y: hy + 0.038, rad: 0.104, count: 9, a0: 0.46 * Math.PI, a1: 1.54 * Math.PI, sc: 0.96 },
    // 颊侧至后枕中环
    { y: hy - 0.010, rad: 0.106, count: 9, a0: 0.46 * Math.PI, a1: 1.54 * Math.PI, sc: 0.98 },
    // 颈背收束下环（垂覆肩胛）
    { y: hy - 0.058, rad: 0.098, count: 7, a0: 0.54 * Math.PI, a1: 1.46 * Math.PI, sc: 0.94 },
    // 脊背垂鬃收尾
    { y: hy - 0.098, rad: 0.080, count: 4, a0: 0.70 * Math.PI, a1: 1.30 * Math.PI, sc: 0.88 }
  ];
  maneRings.forEach((ring, ri) => {
    for (let i = 0; i < ring.count; i++) {
      const t = ring.count === 1 ? 0.5 : i / (ring.count - 1);
      const a = ring.a0 + t * (ring.a1 - ring.a0);
      const m = addMesh(curlGeo, backMat, 'cishi_mane_curl');
      m.position.set(hx + Math.cos(a) * ring.rad, ring.y + ((i + ri) % 2) * 0.005, Math.sin(a) * ring.rad);
      const s = ring.sc * (0.94 + ((i + ri) % 2) * 0.09);
      m.scale.set(s * 0.86, s * 0.94, s * 0.88);
    }
  });

  // 肩部圆润封顶（贴合前腿柱体顶缘 y=0.305，不遮挡肩部青花祥云）
  const shoulderGeo = new THREE.SphereGeometry(0.033, 16, 12);
  mapUVRect(shoulderGeo, 0.06, 0.18, 0.82, 0.94);
  for (const side of [-1, 1]) {
    const sh = addMesh(shoulderGeo, backMat, 'cishi_shoulder_blend');
    sh.position.set(0.078, 0.302, side * 0.075);
    sh.scale.set(1.0, 0.85, 1.0);
  }

  // F. 背后顺势上卷的青花火焰狮尾（柔和钴蓝分水，与原图右后方露出的蓝釉卷尾浑然一体）
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.125, 0.168, 0),
    new THREE.Vector3(-0.182, 0.215, 0),
    new THREE.Vector3(-0.182, 0.295, 0),
    new THREE.Vector3(-0.142, 0.356, 0)
  ]);
  const tailGeo = new THREE.TubeGeometry(tailCurve, 24, 0.022, 14, false);
  mapUVRect(tailGeo, 0.02, 0.98, 0.52, 0.73);
  addMesh(tailGeo, backMat, 'cishi_tail');
  for (const [tx, ty, tz, r] of [
    [-0.138, 0.364, 0, 0.030],
    [-0.160, 0.346, 0.025, 0.022],
    [-0.160, 0.346, -0.025, 0.022]
  ]) {
    const tip = addMesh(new THREE.SphereGeometry(r, 16, 12), backMat, 'cishi_tail_tip');
    mapUVRect(tip.geometry, 0.01, 0.125, 0.51, 0.74);
    tip.position.set(tx, ty, tz);
  }

  return { scene: root, animations: [] };
}

// 纯净景德镇影白瓷附件纹理（用于香炉双耳/三足、净瓶细嘴，彻底杜绝花瓣拉伸条纹，且支持四釉自动切换）
let cachedPartTex = null;
function makeCleanPorcelainPartTex() {
  if (cachedPartTex) return cachedPartTex;
  const W = 256, H = 256;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#eef1f6');
  gr.addColorStop(0.14, '#f3f2ee');
  gr.addColorStop(0.86, '#eff0ec');
  gr.addColorStop(1, '#dde5f2');
  g.fillStyle = gr;
  g.fillRect(0, 0, W, H);
  // 细雅青花弦纹收边
  g.strokeStyle = '#2b55a8';
  g.lineWidth = 4;
  g.beginPath(); g.moveTo(0, 14); g.lineTo(W, 14); g.moveTo(0, H - 14); g.lineTo(W, H - 14); g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  cachedPartTex = tex;
  return tex;
}

// 替换香炉原低模折角冲天耳与生硬三足为平滑洁白瓷管耳 + 柔和微锥三足（无拉丝花纹）
function refineXiangluParts(scene) {
  const toRemove = [];
  scene.traverse(m => {
    if (m.isMesh && /xianglu_parts/i.test(m.name || '')) toRemove.push(m);
  });
  if (!toRemove.length) return;
  for (const old of toRemove) old.parent?.remove(old);

  const partMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', map: makeCleanPorcelainPartTex(), roughness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 0.55
  });
  partMat.name = 'M_xianglu_part_qinghua';

  const grp = new THREE.Group();
  grp.name = 'PCX_xianglu_smooth_parts';
  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(s * 0.165, 0.375, 0),
      new THREE.Vector3(s * 0.172, 0.465, 0),
      new THREE.Vector3(s * 0.210, 0.510, 0),
      new THREE.Vector3(s * 0.246, 0.465, 0),
      new THREE.Vector3(s * 0.236, 0.378, 0)
    ]);
    const ear = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.020, 16, false), partMat);
    ear.castShadow = ear.receiveShadow = true;
    grp.add(ear);
  }
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 6 + (i * Math.PI * 2) / 3;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.023, 0.155, 20), partMat);
    leg.position.set(Math.cos(a) * 0.142, 0.078, Math.sin(a) * 0.142);
    leg.rotation.z = -Math.cos(a) * 0.12;
    leg.rotation.x = Math.sin(a) * 0.12;
    leg.castShadow = leg.receiveShadow = true;
    grp.add(leg);
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.023, 14, 10), partMat);
    pad.position.set(Math.cos(a) * 0.151, 0.012, Math.sin(a) * 0.151);
    pad.scale.set(1, 0.55, 1);
    grp.add(pad);
  }
  scene.add(grp);
}

// 精修净瓶细嘴（圆润净白釉面 + 肩部柔和贴合）
function refineJingpingSpout(scene) {
  let oldSpout = null;
  scene.traverse(m => {
    if (m.isMesh && /jingping_spout/i.test(m.name || '')) oldSpout = m;
  });
  if (!oldSpout) return;
  const partMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', map: makeCleanPorcelainPartTex(), roughness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 0.55
  });
  partMat.name = 'M_jingping_spout_qinghua';
  oldSpout.material = partMat;
  oldSpout.geometry.computeVertexNormals();
}

// 灯笼尊青花专属 1024×512 360° 无缝缠枝莲纹 + 如意云肩 + 仰莲瓣底纹（仅青花釉启用，铜红/铜绿/影青保持纯釉）
let cachedDlzTex = null;
function makeDenglongzunQinghuaTex() {
  if (cachedDlzTex) return cachedDlzTex;
  const W = 1024, H = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');

  // 温润景德镇影白瓷底色
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#eef1f6');
  bg.addColorStop(0.18, '#f4f3ef');
  bg.addColorStop(0.82, '#f0f1ee');
  bg.addColorStop(1, '#dfe6f2');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // 口沿回纹弦线 (y 0..64)
  g.strokeStyle = '#1b4190';
  g.lineWidth = 4;
  g.beginPath(); g.moveTo(0, 24); g.lineTo(W, 24); g.moveTo(0, 34); g.lineTo(W, 34); g.stroke();
  g.beginPath(); g.moveTo(0, 82); g.lineTo(W, 82); g.moveTo(0, 92); g.lineTo(W, 92); g.stroke();

  // 肩部垂云如意头 (y 92..154，12 瓣无缝循环)
  for (let i = 0; i < 12; i++) {
    const cx = (i + 0.5) * (W / 12);
    const rg = g.createRadialGradient(cx, 114, 4, cx, 118, 34);
    rg.addColorStop(0, '#8fb4e8'); rg.addColorStop(0.6, '#2b55a8'); rg.addColorStop(1, '#163578');
    g.fillStyle = rg;
    g.beginPath(); g.arc(cx, 112, 26, 0, Math.PI); g.fill();
    g.fillStyle = '#eef2f9';
    g.beginPath(); g.arc(cx, 112, 11, 0, Math.PI); g.fill();
    g.strokeStyle = '#143170'; g.lineWidth = 3;
    g.beginPath(); g.arc(cx, 112, 26, 0, Math.PI); g.stroke();
  }

  // 腹部主纹：青花缠枝莲花卷草 (y 170..360，6 朵无缝循环)
  g.strokeStyle = '#254d9c';
  g.lineWidth = 3.5;
  g.beginPath();
  for (let x = 0; x <= W; x += 8) {
    const y = 266 + Math.sin((x / W) * Math.PI * 12) * 34;
    if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();

  for (let i = 0; i < 6; i++) {
    const cx = (i + 0.5) * (W / 6);
    const cy = 264 + (i % 2 ? 14 : -14);
    // 卷叶
    for (const s of [-1, 1]) {
      g.fillStyle = '#335fb4';
      g.beginPath();
      g.ellipse(cx + s * 46, cy + (s * 18), 22, 9, s * 0.45, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.ellipse(cx + s * 32, cy - (s * 24), 17, 7, -s * 0.55, 0, Math.PI * 2);
      g.fill();
    }
    // 莲花瓣（8 瓣分水青花）
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      g.save();
      g.translate(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20);
      g.rotate(a);
      g.fillStyle = p % 2 ? '#2953a6' : '#5380cf';
      g.beginPath(); g.ellipse(0, 0, 18, 9, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#143170'; g.lineWidth = 2; g.stroke();
      g.restore();
    }
    // 莲心白釉留白
    g.fillStyle = '#edf2fa';
    g.beginPath(); g.arc(cx, cy, 11, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#143170'; g.lineWidth = 2.5; g.stroke();
  }

  // 胫部仰莲瓣纹 + 足沿双弦 (y 382..492，16 瓣无缝循环)
  g.strokeStyle = '#1b4190'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(0, 380); g.lineTo(W, 380); g.moveTo(0, 474); g.lineTo(W, 474); g.moveTo(0, 486); g.lineTo(W, 486); g.stroke();
  for (let i = 0; i < 16; i++) {
    const cx = (i + 0.5) * (W / 16);
    g.fillStyle = '#4e7bcb';
    g.beginPath(); g.ellipse(cx, 430, 20, 36, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#eff2f8';
    g.beginPath(); g.ellipse(cx, 434, 11, 24, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#17377d'; g.lineWidth = 2.5;
    g.beginPath(); g.ellipse(cx, 430, 20, 36, 0, 0, Math.PI * 2); g.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 8;
  cachedDlzTex = tex;
  return tex;
}

// 将灯笼尊开光窗红云图转绘为青花钴蓝版（仅在青花釉展示时启用，铜红/铜绿/影青保持原红云）
function makeCobaltKaiguangTex(origTex) {
  const img = origTex?.image;
  if (!img || !img.width || !img.height) return null;
  const W = img.width, H = img.height;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, W, H);
  const id = g.getImageData(0, 0, W, H);
  const d = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], gg = d[i + 1], b = d[i + 2];
    // 检测红/朱砂像素（R 显著高于 G、B），精准映射为同明度的苏麻离青钴蓝
    const redness = r - Math.max(gg, b);
    if (redness > 18) {
      const sat = Math.min(1, redness / 140);
      const lum = (0.3 * r + 0.59 * gg + 0.11 * b) / 255;
      d[i]     = Math.round((1 - sat) * r + sat * (24 + lum * 40));
      d[i + 1] = Math.round((1 - sat) * gg + sat * (56 + lum * 72));
      d[i + 2] = Math.round((1 - sat) * b + sat * (135 + lum * 95));
    }
  }
  g.putImageData(id, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

let cachedCobaltKaiguang = null;
export function getQinghuaKaiguangMap() { return cachedCobaltKaiguang; }

function polishDenglongzun(scene) {
  const qhTex = makeDenglongzunQinghuaTex();
  scene.traverse(m => {
    if (!m.isMesh) return;
    const tag = (m.name || '') + ' ' + (m.material?.name || '');
    if (/kaiguang/i.test(tag)) {
      if (!cachedCobaltKaiguang) cachedCobaltKaiguang = makeCobaltKaiguangTex(m.material?.map);
      return;
    }
    if (/stand|wood/i.test(tag)) return;
    // 用对称连续圆柱 UV：s = |atan2(z, x)| / π，在 ±π 与 0 处严格连续，彻底杜绝接缝竖条！
    const pos = m.geometry.attributes.position;
    if (pos) {
      m.geometry.computeBoundingBox();
      const minY = m.geometry.boundingBox.min.y, maxY = m.geometry.boundingBox.max.y;
      const dy = Math.max(1e-4, maxY - minY);
      const uv = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        uv[i * 2] = Math.abs(Math.atan2(z, x)) / Math.PI;
        uv[i * 2 + 1] = 1 - (y - minY) / dy;
      }
      m.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      m.geometry.computeVertexNormals();
    }
    m.material = m.material.clone();
    m.material.map = qhTex;
    m.material.needsUpdate = true;
  });
}

export function polishPorcelainGLB(name, gltf) {
  if (!gltf || !gltf.scene) return gltf;
  if (name === 'pc_cishi') {
    let isSculpted = false;
    gltf.scene.traverse(m => {
      if (m.isMesh) {
        if (/cishi_sculpt/i.test(m.name || '') || m.geometry?.attributes?.color) isSculpted = true;
        if (m.material?.map) { m.material.map.anisotropy = 8; m.material.map.needsUpdate = true; }
      }
    });
    return isSculpted ? gltf : repairImperialCishi(gltf);
  }
  if (name === 'pc_denglongzun') {
    polishDenglongzun(gltf.scene);
    return gltf;
  }
  if (LATHE_VASES.has(name)) {
    gltf.scene.traverse(m => {
      if (!m.isMesh) return;
      const tag = (m.name || '') + ' ' + (m.material?.name || '');
      if (/stand|wood|kaiguang/i.test(tag)) return;
      if (/xianglu_parts/i.test(m.name || '')) {
        clampPartUV(m, 0.38, 0.62, 0.30, 0.70);
      } else if (/jingping_spout/i.test(m.name || '')) {
        clampPartUV(m, 0.42, 0.58, 0.34, 0.62);
      } else {
        fixLatheCylindricalUV(m, name === 'pc_xianglu' ? 0.10 : 0.085);
      }
      if (m.material?.map) {
        m.material.map.anisotropy = 8;
        m.material.map.needsUpdate = true;
      }
    });
    if (name === 'pc_xianglu') refineXiangluParts(gltf.scene);
    if (name === 'pc_jingping') refineJingpingSpout(gltf.scene);
  }
  return gltf;
}
