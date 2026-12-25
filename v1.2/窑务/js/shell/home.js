// 窑场。优先陈列玩家指定的镇窑器，其次是上一窑的主烧。
(function () {
  const { $, $$, go, pt, resBar, anim } = BXY.UI;
  const P = BXY.Porcelain;
  const icons={
    gacha:'<path d="M5 19h38L37 8H11zM7 19v3a4.3 4.3 0 0 0 8.5 0 4.3 4.3 0 0 0 8.5 0 4.3 4.3 0 0 0 8.5 0 4.3 4.3 0 0 0 8.5 0v-3M11 27v13h26V27M19 40V30h10v10M17 8l-2 11m9-11v11m7-11 2 11M8 40h32"/>',
    kiln:'<path d="M4 39h40M6 39v-9a18 18 0 0 1 36 0v9M14 39v-8a10 10 0 0 1 20 0v8M12 17V7h7v6M9 7h13M32 11c-3-5 6-4 3-9"/><path d="M24 39c-6 0-7-5-4-8 0 2 1 2 2 2 2-1 0-4 3-7 0 4 5 5 4 9-1 3-3 4-5 4Z"/>',
    collection:'<path d="M16 5h16l-2 4v6c0 6 8 6 8 14 0 6-6 10-6 12H16c0-2-6-6-6-12 0-8 8-8 8-14V9zM18 10h12M16 37h16M19 15h10"/><path d="M10 28c6-7 13 7 21 0 2-2 4-2 7-1M24 24l-2-2 2-2 2 2z"/>',
    team:'<path d="m24 4 9 9-9 9-9-9zM12 17l8 8-8 8-8-8zm24 0 8 8-8 8-8-8zM24 28l8 8-8 8-8-8z"/><path d="m24 10 3 3-3 3-3-3z" fill="currentColor" stroke="none"/>'
  };

  function exhibit(el, piece) {
    const panel = $(".vessel", el), viewer = $(".turntable", panel);
    const life = new AbortController();
    let stand, drag;
    el.tearDown = () => { life.abort(); stand?.dispose(); };
    async function mount() {
      if (life.signal.aborted || !el.isConnected) return;
      try {
        stand = BXY.homeWare(viewer, BXY.UI.reduced);
        if (!await stand.show(piece,{onTable:true}) || life.signal.aborted) { stand.dispose(); return; }
      } catch {
        stand?.dispose();
        return;
      }
      panel.classList.add("live");
      viewer.tabIndex = 0;
      viewer.setAttribute("role", "button");
      viewer.setAttribute("aria-label", P.displayName(piece) + "，拖动或按左右键旋转，按回车查看");
      const open = () => $(".vessel-label", el).click();
      viewer.onpointerdown = e => {
        if (e.button !== 0 || drag) return;
        viewer.setPointerCapture(e.pointerId);
        drag = { id:e.pointerId, x:e.clientX, y:e.clientY, time:e.timeStamp, moved:0 };
        stand.grab();
      };
      viewer.onpointermove = e => {
        if (e.pointerId !== drag?.id) return;
        const dx = (e.clientX - drag.x) / BXY.UI.scale;
        drag.moved += Math.hypot(dx, (e.clientY - drag.y) / BXY.UI.scale);
        stand.turn(dx, e.timeStamp - drag.time);
        drag.x = e.clientX;
        drag.y = e.clientY;
        drag.time = e.timeStamp;
      };
      viewer.onpointerup = e => { if (e.pointerId === drag?.id && drag.moved < 6) open(); };
      viewer.onlostpointercapture = () => { drag = null; if(!life.signal.aborted)stand.release(); };
      viewer.onkeydown = e => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); }
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          stand.turn(e.key === "ArrowLeft" ? -32 : 32, 500);
          stand.release();
        }
      };
    }
    if (BXY.homeWare) mount();
    else window.addEventListener("bxy-battle-ready", mount, { once:true, signal:life.signal });
  }


  BXY.YardWare = { exhibit, icons };
})();
