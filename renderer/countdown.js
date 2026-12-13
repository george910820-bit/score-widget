// ⏱ 搶答倒數：🚦 賽車燈（最後一顆燈熄滅的時間每次不一樣）／🔢 傳統 321（可加：節奏隨機、假動作、老師說）
window.Countdown = (() => {
  'use strict';
  const S = () => {
    const d = W.data.settings;
    if (!d.countdown) d.countdown = {};
    return Object.assign(d.countdown, { mode: 'lights', range: 'mid', rhythm: true, fake: true, simon: false, ...d.countdown });
  };
  const RANGE = { low: { name: '一點點', lo: 0.7, hi: 1.7 }, mid: { name: '中等', lo: 0.5, hi: 2.6 }, high: { name: '很難猜', lo: 0.4, hi: 4.0 } };
  const rnd = (a, b) => a + Math.random() * (b - a);
  let cur = null;

  // ---------- 聲音（跟著小工具的音效開關與音量） ----------
  function beep(f, dur = 0.15, type = 'square', vol = 0.18, at = 0, f2) {
    const r = Sound.raw && Sound.raw(); if (!r) return;
    const o = r.ctx.createOscillator(), g = r.ctx.createGain(), s = r.ctx.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, s); if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + dur);
    g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(vol, s + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
    o.connect(g).connect(r.out); o.start(s); o.stop(s + dur + 0.05);
  }
  const SND = {
    on() { beep(440, 0.09, 'square', 0.1); },
    off() { beep(660, 0.12, 'square', 0.16); },
    num(i) { beep([523, 587, 659, 784][i] || 523, 0.16, 'square', 0.18); beep(([523, 587, 659, 784][i] || 523) * 2, 0.1, 'triangle', 0.08, 0.02); },
    go() { [784, 988, 1175, 1568].forEach((f, i) => beep(f, 0.22, 'square', 0.16, i * 0.05)); beep(1568, 0.5, 'triangle', 0.12, 0.2); },
    fake() { beep(400, 0.18, 'sawtooth', 0.1, 0, 300); beep(300, 0.25, 'sawtooth', 0.08, 0.18, 220); },
    no() { beep(200, 0.35, 'square', 0.16, 0, 150); beep(150, 0.45, 'square', 0.14, 0.3, 100); },
    heart() { beep(70, 0.12, 'sine', 0.35); beep(60, 0.14, 'sine', 0.3, 0.16); },
    stop() { beep(1046, 0.08, 'square', 0.12); }
  };

  function open(o = {}) {
    if (cur) return;
    const wasSmall = !o.noResize && !W.display;
    if (wasSmall) window.api.toggleMax();
    const root = document.createElement('div');
    root.className = 'cd-overlay';
    document.body.appendChild(root);
    cur = { root, wasSmall, state: 'idle', timers: [], back: o.back, onClose: o.onClose };
    render();
    Sound.unlock();
  }
  function close() {
    if (!cur) return;
    stopRun();
    cur.root.remove();
    if (cur.wasSmall && W.display) window.api.toggleMax();
    const after = cur.onClose;
    cur = null;
    if (after) after();
  }
  const later = (fn, s) => { const id = setTimeout(fn, s * 1000); cur.timers.push(id); return id; };
  function stopRun() { if (!cur) return; cur.timers.forEach(clearTimeout); cur.timers = []; }

  function render() {
    const c = S(), lights = c.mode === 'lights';
    cur.root.innerHTML = `
      <div class="cd-top">
        <div class="cd-title">⏱ 搶答倒數</div>
        <div class="cd-tabs">
          <button data-mode="lights" class="${lights ? 'sel' : ''}">🚦 賽車燈</button>
          <button data-mode="num" class="${lights ? '' : 'sel'}">🔢 傳統 321</button>
        </div>
        <div class="cd-opts">${lights
          ? `<span class="cd-ol">最後一顆燈多久熄：</span>${Object.entries(RANGE).map(([k, v]) => `<button data-range="${k}" class="${c.range === k ? 'on' : ''}">${v.name}</button>`).join('')}`
          : `<button data-opt="rhythm" class="${c.rhythm ? 'on' : ''}" title="每一拍的長短不一樣，最後一拍特別難猜">🎲 節奏隨機</button>
             <button data-opt="fake" class="${c.fake ? 'on' : ''}" title="偶爾數到 1 之後故意停住：「1 又 1/2…」">🤡 假動作</button>
             <button data-opt="simon" class="${c.simon ? 'on' : ''}" title="偶爾最後出現「不要舉手！」，練習忍住">🙅 老師說</button>`}</div>
        ${cur.back ? `<button class="cd-x cd-back" title="${cur.back}（Esc）">↩ ${cur.back}</button>` : '<button class="icon-btn cd-x" title="關閉（Esc）">✕</button>'}
      </div>
      <div class="cd-stage">${lights ? lightsHTML() : '<div class="cd-num"></div>'}<div class="cd-msg"></div></div>
      <div class="cd-pick hidden"></div>
      <div class="cd-bottom"><button class="go cd-go">開始（空白鍵）</button></div>`;
    cur.root.querySelector('.cd-x').onclick = close;
    cur.root.querySelectorAll('[data-mode]').forEach((b) => b.onclick = () => { if (cur.state === 'run') return; S().mode = b.dataset.mode; W.save(); cur.state = 'idle'; render(); });
    cur.root.querySelectorAll('[data-range]').forEach((b) => b.onclick = () => { S().range = b.dataset.range; W.save(); render(); });
    cur.root.querySelectorAll('[data-opt]').forEach((b) => b.onclick = () => { const k = b.dataset.opt; S()[k] = !S()[k]; W.save(); render(); });
    cur.root.querySelector('.cd-go').onclick = action;
    cur.root.querySelector('.cd-stage').onclick = action;
    cur.state = 'idle';
    setGo('開始（空白鍵）');
    msg(lights ? '按「開始」，紅燈會一顆一顆熄滅，<b>全部熄滅才可以舉手！</b>' : '按「開始」倒數，<b>看到「舉手！」才可以舉手</b>');
  }
  function lightsHTML() { return `<div class="cd-gantry">${[0, 1, 2].map((i) => `<div class="cd-pod"><div class="cd-lamp" data-l="${i}"></div><div class="cd-lamp" data-l="${i}"></div></div>`).join('')}</div>`; }
  const msg = (h, cls) => { const m = cur.root.querySelector('.cd-msg'); m.innerHTML = h; m.className = 'cd-msg' + (cls ? ' ' + cls : ''); };
  const setGo = (t) => { cur.root.querySelector('.cd-go').textContent = t; };
  const lamp = (i, on) => cur.root.querySelectorAll(`.cd-lamp[data-l="${i}"]`).forEach((l) => l.classList.toggle('on', on));
  const flash = (cls) => { cur.root.classList.remove('flash-go', 'flash-no'); void cur.root.offsetWidth; if (cls) cur.root.classList.add(cls); };

  // 空白鍵／點畫面：開始 →（倒數完）再來一次
  function action() {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (cur.state !== 'run') return run();
  }
  function run() {
    stopRun(); flash(null);
    hidePick();
    cur.state = 'run'; setGo('倒數中…');
    cur.root.classList.add('running');
    if (S().mode === 'lights') runLights(); else runNum();
  }
  function runLights() {
    const r = RANGE[S().range] || RANGE.mid;
    msg('準備…', 'dim');
    [0, 1, 2].forEach((i) => lamp(i, false));
    // 先一顆一顆亮起來，再一顆一顆熄滅；最後一顆熄滅的時間隨機
    [0, 1, 2].forEach((i) => later(() => { lamp(i, true); SND.on(); }, 0.25 + i * 0.3));
    let t = 0.25 + 0.6 + 0.9;
    later(() => msg('全部熄滅才可以舉手！', 'dim'), 1.2);
    later(() => { lamp(0, false); SND.off(); }, t);
    t += rnd(0.85, 1.15);
    later(() => { lamp(1, false); SND.off(); }, t);
    t += rnd(r.lo, r.hi);
    // 等最後一顆的時候，心跳聲
    for (let k = t - 0.9; k > t - 3.5 && k > 0; k -= 0.75) later(() => SND.heart(), k);
    later(() => { lamp(2, false); go(); }, t);
  }
  function runNum() {
    const c = S(), num = cur.root.querySelector('.cd-num');
    msg('');
    const show = (txt, cls, sound) => { num.textContent = txt; num.className = 'cd-num ' + cls; void num.offsetWidth; num.classList.add('pop'); if (sound) sound(); };
    const gap = () => (c.rhythm ? rnd(0.7, 1.3) : 1);
    let t = 0.2;
    show('', '', null);
    later(() => show('3', 'n3', () => SND.num(0)), t); t += gap();
    later(() => show('2', 'n2', () => SND.num(1)), t); t += gap();
    later(() => show('1', 'n1', () => SND.num(2)), t);
    // 假動作：數到 1 之後故意停住
    if (c.fake && Math.random() < 0.3) {
      t += rnd(0.9, 1.4);
      const f = ['1 又 1/2…', '還沒～ 😜', '0.5…', '1 又 3/4…', '嘿嘿…'][(Math.random() * 5) | 0];
      later(() => { show(f, 'fake', SND.fake); msg('還沒喔！手放好～', 'dim'); }, t);
      t += rnd(0.8, 1.6);
    } else t += c.rhythm ? rnd(0.6, 2.2) : 1;
    if (c.simon && Math.random() < 0.2) later(() => { show('🙅', 'no', SND.no); noHands(); }, t);
    else later(() => { show('✋', 'ok', null); go(); }, t);
  }
  function go() {
    cur.state = 'done'; cur.root.classList.remove('running');
    SND.go(); flash('flash-go');
    msg('舉手！', 'ok');
    setGo('再來一次（空白鍵）');
    const r = cur.root.getBoundingClientRect();
    FX.burst(cur.root, r.width / 2, r.height / 2, 70, ['#69f0ae', '#ffffff', '#ffd54f', '#40c4ff']);
    showPick();
  }
  // ---------- 搶答完直接加分：點搶到的學生 ----------
  let pickPts = 0;
  function hidePick() { cur.root.classList.remove('picking'); const p = cur.root.querySelector('.cd-pick'); p.classList.add('hidden'); p.innerHTML = ''; }
  function showPick() {
    const list = (W.cls().students || []);
    const p = cur.root.querySelector('.cd-pick');
    if (!list.length) return;
    if (!pickPts) pickPts = W.step;
    const got = {};
    const draw = () => {
      p.innerHTML = `
        <div class="cd-pick-head">誰搶到了？點他直接加分
          <span class="cd-pts">${[1, 2, 3, 5].map((n) => `<button data-pts="${n}" class="${n === pickPts ? 'on' : ''}">+${n}</button>`).join('')}</span></div>
        <div class="cd-kids">${list.map((s) => `<button class="cd-kid${got[s.id] ? ' got' : ''}" data-sid="${s.id}">
          ${Avatar.html(s, 46)}<span class="nm">${esc(s.name)}</span><span class="sc">⭐ ${s.score}</span>${got[s.id] ? `<i class="cd-got">+${got[s.id]}</i>` : ''}</button>`).join('')}</div>`;
      p.querySelectorAll('[data-pts]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); pickPts = Number(b.dataset.pts); draw(); });
      p.querySelectorAll('[data-sid]').forEach((b) => b.onclick = (e) => {
        e.stopPropagation(); b.blur();
        W.addScore(b.dataset.sid, pickPts);
        got[b.dataset.sid] = (got[b.dataset.sid] || 0) + pickPts;
        const r = b.getBoundingClientRect(), rr = cur.root.getBoundingClientRect();
        draw();
        FX.burst(cur.root, r.left - rr.left + r.width / 2, r.top - rr.top + r.height / 2, 30, ['#ffd54f', '#ffffff', '#69f0ae']);
      });
    };
    draw();
    p.classList.remove('hidden'); cur.root.classList.add('picking');
  }
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function noHands() {
    cur.state = 'done'; cur.root.classList.remove('running');
    flash('flash-no');
    msg('老師沒說「舉手」！<b>不要舉手！</b><br><small>有舉手的人這題要放下喔</small>', 'no');
    setGo('再來一次（空白鍵）');
  }
  function onKey(e) {
    if (!cur) return false;
    if (e.key === 'Escape') { close(); return true; }
    if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest('input, textarea, select')) { e.preventDefault(); if (!e.repeat) action(); return true; }
    return true;
  }
  return { open, close, onKey, isOpen: () => !!cur };
})();
