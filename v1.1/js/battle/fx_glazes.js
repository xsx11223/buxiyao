import {tidal} from './currents.js';
// 四釉共用受击时序。保留器型本来的弹道，命中只留沿弹道方向的亮边和少数碎釉。
// 所有动画只消费事件。射程、伤害、治疗、暴击及大招判定均来自 sim。
import * as T from 'three';
const V=T.Vector3,TAU=2*Math.PI,clamp=k=>Math.max(0,Math.min(1,k)),out=k=>1-(1-clamp(k))**3;
export const FAMILY={
  qinghua:['#0a348e','#3873ee','#d7f7ff','#fff5c5'],
  tonghong:['#8d0920','#f73714','#ffbb43','#fff1af'],
  tonglv:['#014334','#00a956','#97ef82','#fff4ac'],
  yingqing:['#216c86','#71d7d1','#e1ffff','#ffffff']
};
function brush(glaze){
  const [,body,edge,lit]=FAMILY[glaze]||FAMILY.qinghua;
  const c=document.createElement('canvas');c.width=c.height=128;
  const x=c.getContext('2d');x.translate(64,64);
  const g=x.createRadialGradient(0,0,0,0,0,60);
  g.addColorStop(0,lit);g.addColorStop(.17,edge+'cf');g.addColorStop(.51,body+'60');g.addColorStop(1,body+'00');
  x.fillStyle=g;x.fillRect(-64,-64,128,128);
  x.fillStyle=lit;x.beginPath();x.moveTo(-56,0);
  x.quadraticCurveTo(-7,-3,0,-13);x.quadraticCurveTo(4,-3,61,0);
  x.quadraticCurveTo(5,2,0,13);x.quadraticCurveTo(-3,2,-56,0);x.fill();
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
export function signatures(scene,camera,S,fxList,reduced=false){
  const art=new Map(),quad=new T.PlaneGeometry(),spark=new T.OctahedronGeometry(1),dummy=new T.Object3D();
  const active=new Set();
  function glint(g,t,pt){
    if(!art.has(t))art.set(t,brush(t));
    const m=new T.Mesh(quad,new T.MeshBasicMaterial({map:art.get(t),depthTest:false,depthWrite:false,toneMapped:false,transparent:true,blending:T.AdditiveBlending}));
    m.position.copy(pt);m.renderOrder=8;m.quaternion.copy(camera.quaternion);
    g.add(m);return m;
  }
  function start(g,duration,animate){
    let done=false;
    let seconds=0;
    const effect={dispose(){
      if(done)return;done=true;
      scene.remove(g);active.delete(effect);g.children.forEach(o=>{o.material.dispose();if(o.isInstancedMesh)o.dispose();});
    },update(dt=0){
      const t=seconds+=dt;
      if(done||t>=duration){effect.dispose();return false;}
      animate(t,t/duration);return true;
    }};
    if(active.size>36)active.values().next().value.dispose();
    active.add(effect);scene.add(g);fxList.push(effect);effect.update();
  }
  function scatter(g,n,t){
    const shards=new T.InstancedMesh(spark,new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false}),n);
    shards.renderOrder=7;shards.frustumCulled=false;g.add(shards);
    for(let i=0;i<n;i++)shards.setColorAt(i,new T.Color(FAMILY[t][i%4]));
    return (p,k,r,h,arc=TAU,theta=0)=>{
      for(let i=0;i<n;i++){
        const a=theta+arc*((i*.61803)%1-.5),q=clamp((k-(i%4)*.037)*1.2),d=(.16+out(q)*(.45+.54*((i*.73)%1)))*r;
        dummy.position.set(p.x+Math.cos(a)*d,p.y+Math.sin(q*Math.PI)*h*(.38+(i%7)/9)-.24*q,p.z+Math.sin(a)*d);
        dummy.rotation.set(.45*Math.sin(i+q*4),-a,q*2.3);
        dummy.scale.set(.119,.047,.028).multiplyScalar((1-q)*Math.min(1,q*14)*(.86+r*.18));
        dummy.updateMatrix();shards.setMatrixAt(i,dummy.matrix);
      }
      shards.instanceMatrix.needsUpdate=true;
    };
  }
  function hit(t,pt,from,crit=false,heal=false){
    if(!FAMILY[t])return;
    const g=new T.Group(),m=glint(g,t,pt);
    const delta=pt.clone().sub(from),screen=delta.clone().applyQuaternion(camera.quaternion.clone().invert());
    const angle=Math.atan2(screen.y,screen.x),theta=Math.atan2(delta.z,delta.x);
    const size=(crit?1.27:.88)*(heal?.76:1)*(reduced?.72:1);
    const dust=reduced||heal?null:scatter(g,crit?7:t==='yingqing'?4:3,t);
    const height=t==='tonghong'?.49:t==='yingqing'?.19:.28;
    const arc=t==='qinghua'?1.42:t==='tonglv'?3.15:2.16;
    m.rotateZ(heal?.2:angle);
    start(g,crit?.30:heal?.23:.204,(s,k)=>{
      // 第一帧就有冲击峰值，剩余时间让碎釉落下。不在地板上盖章。
      const a=out(k*2.8);
      m.scale.set(size*(.93+.43*a),size*(.83-.36*a),1);
      m.material.opacity=(heal?.56:crit?1:.88)*clamp(1-k*1.97)**2;
      if(heal)m.position.y=pt.y+.14*a;
      dust?.(pt,k,size*(crit?.71:.55),height,arc,theta);
    });
  }
  function ultimate(e,tileH){
    if(!e.cells.length)return;
    const {w}=e;
    tidal(e,{scene,fxList,tileH,mouthOf:()=>new V(w.pos[0],tileH(w.cell)+.84,w.pos[1])},reduced);
  }
  function destroy(){[...active].forEach(o=>o.dispose());quad.dispose();spark.dispose();art.forEach(t=>t.dispose());art.clear();}
  return {hit,ultimate,destroy};
}
