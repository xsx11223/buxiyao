// 实战的唯一入口。资源或图形设备故障不生成战报，也不会结算任何奖励。
(function () {
  'use strict';
  const {go,register} = BXY.UI;
  let active=null, serial=0;
  function ready() {
    if (BXY.Battle?.mount || window.BXY_BATTLE_FAILED) return Promise.resolve();
    return new Promise(resolve=>{
      const timer=setTimeout(finish,15000);
      function finish(){
        clearTimeout(timer);
        removeEventListener('bxy-battle-ready',finish);
        removeEventListener('bxy-battle-failed',finish);
        resolve();
      }
      addEventListener('bxy-battle-ready',finish);
      addEventListener('bxy-battle-failed',finish);
    });
  }
  function destroy() {
    const b=active;active=null;
    try { b?.destroy(); } catch (e) { console.error('清理战场失败',e); }
    BXY.Music?.duck(false);
  }
  async function enter(el, params={}) {
    const ticket=++serial, d=BXY.Save.data, drill=params.mode==='drill';
    const levelId=params.levelId || '1-1', mode=params.mode==='ordeal'?'ordeal':'normal';
    const valid=()=>ticket===serial && el.isConnected && BXY.UI.current==='battle';
    const restart=()=>go('battle',params);
    let ended=false;
    function failed(error) {
      if(!valid() || ended)return;
      ended=true;destroy();
      if(error)console.error('战场启动失败',error);
      const moduleMissing=!BXY.Battle?.mount;
      const invalid=error?.name==='LoadoutError';
      const reason=invalid?'请确认关卡已开放，并选用至少一件烧成的瓷器。':
        moduleMissing?'战场资源加载失败，请重新载入游戏。':
          '图形设备暂时不可用。请启用硬件加速，关闭其他占用显卡的应用后重试。';
      el.innerHTML=`<section class="bt-recover"><div role="alert">
        <small>不熄窑　／　守窑</small><h2>${invalid?'请重新编队':'战场未能开启'}</h2>
        <p>${reason}</p><p>本局不计入进度。</p>
        <footer><button class="btn ghost" data-return>${drill?'返回试阵':'返回选关'}</button>
        <button class="btn" data-retry>${invalid?'调整编队':moduleMissing?'重新载入':'重试'}</button></footer>
      </div></section>`;
      el.querySelector('[data-return]').onclick=()=>drill?go('volley',params):go('stages',{chapter:BXY.UI.chapterOf(levelId).id,mode});
      el.querySelector('[data-retry]').onclick=()=>{
        if(invalid)go('team',{levelId:BXY.UI.levelNow(),from:'stages'});
        else if(moduleMissing){
          if(d===BXY.Save.data && BXY.Save.memOnly && !BXY.Save.trial) {
            BXY.UI.toast('请先返回窑场，在设置中导出未保存的进度。');return;
          }
          location.reload();
        } else restart();
      };
      el.querySelector('[data-return]').focus();
    }
    try {
      if(!BXY.Battle?.mount){
        el.innerHTML='<section class="bt-recover"><p role="status">正在准备战场…</p></section>';
        // 允许加载提示立即显示，进场转场无需等待资源网络超时。
        await ready();
        if(!valid())return;
      }
      if(!BXY.Battle?.mount){failed();return;}
      const args=drill ? BXY.VolleyDrill.setup(BXY) : {
        levelId, mode, level:BXY.Ordeal.level(levelId,mode),
        team:d.team.map(id=>d.porcelains.find(p=>p.id===id)).filter(p=>p && p.level>0).map(BXY.Porcelain.toBattleUnit)
      };
      if(!drill && (!args.team.length || !args.level || !BXY.UI.levelPlay(levelId) ||
          (mode==='ordeal' && !BXY.Ordeal.unlocked(d,levelId)))) {
        const error=new Error('当前队伍或关卡不可用');error.name='LoadoutError';failed(error);return;
      }
      el.replaceChildren();
      const instance=BXY.Battle.mount(el,{...args,settings:d.settings,onError:failed,
        onRestart:()=>{if(valid()&&!ended)restart();},
        onEnd:r=>{
          if(!valid()||ended)return;
          ended=true;
          if(drill) {
            const state=active?._S;
            const result={win:r.win,stars:r.stars,gaveUp:r.gaveUp,volleyCount:state?.volleyCount||0,
              volleyBest:state?.volleyBest||0,fires:Math.max(0,state?.fires||0)};
            go('volley',{...params,result});
          } else go('result',{...r,levelId,mode});
        }
      });
      if(ended || !valid())instance?.destroy();
      else active=instance;
    } catch(error){failed(error);}
  }
  register('battle',{enter,leave(){
    serial++;destroy();
    BXY.VolleyDrill?.release?.();
  }});
})();
