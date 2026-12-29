// 賽車車庫（小工具這一邊）：每位學生的車、零件、造型和開箱。規則在 race/loot.js，畫面在 race/garage.html
window.Garage = (() => {
  'use strict';
  const L = window.Loot;
  const hash = (t) => { let h = 2166136261; for (const c of String(t)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
  const p2 = (n) => String(n).padStart(2, '0');
  const dayOf = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const weekOf = (d) => { const m = new Date(d.getFullYear(), d.getMonth(), d.getDate()); m.setDate(m.getDate() - (m.getDay() + 6) % 7); return dayOf(m); };   // 用星期一的日期代表這一週
  const lootOn = () => W.data.settings.arcade.loot !== false;
  // 種子由學生編號算出來：不管怎麼復原，第幾箱開到什麼都一樣，不能一直重抽
  function get(s) {
    const now = new Date(Date.now()), day = dayOf(now), week = weekOf(now); let g = s.garage;
    if (!g || typeof g !== 'object') g = { seed: hash(s.id), parts: 0, n: 0, miss: 0, own: [], spent: 0, paid: 0, today: 0, free: 0, eq: {}, doll: '', cheer: 0 };
    g = { ...g, own: Array.isArray(g.own) ? g.own.filter((x) => L.BY[x]) : [], eq: { car: 'sugar', smoke: '', horn: '', flag: '', ...(g.eq || {}) } };
    if (g.day !== day) { g.day = day; g.today = 0; }
    if (g.week !== week) { g.week = week; g.free = L.RULE.weekly; }
    if (!has(g, g.eq.car)) g.eq.car = 'sugar';
    for (const k of ['smoke', 'horn', 'flag']) if (g.eq[k] && !g.own.includes(g.eq[k])) g.eq[k] = '';
    s.garage = g; return g;
  }
  const has = (g, car) => ['sugar', 'towelcar', 'cane'].includes(car) || g.own.includes('car:' + car);
  // 開箱規則那一份需要 points 和 hist，算完再拆開存回去
  const box = (s) => ({ ...get(s), own: get(s).own.slice(), points: s.score, hist: [] });
  const view = (s) => { const { hist, ...b } = box(s); return b; };
  function put(s, b) { const { points, hist, ...g } = b; s.score = points; s.garage = g; }
  function log(s, item, delta) { W.data.history.push({ t: new Date(Date.now()).toISOString(), type: 'loot', classId: W.cls().id, studentId: s.id, name: s.name, delta, score: s.score, item }); }
  function open(s) {
    if (!lootOn()) return null; get(s); const b = box(s), miss = b.miss, how = L.can(b); if (how === 'limit' || how === 'poor') return null;
    W.snapshot(`${s.name} 賽車開箱`); const g = L.open(b); put(s, b); const what = `${L.TIER[g.lv].n}・${g.item.n}${g.dup ? `（重複，換 ${g.parts} 個零件）` : ''}`;
    log(s, `開箱：${what}`, how === 'free' ? 0 : -L.RULE.cost);
    Research.loot(s, '開箱', how === 'free' ? '開送的 1 箱' : '花點數開 1 箱', { cost: how === 'free' ? 0 : L.RULE.cost, round: b.n, note: what + (g.sure ? '；保底' : '') }); W.save();
    return { g, miss };
  }
  function buy(s, id, by) {
    if (!L.BY[id] || L.BY[id].kind !== 'car') return false; get(s); const b = box(s), t = L.TIER[L.BY[id].lv];
    if (b.own.includes(id) || (by === 'parts' ? b.parts < t.need : b.points < t.buy)) return false;
    W.snapshot(`${s.name} 買車`); L.buy(b, id, by); b.eq = { ...b.eq, car: L.BY[id].car }; put(s, b);
    log(s, by === 'parts' ? `用 ${t.need} 個零件換到 ${L.BY[id].n}` : `買車：${L.BY[id].n}`, by === 'parts' ? 0 : -t.buy);
    Research.loot(s, '買車', by === 'parts' ? '用零件換' : '直接用點數買', { cost: by === 'parts' ? 0 : t.buy, note: L.BY[id].n }); W.save(); return true;
  }
  // 換車、換造型、換娃娃、加油：不用記復原
  function set(s, k, v) {
    const g = get(s);
    if (k === 'car') { if (!has(g, v)) return; g.eq.car = v; } else if (k === 'doll') g.doll = String(v || ''); else if (k === 'cheer') g.cheer = Math.max(0, Math.min(3, Number(v) || 0));
    else if (['smoke', 'horn', 'flag'].includes(k)) { if (v && !(g.own.includes(v) && L.BY[v].kind === k)) return; g.eq[k] = v || ''; }
    s.garage = g; W.save();
  }
  const gift = (s) => lootOn() && get(s).free > 0;

  // 車庫畫面
  function page(student, back) {
    const K = Arcade.kit, sh = K.shell({ student, icon: '🏎️', title: '車庫', bg: '#ffb04d', back }); sh.root.classList.add('c3-full', 'kr'); sh.info(''); sh.actions('');
    if (!K.webglOK()) { sh.stage.innerHTML = '<div class="kr-msg">這台電腦不支援 3D 畫面，沒辦法打開車庫</div>'; return; }
    frame(sh, 'race/garage.html', {
      ready: () => ({ cmd: 'init', s: view(student), name: student.name, loot: lootOn(), bank: W.bankWord().includes('分數庫'), sound: !!Sound.raw() }),
      open: () => { const r = open(student); sh.sub(); return { cmd: 'open', r, s: view(student) }; },
      buy: (d) => { const ok = buy(student, d.id, d.by); sh.sub(); return { cmd: 'buy', ok, id: d.id, s: view(student) }; },
      eq: (d) => { set(student, d.k, d.v); return { cmd: 's', s: view(student) }; },
      busy: (d) => { sh.setBusy(!!d.v); }
    });
  }
  // 把遊戲頁放進 iframe，用訊息溝通；on 裡的函式回傳什麼就送什麼回去
  function frame(sh, src, on) {
    sh.stage.innerHTML = '<iframe class="cw-frame" title="虎尾大賽車"></iframe>'; const f = sh.stage.querySelector('iframe'); let ok = false;
    const post = (m) => { if (f.contentWindow) f.contentWindow.postMessage({ src: 'widget', ...m }, '*'); };
    const msg = (e) => {
      const d = e.data || {}; if (sh.closed || e.source !== f.contentWindow || d.src !== 'race') return;
      if (d.ev === 'esc') { if (!sh.busy) sh.close(); return; } if (d.ev === 'ready') { ok = true; clearTimeout(slow); f.focus(); }
      if (!Object.prototype.hasOwnProperty.call(on, d.ev)) return; const r = on[d.ev](d); if (r) post(r);
    };
    addEventListener('message', msg);
    const slow = setTimeout(() => { if (!ok && !sh.closed) { sh.setBusy(false); W.toast('賽車畫面開不起來，請關掉其他程式再試一次', false); sh.close(); } }, 30000);
    // 焦點不在遊戲裡時，把按鍵轉過去
    const key = (e, down) => post({ cmd: 'key', down, code: e.code });
    sh.onKey = (e) => { if (!e.repeat) key(e, true); e.preventDefault(); return true; };
    const up = (e) => key(e, false); addEventListener('keyup', up);
    sh.cleanup.push(() => { clearTimeout(slow); removeEventListener('message', msg); removeEventListener('keyup', up); f.src = 'about:blank'; });
    Arcade.kit.roomy(sh, 900).then(() => { if (!sh.closed) f.src = src; });
    return post;
  }
  Arcade.register('garage', page);
  return { get, view, open, buy, set, gift, frame, has, lootOn };
})();
