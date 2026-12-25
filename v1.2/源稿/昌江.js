// 江上窑灯。固定世界空间的远山、江雾、屋脊与窑火，前景共用一套相机和灯光。
async function riverScene(view){
const T=window.riverThree,V=(...xyz)=>new T.Vector3(...xyz),C=c=>new T.Color(c)
const {sin,cos,abs,floor,max,min,sqrt,pow,PI:pi}=Math,TAU=pi*2
let seed=2026
function rnd(a=0,b=1){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return a+(b-a)*seed/4294967296}
const choose=a=>a[floor(rnd(0,a.length))],mix=(a,b,x)=>a+(b-a)*x,cl=x=>min(1,max(x,0)),smooth=x=>cl(x)**2*(3-2*cl(x))
const scene=new T.Scene(),cam=new T.PerspectiveCamera(32,1,.04,174),renderer=new T.WebGLRenderer({canvas:view,antialias:true,alpha:false,powerPreference:'high-performance'})
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05
scene.background=C(0x316183);scene.fog=new T.FogExp2(0x93bbc0,.02185)
const obj=(p,m,x=0,y=0,z=0,w=1,h=w,d=w)=>{m.position.set(x,y,z);m.scale.set(w,h,d);p.add(m);return m}
const group=(p,...a)=>obj(p,new T.Group(),...a),fixed=group(scene),hero=group(scene)
const paint=(w,h,draw)=>{let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
const basic=(color,opt)=>new T.MeshBasicMaterial({color,toneMapped:false,...opt})
const mat=(color,opt)=>new T.MeshStandardMaterial({color,roughness:.8,...opt})
const cube=new T.BoxGeometry(),sp=new T.SphereGeometry(1,20,12),stone=new T.DodecahedronGeometry(1,0),tube=new T.CylinderGeometry(1,1,1,14),tile=new T.PlaneGeometry(),flat=tile.clone().rotateX(-pi/2)
const put=(p,g,m,...a)=>obj(p,new T.Mesh(g,m),...a)
const box=(p,m,...a)=>put(p,cube,m,...a),rod=(p,m,x,y,z,r,h)=>put(p,tube,m,x,y,z,r,h,r)
function beam(p,m,a,b,r){let d=b.clone().sub(a),o=rod(p,m,...a.lerp(b,.5).toArray(),r,d.length());o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o}
function ring(p,m,x,y,z,r,w){return put(p,new T.TorusGeometry(r,w,6,64).rotateX(pi/2),m,x,y,z)}
const tex=(colors,g,x1,y1,x2,y2)=>{let f=g.createLinearGradient(x1,y1,x2,y2);for(let [k,c] of colors)f.addColorStop(k,c);return f}
function spot(g,x,y,s,colors){let f=g.createRadialGradient(x,y,0,x,y,s);for(let [k,c]of colors)f.addColorStop(k,c);g.fillStyle=f;g.fillRect(x-s,y-s,s*2,s*2)}
const halo=paint(256,256,g=>spot(g,128,128,128,[[0,'#fff7cc'],[.078,'#ffca68aa'],[.3,'#ff9c3c56'],[.64,'#ff6f1f14'],[1,'#ff380000']]))
const dark=paint(128,128,g=>spot(g,64,64,64,[[0,'#ffffff'],[.35,'#ffffffbc'],[.64,'#ffffff51'],[1,'#ffffff00']]))
function shadow(p,x,y,z,w,d=w,k=.83){return put(p,flat,basic(0x061019,{map:dark,transparent:true,opacity:k,depthWrite:false}),x,y,z,w,1,d)}
const shimmer=(p,x,y,z,s,k=.9)=>obj(p,new T.Sprite(new T.SpriteMaterial({map:halo,opacity:k,transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending})),x,y,z,s)
const point=(p,x,y,z,k,d,c=0xff9f42)=>obj(p,new T.PointLight(c,k,d,1.45),x,y,z)
const actorReady=window.lion(T,renderer,cam,hero)
const skyMap=paint(4096,1280,(g,w,h)=>{
 g.fillStyle=tex([[0,'#173653'],[.32,'#2f6481'],[.60,'#5597ab'],[.765,'#e3cdaf'],[.85,'#ffb56d'],[1,'#ffe1ac']],g,0,0,0,h);g.fillRect(0,0,w,h)
 let x=2273,y=784
 spot(g,x,y,848,[[0,'#fff5c8ff'],[.23,'#ffe0aadc'],[.6,'#ffc49250'],[1,'#ffb46800']])
 spot(g,x,y,260,[[0,'#fffeceff'],[.34,'#fff9cfea'],[.8,'#ffc98034'],[1,'#ffb36d00']])
 g.fillStyle='#fffbdc';g.beginPath();g.arc(x,y,100,0,TAU);g.fill()
 for(let i=0;i<112;i++){
  let X=rnd(0,w),Y=rnd(265,1060),s=rnd(23,250),H=rnd(1,15)
  g.fillStyle=i%5?'#ffefd533':'#fecca539'
  g.beginPath();g.moveTo(X-s,Y);for(let j=0;j<15;j++){
    let f=j/15;g.lineTo(X+s*(2*f-1),Y-H*sin(f*pi)*rnd(.54,1.25))
  }g.lineTo(X+s,Y);g.quadraticCurveTo(X+.34*s,Y+.32*H,X-s,Y);g.fill()
 }
 for(let i=0;i<1400;i++){g.fillStyle='#f9fbde80';g.fillRect(rnd(0,w),rnd(0,740),rnd(.42,2),1)}
 for(let i=0;i<170000;i++){g.fillStyle=i%2?'#ffd9c50c':'#082c3e10';g.fillRect(rnd(0,w),rnd(0,h),rnd(1,4),1)}
})
put(fixed,tile,basic(0xffffff,{map:skyMap,fog:false}),0,18.3,-65,163.84,51.2,1)
// 有独立纵深的山峦和雾带。轮廓用分形线，山脚溶入暖雾。
for(let j=0;j<5;j++){
 const w=2048,h=448,z=-57+8*j,span=(7-z)*1.82
 let map=paint(w,h,(g,w,h)=>{
  const col=['#68a1ac','#6b99a9','#49788f','#305d78','#133b57'][j]
  g.fillStyle=tex([[0,col],[.47,col],[.81,j<3?'#e8cfac':'#9cbab4'],[1,'#fee0bd']],g,0,0,0,h)
  let s=0,y=0;g.beginPath();g.moveTo(0,h)
  for(let x=0;x<=w;x++){
   s=s*.978+rnd(-3.1,3.1)
   y=122+j*38+sin(x*.010+1.3*j)*44+cos(x*.024+3.1*j)*22+cos(.057*x+j)*9+s+87*Math.exp(-(((x-1210)/146)**2))
   g.lineTo(x,y)
   if(j>1&&rnd()>.54){const t=rnd(2,6)*j;g.lineTo(x+1,y-t);g.lineTo(x+3,y+1)}
  }g.lineTo(w,h);g.fill()
  g.globalCompositeOperation='source-atop'
  for(let i=0;i<530;i++){g.fillStyle=i%3?'#d9edda0e':'#23486811';let x=rnd(0,w),y=rnd(120,h);g.beginPath();g.moveTo(x,y);g.lineTo(x+rnd(-60,25),y+80);g.lineTo(x+rnd(8,36),y+8);g.fill()}
  for(let i=0;i<90;i++){let x=rnd(0,w),y=rnd(242,420);g.save();g.translate(x,y);g.scale(1,.034);spot(g,0,0,rnd(20,245),[[0,'#fff4d62e'],[1,'#fff3d000']]);g.restore()}
 })
 put(fixed,tile,basic(0xffffff,{map,transparent:true,fog:false,alphaTest:.13}),0,span*.040,z,span,span*.193,1).renderOrder=-9+j
}
// 水面在真实世界坐标里反射日光、屋檐和一列灯影。
const water=new T.ShaderMaterial({uniforms:{clock:{value:0}},vertexShader:`varying vec3 p;void main(){vec4 a=modelMatrix*vec4(position,1.);p=a.xyz;gl_Position=projectionMatrix*viewMatrix*a;}`,fragmentShader:`
 varying vec3 p;uniform float clock;
 float hash(vec2 p){return fract(sin(dot(p,vec2(53.01,135.14)))*812.22);}
 float n(vec2 p){vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){
 vec2 v=p.xz;float t=clock*.33;
 float l=n(v*vec2(.82,5.)-t*.45);
 float b=n(v*vec2(2.,16.)+l*2.8+vec2(t,0.));
 float a=(p.x+1.1*(b-.5)+.68*(l-.5))/(6.-v.y);
 float sun=exp(-abs(a-.116)*14.);
 float z=smoothstep(2.,25.,-v.y);
 vec3 c=mix(vec3(.035,.135,.163),vec3(.27,.50,.54),z)+vec3(.056,.1,.1)*(b+l-1.);
 c+=vec3(.85,.42,.16)*pow(.5+.5*sin(a*147.+3.*cos(a*62.)),12.)*smoothstep(.3,.95,b)*z;
 c+=vec3(1.,.74,.45)*sun*(.26+smoothstep(.2,.94,b));
 c+=vec3(.31,.44,.46)*smoothstep(.76,.94,b);
 float hull=abs((p.x+.56*(b-.5))/(6.-v.y)-.204);
 c=mix(c,vec3(.021,.056,.081),.83*(1.-smoothstep(.06,.123,hull))*smoothstep(-10.,-9.5,v.y)*(1.-smoothstep(-9.,-5.,v.y)));
 float gap=abs((p.x+.7*(l-.47))/(6.-v.y)-.188);
 c+=vec3(1.,.49,.093)*(1.-smoothstep(.02,.058,gap))*smoothstep(.33,.86,b)*smoothstep(-10.,-9.,v.y);
 c+=vec3(.23,.23,.19)*smoothstep(.72,.91,n(v*vec2(3.,37.)+vec2(t*.36,t*.06)+l*1.6))*(.23+sun);
 // 将水面像素反投影到桥面，倒影沿水纹断开。
 float dst=max(.1,cameraPosition.z-p.z);
 float pr=(cameraPosition.z+13.96)/dst;
 float bx=(cameraPosition.x+(p.x-cameraPosition.x)*pr+2.893+.285*(l-.5)+.17*(b-.5))/.791;
 float by=((cameraPosition.y+.41)*(pr-1.)+.072+.38*(b-.5))/.791;
 float x=abs(bx);
 float archbase=x<2.14?1.409*sqrt(max(0.,1.-pow(x/2.02,2.))):.688*sqrt(max(0.,1.-pow(abs(x-3.594)/1.294,2.)));
 if(x<5.4&&by>.02&&by<2.36-.0446*x*x){
  float solid=smoothstep(archbase-.06,archbase+.12,by);
  c=mix(c,vec3(.042,.109,.137),(.42+.49*b)*solid);
 }
 float lampWake=exp(-min(abs(x-1.39),abs(x-4.15))*6.1);
 c+=vec3(.88,.426,.115)*lampWake*smoothstep(.35,.93,b)*smoothstep(.025,.36,by)*(1.-smoothstep(2.1,3.45,by));
 gl_FragColor=vec4(c,1.);}`})
put(fixed,flat,water,0,-.41,-18,95,1,39)
const slate=mat(0x213445),copper=mat(0xefa744,{metalness:.44,roughness:.41}),wood=mat(0x643822),black=mat(0x241e21)
const far=basic(0x153448),eaves=basic(0x102c40),farwood=basic(0x543e37),mid=basic(0x335468),lit=basic(0xffcf70),lit2=basic(0xff9940),nearLit=basic(0xffdf92)
const houses=[0x3c5963,0x416273,0x29505f,0x547582,0x304554].map(c=>basic(c))
function roof(a,y,r,h,deep,m=eaves){
 const g=new T.PlaneGeometry(2,2,16,10),p=g.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getY(i),f=max(abs(x)*.7,abs(z)),v=(1-f)**1.7
  p.setXYZ(i,x*r,h*(v+.334*x*x*z*z),z*deep)
 }g.computeVertexNormals();m.side=T.DoubleSide;put(a,g,m,0,y,0)
 box(a,m,0,y+h*.32,0,1.37*r,.045*r,.057*r)
 for(let s of [-1,1]){
  let last
  for(let i=0;i<=10;i++){
   let x=i/5-1,q=V(x*r,y+.334*x*x*h,deep*s)
   if(last)beam(a,m,last,q,r*.043)
   last=q
  }
 }
}
function build(x,z,r,y,levels,sp=0){
 let p=group(fixed,x,-.68,z,r);p.rotation.y=rnd(-.36,.35)
 for(let k=0;k<levels;k++){
  const f=1-k*.09,h=y*(k+1),w=f*(sp?1:1.3),d=.87*f
  box(p,choose(houses),0,h-y*.48,0,w*1.66,y,d*1.6)
  box(p,far,0,h-y*.77,0,w*1.81,.075,d*1.74)
  let r=sp?6:4
  for(let j=0;j<r;j++){
   let a=(2*j/(r-1)-1)*.64*w
   box(p,farwood,a,h-y*.39,d*.838,w*.25,y*.49,.082)
   if(rnd()<.5||sp){
    box(p,choose([lit,lit2,lit]),a,h-y*.39,d*.892,w*.195,y*.37,.043)
    box(p,farwood,a,h-y*.39,d*.93,w*.016,y*.42,.012)
   }
  }
  roof(p,h-.06,w*1.24,.68*f,1.35*d)
  if(sp){
   box(p,far,0,h-.84,0,w*2.24,.061,2.15*d)
   for(let i=-3;i<=3;i++)box(p,far,i*w*.32,h-.72,d*1.06,.041,.26,.04)
   box(p,far,0,h-.58,d*1.06,w*2.04,.046,.035)
  }
 }
 if(sp){rod(p,far,0,levels*y+.83,0,.046,1.38);for(let i=0;i<4;i++)rod(p,far,0,levels*y+.5+i*.146,0,.166-i*.026,.08)}
}
for(let k=0;k<2;k++)for(let x=-27;x<29;){
 let scale=rnd(.56,1.25)
 const z=-22.7+k*4.24+rnd(-1,.83)
 if(x<.33||x>8.5||k===0)build(x,z,scale,rnd(.89,1.49),rnd()<.43?2:1)
 if(rnd()>.71&&abs(x-5)>4){
  const h=rnd(2.4,4.32)
  put(fixed,new T.CylinderGeometry(.137,.306,h,9),mid,x+.24,h/2-.18,z-.86)
  rod(fixed,far,x+.24,h-.18,z-.86,.169,.123)
 }
 x+=scale*2.24
}
build(9.41,-19.8,1.1,1.114,5,1)
box(fixed,far,0,-.52,-21,71,.68,3.5)
for(let x=-22;x<22;x+=rnd(.82,2.45)){
 let z=-17+rnd(-1,.5)
 if(abs(x-4.3)<4)continue
 put(fixed,stone,far,x,-.29,z,rnd(.48,1.9),rnd(.31,.7),rnd(.72,1.64))
}
const red=basic(0xd04a20),paper=basic(0xffbd52),auburn=basic(0x5e261c)
function lamp(p,x,y,z,k){
 let a=group(p,x,y,z,k)
 const map=paint(128,128,(g,w,h)=>{
  g.fillStyle=tex([[0,'#ac2810'],[.21,'#ff6828'],[.5,'#ffd66d'],[.79,'#ff6320'],[1,'#9f2108']],g,0,0,0,h);g.fillRect(0,0,w,h)
  for(let i=0;i<22;i++){g.fillStyle='#86180451';g.fillRect(i*6,0,.88,h)}
  for(let y=0;y<128;y+=6){g.fillStyle='#be331039';g.fillRect(0,y,128,.91)}
 })
 put(a,sp,basic(0xffffff,{map}),0,0,0,.229,.302,.229)
 for(let j of [-1,1]){rod(a,auburn,0,.286*j,0,.119,.052);rod(a,copper,0,.257*j,0,.121,.016)}
 rod(a,copper,0,-.38,0,.019,.19);rod(a,red,0,-.526,0,.03,.201);rod(a,copper,0,-.441,0,.047,.037)
 shimmer(a,0,0,.21,2.15,.97);return a
}
const boat=group(scene,3.185,-.39,-10.61)
boat.rotation.y=-.49
const lacquer=basic(0x47212a),bronzewood=basic(0xb46734),wheat=basic(0xecad56),jadeRoof=basic(0x173542)
function cord(parent,points,m,r,n=20){
 put(parent,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),n,r,6,false),m)
}
function panel(parent,x,y,m,f){
 const geo=new T.PlaneGeometry(1,1,x,y),p=geo.attributes.position
 for(let i=0;i<p.count;i++)p.setXYZ(i,...f(p.getX(i)*2,p.getY(i)*2))
 geo.computeVertexNormals();m.side=T.DoubleSide;return put(parent,geo,m)
}
function plank(u,k,s=1){return[1.57*u,.229+.291*u**4+k,s*(.47-.376*u**2)]}
function rail(p,f,m,r,n=19){cord(p,Array.from({length:n},(_,i)=>f(i*2/(n-1)-1)),m,r,n*2)}
for(const sign of [-1,1]){
 panel(boat,36,3,far,(u,v)=>{let [x,y,z]=plank(u,.214*(v-1),sign);return [x,y,z*(.81+.18*v)]})
 for(const [h,m,r] of [[-.082,bronzewood,.015],[-.169,lacquer,.014],[0,farwood,.039],[.04,wheat,.008],[.122,farwood,.018]])rail(boat,t=>plank(t,h,sign),m,r)
 for(let j=-8;j<=8;j++){
  let s=j/8;beam(boat,farwood,V(...plank(s,0,sign)),V(...plank(s,.13,sign)),.014)
 }
}
panel(boat,32,4,farwood,(u,v)=>plank(u,.005,v))
const cabin=group(boat,-.255,0,0)
box(cabin,far,0,.536,0,1.37,.578,.836)
for(let j=-5;j<=5;j++){
 let x=j*.12
 box(cabin,j%3===0?lit2:nearLit,x,.576,.429,.107,.338,.02)
 box(cabin,farwood,x+.057,.565,.456,.019,.432,.028)
}
for(let y of [.393,.465,.691,.75])box(cabin,farwood,0,y,.46,1.365,.02,.019)
for(let s of [-1,1]){
 for(let a of [-1,1])rod(cabin,bronzewood,s*.716,.536,a*.469,.027,.665)
 lamp(cabin,.739*s,.67,.52,.34)
}
panel(cabin,2,22,jadeRoof,(x,v)=>[x*.862,.738+.344*cos(v*1.51),v*.575])
for(let j=-4;j<=4;j++)rail(cabin,v=>[j*.215,.738+.351*cos(v*1.51),v*.582],j%4===0?bronzewood:farwood,.015)
box(cabin,farwood,0,.749,.57,1.806,.053,.044);box(cabin,wheat,0,.777,.59,1.81,.011,.012)
for(let s of [-1,1]){beam(boat,farwood,V(-1.36,.58,.03*s),V(-1.93,-.069,.63*s),.023);beam(boat,far,V(-1.76,.15,.45*s),V(-1.99,-.113,.7*s),.045)}
rod(boat,far,1.03,.883,0,.031,1.268)
beam(boat,far,V(.856,1.42,0),V(1.55,1.535,0),.023)
cord(boat,[[1.03,1.448,0],[.596,1.155,0],[.29,1.023,0]],farwood,.008)
cord(boat,[[1.03,1.416,0],[1.195,.905,.042],[1.5,.44,.05]],farwood,.008)
rod(boat,farwood,1.462,1.368,0,.009,.29)
const torch=lamp(boat,1.462,1.081,0,.59)
const dusk=put(boat,sp,auburn,1.462,1.081,0,.119,.15,.119)
shimmer(boat,-.32,.55,.508,2.1,.42)

