window.Yard=(()=>{
'use strict'
const $=s=>document.querySelector(s),U=BXY.UI,S=BXY.Save,P=BXY.Porcelain
const root=$('#courtyard'),desk=$('#desk'),doors=$('#coverDoor'),shop=$('#workshop'),venture=$('#venture')
const turntable=tabletop()
const key='kiln.chuanhuo.independent.v1'
const armNames=['青花游鱼剑','莲锋枪','窑心杖'],tips=['瞬身追斩','踏步贯穿','窑火回响']
const path=['M5 32L14 23M8 20L17 29M12 24L29 4L34 2L32 9L15 26Z','M3 34L26 11M22 11L28 15M25 11L27 6L35 1L31 10L27 12ZM21 13L15 12L20 16L21 21','M4 33L20 17L23 20L7 35ZM14 18L21 25M28 4A8 8 0 1 1 27.9 4M28 9A3 3 0 1 1 27.9 9']
const shopNav=[['hero','角色'],['pots','瓷器库'],['team','编队'],['bazaar','挑坯'],['kiln','烧窑'],['book','图鉴']]
const symbols={hero:"M12 2L21 7L18 15L12 21L6 15L3 7ZM5 9L10 12M19 9L14 12M9 15L12 17L15 15",pots:"M8 3H16M9 3Q11 7 8 9C3 12 7 17 8 21H16C17 17 21 12 16 9Q13 7 15 3M6 13H18M7 16H17",team:"M12 2L16 6L12 11L8 6ZM6 11L10 16L6 21L2 16ZM18 11L22 16L18 21L14 16Z",bazaar:"M3 8H21Q20 18 12 18T3 8M7 21H17M4 11Q12 14 20 11M7 5H17",kiln:"M12 2Q15 7 13 12Q17 11 18 7C26 24 0 26 5 11Q6 14 9 14Q6 8 12 2ZM10 21Q8 18 13 15Q16 18 14 21",book:"M12 7Q6 4 2 5V19Q6 18 12 21Q18 18 22 19V5Q18 4 12 7V21"}
const control=(a,name)=>`<button data-yard="${a}"><svg viewBox="0 0 24 24"><path d="${symbols[a]}"/></svg><span>${name}</span></button>`
const names={hall:'陶阳里',hero:'角色',pots:'瓷器库',select:'御瓷行'}
const stamp={hall:'窑场',hero:'修习',pots:'藏瓷',select:'选关'}
let diskOK=true,observed=null,cur='cover',started=false,actor,frame,retryTimer,ready=false,noticeTimer,loot=0,returnTo='hall',pick='p1',d,locked=false
let a={rank:1,arm:0,chapter:0,learned:false,guideV:2,voiceV:2,sound:true,fx:true}
function persist(){
 if(!diskOK||!d)return
 try{
  if(window.yardDisk.getItem(key)!==observed)throw Error()
  const raw=JSON.stringify({a,d})
  window.yardDisk.setItem(key,raw);observed=raw
 }catch{diskOK=false;tell('本次进度仅在当前窗口保留')}
}
function begin(){
 d=S.data
 const setup=()=>{
  const sample=[['meiping','qinghua'],['xianglu','tonghong'],['jingping','yingqing'],['cishi','qinghua'],['hulu','yingqing'],['meiping'],['xianglu'],['hulu'],['jingping'],['cishi']]
  d.wallet.silver=1200;d.wallet.cailiao=6;d.gacha.firstTenDone=true;d.gacha.pulls=10
  d.kiln.fired=1;d.flags.introSeen=d.flags.guideKu=d.flags.guidePick=d.flags.guidePull=true
  for(const [kind,glaze] of sample){
   const {star,role}=P.KINDS[kind],id='p'+d.nextId++
   d.porcelains.push({id,kind,star,role,glaze:glaze||null,level:+!!glaze,grade:glaze?'zhengpin':null,glazeMat:glaze?P.KILN.GLAZE_MAT[glaze]:null,fire:glaze?'ping':null,mutation:null,from:'gacha'})
   if(glaze)d.team.push(id)
  }
  d.showpiece='p1'
 }
 try{
  observed=window.yardDisk.getItem(key)
  if(observed){
   const rec=JSON.parse(observed),val=rec.a,old=S.readLegacy(JSON.stringify(rec.d))
   if(!old.porcelains.some(p=>p.level>0)||![1,2,3,4,5].includes(val.rank)||![0,1,2].includes(val.arm)||![0,1].includes(val.chapter))throw Error()
   Object.assign(d,old);a={rank:val.rank,arm:val.arm,chapter:val.chapter,learned:val.guideV===2&&!!val.learned,guideV:2,voiceV:2,fx:!!val.fx,sound:val.voiceV===2?!!val.sound:true}
  }else setup()
 }catch{diskOK=false;setup()}
 readProgress(diskOK&&observed?JSON.parse(observed).a:{})
 pick=companion().id
 const save=S.save.bind(S)
 S.save=()=>{const ok=save();persist();return ok}
 const mut=S.mut.bind(S)
 S.mut=fn=>{const value=mut(fn);persist();return value}
 const early=window.kilnOpening.choice
 if(early!==undefined)a.sound=early
 applySettings()
 if(early!==undefined)persist()
}
const companion=()=>d.porcelains.find(p=>p.id===d.showpiece&&p.level)||d.porcelains.find(p=>p.level)
const still=()=>!a.fx||matchMedia('(prefers-reduced-motion:reduce)').matches
const boost=(v=companion())=>v.level*5
const total=()=>boost()+8*(a.rank-1)
const num=n=>n.toLocaleString('zh-CN')
const home=()=>page('hall')
function tell(t,ms=2400){
 let box=$('#yardNote');box.textContent=t;box.hidden=false
 clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>box.hidden=true,ms)
}
function applySettings(){
 d.settings.music=a.sound?35:0;reel.setSound(a.sound);d.settings.sfx=a.sound?75:0;d.settings.reduceMotion=still()
 U.motionSettings();U.volume();BXY.Music?.volume();root.classList.toggle('quiet',still())
 $('#prefSound span').textContent=a.sound?'开':'关';$('#prefFx span').textContent=a.fx?'开':'关'
 $('#prefSound').setAttribute('aria-pressed',String(a.sound));$('#prefFx').setAttribute('aria-pressed',String(a.fx))
 if(started&&!root.hidden&&!reel.playing())reel.leave(cur,still(),a.arm)
}
function redraw(){
 $('#coins').textContent=num(d.wallet.silver);$('#mineral').textContent=num(d.wallet.cailiao)
 $('#rank').textContent='等级 '+a.rank;$('#hand').textContent=armNames[a.arm]
 $('#pageName').textContent=names[cur];$('.chop').textContent=stamp[cur]
 $('#goBack').ariaLabel=cur==='hall'?'回到封面':'返回窑场'
 for(const b of document.querySelectorAll('#crafts button'))b.setAttribute('aria-pressed',String(b.dataset.yard===cur))
}
const reel=makeReel(on=>{a.sound=on;applySettings();persist()})
const arrow='<svg class="far" viewBox="0 0 48 28"><path d="M1 14h43L32 3m12 11L32 25M7 10l4 4-4 4"/></svg>'
function route(type,label,sub,mark){
 return `<button class="road ${type}" data-yard="${type}" aria-label="${label}，${mark}，${sub}"><i class="gem"></i><strong>${label}</strong><small>${mark}</small></button>`
}
function weapons(){return '<div class="weapons" aria-label="兵器">'+readWeapons()+'</div>'}
function spend(price,tint){
 const w=d.wallet
 if(w.silver<price||w.cailiao<tint){
  const need=[w.silver<price?num(price-w.silver)+' 银两':'',w.cailiao<tint?tint-w.cailiao+' 彩料':''].filter(Boolean)
  tell('还缺 '+need.join('、')+'，可去闯关或守窑获取');return false
 }
 if(locked)return false
 locked=true;setTimeout(()=>locked=false,450)
 w.silver-=price;w.cailiao-=tint;return true
}
function action(what,label,x,y){
 return `<button data-yard="${what}" class="commit"><b>${label}</b><span>${num(x)} 银两${y?' · '+y+' 彩料':''}</span></button>`
}
function fill(){
 const p=companion(),cn=P.displayName(p)
 if(cur==='hall'){
  const n=U.levelNow(),lv=U.level(n)
  desk.innerHTML=route('select','御瓷行','青岚窑　·　雪渡','动作闯关')+route('guard','守窑',lv.no+'　'+lv.name,'塔防布阵')
 }else if(cur==='hero'){
  const r=a.rank,cap=r===5
  desk.innerHTML=`<div class="brief"><div class="inner">
  <div class="headname"><strong>醒狮少年</strong><em>等级 ${r}</em></div>
  <div class="figures"><span>青岚气血<b>${100+10*(r-1)}${cap?'':' <i>→ '+(100+10*r)+'</i>'}</b></span>
  <span>雪渡气血<b>${5+r}${cap?'':' <i>→ '+(6+r)+'</i>'}</b></span>
  <span>伤害加成<b>+${total()}%${cap?'':' <i>→ '+(total()+8)+'%</i>'}</b></span></div>
  <button class="follow" data-yard="pots">随行瓷　${cn} <i>伤害 +${boost()}%</i>　›</button>
  ${weapons()}<p class="skill">${tips[a.arm]}　·　${['贴身快攻，灵活回锋','直刺穿阵，长距截击','扬杖放焰，横扫群敌'][a.arm]}</p>
  ${cap?'<p class="cap">已至五级</p>':trainView()}</div></div>`
 }else if(cur==='select'){
  const chapter=a.chapter
  desk.innerHTML=`<div class="brief sortie"><div class="inner">
  <div class="headname"><strong>择地出行</strong></div><div class="maplist">${['青岚窑','雪渡'].map((s,i)=>`<button data-map="${i}" aria-pressed="${chapter===i}"><label>${i?'冬章':'春章'}</label><strong>${s}</strong></button>`).join('')}</div>
  ${roadPrize(chapter)}
  ${weapons()}
  <div class="march"><span>醒狮少年　${a.rank} 级</span><span>${cn}　伤害 +${boost()}%</span></div>
  <button class="commit" data-yard="march"><b>进入${chapter?'雪渡':'青岚窑'}</b>${arrow}</button>
  </div></div>`
 }else if(cur==='pots'){
  const fired=d.porcelains.filter(v=>v.level>0),q=fired.find(v=>v.id===pick)||p
  const price=P.UPGRADE[q.level+1],st=P.stats(q),next=price?P.stats({...q,level:q.level+1}):null
  desk.innerHTML=`<div class="plinth"><img src="${P.portrait(q)}" alt="${P.displayName(q)}"><strong>${P.displayName(q)}</strong><span>${P.ROLES[q.role].name}　·　${['','本烧','彩烧','第三烧'][q.level]}　${q.level} 级</span></div>
  <div class="brief ware"><div class="inner">
  <div class="headname"><strong>${pieceTitle(q)}</strong><em>${q.level} 级</em></div><div class="shelfHead"><span>成器　${fired.length} 件</span><button data-yard="bookcase">全部藏品与瓷坯　›</button></div>
  <div class="shelf">${fired.map(v=>`<button data-pot="${v.id}" aria-pressed="${q===v}" aria-label="${P.displayName(v)}，${v.level} 级"><img src="${P.portrait(v)}" alt=""><span>${v.id===p.id?'随行':a.prizes.includes(v.id)?'窑变':v.level+' 级'}</span></button>`).join('')}</div>
  <div class="figures">${[['攻击',st.atk,next?.atk],['防御',st.def,next?.def],['随行伤害',boost(q)+'%',next?(boost(q)+5)+'%':null]].map(([s,v,w])=>`<span>${s}<b>${v}${next?' <i>→ '+w+'</i>':''}</b></span>`).join('')}</div>
  <p class="skill">${P.skillOf(q.kind).name}　·　${P.GRADES[q.grade].name}　<button data-yard="takeTeam">${d.team.includes(q.id)?'查看编队':'带去编队'} ›</button></p>
  <div class="potAct"><button data-yard="equip" ${q===p?'disabled':''}>${q===p?'已随行':'设为随行'}</button>
  ${price?action('fire',q.level===1?'彩烧升级':'升至三级',price.silver,price.cailiao):'<p class="cap">已至三级</p>'}</div>
  </div></div>`
  turntable.show($('.plinth'),q)
 }
}
function page(next,selected){
 if(frame)return
 const old=cur;cur=next
 if(next!=='pots')turntable.clear()
 const cover=next==='cover'
 root.dataset.page=next;root.hidden=false;doors.hidden=!cover;shop.hidden=cover;started=!cover
 $('#stage').inert=true;$('#stage').style.visibility='hidden'
 $('#yardNote').hidden=true
 if(cover){doors.inert=false;reel.enter(still());return}
 reel.leave(cur,still(),a.arm)
 if(next==='pots'&&old!=='pots')pick=selected||companion().id
 redraw();fill()
 if(old!==next&&!still())shop.animate([{opacity:.09},{opacity:1}],{duration:515,easing:'ease-out'})
}
function onward(name,opt={}){
 if(U.transitioning)return
 if(['codex','team','stages','collection'].includes(name))reel.scenery();returnTo=cur;reel.leave(false);turntable.clear()
 $('#stage').style.visibility='';$('#stage').inert=false;root.hidden=true
 U.go(name,opt).catch(e=>{console.error(e);page('hall');tell('未能打开，请再试一次')})
}
function run(){
 if(frame||cur!=='select')return
 reel.leave(false);loot=0;ready=false;root.inert=true
 const scene=a.chapter?'雪渡':'青岚窑',query=new URLSearchParams({arm:a.arm,rank:a.rank-1,atk:total(),sound:+a.sound,quiet:+still()})
 $('#loading strong').textContent=scene;$('#loading span').textContent='正在入场'
 $('#loading').hidden=false;$('#exitRun').hidden=true;venture.hidden=false;BXY.Music?.volume();venture.dataset.area=a.chapter
 frame=document.createElement('iframe');frame.allow='fullscreen; autoplay';frame.title=scene;frame.id='journeyFrame'
 const fail=()=>{if(!ready&&frame)$('#loading span').textContent='读取失败，请检查关卡文件'}
 frame.onerror=fail;const target=frame
 setTimeout(()=>{if(frame!==target)return;target.src=scene+'.html?audio=1#'+query;venture.prepend(target)},300)
 retryTimer=setTimeout(()=>{if(!ready&&frame===target)$('#loading span').textContent='正在载入场景，请稍候'},28000)
}
// 窑场持有两个模式共享的进度。存档只保存首通瓷的编号，编队、随行、升级都查同一件成器。
const journeys=[
 {name:'青岚窑',boss:'镇窑兽',kind:'tianqiuping',glaze:'qinghua',place:'高台远攻',use:'放上高台，第三段攻击会溅射周围敌人。'},
 {name:'雪渡',boss:'鎏金瓷蟹',kind:'jiangjunguan',glaze:'yingqing',place:'地面拦截',use:'放在路上，能同时攻击它拦住的所有敌人。'}
]
const fragmentGoal=5, rewardName=i=>P.displayName({...journeys[i],level:1})
const asCount=(v,limit=99999)=>Number.isSafeInteger(v)&&v>=0?Math.min(limit,v):0
function readProgress(rec={}){
 a.arm=0
 a.notes=asCount(rec.notes)
 a.shards=journeys.map((_,i)=>asCount(rec.shards?.[i],fragmentGoal))
 a.prizes=journeys.map((j,i)=>d.porcelains.find(q=>q.id===rec.prizes?.[i]&&q.kind===j.kind&&q.level)?.id||null)
}
function victoryLoot(prior){
 // 由守窑原始战报的单次结算调用，退出、失败、复盘均不会进入这里。
 const notes=prior?.cleared?1:2
 a.notes=asCount(a.notes+notes)
 const shards=a.shards.map(n=>Number(n<fragmentGoal))
 a.shards=a.shards.map((n,i)=>n+shards[i])
 return {notes,shards}
}
function addPrize(i){
 const prior=d.porcelains.find(p=>p.id===a.prizes[i])
 if(prior)return {pot:prior,first:false}
 if(d.porcelains.length>=10000)return null
 const {kind,glaze}=journeys[i],{role,star}=P.KINDS[kind]
 const pot={kind,role,star,id:'p'+d.nextId++,level:1,grade:'yaobian',glaze,glazeMat:P.KILN.GLAZE_MAT[glaze],fire:'ping',mutation:null,from:'journey',got:new Date().toISOString()}
 d.porcelains.push(pot);a.prizes[i]=pot.id
 return {pot,first:true}
}
function readWeapons(){
 return armNames.map((s,i)=>`<button data-arm="${i}" aria-pressed="${i===0}" ${i?'disabled':''}>
 <svg viewBox="0 0 36 36"><path d="${path[i]}"/></svg><span>${s}${i?`<small>碎片 ${a.shards[i-1]}/${fragmentGoal} · 暂未开放</small>`:''}</span></button>`).join('')
}
function trainView(){
 const cap=a.rank===5
 const usage=cap?'已至五级':`修习手记 ${a.notes} / ${a.rank}`
 return `<button class="commit" data-yard="${cap||a.notes>=a.rank?'train':'guard'}" ${cap?'disabled':''}><b>${cap?'修习圆满':a.notes>=a.rank?'角色升级':'守窑得手记'}</b><span>${usage}</span></button>`
}
function trainHero(){
 if(a.rank>=5||a.notes<a.rank||locked)return
 locked=true;setTimeout(()=>locked=false,400)
 a.notes-=a.rank;a.rank++;redraw();fill();persist()
 tell('醒狮少年升至 '+a.rank+' 级　·　伤害加成 +'+total()+'%')
}
function roadPrize(i){
 const done=a.prizes[i]
 return `<p class="rundown">${done?'已收瓷':'首通'} · <b>${rewardName(i)}</b>　${journeys[i].place}</p>`
}
function pieceTitle(q){
 const i=a.prizes.indexOf(q.id)
 return i<0?P.displayName(q):journeys[i].name+' · '+P.displayName(q)
}
const receipt=$('#homecoming')
function receive({pot,first},earned){
 const i=a.chapter,j=journeys[i]
 shop.inert=true;receipt.hidden=false
 receipt.innerHTML=`<div class="claimBody"><div class="trophy"><img src="${P.portrait(pot)}" alt="${P.displayName(pot)}"></div>
 <div class="awardText"><small>${j.name}　·　击败${j.boss}</small>
 <h2>${first?'首通收瓷':'再战告捷'}</h2>
 <p><b>${P.displayName(pot)}</b>　${first?'窑变 · 已入库':'已收藏'}</p>
 <p>${j.use}</p><div class="takings">击破 ${earned}　 银两 +${num(earned*60)}　 彩料 +${Math.floor(earned/3)}</div>
 <div class="carry"><button data-claim="team">带去编队　→</button><button data-claim="pots">查看瓷器</button><button data-claim="back">回窑场</button></div></div></div>`
 receipt.querySelector('button').focus()
 receipt.onclick=e=>{
  const action=e.target.closest('button')?.dataset.claim
  if(!action)return
  receipt.hidden=true;shop.inert=false
  if(action==='team')return onward('team',{levelId:U.levelNow(),addId:pot.id,focusId:pot.id,bring:true})
  if(action==='pots'){pick=pot.id;page('pots',pot.id);return}
  $('#askMaster').focus({preventScroll:true})
 }
}
function showGrowth(){returnTo='hero';U.go('home')}
function back(finished=false){
 if(!frame)return
 const earned=loot, cleared=finished===true&&ready
 // 先解除当前关卡，陈旧或重复的结算消息失效。
 clearTimeout(retryTimer);const leaving=frame;frame=null;ready=false;loot=0
 leaving.remove();root.inert=false;venture.hidden=true;BXY.Music?.volume()
 d.wallet.silver+=earned*60;d.wallet.cailiao+=Math.floor(earned/3)
 const gift=cleared?addPrize(a.chapter):null
 persist();home()
 if(gift)receive(gift,earned)
 else if(cleared)tell('瓷器库已满，请整理后再来收瓷')
 else if(earned)tell('击破 '+earned+'　　银两 +'+earned*60+(earned>=3?'　彩料 +'+Math.floor(earned/3):''),3500)
 if(!diskOK)tell('本次进度仅在当前窗口保留',4500)
}
addEventListener('message',e=>{
 if(!frame||!frame.isConnected||e.source!==frame.contentWindow)return
 if(e.data==='kiln-ready'){clearTimeout(retryTimer);ready=true;$('#loading').hidden=true;$('#exitRun').hidden=false;frame.focus()}
 if(e.data==='ware-kill'&&ready)loot++
 if(e.data==='ware-finished'&&ready)back(true)
 if(e.data==='kiln-return')back()
})

function choose(act){
 const q=d.porcelains.find(v=>v.id===pick&&v.level)
 switch(act){
  case 'takeTeam':if(q)return onward('team',{levelId:U.levelNow(),addId:q.id,focusId:q.id,bring:true});return
  case 'team':return onward('team',{levelId:U.levelNow()})
  case 'guard':return onward('stages')
  case 'bookcase':return onward('collection',{uid:pick})
  case 'book':return onward('codex',{from:'home',tab:'porcelain'})
  case 'bazaar':return onward('gacha')
  case 'kiln':return onward('kiln')
  case 'equip':if(!q)return;d.showpiece=q.id;redraw();fill();persist();tell(P.displayName(q)+' 随行');return
  case 'fire':{
   if(!q)return
   const price=P.UPGRADE[q.level+1]
   if(!price||!spend(price.silver,price.cailiao))return
   q.level++;redraw();fill();persist();tell(P.displayName(q)+' 升至 '+q.level+' 级');return
  }
  case 'train':return trainHero()
  case 'march':return run()
  case 'hero':case 'pots':case 'select':return page(act)
 }
}
function swap(i){
 if(i!==0)return
 a.arm=i;reel.arm(i);redraw();persist()
 if(cur!=='hall')for(const b of desk.querySelectorAll('[data-arm]'))b.setAttribute('aria-pressed',String(+b.dataset.arm===i))
 if(cur==='hero')fill()
}
function pref(on){
 $('#prefSheet').hidden=!on;shop.inert=on
 if(on){$('#fullPanel').hidden=!document.fullscreenEnabled;$('#prefClose').focus()}else $('#pref').focus()
}
const lesson=$('#lesson'),movie=$('#showcase'),toggle=$('#movieToggle'),readout=$('#hint')
let index=0,stopped=false
// 同一场实机演示可以按动作定位。按触屏和键鼠的实际操作分别写提示。
const touchGuide=matchMedia('(pointer:coarse)').matches
const pages=[
 [['玩法','两种玩法，一座窑','<b>御瓷行 · 大地图肉鸽闯关</b><br>打败首领，开宝匣带回高品阶瓷器，编进守窑队伍。<br><b>守窑 · 瓷器塔防</b><br>通关得武器碎片和修习手记。用手记升级少年，再去闯关。','先闯青岚窑，首通可得青花天球瓶。','已有基础瓷器，也可以直接守窑。']],
 [['自动攻击','自动攻击','走近瓷怪，少年会<b>自动挥剑</b>。保持在剑的攻击范围内，绕到敌人侧面。','先练走位，躲开地上的预警。',touchGuide?'推左侧摇杆移动':'W A S D　移动','a'],
 ['闪避反击','闪避反击','等攻击快要落下时，'+(touchGuide?'点<b>闪身</b>':'按<b>空格</b>闪身')+'。金光亮起，马上'+(touchGuide?'点<b>追斩</b>':'按 <b>E</b> 追斩')+'，折返连斩两剑。','平时按重斩。闪反成功后，重斩会变成追斩。',touchGuide?'闪身　→　金光亮起　→　追斩':'空格闪身　→　金光亮起　→　E 追斩','b'],
 ['大招','一剑开天门','击碎瓷怪、闪反都能积攒剑气。<b>金条蓄满</b>后，'+(touchGuide?'拖动开天键瞄准，松开出剑。':'按住 <b>Q</b>，用方向键瞄准，松开 Q 出剑。'),'把几只瓷怪引成一列，能一剑斩中更多目标。',touchGuide?'按住开天　→　拖动定向　→　松开':'按住 Q　→　调整方向　→　松开 Q','c'],
 ['机关','探一探岔路','青岚窑的竹林里藏着<b>窑灯</b>。靠近它，能回复气血，还能把剑气蓄满。','留意水纹、木箱和青瓷灯，路边也有惊喜。','看左上角小地图，找一找青色光点。','d']],
 [['挑坯','挑坯','<b>坯</b>是还没上釉的瓷器。用银两在窑市挑坯，器形决定它烧好后能做什么。','梅瓶擅长远攻，香炉能拦住路上的敌人。','窑场　→　挑坯　→　挑一件'],
 ['装匣','装匣上釉','进<b>烧窑</b>选一到五件坯，指定一件主烧，再给瓷坯配釉。<b>主烧</b>能享受窑变加成。','初次可点推荐选坯，配齐三种釉色更容易窑变。','选坯　→　定主烧　→　选釉　→　装匣入窑'],
 ['满窑','留出火路','沿箭头移动窑托，让空隙从<b>窑头连到窑尾</b>。火路接通，就能点火烧制。','火路经过火印，主烧更容易窑变。','满窑　→　接通火路　→　烧成　→　开窑'],
 ['编队','开窑编队','出窑的成器会进<b>瓷器库</b>。把它和闯关带回的瓷器编进队伍，就能去守窑。','守窑获胜后，回角色页用修习手记升级。','瓷器库　→　编队　→　守窑']]
]
let stepNo=0
function sync(){
 if(lesson.hidden||index!==1)return
 $('#line').style.width=(movie.duration>0?movie.currentTime/movie.duration*100:0)+'%'
 toggle.setAttribute('aria-label',movie.paused?'播放演示':'暂停演示')
 toggle.dataset.paused=String(movie.paused);toggle.querySelector('span').textContent=movie.paused?'▶':'Ⅱ'
 if(movie.error)readout.textContent=pages[index][stepNo][4]+'（演示无法播放）'
}
function playGuide(){if(index===1)movie.play().catch(sync)}
function teach(i,n=0){
 if(lesson.hidden){lesson.hidden=false;shop.inert=true;reel.leave(false)}
 index=i;stepNo=n;stopped=false;lesson.dataset.unit=i
 const [,title,body,tip,hint,key]=pages[i][n]
 $('#lessonTitle').textContent=title;$('#lessonWords').innerHTML=body;$('#lessonTip').textContent=tip;readout.textContent=hint
 $('#lessonClose').innerHTML=(a.learned?'返回窑场':'跳过指引')+' <span>›</span>'
 $('#lessonNext').textContent=!i?'先学御瓷行':n<3?'下一步 · '+pages[i][n+1][0]:i===1?'再学烧窑':'回到窑场'
 $('#lessonTry').textContent=i===2?'去烧窑　→':'去御瓷行　→'
 for(const b of lesson.querySelectorAll('[data-guide]'))b.setAttribute('aria-pressed',String(+b.dataset.guide===i))
 $('#lessonSteps').innerHTML=i?pages[i].map(([k],j)=>`<button data-moment="${j}" aria-pressed="${j===n}"><small>0${j+1}</small>${k}</button>`).join(''):''
 movie.pause();movie.hidden=toggle.hidden=$('#line').hidden=!key
 $('#lessonStill').hidden=!!key
 if(key){
  movie.loop=true;movie.muted=!a.sound;movie.poster='../源稿/示范'+key+'.jpg';movie.src='../源稿/示范'+key+'.mp4';movie.load();sync();if(!still())playGuide()
 }else $('#lessonStill').src='../源稿/'+(i?'烧制'+(n+1)+'.jpg':'护火入场.webp')
 lesson.scrollTop=0;$('#lessonNext').focus({preventScroll:true})
}
function advanceGuide(back){
 if(back){if(stepNo)teach(index,stepNo-1);else if(index)teach(index-1,index===2?3:0);return}
 if(stepNo<pages[index].length-1)teach(index,stepNo+1)
 else if(index<2)teach(index+1);else finishGuide(false)
}
$('#lessonSteps').onclick=e=>{const b=e.target.closest('[data-moment]');if(b)teach(index,+b.dataset.moment)}


function finishGuide(direct){
 movie.pause();lesson.hidden=true;shop.inert=false;a.learned=true;persist()
 if(direct){if(index!==2)return page('select');return onward('kiln')}
 reel.leave('hall',still(),a.arm)
 $('#askMaster').focus({preventScroll:true})
}
function guidance(){
 $('#askMaster').onclick=()=>teach(0)
 toggle.onclick=()=>{if(movie.paused)playGuide();else movie.pause()}
 for(let evt of ['timeupdate','pause','playing','loadeddata','error'])movie.addEventListener(evt,sync)
 for(let btn of lesson.querySelectorAll('[data-guide]'))btn.onclick=()=>teach(+btn.dataset.guide)
 $('#lessonNext').onclick=()=>advanceGuide(false)
 $('#lessonTry').onclick=()=>finishGuide(true)
 $('#lessonClose').onclick=()=>finishGuide(false)
 document.addEventListener('visibilitychange',()=>{if(lesson.hidden)return
  if(document.hidden){stopped=!movie.paused;movie.pause()}else if(stopped)playGuide()})
}
function init(){
 guidance()
 begin()
 const stage=$('#stage')
 document.body.classList.add('yardReady')
 $('#crafts').innerHTML=shopNav.slice(0,2).map(([t,s])=>control(t,s)).join('')
 $('#kilns').innerHTML=shopNav.slice(2).map(([t,s])=>control(t,s)).join('')
 $('#startYard').onclick=()=>{home();BXY.Music?.volume();if(!a.learned)teach(0);if(!diskOK)tell('本次进度仅在当前窗口保留')}
 $('#goBack').onclick=()=>page(cur==='hall'?'cover':'hall')
 $('#signature').onclick=()=>page('hero')
 $('#pref').onclick=()=>pref(true);$('#prefClose').onclick=()=>pref(false)
 $('#prefSound').onclick=()=>{a.sound=!a.sound;applySettings();persist();if(a.sound)U.sfx('chime')}
 $('#prefFx').onclick=()=>{a.fx=!a.fx;applySettings();persist()}
 $('#fullPanel').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{tell('当前环境无法全屏')}}
 document.addEventListener('fullscreenchange',()=>$('#fullPanel').textContent=document.fullscreenElement?'退出全屏':'全屏')
 $('#exitRun').onclick=$('#stopLoad').onclick=back
 $('#escapeShell').onclick=()=>{if(!U.transitioning&&!$('.modal'))U.go('home')}
 root.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||b.disabled)return
  if(a.sound&&!['openSound','playStory'].includes(b.id))U.sfx('tok')
  if(b.dataset.yard)choose(b.dataset.yard)
  if(b.dataset.arm!==undefined)swap(+b.dataset.arm)
  if(b.dataset.map!==undefined){a.chapter=+b.dataset.map;fill();persist()}
  if(b.dataset.pot){const coord=$('.shelf').scrollTop;pick=b.dataset.pot;fill();$('.shelf').scrollTop=coord}
 })
 window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return
  if(!lesson.hidden){
   if(e.code==='Escape'){e.preventDefault();finishGuide(false)}
   if(e.code==='ArrowRight'||e.code==='ArrowLeft'){e.preventDefault();advanceGuide(e.code==='ArrowLeft')}
   if(e.code==='Tab'){
    const list=[...lesson.querySelectorAll('button')].filter(b=>!b.hidden),n=list.indexOf(document.activeElement)
    e.preventDefault();list[(n+(e.shiftKey?-1:1)+list.length)%list.length].focus()
   }
   return
  }
  if(!receipt.hidden){
   if(e.code==='Escape'){e.preventDefault();receipt.querySelector('[data-claim="back"]').click()}
   return
  }
  if(frame){if(e.code==='Escape')back();return}
  if(root.hidden){
   if(e.code==='Escape'&&!U.transitioning&&!$('.modal')&&!$('#stage [role=dialog]')&&!['battle','kiln','result'].includes(U.current)){
    const backButton=$('.screen [data-back]');if(backButton)backButton.click()
   }
   return
  }
  if(cur==='cover'&&['Enter','Space'].includes(e.code)&&['openSound','replayReel','skipReel'].includes(e.target.id))return
  if(cur==='cover'&&['Escape','Enter','Space'].includes(e.code)&&reel.playing()){e.preventDefault();reel.finish();return}
  if(e.code==='Escape'){e.preventDefault();if(!$('#prefSheet').hidden)pref(false);else if(cur!=='cover')$('#goBack').click();return}
  if(!$('#prefSheet').hidden)return
  if(cur==='cover'&&['Enter','Space'].includes(e.code)&&e.target.id!=='replayReel'){e.preventDefault();$('#startYard').click();return}
  if(cur!=='cover'&&cur!=='pots'&&/^Digit[123]$/.test(e.code))swap(+e.key-1)
 })
 addEventListener('bxy-screen-ready',()=>{
  $('#escapeShell').hidden=U.current==='home'||!!document.querySelector('.screen [data-back]')||['battle','result','kiln','review'].includes(U.current)
  if(U.current!=='home')persist()
 })
 U.register('home',{enter(){
  $('#escapeShell').hidden=true;page(!started?'cover':returnTo==='hero'?'hero':returnTo==='pots'?'pots':'hall')
  returnTo='hall'
 },leave(){stage.inert=false}})
 addEventListener('pagehide',persist)
}
return {init,victoryLoot,showGrowth}
})()
