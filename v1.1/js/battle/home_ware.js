// 窑场陈设和战场、赏瓷共用器型、釉彩。各页面只持有自己的展座和釉料。
import * as T from 'three';
import {wareFinish} from './kiln_wares.js';

function fret(){
  const c=document.createElement('canvas'); c.width=1536;c.height=48;
  const p=c.getContext('2d');
  p.fillStyle='#122936';p.fillRect(0,0,c.width,c.height);
  p.strokeStyle='#bd995d';p.lineWidth=2;
  for(let i=-1;i<=32;i++){
    p.save();p.translate(i*48,0);
    p.beginPath();p.moveTo(0,37);p.bezierCurveTo(14,37,17,10,24,9);
    p.bezierCurveTo(31,10,34,37,48,37);p.stroke();
    p.beginPath();p.moveTo(4,13);p.quadraticCurveTo(24,48,44,13);p.stroke();
    p.fillStyle='#d8b57d';p.beginPath();p.arc(24,24,3,0,Math.PI*2);p.fill();
    p.restore();
  }
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
  t.wrapS=T.RepeatWrapping;t.anisotropy=4;return t;
}

// 首页和赏瓷共用同一只漆座。离开时由各自的场景释放资源。
export function displayStand(scene,owned){
  const keep=x=>{owned.add(x);return x;};
  const wood=keep(new T.MeshStandardMaterial({color:0x183345,roughness:.39})),
    brass=keep(new T.MeshStandardMaterial({color:0xd2a15e,metalness:.76,roughness:.26})),
    inlay=keep(new T.MeshStandardMaterial({map:keep(fret()),roughness:.42})),
    lacquer=keep(new T.MeshStandardMaterial({color:0x102331,roughness:.31}));
  function disk(r1,r2,top,bottom,mat){
    const m=new T.Mesh(keep(new T.CylinderGeometry(r1,r2,top-bottom,128)),mat);
    m.receiveShadow=true;m.position.y=(top+bottom)/2;scene.add(m);
  }
  disk(.618,.597,-.108,-.146,lacquer);disk(.623,.62,-.102,-.109,brass);
  disk(.603,.62,-.05,-.103,inlay);disk(.639,.605,-.039,-.052,wood);
  disk(.635,.641,-.031,-.04,brass);disk(.626,.635,-.011,-.031,wood);
  disk(.614,.627,-.006,-.012,brass);disk(.577,.615,0,-.006,lacquer);
  for(const r of [.521,.556]){
    const ring=new T.Mesh(keep(new T.TorusGeometry(r,.0025,6,128)),brass);
    ring.rotation.x=-Math.PI/2;ring.position.y=.001;scene.add(ring);
  }
  const shade=document.createElement('canvas');shade.width=shade.height=128;
  const c=shade.getContext('2d'),g=c.createRadialGradient(64,64,12,64,64,64);
  g.addColorStop(0,'rgba(0,0,0,.95)');g.addColorStop(1,'rgba(0,0,0,0)');
  c.fillStyle=g;c.fillRect(0,0,128,128);
  const contact=new T.Mesh(keep(new T.PlaneGeometry(1,1)),keep(new T.MeshBasicMaterial({map:keep(new T.CanvasTexture(shade)),transparent:true,depthWrite:false})));
  contact.rotation.x=-Math.PI/2;contact.position.y=.003;
  scene.add(contact);
}

export function homeWare(host,reduced,{loadGLB,glazeMat,skyEnv}){
  const renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1.07,-1.07,.05,18);
  const own=new Set(),materials=new Set(),group=new T.Group();
  const keep=x=>{own.add(x);return x;};
  let raf=0,token=0,angle=0,previous=0,dead=false,drag=false,velocity=0,loading=true,roll=true;
  const cv=renderer.domElement;
  cv.setAttribute('aria-hidden','true');
  renderer.setSize(840,900,false); renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.07;
  camera.position.set(0,1.88,6);camera.lookAt(0,.835,0);
  function dismiss(){
    if(dead)return;
    dead=true;token++;cancelAnimationFrame(raf);
    for(const m of materials)m.dispose();
    for(const x of own)x.dispose();
    renderer.dispose();renderer.forceContextLoss();cv.remove();
  }
  try{
    const pm=new T.PMREMGenerator(renderer),sky=skyEnv();
    try{scene.environment=keep(pm.fromScene(sky,.025)).texture;}
    finally{pm.dispose();sky.traverse(m=>{m.geometry?.dispose();m.material?.dispose();});}
    for(const [col,x,y,z,amount] of [
      [0xffe2b8,-3,4,3,2.55],[0xc8e7ff,2,4,-4,2.15],[0xffae58,3,1,-2,1.8],[0xd6edff,1,2,3,.81]
    ]){
      const light=new T.DirectionalLight(col,amount);light.position.set(x,y,z);scene.add(light);
    }
    scene.add(group);host.append(cv);
  }catch(e){dismiss();throw e;}

  function draw(now){
    raf=0;if(dead||!host.isConnected)return;
    const dt=Math.min(.05,(now-previous)/1000);
    if(!loading&&!document.hidden&&(drag||dt>=.032)){
      previous=now;
      if(!drag&&!reduced){
        if(roll)angle+=.122*dt;
        angle+=velocity*dt;velocity*=Math.exp(-5.6*dt);
      }
      group.rotation.y=angle;
      renderer.render(scene,camera);
    }
    if(!loading&&!reduced&&(roll||drag||Math.abs(velocity)>.008))raf=requestAnimationFrame(draw);
  }
  function redraw(){
    if(loading||dead)return;
    group.rotation.y=angle;renderer.render(scene,camera);
    if(!raf&&!reduced)raf=requestAnimationFrame(draw);
  }
  async function show(p){
    const id=++token;loading=true;
    const src=await loadGLB('pc_'+p.kind);
    if(id!==token||dead||!src?.scene)return false;
    const item=src.scene.clone(true);
    group.clear();for(const m of materials)m.dispose();materials.clear();
    const box=new T.Box3(),part=new T.Box3();
    item.updateMatrixWorld(true);
    item.traverse(m=>{
      if(!m.isMesh)return;
      if(p.kind!=='qinghuapan'&&/stand|wood/i.test(m.name+' '+m.material.name)){m.visible=false;return;}
      m.material=wareFinish(m,p.glaze,p.grade,glazeMat);materials.add(m.material);
      if(!m.geometry.boundingBox)m.geometry.computeBoundingBox();
      box.union(part.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld));
    });
    if(box.isEmpty())return false;
    const size=box.getSize(new T.Vector3()),mid=box.getCenter(new T.Vector3());
    item.position.sub(new T.Vector3(mid.x,box.min.y,mid.z));
    const scale=Math.min(2.02/size.y,1.49/Math.max(size.x,size.z));
    group.scale.setScalar(scale);group.position.y=.82-scale*size.y/2;
    group.add(item);
    roll=false;
    angle=p.kind==='cishi'?-Math.PI/2:0;velocity=0;drag=false;
    loading=false;redraw();return true;
  }
  return {show,dispose:dismiss,grab(){drag=true;velocity=0;},
    turn(distance,elapsed){angle+=distance*.012;velocity=T.MathUtils.clamp(distance*12/Math.max(12,elapsed),-3,3);redraw();},
    release(){drag=false;redraw();}};
}
