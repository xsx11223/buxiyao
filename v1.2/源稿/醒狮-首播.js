// 短剧只播放导出的影片。结束时先让真实窑场就位，题字和入口留在页面中。
function makeReel(changeSound){
const $=s=>document.querySelector(s),stage=$('#coverDoor'),clamp=x=>Math.min(1,Math.max(0,x)),write=makeLettering($,clamp)
const veil=$('#hush'),caption=$('#voice'),skip=$('#skipReel'),play=$('#replayReel'),start=$('#startYard')
const intro=window.kilnOpening,film=intro.film,volume=$('#openSound')
let view,begin=0,last=0,job=0,cut=false,entered=false,quiet=false,page='',weapon=0,grab=null,angle=0
let sceneOffset=0,edge=0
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
function finish(){
 if(!view||page!=='cover')return
 if(cut==='movie'){intro.skipNow();return}
 cut=false;stage.dataset.take=4;stage.style.removeProperty('--arrived');film.hidden=true;skip.hidden=true;play.hidden=false;start.disabled=false;veil.style.opacity=0;write(2000,true)
 BXY.Music?.volume()
 tick(performance.now(),true)
}
function arrived(natural){
 delete document.documentElement.dataset.film
 if(!natural){cut=false;finish();return}
 cut='arrive';edge=clamp(film.currentTime-31);begin=performance.now();stage.dataset.take=3;film.hidden=false;tick(begin,true)
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&page&&cut!=='movie')tick(performance.now(),true)})
function enter(q=false,replay=false){
 quiet=q;page='cover';weapon=0;angle=0
 if(!view){
  cut='movie'
  return riverScene($('#quay')).then(v=>{view=v;v.fit();enter(q)}).catch(e=>{
    console.error(e);intro.skipNow();delete document.documentElement.dataset.film
    stage.dataset.take='error';caption.hidden=false;caption.textContent='窑场加载失败，点击重试'
    stage.onclick=()=>location.reload()
  })
 }
 view.fit();
 if(location.hash==='#take'){delete document.documentElement.dataset.film;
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
 begin=performance.now();play.hidden=true;start.disabled=true
 write(0,true)
 if(!entered||replay){
   cut='movie'
   if(!entered)intro.bind(changeSound,arrived)
   else {document.documentElement.dataset.film='';intro.begin()}
   entered=true;BXY.Music?.volume()
 }else finish()
}
function leave(next,q,id){
 cancelAnimationFrame(job);film.pause()
 const same=page===next
 page=next;if(!page)return
 cut=false;weapon=id;angle=0;quiet=q;view.fit();begin=performance.now()-(same?1200:0);tick(performance.now(),true)
}
play.onclick=()=>enter(false,true)
stage.addEventListener('click',e=>{if(cut==='arrive'&&!e.target.closest('button'))finish()})
const s=$('#turnHero')
s.onpointerdown=e=>{grab=[e.clientX,angle];s.setPointerCapture(e.pointerId)}
s.onpointermove=e=>{if(grab){angle=grab[1]+(e.clientX-grab[0])*.013;tick(performance.now(),true)}}
s.onlostpointercapture=()=>{grab=null;angle=0;tick(performance.now(),true)}
addEventListener('resize',()=>{if(view&&page){view.fit();tick(performance.now(),true)}})
return {setSound(on){intro.sound(on)},scenery(){view?.scenery()},enter,leave,finish,playing:()=>cut,arm(i){weapon=i;angle=0;tick(performance.now(),true)}}
}
