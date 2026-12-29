// 學生加分小工具 — 畫面邏輯（第二版）
(() => {
  'use strict';

  // ---------- 小圖示 ----------
  const svg = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const ICON = {
    pin: svg('<path d="M15 4.5l-4 4l-4 1.5l-1.5 1.5l7 7l1.5 -1.5l1.5 -4l4 -4"/><path d="M9 15l-4.5 4.5"/><path d="M14.5 4l5.5 5.5"/>'),
    undo: svg('<path d="M9 14l-4 -4l4 -4"/><path d="M5 10h11a4 4 0 1 1 0 8h-1"/>'),
    mini: svg('<path d="M4 15h16"/><path d="M4 19h16"/><rect x="4" y="4" width="16" height="7" rx="2"/>'),
    cards: svg('<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>'),
    bar: svg('<rect x="3" y="9" width="18" height="6" rx="3"/>'),
    expand: svg('<path d="M16 4h4v4"/><path d="M14 10l6 -6"/><path d="M8 20h-4v-4"/><path d="M4 20l6 -6"/>'),
    shrink: svg('<path d="M5 9h4v-4"/><path d="M3 3l6 6"/><path d="M19 15h-4v4"/><path d="M21 21l-6 -6"/>'),
    gear: svg('<path d="M10.3 4.3c.4 -1.8 3 -1.8 3.4 0a1.7 1.7 0 0 0 2.6 1.1c1.5 -.9 3.3 .8 2.4 2.4a1.7 1.7 0 0 0 1 2.5c1.8 .4 1.8 3 0 3.4a1.7 1.7 0 0 0 -1 2.6c.9 1.5 -.9 3.3 -2.4 2.4a1.7 1.7 0 0 0 -2.6 1c-.4 1.8 -3 1.8 -3.4 0a1.7 1.7 0 0 0 -2.6 -1c-1.5 .9 -3.3 -.9 -2.4 -2.4a1.7 1.7 0 0 0 -1 -2.6c-1.8 -.4 -1.8 -3 0 -3.4a1.7 1.7 0 0 0 1 -2.5c-.9 -1.6 .9 -3.3 2.4 -2.4a1.7 1.7 0 0 0 2.6 -1.1"/><circle cx="12" cy="12" r="3"/>'),
    minimize: svg('<path d="M5 12h14"/>'),
    close: svg('<path d="M18 6l-12 12"/><path d="M6 6l12 12"/>'),
    back: svg('<path d="M15 6l-6 6l6 6"/>'),
    soundOn: svg('<path d="M15 8a5 5 0 0 1 0 8"/><path d="M17.7 5a9 9 0 0 1 0 14"/><path d="M6 15h-2a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1h2l3.5 -4.5a.8 .8 0 0 1 1.5 .5v14a.8 .8 0 0 1 -1.5 .5l-3.5 -4.5"/>'),
    soundOff: svg('<path d="M6 15h-2a1 1 0 0 1 -1 -1v-4a1 1 0 0 1 1 -1h2l3.5 -4.5a.8 .8 0 0 1 1.5 .5v14a.8 .8 0 0 1 -1.5 .5l-3.5 -4.5"/><path d="M16 10l4 4m0 -4l-4 4"/>'),
    eye: svg('<path d="M2.5 12s3.5 -6.5 9.500 -6.500s9.500 6.500 9.500 6.500s-3.500 6.500 -9.500 6.500s-9.500 -6.500 -9.500 -6.500"/><circle cx="12" cy="12" r="2.8"/>'),
    eyeOff: svg('<path d="M2.5 12s3.5 -6.5 9.500 -6.500s9.500 6.500 9.500 6.500s-3.500 6.500 -9.500 6.500s-9.500 -6.500 -9.500 -6.500"/><circle cx="12" cy="12" r="2.8"/><path d="M4 4l16 16"/>'),
    screen: svg('<rect x="3" y="4" width="18" height="12" rx="1"/><path d="M7 20h10"/><path d="M9 16v4"/><path d="M15 16v4"/>')
  };
  const $ = (id) => document.getElementById(id);
  const setIcon = (id, name) => { $(id).innerHTML = ICON[name]; };
  [['btnPin', 'pin'], ['btnMiniPin', 'pin'], ['btnMcPin', 'pin'], ['btnMcExpand', 'expand'], ['btnMiniStyle', 'cards'], ['btnMcStyle', 'bar'], ['btnUndo', 'undo'], ['btnMini', 'mini'], ['btnExpand', 'expand'],
    ['btnSettings', 'gear'], ['btnMinimize', 'minimize'], ['btnClose', 'close'], ['btnBack', 'back'],
    ['dUndo', 'undo'], ['dSettings', 'gear'], ['dExit', 'shrink'], ['dClose', 'close']].forEach(([id, n]) => setIcon(id, n));

  // ---------- 資料 ----------
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  const HISTORY_MAX = 50000;
  const BALL_COLORS = ['#9aa5b1', '#2e9d5b', '#3b82f6', '#f59e0b', '#e85d75', '#8b5cf6', '#14b8a6', '#ef4444'];

  function defaultPools() {
    return [
      { id: uid(), name: '建立期', items: [
        { id: uid(), type: 'points', points: 0, count: 2, color: '#9aa5b1' },
        { id: uid(), type: 'points', points: 1, count: 4, color: '#2e9d5b' },
        { id: uid(), type: 'points', points: 2, count: 3, color: '#3b82f6' },
        { id: uid(), type: 'points', points: 5, count: 1, color: '#f59e0b' }
      ] },
      { id: uid(), name: '日本抽獎', items: [
        { id: uid(), type: 'points', points: 0, count: 8, color: '#f4f1ea' },
        { id: uid(), type: 'points', points: 1, count: 6, color: '#ef4444' },
        { id: uid(), type: 'points', points: 2, count: 3, color: '#3b82f6' },
        { id: uid(), type: 'points', points: 5, count: 1, color: '#d4a017' }
      ] },
      { id: uid(), name: '穩定期', items: [
        { id: uid(), type: 'points', points: 0, count: 5, color: '#9aa5b1' },
        { id: uid(), type: 'points', points: 1, count: 3, color: '#2e9d5b' },
        { id: uid(), type: 'points', points: 3, count: 1, color: '#f59e0b' },
        { id: uid(), type: 'prize', name: '貼紙', points: 0, count: 1, color: '#e85d75' }
      ] }
    ];
  }
  function defaultRewards() {
    return [
      { id: uid(), icon: '🌟', name: '貼紙', cost: 10 },
      { id: uid(), icon: '🪑', name: '選座位', cost: 20 },
      { id: uid(), icon: '🎮', name: '自由時間 5 分鐘', cost: 30 }
    ];
  }
  // 拉霸押注：cost＝用幾張入場券，prize＝中了拿幾點
  function defaultBets() {
    return [
      { id: uid(), sym: '🍧', name: '押小', cost: 1, chance: 50, prize: 20 },
      { id: uid(), sym: '🧋', name: '押中', cost: 2, chance: 30, prize: 60 },
      { id: uid(), sym: '🥟', name: '押大', cost: 3, chance: 10, prize: 200 }
    ];
  }
  function defaultScratch() {
    return [
      { sym: '🥟', prize: 50, chance: 5 },
      { sym: '🧋', prize: 20, chance: 15 },
      { sym: '🍢', prize: 10, chance: 25 }
    ];
  }
  // 夾娃娃機（一局 1 張入場券）：點數、夾牢機率 %、掉幾次必中、每人每天幾次
  function defaultClaw() {
    return { size: { S: { pts: 10, p: 80 }, M: { pts: 15, p: 50 }, L: { pts: 50, p: 8 }, C: { pts: 0, p: 50 } }, slip: 1, pity: 8, aimSec: 5, tol: 1, shake: 1, daily: 5, capsule: ['免寫一題', '選一首歌', '坐老師的椅子', '當小隊長'] };
  }
  function defaultSettings() {
    return {
      step: 1, sort: 'list', noNegative: true, opacity: 100, zoom: 100,
      sound: { on: true, volume: 70, plus: null, minus: null, fileVersion: 0 },
      lottery: { skin: 'gacha', baseOne: true, replace: false, pityOn: true, pityN: 4, ticketMode: 'free', ticketEvery: 5, machinePool: {} },
      slot: { on: true, bets: defaultBets(), nearMiss: true },
      zone: { on: true, price: 10, scratch: defaultScratch() },
      monopoly: { perRoll: 5, startCoins: 100, salary: 50, autoOpen: false },
      arcade: { kartAssist: true, claw: defaultClaw(), plinko: '80,30,12,5,2,5,12,30,80', molePer: 2, stackPer: 2, stackTheme: 'apt', stackLv: 1, saveDays: 7 }
    };
  }
  function defaultData() {
    const id = uid();
    const pools = defaultPools();
    const settings = defaultSettings();
    settings.lottery.machinePool = { gacha: pools[0].id, garapon: pools[1].id, wheel: pools[0].id, dice: pools[2].id };
    return {
      version: 4,
      currentClassId: id,
      classes: [{ id, name: '我的班級', students: [] }],
      history: [],
      settings,
      pools,
      activePoolId: pools[0].id,
      lotteryRemain: null,
      rewards: defaultRewards()
    };
  }

  // 讀進來的資料（包含第一版的舊資料）補齊缺少的欄位
  function normalize(d) {
    const base = defaultData();
    if (!d || typeof d !== 'object') return base;
    const out = { ...base, ...d };
    const ds = defaultSettings();
    const s = d.settings || {};
    out.settings = { ...ds, ...s, sound: { ...ds.sound, ...(s.sound || {}) }, lottery: { ...ds.lottery, ...(s.lottery || {}) }, slot: { ...ds.slot, ...(s.slot || {}) }, zone: { ...ds.zone, ...(s.zone || {}) }, monopoly: { ...ds.monopoly, ...(s.monopoly || {}) }, arcade: { ...ds.arcade, ...(s.arcade || {}) } };
    { const dc = defaultClaw(), c = out.settings.arcade.claw && typeof out.settings.arcade.claw === 'object' ? out.settings.arcade.claw : {}, sz = c.size || {};
      out.settings.arcade.claw = { ...dc, ...c, size: Object.fromEntries(Object.keys(dc.size).map((k) => [k, { ...dc.size[k], ...(sz[k] || {}) }])), capsule: Array.isArray(c.capsule) ? c.capsule : dc.capsule }; }
    // 第四版：拉霸改用入場券押注，舊的押注（用點數）換成新的預設
    if (!s.zone) out.settings.slot.bets = defaultBets();
    if (!Array.isArray(out.settings.zone.scratch) || !out.settings.zone.scratch.length) out.settings.zone.scratch = defaultScratch();
    if (!Array.isArray(out.settings.slot.bets)) out.settings.slot.bets = defaultBets();
    out.settings.slot.bets.forEach((b) => { if (!b.id) b.id = uid(); });
    if (!Array.isArray(out.classes) || !out.classes.length) out.classes = base.classes;
    out.classes.forEach((c) => {
      if (!c.id) c.id = uid();
      if (!Array.isArray(c.students)) c.students = [];
      c.lesson = { on: !!(c.lesson && c.lesson.on), last: Number(c.lesson && c.lesson.last) || 0 };
      c.students.forEach((st) => {
        if (!st.id) st.id = uid();
        st.score = Number(st.score) || 0;
        st.today = Math.max(0, Number(st.today) || 0);
        st.hideBank = !!st.hideBank;
        st.tickets = Number(st.tickets) || 0;
        st.ticketProgress = Number(st.ticketProgress) || 0;
        st.pityMiss = Number(st.pityMiss) || 0;
        if (st.avatar === undefined) st.avatar = null;
        st.zoneTickets = Number(st.zoneTickets) || 0;
        if (!Array.isArray(st.savings)) st.savings = [];
        if (!st.plush || typeof st.plush !== 'object') st.plush = {};
      });
    });
    if (!Array.isArray(out.history)) out.history = [];
    if (!Array.isArray(out.pools) || !out.pools.length) out.pools = base.pools;
    out.pools.forEach((p) => {
      if (!p.id) p.id = uid();
      if (!Array.isArray(p.items)) p.items = [];
      p.items.forEach((it, i) => {
        if (!it.id) it.id = uid();
        if (!it.type) it.type = 'points';
        it.points = Number(it.points) || 0;
        it.count = Math.max(0, Math.round(Number(it.count) || 0));
        if (!it.color) it.color = BALL_COLORS[i % BALL_COLORS.length];
      });
    });
    if (!out.pools.some((p) => p.id === out.activePoolId)) out.activePoolId = out.pools[0].id;
    // 第三版：每台機器各自的獎池；彩球機換成日本抽獎機
    const lt = out.settings.lottery;
    if (lt.skin === 'blower') lt.skin = 'garapon';
    if (!lt.machinePool || typeof lt.machinePool !== 'object') lt.machinePool = {};
    const has = (id) => out.pools.some((p) => p.id === id);
    if (!has(lt.machinePool.garapon)) {
      let jp = out.pools.find((p) => p.name === '日本抽獎');
      if (!jp) { jp = defaultPools()[1]; out.pools.push(jp); }
      lt.machinePool.garapon = jp.id;
    }
    ['gacha', 'wheel', 'dice'].forEach((m) => { if (!has(lt.machinePool[m])) lt.machinePool[m] = out.activePoolId; });
    if (out.lotteryRemain && out.lotteryRemain.counts) out.lotteryRemain = {};
    if (!Array.isArray(out.rewards)) out.rewards = base.rewards;
    if (!out.classes.some((c) => c.id === out.currentClassId)) out.currentClassId = out.classes[0].id;
    Bank.bind(out);
    out.version = 4;
    return out;
  }

  // 夾娃娃機設定欄位：[輸入框, 設定位置, 最小, 最大]
  const CLAW_IN = [['inClawSpts', ['size', 'S', 'pts'], 0, 999], ['inClawSp', ['size', 'S', 'p'], 0, 100], ['inClawMpts', ['size', 'M', 'pts'], 0, 999], ['inClawMp', ['size', 'M', 'p'], 0, 100],
    ['inClawLpts', ['size', 'L', 'pts'], 0, 999], ['inClawLp', ['size', 'L', 'p'], 0, 100], ['inClawCp', ['size', 'C', 'p'], 0, 100], ['inClawPity', ['pity'], 1, 20], ['inClawSlip', ['slip'], 0, 20], ['inClawAim', ['aimSec'], 0, 60], ['inClawDaily', ['daily'], 0, 50]];
  let data = defaultData();
  let dataUrl = '';
  let pinned = true;
  let mini = false, miniStyle = 'bar';
  let display = false;
  const undoStack = [];

  const cls = () => data.classes.find((c) => c.id === data.currentClassId) || data.classes[0];
  const findStudent = (id) => cls().students.find((x) => x.id === id);

  function save() {
    if (data.history.length > HISTORY_MAX) data.history.splice(0, data.history.length - HISTORY_MAX);
    window.api.save(data);
  }

  // 改資料之前先記一份（紀錄很長，所以只記長度），按「復原」就回到上一步
  function snapshot(label) {
    const { history, research, ...rest } = data;
    undoStack.push({ label, json: JSON.stringify(rest), hlen: history.length });
    if (undoStack.length > 60) undoStack.shift();
    updateUndoBtn();
  }

  function undo() {
    if (gameOpen()) { toast('請先關掉這個畫面再復原', false); return; }
    const last = undoStack.pop();
    if (!last) { toast('沒有可以復原的動作', false); return; }
    const hidden = new Map(data.classes.flatMap((c) => c.students.map((s) => [s.id, !!s.hideBank]))); // 眼睛不跟著復原，藏好的分數不會又跑出來
    const rest = JSON.parse(last.json);
    rest.history = data.history.slice(0, last.hlen);
    rest.research = data.research; // 研究紀錄只增不減，復原不會刪掉學生做過的選擇
    data = normalize(rest);
    data.classes.forEach((c) => c.students.forEach((s) => { if (hidden.has(s.id)) s.hideBank = hidden.get(s.id); }));
    Lesson.afterUndo();
    save();
    Sound.configure(data.settings.sound);
    renderAll();
    toast('已復原：' + last.label, false);
  }

  function updateUndoBtn() {
    $('btnUndo').classList.toggle('off', undoStack.length === 0);
    $('dUndo').classList.toggle('off', undoStack.length === 0);
  }

  // ---------- 加減分 ----------
  // 抽獎、遊樂場這些畫面會握著學生資料，開著時不能復原，也先不要自動存入
  const gameOpen = () => Lottery.isOpen() || Slot.isOpen() || Scratch.isOpen() || Zone.isOpen() || Monopoly.isOpen() || Arcade.isOpen();
  const blocked = () => gameOpen() || ['settings', 'sheet', 'modal'].some((id) => !$(id).classList.contains('hidden'));

  // 唯一加減分的地方：有開「這堂課」就先算這堂課，不夠扣才扣分數庫
  function givePoints(s, n, c = cls()) {
    const noNeg = data.settings.noNegative, was = s.score; let delta;
    if (Lesson.on(c)) { const r = Bank.split(s.today, s.score, n, noNeg); s.today = r.today; s.score = r.bank; delta = r.delta; if (delta) Lesson.touch(c); }
    else { s.score = Bank.plain(s.score, n, noNeg); delta = s.score - was; }
    const bank = Lesson.on(c) ? s.score - was : 0;
    return { delta, bank, now: earned(s, c), rec: Lesson.on(c) ? { today: s.today, ...(bank ? { bank } : {}) } : {} };
  }
  // 畫面上的大字：有開是這堂課，沒開是總分
  const earned = (s, c = cls()) => (Lesson.on(c) ? s.today : s.score);
  const bankWord = () => (Lesson.on() ? '分數庫 ' : '⭐ ');
  const bankText = (b) => (b ? `（分數庫 ${b < 0 ? '−' + -b : '+' + b}）` : '');

  function changeScore(studentId, sign, amount) {
    Lesson.roll();
    const c = cls();
    const s = findStudent(studentId);
    if (!s) return;
    Sound.unlock();
    const step = Number(amount) || Number(data.settings.step) || 1;
    const noNeg = data.settings.noNegative, pre = Lesson.on(c) ? Bank.split(s.today, s.score, sign * step, noNeg).delta : Bank.plain(s.score, sign * step, noNeg) - s.score;
    if (pre === 0) { flash(studentId, -1, 0); Sound.minus(); return; }
    snapshot(`${s.name} ${pre > 0 ? '+' : ''}${pre}`);
    const g = givePoints(s, sign * step, c), delta = g.delta, next = s.score;
    data.history.push({ t: new Date().toISOString(), type: 'manual', classId: c.id, studentId: s.id, name: s.name, delta, score: next, ...g.rec });
    let gotTicket = 0;
    const l = data.settings.lottery;
    if (delta > 0 && l.ticketMode === 'ticket') {
      s.ticketProgress += delta;
      const every = Math.max(1, Number(l.ticketEvery) || 5);
      while (s.ticketProgress >= every) { s.ticketProgress -= every; s.tickets++; gotTicket++; }
      if (gotTicket) data.history.push({ t: new Date().toISOString(), type: 'ticket', classId: c.id, studentId: s.id, name: s.name, delta: 0, score: next, item: `獲得抽獎券 ${gotTicket} 張` });
    }
    // 大富翁：好行為每累積幾分，得到 1 次擲骰機會
    const gotRoll = Monopoly.onPoints(s, delta);
    save();
    renderScores();
    flash(studentId, sign, delta, g.bank);
    if (delta > 0) Sound.plus(); else if (g.bank) Sound.bankMinus(); else Sound.minus();
    if (gotTicket) {
      setTimeout(() => Sound.ticket(), 250);
      toast(`${s.name} 拿到 ${gotTicket} 張抽獎券 🎟`, true);
    } else if (gotRoll) {
      setTimeout(() => Sound.ticket(), 250);
      toast(`${s.name} 得到 1 次大富翁擲骰機會 🎲`, true);
    } else {
      toast(`${s.name} ${delta > 0 ? '+' : ''}${delta}${bankText(g.bank)}　⭐ ${g.now}`, true);
    }
  }

  function flash(studentId, sign, delta, bank) {
    const cssClass = sign > 0 ? 'bump-up' : 'bump-down';
    document.querySelectorAll(`[data-id="${studentId}"]`).forEach((el) => {
      el.classList.remove('bump-up', 'bump-down');
      void el.offsetWidth;
      el.classList.add(cssClass);
      if (bank) { const f = document.createElement('span'); f.className = 'bank-pop'; f.textContent = '分數庫 ' + (bank < 0 ? '−' + -bank : '+' + bank); el.appendChild(f); setTimeout(() => f.remove(), 1500); }
      else if ((el.classList.contains('row') || el.classList.contains('dcard')) && delta) {
        const f = document.createElement('span');
        f.className = 'float ' + (delta > 0 ? 'up' : 'down');
        f.textContent = (delta > 0 ? '+' : '') + delta;
        el.appendChild(f);
        setTimeout(() => f.remove(), 1000);
        if (delta > 0 && el.classList.contains('dcard')) sparkle(el);
      }
    });
  }

  // 展示模式加分時冒出小星星
  function sparkle(card) {
    for (let i = 0; i < 10; i++) {
      const s = document.createElement('span');
      s.className = 'spark';
      s.textContent = '★';
      const a = Math.random() * Math.PI * 2, r = 50 + Math.random() * 60;
      s.style.setProperty('--dx', Math.cos(a) * r + 'px');
      s.style.setProperty('--dy', Math.sin(a) * r + 'px');
      s.style.color = ['#f5b82e', '#ffd166', '#2e9d5b', '#e85d75'][i % 4];
      card.appendChild(s);
      setTimeout(() => s.remove(), 900);
    }
  }

  function sortedStudents() {
    const list = cls().students.slice();
    if (data.settings.sort === 'score') list.sort((a, b) => earned(b) - earned(a));
    return list;
  }

  // 離下一個獎勵還差幾點
  function rewardProgress(score) {
    const rs = data.rewards.filter((r) => Number(r.cost) > 0).slice().sort((a, b) => a.cost - b.cost);
    if (!rs.length) return null;
    const can = rs.filter((r) => r.cost <= score);
    const next = rs.find((r) => r.cost > score);
    if (can.length) {
      const best = can[can.length - 1];
      return { pct: 100, can: true, text: `可以兌換「${best.name}」了！` };
    }
    return { pct: Math.round(score / next.cost * 100), can: false, text: `離「${next.name}」還差 ${next.cost - score} 點` };
  }

  // 分數庫藏起來的學生，不顯示離獎勵還差多少（不然看得出總分）
  const progressOf = (s) => (Lesson.on() && s.hideBank ? null : rewardProgress(s.score));
  // 「分數庫 374 👁」：每位學生一顆眼睛
  const eyeBtn = (s) => `<button class="eye" data-eye="${s.id}" title="${s.hideBank ? '顯示分數庫' : '藏起分數庫'}" aria-label="${s.hideBank ? '顯示' : '藏起'} ${esc(s.name)} 的分數庫" aria-pressed="${!!s.hideBank}">${s.hideBank ? ICON.eyeOff : ICON.eye}</button>`;
  const bankLine = (s) => (Lesson.on() ? `<div class="bank-line">分數庫 <b>${s.hideBank ? '•••' : s.score}</b>${eyeBtn(s)}</div>` : '');
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-eye]'); if (!b) return; const s = findStudent(b.dataset.eye); if (!s) return;
    s.hideBank = !s.hideBank; save(); Sound.tick(); renderScores(); if (!$('sheet').classList.contains('hidden') && $('sheetBox').querySelector('[data-eye]')) openStudentSheet(s.id);
    const again = [...document.querySelectorAll(`[data-eye="${s.id}"]`)].find((x) => x.offsetParent); if (again) again.focus({ preventScroll: true });
  });

  // ---------- 畫面 ----------
  const esc = (t) => String(t).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const ticketMode = () => data.settings.lottery.ticketMode === 'ticket';

  function renderClassSelect() {
    const opts = data.classes.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('');
    ['classSelect', 'miniClassSelect', 'mcClassSelect', 'dClassSelect'].forEach((id) => { const sel = $(id); sel.innerHTML = opts; sel.value = data.currentClassId; });
  }

  function lottoBtn(s, cssClass) {
    const t = ticketMode();
    const n = s.tickets || 0;
    const off = t && n === 0;
    return `<button class="${cssClass}${off ? ' off' : ''}" data-act="lotto" title="${t ? `抽獎（抽獎券 ${n} 張）` : '抽獎'}">🎲${t ? `<i class="badge">${n}</i>` : ''}</button>`;
  }

  function renderList() {
    const list = $('list');
    const students = sortedStudents();
    if (!students.length) {
      list.innerHTML = `<div class="empty">這個班級還沒有學生<br><button id="btnEmptyAdd">＋ 新增學生名單</button></div>`;
      $('btnEmptyAdd').onclick = () => openSettings('roster', true);
    } else {
      list.innerHTML = students.map((s) => {
        const rp = progressOf(s);
        return `
        <div class="row" data-id="${s.id}">
          <div class="who"><button class="name" data-act="name" title="左鍵 +・右鍵 −">${esc(s.name)}</button>${bankLine(s)}</div>
          <button class="score${rp && rp.can ? ' can' : ''}" data-act="sheet" title="點一下打開學生小卡（抽獎、兌換、頭貼）"><span class="star">★</span>${earned(s)}${rp && rp.can ? '<i class="gift">🎁</i>' : ''}</button>
          <button class="pm minus" data-act="minus" title="扣分">−</button>
          <button class="pm plus" data-act="plus" title="加分">＋</button>
          ${lottoBtn(s, 'pm lotto')}
        </div>`;
      }).join('');
    }
    const total = students.reduce((sum, s) => sum + earned(s), 0);
    $('summary').textContent = Lesson.on() ? `共 ${students.length} 人` : `共 ${students.length} 人・合計 ${total} 分`;
  }

  // 展示模式：依人數和視窗大小，算出讓卡片最大的排法
  function gridLayout(n) {
    const g = $('grid');
    const W0 = g.clientWidth - 24, H0 = g.clientHeight - 24;
    let best = { c: 1, u: 10 };
    for (let c = 1; c <= Math.max(1, n); c++) {
      const r = Math.ceil(n / c);
      const cw = (W0 - (c - 1) * 16) / c, ch = (H0 - (r - 1) * 16) / r;
      const u = Math.min(cw / 10, ch / (Lesson.on() ? 14.8 : 13.2));
      if (u > best.u) best = { c, u };
    }
    best.u = Math.max(10, Math.min(best.u, 46));
    return best;
  }

  function renderGrid() {
    const c = cls();
    const students = sortedStudents();
    const total = students.reduce((sum, s) => sum + earned(s), 0), nt = Lesson.noteOf(c);
    $('dSummary').textContent = nt && Lesson.on() ? nt.text : `共 ${students.length} 人・${Lesson.on() ? '這堂課' : '合計'} ${total} 分`;
    const g = $('grid');
    if (!students.length) {
      g.style.gridTemplateColumns = '1fr';
      g.innerHTML = `<div class="empty big">這個班級還沒有學生<br><button id="btnEmptyAdd2">＋ 新增學生名單</button></div>`;
      $('btnEmptyAdd2').onclick = () => openSettings('roster', true);
      return;
    }
    const { c: cols, u } = gridLayout(students.length);
    g.style.gridTemplateColumns = `repeat(${cols}, minmax(0, ${Math.round(u * 10)}px))`;
    g.style.setProperty('--u', u + 'px');
    g.classList.toggle('compact', u < 19);
    g.innerHTML = students.map((s) => {
      const rp = progressOf(s);
      return `
      <div class="dcard" data-id="${s.id}">
        <button class="d-avatar" data-act="name" title="左鍵 +・右鍵 −">${Avatar.html(s, Math.round(u * 4.4))}</button>
        <div class="d-name">${esc(s.name)}</div>
        <button class="d-score" data-act="sheet" title="打開學生小卡"><span class="star">★</span>${earned(s)}</button>
        ${bankLine(s)}
        ${rp ? `<div class="d-prog${rp.can ? ' can' : ''}"><div class="bar"><i style="width:${rp.pct}%"></i></div><span>${esc(rp.text)}</span></div>` : '<div class="d-prog"></div>'}
        <div class="d-btns">
          <button class="pm minus" data-act="minus" title="扣分">−</button>
          <button class="pm plus" data-act="plus" title="加分">＋</button>
          ${lottoBtn(s, 'pm lotto')}
          <button class="pm slot${data.settings.zone.on ? '' : ' off'}" data-act="zone" title="${data.settings.zone.on ? '遊樂場' : '遊樂場休息中'}">🎡${s.zoneTickets ? `<i class="badge">${s.zoneTickets}</i>` : ''}</button>
          <button class="pm gift${rp && rp.can ? ' can' : ''}" data-act="redeem" title="兌換獎勵">🎁</button>
        </div>
      </div>`;
    }).join('');
  }

  function renderMini() {
    const box = $('miniChips');
    const students = sortedStudents();
    box.innerHTML = students.length
      ? students.map((s) => `<button class="chip" data-id="${s.id}" title="左鍵 +・右鍵 −">${esc(s.name)}<b>${earned(s)}</b></button>`).join('')
      : `<span style="padding:4px 6px;opacity:.8">還沒有學生</span>`;
    renderMiniCards();
    renderLesson();
    if (mini) requestAnimationFrame(fitMini);
  }

  // 卡片迷你模式：頭貼、姓名、分數、− ＋
  function renderMiniCards() {
    if (!(mini && miniStyle === 'card')) return;
    $('mcTitle').textContent = '';
    // 固定照名單順序，加減分後卡片不會換位置（避免按錯人）
    const students = cls().students;
    $('mcGrid').innerHTML = students.length
      ? students.map((s) => `<div class="mcard" data-id="${s.id}">
          <div class="mk-av">${Avatar.html(s, 40)}</div>
          <div class="mk-mid"><div class="mk-name" title="${esc(s.name)}">${esc(s.name)}</div><div class="mk-score">${earned(s)}</div>${bankLine(s)}</div>
          <div class="mk-btns"><button class="mk-b mk-minus" data-d="-1" title="減分">−</button><button class="mk-b mk-plus" data-d="1" title="加分">＋</button></div>
        </div>`).join('')
      : '<div class="mk-empty">還沒有學生</div>';
  }

  // 「這堂課」那一條和四個 🔔：沒開的組別都不出現
  function renderLesson() {
    const c = cls(), on = Lesson.on(c), n = on && Lesson.noteOf(c), tick = n && n.tick > Date.now();
    document.body.classList.toggle('lesson', on); $('lessonBar').classList.toggle('hidden', !on);
    if (on) { $('lessonSum').innerHTML = n ? esc(n.text) : `這堂課　合計 <b>${Lesson.total(c)}</b> 分`; if (tick) setTimeout(renderLesson, n.tick - Date.now() + 50); }
    ['btnMiniBell', 'btnMcBell', 'dBell'].forEach((id) => { $(id).classList.toggle('hidden', !on); });
    $('btnMiniBell').textContent = tick ? '✔' : '🔔'; $('btnMcBell').textContent = tick ? '✔ 已存' : '🔔 下課';
  }

  function renderPin() {
    $('btnPin').classList.toggle('off', !pinned);
    $('btnMiniPin').classList.toggle('off', !pinned);
    $('btnMcPin').classList.toggle('off', !pinned);
    const t = pinned ? '已置頂（點一下取消）' : '沒有置頂（點一下置頂）';
    $('btnPin').title = t; $('btnMiniPin').title = t; $('btnMcPin').title = t;
  }

  function renderSoundBtn() {
    const on = data.settings.sound.on;
    $('btnSound').innerHTML = (on ? ICON.soundOn : ICON.soundOff) + `<span>${on ? '音效開' : '靜音'}</span>`;
    $('dSound').innerHTML = on ? ICON.soundOn : ICON.soundOff;
    $('dSound').classList.toggle('off', !on);
    $('btnDisplay').innerHTML = ICON.screen + '<span>展示模式</span>';
  }

  function renderScores() {
    if (display) renderGrid(); else renderList();
    renderMini();
  }

  function renderAll() {
    renderClassSelect();
    renderList();
    if (display) renderGrid();
    renderMini();
    renderPin();
    renderSoundBtn();
    renderZoneBtns();
    updateUndoBtn();
    if (!$('settings').classList.contains('hidden')) renderSettings();
  }

  // ---------- 展示模式（最大化） ----------
  function setDisplay(on) {
    display = !!on;
    document.body.classList.toggle('is-display', display);
    if (display) requestAnimationFrame(renderGrid);
    else renderList();
    if (display && data.settings.monopoly.autoOpen && !Monopoly.isOpen()) setTimeout(() => Monopoly.open(), 250);
  }
  let gridTimer = null;
  window.addEventListener('resize', () => {
    if (!display) return;
    clearTimeout(gridTimer);
    gridTimer = setTimeout(renderGrid, 80);
  });

  // ---------- 迷你模式 ----------
  // 視窗大小跟著內容：畫面量好寬高，主程式只負責改視窗和對齊
  let lim = { maxW: 1280, maxH: 720, barCap: 0, cardUserW: 0 }, sent = '';
  const zoomNow = () => (Number(data.settings.zoom) || 100) / 100;
  function measureBar(z) {
    const m = $('mini'), ch = $('miniChips'); let cap = lim.maxW * 0.6; if (lim.barCap) cap = Math.min(cap, lim.barCap);
    ch.style.width = ''; m.style.maxWidth = Math.max(300, cap / z) + 'px';
    const kids = [...ch.children]; if (kids.length > 1 && kids[kids.length - 1].offsetTop > kids[0].offsetTop) ch.style.width = Math.ceil(Math.max(...kids.map((k) => k.offsetLeft + k.offsetWidth)) - kids[0].offsetLeft) + 'px';
    const r = m.getBoundingClientRect(); return { w: Math.ceil(r.width * z), h: Math.ceil(r.height * z) };
  }
  function measureCard(z) {
    const box = $('miniCard'), g = $('mcGrid'), head = document.querySelector('.mc-head'), n = Math.max(1, cls().students.length), col = Lesson.on() ? 262 : 205, capH = lim.maxH * 0.9 / z, user = lim.cardUserW / z;
    box.classList.add('measure'); g.style.setProperty('--cols', 1); const hw = Math.ceil(head.getBoundingClientRect().width); let cols = 1, w = 0, h = 0;
    const most = Math.min(n, Math.max(1, Math.floor((lim.maxW / z - 12 + 6) / (col + 6)))), first = user ? Math.max(1, Math.min(most, Math.floor((user - 6) / (col + 6)))) : 1;
    for (cols = first; ; cols++) { w = Math.max(hw, cols * col + (cols - 1) * 6 + 12, user); box.style.width = w + 'px'; g.style.setProperty('--cols', cols); h = box.getBoundingClientRect().height; if (h <= capH || cols >= Math.min(most, Math.max(first, 3))) break; }
    box.style.width = ''; box.classList.remove('measure'); g.classList.toggle('scroll', h > capH);
    return { w: Math.ceil(w * z), h: Math.ceil(Math.min(h, capH) * z) };
  }
  const measure = () => (miniStyle === 'card' ? measureCard(zoomNow()) : measureBar(zoomNow()));
  function fitMini() { if (!mini) return; const k = measure(), key = miniStyle + k.w + '×' + k.h; if (key === sent) return; sent = key; window.api.fit(k); }

  async function setMini(on, style) {
    mini = on;
    if (style) miniStyle = style;
    document.body.classList.toggle('is-mini', on);
    document.body.classList.toggle('mini-card', on && miniStyle === 'card');
    if (on) {
      lim = (await window.api.limits()) || lim;
      renderMini();
      await new Promise((r) => requestAnimationFrame(r));
      const k = measure(); sent = miniStyle + k.w + '×' + k.h;
      await window.api.setMini(true, k, miniStyle);
    } else {
      sent = ''; await window.api.setMini(false);
    }
  }
  // 換螢幕、自己拉了邊框：主程式會通知新的上限
  window.api.onLimits((v) => { lim = v; sent = ''; fitMini(); });
  { const ro = new ResizeObserver(() => fitMini()); ro.observe($('miniChips')); ro.observe(document.querySelector('.mc-head')); }

  // ---------- 提示、小卡 ----------
  let toastTimer = null;
  function toast(text, withUndo) {
    $('toastText').textContent = text;
    $('toastUndo').classList.toggle('hidden', !withUndo);
    $('toast').classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.add('hidden'), 2400);
  }

  let bannerTimer = null;
  function banner(html) {
    const b = $('banner');
    b.innerHTML = html;
    b.classList.remove('hidden');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => b.classList.add('hidden'), 2600);
  }

  function confirmBox(text, okLabel = '確定') {
    return new Promise((resolve) => {
      $('modalText').textContent = text;
      $('modalOk').textContent = okLabel;
      $('modal').classList.remove('hidden');
      const done = (v) => { $('modal').classList.add('hidden'); $('modalOk').onclick = $('modalCancel').onclick = null; resolve(v); };
      $('modalOk').onclick = () => done(true);
      $('modalCancel').onclick = () => done(false);
    });
  }

  function openSheet(html, onMount) {
    $('sheetBox').innerHTML = html;
    $('sheet').classList.remove('hidden');
    if (onMount) onMount($('sheetBox'));
  }
  function closeSheet() {
    $('sheet').classList.add('hidden');
    $('sheetBox').innerHTML = '';
  }
  $('sheet').addEventListener('mousedown', (e) => { if (e.target === $('sheet')) closeSheet(); });

  const typeLabel = { manual: '', lottery: '抽獎', redeem: '兌換', ticket: '', reset: '' };
  function fmtTime(iso) {
    const d = new Date(iso);
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }
  function logLine(h) {
    let what;
    if (h.type === 'deposit') what = `🔔 ${h.auto ? '自動存入' : '下課存入'} ${h.delta} 分`;
    else if (h.type === 'lottery') what = `抽獎「${esc(h.item)}」${h.delta >= 0 ? '+' : ''}${h.delta}${bankText(h.bank)}${h.pity ? '（保底）' : ''}`;
    else if (h.type === 'redeem') what = `兌換「${esc(h.item)}」${h.delta}`;
    else if (h.type === 'slot') what = h.keep ? '拉霸：選擇不拉' : `拉霸${esc(h.item)}（🎟${h.tickets || h.cost}）：${h.win ? `中了 +${h.prize}` : '沒中'}`;
    else if (h.type === 'scratch') what = `刮刮樂：${h.win ? `${esc(h.item)} 中了 +${h.prize}` : '沒中'}`;
    else if (h.type === 'zone-ticket') what = `換入場券 ${h.delta}`;
    else if (h.type === 'arcade') what = h.saved ? `🐷 ${esc(h.item)}` : `${esc(h.item)}（🎟${h.tickets}）：${h.capsule ? `🎁 ${esc(h.capsule)}` : h.prize > 0 ? `+${h.prize}` : '沒得分'}`;
    else if (h.type === 'mp') what = `🏙️ ${esc(h.item)}`;
    else if (h.type === 'ticket') what = esc(h.item || '獲得抽獎券');
    else if (h.studentId === null) what = esc(h.name);
    else what = `${h.delta > 0 ? '+' : ''}${h.delta}${bankText(h.bank)}`;
    if (h.from) what = `<small>${esc(h.from)}</small> ` + what;
    return `<div class="log"><span class="t">${fmtTime(h.t)}</span><span class="n">${h.studentId ? esc(h.name) : ''}</span><span class="w ${h.delta > 0 ? 'up' : h.delta < 0 ? 'down' : ''}">${what}</span></div>`;
  }

  // 學生小卡：抽獎、兌換、抽獎券、頭貼、最近紀錄
  function openStudentSheet(sid) {
    const s = findStudent(sid);
    if (!s) return;
    const rp = progressOf(s), lon = Lesson.on();
    // 共用分數庫的學生，把另一組的紀錄也列進來，才看得懂分數為什麼變了
    const mates = s.bankId ? Bank.members(data, s.bankId) : [], from = new Map(mates.map((m) => [m.s.id, m.c.name]));
    const recent = data.history.filter((h) => h.studentId === s.id || from.has(h.studentId)).slice(-6).reverse().map((h) => (from.size ? { ...h, from: from.get(h.studentId) } : h));
    const t = ticketMode();
    openSheet(`
      <div class="ss-head">
        <button class="ss-avatar" id="ssAvatar" title="換頭貼">${Avatar.html(s, 72)}<i>換頭貼</i></button>
        <div><div class="ss-name">${esc(s.name)}</div>
          <div class="ss-score"><span class="star">★</span>${earned(s)}${lon ? '<small>這堂課</small>' : ''}${t ? `<span class="ss-ticket">🎟 ${s.tickets || 0} 張</span>` : ''}</div>
          ${bankLine(s)}${from.size ? `<div class="ss-prog">和「${[...from.entries()].filter(([id]) => id !== s.id).map(([, n]) => esc(n)).join('、')}」共用分數庫</div>` : ''}
          ${rp ? `<div class="ss-prog${rp.can ? ' can' : ''}">${esc(rp.text)}</div>` : ''}
        </div>
      </div>
      <div class="ss-actions">
        <button id="ssLotto" class="primary">🎲 抽獎</button>
        <button id="ssZone"${data.settings.zone.on ? '' : ' class="off"'}>🎡 遊樂場${s.zoneTickets ? `（🎟 ${s.zoneTickets}）` : ''}</button>
        <button id="ssRedeem">🎁 兌換獎勵</button>
        ${t ? '<button id="ssTicket">🎟 送 1 張抽獎券</button>' : ''}
      </div>
      <div class="picker-label">最近紀錄</div>
      <div class="log-list">${recent.length ? recent.map(logLine).join('') : '<div class="muted">還沒有紀錄</div>'}</div>
      <div class="btn-row end" style="margin-top:10px"><button id="ssClose">關閉</button></div>`, (root) => {
      root.querySelector('#ssAvatar').onclick = () => Avatar.openPicker(s, () => { renderAll(); openStudentSheet(sid); });
      root.querySelector('#ssLotto').onclick = () => { closeSheet(); openLotto(sid); };
      root.querySelector('#ssRedeem').onclick = () => openRedeem(sid);
      root.querySelector('#ssZone').onclick = () => { closeSheet(); Zone.open(s); };
      const tk = root.querySelector('#ssTicket');
      if (tk) tk.onclick = () => {
        snapshot(`${s.name} 抽獎券`);
        s.tickets = (s.tickets || 0) + 1;
        data.history.push({ t: new Date().toISOString(), type: 'ticket', classId: cls().id, studentId: s.id, name: s.name, delta: 0, score: s.score, item: '老師送抽獎券 1 張' });
        save(); Sound.ticket(); renderScores(); openStudentSheet(sid);
        toast(`${s.name} 拿到 1 張抽獎券 🎟`, true);
      };
      root.querySelector('#ssClose').onclick = closeSheet;
    });
  }

  function openLotto(sid) {
    const s = findStudent(sid);
    if (!s) return;
    if (ticketMode() && !(s.tickets > 0)) {
      toast(`${s.name} 還沒有抽獎券（每 ${data.settings.lottery.ticketEvery} 分送 1 張）`, false);
      return;
    }
    Lottery.open(s);
  }

  // 兌換獎勵
  function openRedeem(sid) {
    const s = findStudent(sid);
    if (!s) return;
    const rs = data.rewards.slice().sort((a, b) => a.cost - b.cost);
    openSheet(`
      <div class="ss-head small">${Avatar.html(s, 44)}<div><div class="ss-name">${esc(s.name)} 的兌換</div><div class="ss-score">${Lesson.on() ? '分數庫' : '<span class="star">★</span>'} ${s.score} 點</div>${Lesson.on() && s.today ? `<div class="ss-prog">這堂課的 ${s.today} 分要先按下課才能用</div>` : ''}</div></div>
      <div class="redeem-list">${rs.length ? rs.map((r) => {
        const ok = s.score >= r.cost;
        return `<div class="redeem-row${ok ? '' : ' no'}"><span class="ic">${esc(r.icon || '🎁')}</span><span class="nm">${esc(r.name)}</span><span class="ct">${r.cost} 點</span>
          <button data-rid="${r.id}" class="${ok ? 'primary' : ''}">${ok ? '兌換' : `還差 ${r.cost - s.score}`}</button></div>`;
      }).join('') : '<p class="muted">還沒有設定獎勵，請到 ⚙ 設定 → 獎勵 新增。</p>'}</div>
      <div class="btn-row end" style="margin-top:10px"><button id="rdClose">關閉</button></div>`, (root) => {
      root.querySelectorAll('[data-rid]').forEach((b) => b.onclick = () => {
        const r = data.rewards.find((x) => x.id === b.dataset.rid);
        if (!r || s.score < r.cost) { Sound.minus(); return; }
        snapshot(`${s.name} 兌換 ${r.name}`);
        s.score -= r.cost;
        data.history.push({ t: new Date().toISOString(), type: 'redeem', classId: cls().id, studentId: s.id, name: s.name, delta: -r.cost, score: s.score, item: r.name });
        save();
        closeSheet();
        renderScores();
        Sound.fanfare();
        Lottery.confetti(200);
        banner(`<div class="b-ic">${esc(r.icon || '🎁')}</div><div><b>${esc(s.name)}</b> 兌換了「${esc(r.name)}」！</div>`);
        toast(`${s.name} 兌換「${r.name}」−${r.cost}`, true);
      });
      root.querySelector('#rdClose').onclick = closeSheet;
    });
  }

  // ---------- 設定 ----------
  let curTab = 'roster';
  function openSettings(tab, focusPaste) {
    if (Lottery.isOpen()) Lottery.close();
    if (Slot.isOpen()) Slot.close();
    if (Scratch.isOpen()) Scratch.close();
    if (Monopoly.isOpen()) Monopoly.close();
    if (Arcade.isOpen()) Arcade.close();
    Zone.close(true);
    Lesson.close(true);
    closeSheet();
    $('settings').classList.remove('hidden');
    showTab(tab || curTab);
    if (focusPaste) setTimeout(() => $('inPaste').focus(), 50);
  }
  function closeSettings() {
    $('settings').classList.add('hidden');
    renderAll();
  }
  function showTab(tab) {
    curTab = tab;
    document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('sel', b.dataset.tab === tab));
    document.querySelectorAll('[data-pane]').forEach((p) => p.classList.toggle('hidden', p.dataset.pane !== tab));
    renderSettings();
    document.querySelector('.settings-body').scrollTop = 0;
  }
  $('tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); });

  function renderSettings() {
    const c = cls();
    const st = data.settings;
    // 名單
    $('inClassName').value = c.name;
    $('studentEditList').innerHTML = c.students.length
      ? c.students.map((s, i) => `
        <div class="edit-row" data-sid="${s.id}">
          <span class="num">${i + 1}</span>
          <button class="av-btn" data-edit="avatar" title="換頭貼">${Avatar.html(s, 32)}</button>
          <input type="text" value="${esc(s.name)}" maxlength="20" data-edit="name">
          <span class="sc">${s.bankId ? '🔗 ' : ''}★ ${Lesson.on() && s.hideBank ? '•••' : s.score}</span>
          <button data-edit="del" class="del" title="刪除這位學生">刪除</button>
        </div>`).join('')
      : `<div class="edit-empty">還沒有學生，可以在下面貼上名單。</div>`;
    renderLinks();
    // 加減分
    $('lessonTitle').textContent = `「${c.name}」的這堂課分數`; $('inLesson').checked = Lesson.on(c); $('rowEyes').classList.toggle('dim', !Lesson.on(c));
    $('inStep').value = String(st.step);
    $('inSort').value = st.sort;
    $('inNoNeg').checked = !!st.noNegative;
    // 抽獎機
    renderLotterySettings();
    // 獎勵
    renderRewardSettings();
    // 拉霸
    renderSlotSettings();
    // 音效
    $('inSoundOn').checked = !!st.sound.on;
    $('inVolume').value = st.sound.volume;
    $('outVolume').textContent = st.sound.volume + '%';
    $('plusSoundName').textContent = st.sound.plus ? '目前用：自己的音檔' : '目前用：內建音效（清脆的兩聲）';
    $('minusSoundName').textContent = st.sound.minus ? '目前用：自己的音檔' : '目前用：內建音效（輕柔的一聲，不刺耳）';
    // 外觀
    $('inOpacity').value = st.opacity;
    $('outOpacity').textContent = st.opacity + '%';
    $('inZoom').value = st.zoom;
    $('outZoom').textContent = st.zoom + '%';
    // 紀錄
    if (curTab === 'stats') renderStats();
  }

  // ---------- 同一個學生在不同組 ----------
  function renderLinks() {
    const cand = Bank.sameNames(data), shared = new Map(); data.classes.forEach((k) => k.students.forEach((s) => { if (s.bankId) { if (!shared.has(s.bankId)) shared.set(s.bankId, []); shared.get(s.bankId).push({ c: k, s }); } }));
    $('linkCard').classList.toggle('hidden', !cand.length && !shared.size);
    $('linkList').innerHTML = cand.map((x, i) => `<label class="check"><input type="checkbox" data-link="${i}" checked> <b>${esc(x.name)}</b>　${x.list.map((y) => esc(y.c.name)).join('、')}</label>`).join('') + (cand.length ? '<div class="btn-row"><button id="btnLink" class="primary">勾選的學生共用一個分數庫</button></div>' : '')
      + [...shared.entries()].map(([bid, l]) => `<div class="link-row"><span>🔗 <b>${esc(l[0].s.name)}</b>　${l.map((y) => esc(y.c.name)).join('、')}</span><button data-unlink="${esc(bid)}">取消共用</button></div>`).join('');
    const b = $('btnLink'); if (b) b.onclick = async () => {
      const pick = cand.filter((_, i) => { const el = $('linkList').querySelector(`[data-link="${i}"]`); return el && el.checked; }); if (!pick.length) { toast('請先勾選學生', false); return; }
      const line = (x) => { const a = Bank.accounts(x.list.map((y) => y.s)); return `${x.name}：${a.map((s) => s.score).join('＋')}＝${a.reduce((n, s) => n + s.score, 0)}`; };
      if (!(await confirmBox(`兩邊的分數庫會加在一起：\n${pick.map(line).join('\n')}\n（入場券、存錢機、娃娃也會合在一起，可以復原）`, '合併'))) return;
      snapshot('合併分數庫'); pick.forEach((x) => Bank.merge(data, x.list.map((y) => y.s), 'b' + uid())); save(); Sound.store(4); renderSettings(); renderScores(); toast(`已合併 ${pick.length} 位學生`, true);
    };
    $('linkList').querySelectorAll('[data-unlink]').forEach((x) => { x.onclick = () => {
      const l = shared.get(x.dataset.unlink), nm = l[0].s.name;
      openSheet(`<h3 style="margin:0 0 6px">${esc(nm)}：點數留在哪一組？</h3><p class="muted">另一組會從 0 開始。入場券和娃娃也一起留。</p><div class="ss-actions">${l.map((y) => `<button data-keep="${y.s.id}">${esc(y.c.name)}</button>`).join('')}</div><div class="btn-row end" style="margin-top:10px"><button id="ulClose">先不要</button></div>`, (root) => {
        root.querySelector('#ulClose').onclick = closeSheet;
        root.querySelectorAll('[data-keep]').forEach((k) => { k.onclick = () => { snapshot('取消共用分數庫'); Bank.unlink(data, x.dataset.unlink, k.dataset.keep); save(); closeSheet(); renderSettings(); renderScores(); toast(`${nm} 改成各組分開`, true); }; });
      });
    }; });
  }

  let editMachine = 'gacha';
  function renderLotterySettings() {
    const l = data.settings.lottery;
    document.querySelectorAll('input[name=ticketMode]').forEach((r) => { r.checked = r.value === l.ticketMode; });
    $('inTicketEvery').value = l.ticketEvery;
    $('rowTicketEvery').classList.toggle('dim', l.ticketMode !== 'ticket');
    $('ticketHint').classList.toggle('dim', l.ticketMode !== 'ticket');
    $('inBaseOne').checked = !!l.baseOne;
    document.querySelectorAll('input[name=replace]').forEach((r) => { r.checked = (r.value === 'yes') === !!l.replace; });
    $('inPityOn').checked = !!l.pityOn;
    $('inPityN').value = l.pityN;
    const opts = Lottery.MACHINES.map((m) => `<option value="${m.id}">${m.name}</option>`).join('');
    $('inSkin').innerHTML = opts; $('inSkin').value = l.skin;
    $('inMachine').innerHTML = opts; $('inMachine').value = editMachine;
    Lottery.renderEditor($('poolEditor'), editMachine);
  }

  function renderSlotSettings() {
    const sl = data.settings.slot;
    const z = data.settings.zone;
    const pr = Number(z.price) || 10;
    $('inZoneOn').checked = !!z.on;
    $('inNearMiss').checked = sl.nearMiss !== false;
    $('inMpPer').value = data.settings.monopoly.perRoll;
    const ar = data.settings.arcade;
    CLAW_IN.forEach(([id, path]) => { $(id).value = path.reduce((o, k) => o[k], ar.claw); });
    $('inClawTol').value = String(ar.claw.tol); $('inClawShake').checked = !!ar.claw.shake; $('inClawCaps').value = ar.claw.capsule.join('\n');
    $('inPlinko').value = Arcade.plinkoPrizes().join(', ');
    $('inKartAssist').checked = ar.kartAssist !== false;
    $('inMolePer').value = ar.molePer; $('inStackPer').value = ar.stackPer ?? 2; $('inSaveDays').value = ar.saveDays;
    { const c = ar.claw, best = Arcade.clawBest(c), f1 = (v) => v.toFixed(1), bad = best > pr;
      $('clawEv').innerHTML = `一局 1 張（${pr} 點），10 次對準 8 次的話，平均拿回：迷你 ${f1(Arcade.clawReturn(c, 'S', 0.8))}、中 ${f1(Arcade.clawReturn(c, 'M', 0.8))}、金色大 ${f1(Arcade.clawReturn(c, 'L', 0.8))} 點。<br>最厲害的玩法平均 ${f1(best)} 點 ${bad ? '<b style="color:#d32f2f">⚠️ 超過成本，學生可以一直賺點數</b>' : '✅ 不會穩賺'}`; }
    $('plinkoEv').textContent = `丟一顆平均 ${(Arcade.plinkoEV() - pr).toFixed(1).replace('.0', '')} 點（已扣入場券 ${pr} 點）。中間的格子最常掉進去。`;
    $('inMpStart').value = data.settings.monopoly.startCoins;
    $('inMpSalary').value = data.settings.monopoly.salary;
    $('inMpAuto').checked = !!data.settings.monopoly.autoOpen;
    $('inZonePrice').value = pr;
    $('outPrice').textContent = pr;
    const sc = z.scratch;
    const lose = Math.max(0, 100 - sc.reduce((a, r) => a + r.chance, 0));
    const scEv = sc.reduce((a, r) => a + r.chance / 100 * r.prize, 0) - pr;
    $('scratchList').innerHTML = sc.map((r, i) => `
      <div class="sc-row" data-si="${i}">
        <select data-sc="sym">${Slot.SYMS.map((x) => `<option value="${x}"${x === r.sym ? ' selected' : ''}>${x}${x}${x} ${Slot.SYM_NAME[x]}</option>`).join('')}</select>
        中了拿 <input data-sc="prize" type="number" min="1" max="999" step="1" value="${r.prize}"> 點・機率
        <input data-sc="chance" type="number" min="0" max="100" step="1" value="${r.chance}">%
        <button data-sc="del" class="del" title="刪除">✕</button>
      </div>`).join('');
    $('scratchSum').innerHTML = `沒中的機率 ${lose}%・平均每刮一張 <b class="${scEv > 0.05 ? 'up' : scEv < -0.05 ? 'down' : ''}">${scEv >= 0 ? '+' : ''}${scEv.toFixed(1)} 點</b>（已扣掉入場券 ${pr} 點）`;
    $('slotBetList').innerHTML = sl.bets.map((b) => {
      const ev = b.chance / 100 * b.prize - b.cost * pr;
      const evTxt = Math.abs(ev) < 0.05 ? '不賺不賠' : (ev > 0 ? `平均每拉一次 +${ev.toFixed(1)} 點` : `平均每拉一次 ${ev.toFixed(1)} 點`);
      return `
      <div class="bet-row" data-bid="${b.id}">
        <div class="br1">
          <select data-sb="sym">${Slot.SYMS.map((x) => `<option value="${x}"${x === b.sym ? ' selected' : ''}>${x} ${Slot.SYM_NAME[x]}</option>`).join('')}</select>
          <input data-sb="name" type="text" maxlength="6" value="${esc(b.name)}" title="名稱">
          <button data-sb="del" class="del" title="刪除">✕</button>
        </div>
        <div class="br2">
          用 <input data-sb="cost" type="number" min="1" max="9" step="1" value="${b.cost}"> 張入場券・機率
          <input data-sb="chance" type="number" min="1" max="100" step="5" value="${b.chance}">%・中了拿
          <input data-sb="prize" type="number" min="1" max="999" step="1" value="${b.prize}"> 點
        </div>
        <div class="ev ${ev > 0.05 ? 'up' : ev < -0.05 ? 'down' : ''}">${evTxt}</div>
      </div>`;
    }).join('') || '<div class="edit-empty">還沒有押注選項。</div>';
  }

  function renderRewardSettings() {
    $('rewardList').innerHTML = data.rewards.map((r) => `
      <div class="reward-row" data-rid="${r.id}">
        <input data-rw="icon" type="text" value="${esc(r.icon || '')}" maxlength="4" class="icon-in" title="可以貼上表情符號">
        <input data-rw="name" type="text" value="${esc(r.name)}" maxlength="16">
        <input data-rw="cost" type="number" min="1" max="9999" step="1" value="${r.cost}">
        <button data-rw="del" class="del" title="刪除">✕</button>
      </div>`).join('') || '<div class="edit-empty">還沒有獎勵。</div>';
  }

  function renderStats() {
    const range = $('inRange').value;
    const now = Date.now();
    let from = 0;
    if (range === 'today') { const d = new Date(); d.setHours(0, 0, 0, 0); from = d.getTime(); }
    if (range === 'week') from = now - 7 * 864e5;
    if (range === 'month') from = now - 30 * 864e5;
    const c = cls();
    const hs = data.history.filter((h) => h.classId === c.id && new Date(h.t).getTime() >= from);
    const rows = c.students.map((s) => {
      const mine = hs.filter((h) => h.studentId === s.id);
      const plus = mine.filter((h) => h.type === 'manual' && h.delta > 0).reduce((a, h) => a + h.delta, 0);
      const minus = mine.filter((h) => h.type === 'manual' && h.delta < 0).reduce((a, h) => a - h.delta, 0);
      const draws = mine.filter((h) => h.type === 'lottery');
      const hits = draws.filter((h) => h.hit).length;
      const redeem = mine.filter((h) => h.type === 'redeem').length;
      const games = mine.filter((h) => (h.type === 'slot' && !h.keep) || h.type === 'scratch' || (h.type === 'arcade' && !h.saved));
      const keeps = mine.filter((h) => h.type === 'slot' && h.keep).length;
      const bought = mine.filter((h) => h.type === 'zone-ticket').reduce((a, h) => a - h.delta, 0);
      const won = games.reduce((a, h) => a + (h.type === 'scratch' || h.type === 'arcade' || h.tickets ? (h.prize || 0) : h.delta), 0);
      const net = won - bought;
      const slots = games;
      return `<tr><td>${esc(s.name)}</td><td class="up">+${plus}</td><td class="down">−${minus}</td><td>${draws.length}</td><td>${hits}</td><td>${hits ? (draws.length / hits).toFixed(1).replace('.0', '') : '−'}</td><td>${redeem}</td><td>${slots.length}${keeps ? `／不拉 ${keeps}` : ''}</td><td class="${net > 0 ? 'up' : net < 0 ? 'down' : ''}">${slots.length || bought ? (net > 0 ? '+' : '') + net : '−'}</td></tr>`;
    }).join('');
    $('statsTable').innerHTML = `<thead><tr><th>學生</th><th>加分</th><th>扣分</th><th>抽獎</th><th>有加碼</th><th>平均幾次一加碼</th><th>兌換</th><th>遊樂場次數</th><th>遊樂場淨得</th></tr></thead><tbody>${rows || '<tr><td colspan="9">還沒有學生</td></tr>'}</tbody>`;
    const recent = hs.slice(-40).reverse();
    $('logList').innerHTML = recent.length ? recent.map(logLine).join('') : '<div class="muted">這段期間還沒有紀錄</div>';
    renderResearch();
  }
  $('inRange').onchange = renderStats;

  // ---------- 研究紀錄 ----------
  function renderResearch() {
    const c = cls();
    const rows = Research.rows().filter((r) => r.cls === c.name || c.students.some((s) => s.id === r.sid));
    $('researchCount').textContent = `目前一共 ${Research.count()} 筆（這個班 ${rows.length} 筆）`;
    const sum = Research.summary(rows);
    $('researchTable').innerHTML = `<thead><tr><th>學生</th><th>進場</th><th>進場沒玩</th><th>換券</th><th>選遊戲</th><th>選機率遊戲</th><th>贏了留下</th><th>輸了換掉</th><th>拉霸平均押幾張</th><th>不拉</th><th>猜大小平均第幾關收手</th><th>猜大小爆掉</th><th>賽跑押中機率／選位置</th><th>夾娃娃失敗後再夾</th><th>存錢 存／到期／提早</th><th>選項平均期望值</th></tr></thead>
      <tbody>${sum.length ? sum.map((x) => `<tr><td>${esc(x.name)}</td><td>${x.visits}</td><td>${x.noPlay}</td><td>${x.buys}</td><td>${x.picks}</td><td>${x.luck}</td><td>${x.winStay}</td><td>${x.loseShift}</td><td>${x.slotBet}</td><td>${x.keep}</td><td>${x.hiloCash}</td><td>${x.hiloBust}</td><td>${x.raceP}</td><td>${x.clawAgain}</td><td>${x.save}</td><td>${x.ev}</td></tr>`).join('') : '<tr><td colspan="16">還沒有資料，學生玩過遊樂場就會出現</td></tr>'}</tbody>`;
  }
  $('btnResearchCsv').onclick = async () => {
    if (!Research.count()) { toast('還沒有研究紀錄', false); return; }
    const d = new Date(), p = (n) => String(n).padStart(2, '0');
    const name = `遊樂場研究紀錄_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;
    try {
      const full = await window.api.exportCsv(name, Research.csv());
      toast('已匯出到資料夾的「研究紀錄」：' + full.split(/[\\/]/).pop(), false);
    } catch (e) { toast('匯出失敗，請再試一次', false); }
  };
  $('btnResearchClear').onclick = async () => {
    if (!(await confirmBox('確定要清空研究紀錄嗎？\n建議先匯出 CSV 備份。清空後不能復原。', '清空'))) return;
    Research.clear(); save(); renderResearch(); toast('研究紀錄已清空', false);
  };

  // 名單
  $('inClassName').addEventListener('change', (e) => {
    const name = e.target.value.trim();
    if (!name) { e.target.value = cls().name; return; }
    snapshot('班級改名');
    cls().name = name;
    save(); renderClassSelect();
  });
  $('btnAddClass').onclick = () => {
    snapshot('新增班級');
    const id = uid();
    data.classes.push({ id, name: `班級 ${data.classes.length + 1}`, students: [], lesson: { on: false, last: 0 } });
    data.currentClassId = id;
    save(); renderAll();
    $('inClassName').focus(); $('inClassName').select();
  };
  $('btnDelClass').onclick = async () => {
    const c = cls();
    if (data.classes.length === 1) { toast('至少要保留一個班級', false); return; }
    if (!(await confirmBox(`確定要刪除「${c.name}」和裡面 ${c.students.length} 位學生的分數嗎？\n${c.students.some((s) => s.today) ? '這堂課還沒存的分數也會一起刪掉。\n' : ''}${c.students.some((s) => s.bankId) ? '和別組共用的分數庫會留在另一組。\n' : ''}（刪錯了可以按復原）`, '刪除'))) return;
    snapshot('刪除班級');
    data.classes = data.classes.filter((x) => x.id !== c.id);
    data.currentClassId = data.classes[0].id;
    Bank.bind(data); save(); renderAll();
  };
  $('studentEditList').addEventListener('change', (e) => {
    if (e.target.dataset.edit !== 'name') return;
    const s = findStudent(e.target.closest('.edit-row').dataset.sid);
    const name = e.target.value.trim();
    if (!s) return;
    if (!name) { e.target.value = s.name; return; }
    snapshot('學生改名');
    s.name = name;
    save();
  });
  $('studentEditList').addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-edit]');
    if (!btn) return;
    const sid = btn.closest('.edit-row').dataset.sid;
    const s = findStudent(sid);
    if (!s) return;
    if (btn.dataset.edit === 'avatar') { Avatar.openPicker(s, renderSettings); return; }
    if (btn.dataset.edit !== 'del') return;
    if (!(await confirmBox(`確定要刪除「${s.name}」嗎？${s.bankId ? '\n分數庫會留在另一組。' : s.today ? `\n這堂課還有 ${s.today} 分沒存，也會一起刪掉。` : ''}`, '刪除'))) return;
    snapshot('刪除學生');
    cls().students = cls().students.filter((x) => x.id !== sid);
    Bank.bind(data); save(); renderSettings();
  });
  $('btnPaste').onclick = () => {
    const names = $('inPaste').value.split(/[\r\n\t,，、]+/).map((n) => n.trim()).filter(Boolean);
    if (!names.length) { toast('請先貼上學生名字', false); $('inPaste').focus(); return; }
    const c = cls();
    const existing = new Set(c.students.map((s) => s.name));
    const fresh = [...new Set(names)].filter((n) => !existing.has(n));
    if (!fresh.length) { toast('這些學生都已經在名單裡了', false); return; }
    snapshot('加入名單');
    fresh.forEach((name) => c.students.push({ id: uid(), name: name.slice(0, 20), score: 0, today: 0, hideBank: false, tickets: 0, ticketProgress: 0, pityMiss: 0, avatar: null }));
    $('inPaste').value = '';
    save(); renderSettings();
    toast(`已加入 ${fresh.length} 位學生`, false);
  };

  // 加減分
  $('inStep').onchange = (e) => { data.settings.step = Number(e.target.value); save(); };
  $('inSort').onchange = (e) => { data.settings.sort = e.target.value; save(); };
  $('inNoNeg').onchange = (e) => { data.settings.noNegative = e.target.checked; save(); };
  $('inLesson').onchange = async (e) => { const v = e.target.checked, ok = await Lesson.setOn(cls(), v); renderSettings(); renderScores(); if (ok) { Sound.tick(); toast(v ? `「${cls().name}」開始用這堂課分數` : `「${cls().name}」關掉這堂課分數`, true); } };
  const eyes = (h) => { cls().students.forEach((s) => { s.hideBank = h; }); save(); Sound.tick(); renderSettings(); renderScores(); toast(h ? '這組的分數庫都藏起來了' : '這組的分數庫都顯示了', false); };
  $('btnHideAll').onclick = () => eyes(true); $('btnShowAll').onclick = () => eyes(false);
  $('btnResetScores').onclick = async () => {
    const c = cls(), mates = [...new Set(c.students.filter((s) => s.bankId).flatMap((s) => Bank.members(data, s.bankId).filter((m) => m.c !== c).map((m) => m.c.name)))];
    if (!(await confirmBox(`確定要把「${c.name}」全部學生的分數歸零嗎？\n${Lesson.on(c) ? '這堂課和分數庫都會歸零。\n' : ''}${mates.length ? `有學生和「${mates.join('、')}」共用分數庫，那一組也會歸零。\n` : ''}（抽獎券也會一起歸零；歸零錯了可以按復原）`, '歸零'))) return;
    snapshot('分數歸零');
    c.lesson.last = 0;
    c.students.forEach((s) => { s.score = 0; s.today = 0; s.tickets = 0; s.ticketProgress = 0; s.pityMiss = 0; });
    data.history.push({ t: new Date().toISOString(), type: 'reset', classId: c.id, studentId: null, name: '（全班歸零）', delta: 0, score: 0 });
    save(); renderSettings();
    toast('分數已歸零', true);
  };

  // 抽獎機設定
  const L = () => data.settings.lottery;
  document.querySelectorAll('input[name=ticketMode]').forEach((r) => r.onchange = () => { L().ticketMode = r.value; save(); renderLotterySettings(); });
  $('inTicketEvery').onchange = (e) => { L().ticketEvery = Math.max(1, Math.min(100, Math.round(Number(e.target.value) || 5))); save(); renderLotterySettings(); };
  $('inBaseOne').onchange = (e) => { L().baseOne = e.target.checked; save(); };
  document.querySelectorAll('input[name=replace]').forEach((r) => r.onchange = () => { L().replace = r.value === 'yes'; save(); renderLotterySettings(); });
  $('inPityOn').onchange = (e) => { L().pityOn = e.target.checked; save(); };
  $('inPityN').onchange = (e) => { L().pityN = Math.max(1, Math.min(20, Math.round(Number(e.target.value) || 4))); save(); renderLotterySettings(); };
  $('inSkin').onchange = (e) => { L().skin = e.target.value; save(); };
  $('inMachine').onchange = (e) => { editMachine = e.target.value; renderLotterySettings(); };

  // 拉霸設定
  $('inZoneOn').onchange = (e) => { data.settings.zone.on = e.target.checked; save(); renderZoneBtns(); };
  $('inZonePrice').onchange = (e) => { snapshot('入場券價格'); data.settings.zone.price = Math.max(1, Math.min(999, Math.round(Number(e.target.value) || 10))); save(); renderSlotSettings(); };
  $('btnScAdd').onclick = () => {
    const sc = data.settings.zone.scratch;
    if (sc.length >= 5) { toast('最多 5 種中獎圖案', false); return; }
    const used = new Set(sc.map((r) => r.sym));
    const sym = Slot.SYMS.find((x) => !used.has(x));
    if (!sym) { toast('圖案都用完了', false); return; }
    snapshot('新增刮刮樂獎項');
    sc.push({ sym, prize: 5, chance: 10 });
    save(); renderSlotSettings();
  };
  $('scratchList').addEventListener('change', (e) => {
    const row = e.target.closest('.sc-row');
    if (!row) return;
    const sc = data.settings.zone.scratch;
    const r = sc[Number(row.dataset.si)];
    if (!r) return;
    snapshot('修改刮刮樂獎項');
    const k = e.target.dataset.sc;
    if (k === 'sym') {
      if (sc.some((x) => x !== r && x.sym === e.target.value)) { toast('這個圖案已經用過了', false); renderSlotSettings(); return; }
      r.sym = e.target.value;
    }
    if (k === 'prize') r.prize = Math.max(1, Math.min(999, Math.round(Number(e.target.value) || 1)));
    if (k === 'chance') {
      const others = sc.reduce((a, x) => a + (x === r ? 0 : x.chance), 0);
      r.chance = Math.max(0, Math.min(100 - others, Math.round(Number(e.target.value) || 0)));
    }
    save(); renderSlotSettings();
  });
  $('scratchList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-sc="del"]');
    if (!b) return;
    const sc = data.settings.zone.scratch;
    if (sc.length <= 1) { toast('至少要留一種中獎圖案', false); return; }
    snapshot('刪除刮刮樂獎項');
    sc.splice(Number(b.closest('.sc-row').dataset.si), 1);
    save(); renderSlotSettings();
  });
  $('btnBetAdd').onclick = () => {
    if (data.settings.slot.bets.length >= 4) { toast('最多 4 種押注', false); return; }
    snapshot('新增押注');
    data.settings.slot.bets.push({ id: uid(), sym: '🍜', name: '新押注', cost: 2, chance: 25, prize: 50 });
    save(); renderSlotSettings();
  };
  $('slotBetList').addEventListener('change', (e) => {
    const row = e.target.closest('.bet-row');
    if (!row) return;
    const b = data.settings.slot.bets.find((x) => x.id === row.dataset.bid);
    if (!b) return;
    snapshot('修改押注');
    const k = e.target.dataset.sb;
    const num = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(Number(v) || lo)));
    if (k === 'sym') b.sym = e.target.value;
    if (k === 'name') b.name = e.target.value.trim() || b.name;
    if (k === 'cost') b.cost = num(e.target.value, 1, 9);
    if (k === 'chance') b.chance = num(e.target.value, 1, 100);
    if (k === 'prize') b.prize = num(e.target.value, 1, 999);
    save(); renderSlotSettings();
  });
  $('slotBetList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-sb="del"]');
    if (!btn) return;
    if (data.settings.slot.bets.length <= 1) { toast('至少要留一種押注', false); return; }
    snapshot('刪除押注');
    data.settings.slot.bets = data.settings.slot.bets.filter((x) => x.id !== btn.closest('.bet-row').dataset.bid);
    save(); renderSlotSettings();
  });

  // 獎勵設定
  $('btnRewardAdd').onclick = () => {
    snapshot('新增獎勵');
    const max = data.rewards.reduce((m, r) => Math.max(m, r.cost), 0);
    data.rewards.push({ id: uid(), icon: '🎁', name: '新獎勵', cost: max + 10 });
    save(); renderRewardSettings();
  };
  $('rewardList').addEventListener('change', (e) => {
    const row = e.target.closest('.reward-row');
    if (!row) return;
    const r = data.rewards.find((x) => x.id === row.dataset.rid);
    if (!r) return;
    snapshot('修改獎勵');
    const k = e.target.dataset.rw;
    if (k === 'icon') r.icon = e.target.value.trim();
    if (k === 'name') r.name = e.target.value.trim() || r.name;
    if (k === 'cost') r.cost = Math.max(1, Math.min(9999, Math.round(Number(e.target.value) || 1)));
    save(); renderRewardSettings();
  });
  $('rewardList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-rw="del"]');
    if (!b) return;
    snapshot('刪除獎勵');
    data.rewards = data.rewards.filter((x) => x.id !== b.closest('.reward-row').dataset.rid);
    save(); renderRewardSettings();
  });

  // 音效設定
  const applySound = () => { Sound.configure(data.settings.sound); renderSoundBtn(); };
  $('inSoundOn').onchange = (e) => { data.settings.sound.on = e.target.checked; save(); applySound(); };
  $('inVolume').oninput = (e) => { data.settings.sound.volume = Number(e.target.value); $('outVolume').textContent = e.target.value + '%'; applySound(); };
  $('inVolume').onchange = () => { save(); Sound.test('plus'); };
  let pickKind = null;
  document.querySelector('[data-pane="sound"]').addEventListener('click', (e) => {
    const t = e.target.closest('[data-test]'), p = e.target.closest('[data-pick]'), r = e.target.closest('[data-reset]');
    if (t) Sound.test(t.dataset.test);
    if (p) { pickKind = p.dataset.pick; $('inSoundFile').value = ''; $('inSoundFile').click(); }
    if (r) {
      data.settings.sound[r.dataset.reset] = null;
      save(); applySound(); renderSettings(); Sound.test(r.dataset.reset);
    }
  });
  $('inSoundFile').onchange = async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f || !pickKind) return;
    const ext = (f.name.split('.').pop() || '').toLowerCase();
    if (!['mp3', 'wav', 'ogg', 'm4a'].includes(ext)) { toast('請選 mp3、wav、ogg 或 m4a 音檔', false); return; }
    if (f.size > 5 * 1024 * 1024) { toast('音檔太大了，請選 5MB 以下的短音效', false); return; }
    const bytes = new Uint8Array(await f.arrayBuffer());
    const rel = `sounds/${pickKind}.${ext}`;
    try { await window.api.saveFile(rel, bytes); } catch (err) { toast('音檔存不進去，請再試一次', false); return; }
    data.settings.sound[pickKind] = rel;
    data.settings.sound.fileVersion = Date.now();
    save(); applySound(); renderSettings(); Sound.test(pickKind);
    toast('已換成你的音檔', false);
  };

  // 外觀
  $('inOpacity').oninput = (e) => {
    data.settings.opacity = Number(e.target.value);
    $('outOpacity').textContent = data.settings.opacity + '%';
    window.api.setOpacity(data.settings.opacity / 100);
  };
  $('inOpacity').onchange = save;
  $('inZoom').onchange = (e) => {
    data.settings.zoom = Number(e.target.value);
    $('outZoom').textContent = data.settings.zoom + '%';
    window.api.setZoom(data.settings.zoom / 100);
    save();
  };
  $('inZoom').oninput = (e) => { $('outZoom').textContent = e.target.value + '%'; };
  $('btnOpenDir').onclick = () => window.api.openDataDir();

  // ---------- 按鈕與滑鼠 ----------
  function onAct(e, rightClick) {
    const card = e.target.closest('[data-id]');
    const act = e.target.closest('[data-act]');
    if (!card || !act) return;
    const id = card.dataset.id;
    const a = act.dataset.act;
    if (rightClick) { if (a === 'name') changeScore(id, -1); return; }
    if (a === 'name' || a === 'plus') changeScore(id, 1);
    else if (a === 'minus') changeScore(id, -1);
    else if (a === 'sheet') openStudentSheet(id);
    else if (a === 'lotto') openLotto(id);
    else if (a === 'redeem') openRedeem(id);
    else if (a === 'zone') { const st = findStudent(id); if (st) Zone.open(st); }
  }
  ['list', 'grid'].forEach((id) => {
    $(id).addEventListener('click', (e) => onAct(e, false));
    $(id).addEventListener('contextmenu', (e) => { e.preventDefault(); onAct(e, true); });
  });
  $('miniChips').addEventListener('click', (e) => { const c = e.target.closest('.chip'); if (c) changeScore(c.dataset.id, 1); });
  $('miniChips').addEventListener('contextmenu', (e) => { e.preventDefault(); const c = e.target.closest('.chip'); if (c) changeScore(c.dataset.id, -1); });
  document.addEventListener('contextmenu', (e) => { if (!e.target.closest('input, textarea')) e.preventDefault(); });

  ['classSelect', 'miniClassSelect', 'mcClassSelect', 'dClassSelect'].forEach((id) => {
    $(id).onchange = (e) => {
      data.currentClassId = e.target.value;
      if (!gameOpen()) Lesson.roll();
      save(); renderClassSelect(); renderScores();
    };
  });

  const togglePin = async () => { pinned = await window.api.setPin(!pinned); renderPin(); toast(pinned ? '已置頂' : '已取消置頂', false); };
  function renderZoneBtns() {
    const on = !!data.settings.zone.on;
    $('btnZone').innerHTML = `<span class="em">🎡</span><span>${on ? '遊樂場開' : '遊樂場關'}</span>`;
    $('btnZone').classList.toggle('dimtxt', !on);
    $('dZone').innerHTML = '<span class="em">🎡</span>';
    $('dZone').classList.toggle('off', !on);
    $('dZone').title = on ? '遊樂場開放中（點一下關閉）' : '遊樂場休息中（點一下打開）';
  }
  const toggleZone = () => {
    data.settings.zone.on = !data.settings.zone.on;
    save(); renderZoneBtns(); renderScores();
    toast(data.settings.zone.on ? '遊樂場開放了 🎡' : '遊樂場休息中 😴', false);
  };
  $('btnZone').onclick = toggleZone;
  $('btnMono').innerHTML = '<span class="em">🏙️</span><span>大富翁</span>';
  $('dMono').innerHTML = '<span class="em">🏙️</span>';
  $('btnClassDraw').innerHTML = '<span class="em">🎉</span><span>全班加分</span>';
  $('dClassDraw').innerHTML = '<span class="em">🎉</span>';
  $('btnClassDraw').onclick = () => Lottery.openClass();
  $('dClassDraw').onclick = () => Lottery.openClass();
  // 從迷你模式（橫條／卡片）打開：直接全螢幕，關掉時回到原本的迷你模式
  async function fromMini(openFn) {
    const style = miniStyle;
    await setMini(false);
    const wasMax = display;
    if (!wasMax) { await window.api.toggleMax(); await new Promise((r) => setTimeout(r, 120)); }
    openFn({ back: style === 'card' ? '回到卡片' : '回到橫條', noResize: true, onClose: async () => { if (!wasMax && display) { await window.api.toggleMax(); await new Promise((r) => setTimeout(r, 120)); } await setMini(true, style); } });
  }
  const bell = () => Lesson.open();
  $('btnLessonBell').onclick = bell; $('dBell').onclick = bell;
  $('btnMcBell').onclick = $('btnMiniBell').onclick = () => fromMini((o) => Lesson.open(o));
  $('btnMcClass').onclick = () => fromMini((o) => Lottery.openClass(o));
  $('btnMiniClassDraw').onclick = () => fromMini((o) => Lottery.openClass(o));
  $('btnCountdown').innerHTML = '<span class="em">⏱</span><span>搶答</span>';
  $('dCountdown').innerHTML = '<span class="em">⏱</span>';
  $('btnCountdown').onclick = () => Countdown.open();
  $('dCountdown').onclick = () => Countdown.open();
  $('btnMcCount').onclick = () => fromMini((o) => Countdown.open(o));
  $('btnMiniCount').onclick = () => fromMini((o) => Countdown.open(o));
  $('btnMono').onclick = () => Monopoly.open();
  $('dMono').onclick = () => Monopoly.open();
  const MP = () => data.settings.monopoly;
  $('inMpPer').onchange = (e) => { MP().perRoll = Math.max(1, Math.min(50, Math.round(Number(e.target.value) || 5))); save(); renderSlotSettings(); };
  $('inMpStart').onchange = (e) => { MP().startCoins = Math.max(0, Math.min(999, Math.round(Number(e.target.value) || 100))); save(); };
  $('inMpSalary').onchange = (e) => { MP().salary = Math.max(0, Math.min(999, Math.round(Number(e.target.value) || 50))); save(); };
  $('inMpAuto').onchange = (e) => { MP().autoOpen = e.target.checked; save(); };
  $('inNearMiss').onchange = (e) => { data.settings.slot.nearMiss = e.target.checked; save(); };
  const AR = () => data.settings.arcade;
  const clampIn = (v, lo, hi, d) => { const n = Number(v); return Math.max(lo, Math.min(hi, Math.round(v === '' || !Number.isFinite(n) ? d : n))); };
  CLAW_IN.forEach(([id, path, lo, hi]) => { $(id).onchange = (e) => { const p = path.slice(), k = p.pop(), o = p.reduce((q, x) => q[x], AR().claw); o[k] = clampIn(e.target.value, lo, hi, o[k]); save(); renderSlotSettings(); }; });
  $('inClawTol').onchange = (e) => { AR().claw.tol = Number(e.target.value) || 1; save(); };
  $('inClawShake').onchange = (e) => { AR().claw.shake = e.target.checked ? 1 : 0; save(); };
  $('inClawCaps').onchange = (e) => { AR().claw.capsule = e.target.value.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 30); save(); renderSlotSettings(); };
  $('inPlinko').onchange = (e) => {
    const arr = e.target.value.split(/[,，\s]+/).filter(Boolean);
    if (arr.length !== 9) toast('彈珠台要填 9 個數字（左到右）', false);
    else AR().plinko = arr.map((x) => clampIn(x, 0, 999, 0)).join(',');
    save(); renderSlotSettings();
  };
  $('btnRaceReset').onclick = async () => {
    if (!(await confirmBox('確定要把小動物賽跑的冠軍排行榜歸零嗎？（按錯可以復原）', '歸零'))) return;
    snapshot('重設賽跑排行榜');
    if (data.arcade) delete data.arcade.race;
    save(); toast('排行榜已歸零', true);
  };
  $('inKartAssist').onchange = (e) => { AR().kartAssist = e.target.checked; save(); };
  $('inMolePer').onchange = (e) => { AR().molePer = clampIn(e.target.value, 1, 20, 2); save(); };
  $('inStackPer').onchange = (e) => { AR().stackPer = clampIn(e.target.value, 1, 20, 2); save(); };
  $('inSaveDays').onchange = (e) => { AR().saveDays = clampIn(e.target.value, 1, 60, 7); save(); };
  $('btnMpReset').onclick = async () => {
    if (!(await confirmBox('確定要開始新的一局大富翁嗎？\n金幣、位置、地產、欠款會重新開始（擲骰機會保留；按錯可以復原）', '新的一局'))) return;
    Monopoly.reset(); toast('大富翁新的一局開始了', true);
  };
  $('dZone').onclick = toggleZone;
  const toggleSound = () => { data.settings.sound.on = !data.settings.sound.on; save(); applySound(); toast(data.settings.sound.on ? '音效開' : '已靜音', false); };
  $('btnPin').onclick = togglePin;
  $('btnMiniPin').onclick = togglePin;
  $('btnUndo').onclick = undo;
  $('dUndo').onclick = undo;
  $('toastUndo').onclick = undo;
  $('btnMini').onclick = () => setMini(true);
  $('btnExpand').onclick = () => setMini(false);
  $('btnMcExpand').onclick = () => setMini(false);
  $('btnMcPin').onclick = togglePin;
  $('btnMiniStyle').onclick = () => setMini(true, 'card');
  $('btnMcStyle').onclick = () => setMini(true, 'bar');
  $('mcGrid').addEventListener('click', (e) => {
    const b = e.target.closest('.mk-b'); if (!b) return;
    changeScore(b.closest('.mcard').dataset.id, Number(b.dataset.d));
  });
  $('btnSettings').onclick = () => openSettings();
  $('dSettings').onclick = () => openSettings();
  $('btnBack').onclick = closeSettings;
  $('btnMinimize').onclick = () => window.api.minimize();
  $('btnClose').onclick = () => window.api.close();
  $('dClose').onclick = () => window.api.close();
  $('btnSound').onclick = toggleSound;
  $('dSound').onclick = toggleSound;
  $('btnDisplay').onclick = () => window.api.toggleMax();
  $('dExit').onclick = () => window.api.toggleMax();
  window.api.onMaximized((v) => setDisplay(v));

  document.addEventListener('keydown', (e) => {
    if (Lesson.isOpen()) { Lesson.onKey(e); return; }
    if (Countdown.isOpen()) { Countdown.onKey(e); return; }
    if (Lottery.isOpen()) { Lottery.onKey(e); return; }
    if (Slot.isOpen()) { Slot.onKey(e); return; }
    if (Scratch.isOpen()) { Scratch.onKey(e); return; }
    if (Arcade.isOpen()) { Arcade.onKey(e); return; }
    if (Zone.isOpen()) { Zone.onKey(e); return; }
    if (Monopoly.isOpen()) { Monopoly.onKey(e); return; }
    const typing = e.target.closest('input, textarea, select');
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); undo(); }
    if (e.key === 'Escape') {
      if (!$('modal').classList.contains('hidden')) $('modalCancel').click();
      else if (!$('sheet').classList.contains('hidden')) closeSheet();
      else if (!$('settings').classList.contains('hidden')) closeSettings();
    }
  });
  document.addEventListener('pointerdown', () => Sound.unlock(), { once: true });

  // ---------- 給其他檔案用的 ----------
  window.W = {
    get data() { return data; },
    get display() { return display; },
    cls, save, snapshot, undo, renderAll, renderLesson, blocked, earned, bankWord, bankText, give: givePoints, roll: () => Lesson.roll(), addScore: (id, n) => changeScore(id, 1, n), get step() { return Number(data.settings.step) || 1; }, toast, banner, openSheet, closeSheet, confirm: confirmBox, rewardProgress,
    fileUrl: (rel, v) => dataUrl + rel + (v ? '?v=' + v : '')
  };

  // ---------- 啟動 ----------
  (async () => {
    const res = await window.api.load();
    data = normalize(res && res.data);
    pinned = res ? res.pinned !== false : true;
    dataUrl = (res && res.dataUrl) || '';
    $('dataPath').textContent = (res && res.dataDir) || '';
    Sound.configure(data.settings.sound, dataUrl);
    window.api.setOpacity((Number(data.settings.opacity) || 100) / 100);
    window.api.setZoom((Number(data.settings.zoom) || 100) / 100);
    Lesson.roll();
    renderAll();
    if (res && res.mini) setMini(true, res.miniStyle === 'card' ? 'card' : 'bar');
    else if (res && res.miniStyle) miniStyle = res.miniStyle;
    save();
  })();
})();
