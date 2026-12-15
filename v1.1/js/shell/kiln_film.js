// 柴窑小景。独立透视相机，和瓷器展台共用 WebGL 渲染器。
// 镜头掠过窑门，渐隐近侧窑墙，看见匣柱与升温后的火焰。仅用于讲解，不代表窑炉施工尺寸。
import * as T from 'three';
const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>(x=clamp(x),x*x*(3-2*x)),step=(x,a,b)=>ease((x-a)/(b-a));
export function buildFilm(renderer,env,clay,lip,brass,shadow,porcelain){
  const s=new T.Scene(),cam=new T.PerspectiveCamera(32,16/9,.05,80);
  s.environment=env;
  const objects=new Set(),keep=x=>(objects.add(x),x),grp=(parent=s)=>{const g=new T.Group();parent.add(g);return g;};
  const mesh=(par,geo,m,x=0,y=0,z=0)=>{const o=new T.Mesh(geo,m);o.position.set(x,y,z);par.add(o);return o;};
  const mat=(color,opt={})=>keep(new T.MeshStandardMaterial({color,roughness:.89,...opt}));
  const cube=keep(new T.BoxGeometry()),disk=keep(new T.CylinderGeometry(1,1,1,48)),plane=keep(new T.PlaneGeometry());
  const box=(p,m,x,y,z,w,h,d)=>{const o=mesh(p,cube,m,x,y,z);o.scale.set(w,h,d);return o;};
  const cyl=(p,m,x,y,z,r,h)=>{const o=mesh(p,disk,m,x,y,z);o.scale.set(r,h,r);return o;};
  const shade=(p,x,y,z,w,d)=>{const o=mesh(p,plane,shadow,x,y,z);o.rotation.x=-Math.PI/2;o.scale.set(w,d,1);};
  const lathe=(p,m,pts)=>mesh(p,keep(new T.LatheGeometry(pts.map(v=>new T.Vector2(...v)),64)),m);
  let seed=43;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const texel=document.createElement('canvas');texel.width=256;texel.height=128;
  const ctx=texel.getContext('2d'),pixels=ctx.createImageData(256,128);
  for(let y=0;y<128;y++)for(let x=0;x<256;x++){
    const d=Math.min(x,y,255-x,127-y),k=171+random()*16+7*Math.cos(x/16+y/11)-38*(d<3)-23*(d<6)+23*(y<7);
    pixels.data.set([k,k*.85,k*.77,255],(y*256+x)*4);
  }
  ctx.putImageData(pixels,0,0);const tile=keep(new T.CanvasTexture(texel));tile.colorSpace=T.SRGBColorSpace;
  const mortar=mat(0x422f2b),oak=mat(0x65361b),limb=mat(0xd99450),bronze=mat(0x826047,{metalness:.6}),stone=mat(0x333440),
    white=mat(0xfff7da,{side:T.DoubleSide,roughness:.26}),blue=mat(0x23579c,{roughness:.18}),
    brick=mat(0xffffff,{map:tile,bumpMap:tile,bumpScale:.01}),
    ghost=keep(brick.clone());ghost.transparent=true;
  const master=grp(),shell=grp(master),front=grp(master);
  const move=new T.Object3D(),chunks=[];
  function batch(parent,geo,m,entries){
    const obj=new T.InstancedMesh(geo,m,entries.length);parent.add(obj);objects.add(obj);chunks.push(obj);
    entries.forEach(([x,y,z,w,h,d,c,angle=0,yaw=0],i)=>{
      move.position.set(x,y,z);move.scale.set(w,h,d);move.rotation.set(angle,yaw,0);
      move.updateMatrix();obj.setMatrixAt(i,move.matrix);obj.setColorAt(i,new T.Color(c));
    });return obj;
  }
  const plinth=mat(0x19202b,{metalness:.24});
  box(master,plinth,0,-.38,0,10.6,.45,4.35);
  box(master,bronze,0,-.23,0,10.64,.045,4.39);
  box(master,mortar,0,-.09,0,10.5,.17,4.22);
  shade(master,0,-.63,0,17,8);
  const pick=()=>[0xf0c7ae,0xe5b498,0xebc1a6,0xdca689,0xd69f83,0xe9b99a][Math.floor(random()*6)];
  const fixed=[],near=[],door=[],pavers=[];
  for(let i=0;i<24;i++)for(let j=0;j<9;j++)pavers.push([i*.437-5.02,-.039,(j-4)*.466,.429,.074,.459,pick()]);
  batch(master,cube,brick,pavers);
  // 拱截面由前往后收分，低矮窑尾接烟囱。去掉靠镜头一半的砖后可以看到窑内。
  for(let i=0;i<19;i++){
    const u=i/18,x=-3.36+i*.424,r=1.58+.17*Math.sin(u*5)-.5*u;
    for(let k=0;k<19;k++){
      const a=(k+.5)*Math.PI/19,z=-Math.cos(a)*r,y=.83+Math.sin(a)*r;
      (k<=11?fixed:near).push([x,y,z,.41,.31,Math.PI*r/19*.95,pick(),a-Math.PI/2]);
    }
    for(let j=0;j<4;j++)for(let d of [-1,1])(d<0?fixed:near).push([x,.103+j*.208,d*r,.416,.204,.324,pick()]);
    if(i===0||i===18){
      const end=i===0?door:fixed;
      for(let j=0;j<12;j++)for(let k=-4;k<=4;k++){
        const y=.103+j*.208,z=k*.341;if(Math.hypot(Math.max(0,y-.83),z)>r-.1)continue;
        if(i===0&&((j>=2&&j<=4&&Math.abs(k)<=1)||(j===0&&Math.abs(k)<2)||(j===7&&k===1)))continue;
        end.push([x,y,z,.327,.201,.332,pick()]);
      }
    }
  }
  batch(shell,cube,brick,fixed);batch(front,cube,ghost,near);const gate=batch(shell,cube,brick,door);
  const chimney=[];
  for(let j=0;j<18;j++)for(let k=0;k<12;k++){
    const a=(k+.5*(j%2))*Math.PI/6,r=.55-.007*j+(j===17?.06:0);
    chimney.push([4.16+r*Math.cos(a),.104+j*.212,-.18+r*Math.sin(a),.24,.204,r*.516,pick(),0,-a]);
  }
  batch(master,cube,brick,chimney);
  const column=keep(new T.LatheGeometry([[0,0],[.31,0],[.33,.032],[.341,.35],[.355,.39],[.355,.435],[.32,.445],[.305,.4],[.304,.056],[0,.056]].map(x=>new T.Vector2(...x)),36));
  const cols=[],edges=[],lids=[];
  for(let i=0;i<7;i++)for(let j=0;j<3;j++){
    const x=-1.89+i*.84,z=(j-1)*.8;
    shade(master,x,.009,z,1.7,1.6);
    for(let k=0;k<(i>4?3:4)-(j===2?1:0);k++){
      const y=.45*k;cols.push([x,y,z,1,1,1,0xffffff]);
      edges.push([x,y+.396,z,.358,.028,.358,0xffffff]);
      lids.push([x,y+.445,z,.351,.033,.351,0xffffff]);
    }
  }
  const stacks=[batch(master,column,clay,cols),batch(master,disk,lip,edges),batch(master,disk,clay,lids)];
  const wood=[];for(let i=0;i<11;i++){
    const x=-4.56+.04*i,y=.1+.133*Math.floor(i/4),z=1.16+i%4*.18;
    const g=grp(master);g.position.set(x,y,z);g.rotation.z=-1.57+random()*.09;g.rotation.y=random()*.14;
    cyl(g,oak,0,0,0,.083,1.25);cyl(g,limb,0,-.628,0,.074,.012);
  }
  for(let i=0;i<5;i++){
    const log=grp(master);cyl(log,oak,0,0,0,.079,1.84);cyl(log,limb,0,-.925,0,.069,.01);wood.push(log);
  }
  const flameGeo=keep(new T.PlaneGeometry(7.62,2.14));
  const flame=keep(new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{t:{value:0},power:{value:0},front:{value:0}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;uniform float t,power,front;
      float rnd(vec2 v){return fract(sin(dot(v,vec2(135.24,48.21)))*5234.325);}
      float n(vec2 x){vec2 q=floor(x),p=fract(x);p=p*p*(3.-2.*p);return mix(mix(rnd(q),rnd(q+vec2(1,0)),p.x),mix(rnd(q+vec2(0,1)),rnd(q+1.),p.x),p.y);}
      void main(){
        vec2 q=vec2(v.x*13.-t*3.8,v.y*3.1-t*2.);
        q.x+=n(q*.48)*2.-v.y*2.;float a=n(q)*.56+.31*n(q*2.31)+.13*n(q*5.7);
        float h=v.y/(power+.05);
        float f=clamp((a-h*.85+.12)*1.45,0.,1.)*(1.-smoothstep(front-.21,front,v.x))*smoothstep(0.,.03,v.x)*smoothstep(.01,.11,v.y)*(1.-smoothstep(.61,.93,v.y));
        gl_FragColor=vec4(1.,f*f*.88,.14*f*f*f,f*power*.81);}`}));
  for(let i=0;i<3;i++){const o=mesh(master,flameGeo,flame,.43,1.06,i*.8-.4);o.rotation.y=0;}
  const spark=keep(new T.BufferGeometry()),pts=new Float32Array(140*3);spark.setAttribute('position',new T.BufferAttribute(pts,3));
  const gold=keep(new T.PointsMaterial({color:0xffc161,size:.032,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  const sparks=new T.Points(spark,gold);sparks.frustumCulled=false;master.add(sparks);
  const demo=grp(),pot=mesh(demo,column,clay),top=cyl(demo,clay,0,0,0,.357,.041);
  mesh(demo,keep(new T.TorusGeometry(.349,.009,8,60)),lip,0,.391,0).rotation.x=Math.PI/2;
  // 一件青花碗贯穿首尾。用同一张釉下纹样，烧成后显色并增加釉面反射。
  const vessel=grp(demo),paper=document.createElement('canvas');
  paper.width=1536;paper.height=256;
  const brush=paper.getContext('2d');
  brush.fillStyle='#f5f4e9';brush.fillRect(0,0,1536,256);
  for(const y of [10,16,24,190,196,226]){
    brush.fillStyle='#173969';brush.fillRect(0,y,1536,y===16?6:3);
  }
  for(let j=0;j<12;j++){
    brush.save();brush.translate(j*128+64,117);brush.scale(1,.93);
    for(const side of [-1,1]){
      brush.save();brush.scale(side,1);
      brush.beginPath();brush.moveTo(0,49);brush.bezierCurveTo(22,26,60,63,64,2);
      brush.strokeStyle='#194474';brush.lineWidth=3;brush.stroke();
      for(let a=0;a<3;a++){
        brush.save();brush.translate(1,21);brush.rotate(.48*a);
        brush.beginPath();brush.moveTo(0,0);brush.bezierCurveTo(-19,-20,-15,-53,0,-73+a*13);
        brush.bezierCurveTo(16,-46,18,-14,0,0);
        const wash=brush.createLinearGradient(0,0,0,-66);
        wash.addColorStop(0,'#142f61');wash.addColorStop(.65,'#487aa6');wash.addColorStop(1,'#bed3de');
        brush.fillStyle=wash;brush.fill();brush.strokeStyle='#102f5e';brush.lineWidth=2;brush.stroke();
        brush.beginPath();brush.moveTo(0,0);brush.lineTo(0,-47);brush.strokeStyle='#d9e5e8';brush.lineWidth=1.7;brush.stroke();
        brush.restore();
      }
      brush.beginPath();brush.moveTo(57,22);brush.quadraticCurveTo(26,54,12,19);brush.quadraticCurveTo(24,14,57,22);brush.fillStyle='#1f477f';brush.fill();
      brush.restore();
    }
    brush.restore();
  }
  const kilnMap=keep(new T.CanvasTexture(paper));kilnMap.colorSpace=T.SRGBColorSpace;kilnMap.anisotropy=4;
  const enamel=mat(0xffffff,{map:kilnMap,side:T.DoubleSide});
  const curve=[[0,0],[.126,0],[.132,.004],[.134,.023],[.146,.034],[.165,.045],[.187,.061],[.208,.083],[.227,.112],[.24,.146],[.247,.18],[.251,.211],[.255,.226],[.251,.231]];
  const bowl=lathe(vessel,enamel,curve),uv=bowl.geometry.attributes.uv;
  for(let v=0;v<uv.count;v++)uv.setY(v,bowl.geometry.attributes.position.getY(v)/.231);
  lathe(vessel,white,[[.251,.231],[.247,.23],[.242,.209],[.228,.145],[.209,.105],[.183,.079],[.147,.056],[.1,.039],[0,.038]]);
  for(const [y,r] of [[.225,.253],[.202,.241],[.041,.103]])mesh(vessel,keep(new T.TorusGeometry(r,.0023,7,80)),blue,0,y,0).rotation.x=Math.PI*.5;
  cyl(demo,mat(0xbda080),0,.071,0,.174,.03);
  const glazeShader=shader=>{
    shader.uniforms.ripe={value:0};enamel.userData.shader=shader;
    shader.fragmentShader='uniform float ripe;\n'+shader.fragmentShader.replace('#include <map_fragment>',
      '#include <map_fragment>\n diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))*.54+.17)*vec3(1.,.93,.81),diffuseColor.rgb,ripe);');
  };
  enamel.onBeforeCompile=glazeShader;
  // 窑头至窑尾的两条火路，先以淡金光标出匣柱的间隙，升温后融入火舌。
  const air=mat(0xffb757,{emissive:0xff8426,emissiveIntensity:1.6,transparent:true,depthWrite:false});
  // 讲解满窑时，镜头俯下，沿匣钵间隙画出两股气流。封门前淡出。
  air.depthTest=false;air.toneMapped=false;
  const wisps=[],head=keep(new T.ConeGeometry(.076,.19,10)),up=new T.Vector3(0,1,0),travel=new T.Vector3();
  for(const z of [-.4,.4]){
    const track=new T.CatmullRomCurve3([[-3.03,.08,0],[-2.24,.16,z],[1,.16,z],[3.4,.19,z],[4.1,.73,-.18]].map(q=>new T.Vector3(...q)));
    const tube=keep(new T.TubeGeometry(track,96,.022,6,false));
    const stroke=mesh(master,tube,air),tip=mesh(master,head,air);
    stroke.renderOrder=tip.renderOrder=14;
    wisps.push({tube,track,tip});
  }
  const mist=keep(new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{clock:{value:0},power:{value:0}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;uniform float power,clock;
      void main(){float h=v.y;float x=(v.x-.5)*2.-h*.34-.08*sin(6.*h-clock*1.8);
        float a=exp(-x*x/(.022+.18*h))*(1.-h)*(.56+.26*sin(17.*h-clock*3.+sin(x*16.)));
        gl_FragColor=vec4(.83,.79,.72,a*power*.38);}`}));
  mesh(master,keep(new T.PlaneGeometry(2.7,2.55)),mist,4.16,5.03,-.18);
  const plinth2=cyl(demo,stone,0,-.049,0,.44,.095);cyl(demo,brass,0,-.024,0,.444,.009);
  const sample=grp();const sampleMat=mat(0xffffff,{map:porcelain,roughness:.22});
  box(sample,white,0,-.25,0,.58,.9,.063);box(sample,sampleMat,0,-.402,.037,.54,.53,.015);
  const rod=mesh(sample,keep(new T.TubeGeometry(new T.CatmullRomCurve3([[-.9,2,.1],[0,.02,.07],[0,.02,-.17],[0,.2,-.17]].map(p=>new T.Vector3(...p))),48,.024,8)),bronze);
  cyl(sample,mortar,0,.02,.04,.066,.016).rotation.x=1.57;
  const sun=new T.DirectionalLight(0xffe0bd,3.8);sun.position.set(-4,6,4);s.add(sun);
  const fill=new T.HemisphereLight(0xc6e0ff,0x633823,1.37);s.add(fill);
  const glow=new T.PointLight(0xff601a,0,8,1.4),coal=new T.PointLight(0xfc3807,0,6,1);s.add(glow,coal);
  function render(t){
    if(t>=BXY.Firing.filmEnd)return null;
    const pack=step(t,2.75,4.55),rise=step(t,23.1,24.46),detail=(1-pack)+rise;
    const heat=(.37*step(t,9.8,11.9)+.63*step(t,13.14,15.04))*(1-step(t,20.18,22.66));
    const part=step(t,16.72,17.9)*(1-step(t,19.98,20.96));
    const u=step(t,3.52,7),side=step(t,11.6,17),sc=1-.63*detail-.27*part;
    const ripe=step(t,13,20),draft=step(t,5.5,6.97);
    if(enamel.userData.shader)enamel.userData.shader.uniforms.ripe.value=ripe;
    blue.color.set(0x675c50).lerp(new T.Color(0x1b4582),ripe);
    enamel.roughness=.88-.69*ripe;white.roughness=.74-.54*ripe;
    air.opacity=.88*step(t,5.48,5.73)*(1-step(t,7.62,8.73));
    for(const {tube,track,tip} of wisps){
      tube.setDrawRange(0,air.opacity>0?Math.floor(draft*96)*36:0);
      tip.visible=air.opacity>0;
      if(tip.visible){
        track.getPointAt(draft,tip.position);
        tip.quaternion.setFromUnitVectors(up,track.getTangentAt(draft,travel));
      }
    }
    mist.uniforms.power.value=step(t,10.85,14)*(1-step(t,20.7,23.15));
    mist.uniforms.clock.value=t;
    const cool=step(t,20.1,21.9)*(1-step(t,22,24.2));
    fill.color.setRGB(.57+.1*ripe,.74,.95);fill.intensity=1.07+.37*ripe-.48*cool;
    master.scale.setScalar(sc);master.position.set(-1.65*detail+1*part,-1.05-1.24*detail-.92*part,-1.05-4.5*detail-2.6*part);
    master.rotation.y=.2*(1-u)+.14+.12*Math.cos(t*.51);
    ghost.opacity=1-step(t,3.75,4.96);front.visible=ghost.opacity>.002;
    gate.count=Math.floor(door.length*step(t,7.67,9.56)*(1-step(t,23.1,23.97)));
    for(const m of stacks)m.count=Math.round(cols.length*step(t,4.15,5.84));
    demo.visible=detail>.01;demo.scale.setScalar(3.13*detail);
    demo.position.set(1.3-.31*detail,-.65,-.35+detail*.87);demo.rotation.y=.36*Math.sin(t*1.4);
    const enclosed=step(t,.94,2.39)*(1-step(t,24.23,25.88)),close=step(t,2.15,3.1)*(1-step(t,23.55,24.54));
    vessel.position.y=.575-.488*enclosed;vessel.rotation.y=t*.42;
    top.visible=close>.01;top.position.set(1.9*(1-close),.465+.7*(1-close)+.26*Math.sin(Math.PI*close),-.75*(1-close));top.rotation.z=.45*(1-close);
    sample.visible=part>.01;sample.position.set(.42,5.8-4.31*part,1.32);sample.scale.setScalar(part*2.72);
    sample.rotation.set(.15,.23+.24*Math.sin(t*3),-.12+.19*Math.cos(t*5)*Math.exp(-1.8*Math.max(0,t-17.7)));sampleMat.emissive.set(0xff5207);sampleMat.emissiveIntensity=2*(1-step(t,17.7,19.8));
    wood.forEach((o,j)=>{const k=step(t,9.67+j*1.18,10.68+j*1.18);o.visible=k>0;o.position.set(-5.2+2.46*k,.6-.39*k+.068*j,.164*(j%3-1));o.rotation.z=-1.64+.03*j;});
    flame.uniforms.t.value=t;flame.uniforms.power.value=heat;flame.uniforms.front.value=.26+step(t,11.25,16.38)*.88;
    gold.opacity=heat;
    for(let j=0;j<140;j++){const a=(.781*j+t*(.56+.036*(j%7)))%1;
      pts[j*3]=-3.3+7.5*a;pts[j*3+1]=.13+1.45*Math.sin(Math.PI*a)*(.53+.47*Math.cos(j*6.8));pts[j*3+2]=.11+1.42*Math.sin(j*3.82);}
    spark.attributes.position.needsUpdate=true;
    glow.position.set(-2.48+3.4*step(t,11.28,16.15),.19,-.15);glow.intensity=heat*(13+2*Math.sin(t*15)+1.1*Math.sin(t*26));
    coal.position.set(-3.83,-.53,-.95);coal.intensity=9*heat;
    sun.intensity=3.17-heat*2.08-2.11*cool;
    sun.color.set(0xffdfb5).lerp(new T.Color(0x88baff),cool);
    const overhead=step(t,4.03,6.52)*(1-step(t,7.64,10.54));
    cam.position.set(-5.18+side*5.45+detail*3.26+part*2.15+2.7*overhead,3.4-.83*side+detail*.74+4.71*overhead,11.25-2.63*detail+.6*side-2.08*overhead);
    cam.lookAt(-.38+.27*detail,.55,-.71);renderer.render(s,cam);
    return true;
  }
  return {render,destroy(){objects.forEach(x=>x.dispose());s.clear();}};
}