// 青石与引火纹。按石缝分层画胎釉、矿点和磨过的金线。
const groundMap=paint(2048,2048,(g,w,h)=>{
 g.fillStyle='#162a33';g.fillRect(0,0,w,h)
 for(let i=0;i<21;i++)for(let j=-1;j<14;j++){
  let x=(j+.5*(i%2))*164,y=i*102
  let f=rnd(-8,9);g.fillStyle='rgb('+(56+f)+','+(77+f)+','+(84+f)+')';g.beginPath();g.roundRect(x,y,162,100,[rnd(1,9),rnd(1,6),rnd(1,13),rnd(1,4)]);g.fill()
  g.fillStyle='#9cb9b831';g.fillRect(x+5,y+1,151,1.6)
 }
 for(let i=0;i<20000;i++){g.fillStyle=i%2?'#aec1b410':'#071d2f15';g.fillRect(rnd(0,w),rnd(0,h),rnd(1,54),rnd(.5,7))}
 for(let i=0;i<240000;i++){g.fillStyle=i%2?'#ffc99016':'#030e2136';g.fillRect(rnd(0,w),rnd(0,h),rnd(.5,3.2),rnd(.8,3))}
})
const glint=mat(0xe4ab57,{metalness:.43,roughness:.3})
let ground=mat(0xbfcac6,{map:groundMap,roughness:.49,bumpMap:groundMap,bumpScale:.041})
put(fixed,flat,ground,0,-.064,3.67,14,1,14)
const plinth=group(fixed)
put(plinth,new T.CylinderGeometry(2.07,2.139,.065,96),mat(0x4b5e60,{roughness:.55}),0,-.032,0)
const seal=paint(1536,1536,(g,w,h)=>{
 g.fillStyle='#466567';g.fillRect(0,0,w,h)
 for(let i=0;i<13600;i++){g.fillStyle=i%2?'#b7bbad10':'#16364422';g.fillRect(rnd(0,w),rnd(0,h),rnd(1,34),rnd(.3,5))}
 g.translate(768,768)
 function loop(r,l,c){g.beginPath();g.arc(0,0,r,0,TAU);g.lineWidth=l;g.strokeStyle=c;g.stroke()}
 for(let i=0;i<16;i++){g.rotate(pi/8);g.fillStyle='#21373c66';g.fillRect(-1.4,377,2.8,420)}
 for(let i=0;i<240;i++){g.rotate(pi/120);g.fillStyle='#f4c674a1';g.fillRect(-1.1,696,2.2,i%5?6:13)}
 for(let r of [262,274,375,513,524,645,681,692,729,737,751])loop(r,r===729?6:2,'#dfb674be')
 for(let i=0;i<32;i++){
  g.rotate(pi/16);g.strokeStyle='#d4ac64a8';g.lineWidth=2.25
  g.stroke(new Path2D('M0 641Q-77 585 0 540Q77 585 0 641ZM0 618Q-39 594 0 558Q39 594 0 618ZM0 564V602M-52 615Q-76 592 -49 572Q-32 592 -52 615'))
 }
 for(let i=0;i<12;i++){g.rotate(pi/6);g.strokeStyle='#74989382';g.lineWidth=2;g.stroke(new Path2D('M0 482Q-200 310 0 50Q200 310 0 482ZM0 431Q-132 290 0 143Q132 290 0 431'))}
})
put(plinth,new T.CircleGeometry(2.061,96).rotateX(-pi/2),mat(0xffffff,{map:seal,bumpMap:seal,bumpScale:.025,roughness:.5}),0,.002,0)
ring(plinth,glint,0,.001,0,2.049,.011)
const shade=group(scene)
shadow(shade,0,.012,0,1.7,.68,.9);shadow(shade,-.38,.009,.48,1.16,2.75,.57).rotation.y=-.57
for(let s of [-1,1])shadow(shade,.23*s,.014,-.062*s,.384,.56,.93)
// 石栏与暖灯
for(let k=-5;k<=5;k++){
 if(k===0||k===1||k===2||k===-1)continue
 let x=k*1.41
 box(fixed,slate,x,.26,-3.18,.2,.65,.221);box(fixed,wood,x,.59,-3.18,.268,.058,.265)
 box(fixed,copper,x,.489,-3.18,.211,.018,.23)
 put(fixed,stone,slate,x,.706,-3.18,.116,.134,.116)
 if(k!==-2&&k!==5)for(let y of [.085,.37])box(fixed,wood,x+.704,y,-3.18,1.307,.097,.092)
}
const stalks=[]
function lantern(x,z,y,k){
 const a=group(fixed,x,-.06,z)
 rod(a,wood,0,y*.5,0,.063,y+.24)
 for(let h of [.054,.12,y-.32,y-.24,y+.07])rod(a,copper,0,h,0,.074,.032)
 beam(a,wood,V(-.18,y,0),V(.723,y+.061,0),.045)
 beam(a,wood,V(0,y-.363,0),V(.393,y,0),.029)
 rod(a,black,.583,y-.107,0,.009,.332)
 const l=lamp(scene,x+.583,y-.55,z,k);stalks.push(l)
}
lantern(-5.38,-1.78,2.994,.816);lantern(3.64,-2.58,2.37,.828)
const celadon=mat(0xcee5db,{roughness:.21}),blue=mat(0x12488b,{roughness:.34})
const pattern=paint(1024,512,(g,w,h)=>{
 g.fillStyle='#e8eeeb';g.fillRect(0,0,w,h)
 g.fillStyle='#123e76';g.strokeStyle='#22528e';g.lineWidth=4
 for(let y of [18,27,56,68,137,150,413,421,465,485])g.fillRect(0,y,w,6)
 for(let i=0;i<8;i++){
  g.save();g.translate(i*128+64,281)
  g.stroke(new Path2D('M-113 78Q-9 -114 96 27T295 -20M-6 73Q0 92 40 60T115 70'))
  g.beginPath();g.arc(0,0,15,0,TAU);g.fill()
  for(let j=0;j<8;j++){g.rotate(pi/4);g.fill(new Path2D('M0 19Q-30 51 0 65Q30 51 0 19M0 27Q-11 50 0 55Q11 50 0 27'),'evenodd')}
  g.restore()
 }
})
const decorated=mat(0xffffff,{map:pattern,roughness:.21})
function urn(x,y,z,k){
 let p=group(fixed,x,y,z,k)
 let a=[[.001,.021],[.21,.021],[.22,.06],[.194,.089],[.226,.31],[.297,.539],[.344,.663],[.333,.739],[.289,.779],[.147,.825],[.106,.865],[.118,.94],[.14,.961],[.132,.98],[.105,.98],[.087,.886],[.064,.821]]
 put(p,new T.LatheGeometry(a.map(t=>new T.Vector2(...t)),44),decorated)
 ring(p,blue,0,.976,0,.121,.009);shadow(p,0,.012,0,1.17,.71)
}
urn(-4.48,-.075,-1.91,.656);urn(3.32,-.053,-1.06,1.24)
const dish=group(scene,-3.212,0,-.536)
// 一盏分片成形的青花灯。胎、内外釉、描金、折枝花、灯油和水光分开建模。
const enamel=mat(0xf7f6e8,{roughness:.26,metalness:.03}),inkBlue=mat(0x144b77,{roughness:.29}),brass=mat(0xde9750,{roughness:.33,metalness:.48}),teal=mat(0x17464b,{roughness:.41,metalness:.28})
const bowl=group(dish)
const turn=(p,points,m,n=96)=>put(p,new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),n),m)
turn(bowl,[[0,-.398],[.206,-.398],[.225,-.39],[.24,-.377],[.223,-.356],[.186,-.343],[.182,-.308],[.13,-.271],[.085,-.253],[.062,-.156],[.065,.015],[.099,.082],[.104,.091],[.081,.122],[.082,.219],[.192,.27],[.199,.288],[.206,.299],[.228,.303],[.231,.316],[.22,.335],[.17,.354],[0,.355]],teal)
for(let [y,r,w] of [[-.38,.23,.01],[-.311,.184,.009],[-.26,.113,.012],[-.02,.064,.004],[.042,.084,.007],[.094,.10,.008],[.134,.083,.003],[.207,.084,.005],[.272,.197,.006],[.293,.2,.004],[.313,.23,.009],[.339,.213,.005]])ring(bowl,brass,0,y,0,r,w)
for(let i=0;i<22;i++){
 const p=group(bowl);p.rotation.y=i*TAU/22
 put(p,sp,i%2?brass:teal,0,.251,.16,.017,.068,.012).rotation.x=1.05
 put(p,sp,brass,0,.313,.231,.005,.005,.005)
}
const floral=paint(2048,448,(g,w,h)=>{
 g.fillStyle=tex([[0,'#cedcd7'],[.1,'#fffdee'],[.72,'#e2e9df'],[1,'#81a7ac']],g,0,0,0,h);g.fillRect(0,0,w,h)
 const b='#164278';g.fillStyle=b;g.strokeStyle=b
 for(let y of [6,21,25,68,75,360,366,418,425])g.fillRect(0,y,w,y===21||y===360?6:3)
 for(let i=0;i<64;i++){
  let x=i*32;g.fillStyle=b;g.lineWidth=3;g.save();g.translate(x,29);g.stroke(new Path2D('M0 0V32H26V8H8V24H18V16H14'))
  g.translate(0,344);g.fill(new Path2D('M0 0Q-3 17 16 41Q35 17 32 0Q16 5 0 0M6 6Q7 14 16 29Q25 14 26 6Z'),'evenodd');g.restore()
 }
 for(let i=0;i<8;i++){
  g.save();g.translate(128+i*256,221)
  g.strokeStyle='#1c4f7f';g.lineWidth=5
  for(let k of [-1,1]){g.save();g.scale(k,1)
   g.stroke(new Path2D('M68 35 C 166 54 107 142 75 106 C53 82 93 77 87 94 M128 0 Q65 -50 95 -81 T119 -123'))
   g.fill(new Path2D('M101 41Q160 22 119 -19Q128 9 101 41M-13 95Q38 140 66 115Q36 116 -13 95M95 -33Q55 -102 107 -119Q87 -91 95 -33'));g.restore()}
  for(let k=0;k<10;k++){
   g.rotate(pi/5);g.fillStyle=tex([[0,'#133372'],[.5,'#366aa1'],[1,'#0c3667']],g,0,20,0,88)
   g.fill(new Path2D('M0 19Q-42 55 0 96Q42 55 0 19M0 30Q-23 64 0 80Q23 64 0 30'),'evenodd')
   g.fill(new Path2D('M0 36Q-9 55 0 71Q9 55 0 36'))
  }
  g.beginPath();g.arc(0,0,14,0,TAU);g.stroke();g.beginPath();g.arc(0,0,6,0,TAU);g.fill();g.restore()
 }
 for(let i=0;i<40000;i++){g.fillStyle=i%2?'#1238620f':'#faf8df1c';g.fillRect(rnd(0,w),rnd(0,h),rnd(1,4),1)}
})
const skin=mat(0xfff8e7,{map:floral,roughness:.23}),core=mat(0xeee0bc,{roughness:.51}),oil=mat(0x93431d,{roughness:.087,metalness:.37})
turn(bowl,[[0,.343],[.139,.343],[.148,.355],[.144,.38],[.119,.39],[0,.39]],enamel)
ring(bowl,inkBlue,0,.365,0,.147,.004)
const pieces=[]
function lip(y){return .115+.247*Math.sin(1.364*Math.pow(y,.684))}
for(let k=0;k<10;k++){
 const grp=group(bowl)
 const seam=t=>.62831853*t-.374+.065*sin(t*7.1)
 const shape=(l,t)=>{let n=(k+l)%10;return seam(n)+(k+l===10?TAU:0)+.044*sin(t*16+n*4.3)+.025*sin(t*27+5.31*n)+.022*sin(t*44+3.32*n)}
 function patch(f,m,n,h,flip=false){
  let pos=[],uv=[],ix=[]
  for(let j=0;j<=h;j++)for(let i=0;i<=n;i++){
   const [l,t,thick]=f(i/n,j/h),a=mix(shape(0,t),shape(1,t),l),r=lip(t)-thick
   pos.push(r*sin(a),.378+t*.263,r*cos(a));uv.push((k+l)/10,t)
   if(i<n&&j<h){let a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;ix.push(...(flip?[a,c,b,c,d,b]:[a,b,c,b,d,c]))}
  }
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals()
  put(grp,g,m)
 }
 patch((l,t)=>[l,t,0],skin,24,40)
 patch((l,t)=>[l,t,.014],enamel,24,40,true)
 patch((l,t)=>[l,1,.014*t],brass,24,3)
 for(let l of [0,1])patch((s,t)=>[l,t,.014*s],core,1,40,l===0)
 pieces.push(grp)
}
const pool=rod(bowl,oil,0,.535,0,.296,.011);ring(bowl,brass,0,.544,0,.043,.003)
turn(bowl,[[.001,.36],[.061,.375],[.071,.398],[.038,.43],[.013,.495],[.039,.538],[.046,.546],[.013,.55],[0,.55]],teal)
rod(bowl,black,0,.566,0,.008,.05)
const flameTex=paint(192,384,(g,w,h)=>{
 g.fillStyle=tex([[0,'#ff780000'],[.4,'#ff911fdd'],[.74,'#ffdc63'],[1,'#fffbe7']],g,0,0,0,384);g.fill(new Path2D('M94 382C-69 320 114 199 125 5Q249 321 94 382Z'))
 g.fillStyle='#fffde2';g.fill(new Path2D('M96 370Q32 346 100 178Q176 318 96 370'))
})
const flame=obj(dish,new T.Sprite(new T.SpriteMaterial({map:flameTex,transparent:true,toneMapped:false,depthWrite:false})),0,.725,0,.219,.399,1)
const fire=point(dish,0,.838,.097,2.7,3.58),aura=shimmer(dish,0,.765,.045,1.94)
point(scene,3.31,1.65,-1.31,4.2,4.23)
const trunkMap=paint(768,1024,(g,w,h)=>{
 const old=seed
 g.fillStyle='#452b24';g.fillRect(0,0,w,h)
 for(let i=0;i<640;i++){
  let a=rnd(0,w),b=rnd(-w,h),c=rnd(40,327),d=rnd(-27,24)
  g.beginPath();g.moveTo(a,b)
  g.bezierCurveTo(a+d,b+c*.31,a-d*.5,b+c*.66,a+d,b+c)
  g.lineWidth=rnd(.72,14);g.strokeStyle=choose(['#1d172075','#9f5d3542','#b676503b','#160e1390','#411e1f83']);g.stroke()
 }
 for(let i=0;i<2100;i++){
  g.fillStyle=choose(['#ceb78233','#09182647','#8e823341']);g.fillRect(rnd(0,w),rnd(0,h),rnd(1,4),rnd(2,14))
 }
 seed=old
})
const trunkMat=mat(0xe5ddd2,{map:trunkMap,roughness:.94,bumpMap:trunkMap,bumpScale:.054})
function limb(a,b,r,t){
 let d=b.clone().sub(a),q=put(fixed,new T.CylinderGeometry(t,r,d.length(),10),trunkMat,...a.clone().lerp(b,.5).toArray())
 q.quaternion.setFromUnitVectors(V(0,1,0),d.normalize())
}
// 枫枝分叉，以透明裁切叶簇表现小尺度的透光间隙。
const fronds=Array.from({length:4},(_,j)=>{
 let tex=paint(512,512,(g,w,h)=>{
  for(let i=0;i<122;i++){
   let r=pow(rnd(),.74)*209,u=rnd(0,TAU),s=rnd(.32,.97)
   g.save();g.translate(256+r*sin(u),256+r*cos(u));g.rotate(u+i)
   g.scale(s,s*.82)
   g.fillStyle=choose([['#871617','#ac2d13','#bb3218'],['#c22e0c','#e45114','#ff8427'],['#ee6018','#fdb342','#ff8f21'],['#761e1c','#491f20','#98301b']][j])
   g.fill(new Path2D('M0 30L-13 26L-30 36L-22 17L-49 -6L-23 -4L-31 -33L-10 -19L3 -58L16 -14L39 -23L28 -2L45 4L24 19L27 33L10 24L4 31L0 46Z'))
   g.restore()
  }
 })
 return basic(0xffffff,{map:tex,alphaTest:.42,side:T.DoubleSide})
})
function tree(x,z,m){
 let a=V(x,-.2,z),b=V(x+.27*m,2.1,z+.052),c=V(x+.087*m,3.22,z-.56)
 limb(a,b,.282,.196);put(fixed,sp,trunkMat,...b.toArray(),.199,.221,.201);limb(b,c,.196,.112)
 for(let j=0;j<9;j++){
  let start=j%2?b:c,mid=V(x+rnd(.08,1.63)*m,rnd(2.42,3.66),z+rnd(-1.2,.72)),end=mid.clone().add(V(rnd(.06,1.57)*m,rnd(.5,1.37),rnd(-.84,.5)))
  limb(start,mid,rnd(.041,.112),.053);limb(mid,end,.056,.008)
  for(let k=0;k<8;k++){
   let p=end.clone().add(V(rnd(-.693,.72),rnd(-.45,.45),rnd(-.6,.6)))
   if(k%3===0)limb(mid,p,.018,.005)
   let q=put(fixed,tile,fronds[choose([0,1,1,2,3])],...p.toArray(),rnd(.86,1.77))
   q.rotation.set(rnd(-1.25,.31),rnd(-.89,.93),rnd(0,pi))
  }
 }
}
tree(-4.16,-1.64,1);tree(4.26,-2.17,-1)
// 青岚窑同一套草叶曲面。青苔贴石，花与蕨叶围绕石根散生。
const turf=paint(1536,1536,(g,w,h)=>{
 g.fillStyle='#567044';g.fillRect(0,0,w,h)
 for(let i=0;i<790;i++){
 const x=rnd(0,w),y=rnd(0,h),l=rnd(15,196)
 spot(g,x,y,l,[[0,choose(['#b1c76588','#123b31ab','#354c2f73','#839450aa'])],[1,'#64723700']])
 }
 for(let i=0;i<154000;i++){
 let x=rnd(0,w),y=rnd(0,h),v=rnd(1.5,9),d=v*(.54*sin(.026*y)+.43*cos(.018*x)+rnd(-.6,.6))
 g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x-2,y-v*.58,x+d,y-v);g.quadraticCurveTo(x+2,y-v*.4,x,y)
 g.fillStyle=choose(['#afbf7041','#ced9954b','#1028224b','#b9ad484c','#394e3f86']);g.fill()
 }
})
const green=mat(0xc8d4b5,{map:turf,bumpMap:turf,bumpScale:.025})
put(fixed,flat,green,0,-.058,2.27,11.1,1,11.1)
const vx=[],idc=[],clr=[],palette=[0x729949,0xaabe54,0x73a54e,0x457957,0x668536,0x68955f,0x879455,0x89b846].map(C)
function vertex(x,y,z,c,d){vx.push(x,y,z);clr.push(c.r*d,c.g*d,c.b*d)}
function leaf(x,y,z,a,h,r,w,c,k=1){
 let u=sin(a),v=cos(a),j=vx.length/3
 for(let [t,dy,m,alpha] of [[0,0,.22,.235],[.21,.476,.65,.46],[.42,.751,.82,.74],[.61,.888,.77,.91],[.8,.907,.49,1.01]]){
  for(let s of [-1,1])vertex(x+t*r*u+s*m*v*w,y+dy*h,z+t*r*v-s*m*u*w,c,k*alpha)
 }
 vertex(x+r*u,y+h*.762,z+r*v,c,k*1.23)
 for(let b of [j,j+2,j+4,j+6])idc.push(b,b+1,b+2,b+1,b+3,b+2)
 idc.push(j+8,j+9,j+10)
}
function bunch(x,z,s,n,wide){
 const h=rnd(.65,1.25)*s
 for(let j=0;j<n;j++){
  let a=j*2.4+z,t=rnd(.48,1.12),r=(wide?.63:.22)+rnd(.05,.58)
  leaf(x+.18*s*cos(a),-.058,z+.18*s*sin(a),a,t*h*(1.18-.45*r),r*s,s*rnd(.71,1.22)*(wide?.131:.065),choose(palette),wide?1.053:.92)
 }
}
for(let i=0;i<1830;i++){
 const x=rnd(-5.2,3.83),z=rnd(-3.22,2.48),r=Math.hypot(x,z)
 if(r<2.11||r>4.8)continue
 const swell=(.5+.24*sin(x*4+sin(z*4))+.24*cos(z*5+x))
 let s=rnd(.028,.059)+.044*swell
 if(z<-2.02)s*=.69
 bunch(x,z,s,5,false)
}
const pebs=Array.from({length:5},()=>{
 // 卵石有不规则的层理。球面 UV 和圆润法线消除原先顶部的空白平面。
 const g=new T.SphereGeometry(1,19,13),v=g.attributes.position,colors=[],s=rnd(-pi,pi)
 for(let j=0;j<v.count;j++){
  const x=v.getX(j),z=v.getZ(j),y=v.getY(j),r=1+.087*sin(x*3.5+z*5.12+s)+.036*cos(3*z+4.74*y+s)
  const b=x=>Math.sign(x)*abs(x)**.813
  v.setXYZ(j,b(x)*r,b(y)*.896+.057*sin(4*x+2*y+4*z)-.128*x,b(z)*r)
  let tint=C(0x344348).lerp(C(0x9ba59f),cl(y*.51+.22)).lerp(C(0x768444),smooth((y+.215*cos(5*x-z*8+s)+.127*sin(11*x-y*6+s)-.485)*2.2))
  tint.multiplyScalar(.74+.126*rnd()+y*.258);colors.push(...tint.toArray())
 }
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();return g
})
const mineralMap=paint(512,256,(g,w,h)=>{
 g.fillStyle='#dbded9';g.fillRect(0,0,w,h)
 for(let j=0;j<2760;j++){
  g.fillStyle=choose(['#4548343c','#f4f3cf6c','#122e401f','#52352617'])
  g.beginPath();g.ellipse(rnd(0,w),rnd(0,h),rnd(.27,7),rnd(.31,2.1),rnd(-.6,.4),0,TAU);g.fill()
 }
 for(let j=0;j<9200;j++){g.fillStyle=j%2?'#10232970':'#fffffd7d';g.fillRect(rnd(0,w),rnd(0,h),rnd(.72,2.6),rnd(.3,1.56))}
})
const mineral=mat(0xf3f7f8,{map:mineralMap,bumpMap:mineralMap,bumpScale:.015,vertexColors:true,roughness:.91})

