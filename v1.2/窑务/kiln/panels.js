// 器谱、手记与两条路共用的声音和存档。
(() => {
  'use strict';
  const U=BXY.UI, C=BXY.Courtyard, A=KilnArchive, P=BXY.Porcelain;
  const { $, $$, h, go, modal, toast }=U;
  const system=matchMedia('(prefers-reduced-motion: reduce)');
  C.travelBook=(el,st)=>{
    if(BXY.Save.trial)return;
    const open=h('button','','远行图录');
    open.dataset.travelBook='';
    open.onclick=()=>go('travel',{mode:'book',origin:{screen:'codex',params:{...st}}});
    $('.cxtabs',el).append(open);
  };
  C.tryout=(host,piece,origin)=>{
    if(!host || BXY.Save.trial || !P.KINDS[piece.kind]?.pool)return;
    const open=h('button','','远行试招');
    open.setAttribute('aria-label','远行试招 · '+P.KINDS[piece.kind].name);
    open.dataset.tryout=piece.kind;
    open.onclick=()=>go('travel',{mode:'choose',kind:piece.kind,origin});
    host.append(open);
    const demo=$('[data-demo]',host);
    if(demo?.lastChild?.nodeType===3)demo.lastChild.textContent='守窑试招';
  };
  C.notebook=async (el,winter)=>{
    const s=C.state();
    const chapters=[['intro','守窑纪事','周守诚 · 入窑与试学']];
    if(!BXY.Save.trial){
      chapters.push(['journal','窑山手记',s.bell?'循铃重温山中见闻':'沿窑路寻访母火'],
        ['help','远行指南','招式与操作']);
      if(s.spring)chapters.push(['scene',winter?'春回陶阳':'陶阳冬雪',winter?'重返春景':'重温冬景']);
    }
    const dest=await modal(`<h3>手记</h3><div class="yard-journal">
      ${chapters.map(([id,name,details])=>`<button data-v="${id}">${name}<small>${details}</small></button>`).join('')}
      </div><div class="row"><button class="btn ghost" data-v="">返回</button></div>`);
    if(!el.isConnected || !dest)return;
    if(dest==='intro')BXY.Apprentice.open(el,'story',{replay:true});
    else if(dest==='scene')go('home',{winter:!winter});
    else go('travel',{mode:dest});
  };
  C.changeSettings=values=>{
    const update={};
    for(const k of ['music','sfx'])if(Number.isFinite(values[k]))
      update[k]=Math.round(Math.max(0,Math.min(100,values[k])));
    if(typeof values.reduceMotion==='boolean'&&!system.matches)update.reduceMotion=values.reduceMotion;
    if(Object.keys(update).some(k=>BXY.Save.data.settings[k]!==update[k]))
      BXY.Save.mut(d=>Object.assign(d.settings,update));
    if(typeof values.muted==='boolean')A.voice(values.muted);
    U.volume(); BXY.Music?.volume(); U.motionSettings();
  };
  const messages={
    blocked:'暂时无法保存，请先导出备份。',
    conflict:'另一窗口已更新存档。请先导出本页进度，再重新载入。',
    damaged:'原存档无法读取，已保留原件。请导入备份。',
    recovered:'原存档无法读取，已载入最近的有效备份。'
  };
  function summary({pieces,levels,marks,journey},part='all'){
    const trip=journey.hasTrip?'续行 '+journey.stage+' · '+P.KINDS[journey.kind].name:
      journey.wins?'已通关 '+journey.wins+' 次':journey.furthest?'曾至 '+(journey.furthest>9?'2-':'1-')+((journey.furthest-1)%9+1):'尚未启程';
    return `<div class="yard-summary">
      ${part==='journey'?'':`<div>守窑<span>器坯与瓷器 ${pieces} 件　·　已守 ${levels} 关</span></div>`}
      ${part==='guard'?'':`<div>御瓷行<span>${trip}</span></div>`}
      <div>窑印<span>${marks} 枚</span></div>
    </div>`;
  }
  function download(){
    const doc=A.encode();
    try {A.parse(doc);}catch{toast('含有无法识别的内容，此份备份仅供排查。',3000);}
    const a=document.createElement('a');
    a.download='不熄窑_存档_'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
    a.href=URL.createObjectURL(new Blob([doc],{type:'application/json'}));
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  function nativeImport(api,part){
    return new Promise((resolve,reject)=>{
      let timeout;
      function stop(){api.removeEventListener('message',receive);clearTimeout(timeout);}
      function receive(e){
        const data=e.data;
        if(data?.legacy!==part)return;
        stop();
        if(data.cancelled)return resolve(null);
        if(data.error)return reject(new Error(data.error));
        try{resolve(A.legacy(data.records));}catch{reject(new Error('旧版进度无法读取。'));}
      }
      timeout=setTimeout(()=>{stop();reject(new Error('未能读取旧版进度。'));},150000);
      api.addEventListener('message',receive);
      try{api.postMessage('legacy-'+part);}catch(e){stop();reject(e);}
    });
  }
  function volume(name,label,value){
    return `<label class="set-row"><span>${label}</span><input type="range" min="0" max="100"
      value="${value}" data-k="${name}" aria-label="${label}音量"><output>${value}%</output></label>`;
  }
  function toggle(k,label,on,disabled=false) {
    return `<label><input type="checkbox" data-k="${k}" ${on?'checked':''} ${disabled?'disabled':''}>
      <span>${label}</span>${disabled?'<small>跟随系统</small>':''}</label>`;
  }
  C.settings=()=>{
    if($('.modal:not([inert])'))return;
    const {music,sfx}=BXY.Save.data.settings, trial=BXY.Save.trial, issue=A.issue;
    const host=window.chrome?.webview;
    const hasPrior=!trial && !!A.prior;
    modal(`<h3>设置</h3><div class="yard-prefs">
        ${volume('music','音乐',music)}${volume('sfx','音效',sfx)}
        <div class="yard-toggles">
          ${trial?'':toggle('muted','静音',A.muted)}
          ${toggle('reduceMotion','减弱动效',U.reduced,system.matches)}
          ${document.fullscreenEnabled&&!host?'<button data-fullscreen>'+(document.fullscreenElement?'退出全屏':'全屏')+'</button>':''}
        </div>
        ${trial?'<p>试学进度不会存入窑场。</p>':`
        <div class="yard-saves">
          <h4>窑场存档</h4>
          ${issue?'<p class="yard-issue">'+(A.temporary?'当前仅临时保存。离开前请导出备份。':messages[issue])+'</p>':''}
          <div class="yard-files">
            <button data-export>导出备份</button><button data-import>导入备份</button>
            ${hasPrior?'<button data-prev>换回上份</button>':''}
            ${['blocked','recovered'].includes(issue)?'<button data-resume>'+(issue==='blocked'?'重新保存':'恢复存档')+'</button>':''}
            <input type="file" accept=".json,application/json" data-file hidden>
          </div>
          <div class="yard-files yard-legacy"><span>接续旧版</span>
            <button data-legacy="guard">守窑</button><button data-legacy="yuci">御瓷行</button>
          </div>
          <p class="yard-read" role="status" hidden></p>
        </div>`}
        </div><div class="row">${trial?'':'<button class="btn ghost" data-reset>重置存档</button>'}<button class="btn" data-v="ok">完成</button></div>`,
      (m,close)=>{
        const full=$('[data-fullscreen]',m);
        if(full)full.onclick=async()=>{
          try {
            if(document.fullscreenElement)await document.exitFullscreen();
            else await document.documentElement.requestFullscreen();
            close(null);
          }catch{toast('当前窗口不支持全屏');}
        };
        $$('[data-k]',m).forEach(i=>i.oninput=()=>{
          const slider=i.type==='range';
          C.changeSettings({[i.dataset.k]:slider?+i.value:i.checked});
          if(slider)i.nextElementSibling.value=i.value+'%';
        });
        if(trial)return;
        const readout=$('.yard-read',m), file=$('[data-file]',m);
        const active=()=>m.isConnected&&!m.inert;
        const note=t=>{readout.textContent=t;readout.hidden=!t;U.edge($('.box',m));};
        async function preview(plan,title='导入存档',verb='导入'){
          if(!active() || !plan)return;
          const {part,details}=plan;
          const hint=part==='guard'?'保留现有远行进度。':part==='journey'?'保留现有守窑进度。':'两条路的进度将一同更新。';
          const added=details.earned-A.describe().earned;
          const old=A.describe().journey;
          const changed=old.hasTrip&&part!=='guard'&&A.storage.getItem('yuci.trip.v2')!==plan.next.journey['yuci.trip.v2'];
          const ok=await modal(`<h3>${title}</h3>${summary(details,part)}
            ${part==='journey' && added>0?`<p class="yard-credit">首通回礼　窑印 +${added}</p>`:''}
            ${changed?`<p class="yard-issue">当前 ${old.stage} 的续行记录将被替换。</p>`:''}
            <p>${hint}<br>${A.temporary?'本次更改仅在当前页面有效，离开前请导出备份。':'当前进度将保留为上份存档。'}</p>
            <div class="row"><button class="btn ghost" data-v="">取消</button>
            <button class="btn" data-v="apply" data-apply>${verb}</button></div>`);
          if(!ok || !active())return;
          try{
            if(!A.apply(plan)){note('无法写入存档，当前进度未改变。请先导出备份。');return;}
          }catch{note('未能核实备份内容，当前进度未改变。');return;}
          close(null);
          C.changeSettings({});
          if(verb==='重置')C.greeted=false;
          await go('home');
          if(!plan.next.pending.length)toast(verb+'完成'+(A.temporary?' · 仅本次有效':''));
        }
        $('[data-export]',m).onclick=download;
        $('[data-import]',m).onclick=()=>file.click();
        file.onchange=async()=>{
          const src=file.files[0];file.value='';
          if(!src)return;
          if(src.size>8*1024*1024){note('文件过大，请选择游戏导出的备份。');return;}
          try{const plan=A.parse(await src.text());preview(plan);}
          catch{note('无法识别此备份，当前进度未改变。');}
        };
        $('[data-prev]',m)?.addEventListener('click',()=>preview(A.prior,'换回上份进度','换回'));
        $('[data-reset]',m).onclick=()=>preview(A.newGame(),'重置存档','重置');
        $('[data-resume]',m)?.addEventListener('click',()=>{
          if(A.recover()){close(null);go('home');toast('进度已保存');}
          else note('未能保存，请导出备份。');
        });
        const legacies=$$('[data-legacy]',m);
        for(const b of legacies)b.onclick=async()=>{
          const game=b.dataset.legacy, guard=game==='guard';
          try {
            legacies.forEach(x=>x.disabled=true);
            note('正在读取旧版进度…');
            const plan=host?await nativeImport(host,game):A.prepareLocal(guard?'guard':'journey');
            if(!active())return;
            note(!plan&&!host?'当前网址未找到旧档。请在原游戏中导出备份，再选择「导入备份」。':'');
            if(plan)preview(plan,guard?'接续旧版守窑':'接续旧版御瓷行','接续');
          }catch(e){if(active())note(host?e.message:'未能识别旧档，请选择备份文件。');}
          finally{legacies.forEach(x=>x.disabled=false);}
        };
      });
  };
})();
