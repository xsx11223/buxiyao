// 选关（章节化冬章三关、春章四关，并展示夏、秋敬请期待章）
// 支持在第一章（冬·陶阳里）与第二章（春·中秀渡）之间切换；未解锁第二章也可预览三关及解锁条件。
(function () {
  const { $, $$, h, anim, go, pt, sfx, topLeft, resBar, toast, shake, tilt, edge } = BXY.UI;
  const T = (k, d) => (BXY.COPY && BXY.COPY[k]) || d;
  const LOCK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>`;

  function chapterStars(chId, d) {
    const ls = BXY.UI.levelsInChapter(chId);
    const got = ls.reduce((sum, l) => sum + ((d.levels[l.id] && d.levels[l.id].stars) || 0), 0);
    return { got, max: ls.length * 3 };
  }

  const covers = { "1-1":"youshuang", "1-2":"feihuiya", "1-3":"dongxiabing", "2-1":"niwa", "2-2":"linpi", "2-3":"sunjiang", "2-4":"shimo" };
  function card(L, d, now) {
    const open = BXY.UI.levelPlay(L.id), unlocked = BXY.UI.levelOpen(L.id);
    const rec = d.levels[L.id], stars = rec ? rec.stars || 0 : 0;
    const E = (window.BXY.LevelData && BXY.LevelData[L.id] && BXY.LevelData[L.id].enemies) || {};
    const wait = Object.values(E).filter(e => e.pending).length;
    const need = L.need ? BXY.UI.level(L.need) : null;
    const fallArt = L.chapter === 1 ? "assets/battle/l1_bg.webp" : "assets/battle/l2_bg.webp";
    const bgStyle = L.art === fallArt ? `url('${L.art}')` : `url('${L.art}'), url('${fallArt}')`;
    const lockText = unlocked
      ? T("stage.modeling.all", "{foe}还在建模").replace("{foe}", L.foe)
      : T("stage.locked", "守住{need}后开放").replace("{need}", need ? `${need.no}「${need.name}」` : "上一关");

    return `<div class="stw" role="button" tabindex="0" aria-label="${L.no} ${L.name}，${open?L.desc:lockText}" data-lv="${L.id}" data-hit data-quiet>
      <div class="stc scoop lit ch-${L.chapter} s-${L.id.replace("-", "_")} ${open ? "" : "locked"} ${L.id === now ? "now" : ""}">
        <div class="art" style="background-image:${bgStyle}"></div><div class="veil"></div>
        <img class="stage-foe" src="assets/ui/enemy/${covers[L.id]}.webp" alt="${E[covers[L.id]]?.name || ""}" draggable="false">
        <span class="ssn">${L.id === "2-4" ? "首领" : L.season}</span>
        ${open && !rec && L.need ? `<div class="tag">${T("stage.new", "新开放")}</div>` : ""}
        <div class="tx">
          <div class="stmeta"><small>${L.no}</small><span class="en">${L.en}</span></div>
          <h3>${L.name}</h3>
          <div class="stdesc">${L.desc || ""}</div>
          <p class="stline">${BXY.UI.levelLine(L.id) || `${L.foe}来袭`}${wait && open ? `<em>${T("stage.modeling", "还有 {n} 种{foe}在建模，先不出场").replace("{n}", wait).replace("{foe}", L.foe)}</em>` : ""}</p>
          <div class="stfoot">
            <div class="sstar">${[0, 1, 2].map(i => `<i class="${i < stars ? "on" : ""}"><svg class="icon"><use href="#i-flame"/></svg></i>`).join("")}<span>${rec ? (rec.cleared ? T("stage.cleared", "已守住") : "") : open ? T("stage.fresh", "还没打过") : ""}</span></div>
            ${open ? `<div class="go-btn"><svg class="icon"><use href="#i-go"/></svg></div>`
              : `<div class="lock">${LOCK}<span>${lockText}</span></div>`}
          </div>
        </div>
      </div></div>`;
  }

  function enter(el, params = {}) {
    const d = BXY.Save.data, now = BXY.UI.levelNow();
    let curCh = (params && params.chapter && !BXY.UI.chapter(params.chapter).soon)
      ? params.chapter
      : BXY.UI.chapterOf(now).id;

    el.innerHTML = `<div class="stbg"></div><div class="stshade"></div>
      ${topLeft("出战", "Sortie")}${resBar()}
      <div class="chbar"></div>
      <div class="chhead"></div>
      <div class="strow"></div>`;

    const bgEl = $(".stbg", el);
    const barEl = $(".chbar", el);
    const headEl = $(".chhead", el);
    const rowEl = $(".strow", el);

    function renderChapter(chId, animateCards) {
      curCh = chId;
      const C = BXY.UI.chapter(chId);
      const chUnlocked = BXY.UI.chapterOpen(chId);
      const ls = BXY.UI.levelsInChapter(chId);
      const st = chapterStars(chId, d);
      const lead = ls.find(l => l.id === now) || ls[0];
      const leadFall = chId === 1 ? "assets/battle/l1_bg.webp" : "assets/battle/l2_bg.webp";
      bgEl.style.backgroundImage = lead.art === leadFall ? `url('${lead.art}')` : `url('${lead.art}'), url('${leadFall}')`;

      // 章节切换栏：开放章（冬/春）+ 敬请期待章（夏/秋）
      const activeChs = BXY.UI.CHAPTERS.filter(c => !c.soon);
      const soonChs = BXY.UI.CHAPTERS.filter(c => c.soon);
      barEl.innerHTML = `<div class="ch-main">${activeChs.map(c => {
        const op = BXY.UI.chapterOpen(c.id), cs = chapterStars(c.id, d);
        return `<button class="chtab glassy ch-${c.id} ${c.id === chId ? "on" : ""} ${op ? "" : "locked"}" data-ch="${c.id}" data-hit>
          <i class="ch-badge">${c.season}</i>
          <span class="ch-nm">${c.no} · ${c.name}</span>
          <em class="ch-prog">${op ? `<svg class="icon"><use href="#i-flame"/></svg>${cs.got}/${cs.max}` : `${LOCK}待解锁`}</em>
        </button>`;
      }).join("")}</div>
      <div class="ch-soon-group">${soonChs.map(c =>
        `<button class="chsoon glassy" data-soon="${c.id}" title="${c.no} · ${c.season} · ${c.name}"><i>${c.season}</i><span>${c.no} · ${c.season}</span><small>敬请期待</small></button>`
      ).join("")}</div>`;

      const needLv = C.need ? BXY.UI.level(C.need) : null;
      headEl.innerHTML = `<div class="chhead-l ch-${chId}">
        <span class="ch-ssn">${C.season}</span>
        <div>
          <div class="ch-title"><b>${C.no} · ${C.name}</b><span class="en">${C.en}</span></div>
          <p class="ch-desc">${C.desc || ""}</p>
        </div>
      </div>
      <div class="chhead-r">${chUnlocked
        ? `<div class="ch-stars glassy"><svg class="icon"><use href="#i-flame"/></svg><span>本章火种</span><b class="num">${st.got}<small> / ${st.max}</small></b></div>`
        : `<div class="ch-locknote glassy">${LOCK}<span>守住 ${needLv ? `${needLv.no}「${needLv.name}」` : "前一章"}后入春</span></div>`}</div>`;

      rowEl.classList.toggle("has-finale",ls.length === 4);
      rowEl.innerHTML = ls.map((L, idx) => {
        const conn = idx > 0
          ? `<div class="stconn ${BXY.UI.levelOpen(L.id) ? "on" : ""} ch-${chId}"><span></span><i></i><span></span></div>`
          : "";
        return conn + card(L, d, now);
      }).join("");

      $$(".scoop", rowEl).forEach(s => edge(s, 18));

      // 绑定章节切换事件
      $$("[data-ch]", barEl).forEach(btn => {
        btn.addEventListener("click", () => {
          const nextCh = +btn.dataset.ch;
          if (nextCh === curCh) return;
          sfx("flip");
          renderChapter(nextCh, true);
        });
      });
      $$("[data-soon]", barEl).forEach(btn => {
        btn.addEventListener("click", () => {
          const c = BXY.UI.chapter(+btn.dataset.soon);
          sfx("miss");
          toast(`${c.no} · ${c.season}「${c.name}」敬请期待`);
        });
      });

      // 绑定关卡卡片交互（点击接在不动的外壳 .stw 上）
      $$(".stw", rowEl).forEach((w, i) => {
        const c = $(".stc", w), id = w.dataset.lv;
        tilt(w, { max: 3 });
        w.addEventListener('keydown',e=>{
          if((e.key==='Enter'||e.key===' ')&&!e.repeat){
            e.preventDefault();const r=w.getBoundingClientRect();
            w.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:r.left+r.width/2,clientY:r.top+r.height/2}));
          }
        });
        w.addEventListener("click", e => {
          if (!BXY.UI.levelPlay(id)) {
            sfx("miss"); shake(c, 6, 300);
            const lk = $(".lock span", c);
            toast(lk ? lk.textContent : "关卡尚未开放");
            return;
          }
          const p = pt(e); sfx("tok"); BXY.UI.burst(p.x, p.y, { count: 12, dist: 60 });
          BXY.Save.mut(dd => { dd.lastLevel = id; });
          go("team", { levelId: id, from: "stages" }, p);
        });
        w.addEventListener("pointerenter", () => {
          if (BXY.UI.levelPlay(id)) {
            const L = BXY.UI.level(id);
            const fall = L.chapter === 1 ? "assets/battle/l1_bg.webp" : "assets/battle/l2_bg.webp";
            bgEl.style.backgroundImage = L.art === fall ? `url('${L.art}')` : `url('${L.art}'), url('${fall}')`;
          }
        });
        if(animateCards&&!BXY.UI.reduced){
          const delay=60+i*65;
          const foe=$(".stage-foe",c);
          anim(foe,[{opacity:0,scale:".91",translate:"0 12px"},{opacity:1,scale:"1.022",translate:"0 -3px",offset:.72},{opacity:1,scale:"1",translate:"0 0"}],
            {duration:535,delay:delay+70,easing:"cubic-bezier(.28,.78,.26,1)",fill:"backwards"});
          anim($(".tx",c),[{opacity:0,translate:"0 10px"},{opacity:1,translate:"0 0"}],
            {duration:363,delay:delay+172,easing:"ease-out",fill:"backwards"});
          anim(c, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }], {
            duration: 416, delay, easing: "cubic-bezier(.2,.8,.25,1)", fill: "backwards"
          });
        }
      });
    }

    renderChapter(curCh, true);
  }
  BXY.UI.register("stages", { enter });
})();
