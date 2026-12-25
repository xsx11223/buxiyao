// 正式版共用文案。招式来自器型数据，战场数值由图鉴按当前关卡填入。
(function () {
  window.BXY = window.BXY || {};
  BXY.COPY = {
    'role.vanguard': '地面部署，费用较低。开局拦截来敌，技能可恢复薪火。',
    'role.guard': '地面部署，防御较高，适合扼守多路交汇处。',
    'role.sniper': '高台狙击优先对空。贯耳瓶与灯笼尊在地面部署，普攻只对地。',
    'role.caster': '高台部署，以法术穿透高防御，兼顾空中目标。',
    'role.medic': '高台部署，优先治疗生命比例最低的瓷器，可解除受潮。',
    'role.jianke': '高台部署，横扫周围八格的地面敌人，朝向不限。',
    'kind.denglongzun.role': '地面狙击，优先截击越过防线的地面敌人。',

    'foe.youshuang.tag': '结群来袭',
    'foe.youshuang.traits': [
      '沿地面道路直抵窑门，仅攻击拦截自己的瓷器。'
    ],
    'foe.youshuang.how': '以瓷狮守住转角，让不同釉色的高台瓷器支援前线。',
    'foe.feihuiya.tag': '直线突袭',
    'foe.feihuiya.traits': [
      '自码头口直飞窑门，每队至多 {wave.count} 只。不攻击瓷器，也不受地面阻挡。',
      '法抗为 {res}，物理狙击尤为有效。'
    ],
    'foe.feihuiya.how': '天球瓶与梅瓶分守航线，两处射程交叠可避免漏防。',
    'foe.dongxiabing.tag': '冰壳精英',
    'foe.dongxiabing.traits': [
      '生命降至 {shellPercent}% 时冰壳碎裂，防御降至 {shell.defAfter}，移速提高。',
      '重量为 {weight}，狮吼可以震晕，无法将其击退。'
    ],
    'foe.dongxiabing.how': '瓷狮拦截，净瓶治疗。以葫芦瓶或玉壶春的法术突破冰壳。',
    'foe.suibingtuan.tag': '分裂冰团',
    'foe.suibingtuan.traits': [
      '被击破时分裂成 {split.count} 只碎冰，继续沿原路前进。'
    ],
    'foe.suibingtuan.how': '在窑门前预留两道防线，前排击破冰团，后排配合铜绿溅射清除碎冰。',
    'foe.suibing.tag': '高速突围',
    'foe.suibing.traits': [
      '仅由碎冰团分裂而来，生命较低，移动迅速。'
    ],
    'foe.suibing.how': '以重装拦截碎冰，用影青延缓移动，或用铜绿同时攻击多个目标。',
    'foe.shuangling.tag': '冰甲护卫',
    'foe.shuangling.traits': [
      '无法拦截。附近有敌人受阻时，霜铃会停下守护。',
      '每 {aura.every} 秒为周围 {aura.radius} 格的地面同伴施加冰甲，吸收 {aura.shield} 点伤害。'
    ],
    'foe.shuangling.how': '让梅瓶瞄准拦截处。清除飞行敌人后，梅瓶会优先攻击霜铃。',
    'foe.niwa.tag': '越过防线',
    'foe.niwa.traits': [
      '受阻 {jump.wait} 秒后，跃至前方一格。每只泥蛙最多跳跃 {jump.times} 次。'
    ],
    'foe.niwa.how': '在落点增设地面拦截，沿途以影青减速，让高台持续追击。',
    'foe.xu_e.tag': '结群飞行',
    'foe.xu_e.traits': [
      '从柳堤沿弧线飞向窑门，每群至多 {wave.count} 只。',
      '每有 {fireShare} 只进入窑门，才会失去 1 颗火种。'
    ],
    'foe.xu_e.how': '沿弯道布置高台狙击，配合铜绿术师的溅射拦截蛾群。',
    'foe.linpi.tag': '远程法术',
    'foe.linpi.traits': [
      '每 {interval} 秒向 {ranged.range} 格内的瓷器投掷泥浆，蓄力 {ranged.windup} 秒，高台也会受击。',
      '受潮持续 {damp.duration} 秒，出手间隔延长至原来的 {damp.intervalMul} 倍。'
    ],
    'foe.linpi.how': '重装在前吸引攻势，净瓶的治疗可冲净泥浆，解除受潮。',
    'foe.sunjiang.tag': '长节精英',
    'foe.sunjiang.traits': [
      '未受阻挡时，每 {grow.every} 秒长一节。雨中仅需 {grow.rainEvery} 秒，最多 {grow.max} 节。',
      '每节增加 {grow.hp} 生命、{grow.atk} 攻击与 {grow.def} 防御。'
    ],
    'foe.sunjiang.how': '尽早以重装拦截，阻止长节。术师与高台狙击可集中攻击。',
    'foe.shimo.tag': '章末首领',
    'foe.shimo.traits': [
      '生命降至 {triggerList} 时夺火，须在 {drain.duration} 秒内分别造成 {targetList} 点伤害。',
      '成功打断可使其晕眩 {drain.stagger} 秒，失手则损失 {drain.loss} 颗火种。',
      '出场 {drain.fracture} 秒后，石甲崩解，防御归零，攻击提高。'
    ],
    'foe.shimo.how': '留出 {drain.cost} 薪火。每次夺火可封火一次，抵消 {drain.aid} 点所需伤害。',

    'stage.new': '新开放',
    'stage.cleared': '已通关',
    'stage.fresh': '尚未挑战',
    'stage.locked': '守住{need}后开放',
    'stage.modeling.all': '尚未开放',
    'stage.modeling': '',
    'result.unlock': '已解锁 {lv}'
  };
})();
