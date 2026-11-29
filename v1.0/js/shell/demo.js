// 招式演示（用户 11-29：「想看每个瓷器到三级的效果：普攻对普通怪的效果和特性、小技能、三级大招，要做动画帮玩家看懂攻击方式」）
// 一块 10×3 的小地图：寒潮从右边沿雪路走到左下的窑门。攻击范围的格子一直亮着。
// 普攻、技能用真实数值（porcelain_data.js、data_l1.js 和这件瓷器的 stats）；大招数值表里还没有，只演效果、不写数字。
// 用法：const d = BXY.Demo.mount(容器, { piece, mode: "atk" | "skill" | "ult" }); d.set({ mode, piece }); d.destroy();
//       BXY.Demo.explain(piece, mode) → 演示下面那段说明（HTML）
(function () {
  const P = BXY.Porcelain;
  const PD = () => BXY.PorcelainData;
  const T = 64, COLS = 10, OX = 40, OY = 64, W = 720, H = 292;
  // 地块：G 地面、H 高台、R 雪路
  const MAP = ["GGGGGGGGGG", "GHRRRRRRRR", "RRRGGGGGGG"];
  // 寒潮走的路（格心坐标，从右往左，在第 2 列拐下来，走进左下的窑门）
  const PATH = [[9.9, 1], [2, 1], [2, 2], [-0.7, 2]];
  const FALLBACK = {
    youshuang: { name: "游霜", hp: 1300, atk: 180, def: 40, res: 0, speed: .55, interval: 1.5, weight: 0 },
    feihuiya: { name: "飞灰鸦", hp: 1550, atk: 0, def: 60, res: 30, speed: .6, interval: 0, fly: true },
    dongxiabing: { name: "冻匣兵", hp: 7200, atk: 760, def: 650, res: 0, speed: .3, interval: 2.5, weight: 3, shell: { breakAt: .5, defAfter: 120, speedAfter: .45 } }
  };
  const EN = k => { const L = window.BXY && BXY.LevelData && BXY.LevelData["1-1"]; return (L && L.enemies && L.enemies[k]) || FALLBACK[k]; };
  const DEMO_SPEED = 1.5;     // 演示里寒潮走快一点
  const SP_FAST = 3;          // 演示里技力回得快一点
  const SKILL_DUR = 6;        // 演示里技能只开 6 秒
  const dmgTo = (atk, type, def, res) => type === "arts" ? Math.max(atk * (1 - (res || 0) / 100), .05 * atk) : Math.max(atk - def, .05 * atk);
  const cache = {};
  const img = src => { if (!cache[src]) { const i = new Image(); i.src = src; cache[src] = i; } return cache[src]; };
  const ENIMG = { youshuang: "assets/ui/enemy/youshuang.webp", feihuiya: "assets/ui/enemy/feihuiya.webp", dongxiabing: "assets/ui/enemy/dongxiabing.webp", dongxiabing_po: "assets/ui/enemy/dongxiabing_po.webp" };
  const GLAZE_C = { qinghua: "#6F9BEA", tonghong: "#E0574A", tonglv: "#5CC08E", yingqing: "#BFE6E2" };
  const cx = c => OX + (c + .5) * T, cy = r => OY + (r + .5) * T;
  const segLen = PATH.slice(1).map((p, i) => Math.hypot(p[0] - PATH[i][0], p[1] - PATH[i][1]));
  const pathTotal = segLen.reduce((a, b) => a + b, 0);
  function along(s) {
    for (let i = 0; i < segLen.length; i++) { if (s <= segLen[i]) { const a = PATH[i], b = PATH[i + 1], k = s / segLen[i]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; } s -= segLen[i]; }
    return PATH[PATH.length - 1].slice();
  }
  const pieceOf = o => o.piece || { kind: o.kind, level: o.level || 1, grade: o.grade || "zhengpin", fire: "ping", glaze: o.glaze || "qinghua" };
  // 透明底的瓷器小图：用战斗的 3D 模型照寒潮小图同一套机位灯光渲的（tools/render_unit_sprites.py），瓷狮是卡面抠的（tools/cutout_card.py）
  const glazedImg = (kind, glaze) => `assets/ui/unit/${kind}_${glaze}.webp`;

  function mount(host, opts) {
    const cv = document.createElement("canvas"); cv.width = W * 2; cv.height = H * 2; cv.className = "demo-cv";
    host.append(cv);
    const ctx = cv.getContext("2d"); ctx.scale(2, 2);
    let st = Object.assign({ mode: "atk" }, opts), w = null, raf = 0, last = performance.now(), alive = true;
    function build() {
      const p = pieceOf(st), K = P.KINDS[p.kind], role = K.role, R = PD().roles[role], s = P.stats(p);
      const ground = BXY.UI.placeOf(p.kind) === "ground";   // 站位按器型（11-30 灯笼尊是狙击但站路上）
      // 普攻、范围、小技能按器型（11-29 夜总控：器型个性，数在 porcelain_data.js 的 attackOf / rangeOf / skillOf）
      const A = (PD().attackOf && PD().attackOf(p.kind)) || {}, sk = PD().skillOf ? PD().skillOf(p.kind) : PD().skills[R.skill];
      const range = PD().rangeOf ? PD().rangeOf(p.kind) : R.range;
      const taunt = st.mode === "skill" && sk && sk.radius;   // 将军罐「封罐」：前面放一件香炉挡寒潮，看寒潮改打将军罐
      // 灯笼尊站第 4 列：扇形（4–7 列）前面留一段路，看得出它先打还没被挡住、正往窑门走的；长焰再往前长到第 9 列
      const U = { col: ground ? (taunt ? 3 : A.groundOnly ? 4 : 5) : 1, row: 1, kind: p.kind, name: K.name, img: img(glazedImg(p.kind, p.glaze)), role, R, A, ground, glaze: p.glaze,
        atk: s.atk, def: s.def, hp: s.hp, maxhp: s.hp, itv: s.interval, block: s.block, dmg: R.dmgType === "arts" ? "arts" : R.dmgType === "heal" ? "heal" : "phys",
        cd: .8, sp: 0, on: 0, lunge: 0, flash: 0, sk, ult: PD().skills[R.ult], stage: 0, stage3Left: 0 };
      U.sp = st.mode === "skill" ? (U.sk.spInit || 0) : 0;
      U.range = range.map(([f, sd]) => [U.col + f, U.row + sd]).filter(([c, r]) => c >= 0 && c < COLS && r >= 0 && r < 3);
      U.rangeSet = new Set(U.range.map(c => c.join(",")));
      // 长焰、拉坯（11-30「蓄满放大」，同 sim.js）：技能带 range 的，攒满后下一下打这片大范围里的全部地面寒潮
      U.bigRange = sk && sk.range ? sk.range.map(([f, sd]) => [U.col + f, U.row + sd]).filter(([c, r]) => c >= 0 && c < COLS && r >= 0 && r < 3) : null;
      U.bigSet = U.bigRange ? new Set(U.bigRange.map(c => c.join(","))) : null;
      U.flame = ground && A.groundOnly;   // 灯笼尊：站路上往前喷火（不是近身砍）
      const allies = [];
      const ally = (k, c, g, hpK) => { const a = P.stats({ kind: k, level: 1, grade: "zhengpin", fire: "ping", glaze: g });
        allies.push({ col: c, row: 1, kind: k, img: img(glazedImg(k, g)), atk: a.atk, def: a.def, hp: Math.round(a.hp * hpK), maxhp: a.hp, itv: PD().kinds[k].base.interval, cd: 1, block: PD().roles[PD().kinds[k].role].block, lunge: 0, flash: 0, shield: 0, ally: true }); };
      if (role === "medic") { ally("xianglu", 4, "tonghong", .4); ally("cishi", 3, "qinghua", .4); }
      if (taunt) ally("xianglu", 6, "tonghong", 1);
      w = { U, allies, foes: [], shots: [], fx: [], texts: [], t: 0, spawnT: .3, spawnI: 0, ultT: 2.6, fire: 10, hurtT: 9, fid: 0 };
      const pattern = st.mode === "ult" ? (role === "guard" ? ["youshuang", "youshuang", "dongxiabing", "youshuang"] : ["youshuang", "youshuang", "youshuang", "youshuang"])
        : role === "sniper" || role === "caster" || A.groundOnly ? ["youshuang", "feihuiya", "youshuang", "youshuang"] : ["youshuang", "youshuang", "youshuang"];   // 只打地面的也放一只飞的，看它不打
      w.pattern = pattern;
    }
    function spawn(kind) {
      const e = EN(kind), fly = !!e.fly;
      w.foes.push({ id: ++w.fid, kind, fly, s: 0, x: 9.9, y: 1, hp: e.hp, maxhp: e.hp, atk: e.atk, def: e.def, res: e.res || 0, speed: e.speed, itv: e.interval || 0, cd: 1, weight: e.weight || 0,
        shell: e.shell || null, cracked: false, slowT: 0, stunT: 0, burnT: 0, blocker: null, dead: 0, flash: 0, bob: Math.random() * 6 });
    }
    const living = () => w.foes.filter(f => !f.dead);
    const cellOf = f => [Math.round(f.x), Math.round(f.y)];
    const inRange = f => { const c = cellOf(f); return w.U.rangeSet.has(c.join(",")); };
    const text = (x, y, s, color, big) => w.texts.push({ x, y, s, color, big, t: 0 });
    const ring = (x, y, r, color, life = .5, width = 3) => w.fx.push({ t: 0, life, draw(k) { ctx.strokeStyle = color; ctx.globalAlpha = 1 - k; ctx.lineWidth = width; ctx.beginPath(); ctx.arc(x, y, r * (.4 + .6 * k), 0, 7); ctx.stroke(); ctx.globalAlpha = 1; } });
    const sparks = (x, y, color, n = 10) => { for (let i = 0; i < n; i++) { const a = Math.random() * 7, d = 14 + Math.random() * 26; w.fx.push({ t: 0, life: .45 + Math.random() * .3, draw(k) { ctx.fillStyle = color; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc(x + Math.cos(a) * d * k, y + Math.sin(a) * d * k - 8 * k, 2.2 * (1 - k) + .6, 0, 7); ctx.fill(); ctx.globalAlpha = 1; } }); } };
    const fpos = f => [cx(f.x), cy(f.y) - (f.fly ? 26 + Math.sin(f.bob) * 4 : 0)];
    function hurt(f, dmg, color, label) {
      if (f.dead) return;
      f.hp -= dmg; f.flash = .15;
      const [x, y] = fpos(f);
      if (label !== false) text(x + (Math.random() - .5) * 16, y - 30, label || String(Math.round(dmg)), color || "#FFF1DC", !!label);
      if (f.shell && !f.cracked && f.hp <= f.maxhp * f.shell.breakAt) { f.cracked = true; f.def = f.shell.defAfter; f.speed = f.shell.speedAfter; text(x, y - 52, "破壳", "#BFE6FF", true); sparks(x, y - 10, "#CFEFFF", 18); }
      if (f.hp <= 0) { f.dead = true; f.fade = .6; sparks(x, y - 10, "#DFF2FF", 16); f.blocker = null; }
    }
    // 一下普攻（含釉的被动、器型自己的普攻效果）；sp：天球瓶三段「绽」的溅射 { radius, mul }
    function strike(U, f, mul, sp) {
      const G = PD().glazes, g = U.glaze, [x, y] = fpos(f), A = U.A || {};
      let atk = U.atk * (mul || 1) * (U.on > 0 && U.sk.atkMul ? U.sk.atkMul : 1);
      let d = dmgTo(atk, U.dmg, f.def, f.res), crit = false;
      if (g === "tonghong" && Math.random() < G.tonghong.chance) { d *= G.tonghong.mul; crit = true; }
      hurt(f, d, crit ? "#FF8A7A" : U.dmg === "arts" ? "#D9C6FF" : "#FFF1DC", crit ? "暴 " + Math.round(d) : null);
      // 术师打中周围也挨伤害：玉壶春「春水」1 格全额，葫芦瓶「收」只打一只
      const spl = A.splash != null ? A.splash : PD().roles.caster.splash;
      if (U.dmg === "arts" && spl > 0) { living().forEach(o => { if (o !== f && Math.hypot(o.x - f.x, o.y - f.y) <= spl) hurt(o, dmgTo(atk, "arts", o.def, o.res), "#D9C6FF"); }); ring(x, y - 10, T * spl, "rgba(200,170,255,.8)", .4); }
      if (sp) { ring(x, y - 10, T * sp.radius, "rgba(255,226,166,.95)", .5, 4); living().forEach(o => { if (o !== f && Math.hypot(o.x - f.x, o.y - f.y) <= sp.radius) hurt(o, dmgTo(U.atk * sp.mul, U.dmg, o.def, o.res), "#FFE2A6"); }); }
      if (A.slow && !f.dead) { f.slowT = A.slow.duration; f.slowMul = A.slow.mul; }
      if (A.fireOnHit) { w.fire += A.fireOnHit; text(70, 30, `薪火 +${A.fireOnHit}`, "#FFC27A"); }
      if (A.knock && !f.dead && !f.fly && (f.weight || 0) <= A.knock.maxWeight && Math.random() < A.knock.chance) {
        f.blocker = null; f.passed = false; f.s = Math.max(0, f.s - A.knock.dist); [f.x, f.y] = along(f.s); text(x, y - 56, "震退", "#FFE2A6", true);
      }
      if (g === "qinghua") {   // 穿透：沿出手方向往后一格以内最近的一只
        const dx = f.x - U.col, dy = f.y - U.row, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
        const back = living().filter(o => o !== f).map(o => { const ox = o.x - f.x, oy = o.y - f.y, along = ox * ux + oy * uy, side = Math.abs(-ox * uy + oy * ux); return { o, along, side }; })
          .filter(q => q.along > 0 && q.along <= G.qinghua.depth + .3 && q.side <= G.qinghua.halfWidth).sort((a, b) => a.along - b.along)[0];
        const [bx, by] = [x + ux * T * 1.1, y + uy * T * 1.1];
        w.fx.push({ t: 0, life: .3, draw(k) { ctx.strokeStyle = GLAZE_C.qinghua; ctx.globalAlpha = 1 - k; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y - 10); ctx.lineTo(bx, by - 10); ctx.stroke(); ctx.globalAlpha = 1; } });
        if (back) hurt(back.o, dmgTo(atk * G.qinghua.dmgMul, U.dmg, back.o.def, back.o.res), "#A9C6FF");
      }
      if (g === "tonglv") { ring(x, y - 10, T * G.tonglv.radius, "rgba(92,192,142,.9)", .45); living().forEach(o => { if (o !== f && Math.hypot(o.x - f.x, o.y - f.y) <= G.tonglv.radius) hurt(o, dmgTo(atk * G.tonglv.atkMul, U.dmg, o.def, o.res), "#9FE6C0"); }); }
      if (g === "yingqing" && !f.dead) { f.slowT = Math.max(f.slowT, G.yingqing.duration); f.slowMul = Math.min(f.slowMul || 1, G.yingqing.speedMul); sparks(x, y - 10, "#E6FBFF", 6); }
    }
    function heal(U, a, mul) {
      const G = PD().glazes, g = U.glaze;
      let v = U.atk * (mul || 1), crit = false;
      if (g === "tonghong" && Math.random() < G.tonghong.heal.chance) { v *= G.tonghong.heal.mul; crit = true; }
      const add = (t, amt, color, lbl) => { t.hp = Math.min(t.maxhp, t.hp + amt); t.flash = .2; text(cx(t.col), cy(t.row) - 58, lbl || "+" + Math.round(amt), color || "#9FE6C0", !!lbl); sparks(cx(t.col), cy(t.row) - 20, "#BFF5D6", 8); };
      add(a, v, crit ? "#FFB09F" : null, crit ? "暴愈 +" + Math.round(v) : null);
      const others = w.allies.filter(o => o !== a);
      if (g === "qinghua" && others[0]) add(others[0], v * G.qinghua.heal.mul, "#A9C6FF");
      if (g === "tonglv") { ring(cx(a.col), cy(a.row) - 10, T * 1.4, "rgba(92,192,142,.8)", .5); others.forEach(o => { if (Math.abs(o.col - a.col) <= 1 && o.hp < o.maxhp) add(o, v * G.tonglv.heal.mul, "#9FE6C0"); }); }
      if (g === "yingqing") { a.shield = G.yingqing.heal.duration; }
    }
    function shoot(U, f, mul, delay, sp) {
      const [x0, y0] = [cx(U.col), cy(U.row) - 30], [x1, y1] = fpos(f);
      const dur = U.dmg === "arts" ? .38 : .16;
      if (U.flame) flameTo(x0 + 14, y0 + 6, x1, y1 - 10, .3);   // 灯笼尊：从尊口喷一口火
      w.shots.push({ x0, y0, f, t: -(delay || 0), dur, arts: U.dmg === "arts", color: U.flame ? "#FFB060" : GLAZE_C[U.glaze] || "#FFF1DC", hit: () => strike(U, f, mul, sp) });
    }
    // 一口窑火：尊口到目标的一道渐变火舌
    function flameTo(x0, y0, x1, y1, life) {
      w.fx.push({ t: 0, life, draw(k) {
        const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0) * Math.min(1, k * 2.5), wd = 10 + 14 * k;
        ctx.save(); ctx.translate(x0, y0); ctx.rotate(a); ctx.globalAlpha = 1 - k;
        const g = ctx.createLinearGradient(0, 0, L, 0); g.addColorStop(0, "rgba(255,240,190,.95)"); g.addColorStop(.5, "rgba(255,150,60,.85)"); g.addColorStop(1, "rgba(230,70,30,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(L, -wd); ctx.lineTo(L, wd); ctx.lineTo(0, 4); ctx.closePath(); ctx.fill(); ctx.restore(); ctx.globalAlpha = 1; } });
    }
    // 一下打一片（11-30 新瓷器，同 sim.js）：釉的被动按离窑门最近的那只算，其余的吃同样的伤害
    function hitMany(U, L, mul) {
      const main = L.slice().sort((a, b) => b.s - a.s)[0];
      L.forEach(o => { if (o === main) strike(U, o, mul); else hurt(o, dmgTo(U.atk * (mul || 1), U.dmg, o.def, o.res), "#FFF1DC"); });
    }
    // 青花大盘「盘旋」：盘子绕台子转一圈（big：拉坯，甩远一圈），转完这一圈里的地面寒潮每只都挨一下
    function orbit(U, L, mul, big) {
      const r = (big ? 2.05 : 1.05) * T, x0 = cx(U.col), y0 = cy(U.row) - 18, c = GLAZE_C[U.glaze] || "#DCE8FF";
      w.fx.push({ t: 0, life: .5, draw(k) {
        const a = -Math.PI / 2 + k * Math.PI * 2, px = x0 + Math.cos(a) * r, py = y0 + Math.sin(a) * r * .62;
        ctx.globalAlpha = .5 * (1 - k); ctx.strokeStyle = c; ctx.lineWidth = big ? 5 : 3; ctx.beginPath(); ctx.ellipse(x0, y0, r, r * .62, 0, -Math.PI / 2, a); ctx.stroke();
        ctx.globalAlpha = 1; ctx.fillStyle = "#F4F7FF"; ctx.strokeStyle = "#3E6FC4"; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(px, py, 12, 7, 0, 0, 7); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.ellipse(px, py, 5, 3, 0, 0, 7); ctx.stroke(); } });
      w.shots.push({ t: 0, dur: .4, nodraw: true, hit: () => hitMany(U, L.filter(o => !o.dead), mul) });
    }
    // 长焰、拉坯攒满了，这一下打大范围里的全部地面寒潮（大范围里没有就不放，技力留着）
    function bigHit(U, L) {
      const sk = U.sk; U.sp = 0; U.flash = .4;
      text(cx(U.col), cy(U.row) - 88, sk.name, "#FFE7C0", true);
      if (U.A.all) { orbit(U, L, sk.mul || 1, true); return; }
      w.fx.push({ t: 0, life: .7, draw(k) { U.bigRange.forEach(([c, r]) => { if (MAP[r][c] !== "R") return; const x = OX + c * T, y = OY + r * T, fl = .5 + .5 * Math.sin(w.t * 14 + c * 2);
        const g = ctx.createLinearGradient(x, y + T, x, y); g.addColorStop(0, `rgba(255,110,40,${(.6 + .25 * fl) * (1 - k)})`); g.addColorStop(1, "rgba(255,200,90,0)"); ctx.fillStyle = g; ctx.fillRect(x + 2, y + 2, T - 4, T - 4); }); } });
      const far = U.bigRange.filter(([c, r]) => MAP[r][c] === "R").reduce((a, b) => (b[0] > a[0] ? b : a), [U.col, U.row]);
      flameTo(cx(U.col) + 14, cy(U.row) - 24, cx(far[0]) + T * .4, cy(far[1]) - 10, .6);
      hitMany(U, L, sk.mul || 1);
    }
    // 一下普攻按器型打：天球瓶三段轮着来（满弦时连着三段「绽」），将军罐同时打所有挡住的，其余打一只
    function attack(U, f) {
      const A = U.A || {};
      if (A.stages) {
        const i = U.stage3Left > 0 ? 2 : U.stage, S = A.stages[i];
        if (U.stage3Left > 0) U.stage3Left--; else U.stage = (U.stage + 1) % A.stages.length;
        for (let k = 0; k < S.hits; k++) shoot(U, f, S.mul, k * .1, S.splash);
        text(cx(U.col), cy(U.row) - 70, ["一段", "二段", "三段 · 绽"][i], i === 2 ? "#FFE2A6" : "#C9D6F2", i === 2);
        return;
      }
      if (A.all) { orbit(U, living().filter(o => !o.fly && inRange(o)), 1, false); return; }   // 青花大盘：一圈全打
      if (U.ground && !U.flame) {
        const tg = A.allBlocked && blockedBy(U).length > 1 ? blockedBy(U) : [f];
        tg.forEach(t => { strike(U, t); const [x, y] = fpos(t); slash(x, y); });
        return;
      }
      shoot(U, f);
    }
    function pickTarget(U) {
      const R = U.R, A = U.A || {}, L = living().filter(f => inRange(f) && (A.groundOnly ? !f.fly : (!f.fly || R.canHitFlying)));   // groundOnly：不打飞的（11-30）
      if (!L.length) return null;
      if (A.leakFirst) return L.sort((a, b) => ((a.blocker ? 1 : 0) - (b.blocker ? 1 : 0)) || b.s - a.s)[0];   // 灯笼尊「照路」：先打没被挡住的，再打离窑门近的
      if (R.target === "flying-first") { const fl = L.filter(f => f.fly); if (fl.length) return fl[0]; }
      return L.sort((a, b) => b.s - a.s)[0];
    }
    function blockedBy(u) { return living().filter(f => f.blocker === u); }
    function step(dt) {
      w.t += dt;
      const U = w.U, mode = st.mode;
      // 出寒潮
      w.spawnT -= dt;
      if (w.spawnT <= 0) { spawn(w.pattern[w.spawnI % w.pattern.length]); w.spawnI++; w.spawnT = mode === "ult" ? (w.spawnI % w.pattern.length === 0 ? 5.5 : .7) : (w.spawnI % w.pattern.length === 0 ? 3.2 : 1.5); }
      // 寒潮走路、挡、打
      const blockers = U.ground ? [U, ...w.allies] : w.allies;
      w.foes.forEach(f => {
        f.bob += dt * 6; if (f.flash > 0) f.flash -= dt;
        if (f.dead) { f.fade -= dt; return; }
        if (f.stunT > 0) { f.stunT -= dt; return; }
        if (f.slowT > 0) { f.slowT -= dt; if (f.slowT <= 0) f.slowMul = 1; }
        if (f.burnT > 0) { f.burnT -= dt; }
        if (!f.fly && f.blocker && f.blocker.hp > 0) {
          f.cd -= dt;
          if (f.cd <= 0 && f.atk) { f.cd = f.itv; let b = f.blocker;
            // 将军罐「封罐」开着：半径内被别的瓷器挡住的寒潮改打将军罐
            if (b !== U && U.on > 0 && U.sk.radius && Math.hypot(b.col - U.col, b.row - U.row) <= U.sk.radius) {
              b = U; const [fx0, fy0] = fpos(f), [ux, uy] = [cx(U.col), cy(U.row) - 30];
              w.fx.push({ t: 0, life: .35, draw(k) { ctx.strokeStyle = "rgba(255,150,120,.85)"; ctx.globalAlpha = 1 - k; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.moveTo(fx0, fy0 - 20); ctx.lineTo(ux, uy); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; } });
              if (!f.taunted) { f.taunted = true; text(fx0, fy0 - 56, "改打将军罐", "#FFB09F", true); }
            }
            const dfv = b.def * (b === U && U.on > 0 && U.sk.defMul ? U.sk.defMul : 1); let d = dmgTo(f.atk, "phys", dfv, 0); if (b.shield > 0) d *= PD().glazes.yingqing.heal.dmgTakenMul;
            b.hp = Math.max(b.maxhp * .12, b.hp - d); b.flash = .15; text(cx(b.col) + 14, cy(b.row) - 46, "−" + Math.round(d), "#FF9A8A"); }
          return;
        }
        const sp = f.speed * DEMO_SPEED * (f.slowT > 0 ? (f.slowMul || PD().glazes.yingqing.speedMul) : 1);
        if (f.fly) { f.s += sp * dt; const k = Math.min(1, f.s / 10.6); f.x = 9.9 + (-0.7 - 9.9) * k; f.y = 1 + k; }
        else {
          f.s += sp * dt; [f.x, f.y] = along(f.s);
          // 走到挡路的瓷器跟前：没挡满就被挡住
          for (const b of blockers) {
            if (Math.abs(f.y - b.row) < .2 && f.x <= b.col + .6 && f.x > b.col - .3 && !f.passed) {
              const cap = b === U && mode === "ult" && U.role === "vanguard" && w.ultOn > 0 ? 3 : b.block;
              if (blockedBy(b).length < cap) { f.blocker = b; f.x = b.col + .6 + (blockedBy(b).length - 1) * .14; }
              else if (!f.passed) { f.passed = true; text(cx(b.col), cy(b.row) - 70, `挡满了（${cap}）`, "#FFD9A0", true); }
            }
          }
        }
        if (f.s >= (f.fly ? 10.6 : pathTotal)) { f.dead = true; f.fade = 0; f.blocker = null; w.fire = Math.max(0, w.fire - 1); text(cx(0), cy(2) - 40, "灭一颗火种", "#FF8A6A", true); }
      });
      w.foes = w.foes.filter(f => !f.dead || f.fade > 0);
      // 技能：技力、开技能
      if (mode === "skill") {
        if (U.bigSet) U.sp = Math.min(U.sk.spCost, U.sp + dt * SP_FAST);   // 长焰、拉坯：攒满就等着，下一下出手时看大范围里有没有地面寒潮
        else if (U.on > 0) { U.on -= dt; if (U.on <= 0) U.sp = 0; }
        else if (U.sk.spBy === "time") { U.sp += dt * SP_FAST; if (U.sp >= U.sk.spCost) castSkill(); }
      }
      // 大招
      if (mode === "ult") { w.ultT -= dt; if (w.ultOn > 0) w.ultOn -= dt; if (w.ultT <= 0 && living().some(f => f.x < 9)) { castUlt(); w.ultT = 7; } ultTick(dt); }
      // 瓷器出手
      U.cd -= dt; if (U.lunge > 0) U.lunge -= dt; if (U.flash > 0) U.flash -= dt;
      if (U.dmg === "heal") {
        if (U.cd <= 0) {
          const hurtA = w.allies.filter(a => a.hp < a.maxhp).sort((a, b) => a.hp / a.maxhp - b.hp / b.maxhp);
          if (hurtA.length) { U.cd = U.itv; const n = U.on > 0 ? U.sk.targets : 1; hurtA.slice(0, n).forEach((a, i) => { const [x0, y0] = [cx(U.col), cy(U.row) - 34]; w.shots.push({ x0, y0, ally: a, t: -i * .05, dur: .35, heal: true, color: "#9FE6C0", hit: () => heal(U, a) }); }); U.lunge = .2; }
        }
        // 医疗的演示：隔一阵寒气扑一下，队友掉血，看奶得回来
        w.hurtT -= dt; if (w.hurtT <= 0) { w.hurtT = 9; w.allies.forEach(a => { a.hp = Math.max(a.maxhp * .3, a.hp - a.maxhp * .45); a.flash = .3; text(cx(a.col), cy(a.row) - 50, "寒气扑面", "#BFE6FF", true); }); }
      } else if (U.cd <= 0) {
        const big = mode === "skill" && U.bigSet && U.sp >= U.sk.spCost ? living().filter(o => !o.fly && U.bigSet.has(cellOf(o).join(","))) : [];
        const f = big.length ? null : U.ground && !U.flame ? (blockedBy(U)[0] || pickTarget(U)) : pickTarget(U);   // 灯笼尊不先打挡住的（照路）
        if (big.length) { U.cd = U.itv; U.lunge = .18; bigHit(U, big); }
        else if (f) {
          U.cd = U.itv; U.lunge = .18;
          let burstN = 0;
          // 出手攒技力的小技能：连珠（攒够下一下连打几次）、满弦（攒满 6 下，接下来 3 下都打三段）；满弦打着的时候不攒
          if (mode === "skill" && U.sk.spBy === "attack" && !(U.stage3Left > 0)) {
            U.sp += 1;
            if (U.sk.stage3 && U.sp >= U.sk.spCost) { U.sp = 0; U.stage3Left = U.sk.stage3; U.flash = .4; ring(cx(U.col), cy(U.row) - 24, T * 1.2, "#FFE2A6", .6, 4); text(cx(U.col), cy(U.row) - 88, U.sk.name, "#FFE7C0", true); }
            else if (!U.sk.stage3 && U.sp > U.sk.spCost) { U.sp = 0; burstN = U.sk.hits; }
          }
          if (burstN) { for (let i = 0; i < burstN; i++) shoot(U, f, 1, i * .09); text(cx(U.col), cy(U.row) - 84, U.sk.name, "#FFE7C0", true); }
          else attack(U, f);
        }
      }
      // 队友（医疗演示里的香炉、瓷狮）也打挡住的寒潮
      w.allies.forEach(a => { a.cd -= dt; if (a.lunge > 0) a.lunge -= dt; if (a.flash > 0) a.flash -= dt; if (a.shield > 0) a.shield -= dt;
        const f = blockedBy(a)[0]; if (f && a.cd <= 0) { a.cd = a.itv; a.lunge = .18; hurt(f, dmgTo(a.atk, "phys", f.def, f.res), "#E8E0D0"); const [x, y] = fpos(f); slash(x, y); } });
      // 弹道
      w.shots.forEach(s => { s.t += dt; if (s.t >= s.dur && !s.done) { s.done = true; if (s.f && s.f.dead) return; s.hit(); } });
      w.shots = w.shots.filter(s => !s.done);
      w.fx.forEach(e => e.t += dt); w.fx = w.fx.filter(e => e.t < e.life);
      w.texts.forEach(e => e.t += dt); w.texts = w.texts.filter(e => e.t < 1);
    }
    const slash = (x, y) => w.fx.push({ t: 0, life: .22, draw(k) { ctx.strokeStyle = "#FFF6E0"; ctx.globalAlpha = 1 - k; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x - 6, y - 14, 20, -1.2 + k, .6 + k); ctx.stroke(); ctx.globalAlpha = 1; } });
    function castSkill() {
      const U = w.U, sk = U.sk;
      U.flash = .4; ring(cx(U.col), cy(U.row) - 24, T * 1.2, "#FFE2A6", .6, 4);
      text(cx(U.col), cy(U.row) - 88, sk.name, "#FFE7C0", true);
      if (sk.fire) { w.fire += sk.fire; U.sp = 0; text(70, 30, `薪火 +${sk.fire}`, "#FFC27A", true); return; }
      U.on = SKILL_DUR;
    }
    function castUlt() {
      const U = w.U, u = U.ult;
      w.ultOn = 6; w.ultName = u.name; w.ultShow = 1.6;
      U.flash = .6; ring(cx(U.col), cy(U.row) - 24, T * 2, "#FFD27A", .8, 5);
      if (U.role === "guard") {   // 狮吼：前方三格推后一格、晕住；推不动重量 ≥3 的
        ring(cx(U.col), cy(U.row) - 10, T * 3.4, "rgba(255,226,166,.9)", .7, 6);
        living().forEach(f => { if (f.fly || Math.abs(f.y - U.row) > .3 || f.x < U.col || f.x > U.col + 3.6) return;
          if (f.weight >= 3) { text(fpos(f)[0], fpos(f)[1] - 60, "推不动", "#BFE6FF", true); return; }
          f.blocker = null; f.passed = false; f.s = Math.max(0, f.s - 1); [f.x, f.y] = along(f.s); f.stunT = 2.5; });
      }
      if (U.role === "sniper") { w.beam = .9; living().forEach(f => { if (Math.abs(f.y - U.row) < .45 && f.x > U.col) hurt(f, f.maxhp * .7, null, false); }); }
      if (U.role === "jianke") ring(cx(U.col), cy(U.row) - 18, T * 2.1, "rgba(160,200,255,.9)", .8, 5);   // 辘轳千转（11-30）：周围两圈一直挨打，数还没定
      if (U.role === "medic") { ring(cx(U.col), cy(U.row) - 10, T * 3, "rgba(159,230,192,.9)", 1, 6); w.allies.forEach(a => { if (Math.hypot(a.col - U.col, a.row - U.row) <= 3) { const amt = a.maxhp * .5; a.hp = Math.min(a.maxhp, a.hp + amt); text(cx(a.col), cy(a.row) - 58, "回一半", "#9FE6C0", true); sparks(cx(a.col), cy(a.row) - 20, "#BFF5D6", 18); } }); }
    }
    let tick = 0;
    function ultTick(dt) {
      const U = w.U; if (!(w.ultOn > 0)) return;
      tick -= dt; if (tick > 0) return; tick = .5;
      if (U.role === "vanguard") living().forEach(f => { if (!f.fly && f.x >= U.col + .5 && f.x <= U.col + 2.6) { hurt(f, f.maxhp * .07, null, false); f.burnT = .6; } });
      if (U.role === "caster") living().forEach(f => { const dx = f.x - U.col, dy = f.y - U.row, d = Math.hypot(dx, dy); if (dx > 0 && d <= 4.2 && Math.abs(Math.atan2(dy, dx)) < .62) hurt(f, f.maxhp * .08, null, false); });
      if (U.role === "jianke") living().forEach(f => { if (!f.fly && Math.abs(f.x - U.col) <= 2.5 && Math.abs(f.y - U.row) <= 2.5) hurt(f, f.maxhp * .07, null, false); });
    }
    // ---------------- 画 ----------------
    function draw() {
      ctx.clearRect(0, 0, W, H);
      const U = w.U, pulse = .5 + .5 * Math.sin(w.t * 3);
      // 地块
      for (let r = 0; r < 3; r++) for (let c = 0; c < COLS; c++) {
        const t = MAP[r][c], x = OX + c * T, y = OY + r * T;
        ctx.fillStyle = t === "R" ? "#C9D3E2" : t === "H" ? "#4A5878" : "#26314C";
        ctx.globalAlpha = t === "R" ? .32 : 1; ctx.fillRect(x + 1, y + 1, T - 2, T - 2); ctx.globalAlpha = 1;
        if (t === "H") { ctx.fillStyle = "rgba(255,255,255,.12)"; ctx.fillRect(x + 1, y + 1, T - 2, 6); ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.fillRect(x + 1, y + T - 8, T - 2, 7); }
      }
      // 攻击范围：一直亮着，边框加呼吸
      const rc = U.dmg === "heal" ? "159,230,192" : "255,170,90";
      U.range.forEach(([c, r]) => { const x = OX + c * T, y = OY + r * T; ctx.fillStyle = `rgba(${rc},${.16 + .1 * pulse})`; ctx.fillRect(x + 2, y + 2, T - 4, T - 4); ctx.strokeStyle = `rgba(${rc},${.55 + .35 * pulse})`; ctx.lineWidth = 2; ctx.strokeRect(x + 3, y + 3, T - 6, T - 6); });
      // 长焰、拉坯的大范围：虚线格（攒满后下一下打这里）
      if (st.mode === "skill" && U.bigRange) { ctx.setLineDash([5, 4]); ctx.strokeStyle = `rgba(${rc},${.35 + .3 * (U.sp >= U.sk.spCost ? pulse : 0)})`; ctx.lineWidth = 2;
        U.bigRange.forEach(([c, r]) => { if (!U.rangeSet.has(c + "," + r)) ctx.strokeRect(OX + c * T + 3, OY + r * T + 3, T - 6, T - 6); }); ctx.setLineDash([]); }
      // 有寒潮的范围格变红（只打地面的，飞过去的不算）
      living().forEach(f => { if (U.dmg !== "heal" && inRange(f) && !(U.A && U.A.groundOnly && f.fly)) { const [c, r] = cellOf(f); ctx.fillStyle = "rgba(255,90,70,.22)"; ctx.fillRect(OX + c * T + 2, OY + r * T + 2, T - 4, T - 4); } });
      // 窑门
      const gx = OX - 18, gy = cy(2);
      const gg = ctx.createRadialGradient(gx, gy, 2, gx, gy, 40); gg.addColorStop(0, "rgba(255,200,120,.95)"); gg.addColorStop(1, "rgba(255,120,40,0)");
      ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(gx, gy, 40, 0, 7); ctx.fill();
      ctx.fillStyle = "#FFE7C0"; ctx.font = '15px "ZCOOL XiaoWei", serif'; ctx.textAlign = "center"; ctx.fillText("窑门", gx + 6, gy + 44);
      // 大招的地面效果
      if (w.ultOn > 0 && U.role === "vanguard") for (let c = U.col + 1; c <= U.col + 2; c++) for (let r = 0; r < 3; r++) { const x = OX + c * T, y = OY + r * T, fl = .5 + .5 * Math.sin(w.t * 12 + c * 2 + r); const g = ctx.createLinearGradient(x, y + T, x, y); g.addColorStop(0, `rgba(255,110,40,${.55 + .25 * fl})`); g.addColorStop(1, "rgba(255,200,90,0)"); ctx.fillStyle = g; ctx.fillRect(x + 2, y + 2, T - 4, T - 4); }
      if (w.ultOn > 0 && U.role === "caster") { ctx.save(); ctx.translate(cx(U.col), cy(U.row)); for (let i = 0; i < 4; i++) { const k = ((w.t * .8 + i / 4) % 1); ctx.strokeStyle = `rgba(150,210,255,${.7 * (1 - k)})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, T * 4.2 * k + 10, -.62, .62); ctx.stroke(); } ctx.fillStyle = "rgba(120,190,255,.14)"; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, T * 4.2, -.62, .62); ctx.closePath(); ctx.fill(); ctx.restore(); }
      if (w.ultOn > 0 && U.role === "jianke") { const x0 = cx(U.col), y0 = cy(U.row) - 18; for (let i = 0; i < 3; i++) { const a = w.t * 5 + i * 2.09, r = T * (1.1 + .9 * ((i % 2) ? 1 : .5));
        ctx.fillStyle = "#F4F7FF"; ctx.strokeStyle = "#3E6FC4"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(x0 + Math.cos(a) * r, y0 + Math.sin(a) * r * .62, 12, 7, 0, 0, 7); ctx.fill(); ctx.stroke(); } }
      if (w.beam > 0) { const k = w.beam; ctx.fillStyle = `rgba(255,240,200,${k})`; ctx.fillRect(cx(U.col), cy(U.row) - 4 - 8 * k, W, 8 + 16 * k); ctx.fillStyle = `rgba(110,160,240,${k * .6})`; ctx.fillRect(cx(U.col), cy(U.row) - 14 - 12 * k, W, 28 + 24 * k); w.beam -= 1 / 60; }
      // 寒潮（按纵向排序）
      const draws = [];
      w.foes.forEach(f => draws.push({ y: f.y + (f.fly ? .4 : 0), fn: () => drawFoe(f) }));
      [U, ...w.allies].forEach(u => draws.push({ y: u.row + .01, fn: () => drawUnit(u, u === U) }));
      draws.sort((a, b) => a.y - b.y).forEach(d => d.fn());
      // 弹道
      w.shots.forEach(s => { if (s.t < 0 || s.nodraw) return; const k = Math.min(1, s.t / s.dur); const [x1, y1] = s.ally ? [cx(s.ally.col), cy(s.ally.row) - 26] : fpos(s.f); const x = s.x0 + (x1 - s.x0) * k, y = s.y0 + (y1 - 10 - s.y0) * k - (s.heal ? Math.sin(k * Math.PI) * 30 : 0);
        ctx.fillStyle = s.color; ctx.shadowColor = s.color; ctx.shadowBlur = 12; ctx.beginPath(); ctx.arc(x, y, s.arts ? 7 * (U.on > 0 ? 1.4 : 1) : s.heal ? 6 : 4, 0, 7); ctx.fill();
        if (!s.arts && !s.heal) { ctx.strokeStyle = s.color; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - (x1 - s.x0) * .12, y - (y1 - s.y0) * .12); ctx.stroke(); }
        ctx.shadowBlur = 0; });
      w.fx.forEach(e => e.draw(e.t / e.life));
      // 飘字
      w.texts.forEach(e => { const k = e.t; ctx.globalAlpha = 1 - Math.max(0, k - .6) / .4; ctx.font = e.big ? '600 18px "LXGW WenKai", KaiTi, serif' : '600 16px "Cormorant Garamond", serif'; ctx.textAlign = "center";
        ctx.lineWidth = 3; ctx.strokeStyle = "rgba(6,10,22,.85)"; ctx.strokeText(e.s, e.x, e.y - k * 22); ctx.fillStyle = e.color; ctx.fillText(e.s, e.x, e.y - k * 22); ctx.globalAlpha = 1; });
      // 顶上：模式、薪火、大招名
      if ((st.mode === "skill" && U.sk.fire) || (U.A && U.A.fireOnHit)) { ctx.fillStyle = "#FFC27A"; ctx.font = '600 16px "LXGW WenKai", KaiTi, serif'; ctx.textAlign = "left"; ctx.fillText(`薪火 ${w.fire}`, 16, 26); }
      if (w.ultShow > 0) { w.ultShow -= 1 / 60; ctx.globalAlpha = Math.min(1, w.ultShow); ctx.font = '400 46px "Ma Shan Zheng", serif'; ctx.textAlign = "center"; ctx.fillStyle = "#FFE7C0"; ctx.shadowColor = "rgba(255,160,80,.9)"; ctx.shadowBlur = 20; ctx.fillText(w.ultName, W / 2, 44); ctx.shadowBlur = 0; ctx.globalAlpha = 1; }
    }
    function bar(x, y, wd, k, color) { ctx.fillStyle = "rgba(6,10,22,.75)"; ctx.fillRect(x - wd / 2, y, wd, 5); ctx.fillStyle = color; ctx.fillRect(x - wd / 2, y, wd * Math.max(0, Math.min(1, k)), 5); }
    function drawFoe(f) {
      const [x, y] = fpos(f), im = img(ENIMG[f.kind === "dongxiabing" && f.cracked ? "dongxiabing_po" : f.kind]);
      const hgt = f.kind === "dongxiabing" ? 60 : f.fly ? 26 : 44, wd = im.width ? hgt * im.width / im.height : hgt;
      const alpha = f.dead ? Math.max(0, f.fade / .6) : 1;
      ctx.globalAlpha = alpha * .35; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, cy(f.y) + 12, wd * .4, 6, 0, 0, 7); ctx.fill();
      ctx.globalAlpha = alpha;
      if (im.complete && im.width) {
        if (f.slowT > 0) ctx.filter = "hue-rotate(10deg) saturate(.6) brightness(1.2)";
        if (f.burnT > 0) ctx.filter = "sepia(.6) saturate(2) hue-rotate(-20deg)";
        if (f.flash > 0) ctx.filter = "brightness(2)";
        const sq = f.kind === "youshuang" && !f.dead ? 1 + .05 * Math.sin(f.bob * 1.2) : 1;
        ctx.drawImage(im, x - wd / 2, y + 12 - hgt * sq, wd, hgt * sq); ctx.filter = "none";
      }
      if (f.stunT > 0) { for (let i = 0; i < 3; i++) { const a = w.t * 5 + i * 2.1; ctx.fillStyle = "#FFE27A"; ctx.font = "12px serif"; ctx.fillText("★", x + Math.cos(a) * 14, y - hgt + 4 + Math.sin(a) * 4); } }
      if (f.slowT > 0) { ctx.fillStyle = "rgba(200,240,255,.9)"; ctx.font = '12px "LXGW WenKai", serif'; ctx.textAlign = "center"; ctx.fillText("减速", x, y + 28); }
      ctx.globalAlpha = 1;
      if (!f.dead) bar(x, y + 16 - hgt - 10, 40, f.hp / f.maxhp, f.kind === "dongxiabing" && !f.cracked ? "#9FD0FF" : "#F2EBDD");
    }
    function drawUnit(u, main) {
      const x = cx(u.col) + (u.lunge > 0 ? Math.sin(u.lunge / .18 * Math.PI) * 6 : 0), y = cy(u.row) + 14, im = u.img, hgt = main ? 78 : 62;
      ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(x, y, 22, 7, 0, 0, 7); ctx.fill();
      if (main) { ctx.strokeStyle = GLAZE_C[w.U.glaze] || "#FFE2B0"; ctx.globalAlpha = .75; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, 26, 8, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }   // 脚下一圈釉色，认出主角
      if (main && (st.mode === "skill" && w.U.on > 0 || st.mode === "ult" && w.ultOn > 0)) { const g = ctx.createRadialGradient(x, y - 30, 4, x, y - 30, 52); g.addColorStop(0, "rgba(255,214,140,.55)"); g.addColorStop(1, "rgba(255,160,80,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 30, 52, 0, 7); ctx.fill(); }
      if (main && st.mode === "skill" && w.U.on > 0 && w.U.sk.defMul) { ctx.strokeStyle = `rgba(160,200,255,${.6 + .3 * Math.sin(w.t * 6)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(x, y - 34, 34, 46, 0, 0, 7); ctx.stroke(); }
      if (u.shield > 0) { ctx.strokeStyle = "rgba(191,230,226,.85)"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(x, y - 28, 28, 38, 0, 0, 7); ctx.stroke(); }
      // 透明底的瓷器直接站在格子上（和寒潮小图一样），太宽的（香炉）按格宽缩
      if (im.complete && im.width) {
        let dh = hgt, dw = dh * im.width / im.height;
        if (dw > 66) { dh *= 66 / dw; dw = 66; }
        if (u.flash > 0) ctx.filter = "brightness(1.5)";
        ctx.drawImage(im, x - dw / 2, y + 3 - dh, dw, dh); ctx.filter = "none";
      } else if (main && im.complete) {   // 还没有小图的（11-30 新瓷器，模型没做）：画个占位的器身 + 名字的头一个字
        ctx.fillStyle = "rgba(220,228,245,.92)"; ctx.strokeStyle = GLAZE_C[w.U.glaze] || "#9FB4E0"; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(x, y - 30, 22, 30, 0, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#1E2A44"; ctx.font = '600 22px "LXGW WenKai", KaiTi, serif'; ctx.textAlign = "center"; ctx.fillText((u.name || "?")[0], x, y - 22);
      }
      if (main && w.U.role !== "jianke") {   // 朝向小箭头（剑客的范围是台子一圈，不看朝向，不画）
        ctx.fillStyle = "rgba(255,226,180,.9)"; ctx.beginPath(); ctx.moveTo(x + 30, y - 6); ctx.lineTo(x + 22, y - 11); ctx.lineTo(x + 22, y - 1); ctx.fill();
      }
      if (!main || w.U.ground || w.U.dmg === "heal") bar(x, y + 4, 44, u.hp / u.maxhp, "#7FD39B");
      if (main && st.mode === "skill") {
        const sk = w.U.sk, k = w.U.on > 0 ? w.U.on / SKILL_DUR : w.U.sp / sk.spCost;
        bar(x, y + 12, 44, k, w.U.on > 0 ? "#FFD27A" : "#7FB6FF");
        ctx.font = '12px "LXGW WenKai", serif'; ctx.textAlign = "center"; ctx.fillStyle = "#C9D6F2"; ctx.fillText(w.U.on > 0 ? sk.name + "中" : w.U.bigSet && w.U.sp >= sk.spCost ? sk.name + "攒满" : w.U.stage3Left > 0 ? `${sk.name} 还剩 ${w.U.stage3Left} 下` : sk.spBy === "attack" ? `出手 ${Math.min(w.U.sp, sk.spCost)}/${sk.spCost}` : "技力", x, y + 30);
      }
    }
    function frame(now) {
      if (!alive) return;
      raf = requestAnimationFrame(frame);
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      if (!cv.isConnected) { alive = false; return; }
      for (let i = 0; i < rate(); i++) step(dt);      // 2 倍速：一帧走两步，步长不变，打几下、什么时候放技能都和 1 倍一样
      draw();
    }
    build(); raf = requestAnimationFrame(frame);
    return {
      set(o) { Object.assign(st, o); build(); },
      destroy() { alive = false; cancelAnimationFrame(raf); cv.remove(); }
    };
  }
  // 看招式的倍速（11-29 夜用户：「看招式这个可以二倍速」），记在设置里，图鉴和瓷器库共用
  const rate = () => (BXY.Save && BXY.Save.data.settings.demoRate) || 1;
  function speedBtn() { const r = rate(); return `<button class="dspd ${r > 1 ? "on" : ""}" data-spd data-tip="演示快一倍">${r > 1 ? "2× 倍速中" : "2× 倍速"}</button>`; }
  function wireSpeed(btn) {
    if (!btn) return;
    btn.addEventListener("click", () => {
      const r = rate() > 1 ? 1 : 2;
      BXY.Save.mut(d => { d.settings.demoRate = r; });
      btn.classList.toggle("on", r > 1); btn.textContent = r > 1 ? "2× 倍速中" : "2× 倍速";
      BXY.UI.sfx("tok");
    });
  }

  // ---------------- 说明文字 ----------------
  function hitsTo(atk, type, e) {
    if (e.shell) { const h1 = e.hp * (1 - e.shell.breakAt), d1 = dmgTo(atk, type, e.def, e.res), d2 = dmgTo(atk, type, e.shell.defAfter, e.res);
      return { d1: Math.round(d1), d2: Math.round(d2), n: Math.ceil(h1 / d1) + Math.ceil((e.hp - h1) / d2) }; }
    const d = dmgTo(atk, type, e.def, e.res); return { d1: Math.round(d), n: Math.ceil(e.hp / d) };
  }
  function explain(piece, mode) {
    const p = pieceOf({ piece }), K = P.KINDS[p.kind], role = K.role, R = PD().roles[role], s = P.stats(p), RO = P.ROLES[role];
    const type = R.dmgType === "arts" ? "arts" : "phys", G = P.GLAZES[p.glaze], tt = P.traitText(p);
    const sec = x => (Math.round(x * 10) / 10) + " 秒";
    const A = PD().attackOf ? PD().attackOf(p.kind) : null;   // 器型自己的普攻（11-29 夜）
    if (mode === "atk") {
      if (R.dmgType === "heal") return `<p><b>普攻 · ${A ? A.name : "治疗"}</b>每 ${sec(s.interval)}${A ? A.note : "奶一次范围里血量比例最低的一件瓷器"}，回 <em>${s.atk}</em> 生命。不打寒潮。</p>
        <p><b>釉 · ${G.name}「${tt.name}」</b>${tt.desc}。</p>`;
      const rows = ["youshuang", "feihuiya", "dongxiabing"].map(k => {
        const e = EN(k), canHit = !e.fly || (R.canHitFlying && !(A && A.groundOnly));
        if (!canHit) return `<li><span>${e.name}</span><i>${A && A.groundOnly ? "打不到（只打地面）" : "打不到（会飞，只有狙击和术师打得到）"}</i></li>`;
        const h = hitsTo(s.atk, type, e);
        return `<li><span>${e.name}</span>${e.shell ? `带壳每下 <em>${h.d1}</em>，破壳后 <em>${h.d2}</em>` : `每下 <em>${h.d1}</em>`} · ${h.n} 下打掉（约 ${sec(h.n * s.interval)}）</li>`;
      }).join("");
      // 站位按职业，怎么打按器型（梅瓶一条直线、天球瓶三段、将军罐同时打挡住的……）；器型没写的照职业的老说法
      const where = BXY.UI.placeOf(p.kind) === "ground" ? `站在路上，挡 ${s.block} 只寒潮` : "站在高台";   // 站位按器型（11-30 灯笼尊）
      const how = A ? `${where}。${A.note}` : { vanguard: "站在路上，挡住 2 只寒潮，先打挡住的", guard: "站在路上，挡住 3 只寒潮，皮厚", sniper: "站在高台，打前方 4×3 格，先打飞的", caster: "站在高台，法术伤害不看防御，打中的周围半格也挨同样的伤害" }[role];
      return `<p><b>普攻${A ? " · " + A.name : ""}</b>${how}。攻击 <em>${s.atk}</em>，每 ${sec(s.interval)}一下，${type === "arts" ? "法术伤害（看法抗）" : "物理伤害（减去防御）"}。</p><ul class="hits">${rows}</ul>
        <p><b>釉 · ${G.name}「${tt.name}」</b>${tt.desc}。</p>`;
    }
    if (mode === "skill") {
      const sk = PD().skillOf ? PD().skillOf(p.kind) : PD().skills[R.skill], id = P.skillOf(p.kind).id;
      const spT = sk.spBy === "time" ? `技力每秒 +1，开局 ${sk.spInit}，攒满 ${sk.spCost}` : `每出手一次技力 +1，攒满 ${sk.spCost}`;
      const how = sk.auto ? "自动放" : "手动点技能图标放";
      const st3 = A && A.stages && A.stages[2];
      const eff = { tianxiang: `回 <em>${sk.fire}</em> 点薪火（多放一件瓷器的钱）`, zhenshou: `${sk.duration} 秒内防御 ×${sk.defMul}（${s.def} → <em>${Math.round(s.def * sk.defMul)}</em>），寒潮几乎打不动`,
        lianzhu: `下一下连打 ${sk.hits} 次，每次 <em>${hitsTo(s.atk, type, EN("youshuang")).d1}</em>（对游霜）`, youhuo: `${sk.duration} 秒内攻击 ×${sk.atkMul}（${s.atk} → <em>${Math.round(s.atk * sk.atkMul)}</em>）`,
        ganlu: `${sk.duration} 秒内每次同时奶 ${sk.targets} 件`,
        manxian: st3 ? `接下来 ${sk.stage3} 下都按三段「绽」打：主目标 <em>${Math.round(s.atk * st3.mul)}</em>（攻击 ×${st3.mul}），${st3.splash.radius} 格内溅射 ×${st3.splash.mul}` : sk.note,
        fengguan: `${sk.duration} 秒内，${sk.radius} 格内被别的瓷器挡住的寒潮都改打将军罐（演示里前面放了一件香炉挡路）`,
        // 11-30「蓄满放大」：攒满了先看大范围（虚线格）里有没有地面寒潮，有就这一下全打，没有就先攒着
        changyan: `攒满后的下一下，加长的扇形（虚线格）里有地面寒潮，就喷一道长焰，每只都烧一下（攻击 ×${sk.mul}）；没有就先攒着`,
        lapi: `攒满后的下一圈，周围两圈（虚线格）里有地面寒潮，就甩远一圈，每只都挨一下（攻击 ×${sk.mul}）；没有就先攒着` }[id] || sk.note;
      return `<p><b>小技能 · ${sk.name}</b>${spT}，${how}：${eff}。</p><p class="dnote">演示里技力回得快${sk.range ? "" : `、技能只开 ${SKILL_DUR} 秒`}，方便看。1 级就有。</p>`;
    }
    const u = PD().skills[R.ult];
    return `<p><b>三级大招 · ${u.name}</b>${u.note}。</p><p class="dnote">第三烧（3 级）解锁。大招的数还在定，演示只看效果。</p>`;
  }

  BXY.Demo = { mount, explain, speedBtn, wireSpeed };
})();
