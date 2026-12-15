// 格位都留在窑里。试走火路用四邻域，找下一手则在整盘合法排布里做广度优先搜索。
(function (scope) {
  "use strict";
  const W=7,H=5, inlet=14,outlet=20;
  const key=(x,y)=>y*W+x, x=n=>n%W, y=n=>Math.floor(n/W);
  function read(plan) {
    const pillars=[], ids=new Map();
    plan.join('').split('').forEach((c,i)=>{
      if(c==='#')pillars.push(i);
      else if(c!=='.'){
        if(!ids.has(c))ids.set(c,[]);
        ids.get(c).push(i);
      }
    });
    const pieces=[...ids].sort().map(([id,cells])=>{
      const step=cells[1]-cells[0];
      if(![W,1].includes(step)||cells.some((n,i)=>n!==cells[0]+i*step||step===1&&y(n)!==y(cells[0])))throw Error('检查瓦座方向 '+id);
      return {id,step,length:cells.length,start:cells[0]};
    });
    return {pieces,pillars,pos:pieces.map(p=>p.start)};
  }
  function occupancy(b,pos=b.pos){
    const occ=new Int8Array(W*H);
    for(const k of b.pillars)occ[k]=-1;
    for(let i=0;i<pos.length;i++){
      const p=b.pieces[i];
      for(let j=0;j<p.length;j++)occ[pos[i]+j*p.step]=i+1;
    }
    return occ;
  }
  function span(b,i,pos=b.pos,occ=occupancy(b,pos)){
    const {step,length}=b.pieces[i],a=pos[i],last=a+step*(length-1);
    let lo=0,hi=0;
    const edge=step===1?x(a):y(a),max=(step===1?W:H)-edge-length;
    while(lo>-edge&&!occ[a+(lo-1)*step])lo--;
    while(hi<max&&!occ[last+(hi+1)*step])hi++;
    return [lo,hi];
  }
  function flow(b,pos=b.pos){
    const occ=occupancy(b,pos), open=[inlet], prev=new Int8Array(W*H).fill(-2);
    if(occ[inlet])return {path:[],clear:false};
    prev[inlet]=-1;
    let best=inlet;
    function add(n,i){if(!occ[n]&&prev[n]===-2){prev[n]=i;open.push(n);}}
    for(let j=0;j<open.length;j++){
      const n=open[j],r=y(n),c=x(n);
      if(c>x(best)||(c===x(best)&&Math.abs(r-2)<Math.abs(y(best)-2)))best=n;
      if(n===outlet)break;
      if(c<W-1)add(n+1,n);
      if(r>0)add(n-W,n);
      if(r<H-1)add(n+W,n);
      if(c)add(n-1,n);
    }
    const path=[];
    for(let k=best;k!==-1;k=prev[k])path.push(k);
    return {path:path.reverse(),clear:best===outlet};
  }
  // 每次沿长边可挪任意格，一次算一手。即时重算，允许不同解法、退回、反向试探。
  function solve(b,start=b.pos,goal=f=>f.clear){
    if(goal(flow(b,start)))return [];
    const q=[{v:start,list:[]}],seen=new Set([start.join('.')]);
    for(let h=0;h<q.length;h++){
      const {v,list}=q[h],occ=occupancy(b,v);
      for(let i=0;i<v.length;i++){
        const [lo,hi]=span(b,i,v,occ);
        for(let k=1;k<=Math.max(-lo,hi);k++)for(const delta of [-k,k]){
          if(delta<lo||delta>hi)continue;
          const p=v.slice();p[i]+=b.pieces[i].step*delta;
          const sig=p.join('.');
          if(seen.has(sig))continue;
          seen.add(sig);
          const seq=list.concat({i,delta});
          if(goal(flow(b,p)))return seq;
          q.push({v:p,list:seq});
        }
      }
    }
    return null;
  }
  scope.FirePath={read,occupancy,span,flow,solve,W,H,key,x,y};
})(typeof module==='object' ? module.exports : window);

