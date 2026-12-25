// 短剧只播放导出的影片。结束时先让真实窑场就位，题字和入口留在页面中。
function makeReel(changeSound){
const $=s=>document.querySelector(s),stage=$('#coverDoor'),clamp=x=>Math.min(1,Math.max(0,x)),write=makeLettering($,clamp)
const veil=$('#hush'),caption=$('#voice'),skip=$('#skipReel'),play=$('#replayReel'),start=$('#startYard')
const film=document.createElement('video'),volume=document.createElement('button')
film.id='arrival';film.playsInline=true;film.muted=false;film.defaultMuted=false;film.hidden=true
film.disablePictureInPicture=true;film.preload='none';film.setAttribute('aria-label','不熄窑，夺火')
volume.id='openSound';volume.hidden=true;volume.type='button'
stage.prepend(film);play.before(volume)
let view,begin=0,last=0,job=0,cut=false,entered=false,quiet=false,page='',weapon=0,grab=null,angle=0
let serial=0,readyTimer=0,broken=false,pausedByPage=false,voiceOn=true,preferredSound=true
// 昌江边执剑回望，后拉到首页。
const landing=31.0, filmURL='../不熄窑·夺火.mp4'
let subtitleFrame=0
function queueSubtitles(){
 if(!film.requestVideoFrameCallback||cut!=='movie'||subtitleFrame||voiceOn)return
 subtitleFrame=film.requestVideoFrameCallback((_,frame)=>{
   subtitleFrame=0
   subtitle(frame.mediaTime)
   queueSubtitles()
 })
}
function stopSubtitles(){
 if(subtitleFrame)film.cancelVideoFrameCallback(subtitleFrame)
 subtitleFrame=0
}
let sceneOffset=0
let edge=0,watchId=0
// 讲述字幕开始
const lines=[[1.11,2.3,"那一夜，"],[2.3,4.27,"石魔踏着昌江的浪，"],[4.27,6.35,"吸尽了景德镇的窑火。"],[6.94,8.19,"没了窑火，"],[8.19,9.47,"镇上的瓷器，"],[9.47,10.95,"熬不过这个寒冬。"],[12.72,13.81,"可墙角里，"],[13.81,15.4,"有一柄青花瓷剑，"],[15.4,17.08,"还闪着微光。"],[22.06,23.51,"石魔带着火种，"],[23.51,24.77,"顺江而去。"],[26.25,27.52,"少年提起剑，"],[27.52,28.39,"追了上去。"],[28.39,29.83,"他要把那团火，"],[29.83,30.97,"带回家。"]]
function subtitle(t=film.currentTime){
 if(cut!=='movie')return
 const active=voiceOn?null:lines.find(([a,b])=>t>=a&&t<b)
 const word=active?.[2]||''
 if(caption.textContent!==word)caption.textContent=word
 caption.hidden=!word
}
// 讲述字幕结束
function watchEnd(){
 if(cut!=='movie')return
 if(film.ended||film.currentTime>=landing){credits();return}
 if(film.currentTime>landing-.86)watchId=requestAnimationFrame(watchEnd)
}
function tick(n,force=false){
 if(!view||!page)return
 cancelAnimationFrame(job)
 if((!quiet||cut==='arrive')&&cut!=='movie')job=requestAnimationFrame(t=>tick(t))
 if((document.hidden&&!force)||(!force&&n-last<29))return
 const dt=Math.min(.068,Math.max(.001,(n-last)*.001)),t=Math.max(0,(n-begin)/1000)
 last=n
 let i=4,u=0
 if(cut==='arrive'){
  const elapsed=t+edge
  const portrait=stage.clientWidth/stage.clientHeight<1.34
  const f=clamp((elapsed-.12)/(portrait?.47:.28))
  film.style.opacity=1-f*f*(3-2*f)
  i=3;u=clamp(elapsed/3.26)
  stage.style.setProperty('--arrived',String(clamp((elapsed-1.47)/1.1)))
  if(portrait){veil.style.background='#152432';veil.style.opacity=.84*Math.sin(f*Math.PI)}
  write(Math.max(0,(elapsed-2.15)*954))
  if(elapsed>=4.07){
    sceneOffset=1.55+elapsed-n*.001
    finish(true)
    return
  }
 }
 view.draw(cut==='arrive'?1.55+t+edge:quiet?.8:n*.001+sceneOffset,page,i,u,dt,weapon,quiet||page==='cover'?1:clamp(t/.93),angle,30)
}
function stop(ringOut=false){
 stopSubtitles()
 cancelAnimationFrame(watchId);clearTimeout(readyTimer);if(!ringOut)film.pause();pausedByPage=false;serial++
 caption.textContent='';caption.hidden=true;volume.hidden=true
}
function finish(natural=false){
 if(!view||page!=='cover')return
 const ringOut=natural===true&&cut==='arrive'&&!film.ended
 stop(ringOut);cut=false;stage.dataset.take=4;stage.style.removeProperty('--arrived');film.hidden=true;skip.hidden=true;play.hidden=broken;start.disabled=false;veil.style.opacity=0;write(2000,true)
 tick(performance.now(),true)
}
function credits(){
 if(cut!=='movie')return
 stopSubtitles();cancelAnimationFrame(watchId);volume.hidden=true;cut='arrive';caption.hidden=true
 skip.hidden=true;edge=clamp(film.currentTime-landing);begin=performance.now();stage.dataset.take=3;tick(begin,true)
}
function failed(){
 if(!cut)return
 broken=true;finish()
}
function sound(on){
 voiceOn=on;film.muted=!on;subtitle();if(on)stopSubtitles();else queueSubtitles()
 volume.textContent=on?'静音':'开启声音';volume.setAttribute('aria-label',on?'将开场短剧静音':'开启短剧声音')
}
// 浏览器可能只允许静音起播。临时静音不写入玩家的声音设置。
function resumeFilm(){
 const id=serial
 if(document.hidden){pausedByPage=true;return}
 film.play().catch(()=>{
  if(id!==serial||pausedByPage||cut!=='movie')return
  if(!voiceOn){failed();return}
  sound(false)
  film.play().catch(()=>{if(id===serial&&!pausedByPage&&cut==='movie')failed()})
 })
}
function showFilm(){
 const id=++serial;cut='movie';stage.dataset.take='movie'
 caption.hidden=true;volume.hidden=false;film.style.opacity=1;film.hidden=false
 if(!film.hasAttribute('src'))film.src=filmURL
 else if(film.currentTime>0)film.currentTime=0
 sound(preferredSound);tick(performance.now(),true)
 clearTimeout(readyTimer)
 readyTimer=setTimeout(()=>{if(id===serial&&!document.hidden&&film.readyState<2)failed()},7500)
 resumeFilm()
}
film.addEventListener('playing',()=>clearTimeout(readyTimer))
film.addEventListener('error',failed)
film.addEventListener('ended',credits)
film.addEventListener('timeupdate',()=>{if(!film.requestVideoFrameCallback)subtitle();cancelAnimationFrame(watchId);if(film.currentTime>landing-.86)watchEnd()})
volume.onclick=()=>{changeSound(!voiceOn);if(film.paused)resumeFilm()}
document.addEventListener('visibilitychange',()=>{
 if(cut){
  if(document.hidden){pausedByPage=cut==='movie'||!film.paused;film.pause()}
  else if(pausedByPage){pausedByPage=false;resumeFilm()}
 }else if(!document.hidden&&page)tick(performance.now(),true)
})
function enter(q=false,replay=false){
 quiet=q;page='cover';weapon=0;angle=0
 if(!view){
  // 首次加载三维窑场时并行读取开场片头。
  if(location.hash!=='#take'&&!film.hasAttribute('src')){
   film.preload='auto';film.src=filmURL
  }
  stage.dataset.take='loading';caption.hidden=true;caption.textContent='';skip.hidden=true
  return riverScene($('#quay')).then(v=>{view=v;v.fit();enter(q)}).catch(e=>{console.error(e);stage.dataset.take='error';caption.hidden=false;caption.textContent='未能装入三维窑场，请用开启硬件加速的浏览器重试。'})
 }
 view.fit();
 if(location.hash==='#take'){
   skip.hidden=play.hidden=film.hidden=volume.hidden=caption.hidden=true
   window.sceneFrame=(k,backdrop=false)=>{
     const secs=k/24, u=clamp(secs/3.26),done=secs>=4.07
     window.__emptyBank=backdrop
     stage.dataset.take=done?'4':'3'
     stage.style.visibility=backdrop?'hidden':'visible'
     start.disabled=!done
     stage.style.setProperty('--arrived',String(clamp((secs-1.47)/1.1)))
     view.draw(1.55+secs,'cover',done?4:3,u,1/24,0,1,0,30)
     write(done?2000:Math.max(0,(secs-2.15)*954),true)
     play.hidden=true;start.style.opacity=clamp((secs-4.07)/.37)
   }
   window.sceneFrame(0)
   return
 }
 const opening=!broken&&(replay||!entered);entered=true;begin=performance.now();play.hidden=true;start.disabled=true;skip.hidden=!opening
 write(0,true)
 if(opening)showFilm();else finish()
}
function leave(next,q,id){
 cancelAnimationFrame(job);if(cut)stop();else if(!film.paused)film.pause()
 let same=page===next
 page=next;if(!page)return
 cut=false;weapon=id;angle=0;quiet=q;view.fit();begin=performance.now()-(same?1200:0);tick(performance.now(),true)
}
skip.onclick=()=>finish();play.onclick=()=>enter(false,true)
stage.addEventListener('click',e=>{
 if(!cut||e.target.closest('button'))return
 if(cut==='movie'&&preferredSound&&!voiceOn){sound(true);if(film.paused)resumeFilm();return}
 finish()
})
const s=$('#turnHero')
s.onpointerdown=e=>{grab=[e.clientX,angle];s.setPointerCapture(e.pointerId)}
s.onpointermove=e=>{if(grab){angle=grab[1]+(e.clientX-grab[0])*.013;tick(performance.now(),true)}}
s.onlostpointercapture=()=>{grab=null;angle=0;tick(performance.now(),true)}
addEventListener('resize',()=>{if(view&&page){view.fit();tick(performance.now(),true)}})
return {setSound(on){preferredSound=on;sound(on)},scenery(){view?.scenery()},enter,leave,finish,playing:()=>cut,arm(i){weapon=i;angle=0;tick(performance.now(),true)}}
}
