// 大招的几何特效。覆盖与命中由 sim 已确定，演出不二次筛选敌人，也不回写数值。
import * as T from 'three';

// 盘旋沿釉环绕台扫过，照路以尊口为起点沿空间弧线喷火。
export function playGiftAttack(e,o,fxList,scene,S) {
  const disk=e.w.u.kind==='qinghuapan', big=e.big;
  const group=new T.Group(), start=S.t, life=disk ? .54 : .37;
  scene.add(group);
  const origin=o.from.clone(), goal=o.target().clone();
  const make=(geo,col)=>{
    const m=new T.Mesh(geo,new T.MeshBasicMaterial({color:col,side:T.DoubleSide,transparent:true,depthWrite:false}));
    m.renderOrder=5;
    group.add(m);return m;
  };
  const TAU=Math.PI*2;
  let update;
  if (disk) {
    const pan=make(new T.CylinderGeometry(.23,.14,.056,20),0xd6f6ff);
    const rim=make(new T.TorusGeometry(.19,.024,5,24),0x1553bc);
    const trail=make(new T.RingGeometry(.93,1.02,48,1,0,3.7),big?0xffd89a:0x7dc8ff);
    const sweep=Math.atan2(origin.z-goal.z,goal.x-origin.x);
    update=k=>{
      const radius=(big?2.02:1.12)*Math.min(1,k*5,(1-k)*5);
      const a=sweep+TAU*(k-.22);
      pan.position.set(origin.x+Math.cos(a)*radius,origin.y-.53*Math.sin(Math.PI*k),origin.z-Math.sin(a)*radius);
      pan.rotation.set(.23*Math.sin(a),a*2,.22*Math.cos(a));
      rim.position.copy(pan.position); rim.position.y+=.035;
      rim.quaternion.copy(pan.quaternion); rim.rotateX(Math.PI/2);
      trail.position.copy(pan.position);trail.position.x=origin.x;trail.position.z=origin.z;
      trail.rotation.set(-Math.PI/2,0,a-3.7);trail.scale.setScalar(radius);
      trail.material.opacity=.78*Math.sin(Math.PI*k);
    };
  } else {
    const side=goal.clone().sub(origin);side.set(-side.z,0,side.x).normalize();
    const streams=[];
    for(let j=-1;j<=1;j++) {
      const mid=origin.clone().lerp(goal,.46).addScaledVector(side,j*(big ? .36 : .16));
      mid.y+=big ? .47 : .2;
      const curve=new T.QuadraticBezierCurve3(origin,mid,goal);
      streams.push(make(new T.TubeGeometry(curve,24,(big ? .08 : .052)*(j ? .64 : 1),6,false),j ? 0xfa6239 : 0xffdc73));
    }
    update=k=>{
      const a=Math.floor(24*Math.max(0,(k-.42)/.58)),b=Math.ceil(24*Math.min(1,k/.54));
      for(const m of streams){
        m.geometry.setDrawRange(a*36,(b-a)*36);
        m.material.opacity=Math.min(1,(1-k)*3);
      }
    };
  }
  o.onRelease();
  function dispose(){
    scene.remove(group);
    group.children.forEach(m=>{m.geometry.dispose();m.material.dispose();});
  }
  let hit=false,elapsed=0;
  fxList.push({dispose,update(dt=0){
    const k=Math.max(0,Math.min(1,(elapsed+=dt)/life));
    if(!hit && k>=(disk ? .22 : .54)){hit=true;o.onHit();}
    if(k>=1){dispose();return false;}
    update(k);
    return true;
  }});
}