// 俯视窑膛。窑位、火路、触摸命中共用同一个正交投影。
(function(){
'use strict';
const F=window.FirePath,{x,y,W,H}=F, clamp=t=>Math.min(1,Math.max(0,t));
const sx=163,sy=115,cx=i=>800+(i-3)*sx,cy=j=>455+(j-2)*sy;
const coord=n=>[cx(x(n)),cy(y(n))],start=[94,464],exit=[1515,459];
const mix=(a,b,t)=>a+(b-a)*t;
const TWO=Math.PI*2;
function plate(b,i,pos=b.pos,delta=0){
  const {length,step}=b.pieces[i],h=step===1,off=(length-1)/2+delta;
  return {x:cx(x(pos[i])+(h?off:0)),y:cy(y(pos[i])+(h?0:off)),
    w:sx*(h?length:1)-14,h:sy*(h?1:length)-8,horiz:h};
}
function clampDelta(b,i,d){
  const [a,z]=F.span(b,i);return Math.min(z,Math.max(a,d));
}
// 固定采样距离，避免明火在拐弯处忽快忽慢。
function trace(flow){
  const route=flow.path;
  let cut=route.length;
  if(!flow.clear){
    let best=-999;
    route.forEach((n,j)=>{
      const score=x(n)-Math.abs(y(n)-2)*.94;
      if(score>best){best=score;cut=j+1;}
    });
  }
  const pts=[start,[185,455],...route.slice(0,cut).map(coord)];
  if(flow.clear)pts.push([1400,455],exit);
  else {
    const a=pts[pts.length-1],step=Math.min(80,1440-a[0]);
    pts.push([a[0]+step,a[1]]);
  }
  const p=[start];
  const add=([a,b])=>{const [u,v]=p[p.length-1],n=Math.ceil(Math.hypot(a-u,b-v)/6);
    for(let j=1;j<=n;j++)p.push([mix(u,a,j/n),mix(v,b,j/n)]);};
  for(let i=1;i<pts.length-1;i++){
    const c=pts[i],a=pts[i-1],b=pts[i+1],towards=d=>c.map((k,j)=>mix(k,d[j],.36));
    const s=towards(a),e=towards(b); add(s);
    for(let j=1;j<=10;j++){const t=j*.1;add(c.map((v,k)=>mix(mix(s[k],v,t),mix(v,e[k],t),t)));}
  }
  add(pts.at(-1));return p;
}
function surface(w=1600,h=900){const t=document.createElement('canvas');t.width=w;t.height=h;return t;}
function oval(c,x,y,w,h,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,TWO);c.fill();
}
function panel(c,x,y,w,h,r,fill,line,lw=1){
  c.beginPath();c.roundRect(x,y,w,h,r);
  if(fill){c.fillStyle=fill;c.fill();}
  if(line){c.lineWidth=lw;c.strokeStyle=line;c.stroke();}
}
function makeHalo(color){
  const a=surface(128,128),c=a.getContext('2d'),g=c.createRadialGradient(64,64,0,64,64,64);
  for(let [t,v] of [[0,1],[.16,.77],[.44,.32],[.75,.065],[1,0]])g.addColorStop(t,'rgba('+color+','+v+')');
  c.fillStyle=g;c.fillRect(0,0,128,128);return a;
}
const amber=makeHalo('255,96,7'),sun=makeHalo('255,206,67'),mist=makeHalo('91,218,227'),shade=makeHalo('16,4,2');
function spot(c,b,x,y,w,h,op){
  c.globalAlpha=clamp(op);c.drawImage(b,x-w,y-h,w*2,h*2);c.globalAlpha=1;
}
function arrow(c,x,y,angle,size,color){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size/24,size/24);
  c.beginPath();c.moveTo(-10,-12);c.lineTo(9,0);c.lineTo(-10,12);c.lineTo(-5,0);c.closePath();
  c.fillStyle=color;c.fill();c.restore();
}
function stone(c,w,h,hot){
  const top=-h/2,left=-w/2;
  const g=c.createLinearGradient(left,top,left+w,top+h);
  ['#60605a','#424040','#272830','#302626'].forEach((k,i)=>g.addColorStop(i/3,k));
  c.save();
  c.shadowColor='#190601ed';c.shadowBlur=17;c.shadowOffsetX=6;c.shadowOffsetY=11;
  panel(c,left,top+8,w,h,24,'#251614','#300f09',2);c.restore();
  panel(c,left,top+4,w,h,24,'#5e3c29','#b47337',1.6);
  panel(c,left,top,w,h,24,g,hot?'#fff9b1':'#e3ad64',hot?4:2.5);
  panel(c,left+5,top+5,w-10,h-10,19,null,'#f2bd788f',1.7);
  for(let dx of [-1,1])for(let dy of [-1,1]){
    oval(c,dx*(w/2-15),dy*(h/2-15),3,2.7,'#d6a75d');
  }
}
function staticFloor(b,jar){
  const a=surface(),c=a.getContext('2d');
  // 匣座间的浅灰落位印。只在选定时亮出可以到达的印位。
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const px=cx(i),py=cy(j);
    panel(c,px-sx*.464,py-sy*.45,sx*.928,sy*.90,18,'#2f121127','#efbe7e40',1.3);
    c.save();c.translate(px,py);c.scale(1,.74);c.rotate(.7854);
    c.fillStyle='#f5c48459';c.fillRect(-4,-4,8,8);c.restore();
  }
  for(let k of b.pillars){
    const [px,py]=coord(k);
    spot(c,shade,px+12,py+31,106,65,.98);
    c.save();c.translate(px,py);
    oval(c,0,14,62,43,'#230c08');
    c.filter='brightness(0.55) saturate(1.05)';
    for(let m=0;m<2;m++)c.drawImage(jar,-60,-48-m*17,120,103);
    c.filter='none';
    oval(c,0,-26,39,25,'#481b0e5e');
    c.fillStyle='#f3b87476';c.font='34px YaoBrush,KaiTi';c.textAlign='center';c.textBaseline='middle';
    c.fillText('窑',0,-24);c.restore();
  }
  return a;
}
// 一个窑托放一件坯，两端的箭头只代表滑动方向。少装时保留空托。
function groupImage(b,i,jar,bright,ware){
  const box=plate(b,i),hor=box.horiz,main=ware?.main;
  const a=surface(box.w+80,box.h+90),c=a.getContext('2d');
  c.translate(a.width/2,a.height/2);
  stone(c,box.w,box.h,bright);
  if(bright||main){
    c.save();c.shadowColor=main?'#ff9332':'#ffeb80';c.shadowBlur=18;
    panel(c,-box.w/2-1,-box.h/2-1,box.w+2,box.h+2,25,null,bright?'#fff1a1':'#ffbd59',bright?5:3);c.restore();
  }
  if(ware){
    spot(c,shade,8,15,80,58,.95);
    c.drawImage(jar,-61,-48,122,102);
    oval(c,0,-7,54,43,'#27130eec');oval(c,0,-7,49,39,ware.color+'66');
    c.beginPath();c.ellipse(0,-7,53,43,0,0,TWO);c.strokeStyle='#ffdb9a';c.lineWidth=2;c.stroke();
    const img=ware.img;
    if(img.naturalWidth){
      const scale=Math.min(88/img.naturalWidth,78/img.naturalHeight);
      c.save();c.shadowColor='#0b0e16';c.shadowBlur=7;c.shadowOffsetY=3;
      c.drawImage(img,-scale*img.naturalWidth/2,-9-scale*img.naturalHeight/2,scale*img.naturalWidth,scale*img.naturalHeight);c.restore();
    }
    c.save();c.translate(-box.w/2+21,-box.h/2+20);c.rotate(-.09);
    panel(c,-17,-17,34,34,5,main?'#af3925':'#132237',main?'#ffda84':'#b69d72',1.6);
    c.fillStyle='#ffebbd';c.font='bold 23px YaoKai,KaiTi';c.textAlign='center';c.textBaseline='middle';
    c.fillText(main?'主':'一二三四'[i],0,1);c.restore();
  }else{
    c.font='26px YaoKai,KaiTi';c.textAlign='center';c.fillStyle='#e5d8c0';c.fillText('空托',0,9);
  }
  for(const dir of [-1,1]){
    c.save();c.translate(dir*(hor?109:0),dir*(hor?0:78));
    oval(c,0,0,22,22,'#bca273');oval(c,0,0,20,20,hor?'#153835':'#142238');
    arrow(c,0,0,(hor?0:Math.PI/2)+(dir<0?Math.PI:0),25,'#fff4cc');c.restore();
  }
  return a;
}
function fireMark(c,n,t,lit){
  const [x,y]=coord(n),p=.5+.5*Math.sin(4*t);
  c.save();c.translate(x,y);spot(c,sun,0,0,94,82,.36+.21*p);
  c.save();c.rotate(Math.PI*.25);panel(c,-28,-28,56,56,9,'#85291a',lit?'#fff7c1':'#ffb840',3);
  panel(c,-23,-23,46,46,6,null,'#f58d39',1.8);c.restore();
  c.fillStyle='#fff3ba';c.font='41px YaoBrush,KaiTi';c.textAlign='center';c.textBaseline='middle';c.fillText('火',0,3);
  c.restore();
}
function renderOptions(c,b,index,hint,clock,mark){
  if(index<0)return;
  const p=b.pieces[index],hor=p.step===1;
  const [lo,hi]=F.span(b,index),[px,py]=coord(b.pos[index]),f=.5+.5*Math.sin(clock*4.2);
  const mid=plate(b,index);
  c.save();
  for(let i=lo;i<=hi;i++){
    if(i===0||hint&&hint.delta!==i)continue;
    const dx=i>0?i+1:i,xx=px+(hor?dx*sx:0),yy=py+(hor?0:dx*sy);
    c.setLineDash([10,7]);c.lineDashOffset=-clock*18;
    panel(c,xx-71,yy-48,142,96,21,mark===i?'#ffd254aa':'#ffcd5430','#ffe7a0',3);
    c.setLineDash([]);
    arrow(c,xx,yy,(hor?0:Math.PI/2)+(i>0?0:Math.PI),30+f*5,'#ffefae');
  }
  if(!lo&&!hi){
    c.strokeStyle='#ff9261';c.lineWidth=5;c.lineCap='round';
    for(let j of [-1,1]){
      c.save();c.translate(mid.x,mid.y);if(!hor)c.rotate(Math.PI/2);
      c.beginPath();c.moveTo(j*(hor?158:113),-21);c.lineTo(j*(hor?158:113),21);c.stroke();c.restore();
    }
  }
  if(hint){
    const d=hint.delta;
    const k=hor?sx:sy;
    c.translate(mid.x,mid.y);c.rotate((hor?0:Math.PI/2)+(d>0?0:Math.PI));
    let l=(Math.abs(d)+.5)*k;
    c.strokeStyle='#fff0aa';c.shadowColor='#ff7500';c.shadowBlur=10;c.lineCap='round';c.lineWidth=6;
    c.beginPath();c.moveTo(k*.82,0);c.lineTo(l-30,0);c.stroke();
    arrow(c,l-17+f*12,0,0,45,'#fff6b4');
  }
  c.restore();
}

