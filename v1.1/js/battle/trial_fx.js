import {wareFinish} from './kiln_wares.js';
import {spiritRig} from './kiln_spirits.js';
// 试招台与实战共用器型普攻、釉效、大招和格子判定。演示不消耗薪火，不影响存档。
import * as T from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {signatures,FAMILY} from './fx_glazes.js';
import {playUltimate,playGiftAttack} from './fx_ultimate.js';
import {createPorcelainFx} from './fx_porcelain3d.js';
const V=T.Vector3,clamp=n=>Math.max(0,Math.min(1,n));
export function openTrials(host,{kind='tianqiuping',glaze='qinghua',initial='normal',exit=()=>{},inline=false,grade=null},{loadGLB,skyEnv,glazeMat,placeholderPorcelain,placeholderEnemy}){
  const P=BXY.Porcelain,D=BXY.PorcelainData,sim=BXY.BattleSim;
  const root=document.createElement('section');root.className=inline?'yaoLab inline-trial':'yaoLab';host.append(root);
  const roster=BXY.UI.shownKinds();
  const roleOf=k=>P.KINDS[k].role;
  const intro={qinghua:'缠枝莲 · 穿透',tonghong:'朱焰 · 暴击',tonglv:'孔雀斑 · 溅射',yingqing:'冰裂纹 · 减速'};
  const $=sel=>root.querySelector(sel);
  const controls=(arr,attr,fn)=>arr.map(v=>'<button data-'+attr+'="'+v+'">'+fn(v)+'</button>').join('');
  root.innerHTML='<div class="labSky"></div><div class="labGlass"></div><div class="labHead"><button data-lab="exit">‹　返回</button><b>试招</b><span>切换招式看效果　·　不消耗薪火</span><button data-lab="pause">暂停</button><button data-lab="speed">原速</button></div>'+
    '<div class="labLabel"><div></div><strong></strong></div><div class="labFoot"><div class="labText"></div>'+
    '<div class="labTools"><div class="labGlaze">'+controls(Object.keys(FAMILY),'color',k=>'<i style="--m:'+FAMILY[k][1]+'"></i>'+P.GLAZES[k].name)+'</div><div class="labControls"><button data-lab="normal">普攻</button><button data-lab="skill">小技能</button><button data-lab="ultimate">三级大招</button><button data-lab="play">再放一次</button></div></div>'+
    '<div class="labSkills">'+controls(roster,'kind',k=>'<img alt="" src="assets/ui/unit/'+k+'_'+(P.GIFTS[k]?.glaze||P.defaultGlaze(k))+'.webp"><span>'+P.KINDS[k].name+'<small>'+P.ROLES[roleOf(k)].name+'</small></span>')+'</div></div>';
  if(inline){
    for(const node of root.querySelectorAll('.labHead,.labFoot,.labLabel'))node.hidden=true;
    root.insertAdjacentHTML('beforeend','<span class="trial-tag">三维试招</span><button class="trial-replay" data-lab="play">再放一次</button>');
  }
  let renderer;
  try{renderer=new T.WebGLRenderer({alpha:true,antialias:true});}catch{
    root.insertAdjacentHTML('beforeend','<p class="trial-err">无法显示三维场景，请在浏览器开启硬件加速后重试。</p>');
    root.querySelector('[data-lab="exit"]').onclick=()=>{root.remove();exit();};return {destroy:()=>root.remove()};
  }
  renderer.setSize(inline?1080:1600,inline?438:900,false);renderer.toneMapping=T.ACESFilmicToneMapping;
  root.insertBefore(renderer.domElement,$('.labGlass'));
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,inline?720/292:16/9,.1,60),sky=skyEnv(),gen=new T.PMREMGenerator(renderer);
  const env=gen.fromScene(sky,.02);scene.environment=env.texture;gen.dispose();
  sky.traverse(m=>{m.geometry?.dispose();m.material?.dispose();});
  const resources=new Set(),own=obj=>(resources.add(obj),obj);
  const light=new T.DirectionalLight(0xffeed1,3.27);light.position.set(-4,6,3);scene.add(light);
  const rim=new T.DirectionalLight(0x8ceeff,2.86);rim.position.set(3,4,-4);scene.add(rim);
  const splash=new T.PointLight(0xffdda3,0,4);scene.add(splash);
  scene.add(new T.HemisphereLight(0xcbe6ff,0x51352e,1.02));
  const pass=own(new T.BoxGeometry(1,1,1)),floor=new T.Group();scene.add(floor);
  const tile=own(new T.MeshStandardMaterial({color:0x1c3449,roughness:.48,metalness:.33}));
  const mat=own(new T.MeshStandardMaterial({color:0x183044,roughness:.56,metalness:.38}));
  const border=own(new T.MeshStandardMaterial({color:0x9d7750,roughness:.54,metalness:.45}));
  const box=(m,x,y,z,w,h,d)=>{const o=new T.Mesh(pass,m);o.scale.set(w,h,d);o.position.set(x,y,z);floor.add(o);};
  box(border,4.5,-.176,3.5,9.1,.115,7.1);
  const canvas=document.createElement('canvas');canvas.width=canvas.height=768;
  const c=canvas.getContext('2d');c.translate(384,384);c.strokeStyle='#dfbd7c';c.lineWidth=1.65;
  for(const r of [123,137,303,321,363,369]){c.beginPath();c.arc(0,0,r,0,6.29);c.stroke();}
  for(let i=0;i<32;i++){
    c.rotate(Math.PI/16);c.beginPath();c.moveTo(0,-136);c.bezierCurveTo(-90,-176,-14,-261,0,-301);c.bezierCurveTo(0,-221,76,-196,0,-136);c.stroke();
    c.stroke(new Path2D('M-28 -325 Q-9 -325 0 -358 Q9 -326 34 -325 M-4 -344 L0 -351 L4 -344 L0 -337Z'));
  }
  const pattern=own(new T.CanvasTexture(canvas));pattern.colorSpace=T.SRGBColorSpace;
  const front=own(new T.PlaneGeometry()),m=own(new T.MeshBasicMaterial({map:pattern,transparent:true,opacity:.215,depthWrite:false}));
  const knot=new T.Mesh(front,m);knot.rotation.x=-Math.PI/2;knot.scale.setScalar(6.4);knot.position.set(4.5,.005,3.5);floor.add(knot);
  const pins=own(new T.OctahedronGeometry(.036)),shadow=own(new T.MeshBasicMaterial({transparent:true,color:0x051327,opacity:.57}));
  for(let i=0;i<9;i++)for(let j=0;j<7;j++){
    box((i+j)%2?tile:mat,i+.5,-.06,j+.5,.987,.12,.987);
    const pin=new T.Mesh(pins,border);pin.position.set(i,.002,j);floor.add(pin);
  }
  const d=own(new T.CylinderGeometry(.48,.52,.092,48)),circle=own(new T.CircleGeometry(.45,32));
  let mode=initial,speed=1,paused=false,dead=false,rev=0,ready=false,clock=0,frame=0,foes=[],ware,actor,release=0,contact=-1,shoot=false;
  const S={t:0,map:{W:9,H:7},wares:[]},list=[],fx=signatures(scene,camera,S,list,BXY.UI.reduced),pfx=createPorcelainFx(scene,camera,{bgUrl:null});
  pfx.setGroundLight(false);
  const stage=new T.Group(),stages=new Map();scene.add(stage);
  const centered=()=> mode==='ultimate'&&['jianke','medic'].includes(roleOf(kind));
  function body(key,n){
    if(!stages.has(key))stages.set(key,loadGLB(key).then(glb=>{
      if(dead)return null;
      const en=key.startsWith('en_'),type=key.slice(3);
      let obj;
      if(glb){obj=clone(glb.scene);obj.traverse(o=>{if(o.isMesh&&type!=='qinghuapan'&&/stand|wood|en_shadow/.test(o.name+' '+o.material.name))o.visible=false;});}
      else{
        obj=en?placeholderEnemy(type).obj:placeholderPorcelain(type,'qinghua','high');
        obj.traverse(o=>{if(o.isMesh){own(o.material);own(o.geometry);}});
      }
      const wrap=new T.Group(),bb=new T.Box3().setFromObject(obj,true),size=bb.getSize(new V()),mid=bb.getCenter(new V());
      obj.position.sub(new V(mid.x,bb.min.y,mid.z));wrap.scale.setScalar((en?.89:1.11)/Math.max(.02,size.x,size.y,size.z));wrap.add(obj);return wrap;
    }));
    return stages.get(key);
  }
  const mounted=new Set(),mixers=[];
  function addFigure(tpl,xy,enemy,id){
    const g=new T.Group(),rig=enemy?spiritRig('youshuang',{show:true,seed:id}):null,model=rig?rig.obj:clone(tpl);
    if(rig)mixers.push(rig);
    if(!enemy)model.traverse(o=>{
      if(!o.isMesh||!o.visible||/kaiguang/i.test(o.name))return;
      const next=wareFinish(o,glaze,enemy?null:grade,glazeMat);mounted.add(next);o.material=next;
    });
    model.rotation.y=enemy?-.66:kind==='cishi'?-.7:0;
    model.position.y=enemy?.005:.136;g.add(model);
    const pad=new T.Mesh(enemy?circle:d,enemy?shadow:border);
    if(enemy)pad.rotation.x=-Math.PI/2;
    pad.position.y=enemy?.017:.068;g.add(pad);g.position.set(xy[0],0,xy[1]);stage.add(g);
    return {g,model,rig,pos:xy,hp:1,id,stunUntil:2.3};
  }
  function clear(){
    for(const entry of list)entry.dispose?.();list.length=0;pfx.clear();
    stage.clear();mounted.forEach(m=>m.dispose());mounted.clear();mixers.forEach(r=>r.dispose());mixers.length=0;
  }
  function controlsNow(){
    const spec=P.ultOf(kind),med=roleOf(kind)==='medic',normal=mode==='normal',gift=P.GIFTS[kind],sk=P.skillOf(kind);
    root.dataset.kind=kind;root.dataset.mode=mode;root.dataset.glaze=glaze;
    root.querySelectorAll('.labSkills [data-kind]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kind===kind)));
    root.querySelectorAll('[data-color]').forEach(b=>{
      b.setAttribute('aria-pressed',String(b.dataset.color===glaze));b.disabled=!!gift&&b.dataset.color!==gift.glaze;
    });
    for(const k of ['normal','skill','ultimate'])$('[data-lab="'+k+'"]').setAttribute('aria-pressed',String(k===mode));
    $('.labLabel div').textContent=P.GLAZES[glaze].name+' · '+P.KINDS[kind].name;
    $('.labLabel strong').textContent=normal?(med?P.traitText({kind,glaze}).name:intro[glaze].split(' · ')[0]):mode==='skill'?sk.name:spec.name;
    $('.labText').textContent=normal?P.traitText({kind,glaze}).name+'　·　'+P.traitText({kind,glaze}).desc :mode==='skill'?sk.name+'　·　'+sk.desc:'三级大招　'+D.skills[spec.id].cost+' 薪火　·　'+spec.desc;
    $('[data-lab="pause"]').textContent=paused?'继续':'暂停';
    $('[data-lab="speed"]').textContent=speed===1?'原速':'半速';
  }
  async function restart(){
    const id=++rev;paused=false;ready=false;root.dataset.state='loading';controlsNow();
    const heal=roleOf(kind)==='medic',mid=centered(),short=['vanguard','guard','jianke'].includes(roleOf(kind));
    const [tpl,foe]=await Promise.all([body('pc_'+kind),heal?body('pc_jiangjunguan'):null]);
    if(dead||id!==rev)return;
    clear();S.t=0;clock=0;contact=-2;release=-1;shoot=false;
    const caster=mid?4.5:mode==='ultimate'?2.5:short?3.5:2.5;
    const xy=[caster,3.5],face='E',spec=P.ultOf(kind);
    actor=addFigure(tpl,xy,false,0);
    ware={pos:xy,cell:[Math.floor(caster),3],face,uid:'lab',u:{glaze,kind},ult:{...D.skills[spec.id],id:spec.id}};
    S.wares=[ware];const spots=mid?[[6.5,3.5],[2.5,2.5],[4.5,1.5],[3.5,5.5]]:
      mode==='ultimate'?(spec.id==='yixiantian'?[[3.5,3.5],[5.5,3.5],[7.5,3.5]]:spec.id==='luhuo'?[[3.5,3.5],[4.5,2.5],[4.5,4.5]]:[[4.5,3.5],[5.5,2.5],[5.5,4.5]]):
        kind==='zhihu'?[[4.5,2.5],[4.5,4.5]]:short?[[4.5,3.5]]:[[5.5,3.5],[6.5,3.5],[5.5,2.5]];
    foes=spots.map((xy,i)=>{const f=addFigure(foe,xy,!heal,i+1);f.cell=xy.map(Math.floor);return f;});
    const target=mid?4.5:mode==='ultimate'?4.5:short?4.03:4.13;
    const zoom=mode==='ultimate'?(mid?1.4:1.09):short?.61:.79;
    camera.position.set(target+.12,6.4*zoom,5.43*zoom+3.5);camera.lookAt(target,inline?.32:-.46*zoom,3.5);camera.updateMatrixWorld();
    ready=true;root.dataset.state='ready';
  }
  const at=(o,y)=>new V(o.pos[0],y,o.pos[1]),mouthOf=x=>at(x,1),foeAt=(x,y)=>()=>at(x,y),tileH=()=>0;
  function cast(){
    const a=at(ware,kind==='jiangjunguan'||kind==='xianglu'?.68:1),target=foes[0],med=roleOf(kind)==='medic';
    if(mode==='ultimate'){
      const e={id:ware.ult.id,w:ware,face:'E',cells:sim.ultCells(S,ware),targets:foes};
      playUltimate(e,{scene,fxList:list,S,tileH,mouthOf,foeAt});fx.ultimate(e,tileH);
      release=clock;contact=clock+.17;if(!inline)BXY.UI.sfx('ultimate');return;
    }
    const skill=mode==='skill',id=P.skillOf(kind).id,sk=D.skills[id];
    if(skill)pfx.skill(id,{at:a.clone(),base:at(ware,.12),glaze,key:'lab',radius:sk.radius,dur:sk.duration});
    if(skill&&['tianxiang','zhenshou','fengguan'].includes(id)){
      $('.labLabel strong').textContent=sk.name+(sk.fire?'  +'+sk.fire+' 薪火':'');
      return;
    }
    let hit=false;
    const opts={from:a,glaze,key:'lab',quick:false,ground:foeAt(target,0),target:foeAt(target,.43),
      targets:foes.slice(1).map(f=>foeAt(f,.43)),slowDur:1.2,stage:1,
      onHit(){if(hit)return;hit=true;contact=clock;root.dataset.state='hit';fx.hit(glaze,at(target,.43),a,glaze==='tonghong',med);if(!med)target.rig?.struck(1,0,glaze==='tonghong'?1.42:1);if(!inline)BXY.UI.sfx(med?'heal':glaze==='tonghong'?'crit':'hit',0,glaze);},
      onRelease(){release=clock;}};
    if(kind==='tianqiuping')pfx.attack(skill?3:1,opts);
    else if(med)pfx.heal({...opts,to:foes.slice(0,skill?2:1).map(f=>({at:foeAt(f,.86),foot:foeAt(f,0)}))});
    else if(kind==='qinghuapan'||kind==='denglongzun')playGiftAttack({w:ware,big:skill},opts,list,scene,S);
    else {
      pfx.play(kind,opts);
      if(skill&&sk.hits)for(let i=1;i<sk.hits;i++){
        const when=clock+.09*i;
        list.push({update(){if(clock<when)return true;pfx.play(kind,{...opts,onHit:null,onRelease:null});return false;}});
      }
    }
  }
  let prev=performance.now();
  function draw(now){
    frame=requestAnimationFrame(draw);
    const dt=Math.max(0,Math.min((now-prev)/1000,.065))*speed;prev=now;
    if(!root.isConnected){destroy();return;}
    if(!ready||paused||document.hidden)return;
    S.t=clock+=dt;
    if(!shoot&&clock>.34){shoot=true;root.dataset.state='cast';cast();}
    const age=clock-contact,pulse=age>=0?Math.sin(Math.PI*Math.sqrt(clamp(age/.21))):0;
    splash.position.copy(at(foes[0],1.06));splash.color.set(FAMILY[glaze][1]);splash.intensity=(BXY.UI.reduced?.36:1.6)*pulse;
    actor.model.rotation.z=0;
    foes.forEach((f,i)=>{
      const push=mode==='ultimate'&&ware.ult.id==='shihou'?clamp(age/.47):0;
      f.g.position.x=f.pos[0]+push*push*(3-2*push);
      f.rig?.tick({still:true,dir:[0,1]},clock,dt);
    });
    pfx.update(dt);for(let i=list.length-1;i>=0;i--)if(!list[i].update(dt))list.splice(i,1);
    renderer.render(scene,camera);
    if(clock>(mode==='ultimate'?Math.max(3.25,(ware.ult.duration||0)+.92):mode==='skill'?3.1:2.36)){
      if(BXY.UI.reduced){paused=true;controlsNow();}else restart();
    }
  }
  function destroy(){
    if(dead)return;dead=true;rev++;cancelAnimationFrame(frame);clear();fx.destroy();resources.forEach(r=>r.dispose());env.dispose();renderer.dispose();renderer.forceContextLoss();
    root.remove();window.removeEventListener('keydown',esc);
  }
  function close(){destroy();exit();}
  function esc(e){if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();}}
  if(!inline)window.addEventListener('keydown',esc);
  root.onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    const {kind:k,color,lab}=b.dataset;
    if(lab==='exit'){close();return;}
    if(lab==='speed'){speed=speed===1?.5:1;controlsNow();return;}
    if(lab==='pause'){paused=!paused;controlsNow();return;}
    if(color){glaze=color;}
    if(k){kind=k;grade=null;glaze=P.GIFTS[kind]?.glaze||glaze;}
    if(lab==='normal'||lab==='skill'||lab==='ultimate')mode=lab;
    restart();
  };
  restart();frame=requestAnimationFrame(draw);
  return {destroy, set(node,opts){
    node.append(root);kind=opts.kind;glaze=opts.glaze;mode=opts.initial;restart();
  },get slow(){return speed!==1;},speed(){speed=speed===1?.5:1;return speed;}};
}
