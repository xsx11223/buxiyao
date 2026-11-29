// 选关（11-30 第二关入口，总控派）：一关一张大卡，底图就是那一关的战斗场景（第一关雪、第二关春）。
// 第一关通了开第二关；点开了的卡去编队，编队里点「出战」进这一关。关卡表在 core.js 的 BXY.UI.LEVELS。
(function () {
  const { $, $$, h, anim, go, pt, sfx, topLeft, resBar, toast, shake, tilt } = BXY.UI;
  const T = (k, d) => (BXY.COPY && BXY.COPY[k]) || d;
  const LOCK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`;

  function card(L, d, now) {
    const open = BXY.UI.levelPlay(L.id), unlocked = BXY.UI.levelOpen(L.id), rec = d.levels[L.id], stars = rec ? rec.stars || 0 : 0;
    // 锁着的说法：没解锁写要先守住哪关；解锁了但敌人一种都还没建好模，写「春潮还在建模」
    const E = (window.BXY.LevelData && BXY.LevelData[L.id] && BXY.LevelData[L.id].enemies) || {};
    const wait = Object.values(E).filter(e => e.pending).length;   // 正式模型还没进来的敌人，战斗里不出
    const need = L.need ? BXY.UI.level(L.need) : null;
    return `<div class="stw" data-lv="${L.id}" data-hit data-quiet>
      <div class="stc scoop lit s-${L.id.replace("-", "_")} ${open ? "" : "locked"} ${L.id === now ? "now" : ""}">
        <div class="art" style="background-image:url('${L.art}')"></div><div class="veil"></div>
        <span class="ssn">${L.season}</span>
        ${open && !rec && L.need ? `<div class="tag">${T("stage.new", "新开放")}</div>` : ""}
        <div class="tx"><small>${L.no}</small><h3>${L.name}</h3><div class="en">${L.en}</div>
          <p>${BXY.UI.levelLine(L.id) || `${L.foe}来袭`}${wait && open ? `<em>${T("stage.modeling", "还有 {n} 种{foe}在建模，先不出场").replace("{n}", wait).replace("{foe}", L.foe)}</em>` : ""}</p>
          <div class="sstar">${[0, 1, 2].map(i => `<i class="${i < stars ? "on" : ""}"><svg class="icon"><use href="#i-flame"/></svg></i>`).join("")}<span>${rec ? (rec.cleared ? T("stage.cleared", "已守住") : "") : open ? T("stage.fresh", "还没打过") : ""}</span></div></div>
        ${open ? `<div class="go-btn"><svg class="icon"><use href="#i-go"/></svg></div>`
          : `<div class="lock">${LOCK}<span>${unlocked ? T("stage.modeling.all", "{foe}还在建模").replace("{foe}", L.foe) : T("stage.locked", "守住{need}后开放").replace("{need}", need ? `${need.no}「${need.name}」` : "上一关")}</span></div>`}
      </div></div>`;
  }

  function enter(el) {
    const d = BXY.Save.data, now = BXY.UI.levelNow();
    el.innerHTML = `<div class="stbg" style="background-image:url('${BXY.UI.level(now).art}')"></div><div class="stshade"></div>
      ${topLeft("出战", "Sortie")}${resBar()}
      <div class="stlist">${BXY.UI.LEVELS.map(L => card(L, d, now)).join("")}</div>`;
    $$(".stw", el).forEach((w, i) => {
      const c = $(".stc", w), id = w.dataset.lv;
      tilt(w, { max: 4 });
      // 点击接在不动的外壳上，里面的卡只管动（首页磁贴 11-30 的教训：卡按下去一变形，松手就判给了别的元素）
      w.addEventListener("click", e => {
        if (!BXY.UI.levelPlay(id)) { sfx("miss"); shake(c, 6, 300); toast($(".lock span", c).textContent); return; }
        const p = pt(e); sfx("tok"); BXY.UI.burst(p.x, p.y, { count: 12, dist: 60 });
        BXY.Save.mut(dd => { dd.lastLevel = id; });
        go("team", { levelId: id }, p);
      });
      w.addEventListener("pointerenter", () => { if (BXY.UI.levelPlay(id)) $(".stbg", el).style.backgroundImage = `url('${BXY.UI.level(id).art}')`; });
      anim(c, [{ opacity: 0, transform: "translateY(30px)" }, { opacity: 1, transform: "none" }], { duration: 640, delay: 120 + i * 110, easing: "cubic-bezier(.2,.8,.25,1)", fill: "backwards" });
    });
  }
  BXY.UI.register("stages", { enter });
})();
