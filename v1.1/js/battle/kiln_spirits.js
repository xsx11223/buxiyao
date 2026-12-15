// 寒潮与春潮。面朝本地 +Z。躯干、翼根、手足各用独立的关节，装饰随骨架运动。
import * as T from 'three';
import {pi,tau,group,contour,atelier} from './ceramic_sculpt.js';
export const spirits=['youshuang','dongxiabing','feihuiya','suibingtuan','suibing','shuangling','niwa','linpi','sunjiang','xu_e','shimo'];
const frost=[0x132852,0x1a78ac,0x31d2f5,0xe9ffff],ice=[0x1d4c8c,0x73e6ff,0xf5ffff],night=[0x071225,0x163153,0x316380],
  ink=0x08142a,por=[0x568cb3,0xc5f3f6,0xfff6e7],gold=[0x85421a,0xe3a14b,0xffeb9b],sand=[0x411e25,0x935234,0xe99d59],
  mud=[0x1c2732,0x594139,0xad6d41],jade=[0x0c4040,0x42ab75,0xe6ec73],stone=[0x221c2e,0x494559,0x75666b],
  flame=[0x951c1c,0xff5729,0xffda58],cold=0xc4ffff,warm=0xffec73;
const models=new Map(),clamp=t=>Math.max(0,Math.min(1,t)),ease=x=>(x=clamp(x),x*x*(3-2*x));
// 图鉴演示移速、每个步态周期走过的格数、起伏、移重、扭转。
export const strides={
  youshuang:[.55,.58,.012,.037,.105],dongxiabing:[.3,.587,.036,.048,.14],feihuiya:[.57,1.63,0,.042,.053],
  suibingtuan:[.45,.82,.019,.016,.025],suibing:[.85,.38,.008,.023,.064],shuangling:[.5,1.2,.008,.03,.036],
  niwa:[.55,.461,.007,.008,.024],linpi:[.4,.371,.052,.046,.115],sunjiang:[.35,.382,.041,.035,.14],
  xu_e:[.8,1.21,0,.043,.086],shimo:[.28,.523,.064,.078,.136]
};
function sculpt(kind,field){
  const root=group(null,'spirit'),body=group(root,'body'),head=group(body,'head'),glow=group(head,'lumen');
  const {add,oval,gem,rim,spine,line,bake}=atelier(field),sides=[-1,1];
  const horn=(g,c,a,b,r,curve=.014,n=6)=>{
    const [x,y,z]=a,[u,v,w]=b;
    spine(g,c,[[x,y,z,r*.52],[(x*2+u)/3,(y*2+v)/3,(z*2+w)/3,r],[(u*2+x)/3,(v*2+y)/3,(w*2+z)/3-curve,r*.61],[u,v,w,.001]],n,true);
  };
  const dot=(g,c,x,y,z,r)=>oval(g,c,x,y,z,r,r,r);
  const face=(y,z,w,c,stern=false)=>{
    const g=group(head,'面甲',0,y,z);g.rotation.x=-.5;
    const eyes=group(g,'eyes');
    oval(g,[ink,0x122137,0x0d1a32],0,0,-.021,w,.58*w,.44*w);
    for(const s of sides){
      const x=s*w;
      oval(eyes,c,x*.43,.015*w,w*.37,w*.151,w*(stern?.20:.254),w*.08,-s*(stern?.54:.12));
      dot(eyes,0xffffff,x*.41,.105*w,w*.444,w*.055);
      spine(g,stern?gold:por,[[x*.035,.13*w,.4*w,.006],[x*.42,.39*w,.31*w,.106*w],[x*.78,.54*w,.163*w,.105*w],[x*1.14,.81*w,-.02*w,.001]],7);
      line(g,stern?gold:ice,[[x*.97,.22*w,.01*w],[x*.88,-.23*w,.088*w],[x*.52,-.49*w,.119*w],[0,-.55*w,.095*w]],.038*w);
    }
    gem(g,gold,0,.56*w,.25*w,.13*w,.198*w,.11*w);
    return g;
  };
  // 冰棱外壳的釉面刻缝，分段的铜包边和层叠叶尖在俯视下也能辨认。
  function badge(g,x,y,z,r,hot=false){
    const b=group(g,'炉心',x,y,z);b.rotation.x=-.38;
    rim(b,gold,0,0,0,r,.12*r,0);
    gem(b,hot?flame:ice,0,0,.018,r*.83,r*1.14,r*.39,pi/4);
    gem(b,hot?warm:cold,0,.04*r,.43*r,.31*r,.7*r,.11*r);
    for(let j=0;j<4;j++)dot(b,por,Math.cos(j*pi/2)*r,Math.sin(j*pi/2)*r,.041*r,r*.119);
  }
  function frill(g,y,r,n,colors,up=0){
    for(let i=0;i<n;i++){
      const a=tau*i/n,x=Math.sin(a),z=Math.cos(a),q=group(g,'瓣',0,y,0);q.rotation.y=a;
      spine(q,colors[i%colors.length],[[0,.04,.3*r,.02],[0,.01,r*.8,.36*r,.12*r],[0,-.014+up,r,.23*r,.09*r],[0,up*1.6,r*1.17,.002]],7);
    }
  }
  function foot(s,c,r=.11){
    const g=group(root,'leg'+s,s*r*1.04,1.5*r,0);
    oval(g,c,0,-.41*r,.04*r,r*.88,.96*r,r);
    oval(g,night,0,-1*r,.28*r,r,.53*r,1.25*r);
    rim(g,gold,0,-.57*r,0,r*.91,r*.092);
  }
  if(kind==='suibing'){
    // 碎冰是剥落的薄晶片，尖头短足，与游霜的圆冠区分。
    root.scale.setScalar(.686);head.position.y=.263;
    gem(head,frost,0,.009,0,.245,.253,.227);
    for(const s of sides){
      horn(head,ice,[s*.084,.06,-.018],[s*.241,.225,-.095],.066);
      gem(head,ice,s*.183,-.118,.027,.102,.083,.146,-s*.34);
      const foot=group(root,'leg'+s,s*.099,.071,0);
      gem(foot,night,0,0,.05,.078,.069,.119);
    }
    horn(head,ice,[0,.061,-.021],[-.009,.455,-.084],.142);
    const a=face(.022,.184,.172,cold,true);
    line(a,ice,[[-.085,-.052,.084],[0,-.076,.092],[.085,-.052,.084]],.006);
  }
  if(kind==='youshuang'||kind==='suibingtuan'){
    const ball=kind==='suibingtuan' ;
    head.position.y=.287;
    oval(head,frost,0,0,-.03,.314,.288,.32);
    if(!ball){
      frill(head,-.202,.315,11,[ice,frost,por],.026);
      for(const s of sides){
        horn(head,frost,[s*.164,.045,0],[s*.35,.413,-.157],.099);
        horn(head,ice,[s*.251,-.06,-.03],[s*.46,.14,-.18],.071);
        oval(head,ice,s*.24,-.095,.159,.079,.113,.101,-s*.45);
        line(head,por,[[s*.252,.02,.168],[s*.242,.196,.067],[s*.185,.217,-.126],[s*.09,.128,-.27]],.012);
      }
      horn(head,ice,[0,.156,.031],[0,.41,-.072],.121);
      rim(head,gold,0,-.169,0,.265,.015);
      badge(head,0,.188,.224,.058);
    }else{
      const shell=group(head,'shell');
      for(let i=0;i<13;i++){
        const a=i*2.4,y=1-i/6,l=Math.sqrt(Math.max(0,1-y*y)),x=l*Math.cos(a),z=l*Math.sin(a);
        if(z>.48&&y>-.4)continue;
        gem(shell,i%3?ice:frost,x*.277,y*.25,z*.276,.18,.18,.175,a,.28);
        horn(shell,ice,[x*.22,y*.21,z*.22],[x*.486,.428*y,z*.487],.1);
      }
      rim(head,gold,0,.002,0,.379,.018,pi/2+.34);
      head.position.y=.405;
    }
    face(.046,.219,ball?.222:.226,cold,ball);
    if(kind==='youshuang')root.scale.setScalar(.88);
  }
  if(kind==='shimo'){
    // 炉兽。胸前砌出拱门，岩肩压低，双侧留出回卷的陶角。
    const coal=[0x181322,0x32263a,0x5c4a52],copper=[0x702322,0xbc5332,0xffb854],lava=[0xb61711,0xff5c17,0xffe15a];
    root.scale.setScalar(1.17);
    body.position.y=.499;
    head.position.set(0,.616,.059);
    gem(body,coal,0,.12,-.048,.555,.511,.439);
    const sun=group(body,'breath',0,.139,.336);sun.rotation.x=-.32;
    const lip=group(body,'arch',0,.143,.34);lip.rotation.x=-.32;
    oval(lip,0x280e21,0,0,0,.327,.336,.105);
    rim(lip,copper,0,0,.069,.264,.028,0);
    rim(sun,lava,0,0,.097,.211,.017,0);
    for(let i=0;i<14;i++){
      const a=tau*i/14,g=group(lip,'brick',.307*Math.sin(a),.305*Math.cos(a),.055);
      g.rotation.z=-a;
      gem(g,stone,0,0,.006,.083,.094,.086);
      gem(g,i%2?copper:gold,0,.005,.081,.025,.041,.018);
    }
    for(let i=-2;i<=2;i++){
      const x=.063*i;
      spine(sun,lava,[[x,-.165+.01*i*i,.111,.024],[x-.018,-.064,.11,.074],[x+.017,.017,.116,.046],[x-.016,.192-.03*i*i,.102,.001]],7,true);
    }
    gem(sun,0xffed9b,0,-.043,.172,.046,.128,.034);
    const mask=group(head,'shell');
    gem(head,coal,0,.035,.002,.383,.295,.339);
    gem(head,stone,0,-.085,.219,.29,.168,.169);
    const eyes=group(head,'eyes');
    for(const s of sides){
      const leg=group(root,'leg'+s,s*.278,.34,0);
      gem(leg,coal,0,0,0,.246,.244,.229);
      gem(leg,stone,s*.042,-.177,.07,.265,.19,.275);
      for(let j=-1;j<2;j++)gem(leg,copper,s*.039+j*.113,-.229,.275,.067,.105,.128,.14);
      const a=group(body,'arm'+s,s*.459,.257,.055);
      gem(a,coal,s*.075,-.072,0,.205,.289,.218);
      gem(a,stone,s*.212,-.302,.021,.286,.294,.303);
      for(let j=-1;j<=1;j++){
        gem(a,coal,s*(.234+j*.119),-.456,.178,.091,.159,.123,-s*.19);
        line(a,lava,[[s*(.235+j*.119),-.375,.274],[s*(.252+j*.119),-.415,.29],[s*(.218+j*.119),-.486,.294]],.009);
      }
      for(let j=0;j<3;j++){
        const r=.238+.046*j,d=.097-j*.109;
        gem(mask,coal,s*(.487+.072*j),-.239+d,-.118,r,.154,r*.92,s*.3);
        horn(mask,stone,[s*.43,-.292+d,-.075],[s*(.82+.1*j),d-.034,-.285],.166,0,6);
        horn(mask,flame,[s*(.509+.062*j),-.236+d,.079],[s*(.798+.088*j),d-.077,-.113],.037);
      }
      for(let j=0;j<2;j++){
        const flue=group(body,'烟道',s*(.099+.208*j),.37,-.34);
        flue.rotation.set(-.24,0,-s*(.19+.19*j));const h=.657-.204*j;
        add(flue,contour([[.136,0],[.108,h-.087],[.151,h-.062],[.145,h],[.1,h],[.097,h-.06]],8),coal);
        for(const y of [h-.02,h-.081,h-.17])rim(flue,y===h-.081?flame:copper,0,y,0,y===h-.02?.139:.113,.017);
        dot(flue,flame,0,h-.008,0,.09);
        horn(flue,lava,[0,h-.06,0],[s*.06,h+.186,-.07],.063);
      }
      // 螺角换半径，靠近末端收成尖梢。
      spine(head,copper,[[s*.175,.06,0,.103],[s*.354,.196,.036,.142],[s*.536,.312,-.013,.119],[s*.571,.444,-.034,.078],[s*.535,.557,-.01,.042],[s*.477,.58,.051,.002]],11,true);
      horn(head,gold,[s*.281,.051,.208],[s*.499,.198,.151],.066);
      gem(head,ink,s*.142,.044,.308,.159,.084,.07,s*.21);
      oval(eyes,0xff941f,s*.138,.053,.374,.092,.028,.021,s*.37);
      gem(eyes,0xffedaa,s*.112,.047,.39,.016,.036,.012);
      spine(head,stone,[[s*.006,.047,.375,.024],[s*.148,.144,.326,.081],[s*.31,.185,.179,.105],[s*.378,.248,.055,.004]],6,true);
      horn(head,por,[s*.157,-.196,.264],[s*.232,-.021,.442],.059);
      for(let j=0;j<3;j++)horn(head,stone,[s*(.169+j*.049),-.043,.198],[s*(.154+j*.14),-.271+.024*j,.29-j*.098],.072);
      line(head,lava,[[s*.24,.156,.275],[s*.186,.186,.293],[s*.201,.214,.23],[s*.128,.25,.178]],.009);
    }
    gem(head,copper,0,.156,.287,.078,.146,.074);
    gem(eyes,0xffb92e,0,.178,.353,.031,.07,.01);
    gem(head,coal,0,-.011,.361,.107,.083,.063);
    for(let i=-2;i<=2;i++)gem(head,sand,i*.052,-.129,.376,.031,.061,.024);
  }
  if(kind==='dongxiabing'){
    // 山文甲与冰梅。身体以层叠的青白瓷匣钵构成，左臂独立举起六瓣瓷盾，盔缨向后飘。
    const cel=[0x315b82,0x83c6da,0xeafbf6,0xfffbeb],indigo=[0x06132c,0x143161,0x1f86a6],teal=[0x055071,0x0faab2,0xa9ffeb];
    const brass=[0x865428,0xf3c376,0xffedbc],milk=0xe4fbff;
    root.scale.setScalar(.766);body.position.y=.227;head.position.set(0,.703,-.006);
    const lacquer=(g,c,v,n=36)=>add(g,contour(v,n),c);
    for(const s of sides){
      const l=group(root,'leg'+s,s*.129,.169,0);
      l.rotation.y=s*.096;
      oval(l,indigo,0,0,0,.102,.146,.102);
      oval(l,indigo,0,-.11,.032,.115,.062,.169);
      oval(l,cel,0,-.087,.09,.105,.061,.129);
      rim(l,brass,0,-.052,0,.102,.012);
      spine(l,brass,[[0,-.093,.214,.002],[0,-.056,.191,.014],[0,-.041,.129,.018],[0,-.012,.099,.003]],6);
    }
    lacquer(body,indigo,[[.03,-.054],[.269,-.053],[.291,-.02],[.198,.227],[.288,.479],[.238,.542],[.11,.546]],24);
    for(let i=0;i<10;i++){
      const a=group(body,'甲片');a.rotation.y=tau*i/10;
      spine(a,cel,[[0,.19,.191,.048,.017],[0,.125,.233,.078,.033],[0,.017,.286,.098,.035],[0,-.049,.307,.026,.014],[0,-.06,.307,.001]],9);
      line(a,brass,[[-.075,.01,.312],[0,-.035,.331],[.075,.01,.312]],.006);
      gem(a,indigo,0,.063,.307,.019,.045,.011);
    }
    for(let j=0;j<2;j++){
      const h=.245+.101*j,r=.234+j*.031;
      add(body,contour([[r-.041,0],[r-.005,0],[r,.045],[r+.017,.105],[r+.017,.116],[r-.018,.116]],40),cel,0,h,0);
      rim(body,indigo,0,h+.037,0,r,.009);
    }
    rim(body,brass,0,.186,0,.235,.019);
    rim(body,brass,0,.222,0,.223,.008);
    badge(body,0,.202,.24,.069);
    // 青蓝织领交叠于胸前。
    for(const s of sides){
      spine(body,indigo,[[s*.228,.487,.055,.036],[s*.167,.454,.194,.056,.028],[s*.087,.415,.255,.043,.021],[s*-.046,.315,.251,.005]],9);
      line(body,brass,[[s*.232,.493,.074],[s*.184,.435,.205],[s*.114,.392,.273],[s*-.01,.309,.257]],.008);
    }
    const shell=group(head,'shell');
    oval(head,indigo,0,.018,0,.291,.264,.274);
    const mask=group(head,'面甲',0,.022,.212);mask.rotation.x=-.295;
    oval(mask,0x06182c,0,0,-.022,.244,.153,.106);
    const eyes=group(mask,'eyes');
    for(const s of sides){
      oval(eyes,0x9cffff,s*.088,.013,.08,.021,.05,.012,-s*.32);
      oval(eyes,0xffffff,s*.084,.029,.091,.011,.023,.005);
      line(mask,brass,[[s*.234,.019,.021],[s*.188,-.08,.043],[s*.096,-.129,.044],[0,-.16,.044]],.009);
      spine(mask,cel,[[s*.045,-.166,.03,.004],[s*.154,-.133,.034,.039],[s*.222,-.074,.022,.058],[s*.261,.086,-.007,.042],[s*.28,.153,-.088,.004]],10);
    }
    // 兜鍪下缘宽于头身，青花细边与中心的雪青护额在塔防视距也能辨认。
    const helm=group(head,'盔沿',0,.083,0);helm.rotation.x=-.12;
    lacquer(helm,cel,[[.071,-.01],[.354,-.003],[.381,.025],[.33,.043],[.293,.081],[.263,.134],[.186,.193],[.109,.222],[.01,.236]],44);
    rim(helm,brass,0,.023,0,.372,.012);
    rim(helm,indigo,0,.039,0,.337,.011);
    for(let j=0;j<12;j++){
      const plate=group(helm,'甲片');plate.rotation.y=(j+.5)*tau/12;
      line(plate,indigo,[[0,.216,.13],[0,.164,.228],[0,.119,.283],[0,.071,.308]],.007);
      gem(plate,teal,0,.078,.303,.021,.036,.01,0,-.41);
    }
    for(const s of sides){
      const a=group(body,'arm'+s,s*.297,.438,-.001);
      oval(a,indigo,s*.052,-.154,0,.091,.214,.115,-s*.34);
      for(let i=0;i<3;i++){
        const y=.071-i*.059,r=.108+.016*i;
        spine(a,i===2?teal:cel,[[s*.002,y+.022,-.12,.011],[s*.045,y+.038,-.016,r,.053],[s*.058,y,.088,r*.79,.052],[s*.09,y-.078,.159,.022,.012]],12);
        line(a,brass,[[s*.156,y+.011,-.042],[s*.156,y,.039],[s*.138,y-.03,.108],[s*.092,y-.08,.159]],.006);
      }
      oval(a,cel,s*.131,-.237,.023,.103,.131,.119,-s*.14);
      rim(a,brass,s*.137,-.281,.034,.103,.014);
      oval(a,indigo,s*.14,-.334,.062,.101,.11,.116);
      // 层叠的侧翼收拢后向上翻起，避免与石魔的横展肩甲相似。
      for(let j=0;j<3;j++){
        const x=.372+.062*j,y=.145+.115*j;
        spine(shell,j===1?teal:cel,[[s*.218,-.045,-.016,.027],[s*.289,.013,-.036,.071,.047],[s*(x-.044),y*.6,-.104,.052,.032],[s*x,y,-.21,.003]],11);
        line(shell,brass,[[s*.26,-.022,.019],[s*.319,.044,-.018],[s*(x-.003),y,-.207]],.006);
      }
      spine(helm,brass,[[s*.014,.014,.369,.019],[s*.084,.055,.358,.029],[s*.195,.087,.252,.026],[s*.286,.124,.183,.001]],10);
    }
    const jewel=group(helm,'额珠',0,.074,.343);jewel.rotation.x=-.415;
    gem(jewel,brass,0,0,0,.079,.131,.024);
    gem(jewel,teal,0,0,.021,.05,.099,.02);
    gem(jewel,0xedffff,0,.002,.044,.015,.051,.01);
    const plume=group(helm,'plume',0,.212,0);
    for(let j=-1;j<2;j++)spine(plume,j?teal:ice,[[0,0,0,.023],[j*.022,.096,-.041,.053],[j*.067,.19,-.167,.071,.042],[j*.105,.173,-.328,.064,.033],[j*.093,.026,-.535,.036,.02],[j*.042,-.01,-.723,.001]],11);
    rim(helm,brass,0,.218,0,.093,.015);rim(helm,brass,0,.246,0,.069,.011);
    const disk=group(body.getObjectByName('arm1'),'雪盾',.138,-.248,.181);
    disk.rotation.set(-.22,.249,0);
    oval(disk,indigo,0,0,0,.291,.291,.065);
    for(const [r,c,w] of [[.29,brass,.014],[.259,cel,.009],[.184,brass,.005]])rim(disk,c,0,0,.04,r,w,0);
    for(let j=0;j<6;j++){
      const petal=group(disk,'甲片');petal.rotation.z=j*pi/3;
      spine(petal,ice,[[0,.014,.074,.01],[0,.141,.067,.055,.027],[0,.199,.064,.032,.018],[0,.267,.052,.001]],7,true);
      for(const s of sides)line(petal,brass,[[s*.039,.117,.088],[s*.083,.148,.076],[s*.093,.187,.076]],.005);
      gem(petal,teal,.138,.239,.05,.018,.022,.017);
    }
    rim(disk,brass,0,0,.097,.072,.011,0);gem(disk,teal,0,0,.109,.068,.068,.047);
  }
  if(kind==='shuangling'){
    head.position.y=.54;
    add(head,contour([[.04,-.207],[.29,-.185],[.33,-.142],[.31,-.094],[.213,.007],[.18,.155],[.137,.223],[.011,.26]],44,(a,v)=>1+.037*Math.cos(a*8)),frost);
    rim(head,gold,0,-.116,0,.321,.021);rim(head,por,0,-.067,0,.277,.017);
    rim(head,gold,0,.3,0,.086,.018,0);face(.079,.194,.16,cold);
    for(let j=0;j<12;j++){
      const a=tau*j/12;gem(head,ice,.246*Math.sin(a),-.03,.246*Math.cos(a),.024,.049,.026);
    }
    for(let i=0;i<3;i++){
      const hook=group(body,'hook'+i,0,.433,0);hook.rotation.y=i*tau/3+.2;
      const g=group(hook,'bell'+i,0,-.433,0);
      line(g,gold,[[0,.456,.166],[0,.4,.301],[0,.31,.339]],.012);
      add(g,contour([[.03,.005],[.112,.02],[.105,.08],[.069,.157],[.008,.17]],20),por,0,.156,.338);
      rim(g,gold,0,.181,.338,.106,.011);dot(g,frost,0,.133,.338,.05);
    }
    for(const s of sides)horn(head,ice,[s*.135,0,-.024],[s*.395,.29,-.198],.1);
    badge(head,0,-.108,.322,.055);
  }

  if(kind==='feihuiya'||kind==='xu_e'){
    const moth=kind==='xu_e',wing=moth?[0xf2b56e,0xffefb8,0xfffbed]:night;
    oval(body,moth?sand:night,0,.015,-.07,.14,.15,.299);
    head.position.set(0,.052,.14);
    oval(head,moth?mud:night,0,.039,.025,.168,.144,.17);
    face(.044,.127,.156,moth?warm:cold,!moth);
    for(const s of sides){
      const g=group(body,'wing'+s,s*.079,.07,-.035);
      if(moth){
        for(let i=0;i<2;i++){
          const x=s*(i?.245:.285),z=i?-.114:.116;
          oval(g,wing,x,0,z,.27,.066,.168,0,0,s*(i?.64:-.51));
          oval(g,i?gold:jade,x+s*.061,.056,z,.112,.012,.097);
          oval(g,night,x+s*.063,.067,z,.081,.011,.057);
          dot(g,warm,x+s*.069,.078,z,.03);
          for(let j=0;j<6;j++){
            const a=j*.4-1;dot(g,por,x+s*.228*Math.cos(a),0,z+.123*Math.sin(a),.046);
          }
        }
        line(head,gold,[[s*.056,.125,0],[s*.128,.24,.052],[s*.203,.257,.108],[s*.225,.207,.127]],.013);
        dot(head,warm,s*.222,.212,.122,.038);
        for(let j=-2;j<=2;j++)dot(body,wing,s*.108,.096,-.04+j*.064,.077);
      }else{
        for(let j=0;j<7;j++){
          const x=.699-j*.052,z=.21-j*.12;
          spine(g,j%2?night:[ink,0x253e66,0x397f98],[[0,0,.117-j*.039,.03],[s*x*.46,.01,z*.51,.045,.114],[s*x*.84,.006,z*.87,.03,.081],[s*x,-.026,z,.001]],8);
          spine(g,j%2?frost:ice,[[s*x*.77,.043,z*.77,.015],[s*x*.914,.021,z*.932,.021,.053],[s*x*1.04,-.032,z*1.04,.001]],6,true);
          line(g,gold,[[s*.045,.026,.081-j*.025],[s*x*.49,.068,z*.48],[s*x*.676,.054,z*.665]],.007);
        }
        horn(head,ice,[s*.083,.109,.011],[s*.208,.24,-.214],.068);
        horn(body,night,[s*.04,.03,-.155],[s*.169,-.018,-.52],.097);
        gem(body,frost,s*.131,-.008,-.424,.047,.04,.106);
      }
    }
    if(!moth){gem(head,gold,0,-.012,.263,.055,.051,.112);badge(body,0,.187,-.113,.07);}
    root.scale.setScalar(moth?.792:.93);
  }
  if(kind==='niwa'){
    // 泥胚露出朱砂底，背上挂斑驳的孔雀绿釉。眼皮、荷叶与四肢分开活动。
    const moss=[0x14262b,0x116364,0x7fc66e],cel=[0x176454,0x68cb83,0xecf2a9],honey=[0x88431e,0xffba4a,0xffeda4],clay=[0x472b29,0x9d5735,0xffc080];
    body.position.y=.196;head.position.set(0,.057,.083);
    oval(body,clay,0,.003,-.066,.28,.195,.298);
    oval(body,moss,0,.053,-.068,.286,.17,.293);
    oval(head,clay,0,-.06,.047,.273,.14,.215);
    oval(head,moss,0,.03,.053,.297,.152,.221);
    oval(head,[0xb06435,0xfac277,0xffe3a6],0,-.073,.108,.246,.098,.176);
    for(const s of sides){
      const g=group(body,'leg'+s,s*.207,-.006,-.143);
      oval(g,moss,s*.056,.023,-.044,.132,.144,.191,s*.43);
      oval(g,cel,s*.101,-.08,.038,.063,.055,.178);
      oval(g,clay,s*.128,-.146,-.056,.08,.042,.132);
      for(let j=0;j<4;j++)dot(g,j%2?gold:cel,s*(.154+.02*Math.sin(j)),.099-.023*j,.027-.05*j,.016);
      const arm=group(body,'arm'+s,s*.221,-.027,.098);
      oval(arm,moss,s*.059,-.014,.058,.084,.09,.127);
      for(let j=-1;j<=1;j++){
        line(arm,cel,[[s*.064,-.064,.097],[s*.087,-.121,.172],[s*(.093+j*.057),-.126,.24-Math.abs(j)*.021]],.016);
        oval(arm,honey,s*(.093+j*.057),-.126,.241-Math.abs(j)*.021,.026,.017,.032);
      }
      const eye=group(head,'蛙眼',s*.162,.126,.149);
      oval(eye,moss,0,0,0,.115,.108,.101);
      const lid=group(eye,'lid'+s,0,.018,.074);
      oval(lid,honey,0,0,0,.083,.077,.042);
      oval(lid,0x071a24,-s*.009,.002,.03,.062,.066,.033);
      dot(lid,0xffffff,-.023,.033,.059,.016);
      dot(lid,0xffeca1,.016,-.013,.063,.007);
      line(eye,cel,[[-.089,.037,.069],[-.062,.087,.066],[0,.102,.066],[.069,.086,.066],[.084,.046,.066]],.01);
      line(head,honey,[[s*.081,.026,.264],[s*.16,.009,.243],[s*.238,.042,.181],[s*.264,.062,.122]],.007);
      for(let j=0;j<4;j++)dot(head,j<2?cel:gold,s*(.134+.022*j),-.016-.009*j,.252-.014*j,.012-j*.001);
      oval(head,ink,s*.043,.027,.269,.008,.011,.008);
    }
    line(head,0x301c18,[[-.246,-.012,.174],[-.141,-.044,.25],[0,-.053,.285],[.141,-.044,.25],[.246,-.012,.174]],.006);
    for(let j=-1;j<=1;j++)line(body,j?cel:gold,[[j*.09,.128,-.271],[j*.087,.193,-.176],[j*.078,.219,-.066],[j*.075,.195,.062]],j?.026:.017);
    const leaf=group(head,'lotus',-.041,.189,-.039);
    leaf.rotation.z=.185;
    add(leaf,contour([[.003,.021],[.068,.037],[.156,.044],[.175,.061],[.172,.051],[.078,.022],[.003,.011]],48,(a,v)=>1+.067*Math.sin(a*7)*v),moss);
    for(let i=0;i<9;i++){
      let g=group(leaf,'瓣');g.rotation.y=tau*i/9;
      line(g,cel,[[0,.028,0],[0,.039,.071],[0,.048,.141],[0,.061,.162]],.004);
      spine(g,i%2?[0xc7624e,0xf49177,0xffedde]:[0xd7666e,0xffdddd,0xfff6dd],[[0,.025,0,.013],[0,.059,.031,.026,.013],[0,.091,.049,.021,.01],[0,.109,.074,.001]],8);
    }
    dot(leaf,gold,0,.087,0,.03);
    const dry=group(body,'dry');
    for(let i=0;i<7;i++)gem(dry,[0x815538,0xf29a53],Math.sin(i*5)*.163,.17+Math.cos(i)*.017,-.148+Math.cos(i*5)*.079,.08,.064,.083);
  }
  if(kind==='linpi'){
    for(const s of sides)foot(s,mud,.095);
    body.position.y=.16;
    add(body,contour([[.13,0],[.228,.056],[.26,.166],[.23,.259],[.15,.28],[.27,.348],[.256,.397],[.224,.4],[.2,.33]],32,(a,h)=>1+.032*Math.sin(a*16)),sand);
    rim(body,mud,0,.367,0,.263,.033);rim(body,gold,0,.283,0,.191,.015);
    head.position.y=.47;oval(head,mud,0,.02,0,.196,.187,.196);
    face(.023,.178,.168,warm,true);
    for(let j=0;j<14;j++){
      const a=tau*j/14,x=Math.sin(a),z=Math.cos(a);
      const drip=.185+.062*(.5+.5*Math.sin(j*5));
      line(body,j%3?mud:gold,[[x*.253,.38,z*.253],[x*.209,.312,z*.209],[x*.244,.238,z*.244],[x*.261,drip,z*.261]],.011);
      dot(body,j%3?sand:gold,x*.26,drip,z*.26,.018);
    }

    const lid=group(head,'lid',0,.131,-.017);lid.rotation.x=-.28;lid.rotation.z=.31;
    oval(lid,sand,0,.012,0,.304,.071,.304);
    rim(lid,jade,0,.028,0,.273,.02);dot(lid,gold,0,.087,0,.068);
    rim(lid,gold,0,.06,0,.166,.01);rim(lid,jade,0,.073,0,.087,.009);
    for(let j=0;j<14;j++)gem(lid,gold,Math.sin(j*tau/14)*.209,.053,.209*Math.cos(j*tau/14),.015,.013,.016);
    for(const s of sides){
      const a=group(body,'arm'+s,s*.219,.28,0);
      line(a,mud,[[0,0,0],[s*.132,-.102,.008],[s*.168,-.15,.128]],.068);
      oval(a,sand,s*.159,-.163,.165,.109,.09,.117);
      rim(a,gold,s*.156,-.11,.086,.078,.014,1.07);
      if(s===1){const ball=group(a,'ball',.17,-.118,.228);dot(ball,mud,0,0,0,.13);dot(ball,gold,0,.093,.03,.039);}
    }
    badge(body,0,.169,.256,.082,true);
  }
  if(kind==='sunjiang'){
    for(const s of sides)foot(s,mud,.129);
    body.position.y=.213;
    for(let i=0;i<3;i++){
      const node=group(body,'node'+i,0,i*.137,0);
      add(node,contour([[.27,0],[.317,.034],[.251,.157],[.221,.171]],12),i?jade:sand);
      rim(node,gold,0,.041,0,.312,.016);
      for(let j=0;j<8;j++){
        const q=group(node,'甲片');q.rotation.y=j*pi/4+.25;
        spine(q,j%2?sand:mud,[[0,.152,.246,.031],[0,.103,.272,.108,.04],[0,.056,.303,.12,.05],[0,-.018,.368,.009]],6,true);
      }
    }
    const lift=group(body,'lift',0,.151,0);lift.add(head);
    head.position.y=.142;
    oval(head,mud,0,0,0,.272,.197,.254);face(.011,.235,.203,warm,true);

    for(const s of sides){
      const arm=group(lift,'arm'+s,s*.235,.092,0);
      gem(arm,mud,s*.116,-.073,.016,.117,.161,.156);
      horn(arm,sand,[s*.07,-.097,.08],[s*.16,.136,-.21],.15);
      horn(arm,jade,[s*.083,-.05,.07],[s*.169,-.12,.302],.07);
      rim(arm,gold,s*.113,-.067,.025,.112,.019);
      horn(head,jade,[s*.219,.143,0],[s*.426,.234,-.19],.107);
    }
    // 笋壳笠的束带绕过帽檐，嫩叶沿一侧舒展。
    const leaf=[0x052f30,0x23835a,0xbeee75],bark=[0x482626,0xac6438,0xffd48a];
    const hat=group(head,'笠',0,.111,-.004);
    hat.rotation.z=-.061;
    add(hat,contour([[.032,-.049],[.338,-.031],[.391,.01],[.355,.035],[.256,.093],[.169,.191],[.087,.309],[.037,.378],[.001,.383]],40,(a,v)=>1+.035*Math.cos(12*a)),bark);
    for(let j=0;j<12;j++){
      const g=group(hat,'瓣');g.rotation.y=j*pi/6;
      line(g,gold,[[0,.016,.375],[0,.094,.258],[0,.2,.168],[0,.344,.07]],.0055);
      spine(g,leaf,[[0,.027,.36,.026,.008],[0,.045,.33,.059,.012],[0,.106,.243,.045,.013],[0,.18,.193,.001]],10);
    }
    rim(hat,leaf,0,.012,0,.374,.018);
    rim(hat,gold,0,.016,0,.391,.007);rim(hat,gold,0,.288,0,.108,.012);
    const sprig=group(hat,'sprig',0,.318,0);
    for(let j=-1;j<=1;j++){
      const x=j*.18+.073,l=j===1?.106:j===-1?.147:.201;
      spine(sprig,leaf,[[0,0,0,.023],[x*.35,l*.63,0,.053,.019],[x*.71,l,.002,.042,.021],[x,l*1.17,.003,.001]],11);
      line(sprig,0xffe39d,[[0,.022,.022],[x*.35,l*.63,.019],[x*.71,l,.021]],.004);
    }
    for(const s of sides){
      const ties=group(head,'tie'+s,s*.179,-.026,-.127);
      spine(ties,leaf,[[0,0,0,.019],[s*.128,-.072,-.047,.057,.028],[s*.202,-.161,-.107,.063,.024],[s*.317,-.163,-.184,.008]]);
    }
  }
  bake();return root;
}
// 只读取模拟器的朝向、剩余攻击时间和特殊状态。身体、出招和落脚共用连续渲染时钟。
export function spiritRig(kind,{show=false,seed=0}={}){
  if(!spirits.includes(kind))return null;
  const key=(show?'exhibit/':'field/')+kind;
  if(!models.has(key))models.set(key,sculpt(kind,!show));
  const obj=group(null,'潮灵'),rig=models.get(key).clone(true),flying=['feihuiya','xu_e'].includes(kind);
  // 只有战场上的普通小怪有轻微体型差。护甲、首领和图鉴保持标称尺寸。
  if(!show&&['youshuang','suibing','niwa','xu_e'].includes(kind)){
    const size=kind==='youshuang'?.857:kind==='xu_e'?.835:.94;
    rig.scale.multiplyScalar(size*(1+.051*Math.sin(4.57*seed)));
  }
  obj.add(rig);
  const bones={},mats=[];
  rig.traverse(n=>{
    if(n.isGroup)bones[n.name]=n;
    if(n.isMesh){
      const a=n.material=n.material.clone();mats.push(a);a.envMapIntensity=.5;
      if(!show)a.roughness=.42;
      if(kind==='shimo'&&n.parent.name!=='breath')a.roughness=.577;
      n.castShadow=!flying||show;
      if(n.parent.name==='breath'){a.emissive.set(0xff4115);a.emissiveIntensity=.58;}
      if(n.parent.name==='eyes'||n.parent.name==='lumen'){a.emissive.set(kind==='shimo'?0xff5d13:['niwa','linpi','sunjiang','xu_e'].includes(kind)?0xffb617:0x56eaff);a.emissiveIntensity=.56;}
    }
  });
  const b=bones.body,h=bones.head,rest=b.position.clone(),home=h.position.clone(),acid=kind==='shimo'||['linpi','sunjiang','niwa','xu_e'].includes(kind);
  const eye=bones.eyes?.children[0].material;
  const stage=rig.scale.x;let time=0,age=9,act='',charge=0,legs=0,run=0,growth=0,wings=0,hand=0,look=0;
  const phase=seed*2.399,arms=[],feet=[];
  let pace=strides[kind][0],facing=false,bank=0,shock=0,hitTime=1,awayX=0,awayZ=0;
  const quiet=!!window.BXY?.UI?.reduced;
  // 只移动上身，不动脚下的判定点。连击只取更重的那一次，避免来回抖。
  function struck(dx,dz,strength=1){
    if(quiet||hitTime<.095&&strength<=shock)return;
    const n=Math.hypot(dx,dz)||1;
    shock=strength;hitTime=0;awayX=dx/n;awayZ=dz/n;
  }
  legs=phase;wings=phase;
  for(let i of [-1,1]){
    if(bones['arm'+i])arms.push([bones['arm'+i],i]);
    if(bones['leg'+i])feet.push([bones['leg'+i],i,bones['leg'+i].position.y,bones['leg'+i].position.z]);
  }
  function cue(name){act=name;age=0;}
  function tick(f,t,dt,rain=false){
    time+=dt;age+=dt;
    const q=time+phase,walk=!f.blocker&&!f.wind&&!f.waiting&&!f.channel&&!f.air&&!(t<f.stunUntil)&&!f.still;
    run+=(Number(walk)-run)*(1-Math.exp(-dt*11));
    // 以实际移速推进步相。不同脚程、重心和摆幅，全程插值过渡。减速和停步也会收住惯性。
    const gait=strides[kind],spd=f.walkSpeed??f.spd??gait[0];
    pace+=(spd-pace)*(1-Math.exp(-dt*10));
    const move=run*pace,heavy=kind==='shimo',guard=kind==='dongxiabing',pot=kind==='linpi',frog=kind==='niwa';
    legs+=move*dt*tau/gait[1]*(1+.052*Math.sin(phase));wings+=dt*(kind==='xu_e'?(rain?6:10):6.55)*(1+.043*Math.cos(phase));
    const wind=f.wind||f.channel||f.blocker&&f.atk>0&&f.cd<=.45&&!(t<f.stunUntil);
    const load=f.channel?1:f.wind?clamp(1-(f.wind.at-t)/.61):wind?clamp(1-f.cd/.45):0;
    charge+=(load-charge)*(1-Math.exp(-dt*17));
    const hit=act==='strike'?Math.pow(Math.sin(pi*clamp(age/.41)),1.5):0;
    const cast=act==='aura'||act==='throw'||act==='drain'?Math.sin(pi*clamp(age/.76)):0;
    const rise=f.air?1:0;
    // 潮灵的正脸沿局部 +Z。路线的第二维就是世界 Z，反向走也要转过完整的半圈。
    let [dx,dz]=f.dir||[0,1];
    if(!show && f.blocker?.pos && f.pos){
      const tx=f.blocker.pos[0]-f.pos[0],tz=f.blocker.pos[1]-f.pos[1];
      if(Math.hypot(tx,tz)>.09){dx=tx;dz=tz;}
    }
    if(!show && f.dir && (dx||dz) && (dt>0||!f.still)){
      const yaw=Math.atan2(dx,dz);
      if(!facing || quiet){look=yaw;facing=true;}
      const turn=Math.atan2(Math.sin(yaw-look),Math.cos(yaw-look));
      look+=turn*(1-Math.exp(-dt*(flying?10:16)));
      bank+=(Math.max(-1,Math.min(1,turn))*run-bank)*(1-Math.exp(-dt*11));
    }
    rig.rotation.y=look;
    rig.position.y=flying&&!show?(kind==='xu_e'?1.4:1.6):0;
    const foot=Math.sin(legs),step=Math.cos(legs),land=Math.cos(2*legs),bounce=run*gait[2]*(1-land)*.5;
    const shift=run*step;
    b.position.copy(rest);b.position.y+=bounce+.008*Math.sin(q*3.2)+.041*cast-.058*charge+.023*hit;
    b.position.z+=.101*hit-.046*charge-.018*run*land;
    b.position.x+=shift*gait[3];
    b.rotation.set(.012-.12*charge+.14*hit+run*(heavy?.054:.025)*Math.sin(2*legs-.88),-run*foot*gait[4]*.66,-shift*gait[3]*.55);
    h.position.copy(home);h.rotation.x=-.095+.031*Math.sin(q*2.62)-.069*charge-.029*run*Math.sin(2*legs-.74);
    h.rotation.y=run*foot*gait[4]*.69+.042*Math.sin(q*1.7);
    h.rotation.z=shift*gait[3]*.62;
    if(!quiet){
      h.rotation.y+=bank*.32; // 先看向弯道，肩随后转过去
      b.rotation.z-=bank*(flying?.29:.067);
      h.position.y+=.013*run*Math.cos(2*legs-1.15);
      h.position.x+=.012*run*Math.sin(legs-.82);
    }
    if(heavy){
      // 前掌先着地，炉肩稍后跟上，炉火与呼吸同相。
      b.position.y-=.029*run*Math.pow(.5+.5*Math.cos(2*legs-.38),3);
      b.position.z+=.069*run;
      h.position.z+=run*(.026+.032*Math.cos(2*legs-.91));
      h.rotation.x+=.06*run;
    }
    if(kind==='youshuang'||kind==='suibing'){
      const frost=kind==='youshuang',p=.5-.5*Math.cos(legs);
      b.position.y+=run*(frost?.046:.118)*p;
      b.position.z+=.036*run*foot;
      b.scale.y=1+(frost?.046:.106)*run*(2*p-1);
      b.scale.x=2-b.scale.y;
      h.rotation.z+=run*(frost?.049:.081)*Math.sin(legs-.31);
      h.position.z+=run*.035*Math.sin(legs-.72);
      b.rotation.x+=run*(frost?.073:.115)*Math.sin(legs+.5);
    }
    if(flying||kind==='shuangling'){
      b.position.y+=(kind==='shuangling'?.018:0)+.033*Math.sin(q*3.2)+.052*run*Math.sin(legs-.47);
      b.rotation.z+=.028*Math.cos(q*2)+.058*run*Math.sin(legs*.5);
      if(flying){
        b.position.y+=.061*Math.cos(wings+.56);
        b.rotation.x+=.048*Math.sin(wings-.69);b.rotation.y+=.057*run*Math.sin(legs*.5);
      }
    }
    if(kind==='shuangling')for(let i=0;i<3;i++){
      const g=bones['hook'+i];g.rotation.set((.044+.182*cast)*Math.sin(q*3+i),tau*i/3+time*.66,0,'YXZ');
    }
    if(kind==='suibingtuan')bones.shell.rotation.x=legs*.236;
    if(bones.shell&&kind!=='suibingtuan')bones.shell.visible=!(f.cracked||f.fractured);
    if (kind==='niwa'){
      bones.dry.visible=!!f.jumps&&!f.air;
      const p=.5-.5*Math.cos(legs),hop=run*p*(1-rise),crouch=run*(1-p);
      const bend=f.blocker&&!f.jumps?ease(f.blockT||0):0;
      b.scale.y=1-.195*bend+.072*rise+.049*hop-.125*crouch;
      b.position.y+=.163*hop-.017*crouch-bend*.034;
      b.position.z+=.052*run*Math.sin(legs-.42);
      b.rotation.x+=.16+.24*rise-.18*run*Math.sin(legs);
      bones.lotus.rotation.x=.097*Math.sin(q*2.8)+.278*run*Math.sin(legs-.77);
      const blink=(1-Math.pow(.5+.5*Math.cos(q*2.26+1.66),99)*.93);
      bones.lid1.scale.y=bones['lid-1'].scale.y=blink;
    }
    if(kind==='sunjiang'){
      growth+=((f.nodes||0)-growth)*(1-Math.exp(-dt*8));
      for(let i=1;i<3;i++){
        const node=bones['node'+i];node.scale.y=clamp(growth-i+1);node.visible=node.scale.y>.006;
      }
      bones.lift.position.y=.151+growth*.137;
      bones.lift.rotation.z=.028*run*Math.sin(legs-.29);
      bones.sprig.rotation.z=.141*run*Math.cos(legs-.74)+.06*Math.sin(q*2.17);
      for(const s of [-1,1])bones['tie'+s].rotation.x=.235*Math.sin(q*3+s)+run*(.49+.171*Math.sin(legs+s));
      const k=f.emerging||0;rig.scale.setScalar(stage*(1-k));rig.position.y-=k*.23;
    }
    if(kind==='linpi'){
      hand+=((f.wind?1:0)-hand)*(1-Math.exp(-dt*9));bones.ball.visible=!!f.wind;bones.lid.rotation.x=-.23-.24*hand+run*.143*Math.sin(legs*2-.69);
      bones.lid.position.y=.131+run*.029*Math.max(0,-Math.cos(legs*2-.75));
    }
    if(eye)eye.emissiveIntensity=.51+.92*charge+.32*cast;
    for(const [a,s]of arms){
      a.rotation.x=-.21*foot*run*s-(s===1?1.26:.57)*charge-1.21*hit-.63*cast;
      a.rotation.z=s*(.13+.16*charge+.08*hit);
      if(pot&&s===1){a.rotation.x=-.24*run*foot-2.48*hand-.48*cast;a.rotation.z=.16+.23*hand;}
      if(heavy){
        a.rotation.x=-.239*run*s*Math.cos(legs-.32)-.92*charge-.524*hit-.48*cast;
        a.rotation.z=s*(.035+.068*charge-.06*hit);
        a.position.y=.257+.115*run*Math.max(0,-s*Math.sin(legs-.29));
      }
      if(frog){a.rotation.x=.27*run*Math.sin(legs-.58)-.37*rise;a.rotation.z=s*.036;}
    }
    for(const [g,s,y,z]of feet){
      // 支撑脚贴地后撤，摆动脚抬脚并向前送。左右脚错半拍。
      const d=s*foot*run,lift=Math.max(0,d);
      const stride=Math.min(.152,gait[1]/(4*stage))*(1+.105*Math.sin(legs-.4)*s);
      g.position.y=y+lift*(heavy?.111:guard?.084:.065);
      g.position.z=z-stride*s*step*run;
      // 前半步抬趾，后半步脚掌先落地，再让身体越过支撑脚。
      g.rotation.x=lift*(.08+.57*s*step)+rise*.94;
      if(frog){
        const extend=run*(.5-.5*Math.cos(legs-.4));g.rotation.x=.68*extend+.79*rise;
        g.position.y=y-.043*extend;g.position.z=z-.072*extend;
      }
    }
    if(flying)for(const s of [-1,1]){
      const wing=bones['wing'+s];
      wing.rotation.z=s*(.235+(kind==='xu_e'?.46:.55)*Math.sin(wings));
      wing.rotation.y=s*(.11+.144*Math.sin(wings-.65));
      wing.rotation.x=.114*Math.cos(wings-.32);
    }
    if(bones.lumen)bones.lumen.scale.setScalar(1+.056*Math.sin(q*4)+.29*charge);
    if(kind==='dongxiabing'){
      bones.plume.rotation.x=.105*run*Math.sin(2*legs-.42)+.1*Math.sin(q*3.16)+.23*charge-.26*hit;
      bones.plume.rotation.z=.13*run*Math.cos(legs-.49);
      bones['arm-1'].rotation.x=.29*run*Math.cos(legs)-.16*charge-.48*hit;
      b.rotation.y+=.19*charge-.41*hit;
      bones.arm1.rotation.x=-.12-.69*charge-.82*hit-.12*foot*run;
      bones.arm1.rotation.z=.032+.14*charge-.19*hit;
      bones['雪盾'].rotation.x=-.21+.55*charge+.68*hit;
      bones['雪盾'].visible=!f.cracked;
    }
    hitTime+=dt;
    if(hitTime<.24&&!quiet){
      // 快速受力、短暂压缩、缓慢回弹。按局部坐标反应，重甲只退小半步。
      const k=hitTime/.24,force=shock*(heavy?.38:guard?.63:1);
      const pulse=force*(1-Math.pow(1-clamp(k*6),3))*(1-ease(clamp((k-.16)/.84)));
      const lx=awayX*Math.cos(look)-awayZ*Math.sin(look),lz=awayX*Math.sin(look)+awayZ*Math.cos(look);
      b.position.x+=pulse*.085*lx;b.position.z+=pulse*.085*lz;b.position.y-=.034*pulse;
      b.rotation.x+=pulse*.102*lz;b.rotation.z-=pulse*.102*lx;
      h.rotation.x-=pulse*.066*lz;h.rotation.z+=pulse*.066*lx;
    }
    if(kind==='shimo'){
      bones.breath.scale.setScalar(.963+.027*Math.sin(q*3.3)+.088*charge);
      bones.breath.children[0].material.emissiveIntensity=.4+.16*Math.sin(q*4)+charge*.78;
    }
  }
  const record={obj,art:true,parts:{shell:bones.shell},tick,cue,struck,ball:bones.ball,dispose(){mats.forEach(m=>m.dispose());}};
  tick({dir:[0,1],still:true},0,0);
  return record;
}