const flowerBud=new T.SphereGeometry(1,6,4),pollen=basic(0xffba35),cream=mat(0xfff4c5),honey=mat(0xffba26)
function bloom(x,z,y,r,t){
 const p=group(fixed,x,y,z,r)
 p.rotation.set(.9+sin(t)*.66,.19*cos(t),t)
 put(p,flowerBud,pollen,0,.13,0,.333,.245,.333)
 for(let i=0;i<5;i++){
  const a=i*TAU/5
  let b=put(p,flowerBud,t%3?cream:honey,sin(a)*.586,.056,cos(a)*.586,.314,.157,.537)
  b.rotation.y=a;b.rotateX(-.31)
 }
}
function outcrop(x,z,s){
 shadow(fixed,x,-.044,z,s*3.54,s*2.24,.85)
 for(let i=0;i<8;i++){
  let a=i*2.4,h=i===0?s:s*rnd(.17,.58)
  let r=put(fixed,choose(pebs),mineral,x+s*.86*sin(a)*(i>0),-.081,z+.49*s*cos(a)*(i>0),h,h*rnd(.58,.824),h*.813)
  r.rotation.y=rnd(0,6)
 }
 for(let i=0;i<6;i++){
 const a=i*2.4,xx=x+sin(a)*s*rnd(.7,1.47),zz=z+cos(a)*s*rnd(.51,.91)
 if(Math.hypot(xx,zz)<2.09)continue
 bunch(xx,zz,rnd(.111,.204),10,true)
 if(i===2)for(let j=0;j<3;j++)bloom(xx+rnd(-.091,.091),zz+rnd(-.073,.073),rnd(.075,.098),rnd(.018,.034),i+j)
 }
}
for(const c of [[-3.262,1.361,.266],[-1.967,1.99,.204],[-4.209,.02,.292],[-4.123,-1.76,.514],[-1.84,-2.69,.236],[1.49,-2.62,.24],[2.27,-1.85,.318],[1.935,.973,.324],[1.627,1.624,.417],[.934,2.143,.26],[-1.183,2.152,.158],[-2.711,-.46,.204],[-.5,-2.81,.176]])outcrop(...c)
for(let j=0;j<34;j++){
 let x=rnd(-3.6,2.36),z=rnd(-2.83,2.64)
 if(Math.hypot(x,z)<2.15)continue
 bunch(x,z,rnd(.156,.262),10,true)
 if(j%7===1)for(let k=0;k<3;k++)bloom(x+rnd(-.1,.1),z+rnd(-.08,.08),rnd(.098,.125),rnd(.018,.038),k+j)
}
const bed=new T.BufferGeometry()
bed.setAttribute('position',new T.Float32BufferAttribute(vx,3));bed.setAttribute('color',new T.Float32BufferAttribute(clr,3));bed.setIndex(idc);bed.computeVertexNormals();{const a=bed.attributes.normal;for(let j=0;j<a.count;j++)a.setXYZ(j,a.getX(j)*.31,.89,a.getZ(j)*.31)}
put(fixed,bed,mat(0xf2ffea,{vertexColors:true,side:T.DoubleSide,roughness:1}))

