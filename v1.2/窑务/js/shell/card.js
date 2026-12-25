// 卡牌组件：一件瓷器（原胚或烧成的）→ 一张卡。四档同一版式，见 css/cards.css。
(function () {
  const { h, tilt } = BXY.UI;
  const P = BXY.Porcelain;
  const STARS = n => Array.from({ length: n }, () => "<i>★</i>").join("");
  // 6 星卡面上的闪点位置（固定几处，避开名字）
  const SPK = [[22, 18], [74, 26], [64, 52], [30, 46], [82, 62], [46, 12]];

  function frontHTML(p, o) {
    const K = P.KINDS[p.kind], R = P.ROLES[K.role], glazed = p.level > 0;
    const art = glazed ? P.portrait(p) : P.cardArt(p.kind);
    const grade = glazed && p.grade ? `<span class="seal gseal ${p.grade}">${P.GRADES[p.grade].short}</span>` : "";
    const lv = glazed ? `<span class="lv ${o.hideLv ? "hide" : ""}">${p.level} 级</span>` : "";
    if (o.battle) {
      const place = o.battle.place === "ground" ? "地面" : "高台";
      const job = ({guaner:"协射",zhihu:"分流",denglongzun:"扫射",qinghuapan:"对地",yuhuchun:"群攻"})[p.kind]
        || ({vanguard:"回火",guard:"阻挡",sniper:"对空",caster:"法术",medic:"治疗"})[K.role] || R.name;
      return `<div class="face front">
        <img class="art" src="${art}" alt="" draggable="false" data-kind="${p.kind}">
        <div class="nm"><b>${P.displayName(p)}</b><span>${place} · ${job}</span></div>
        ${p.grade==="yaobian" || p.grade==="jingpin" ? grade : ""}
      </div>`;
    }
    return `<div class="face front"><div class="base"></div>
      <img class="art" src="${art}" alt="" draggable="false" data-kind="${p.kind}">
      <img class="frm" src="assets/ui/card/frame${K.star}.webp" alt="" draggable="false">
      <div class="iris"></div><div class="glare"></div><div class="sweep"></div>
      ${K.star === 6 ? `<span class="yu">御窑</span>` + SPK.map(([x, y], i) => `<span class="spk" style="left:${x}%;top:${y}%;animation-delay:${(i * .43).toFixed(2)}s"></span>`).join("") : ""}
      <span class="role">${R.name}</span>${lv}${grade}
      ${o.isNew ? '<span class="seal snew">新</span>' : ""}
      <div class="nm"><b>${P.displayName(p)}</b><div class="stars">${STARS(K.star)}</div></div></div>`;
  }
  const CRACK = `<svg viewBox="0 0 172 272" preserveAspectRatio="none"><path pathLength="1" d="M86 128 L70 110 L74 84 L60 60 M86 128 L104 112 L100 90 L118 70 L114 44 M86 128 L60 140 L38 132 L22 150 M86 128 L112 146 L136 140 L152 160 M86 128 L80 160 L92 186 L84 214 L94 246 M74 84 L92 72 M60 140 L58 172 L40 196 M112 146 L118 180 L136 204"/></svg>`;

  // o: { w 卡宽, flip 带卡背（抽卡用）, isNew, hideLv, noTilt, tiltMax }
  function el(p, o = {}) {
    const K = P.KINDS[p.kind];
    const c = h("div", `card r${K.star}${p.level > 0 ? " glazed" : ""}${p.grade === "yaobian" ? " yaobian" : ""}${o.flip ? " flip" : ""}`);
    if (!o.battle && p.level > 0) {
      if (p.grade === "jingpin") c.classList.add("jingpin");
      if (BXY.Craft.rank(p) === 5) c.classList.add("nu-heirloom");
    }
    if (o.w) c.style.setProperty("--cw", o.w + "px");
    c.dataset.uid = p.id || "";
    c.innerHTML = `<div class="tw"><div class="fl">${o.flip ? `<div class="face back"><div class="hot"></div>${K.star === 6 ? CRACK : ""}</div>` : ""}${frontHTML(p, o)}</div></div>`;
    // 缺图兜底：卡面画还没出来就用素坯图；卡框没有就用描边
    const art = c.querySelector(".art"), frm = c.querySelector(".frm");
    art.addEventListener("error", () => { if (!art.dataset.fb) { art.dataset.fb = 1; c.classList.add("fallback"); art.src = `assets/ui/porcelain/pi_${p.kind}.webp`; } });
    frm?.addEventListener("error", () => { frm.remove(); c.classList.add("noframe"); });
    if (!o.noTilt) tilt(c, { max: o.tiltMax || 14 });
    c.classList.add("hov");
    return c;
  }
  BXY.Card = { el, STARS };
})();
