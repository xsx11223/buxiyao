import {wareFinish} from '../battle/kiln_wares.js';
// 柴窑的三维舞台。单位为设计稿像素，瓷器沿用战场缓存，窑具和灯光由本页独占。
import * as T from 'three';
import {buildFilm} from './kiln_film.js';

const clamp = x => Math.max(0, Math.min(1, x));
const ease = x => x*x*(3-2*x);

export function createKilnStage(host, reduced, {loadGLB,glazeMat,skyEnv}) {
  const renderer = new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
  const canvas = renderer.domElement, scene = new T.Scene();
  const camera = new T.OrthographicCamera(-800,800,450,-450,1,5000);
  camera.position.z=2200;
  const density=Math.min(1.25, Math.max(.7, devicePixelRatio*window.BXY.UI.scale));
  renderer.setSize(Math.round(1600*density),Math.round(900*density),false);
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.04;
  const gen=new T.PMREMGenerator(renderer), sky=skyEnv();
  const env=gen.fromScene(sky,.016);
  gen.dispose();
  sky.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});
  scene.environment=env.texture;
  const owned=new Set([env]), pieces=new Map();
  let dead=false, last=0, raf, dirty=true;
  const own = obj => { owned.add(obj);return obj; };
  const mat = (color, roughness=.6, metalness=0, opt={}) =>
    own(new T.MeshStandardMaterial({color,roughness,metalness,...opt}));
  function group(parent){
    const o=new T.Group();parent.add(o);return o;
  }
  function mesh(parent,geo,m,y=0){
    const o=new T.Mesh(own(geo),m);o.position.y=y;parent.add(o);return o;
  }
  function light(col,x,y,z,power){
    const l=new T.DirectionalLight(col,power);l.position.set(x,y,z);scene.add(l);return l;
  }
  light(0xe9f3ff,-3,4,3,2.25);
  light(0xb9d7ff,4,2,-3,2.1);
  const warm=light(0xffba74,3,1,2,.64);
  const rim=light(0xff9243,-1,2,-2,.8);
  function texture(w,h,draw){
    const c=document.createElement('canvas');c.width=w;c.height=h;
    draw(c.getContext('2d'),w,h);
    const tex=own(new T.CanvasTexture(c));tex.colorSpace=T.SRGBColorSpace;return tex;
  }
  // 匣钵用粗耐火泥。旋坯的细横纹、内壁的积灰和口沿受火的深色分层绘制。
  const clayTex=texture(768,384,(c,w,h)=>{
    let seed=33;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
    const data=c.createImageData(w,h);
    for(let y=0;y<h;y++){
      const ring=Math.sin(.75*y)*5+Math.cos(y*.14)*4+8*rand();
      for(let x=0;x<w;x++){
        const t=x/w*Math.PI*2, i=(y*w+x)*4;
        const scorch=14*Math.cos(4*t+Math.sin(y*.023))+8*Math.sin(13*t+y*.04);
        const g=ring+scorch+(rand()-.5)*83 - (rand()<.046?73:0) - Math.pow(y/h,4)*57;
        data.data.set([119+g,92+.86*g,76+.74*g,255],i);
      }
    }
    c.putImageData(data,0,0);
    c.fillStyle='#361c11a0';
    for(let i=0;i<1100;i++) c.fillRect(w*rand(),h*rand(),1+2*rand(),.4+1.8*rand());
  });
  const clay=mat(0xffffff,.91,0,{map:clayTex,bumpMap:clayTex,bumpScale:.005,side:T.DoubleSide});
  const edge=mat(0x4e3932,.82), lip=mat(0x997767,.8), brass=mat(0xbb8751,.29,.7);
  const wood=mat(0x142536,.37,.22),dark=mat(0x0d151e,.5,.14);
  const shadeTex=texture(128,128,(c,w,h)=>{
    const g=c.createRadialGradient(64,64,1,64,64,64);
    g.addColorStop(0,'#000e');g.addColorStop(.42,'#000a');g.addColorStop(1,'#0000');
    c.fillStyle=g;c.fillRect(0,0,w,h);
  });
  const shadow=own(new T.MeshBasicMaterial({map:shadeTex,transparent:true,depthWrite:false}));
  const cylinder=(o,rt,rb,h,y,m)=>mesh(o,new T.CylinderGeometry(rt,rb,h,96),m,y);
  function lathe(o,pts,m){
    // 按窑具实际高度展开纵向 UV，口沿处的密集截面不挤占筒壁纹理。
    const geo=new T.LatheGeometry(pts.map(p=>new T.Vector2(...p)),112);
    const {uv,position}=geo.attributes;
    for(let i=0;i<uv.count;i++)uv.setY(i,position.getY(i)/1.14);
    return mesh(o,geo,m);
  }
  function buildPiece(){
    const root=group(scene), body=group(root), pot=group(body), lid=group(body), ware=group(body), foot=group(body);
    // 保持底面正交透视；所有器物升降共用这个倾角。
    body.rotation.x=.165;
    const ground=mesh(root,new T.PlaneGeometry(2.15,.41),shadow,-.02);
    ground.position.z=-.8;
    cylinder(foot,.69,.68,.085,-.062,wood);
    cylinder(foot,.701,.696,.014,-.022,brass);
    cylinder(foot,.698,.665,.023,-.107,brass);
    cylinder(foot,.667,.635,.046,-.142,dark);
    cylinder(foot,.662,.685,.023,-.01,wood);
    const patina=mesh(foot,new T.PlaneGeometry(1.12,.99),shadow,.003);
    patina.rotation.x=-Math.PI/2;
    lathe(pot,[[0,0],[.52,0],[.568,.022],[.588,.061],[.599,.54],[.612,1.065],[.614,1.114],
      [.61,1.128],[.564,1.129],[.555,1.109],[.535,.105],[.51,.088],[0,.088]],clay);
    for(const [y,r,h,m] of [[.053,.59,.021,edge],[1.106,.616,.036,lip],[1.063,.614,.012,edge],[.112,.593,.009,lip]])
      mesh(pot,new T.CylinderGeometry(r,r,h,96,1,true),m,y);
    cylinder(lid,.613,.622,.052,.03,clay);
    cylinder(lid,.582,.614,.018,.064,edge);
    cylinder(lid,.557,.581,.016,.08,clay);
    cylinder(lid,.613,.618,.008,.007,edge);
    const obj={root,body,pot,lid,ware,foot,ground,materials:new Set(),model:null};
    return obj;
  }
  function free(p){
    p.rev++;
    p.materials.forEach(m=>m.dispose());p.materials.clear();p.ware.clear();p.model=null;
  }
  async function setWare(p,piece){
    const key=[piece.kind,piece.glaze,piece.grade].join('/');
    if(p.key===key)return;
    p.key=key;
    const rev=p.rev=(p.rev||0)+1;
    const data=await loadGLB('pc_'+piece.kind);
    if(dead||p.rev!==rev)return;
    if(!data){ host.dispatchEvent(new Event('kiln-fallback'));return; }
    free(p);
    const o=data.scene.clone(true), box=new T.Box3();
    o.updateMatrixWorld(true);
    o.traverse(m=>{
      if(!m.isMesh)return;
      if(/wood|stand/i.test(m.name+' '+m.material.name)&&piece.kind!=='qinghuapan'){m.visible=false;return;}
      const g=m.geometry;
      if(!g.boundingBox)g.computeBoundingBox();
      box.union(g.boundingBox.clone().applyMatrix4(m.matrixWorld));
      if(/kaiguang/i.test(m.name)){if(piece.glaze==='biscuit')m.visible=false;return;}
      const material=wareFinish(m,piece.glaze,piece.grade,glazeMat);
      material.envMapIntensity=.62;
      m.material=material;p.materials.add(material);
    });
    const dims=box.getSize(new T.Vector3()), c=box.getCenter(new T.Vector3());
    o.position.sub(new T.Vector3(c.x,box.min.y,c.z));
    p.ware.scale.setScalar(Math.min(1.02/dims.y,.98/Math.max(dims.x,dims.z)));
    p.ware.add(o);p.model=o;p.kind=piece.kind;
    p.turn=performance.now();dirty=true;
  }
  // 火照是有挂孔的试釉瓷片。外圈露胎，下段上釉；铁钩和瓷片绕孔摆动。
  const test=group(scene), chip=group(test), hook=group(test);
  const sh=new T.Shape();
  sh.moveTo(-51,-128);sh.lineTo(45,-128);sh.quadraticCurveTo(55,-128,55,-118);
  sh.lineTo(55,5);sh.quadraticCurveTo(54,31,28,32);sh.lineTo(-33,32);
  sh.quadraticCurveTo(-55,30,-55,6);sh.lineTo(-55,-118);sh.lineTo(-51,-128);
  const hole=new T.Path();hole.absarc(0,0,10.5,0,Math.PI*2,true);sh.holes.push(hole);
  // 平面用同一把尺子展开。釉层在下沿积得深一些，青花试片上画一枝折梅。
  function slab(profile,opts){
    const g=new T.ExtrudeGeometry(profile,opts), {position,uv}=g.attributes;
    for(let i=0;i<uv.count;i++)uv.setXY(i,(position.getX(i)+60)/120,(position.getY(i)+134)/170);
    return g;
  }
  const clayChip=texture(360,510,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,'#c39a74');g.addColorStop(.32,'#f5e2c5');g.addColorStop(1,'#c09875');
    c.fillStyle=g;c.fillRect(0,0,w,h);
    c.fillStyle='#602b083d';
    for(let i=0;i<13000;i++)c.fillRect(Math.random()*w,Math.random()*h,Math.random()*3,1.5);
    c.strokeStyle='#7e563242';c.lineWidth=4;
    c.beginPath();c.arc(180,108,46,0,2*Math.PI);c.stroke();
  });
  const biscuit=mat(0xffffff,.78,0,{map:clayChip,bumpMap:clayTex,bumpScale:.29});
  mesh(chip,slab(sh,{depth:9,bevelThickness:2.8,bevelSize:2.8,bevelSegments:6}),biscuit);
  function swatch(blue){
    return texture(480,680,c=>{
      c.scale(4,4);
      const g=c.createLinearGradient(0,81,0,162);
      g.addColorStop(0,'#a4b6bf');g.addColorStop(.12,'#f4f7f2');g.addColorStop(.79,'#e4e9ed');g.addColorStop(1,'#8699ac');
      c.fillStyle=g;c.fillRect(0,0,120,170);
      if(!blue)return;
      c.lineCap='round';c.lineJoin='round';
      function ink(path,width){
        c.lineWidth=width;c.strokeStyle='#163b80dc';c.stroke(new Path2D(path));
      }
      ink('M6 146 Q32 141 43 128 L55 126 Q67 110 90 108 L103 101',2.7);
      ink('M25 140 Q41 126 39 111 L46 98 M50 127 Q78 135 91 123 L99 123 M69 115 L69 107 L77 94',1.2);
      for(const [x,y,r] of [[40,110,6.8],[61,121,8],[78,127,4.7],[94,106,5.1],[45,99,2.9],[78,96,2.7],[34,134,4]]){
        c.save();c.translate(x,y);
        for(let j=0;j<5;j++){
          c.rotate(2*Math.PI/5);
          c.beginPath();c.ellipse(0,-r*.67,.49*r,.62*r,.2,0,Math.PI*2);
          c.fillStyle=j%2?'#2451a6c4':'#173b80b0';c.fill();
          c.strokeStyle='#102f77bf';c.lineWidth=.53;c.stroke();
        }
        c.fillStyle='#f0eee4';c.beginPath();c.arc(0,0,.33*r,0,Math.PI*2);c.fill();c.restore();
      }
      ink('M7 148 Q54 151 113 148',.8);ink('M7 152 Q54 155 113 152',1.7);
    });
  }
  const porcelain=swatch(true), tinted=swatch(false);
  const enamel=own(new T.MeshPhysicalMaterial({map:tinted,roughness:.22,clearcoat:1}));
  const patch=new T.Shape();
  patch.moveTo(-51,-49);patch.bezierCurveTo(-29,-37,16,-62,51,-43);
  patch.lineTo(51,-114);patch.quadraticCurveTo(51,-124,42,-124);patch.lineTo(-44,-124);
  patch.lineTo(-51,-118);patch.closePath();
  mesh(chip,slab(patch,{depth:1,bevelSize:2,bevelThickness:1,bevelSegments:4}),enamel).position.z=12;
  const iron=mat(0x473323,.39,.58);
  const curve=new T.CatmullRomCurve3([[-140,610,24],[-52,221,23],[-8,40,24],[0,10,24],[0,3,2],[0,6,-16],[0,18,-22]].map(p=>new T.Vector3(...p)));
  mesh(hook,new T.TubeGeometry(curve,64,4.35,12,false),iron);
  test.visible=false;
  let film;
  function endFilm(){film?.destroy();film=null;dirty=true;}
  const draw=now=>{
    if(dead)return;
    raf=requestAnimationFrame(draw);
    if(film)return;
    if(!dirty && (reduced || now-last<32))return;
    let changing=dirty;
    for(const p of pieces.values()){
      if(!p.root.visible||!p.model||!p.ware.visible)continue;
      const face=p.kind==='cishi'||p.kind==='denglongzun'||p.kind==='qinghuapan';
      const dt=(now-p.turn)*.001;
      const angle=(face?-Math.PI/2:0)+(reduced?0:((face ? .25*Math.sin(dt*.6):.23*dt) - .46*Math.exp(-4.2*dt)));
      p.ware.rotation.y=angle;
      changing=true;
    }
    if(changing){renderer.render(scene,camera);dirty=false;last=now;}
  };
  function pose(items,sample,heat=0){
    warm.intensity=.62+2.5*heat;rim.intensity=.65+3.3*heat;
    for(const p of pieces.values())p.root.visible=false;
    for(const item of items){
      let p=pieces.get(item.slot);
      if(!p){p=buildPiece();pieces.set(item.slot,p);}
      const {x,y,size,jar=0,lift=0,cover=0,stand=0,tilt=0}=item;
      p.root.visible=true;p.root.position.set(x-800,450-y,0);p.root.scale.setScalar(size);
      p.body.rotation.z=tilt;p.body.rotation.x=.155+(item.pitch||0);
      p.foot.visible=stand>.01;p.foot.scale.setScalar(Math.max(.001,stand));
      p.ground.visible=stand>.2||jar>.5;
      p.pot.visible=jar>.001;p.pot.scale.y=Math.max(.001,jar);
      p.pot.position.y=item.jarY||0;
      p.lid.visible=cover>.005;
      const arc=Math.sin(cover*Math.PI);
      p.lid.position.set(.39*(1-cover),1.132+.53*arc-.5*(1-cover),-1.45*(1-cover));
      p.lid.rotation.x=-(1-cover)*1.42;
      p.lid.rotation.z=(1-cover)*-.18;
      p.lid.scale.setScalar(ease(clamp(cover*2.3)));
      p.ware.position.y=lift;p.ware.visible=!!item.piece;
      if(item.piece)setWare(p,item.piece);
    }
    test.visible=!!sample;
    if(sample){
      const {x,y,s,angle,yaw,glow}=sample;
      test.position.set(x-800,450-y,100);test.scale.setScalar(s);
      chip.rotation.z=angle;test.rotation.y=yaw;
      enamel.map=sample.glaze==='qinghua'?porcelain:tinted;
      enamel.color.set(sample.glaze==='qinghua'?0xffffff:sample.color);
      for (const m of [biscuit,enamel]){m.emissive.set('#ff4213');m.emissiveIntensity=glow;}
    }
    dirty=true;
  }
  host.append(canvas);raf=requestAnimationFrame(draw);
  return {pose,endFilm,film(t){
    if(!film)film=buildFilm(renderer,env.texture,clay,lip,brass,shadow,porcelain);
    return film.render(t);
  },destroy(){
    endFilm();
    if(dead)return;
    dead=true;cancelAnimationFrame(raf);
    for(const p of pieces.values())free(p);
    owned.forEach(obj=>obj.dispose());renderer.dispose();canvas.remove();
  }};
}