const maple=paint(96,96,g=>{g.translate(48,53);g.fillStyle='#fff';g.fill(new Path2D('M0 29L-13 26L-30 36L-22 17L-48 -6L-23 -4L-31 -33L-10 -19L3 -53L16 -14L39 -23L28 -2L45 4L24 19L27 33L10 24L4 31L0 43Z'))})
const litter=[0xff7d21,0xe93b14,0xa42811,0xffaf32].map(c=>basic(c,{map:maple,alphaTest:.47,side:T.DoubleSide}))
for(let i=0;i<202;i++){
 let x=rnd(-4,4),z=rnd(-3,3),l=Math.hypot(x,z)
 if(l<1.49&&rnd()<.93)continue
 let p=put(fixed,flat,choose(litter),x,l>2.11?-.041:.014,z,rnd(.046,.114));p.rotation.y=rnd(0,6)
}
const tileStone=mat(0x768383,{roughness:.88}),edgeStone=mat(0x485d67)
for(let i=0;i<36;i++){
 let a=TAU*i/36,b=TAU*(i+1)/36
 function arc(r,t){return [r*cos(t),r*sin(t)]}
 let coords=[...Array.from({length:5},(_,j)=>arc(2.112,a+.002+j*(b-a-.004)/4)),...Array.from({length:5},(_,j)=>arc(1.864,b-.002-j*(b-a-.004)/4))]
 let path=new T.Shape(coords.map(p=>new T.Vector2(...p)))
 let side=new T.ExtrudeGeometry(path,{depth:.047,bevelThickness:.008,bevelSize:.004,bevelSegments:2}).rotateX(-pi*.5)
 put(plinth,side,i%5?tileStone:edgeStone,0,-.045,0)
}
for(let r of [2.104,1.868,1.89,2.076])ring(plinth,glint,0,.011,0,r,.005)
for(let i=0;i<36;i++){
 let a=(i+.5)*TAU/36
 let q=box(plinth,glint,1.974*sin(a),.011,1.974*cos(a),.061,.003,.061);q.rotation.y=a+pi*.25
 let w=box(plinth,teal,1.974*sin(a),.013,1.974*cos(a),.036,.003,.036);w.rotation.y=a+pi*.25
}
const porcelain=mat(0xfffee7,{map:floral,roughness:.27})
function jar(x,z,s,tall){
 let p=group(fixed,x,x<0?.066:-.053,z,s);p.rotation.y=.436
 let shape=tall?[[.01,.011],[.184,.011],[.196,.037],[.164,.079],[.201,.272],[.274,.48],[.286,.578],[.263,.65],[.18,.692],[.099,.731],[.09,.913],[.126,.99],[.145,.993],[.139,1.025],[.112,1.028],[.073,.94]]:[[.01,0],[.179,.009],[.185,.054],[.238,.122],[.263,.247],[.248,.343],[.198,.411],[.145,.432],[.144,.468],[.166,.476],[.157,.49],[.127,.487],[.111,.452]]
 turn(p,shape,tall?porcelain:decorated)
 for(const [y,r]of (tall?[[.027,.203],[.082,.166],[.685,.197],[.741,.098],[.928,.104],[1.016,.143]]:[[.04,.191],[.417,.182],[.481,.165]])){
  ring(p,inkBlue,0,y,0,r,.007);ring(p,brass,0,y+.01,0,r,.004)
 }
 if(!tall){rod(p,celadon,0,.492,0,.179,.031);put(p,sp,inkBlue,0,.518,0,.156,.061,.156);rod(p,brass,0,.591,0,.034,.053)}
 else rod(p,teal,0,.928,0,.089,.008)
 shadow(p,0,.012,0,1.45,1.01);shadow(p,-.098,.02,.14,.7,.76,.93)
}
// 临岸的老石阶。纹理从顶面延至磨损的斜边，湿色在石隙里积下。
const shale=paint(512,512,(g,w,h)=>{
 g.fillStyle='#879491';g.fillRect(0,0,w,h)
 for(let i=0;i<286;i++)spot(g,rnd(0,w),rnd(0,h),rnd(11,90),[[0,choose(['#bbb39641','#42576261','#a9bdbe57','#64674a43'])],[1,'#637d7300']])
 for(let j=0;j<16;j++){
  let y=rnd(0,h);g.beginPath();g.moveTo(0,y)
  for(let x=0;x<513;x+=13)g.lineTo(x,y+=rnd(-5,6))
  g.strokeStyle=j%2?'#35423d44':'#e3dbbb44';g.lineWidth=rnd(.4,1.9);g.stroke()
 }
 for(let j=0;j<18400;j++){g.fillStyle=j%2?'#091b2755':'#fff1c641';g.fillRect(rnd(0,w),rnd(0,h),rnd(.42,3),rnd(.4,1.62))}
})
const pavers=[0xdad9c6,0xc8cecc,0xc9c2a9,0xb4bab1].map(c=>mat(c,{map:shale,bumpMap:shale,bumpScale:.019,roughness:.975}))
function stepSlab(x,z,w,d,h,a,index){
 const cut=[.064,.104,.03,.085].map(f=>f*rnd(.51,1.14))
 const path=new T.Shape(),r=w*.5,b=d*.5
 path.moveTo(-r+cut[0],-b);path.lineTo(r-cut[1],-b);path.lineTo(r,-b+cut[1]);path.lineTo(r,b-cut[2]);path.lineTo(r-cut[2],b);path.lineTo(-r+cut[3],b);path.lineTo(-r,b-cut[3]);path.lineTo(-r,-b+cut[0]);path.closePath()
 const g=new T.ExtrudeGeometry(path,{depth:h,bevelSize:.019,bevelThickness:.013,bevelSegments:3}).rotateX(-pi*.5)
 put(fixed,g,pavers[index],x,-.061,z).rotation.y=a
 shadow(fixed,x,-.046,z,w*1.56,d*2,.87).rotation.y=a
}
stepSlab(-3.686,.443,1.326,.893,.115,-.051,2)
stepSlab(-3.927,1.294,.975,.619,.083,.136,1)
stepSlab(-2.693,.754,.539,.747,.051,.114,3)
stepSlab(-2.93,1.539,.874,.599,.066,-.029,0)
stepSlab(-2.175,1.35,.483,.443,.037,.266,2)
stepSlab(-2.362,2.102,.966,.393,.05,.091,1)
stepSlab(-1.572,1.879,.449,.421,.071,.095,0)
stepSlab(-.921,2.227,.736,.41,.05,.15,3)
for(let j=0;j<34;j++){
 let x=rnd(-4.2,-1.15),z=rnd(.84,2.24)
 if(Math.hypot(x,z)<2.19)continue
 let k=put(fixed,flat,choose(litter),x,.078,z,rnd(.046,.13))
 k.rotation.y=rnd(-pi,pi)
}

