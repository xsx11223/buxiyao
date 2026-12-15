// 开匣逐帧动画（挑坯开匣钵、开窑敲匣共用）。
// 用户（11-30）：「不要程序化的裂痕，要直接做图片……打开的动画……看起来最自然」「用逐帧的补帧吧，保持一致性做的流畅一点整个流程」
// 所以裂缝、崩开、碎块、光全部来自图片帧（Neon 用中转 GPT 一帧接一帧画的，tools/build_xb.py 处理），代码只管每帧什么时候出：
// 相邻两帧用很短的溶接接上（后一帧淡入盖住前一帧，淡入完前一帧才藏），没有空档。
// 素材 assets/ui/gacha/kai/：meta.json；<套>/r*.webp 一排里用的小图；gold/h*.webp 6 星特写的大图。
// 套：挑坯 white / blue / purple / gold（3–6 星），开窑 k_sheng / k_zheng / k_jing / k_yao（生烧、正品、精品、窑变）。同一套动作，只换光色和匣钵。
(function () {
  const { $$, h, anim } = BXY.UI;
  const DIR = "assets/ui/gacha/kai/";
  let M = null;
  const ready = Promise.resolve({
 "n": 22,
 "burst": 4,
 "names": [
  "F00",
  "F01",
  "F02",
  "F03",
  "F03_1",
  "F03_2",
  "F04",
  "F04_1",
  "F04_2",
  "F04_3",
  "F05",
  "F05_1",
  "F06",
  "F06_1",
  "F06_2",
  "F07",
  "F07_1",
  "F07_2",
  "F08",
  "F08_1",
  "F08_2",
  "F09"
 ],
 "hero": {
  "w": 1672,
  "h": 941,
  "cx": 0.5001746411483253,
  "top": 0.24248803827751195,
  "bottom": 0.5079880382775119,
  "bw": 0.19856459330143542
 },
 "row": {
  "w": 1120,
  "h": 941,
  "cx": 0.5002607142857142,
  "top": 0.362,
  "bottom": 0.7583535714285714,
  "bw": 0.29642857142857143,
  "pw": 454,
  "ph": 382
 },
 "crackMs": [
  160,
  150,
  170,
  160,
  160,
  160,
  160,
  160,
  160,
  160,
  160,
  160,
  160,
  160,
  160,
  160,
  160,
  160,
  160,
  160,
  160,
  160
 ],
 "ms": [
  110,
  110,
  110,
  110,
  90,
  90,
  60,
  45,
  45,
  45,
  50,
  55,
  60,
  65,
  70,
  75,
  80,
  85,
  90,
  95,
  100,
  110
 ],
 "sets": [
  "gold",
  "purple",
  "blue",
  "white",
  "k_jing",
  "k_zheng",
  "k_yao",
  "k_sheng"
 ],
 "align": [
  [
   0.5,
   0.0,
   1.0091
  ],
  [
   0.0,
   0.0,
   1.0122
  ],
  [
   -1.0,
   1.0,
   1.0122
  ],
  [
   0.5,
   0.0,
   1.0153
  ],
  [
   0.0,
   0.0,
   1.0122
  ],
  [
   1.0,
   1.0,
   1.0122
  ],
  [
   1.5,
   0.0,
   1.0153
  ],
  [
   0.5,
   1.0,
   1.0091
  ],
  [
   1.0,
   3.0,
   1.0184
  ],
  [
   0.5,
   3.0,
   1.0091
  ],
  [
   1.0,
   2.0,
   1.0184
  ],
  [
   1.5,
   2.0,
   1.0153
  ],
  [
   1.0,
   2.0,
   1.0122
  ],
  [
   2.0,
   2.0,
   1.0184
  ],
  [
   2.0,
   2.0,
   1.0184
  ],
  [
   3.5,
   2.0,
   1.0279
  ],
  [
   3.5,
   3.0,
   1.0343
  ],
  [
   3.5,
   2.0,
   1.0279
  ],
  [
   4.0,
   1.0,
   1.0311
  ],
  [
   5.5,
   1.0,
   1.0343
  ],
  [
   5.0,
   1.0,
   1.0311
  ]
 ]
}).then(m => (M = m)).catch(() => null);
  const asked = {}, keep = [];
  // 预先把要用的帧拉下来（进挑坯、进开窑那一步时调），开匣时不会一帧一帧现下
  // keep：预载的 Image 要留着引用。被回收的话浏览器会把图从内存缓存里清掉，真开匣时又得重新请求；
  //   试玩包的本机服务（serve.ps1）一个一个发文件，慢一拍就是空白（11-30 最终包走查：开窑匣钵第一帧空了约 0.2 秒，开匣帧被重复请求）
  // 按帧号排：先拉各套的第 0 帧，再第 1 帧……开匣先用到的先到
  function preload(sets, pre) {
    ready.then(m => { if (!m) return; const L = sets.filter(s => !asked[s + pre]); L.forEach(s => (asked[s + pre] = 1));
      for (let i = 0; i < m.n; i++) L.forEach(s => { const im = new Image(); im.src = `${DIR}${s}/${pre}${i}.webp`; keep.push(im); }); });
  }
  // 匣钵第一帧（封着那帧）加载好了再亮出来，最多等 ms 毫秒
  const firstFrame = (d, ms = 1500) => { const im = d.querySelector("img"); return Promise.race([im && im.decode ? im.decode().catch(() => {}) : Promise.resolve(), new Promise(r => setTimeout(r, ms))]); };
  function style() {
    if (document.getElementById("kx-style")) return;
    const s = document.createElement("style"); s.id = "kx-style";
    s.textContent = `.kxj{position:absolute;pointer-events:none}.kxj>img{position:absolute;inset:0;width:100%;height:100%;opacity:0;pointer-events:none}
      .kxj>.kxsh{position:absolute;border-radius:50%;background:radial-gradient(ellipse,rgba(0,0,0,.6),rgba(0,0,0,.25) 45%,transparent 70%)}`;
    document.head.append(s);
  }
  // 一只匣钵：set 哪套，pre "r"（一排）或 "h"（特写），按罐子在舞台上的 [中心 x, 盖顶 y, 罐底 y] 摆好；shadow 罐底接地的影子
  // 帧里的罐子比给的高 4%，盖住背景里画的那只不露边
  function jar(set, pre, cx, top, bot, shadow) {
    style();
    const L = pre === "h" ? M.hero : M.row, C = (bot - top) * 1.04 / ((L.bottom - L.top) * L.w), W = L.w * C;
    const d = h("div", "kxj"); d.style.width = W + "px"; d.style.height = L.h * C + "px";
    d.style.left = (cx - L.cx * W) + "px"; d.style.top = (bot + 2 - L.bottom * W) + "px";
    const sw = L.bw * W * 1.3, shh = L.bw * W * .24;
    d.innerHTML = (shadow ? `<div class="kxsh" style="left:${L.cx * W - sw / 2}px;top:${L.bottom * W - shh * .55}px;width:${sw}px;height:${shh}px"></div>` : "")
      + Array.from({ length: M.n }, (_, i) => `<img src="${DIR}${set}/${pre}${i}.webp" alt="">`).join("");
    return d;
  }
  // 时间表：t0 开始开裂（开裂那几帧依次出，最后一帧停着等），tb 开始崩开（崩开那十几帧先慢后快再慢：顶起 → 炸开 → 落下）
  // slow 整体放慢（特写用）
  function steps(t0, tb, slow = 1) {
    const s = [[0, 0]], b = M.burst;
    let t = t0; for (let f = 1; f < b; f++) { s.push([f, t]); t += (M.crackMs[f] || 160) * slow; }
    t = Math.max(tb, t); for (let f = b; f < M.n; f++) { s.push([f, t]); t += (M.ms[f] || 70) * slow; }
    return s;
  }
  // 崩开那一帧的时刻、整段放完的时刻
  const burstAt = st => st.find(x => x[0] === M.burst)[1];
  const endAt = (st, slow = 1) => st[st.length - 1][1] + 120 * slow;
  // 按时间表放帧：第一项从 0 开始显示；后一帧用 fd 毫秒淡入盖在前一帧上，淡入完前一帧才藏
  function seq(d, st, fd = 40) {
    const imgs = $$("img", d);
    st.forEach(([f, t], j) => {
      const im = imgs[f], nx = st[j + 1];
      if (!im) return;
      if (!nx) { anim(im, [{ opacity: j ? 0 : 1 }, { opacity: 1 }], { delay: t, duration: j ? fd : 1, fill: "forwards", easing: "linear" }); return; }
      if (!j) { anim(im, [{ opacity: 1 }, { opacity: 1 }], { duration: nx[1] + fd, fill: "backwards", easing: "linear" }); return; }
      const dur = nx[1] + fd - t;
      anim(im, [{ opacity: 0 }, { opacity: 1, offset: Math.min(.9, fd / dur) }, { opacity: 1 }], { delay: t, duration: dur, fill: "none", easing: "linear" });
    });
  }
  // 罐子轻抖（崩开前憋一下）：只动位置
  const shake = (d, t, amp = 4, dur = 300) => anim(d, [0, -1, .8, -.6, .4, -.3, 0].map(x => ({ translate: `${x * amp}px ${x * amp * .3}px` })), { delay: t, duration: dur, easing: "linear", composite: "add" });
  BXY.Kaixia = { ready, meta: () => M, preload, jar, firstFrame, steps, seq, shake, burstAt, endAt };
})();
