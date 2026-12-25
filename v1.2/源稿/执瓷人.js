
const renderer=new T.WebGLRenderer({canvas:view,antialias:true,alpha:true,powerPreference:'low-power'})
const elevation=()=>0,hero={rig:character(0),x:0,z:0,kind:0,speed:0,vx:0,vz:0,yaw:.24,dash:0}
const j=hero.rig.j,weave=makeSash(),mesh=[rigs.get(0).g]
let rear=false,life=0,turning=0,grab=null,twist=0,key=0,visible=false,previous=0,job=0,still=false
studioLight()
sky.color.set(0xfff2d7);sky.groundColor.set(0xd8a084);sky.intensity=1.03
edge.color.set(0xffd99e);edge.position.set(-6,3,-4);edge.intensity=4.2
sun.position.set(-2,5,4);sun.color.set(0xffecd5);sun.intensity=2.15
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.035
const side=new T.DirectionalLight(0xe3f1ff,.87);side.position.set(4,3,2);scene.add(side)
cam.fov=25;cam.near=.1;cam.far=20
const front={active:true,stance(f,t){
 const lift=sin(t*2.79)*.009
 Object.assign(f,key===2?{x:-.216,y:.212,z:-.16,angle:.34,rise:.23,lean:.11,coil:-.36,step:.25,sink:.24,lead:.048,press:.23}:
 {x:key===1?-.355:-.407,y:(key===1?.116:.07)+lift,z:.35,angle:(key===1?-.423:-.56)+lift,rise:(rear?-.695:key===1?-.199:-.349)+lift,lean:.07+lift,coil:-.105,step:.32,sink:.122,press:.29,lead:.034,free:.18+lift,side:-.08,pose:.226})}}
function fit(){
 if(!visible)return
 width=view.clientWidth;height=view.clientHeight
 if(!width||!height)return
 const res=Math.min(1.8,Math.max(1,devicePixelRatio,640/Math.max(width,height)),1390/Math.max(width,height))
 renderer.setPixelRatio(res);renderer.setSize(width,height,false)
 cam.aspect=width/height;cam.position.set(.035,rear?1.14:1.54,5.56);cam.lookAt(0,rear?.87:.946,0);cam.updateProjectionMatrix()
 render(0)
}
function render(dt){
 life+=dt
 turning+=((twist+(rear?2.87:key===2?-.51:key===1?.318:.23))-turning)*(dt?1-Math.exp(-dt*10):1)
 hero.yaw=turning
 driveSword(hero,j,dt,life)
 j.face.rotation.x-=.078+.022*cos(life*1.3)
 j.face.rotation.y+=.126+.071*sin(life*.84)
 weave(dt,life,rear?.92:.89)
 renderer.render(scene,cam)
}
function loop(now){
 if(!visible||still)return
 if(!document.hidden&&now-previous>32){render(Math.min(.064,(now-previous)/1000));previous=now}
 job=requestAnimationFrame(loop)
}
function arm(n){
 if(key!==n){
  key=arms.id=n
  if(!mesh[n])mesh[n]=rigTemplate(0,n).g
  hero.rig.body.geometry=mesh[n]
 }
 if(visible)render(0)
}
if(quay)return makeQuay({T,V,C,pi,TAU,sin,cos,abs,pow,max,min,sqrt,atan2,hypot,floor,clamp,mix,smooth,turn,hash,dice,scene,cam,world,actors,FX,sun,sky,edge,side,renderer,hero,arm,
 pose(t,yaw,dt){width=view.clientWidth||16;height=view.clientHeight||9;rear=yaw>1.57;hero.yaw=yaw;driveSword(hero,j,dt,t);weave(dt,t,rear?.92:.89)},mat,plain,canvasTex,repeat,put,box,span,obj,group,cube,plane,groundPlane,cylinder,hoop,profile,ico,ball,shade,softMap})
view.onpointerdown=e=>{
 view.setPointerCapture(e.pointerId);grab=[e.pointerId,e.clientX,twist]
}
view.onpointermove=e=>{
 if(!grab||grab[0]!==e.pointerId)return
 twist=grab[2]+(e.clientX-grab[1])*.013
 if(still)render(0)
}
view.onlostpointercapture=()=>{
 grab=null;twist=0;turning=atan2(sin(turning),cos(turning))
 if(still)render(0)
}
const observer=new ResizeObserver(fit);observer.observe(view)
return {arm,show(active,quiet=false,cover=false){
 rear=cover
 if(rear){twist=0;arm(0)}
 sun.intensity=rear?.42:2.15
 side.intensity=rear?.32:.87
 sky.intensity=rear?.56:1.03;edge.intensity=rear?5.6:3.1
 edge.position.set(rear?2:-6,3,-4)
 cancelAnimationFrame(job);visible=active;still=quiet;if(!visible)return;fit();if(!still)job=requestAnimationFrame(loop)}}
