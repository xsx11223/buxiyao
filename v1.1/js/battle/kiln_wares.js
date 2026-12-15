// 瓷胎与釉下纹样。器型曲线以米记，器身、内腔、圈足、耳、盖分开成形。
import * as T from 'three';
import {V,pi,tau,group,pipe,contour} from './ceramic_sculpt.js';
const textures=new Map(),wareCache=new Map();
const inks={
  qinghua:['#fbf7e8','#d7e5eb','#122d68','#255a9f','#6698c9','#f6faff'],
  tonghong:['#b42524','#5d0e20','#5a1523','#f1b865','#f17938','#ffe1a2'],
  tonglv:['#138779','#044039','#093c3c','#84df97','#46b778','#f8d48a'],
  yingqing:['#d3efe7','#80c0bd','#306e7b','#77b4ae','#95d8ca','#fffdeb']
};
function enamel(glaze,profile){
  const key=glaze+'-'+profile;if(textures.has(key))return textures.get(key);
  const canvas=document.createElement('canvas'),w=canvas.width=1536,h=canvas.height=768;
  const c=canvas.getContext('2d'),[bg,shade,deep,ink,wash,light]=inks[glaze]||inks.qinghua;
  const isBlue=glaze==='qinghua',lotus=profile==='lotus',plate=profile==='plate';
  const lin=(a,b,u,v,colors)=>{const g=c.createLinearGradient(a,b,u,v);colors.forEach((t,i)=>g.addColorStop(i/(colors.length-1),t));return g;};
  let seed=73113;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  c.fillStyle=lin(0,0,0,h,[shade,bg,bg,bg,shade]);c.fillRect(0,0,w,h);c.lineJoin=c.lineCap='round';
  function path(d,col,border=null,line=2){
    const p=new Path2D(d);
    if(col){c.fillStyle=col;c.fill(p);}if(border){c.strokeStyle=border;c.lineWidth=line;c.stroke(p);}
  }
  function circle(x,y,r,col){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill();}
  function at(x,y,a,s,s2,draw){c.save();c.translate(x,y);c.rotate(a);c.scale(s,s2);draw();c.restore();}
  function leaf(x,y,a,l=1,wide=1){
    at(x,y,a,l*wide,l,()=>{
      path('M0 0 Q-39 -27 -26 -63 Q-12 -88 1 -119 Q6 -100 22 -80 C47 -48 18 -16 0 0',lin(0,-106,0,0,[wash,ink,deep]),deep,2.4);
      path('M0 -6 Q10 -57 0 -99 M3 -35 Q-16 -54 -20 -66 M3 -53 Q16 -65 18 -78',null,isBlue?'#d9eefc':light,2);
    });
  }
  function flower(x,y,r,petals=8){
    at(x,y,0,r/100,r/100,()=>{
      for(let i=0;i<petals;i++){
        at(0,0,tau*(i+.5)/petals,.86,.82,()=>path('M0 -10 Q-51 -52 0 -123 Q51 -52 0 -10',wash,deep,2.3));
      }
      for(let i=0;i<petals;i++)at(0,0,tau*i/petals,1,1,()=>{
        path('M0 -11 C-16 -15 -41 -67 0 -103 C41 -67 16 -15 0 -11',lin(0,-95,0,-11,[light,wash,ink,deep]),isBlue?deep:ink,2.9);
        path('M0 -26 Q-16 -54 0 -84 Q16 -54 0 -26',null,light,2);
        circle(0,-62,3,deep);
      });
      circle(0,0,26,deep);circle(0,0,22,light);circle(0,0,17,ink);circle(0,0,9,deep);
      for(let j=0;j<11;j++)circle(35*Math.cos(tau*j/11),35*Math.sin(tau*j/11),2.6,light);
    });
  }
  function emblem(){
    if(glaze==='tonghong'){
      // 铜红描金。焰尾向外卷成如意，保留大块的红釉。
      for(const s of [-1,1])at(0,0,0,s,1,()=>{
        path('M-2 135 C67 144 151 34 106 -65 C90 -8 136 -4 146 -33 Q157 -75 119 -116 Q199 -60 161 -9 C142 10 115 13 112 41 Q91 132 -2 140Z',lin(0,-116,0,144,[deep,wash,ink,bg]),ink,2);
        path('M0 79 C56 42 5 -37 84 -64 C50 5 143 11 61 82 Q21 108 0 95 Q106 64 65 10 Q62 73 0 79Z',lin(0,-64,0,85,[light,ink,deep]),ink,3);
        path('M21 99 C46 108 102 69 124 50 Q102 103 66 107 Q135 109 154 63 Q140 135 52 120 L21 109',null,ink,3.2);
        path('M35 -78 Q69 -153 122 -120 C87 -118 94 -89 47 -75 Q70 -90 70 -109Z',wash,ink,2.3);
        for(let j=0;j<4;j++)circle(33+8*j,-102-11*j,4-j*.54,light);
      });
      path('M3 69 C-64 17 25 -6 -23 -148 C77 -68 4 -23 35 3 Q48 42 3 69Z',lin(0,-140,0,68,[ink,wash,light]),ink,3);
      path('M2 55 Q-17 28 15 -42 Q9 23 22 26Z',bg,light,2);
      circle(0,103,14,deep);circle(0,103,9,light);
      flower(180,6,23,5);
      return;
    }
    if(glaze==='tonglv'){
      // 孔雀翎与孔雀斑釉。羽眼外细金线、内深蓝，羽丝以三种弧度交替。
      function feather(){
        path('M0 143 C-89 91 -152 -46 0 -149 C152 -46 89 91 0 143Z',lin(0,-147,0,143,[shade,wash,deep]),light,2.6);
        for(const s of [-1,1])at(0,0,0,s,1,()=>{
          for(let j=0;j<15;j++){
            const y=132-14*j,x=17+Math.sin((j+1)*.178)*71;
            path('M0 '+y+' Q'+x+' '+(y-34)+' '+(.96*x)+' '+(y-66+12*Math.cos(j*.62)),null,j%3===0?light:ink,j%3===0?2.3:1.65);
          }
        });
        at(0,-35,0,.63,.81,()=>{
          for(const [s,col]of [[1.09,light],[1.03,shade],[.89,ink],[.77,light],[.63,'#185e77'],[.44,'#092e45']]){
            at(0,13-17*s,0,s,s,()=>path('M0 -121 C-149 -30 -49 88 0 88 C49 88 149 -30 0 -121Z',col));
          }
          circle(-9,-12,10,light);
        });
      }
      feather();at(180,3,pi,.79,.91,feather);
      return;
    }
    if(glaze==='yingqing'){
      // 低对比的刻水纹和莲瓣，亮边与阴线错开。
      for(const [color,dy] of [[deep,2.5],[light,0]])at(0,dy,0,1,1,()=>{
        c.globalAlpha=color===deep?.48:.94;
        for(let j=-2;j<=2;j++)at(0,63,j*.47,.84,1-.062*Math.abs(j),()=>{
          path('M0 0 Q-74 -78 0 -181 Q71 -77 0 0 M0 -12 Q-18 -71 0 -132 Q22 -73 0 -12',null,color,3.1);
        });
        for(let i=0;i<4;i++)at(0,i*14,0,1,1,()=>path('M-180 6 C-111 -6 -63 100 7 67 C90 26 107 60 111 18 Q129 45 96 53 Q72 52 72 34 C76 2 117 -1 180 6',null,color,2.68));
      });
      return;
    }
  }
  function band(y,t,col){c.fillStyle=col;c.fillRect(0,y-t*.5,w,t);}
  function trim(y,sy=1){
    for(const [d,k,p]of [[0,5,deep],[9,2.5,ink],[19,6,ink],[53,3,deep],[62,3,ink]])band(y+d*sy,k,p);
    for(let i=0;i<48;i++)at(i*32,y+22*sy,0,1,sy,()=>{
      path('M0 24 H27 V4 H7 V15 H17 V11 M0 24 V0',null,isBlue?ink:light,3);
    });
  }
  if(plate){
    const a=c.createRadialGradient(768,384,22,768,384,386);a.addColorStop(0,bg);a.addColorStop(.73,bg);a.addColorStop(1,shade);c.fillStyle=a;c.fillRect(0,0,w,h);
    at(768,384,0,2,1,()=>{
      for(const r of [118,126,273,282,303,346,356,371]){
        c.beginPath();c.arc(0,0,r,0,tau);c.strokeStyle=ink;c.lineWidth=r===346?8:3;c.stroke();
      }
      flower(0,0,109,10);
      for(let j=0;j<12;j++)at(0,0,j*tau/12,1,1,()=>{
        flower(0,-196,49,7);leaf(-21,-163,-.99,.69,.88);leaf(17,-229,.98,.66,.79);
        path('M-46 -186 Q-80 -245 0 -260 Q70 -255 48 -194',null,ink,3);
      });
      for(let j=0;j<36;j++)at(0,0,j*tau/36,1,1,()=>leaf(0,-305,.36,.34,1.5));
    });
  }else{
    const lo=profile==='tall'?308:profile==='low'?113:196;
    const hi=profile==='low'?646:634;
    const y=(lo+hi)/2;
    trim(24);trim(746,-1);band(lo-19,4,ink);band(lo-7,2,deep);
    band(hi+12,5,ink);band(hi+22,3,ink);
    if(glaze==='yingqing'){
      c.globalAlpha=.26;
      for(let j=0;j<160;j++){
        let x=random()*w,y=random()*h;c.beginPath();c.moveTo(x,y);
        for(let k=0;k<5;k++){x+=(random()-.42)*87;y+=(random()-.36)*105;c.lineTo(x,y);}
        c.strokeStyle=deep;c.lineWidth=.88;c.stroke();
      }c.globalAlpha=1;
    }
    const n=lotus?4:5,p=w/n;
    for(let j=-1;j<=n;j++){
      at(p*j,y,0,p/360,(hi-lo)/348,()=>{
        if(!isBlue){emblem();return;}
        path('M-180 89 C-87 88 -128 -127 -38 -142 Q11 -154 44 -131 C94 -103 119 89 180 89',null,ink,6);
        path('M-179 -104 C-115 -103 -91 104 -12 136 Q81 151 108 -53 180 -104',null,deep,3.4);
        for(const s of [-1,1])at(0,0,0,s,1,()=>{
          leaf(60,-54,1.24,.825,.91);leaf(40,86,2.07,.812,1.09);
          leaf(88,20,1.58,.651,.67);leaf(59,-106,.73,.638,.86);
          path('M107 16 C101 81 169 84 167 43 C166 20 135 16 132 35 Q128 51 142 52',null,ink,3);
        });
        flower(0,0,lotus?92:83,lotus?9:7);
        flower(180,0,33,6);
        for(let j=0;j<6;j++){circle(-20+j*9,113+6*Math.sin(j*.7),2.6,ink);}
      });
    }
    for(let i=0;i<32;i++){
      if(lo>142)at((i+.5)*48,lo-29,0,.57,(lo-135)/107,()=>leaf(0,0,0,1,1.22));
      at((i+.5)*48,hi+32,pi,.53,.197,()=>leaf(0,0,0,1,1.29));
    }
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=T.RepeatWrapping;tex.anisotropy=4;
  textures.set(key,tex);return tex;
}
const profiles={
  guaner:[.701,'lotus',[[.139,0],[.158,.03],[.153,.106],[.199,.218],[.209,.41],[.194,.505],[.125,.585],[.102,.676],[.102,.945],[.117,.984],[.12,1]]],
  zhihu:[.502,'mid',[[.129,0],[.15,.033],[.162,.119],[.237,.33],[.26,.495],[.213,.714],[.134,.822],[.108,.881],[.116,1]]],
  // x 为半径，y 为相对器高
  tianqiuping:[.79,'tall',[[.122,0],[.141,.025],[.155,.06],[.241,.167],[.286,.34],[.247,.528],[.143,.623],[.084,.66],[.075,.73],[.077,.965],[.082,.994]]],
  yuhuchun:[.724,'tall',[[.107,0],[.122,.024],[.112,.067],[.17,.158],[.208,.292],[.19,.431],[.117,.592],[.07,.71],[.06,.821],[.074,.92],[.112,.996]]],
  meiping:[.766,'lotus',[[.116,0],[.146,.024],[.137,.078],[.135,.204],[.182,.431],[.219,.62],[.216,.758],[.181,.832],[.079,.906],[.064,.934],[.077,.997]]],
  jingping:[.75,'tall',[[.094,0],[.132,.032],[.112,.082],[.157,.154],[.188,.312],[.151,.502],[.074,.61],[.046,.7],[.033,.91],[.046,.996]]],
  denglongzun:[.669,'lotus',[[.165,0],[.182,.02],[.189,.067],[.241,.16],[.248,.336],[.245,.727],[.217,.825],[.114,.898],[.09,.923],[.101,.997]]],
  hulu:[.67,'mid',[[.102,0],[.124,.027],[.216,.19],[.217,.341],[.155,.473],[.096,.548],[.088,.591],[.148,.735],[.121,.853],[.053,.937],[.047,.998]]],
  xianglu:[.331,'low',[[.107,.209],[.163,.23],[.231,.352],[.254,.61],[.215,.81],[.177,.881],[.18,.948],[.194,.998]]],
  jiangjunguan:[.367,'low',[[.128,0],[.158,.034],[.164,.168],[.201,.559],[.219,.743],[.201,.871],[.151,.947],[.158,.998]]]
};
const original=new T.MeshStandardMaterial({color:0xf8f4e7});
// 展柜的转台可放大，战场里轮廓约几十像素。分开缓存，不在镜头移动时切换。
function crafted(kind,field){
  const radial=field?(kind==='denglongzun'?48:40):96;
  const inner=field?32:80,depth=field?17:34;
  const root=group(null,'窑器·'+kind);
  const add=(mesh,part,x=0,y=0,z=0,rx=0)=>{const m=new T.Mesh(mesh,original);m.name='釉·'+part;m.userData.decor=part;m.position.set(x,y,z);m.rotation.x=rx;m.castShadow=true;root.add(m);return m;};
  const ring=(r,y,thick=.004,part='gold')=>add(new T.TorusGeometry(r,thick,field?5:7,field?36:72),part,0,y,0,pi/2);
  const bead=(part,x,y,z,r)=>add(new T.SphereGeometry(r,field?10:19,field?7:13),part,x,y,z);
  if(kind==='qinghuapan'){
    const r=.336;
    const plate=contour([[.001,0],[.124,0],[.2,.006],[.267,.037],[.324,.065],[r,.082],[r,.097],[.311,.1],[.243,.066],[.198,.048],[.104,.044],[.001,.044]],radial);
    const p=plate.attributes.position,uv=plate.attributes.uv;
    for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/(.68),.5+p.getZ(i)/(.68));
    const tip=1.32,rim=.097;
    add(plate,'plate',0,.348,0,tip);
    add(new T.TorusGeometry(r-.003,.0038,field?5:8,radial),'gold',0,.348+rim*Math.cos(tip),rim*Math.sin(tip),tip-pi/2);
    for(const s of [-1,1]){
      add(pipe([[s*.199,.021,.094],[s*.117,.031,.073],[s*.101,.16,-.025],[s*.165,.305,-.087]],.023),'wood');
      bead('gold',s*.173,.117,.107,.014);
    }
    add(pipe([[-.206,.018,.023],[0,.016,.034],[.206,.018,.023]],.016),'wood');
    return root;
  }
  const [h,type,keys]=profiles[kind],last=keys.at(-1)[0],bottom=h*keys[0][1];
  const spline=new T.CatmullRomCurve3(keys.map(([r,y])=>new V(r,y*h,0))),outer=spline.getPoints(field?36:72).map(p=>[p.x,p.y]);
  add(contour(outer,radial,kind==='denglongzun'?(a,v)=>1+.013*Math.cos(12*a)*Math.sin(pi*v):null),type);
  add(contour([[last,h],[last-.004,h+.005],[last-.011,h+.005],...outer.slice(-depth).reverse().map(([r,y])=>[r-.013,y]),[.002,outer.at(-depth-1)[1]]],inner),'inside');
  ring(last-.003,h+.002,.004);
  const foot=keys[0][0];
  add(contour([[.001,bottom+.009],[foot-.017,bottom+.009],[foot-.015,bottom],[foot,bottom],[foot+.004,bottom+.009]],field?32:72),'inside');
  ring(foot+.003,bottom+.008,.0035);
  if(kind==='hulu')ring(.091,h*.567,.006);
  if(kind==='guaner'){
    // 双贯耳是中空直筒，口沿及下端各收一道金线。
    for(const side of [-1,1]){
      const x=.146*side,y=h*.698;
      add(contour([[.038,0],[.05,.006],[.047,.015],[.048,.166],[.052,.178],[.037,.178],[.033,.17],[.034,.008],[.038,0]],inner),'inside',x,y,0);
      for(const dy of [.006,.17])add(new T.TorusGeometry(.049,.0044,6,28),'gold',x,y+dy,0,pi/2);
    }
    ring(.112,.449,.005);ring(.193,.351,.005);
  }
  if(kind==='zhihu'){
    // 流、曲柄和拱盖分别成形，朝向始终可辨。
    add(pipe([[-.19,.194,0],[-.271,.235,0],[-.319,.38,0],[-.37,.478,0],[-.423,.499,0]],.033,24,10),'inside');
    add(new T.TorusGeometry(.035,.005,6,24),'gold',-.424,.5,0,0).rotation.y=pi/2;
    add(pipe([[.11,.445,0],[.26,.512,0],[.343,.435,0],[.326,.32,0],[.222,.19,0]],.022,26,10),'inside');
    add(contour([[.124,h],[.132,h+.01],[.123,h+.024],[.058,h+.061],[.009,h+.066]],inner),'low');
    ring(.131,h+.012,.005);bead('gold',0,h+.084,0,.029);
    ring(.151,.393,.005);
  }
  if(kind==='jingping'){
    add(contour([[.027,.61],[.08,.626],[.074,.643],[.044,.651],[.027,.669]],field?32:64),'mid');
    ring(.075,.64,.004);
    add(pipe([[.152,.282,0],[.204,.34,0],[.197,.414,0],[.223,.467,0]],.027,field?16:28,field?8:16),'inside');
    add(new T.TorusGeometry(.028,.0042,6,22),'gold',.223,.467,0,pi/2).rotation.z=-.22;
  }
  if(['xianglu','jiangjunguan'].includes(kind)){
    const inc=kind==='xianglu',height=inc?.073:.087;
    add(contour([[last-.02,h-.01],[last+.009,h+.011],[last*.94,h+.021],[last*.72,h+height*.73],[.032,h+height],[.001,h+height]],inner),'low');
    ring(last+.005,h+.013,.005);bead('gold',0,h+height+.019,0,.031);
    ring(.043,h+height,.007,'inside');
    if(inc){
      for(const s of [-1,1]){
        add(pipe([[s*.212,.166,0],[s*.289,.211,0],[s*.307,.37,0],[s*.257,.389,0],[s*.212,.276,0]],.021,36,10),'inside');
        bead('gold',s*.306,.324,0,.022);
      }
      for(let j=0;j<3;j++){
        const x=Math.sin(tau*j/3),z=Math.cos(tau*j/3);
        add(pipe([[x*.145,.114,z*.145],[x*.166,.048,z*.166],[x*.192,.017,z*.192]],.028,13,12),'inside');
        bead('gold',x*.192,.016,z*.192,.021);
      }
    }
  }
  if(kind==='denglongzun'||kind==='jiangjunguan')for(const s of [-1,1]){
    const x=kind==='denglongzun'?.239:.21,y=h*.72;
    add(new T.TorusGeometry(.055,.0083,8,32),'gold',s*x,y-.032,0).rotation.y=pi/2;
    bead('gold',s*x,y+.03,0,.031);
  }
  return root;
}
export function wareForm(kind,field=false){
  if(kind!=='qinghuapan'&&!profiles[kind])return null;
  const key=(field?'field/':'exhibit/')+kind;
  if(!wareCache.has(key))wareCache.set(key,{scene:crafted(kind,field),animations:[]});
  return wareCache.get(key);
}
export function wareFinish(m,glaze,grade,oldMat){
  const part=m.userData.decor,biscuit=glaze==='biscuit';
  if(biscuit&&part!=='wood')return new T.MeshStandardMaterial({color:0xeddbc5,roughness:.72});
  if(!part){
    // 保留原雕塑的立体鬃毛、青花纹饰与镂空，其他三釉用同一套雕花刻线作底纹。
    const mat=oldMat(glaze,m.material.map,!!m.geometry.attributes.color);
    if(glaze!=='qinghua'&&m.material.map){mat.map=m.material.map;mat.color.set({tonglv:0x36c593,tonghong:0xef593c,yingqing:0xb3ebe9}[glaze]);}
    return mat;
  }
  const [bg,shade,deep]=inks[glaze]||inks.qinghua;
  if(part==='wood'||part==='gold')return new T.MeshStandardMaterial({color:part==='gold'?0xe7ae57:0x40241e,roughness:part==='gold'?.23:.43,metalness:part==='gold'?.83:.13});
  const mat=new T.MeshPhysicalMaterial({roughness:.236,metalness:.02,clearcoat:1,clearcoatRoughness:.11,envMapIntensity:.51});
  if(part==='inside')mat.color.set(glaze==='qinghua'?0xe4eef3:bg);
  else mat.map=enamel(glaze,part);
  if(grade==='yaobian'){mat.iridescence=.47;mat.iridescenceIOR=1.41;}
  return mat;
}
