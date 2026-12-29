// ⏱ 搶答倒數：🚦 賽車燈（最後一顆燈熄滅的時間每次不一樣）＋四個視覺小遊戲（龜兔賽跑、快槍手、吹氣球、拍手節奏，放在 games/ 資料夾，用 iframe 嵌進來；每個動作都有音效＋背景音樂，錄音在 games/sounds.js）
window.Countdown = (() => {
  'use strict';
  const S = () => {
    const d = W.data.settings;
    if (!d.countdown) d.countdown = {};
    const c = Object.assign(d.countdown, { mode: 'lights', range: 'mid', raceLen: 'mid', sound: true, music: true, ...d.countdown });
    if (!MODES[c.mode]) c.mode = 'race';   // 舊版的「傳統 321」已經拿掉，改成龜兔賽跑
    return c;
  };
  // 模式：賽車燈是小工具自己畫的；其他四個是 games/ 裡的小遊戲；🎲 隨機每一次從四個小遊戲挑一個
  const MODES = {
    lights: { name: '🚦 賽車燈', hint: '紅燈會一顆一顆熄滅，<b>全部熄滅才可以舉手！</b>' },
    race: { name: '🐢🐇 龜兔賽跑', game: 'race', hint: '有一隻<b>撞斷終點帶</b>才可以舉手！' },
    quickdraw: { name: '🤠 快槍手', game: 'quickdraw', hint: '警長<b>真的開槍（火光＋砰）</b>才可以舉手！拔出別的東西不算' },
    balloon: { name: '🎈 吹氣球', game: 'balloon', hint: '氣球<b>爆掉</b>才可以舉手！' },
    clap: { name: '👏 拍手節奏', game: 'clap', hint: '猴子<b>沒拍到鈸</b>的那一下，就舉手！' },
    rand: { name: '🎲 隨機', hint: '每一次隨機出一個小遊戲，看清楚再舉手！' }
  };
  const GAMES = ['race', 'quickdraw', 'balloon', 'clap'];
  const RACE_LEN = { short: '短', mid: '中', long: '長' };
  const RANGE = { low: { name: '一點點', lo: 0.7, hi: 1.7 }, mid: { name: '中等', lo: 0.5, hi: 2.6 }, high: { name: '很難猜', lo: 0.4, hi: 4.0 } };
  const rnd = (a, b) => a + Math.random() * (b - a);
  let cur = null;

  // ---------- 聲音（跟著小工具的音效開關與音量；搶答畫面右下角還有自己的開關） ----------
  let cdBus = null;
  function raw() {
    const r = Sound.raw && Sound.raw(); if (!r) return null;
    if (!cdBus || cdBus.ctx !== r.ctx) { const g = r.ctx.createGain(); g.connect(r.out); cdBus = { ctx: r.ctx, g }; }
    cdBus.g.gain.setTargetAtTime(S().sound ? 1 : 0, r.ctx.currentTime, 0.02);
    return { ctx: r.ctx, out: cdBus.g };
  }
  function noiseBuf(ctx) { const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }
  function noise(at, dur, vol, type, f, f2) {
    const r = raw(); if (!r) return;
    const src = r.ctx.createBufferSource(), bp = r.ctx.createBiquadFilter(), g = r.ctx.createGain(), s = r.ctx.currentTime + at;
    src.buffer = noiseBuf(r.ctx); bp.type = type; bp.frequency.setValueAtTime(f, s); if (f2) bp.frequency.exponentialRampToValueAtTime(f2, s + dur);
    g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(vol, s + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
    src.connect(bp).connect(g).connect(r.out); src.start(s); src.stop(s + dur + 0.05);
  }
  // 街頭肌肉車 V8 引擎（即時合成）：鋸齒波＋次諧波＋點火脈動＋進氣噪音，經過失真與跟著轉速移動的濾波器
  const V8 = { cyl: 8, idle: 850, max: 6800, drive: 18, lp0: 220, lpK: 0.32, am: 0.65, noise: 0.35, vol: 0.5 };
  function engine() {
    const r = raw(); if (!r) return null;
    const ctx = r.ctx, t = ctx.currentTime;
    const master = ctx.createGain(); master.gain.value = 0.0001; master.connect(r.out);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.2;
    const sh = ctx.createWaveShaper(); const n = 2048, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = (1 + V8.drive) * x / (1 + V8.drive * Math.abs(x)); } sh.curve = c;
    const am = ctx.createGain(); am.gain.value = 1 - V8.am;
    sh.connect(lp).connect(am).connect(master);
    const lfo = ctx.createOscillator(); lfo.type = 'square'; const lg = ctx.createGain(); lg.gain.value = V8.am; lfo.connect(lg).connect(am.gain);
    const oscs = [['sawtooth', 1, 0.6, 0], ['square', 0.5, 0.45, 0], ['sawtooth', 2, 0.18, 12]].map(([type, mul, vol, det]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.detune.value = det; g.gain.value = vol; o.connect(g).connect(sh); return { o, mul }; });
    const nz = ctx.createBufferSource(); nz.buffer = noiseBuf(ctx); nz.loop = true;
    const nb = ctx.createBiquadFilter(); nb.type = 'bandpass'; nb.Q.value = 1.5; const ng = ctx.createGain(); ng.gain.value = V8.noise; nz.connect(nb).connect(ng).connect(sh);
    const set = (rpm, at = 0, glide = 0.08) => {
      const s = ctx.currentTime + at, f = rpm / 60 * V8.cyl / 2;
      oscs.forEach(({ o, mul }) => o.frequency.setTargetAtTime(f * mul, s, glide));
      lfo.frequency.setTargetAtTime(f / 2, s, glide); nb.frequency.setTargetAtTime(f * 3, s, glide);
      lp.frequency.setTargetAtTime(V8.lp0 + rpm * V8.lpK, s, glide);
      master.gain.setTargetAtTime(V8.vol * (0.45 + 0.55 * Math.max(0, (rpm - V8.idle) / (V8.max - V8.idle))), s, glide);
    };
    oscs.forEach(({ o }) => o.start(t)); lfo.start(t); nz.start(t); set(V8.idle, 0, 0.01);
    let dead = false;
    return {
      set,
      rev(to) { set(to, 0, 0.07); set(V8.idle * 1.15, 0.22, 0.15); },
      stop(fade = 0.15) { if (dead) return; dead = true; const s = ctx.currentTime; master.gain.setTargetAtTime(0.0001, s, fade / 4); [...oscs.map((x) => x.o), lfo, nz].forEach((o) => o.stop(s + fade + 0.2)); }
    };
  }
  function beep(f, dur = 0.15, type = 'square', vol = 0.18, at = 0, f2) {
    const r = raw(); if (!r) return;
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
    // 賽車燈（街頭肌肉車版）
    timer() { beep(1975, 0.13, 'square', 0.22); beep(3950, 0.13, 'sine', 0.06); },
    bigHeart() { beep(65, 0.12, 'sine', 0.7); beep(55, 0.14, 'sine', 0.6, 0.16); beep(130, 0.1, 'triangle', 0.45); beep(110, 0.12, 'triangle', 0.4, 0.16); noise(0, 0.06, 0.25, 'lowpass', 400); noise(0.16, 0.06, 0.2, 'lowpass', 350); },
    backfire(at, n) { for (let i = 0; i < n; i++) { const t = at + i * 0.09 + Math.random() * 0.04; noise(t, 0.07, 0.55, 'lowpass', 1400); beep(70, 0.08, 'sine', 0.35, t, 40); later(() => flame(), t); } },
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
    if (cur.eng) cur.eng.stop();
    cancelAnimationFrame(cur.fxRaf);
    cur.root.remove();
    if (cur.wasSmall && W.display) window.api.toggleMax();
    const after = cur.onClose;
    cur = null;
    if (after) after();
  }
  const later = (fn, s) => { const id = setTimeout(fn, s * 1000); cur.timers.push(id); return id; };
  function stopRun() { if (!cur) return; cur.timers.forEach(clearTimeout); cur.timers = []; if (cur.eng) { cur.eng.stop(); cur.eng = null; } }
  // ---------- 畫面特效：畫面震動、排氣管噴火、燒胎濃煙 ----------
  function shakeFor(ms) { const s = cur.root.querySelector('.cd-stage'); if (!s) return; s.classList.add('cd-shake'); clearTimeout(shakeFor.t); shakeFor.t = setTimeout(() => s.classList.remove('cd-shake'), ms); }
  function fxCanvas() {
    let cv = cur.root.querySelector('.cd-fx'); if (!cv) return null;
    if (!cur.fx) {
      cur.fx = { parts: [] };
      const loop = () => {
        if (!cur) return;
        const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
        if (cv.width !== Math.round(r.width * d)) { cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); }
        const g = cv.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, r.width, r.height);
        if (cur.fx.burnout > 0) { cur.fx.burnout--; if (cur.fx.burnout % 3 === 0) smoke(3, true); }
        cur.fx.parts.forEach((p) => {
          p.life -= p.d;
          if (p.k === 'fire') {
            p.x += p.vx; p.y += p.vy; p.vy *= 0.97; p.r *= 0.985;
            const gr = g.createRadialGradient(p.x * r.width, p.y, 0, p.x * r.width, p.y, p.r);
            gr.addColorStop(0, `rgba(255,250,200,${Math.max(0, p.life)})`); gr.addColorStop(0.4, `rgba(255,150,0,${Math.max(0, p.life) * 0.9})`); gr.addColorStop(1, 'rgba(255,40,0,0)');
            g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.beginPath(); g.arc(p.x * r.width, p.y, p.r, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over';
          } else {
            // 柔和輕煙：中間淡、邊緣全透明，不會有硬邊
            p.x += p.vx / r.width; p.y += p.vy; p.r *= 1.01;
            const a = Math.max(0, p.life) * Math.min(1, (1 - p.life) * 6) * 0.16, X = p.x * r.width;
            const gr = g.createRadialGradient(X, p.y, 0, X, p.y, p.r);
            gr.addColorStop(0, `rgba(200,205,215,${a})`); gr.addColorStop(0.55, `rgba(180,186,198,${a * 0.55})`); gr.addColorStop(1, 'rgba(170,176,190,0)');
            g.fillStyle = gr; g.beginPath(); g.arc(X, p.y, p.r, 0, 7); g.fill();
          }
        });
        cur.fx.parts = cur.fx.parts.filter((p) => p.life > 0).slice(-700);
        cur.fxRaf = requestAnimationFrame(loop);
      };
      cur.fxRaf = requestAnimationFrame(loop);
    }
    return cv;
  }
  function flame() {
    const cv = fxCanvas(); if (!cv) return;
    const h = cv.getBoundingClientRect().height;
    [0.12, 0.88].forEach((fx) => { for (let i = 0; i < 26; i++) cur.fx.parts.push({ k: 'fire', x: fx, y: h * 0.98, vx: ((fx < 0.5 ? 1 : -1) * rnd(0.5, 3) + rnd(-0.6, 0.6)) / cv.getBoundingClientRect().width, vy: -rnd(3, 8), life: 1, d: rnd(0.025, 0.045), r: rnd(8, 20) }); });
  }
  function smoke(n, big) {
    const cv = fxCanvas(); if (!cv) return;
    const h = cv.getBoundingClientRect().height;
    for (let i = 0; i < n; i++) cur.fx.parts.push({ k: 'smoke', x: rnd(0.05, 0.95), y: h * rnd(0.5, 0.68), vx: rnd(-0.8, 0.8), vy: -rnd(0.3, 1.1), life: 1, d: rnd(0.008, 0.014), r: rnd(40, big ? 120 : 70) });
  }

  function render() {
    const c = S(), mode = c.mode, lights = mode === 'lights', M = MODES[mode];
    cur.root.innerHTML = `
      <div class="cd-top">
        <div class="cd-title">⏱ 搶答倒數</div>
        <div class="cd-tabs">${Object.entries(MODES).map(([k, v]) => `<button data-mode="${k}" class="${mode === k ? 'sel' : ''}">${v.name}</button>`).join('')}</div>
        <div class="cd-opts">${lights
          ? `<span class="cd-ol">最後一顆燈多久熄：</span>${Object.entries(RANGE).map(([k, v]) => `<button data-range="${k}" class="${c.range === k ? 'on' : ''}">${v.name}</button>`).join('')}`
          : mode === 'race' ? `<span class="cd-ol">比賽多長：</span>${Object.entries(RACE_LEN).map(([k, v]) => `<button data-len="${k}" class="${c.raceLen === k ? 'on' : ''}">${v}</button>`).join('')}`
          : `<span class="cd-ol cd-hint">${M.hint}</span>`}</div>
        ${cur.back ? `<button class="cd-x cd-back" title="${cur.back}（Esc）">↩ ${cur.back}</button>` : '<button class="icon-btn cd-x" title="關閉（Esc）">✕</button>'}
      </div>
      <canvas class="cd-fx"></canvas><div class="cd-stage${lights ? '' : ' game'}">${lights ? lightsHTML() + '<div class="cd-msg"></div>' : `<iframe class="cd-game" title="小遊戲"></iframe>`}</div>
      <div class="cd-sndbar">${lights ? '' : `<button class="cd-mus${c.music ? '' : ' off'}" title="小遊戲的背景音樂開關">${c.music ? '🎵 音樂：開' : '🎵 音樂：關'}</button>`}<button class="cd-snd${c.sound ? '' : ' off'}" title="搶答的音效開關">${c.sound ? '🔊 音效：開' : '🔇 音效：關'}</button></div>
      <div class="cd-pick hidden"></div>
      <div class="cd-bottom"><button class="go cd-go">開始（空白鍵）</button></div>`;
    cur.root.querySelector('.cd-x').onclick = close;
    cur.root.querySelectorAll('[data-mode]').forEach((b) => b.onclick = () => { if (cur.state === 'run') return; S().mode = b.dataset.mode; W.save(); cur.state = 'idle'; render(); });
    cur.root.querySelectorAll('[data-range]').forEach((b) => b.onclick = () => { S().range = b.dataset.range; W.save(); render(); });
    cur.root.querySelectorAll('[data-len]').forEach((b) => b.onclick = () => { S().raceLen = b.dataset.len; W.save(); cur.root.querySelectorAll('[data-len]').forEach((q) => q.classList.toggle('on', q === b)); });
    cur.root.querySelector('.cd-snd').onclick = (e) => { e.stopPropagation(); e.currentTarget.blur(); S().sound = !S().sound; W.save(); const b = e.currentTarget; b.textContent = S().sound ? '🔊 音效：開' : '🔇 音效：關'; b.classList.toggle('off', !S().sound); raw(); gameSound(); };
    const mb = cur.root.querySelector('.cd-mus');
    if (mb) mb.onclick = (e) => { e.stopPropagation(); mb.blur(); S().music = !S().music; W.save(); mb.textContent = S().music ? '🎵 音樂：開' : '🎵 音樂：關'; mb.classList.toggle('off', !S().music); gameSound(); };
    cur.root.querySelector('.cd-go').onclick = action;
    cur.root.querySelector('.cd-stage').onclick = action;
    cur.state = 'idle'; cur.game = null;
    setGo('開始（空白鍵）');
    if (lights) msg('按「開始」，' + M.hint);
    else loadGame(M.game || GAMES[(Math.random() * GAMES.length) | 0]);
  }
  // ---------- 小遊戲（iframe）：載入、開始、音效、舉手那一刻 ----------
  function loadGame(kind, then) {
    const f = cur.root.querySelector('.cd-game'); if (!f) return;
    if (cur.game && cur.game.kind === kind && cur.game.ready) { if (then) then(); return; }
    cur.game = { kind, ready: false };
    const g = cur.game;
    f.onload = () => { if (cur && cur.game === g) { g.ready = true; gameSound(); if (then) then(); } };
    f.src = `games/${kind}.html?embed`;
  }
  function post(m) { const f = cur && cur.root.querySelector('.cd-game'); if (f && f.contentWindow) f.contentWindow.postMessage(Object.assign({ src: 'widget' }, m), '*'); }
  // 小遊戲的音效、背景音樂：跟著搶答的兩個開關，小工具整體關掉音效時也一起安靜
  function gameSound() { if (!cur || !cur.game) return; const all = !!(Sound.raw && Sound.raw()); post({ cmd: 'sound', on: !!(S().sound && all) }); post({ cmd: 'music', on: !!(S().music && all) }); }
  function runGame() {
    const mode = S().mode, kind = MODES[mode].game || GAMES[(Math.random() * GAMES.length) | 0];
    loadGame(kind, () => { gameSound(); post({ cmd: 'start', opts: { len: S().raceLen } }); });
  }
  // 小遊戲說「舉手！」：等它的特效播一下，再跳出選學生加分
  function gameTrigger() {
    if (!cur || cur.state !== 'run') return;
    cur.state = 'done'; cur.root.classList.remove('running');
    setGo('再來一次（空白鍵）');
    later(() => showPick(), cur.game && cur.game.kind === 'clap' ? 1.0 : 1.4);
  }
  window.addEventListener('message', (e) => {
    const d = e.data || {}; if (!cur || d.src !== 'mini') return;
    if (d.ev === 'trigger') gameTrigger();
    else if (d.ev === 'click') action();
    else if (d.ev === 'key:Escape') close();
    else if (d.ev === 'key: ' || d.ev === 'key:Enter') action();
  });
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
    if (S().mode === 'lights') runLights(); else runGame();
  }
  // 賽車燈（街頭肌肉車版）：亮燈「逼逼逼」→ 熄燈時催油門、排氣管放炮 → 等最後一顆燈時大聲心跳＋畫面震（偶爾假震動騙人）→ 全部熄滅後靜音
  function runLights() {
    const r = RANGE[S().range] || RANGE.mid;
    msg('準備…', 'dim');
    [0, 1, 2].forEach((i) => lamp(i, false));
    cur.root.querySelectorAll('.cd-lamp').forEach((l) => l.classList.remove('green'));
    cur.eng = engine();
    [0, 1, 2].forEach((i) => later(() => { lamp(i, true); SND.timer(); }, 0.35 + i * 0.35));
    let t = 0.35 + 0.7 + 1.0;
    later(() => msg('全部熄滅才可以舉手！', 'dim'), 1.3);
    const off = (i) => { lamp(i, false); if (cur.eng) cur.eng.rev(4200 + i * 600); SND.backfire(0.55, 2); shakeFor(260); };
    later(() => off(0), t);
    t += rnd(0.85, 1.15);
    later(() => off(1), t);
    later(() => { if (cur.eng) cur.eng.set(1800, 0, 0.2); }, t + 0.6);
    const wait = rnd(r.lo, r.hi);
    for (let k = t + 0.5; k < t + wait - 0.25; k += 0.62) later(() => { SND.bigHeart(); shakeFor(150); }, k);
    if (wait > 1.4) later(() => shakeFor(420), t + rnd(0.7, wait - 0.6));
    t += wait;
    later(() => { lamp(2, false); go(); }, t);
  }
  function go() {
    cur.state = 'done'; cur.root.classList.remove('running');
    if (S().mode === 'lights') {
      // 全部熄滅：不出聲（避免吵到隔壁上課），只留畫面：綠燈、柔和輕煙、排氣管噴火、震動
      if (cur.eng) { cur.eng.stop(); cur.eng = null; }
      cur.root.querySelectorAll('.cd-lamp').forEach((l) => l.classList.add('green'));
      fxCanvas(); cur.fx.burnout = 108; shakeFor(1200); [0, 250, 600].forEach((ms) => later(() => flame(), ms / 1000));
    }
    flash('flash-go');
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
          ${Avatar.html(s, 46)}<span class="nm">${esc(s.name)}</span><span class="sc">⭐ ${W.earned(s)}</span>${got[s.id] ? `<i class="cd-got">+${got[s.id]}</i>` : ''}</button>`).join('')}</div>`;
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

  function onKey(e) {
    if (!cur) return false;
    if (e.key === 'Escape') { close(); return true; }
    if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest('input, textarea, select')) { e.preventDefault(); if (!e.repeat) action(); return true; }
    return true;
  }
  return { open, close, onKey, isOpen: () => !!cur };
})();