jar(-3.929,.25,.858,true);jar(-3.48,.637,.767,false);jar(2.781,-.863,.76,true);jar(2.444,.207,.766,false)
// 窑镇临江一带。挑檐、窑房和马头墙随岸线错开，保留山口的光。
const mistStone=basic(0x466376),quayBlue=basic(0x244657),chalk=basic(0xac9d82),iron=basic(0x263444),roofTeal=basic(0x172e40)
function chimney(x,z,s){
 const p=group(fixed,x,-.39,z,s)
 put(p,new T.CylinderGeometry(.146,.336,3.68,16),basic(0x673e38),0,1.84,0)
 for(let i=0;i<8;i++)rod(p,i===7?far:farwood,0,.84+i*.397,0,.321-i*.019,.053)
 rod(p,farwood,0,3.72,0,.224,.114);rod(p,iron,0,3.81,0,.19,.072)
 for(let i=0;i<4;i++)box(p,lit2,0,.54+i*.505,.302-i*.022,.068,.15,.032)
}
function house(x,z,s,l){
 let a=group(fixed,x,-.53,z,s);a.rotation.y=-.23
 box(a,chalk,0,l*.46,0,2.16,l,1.52)
 box(a,quayBlue,0,.16,.023,2.36,.33,1.69)
 for(let b of [-1,1])for(let j=0;j<3;j++){
  box(a,chalk,b*1.066,l-.13+j*.138,-.006,.126,.343,1.74-.46*j)
  box(a,roofTeal,b*1.066,l+.046+j*.138,0,.183,.054,1.79-.46*j)
 }
 for(let j=-3;j<=3;j++){
  let q=j*.264
  box(a,farwood,q,l-.413,.792,.239,.492,.073)
  box(a,j%3?lit2:lit,q,l-.392,.839,.162,.319,.009)
  box(a,farwood,q,l-.39,.855,.015,.34,.019)
 }
 for(let h of [l-.236,l-.42,l-.648])box(a,iron,0,h,.864,2.16,.034,.06)
 roof(a,l-.181,1.12,.576,.985)
 box(a,far,0,l+.395,0,1.74,.069,.102)
}
for(const v of [[-7,-16,.89,1.48],[-5.2,-16,1.016,1.063],[-3.44,-17,.814,1.38],[-1.88,-17.2,.62,1.14],[4.81,-18,.795,1.434],[6.63,-17.75,.851,1.18],[8.39,-18.11,.863,1.96]])house(...v)
chimney(-4.13,-17.97,1.124);chimney(-5.43,-19.44,.858);chimney(7.41,-19,1.14)
const tower=group(fixed,5.55,-.238,-18.63)
tower.rotation.y=-.18
for(let j=0;j<4;j++){
 const w=1.055-j*.119,h=1.12+j*.899
 box(tower,farwood,0,h-.427,0,w*1.48,.948,w*1.39)
 for(let m=-2;m<=2;m++){
  box(tower,m%2?lit2:lit,m*w*.257,h-.308,w*.707,w*.18,.299,.03)
  box(tower,iron,m*w*.257,h-.31,w*.73,.016,.32,.04)
 }
 for(let side of [-1,1])rod(tower,iron,w*.76*side,h-.406,w*.741,.043,.867)
 box(tower,roofTeal,0,h-.684,0,w*2,.092,w*1.877)
 for(let k=0;k<2;k++)box(tower,iron,0,h-.61+k*.16,w*.93,w*1.97,.032,.044)
 for(let m=-5;m<=5;m++)box(tower,iron,m*w*.188,h-.512,w*.941,.024,.212,.027)
 roof(tower,h,1.35*w,j===3?.832:.533,1.128*w,roofTeal)
 for(const s of [-1,1]){rod(tower,iron,s*1.298*w,h+.073,1.049*w,.011,.236);put(tower,sp,lit,s*1.298*w,h-.06,1.049*w,.031,.061,.031)}
}
rod(tower,iron,0,4.841,0,.035,1.12)
for(let i=0;i<6;i++)rod(tower,i===5?lit:iron,0,4.7+i*.105,0,.129-.013*i,.054)
shimmer(tower,0,3.44,1,2.24,.256)
// 昌江石桥。桥腹是真拱洞，远岸能从洞口透出来。两侧石栏用同一条拱线取高。
const arch=group(fixed,-2.893,-.481,-13.96,.791)
arch.rotation.y=.085
const granite=[0x80969d,0x708a93,0x8a9795,0x687f89,0x839298].map(c=>basic(c,{side:T.DoubleSide}))
const mortar=basic(0x3a596b,{side:T.DoubleSide}),crown=basic(0xb7b8a2),lipStone=basic(0x9da99e),cavity=basic(0x122f41)
const roadway=x=>2.04-.0446*x*x
function spanStone(c,w,r){
 const pt=(a,s,z)=>[c-(w+s)*cos(a),.095+(r+s)*sin(a),z]
 // 拱圈依次排布的楔形券石。
 panel(arch,36,1,cavity,(u,v)=>pt((u+1)*pi*.5,0,.665*v))
 for(const side of [1,-1]){
  const front=.665*side
  panel(arch,40,1,mortar,(u,v)=>{const [x,y]=pt((u+1)*pi*.5,0,0);return[x,mix(y,roadway(x),.5+v*.5),front]})
  if(side<0)continue
  let ct=w>2?25:15
  for(let i=0;i<ct;i++){
    let a=pi*(i+.04)/ct,b=pi*(i+.96)/ct
    panel(arch,3,1,granite[(i*3+1)%5],(u,v)=>pt(mix(a,b,u*.5+.5),(.5+v*.5)*.157,.692))
  }
  rail(arch,u=>pt((u+1)*pi*.5,.168,.708),lipStone,.024,36)
  rail(arch,u=>pt((u+1)*pi*.5,.008,.701),quayBlue,.023,36)
  for(let y=.26,i=0;y<2;y+=.153,i++)for(let x=c-w+(i%2?.21:.13);x<c+w-.16;x+=.314){
   let near=max(0,abs(x-c)-.157),h=.095+sqrt(max(0,1-(near/(w+.13))**2))*(r+.12)
   if(y-.07>h&&y+.078<roadway(x))box(arch,granite[(i+floor((x+10)*6))%5],x,y,.667,.302,.142,.026)
  }
 }
}
// 对岸沿水石堤压住窑房地脚，桥下只透出窄窄的水光。
box(fixed,basic(0x304e61),-3.731,.316,-15.84,6.43,1.445,.47)
box(fixed,mistStone,-3.731,1.035,-15.84,6.48,.067,.53)
const farBank=group(fixed,-3.343,-.405,-15.52)
const deepBank=basic(0x1d394a),silkBank=basic(0x506878)
for(let j=0;j<6;j++){
 const w=1.29-.041*j
 box(farBank,deepBank,.12,j*.085,.622-j*.081,w,.091,.104)
 box(farBank,silkBank,.12,.04+j*.085,.611-j*.081,w,.011,.125)
}
for(let j=-2;j<=2;j++){
 let x=j*.697
 box(farBank,deepBank,x,.662,.056,.066,1.387,.097)
 if(j<2){
  box(farBank,quayBlue,x+.343,.859,.081,.628,.62,.103)
  for(let k=0;k<4;k++)box(farBank,basic(k%2?0xbd8c55:0xe3b46c),x+.129+k*.149,.861,.149,.086,.351,.029)
  box(farBank,deepBank,x+.344,.85,.165,.64,.022,.036)
  box(farBank,deepBank,x+.344,.574,.167,.662,.058,.042)
 }
}
for(let dir of [-1,1]){
 for(let i=0;i<2;i++)box(farBank,deepBank,dir*.864,.179+i*.179,.23-i*.07,.562,.166,.42)
 lamp(farBank,dir*.962,.531,.316,.364)
}
spanStone(0,2.02,1.409);spanStone(-3.594,1.294,.688);spanStone(3.594,1.294,.688)
for(let x of [-5.02,-2.154,2.154,5.02]){
 let h=roadway(x);box(arch,quayBlue,x,h*.49,0,.324,h+.04,1.38)
 box(arch,mortar,x,.141,.048,.442,.492,1.565);box(arch,granite[2],x,.327,.081,.487,.071,1.64)
 for(let s of [-1,1])box(arch,granite[3],x+s*.129,h*.475,.674,.053,h,.071)
}
panel(arch,52,1,quayBlue,(u,v)=>[5.14*u,roadway(u*5.14),v*.75])
for(const z of [-.665,.665]){
 for(const [y,m,r] of [[-.051,iron,.062],[.015,lipStone,.039],[.337,crown,.034],[.166,granite[0],.029]]){
   rail(arch,t=>[5.14*t,roadway(5.14*t)+y,z],m,r,46)
 }
 for(let j=-11;j<=11;j++){
   const x=j*.462,h=roadway(x),k=j%3===0
   box(arch,k?lipStone:granite[1],x,h+.185,z,k?.101:.063,k?.431:.349,k?.101:.068)
   if(k){box(arch,crown,x,h+.425,z,.131,.048,.134);put(arch,sp,lipStone,x,h+.495,z,.047,.066,.047)}
 }
}
for(let j of [-9,-3,3,9]){
 const x=j*.462,h=roadway(x)
 rod(arch,iron,x,h+.632,.716,.028,.68)
 box(arch,iron,x+.109,h+.942,.72,.386,.042,.066)
 lamp(arch,x+.201,h+.745,.724,.566)
}
for(let x of [-5.32,5.32])box(arch,mortar,x,.16,0,.81,1.24,1.514)

