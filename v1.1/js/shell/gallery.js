import {wareFinish} from '../battle/kiln_wares.js';
import {displayStand} from '../battle/home_ware.js';
// 赏瓷：复用战斗模型和釉材质。展示用网格独立，原模型的几何与贴图由缓存保有。
import * as T from 'three';
export function registerGallery({loadGLB,glazeMat,skyEnv,getQinghuaKaiguangMap}){
  const B=window.BXY, P=B.Porcelain;
  const { $,go,pt,sfx,toast,topLeft }=B.UI;
  const hints={
    meiping:'转到侧面，顺着细口往下看。肩部最饱满，越往底足收得越紧。',
    tianqiuping:'长颈下接圆腹。试着转动瓶身，看高光怎样沿着弧面游走。',
    hulu:'上小下大，腰间一收。侧光下，两段圆弧各有一道亮边。',
    yuhuchun:'从撇口到瓶颈，再到低垂的瓶腹，试着沿器身描出一道曲线。',
    jingping:'转一转细颈，看看瓶口的光怎样落到肩上。',
    xianglu:'从稍高处看炉口，再转到侧面看炉腹和足的衔接。',
    cishi:'把光换成窑火，看狮首与鬃毛之间的凹凸投下细小阴影。',
    jiangjunguan:'从盖顶往下看，盖沿与罐肩之间留着一道细细的转折。',
    guaner:'颈侧各立一只中空的筒耳。顺着这对耳往下看，肩线渐渐展开。',
    zhihu:'执柄和壶流分居两侧，提起曲柄，水便顺着翘起的壶嘴流出。',
    denglongzun:'顺着两侧的耳饰往下看，直筒的器身到足边才微微收拢。',
    qinghuapan:'从盘心向外看，花叶绕成一圈，盘沿再收一道细金边。'
  };
  function record(p){
    if(p.from==='master')return '师傅赠器 · '+B.UI.levelTitle(P.GIFTS[p.kind].level);
    if(!p.kilnNumber)return '窑场旧藏 · '+P.GRADES[p.grade].name;
    if(p.kilnSlot)return '第 '+p.kilnNumber+' 窑 · '+(p.mainPiece?'主烧':'陪烧')+' · 第 '+p.kilnSlot+' 托'+(p.routeEmber?' · 经过火印':'');
    const zone={dadu:'前窑 · 烈火',xiaodu:'中窑 · 缓火',yutang:'后窑 · 微火'}[p.kilnZone];
    return '第 '+p.kilnNumber+' 窑 · '+zone+(p.mainPiece?' · 主烧器':'');
  }
  let leave=()=>{};
  function enter(el,{uid,from='collection'}={}){
    const d=B.Save.data, pieces=d.porcelains.filter(p=>p.level>0);
    let index=Math.max(0,pieces.findIndex(p=>p.id===uid));
    el.innerHTML=`<div class="ga-air"></div>${topLeft("赏瓷","Porcelain Gallery",from)}
      <div class="ga-scene"><div class="ga-halo"></div><div class="ga-viewport" aria-label="拖动旋转瓷器，滚轮缩放"></div>
        <div class="ga-controls"><button data-turn>停转</button><button data-minus aria-label="缩小">−</button>
          <button data-reset-view>正面</button><button data-plus aria-label="放大">＋</button>
          <button data-light>换窑火</button></div>
      </div>
      <div class="ga-info"></div>
      <div class="ga-pager"><button data-prev aria-label="上一件">‹</button><b></b><button data-next aria-label="下一件">›</button></div>`;
    if(!pieces.length){$('.ga-info',el).textContent='烧好第一窑，再来赏瓷。';return;}
    const q=s=>$(s,el);
    const control=new AbortController(), vp=q('.ga-viewport');
    let renderer,scene,camera,pivot,env,object,request=0,raf=0,last=0,turn=!B.UI.reduced,hot=false,zoom=1,rot=0,pitch=.115,drag;
    let previous='',manualTurn;
    const light=[], owned=new Set(), newMats=new Set();
    const isMobile=matchMedia('(pointer:coarse)').matches;
    const title=p=>P.KINDS[p.kind].name;
    const glaze=p=>P.GLAZES[p.glaze].name;
    function controls(){
      q('[data-light]').textContent=hot?'换天光':'换窑火';
      q('[data-turn]').textContent=turn?'停转':'自转';
    }
    function mood(){
      el.classList.toggle('kiln-light',hot);controls();
      if(!renderer)return;
      const colors=hot?[0xffb074,0xff6936,0x9bacd9]:[0xfff7e9,0xabe5ff,0x88a9d1];
      for(let i=0;i<3;i++)light[i].color.setHex(colors[i]);
      light[1].intensity=hot?3.35:2.15;
      for(const m of newMats)if(m.isMeshPhysicalMaterial)m.envMapIntensity=hot ? .36:.76;
    }
    function build(){
      renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
      renderer.setSize(isMobile?960:1260,isMobile?960:1260,false);
      renderer.toneMapping=T.ACESFilmicToneMapping;
      renderer.toneMappingExposure=1.08;
      renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
      vp.append(renderer.domElement);
      scene=new T.Scene();
      camera=new T.OrthographicCamera(-.94,.94,.94,-.94,.01,25);
      const pm=new T.PMREMGenerator(renderer),sky=skyEnv();
      env=pm.fromScene(sky,.015);
      scene.environment=env.texture;pm.dispose();
      sky.traverse(m=>{m.geometry?.dispose();m.material?.dispose();});
      for(const [x,y,z,intensity] of [[-3,4,4,2.12],[2,3,-3,2.15],[3,1,2,.81]]){
        const lamp=new T.DirectionalLight(0xffffff,intensity);
        lamp.position.set(x,y,z);scene.add(lamp);light.push(lamp);
      }
      const sun=light[0];sun.castShadow=true;
      Object.assign(sun.shadow.camera,{left:-1.6,right:1.6,top:1.6,bottom:-1.6,near:.1,far:10});
      sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.0004;sun.shadow.normalBias=.006;
      displayStand(scene,owned);
      pivot=new T.Group();scene.add(pivot);
    }
    function frame(t){
      if(control.signal.aborted||!renderer)return;
      raf=requestAnimationFrame(frame);
      if(t-last<32)return;
      if(turn && object && !drag)rot+=Math.min(.09,(t-last)/1000)*.2;
      last=t;
      const signature=[request,!!object,rot,pitch,zoom,hot].join('|');
      if(signature===previous)return;
      previous=signature;
      pivot.rotation.y=rot;
      camera.position.set(0,.585+4*Math.sin(pitch),4*Math.cos(pitch));camera.lookAt(0,.585,0);
      camera.zoom=zoom;camera.updateProjectionMatrix();
      renderer.render(scene,camera);
    }
    function clearObject(){
      if(object)pivot.remove(object);
      for(const mat of newMats)mat.dispose();
      newMats.clear();object=null;
    }
    function resetView(){
      rot=pieces[index].kind==='cishi'?-Math.PI*.5:0;
      pitch=.115;zoom=1;
    }
    function fallback(p){
      const img=document.createElement('img');
      img.className='ga-flat';img.alt=title(p);
      img.src=P.img(p).replace('/porcelain/','/unit/');
      vp.append(img);q('.ga-controls').hidden=true;
      q('.ga-help').textContent='正在展示器物正面图';
    }
    async function present(p){
      const n=++request;clearObject();resetView();previous='';
      vp.querySelector('.ga-flat')?.remove();
      if(!renderer){fallback(p);return;}
      const g=await loadGLB('pc_'+p.kind);
      if(n!==request||control.signal.aborted)return;
      if(!g){fallback(p);return;}
      const copy=g.scene.clone(true);
      copy.traverse(m=>{
        if(!m.isMesh)return;
        m.castShadow=true;m.receiveShadow=true;
        const mat=m.material;
        if(!m.userData.decor && /stand|wood/i.test(m.name+' '+mat.name)){
          if(p.kind!=='qinghuapan')m.visible=false;
          return;
        }
        if(/kaiguang/i.test(m.name+' '+mat.name)){
          const cb=p.glaze==='qinghua'&&getQinghuaKaiguangMap?.();
          if(cb){
            const km=mat.clone();km.map=cb;m.material=km;newMats.add(km);
          }
          return;
        }
        m.material=wareFinish(m,p.glaze,p.grade,glazeMat);
        newMats.add(m.material);
      });
      // 展示时只给大盘保留木架。高度取可见网格，避免木架隐藏后器物悬空。
      copy.updateMatrixWorld(true);
      const box=new T.Box3();
      copy.traverseVisible(m=>{
        if(!m.isMesh)return;
        m.geometry.computeBoundingBox();
        box.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld));
      });
      const size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
      const scale=Math.min(1.29/size.y,1.23/Math.max(size.x,size.z));
      object=new T.Group();object.add(copy);
      copy.position.sub(new T.Vector3(center.x,box.min.y,center.z));
      object.scale.setScalar(scale);
      pivot.add(object);q('.ga-controls').hidden=false;previous='';
      mood();
    }
    function show(){
      const p=pieces[index],G=P.GLAZES[p.glaze],K=P.KINDS[p.kind],fave=d.showpiece===p.id;
      // 大盘和瓷狮先展示正面，手动选过自转状态后尊重玩家选择。
      turn=manualTurn ?? (!B.UI.reduced && p.kind!=='qinghuapan' && p.kind!=='cishi');
      controls();
      const origin=record(p), yb=P.yaobianTrait?.(p);
      q('.ga-info').innerHTML=`<div class="ga-pre">不 熄 窑　 /　窑 场 藏 器</div>
        <div class="ga-name"><h2>${title(p)}</h2><i>${P.GRADES[p.grade].name}</i></div>
        <div class="ga-glaze"><span style="background:${G.color}"></span>${glaze(p)}釉　·　${P.ROLES[K.role].name}　·　${['','本烧','彩烧','第三烧'][p.level]}</div>
        <p class="ga-origin">${origin}${yb?`　·　天工窑变「${yb.name}」`:''}</p>
        <blockquote>${yb ? `【窑变奇能 · ${yb.name}】${yb.desc}` : (hints[p.kind]||'转动器物，看看高光在釉面上的变化。')}</blockquote>
        <p class="ga-help">左右拖动看器身，上下拖动看器口。滚轮可放大。</p>
        <div class="ga-actions"><button class="btn" data-pin>${fave?'撤下镇窑器':'设为镇窑器'}</button>
        <button class="btn ghost" data-stock>回瓷器库</button></div>`;
      q('.ga-pager b').textContent=String(index+1).padStart(2,'0')+'  /  '+String(pieces.length).padStart(2,'0');
      q('[data-stock]').onclick=e=>go('collection',{uid:p.id},pt(e));
      q('[data-pin]').onclick=()=>{
        B.Save.mut(state=>{
          if(state.showpiece===p.id)delete state.showpiece;
          else state.showpiece=p.id;
        });
        const pinned=d.showpiece===p.id;
        sfx(pinned?'gold':'tok');
        q('[data-pin]').textContent=pinned?'撤下镇窑器':'设为镇窑器';
        toast(pinned?'这件'+P.displayName(p)+'已摆在窑场':'窑场已换回原来的陈设');
      };
      present(p);
    }
    function step(n){
      index=(index+n+pieces.length)%pieces.length; sfx('flip');show();
    }
    function resize(delta){zoom=Math.max(.76,Math.min(2.2,zoom+delta));}
    function setTurn(value){turn=manualTurn=value;controls();}
    vp.onpointerdown=e=>{
      if(!renderer||drag)return;
      vp.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,id:e.pointerId};
      setTurn(false);
    };
    vp.onpointermove=e=>{
      if(!drag||drag.id!==e.pointerId)return;
      rot+=(e.clientX-drag.x)*.011/B.UI.scale;
      pitch=Math.max(-.16,Math.min(1.17,pitch+(e.clientY-drag.y)*.006/B.UI.scale));
      drag.x=e.clientX;drag.y=e.clientY;
    };
    vp.onlostpointercapture=()=>{drag=null;};
    vp.onwheel=e=>{e.preventDefault();resize(-Math.sign(e.deltaY)*.1);};
    q('[data-turn]').onclick=()=>setTurn(!turn);
    q('[data-minus]').onclick=()=>resize(-.14);
    q('[data-plus]').onclick=()=>resize(.14);
    q('[data-reset-view]').onclick=()=>{setTurn(false);resetView();};
    q('[data-light]').onclick=()=>{hot=!hot;mood();sfx('tok');};
    q('[data-prev]').onclick=()=>step(-1);
    q('[data-next]').onclick=()=>step(1);
    window.addEventListener('keydown',e=>{
      if(e.key==='ArrowRight')step(1);
      if(e.key==='ArrowLeft')step(-1);
      if(e.key==='Escape')go(from,from==='collection'?{uid:pieces[index].id}:{});
    },{signal:control.signal});
    leave=()=>{
      control.abort();cancelAnimationFrame(raf);
      clearObject();
      for(const x of owned)x.dispose();
      light[0]?.shadow.dispose();
      env?.dispose();renderer?.dispose();
    };
    try{build();}catch{renderer?.dispose();renderer=null;}
    show();
    if(renderer)raf=requestAnimationFrame(frame);
  }
  B.UI.register('gallery',{enter,leave(){leave();leave=()=>{};}});
  B.UI.galleryAvailable=true;
}
