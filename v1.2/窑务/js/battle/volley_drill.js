// 合火试阵和正式关卡共用模拟器。额外波次只挂到试阵编号，不改关卡、解锁和存档。
(function(){
  const id='2-volley';
  const formation=[['xianglu','tonghong',5,4,'S'],['guaner','qinghua',6,4,'W'],
    ['hulu','yingqing',4,5,'E'],['tianqiuping','tonglv',6,5,'W']];
  function setup(B){
    const base=B.LevelData['2-1'];
    B.MapData[id]=B.MapData['2-1'];
    B.LevelData[id]={...base,id,fire0:60,coat:null,
      enemies:{...base.enemies,linpi:B.LevelData['2-2'].enemies.linpi},
      waves:[
        {wave:2,t:19.1,exit:'dukou',enemy:'linpi',count:1,gap:1.61},
        {wave:3,t:36.5,exit:'dukou',enemy:'linpi',count:1,gap:1.42},
        {wave:1,t:1,exit:'dukou',enemy:'niwa',count:6,gap:.63},
        {wave:2,t:14,exit:'pifang',enemy:'niwa',count:6,gap:1.1},
        {wave:2,t:19,exit:'dukou',enemy:'niwa',count:5,gap:.75},
        {wave:3,t:33,exit:'dukou',enemy:'niwa',count:7,gap:.64},
        {wave:3,t:35.3,exit:'pifang',enemy:'niwa',count:6,gap:.78}
      ]};
    const team=formation.map(([kind,glaze],i)=>B.Porcelain.toBattleUnit({
      id:'p'+(i+1),kind,glaze,level:2,grade:'zhengpin',fire:'ping'}));
    return {levelId:id,team,formation,seed:1215,tutorial:false};
  }
  const B=window.BXY;
  function release(){
    delete B.LevelData[id];
    delete B.MapData[id];
  }
  B.VolleyDrill={setup,release,start(){B.UI.go('volley');}};
  // 使用同一份战斗逻辑，固定瓷器和关卡只在试阵期间存在。
  B.UI?.register?.('volley',{enter(el,{result:r,chapter=1,returnMode='normal'}={}){
    const field=r&&!r.gaveUp, earned=field && r.win && r.volleyCount>0 && !B.Save.data.flags.volleyDone;
    if(earned)B.Save.mut(d=>{
      d.flags.volleyDone=true;
      d.wallet.kilnMarks=(d.wallet.kilnMarks||0)+1;
    });
    const title=!field?'合火试阵':r.win?(r.stars===3?'滴水不漏':'守住渡口'):'春潮入窑';
    const stats=field?'合火 '+r.volleyCount+' 次　·　单次最多击破 '+r.volleyBest+' 只　·　剩余火种 '+r.fires:'四器守渡 · 三波春潮';
    const hint=field ? (earned?'首胜奖励　窑印 +1':!r.volleyCount?'异釉锁定目标后，可发动合火。':'')
      :'异釉锁定时，敌人血条转为金色。<br>「合火」齐射金色目标，每波一次。';
    el.innerHTML=`<section class="fire-drill"><div>
      <small>中秀渡　·　${B.Save.data.flags.volleyDone?'已完成':'合火首胜　窑印 +1'}</small>
      <h1>${title}</h1><p>${stats}</p>${hint?`<p>${hint}</p>`:''}
      <footer><button class="btn ghost" data-return>返回选关</button>
      <button type="button" class="btn drill-go">${field?'再试一次':'开始试阵'}</button></footer></div></section>`;
    el.querySelector('[data-return]').onclick=()=>B.UI.go('stages',{chapter,mode:returnMode});
    el.querySelector('.drill-go').onclick=()=>B.UI.go('battle',{mode:'drill',levelId:id,chapter,returnMode});
  }});
})();
