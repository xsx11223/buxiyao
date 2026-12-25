// 题字使用钢笔轮廓和运笔轨迹。先将轮廓绘到高分辨率纸面，再按轨迹显露。
function makeLettering($,clamp){
 const A=$('#ink'),k=2,w=632,h=310,svg=$('#lettering').content.querySelector('svg')
 const brush=document.createElement('canvas'),p=brush.getContext('2d')
 A.width=brush.width=w*k;A.height=brush.height=h*k
 const c=A.getContext('2d'); c.scale(k,k);p.scale(k,k)
 const inkList=Array.from(svg.querySelectorAll('g path')).map(el=>{
  const bits=el.dataset.run.split(' '),time=+bits.shift(),len=+bits.shift(),track=document.createElementNS('http://www.w3.org/2000/svg','path')
  track.setAttribute('d',bits.join(' ')); const path=new Path2D(el.getAttribute('d')),distance=track.getTotalLength()
  let color=c.createLinearGradient(0,15,40,281);color.addColorStop(0,'#102b3b');color.addColorStop(.5,'#142e3c');color.addColorStop(1,'#264251')
  if(el.getAttribute('fill')==='url(#coal)'){color=c.createLinearGradient(0,75,0,127);color.addColorStop(0,'#ffac32');color.addColorStop(.67,'#df511d');color.addColorStop(1,'#b52e18')}
  if(el.id==='silk'){color=c.createLinearGradient(330,225,621,302);color.addColorStop(0,'#fff9de');color.addColorStop(.36,'#fff7d8');color.addColorStop(.68,'#ffe5c4');color.addColorStop(1,'#82998e00')}
  const shade=el.id==='silk'?color:el.getAttribute('fill')==='url(#coal)'?'#ff6031':'#fff6dd'
  return {time,len,track,path,distance,color,shade}
 })
 let seed=7023
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const rough=document.createElement('canvas');rough.width=w*k;rough.height=h*k
 const g=rough.getContext('2d');g.scale(k,k)
 // 笔锋轻微缺口，粗纸纤维和积墨
 for(let i=0;i<22000;i++){
  const a=random();g.fillStyle='rgba(249,230,198,'+(a>.94?.42:a>.7?.21:.095)+')'
  g.fillRect(random()*w,random()*h,random()*(i%6?1.2:3),.3+random()*1.25)
 }
 function stamp(s){
  c.save();c.translate(587,154);c.rotate(-.014);c.scale(s,s);c.translate(-18,-49)
  c.fillStyle='#b53d24';c.fill(new Path2D('M2 7Q2 1 7 1L31 0Q36 0 36 6L35 92Q35 98 31 98L6 99Q1 98 1 93Z'))
  c.strokeStyle='#ffdfba';c.lineWidth=1.4;c.stroke(new Path2D('M5 7Q5 4 8 4L30 3Q33 3 33 7L32 90Q32 95 29 95L7 96Q4 96 4 90Z'))
  c.fillStyle='#fff1d5';c.font='25px "Ma Shan Zheng",KaiTi,serif';c.textAlign='center';c.textBaseline='middle'
  Array.from('陶阳里').forEach((char,i)=>c.fillText(char,18.5,21+29*i,26));c.restore()
 }
 let last=-1
 return function(t,force=false){
  t=Math.min(t,2000);if(last===t&&!force)return;last=t;c.clearRect(0,0,w,h)
  for(const it of inkList){
   const {time,len,distance,track,path}=it,color=it.shade,q=clamp((t-time)/len);if(q<=0)continue
   if(q===1){c.fillStyle=color;c.fill(path,'evenodd');continue}
   p.clearRect(0,0,w,h);p.globalCompositeOperation='source-over';p.beginPath();p.lineWidth=30;p.lineCap='round';p.lineJoin='round'
   const until=distance*(1-(1-q)**1.42)
   for(let d=0;d<until;d+=2.5){let pt=track.getPointAtLength(d);p.lineTo(pt.x,pt.y)}
   p.strokeStyle='#212e39';p.stroke();p.globalCompositeOperation='source-in';p.fillStyle=color;p.fill(path,'evenodd');c.drawImage(brush,0,0,w,h)
  }
  if(t>1430){const a=clamp((t-1430)/210);c.globalAlpha=a;stamp(1+.44*(1-a)**2);c.globalAlpha=1}
  c.globalCompositeOperation='destination-out';c.drawImage(rough,0,0,w,h);c.globalCompositeOperation='source-over'
 }
}
