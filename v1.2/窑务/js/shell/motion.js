// 共用动效。仅在目标屏幕存活时更新，离开后丢弃画布和动画。
(()=>{
  const TAU=Math.PI*2,clip=x=>Math.min(1,Math.max(0,x)),ease=x=>x*x*(3-2*x);
  function run(host,seconds,draw,finish=()=>{}){
    if(BXY.UI.reduced){finish();return;}
    let t0,prev=-50;
    function frame(now){
      if(!host.isConnected){finish();return;}
      if(t0==null)t0=now;
      const t=(now-t0)/1000;
      if(t>=seconds){finish();return;}
      if(now-prev>=(seconds===Infinity?41:12)){draw(t,t/seconds);prev=now;}
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  function canvas(host,z=8){
    const cv=document.createElement('canvas');cv.width=1600;cv.height=900;
    cv.style.cssText='position:absolute;left:0;top:0;width:1600px;height:900px;z-index:'+z+';pointer-events:none';
    host.append(cv);return cv.getContext('2d');
  }
  function coords(el){
    const a=el.getBoundingClientRect(),b=BXY.UI.stage.getBoundingClientRect(),s=BXY.UI.scale;
    return [(a.x-b.x+a.width/2)/s,(a.y-b.y+a.height/2)/s];
  }
  function spark(c,x,y,r,glow,alpha){
    c.save();c.translate(x,y);c.globalAlpha=clip(alpha);c.fillStyle=glow;
    c.beginPath();c.moveTo(0,-r*1.6);
    for(let i=0;i<4;i++){c.quadraticCurveTo(0,0,r,0);c.rotate(Math.PI/2);}
    c.fill();c.restore();
  }
  // 水墨从点击处晕开。两道飞白沿边缘掠过，切换时已完全盖住旧页面。
  function wipe(host,x,y,opening){
    if(BXY.UI.reduced)return Promise.resolve();
    return new Promise(done=>{
      host.style.pointerEvents='auto';host.style.background='transparent';
      const ctx=canvas(host,-1),far=1.17*Math.hypot(Math.max(x,1600-x),Math.max(y,900-y));
      run(host,opening?.31:.35,(s,f)=>{
        const r=(opening?1-(1-f)**3:ease(f))*far;
        ctx.clearRect(0,0,1600,900);ctx.save();ctx.translate(x,y);
        const wave=(radius,salt,reverse)=>{
          for(let i=0;i<=180;i++){
            const a=TAU*i/180*(reverse?-1:1);
            const length=radius*(1+.038*Math.sin(6*a+salt+s*7)+.021*Math.cos(13*a+s*5)+.007*Math.sin(35*a+salt));
            ctx.lineTo(length*Math.cos(a),length*Math.sin(a));
          }
          ctx.closePath();
        };
        ctx.beginPath();if(opening)ctx.rect(-x,-y,1600,900);wave(r,0,opening);
        const g=ctx.createRadialGradient(0,0,0,0,0,Math.max(1,r));g.addColorStop(0,'#081222');g.addColorStop(.86,'#13263e');g.addColorStop(1,'#173049');ctx.fillStyle=g;ctx.fill('evenodd');
        for(let i=0;i<3;i++){
          ctx.beginPath();wave(r+i*6,.17*i,opening);ctx.lineWidth=i?1:3;ctx.strokeStyle=i?'#f2c48d68':'#fcd89db3';ctx.stroke();
        }
        ctx.restore();
      },()=>{ctx.canvas.remove();host.style.background=opening?'transparent':'#081222';host.style.pointerEvents=opening?'none':'auto';done();});
    });
  }
  function home(host){
    if(BXY.UI.reduced)return;
    const c=canvas(host,2);
    run(host,Infinity,t=>{
      if(document.hidden)return;
      c.clearRect(0,0,1600,900);c.globalCompositeOperation='lighter';
      for(let i=0;i<22;i++){
        const k=(i*.617+t*(.037+.011*(i%7)))%1,u=i*33.781+t*.74;
        const x=802+(40+108*k)*Math.cos(i*23)+24*Math.sin(u+3*k)-102*k,y=531-339*k;
        const a=Math.sin(k*Math.PI)*(.28+.17*Math.sin(u*3));
        window.KilnChamber.spot(c,window.KilnChamber.amber,x,y,12,10,a*.22);
        spark(c,x,y,1.5+i%4,'#ffdc95',a);
      }
    });
  }
  function fly(host,ghost,from,to){
    const [x,y]=from,[tx,ty]=to,dx=tx-x,dy=ty-y;
    const c=canvas(host,47);ghost.style.transformOrigin='center';
    const pos=k=>[x+dx*ease(k)+Math.sin(Math.PI*k)*22*Math.sign(dx),y+dy*k-147*4*k*(1-k)];
    run(host,.416,(t,k)=>{
      const [a,b]=pos(k);c.clearRect(0,0,1600,900);
      for(let j=0;j<23;j++){
        const u=k-.011*j;if(u<0)break;
        const [x,y]=pos(u);
        spark(c,x+Math.sin(8*j)*13,y+Math.cos(j)*17,(23-j)*.32,'#ffcd72',1-j/23);
      }
      ghost.style.transform='translate('+(a-x)+'px,'+(b-y)+'px) rotate('+(Math.sin(Math.PI*k)*Math.sign(dx)*10)+'deg) scale('+(1-.19*k+.13*Math.sin(Math.PI*k))+')';
      ghost.style.opacity=clip((1-k)*4.1);
    },()=>{c.canvas.remove();ghost.remove();});
  }
  function upgrade(host,x,y,glaze,third){
    const c=canvas(host,18),col={qinghua:'#8fbdff',tonghong:'#ff8250',tonglv:'#7ef3a2',yingqing:'#c4ffff'}[glaze]||'#ffe6ae';
    run(host,1.13,(t,k)=>{
      c.clearRect(0,0,1600,900);c.save();c.globalCompositeOperation='lighter';
      const amp=Math.sin(k*Math.PI);
      for(let i=0;i<(third?4:3);i++){
        for(let j=0;j<53;j++){
          const u=clip(k*1.34-j*.006),angle=u*7.1+i*2.1,r=155*(.91+.14*Math.cos(u*TAU)),h=y+138-297*u;
          const px=x+Math.sin(angle)*r,py=h+Math.cos(angle)*40;
          window.KilnChamber.spot(c,window.KilnChamber.sun,px,py,15,13,amp*.109*(1-j/53));
          spark(c,px,py,j?2:13,j%3?col:'#ffe4a2',amp*(1-j/53));
        }
      }
      const f=clip((k-.35)/.65);
      for(let i=0;i<39;i++){
        const a=i*2.397,r=77+(1-(1-f)**2)*(105+(i%9)*7);
        spark(c,x+Math.cos(a)*r,y+Math.sin(a)*r-f*39,4+i%6,i%2?col:'#ffdf8a',Math.sin(Math.PI*f));
      }
      c.restore();
    },()=>c.canvas.remove());
  }
  function awards(host,flames,items){
    if(BXY.UI.reduced)return;
    const c=canvas(host,16);
    run(host,2.73,(s)=>{
      c.clearRect(0,0,1600,900);
      flames.forEach((el,i)=>{
        const t=s-.42-i*.29,k=clip(t/.69),a=1-Math.exp(-7*k)*Math.cos(10*k);
        el.style.scale=String(Math.max(.02,a));el.style.opacity=String(clip(k*6));
        if(t<=0||t>1.55||!el.classList.contains('on'))return;
        if(!el.dataset.rung){el.dataset.rung='1';BXY.UI.sfx(i===2?'gold':'chime');}
        const [x,y]=coords(el),life=clip(t/1.55);
        window.KilnChamber.spot(c,window.KilnChamber.amber,x,y,119,119,.32*Math.sin(Math.PI*life));
        for(let j=0;j<27;j++){
          const u=clip((t-.13-j*.009)*1.07),r=120*(2*u-u*u),b=j*2.4;
          spark(c,x+Math.cos(b)*r,y+Math.sin(b)*r-55*u+19*u*u,3+j%6,j%2?'#ffde8b':'#fff3db',1-u);
        }
      });
      items.forEach((el,i)=>{
        const k=clip((s-1.43-i*.12)/.52);
        el.style.opacity=String(clip(k*2));el.style.translate='0 '+Math.round(35*Math.cos(6*k)*Math.exp(-5*k))+'px';
      });
    },()=>{c.canvas.remove();for(const el of [...flames,...items]){el.style.opacity='';el.style.scale='';el.style.translate='';}});
  }
  BXY.Motion={wipe,home,fly,coords,upgrade,awards};
})();
