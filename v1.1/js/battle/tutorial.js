// 1-1 战斗引导。波次由战斗循环冻结，部署与选朝向沿用实战操作。
const STEPS = [
  { kind:'field', text:'怪从左边村口来。拦在路上，别让它们进右边的<em>窑门</em>。上方火苗全灭就输了。' },
  { kind:'ground',cell:[7,3],face:'W',roles:['vanguard','guard'] },
  { kind:'high',cell:[6,2],face:'S',roles:['sniper','caster'] },
  { kind:'finish',text:'两件瓷器会自动出手。<em>左下角薪火</em>会慢慢增加，够了就能再放瓷器。' }
];

const STYLE = `
.bx-guide{position:absolute;inset:0;z-index:40;pointer-events:none;color:#f4f0e8;font-family:"LXGW WenKai","ZCOOL XiaoWei",serif}
.bx-guide-running .bx-hud .ctl,.bx-guide-running .bx-hud .top,.bx-guide-running .bx-hud .dp{z-index:41}
.bx-guide-svg,.bx-guide-hit{position:absolute;inset:0;width:100%;height:100%}
.bx-guide-hit{pointer-events:auto;cursor:pointer}
.bx-guide-svg{pointer-events:none}
.bx-guide-shade{fill:#060b18;opacity:.52}
.bx-guide.is-practice .bx-guide-shade{opacity:.34;transition:opacity .22s}
.bx-guide.is-placing .bx-guide-shade{opacity:.20}
.bx-guide:not(.is-focus) .bx-guide-focus,.bx-guide:not(.is-practice) .bx-guide-practice{display:none}
.bx-guide-head{position:absolute;left:40px;right:40px;top:62px;display:flex;align-items:center;gap:12px}
.bx-guide-portrait{box-sizing:border-box;position:relative;flex:none;width:104px;height:104px;overflow:hidden;border:1px solid #caa56e;border-radius:6px;
  background:radial-gradient(ellipse at 50% 25%,#385473,#101d34);box-shadow:0 5px 20px #050d22a6}
.bx-guide-portrait img{display:block;width:100%;height:100%;object-fit:cover}
.bx-guide-portrait img[hidden]{display:none}
.bx-guide-portrait::after{content:"";position:absolute;inset:3px;border:1px solid #a7cef765;border-radius:3px;pointer-events:none}
.bx-guide-stamp{position:absolute;top:50%;left:50%;transform:translate(-50%,-56%);color:#ffdea4;border:1px solid #e0bc82;
  border-radius:5px;padding:5px 10px;font:36px/1 "Ma Shan Zheng","ZCOOL XiaoWei",serif;box-shadow:inset 0 0 0 2px #e0bc8240}
.bx-guide-name{position:absolute;left:5px;bottom:5px;padding:3px 5px;border-radius:2px;color:#ffe3b0;background:#0c1629d9;font-size:11px;line-height:1}
.bx-guide-bar{box-sizing:border-box;display:flex;align-items:center;gap:16px;width:max-content;
  min-width:min(440px,100% - 116px);max-width:min(660px,100% - 116px);min-height:62px;padding:13px 17px;border:1px solid #8ab3ce66;
  border-left:2px solid #e8b873;border-radius:5px;background:linear-gradient(115deg,#162640f5,#0b1529e6);
  backdrop-filter:blur(10px);box-shadow:0 8px 24px #050d2280,inset 0 1px #d1e6ff18}
.bx-guide-copy{flex:1;margin:0;font-size:21px;line-height:1.43;text-wrap:pretty}
.bx-guide-copy strong{color:#63c8ff;font-weight:700}
.bx-guide-copy em{color:#ffd27a;font-style:normal;font-weight:700}
.bx-guide button{font-family:inherit;pointer-events:auto;cursor:pointer}
.bx-guide-next{position:absolute;bottom:186px;left:50%;transform:translateX(-50%);white-space:nowrap;
  border:0;background:none;color:#fff2d8;padding:10px 16px;text-shadow:0 2px 6px #10182d;font-size:17px}
.bx-guide-next.is-start{border:1px solid #e8b878;border-radius:4px;background:#182740e8;color:#ffe0a0;
  padding:11px 30px;font-size:20px;box-shadow:0 0 18px #ffbb522e,inset 0 0 10px #f9bf501a}
.bx-guide-next:hover{color:#fff}
.bx-guide-entry{position:absolute;transform:translate(-50%,-100%);white-space:nowrap;color:#d4eaff;font-size:15px;
  text-shadow:0 1px 5px #050d1a,0 1px 10px #050d1a}
.bx-guide-entry::before{content:"";display:inline-block;width:5px;height:5px;margin:0 8px 2px 0;rotate:45deg;background:#83c8f3;box-shadow:0 0 8px #63c8ff}
.bx-guide-focus-halo{filter:drop-shadow(0 0 10px #65c8ff) drop-shadow(0 0 4px #a9e6ff)}
.bx-guide-ticks{transform-origin:0 0;animation:bxGuideOrbit 32s linear infinite}
.bx-guide-card{outline:2px solid #ffda84;outline-offset:3px;border-radius:48px 48px 8px 8px;animation:bxGuideCard 1.35s ease-in-out infinite alternate}
.bx-guide-cell{filter:drop-shadow(0 0 7px #ffb44b)}
.bx-guide-trace{filter:drop-shadow(0 0 5px #f7a331);transition:opacity .18s}
.bx-guide-pointer{filter:drop-shadow(0 2px 4px #382218) drop-shadow(0 0 4px #ffd27a)}
.bx-guide.is-placing .bx-guide-trace{opacity:.3}
.bx-guide[data-phase="face"] .bx-guide-practice,.bx-guide[data-phase="face"] .bx-guide-svg{display:none}
.bx-guide-running .bx-dir button.best{background:#bd591d;box-shadow:0 0 0 3px #ffda82,0 0 25px #faac52}
.bx-guide-running .bx-dir button:disabled{opacity:.34;cursor:default}
.bx-guide-running .tcard:not(.bx-guide-card){pointer-events:none;opacity:.54}
.bx-guide-running .bx-skill{pointer-events:none}
.bx-guide-running .bx-guide-card{cursor:pointer}
.bx-guide-running .bx-guide-copy{font-size:24px}
.bx-guide-run-note{position:absolute;inset:0;z-index:39;pointer-events:auto;background:#07111f63;color:#faefdb}
.bx-guide-run-note .bx-guide-head{top:68px;left:50%;right:auto;transform:translateX(-50%);width:max-content}
.bx-guide-run-note .bx-guide-bar{pointer-events:none}
.bx-guide-run-note .bx-guide-next{color:#fff1d3;border:1px solid #ffda8d;padding:12px 26px;border-radius:26px;background:#182740f5}
.bx-battle[data-training] .bx-guide-run-note.picking .bx-coach-spot{pointer-events:none}
.bx-battle[data-training] .bx-hud .ctl{pointer-events:none}
.bx-guide-run-note .bx-guide-bar{max-width:1060px}
.bx-guide-run-note button{font:inherit;pointer-events:auto;cursor:pointer}
.bx-coach-spot{position:absolute;transform:translate(-50%,-50%);width:110px;height:110px;border:3px solid #ffce75;border-radius:50%;background:transparent;box-shadow:0 0 24px #ffb0478c,inset 0 0 18px #ffb0473b}
.bx-coach-spot span{position:absolute;top:110%;left:50%;transform:translateX(-50%);padding:7px 18px;white-space:nowrap;border-radius:18px;background:#112038ed;color:#ffe6a6;font-size:19px}
.bx-guide-run-note.picking{pointer-events:none;background:none}
.bx-guide-run-note.picking .bx-guide-head{top:auto;bottom:194px}
.bx-battle[data-training] .bx-pop .details>div:not(:first-child),.bx-battle[data-training] .bx-pop .ult-box{display:none}
.bx-battle[data-training] .bx-pop{grid-template-columns:234px}
.bx-battle[data-training] .bx-pop .details{width:100%}
.bx-battle[data-training] .bx-pop .details small{display:none}
.bx-battle[data-training] .tray,.bx-battle[data-training] .bx-skill{pointer-events:none}
.bx-battle[data-training] .bx-pop button:not(.stoke){display:none}
.bx-battle[data-training] .bx-pop .stoke{grid-column:1/-1;width:100%;outline:2px solid #ffd691;background:#a84b20;color:#fff6dc}
@keyframes bxGuideOrbit{to{transform:rotate(360deg)}}
@keyframes bxGuideCard{from{box-shadow:0 0 8px #eaaa4e}to{box-shadow:0 0 21px #ffce71}}
@media(prefers-reduced-motion:reduce){.bx-guide-ticks,.bx-guide-card{animation:none}}
`;

