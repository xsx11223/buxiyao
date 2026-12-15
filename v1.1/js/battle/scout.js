// 观阵只读取暂停时的快照，距离与路径沿用模拟器。空中单位的地面投影用于显示路线。
const tips={
  youshuang:'用先锋在转角挡住它，让高台瓷器一起打。',
  feihuiya:'沿航线放狙击。路上的瓷器挡不住它，术师也能补伤害。',
  dongxiabing:'先用术师破冰壳。它要占两个阻挡位，半血后走得更快。',
  suibingtuan:'倒下会分出碎冰。留足阻挡位，用范围攻击一起清。',
  suibing:'移动快，容易穿过拥挤的路口。让先锋或重装补在第二排。',
  shuangling:'金线内的地面敌人会获得冰甲。优先清掉霜铃，免得它反复补甲。',
  niwa:'第一次被挡住时会跳过前排，后面再放一件地面瓷器。',
  xu_e:'每三只入窑会丢一颗火种。雨里飞得慢，趁机用狙击或术师清群。',
  linpi:'金线内的瓷器可能被泼泥。受潮会拖慢出手，净瓶能把泥洗掉。',
  sunjiang:'没被拦住就会长节，雨里长得更快。尽早派重装截住它。',
  shimo:'石魔进窑会熄灭全部火种。夺火时集中输出，25 薪火可抵 1900 点所需伤害。'
};
const escTime=n=>Math.max(0,n).toFixed(1)+' 秒';
const amount=n=>Math.max(0,Math.ceil(n)).toLocaleString('zh-CN');
function status(f,t){
  const tags=[];
  if(f.coat){
    const {COAT,primed}=window.BXY.BattleSim,keys=primed(f,t);
    tags.push((f.coat===3?'重釉甲':'釉甲')+'减伤 '+Math.round(100*(1-COAT.pass))+'%','已中 '+keys.length+'/'+f.coat+' 色');
    for(const k of keys)tags.push((window.BXY.Porcelain.GLAZES[k]?.name||'釉')+' '+escTime(f.primes[k]-t));
  }
  if(f.channel)tags.push('夺火还剩 '+escTime(f.channel.end-t));
  if(f.shield>0 && f.shieldUntil>t)tags.push('冰甲 '+amount(f.shield)+' · '+escTime(f.shieldUntil-t));
  if(f.slowUntil>t)tags.push('减速 '+Math.round((1-f.slowMul)*100)+'% · '+escTime(f.slowUntil-t));
  if(f.stunUntil>t)tags.push('晕眩 '+escTime(f.stunUntil-t));
  if(f.blocker)tags.push(window.BXY.Porcelain.KINDS[f.blocker.u.kind].name+' 阻挡中');
  if(f.aura)tags.push('下次罩甲 '+escTime(f.auraAt-t));
  if(f.cracked)tags.push('冰壳已裂');
  if(f.fractured)tags.push('石甲已裂');
  if(f.nodes)tags.push('长到 '+f.nodes+' 节');
  if(f.jumps)tags.push('已跳越');
  if(f.wind)tags.push('投泥蓄力');
  return tags;
}
export function mountScout({stage,hud,trayHost,S,level,project,visual,ready,prepare,sfx}){
  const button=document.createElement('button');
  button.type='button'; button.textContent='观阵';button.title='暂停查看敌人和来路（V）';
  hud.querySelector('.ctl').prepend(button);
  const overlay=document.createElement('div');
  overlay.className='bx-scout';overlay.hidden=true;
  overlay.setAttribute('role','dialog');overlay.setAttribute('aria-label','暂停观阵');
  stage.append(overlay);
  const q=s=>overlay.querySelector(s);
  let foes=[],selected=0;
  const origin=id=>level.exits?.[id]?.name || (id==='fly'?'空中':'岔路');
  function forecast(){
    // 只聚合同波次、同入口、同类型、间隔小的连续组。
    const groups=[], last=new Map();
    for(const x of S.spawns.slice(S.si)){
      const k=x.wave+'-'+x.kind+'-'+x.exit;
      let g=last.get(k);
      if(!g || x.t-g.last>6){
        const coat=S.C.coat && x.wave>=S.C.coat.from && S.C.coat.types.includes(x.kind);
        g={t:x.t,name:S.C.enemies[x.kind].name+(coat?(x.wave>=S.C.coat.thick?' · 重釉甲':' · 釉甲'):''),where:origin(x.exit),n:0};
        last.set(k,g);groups.push(g);
      }
      g.n++;g.last=x.t;
    }
    for(const p of S.sprouts)if(p.state==='idle'||p.state==='warn')groups.push({t:p.t,name:'冒笋',where:'踩住笋点'});
    for(const r of S.rain)if(r.st<2)groups.push({t:r.t,name:'春雨',where:'持续 '+r.dur+' 秒'});
    return groups.sort((a,b)=>a.t-b.t).slice(0,3).map(x=>
      `<div><i>${Math.ceil(Math.max(0,x.t-S.t))} 秒后</i><b>${x.name}${x.n?' ×'+x.n:''}</b><span>${x.where}</span></div>`
    ).join('')||'<p>所有来敌均已出发。</p>';
  }
  const screen=(x,z)=>project(x,.05,z).map(n=>n.toFixed(1)).join(',');
  function chart(f){
    const coords=[];
    for(let i=f.s;i<f.path.L;i+=.12) coords.push(screen(...f.path.at(i)));
    coords.push(screen(...f.path.at(f.path.L)));
    const r=f.ranged?.range||f.aura?.r;
    const ring=[];
    if(r)for(let i=0;i<96;i++){
      const a=Math.PI*2*i/96;
      ring.push(screen(f.pos[0]+Math.cos(a)*r,f.pos[1]+Math.sin(a)*r));
    }
    return `<svg width="100%" height="100%">
      ${r?`<polygon points="${ring.join(' ')}" stroke="#ffcc70" stroke-width="3" fill="#ffb82e" fill-opacity=".14"/>`:''}
      <polyline points="${coords.join(' ')}" stroke="#152c35" stroke-width="7" fill="none" opacity=".68"/>
      <polyline points="${coords.join(' ')}" stroke="#a4ffde" stroke-dasharray="12 7" stroke-width="4" fill="none"/>
    </svg>`;
  }
  function draw(){
    const f=foes[selected], focus=f&&S.C.enemies[f.kind];
    const r=f?.ranged?.range||f?.aura?.r;
    const unitInfo=f?`<img src="assets/ui/enemy/${f.kind}.webp" alt="">
        <div class="sc-main">
        <h3>${focus.name} <small>${f.fly?'飞行':f.block+' 个阻挡位'}　距窑门 ${(f.path.L-f.s).toFixed(1)} 格${r?'　'+(f.aura?'罩甲':'投泥')+'半径 '+r+' 格':''}</small></h3>
        <div class="sc-panel">生命 <b>${amount(f.hp)} / ${amount(f.maxhp)}</b>　攻击 <b>${f.atk}</b>　防御 <b>${f.def}</b>　法抗 <b>${f.res}</b></div>
        <p>${f.coat?(f.coat===3?'三':'两')+'种釉色在 3 秒内命中，或用添柴攻击、伤害大招直接破甲。':tips[f.kind]||''}</p>
        <aside>${status(f,S.t).join('　')||'行进中'}</aside></div>`:
      '<div class="sc-main"><h3>路上暂时没有敌人</h3><p>先看下一批从哪里来，想好高台的朝向。</p></div>';
    // 同一格可能叠有数只敌人。把编号分散到相邻行，细线仍指向实际位置。
    const marks=[], ties=[];
    const points=foes.map((x,i)=>{
      const [sx,sy]=visual(x);
      let left,top;
      for(let j=0;j<60;j++){
        left=Math.max(24,Math.min(stage.clientWidth-24,sx+(j<5?0:Math.cos(2.4*j)*20*Math.sqrt(j))));
        top=Math.min(stage.clientHeight-237,Math.max(90,sy-28+(j<5?-41*j:Math.sin(2.4*j)*20*Math.sqrt(j))));
        if(!marks.some(p=>Math.hypot(p[0]-left,p[1]-top)<40))break;
      }
      marks.push([left,top]);
      ties.push('<line x1="'+left+'" x2="'+sx+'" y1="'+top+'" y2="'+sy+'" stroke="'+(i===selected?'#a4ffde':'#fff6cd99')+'" stroke-width="2"/>');
      return `<button data-foe="${i}" style="left:${left}px;top:${top}px" class="sc-dot ${i===selected?'focus':''}" aria-label="查看${S.C.enemies[x.kind].name}">${i+1}</button>`;
    }).join('');
    overlay.innerHTML=`${f?chart(f):''}<svg width="100%" height="100%">${ties.join('')}</svg>${points}
      <div class="sc-top"><strong>观阵 · 已暂停</strong><span>点数字查看　青线是剩余路线</span><button data-resume>继续战斗　▶</button></div>
      <footer>
        <div class="sc-step"><button data-step="-1" aria-label="上一个敌人">‹</button>
          <span>${f?selected+1:0} / ${foes.length}</span><button data-step="1" aria-label="下一个敌人">›</button></div>
        ${unitInfo}
        <div class="sc-next"><h4>接下来</h4>${forecast()}</div>
      </footer>`;
  }
  function open(){
    if(!overlay.hidden||!ready())return;
    prepare();
    foes=S.foes.slice().sort((a,b)=>a.path.L-a.s-(b.path.L-b.s));
    selected=Math.max(0,foes.findIndex(f=>f.channel||f.ranged||f.aura));
    stage.classList.add('scouting');trayHost.style.visibility='hidden';
    overlay.hidden=false;draw();q('[data-resume]').focus({preventScroll:true});sfx('flip');
  }
  function close(){
    if(overlay.hidden)return;
    overlay.hidden=true;overlay.replaceChildren();stage.classList.remove('scouting');
    trayHost.style.visibility='';foes=[];button.focus({preventScroll:true});
  }
  function move(n){
    if(!foes.length)return;
    selected=(selected+n+foes.length)%foes.length;draw();
  }
  button.onclick=open;
  overlay.addEventListener('pointerdown',e=>e.stopPropagation());
  overlay.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.hasAttribute('data-resume'))close();
    else if(b.dataset.step)move(+b.dataset.step);
    else if(b.dataset.foe!=null){selected=+b.dataset.foe;draw();}
  });
  function key(e){
    if(overlay.hidden){
      if(e.code!=='KeyV'||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return false;
      open();return !overlay.hidden;
    }
    if(!e.repeat && ['KeyV','Escape','Space'].includes(e.code))close();
    else if(e.code==='ArrowLeft')move(-1);
    else if(e.code==='ArrowRight')move(1);
    else if(e.code==='Tab'){q('[data-resume]').focus();e.preventDefault();}
    return true;
  }
  return {get active(){return !overlay.hidden;},key,close};
}
