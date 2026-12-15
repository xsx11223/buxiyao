import * as T from 'three';

// 中秀渡的四关共用同一张原画和相机。只重绘岸边以下的水，不碰船、缆绳、柳树和码头。
// uBg 来自瓷器补光，已经是显示用的色值，不再做一次色调映射。
function river(scene) {
  const mat = new T.ShaderMaterial({
    transparent:true, depthWrite:false, toneMapped:false,
    uniforms:{uBg:{value:null},uTime:{value:0},uRain:{value:0}},
    vertexShader:`
      varying vec2 v;
      void main(){
        v=vec2(uv.x, .28*uv.y);
        gl_Position=vec4(position.x,position.y-.72,.99999,1.);
      }`,
    fragmentShader:`
      uniform sampler2D uBg;
      uniform float uTime,uRain;
      varying vec2 v;
      float band(float lo,float hi,float x){
        return smoothstep(lo-.008,lo,x)*(1.-smoothstep(hi,hi+.008,x));
      }
      void main(){
        vec2 p=vec2(v.x,1.-v.y);
        float edge=.747+.088*band(.293,.366,p.x);
        float hull=1.-smoothstep(.98,1.12,length((p-vec2(.45,.773))/vec2(.084,.057)));
        float moor=band(.36,.409,p.x)*(1.-smoothstep(.786,.808,p.y));
        edge+=smoothstep(.83,.98,p.x)*.131;
        float wet=smoothstep(edge,edge+.018,p.y)*(1.-max(hull,moor));
        if(wet<.002) discard;
        // 三组行进波叠加，法线决定倒影的折射和斜射日光的明暗。
        float t=uTime;
        float wind=sin(29.*p.x-18.*p.y+t*.84);
        vec3 phase=vec3(47.*p.x+215.*p.y-t*2.83+wind,
                        -84.*p.x+356.*p.y+t*3.27+wind*.76,
                        113.*p.x+534.*p.y-t*4.1);
        vec3 a=cos(phase);
        float slope=dot(a,vec3(.49,.33,.18));
        vec2 offset=vec2((a.x-a.y)*.00099,slope*.0041)*(1.+uRain*.36);
        vec3 c=texture2D(uBg,v+offset*wet).rgb;
        float sun=pow(max(0.,slope),12.)*(.54+.46*wind);
        c+=vec3(.86,1.,.91)*slope*.021 + vec3(1.,.95,.75)*sun*.44;
        gl_FragColor=vec4(c,wet*.87);
      }`
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(2,.56),mat);
  mesh.frustumCulled=false; mesh.renderOrder=-100; mesh.visible=false;
  scene.add(mesh);
  return mesh;
}

const TAU=2*Math.PI, sin=Math.sin, cos=Math.cos, frac=t=>t-Math.floor(t);
function glow(ctx,x,y,r,hot,rim) {
  const g=ctx.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,hot);g.addColorStop(.44,rim);g.addColorStop(1,'rgba(255,156,61,0)');
  ctx.fillStyle=g;ctx.fillRect(x-r,y-r,r*2,r*2);
}
function kiln(g,t,spring,finale) {
  const heat=.67+.13*sin(6*t)+.08*sin(14*t)+.1*cos(9.6*t);
  g.save();g.translate(spring?1117:1348,spring?166:299);
  if(!spring)g.scale(.49,.68);
  g.globalCompositeOperation='lighter';
  g.globalAlpha=heat;glow(g,0,-7,finale?108:77,'#ffcd7466','#ff6c1e26');
  g.save();g.translate(-6,18);g.scale(1,.29);
  glow(g,0,0,finale?110:86,'#ffbb5580','#ff8e2229');g.restore();
  for(let i=0;i<7;i++){
    const x=(i-3)*6.1, d=i*9.4, side=sin(6.9*t+d)*4.5+sin(11.2*t+i)*2;
    const h=9+(.55+.45*sin(7*t+d))*(28-5*Math.abs(i-3));
    g.beginPath();g.moveTo(x-5,4);
    g.bezierCurveTo(x-8,-h*.34,x+side+3,-h*.68,x+side,-h);
    g.bezierCurveTo(x+side-3,-h*.62,x+9,-h*.32,x+5,4);
    g.fillStyle=i%2?'#ffe9a3ad':'#ff8a23bd';g.fill();
  }
  for(let i=0;i<(finale?19:9);i++){
    const u=frac(i*.913+t/(1.04+i%5*.32)),x=cos(i*11.3)*18+u*sin(5*u+i)*11;
    g.globalAlpha=sin(u*Math.PI)*.88;
    g.fillStyle='#fff0a1';g.fillRect(x,-u*(44+i%4*13),1.4,2.6);
  }
  g.restore();
}

