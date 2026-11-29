// 存档读写（约定 07 第四节）。只有这里碰 localStorage；读写失败就只记在内存里，游戏照常玩。
(function () {
  const KEY = "buxiyao3.save";
  const fresh = () => ({
    v: 1,
    wallet: { silver: 9800, cailiao: 36, qiliao: { macangtu: 0 } },
    porcelains: [],
    nextId: 1,
    team: [],
    gacha: { pulls: 0, sinceSix: 0, firstTenDone: false },
    kiln: { fired: 0 },
    levels: {},
    flags: { introSeen: false },
    settings: { music: 60, sfx: 80, slowFire: true }
  });
  let data = null, memOnly = false;
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      data = raw ? Object.assign(fresh(), JSON.parse(raw)) : fresh();
    } catch (e) { memOnly = true; data = fresh(); }
    return data;
  }
  function save() {
    if (memOnly) return;
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { memOnly = true; }
  }
  function reset() {
    data = fresh();
    try { localStorage.removeItem(KEY); } catch (e) {}
    save();
    return data;
  }
  window.BXY = window.BXY || {};
  BXY.Save = {
    get data() { return data || load(); },
    load, save, reset,
    get memOnly() { return memOnly; },
    // 一次改几项再存：BXY.Save.mut(d => { d.wallet.silver -= 300; })
    mut(fn) { fn(this.data); save(); return this.data; }
  };
})();
