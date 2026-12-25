// 同一座陶阳里。灯、铃和两岸灯火只由已完成的关卡决定。
(() => {
  'use strict';
  const U=BXY.UI, { $, $$, go, pt, sfx, toast, anim }=U;
  const P=BXY.Porcelain, A=KilnArchive;
  const C=BXY.Courtyard={};
  const svg=(body,view='0 0 32 32')=>`<svg aria-hidden="true" class="icon" viewBox="${view}">${body}</svg>`;
  const fireSign=svg('<path stroke="none" fill="currentColor" d="M16 1C18 10 4 13 6 23Q7 29 14 31Q10 26 15 18Q19 26 18 31C32 28 28 15 24 12Q24 18 21 19Q23 9 16 1Z"/>');
  // 铜铃和火苗均在现有画面上绘制，不依赖网络图片或视频。
  const bell=`<button class="yard-bell" data-bell aria-label="守窑铃 · 封窑的钟声" title="封窑的钟声">
    <svg viewBox="0 0 86 245" aria-hidden="true">
      <defs>
        <linearGradient id="bell-alloy">
          <stop stop-color="#34231d"/><stop offset=".17" stop-color="#865430"/>
          <stop offset=".41" stop-color="#ffdf88"/><stop offset=".57" stop-color="#b78341"/>
          <stop offset=".86" stop-color="#523524"/><stop offset="1" stop-color="#ca8e3d"/>
        </linearGradient>
        <linearGradient id="bell-thread"><stop stop-color="#5b180e"/><stop offset=".5" stop-color="#e83d18"/><stop offset="1" stop-color="#771408"/></linearGradient>
      </defs>
      <g fill="none" stroke-linejoin="round">
        <path stroke="#331a13" stroke-width="5" d="M43 0v86"/>
        <path stroke="#f58744" stroke-width="1" d="M42 1v81"/>
        <path stroke="url(#bell-thread)" stroke-width="4" d="M43 43 32 54l11 11 11-11-11-11Zm0 5-7 6 7 6 7-6Z"/>
        <path stroke="url(#bell-alloy)" stroke-width="5" d="M34 99V84a9 9 0 0 1 18 0v15"/>
      </g>
      <g fill="url(#bell-alloy)" stroke="#6b3c1d" stroke-width="1.2">
        <path d="M11 135Q20 129 21 111C21 80 65 80 65 111Q66 129 75 135Q45 151 11 135Z"/>
        <path d="M19 121Q43 129 67 121L66 116Q43 123 20 116Z"/>
        <path d="M20 109Q42 113 66 109V106Q42 110 20 106Z"/>
        <ellipse cx="43" cy="136" rx="33" ry="7" fill="#291919" stroke="#e4af61" stroke-width="3"/>
        <circle cx="43" cy="140" r="7"/>
        <path d="M43 146v40" stroke="#982c16" stroke-width="3"/>
        <path d="M43 170Q34 184 34 231l5-12 2 20 3-21 4 18 1-13 4 6Q53 182 43 170Z" fill="url(#bell-thread)" stroke="none"/>
        <circle cx="43" cy="167" r="6" fill="#b51f0d"/><rect x="37" y="174" width="12" height="7" rx="2"/>
      </g>
    </svg></button>`;
  // 灯体、檐角与题字保留画师的笔迹。只在真实灯芯、江面和窗棂处添光。
  const lamp='<button class="yard-lamp" data-lamp title="铜红灯笼尊" aria-label="周守诚点亮的铜红灯笼尊"></button>';
  const lights=(points)=>points.map(([x,y],i)=>
    `<i style="left:${x}px;top:${y}px;animation-delay:-${i*.43}s"></i>`).join('');
  const near=lights([[329,517],[414,522],[713,526],[807,515],[922,506],[991,527],[1025,526]]);
  const far=lights([[790,484],[822,481],[869,487],[927,461],[1235,419],[1271,412]]);
  function air(spring){
    const glints=Array.from({length:28},(_,i)=>{
      const x=[514,1142,705,985][i%4]+(i*37%101)-45;
      return `<i style="left:${x}px;top:${561+i*31%93}px;width:${10+i*13%41}px;animation-delay:-${i*.39}s"></i>`;
    }).join('');
    const petals=Array.from({length:spring?16:6},(_,i)=>
      `<b style="left:${180+i*193%415}px;top:${89+i*149%186}px;--drift:${136+i*27%178}px;animation-duration:${11+i%6}s;animation-delay:-${i*2.58}s"></b>`).join('');
    return `<div class="yard-air" aria-hidden="true">${glints}${petals}</div>`;
  }
  function state() {
    const d=BXY.Save.data;
    const bell=A.attained('1-3'), lamp=!!d.levels['1-3']?.cleared;
    const guard=U.LEVELS.every(l=>d.levels[l.id]?.cleared);
    const mother=A.attained('1-9'), peaks=A.attained('2-9');
    return {lamp,bell,guard,mother,peaks,spring:guard&&peaks};
  }
  C.state=state;
  function guardPath(d,fired) {
    if(!fired.length){
      const pack=!d.gacha.firstTenDone || !d.porcelains.length;
      return {dest:pack?'gacha':'kiln',detail:pack?'烧瓷布阵':'首窑 · 装匣施釉',params:{}};
    }
    const levels=U.LEVELS, cleared=levels.every(l=>d.levels[l.id]?.cleared);
    const exam=cleared && levels.find(l=>BXY.Ordeal.unlocked(d,l.id) && !d.ordeals[l.id]?.cleared);
    const pending=cleared && levels.find(l=>d.levels[l.id].stars<3);
    const levelId=exam?.id || pending?.id || U.levelNow();
    const L=U.level(levelId),mode=exam?'ordeal':'normal';
    return {dest:'stages',params:{mode,chapter:U.chapterOf(levelId).id},levelId,
      detail:(exam?'峻考 · ':'')+L.no+'　'+L.name};
  }
  function route(target,title,subtitle) {
    return `<button data-${target} class="yard-path" type="button" aria-label="${title} · ${subtitle}">
      <strong>${title}</strong><i class="flame-rule">${fireSign}</i>
      ${target==='travel'&&subtitle.startsWith('续行')?'<span>'+subtitle+'</span>':''}</button>`;
  }
  function menu(dest,title,note) {
    return `<button type="button" data-to="${dest}">${svg(BXY.YardWare.icons[dest],'0 0 48 48')}
      <span>${title}</span>${note?' <i title="'+note+'" aria-label="'+note+'"></i>':''}</button>`;
  }
  function enter(el,{winter=false}={}) {
    const d=BXY.Save.data;
    if(P.supplyMeiping(d)){BXY.Save.save();toast('已补发梅瓶瓷坯',3000);}
    const fired=d.porcelains.filter(p=>p.level>0);
    const named=fired.find(p=>p.id===d.showpiece);
    const piece=named || fired.find(p=>p.id===d.kiln.last) || fired[0] ||
      {kind:'meiping',glaze:'qinghua',grade:'zhengpin',level:1,star:4};
    const gift=Object.keys(P.GIFTS).some(k=>P.canClaim(d,k));
    const first=!d.gacha.firstTenDone;
    const fresh=!d.flags.introSeen && first && !d.gacha.pulls && !d.porcelains.length &&
      !d.kiln.fired && !Object.keys(d.levels).length;
    const guard=guardPath(d,fired), s=state(), deck=A.describe().journey, trial=BXY.Save.trial;
    const showSpring=s.spring&&!winter;
    const mail=A.takeMail();
    const springDay=showSpring&&!d.flags.yardSpring;
    const firstLamp=s.lamp&&!d.flags.yardLamp;
    if(springDay||firstLamp)BXY.Save.mut(data=>{
      if(springDay)data.flags.yardSpring=true;
      if(firstLamp)data.flags.yardLamp=true;
    });
    el.classList.add('yard',showSpring?'yard-spring':'yard-winter');
    const painted=!piece.id&&!showSpring;
    if(painted)el.classList.add('yard-painted');
    el.innerHTML=`<img class="bg" src="kiln/${showSpring?'spring':'kilnmouth'}.webp" alt="" draggable="false" fetchpriority="high">
      ${painted?'<img class="bg yard-porcelain" src="kiln/arch.webp" alt="" draggable="false" fetchpriority="high">':''}
      ${springDay&&!U.reduced?'<img class="bg yard-thaw" src="kiln/kilnmouth.webp" alt="">':''}
      <div class="hearth-light"></div><div class="yard-flame"></div>
      ${!U.reduced?air(showSpring):''}
      ${s.mother?'<div class="yard-ember"></div>':''}
      ${s.guard?'<div class="yard-windows yard-near">'+near+'</div>':''}
      ${s.peaks?'<div class="yard-windows yard-far">'+far+'</div>':''}
      <div class="river-shade"></div>
      <h1 class="yard-title">不熄窑<small>陶阳里</small></h1>
      <nav class="yard-paths" aria-label="去向">
        ${route('guard','守窑',guard.detail)}
        ${trial?'':route('travel','御瓷行',deck.hasTrip?'续行　'+deck.stage:'择器闯关')}
        ${deck.hasTrip&&!trial?'<button data-restart>重新启程</button>':''}
      </nav>
      <nav class="yard-corner" aria-label="窑场">
        <button data-codex>器谱</button><button data-book>手记</button>
        <button data-settings aria-label="设置" title="设置">${svg('<use href="#i-gear"/>','0 0 24 24')}</button>
      </nav>
      ${trial&&first?'':`<nav class="yard-work" aria-label="窑务">
        ${menu('gacha','窑市')}${menu('kiln','烧窑')}${menu('collection','瓷器库',gift?'师傅赠器待领':'')}${menu('team','编队')}
        </nav>`}
      <div class="vessel"><img src="${P.img(piece).replace('/porcelain/','/unit/')}" alt=""><div class="turntable"></div></div>
      <button class="vessel-label" title="${piece.id?'赏瓷':'查阅器谱'}">
        ${named?'<span>镇窑</span>':''}<b>${P.displayName(piece)}</b>
        ${BXY.Craft.rank(piece)===5?'<em>传世</em>':''}<svg class="icon" aria-hidden="true"><use href="#i-back"/></svg>
      </button>
      ${s.lamp?lamp:''}${s.bell?bell:''}
      ${s.spring&&winter?'<button data-spring>重返春景</button>':''}`;
    const at=e=>e.detail?pt(e):undefined;
    const begin=()=>BXY.Apprentice.open(el,'story');
    $('[data-guard]',el).onclick=e=>fresh?begin():go(guard.dest,guard.params,at(e));
    const travel=$('[data-travel]',el);
    if(travel)travel.onclick=e=>go('travel',{mode:deck.hasTrip?'continue':'choose'},at(e));
    const restart=$('[data-restart]',el);
    if(restart)restart.onclick=e=>go('travel',{mode:'choose'},at(e));
    $('[data-book]',el).onclick=()=>C.notebook(el,winter);
    $('.vessel-label',el).onclick=e=>{
      if(!piece.id)go('codex',{from:'home',tab:'porcelain',kind:piece.kind,glaze:piece.glaze},at(e));
      else go(U.galleryAvailable?'gallery':'collection',{from:'home',uid:piece.id},at(e));
    };
    BXY.YardWare.exhibit(el,piece);
    $$('[data-to]',el).forEach(b=>b.onclick=e=>{
      const dest=b.dataset.to;
      if(fresh&&(dest==='gacha'||dest==='kiln'))return begin();
      go(dest,dest==='team'?{levelId:guard.levelId||U.levelNow(),mode:guard.params.mode||'normal'}:{},at(e));
    });
    if(s.bell)$('[data-bell]',el).onclick=e=>{
      sfx('returnBell');go('travel',{mode:'journal',leaf:1},at(e));
    };
    if(s.lamp)$('[data-lamp]',el).onclick=e=>go('codex',{from:'home',tab:'porcelain',kind:'denglongzun',glaze:'tonghong'},at(e));
    if(s.spring&&winter)$('[data-spring]',el).onclick=e=>go('home',{},at(e));
    if(mail.length||springDay||firstLamp){
      if(mail.includes('1-3')){
        $('.yard-bell',el).classList.add('just-hung');
        sfx('returnBell',360);
      }else sfx('chime',360);
      const msg=springDay?'百窑复燃，春回陶阳':mail.length>1?'山行回礼':mail.length?
        {'1-3':'守窑铃已悬于檐下','1-9':'母火归窑','2-9':'远山百窑复燃'}[mail[0]]:
        '周守诚为你点亮了铜红灯笼尊';
      if(firstLamp) $('.yard-lamp',el).classList.add('just-lit');
      toast(msg+(mail.length?'　·　窑印 +'+mail.length:''),3800);
    }
    const life=new AbortController();
    el.unbind=()=>life.abort();
    const thaw=$('.yard-thaw',el);
    if(thaw)thaw.addEventListener('animationend',()=>thaw.remove(),{once:true});
    pathsInput(el,life.signal);
    if(!U.reduced)$$('.yard-path,.yard-work',el).forEach((b,i)=>
      anim(b,[{opacity:0,transform:'translateY(7px)'},{opacity:1,transform:'none'}],
        {duration:480,delay:100*i,easing:'cubic-bezier(.2,.8,.25,1)',fill:'backwards'}));
    if(fresh&&trial)begin();
  }
  // A controller can return to the travel chapter without switching to a mouse.
  function pathsInput(el,signal){
    const paths=$$('.yard-path,.yard-paths [data-restart]',el);
    const available=()=>!el.inert && el.isConnected && !U.transitioning && !$('.modal:not([inert]),.ap-lesson');
    function move(dy){
      const i=paths.indexOf(document.activeElement);
      const selected=paths[i<0?(dy>0?0:paths.length-1):(i+dy+paths.length)%paths.length];
      selected.focus({preventScroll:true});
    }
    window.addEventListener('keydown',e=>{
      if(!available() || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey ||
         e.target.closest?.('.turntable'))return;
      const i=paths.indexOf(document.activeElement);
      if(i<0 && el.contains(document.activeElement))return;
      const key=e.key.toLowerCase();
      if(['s','arrowdown','d','arrowright','w','arrowup','a','arrowleft'].includes(key)){
        e.preventDefault();
        move(['s','arrowdown','d','arrowright'].includes(key)?1:-1);
      }
    },{signal});
    if(!navigator.getGamepads)return;
    let raf=0,previous=null;
    function poll(){
      raf=0;
      if(signal.aborted)return;
      let pad;
      try{pad=Array.from(navigator.getGamepads()).find(p=>p?.mapping==='standard');}catch{return;}
      if(!pad){previous=null;return;}
      const pressed=index=>pad.buttons[index]?.pressed;
      const now={up:pressed(12)||pressed(14)||pad.axes[0]<-.6||pad.axes[1]<-.6,down:pressed(13)||pressed(15)||pad.axes[0]>.6||pad.axes[1]>.6,a:pressed(0)};
      if(previous && available() && document.hasFocus()){
        if(now.up&&!previous.up)move(-1);
        if(now.down&&!previous.down)move(1);
        if(now.a&&!previous.a){
          if(paths.includes(document.activeElement))document.activeElement.click();
          else move(1);
        }
      }
      previous=now;
      raf=requestAnimationFrame(poll);
    }
    window.addEventListener('gamepadconnected',()=>{if(!raf)poll();},{signal});
    signal.addEventListener('abort',()=>cancelAnimationFrame(raf));
    poll();
  }
  U.register('home',{enter,leave(el){
    el.unbind?.();el.tearDown?.();
  }});
})();
