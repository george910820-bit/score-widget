/* 開箱規則：機率、保底、零件、每日上限。不含畫面，Node 也能跑。
   結果由「這位學生的種子＋第幾箱」決定，所以復原之後再開，結果一樣。 */
(function (root, make) { const m = make(); if (typeof module === 'object' && module.exports) module.exports = m; else root.Loot = m; })(typeof self !== 'undefined' ? self : this, () => {
  'use strict';
  const TIER = [
    { n: '普通', p: .50, dup: 1, c: '#8d8790' }, { n: '稀有', p: .32, dup: 2, need: 6, buy: 100, c: '#1f86e0' },
    { n: '史詩', p: .14, dup: 5, need: 12, buy: 120, c: '#8a3ffc' }, { n: '傳說', p: .04, dup: 12, need: 24, buy: 200, c: '#d98a00' }];
  const RULE = { cost: 10, pity: 6, daily: 3, weekly: 1 };
  const ITEMS = [
    { id: 'smoke:blue', lv: 0, kind: 'smoke', n: '天空煙', c: ['#58b8ff', '#bfe6ff'] }, { id: 'smoke:pink', lv: 0, kind: 'smoke', n: '草莓煙', c: ['#ff8fc0', '#ffd3e6'] },
    { id: 'horn:duck', lv: 0, kind: 'horn', n: '鴨子喇叭' }, { id: 'flag:smile', lv: 0, kind: 'flag', n: '笑臉旗' }, { id: 'flag:stripe', lv: 0, kind: 'flag', n: '條紋旗' },
    { id: 'car:rocketcar', lv: 1, kind: 'car', car: 'rocketcar', n: '火箭頭', say: '起跑加速 3 倍久' }, { id: 'car:jeep', lv: 1, kind: 'car', car: 'jeep', n: '大腳吉普', say: '不怕路上的障礙' },
    { id: 'smoke:rainbow', lv: 1, kind: 'smoke', n: '彩虹煙', c: ['#ff5a4f', '#ffb000', '#37c26b', '#3d9bff', '#9a5cff'] }, { id: 'horn:train', lv: 1, kind: 'horn', n: '五分車汽笛' }, { id: 'flag:cane', lv: 1, kind: 'flag', n: '甘蔗旗' },
    { id: 'car:drifter', lv: 2, kind: 'car', car: 'drifter', n: '甩尾跑車', say: '甩尾加速久 20%' }, { id: 'car:magnet', lv: 2, kind: 'car', car: 'magnet', n: '磁鐵車', say: '加速帶比較好吃到' },
    { id: 'horn:opera', lv: 2, kind: 'horn', n: '鑼鼓喇叭' },
    { id: 'car:gold', lv: 3, kind: 'car', car: 'gold', n: '金光戰車', say: '開場有護體，快一點點' }];
  const BY = Object.fromEntries(ITEMS.map((x) => [x.id, x]));
  function rng(a, b) { let x = Math.imul(a | 0, 2654435761) ^ Math.imul((b | 0) + 1, 1597334677) || 1; return () => { x = x + 0x6D2B79F5 | 0; let t = Math.imul(x ^ x >>> 15, 1 | x); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const fresh = (seed, points = 200) => ({ seed, points, parts: 0, n: 0, miss: 0, own: [], spent: 0, paid: 0, day: 1, today: 0, free: RULE.weekly, hist: [], eq: { car: 'sugar', smoke: '', horn: '', flag: '' } });
  // 下一箱會開到什麼（只算，不改）
  function peek(s) {
    const r = rng(s.seed, s.n); let u = r(), k = 0; while (k < 3 && u >= TIER[k].p) { u -= TIER[k].p; k++; }
    const sure = s.miss + 1 >= RULE.pity && k < 2; if (sure) k = 2;
    const L = ITEMS.filter((x) => x.lv === k), item = L[r() * L.length | 0], dup = s.own.includes(item.id); return { item, lv: k, dup, parts: dup ? TIER[k].dup : 0, sure };
  }
  const can = (s) => s.free > 0 ? 'free' : s.today >= RULE.daily ? 'limit' : s.points < RULE.cost ? 'poor' : 'pay';
  const snap = (s) => { const { hist, ...x } = s; return JSON.stringify(x); };
  function open(s) {
    const how = can(s); if (how === 'limit' || how === 'poor') return null; const was = snap(s), g = peek(s); s.n++; s.miss = g.lv >= 2 ? 0 : s.miss + 1;
    if (how === 'free') s.free--; else { s.points -= RULE.cost; s.spent += RULE.cost; s.paid++; s.today++; }
    if (g.dup) s.parts += g.parts; else s.own.push(g.item.id); s.hist.push({ was, how, id: g.item.id, dup: g.dup, parts: g.parts }); if (s.hist.length > 60) s.hist.shift(); return { ...g, how };
  }
  function buy(s, id, by) { const it = BY[id], t = TIER[it.lv]; if (s.own.includes(id) || it.kind !== 'car') return false; const was = snap(s); if (by === 'parts') { if (s.parts < t.need) return false; s.parts -= t.need; } else { if (s.points < t.buy) return false; s.points -= t.buy; } s.own.push(id); s.hist.push({ was, how: by, id }); return true; }
  function undo(s) { const h = s.hist.pop(); if (!h) return null; const keep = s.hist; Object.assign(s, JSON.parse(h.was)); s.hist = keep; return h; }
  // 一位新學生只想要某台車，要開幾箱（零件夠了就直接換）
  function until(id, seed) { const s = fresh(seed, 1e9), t = TIER[BY[id].lv]; for (;;) { s.free = 1; s.hist.length = 0; open(s); if (s.own.includes(id) || s.parts >= t.need) return s.n; } }
  return { TIER, RULE, ITEMS, BY, fresh, peek, can, open, buy, undo, until };
});