let guideId = 0;

export function shouldShowTutorial(levelId, forced, query, save) {
  if (levelId !== '1-1') return false;
  if (forced || query.get('tutorial') === '1') return true;
  return !save?.data?.flags?.battleGuide11 && !save?.data?.levels?.['1-1']?.cleared;
}

export function mountTutorial({ root, stage, map, S, Sim, tray, tileH, toScreen, isPlacing, choosingFace, save, onFinish }) {
  const mask = `bx-guide-mask-${++guideId}`;
  const ui = document.createElement('div');
  ui.className = 'bx-guide';
  ui.innerHTML = `<style>${STYLE}</style>
    <svg class="bx-guide-svg" aria-hidden="true" preserveAspectRatio="none">
      <defs>
        <mask id="${mask}" x="0" y="0" width="100%" height="100%" maskUnits="userSpaceOnUse">
          <rect width="100%" height="100%" fill="white"/>
          <circle class="bx-guide-focus bx-guide-hole" fill="black"/>
          <g class="bx-guide-practice" fill="black">
            <rect class="bx-guide-card-hole" rx="9"/>
            <polygon class="bx-guide-cell-hole"/>
          </g>
        </mask>
      </defs>
      <rect class="bx-guide-shade" width="100%" height="100%" mask="url(#${mask})"/>
      <g class="bx-guide-focus bx-guide-focus-pos" fill="none">
        <circle class="bx-guide-focus-halo" r="96" stroke="#70caff" stroke-opacity=".65" stroke-width="4"/>
        <circle r="96" stroke="#dbf5ff" stroke-width="1.6"/>
        <circle r="108" stroke="#7eb5dc" stroke-opacity=".55" stroke-width="1"/>
        <g class="bx-guide-ticks" stroke="#fadd9f">
          <circle r="113" stroke-width="4" stroke-dasharray="1 7.07" opacity=".78"/>
          <circle r="120" stroke-width="1.5" stroke-dasharray="18 170.5" opacity=".7"/>
        </g>
      </g>
      <g class="bx-guide-practice">
        <polygon class="bx-guide-cell" fill="#ffd27a" fill-opacity=".29" stroke="#ffe3a2" stroke-width="2"/>
        <g class="bx-guide-trace">
          <line class="bx-guide-beam" stroke="#ffbc4f" stroke-width="4" stroke-linecap="round"/>
          <line class="bx-guide-core" stroke="#fff2bd" stroke-width="1.25"/>
          <circle class="bx-guide-arrival" fill="none" stroke="#fff0b3" stroke-width="2"/>
          <path class="bx-guide-pointer" d="M0 0L-30 -10L-23 0L-30 10Z" fill="#fff" stroke="#79532d" stroke-width="1.5" stroke-linejoin="round"/>
        </g>
        <g class="bx-guide-cell-ring" fill="none" stroke="#ffdf87" stroke-width="2.5">
          <ellipse rx="25" ry="15"/>
          <ellipse rx="30" ry="19" stroke-width="1" stroke-dasharray="3 5"/>
        </g>
      </g>
    </svg>
    <div class="bx-guide-entry" hidden>寒潮入口</div>
    <div class="bx-guide-hit" aria-hidden="true" hidden></div>
    <section class="bx-guide-head" aria-label="战斗引导">
      <div class="bx-guide-portrait">
        <span class="bx-guide-stamp" hidden aria-hidden="true">周</span>
        <img alt=""><span class="bx-guide-name">周守诚</span>
      </div>
      <div class="bx-guide-bar">
        <p class="bx-guide-copy" aria-live="polite"></p>

      </div>
    </section>
    <button class="bx-guide-next" type="button"></button>`;
  const $ = selector => ui.querySelector(selector);
  const portrait = $('.bx-guide-portrait img');
  portrait.addEventListener('error', () => {
    portrait.hidden = true;
    $('.bx-guide-stamp').hidden = false;
  }, { once: true });
  portrait.src = 'assets/ui/npc/zhou_shoucheng.webp';
  root.classList.add('bx-guide-running');
  root.append(ui);

  const copy = $('.bx-guide-copy'), hit = $('.bx-guide-hit'), next = $('.bx-guide-next');
  const svg = $('.bx-guide-svg'), entry = $('.bx-guide-entry'), hole = $('.bx-guide-hole'), focus = $('.bx-guide-focus-pos');
  const cardHole = $('.bx-guide-card-hole'), cellHole = $('.bx-guide-cell-hole'), cellShape = $('.bx-guide-cell');
  const ring = $('.bx-guide-cell-ring'), pointer = $('.bx-guide-pointer'), arrival = $('.bx-guide-arrival');
  const lines = [$('.bx-guide-beam'), $('.bx-guide-core')];
  const cards = new Map(S.team.map((u, i) => [u.uid, tray.el.children[i]]));
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const P=window.BXY.Porcelain;
  const pair=window.BXY.Firing.openingPair(S.team);
  const faceWords={W:'向左',S:'向下',N:'向上',E:'向右'};
  let phase='';
  function instruct(){
    if(!target)return;
    const state=choosingFace()?'face':isPlacing()?'tile':'card';
    if(state===phase)return;
    phase=state;ui.dataset.phase=state;
    const name=P.displayName(S.units[target.uid].u),ground=STEPS[step].kind==='ground';
    const where=ground?'路上的亮格':'高台上的亮格';
    if(state==='card')copy.innerHTML=(ground?'先挡怪':'再放远程')+'。点底部发光的<em>'+name+'</em>，再点'+where+'。';
    if(state==='tile')copy.innerHTML='<em>'+name+'</em>已选中。点箭头指的'+where+'，放到这里。';
    if(state==='face')copy.innerHTML='点金色的<em>'+faceWords[target.face]+'箭头</em>。'+(ground?'朝向来怪的方向，先拦住它们。':'让攻击范围盖住前排，两种釉色才能打到同一只。');
  }
  let step = 0, target = null, lastGround = null, active = true, paused = false;
  let started = 0, pausedAt = 0, viewWidth = 0, viewHeight = 0;

  function clearTarget() {
    target?.card?.classList.remove('bx-guide-card');
    target = null;
  }

  function findTarget(lesson) {
    const place = lesson.kind;
    if (S.wares.length >= S.C.deployMax || S.wares.some(w => w.place === place)) return null;
    const ready = S.team.filter(u => u.place === place && S.units[u.uid].state === 'ready' && Sim.costOf(S, u.uid) <= S.C.dpMax);
    const preferred = ready.filter(u => lesson.roles.includes(u.role));
    const different=place==='high'&&lastGround?preferred.filter(u=>u.glaze!==lastGround.u.glaze):[];
    const u = ready.find(v=>v.uid===pair[place==='ground'?0:1]?.uid) || (different.length?different:preferred.length ? preferred : ready).sort((a, b) => Sim.costOf(S, a.uid) - Sim.costOf(S, b.uid))[0];
    if (!u) return null;
    const cells = Sim.deployCells(S, u.uid);
    const recommended = map.TUTORIAL?.[`${place}Cell`] || lesson.cell;
    const cell = cells.find(c => c[0] === recommended[0] && c[1] === recommended[1]) || cells[0];
    return cell ? { uid: u.uid, cell, face: map.TUTORIAL?.[`${place}Face`] || lesson.face, card: cards.get(u.uid) } : null;
  }

  function showStep() {
    clearTarget();
    let lesson = STEPS[step];
    while (lesson.cell) {
      target = findTarget(lesson);
      if (target) break;
      lesson = STEPS[++step];
    }
    ui.classList.toggle('is-focus', !target);
    ui.classList.toggle('is-practice', !!target);
    ui.classList.remove('is-placing');
    hit.hidden = next.hidden = !!target;
    entry.hidden = lesson.kind !== 'field' || !map.S;
    next.classList.toggle('is-start', lesson.kind === 'finish');
    next.textContent = lesson.kind === 'finish' ? '开始守窑' : '点击画面任意处继续 ▸';
    phase='';ui.dataset.step=lesson.kind;delete ui.dataset.phase;
    copy.innerHTML = lesson.text||'';
    if(lesson.kind==='finish'){
      const a=lastGround?.u,b=S.wares.find(w=>w.place==='high')?.u;
      if(a&&b&&a.glaze!==b.glaze&&b.role!=='medic'){
        copy.innerHTML='<em>'+P.displayName(a)+'</em>拦怪，<em>'+P.displayName(b)+'</em>一起打。左下薪火会自己涨，够了就能再放。';
      }
    }
    if (target) {
      const cost = Sim.costOf(S, target.uid);
      if (S.dp < cost) {
        S.log?.push({op:'tutorial',tick:Math.round(S.t*20),cost});
        S.dp = cost;
        tray.setFire(Math.floor(S.dp));
      }
      target.card?.classList.add('bx-guide-card');
    }
    started = performance.now();
    tick(started);
  }

  function destroy() {
    if (!active) return;
    active = false;
    clearTarget();
    root.classList.remove('bx-guide-running');
    ui.remove();
  }

  function finish() {
    if (!active) return;
    destroy();
    onFinish();
  }

  function advance() {
    if (STEPS[step].kind === 'finish') finish();
    else { step += 1; showStep(); }
  }

  function tick(now) {
    if (!active || paused) return;
    instruct();
    const rootRect = root.getBoundingClientRect(), stageRect = stage.getBoundingClientRect();
    const width = root.clientWidth, height = root.clientHeight;
    const stageWidth = stage.clientWidth, stageHeight = stage.clientHeight;
    if (!rootRect.width || !rootRect.height || !stageWidth || !stageHeight) return;
    const cardRect = target?.card?.getBoundingClientRect();
    const scaleX = width / rootRect.width, scaleY = height / rootRect.height;
    const local = (x, y) => [(x - rootRect.left) * scaleX, (y - rootRect.top) * scaleY];
    // 3D 点先从 .bx-stage 的布局坐标转到视口，再和卡片 DOMRect 一起还原为引导 SVG 的坐标。
    const project = (x, y, z) => {
      const [sx, sy] = toScreen(x, y, z);
      return local(stageRect.left + sx * stageRect.width / stageWidth, stageRect.top + sy * stageRect.height / stageHeight);
    };
    if (width !== viewWidth || height !== viewHeight) {
      svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
      viewWidth = width; viewHeight = height;
    }
    if (target) {
      const [x, z] = target.cell, y = tileH(target.cell);
      const [tx, ty] = project(x + 0.5, y, z + 0.5);
      const points = [[0.06, 0.06], [0.94, 0.06], [0.94, 0.94], [0.06, 0.94]]
        .map(([dx, dz]) => project(x + dx, y, z + dz).join(',')).join(' ');
      cellShape.setAttribute('points', points);
      cellHole.setAttribute('points', points);
      const elapsed = now - started, still = reduceMotion.matches;
      const beat = still ? 0.5 : 0.5 + 0.5 * Math.sin(elapsed * 0.006);
      ring.setAttribute('transform', `translate(${tx} ${ty}) scale(${0.9 + 0.16 * beat})`);
      ring.setAttribute('opacity', 0.68 + 0.32 * beat);
      ui.classList.toggle('is-placing', isPlacing());
      if (!cardRect) return;
      const [cx, cy] = local(cardRect.left + cardRect.width / 2, cardRect.top + cardRect.height / 2);
      const [cardX, cardY] = local(cardRect.left, cardRect.top);
      cardHole.setAttribute('x', cardX - 5); cardHole.setAttribute('y', cardY - 5);
      cardHole.setAttribute('width', cardRect.width * scaleX + 10);
      cardHole.setAttribute('height', cardRect.height * scaleY + 10);
      for (const line of lines) {
        line.setAttribute('x1', cx); line.setAttribute('y1', cy);
        line.setAttribute('x2', tx); line.setAttribute('y2', ty);
      }
      const cycle = elapsed % 2000, t = still ? 0.68 : Math.min(1, cycle / 1380);
      const progress = t * t * (3 - 2 * t);
      const angle = Math.atan2(ty - cy, tx - cx) * 180 / Math.PI;
      pointer.setAttribute('transform', `translate(${cx + (tx - cx) * progress} ${cy + (ty - cy) * progress}) rotate(${angle})`);
      pointer.setAttribute('opacity', t < 1 ? 1 : Math.max(0, 1 - (cycle - 1380) / 180));
      const ripple = Math.max(0, Math.min(1, (cycle - 1380) / 470));
      arrival.setAttribute('cx', tx); arrival.setAttribute('cy', ty);
      arrival.setAttribute('r', 7 + 31 * ripple);
      arrival.setAttribute('opacity', still || t < 1 ? 0 : 1 - ripple);
      return;
    }

    const field = STEPS[step].kind === 'field';
    const ware = S.wares.includes(lastGround) ? lastGround : S.wares[0];
    const cell = field ? map.G : ware?.cell;
    focus.style.visibility = cell ? '' : 'hidden';
    if (cell) {
      const [sx, sy] = project(cell[0] + 0.5, field ? 0.45 : tileH(cell) + 0.35, cell[1] + 0.5);
      const radius = (field ? 88 : 68) * Math.min(1, stageWidth / 1600);
      hole.setAttribute('cx', sx); hole.setAttribute('cy', sy); hole.setAttribute('r', radius);
      focus.setAttribute('transform', `translate(${sx} ${sy}) scale(${radius / 100})`);
    } else hole.setAttribute('r', 0);
    if (!entry.hidden) {
      const [sx, sy] = project(map.S[0] + 0.5, 0.42, map.S[1] + 0.5);
      entry.style.left = `${Math.max(56, sx)}px`;
      entry.style.top = `${sy}px`;
    }
  }

  next.onclick = hit.onclick = advance;

  showStep();

  return {
    get active() { return active; },
    accepts(uid,cell) {
      if(!active)return true;
      return !!target && uid===target.uid && (!cell||cell.every((v,i)=>v===target.cell[i]));
    },
    deployed(w) {
      if (!active) return;
      if (w.place === 'ground') lastGround = w;
      if (!target) return;
      if (w.place === STEPS[step].kind) advance();
      else if (S.dp < Sim.costOf(S, target.uid) || S.wares.length >= S.C.deployMax) showStep();
    },
    recommendedFace(cell, place) {
      if (target && place === STEPS[step].kind && cell[0] === target.cell[0] && cell[1] === target.cell[1]) return target.face;
    },
    setPaused(value) {
      if (!active || value === paused) return;
      paused = ui.hidden = value;
      if (paused) pausedAt = performance.now();
      else started += performance.now() - pausedAt;
    },
    tick,
    destroy
  };
}
// 两次只在敌人真正出现时停下。添柴仍调用战斗里的同一个按钮、消耗与冷却。
export function armorLesson({stage,root,Sim,S,project,tileH,open,save,tip}){
  let panel=null,seenPair=false,seenGold=false,confirmed=false;
  const P=window.BXY.Porcelain;
  function clear(){
    panel?.remove();panel=null;delete root.dataset.training;
  }
  function complete(){
    if(confirmed)return;
    confirmed=true;
    if(save?.mut)save.mut(d=>{d.flags.battleGuide11=true;});
  }
  function spot(at,word,caption,button,act){
    panel=document.createElement('div');
    panel.className='bx-guide-run-note';
    panel.innerHTML='<style>'+STYLE+'</style><div class="bx-guide-head"><div class="bx-guide-bar"><p class="bx-guide-copy" aria-live="polite">'+caption+'</p></div></div>'+
      '<button class="bx-coach-spot" style="left:'+at[0]+'px;top:'+at[1]+'px"><span>'+word+'</span></button>';
    if(button)panel.insertAdjacentHTML('beforeend','<button class="bx-guide-next">'+button+'</button>');
    for(const b of panel.querySelectorAll('button'))b.onclick=act;
    stage.append(panel);
  }
  function update(){
    if(panel||S.over||seenGold)return;
    const blue=S.foes.find(f=>f.coat===2&&f.pos[0]>1.6);
    if(!seenPair&&blue){
      seenPair=true;root.dataset.training='pair';
      const [a,b]=window.BXY.Firing.openingPair(S.wares.map(w=>w.u));
      const match=a&&b&&a.glaze!==b.glaze;
      const cue=match?P.displayName(a)+'和'+P.displayName(b)+'已经就位，看看它们怎么合击。':'在路口再放一种釉色的攻击瓷器。净瓶只治疗。';
      spot(project(blue.pos[0],.45,blue.pos[1]),'两色破甲','小盾会挡伤害。<em>3 秒内用两种颜色打中同一只</em>就能破甲。'+cue,'继续，看它破甲',clear);
      return;
    }
    const w=S.wares.find(x=>x.role!=='medic'&&Sim.canStoke(S,x)&&S.foes.some(f=>f.coat===3&&x.rngSet.has(f.cell.join(','))));
    if(!w)return;
    seenGold=true;root.dataset.training='select';
    const pos=project(w.pos[0],tileH(w.cell)+.4,w.pos[1]),name=P.displayName(w.u);
    spot(pos,'点这里 · '+name,'金边盾需要<em>三种颜色</em>。现在试试另一招。怪已进射程，点发光的<em>'+name+'</em>。','',()=>{
      if(!panel||panel.classList.contains('picking'))return;
      root.dataset.training='stoke';
      panel.classList.add('picking');
      panel.querySelector('.bx-coach-spot').hidden=true;
      panel.querySelector('.bx-guide-copy').innerHTML='点金框里的<em>添柴破甲</em>。花 '+Sim.STOKE.cost+' 薪火，接下来 '+Sim.STOKE.dur+' 秒，它单独打也能破甲。';
      open(w);
      stage.querySelector('.bx-pop .stoke')?.focus({preventScroll:true});
    });
  }
  let praised=false;
  return {update,get active(){return !!panel;},destroy:clear,
    stoked(){if(root.dataset.training==='stoke'){clear();complete();tip('火','添柴成功','看它出手，带盾的敌人也能被它一击破甲。',3.6);}},
    broke(e){
      if(!praised&&e.source==='pair'){praised=true;tip('合','合击破甲','小盾消失了！让不同颜色守同一路口，就能持续破甲。',3.6);}
    },
    end(win){if(win)complete();clear();}
  };
}
