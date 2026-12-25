// 师傅手记。初见嵌入首窑流程，重看只读，不抽坯、不重掷成色。
(function () {
  const { stage, h, $, $$, sfx, hearth, go } = BXY.UI;
  const P = BXY.Porcelain;
  const chapters = [
    ['初到陶阳里', 'taoyang', 'tok',
      '我叫周守诚，是陶阳里的把桩师傅，掌管这一窑的火候。\n入门第一课，先说说炉中这簇火的来历。'],
    ['千年薪火', 'yaoqian', 'feed',
      '师父将火钳传给我时，钳柄还带着余温。\n千年来，陶阳里的窑工就这样代代传火，称之为「薪火」。'],
    ['寒潮来袭', 'kaiyao_kai', 'whoosh',
      '今冬寒气入窑，碎瓷化作怪物，连窑灰也凝成了飞鸦。\n它们循着暖意而来，一旦闯入窑门，便会吞噬火种。'],
    ['瓷中有灵', 'yaoshi', 'rim',
      '这只梅瓶上的花枝随风轻颤，是薪火唤醒了瓷中的器灵。\n器灵有抵御寒潮之力。火种一旦熄灭，它们也将沉睡。'],
    ['接过火钳', 'shaoyao', 'chime',
      '今日，我将这把火钳传给你。先选瓷坯，烧制第一窑瓷器。\n待寒潮来时，你我一同守窑。']
  ];
  // 初见直接讲清薪火、寒潮与器灵。手记仍可逐幕重温传火故事。
  const prologue = [
    ['陶阳薪火', 'taoyang', 'feed',
      '师父把火钳交给我时，钳柄还是热的。\n陶阳里的窑火，就这样传了一代又一代。我们称它为「薪火」。', 0],
    [...chapters[2], 2],
    ['瓷中有灵', 'yaoshi', 'chime',
      '薪火唤醒瓷中的器灵，器灵守护窑火。\n如今，火钳交给你了。烧出第一窑瓷器，和我一起守住陶阳里。', 3]
  ];
  const glazes = {
    qinghua: ['纵列来敌', '青花的釉光能够穿透目标，伤及后方的敌人。\n敌人沿直路排成一列时，正好发挥这一长处。'],
    tonghong: ['单个强敌', '铜红如炽火。每次攻击都有机会触发暴击，对单个目标造成更高伤害。'],
    tonglv: ['成群来敌', '敌人聚集时，宜用铜绿。釉光在命中时溅开，波及周围的敌人。'],
    yingqing: ['迅捷之敌', '影青如薄冰，能使敌人减速，为守窑的瓷器争取更多攻击时间。']
  };
  const grades = ['zhengpin', 'jingpin', 'yaobian'];
  const tabs = {story:'窑火缘起', ware:'识瓷器', grade:'辨品级', glaze:'识四釉', route:'留火路'};
  const topics = ['star','role','level','grade'];
  const sample = {kind:'tianqiuping',level:1,grade:'zhengpin',glaze:'qinghua',fire:'ping'};

  // 复用镇窑器转台。图片先行，翻阅识器各页时保留同一实例与观察角度。
  function turntable(host,piece) {
    const life=new AbortController(), {signal}=life;
    let model,drag;
    function fallback(){
      model?.dispose();
      host.classList.remove('live');
      host.removeAttribute('tabindex');
      host.onpointerdown=host.onpointermove=host.onlostpointercapture=host.onkeydown=null;
    }
    async function mount(){
      if(signal.aborted||!host.isConnected)return;
      try {
        model=BXY.homeWare(host,BXY.UI.reduced);
        const canvas=$('canvas',host);
        canvas?.addEventListener('webglcontextlost',fallback,{once:true,signal});
        if(!await model.show(piece)||signal.aborted||!host.contains(canvas))return fallback();
        host.classList.add('live');
        host.tabIndex=0;
        host.onpointerdown=e=>{
          if(drag||e.button!==0)return;
          host.setPointerCapture(e.pointerId);
          drag={id:e.pointerId,x:e.clientX,t:e.timeStamp};
          model.grab();
        };
        host.onpointermove=e=>{
          if(e.pointerId!==drag?.id)return;
          model.turn((e.clientX-drag.x)/BXY.UI.scale,e.timeStamp-drag.t);
          drag.x=e.clientX;drag.t=e.timeStamp;
        };
        host.onlostpointercapture=()=>{drag=null;model.release();};
        host.onkeydown=e=>{
          if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
          e.preventDefault();
          model.turn(e.key==='ArrowLeft'?-32:32,500);model.release();
        };
      } catch {fallback();}
    }
    if(BXY.homeWare)mount();
    else window.addEventListener('bxy-battle-ready',mount,{once:true,signal});
    return ()=>{life.abort();model?.dispose();};
  }
  function open(page, section, {replay=false, done}={}) {
    if ($('.ap-lesson',stage)) return;
    const returnTo = document.activeElement;
    const storyPages = replay ? chapters : prologue;
    const isPrimer = section==='primer';
    const modal = h('section','ap-lesson',`
      <nav>${replay ? Object.entries(tabs).map(([id,name])=>`<button data-tab="${id}">${name}</button>`).join('') : isPrimer ? '<button data-overview>初窑识器</button>' : '<span>不熄窑</span>'}</nav>
      <button class="ap-close" data-close>${replay?'返回窑场':isPrimer?'直接装匣':'略过序章'}　×</button>
      <div class="ap-stage"></div>
      <div class="ap-rail">
        <img src="assets/ui/npc/zhou_shoucheng.webp" alt="">
        <div class="ap-copy"><b>周守诚</b><small>把桩师傅</small><p aria-live="polite"></p></div>
        <button class="ap-next"></button>
      </div>`);
    modal.setAttribute('role','dialog');
    modal.setAttribute('aria-modal','true');
    modal.setAttribute('aria-label','周守诚的师傅手记');
    if (replay && !BXY.Save.trial) {
      const learn=h('button','ap-trial','试学 · 不存档');
      learn.dataset.trial='';
      $('nav',modal).append(learn);
    }
    page.inert = true;
    stage.insertBefore(modal,$('#toast',stage));
    const scene = $('.ap-stage',modal), next = $('.ap-next',modal), line = $('p',modal);
    let index=0,stop,release,topic=section==='grade'?3:0,swatch='qinghua';
    modal.classList.toggle('ap-primer',isPrimer);
    modal.classList.toggle('ap-reduced',BXY.UI.reduced);
    const watch=new MutationObserver(()=>{
      if(!page.isConnected||!modal.isConnected)close(true);
    });
    watch.observe(stage,{childList:true});
    function close(skip=false) {
      watch.disconnect();
      stop?.();release?.();
      if(!page.isConnected||!modal.isConnected){modal.remove();if(page.isConnected)page.inert=false;return;}
      modal.remove(); page.inert=false;
      if (returnTo?.isConnected) returnTo.focus({preventScroll:true});
      if (replay) return;
      if (section==='story') {
        BXY.Save.mut(d=>{d.flags.introSeen=true;});
        go('gacha');
      } else done?.();
    }
    function speak(words) {
      line.textContent=words;
    }
    function story() {
      const [title,bg,sound,words,art=index]=storyPages[index];
      const weather = art===0||art===2 ? 'snow' : 'ember';
      const subject = art===2 ? '<img class="ap-crow" alt="飞灰鸦" src="assets/ui/enemy/feihuiya.webp">' :
        art===3 ? '<img class="ap-vase" alt="青花梅瓶" src="assets/ui/unit/meiping_qinghua.webp">' : '';
      scene.innerHTML=`<div class="ap-view ap-s${art}" style="background-image:url('assets/ui/bg/${bg}.webp')"></div>
        ${subject}<div class="ap-dust ${weather}">${Array.from({length:42},(_,i)=>`<i style="left:${(i*31)%100}%;animation-delay:-${i*.71}s;animation-duration:${4+i%6}s"></i>`).join('')}</div>
        <div class="ap-title"><small>序章　·　第${'一二三四五'[index]}幕</small><h2>${title}</h2>
        <div>${storyPages.map((_,i)=>`<button aria-label="第${i+1}幕" data-scene="${i}" aria-pressed="${i===index}"></button>`).join('')}</div></div>`;
      next.textContent=index===storyPages.length-1 ? (replay?'返回窑场':'前往窑市') : '下一幕　›';
      if (art===1||art===4||(!replay&&index===0)) stop=hearth();
      const walked=!replay && !BXY.Save.trial && index===2 && KilnArchive.describe().journey.furthest>0;
      sfx(sound);
      speak(walked?'上山时，瓷中的器灵护着你。如今，也请它们守护这座窑。\n来，咱们先烧一窑瓷器。':words);
    }
    function level(id) {
      const stat=P.stats({...sample,level:id});
      $$('[data-level]',scene).forEach(b=>b.setAttribute('aria-pressed',+b.dataset.level===id));
      $('.ap-attributes',scene).innerHTML=[['攻击',stat.atk],['生命',stat.hp],['防御',stat.def]]
        .map(([name,n])=>`<div>${name}<b>${n}</b></div>`).join('');
    }
    function displayPiece() {
      if($('.ap-turn',scene))return;
      const p=sample;
      scene.innerHTML=`<div class="ap-object">
          <div class="ap-turn" role="group" aria-label="${P.displayName(p)}，可拖动或按左右键旋转">
            <img src="${P.img(p).replace('/porcelain/','/unit/')}" alt="${P.displayName(p)}">
          </div>
          <div class="ap-label">${P.displayName(p)}<small>左右拖动旋转</small></div>
        </div><div class="ap-pages"></div>`;
      release=turntable($('.ap-turn',scene),p);
    }
    function primer() {
      displayPiece();
      const stars=P.KINDS[sample.kind].star;
      const links=[
        ['star','星级','<span class="ap-star-row" aria-label="'+stars+'星">'+'★'.repeat(stars)+'</span> 随瓷坯而定'],
        ['role','职业','高台狙击，优先拦截飞行敌人'],
        ['level','等级','初成一级，升至三级可施展大招'],
        ['grade','品级','正品　<em>精品</em>　<strong>窑变</strong>']
      ];
      $('.ap-pages',scene).innerHTML=`<div class="ap-summary">
        <h2>初识天球瓶</h2>
        ${links.map(([id,label,words])=>`<button data-lesson="${id}"><b>${label}</b><span>${words}</span><i aria-hidden="true">›</i></button>`).join('')}
        <div class="ap-four" role="group" aria-label="四釉试招">${Object.entries(P.GLAZES).map(([id,g])=>`<button data-preview="${id}" style="--tint:${g.color}">
          <i aria-hidden="true"></i><span>${g.name}<small>${g.traitName}</small></span></button>`).join('')}</div>
      </div>`;
      speak('每窑至多五件。选定器名，便可指定一件主烧并为它施釉。\n主烧更易窑变。精品附有词条，窑变还能唤醒釉色奇能。');
      next.textContent='装匣择坯';
    }
    function ware() {
      displayPiece();
      if(!$('.ap-steps',scene)){
        $('.ap-pages',scene).innerHTML=`<div class="ap-steps">${['星级','职业','等级','品级'].map((name,i)=>`<button data-lesson="${topics[i]}"><small>${'一二三四'[i]}</small>${name}</button>`).join('')}</div>
          <div class="ap-detail"></div>`;
      }
      const panel=$('.ap-detail',scene);
      panel.dataset.topic=topics[topic];
      $$('[data-lesson]',scene).forEach(b=>b.setAttribute('aria-pressed',b.dataset.lesson===topics[topic]));
      next.textContent=isPrimer?'返回识器':['认识职业','了解等级','分辨品级','认识釉色'][topic]+'　›';
      if(topic===0){
        const n=P.KINDS[sample.kind].star;
        panel.innerHTML=`<h2>星级源于瓷坯</h2><div class="ap-stars" aria-label="${n} 星">${Array.from({length:n},(_,i)=>`<i style="animation-delay:${i*.14}s">★</i>`).join('')}</div>`;
        speak('这只天球瓶出自六星瓷坯。星级在挑坯时便已确定，烧制后也不会改变。\n星级决定部分基础属性，也影响部署所需的薪火。');
      }else if(topic===1){
        panel.innerHTML=`<h2>器型决定职业</h2>
          <div class="ap-role"><span>高台狙击</span><i></i><img alt="飞灰鸦" src="assets/ui/enemy/feihuiya.webp"></div>`;
        speak('天球瓶是狙击瓷器，部署在高台时会优先攻击飞行的敌人。\n若要在地面阻挡来敌，宜选用瓷狮等重装瓷器。');
      }else if(topic===2){
        panel.innerHTML=`<h2>烧制提升等级</h2>
          <div class="ap-levels">${['本烧','彩烧','第三烧'].map((name,i)=>`<button data-level="${i+1}">${i+1} 级 · ${name}</button>`).join('')}</div>
          <div class="ap-attributes" aria-live="polite"></div>`;
        level(1);
        speak('瓷器初成时为一级。彩烧可升至二级，第三烧可升至三级并解锁大招。\n每次升级，瓷器的基础属性与部署所需的薪火都会提高。');
      }else{
        panel.innerHTML=`<h2>开窑辨品级</h2>
          <div class="ap-grades">${grades.map(key=>{
            const count=P.KILN.GRADE_AFFIX[key];
            const bonus=Math.round((P.GRADES[key].k-1)*100);
            return `<div class="ap-grade-line">
              <b>${P.GRADES[key].name}</b><span>${bonus?'基础属性 +'+bonus+'%':'基础属性'}</span>
              <span>${count?count+' 条词条':'无附加词条'}${key==='yaobian'?' · 专属奇能':''}</span></div>`;
          }).join('')}</div>`;
        speak('同一窑瓷器，品级各有不同。精品与窑变除了提升基础属性，还附有词条。\n词条可增强攻击、防御等能力。唯有窑变，能唤醒釉色中的专属奇能。');
      }
    }
    function glaze(id) {
      const g=P.GLAZES[id], [hint,words]=glazes[id];
      const targets = {qinghua:[[510,195],[720,195]],tonghong:[[550,195]],tonglv:[[510,195],[680,110],[670,280]],yingqing:[[530,195]]}[id];
      const demo = $('.ap-demo',scene);
      demo.dataset.effect=g.trait;
      demo.style.setProperty('--tint',g.color);
      demo.innerHTML=`<div class="ap-path"></div><img class="ap-source" alt="${g.name}天球瓶" src="assets/ui/unit/tianqiuping_${id}.webp">
        ${targets.map(([x,y],i)=>`<div class="ap-target" style="left:${x}px;top:${y}px;--hit:${.8+i*.13}s">
        <img alt="" src="assets/ui/enemy/${id==='tonghong'?'dongxiabing':'youshuang'}.webp"><i></i></div>`).join('')}
        <div class="ap-ray"></div><b>${g.traitName}</b><small>适合 · ${hint}</small>`;
      $$('[data-sample]',scene).forEach(b=>b.setAttribute('aria-pressed',b.dataset.sample===id));
      speak(words);
    }
    function render() {
      stop?.();stop=null;
      modal.dataset.part=section;
      const tab=section==='ware'&&topics[topic]==='grade'?'grade':section;
      $$('[data-tab]',modal).forEach(b=>b.setAttribute('aria-pressed',b.dataset.tab===tab));
      const crumb=$('[data-overview]',modal);
      if (crumb) {
        crumb.disabled=section==='primer';
        crumb.textContent=crumb.disabled?'不熄窑　／　初窑识器':'‹　返回识器';
        $('[data-close]',modal).hidden=crumb.disabled;
      }
      if(section==='primer'){primer();return;}
      if(section==='ware'||section==='grade'){ware();return;}
      release?.();release=null;
      if(section==='story')story();
      else {
        next.textContent=isPrimer?'返回识器':replay?'返回窑场':'装匣择坯';
        scene.innerHTML=`<div class="ap-head"><small>施釉　／　识四釉</small><h2>一器四色</h2></div>
          <div class="ap-swatches">${Object.entries(P.GLAZES).map(([key,g])=>`<button data-sample="${key}" style="--tint:${g.color}"><i></i>${g.name}<small>${g.traitName}</small></button>`).join('')}</div>
          <div class="ap-demo"></div><div class="ap-footnote">选择釉色，预览天球瓶的攻击效果</div>`;
        glaze(swatch);
      }
    }
    function advance(){
      if(isPrimer&&section!=='primer'){section='primer';render();next.focus({preventScroll:true});}
      else if(section==='story'&&index<storyPages.length-1){index++;render();}
      else if(section==='ware'||section==='grade'){
        if(topic<topics.length-1)topic++;
        else section='glaze';
        render();
      }else close();
    }
    modal.onclick=e=>{
      const b=e.target.closest('button');
      if(!b)return;
      if(b===next) advance();
      else if(b.hasAttribute('data-close')) close(true);
      else if(b.hasAttribute('data-trial')) {
        close();
        if (BXY.Save.beginTrial()) go('home');
      }
      else if(b.hasAttribute('data-overview')){section='primer';render();next.focus({preventScroll:true});}
      else if(b.dataset.preview){section='glaze';swatch=b.dataset.preview;render();$('[aria-pressed=true][data-sample]',scene).focus({preventScroll:true});}
      else if(b.dataset.tab==='route'){close();BXY.Guide.routeBook(page);}
      else if(b.dataset.tab){
        section=b.dataset.tab;topic=section==='grade'?3:0;
        render();
      }
      else if(b.dataset.scene){index=Number(b.dataset.scene);render();next.focus();}
      else if(b.dataset.lesson){
        topic=topics.indexOf(b.dataset.lesson);section='ware';render();
        $('[aria-pressed=true][data-lesson]',scene).focus({preventScroll:true});
      }
      else if(b.dataset.level){sfx('pick');level(+b.dataset.level);}
      else if(b.dataset.sample){sfx('pick');glaze(b.dataset.sample);}
    };
    modal.onkeydown=e=>{
      if(e.key==='Escape') {
        e.preventDefault();e.stopPropagation();
        if(isPrimer&&section!=='primer') advance();
        else close(true);
      }
      if(e.key==='ArrowRight'&&section==='story'&&!e.repeat)advance();
      if(e.key==='ArrowLeft'&&section==='story'&&index>0){index--;render();}
    };
    render(); next.focus({preventScroll:true});
  }
  BXY.Apprentice={open};
})();
