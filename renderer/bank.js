// 分數庫的規則（不碰畫面，方便單獨測試）：扣分怎麼分、同一個學生在不同組共用分數庫
(function (root) {
  'use strict';
  // 同一個人共用的東西；其他（這堂課分數、抽獎券）各組分開
  const SHARED = ['score', 'zoneTickets', 'savings', 'plush', 'clawPity', 'clawDay', 'clawPlays', 'garage', 'hideBank'];
  const num = (v) => Number(v) || 0;
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const list = (v) => (Array.isArray(v) ? v : []);

  // 先加減「這堂課」，不夠扣的才扣分數庫。最低 0 打勾時分數庫扣到 0 就停；
  // 分數庫原本就是負的，就停在原本的數字（不可以因為扣分反而變多）
  function split(today, bank, pts, noNeg) {
    let nt = today + pts, nb = bank;
    if (nt < 0) { nb = bank + nt; nt = 0; if (noNeg) nb = Math.max(nb, Math.min(0, bank)); }
    return { today: nt, bank: nb, delta: nt + nb - today - bank };
  }
  // 沒有開「這堂課」的組別
  function plain(score, pts, noNeg) { const n = score + pts; return pts < 0 && noNeg ? Math.max(n, Math.min(0, score)) : n; }

  const all = (data) => data.classes.flatMap((c) => c.students.map((s) => ({ c, s })));
  const members = (data, bid) => (bid ? all(data).filter((x) => x.s.bankId === bid) : []);

  function setPlain(s, from) {
    SHARED.forEach((k) => { const v = from[k]; delete s[k]; if (v !== undefined) s[k] = v; });
  }
  function attach(s, bank) {
    SHARED.forEach((k) => {
      delete s[k];
      Object.defineProperty(s, k, { enumerable: true, configurable: true, get: () => bank[k], set: (v) => { bank[k] = v; } });
    });
  }

  // 存檔裡每位學生身上也留一份數字。舊版程式只會改學生身上的那份，所以換回新版時要把各組的增減合起來
  function reconcile(bank, ss) {
    if (ss.some((s) => { const d = Object.getOwnPropertyDescriptor(s, 'score'); return d && d.get; })) return; // 已經接好了
    const base = { ...bank }, bp = obj(base.plush), bs = list(base.savings);
    ['score', 'zoneTickets'].forEach((k) => { bank[k] = num(base[k]) + ss.reduce((a, s) => a + (s[k] === undefined ? 0 : num(s[k]) - num(base[k])), 0); });
    const plush = { ...bp };
    ss.forEach((s) => { const p = s.plush === undefined ? bp : obj(s.plush); new Set([...Object.keys(bp), ...Object.keys(p)]).forEach((k) => { plush[k] = num(plush[k]) + num(p[k]) - num(bp[k]); }); });
    Object.keys(plush).forEach((k) => { if (!(plush[k] > 0)) delete plush[k]; });
    bank.plush = plush;
    const had = new Set(bs.map((x) => x.id)), out = bs.slice(), gone = new Set();
    ss.forEach((s) => { if (s.savings === undefined) return; const mine = list(s.savings), ids = new Set(mine.map((x) => x.id)); had.forEach((id) => { if (!ids.has(id)) gone.add(id); }); mine.forEach((x) => { if (!out.some((y) => y.id === x.id)) out.push(x); }); });
    bank.savings = out.filter((x) => !gone.has(x.id));
    ss.forEach((s) => {
      const d = String(s.clawDay || ''), bd = String(bank.clawDay || '');
      if (d > bd) { bank.clawDay = s.clawDay; bank.clawPlays = num(s.clawPlays); } else if (d && d === bd) bank.clawPlays = Math.max(num(bank.clawPlays), num(s.clawPlays));
      if (s.clawPity !== undefined && num(s.clawPity) !== num(base.clawPity)) bank.clawPity = num(s.clawPity);
    });
    const gs = [base.garage, ...ss.map((s) => s.garage)].filter((g) => g && typeof g === 'object'); if (gs.length) bank.garage = gs.sort((a, b) => num(b.n) + list(b.own).length - num(a.n) - list(a.own).length)[0];
    bank.hideBank = !!base.hideBank || ss.some((s) => s.hideBank);
  }

  // 讀檔、復原、刪學生之後呼叫：把同一個人的欄位接到同一個分數庫；只剩一組就拆開
  function bind(data) {
    if (!data.banks || typeof data.banks !== 'object') data.banks = {};
    const ids = new Set(all(data).map((x) => x.s.bankId).filter(Boolean));
    ids.forEach((bid) => {
      const ss = members(data, bid).map((x) => x.s);
      let bank = data.banks[bid];
      if (!bank) { bank = {}; SHARED.forEach((k) => { bank[k] = ss[0][k]; }); data.banks[bid] = bank; ss.slice(1).forEach((s) => setPlain(s, bank)); }
      reconcile(bank, ss);
      if (ss.length < 2) { ss.forEach((s) => { setPlain(s, bank); delete s.bankId; }); delete data.banks[bid]; return; }
      ss.forEach((s) => attach(s, bank));
    });
    Object.keys(data.banks).forEach((bid) => { if (!ids.has(bid)) delete data.banks[bid]; });
  }

  // 目前算是「不同帳」的幾份：已經共用的算一份
  function accounts(ss) { const seen = new Map(); ss.forEach((s) => { const k = s.bankId || 's:' + s.id; if (!seen.has(k)) seen.set(k, s); }); return [...seen.values()]; }

  // 兩邊的車庫合在一起：車和造型都留，零件相加；開箱次數取多的，今天已經開的也算進來
  function garages(gs) {
    if (!gs.length) return undefined; const top = gs.slice().sort((a, b) => num(b.n) - num(a.n))[0], add = (k) => gs.reduce((a, g) => a + num(g[k]), 0), day = gs.map((g) => String(g.day || '')).sort().pop(), week = gs.map((g) => String(g.week || '')).sort().pop();
    return { ...top, own: [...new Set(gs.flatMap((g) => list(g.own)))], parts: add('parts'), spent: add('spent'), paid: add('paid'), day, today: gs.reduce((a, g) => a + (g.day === day ? num(g.today) : 0), 0), week, free: Math.min(...gs.filter((g) => g.week === week).map((g) => num(g.free))) };
  }

  function merge(data, ss, bid) {
    const acc = accounts(ss), group = new Set(ss);
    acc.forEach((s) => members(data, s.bankId).forEach((x) => group.add(x.s)));
    const day = acc.map((s) => String(s.clawDay || '')).sort().pop();
    const bank = {
      score: acc.reduce((a, s) => a + num(s.score), 0), zoneTickets: acc.reduce((a, s) => a + num(s.zoneTickets), 0),
      savings: acc.flatMap((s) => list(s.savings)), plush: {}, clawPity: Math.max(0, ...acc.map((s) => num(s.clawPity))),
      clawDay: day || undefined, clawPlays: acc.reduce((a, s) => a + (day && s.clawDay === day ? num(s.clawPlays) : 0), 0), hideBank: acc.some((s) => s.hideBank),
      garage: garages(acc.map((s) => s.garage).filter((g) => g && typeof g === 'object'))
    };
    acc.forEach((s) => Object.entries(obj(s.plush)).forEach(([k, v]) => { bank.plush[k] = num(bank.plush[k]) + num(v); }));
    data.banks[bid] = bank;
    group.forEach((s) => { s.bankId = bid; attach(s, bank); });
    bind(data);
  }

  // 取消共用：點數、入場券、收藏都留給 keep 那一組，其他組從 0 開始
  function unlink(data, bid, keepId) {
    const bank = data.banks[bid]; if (!bank) return;
    members(data, bid).forEach(({ s }) => { delete s.bankId; setPlain(s, s.id === keepId ? bank : { score: 0, zoneTickets: 0, savings: [], plush: {}, hideBank: !!bank.hideBank }); });
    delete data.banks[bid];
  }

  // 不同組、同名字、還沒共用的學生
  function sameNames(data) {
    const by = new Map();
    data.classes.forEach((c) => { const cnt = {}; c.students.forEach((s) => { const n = s.name.trim(); cnt[n] = (cnt[n] || 0) + 1; }); c.students.forEach((s) => { const n = s.name.trim(); if (!n || cnt[n] > 1) return; if (!by.has(n)) by.set(n, []); by.get(n).push({ c, s }); }); });
    return [...by.entries()].filter(([, l]) => l.length > 1 && accounts(l.map((x) => x.s)).length > 1).map(([name, l]) => ({ name, list: l }));
  }

  const Bank = { SHARED, split, plain, bind, merge, unlink, members, accounts, sameNames };
  if (typeof module !== 'undefined' && module.exports) module.exports = Bank; else root.Bank = Bank;
})(this);
