// 赏形与演招均取实战网格。陈列台仅编排示范时序，不读写队伍或推演关卡。
import * as T from 'three';
import {spiritRig,spirits,strides} from './kiln_spirits.js';
import {wareFinish} from './kiln_wares.js';
import {strike,casting} from './currents.js';
const foeNames=['游霜','冻匣兵','飞灰鸦','碎冰团','碎冰','霜铃','泥蛙','淋坯','笋将','絮蛾','熄火石魔'];
const notes=[
 ['凝霜突进','低头蓄力，冰冠撞向前排。'],
 ['寒匣重击','瓷盾前推，冰梅应声绽开。'],
 ['振翅掠空','沿空路直抵窑门，交给狙击拦截。'],
 ['碎晶冲撞','冰壳裂开后，碎冰会继续前进。'],
 ['冰凌轻刺','身形虽小，也能从队伍的空隙穿过。'],
 ['鸣铃护阵','摆铃扩散冰甲，保护身旁的寒潮。'],
 ['蹬地越阵','蓄力越过头排，落地时溅起泥点。'],
 ['抛泥挂釉','泥团落在瓷器上，受潮会拖慢攻速。'],
 ['抽节横扫','趁它还没长高，尽早拦住。'],
 ['浮絮随风','成群飞过柳堤，雨里振翅更慢。'],
 ['炉心夺火','炉心亮起时集火，打断夺火。']
];
const wares=['tianqiuping','meiping','yuhuchun','jingping','xianglu','jiangjunguan','hulu','denglongzun','qinghuapan','cishi'];
const tau=Math.PI*2,clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x)),V=T.Vector3;
export function cabinet(host,{kind='dongxiabing',exit=()=>{},glaze='qinghua',demo=false,walk=false},{loadGLB,glazeMat,skyEnv}){
  const root=document.createElement('section');root.className='yaoLab cb';host.append(root);
  const $=q=>root.querySelector(q),P=BXY.Porcelain;
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
  renderer.setSize(1600,900,false);renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.99;
  root.innerHTML='<div class="labSky"></div><div class="cbNebel"></div><div class="labHead"><button data-cmd="back">‹　返回</button><b>图鉴</b><nav><button data-tab="0">寒潮</button><button data-tab="1">春潮</button><button data-tab="2">瓷器</button></nav><button data-cmd="pause">暂停</button><button data-cmd="rate">原速</button></div><div class="cbLabel"></div><div class="cbControls"></div><div class="cbRow"></div>';
  root.insertBefore(renderer.domElement,$('.labHead'));
  const canvas=renderer.domElement,scene=new T.Scene(),cam=new T.PerspectiveCamera(29,16/9,.01,36);
  cam.position.set(0,2.28,5.43);cam.lookAt(0,.49,0);cam.updateMatrixWorld();
  const sky=skyEnv(),gen=new T.PMREMGenerator(renderer),env=gen.fromScene(sky,.036);gen.dispose();scene.environment=env.texture;
  sky.traverse(m=>{m.geometry?.dispose();m.material?.dispose();});
  const light=(c,p,x,y,z)=>{const a=new T.DirectionalLight(c,p);a.position.set(x,y,z);scene.add(a);return a;};
  light(0xffe9cc,2.33,-3,5,3);const rim=light(0x8fdcff,2.58,3,2,-3);light(0xffc68c,.41,-1,2,-3);
  scene.add(new T.HemisphereLight(0xcfebff,0xa17e6d,.69));
  const ownSet=new Set(),own=g=>(ownSet.add(g),g),pod=new T.Group(),stage=new T.Group();
  scene.add(pod,stage);
  const fx=[],anim=[],pieces=new Set();
  let age=0,frame=0,last=performance.now(),id=0,speed=1,paused=false,dead=false,ready=false,pan=0,drag=null,actor=null,target=null,orb=null,marked=0;
  const cx=.49;
  pod.position.x=cx;
  const dial=document.createElement('canvas');dial.width=dial.height=1024;
  const c=dial.getContext('2d');c.translate(512,512);
  const grad=c.createRadialGradient(-98,-100,23,0,0,512);
  grad.addColorStop(0,'#546c77');grad.addColorStop(.63,'#1c3549');grad.addColorStop(1,'#101d2a');
  c.fillStyle=grad;c.fillRect(-512,-512,1024,1024);
  const disc=(r,col,w)=>{c.beginPath();c.arc(0,0,r,0,tau);c.lineWidth=w;c.strokeStyle=col;c.stroke();};
  [164,241,305,433,443,481,487,508].forEach((r,i)=>disc(r,i>=3?'#dba861':'#bbd3ca44',i===4?4:2));
  for(let i=0;i<96;i++){
    c.rotate(tau/96);c.fillStyle=i%4?'#efd2929c':'#fddda4';c.fillRect(-2,450,4,i%4?12:26);
    if(i%8===0){
      c.beginPath();c.moveTo(-80,319);c.bezierCurveTo(-12,330,-41,393,0,414);c.bezierCurveTo(41,393,12,330,80,319);c.strokeStyle='#efcd8966';c.lineWidth=3;c.stroke();
      c.beginPath();c.moveTo(0,354);c.lineTo(-10,378);c.lineTo(0,396);c.lineTo(10,378);c.closePath();c.fillStyle='#f5c173ab';c.fill();
    }
  }
  const dialTex=own(new T.CanvasTexture(dial));dialTex.colorSpace=T.SRGBColorSpace;dialTex.anisotropy=4;
  function mesh(g,m,parent=pod){const obj=new T.Mesh(own(g),own(m));parent.add(obj);return obj;}
  const top=mesh(new T.CircleGeometry(1,128),new T.MeshStandardMaterial({map:dialTex,roughness:.36,metalness:.12}));
  top.rotation.x=-Math.PI/2;
  [[1,.957,.149,-.079,0x112736],[1.006,1.006,.016,-.014,0xc18b45],[.988,.989,.025,-.132,0xa97636],[.963,1.019,.049,-.165,0x182030]].forEach(([a,b,h,y,color])=>{
    mesh(new T.CylinderGeometry(a,b,h,96),new T.MeshStandardMaterial({color,metalness:.46,roughness:.31})).position.y=y;
  });
  const sc=document.createElement('canvas');sc.width=sc.height=96;const z=sc.getContext('2d'),shadow=z.createRadialGradient(48,48,1,48,48,48);shadow.addColorStop(0,'#000e');shadow.addColorStop(.49,'#03071183');shadow.addColorStop(1,'#0000');z.fillStyle=shadow;z.fillRect(0,0,96,96);
  const shade=own(new T.CanvasTexture(sc));
  function drop(x,w){
    const m=mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:shade}),stage);
    m.scale.set(w,w,1);m.rotation.x=-Math.PI/2;m.position.set(x,.006,0);return m;
  }
  const grit=new T.BufferGeometry(),positions=[];
  for(let i=0;i<130;i++)positions.push(3.7*Math.sin(i*17.25),2.8*Math.cos(i*.79),-1.7-.35*Math.sin(i*8));
  grit.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const dust=new T.Points(own(grit),own(new T.PointsMaterial({color:0xffdb95,transparent:true,opacity:.48,size:.018,depthWrite:false})));scene.add(dust);
  const type=k=>wares.includes(k)?2:spirits.indexOf(k)<6?0:1;
  function controls(){
    const page=type(kind),china=page===2,i=spirits.indexOf(kind),gs=P.GLAZES;
    const names=china?wares:spirits.filter(k=>type(k)===page);
    root.dataset.page=String(page);
    $('.cbRow').innerHTML=names.map(k=>'<button data-id="'+k+'" aria-pressed="'+(k===kind)+'">'+(china?P.KINDS[k].name:foeNames[spirits.indexOf(k)])+'</button>').join('');
    for(const b of root.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',String(+b.dataset.tab===page));
    const title=china?P.KINDS[kind].name:foeNames[i];
    const subtitle=china?P.ROLES[P.KINDS[kind].role].name+'　·　'+gs[glaze].name:notes[i][0];
    const info=china?'普攻　'+(P.attackOf(kind)?.name||'单击')+'<br>大招　'+P.ultOf(kind).name:notes[i][1];
    $('.cbLabel').innerHTML='<small>'+['冬　·　陶阳里','春　·　昌江畔','器　·　窑中藏'][page]+'</small><h1>'+title+'</h1><h2>'+subtitle+'</h2><p>'+info+'</p>';
    $('.cbControls').innerHTML=(china?Object.entries(gs).map(([k,v])=>'<button data-hue="'+k+'" '+(P.GIFTS?.[kind]&&P.GIFTS[kind].glaze!==k?'disabled':'')+' aria-pressed="'+(glaze===k)+'"><i style="background:'+v.color+'"></i>'+v.name+'</button>').join(''):'<button data-cmd="mode">'+(demo?'返回赏形':(['xu_e','feihuiya'].includes(kind)?'看振翅':kind==='shuangling'?'看护阵':'看出招'))+'</button>')+
      (!china?(demo?'<button data-cmd="play">再放一次</button>':'<button data-cmd="walk" aria-pressed="'+walk+'">'+(walk?'停下':'看走动')+'</button>'):'')+'<span>'+(demo?'实战动作演示':'左右拖动　转动细看')+'</span>';
    $('[data-cmd=pause]').textContent=paused?'继续':'暂停';
    $('[data-cmd=rate]').textContent=speed===1?'原速':'半速';
  }
  function clear(){
    for(const e of fx)e.dispose?.();fx.length=0;
    for(const r of anim)r.dispose();anim.length=0;
    for(const r of pieces){r.dispose();ownSet.delete(r);}pieces.clear();
    stage.clear();actor=target=orb=null;
  }
  function asset(obj,x,width,height){
    const b=new T.Box3().setFromObject(obj,true),d=b.getSize(new V()),mid=b.getCenter(new V());
    const wrap=new T.Group();wrap.position.x=x;
    wrap.scale.setScalar(Math.min(width/Math.max(d.x,d.z),height/d.y));
    obj.position.sub(new V(mid.x,b.min.y,mid.z));wrap.add(obj);
    wrap.position.y=.015;stage.add(wrap);return wrap;
  }
  async function refresh(){
    const ticket=++id,china=type(kind)===2;
    if(china){demo=walk=false;glaze=P.GIFTS?.[kind]?.glaze||glaze;}
    paused=false;ready=false;pan=0;controls();
    const g=await loadGLB('pc_'+(china?kind:'meiping'));
    if(dead||id!==ticket)return;
    clear();age=0;marked=0;
    const aerial=['feihuiya','xu_e'].includes(kind);
    const duel=demo&&!aerial&&kind!=='shuangling';
    pod.scale.set(duel?1.54:1.045,.74,duel?.986:1.018);pod.position.x=duel?.388:cx;
    rim.color.setHex(type(kind)===1?0xffc373:0x95e6ff);
    if(china||duel){
      const model=g.scene.clone(true);
      model.traverse(m=>{
        if(!m.isMesh)return;
        if(/stand|wood/i.test(m.name+' '+m.material.name)&&kind!=='qinghuapan'){m.visible=false;return;}
        m.material=wareFinish(m,china?glaze:'qinghua',null,glazeMat);pieces.add(m.material);
      });
      target=asset(model,duel?1.315:cx,duel?.581:1.55,duel?.86:1.475);
      if(china)actor=target;
      const d=drop(target.position.x,duel?.97:1.49);pieces.add(d.material);pieces.add(d.geometry);
    }
    if(!china){
      const r=spiritRig(kind,{show:true});anim.push(r);
      actor=asset(r.obj,duel?-.325:cx,duel?(kind==='niwa'?1.09:1.39):1.926,duel?1.16:(kind==='sunjiang'?1.18:1.38));
      const d=drop(actor.position.x,duel?1.23:1.65);actor.userData.shadow=d;pieces.add(d.material);pieces.add(d.geometry);
      if(kind==='linpi'&&demo){
        orb=mesh(new T.DodecahedronGeometry(.134),new T.MeshStandardMaterial({color:0xae6731,roughness:.24}),stage);
        orb.visible=false;pieces.add(orb.material);pieces.add(orb.geometry);
      }
    }
    ready=true;root.dataset.ready=kind;
  }
  function pose(dt){
    const china=type(kind)===2,air=kind==='feihuiya'||kind==='xu_e',duel=!!target&&!china;
    actor.rotation.y=pan+(duel?.81:kind==='cishi'?-1.13:china?-.16:-.32)+.10*Math.sin(age*Math.PI/1.8);
    if(china)return;
    const r=anim[0],cd=1.25-age,lunge=demo&&!air,prep=cd>0&&cd<.6&&lunge;
    const frog=kind==='niwa',bell=kind==='shuangling',mud=kind==='linpi',boss=kind==='shimo',bamboo=kind==='sunjiang';
    const cast=bell?1.25:frog?1.74:mud?1.75:1.25;
    const jump=frog&&demo?smooth((age-1.12)/.62):0;
    const hopBack=frog&&demo?smooth((age-2.27)/.71):0;
    if(duel)actor.position.x=-.325+(frog?.694*(jump-hopBack):mud?0:.14*Math.sin(Math.PI*clamp((age-1.17)/.53)));
    const x=actor.position.x;
    actor.position.y=.015+(air?.208+.036*Math.sin(age*3):.01)+Math.sin(Math.PI*jump)*.48+Math.sin(Math.PI*hopBack)*.196;
    const marching=walk||demo&&(air||age<.72||age>2.94);
    const shadow=actor.userData.shadow;
    shadow.position.x=x;
    shadow.material.opacity=1-.68*Math.sin(Math.PI*jump)-.32*Math.sin(Math.PI*hopBack);
    const f={still:!marching,spd:strides[kind][0],dir:[1,0],atk:1,blocker:prep,blockT:prep?1-cd:0,wind:mud&&prep?{at:1.25}:null,channel:boss&&prep,cd,nodes:bamboo&&age>1.54?1:0,air:jump>0&&jump<1||hopBack>0&&hopBack<1,jumps:jump>=1&&hopBack<1?1:0};
    if(lunge&&age>=1.25&&!marked){r.cue(mud?'throw':bell?'aura':'strike');marked=1;}
    if(lunge&&age>=cast&&marked===1){
      marked=2;
      if(bell||frog)casting(scene,fx,kind,new V(x,.051,0),BXY.UI.reduced);
      if(!bell)strike(scene,fx,kind,new V(x+.19,.63,.08),new V(1.315,0,0),BXY.UI.reduced);
      BXY.UI.sfx(bell?'chime':'guard');
    }
    if(orb){const u=clamp((age-1.25)/.5);orb.visible=u>0&&u<1;
      if(prep)r.ball.getWorldPosition(orb.position);
      if(!orb.userData.begin||prep)orb.userData.begin=orb.position.clone();
      if(orb.visible){orb.position.copy(orb.userData.begin).lerp(new V(1.315,.49,.02),u);orb.position.y+=2.35*u*(1-u);}
    }
    r.tick(f,age,dt);
  }
  function draw(now){
    frame=requestAnimationFrame(draw);const dt=Math.min(.07,Math.max(0,(now-last)/1000))*speed;last=now;
    if(!root.isConnected){destroy();return;}
    if(!ready||document.hidden)return;
    if(!paused){
      age+=dt;dust.position.y=.17*Math.sin(now*.00065);
      if(demo&&age>=3.6){if(BXY.UI.reduced){paused=true;controls();}else {age=0;marked=0;}}
      pose(dt);for(let i=fx.length-1;i>=0;i--)if(!fx[i].update(dt))fx.splice(i,1);
    }
    renderer.render(scene,cam);
  }
  function destroy(){
    if(dead)return;dead=true;cancelAnimationFrame(frame);clear();ownSet.forEach(o=>o.dispose());env.dispose();renderer.dispose();
    root.remove();window.removeEventListener('keydown',key,true);
  }
  const close=()=>{destroy();exit();};
  function key(e){if(e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();close();}}
  window.addEventListener('keydown',key,true);
  root.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    const d=b.dataset;
    if(d.cmd==='back'){close();return;}
    if(d.cmd==='pause'){paused=!paused;controls();return;}
    if(d.cmd==='rate'){speed=speed===1?.5:1;controls();return;}
    if(d.cmd==='mode'){demo=!demo;walk=false;}
    if(d.cmd==='walk'){walk=!walk;controls();return;}
    if(d.hue)glaze=d.hue;
    if(d.id)kind=d.id;
    if(d.tab)kind=['dongxiabing','linpi','tianqiuping'][+d.tab];
    refresh();
  };
  canvas.onpointerdown=e=>{drag={p:e.pointerId,x:e.clientX,y:pan};canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{
    if(!drag||e.pointerId!==drag.p)return;
    const next=drag.y+tau*(e.clientX-drag.x)/canvas.getBoundingClientRect().width*1.78;
    if(actor)actor.rotation.y+=next-pan;pan=next;
  };
  canvas.onlostpointercapture=()=>drag=null;refresh();frame=requestAnimationFrame(draw);return {destroy};
}
