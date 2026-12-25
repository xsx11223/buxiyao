// 由实战配置派生战前布防图。只读取临时战斗状态，不会部署瓷器或改写存档。
(function () {
  'use strict';
  const key = cell => cell.join(',');
  const gridName = ([x, y]) => String.fromCharCode(65 + x) + (y + 1);
  const faces = {N: '上', E: '右', S: '下', W: '左'};
  const degrees = {N: -90, E: 0, S: 90, W: 180};
  const clock = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  const inBounds = (map, [x, y]) => x >= 0 && x < map.W && y >= 0 && y < map.H;
  const site = {'.':'地面', '+':'热地', H:'高台', G:'窑门', c:'封路', '=':'桥面', '~':'水面', K:'窑墙'};

  // 顺着战斗引擎的实际来路取样。空中路径与 air_watch.js 一样，每 0.05 格取样一次。
  function inspect(id, mode, roster = []) {
    const sim = BXY.BattleSim, map = BXY.MapData[id];
    const state = sim.create(map, id, roster.map(BXY.Porcelain.toBattleUnit), {mode});
    const foes = new Map(), routes = new Map(), starts = new Map(), sprouts = new Map();
    function order(kind, {wave, t}, route, path, origin, count = 1, parent = null) {
      const spec = state.C.enemies[kind];
      if (!routes.has(route)) {
        const weights = new Map();
        if (spec.fly) {
          for (let s = .025; s < path.L; s += .05) {
            const cell = path.at(s).map(Math.floor);
            if (inBounds(map, cell)) weights.set(key(cell), (weights.get(key(cell)) || 0) + 1);
          }
        } else {
          for (const cell of path.cells) weights.set(key(cell), 1);
        }
        routes.set(route, {path, fly:spec.fly, weights, origin});
      }
      if (!foes.has(kind)) foes.set(kind, {kind, spec, count:0, parent, waves:new Map()});
      const foe = foes.get(kind);
      foe.count += count;
      if (!foe.waves.has(wave)) foe.waves.set(wave, {wave, t, count:0, routes:new Set()});
      const group = foe.waves.get(wave);
      group.t = Math.min(group.t, t);
      group.count += count;
      group.routes.add(route);
      // 碎冰沿母体来路裂出，时间由母体阵亡决定，不能写成固定的出场秒数。
      if (spec.split) order(spec.split.into, {wave, t}, route, path, origin, spec.split.n, spec.name);
    }
    for (const sp of state.spawns) {
      const fly = state.C.enemies[sp.kind].fly;
      const route = fly && !state.routes[sp.exit]?.isFly ? 'fly' : sp.exit;
      const path = state.routes[route];
      const origin = state.C.exits[sp.exit].name;
      if (!fly) starts.set(key(path.cells[0]), origin);
      order(sp.kind, sp, route, path, origin);
    }
    for (const sp of state.sprouts) {
      sprouts.set(key(sp.cell), sp);
      order(sp.enemy, sp, 'sprout-' + key(sp.cell), sp.path, '冒笋点');
    }
    return {sim, state, map, foes, routes, starts, sprouts};
  }

  function activeRoutes(foe, wave) {
    if (wave) return foe.waves.get(wave).routes;
    return new Set([...foe.waves.values()].flatMap(w => [...w.routes]));
  }

  function footprint(model, active, u, at, face) {
    const {map, sim, routes} = model;
    const cells = sim.rangeCells(at, u.role, face, u.kind).filter(c => inBounds(map, c));
    const selected = [...active].map(id => routes.get(id));
    const flying = selected.some(route => route.fly);
    const medic = u.role === 'medic';
    const air = BXY.Formation.capability(u.kind).air;
    const covered = new Set();
    let score = 0;
    for (const c of cells) {
      const k = key(c);
      // 医疗只能覆盖可部署瓷器的地块。瞄准航线时，地面专攻的器型不计为防空。
      const value = medic ? Number('.+H'.includes(map.MAP[c[1]][c[0]])) :
        flying && !air ? 0 : Math.max(0, ...selected.map(r => r.weights.get(k) || 0));
      if (value) { score += value; covered.add(k); }
    }
    return {cells, covered, score, flying, medic, air};
  }

  // 只用于推荐初始预览，选点后允许保留自定的朝向。
  function suggest(model, active, unit, tile) {
    const options = tile ? [tile] : model.sim.deployCells(model.state, unit.uid);
    let best = null;
    for (const cell of options) for (const face of Object.keys(faces)) {
      const area = footprint(model, active, unit, cell, face);
      // 同等覆盖下优先选内侧地块；避免把近战瓷器推荐到路口外侧。
      const score = area.score * 100 + area.cells.length - Math.hypot(cell[0] - model.map.W / 2, cell[1] - model.map.H / 2) * .05;
      if (!best || score > best.score) best = {cell, face, score};
    }
    return best;
  }

  function advice(model, foe, wave) {
    const {spec:e, kind, parent} = foe;
    const sprouts = model.state.sprouts.filter(s => s.enemy === kind && (!wave || wave === s.wave));
    if (sprouts.length) return sprouts.map(s=>clock(s.t)).join('、') + ' 冒笋，留守 ' + sprouts[0].hold + ' 秒。';
    if (parent) return parent + '破裂后沿原路涌出，宜用范围攻击。';
    if (e.drain) return '预留 ' + e.drain.cost + ' 薪火，在夺火时封火。';
    if (e.fly) return e.fireShare ? '每漏过 ' + e.fireShare + ' 只损失一枚火种，宜以狙击清群。' : '飞越地面防线，高台狙击优先拦截。';
    if (e.damp) return '受潮持续 ' + e.damp.dur + ' 秒，净瓶可清除。';
    if (e.jump) return '可跳过 ' + e.jump.times + ' 道防线，后方宜留人接应。';
    if (e.split) return '击破后裂为 ' + e.split.n + ' 只碎冰，宜留出阻挡位。';
    if (e.aura) return '为附近敌人施加冰甲，宜优先击破。';
    if (e.crack) return '甲厚而法抗低，宜由术师破甲。';
    if (e.grow) return '雨中生长加快，宜尽早拦截。';
    return '地面瓷器扼守转角，高台瓷器远程支援。';
  }

  function mapTiles(model) {
    const {map, starts, sprouts} = model;
    const closed = new Set((map.CLOSED_EXITS || []).map(key));
    const tiles = [];
    for (let y = 0; y < map.H; y++) for (let x = 0; x < map.W; x++) {
      const c = [x,y], k = key(c), t = map.MAP[y][x], start = starts.get(k);
      const type = start ? 'spawn' : closed.has(k) ? 'closed' : sprouts.has(k) ? 'sprout' :
        ({'.':'road', '+':'hot', H:'high', G:'gate', c:'shut', '=':'bridge', '~':'water', K:'kiln'})[t] || 'void';
      const content = ({spawn:'出', high:'台', gate:'窑', closed:'封', sprout:'笋', hot:'暖'})[type] || '';
      const label = start || (type === 'sprout' ? '冒笋点' : site[t]) || '障碍';
      const btn = '.+H'.includes(t);
      const tag = btn ? 'button' : 'span';
      tiles.push(`<${tag} class="bp-tile bp-${type}" data-cell="${k}" aria-label="${gridName(c)} · ${label}"
        ${btn ? 'tabindex="-1" disabled' : ''}>${content ? '<i>'+content+'</i>' : ''}</${tag}>`);
    }
    return tiles.join('');
  }

  function mapPaths(model) {
    const {map, routes} = model;
    const html = [...routes].map(([id,{path, fly}]) => {
      const d = 'M' + path.pts.map(p => p.map(n=>+n.toFixed(3)).join(' ')).join('L');
      let arrows = '';
      for (let s = 1.5; s < path.L - .5; s += 2) {
        const [x,y] = path.at(s), [dx,dy] = path.dir(s);
        arrows += `<path d="M-.115 -.13L.055 0L-.115 .13" transform="translate(${x} ${y}) rotate(${Math.atan2(dy, dx)*180/Math.PI})"/>`;
      }
      return `<g class="${fly ? 'bp-sky' : 'bp-land'}" data-route="${id}"><path class="bp-track" d="${d}"/>
        <path class="bp-flow" d="${d}"/><g class="bp-arrows">${arrows}</g></g>`;
    }).join('');
    return `<svg class="bp-lines" viewBox="0 0 ${map.W} ${map.H}" aria-hidden="true">${html}</svg>`;
  }

  const arrow = dir => `<svg aria-hidden="true" viewBox="0 0 28 28" style="transform:rotate(${degrees[dir]}deg)">
    <path d="M4 14h19m-8-9 9 9-9 9" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2.3"/></svg>`;
  const axis = (n, f) => Array.from({length:n}, (_,i) => '<span>' + f(i) + '</span>').join('');

  function open(parent, {id, mode, roster, checks = []}) {
    const {$, $$, h, stage, levelTitle, level} = BXY.UI, P = BXY.Porcelain;
    const model = inspect(id, mode, roster);
    const {map, state, foes, routes} = model;
    const rule = mode === 'ordeal' && BXY.Ordeal?.rule(id);
    const size = Math.min(902 / map.W, 505 / map.H);
    const all = [...foes.values()];
    const hasAir = all.some(f => f.spec.fly);
    let foe = all.find(f => f.spec.drain) || all.find(f => f.spec.fly) || all[0], wave = 0;
    let active = activeRoutes(foe, wave);
    const units = state.team;
    const pick = foe.spec.fly && (units.find(u => BXY.Formation.capability(u.kind).priority) || units.find(u => BXY.Formation.capability(u.kind).air));
    let unit = pick || units.find(u=>u.place==='high' && u.role !== 'medic') || units[0];
    let at, face, manual = false;
    const pane = h('div', 'bp-wrap', `
      <section class="bp-dialog" role="dialog" aria-modal="true" aria-label="战前布防图" tabindex="-1">
        <header class="bp-title">
          <h2>布防图</h2>
          <strong>${levelTitle(id)}</strong>
          ${rule ? `<b>峻考 · ${rule.name}</b>` : ''}
          <span>${state.waveMax} 波　共 ${state.foeTotal} 只</span>
          <div class="bp-checks">${checks.map((c,i)=>c.hint
            ? `<button class="bp-warn" data-issue="${i}" aria-label="${c.name}待补，查看建议"><i>!</i>${c.name}</button>`
            : '').join('')}</div>
          <button data-return>返回编队<svg class="icon"><use href="#i-close"/></svg></button>
        </header>
        <div class="bp-field" style="--bp-art:url('${new URL(level(id).art, document.baseURI).href}')">
          <div class="bp-grid" style="--cols:${map.W};--rows:${map.H};--unit:${size}px">
            <div class="bp-col" aria-hidden="true">${axis(map.W, x=>String.fromCharCode(65+x))}</div>
            <div class="bp-row" aria-hidden="true">${axis(map.H, y=>y+1)}</div>
            ${mapTiles(model)}${mapPaths(model)}
          </div>
          <div class="bp-key"><span>地面来路</span>${hasAir ? '<span class="bp-fly-key">空中航线</span>' : ''}
            <span class="bp-high-key">高台</span><span class="bp-range-key">射程</span>
            ${model.sprouts.size ? '<span class="bp-sprout-key">冒笋点</span>' : ''}
          </div>
        </div>
        <section class="bp-intel">
          <div class="bp-head"><h3>来敌</h3></div>
          <div class="bp-foes">
            ${all.map(f => `<button data-foe="${f.kind}" aria-label="${f.spec.name}，共 ${f.count} 只">
              <img alt="" src="assets/ui/enemy/${f.kind}.webp"><span>${f.spec.name}</span><small>× ${f.count}</small></button>`).join('')}
          </div>
          <div class="bp-report" aria-live="polite"></div>
          <div class="bp-wave-head"><h4>出现波次</h4><span>首次出现</span><button data-wave="0">全部</button></div>
          <div class="bp-waves"></div>
        </section>
        <section class="bp-team${unit?'':' bp-empty'}">
          <div class="bp-head"><h3>射程试摆</h3><span data-instruct></span></div>
          <div class="bp-wares">
            ${roster.map((p,i)=>`<button data-piece="${i}" aria-label="${P.displayName(p)}，${units[i].place === 'ground'?'地面':'高台'}">
              <img src="${units[i].card}" alt=""><span>${P.KINDS[p.kind].name}</span>
            </button>`).join('')}
          </div>
        </section>
        <section class="bp-aim" ${unit?'':'hidden'}>
          <div class="bp-readout" aria-live="polite"></div>
          <div class="bp-directions"><span>朝向</span>${Object.keys(faces).map(d => `<button data-face="${d}" title="向${faces[d]}" aria-label="向${faces[d]}">${arrow(d)}</button>`).join('')}</div>
        </section>
      </section>`);
    const grid = $('.bp-grid', pane);
    const tiles = new Map($$('[data-cell]', grid).map(tile=>[tile.dataset.cell,tile]));
    const paths = $$('[data-route]', pane);
    const rosterButtons = $$('[data-piece]', pane);
    const legal = () => model.sim.deployCells(state, unit.uid);

    function report() {
      const {kind, spec:e} = foe;
      const origin = [...new Set([...active].map(k => {
        const r = routes.get(k);
        return (r.fly ? '' : gridName(r.path.cells[0]) + ' ') + r.origin;
      }))];
      const coat = state.C.coat;
      const waves = [...foe.waves.values()].sort((a,b) => a.wave - b.wave);
      const peak = wave || waves.at(-1).wave;
      const glaze = coat?.types.includes(kind) && peak >= coat.from ? peak >= coat.thick ? '三釉破甲' : '双釉破甲' : '';
      $('.bp-wave-head span',pane).textContent = foe.parent ? '随母体破裂出现' : '首次出现';
      const trait = e.fly ? '飞行' : e.drain ? '首领' : e.ranged ? '远程' : e.jump ? '跳跃' : e.split ? '分裂' : e.grow ? '生长' : e.aura ? '护盾' : e.crack ? '重甲' : '地面';
      for (const p of paths) p.classList.toggle('bp-lit', active.has(p.dataset.route));
      for (const b of $$('[data-foe]',pane)) b.setAttribute('aria-pressed', String(b.dataset.foe===kind));
      $('.bp-report',pane).innerHTML = `
        <div><strong>${e.name}</strong><em>${trait}</em>${glaze?'<em>'+glaze+'</em>':''}</div>
        <div class="bp-source">${origin.join(' · ')}</div>
        <p>${advice(model, foe, wave)}</p>`;
      const waveList = $('.bp-waves',pane);
      if (waveList.dataset.kind !== kind) {
        waveList.dataset.kind = kind;
        waveList.innerHTML = waves.map(w => `
          <button data-wave="${w.wave}" aria-label="第 ${w.wave} 波，${w.count} 只，${foe.parent ? '由'+foe.parent+'裂出' : '首次出现 '+clock(w.t)}">
            <small>第${w.wave}波</small><strong>${foe.parent ? '裂出' : clock(w.t)}</strong><span>× ${w.count}</span>
          </button>`).join('');
      }
      for (const b of $$('[data-wave]', pane)) b.setAttribute('aria-pressed', String(+b.dataset.wave===wave));
    }

    function preview(reset = false) {
      const instruct = $('[data-instruct]',pane);
      if (!unit) {
        instruct.textContent = '尚未编入瓷器';
        return;
      }
      if (reset) {
        const choice = suggest(model, active, unit);
        at = choice.cell;
        face = choice.face;
        manual = false;
      }
      const area = footprint(model, active, unit, at, face);
      const valid = new Set(legal().map(key));
      const range = new Set(area.cells.map(key));
      for (const [k,tile] of tiles) {
        const here = k === key(at);
        tile.classList.toggle('bp-range', range.has(k));
        tile.classList.toggle('bp-hit', area.covered.has(k));
        if (tile.tagName === 'BUTTON') {
          tile.disabled = !valid.has(k);
          tile.tabIndex = here ? 0 : -1;
          tile.setAttribute('aria-pressed', String(here));
        }
      }
      $('.bp-marker',grid)?.remove();
      const selected = tiles.get(key(at));
      selected.insertAdjacentHTML('beforeend',`<span class="bp-marker" aria-hidden="true">
        <img src="${unit.card}" alt=""><b style="transform:rotate(${degrees[face]}deg)"><i></i></b></span>`);
      const title = P.displayName(roster[units.indexOf(unit)]);
      let text = '覆盖 ' + area.score + ' 格来路', warn = !area.score;
      if (area.medic) text = '治疗范围内 ' + area.score + ' 个部署位';
      else if (area.flying) {
        if (!area.air) text = '此器无法对空';
        else if (!area.score) text = '射程未及航线';
        else if (area.score < 20) { text = '航线覆盖不足 1 格'; warn = true; }
        else {
          text = '航线覆盖 ' + (area.score * .05).toFixed(1) + ' 格';
        }
      } else if (!area.score) text = '射程未及来路';
      $('.bp-readout',pane).innerHTML = `<strong>${gridName(at)}　${title}</strong><span class="${warn?'bp-weak':''}">${text}</span>`;
      instruct.textContent = unit.place === 'high' ? '高台' : '地面';
      for (const b of rosterButtons) b.setAttribute('aria-pressed', String(units[b.dataset.piece]===unit));
      for (const b of $$('[data-face]', pane)) b.setAttribute('aria-pressed', String(b.dataset.face===face));
    }

    function choose(cell) {
      at = cell;
      face = suggest(model, active, unit, at).face;
      manual = true;
      preview();
    }
    function close() {
      if (!pane.isConnected) return;
      window.removeEventListener('keydown', keydown, true);
      pane.remove();
      parent.inert = false;
      $('[data-plan]', parent)?.focus({preventScroll:true});
    }
    function keydown(e) {
      if (e.key === 'Escape') {
        e.preventDefault(); e.stopPropagation(); close();
        return;
      }
      if (e.key === 'Tab') {
        const targets = $$('button:enabled:not([tabindex="-1"])',pane);
        if (!pane.contains(e.target) || e.target === targets[e.shiftKey?0:targets.length-1]) {
          e.preventDefault();
          (e.shiftKey ? targets.at(-1) : targets[0]).focus({preventScroll:true});
        }
        return;
      }
      // 仅一个地图格进入 Tab 顺序，方向键可越过不可部署的地块。
      if (!e.target?.dataset?.cell) return;
      const dir = {ArrowUp:'N', ArrowDown:'S', ArrowLeft:'W', ArrowRight:'E'}[e.key];
      if (!dir) return;
      e.preventDefault();
      const [dx,dy] = model.sim.FACES[dir];
      const weight = ([x,y]) => {
        const ahead = (x-at[0])*dx + (y-at[1])*dy;
        const across = Math.abs((x-at[0])*dy - (y-at[1])*dx);
        return ahead>0 ? ahead + across*2 : Infinity;
      };
      const next = legal().sort((a,b) => weight(a)-weight(b))[0];
      if (Number.isFinite(weight(next))) {
        choose(next);
        tiles.get(key(next)).focus({preventScroll:true});
      }
    }
    pane.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (e.target === pane || b?.hasAttribute('data-return')) return close();
      if (!b || b.disabled) return;
      const data = b.dataset;
      if (data.issue != null) return BXY.UI.toast(checks[data.issue].hint, 3000);
      if (data.foe || data.wave) {
        if (data.foe) foe = foes.get(data.foe);
        wave = data.foe || wave === +data.wave ? 0 : +data.wave;
        active = activeRoutes(foe, wave);
        report();
        preview(!manual);
      } else if (data.piece != null) {
        const next = units[data.piece];
        const keep = manual && unit.place === next.place;
        unit = next;
        preview(!keep);
      } else if (data.cell) choose(data.cell.split(',').map(Number));
      else if (data.face) { manual = true; face = data.face; preview(); }
    });
    report();
    preview(true);
    parent.inert = true;
    stage.append(pane);
    window.addEventListener('keydown', keydown, true);
    $('[data-return]',pane).focus({preventScroll:true});
    return close;
  }
  BXY.TacticalMap = {inspect, activeRoutes, footprint, suggest, open};
})();
