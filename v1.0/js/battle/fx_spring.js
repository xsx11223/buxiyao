// 第二关春潮的特效状态层（特效对话 11-30，总控派）
// 用户还没确认链路图（docs/重做/特效/第二关春潮/链路图/），所以这里只把 sim 事件接成「状态」，不画任何东西。
// 等确认了，画面挂在 on(名字, 函数) 的口子上；index.js 只需要：
//   const spring = createSpringState();
//   每条 sim 事件 spring.event(e, S)；每帧 spring.update(S)；结束 spring.clear()
//
// 四样状态（规则出自 docs/重做/第二关/01_春_策划与排版.md 1.4、1.5、1.10，sim.js 是准）：
//   受潮   damp     哪件瓷器挂着泥、还剩几秒。淋坯打中（foeShot 带 damp）开始；到点、被净瓶直接奶到（dry）、瓷器碎了撤了，结束
//   春雨   rain     预告（天暗 + 闷雷，rainWarn）→ 下（rainStart）→ 停（rainEnd）→ 湿亮 → 变干。变干照参考：反光先没、暗色后退
//   冒笋点 sprouts  鼓包（sproutWarn，6 秒）→ 被地面瓷器踩住（sproutHold，憋 10 秒）/ 钻出（sproutOut）→ 憋回（sproutDone）
//   漏门   share    絮蛾这种几只算一颗火种的，漏到第几只（leak 带 share）
//
// 口子（现在都没挂东西）：
//   on('damp',   (w, { phase: 'on'|'off', left, total, reason }) => {})          reason：'expire' 到点 | 'dry' 净瓶冲掉 | 'gone' 瓷器没了
//   on('dampTick', (w, { left, total }) => {})                                    每帧
//   on('rain',   ({ phase, warn, dur }) => {})                                    phase：'warn' | 'rain' | 'wet' | 'drying' | 'clear'
//   on('rainTick', ({ dark, rain, gloss, wetDark }) => {})                        每帧，都是 0..1
//   on('sprout', (sp, { phase, w, f, late, dur }) => {})                         phase：'bulge' | 'hold' | 'out' | 'done'
//   on('sproutTick', (sp, { phase, k, left }) => {})                              每帧：鼓包 k 从 0 到 1；憋着 left 秒
//   on('share',  (kind, { n, of, lost }) => {})                                   n 漏到第几只（凑满回 0），lost 这一只凑满灭了一颗

// 雨停以后的时长（秒，推断，等画面做出来再调）：先湿亮 WET_HOLD 秒；反光 GLOSS_FADE 秒褪完；暗色 DARK_FADE 秒褪完（比反光慢）
const WET_HOLD = 2, GLOSS_FADE = 3, DARK_FADE = 6, SKY_BACK = 1.5;
const smooth = x => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