// 将通路展成带状坐标。每个像素记录路程与法向距离，用来驱动沿弯道前进的焰锋和向上飘散的热流。
function blaze(line){
  const s=.43,w=Math.round(1600*s),h=Math.round(900*s);
  const layer=surface(w,h),c=layer.getContext('2d'),frame=c.createImageData(w,h),pix=frame.data;
  const dist=new Float32Array(w*h).fill(1e5),at=new Float32Array(w*h),height=new Float32Array(w*h);
  line.forEach(([x,y],i)=>{
    x*=s;y*=s;
    for(let v=Math.max(0,Math.floor(y-64));v<=Math.min(h-1,y+29);v++)
      for(let u=Math.max(0,Math.floor(x-39));u<=Math.min(w-1,x+39);u++){
        const k=v*w+u,dy=(v-y),dx=(u-x),d=dx*dx+dy*dy*(dy>0?1.3:.47);
        if(d<dist[k]){
          dist[k]=d;at[k]=i/(line.length-1);height[k]=-dy;
        }
      }
  });
  const selected=[];for(let i=0;i<dist.length;i++)if(dist[i]<1330){dist[i]=Math.sqrt(dist[i]);selected.push(i);}
  const noise=new Float32Array(65536);
  let seed=12;
  for(let i=0;i<noise.length;i++)noise[i]=((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const N=(x,y)=>{
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j,k=(i+256*j)&65535;
    return mix(mix(noise[k],noise[(k+1)&65535],a),mix(noise[(k+256)&65535],noise[(k+257)&65535],a),b);
  };
  return (ctx,t,head,power)=>{
    for(let idx=0;idx<selected.length;idx++){
      let k=selected[idx],p=k*4,f=head-at[k];
      if(f<-.04){pix[p+3]=0;continue;}
      const u=k%w,v=(k-u)/w,off=height[k],n=N(.079*u-3*t,.034*v+3.9*t);
      const m=.59*n+.29*N(.199*u+1.6*n-2*t,.083*v+6*t)+.12*N(.45*u,.16*v+9*t);
      const a=clamp(1.14-dist[k]/29+(m-.51)*1.28+Math.max(0,off)*(.018*n-.009)-.55*clamp(-f*27));
      pix[p]=Math.min(255,a*810);pix[p+1]=245*a*a;pix[p+2]=159*a*a*a*a;
      pix[p+3]=255*clamp((f+.04)*26)*clamp(a*2.45);
    }
    c.putImageData(frame,0,0);
    ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=Math.min(.78,power);
    ctx.drawImage(layer,0,0,1600,900);ctx.restore();
  };
}
function stream(c,points,time,head,heat){
  c.save();c.globalCompositeOperation='lighter';
  const n=points.length,end=Math.min(n-1,Math.round(head*(n-1))),last=points[end];
  const t=time;
  for(let j=0;j<=end;j+=6){
    let [a,b]=points[j];
    spot(c,amber,a,b,95+50*heat,47+105*heat,.25+.12*heat+.065*Math.sin(j*.28-t*7));
  }
  c.lineCap='round';c.lineJoin='round';
  for(let j=0;j<5;j++){
    c.beginPath();
    for(let i=0;i<=end;i++){
      const pt=points[i],k=points[Math.min(n-1,i+1)],m=points[Math.max(0,i-1)];
      const angle=Math.atan2(k[1]-m[1],k[0]-m[0]),
      offset=(j===0?0:1)*((j-2.5)*5.6+5*Math.cos(i*.102-t*4+j*1.5)+3*Math.sin(i*.226-t*4+j))*(1+.65*heat);
      c.lineTo(pt[0]-Math.sin(angle)*offset,pt[1]+Math.cos(angle)*offset);
    }
    c.lineWidth=j===0?5.7:2.25;c.strokeStyle=j===0?'#ffb335dc':'#f9932b91';c.stroke();
  }
  for(let j=0;j<66;j++){
    const u=(t*(.26+.019*(j%7))+j*.618)%1, [x,y]=points[Math.floor(end*u)];
    spot(c,j%3?sun:amber,x+6*Math.sin(j+t*4),y+13*Math.cos(1.74*j+u*7),j%3?7:24,j%3?5:18,.44+.41*Math.sin(u*Math.PI));
  }
  spot(c,sun,...last,47,35,.63);
  if(heat<.01 && end)arrow(c,last[0]+3,last[1],0,31,'#ffe484');
  if(heat>.01)for(let i=0;i<180;i++){
    const q=(time*(.58+.06*(i%13))+i*.7367)%1,[x,y]=points[Math.floor(end*((i*.618)%1))];
    const px=x+q*(26*Math.sin(i*47+q*4)+38),py=y+12-q*(65+78*(i%11)/11);
    spot(c,i%4?sun:amber,px,py,3+i%4,5+i%6,(1-q)*heat);
  }
  c.restore();
}
function air(c,t,done,heat){
  c.save();c.globalCompositeOperation='lighter';
  const f=.5+.5*Math.sin(4*t);
  spot(c,amber,100,448,220,198,.33+.23*f);
  spot(c,sun,82,452,102,132,.37+.09*Math.cos(7*t));
  if(done){
    spot(c,amber,1512,462,184,210,.75);spot(c,sun,1511,458,69,86,.66);
  }else{
    spot(c,mist,1518,446,104,107,.51+f*.24);
    for(let j=0;j<3;j++)arrow(c,1436+26*j,458,0,19+j*2,'rgba(255,242,186,'+(.55+.25*Math.sin(t*4-j))+')');
  }
  for(let i=0;i<56;i++){
    const p=(t*(.28+.031*(i%9))+i*.893)%1,x=85+p*165+Math.cos(i*38+4*p)*51,y=480-p*(116+i%5*45);
    spot(c,i%3?amber:sun,x,y,3+i%5,6+i%7,(1-p)*.77);
  }
  c.restore();
}
function chamber(canvas,jar,b,wares,stamp){
  const c=canvas.getContext('2d'),floor=staticFloor(b,jar),groups=b.pieces.map((p,i)=>[groupImage(b,i,jar,false,wares[i]),groupImage(b,i,jar,true,wares[i])]);
  let pathKey='',line,flame;
  return ({t,pos,selected=-1,hover=-1,hint=null,offset=0,mark=0,firing=false,head=0,power=0,fade=1,enter=1})=>{
    c.clearRect(0,0,1600,900);
    const f=F.flow(b,pos),s=f.path.join('.');
    if(s!==pathKey){pathKey=s;line=trace(f);flame=null;}
    const burning=firing&&power>.001;
    c.save();c.globalAlpha=enter;c.drawImage(floor,0,0);
    c.restore();
    if(enter>.6){
      air(c,t,f.clear&&(!firing||head>.93),power);
      if(fade>0&&!firing)stream(c,line,t,1,0);
    }
    if(!firing)fireMark(c,stamp,t,f.clear&&f.path.includes(stamp));
    const idx=hint?hint.i:selected;
    if(!firing)renderOptions(c,b,idx,hint,t,mark);
    for(const i of [...groups.keys()].sort((a,b)=>Number(a===idx)-Number(b===idx))){
      const lift=(i===idx&&!firing?7:0)+(1-enter)*42,hot=i===idx||(!firing&&i===hover);
      const a=plate(b,i,b.pos,i===selected?offset:0),sp=groups[i][hot?1:0];
      c.save();
      if(hot){c.shadowBlur=16+6*Math.cos(t*5);c.shadowColor='#ffa627a0';}
      c.globalAlpha=enter;c.drawImage(sp,a.x-sp.width/2,a.y-sp.height/2-lift);c.restore();
    }
    if(!firing&&F.occupancy(b,pos)[stamp]){
      const [x,y]=coord(stamp);
      c.save();c.translate(x+54,y-30);c.scale(.69,.69);c.translate(-x,-y);
      fireMark(c,stamp,t,false);c.restore();
    }
    if(burning){
      if(!flame)flame=blaze(line);
      flame(c,t,head,power);
      c.save();c.globalCompositeOperation='lighter';
      for(let i=0;i<line.length*head;i+=15){
        const [x,y]=line[i];spot(c,amber,x,y,221,187,power*(.31+.06*Math.cos(t*7+i)));
      }
      c.restore();stream(c,line,t,head,power);
    }
    if(fade<1){c.save();c.globalAlpha=1-fade;c.fillStyle='#090e1b';c.fillRect(0,0,1600,900);c.restore();}
  };
}
window.KilnChamber={chamber,sx,sy,plate,coord,clampDelta,spot,sun,amber,shade,oval};
})();