// 风口的小枝与垂叶。原来的树形和山脊保持固定。
function spray(p1,p2,p3,n=6,s=.094){
 let crv=new T.CatmullRomCurve3([p1,p2,p3])
 put(fixed,new T.TubeGeometry(crv,14,.0097,5,false),trunkMat)
 for(let i=2;i<=n;i++){
  let a=crv.getPoint(i/n),b=a.clone().add(V(.079*(i%2?1:-1),rnd(-.19,-.04),rnd(-.17,.14)))
  limb(a,b,.006,.002)
  for(let k=-1;k<=1;k++){
   let q=put(fixed,tile,choose(litter),b.x+k*.038,b.y-.023,b.z+.023*k,s*rnd(.6,1.29))
   q.rotation.set(rnd(-.69,.49),rnd(-.71,.71),pi+k*1.052+rnd(-.41,.42))
  }
 }
}
spray(V(-3.99,2.93,-1.59),V(-3.41,2.91,-1.225),V(-3.007,2.685,-.974),8,.14)
spray(V(-3.771,2.946,-1.26),V(-3.024,3.034,-.79),V(-2.41,3.062,-.674),9,.141)
spray(V(-2.812,3.33,-.88),V(-1.98,3.12,-.969),V(-1.57,3.251,-.96),7,.123)
spray(V(2.494,3.146,-.906),V(2.11,2.899,-.76),V(1.819,2.839,-.966),7,.139)
for(let j=0;j<7;j++){
 let a=j*.972,x=-4.16,z=-1.64
 limb(V(x+.01,.32,z),V(x+.67*cos(a),-.095,z+.67*sin(a)),.176,.036)
}
for(let i=-3;i<=-2;i++){
 const x=i*1.41
 box(fixed,edgeStone,x,.012,-3.18,.309,.13,.311)
 box(fixed,glint,x,.562,-3.18,.282,.012,.257)
 box(fixed,edgeStone,x,.457,-3.18,.241,.046,.255)
 put(fixed,sp,brass,x,.681,-3.066,.036,.037,.013)
 if(i<-2)for(let k=1;k<=5;k++)box(fixed,wood,x+.234*k,.252,-3.18,.047,.3,.047)
}
// 左树向两侧伸展。露出灯杆，收好树冠外沿的细枝，让山口透光。
{
 const save=seed
 function canopy(x,y,z,r,shade=1){
  for(let i=0;i<6;i++){
   const a=i*2.4,w=r*rnd(.65,1.13)
   const leaf=put(fixed,tile,fronds[(i==0?2:i==1?0:shade)],x+.258*r*cos(a),y+(.22*sin(a)-.04)*r,z+r*rnd(-.22,.19),w,w*rnd(.6,.86),1)
   leaf.rotation.set(rnd(-.54,.28),rnd(-.6,.6),rnd(-.56,.55))
  }
 }
 const arm=V(-3.913,2.516,-1.78)
 const fork=V(-4.396,2.875,-1.544)
 limb(arm,fork,.111,.061);limb(fork,V(-5.684,3.41,-1.544),.066,.023)
 limb(fork,V(-4.297,3.288,-1.23),.048,.008)
 for(let [x,y,z,s,k] of [[-5.476,3.235,-1.43,1.02,3],[-5.96,3.164,-1.81,.921,1],[-4.64,3.341,-1.441,1.07,0],[-4.13,3.386,-1.615,.95,1],[-3.948,3.134,-1.722,.703,3],[-3.572,3.133,-1.61,.954,0],[-3.08,2.994,-1.51,.63,1],[-2.503,3.004,-1.212,.71,1],[-1.841,3.073,-.942,.66,2],[-1.132,3.098,-.782,.513,1],[-1.008,3.015,-.757,.38,2],[-1.496,2.825,-.864,.464,1],[-1.274,2.778,-.826,.264,2],[-2.066,2.961,-.774,.486,0],[-.882,2.889,-.921,.303,2],[-.609,2.955,-.911,.296,1],[-3.692,2.772,-1.281,.547,1],[-3.323,2.713,-1.387,.323,2],[-.839,2.987,-.723,.299,1],[1.949,2.908,-.796,.538,2],[2.56,2.91,-.847,.602,1]])canopy(x,y,z,s,k)
 seed=save
}
// 晚照下的几片薄亮叶
for(let i=0;i<32;i++){
 let a=rnd(0,TAU),r=rnd(1.19,2.32)
 if(r<1.54&&i%2)continue
 let q=put(fixed,flat,choose(litter),r*cos(a),r>2.11?.028:.019,r*sin(a),rnd(.047,.109));q.rotation.y=a*2
}

