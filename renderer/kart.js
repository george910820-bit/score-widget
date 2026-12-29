// 🏎️ 虎尾大賽車（小工具這一邊）：報名、收入場券、發獎金、寫紀錄。比賽畫面在 race/index.html
// 規則版本 v2：糖廠站 5 圈、道具、特長車、甩尾；2～4 位學生比賽每人 2 張，1 個人是練習，不收券也沒有獎金
(() => {
  'use strict';
  const K = Arcade.kit, RULE = 'v2', COST = 2, NAME = '虎尾大賽車';
  const SPLIT = { 2: [24, 16], 3: [26, 20, 14], 4: [30, 22, 16, 12] };   // 照這個比例分，零頭給第 1 名
  const ITEMS = { all: '全部道具', safe: '只有火箭和護體', off: '沒有道具' }, MODE = { 1: '公平賽', 0: '車庫賽' };
  function prizes(n) {
    if (n < 2) return []; const pot = n * COST * K.price(), sp = SPLIT[n], sum = sp.reduce((a, b) => a + b, 0), pr = sp.map((f) => Math.floor(pot * f / sum)); pr[0] += pot - pr.reduce((a, b) => a + b, 0); return pr;
  }
  // 車手預設是收藏冊裡的第一隻娃娃
  const DOLLS = () => (window.ClawModel ? ClawModel.PLUSH_TYPES : ['bear']);
  function dollOf(s, i) { const g = Garage.get(s); if (g.doll && DOLLS().includes(g.doll)) return g.doll; const own = Object.keys(s.plush || {}).find((k) => !k.startsWith('gold:')); return own || DOLLS()[(i * 3 + 1) % DOLLS().length]; }
  const kid = (s, i) => { const g = Garage.get(s); return { id: s.id, name: s.name, tickets: s.zoneTickets || 0, car: g.eq.car, doll: dollOf(s, i), cheer: g.cheer || 0, own: g.own, eq: g.eq, gift: Garage.gift(s) }; };

  function kart(student, back) {
    const sh = K.shell({ student, icon: '🏎️', title: NAME, bg: '#7fd364', back }); sh.root.classList.add('c3-full', 'kr'); sh.info(''); sh.actions('');
    if (!K.webglOK()) { sh.stage.innerHTML = '<div class="kr-msg">這台電腦不支援 3D 畫面，沒辦法玩賽車</div>'; return; }
    const all = W.cls().students, find = (id) => all.find((s) => s.id === id), A = K.A();
    let seats = kart.seats && kart.seats.cls === W.cls().id ? kart.seats.ids.filter(find) : []; if (!seats.includes(student.id)) seats = [student.id, ...seats].slice(0, 4); kart.seats = null;
    let run = null, first = true;                                                                // run：正在比的這一場
    const list = () => all.map((s, i) => kid(s, i));
    const refund = () => { if (run && run.paid) { run.who.forEach((s) => { s.zoneTickets = (s.zoneTickets || 0) + COST; }); W.data.history.push({ t: new Date(Date.now()).toISOString(), type: 'ticket', classId: W.cls().id, studentId: null, name: '（賽車沒有比完，入場券退回）', delta: 0, score: 0 }); W.save(); W.toast('比賽沒有開始，入場券退回了', false); } run = null; };
    Garage.frame(sh, 'race/index.html', {
      ready: () => ({ cmd: 'init', all: list(), seats, set: A.race || {}, prize: { 2: prizes(2), 3: prizes(3), 4: prizes(4) }, cost: COST, loot: Garage.lootOn(), bank: W.bankWord().includes('分數庫'), sound: !!Sound.raw() }),
      set: (d) => { A.race = { ...(d.set && typeof d.set === 'object' ? d.set : {}) }; W.save(); },
      kid: (d) => { const s = find(d.id); if (s) Garage.set(s, d.k, d.v); },
      seats: (d) => { if (Array.isArray(d.ids)) seats = d.ids.filter(find).slice(0, 4); },
      garage: (d) => { const s = find(d.id); if (!s || sh.busy) return; const now = { cls: W.cls().id, ids: seats.slice() }; sh.close(true); Arcade.open('garage', s, () => { kart.seats = now; Arcade.open('kart', student, back); }); },
      start: (d) => {
        const who = (Array.isArray(d.ids) ? d.ids : []).map(find).filter(Boolean).slice(0, 4); if (!who.length) return { cmd: 'no', text: '請先選學生' };
        const race = who.length > 1, poor = race ? who.filter((s) => (s.zoneTickets || 0) < COST) : [];
        if (poor.length) { Sound.minus(); return { cmd: 'no', text: `${poor.map((s) => s.name).join('、')} 的入場券不夠，比賽每人要 ${COST} 張`, all: list() }; }
        run = { who, paid: race, set: d };
        if (race) {
          W.snapshot(NAME); who.forEach((s) => {
            s.zoneTickets -= COST; if (!first || s !== student) Research.pick(s, NAME);
            Research.decide(s, NAME, '參加比賽', { cost: COST * K.price(), note: `${who.length} 人一起比`, ...rx(s, d) });
          }); W.save();
        }
        first = false; sh.setBusy(true); sh.sub(); return { cmd: 'go' };
      },
      cancel: () => { refund(); sh.setBusy(false); sh.sub(); return { cmd: 'all', all: list() }; },
      result: (d) => {
        if (!run) return; const r = run, pay = r.paid ? prizes(r.who.length) : [], done = (Array.isArray(d.list) ? d.list : []).map((x) => ({ x, s: r.who.find((s) => s.id === x.id) })).filter((o) => o.s); run = null; const got = {};
        if (r.paid) done.forEach(({ x, s }, i) => { got[s.id] = pay[i] || 0; K.record(s, NAME, COST, got[s.id], { rank: i + 1, players: r.who.length }, { ...rx(s, r.set), sec: Number(x.sec) ? Number(x.sec).toFixed(1) : '', got: x.got | 0, hits: x.hits | 0 }); });
        sh.setBusy(false); sh.sub(); return { cmd: 'paid', got, all: list() };
      },
      idle: () => { if (!run) sh.setBusy(false); }
    });
    const rx = (s, d) => { const g = Garage.get(s); return { rule: RULE, track: '糖廠站', laps: d.laps | 0, car: KartCarName(g.eq.car), mode: MODE[d.fair ? 1 : 0], items: ITEMS[d.items] || '', bots: d.bots | 0, ...(g.cheer ? { help: g.cheer } : {}) }; };
    sh.cleanup.push(refund);                                                                      // 比到一半被關掉：退券
  }
  const CAR = { sugar: '小糖車', towelcar: '毛巾車', cane: '甘蔗車', rocketcar: '火箭頭', jeep: '大腳吉普', drifter: '甩尾跑車', magnet: '磁鐵車', gold: '金光戰車' }, KartCarName = (k) => CAR[k] || k;
  Arcade.register('kart', kart);
})();
