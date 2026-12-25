// 窑场共用一幅青花山水，按纸张尺寸重绘；远山、窑房、窑烟和干笔分层。
function kilnScenery(canvas){
 const c=canvas.getContext('2d'),{min,max,sin,cos,PI}=Math
 let last='',current='hall',ch=0,seed
 const rand=()=>(seed=seed*16807%2147483647)/2147483647
 const mark=(d,col)=>{c.fillStyle=col;c.fill(new Path2D(d))}
 const dot=(x,y,r,col)=>{c.beginPath();c.arc(x,y,r,0,PI*2);c.fillStyle=col;c.fill()}
 function grad(y,y1,...cols){
  const g=c.createLinearGradient(0,y,0,y1)
  cols.forEach((x,i)=>g.addColorStop(i/(cols.length-1),x));return g
 }
 // 山的转折沿长脊分叉，雾下山脚逐层退掉。
 function ridge(points,dark,light,rough,pine){
  const arr=[],n=points.length-1
  function push(x,y,x1,y1,r){
   if(x1-x<2){arr.push([x,y]);return}
   const h=(y+y1)/2+(rand()-.5)*r,m=(x+x1)/2
   push(x,y,m,h,r*.64);push(m,h,x1,y1,r*.64)
  }
  for(let i=0;i<n;i++)push(...points[i],...points[i+1],rough)
  const h=min(...arr.map(p=>p[1]))
  c.beginPath();c.moveTo(-480,345)
  for(const [x,y] of arr)c.lineTo(x,y)
  c.lineTo(475,345);c.closePath();c.fillStyle=grad(h,h+204,dark,light);c.fill()
  c.save()
  for(const [x,y] of arr){
   c.globalAlpha=.052+rand()*.19
   if(rand()<.26){
    c.beginPath();c.moveTo(x,y);c.lineTo(x+10,y+22);c.lineTo(x+32,y+63*rand());c.lineTo(x+7,y+12);c.fillStyle=light;c.fill()
   }
   if(pine&&rand()<.52){const a=2+rand()*pine;c.globalAlpha=.52
    c.fillStyle=dark;c.beginPath();c.moveTo(x,y-a);c.lineTo(x-a*.33,y+4);c.lineTo(x+a*.27,y+2);c.fill()}
  }
  c.restore()
 }
 function house(x,y,s,h){
  c.save();c.translate(x,y);c.scale(s,s)
  if(h){
   const stub=grad(-164,-53,'#284876','#183866')
   mark('M-53 -32L-48 -161L-34 -161L-28 -38Z M-50 -155V-162H-32V-155Z',stub)
   for(let i=0;i<14;i++){
    c.fillStyle='#d7e5dd80';c.fillRect(-47-i*.36,-155+i*7.6,5+rand()*9,1.4)
   }
   mark('M-41 -162C-106 -199 -19 -220 -102 -243C-23 -233 -83 -178 -41 -162M-44 -162C-85 -212 -16 -218 -76 -267C14 -210 -82 -204 -44 -162',grad(-259,-160,'#fffaee00','#fffcf1'))
  }
  mark('M-84 -46L9 -72L41 -41L90 -43L88 7L-82 7Z','#e9e7d8')
  mark('M14 -69L83 -44L86 9H17Z','#487195')
  mark('M-110 -48Q-57 -45 -13 -79L-16 -83L-6 -78H69L76 -83L73 -76Q78 -58 106 -41L95 -42Q81 -57 69 -71L-7 -72Q-48 -39 -90 -41ZM-94 -43Q-48 -39 -7 -70H66Q36 -38 6 -33L-89 -38Z','#173c6c')
  mark('M13 -30Q63 -46 66 -70Q94 -41 104 -41L100 -36Q73 -47 66 -59Q39 -30 13 -30M-88 -38L9 -31L-82 -30Z','#143461')
  c.fillStyle='#224773';for(let i=0;i<6;i++)c.fillRect(-79+i*16,-37,4,41)
  c.fillStyle=h?'#b85336':'#43648a';c.fillRect(-44,-25,11,26)
  c.fillStyle='#16325c';c.fillRect(27,-25,48,30)
  for(let i=0;i<9;i++)mark(`M${-8+i*8} -69q-20 24 -52 28q24 1 52 -28`,'#9fb1bb80')
  c.restore()
 }
 function sweep(radius,a,b,strength,col){
  const phi=PI/180
  for(let l=0;l<96;l++){
   const w=rand(),r=radius+w*strength,begin=a+rand()**2*(w*47+8),end=b-rand()**2*74
   if(begin>=end)continue
   const width=rand()*(w>.77?1.35:4.4)+.36
   c.beginPath()
   for(let j=0;j<=2;j+=.007){
    const p=1-Math.abs(1-j),ang=(begin+(end-begin)*p)*phi
    const dist=r+sin(p*PI)*((j>1?-width:width)-w*2)+rand()*1.6
    c.lineTo(cos(ang)*dist,sin(ang)*dist)
   }
   c.globalAlpha=.43+rand()*.48;c.fillStyle=col;c.fill()
  }
  c.globalAlpha=1
 }
 function render(page=current,chapter=ch){
  if(canvas.parentElement.hidden)return
  current=page;ch=chapter
  const W=innerWidth,H=innerHeight,P=matchMedia('(max-aspect-ratio: 1/1)').matches
  const library=page==='pots',home=page==='hall',snow=page==='select'&&ch===1
  const sig=[W,H,page,chapter].join('/')
  if(last===sig)return;last=sig
  const d=min(devicePixelRatio,1.7,2480/max(W,H)),cx=W*(P?.5:home?.665:.716),cy=H*(P?home?.306:.271:.50)
  const scale=(P?min(W*.465,H*(home?.207:.166)):min(H*.371,W*(home?.288:.258)))/390
  canvas.width=Math.ceil(W*d);canvas.height=Math.ceil(H*d)
  c.setTransform(d,0,0,d,0,0)
  c.fillStyle='#f8f3e8';c.fillRect(0,0,W,H)
  c.save();c.translate(cx,cy);c.scale(scale,scale);seed=407911
  const cobalt=library?'#638798':'#223f74'
  c.save();c.beginPath();c.arc(0,0,389,0,2*PI);c.clip()
  c.fillStyle=grad(-389,351,snow?'#7a9fbc':'#81adbf','#f0ead6','#fcf4dc','#f7f1e6')
  c.fillRect(-400,-400,800,800)
  // 余晖从远山和横云之间透出来
  if(!library)dot(-177,-165,59,snow?'#fffcec':'#df5536')
  mark('M-400 -197Q-358 -209 -317 -197L-186 -190Q-284 -184 -270 -182L-115 -172Q-282 -172 -400 -160ZM90 -272Q160 -284 280 -287L392 -260Q240 -273 90 -272M78 -279Q133 -279 166 -286L295 -290Q215 -280 78 -279Z','#fff8e6b5')
  ridge([[-445,-8],[-297,-132],[-195,-56],[-5,-151],[142,-74],[224,-207],[287,-160],[364,-197],[444,-88]],'#658eab','#f1efe1',58,0)
  ridge([[-410,-116],[-343,-144],[-204,-15],[-108,-55],[24,12],[201,-122],[322,-56],[410,-142]],'#446f95','#d8e6de',34,5)
  ridge([[-425,-31],[-355,-63],[-302,-7],[-231,27],[-168,19],[2,116],[296,-31],[430,-99]],'#2c5786','#a9c7cb',29,17)
  c.fillStyle=grad(18,116,'#faf5e600','#f6f0dc');c.fillRect(-411,17,830,420)
  mark('M-388 82Q-330 50 -186 86T391 62V239H-412Z','#95b4bf')
  mark('M-410 106Q-223 65 -116 103L359 141L422 337H-452Z','#b5c8c5')
  c.fillStyle=grad(102,307,'#9cbcc6','#f7f2e7');c.fillRect(-411,102,826,306)
  c.save();c.globalAlpha=.93
  house(-319,81,.45);house(-254,91,.56);house(-176,93,.34)
  house(178,119,.57);house(337,93,.46);house(290,133,.9,true)
  c.restore()
  ridge([[-405,33],[-292,101],[-175,94],[-7,185],[169,132],[285,110],[352,71],[422,32]],'#163963','#6182a1',21,10)
  c.fillStyle=grad(139,310,'#a9c7cb','#e8ebdd','#f9f3e8');c.fillRect(-431,139,864,300)
  for(let i=0;i<106;i++){
   const x=rand()*822-411,y=139+rand()**2*143,dx=rand()**2*111
   c.globalAlpha=rand()*.7
   mark(`M${x} ${y}q${dx*.42} -3.5 ${dx} 0Z`,i%4?'#fffae9':'#406a88')
  }
  c.globalAlpha=1
  if(snow){
   for(let j=0;j<380;j++)dot(rand()*780-390,rand()*610-380,.46+rand()*2.5,'#fffef1cc')
  }
  if(library){c.fillStyle='#eff2e6a8';c.fillRect(-405,-409,820,820)}
  c.restore()
  sweep(377,-151,-24,17,cobalt);sweep(388,-121,79,21,'#234888');sweep(379,149,249,15,'#305593')
  sweep(407,192,278,4,'#233959');sweep(415,-46,65,5,'#223f74')
  c.save();c.globalAlpha=library?.12:.93
  for(const [x,y,s] of [[-280,-224,.94],[-246,-211,.67],[-260,-186,.54],[112,-204,.56]]){
   c.save();c.translate(x,y);c.scale(s,s);c.rotate(-.19)
   mark('M-20 -4Q-6 -6 0 1Q4 -6 15 -7Q2 -2 1 6Q-10 -3 -20 -4','#102d4d');c.restore()
  }
  c.restore()
  // 风掠过水边，墨痕在角色脚下收住。
  c.fillStyle=grad(203,310,'#f8f3e800','#f8f3e8');c.fillRect(-470,202,959,259)
  for(let j=0;j<173;j++){
   const x=rand()*845-463,y=library&&P?192+rand()*60:226+rand()*134,z=(1-((y-295)/90)**2)*(rand()**3*177+19)
   c.globalAlpha=rand()**2*.46
   const line=`M${x} ${y}q${z*.42} ${rand()*-8} ${z} ${-rand()*3}q${-z*.6} ${rand()*4} ${-z} 2Z`
   mark(line,j%3?'#24528a':'#839fa6')
  }
  c.restore()
  const grain=document.createElement('canvas');grain.width=grain.height=282
  const q=grain.getContext('2d')
  for(let i=0;i<23000;i++){
   q.globalAlpha=rand()*.059;q.fillStyle=i%2?'#fff1da':'#64543c';q.fillRect(rand()*282,rand()*282,.48+rand()**5*3,.42+rand()**2)
  }
  c.fillStyle=c.createPattern(grain,'repeat');c.fillRect(0,0,W,H)
 }
 addEventListener('resize',()=>render())
 return {draw:render}
}
