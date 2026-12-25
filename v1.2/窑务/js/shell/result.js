// 结算：火种、三星、掉落（银两、彩料）、章节梯度奖励与「冬→春」章节过渡
(function () {
  const { $, $$, anim, pt, go, sfx } = BXY.UI;
  let closeReview = null;

  // 按关卡与章节梯度计算掉落：
  // 连续两次三星后可将三件主力升至二级。重复通关仍可补充养器资源。
  const DROP_CFG = {
    "1-1": { sBase: 900,  sStar: 250, cBase: 6,  cStar: 3, lose: 300 },
    "1-2": { sBase: 1100, sStar: 300, cBase: 8,  cStar: 4, lose: 320 },
    "1-3": { sBase: 1400, sStar: 400, cBase: 12, cStar: 5, lose: 360 },
    "2-1": { sBase: 1500, sStar: 400, cBase: 14, cStar: 5, lose: 400 },
    "2-2": { sBase: 1700, sStar: 450, cBase: 16, cStar: 6, lose: 420 },
    "2-3": { sBase: 2000, sStar: 500, cBase: 20, cStar: 6, lose: 460 },
    "2-4": { sBase: 2400, sStar: 600, cBase: 24, cStar: 7, lose: 480 }
  };

  function drops(r, prior) {
    if (r.gaveUp) return { silver: 0, cailiao: 0 };
    const cfg = DROP_CFG[r.levelId] || DROP_CFG["1-1"];
    if (!r.win) return { silver: cfg.lose, cailiao: 0 };
    const st = Math.max(1, Math.min(3, r.stars || 1));
    const repeat=!!prior?.cleared, boost=r.mode==='ordeal'?1.25:1;
    const yieldOf=(base,perStar)=>{
      if (!repeat) return Math.round((base+perStar*st)*boost);
      // 重打保留一半收益，补齐首次未取得的星级奖励。
      const improved=Math.max(0,st-prior.stars);
      return Math.round((base+perStar*(st+improved))*.5*boost);
    };
    return {silver:yieldOf(cfg.sBase,cfg.sStar), cailiao:yieldOf(cfg.cBase,cfg.cStar)};
  }

  // 只对原始战报结算一次。重开结算面板、查看复盘都复用同一份收获。
  const receipts = new WeakMap();
  function settle(r) {
    const key = r.review || r;
    if (receipts.has(key)) return receipts.get(key);
    const ordeal=r.mode==='ordeal';
    if (ordeal && !BXY.Ordeal?.unlocked(BXY.Save.data,r.levelId))
      return {got:{silver:0,cailiao:0},gains:[]};
    const record=ordeal?BXY.Save.data.ordeals:BXY.Save.data.levels;
    const prior=record?.[r.levelId];
    const got = drops(r,prior), gains = [];
    if (!r.gaveUp) BXY.Save.mut(dd => {
      dd.wallet.silver += got.silver;
      dd.wallet.cailiao += got.cailiao;
      if (r.win) {
        got.training = Yard.victoryLoot(prior);
        got.kilnMarks = ordeal && !prior?.cleared ? 2 : 1;
        dd.wallet.kilnMarks = (dd.wallet.kilnMarks || 0) + got.kilnMarks;
        const target=ordeal?(dd.ordeals ||= {}):dd.levels;
        target[r.levelId] = { cleared: true, stars: Math.max(r.stars, prior?.stars || 0) };
      }
      const deployed = new Set((r.units || []).filter(u => u.deployed > 0).map(u => u.uid));
      for (const p of dd.porcelains) {
        if (!deployed.has(p.id) || !['jingpin','yaobian'].includes(p.grade)) continue;
        const before = BXY.Craft.rank(p);
        const gain = BXY.Craft.gain(p,r.win);
        const rank = BXY.Craft.rank(p);
        if (gain) gains.push({ p, gain, rank, promoted: rank > before });
      }
    });
    const receipt = { got, gains };
    receipts.set(key,receipt);
    return receipt;
  }

  function merit(r, porcelains) {
    if (r.gaveUp) return null;
    let best = null;
    for (const u of r.units || []) {
      if (!u.deployed) continue;
      const row = r.review?.rows[u.uid] || {};
      const p = porcelains.find(p => p.id === u.uid);
      if (!p) continue;
      // 只计有效伤害/治疗，给冲净、拦截、回火和防空留出贡献权重。
      const score = (row.damage || 0) + (row.shield || 0) + (row.heal || 0)*2.5 +
        (row.cleans || 0)*250 + (row.fuel || 0)*60 + (u.blocks || 0)*180 +
        (u.kills || 0)*100 + (row.airKills || 0)*200;
      if (score > (best?.score || 0)) best = { p, u, row, score };
    }
    return best;
  }

  const clock=n=>Math.floor((n||0)/60)+':'+String((n||0)%60).padStart(2,'0');
  const gold=n=>Math.round(n||0).toLocaleString('zh-CN');
  const arrow='<svg class="icon advance" aria-hidden="true"><use href="#i-back"/></svg>';
  const drop=(name,i,n)=>n?`<span class="drop loot-${i}"><svg class="icon" aria-hidden="true"><use href="#i-${i}"/></svg>${name}<b>+${gold(n)}</b></span>`:'';
  const toTeam=(id,e,mode='normal')=>go('team',{levelId:id,mode,from:'stages'},e&&pt(e));

  async function chapter(el,next){
    const choice=await BXY.UI.modal(`<div class="seasons turn">
      <h3>冬去春来</h3>
      <p>周守诚</p><blockquote>“我用铜红灯笼尊点了一盏灯。往后你从山上回来，隔江就能认出家门。走吧，该去中秀渡送火种了。”</blockquote>
      <div class="row"><button class="btn ghost" data-v="back">返回</button><button class="btn" data-v="start">前往中秀渡</button></div>
    </div>`);
    if(choice==='start' && el.isConnected){
      BXY.Save.mut(d=>d.lastLevel=next.id);
      toTeam(next.id);
    }
  }
  async function finale(el,r){
    const camp=BXY.Dutao.assessCampaign(BXY.Save.data,r.review),m=camp.metrics;
    const choice=await BXY.UI.modal(`<div class="seasons finale">
      <h3>春窑不熄</h3>
      <p>周守诚</p><blockquote>“当初交给你的，只有一点火星。你看，如今昌江两岸，家家都有了窑火。”</blockquote>
      <div class="season-record"><strong>${camp.rank} · ${camp.epithet}</strong>
      <span>星火 ${m.stars} / ${m.maxStars}　成器 ${m.fired}　窑变 ${m.yaobian}</span></div>
      <div class="row"><button class="btn ghost" data-v="back">返回战报</button><button class="btn" data-v="home">回窑场</button></div>
    </div>`);
    if(choice==='home' && el.isConnected)go('home');
  }

  function lossLesson(r) {
    const bad=r.review?.events.find(e=>e.loss);
    if(!bad)return '';
    const spec=BXY.LevelData[r.levelId].enemies[bad.kind];
    const reason=bad.op==='drainLost'?'石魔夺火':(spec?.name||'来敌')+'入窑';
    const what=bad.op==='drainLost'?'预留 25 薪火封火':spec?.fly?'增设高台狙击':spec?.jump?'在落点布置后防':
      spec?.drain?'以重装拦截石魔':spec?.ranged?'部署净瓶解潮':'在路口增援';
    return clock(Math.floor(bad.tick/20))+'　'+reason+' · '+what;
  }
  function report(r,best,gains) {
    const P=BXY.Porcelain;
    const stats=[['火种',(r.firesLeft||0)+' / '+r.firesMax],['击退',r.killed],['漏敌',r.leaked],['用时',clock(r.timeSec)]];
    if(r.trial)stats.push(['打断夺火',r.trial.breaks],['封火',r.trial.aids],['被夺火种',r.trial.lost]);
    let merit='';
    if(best){
      const {p,u,row}=best,trait=P.yaobianTrait(p);
      const numbers=[['治疗',row.heal],['解潮',row.cleans],['击落',row.airKills],['阻挡',u.blocks],['拦截泥蛙',u.catches],
        ['回火',row.fuel],['击退',u.kills],['伤害',row.damage],['破盾',row.shield]];
      if(trait)numbers.push([trait.name,row.miracles]);
      merit=`<section><h4>镇窑功臣 · ${P.displayName(p)}</h4>
        <p>${numbers.filter(([,v])=>v>0).map(([k,v])=>k+' '+gold(v)).join('　')}</p></section>`;
    }
    const growth=gains.length?`<section><h4>养器</h4>
      ${gains.map(({p,gain,promoted,rank})=>`<div class="growth-line"><span>${P.displayName(p)}</span>
        <b>熟练度 +${gain}</b><span>${promoted?'升至 ':''}${BXY.Craft.stages[rank-1]}</span></div>`).join('')}</section>`:'';
    return BXY.UI.modal(`<div class="kiln-report"><h3>${BXY.UI.levelTitle(r.levelId)}</h3>
       <div class="kiln-numbers">${stats.filter(([,v])=>v!=null).map(([k,v])=>`<span>${k} <b>${v}</b></span>`).join('')}</div>
       ${merit}${growth}
       <div class="row"><button class="btn ghost" data-v="close">返回</button>
       ${r.review?'<button class="btn" data-v="review">复盘</button>':''}</div>
     </div>`);
  }
  function enter(el,r) {
    const {UI,Save,Ordeal,Porcelain:P}=BXY;
    if (!r || typeof r.win!=='boolean'||!UI.LEVELS.some(l=>l.id===r.levelId)) {
      el.innerHTML='<section class="bt-recover"><div><h2>未找到本局战报</h2><button class="btn">返回窑场</button></div></section>';
      $('button',el).onclick=()=>go('home');return;
    }
    const d=Save.data,L=UI.level(r.levelId),ordeal=r.mode==='ordeal';
    const prev=(ordeal?d.ordeals:d.levels)[L.id];
    const {got,gains}=settle(r);
    const best=merit(r,d.porcelains);
    const won=r.win&&!r.gaveUp;
    const champion=ordeal&&won&&!prev?.cleared&&UI.LEVELS.every(l=>d.ordeals[l.id]?.cleared);
    const springFinale=won&&!ordeal&&L.id==='2-4';
    const next=won&&!ordeal?UI.nextLevel(L.id):null;
    const unlocked=!ordeal&&won&&r.stars===3&&prev?.stars!==3;
    const gift=won&&!ordeal&&Object.keys(P.GIFTS).find(k=>P.GIFTS[k].level===L.id && P.canClaim(d,k));
    const label=r.gaveUp?'已撤阵':!won?'火种熄灭':ordeal?'峻考告捷':springFinale?'春窑不熄':'守窑成功';
    const links=[];
    const training=got.training
    const gainsText=training?['修习手记 +'+training.notes,...training.shards.map((n,i)=>n?['长枪碎片 +1','法杖碎片 +1'][i]:'').filter(Boolean)].join('　'):''
    if(unlocked)links.push('<button data-ordeal>峻考已开放'+arrow+'</button>');
    if(ordeal&&won&&!prev?.cleared)links.push('<span>'+(champion?'镇窑名匠':Ordeal.rule(L.id).name+' · 获得印记')+'</span>');
    if(gift)links.push('<button data-gift>领取'+P.KINDS[gift].name+arrow+'</button>');
    const gainTotal=gains.reduce((a,b)=>a+b.gain,0);
    if(gainTotal)links.push('<button data-growth>熟练度 +'+gainTotal+arrow+'</button>');
    const lesson=!won&&!r.gaveUp?lossLesson(r):'';
    const visual=best&&won?best.p:null;
    const markTarget=d.porcelains.find(BXY.Craft.canRefire)||d.porcelains.find(BXY.Craft.canReglaze);
    const advance=next?`<button class="btn" data-next>前往 ${next.no} · ${next.name}</button>`:
      springFinale?'<button class="btn" data-finale>春章终评</button>':ordeal&&won?'<button class="btn" data-ordeal>返回峻考</button>':'';
    el.innerHTML=`<div class="outcome ${won?'success':'failure'} ${visual?'with-hero':''}">
      <img class="bg" src="${L.bg}" alt=""><div class="out-shade"></div>
      <header>
        <button data-home><svg class="icon" aria-hidden="true"><use href="#i-back"/></svg>窑场</button>
        ${!r.gaveUp?'<button data-report>战报</button>':''}
        ${r.review?'<button data-review>守窑复盘'+arrow+'</button>':''}
      </header>
      ${visual?`<button class="out-hero" data-hero aria-label="镇窑功臣，${P.displayName(visual)}">
        <img alt="" src="${P.portrait(visual)}"><div><span>镇窑功臣</span><strong>${P.displayName(visual)}</strong>${arrow}</div>
      </button>`:''}
      <div class="out-details">
        <p class="out-lv">${UI.levelTitle(L.id)}${ordeal?'　峻考 · '+Ordeal.rule(L.id).name:''}</p>
        <h2>${label}</h2>
        ${won?`<div class="out-flames" aria-label="${r.stars} 星">${[1,2,3].map(i=>`<i class="${i<=r.stars?'on':''}"><svg class="icon"><use href="#i-flame"/></svg></i>`).join('')}</div>`:''}
        ${r.gaveUp?'':`<div class="loot">${drop('银两','ingot',got.silver)}${drop('彩料','dish',got.cailiao)}
          ${got.kilnMarks?'<button data-mark title="前往瓷器库">'+drop('窑印','print',got.kilnMarks)+'</button>':''}</div>`}
        ${training?`<button data-growth-yard><span>${gainsText}</span><b>查看角色 ›</b></button>`:''}
        <div class="out-news">${links.join('')}${lesson?`<span>${lesson}</span>`:''}</div>
        <div class="out-actions">
          <button class="btn ghost" data-adjust>调整编队</button>
          <button class="btn${advance?' ghost':''}" data-again>原阵再战</button>
          ${advance}
        </div>
      </div></div>`;
    const on=(key,fn)=>{const b=$('[data-'+key+']',el);if(b)b.onclick=fn;};
    const review=()=>{
      if(!r.review || !el.isConnected || $('.rv-wrap',el))return;
      closeReview=BXY.openReview(el,r.review);
    };
    const showReport=async()=>{if(await report(r,best,gains)==='review')review();};
    for(const key of ['report','growth','hero'])on(key,showReport);
    on('growth-yard',()=>Yard.showGrowth());
    on('home',e=>go('home',{},pt(e)));
    on('adjust',e=>toTeam(L.id,e,r.mode));
    on('again',e=>go('battle',{levelId:L.id,mode:r.mode},pt(e)));
    on('review',review);
    on('gift',e=>go('collection',{gifts:true},pt(e)));
    on('mark',e=>go('collection',{uid:markTarget?.id},pt(e)));
    on('ordeal',e=>go('stages',{chapter:L.chapter,mode:'ordeal'},pt(e)));
    on('finale',()=>finale(el,r));
    on('next',e=>{
      if(L.id==='1-3'&&!prev?.cleared)return chapter(el,next);
      Save.mut(d=>d.lastLevel=next.id);toTeam(next.id,e);
    });
    if(!UI.reduced)anim($('.out-details h2',el),[{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:460});
    BXY.Motion.awards(el,$$('.out-flames i',el),$$('.loot .drop',el));
    if(got.silver || got.cailiao)setTimeout(()=>{if(el.isConnected)sfx("coin");},UI.reduced?0:1600);
  }
  function leave(){closeReview?.();closeReview=null;}
  BXY.UI.register("result",{enter,leave});
  BXY.Rewards={drops,settle,merit};
})();