export function playUltimate(event, { scene, fxList, S, tileH, mouthOf, foeAt }) {
  const { id, w, cells, face, targets } = event;
  const start = S.t, group = new T.Group(), updates = [];
  const center = new T.Vector3(w.pos[0],tileH(w.cell)+.05,w.pos[1]);
  const source = mouthOf(w).clone();
  const [dx,dz] = window.BXY.BattleSim.FACES[face];
  const dir = new T.Vector3(dx,0,dz), side = new T.Vector3(-dz,0,dx);
  const polar = Math.atan2(-dz,dx);
  const life = w.ult.duration || (id === 'pusa' ? 1.65 : id === 'shihou' ? 2.5 : 1.08);
  const tint = { luhuo:0xff793c, shihou:0xffc75a, yixiantian:0x76bfff, chunshui:0x6cdffb, pusa:0x76edce, luluqianzhuan:0x76bcff }[id];
  const TAU = Math.PI * 2, scratch = new T.Object3D();
  const clip = v => Math.min(1,Math.max(0,v));
  const mat = (color,opacity=1,add=false) => new T.MeshBasicMaterial({
    color, opacity, side:T.DoubleSide, transparent:true, depthWrite:false, toneMapped:false,
    blending:add ? T.AdditiveBlending : T.NormalBlending
  });
  function put(geo,material,p) {
    const m = new T.Mesh(geo,material);
    m.position.copy(p); group.add(m); m.renderOrder = 5;
    return m;
  }
  function ripple(origin,radius,delay,dur,color,arc=TAU,loop=false) {
    const m = put(new T.RingGeometry(.953,1,64,1,polar-arc/2,arc),mat(color),origin);
    m.rotation.x = -Math.PI/2;
    updates.push((t,fade) => {
      const x = (t-delay)/dur;
      m.visible = x>=0 && (x<1 || loop);
      if (!m.visible) return;
      const k = x%1;
      m.scale.setScalar(.12+(radius-.12)*(1-(1-k)**2));
      m.material.opacity = .85*(1-k)*fade;
      m.position.y = origin.y + .15*Math.sin(k*Math.PI);
    });
  }
  // 沿曲线收尾的釉光。几何体顶点只创建一次。
  function strand(points,r,color,dur,delay=0) {
    const curve = new T.CatmullRomCurve3(points);
    const geo = new T.TubeGeometry(curve,40,r,6,false);
    const m = put(geo,mat(color),new T.Vector3());
    updates.push(t=>{
      const f = (t-delay)/dur;
      m.visible=f>0 && f<1;
      if (!m.visible) return;
      const first = Math.floor(40*clip((f-.42)/.58));
      const end = Math.ceil(40*clip(f/.22));
      geo.setDrawRange(36*first,36*(end-first));
      m.material.opacity = .94*clip((1-f)*2.5);
    });
  }
  function scatter(n,geo,color,place) {
    const field = new T.InstancedMesh(geo,mat(color),n);
    field.frustumCulled=false; field.renderOrder=6;
    group.add(field);
    updates.push((t,fade) => {
      field.material.opacity=fade;
      for(let i=0;i<n;i++) {
        scratch.rotation.set(0,0,0);
        place(scratch,i,t);
        scratch.updateMatrix(); field.setMatrixAt(i,scratch.matrix);
      }
      field.instanceMatrix.needsUpdate=true;
    });
  }
  ripple(center,.9,0,.6,tint);
  ripple(center,.63,.09,.64,0xffe1a1);
  if (id === 'yixiantian') {
    // 釉弧的前沿和穿透落点共用方向。
    scatter(36,new T.OctahedronGeometry(1),0xf5d499,(o,i,t)=>{
      const f=i/36, k=clip((t-f*.21)*1.5),end=Math.max(.5,cells.length-.55);
      o.position.copy(source).addScaledVector(dir,f*end).addScaledVector(side,Math.sin(i*17)*k*.4);
      o.position.y=1.07+Math.sin(i*2.5)*k*.46-.35*k*k;
      o.scale.setScalar(.05*Math.sin(k*Math.PI));
    });
  } else if (id === 'luluqianzhuan') {
    const base=center.clone().setY(.26);
    ripple(base,2.45,0,.5,tint,TAU,true);
    for(let j=0;j<3;j++) {
      const m=put(new T.RingGeometry(1.91,2.05,36,1,0,1.51),mat(j===1?0xffe1a1:0xa9ddff),base);
      updates.push((t,fade)=>{
        m.rotation.set(-Math.PI/2+.12*Math.sin(t*TAU+j),0,TAU*(t+j/3));
        m.scale.setScalar(.86+.15*Math.sin(t*TAU*2));
        m.position.y=.45+.13*Math.cos(t*TAU*2+j);
        m.material.opacity=.81*fade;
      });
    }
    scatter(38,new T.OctahedronGeometry(1),0x629de7,(o,i,t)=>{
      const a=i*1.62+TAU*t,d=1+(i%6)*.24;
      o.position.set(center.x+Math.sin(a)*d,.48+.35*Math.cos(a*3+i),center.z+Math.cos(a)*d);
      o.rotation.set(0,a,.27);
      o.scale.set(.105,.041,.034);
    });
  } else if (id === 'shihou') {

    for(const f of targets) {
      const m=put(new T.TorusGeometry(.195,.022,6,18),mat(0xffd674),center);
      updates.push((t,fade)=>{
        m.visible=S.t<f.stunUntil && f.hp>0;
        if(!m.visible)return;
        m.position.copy(foeAt(f,.77)()); m.position.y+=.05*Math.sin(t*7);
        m.rotation.set(-Math.PI/2+.34*Math.sin(t*8),.24*Math.cos(t*8),t*4);
        m.material.opacity=fade;
      });
    }
    scatter(28,new T.OctahedronGeometry(1),0xffd376,(o,i,t)=>{
      const a=polar+((i/27)-.5)*1.85, k=clip(t/.78), d=.24+(2.4+.75*Math.cos(i*3.1))*k;
      o.position.set(center.x+Math.cos(a)*d,center.y+1.9*k*(1-k),center.z-Math.sin(a)*d);
      o.rotation.set(0,a,t*6); o.scale.set(.065,.15,.05).multiplyScalar(1-k);
    });
  } else if (id === 'pusa') {

    for(const x of targets) {
      const dest=mouthOf(x).clone(), mid=source.clone().lerp(dest,.5);
      mid.y+=1.13;
      strand([source,mid,dest],.034,0xa9f4e7,1.18);
      ripple(new T.Vector3(x.pos[0],tileH(x.cell)+.06,x.pos[1]),.51,.29,.88,0xf4edbb);
    }
    scatter(36,new T.SphereGeometry(1,6,4),0xbaffdb,(o,i,t)=>{
      const k=clip((t-.11*(i%5))/1.12),a=i*2.4;
      o.position.set(center.x+2.9*k*Math.cos(a),center.y+1.42*k+.32*Math.sin(Math.PI*k),center.z+2.9*k*Math.sin(a));
      o.scale.set(.043,.118,.043).multiplyScalar(Math.sin(Math.PI*k)); o.rotation.z=.35*Math.sin(i);
    });
  } else {
    // 以每个有效格为中心铺设持续场，保留地砖与敌人轮廓。
    const fire=id==='luhuo';
    const bases=cells.map(c=>new T.Vector3(c[0]+.5,tileH(c)+.037,c[1]+.5));
    const pool=new T.InstancedMesh(new T.CircleGeometry(.47,22),mat(tint,.25),bases.length);
    pool.frustumCulled=false;group.add(pool);
    bases.forEach((p,i)=>{
      scratch.position.copy(p);scratch.scale.setScalar(1);scratch.rotation.set(-Math.PI/2,0,0);
      scratch.updateMatrix();pool.setMatrixAt(i,scratch.matrix);
    });
    updates.push((t,fade)=>{ pool.material.opacity = (.21+.08*Math.cos(t*TAU))*fade; });

    const count = fire ? 7 : 4;
    scatter(cells.length*count,fire?new T.IcosahedronGeometry(1,0):new T.OctahedronGeometry(1),fire?0xffad40:0x8deafa,(o,i,t)=>{
      const p=bases[Math.floor(i/count)],k=(i*.618034+t*(fire?1.33:.8))%1,a=i*2.4+t;
      o.position.set(p.x+.31*Math.cos(a),p.y+k*(fire ? .66 : .38),p.z+.31*Math.sin(a));
      o.rotation.set(.15*Math.sin(i),a,.28*Math.cos(a));
      o.scale.set(fire ? .083 : .034,fire ? .154 : .088,fire ? .083 : .034).multiplyScalar(Math.sin(Math.PI*k));
    });
  }
  scene.add(group);
  function dispose() {
    scene.remove(group);
    for(const m of group.children) {
      if(m.isInstancedMesh)m.dispose();
      m.geometry.dispose(); m.material.dispose();
    }
  }
  let elapsed=0;
  fxList.push({dispose,update(dt=0){
    const t=elapsed+=dt;
    if (t>=life || (w.ult.duration && !S.wares.includes(w))) {dispose();return false;}
    for(const fn of updates) fn(t,clip((life-t)*4));
    return true;
  }});
}