function batch(){
 const list=new Map();fixed.updateMatrixWorld(true)
 fixed.traverse(m=>{if(!m.isMesh||m.material.transparent)return
 let k=m.geometry.id+' '+m.material.id;if(!list.has(k))list.set(k,[]);list.get(k).push(m)})
 for(let a of list.values()){
  if(a.length<2)continue
  let m=new T.InstancedMesh(a[0].geometry,a[0].material,a.length)
  a.forEach((o,i)=>{m.setMatrixAt(i,o.matrixWorld);o.removeFromParent()});fixed.add(m)
 }
}
batch()
const floating=Array.from({length:41},(_,i)=>put(scene,tile,choose(litter),0,0,0,rnd(.048,.113)))
const dots=Array.from({length:84},(_,i)=>put(scene,stone,i%4?lit:nearLit,0,0,0,.009))
const hem=new T.HemisphereLight(0xfff1de,0xc39d95,1.13);scene.add(hem)
const sun=obj(scene,new T.DirectionalLight(0xffce8b,3.57),2.4,4.11,-4.1)
obj(scene,new T.DirectionalLight(0xffecd1,2.11),-3.49,4.08,4.3)
obj(scene,new T.DirectionalLight(0x96dbff,.72),3,1.6,2.24)
// 主体最后单独绘制，滤镜只柔化实景。瓷器页用同一侧光和场景。
const sheet=new T.WebGLRenderTarget(1,1,{depthBuffer:true})
const quadScene=new T.Scene(),quadCam=new T.OrthographicCamera(-1,1,1,-1,0,1)
const blur=new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{layer:{value:sheet.texture},size:{value:new T.Vector2()},sigma:{value:1},focus:{value:0},look:{value:0}},
 vertexShader:`varying vec2 loc;void main(){loc=uv;gl_Position=vec4(position.xy*2.,0.,1.);}`,
 fragmentShader:`uniform sampler2D layer;uniform vec2 size;uniform float sigma,focus,look;varying vec2 loc;
 void main(){
 float v=loc.y;
 vec2 st=size*sigma*mix(.26,1.,smoothstep(.14,.44,v));
 if(look>.5)st=size*sigma*smoothstep(.16,.48,length((loc-.5)*vec2(size.y/size.x,1.)));
 vec3 light=texture2D(layer,loc).rgb*.14;
 vec2 dir=vec2(1.,0.);
 for(int i=0;i<14;i++){
  float r=sqrt((float(i)+.66)/14.);
  dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
  vec3 c=texture2D(layer,loc+dir*r*st).rgb;
  light+=c*.06143;
 }
 vec3 col=light*vec3(.928,.996,1.035);
 float warmth=smoothstep(.44,1.,light.r);
 col=mix(col,col*vec3(1.14,1.014,.861),warmth);
 float vignette=1.-.39*smoothstep(.28,.78,distance(loc,vec2(.5,.535)));
 col*=mix(1.,.61,focus)*vignette;
 col+=vec3(.014,.044,.072)*(1.-col.r)*.26;
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`})
put(quadScene,tile,blur,0,0,0)
const portrait=new T.Scene();portrait.add(hero,shade,hem.clone(),sun.clone())
obj(portrait,new T.DirectionalLight(0xffeedd,2.36),-3.49,4.08,4.3)
obj(portrait,new T.DirectionalLight(0x96dbff,1.1),3,1.6,2.24)
obj(portrait,new T.DirectionalLight(0xffd284,2.7),-.66,1.3,-3.19)
const birds=Array.from({length:8},(_,i)=>{
 let p=group(scene),a=group(p),b=group(p)
 for(let [s,w] of [[-1,a],[1,b]]){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,s*.089,.064,0,s*.225,.033,-.023,0,0,0,s*.121,.017,0,s*.225,.033,-.023],3))
  put(w,g,basic(0x163045,{side:T.DoubleSide,fog:false}))
 }
 return {p,a,b}
})
portrait.add(dish)
// 鱼灯的守火灵。沿脊线放样，横向分层收尖的鳍和金色鳞片共用脊柱的摆动。
const spirit=group(portrait),koi=group(spirit),tail=group(koi,-.157,.01,0)
const ivory=mat(0xfff1c7,{roughness:.24,emissive:0x411c0a}),vermilion=mat(0xd22f12,{roughness:.29,emissive:0x6d1d0a}),goldLeaf=mat(0xffba56,{roughness:.36,emissive:0x99401a})
const glaze=mat(0xff6723,{roughness:.25,emissive:0x942509}),pupil=basic(0x131e2f)
const finMat=mat(0xff7c29,{side:T.DoubleSide,emissive:0xb72f02,roughness:.45})
function fin(parent,p,q,r,width=1){
 let a=new T.QuadraticBezierCurve3(...p.map(x=>V(...x))),b=new T.QuadraticBezierCurve3(...q.map(x=>V(...x)))
 let g=new T.PlaneGeometry(1,1,20,10),pos=g.attributes.position
 for(let i=0;i<=20;i++)for(let j=0;j<=10;j++){
  let t=i/20,u=j/10,c=a.getPoint(t).lerp(b.getPoint(t),u);c.z+=sin(pi*u)*t*.017*width
  pos.setXYZ(i+21*j,...c.toArray())
 }
 g.computeVertexNormals();put(parent,g,finMat)
 for(let u of [0,.25,.5,.75,1]){
  const ps=Array.from({length:14},(_,i)=>V().fromBufferAttribute(pos,Math.round(i*20/13)+21*Math.round(10*u)))
  put(parent,new T.TubeGeometry(new T.CatmullRomCurve3(ps),18,u===0||u===1?.0021:.00085,6,false),r)
 }
}
function fishLine(p,a,m,r=.002){put(p,new T.TubeGeometry(new T.CatmullRomCurve3(a.map(t=>V(...t))),20,r,7,false),m)}
const fishBody=turn(koi,[[.001,-.185],[.018,-.167],[.028,-.13],[.042,-.1],[.056,-.07],[.068,-.038],[.074,0],[.075,.036],[.071,.066],[.062,.097],[.052,.115],[.044,.126],[.035,.137],[.023,.145],[.011,.15],[0,.15]],ivory,64)
fishBody.rotation.z=-pi/2;fishBody.scale.z=.78
put(koi,sp,vermilion,.027,.048,0,.087,.032,.045)
put(koi,sp,vermilion,.095,.042,0,.034,.024,.029)
for(const s of [-1,1]){
 put(koi,sp,goldLeaf,.094,.009,s*.048,.023,.023,.009)
 put(koi,sp,pupil,.096,.009,s*.054,.017,.018,.008)
 put(koi,sp,basic(0xfffdee),.101,.015,s*.061,.005)
 put(koi,sp,glaze,.113,-.012,s*.042,.013,.006,.005)
 fishLine(koi,[[.052,.055,.037*s],[.033,.03,.054*s],[.044,-.021,.057*s],[.073,-.041,.044*s]],goldLeaf,.003)
 fishLine(koi,[[.146,0,s*.014],[.152,-.014,s*.041],[.131,-.032,s*.078],[.078,-.034,s*.098],[.041,-.022,s*.082]],goldLeaf,.002)
 // 各排鳞片贴合鱼背截面。朱砂、钴蓝与留白沿身体渐变，外缘勾金。
 const flank=(x,y)=>{
  const r=x>.001?.074:.074-.047*pow(abs(x)/.13,1.58)
  return V(x,y,s*.784*sqrt(max(.00005,r*r-y*y)))
 }
 for(let i=0;i<8;i++)for(let j=-2;j<=2;j++){
  const x=.028-i*.0184+(j%2===0?0:-.009),y=.007+j*.0162
  if(abs(y)>.074-.048*pow(abs(x)/.13,1.58)-.009)continue
  let points=[],verts=[],mid=flank(x,y)
  mid.z+=s*.0007
  for(let k=0;k<=12;k++){
    let a=TAU*k/12,pt=flank(x+.0112*cos(a),y+.009*sin(a))
    pt.z+=s*.00085
    points.push(pt)
    if(k>0)verts.push(...mid.toArray(),...points[k-1].toArray(),...pt.toArray())
  }
  let p=new T.BufferGeometry()
  p.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  p.computeVertexNormals()
  let m=j<0?ivory:((i+2*j)%5<2?vermilion:(i*3+j)%7<3?inkBlue:ivory)
  m.side=T.DoubleSide
  put(koi,p,m)
  put(koi,new T.TubeGeometry(new T.CatmullRomCurve3(points.slice(3,10)),10,.00092,5),goldLeaf)
 }
 fin(koi,[[.052,-.014,.044*s],[.009,-.004,.108*s],[-.081,-.044,.15*s]],[[.053,-.019,.044*s],[.002,-.088,.084*s],[-.081,-.044,.15*s]],goldLeaf,s)
 fin(tail,[[0,0,0],[-.101,.123*s,.04],[-.195,.097*s,0]],[[0,0,0],[-.066,-.024*s,-.028],[-.195,.097*s,0]],goldLeaf,s)
}
fin(koi,[[.064,.063,0],[.034,.141,.006],[-.126,.067,0]],[[.064,.06,0],[-.012,.078,0],[-.126,.067,0]],goldLeaf)
const pearl=put(koi,sp,basic(0xfff3ad),.183,.001,0,.033)
const bridge=put(portrait,sp,basic(0xfff2a2),0,0,0,.001);shimmer(bridge,0,0,0,13,.85)
const spiritGlow=shimmer(koi,.182,0,.04,.664,1),glimmer=shimmer(koi,0,0,-.055,.76,.51)
const fishLight=point(portrait,0,0,0,.22,1.08,0xffad49)
const splinters=Array.from({length:36},(_,i)=>put(portrait,stone,i%3?ivory:inkBlue,0,0,0,.012))
const pathGlow=Array.from({length:46},(_,i)=>put(portrait,sp,basic(i%3?0xffca56:0xfff2a0,{transparent:true,depthWrite:false}),0,0,0,.007))
const hushLight=point(portrait,-.32,1.84,.229,.15,1.45,0xffbc74)
const brittle=point(portrait,-.938,1.22,.232,.65,1.36,0xffc445)
const breathe=group(portrait)
const frost=Array.from({length:75},(_,i)=>put(breathe,sp,basic(i%3?0xd6fafe:0xffffff,{transparent:true,depthWrite:false}),0,0,0,.003))
const cue=(s,a,b)=>smooth((s-a)/(b-a))
function action(s,t,palm,story,page,u){
 const step=(a,b)=>cue(s,a,b)
 const strike=step(4.4,4.85),flight=step(6.22,7.54),arrive=step(7.65,10.79),gone=step(14.8,15.9)
 const gust=step(3.23,4.68)*(1-step(8.17,11.5))
 const intro=story<3
 dish.visible=intro;dish.position.set(-1.087,.389,.221)
 const light=(1-step(4.74,5.68))*(1-.44*gust)
 pool.scale.x=pool.scale.z=.296-.083*strike;pool.position.y=.535-.119*strike;
 flame.visible=aura.visible=light>.02
 flame.material.rotation=.129*sin(t*4)+.065*sin(t*9)+gust*(-.72+.41*cos(t*17))
 flame.scale.set(.116*light,light*(.313+.023*sin(12*t)+.012*cos(6*t)),1);flame.position.y=.577+flame.scale.y*.41
 fire.intensity=light*(.39+.039*cos(8*t)+.026*cos(16*t));aura.material.opacity=light*.62
 brittle.intensity=.43*light
 pieces.forEach((m,i)=>{
   const a=i*pi/5,knock=[.048,.021,.011,.015,.025,.01,.006,.012,.036,.023][i]*strike
   m.position.set(knock*sin(a),-knock*(i===0?1.45:.2),knock*cos(a))
   m.rotation.x=knock*1.64*cos(a);m.rotation.z=-knock*1.54*sin(a)
 })
 const path=(z)=>{
  let lift=cue(z,5.25,7.6),swim=cue(z,7.46,10.75)
  return V(-1.121+.056*sin(2.5*z)-.119*sin(pi*lift)-.073*(1-lift),1.126+lift*.335+.012*sin(4*z),.569-.19*lift)
  .lerp(palm.clone().add(V(-.06,.093,.008)),swim).add(V(-.066*sin(pi*swim),.116*sin(pi*swim)+.018*sin(3*z),.22*sin(pi*swim)))
 }
 let litFish=page==='hall'
 spirit.visible=litFish
 const car=path(s),title=story>=3
 if(title)car.set(page==='hall'?(cam.aspect<1?-.61:-.766):.54,1.477+.042*sin(t*1.83),.18)
 spirit.position.copy(car)
 let size=intro?.74+.24*flight-.382*arrive:.674
 if(title)size=page==='hall'?.52:.72
 spirit.scale.setScalar(size)
 spirit.rotation.set(.083*sin(t*3),.216*sin(t*2)-.13,.118*sin(t*3.1)+.56*sin(flight*pi)-.179*sin(pi*arrive))
 if(!intro&&page==='cover')spirit.rotation.y=pi+.33*sin(t)
 tail.rotation.y=.54*sin(t*5.32);tail.rotation.z=.083*sin(t*4.16)
 if(story===3){
  const rise=smooth(u/.346),returning=smooth((u-.26)/.635),turn=smooth((u-.215)/.267)
  const x=.764+.406*rise-.63*returning,z=.198+.265*sin(pi*u)-.018*smooth(u),y=1.482+.239*sin(pi*min(u*1.26,1))+.042*sin(t*1.83)*smooth(u)-.005*u
  spirit.position.set(x,y,z);car.copy(spirit.position)
  spirit.rotation.y=-pi*turn+.33*sin(t)*turn
  spirit.rotation.z=.181*cos(pi*u*1.55)*(1-returning)+.118*sin(t*3.1)*returning
  spirit.rotation.x+=.32*sin(turn*pi)
  tail.rotation.y=.54*sin(t*5.32)+.51*(1-returning)*sin(t*14)
 }
 const spark=intro?step(4.91,5.62):1
 if(intro){
  const at=step(4.88,5.66)
  const target=V(-1.109,1.078,.222).lerp(car,at)
  target.x+=.148*at;target.y+=.105*sin(pi*at)
  bridge.visible=s>=4.88&&s<=5.66
  bridge.position.copy(target)
  bridge.scale.setScalar(.034*sin(pi*at))
 }else bridge.visible=false
 pearl.scale.setScalar(.033*spark);spiritGlow.material.opacity=.94*spark
 glimmer.material.opacity=.28+.26*spark
 fishLight.position.copy(car).add(V(.04,.105,.12))
 fishLight.intensity=litFish?(.059+.012*sin(t*7))*spark:0
 hushLight.intensity=intro?.077*arrive:0
 splinters.forEach((o,i)=>{
  const age=s-4.46-i%5*.028
  o.visible=age>0&&age<1.02
  if(o.visible){o.position.set(-1.095+sin(i*36.87)*(.21+age*.54),1.014+(.49+i%6*.167)*age-3.87*age*age,.522+cos(i*1.72)*age*.461)
   o.rotation.set(i+age*7,age*9,i);o.scale.set(.004+i%3*.005,.007+i%7*.004,.003)}
 })
 pathGlow.forEach((o,i)=>{
   const f=(t*.74+i*.618)%1
   o.visible=litFish&&spark>0
   if(!o.visible)return
   o.position.copy(title?car:path(s-f*.86)).add(V(-.12-f*.28,.047*sin(i*1.79)+f*.099*sin(6*i+3*f),.057*cos(i)))
   o.scale.setScalar((.001+i%5*.00092)*sin(pi*f)*size)
   o.material.opacity=spark*(1-f)
 })
 breathe.visible=gust>.01
 if(breathe.visible)frost.forEach((q,i)=>{
   const a=(t*1.38+i*.618)%1
   q.position.set(-2.09+a*3.14,.74+(i*.491%1)*1.02+.17*sin(4*a+i),.11+.68*(i*.3499%1));q.rotation.z=sin(i)*.24
   q.scale.set(.008+(i%12)*.003,.0017,.0016);q.material.opacity=gust*.89*sin(a*pi)
 })
 lit.color.set(0xffcf70).lerp(C(0x183145),gust)
 lit2.color.set(0xff9940).lerp(C(0x143444),gust)
 return gust
}
const act=await actorReady
function fit(){
 const w=view.clientWidth,h=view.clientHeight
 if(!w||!h)return
 renderer.setPixelRatio(min(2,max(1.18,devicePixelRatio),2080/max(w,h)));renderer.setSize(w,h,false);const hpx=view.height,wpx=view.width;sheet.setSize(wpx,hpx);blur.uniforms.size.value.set(1/wpx,1/hpx)
 cam.aspect=w/h
}
let bank=0,twist=0
function draw(t,page,story,u,dt,id,transition,angle,filmTime=30){
 const ar=cam.aspect,n=smooth((1.38-ar)/.5),phone=smooth((1.08-ar)/.34)
 // 用偏轴投影把人物留在画面亮侧，UI 切换时镜头移动，人物始终踩在青石上。
 let deck=[.06,1.36,6.24,0,1.058,0,33.8,.675,3.205]
 let home=[-.42,1.39,5.25,0,1.028,0,31,.668,-.138]
 let heroCam=[.39,1.37,5.05,0,1.024,0,31,.321,.203]
 let pot=[.61,1.21,4.46,0,1.13,0,33,.288,.28]
 let target={cover:deck,hall:home,hero:heroCam,pots:pot,select:[-.18,1.24,4.96,0,1.025,0,31.5,.318,.27]}[page]||deck
 let pos=target.slice()
 const s=filmTime,step=(a,b)=>cue(s,a,b)
 if(story<=2){
  // 先沿着灯口推入，再跟着小鱼平移，接住时才把焦点移到人脸上。
  let a=step(0,4.44),wind=step(3.72,5.62),pull=step(5.3,8.2),walk=step(7.21,11.43),head=step(10.84,14.95)
  const z=step(4.47,4.51)*(1-step(4.54,4.9))*.016*sin(42*s)
  let x=-1.104+.064*a-.049*wind+.19*pull+.497*walk+.096*head+phone*.186*pull*(1-walk)
  let y=1.084+.018*a-.015*wind+.362*pull+.024*walk+.072*head
  pos=[-1.632+.464*a-.191*wind+.506*pull+.295*walk+.209*head+z,1.578-.218*a-.116*wind+.267*pull+.149*walk+.01*head+z,2.704-.682*a+.238*wind+.634*pull-.463*walk-.28*head+phone*.13,
   x,y,.323+.125*walk-.148*head,27.4-1.9*a+2.98*pull+4.42*walk-3.1*head+phone*(31+pull*12-walk*12),.5,-.94-.165*walk+.061*head]
 }else if(story===3){
  // 贴近披风，稍侧退让出右肩与青花剑，后拉到与首页待机一致的机位。
  const f=smooth(u), drift=sin(pi*f)
  pos=[mix(-.29,deck[0],f)-.095*drift,mix(1.615,deck[1],f)+.046*drift,mix(2.98,deck[2],f),
       -.046*(1-f),mix(1.34,deck[4],f),0,mix(31,deck[6],f),mix(.555,deck[7],f),mix(3.095,deck[8],smooth(u/.68))]
 }
 if(story>=3){
  pos[7]=mix(pos[7],.5+(page==='cover'?-.066:0),phone)
  if(id===2&&page!=='cover'){pos[6]+=4;pos[4]+=.133}
  if(id===1&&page!=='cover'){pos[8]=page==='hall'?-.271:-.335;pos[4]+=.026;pos[6]+=2}
  if(id===0)pos[8]+=phone*(page==='cover'?.108:page==='hall'?.94:.454)
  if(id===0&&page==='cover')pos[8]-=mix(.166,.315,phone)
  if(page==='hall'&&id===0)pos[8]=mix(-.104,.121,phone)
  if((page==='hero'||page==='select')&&id===0)pos[8]=mix(-.166,.068,phone)
  pos[6]+=n*(page==='cover'||page==='hall'?9:22)
  // 取站姿握点至剑尖的投影范围。窄横屏为完整的青花剑留出边距。
  if(id===0&&(page==='hero'||page==='select')){
    pos[7]+=.026*smooth((1.75-ar)/.41)*(1-phone)
    pos[6]=Math.max(pos[6],2*Math.atan(.145/(Math.max(ar,1.05)*(pos[7]-.032)))*180/pi)
  }
  if(page==='cover')pos[4]+=.352*phone*(story===3?smooth(u):1)
  else if(page==='hall'){pos[4]-=.722*phone;pos[6]+=5*phone}
  else {pos[4]-=1.373*phone;pos[6]+=(id===2?13:7)*phone}
 }
 if(transition<1&&bank)pos=pos.map((x,i)=>mix(bank[i],x,smooth(transition)))
 if(transition===1)bank=pos.slice()
 cam.fov=pos[6];cam.position.set(pos[0],pos[1]+.008*sin(t*.75),pos[2]);cam.lookAt(pos[3],pos[4],pos[5])
 cam.aspect=ar;cam.updateProjectionMatrix()
 cam.projectionMatrix.elements[8]=1-2*pos[7]
 cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
 hero.visible=shade.visible=page!=='pots' && !window.__emptyBank
 hero.position.x=shade.position.x=story<3?(1-step(5.5,8.35))*max(1.165,(ar-1)*1.29):0
 let palm=V(-.18,1.31,.38)
 if(hero.visible){
  twist+=((angle||0)-twist)*(dt?1-Math.exp(-dt*11):1)
  palm=act(dt,pos[8]+twist,id,story<=2?step(7.55,10.25):0,false,page==="cover")||palm
 }
 const gust=action(s,t,palm,story,page,u)
 boat.position.y=-.421+.026*sin(t*1.31);boat.rotation.z=.023*sin(1.09*t)
 torch.visible=story>=3||story===0||story===1&&(u<.386||u>.427&&u<.51);dusk.visible=!torch.visible
 if(story===1)boat.rotation.z+=sin((u-.51)*24)*.061*(u>.51?Math.exp(-4*(u-.51)):0)
 torch.rotation.z=.21*sin(t*2.96);torch.rotation.y=.46
 water.uniforms.clock.value=t
 stalks.forEach((m,i)=>{m.rotation.z=.08*cos(t*1.81+i)})
 floating.forEach((p,i)=>{
  p.visible=story>=3||i>19
  let f=(t*(.042+.009*(i%5))+.38197*i)%1
  p.position.set(-4.4+((i*.7443)%1)*7.43+f*2.37+.34*cos(t+i),4.21-f*4.28,((i*.1734)%1)*5.55-3.54)
  p.rotation.set(i+t*1.61,f*9,t+i*61)
 })
 dots.forEach((p,i)=>{
  p.visible=story>=3&&i>=14
  let f=(t*(.075+.007*(i%6))+i*.3213)%1
  p.position.set(i<14?-3.211+.21*sin(t+i)*f:4.26*sin(i*3.6)+f*.48,f*(i<14?1.47:3.19)+(i<14?.71:.081),i<14?-.54:3.07*cos(i*.67)-1.41)
  p.scale.setScalar((i<14?.007:.011)*sin(pi*f))
 })
 birds.forEach(({p,a,b},i)=>{
  let f=(t*.022+.914-i*.011+10)%1
  p.position.set(18*f-10,4.75+sin(t*.49+i)*.324+.25*(i%4),-11-.64*i)
  a.rotation.z=.59*sin(t*4+i);b.rotation.z=-a.rotation.z
 })
 const inspect=page==='hero'||page==='pots'||page==='select'
 blur.uniforms.focus.value=inspect?.81:page==='hall'?.39:story<3?.34+gust*.66:.091
 blur.uniforms.look.value=0
 blur.uniforms.sigma.value=(inspect?4.66:story<3?7.7:page==='hall'?1.56:story===3?.947+1.75*(1-smooth(u)):.947)*view.height/720
 renderer.autoClear=true;renderer.setRenderTarget(sheet);renderer.render(scene,cam)
 renderer.setRenderTarget(null);renderer.render(quadScene,quadCam)
 renderer.autoClear=false;renderer.clearDepth();if(!window.__emptyBank)renderer.render(portrait,cam)
}
return {draw,fit,scenery(){
  draw(1,'pots',4,0,.001,0,1,0)
  const snapshot=view.toDataURL('image/jpeg',.89)
  document.querySelector('#stage').style.setProperty('--courtyard-view','url("'+snapshot+'")')
 }}
}