export function createSpringState() {
  const hooks = {};
  const fire = (name, ...a) => { const f = hooks[name]; if (f) f(...a); };
  const damp = new Map();          // 瓷器 uid -> { w, since, total }
  const sprouts = new Map();       // 冒笋点 id -> { sp, phase, at, until, w, f, late }
  const share = new Map();         // 敌人种类 -> { n, of }
  const rains = [];                // sim 的 S.rain 里那几阵（事件里带的 r）
  let rainPhase = 'clear';
  const levels = { dark: 0, rain: 0, gloss: 0, wetDark: 0 };
  const log = [];                  // 调试：[局内秒, 事, 细节]，最多 400 条
  const note = (t, what, d) => { log.push([+t.toFixed(2), what, d]); if (log.length > 400) log.shift(); };

  function endDamp(uid, reason, t) {
    const d = damp.get(uid); if (!d) return;
    damp.delete(uid); note(t, 'damp-off', `${d.w.u.kind} ${reason}`);
    fire('damp', d.w, { phase: 'off', left: 0, total: d.total, reason });
  }
  function setRain(phase, r, t) {
    if (phase === rainPhase) return;
    rainPhase = phase; note(t, 'rain', phase);
    fire('rain', { phase, warn: r ? r.warn : 0, dur: r ? r.dur : 0 });
  }

  function event(e, S) {
    const t = S.t;
    switch (e.type) {
      case 'foeShot':
        if (e.miss || !e.damp) break;
        damp.set(e.w.uid, { w: e.w, since: t, total: e.damp });     // 再中重新计时（sim 里 dampUntil 也是重新算）
        note(t, 'damp-on', `${e.w.u.kind} ${e.damp}s`);
        fire('damp', e.w, { phase: 'on', left: e.damp, total: e.damp });
        break;
      case 'dry': endDamp(e.w.uid, 'dry', t); break;
      case 'broken': case 'retreat': endDamp(e.w.uid, 'gone', t); break;
      case 'rainWarn': if (!rains.includes(e.r)) rains.push(e.r); setRain('warn', e.r, t); break;
      case 'rainStart': if (!rains.includes(e.r)) rains.push(e.r); setRain('rain', e.r, t); break;
      case 'rainEnd': setRain('wet', e.r, t); break;
      case 'sproutWarn': {
        const s = { sp: e.sp, phase: 'bulge', at: t, until: t + e.in };
        sprouts.set(e.sp.id, s); note(t, 'sprout', `${e.sp.id} bulge ${e.in}s`);
        fire('sprout', e.sp, { phase: 'bulge', dur: e.in });
        break;
      }
      case 'sproutHold': {
        const s = sprouts.get(e.sp.id) || { sp: e.sp }; sprouts.set(e.sp.id, s);
        Object.assign(s, { phase: 'hold', at: t, until: t + e.dur, w: e.w });
        note(t, 'sprout', `${e.sp.id} hold ${e.w.u.kind} ${e.dur}s`);
        fire('sprout', e.sp, { phase: 'hold', w: e.w, dur: e.dur });
        break;
      }
      case 'sproutOut': {
        const s = sprouts.get(e.sp.id) || { sp: e.sp }; sprouts.set(e.sp.id, s);
        Object.assign(s, { phase: 'out', at: t, f: e.f, late: !!e.late });
        note(t, 'sprout', `${e.sp.id} out${e.late ? '（憋到一半）' : ''}`);
        fire('sprout', e.sp, { phase: 'out', f: e.f, late: !!e.late });
        break;
      }
      case 'sproutDone': {
        const s = sprouts.get(e.sp.id) || { sp: e.sp }; sprouts.set(e.sp.id, s);
        Object.assign(s, { phase: 'done', at: t, w: e.w });
        note(t, 'sprout', `${e.sp.id} done`);
        fire('sprout', e.sp, { phase: 'done', w: e.w });
        break;
      }
      case 'leak':
        if (!e.share) break;
        share.set(e.f.kind, { n: e.share[0], of: e.share[1] });
        note(t, 'share', `${e.f.kind} ${e.share[0]}/${e.share[1]}${e.lose ? ' 灭一颗' : ''}`);
        fire('share', e.f.kind, { n: e.share[0], of: e.share[1], lost: e.lose > 0 });
        break;
    }
  }

  function update(S) {
    const t = S.t;
    // 受潮：sim 的 dampUntil 是准；到点了、瓷器不在场上了就收
    for (const [uid, d] of [...damp]) {
      if (!S.wares.includes(d.w)) { endDamp(uid, 'gone', t); continue; }
      const left = d.w.dampUntil - t;
      if (left <= 0) { endDamp(uid, 'expire', t); continue; }
      fire('dampTick', d.w, { left, total: d.total });
    }
    // 春雨：按最近一阵的时刻算各层的量
    const r = rains[rains.length - 1];
    if (r) {
      const end = r.t + r.dur, e = t - end;
      if (t < r.t) { levels.dark = smooth((t - (r.t - r.warn)) / r.warn); levels.rain = 0; }
      else if (t < end) { levels.dark = 1; levels.rain = 1; levels.gloss = levels.wetDark = smooth((t - r.t) / 1); }
      else {
        levels.rain = 0; levels.dark = 1 - smooth(e / SKY_BACK);
        levels.gloss = e < WET_HOLD ? 1 : 1 - smooth((e - WET_HOLD) / GLOSS_FADE);
        levels.wetDark = e < WET_HOLD ? 1 : 1 - smooth((e - WET_HOLD) / DARK_FADE);
        setRain(e < WET_HOLD ? 'wet' : (levels.wetDark > 0 ? 'drying' : 'clear'), r, t);
      }
      fire('rainTick', levels);
    }
    // 冒笋点：鼓包的进度、憋着还剩几秒
    for (const s of sprouts.values()) {
      if (s.phase === 'bulge') fire('sproutTick', s.sp, { phase: 'bulge', k: Math.min(1, (t - s.at) / Math.max(0.001, s.until - s.at)), left: Math.max(0, s.until - t) });
      else if (s.phase === 'hold') fire('sproutTick', s.sp, { phase: 'hold', k: Math.min(1, (t - s.at) / Math.max(0.001, s.until - s.at)), left: Math.max(0, s.until - t) });
    }
  }

  function clear() { damp.clear(); sprouts.clear(); share.clear(); rains.length = 0; rainPhase = 'clear'; Object.assign(levels, { dark: 0, rain: 0, gloss: 0, wetDark: 0 }); }

  return {
    on(name, fn) { hooks[name] = fn; },
    event, update, clear,
    // 调试 / 以后画面查询用
    get snapshot() {
      return {
        damp: [...damp.values()].map(d => ({ kind: d.w.u.kind, uid: d.w.uid, total: d.total })),
        rain: { phase: rainPhase, ...levels },
        sprouts: [...sprouts.values()].map(s => ({ id: s.sp.id, phase: s.phase, cell: s.sp.cell })),
        share: Object.fromEntries(share), log: log.slice()
      };
    }
  };
}
