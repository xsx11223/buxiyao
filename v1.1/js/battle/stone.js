// 熄火石魔。两只反扣的匣钵叠成躯干，青瓷裂片、铜箍和炉芯共用一套材质。
import * as T from 'three';
export function createStone(){
  const obj=new T.Group(), shell=new T.Group();
  obj.add(shell);
  const stone=(color,roughness=.73,metalness=.05)=>new T.MeshStandardMaterial({color,roughness,metalness,flatShading:true});
  const rock=stone(0x344052), rim=stone(0x647380), blue=stone(0x146279,.32,.25), ink=stone(0x181b27);
  const brass=stone(0xc78542,.38,.5), glaze=stone(0x72a6a4,.3,.22);
  const amber=new T.MeshBasicMaterial({color:0xff6a21,toneMapped:false});
  const flame=new T.MeshBasicMaterial({color:0xffe193,toneMapped:false});
  const chip=new T.DodecahedronGeometry(1,0), shard=new T.OctahedronGeometry(1);
  const tube=new T.CylinderGeometry(.9,1,1,10);
  const torus=new T.TorusGeometry(1,.084,6,20);
  const slab=new T.BoxGeometry(1,1,1);
  function put(parent,g,m,x,y,z,a,b=a,c=a,rz=0){
    const o=new T.Mesh(g,m); parent.add(o);
    o.position.set(x,y,z); o.scale.set(a,b,c); o.rotation.z=rz;
    o.castShadow=true; o.receiveShadow=true; return o;
  }
  const band=(o,y,r,mat)=>{const a=put(o,torus,mat,0,y,0,r); a.rotation.x=Math.PI/2; return a;};
  // 正面朝局部 +Z，略向镜头仰起，俯视仍能读到双眼和腹部的火。
  const body=new T.Group();
  shell.add(body);body.position.y=.89;body.rotation.x=-.32;
  put(body,tube,ink,0,-.12,0,.39,.58,.36);
  put(body,tube,blue,0,-.38,0,.43,.21,.37);
  band(body,-.46,.377,brass);
  band(body,-.28,.407,rim);
  put(body,tube,rock,0,.12,0,.5,.24,.425);
  band(body,.22,.465,brass);
  band(body,.01,.46,ink);
  put(body,torus,brass,0,-.092,.39,.256);
  const core=put(body,chip,amber,0,-.092,.39,.207,.207,.136);
  put(body,shard,flame,0,-.095,.603,.089,.157,.048,-.14);
  // 眉骨、獠牙与双耳。手臂绕肩转动，腿的落足和身体摆动共用步相。
  const head=new T.Group();
  head.position.set(0,.445,.065);body.add(head);
  put(head,chip,ink,0,0,0,.49,.415,.426);
  put(head,chip,rock,0,-.137,.242,.32,.211,.211);
  put(head,slab,amber,0,-.155,.445,.255,.035,.027);
  put(head,slab,brass,0,-.239,.418,.186,.053,.07);
  put(head,shard,brass,0,.123,.43,.074,.157,.047);
  put(head,shard,amber,0,.129,.463,.038,.096,.02);
  put(head,tube,blue,0,.279,-.062,.38,.136,.327);
  band(head,.341,.34,brass);
  put(head,tube,ink,0,.355,0,.29,.03,.29);
  put(head,tube,amber,0,.375,0,.237,.019,.23);
  const arms=[], legs=[];
  for(const sign of [-1,1]){
    const s=sign,arm=new T.Group(),leg=new T.Group();
    body.add(arm); shell.add(leg); arms.push(arm); legs.push(leg);
    arm.position.set(.5*s,.13,0);leg.position.set(.244*s,.48,0);
    put(head,chip,blue,.4*s,.045,-.01,.16,.287,.133,-s*.4);
    put(head,shard,glaze,.331*s,.307,-.05,.115,.285,.114,-s*.48);
    put(head,shard,brass,.443*s,.435,-.05,.079,.16,.087,-s*.48);
    put(head,chip,amber,.177*s,.025,.372,.157,.066,.058,.34*s);
    put(head,shard,flame,.175*s,.025,.425,.072,.041,.026,.34*s);
    put(head,chip,rim,.206*s,.125,.369,.22,.084,.103,.35*s);
    put(head,shard,glaze,.208*s,-.175,.427,.052,.109,.052,-.19*s);
    put(body,shard,brass,.345*s,-.069,.282,.055,.187,.062,-s*.25);
    put(arm,chip,blue,.103*s,.006,0,.319,.315,.35);
    put(arm,chip,glaze,.133*s,.179,0,.24,.126,.29);
    put(arm,torus,brass,.14*s,.047,.302,.103);
    put(arm,chip,amber,.14*s,.047,.302,.066);
    put(arm,chip,ink,.18*s,-.26,0,.16,.242,.16);
    put(arm,tube,brass,.18*s,-.304,0,.214,.082,.215);
    put(arm,chip,rock,.19*s,-.478,.081,.282,.264,.312);
    for(let j=-1;j<=1;j++)put(arm,chip,rim,.19*s+j*.123,-.549,.278,.079,.126,.093);
    put(leg,chip,ink,0,-.173,0,.147,.247,.177);
    put(leg,tube,brass,0,-.257,0,.17,.085,.17);
    put(leg,chip,rock,0,-.355,.048,.24,.167,.287);
  }
  const halo=put(shell,torus,amber,0,.042,0,.81);halo.rotation.x=-Math.PI/2;halo.visible=false;
  const motes=Array.from({length:12},(_,i)=>put(shell,shard,i%3?amber:flame,0,0,0,.03));
  let lift=0;
  function tick(f,t,dt){
    const casting=!!f.channel, stunned=t<f.stunUntil;
    const stride=t*4.3, step=casting||f.blocker||stunned?0:1;
    const glow=casting?1:0;
    lift+=(glow-lift)*Math.min(1,dt*8);
    body.position.y=.89+.049*step*Math.abs(Math.sin(stride))+.095*lift;
    body.rotation.z=.048*Math.sin(stride)*step;
    body.rotation.x=stunned ? .13:-.32-lift*.19;
    head.rotation.y=.072*Math.sin(t*2);
    core.scale.setScalar(.197+.018*Math.sin(t*7)+.04*lift);
    amber.color.setHex(casting?0xff3112:f.phase?0xff7021:0xff9232);
    if (f.fractured) { blue.color.setHex(0x9e3628); rock.color.setHex(0x652929); }
    for(let i=0;i<2;i++){
      const k=(i?1:-1)*Math.sin(stride);
      legs[i].rotation.x=k*.47*step;
      arms[i].rotation.x=-k*.32*step-lift*1.6-(f.blocker && !stunned && !casting ? Math.max(0,1-(f.itv-f.cd)*2)*1.25:0);
      arms[i].rotation.z=(i?1:-1)*(.17+.52*lift);
    }
    halo.visible=casting;
    halo.scale.setScalar(.86+.11*Math.sin(t*6));
    motes.forEach((m,i)=>{
      const k=(i/12+t*(casting ? .9:.42))%1,a=i*13.5+t*3;
      m.visible=casting||i%3===0;
      const d=casting ? .95*(1-k)+.25:.18;
      m.position.set(d*Math.cos(a),casting ? .12+1.53*k:1.58+.51*k,d*Math.sin(a)-.17);
      m.rotation.y=a;
      m.scale.setScalar((casting ? .074:.044)*Math.sin(k*Math.PI));m.scale.y*=1.95;
    });
  }
  function dispose(){
    const geos=new Set(),mats=new Set();
    obj.traverse(x=>{if(x.isMesh){geos.add(x.geometry);mats.add(x.material);}});
    for(const g of geos)g.dispose();
    for(const m of mats)m.dispose();
  }
  return {obj,parts:{},tick,dispose};
}