// 不熄窑 · 留火路。试烧共用挑坯、定釉、编队及瓷器数据，仅战斗版加载战场。
(() => {
'use strict';
const {UI,Save:S,Porcelain:P,Firing:R}=BXY;
const K=window.KilnChamber,F=window.FirePath;
const maps=[
 ['#..CC.#','..A.B..','..A.B..','..#DD..','#.#...#'],
 ['#..CC.#','...A..#','...A.B.','...#.B.','#DD...#'],
 ['#CC..##','..A.B..','..A#B..','.DD#...','#.....#']
];
const clamp=t=>Math.min(1,Math.max(0,t)),smooth=t=>(t=clamp(t),t*t*(3-2*t)),range=(t,a,b)=>smooth((t-a)/(b-a));
const sigil=t=>'<i class="stamp">'+t+'</i>';
const icons={
 back:'M15 5l-7 7 7 7',go:'M4 12h16m-7-7 7 7-7 7',close:'M6 6l12 12M6 18 18 6',
 undo:'M8 4L3 9l5 5M3 9h11a5 5 0 0 1 0 10H9',
 sound:'M3 9h4l5-4v14l-5-4H3Zm13-1q4 4 0 8m3-11q6 7 0 14',
 mute:'M3 9h4l5-4v14l-5-4H3Zm13 1 5 5m0-5-5 5',
 help:'M12 6Q7 3 2 5v14q6-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 lamp:'M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 4-4 5-4 9Zm1 4h4m-2-4v-5l-2-2m2 2 2-2',
 skip:'M5 5l10 7-10 7zm14 0v14', reload:'M4 10a8 8 0 1 1 1 7M4 4v6h6'
};
const ic=name=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[name]+'"/></svg>';
const btn=(key,label,cl='',icon)=>'<button type="button" class="cta '+cl+'" data-act="'+key+'">'+(icon&&icon!=='go'?ic(icon):'')+label+(icon==='go'?ic('go'):'')+'</button>';
const circle=(key,label,icon)=>'<button type="button" class="roundBtn" aria-label="'+label+'" title="'+label+'" data-act="'+key+'">'+ic(icon)+'</button>';
const urls=window.KilnPics || {brick:'assets/ui/bg/chamber.webp',clay:'assets/ui/misc/jar.webp',master:'assets/ui/npc/zhou_shoucheng.webp',yard:'assets/ui/bg/kaiyao_kai.webp'};
const picture=p=>urls[p.kind+'_'+p.glaze]||'assets/ui/unit/'+p.kind+'_'+p.glaze+'.webp';
const kind=p=>P.KINDS[p.kind].name,full=p=>R.GLAZES[p.glaze]+kind(p);
const makeImage=src=>{const i=new Image();i.src=src;return i;};
const jar=makeImage(urls.clay),brick=makeImage(urls.brick),picMap=new Map();
const porcelain=p=>{const k=picture(p);if(!picMap.has(k))picMap.set(k,makeImage(k));return picMap.get(k);};
const ring='<svg viewBox="0 0 600 600">'+
  '<circle cx="300" cy="300" r="275" stroke-width="2"/><circle cx="300" cy="300" r="267" stroke-dasharray="1 9" stroke-width="6"/><circle cx="300" cy="300" r="250"/>'+
  Array.from({length:12},(_,i)=>'<path transform="rotate('+i*30+' 300 300)" d="M243 53Q286 53 300 13Q314 53 357 53M281 42L300 26L319 42M296 37L300 32L304 37L300 42Z" />').join('')+'</svg>';
function mount(root){
  root.innerHTML='<section class="fp" aria-label="柴窑试烧"><div class="world"></div><div class="chamber"></div>'+
    '<div class="stage"><div class="glory"><div>'+ring+'</div></div><canvas class="board" width="1600" height="900" aria-hidden="true"></canvas>'+
    '<div class="pieces"></div><div class="items"></div><div class="objects"></div><div class="kilnFlash"></div><canvas class="film" width="1600" height="900" aria-hidden="true"></canvas>'+
    '<div class="hud"></div></div><div class="veil"></div><header><div class="brand"></div><div class="nav"></div><div class="ops"></div></header>'+
    '<footer><div class="talk"><img class="portrait" alt="周守诚" src="'+urls.master+'"><div><b>周守诚<span>把桩师傅</span></b><p class="words" aria-live="polite"></p></div></div><div class="action"></div></footer><div class="scrim" hidden></div></section>';
  const base=root.querySelector('.fp'),$=s=>base.querySelector(s),all=s=>[...base.querySelectorAll(s)],
    hud=$('.hud'),cv=$('.board'),ink=$('.film').getContext('2d'),stage=$('.stage'),objects=$('.objects'),modal=$('.scrim');
  const life=new AbortController(),on=(el,k,fn)=>el.addEventListener(k,fn,{signal:life.signal});
  const sfx=name=>UI.sfx(name);
  $('.chamber').style.backgroundImage='url("'+urls.brick+'")';
  $('.world').style.backgroundImage='url("'+urls.yard+'")';
  let viewed=0,pageNo=0,cinema=null,returnTo=null,earned=false;
  let mode='',paused=false,mark=0,epoch=0,batch,result,board,render,action=null,drag=null,selected=-1,hint=null,hover=-1,
    history=[],fx3=null,auto=false,tween=null,dirty=true,step=0,chapter=-1,lastInstant='',stop=null,raf,t0=performance.now(),prev=-100,clock=0;
  const first=()=>batch?.n===1;
  const main=()=>batch.pieces.find(v=>v.id===batch.focus),ware=()=>result?.[viewed]||main();
  function connect(){
    if(fx3||!BXY.kilnStage||life.signal.aborted)return;
    try{fx3=BXY.kilnStage(objects,UI.reduced);dirty=true;}catch{objects.replaceChildren();fx3=null;}
  }
  function release(){fx3?.destroy();fx3=null;objects.replaceChildren();dirty=true;}
  on(objects,'kiln-fallback',release);
  on(window,'bxy-battle-ready',connect);
  if(!UI.embedded)connect();
  function words(t){if(t!==lastInstant){$('.words').innerHTML=t;lastInstant=t;}}
  function soundStop(){stop?.();stop=null;}
  function audioIcon(){
    const e=$('[data-act="sound"]');if(!e)return;
    const active=!!S.data.settings.sfx;
    e.innerHTML=ic(active?'sound':'mute');e.title=active?'静音':'开启声音';
    e.setAttribute('aria-label',e.title);e.setAttribute('aria-pressed',String(active));
  }
  function header(){
    const bg=mode==='board';
    let left=bg?circle('back','返回装匣','back'):(!UI.embedded&&mode==='prep'?circle('home','返回窑场','back'):'');
    $('.brand').innerHTML=left+'<span class="kilnName">'+(bg?'留火路':'烧窑')+'</span>'+sigil(bg?'满窑':'试烧');
    $('.nav').innerHTML=['装匣','满窑','烧成','开窑'].map((t,i)=>'<span class="step '+(i===step?'on':i<step?'past':'')+'" '+(i===step?'aria-current="step"':'')+'>'+t+'</span>').join('<i class="rule"></i>');
    $('.ops').innerHTML=(bg?circle('undo','撤回一步','undo'):'')+circle('sound','开启声音','mute')+circle('help','窑工手记','help');
    if(bg)$('[data-act=undo]').disabled=!history.length;
    audioIcon();
  }
  function state(s,i){
    cinema?.destroy();cinema=null;delete base.dataset.grade;
    mode=s;step=i;epoch++;chapter=-1;mark=clock;dirty=true;drag=null;hint=null;hover=selected=-1;tween=null;auto=false;action=null;
    base.dataset.scene=mode;delete base.dataset.shot;
    cv.hidden=!['board','burn'].includes(s);
    $('.glory').hidden=!['prep','result'].includes(s);
    $('.pieces').replaceChildren();hud.replaceChildren();$('.items').replaceChildren();
    $('.kilnFlash').style.opacity=0;objects.hidden=true;fx3?.pose([],null);
    ink.clearRect(0,0,1600,900);
    $('.action').replaceChildren();header();soundStop();
  }
  function note(s,t){
    if(!S.data.kiln.notes?.some(v=>v.t===t))S.mut(d=>(d.kiln.notes||=[]).push({s,t}));
  }
  function prep(fresh=true){
    if(fresh){
      pageNo=0;batch=R.prepare(S.data);result=null;viewed=0;
      if(!batch){empty();return;}
      S.data.kiln.seed=batch.seed;
    }
    state('prep',0);choose();
    if(first()&&!UI.embedded)BXY.Guide?.kilnFirst?.(root);
  }
  function traitFor(p){
    const trait=P.traitText(p);
    const detail={穿透:'后方一格的寒潮也受一半伤害',溅射:'同时伤及目标周围的寒潮',减速:'命中后，寒潮脚步变慢',暴击:'有机会打出更高伤害',分润:'同时为另一件受损瓷器回血',漫润:'目标周围的瓷器也能回血',暴愈:'有机会大幅提升本次治疗',釉护:'受治疗的瓷器暂时少受伤害'};
    return {...trait,desc:detail[trait.name]||trait.desc};
  }
  const kindRole=p=>P.ROLES[P.KINDS[p.kind].role].name;
  const rateText=x=>(Math.round(x*1000)/10)+'%';
  const remain=()=>S.data.porcelains.filter(p=>!p.level);
  const remember=new Map();
  const zoneMark=()=>[11,25,30][(batch.n-1)%3];
  const glowRoute=f=>f.clear&&f.path.includes(zoneMark());
  const outcome=(b,ember)=>({tier:'good',spirit:false,zone:R.heatZone(b,b.focus),route:{ember}});
  const chance=ember=>R.chance(batch,main(),outcome(batch,ember));
  const progress=()=>[remain().length,batch.pieces.length,remain().length-batch.pieces.length];
  // 卡片只管选与不选，下方的器名只管主烧和釉色。满窑时不动已选的任何一件。
  function packAdvice(){
    if(!batch.total)return '先点一件想烧的坯，也可以点「帮我选」。';
    if(!first()||UI.embedded)return '';
    const [a,b]=R.openingPair(batch.pieces);
    const blanks=remain(),has=roles=>blanks.some(p=>roles.includes(P.KINDS[p.kind].role));
    if(!a&&has(['guard','vanguard']))return '先选一件挡路的香炉、瓷狮或将军罐。也可以点「帮我选」。';
    if(!b&&has(['sniper','caster']))return '再选天球瓶或葫芦瓶站高台，帮前排打怪。';
    if(a&&b&&a.glaze===b.glaze)return '点下方的「'+kind(b)+'」，把它改成'+(a.glaze==='qinghua'?'铜红':'青花')+'。两色合击能破甲。';
    return '';
  }
  const canPack=()=>!packAdvice();
  function choose(){
    const p=main(),raw=remain(),[total,n,rest]=progress();
    const pages=Math.ceil(total/10);
    pageNo=Math.max(0,Math.min(pageNo,pages-1));
    const slots=raw.slice(pageNo*10,pageNo*10+10).map(x=>{
      const chosen=batch.pieces.find(y=>y.id===x.id);
      const item=chosen||{...x,glaze:remember.get(x.id)||P.defaultGlaze(x.kind)};
      const job={guard:'挡路',vanguard:'挡路',caster:'法术',sniper:'远射',medic:'治疗'}[P.KINDS[x.kind].role];
      return '<button class="kf-pick" aria-pressed="'+!!chosen+'" data-pick="'+x.id+'" aria-label="'+kind(item)+'，'+job+'，'+(chosen?'点此取消':'点此选入')+'">'+
        '<img src="'+picture(item)+'" alt=""><span>'+kind(item)+'</span><small>'+job+'</small>'+
        (chosen?'<i aria-hidden="true">✓</i>':'')+'</button>';
    }).join('');
    const glazes=Object.entries(P.GLAZES).map(([k,v])=>'<button class="glaze" aria-pressed="'+(p?.glaze===k)+'" style="--tone:'+v.color+'" data-glaze="'+k+'">'+v.name+'</button>').join('');
    const tabs=batch.pieces.map(x=>'<button data-focus="'+x.id+'" aria-pressed="'+(p===x)+'" style="--tone:'+P.GLAZES[x.glaze].color+'"><i></i>'+kind(x)+'</button>').join('');
    const c=p&&chance(false);
    const pair=R.openingPair(batch.pieces);
    hud.innerHTML=(p?'<div class="kf-ware"><h1>'+full(p)+sigil('主烧')+'</h1><p>'+kindRole(p)+'　·　'+traitFor(p).name+'　'+traitFor(p).desc+'</p></div>':
      '<div class="kf-wait">选一件坯，看看烧成的样子</div>')+
      '<div class="kf-shelf"><div class="kf-line"><b>选坯　'+n+' / 4</b><span>共 '+total+' 件　余 '+rest+' 件</span>'+
      (pages>1?btn('prev','‹','small')+'<small>'+(pageNo+1)+'/'+pages+'</small>'+btn('next','›','small'):'')+'</div>'+
      '<div class="kf-slots">'+slots+'</div><div class="kf-note">点一下选中，再点取消。未选的留到下窑。<button data-act="recommend">帮我选</button></div>'+
      (p?'<div class="kf-tune"><div class="kf-leads"><b>主烧</b>'+tabs+'</div><div class="set">'+glazes+'</div>'+
      '<div class="kf-note"><span>主烧窑变率 <em>'+rateText(c.yaobian)+'</em></span><span>'+(c.trio?'已配三色，含 10% 加成':'凑齐三色，窑变率再加 10 个百分点')+'</span></div></div>':'')+'</div>';
    $('.glory').hidden=!p;
    $('.action').innerHTML=btn('pack',first()?'装匣入窑':'亲手摆窑',first()?'main':'quiet')+
      (first()?'':btn('fast','一键烧窑','main','skip'));
    $('[data-act=pack]').disabled=!canPack();
    if(!first())$('[data-act=fast]').disabled=!n;
    words(packAdvice()||(first()&&pair.every(Boolean)?
      kind(pair[0])+'挡路，'+kind(pair[1])+'站高台。让它们一起打同一只怪。':
      '这窑烧 '+n+' 件。点下方器名选主烧，主烧更容易出窑变。'));
    dirty=true;if(p)porcelain(p);
  }
  function pick(id){
    const p=batch.pieces.find(x=>x.id===id);
    if(p){
      remember.set(id,p.glaze);
      R.removePiece(batch,id);
    }else{
      if(batch.total>=R.MAX_BATCH){
        words('已选满 4 件。先点一件<em>打勾的坯</em>取消，再选这件。');
        return;
      }
      if(!R.addPiece(S.data,batch,id))return;
      const added=batch.pieces.at(-1);
      if(remember.has(id))added.glaze=remember.get(id);
    }
    sfx('pick');choose();
    $('[data-pick="'+id+'"]')?.focus({preventScroll:true});
  }
  function begin(){
    if(!main()||!canPack())return;
    connect();
    pack();
  }
  function pack(){
    state('pack',0); words('一件一匣，挡住烟灰。共装 '+batch.total+' 件。');sfx('pick');
    note(0,R.LINES[0][0]);
  }
  function arrange(){
    state('board',1);history=[];header();
    board=F.read(maps[(batch.n-1)%maps.length]);
    render=null;
    const id=epoch,stack=batch.pieces.map(p=>({main:p.id===batch.focus,img:porcelain(p),color:P.GLAZES[p.glaze].color}));
    const paint=()=>{if(epoch===id&&!life.signal.aborted){render=K.chamber(cv,jar,board,stack,zoneMark());dirty=true;}};
    if(jar.naturalWidth&&stack.every(x=>x.img.naturalWidth))paint();
    else Promise.allSettled([jar,...stack.map(x=>x.img)].map(i=>i.decode())).then(paint);
    $('.pieces').innerHTML=board.pieces.map((p,i)=>{
      const w=batch.pieces[i];
      return '<button class="hit" data-i="'+i+'" aria-label="'+(w?full(w):'空托')+'，可'+(p.step===1?'左右':'上下')+'移动"></button>';
    }).join('');
    hud.innerHTML='<div class="kf-route"></div><span class="edge left">窑头</span><span class="edge right">窑尾</span>';
    note(1,R.LINES[1][0]);
    sync();actions();
    if(first())teachMove();else words('顺箭头挪窑托，让火从左边通到右边。绕过火印也能烧。');
  }
  function routeState(f){
    const c=chance(glowRoute(f));
    const key=[f.clear,glowRoute(f),c.yaobian].join();
    const row=$('.kf-route');if(!row||row.dataset.key===key)return;
    row.dataset.key=key;
    row.innerHTML='<span>本窑 '+batch.total+' 件　·　主烧 '+full(main())+'</span>'+
     '<b class="'+(c.trio?'yes':'')+'">'+(c.trio?'✓ ':'')+'三色 +10%</b><b class="'+(glowRoute(f)?'yes':'')+'">'+(glowRoute(f)?'✓ ':'')+'火印 +15%</b>'+
     '<strong>窑变 '+rateText(c.yaobian)+'</strong>';
  }
  function actions(){
    const f=F.flow(board);routeState(f);
    if(first()){
      $('.action').innerHTML=(f.clear?btn('seal','封窑点火','main','go'):btn('hint','看下一步','quiet','lamp'));
      return;
    }
    $('.action').innerHTML=btn('fast','一键烧窑','quiet','skip')+(auto?'':(f.clear?btn('seal','封窑点火','main','go'):btn('auto','师傅代摆','quiet'))+
      (glowRoute(f)?'':btn('hint',hint?'帮挪这步':f.clear?'找火印':'提示',f.clear?'quiet':'main',hint?'go':'lamp')));
  }
  function best(){
    return F.solve(board,board.pos,glowRoute)??F.solve(board);
  }
  function empty(){
    state('empty',3);hud.innerHTML='<div class="caption"><h1>瓷已出窑</h1><p class="desc">这批坯都烧好了。</p></div>';
    words('去编队，带上刚出窑的瓷器。');
    $('.action').innerHTML=UI.embedded?btn('reset','重试首窑','main'):btn('gacha','挑坯')+btn('team','去编队','main','go');
  }
  function sync(){
    for(const el of all('[data-i]')){
      const i=+el.dataset.i,{x,y,w,h}=K.plate(board,i),r=F.span(board,i);
      el.dataset.disabled=r[0]===r[1]?'yes':'no';
      Object.assign(el.style,{left:(x-w/2)+'px',top:(y-h/2)+'px',width:w+'px',height:h+'px'});
    }
    $('[data-act=undo]').disabled=!history.length||auto;
    dirty=true;
  }
  function at(e){
    const r=cv.getBoundingClientRect();
    return [(e.clientX-r.left)*1600/r.width,(e.clientY-r.top)*900/r.height];
  }
  function nearest(pt){
    if(selected<0)return 0;
    const h=board.pieces[selected].step===1,[l,u]=F.span(board,selected);
    const r=K.plate(board,selected);
    if((h?Math.abs(pt[1]-r.y)>K.sy*.5:Math.abs(pt[0]-r.x)>K.sx*.5))return 0;
    const rel=(h?(pt[0]-r.x)/K.sx:(pt[1]-r.y)/K.sy);
    const d=Math.sign(rel)*Math.floor(Math.abs(rel));
    return d>=l&&d<=u?d:0;
  }
  function sayMove(i,delta){
    const hor=board.pieces[i].step===1;
    const dir=hor?(delta>0?'右':'左'):(delta>0?'下':'上');
    words('把发亮的这垛往<em>'+dir+'</em>挪'+(Math.abs(delta)===1?'一格。':Math.abs(delta)+' 格。'));
  }
  function teachMove(){
    const seq=F.solve(board);
    if(!seq?.length)return;
    hint=seq[0];selected=hint.i;hover=-1;dirty=true;
    const {i,delta}=hint,hor=board.pieces[i].step===1;
    const dir=hor?(delta>0?'右':'左'):(delta>0?'下':'上');
    words('给火留路。把亮起的窑托向<em>'+dir+'拖 '+Math.abs(delta)+' 格</em>，也可点箭头终点。');
    actions();
  }
  function suggest(){
    if(first()){teachMove();return;}
    const seq=best();
    if(!seq?.length){if(F.flow(board).clear)ignite();return;}
    hint=seq[0];selected=hint.i;hover=-1;
    sayMove(hint.i,hint.delta);dirty=true;actions();sfx('pick');
  }
  function commit(i,d,system=false){
    if(!d||mode!=='board'||tween)return;
    const delta=K.clampDelta(board,i,d);
    if(!delta)return;
    selected=i;hover=-1;hint=null;
    const p=board.pieces[i],u=drag?drag.offset:0;
    tween={i,delta,from:u,t:clock,len:UI.reduced?.01:system?.41:.16};
    drag=null;sfx('slide');dirty=true;
  }
  function endMove(){
    const {i,delta}=tween;
    history.push(board.pos.slice());
    board.pos[i]+=board.pieces[i].step*delta;
    selected=hover=-1;hint=tween=null;dirty=true;
    sync();actions();sfx('knock');
    const f=F.flow(board);
    if(f.clear&&(!auto||glowRoute(f))){
      if(auto){ignite();return;}
      words(glowRoute(f)?'火印已亮。封窑，等火把这一窑烧透。':'火路已通，可点火。想多拿加成，试着让火穿过火印。');
      sfx('chime');return;
    }
    if(auto){action=clock+.3;return;}
    if(first())teachMove();
    else words(f.path.length>=4?'顺着火光看，哪一垛还挡着路？':'别只盯着挡路的，先看看它旁边。');
  }
  function undo(){
    if(mode!=='board'||!history.length||drag||tween||auto)return;
    board.pos=history.pop();hint=null;selected=hover=-1;sync();actions();words('再看看，往哪边能腾出空来？');sfx('slide');
  }
  function down(e){
    if(e.button!==0||mode!=='board'||tween||auto||paused||drag||!e.isPrimary)return;
    const pt=at(e),i=+(e.target.closest('[data-i]')?.dataset.i??-1);
    if(i<0){
      const d=nearest(pt);
      if(d)commit(selected,d);else{hint=null;selected=-1;actions();dirty=true;}
      return;
    }
    e.preventDefault();
    const [a,b]=F.span(board,i);
    if(hint?.i!==i){hint=null;actions();}
    selected=i;dirty=true;
    if(!a&&!b){words('这垛被抵住了，先挪开旁边的。');sfx('rim');return;}
    const hor=board.pieces[i].step===1;
    drag={id:e.pointerId,pt,hor,offset:0,moved:false};
    stage.setPointerCapture(e.pointerId);
  }
  function move(e){
    if(mode!=='board'||paused||tween||auto)return;
    if(!drag){hover=+(e.target.closest('[data-i]')?.dataset.i??-1);dirty=true;return;}
    if(drag.id!==e.pointerId)return;
    const [x,y]=at(e),v=drag.hor?(x-drag.pt[0])/K.sx:(y-drag.pt[1])/K.sy;
    if(Math.abs(v)>.09)drag.moved=true;
    drag.offset=K.clampDelta(board,selected,v);dirty=true;
  }
  function releasePointer(e){
    if(!drag||drag.id!==e.pointerId)return;
    move(e);
    const k=drag.offset,delta=Math.sign(k)*Math.floor(Math.abs(k)+.61);
    if(delta)commit(selected,delta);
    else if(!hint)words(drag.moved?'这边挪不动，换个方向试试。':'顺着箭头拖，或点亮起的空位。');
    drag=null;dirty=true;
  }
  function cancel(){if(drag){drag=null;selected=-1;hint=null;dirty=true;actions();}}
  on(stage,'pointerdown',down);on(stage,'pointermove',move);on(stage,'pointerup',releasePointer);
  on(stage,'pointercancel',cancel);on(stage,'lostpointercapture',cancel);on(stage,'pointerleave',()=>{hover=-1;dirty=true;});on(window,'blur',cancel);

  function ignite(){
    const f=F.flow(board);if(!f.clear||tween||drag||!render)return;
    earned=glowRoute(f);note(2,R.LINES[2][0]);
    if(first()){film('fire');return;}
    state('burn',2);
    if(!first())$('.action').innerHTML=btn('skip','略过动画','quiet','skip');
    words('火路通了，封窑。');sfx('seal');
    stop=UI.hearth();
  }
  function quickFire(){
    if(first()||!['prep','board'].includes(mode)||result||!batch||!batch.total||drag)return;
    // 不经过摆窑、点火或开匣动画，直接结算当前这 1—4 件。
    earned=R.quickEmber(batch);settle(true);
  }
  function settle(quick){
    if(result||!batch)return;
    // 师傅代摆和一键都复用手烧的抽样序列、成色档与词条。这里只在开窑时交付一次。
    result=finishBatch(batch,earned);
    viewed=Math.max(0,result?.findIndex(v=>v.id===batch.focus)??0);
    if(!result){prep();return;}
    S.save();note(3,R.LINES[3][1]);
    if(quick){summary();return;}
    state('lift',3);
    words('窑凉了，揭匣看瓷。');sfx('lid');
    if(!first())$('.action').innerHTML=btn('skip','略过动画','quiet','skip');
  }
  function summary(){
    state('result',3);
    viewed=Math.max(0,result.findIndex(x=>x.id===batch.focus));
    details(viewed);
    const left=remain().length;
    words((earned?'经过火印 · 主烧加成生效。':'')+(left?'烧好 '+result.length+' 件，余 '+left+' 件。':'这批坯都烧好了，点瓷器看上阵属性。'));
    $('.action').innerHTML=(left?btn('again','再选坯','quiet')+btn('rest','续烧余下 '+left+' 件'):'')+btn('team','去编队','main','go');
    if(first()&&!UI.embedded)BXY.Guide?.firstKilnOut?.(root);
    sfx('chime');
  }
  // 首窑可能只装了一件。每一页保留真实窑次，避免续烧后两窑混在一起。
  function kilnPages(){
    const offsets=[];
    result.forEach((p,i)=>{if(!i||p.kilnNumber!==result[i-1].kilnNumber)offsets.push(i);});
    return offsets;
  }
  function details(idx){
    viewed=idx;
    const p=ware(),t=P.stats(p),medic=P.KINDS[p.kind].role==='medic',c=P.yaobianTrait(p)||traitFor(p);
    const offsets=kilnPages(),pages=offsets.length,page=offsets.findLastIndex(i=>i<=idx);
    const from=offsets[page],end=offsets[page+1]??result.length;
    const stats=[[medic?'治疗':'攻击',t.atk],['耐久',t.hp],['防御',t.def],['法抗',t.res],['间隔',t.interval+' 秒'],['部署',t.cost+' 薪火']];
    const chips=result.slice(from,end).map((x,i)=>'<button class="kf-item" data-id="'+x.id+'" data-view="'+(from+i)+'" data-grade="'+x.grade+'" aria-pressed="'+(idx===from+i)+'" aria-label="'+full(x)+' '+R.GRADES[x.grade]+'"><img alt="" src="'+picture(x)+'">'+(x.mainPiece?sigil('主'):'')+'<span>'+R.GRADES[x.grade]+'</span></button>').join('');
    const aff=p.affixes||[];
    const pageCtrl=pages>1?btn('prev','‹','small')+'<small>'+(page+1)+'/'+pages+'</small>'+btn('next','›','small'):'';
    hud.innerHTML='<div class="kf-caption" data-grade="'+p.grade+'"><div class="kf-line"><b>第 '+p.kilnNumber+' 窑 · '+(p.mainPiece?'主烧':'陪烧')+' · '+kindRole(p)+'</b><button class="kf-try" data-act="demo">三维试招 ↗</button></div>'+
      '<h1>'+full(p)+sigil(R.GRADES[p.grade])+'</h1>'+
      '<div class="kf-trait"><em>'+c.name+'</em> '+c.desc+'</div>'+
      '<div class="kf-stats">'+stats.map(([k,v])=>'<span>'+k+'<b>'+v+'</b></span>').join('')+'</div>'+
      '<div class="kf-aff">'+(aff.length?aff.map(m=>'<span>✧ '+P.modText(m,P.KINDS[p.kind].role)+'</span>').join(''):'<small>正品 · 无附加词条</small>')+'</div>'+
      '<div class="kf-line"><b>本窑 '+(end-from)+' 件'+(pages>1?'　共 '+result.length+' 件':'')+'</b>'+pageCtrl+'</div><div class="kf-row">'+chips+'</div></div>';
    base.dataset.grade=p.grade;dirty=true;porcelain(p);
    if(pages>1)words('本次共烧好 '+result.length+' 件，翻页查看各窑。');
  }
  function rest(){
    let b;const all=result.slice();
    while((b=R.prepare(S.data))){
      const q=finishBatch(b,R.quickEmber(b));
      if(!q)break;
      all.push(...q);
    }
    result=all;S.save();summary();
    words('已烧好 '+result.length+' 件，翻页查看各窑。');
  }
  function finishBatch(b,ember){
    const rows=R.finish(S.data,b,outcome(b,ember));
    return rows?.map(r=>S.data.porcelains.find(x=>x.id===r.id));
  }
  function flip(d){
    if(mode==='prep'){pageNo+=d;choose();}
    else if(mode==='result'){
      const offsets=kilnPages(),page=offsets.findLastIndex(i=>i<=viewed);
      if(offsets[page+d]!=null)details(offsets[page+d]);
    }
  }
  function help(){
    cancel();paused=true;soundStop();
    const title='窑工手记';
    const copy='<p><b>装匣</b>打勾的入窑，再点就取消。点器名选主烧，点颜色换釉。匣钵为瓷坯挡烟灰。</p>'+
      '<p><b>满窑</b>一托一件。顺箭头挪动，火从窑头走到窑尾。空托也能挪。</p>'+
      '<p><b>烧成</b>小火烘坯，紧火烧透，取火照看釉。等窑凉再揭匣。</p>'+
      '<p><b>窑变</b>游戏加成只给主烧。凑齐三种釉加 10 个百分点，火路穿过火印再加 15 个百分点。第二窑起一键烧窑直接出窑，随机火路有一半机会经过火印。</p>'+
      '<blockquote>“分行排列，中间疏散，以通火路。” ——《景德镇陶录》</blockquote>'+
      '<div class="action">'+(mode==='prep'&&!first()?btn('movie','重看柴窑','quiet'):mode==='board'?btn('redo','重新摆放'):'')+btn('close','继续','main')+'</div>';
    modal.innerHTML='<div class="book" role="dialog" aria-modal="true" aria-label="'+title+'">'+circle('close','关闭','close')+'<h2>'+title+'</h2>'+copy+'</div>';
    modal.hidden=false;const close=modal.querySelector('button');close.classList.add('closer');close.focus({preventScroll:true});
  }
  function closeBook(){
    modal.hidden=true;modal.replaceChildren();paused=false;dirty=true;
    if(((mode==='burn'&&chapter<4)||(mode==='film'&&chapter>=3&&chapter<6))&&S.data.settings.sfx)stop=UI.hearth();
    $('[data-act=help]')?.focus({preventScroll:true});
  }
  function toggle(){
    const cfg=S.data.settings;cfg.sfx=cfg.sfx?0:47;audioIcon();
    if(cfg.sfx){UI.audio();sfx('chime');if(mode==='burn'&&chapter<4)stop=UI.hearth();}
    else{soundStop();UI.audio();}
  }
  function assist(){
    if(first()||tween||drag||auto||mode!=='board')return;
    auto=true;hint=null;selected=-1;actions();sync();action=clock+.1;words('看仔细了，先让开一处，再挪下一垛。');
  }
  function skip(){
    if(first())return;
    if(mode==='lift')summary();else if(mode==='burn')settle(true);
  }
  function demo(){
    if(!BXY.trialFX)return UI.toast('三维场景还在准备，请稍后再试');
    paused=true;cancel();const p=ware();
    cinema=BXY.trialFX(base,{kind:p.kind,glaze:p.glaze,grade:p.grade,exit:()=>{cinema=null;paused=false;dirty=true;}});
  }
  // 在满窑处停镜，让玩家亲手留出火路，点火后从封门接着播。
  function film(part){
    state('film',part==='fire'?2:0);
    returnTo=part;objects.hidden=false;
    if(!first())$('.action').innerHTML=btn('skipFilm','跳过动画','quiet','skip');
  }
  function endFilm(){
    fx3?.endFilm();
    const part=returnTo;returnTo=null;
    if(part==='load'){arrange();return;}
    if(part==='fire'){
      S.data.flags.kilnFilm=true;
      settle(false);
    }else prep(false);
  }
  const options={
    help,close:closeBook,recommend:()=>{remember.clear();prep();},prev:()=>flip(-1),next:()=>flip(1),seal:ignite,movie:()=>{connect();film('replay');},skipFilm:()=>{if(!first())endFilm();},demo,
    undo,redo:arrange,back:()=>prep(false),sound:toggle,again:()=>prep(),rest,fast:quickFire,pack:begin,
    auto:assist,hint:()=>{if(!tween&&!drag){if(hint&&!first())commit(hint.i,hint.delta,true);else suggest();}},skip,
    home:()=>UI.go('home'),gacha:()=>UI.go('gacha'),team:()=>UI.go('team',{levelId:UI.levelNow(),focusId:batch?.focus||S.data.kiln.last})
  };
  on(base,'click',e=>{
    if(e.target===modal){closeBook();return;}
    const b=e.target.closest('button');
    if(!b||b.disabled)return;
    if(paused&&!modal.contains(b))return;
    if(mode==='prep'&&b.dataset.pick){pick(b.dataset.pick);return;}
    if(mode==='prep'&&(b.dataset.focus||b.dataset.glaze)){
      const p=batch.pieces.find(x=>x.id===(b.dataset.focus||batch.focus));
      if(p){R.focus(batch,p.id,b.dataset.glaze||p.glaze);remember.set(p.id,p.glaze);sfx('pick');choose();}
      return;
    }
    if(mode==='result'&&b.dataset.view!=null){sfx('pick');details(+b.dataset.view);return;}
    const k=b.dataset.act;
    if(!k)return;
    if(paused&&k!=='close')closeBook();
    options[k]?.();
  });
  on(base,'keydown',e=>{
    if(paused){
      if(e.key==='Escape')closeBook();
      if(e.key==='Tab'){
        const bs=[...modal.querySelectorAll('button')];e.preventDefault();
        bs[(bs.indexOf(document.activeElement)+(e.shiftKey?-1:1)+bs.length)%bs.length].focus({preventScroll:true});
      }
      return;
    }
    if(mode!=='board'||tween||drag||auto)return;
    if(e.key==='Escape'){selected=hover=-1;hint=null;dirty=true;actions();return;}
    if(e.key.toLowerCase()==='h'){suggest();return;}
    if(e.key.toLowerCase()==='z'){undo();return;}
    const n=e.target.dataset.i;
    if(n==null)return;
    const i=+n,d=(board.pieces[i].step===1?{ArrowLeft:-1,ArrowRight:1}:{ArrowUp:-1,ArrowDown:1})[e.key];
    if(d){e.preventDefault();commit(i,d);}
  });
  on(base,'focusin',e=>{if(e.target.dataset.i!=null&&mode==='board'&&!tween&&!drag&&!auto){selected=+e.target.dataset.i;hint=null;actions();dirty=true;}});
  // 真实三维瓷器与匣盖由战场共用的舞台渲染。内嵌版用同一件瓷的图鉴绘制前后遮挡。
  function showPiece(p,t){
    const travel=mode==='pack'||mode==='lift';
    const open=mode==='lift',fixed=mode==='result'||mode==='prep';
    const z=open?1-clamp(t/1.65):clamp(t/1.22),d=travel?range(z,0,.32):0;
    const lift=travel?Math.sin(Math.PI*clamp(z/.63))*.64:0,jarH=travel?range(z,.12,.48):0,cover=travel?range(z,.59,.93):0;
    const prepSide=mode==='prep'||mode==='pack';
    const x=prepSide?387+d*413:413+d*387,y=prepSide?543+101*d:629+15*d,size=prepSide?340-36*d:418-114*d;
    const shot={slot:0,x,y,size,piece:p,stand:1-d,jar:jarH,cover,lift};
    if(fx3){
      objects.hidden=false;
      if(fx3!==action||dirty||travel){
        const rows=(open?result:batch.pieces),count=rows.length;
        if(travel&&count>1){
          const shots=rows.map((q,i)=>{
            const hero=q.id===batch.focus,dx=(i-(count-1)/2)*329,k=range(z,0,.47);
            const u=range(z,.02+.036*i,.85+.024*i);
            const sz=hero?size+(212-size)*k:Math.max(.01,212*range(z,.01,.32));
            return {...shot,slot:hero?0:i+1,piece:q,x:hero?x+(800+dx-x)*k:800+dx,y:hero?y+(590-y)*k:590+92*(1-k),
              size:sz,stand:hero?1-k:0,lift:.67*Math.sin(Math.PI*clamp(u/.72)),jar:range(u,.02,.58),cover:range(u,.6,.98)};
          });
          fx3.pose(shots,null);
        }else fx3.pose([shot],null);
      }
      action=fx3;
    }else{
      const img=porcelain(p),w=img.naturalWidth/Math.max(1,img.naturalHeight)*size;
      const sy=y-lift*size;
      ink.save();K.spot(ink,K.shade,x,y+3,size*.67,50,.85);
      if(jarH>0)K.oval(ink,x,y-size*jarH,.6*size,33,'#341c12');
      if(img.naturalWidth){
        ink.save();
        ink.beginPath();ink.rect(0,0,1600,y-size*jarH+11);ink.clip();
        ink.drawImage(img,x-w/2,sy-size,w,size);ink.restore();
      }else if(action!==img){action=img;img.addEventListener('load',()=>{dirty=true;},{once:true});}
      if(jarH>0){
        const w=.59*size,ty=y-size*jarH;
        const g=ink.createLinearGradient(x-w,0,x+w,0);
        ['#803a1c','#bd794b','#815035','#552d1c','#391c14'].forEach((k,i)=>g.addColorStop(i/4,k));
        ink.beginPath();ink.moveTo(x-w,ty);ink.bezierCurveTo(x-w,ty+37,x+w,ty+37,x+w,ty);
        ink.lineTo(x+w-6,y);ink.bezierCurveTo(x+w,y+39,x-w,y+39,x-w+6,y);ink.closePath();ink.fillStyle=g;ink.fill();
        for(const yy of [ty+6,ty+16,y-16]){ink.beginPath();ink.ellipse(x,yy,w,27,0,0,Math.PI);ink.strokeStyle='#c78d59';ink.lineWidth=4;ink.stroke();}
        if(cover>0){
          ink.globalAlpha=range(cover,0,.3);
          const dx=x+(1-cover)*150,yy=ty-50-(1-cover)*137;
          ink.save();ink.translate(dx,yy);ink.rotate(-.19*(1-cover));ink.drawImage(jar,-w-3,-39,2*w+6,99);ink.restore();
        }
      }
      ink.restore();
    }
  }

  // 火照出窑。弯钩穿过孔眼，退红后显出玩家刚选的釉色。
  function sample(glaze,glow,t){
    const grad=(x,y,u,v,stops)=>{
      const g=ink.createLinearGradient(x,y,u,v);
      for(const [a,c] of stops)g.addColorStop(a,c);
      return g;
    };
    const tile=(x,y,w,h,r,fill)=>{ink.fillStyle=fill;ink.beginPath();ink.roundRect(x,y,w,h,r);ink.fill();};
    ink.shadowColor='#13060495';ink.shadowBlur=30;ink.shadowOffsetY=15;
    tile(-92,-47,184,284,25,'#9c5535');
    ink.shadowColor='transparent';
    tile(-92,-55,184,284,25,grad(-80,-50,75,212,[[0,'#ffeed0'],[.5,'#f4c992'],[1,'#c27746']]));
    ink.save();ink.beginPath();ink.roundRect(-85,-46,170,266,23);ink.clip();
    ink.beginPath();ink.moveTo(-90,47);ink.bezierCurveTo(-38,27,41,67,91,28);ink.lineTo(91,230);ink.lineTo(-90,230);ink.closePath();
    ink.fillStyle=glaze.color;ink.fill();
    ink.fillStyle=grad(-85,44,85,209,[[0,'#e9fbff8c'],[.2,'#ffffff29'],[.63,'#ffffff04'],[1,'#120b206e']]);ink.fill();
    ink.strokeStyle='#ffddbcbd';ink.lineWidth=3;ink.stroke();
    ink.clip();
    const a=138*Math.cos(2*t);
    ink.fillStyle=grad(a-39,26,a+45,61,[[0,'#fcffff00'],[.36,'#fcffff60'],[1,'#fff0']]);
    ink.fillRect(-90,28,180,194);tile(-75,61,6,126,4,'#fffff997');
    ink.restore();
    K.oval(ink,0,1,22,21,'#ffdf9b');K.oval(ink,0,-1,20,20,'#341509');
    ink.lineCap='round';ink.beginPath();ink.moveTo(-300,-740);ink.lineTo(3,-46);ink.quadraticCurveTo(20,-7,-2,2);
    for(const [w,color] of [[20,'#421f0e'],[14,'#92563b'],[5,'#e3a86c']]){ink.strokeStyle=color;ink.lineWidth=w;ink.stroke();}
    K.spot(ink,K.amber,0,65,267,320,glow);
  }
  function firing(t){
    const power=range(t,.42,1.3)*(1-range(t,3.65,5.2)),head=range(t,.66,3.03),fade=1-range(t,4.12,5.8);
    const j=t<.64?0:t<1.65?1:t<3.23?2:t<4.8?3:4;
    if(j!==chapter){
      chapter=j;
      let title=['封窑','溜火','紧火','验火照','止火凉窑'][j];
      hud.innerHTML='<div class="poem">'+title+'</div>';
      words(['火路通了，封窑。','小火慢烘，去掉水气。','添柴加火，烧透这一窑。','钩出火照，看釉熟了没。','釉熟了，停火等窑凉。'][j]);
      if(j===1)sfx('feed');if(j===2)sfx('fire');if(j===3)sfx('slide');if(j===4){sfx('fired');soundStop();}
    }
    render({t:clock,pos:board.pos,firing:true,head,power,fade});
    $('.kilnFlash').style.opacity=String(.26*power+.4*Math.pow(Math.sin(Math.PI*range(t,2.83,3.8)),2));
    if(t>=3.14&&t<5.41){
      const g=range(t,3.14,3.77)*(1-range(t,4.9,5.41)),a=t-3.14,
        angle=.3*Math.sin(9*a)*Math.exp(-2*a),h=395-(1-g)*670,
        glaze=P.GLAZES[main().glaze],glow=1-range(t,3.55,4.37);
      ink.fillStyle='rgba(17,5,10,'+.64*g+')';ink.fillRect(0,0,1600,900);
      if(fx3){
        objects.hidden=false;
        fx3.pose([],{x:800,y:h,s:1.86,angle,yaw:.8*Math.cos(4*a)*Math.exp(-a*1.6),glow,glaze:main().glaze,color:glaze.color},power);
        objects.style.zIndex='2';
      }else{
        ink.save();ink.translate(800,h);ink.rotate(angle);
        sample(glaze,glow,a);ink.restore();





      }
      if(t>=3.95){
        const u=range(t,3.95,4.12);
        ink.save();ink.translate(1018,491);ink.rotate(-.11);ink.scale(1.5-.5*u,1.5-.5*u);ink.globalAlpha=g*u;
        ink.fillStyle='#9e271a';ink.beginPath();ink.roundRect(-48,-48,96,96,11);ink.fill();
        ink.strokeStyle='#ffdaa2';ink.lineWidth=3;ink.stroke();ink.lineWidth=1.5;ink.strokeRect(-41,-41,82,82);
        ink.font='72px YaoBrush,KaiTi';ink.textAlign='center';ink.textBaseline='middle';ink.fillStyle='#ffefbf';ink.fillText('熟',0,3);ink.restore();
      }
    }else{objects.hidden=true;objects.style.zIndex='';}
    if(t>5.8)settle(false);
  }
  function update(){
    const current=epoch,t=clock-mark;
    ink.clearRect(0,0,1600,900);
    if(mode==='film'){
      const split=R.FILM[2][0],at=t+(returnTo==='fire'?split:0);
      if((returnTo==='load'&&at>=split)||at>=R.filmEnd){endFilm();return;}
      const i=R.FILM.findLastIndex(row=>at>=row[0]),[start,phase,name,caption,sound]=R.FILM[i];
      if(fx3?.film)fx3.film(UI.reduced?start+[.8,3.55,2,1.6,2.7,1.9,2,2.9][i]:at);
      if(i!==chapter){
        chapter=i;step=phase;
        header();hud.innerHTML='<div class="kf-chapter"><b>景德镇 · 柴窑</b><h1>'+name+'</h1></div>';words(caption);
        base.dataset.shot=String(i);
        if(sound)sfx(sound);
        if(i===3)stop=UI.hearth();
        if(i===6)soundStop();
      }
    }else if(mode==='board'){
      if(!render)return;
      if(auto&&action&&clock>=action){
        action=null;const seq=best();
        if(seq?.length){const {i,delta}=seq[0];commit(i,delta,true);}
        else if(F.flow(board).clear)ignite();
        else arrange();
      }
      let offset=drag?.offset||0;
      if(tween){
        const n=clamp((clock-tween.t)/tween.len);
        offset=tween.from+(tween.delta-tween.from)*smooth(n);
        if(n>=1){endMove();offset=0;if(mode!=='board')return;}
      }
      const pos=board.pos.slice();
      const target=Math.round(offset);
      if(selected>=0)pos[selected]+=target*board.pieces[selected].step;
      routeState(F.flow(board,pos));
      render({t:UI.reduced?1:clock,pos,selected,hover,hint,offset,mark:target,enter:UI.reduced||UI.embedded?1:range(t,0,.38)});
    }else if(mode==='burn'){firing(UI.reduced?t*4:t*.77);}
    else if(mode!=='empty'){
      const at=UI.reduced?t*5:t;
      if(mode==='prep'&&!main()){objects.hidden=true;fx3?.pose([],null);return;}
      showPiece(ware(),at);
      if(mode==='pack'){
        if(chapter!==0&&at>.78){sfx('lid');chapter=0;}
        if(at>=1.26){if(first())film('load');else arrange();}
      }else if(mode==='lift'&&at>=1.68)summary();
    }
    if(epoch===current)dirty=false;
  }
  function frame(now){
    raf=requestAnimationFrame(frame);
    const dt=clamp((now-t0)*.001);t0=now;
    if(paused||document.hidden)return;
    clock+=Math.min(.09,dt);
    if(!dirty&&now-prev<(drag||tween?12:mode==='board'||mode==='burn'?31:23))return;
    prev=now;
    if(!dirty&&(mode==='result'||mode==='prep'||mode==='empty'))return;
    if(!dirty&&mode==='board'&&UI.reduced&&!auto&&!tween)return;
    update();
  }
  // 在对话里直接从待摆的首窑开始，可随时回装匣换釉。实机从挑选主烧器开始。
  prep();

  raf=requestAnimationFrame(frame);
  return ()=>{life.abort();cancelAnimationFrame(raf);cinema?.destroy();soundStop();release();};
}
let dispose;
UI.register('kiln',{enter(el){dispose=mount(el);},leave(){dispose?.();dispose=null;}});
})();
