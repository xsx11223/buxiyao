// 从参数曲线生成有宽度、渐隐和金边的弧面。更新用渲染帧的时间差，独立于 20 Hz 判定。
import * as T from 'three';
const V=T.Vector3,pi=Math.PI,tau=2*pi,clip=x=>Math.min(1,Math.max(0,x)),out=x=>1-(1-clip(x))**3;
const frost=['#1469af','#46dfff','#dfffff','#ffedac'],earth=['#813329','#d68242','#ffdb78','#fff0c6'],fern=['#0d735f','#87d142','#ffe277','#edffa7'],cinder=['#a91a16','#ff692c','#ffcb57','#fff5ad'];
export const palettes={
  qinghua:['#143489','#388bfc','#bcecff','#fff2ca'],yingqing:['#147299','#3ce1e1','#b9fff4','#f8ffe7'],
  tonghong:cinder,tonglv:['#146352','#2adc91','#beffd5','#ffe89e'],
  shimo:cinder,sunjiang:fern,niwa:fern,linpi:earth,xu_e:earth,shuangling:['#206eb0','#87eefa','#ffe299','#ffffff']
};
function flowing(){
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128;
  const c=canvas.getContext('2d'),g=c.createLinearGradient(0,0,0,128);
  for(const [p,a]of [[0,0],[.18,.09],[.39,.36],[.57,.7],[.64,1],[.69,.49],[.85,.12],[1,0]])g.addColorStop(p,'rgba(255,255,255,'+a+')');
  c.fillStyle=g;c.fillRect(0,0,512,128);
  for(let j=0;j<32;j++){
    c.strokeStyle='rgba(255,255,255,'+(.1+.3*(j%5)/5)+')';c.lineWidth=j%4===0?2.1:.86;c.beginPath();
    const i0=j*37%247;
    for(let x=i0;x<Math.min(512,i0+160+7*j);x+=4)c.lineTo(x,29+j*2.1+(6+7*Math.sin(j))*Math.sin(x*.03+j*.35));
    c.stroke();
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;return tex;
}
const silk=flowing(),fleck=new T.OctahedronGeometry(1),pearl=new T.IcosahedronGeometry(1,0);
const spark=new T.Object3D();
function show(scene,list,life){
  const root=new T.Group(),steps=[],owned=new Set();
  scene.add(root);
  function ribbon(tint,path,width,when,opt={}){
    const n=opt.n||48,geo=new T.BufferGeometry(),data=new T.BufferAttribute(new Float32Array((n+1)*6),3);
    data.setUsage(T.DynamicDrawUsage);geo.setAttribute('position',data);
    const uv=[],idx=[],colors=[],c=new T.Color(),palette=tint.map(a=>new T.Color(a));
    for(let i=0;i<=n;i++){
      const q=i/n,b=i*2;uv.push(q,0,q,1);if(i)idx.push(b-2,b-1,b,b,b-1,b+1);
      c.copy(palette[0]).lerp(palette[1],q);colors.push(c.r,c.g,c.b,...palette[2].toArray());
    }
    geo.setIndex(idx);geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const material=new T.MeshBasicMaterial({vertexColors:true,map:silk,side:T.DoubleSide,transparent:true,depthWrite:false,toneMapped:false,blending:opt.add?T.AdditiveBlending:T.NormalBlending});
    material.forceSinglePass=true;
    const mesh=new T.Mesh(geo,material);mesh.frustumCulled=false;mesh.renderOrder=opt.add?7:6;root.add(mesh);owned.add(geo);
    const pt=new V(),off=new V();
    steps.push(t=>{
      const k=when(t);mesh.visible=k>0&&k<1;if(!mesh.visible)return;
      material.opacity=clip(Math.min(k*7,(1-k)*3.3))*(opt.alpha??1);
      for(let i=0;i<=n;i++){
        const u=i/n;path(pt,off,u,k,t);
        off.multiplyScalar(Math.pow(Math.sin(u*pi),.48)*width*(1-.45*k));
        data.setXYZ(2*i,pt.x-off.x,pt.y-off.y,pt.z-off.z);
        data.setXYZ(2*i+1,pt.x+off.x,pt.y+off.y,pt.z+off.z);
      }
      data.needsUpdate=true;
    });
  }
  // 曲面前沿的进深有微小变化，局部卷起。传入方向角的正向为 +Z。
  function wave(p,tint,r,angle,span,delay,duration,height=0,width=.17,repeat=false){
    const path=(a,b,u,k)=>{
      const az=angle+(u-.5)*span+(span>4?.32*k:0),x=Math.cos(az),z=Math.sin(az);
      const d=r*(.09+.91*(1-(1-k)**1.65))*(1+.024*Math.sin(u*21-k*6)+.018*Math.sin(u*43+k*9));
      a.set(p.x+x*d,p.y+height*(.48+Math.sin(pi*k)*(.38+.19*Math.sin(u*23+k*6)))+.027*Math.cos(u*13-k*4),p.z+z*d);
      b.set(x,.19+height*.62,z);
    };
    ribbon(tint,path,width,t=>t<delay?0:repeat?((t-delay)/duration)%1:(t-delay)/duration,{n:span>4?68:44});
  }
  function motes(origin,tint,n,delay,duration,distance,h,theta=0,spread=tau,swirl=0,loop=false){
    const cloud=new T.InstancedMesh(swirl?pearl:fleck,new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false}),n);
    cloud.frustumCulled=false;cloud.renderOrder=8;root.add(cloud);
    const arr=Array.from({length:n},(_,i)=>{
      cloud.setColorAt(i,new T.Color(tint[i%4]));return [i*.61803399%1, (i*.75487766+.2)%1, (i*.4441+.4)%1];
    });
    steps.push(t=>{
      cloud.visible=t>delay&&(loop||t<=delay+duration*1.28);if(!cloud.visible)return;
      cloud.material.opacity=clip((life-t)*4);
      for(let i=0;i<n;i++){
        const [u,v,w]=arr[i],k=loop?((t-delay)/duration+u)%1:clip(((t-delay)/duration-.16*w)*(.94+.17*v));
        const a=theta+spread*(u-.5)+swirl*k,r=distance*(.12+(.45+.46*v)*out(k)),up=h*(.38+w*.78);
        const drop=swirl?.075*k:up*k*k*3.62;
        spark.position.set(origin.x+Math.cos(a)*r,origin.y+(swirl?up*k:3.43*up*k)-drop,origin.z+Math.sin(a)*r);
        const size=(.018+.043*w)*Math.sin(pi*Math.pow(k,.79));
        spark.scale.set((swirl?.86:1.66)*size,size*.62,size*.56);
        spark.rotation.set(1.28*v+k*3,-a,k*3+u*5);spark.updateMatrix();cloud.setMatrixAt(i,spark.matrix);
      }
      cloud.instanceMatrix.needsUpdate=true;
    });
  }
  let t=0,done=false;
  const obj={dispose(){
    if(done)return;done=true;scene.remove(root);
    for(const m of root.children){m.material.dispose();if(m.isInstancedMesh)m.dispose();}
    owned.forEach(g=>g.dispose());
  },update(dt=0){
    t+=dt;if(done||t>=life){obj.dispose();return false;}
    steps.forEach(fn=>fn(t));return true;
  }};
  list.push(obj);
  return {root,wave,motes,ribbon,steps};
}
// 角色蓄力动作与受击地点用同一条路径。只在判定事件出现后亮出末端碎屑。
export function strike(scene,list,kind,origin,dest,reduced=false){
  const tint=palettes[kind]||frost,heavy=kind==='dongxiabing'||kind==='shimo',leaf=kind==='sunjiang',acid=kind==='niwa'||kind==='linpi';
  const F=show(scene,list,.88),axis=dest.clone().sub(origin);axis.y=0;const len=Math.max(.4,axis.length());
  if(axis.lengthSq()<.0001)axis.x=1;axis.normalize();
  const side=new V(-axis.z,0,axis.x),theta=Math.atan2(axis.z,axis.x);
  const at=dest.clone();at.y+=.052;
  if(!reduced&&kind==='shimo'){
    // 化火入炉。两股回焰沿相反的螺旋掠过地面，尾部卷回胸口。
    for(let i=0;i<3;i++)F.ribbon(i===1?[tint[0],tint[2],tint[3]]:tint,(p,w,u,k)=>{
      const v=(1-u)*(.79-.51*k)+.76*k,q=1-clip(v),a=i*tau/3+v*5.5;
      const r=.055+Math.sin(q*pi*.85)*(.29+.021*i);
      p.copy(origin).addScaledVector(axis,len*q).addScaledVector(side,Math.cos(a)*r);
      p.y=dest.y+.163+(origin.y-dest.y-.163)*(1-q)+r*(.57+Math.sin(a));
      w.copy(side).multiplyScalar(Math.cos(a));w.y=Math.sin(a);
    },i===0?.17:.121,t=>(t-.036*i)/.617,{n:36,add:i===2});
    F.motes(at,tint,8,.014,.45,.56,.72,theta,3.8,1.17);
  }else if(!reduced&&kind==='dongxiabing'){
    // 盾缘的半月压到地面，碎晶向出击方向散开。
    for(let i=0;i<2;i++)F.ribbon(i===0?tint:[tint[1],tint[2],tint[3]],(p,w,u,k)=>{
      const a=(u-.5)*pi*1.38,r=.22+.414*out(k),q=out(k*1.64);
      p.copy(origin).addScaledVector(axis,len*q-.34+.27*Math.cos(a)).addScaledVector(side,r*Math.sin(a));
      p.y=origin.y+q*(dest.y-origin.y+.113)+r*(.76*Math.cos(a)+.15)+.086*i;
      w.copy(side).multiplyScalar(Math.sin(a));w.y=Math.cos(a);
    },i?.068:.17,t=>(t-.049*i)/.414,{n:38});
  }else if(!reduced&&leaf){
    for(let i=0;i<3;i++)F.ribbon(i===1?[tint[1],tint[2],tint[3]]:tint,(p,w,u,k)=>{
      const a=theta+.37+u*2.56-2.9*out(k),r=.63+.13*i;
      p.set(at.x+Math.cos(a)*r,at.y+.29+.34*(u-.5)+i*.124+.16*Math.sin(a),at.z+Math.sin(a)*r);
      w.set(.84*Math.cos(a),.71,.84*Math.sin(a));
    },.119,t=>(t-i*.042)/.47);
  }else if(!reduced&&acid){
    // 蛙踏溅起泥珠，抛泥的弹道由战斗模拟本身提供。
    const drops=new T.InstancedMesh(pearl,new T.MeshBasicMaterial({transparent:true,depthWrite:false}),22);
    drops.frustumCulled=false;F.root.add(drops);
    for(let j=0;j<22;j++)drops.setColorAt(j,new T.Color(j%3?tint[j%2]:'#fee5a2'));
    F.steps.push(t=>{
      drops.material.opacity=clip((.7-t)*4.2);
      for(let i=0;i<22;i++){
        const a=2.4*i,k=clip(t/(.41+.029*(i%9))),r=out(k)*(.42+.095*(i%6)),h=Math.sin(pi*k),size=(.043+.013*(i%4))*Math.pow(h,.47);
        spark.position.set(at.x+Math.cos(a)*r,at.y+h*(.28+.154*(i%5)),at.z+Math.sin(a)*r);
        spark.rotation.set(.53*Math.sin(a),0,-.46*Math.cos(a));spark.scale.set(size*.69,size*1.4,size*.68);spark.updateMatrix();drops.setMatrixAt(i,spark.matrix);
      }
      drops.instanceMatrix.needsUpdate=true;
    });
  }else if(!reduced){
    const bands=kind==='suibing'?1:2;
    for(let i=0;i<bands;i++){
      const flip=i%2?-1:1;
      F.ribbon(i===1?[tint[1],tint[3],tint[2]]:tint,(p,w,u,k)=>{
        const q=clip(out(k*1.32)*.81+.24-.83*(1-u)*(1-.71*k)),curl=Math.sin(q*pi);
        const bend=.14;
        p.copy(origin).addScaledVector(axis,len*q).addScaledVector(side,bend*flip*(curl-.32)+.09*i);
        p.y+=(.28+(.065*i)-origin.y+dest.y)*q+curl*.24;
        w.copy(side).multiplyScalar(.59*flip);w.y=1.06;
      },.116,t=>(t-.028*i)/.413,{n:25});
    }
  }
  if(heavy)F.wave(at,tint,.64,theta,2.4,0,.23,.062,.09);
  if(!reduced){
    F.motes(at,tint,heavy?9:5,.011,.32,heavy?.57:.42,heavy?.58:.34,theta,2.48,acid?.92:0);
    if(kind==='dongxiabing'){
      const mesh=new T.InstancedMesh(fleck,new T.MeshBasicMaterial({transparent:true,depthWrite:false}),13);
      for(let i=0;i<13;i++)mesh.setColorAt(i,new T.Color(i%3===0?0x6fc7fd:0xe3ffff));
      mesh.frustumCulled=false;F.root.add(mesh);
      F.steps.push(t=>{
        mesh.material.opacity=.78*clip((.39-t)*5);
        for(let i=-6;i<=6;i++){
          const a=theta+i*.434+Math.sin(i*3.35)*.17,q=clip((t-.009*Math.abs(i))/.34),r=.257+(.42+.117*Math.cos(4*i))*out(q),h=(.33+.165*Math.sin(i*4.89+2.78))*Math.sin(pi*q**.78);
          spark.position.set(at.x+Math.cos(a)*r,at.y+h*.27,at.z+Math.sin(a)*r);
          spark.scale.set(.29*h,h,.27*h);spark.rotation.set(.53*Math.sin(a),0,-.66*Math.cos(a));
          spark.updateMatrix();mesh.setMatrixAt(i+6,spark.matrix);
        }
        mesh.instanceMatrix.needsUpdate=true;
      });
    }
  }
}
export function casting(scene,list,kind,p,reduced=false){
  const F=show(scene,list,1.3),tint=palettes[kind]||frost;
  const r=kind==='shimo'?1.8:kind==='shuangling'?1.43:.84;
  for(let i=0;i<(reduced?1:2);i++)F.wave(p,tint,r-i*.126,i*1.84,5.95,.122*i,.83,.075+.067*i,.195);
  if(!reduced)F.motes(p,tint,12,.03,.924,r*.84,1.05,0,tau,1.37);
}
export function tidal(event,{scene,fxList,tileH,mouthOf},reduced=false){
  const {id,w,cells,face}=event;if(!cells.length)return;
  const [dx,dz]=BXY.BattleSim.FACES[face],dir=new V(dx,0,dz),side=new V(-dz,0,dx),a=Math.atan2(dz,dx);
  const o=new V(w.pos[0],tileH(w.cell)+.095,w.pos[1]),beam=id==='yixiantian',heal=id==='pusa',fire=id==='luhuo',wheel=id==='luluqianzhuan',roar=id==='shihou';
  const span=Math.max(.5,...cells.map(([x,z])=>(x+.5-o.x)*dx+(z+.5-o.z)*dz));
  const t=palettes[beam||wheel?'qinghua':heal?'tonglv':fire||roar?'tonghong':'yingqing'];
  const dur=Math.max(1.6,w.ult.duration||0),F=show(scene,fxList,dur);
  if(reduced){F.wave(o,t,1.28,a,5.98,0,.87);return;}
  if(beam){
    const from=mouthOf(w);
    for(let i=0;i<4;i++){
      F.ribbon(i===3?[t[0],t[1],t[3]]:i===0?[t[2],t[1],t[3]]:t,(p,n,u,k)=>{
        const q=u*out(k*3),th=q*9.42+i*1.58-2*k,sw=.48*Math.sin(pi*q)*(.72+.28*Math.sin(5*q+2*k));
        p.copy(from).addScaledVector(dir,q*span).addScaledVector(side,sw*Math.sin(th)+.088*Math.sin(11*q));
        p.y+=sw*.52*Math.cos(th)+.15*Math.sin(pi*q);
        n.copy(side).multiplyScalar(.9+.16*Math.cos(th));n.y=.45*Math.sin(th+.43);
      },i===0?.275:.19,t=>(t-.023*i)/1,{n:76});
    }
    for(let i=1;i<=span;i++)F.motes(o.clone().addScaledVector(dir,i),t,5,i*.19/span,.54,.7,.92,a,3.13);
  }else{
    const width=roar?1.94:fire?1.63:heal||wheel?tau:1.07,r=roar?3.29:heal?3.1:wheel?2.12:fire?2.4:4.44;
    for(let j=0;j<2;j++){
      const palette=j===1?[t[1],t[2],t[3]]:t;
      F.wave(o,palette,r-.15*j,a+(width>5?j*1.86:0),width,j*.15,roar?.66:1.34,.17+.11*j,j?.19:.29,dur>3);
    }
    F.motes(o,t,18,0,1.26,r,heal?1.6:1.02,a,width,heal||wheel?1.4:0,dur>3);
    if(fire||id==='chunshui'){
      for(let i=0;i<5;i++)F.ribbon(t,(p,n,u,k)=>{
        const d=.26+u*r*out(k*2.4),wave=Math.sin(8*u-tau*k+.57*i);
        p.copy(o).addScaledVector(dir,d).addScaledVector(side,(i-2)*.115*d+.181*wave);
        p.y+=.12+.25*(1+Math.cos(11*u-tau*k+i));
        n.copy(side);n.y=fire?.73+.2*wave:.25*wave;
      },.186,t=>(t/1.73+.164*i)%1,{n:40,alpha:.72});
    }
  }
}
