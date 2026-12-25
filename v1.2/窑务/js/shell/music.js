// 原创五声旋律。共享音效的 AudioContext，单独混音，玩家首次交互前不创建音源。
(function () {
  'use strict';
  const scores = {
    town:   {bpm:62, key:50, bass:[0,3,4,2,0,-1,3,0], air:[4,5,7,0,6,5,4,0,3,4,5,0,2,0,3,4]},
    winter: {bpm:84, key:48, bass:[0,0,3,4,0,-1,-2,0], air:[5,0,7,8,9,0,7,5,4,3,0,4,5,7,0,4]},
    spring: {bpm:96, key:53, bass:[0,2,3,4,0,2,-1,0], air:[3,5,6,7,0,9,8,6,5,0,3,4,5,7,6,0]},
    stone:  {bpm:108,key:45, bass:[0,0,-1,0,3,2,-1,0], air:[5,4,0,3,5,0,8,7,5,0,4,3,2,3,4,0]}
  };
  const scale = [0,2,4,7,9];
  const pitch = (s,i) => 440 * 2 ** ((s.key - 69 + scale[(i%5+5)%5] + Math.floor(i/5)*12)/12);
  let ctx, track, out, timer, next, tick, room, unlocked=false, quiet=false, scene='town';
  function target(g,x,t,d) {
    const p = g.gain;
    if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t);
    else { p.cancelScheduledValues(t); p.setValueAtTime(p.value,t); }
    p.linearRampToValueAtTime(x,t+d);
  }
  // 调和音、弦与瓷磬的泛音各自衰减。短窗调度，切场景不残留整段音乐。
  function tone(at,hz,len,v,shape='string') {
    const harm = shape==='bell' ? [[1,1],[2.76,.18],[4.1,.068]]
      : shape==='pad' ? [[1,1],[1.004,.39],[2,.17]] : [[1,1],[2,.29],[3,.1]];
    for (const [ratio,amp] of harm) {
      const osc=ctx.createOscillator(), gain=ctx.createGain();
      const attack=shape==='pad'?.25:.019, decay=len/(1+.28*(ratio-1));
      osc.frequency.value=hz*ratio;
      gain.gain.setValueAtTime(0,at);
      gain.gain.linearRampToValueAtTime(v*amp,at+attack);
      gain.gain.exponentialRampToValueAtTime(.00002,at+attack+decay);
      osc.connect(gain).connect(track);osc.start(at);osc.stop(at+attack+decay+.02);
    }
  }
  function beat(n,at) {
    const s=scores[scene], dt=30/s.bpm, bar=Math.floor(n/8), i=n%8, root=s.bass[bar%8];
    if (!i) {
      tone(at,pitch(s,root-5),dt*12,.088,'pad');
      tone(at+.06,pitch(s,root+3),dt*10,.032,'pad');
    }
    if (i===4 || (scene==='stone' && i%2===0)) tone(at,pitch(s,root),dt*4,.035);
    const note=s.air[n%16];
    const answer=(bar%4===2 || bar%4===3) ? 2 : 0;
    if (note && !(i%2 && scene==='town' && bar%4<2) && (bar%8!==7 || i<3))
      tone(at,pitch(s,note+answer+(bar%16>=8?-2:0)),dt*5,i%2?.020:.034);
    if (bar%4===1 && i===6) tone(at,pitch(s,root+8),dt*9,.020,'bell');
    if (scene!=='town' && (i===0 || i===4 || (scene==='stone'&&i===7))) {
      const drum=ctx.createOscillator(), g=ctx.createGain();
      drum.frequency.setValueAtTime(131,at);drum.frequency.exponentialRampToValueAtTime(54,at+.11);
      g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(scene==='stone'?.102:.055,at+.008);
      g.gain.exponentialRampToValueAtTime(.00001,at+.34);drum.connect(g).connect(track);drum.start(at);drum.stop(at+.36);
    }
  }
  function schedule() {
    if (!track || document.hidden) return;
    if (next < ctx.currentTime) next = ctx.currentTime+.025;
    while (next < ctx.currentTime+.23) {
      beat(tick++,next);
      next+=30/scores[scene].bpm;
    }
  }
  function fade() {
    clearInterval(timer);
    if(!track) return;
    const old=track;
    track=null; target(old,0,ctx.currentTime,.38);
    setTimeout(()=>old.disconnect(),480);
  }
  function volume() {
    if(navigator.userActivation?.hasBeenActive)unlocked=true;
    if(!unlocked || !BXY.Save || document.querySelector('#startup[data-failed]'))return;
    const value=BXY.Save.data.settings.music;
    const cinematic=document.documentElement.hasAttribute('data-film') || document.querySelector('#coverDoor[data-take="3"]')
    if(cinematic || document.querySelector('#venture:not([hidden])') || !value || document.hidden || KilnArchive.muted || BXY.UI.current==='travel') {
      if(out)target(out,0,ctx.currentTime,.045);
      fade();return;
    }
    ctx=BXY.UI.audio();
    if (!ctx) return;
    if(!out){
      out=ctx.createGain();out.gain.value=0;
      room=ctx.createDelay(.5);room.delayTime.value=.245;
      const send=ctx.createGain(),low=ctx.createBiquadFilter();
      send.gain.value=.175;low.type='lowpass';low.frequency.value=2300;
      out.connect(ctx.destination);out.connect(room).connect(send).connect(low).connect(ctx.destination);
    }
    target(out,value/100*(quiet?.32:1),ctx.currentTime,.09);
    if(track)return;
    track=ctx.createGain();track.gain.value=0;track.connect(out);target(track,1,ctx.currentTime,.48);
    tick=0;next=ctx.currentTime+.045;schedule();timer=setInterval(schedule,105);
  }
  function transition(name,params={}) {
    const field=name==='battle'||name==='volley';
    const to=!field?'town':params.levelId==='2-4'?'stone':name==='volley'||params.levelId?.startsWith('2-')?'spring':'winter';
    quiet=false;
    if (scene!==to) { fade();scene=to; }
    volume();
  }
  function unlock(e) {
    if(e.isTrusted===false)return;
    unlocked=true;
    volume();
    if(!ctx || ctx.state!=='running')return;
    for(const event of ['pointerdown','keydown'])window.removeEventListener(event,unlock,true);
  }
  for(const event of ['pointerdown','keydown'])window.addEventListener(event,unlock,true);
  document.addEventListener('visibilitychange',volume);
  window.addEventListener('pagehide',fade);
  window.addEventListener('pageshow',volume);
  BXY.Music={transition,volume,duck(on){quiet=!!on;volume();},get scene(){return scene;}};
})();