// 逐节沿弧线挂叶，靠近根部几乎静止，风在枝尾才带出明显摆幅。
function willow(g,t) {
  for(let i=0;i<13;i++){
    const phase=i*2.8, x0=1448+i*13, y0=540+34*cos(i*.41);
    const swing=sin(1.47*t+i*.38)*8+sin(2.57*t+i*.22)*4;
    const len=98+sin(phase)*29+i*2;
    let x=x0,y=y0;
    g.strokeStyle='rgba(100,119,32,.65)';g.lineWidth=1.25;
    for(let j=1;j<=12;j++){
      const u=j/12, nx=x0-40*(1-(1-u)**3)+swing*u*u+sin(t*2.8+u*5+phase)*u*3, ny=y0+len*u;
      g.beginPath();g.moveTo(x,y);g.lineTo(nx,ny);g.stroke();
      x=nx;y=ny;
      g.save();g.translate(x,y);g.rotate((j%2?.39:-.39)+.41*(1-u)-swing*u*.013);
      const w=(j%3+1)*.5+1,h=13+4*sin(j*1.4+phase);
      g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(w,h*.42,0,h);g.quadraticCurveTo(-w*1.5,h*.51,0,0);
      g.fillStyle=['#afb94b','#84952e','#c3c852','#67792c'][(i+j)%4];g.fill();
      g.restore();
    }
  }
}
function petals(g,t,spring,bamboo) {
  for(let i=0;i<(spring?16:8);i++){
    const u=frac(i*.618+t/(5.3+i%5*.62)),a=TAU*u+i*7.91;
    const x=(spring?499+frac(.313*i)*262:27+frac(.313*i)*262)+u*95+sin(a)*19+u*sin(t*2)*8;
    const y=(spring?15:686)+u*(116+13*(i%7))+cos(a*2)*5;
    g.save();g.translate(x,y);g.rotate(a+.5*cos(a));
    g.globalAlpha=Math.min(1,u*6,(1-u)*3.6);
    g.scale(1,.25+.75*Math.abs(sin(a*1.9)));
    g.beginPath();g.moveTo(-4,0);g.quadraticCurveTo(3,-6,5,-1);g.lineTo(3,0);g.lineTo(4,2);g.quadraticCurveTo(1,5,-4,0);
    g.fillStyle=spring?(i%2?'#ffd5d4':'#f6949b'):'#aa2030';g.fill();g.restore();
  }
  if(bamboo)for(let i=0;i<8;i++){
    const u=frac(t/(6+i*.24)+i*.62);
    g.save();g.translate(1562+sin(i*17)*63-155*u+sin(u*8+i)*29,u*(157+i*22));g.rotate(2*u+sin(t+i));
    g.globalAlpha=.86*sin(Math.PI*u);
    g.fillStyle=i%2?'#a5b947':'#78893a';
    g.beginPath();g.moveTo(-9,0);g.quadraticCurveTo(1,-6,11,0);g.quadraticCurveTo(-4,3,-9,0);g.fill();g.restore();
  }
}
function ripples(g,t,rain) {
  // 涟漪长轴沿岸，环心在同一次落水后固定。由水面法线产生的细碎反光另由 river 计算。
  const count=5+Math.round(13*rain);
  for(let i=0;i<count;i++){
    const cycle=t/(3.9+i%3*.7)+i*.67,u=frac(cycle);
    const n=Math.floor(cycle)+i*97;
    if(u>.68)continue;
    const x=(i%3!==1?47:928)+frac(n*.2389)*396,y=697+frac(n*.732)*169;
    g.save();g.translate(x,y);g.scale(1,.31);
    g.strokeStyle='#f5ffdf';g.lineWidth=1.45;
    for(const v of [u,u-.122]){
      if(v<=0)continue;
      g.globalAlpha=.48*(1-v/.68)**2;g.beginPath();g.arc(0,0,48*Math.sqrt(v),0,TAU);g.stroke();
    }
    g.restore();
  }
}
export function courtyard(wash,levelId,scene,pfx) {
  if(matchMedia('(prefers-reduced-motion: reduce)').matches || window.BXY?.UI?.reduced === true)
    return {pause(){},update(){},rain(){},destroy(){}};
  const spring=levelId.startsWith('2-'),finale=levelId==='2-4';
  const water=spring?river(scene):null;
  const canvas=document.createElement('canvas');
  canvas.width=1600; canvas.height=900;
  canvas.style.cssText='position:absolute;width:100%;height:100%;inset:0;pointer-events:none';
  const host=document.createElement('div');
  host.className='bx-atmosphere';host.setAttribute('aria-hidden','true');host.append(canvas);
  wash.before(host);
  const g=canvas.getContext('2d');
  let t=0,prev=-1,paused=false,rain=0;
  // 和战斗共用时钟回调，环境以真实速度运动，倍速不改变风速。
  return {
    pause(v){paused=v;},
    rain(v){rain=v;},
    update(dt){
      if(paused)return;
      t+=dt;
      const rainLevel=Math.max(levelId==='2-2' ? .32 : 0,Math.min(1,rain));
      if(water && pfx.backgroundTexture){
        const u=water.material.uniforms;
        u.uBg.value=pfx.backgroundTexture;u.uTime.value=t;u.uRain.value=rainLevel;
        water.visible=true;
      }
      if(t-prev<1/32)return;
      prev=t;g.clearRect(0,0,1600,900);
      kiln(g,t,spring,finale);petals(g,t,spring,levelId==='2-3');
      if(spring){
        willow(g,t);ripples(g,t,rainLevel);
        if(levelId==='2-2')for(let i=0;i<12;i++){
          const v=frac(t/(1.1+i%3*.4)+i*.83);
          if(v>.34)continue;
          const y=51+v*v*620;
          g.fillStyle='#d8f6ffab';g.fillRect(69+i*31+v*9,y,1,2+v*16);
        }
        if(finale)for(let i=0;i<16;i++){
          const x=58+frac(i*.382)*365+21*sin(t+i),y=481+132*frac(i*.716)+15*cos(.75*t+i*2);
          const life=Math.max(0,sin(t*1.55+i*12.1));
          if(life>.04){g.globalAlpha=life;glow(g,x,y,8,'#fffbc2','#faff731d');g.globalAlpha=1;}
        }
      }else{
        const n=levelId==='1-1'?18:levelId==='1-2'?33:58;
        for(let i=0;i<n;i++){
          const u=frac(t/(10+i%11)+.721*i),x=1700*frac(i*.412)-123+111*u+17*sin(t*.86+i);
          g.fillStyle=i%2?'#ffffffae':'#fcfaff78';
          g.beginPath();g.arc(x,u*908-4,.96+i%3*.54,0,TAU);g.fill();
        }
      }
    },
    destroy(){
      if(water){scene.remove(water);water.material.dispose();water.geometry.dispose();}
      host.remove();canvas.width=canvas.height=1;
    }
  };
}


// 雪地用深色衬线，砖路用金色内沿。只在选卡期间显示。
export function deploymentTile() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const g=canvas.getContext('2d');
  g.beginPath();g.roundRect(8,8,112,112,13);
  g.fillStyle='rgba(29,72,80,.35)';g.fill();
  for(const [stroke,width] of [['#17363f',7],['#ffe4a3',3.5]]){
    g.lineWidth=width;g.strokeStyle=stroke;g.stroke();
  }
  g.lineCap='round';g.beginPath();
  g.moveTo(51,64);g.lineTo(77,64);g.moveTo(64,51);g.lineTo(64,77);
  g.strokeStyle='#18353e';g.lineWidth=10;g.stroke();
  g.strokeStyle='#fff2c6';g.lineWidth=5;g.stroke();
  const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;
  return new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,toneMapped:false});
}
