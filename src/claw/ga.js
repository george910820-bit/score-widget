const GA = (() => {
  let ctx = null, master = null, mus = null, sfxBus = null, noiseBuf = null;
  let musicOn = true, sfxOn = true, musicVol = .3;
  const buf = {};     // 已解碼的錄音檔
  const want = {};    // 等待載入的錄音檔網址
  // window.GA_SOUNDS（sounds.js）裡的錄音：網頁一打開就先解碼好，第一下就不會慢半拍
  (function preload() {
    const S = window.GA_SOUNDS; if (!S) return;
    let oc; try { oc = new OfflineAudioContext(1, 44100, 44100); } catch (e) { return; }
    Object.keys(S).forEach((k) => { const bin = atob(S[k]), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); oc.decodeAudioData(a.buffer).then((b) => { buf[k] = b; }).catch(() => {}); });
  })();
  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master = ctx.createGain(); master.gain.value = .9; master.connect(comp).connect(ctx.destination);
    mus = ctx.createGain(); mus.gain.value = musicOn ? musicVol : 0; mus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = sfxOn ? 1 : 0; sfxBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    Object.keys(want).forEach((k) => fetchSample(k, want[k]));
    return ctx;
  }
  // ---------- 基本發聲 ----------
  function osc(type, f, t, dur, vol, dest, f2, att = .006) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(dest || sfxBus); o.start(t); o.stop(t + dur + .05); return o;
  }
  function nz(t, dur, vol, type, f, f2, q, dest, att = .004) {
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true; fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); if (q) fl.Q.value = q;
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(fl).connect(g).connect(dest || sfxBus); s.start(t, Math.random()); s.stop(t + dur + .05);
  }
  // ---------- 錄音檔 ----------
  function fetchSample(name, url) { fetch(url).then((r) => r.ok ? r.arrayBuffer() : Promise.reject()).then((a) => ctx.decodeAudioData(a)).then((b) => { buf[name] = b; }).catch(() => {}); }
  function load(map) { Object.assign(want, map); if (ctx) Object.keys(map).forEach((k) => fetchSample(k, map[k])); }
  function playBuf(name, t, o = {}) {
    const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[name]; s.playbackRate.value = o.rate || 1;
    g.gain.value = o.vol === undefined ? 1 : o.vol; s.connect(g).connect(o.music ? mus : sfxBus); s.start(t, o.offset || 0); if (o.dur) s.stop(t + o.dur); return s;
  }

  // ---------- 合成音效 ----------
  const SY = {
    // 共用
    heart(t, o = {}) { const v = o.vol || 1; osc('sine', 62, t, .13, .55 * v); osc('sine', 52, t + .16, .15, .45 * v); osc('triangle', 124, t, .1, .2 * v); },
    win(t) { [84, 88, 91, 96].forEach((n, i) => { osc('sine', midi(n), t + i * .07, .5, .16); osc('triangle', midi(n + 12), t + i * .07, .25, .04); }); },   // 成功：叮叮叮咚
    whoosh(t, o = {}) { nz(t, o.dur || .2, .3, 'bandpass', 500, 3000, 1.2); },
    // 龜兔賽跑
    whistle(t, o = {}) { const d = o.dur || .45, ol = ctx.createOscillator(), lg = ctx.createGain(); ol.frequency.value = 28; lg.gain.value = 90; const m = osc('sine', 2700, t, d, .14, null, null, .02); ol.connect(lg).connect(m.frequency); ol.start(t); ol.stop(t + d + .05); nz(t, d, .03, 'bandpass', 2700, null, 6); },
    pistol(t) { nz(t, .25, .55, 'lowpass', 3500, 500); osc('sine', 120, t, .2, .35, null, 50); },
    hop(t) { osc('sine', 380, t, .11, .09, null, 760); },
    step(t) { osc('triangle', 170, t, .06, .09); nz(t, .04, .04, 'lowpass', 900); },
    snore(t) { nz(t, .9, .07, 'lowpass', 300, 700, 2, null, .4); osc('sawtooth', 70, t, .9, .025, null, 85, .4); },
    drum(t, o = {}) { const v = o.vol || .5; nz(t, .07, .12 + v * .25, 'bandpass', 1800, null, .8); osc('triangle', 190, t, .05, .05 + v * .08); },
    snap(t) { nz(t, .12, .6, 'highpass', 1800); osc('square', 190, t, .1, .12, null, 90); },
    cheer(t) { for (let i = 0; i < 7; i++) nz(t + i * .05, 1.4 - i * .1, .07, 'bandpass', 700 + i * 230, 900 + i * 300, 3, null, .15); SY.whistle(t + .25, { dur: .3 }); },
    // 快槍手
    draw(t) { nz(t, .17, .32, 'bandpass', 420, 3200, 1.5); osc('square', 2200, t + .15, .025, .05); osc('square', 1500, t + .18, .03, .04); },   // 皮套「唰」＋小小的「喀嚓」
    bang(t) { nz(t, .45, 1, 'lowpass', 3000, 260); osc('sine', 95, t, .35, .8, null, 38); [.16, .32, .5].forEach((d, i) => nz(t + d, .35, .22 / (i + 1), 'lowpass', 1400, 300)); },   // 砰＋回音
    click(t) { osc('square', 1900, t, .025, .2); osc('square', 950, t + .04, .035, .14); nz(t + .1, .25, .05, 'highpass', 3000); },
    squirt(t) { nz(t, .5, .22, 'bandpass', 2600, 900, 2); osc('sine', 500, t, .35, .05, null, 300); },
    boing(t) { osc('sine', 200, t, .38, .25, null, 540); osc('triangle', 400, t + .05, .3, .06, null, 700); },
    squeak(t) { osc('sine', 1200, t, .09, .16, null, 1750); osc('sine', 1500, t + .12, .13, .16, null, 1000); },
    huh(t) { osc('triangle', 300, t, .13, .14, null, 240); osc('triangle', 260, t + .17, .22, .14, null, 430); },
    // 夾娃娃機
    coin(t) { osc('square', 988, t, .08, .12); osc('square', 1319, t + .08, .35, .12); },
    descend(t) { osc('sine', 900, t, .9, .12, null, 260); osc('triangle', 450, t, .9, .05, null, 130); },
    clunk(t) { nz(t, .08, .5, 'bandpass', 2200, null, 1.5); osc('square', 180, t, .09, .16, null, 90); osc('sine', 1400, t + .02, .12, .08); },
    unclamp(t) { nz(t, .06, .3, 'bandpass', 2600, null, 1.5); osc('square', 320, t, .06, .09, null, 520); },
    thud(t) { osc('sine', 130, t, .22, .6, null, 48); nz(t, .1, .25, 'lowpass', 700); },
    slip(t) { osc('sine', 980, t, .45, .16, null, 240); },
    lock(t) { osc('sine', 1175, t, .07, .09); osc('sine', 1568, t + .06, .09, .09); },
    tick(t) { osc('square', 1000, t, .04, .07); },
    gauge(t) { [523, 659, 784].forEach((f, i) => osc('triangle', f, t + .5 + i * .08, .16, .13)); },
    qpop(t) { osc('sine', 700, t, .08, .1, null, 1100); },
    // 吹氣球（size：0～1，氣球越大音調越高）
    blow(t, o = {}) { const s = o.size || 0, d = o.fast ? .17 : .42; nz(t, d, o.fast ? .2 : .15, 'lowpass', 600 + s * 900, 1300 + s * 1500, 1, null, .03); osc('sine', 170 + s * 420, t, d, .05, null, 230 + s * 560, .05); },
    inhale(t) { nz(t, .3, .05, 'bandpass', 900, 1700, 1, null, .1); },
    creak(t) { osc('sawtooth', 330, t, .18, .06, null, 560); osc('sawtooth', 500, t + .2, .22, .06, null, 260); },
    pop(t) { nz(t, .3, 1, 'lowpass', 4500, 400); osc('sine', 110, t, .22, .7, null, 45); nz(t + .03, .5, .14, 'highpass', 3000); },
    horn(t) { const o2 = osc('sawtooth', 360, t, .55, .1, null, 420, .03); const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 22; lg.gain.value = 18; l.connect(lg).connect(o2.frequency); l.start(t); l.stop(t + .6); },
    // 拍手節奏
    crash(t) { nz(t, 1.1, .42, 'highpass', 5200, 3000, .7); nz(t, .25, .3, 'bandpass', 3400, null, 1.2); [3150, 4710, 5930, 7340].forEach((f) => osc('square', f, t, .18, .012)); },   // 鈸「鏘」
    gong(t) { [[110, .32, 2.2], [247, .14, 1.6], [393, .09, 1.2], [528, .06, .9], [776, .04, .6]].forEach(([f, v, d]) => osc('sine', f, t, d, v, null, f * .985, .004)); nz(t, .15, .2, 'bandpass', 1200, null, 1); },   // 鑼「鏜」
    whiff(t) { nz(t, .22, .1, 'bandpass', 500, 2200, 1); }
  };
  // 錄音版的特別處理：吹氣只播一小段（氣球越大，播後段、速度越快 → 音調越高）；槍聲再疊上合成的低音和回音；歡呼加哨音
  const REC = {
    blow(t, o) { const s = o.size || 0, d = o.fast ? .18 : .45; playBuf('blow', t, { offset: .35 + s * .9, dur: d, rate: 1 + s * .35, vol: o.fast ? 1 : .9 }); },
    bang(t) { playBuf('bang', t); osc('sine', 95, t, .3, .5, null, 40); [.18, .36].forEach((d, i) => nz(t + d, .3, .12 / (i + 1), 'lowpass', 1400, 300)); },
    cheer(t) { playBuf('cheer', t, { vol: .8 }); SY.whistle(t + .2, { dur: .3 }); },
    draw(t) { playBuf('draw', t); osc('square', 2200, t + .14, .025, .04); },
    crash(t) { playBuf('crash', t); }, gong(t) { playBuf('gong', t, { vol: .9 }); }
  };
  function sfx(name, o = {}) { if (!ctx) init(); const t = o.at || ctx.currentTime + .005; if (buf[name] && REC[name]) return REC[name](t, o); if (buf[name]) return playBuf(name, t, o); if (SY[name]) SY[name](t, o); }

  // ---------- 背景音效（風聲之類，一直循環） ----------
  let amb = null;
  function ambient(kind) {
    if (!ctx) init(); stopAmbient();
    if (kind === 'wind') { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = .8; l.frequency.value = .15; lg.gain.value = 260; l.connect(lg).connect(f.frequency); g.gain.value = .12; s.connect(f).connect(g).connect(mus); s.start(); l.start(); amb = { stop() { s.stop(); l.stop(); } }; }
  }
  function stopAmbient() { if (amb) { amb.stop(); amb = null; } }

  // ---------- 背景音樂（程式合成） ----------
  // 每首：速度 bpm、四小節和弦根音、旋律（每格一個八分音符，0＝休息）、伴奏型態
  const THEMES = {
    race: { bpm: 132, key: 60, chords: [0, 5, 7, 0], lead: 'square', style: 'march',
      mel: [76, 79, 84, 79, 76, 79, 84, 0, 77, 81, 84, 81, 77, 81, 84, 0, 74, 79, 83, 79, 74, 79, 83, 86, 84, 0, 79, 0, 76, 0, 72, 0] },
    western: { bpm: 118, key: 57, chords: [0, 0, 5, 7], lead: 'square', style: 'gallop',
      mel: [69, 0, 72, 76, 0, 81, 0, 79, 76, 0, 0, 74, 72, 0, 71, 0, 74, 0, 77, 81, 0, 86, 0, 84, 83, 0, 80, 76, 0, 0, 0, 0] },
    party: { bpm: 126, key: 53, chords: [0, 5, 7, 5], lead: 'triangle', style: 'bounce',
      mel: [72, 69, 65, 69, 72, 0, 74, 72, 74, 70, 65, 70, 74, 0, 77, 74, 76, 72, 67, 72, 76, 0, 79, 76, 74, 0, 72, 0, 70, 0, 69, 0] },
    circus: { bpm: 86, key: 48, chords: [0, 7, 7, 0], lead: 'square', style: 'oompah',
      mel: [79, 80, 81, 0, 76, 77, 78, 79, 86, 0, 83, 0, 79, 0, 77, 0, 79, 80, 81, 0, 83, 84, 86, 0, 84, 0, 79, 0, 76, 0, 72, 0] }
  };
  function noteStep(th, step, t, d8) {
    const bar = Math.floor(step / 8) % th.chords.length, s = step % 8, root = th.key + th.chords[bar];
    const m = th.mel[step % th.mel.length];
    if (m) { osc(th.lead, midi(m), t, d8 * .9, th.lead === 'square' ? .05 : .09, mus); if (th.lead === 'triangle') osc('sine', midi(m + 12), t, d8 * .6, .03, mus); }
    const bass = (n, len = .9) => osc('triangle', midi(n), t, d8 * len, .16, mus);
    const stab = () => { [0, 4, 7].forEach((iv) => osc('square', midi(root + 12 + iv), t, d8 * .45, .018, mus)); };
    const kick = () => osc('sine', 110, t, .12, .3, mus, 45);
    const snare = () => nz(t, .08, .1, 'bandpass', 1800, null, .8, mus);
    const hat = (v = .03) => nz(t, .03, v, 'highpass', 7000, null, null, mus);
    if (th.style === 'march') { if (s % 4 === 0) { bass(root - 12); kick(); } if (s % 4 === 2) { stab(); snare(); } hat(); }
    else if (th.style === 'gallop') { if (s === 0 || s === 4) { bass(root - 12, 1.6); kick(); } if (s === 3 || s === 7) bass(root - 5, .6); if (s % 2 === 1) hat(.04); if (s === 2 || s === 6) snare(); }
    else if (th.style === 'bounce') { if (s % 2 === 0) bass(root - 12 + (s % 4 ? 7 : 0), .7); if (s % 4 === 0) kick(); if (s % 4 === 2) { stab(); snare(); } hat(s % 2 ? .04 : .02); }
    else if (th.style === 'oompah') { if (s % 4 === 0) { bass(root - 12 + (s ? 7 : 0)); kick(); } if (s % 4 === 2) stab(); hat(.02); }
  }
  const M = { th: null, step: 0, next: 0, timer: 0, bpm: 120, playing: false, file: null, src: null, startAt: 0, offset: 0 };
  function synthRun() { clearInterval(M.timer); M.timer = setInterval(() => { const d8 = 60 / M.bpm / 2; while (M.next < ctx.currentTime + .12) { noteStep(M.th, M.step, M.next, d8); M.next += d8; M.step++; } }, 25); }
  function fileRun(offset) { const b = buf[M.file]; const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.connect(mus); s.start(ctx.currentTime + .02, offset % b.duration); M.src = s; M.startAt = ctx.currentTime + .02 - offset; }
  function musicStart(name, bpm) {
    if (!ctx) init(); musicStop(); M.offset = 0;
    mus.gain.cancelScheduledValues(ctx.currentTime); mus.gain.setValueAtTime(musicOn ? musicVol : 0, ctx.currentTime);
    M.playing = true;
    if (buf['m_' + name]) { M.file = 'm_' + name; M.th = null; fileRun(0); return; }   // 錄音版
    const th = THEMES[name]; if (!th) { M.playing = false; return; }
    M.file = null; M.th = th; M.bpm = bpm || th.bpm; M.step = 0; M.next = ctx.currentTime + .08; synthRun();
  }
  function musicStop() { clearInterval(M.timer); M.timer = 0; if (M.src) { M.offset = ctx.currentTime - M.startAt; try { M.src.stop(); } catch (e) {} M.src = null; } M.playing = false; }
  function musicCut() {   // 一刀切掉（已排好的音也靜音），舉手訊號用
    if (!ctx) return; musicStop(); const now = ctx.currentTime; mus.gain.cancelScheduledValues(now); mus.gain.setValueAtTime(mus.gain.value, now); mus.gain.linearRampToValueAtTime(0, now + .03);
    setTimeout(() => { if (!M.playing && ctx) { mus.gain.cancelScheduledValues(ctx.currentTime); mus.gain.setValueAtTime(musicOn ? musicVol : 0, ctx.currentTime + .6); } }, 50);
    stopAmbient();
  }
  function musicResume() {
    if (!ctx || M.playing || (!M.th && !M.file)) return; M.playing = true;
    mus.gain.cancelScheduledValues(ctx.currentTime); mus.gain.setValueAtTime(0, ctx.currentTime); mus.gain.linearRampToValueAtTime(musicOn ? musicVol : 0, ctx.currentTime + .25);
    if (M.file) fileRun(M.offset); else { M.next = ctx.currentTime + .05; synthRun(); }
  }
  function duck(level, sec = .5) { if (!ctx) return; const now = ctx.currentTime; mus.gain.cancelScheduledValues(now); mus.gain.setValueAtTime(mus.gain.value, now); mus.gain.linearRampToValueAtTime(musicOn ? musicVol * level : 0, now + sec); }
  // 一拍一拍帶（拍手節奏用）：在時間 t 排一拍（兩個八分音符），拍長 beatDur
  function musicBeat(name, beat, t, beatDur) { if (!ctx) init(); const th = THEMES[name]; M.th = th; noteStep(th, beat * 2, t, beatDur / 2); noteStep(th, beat * 2 + 1, t + beatDur / 2, beatDur / 2); }

  function setMusic(on) { musicOn = on; if (mus) { mus.gain.cancelScheduledValues(ctx.currentTime); mus.gain.setValueAtTime(on ? musicVol : 0, ctx.currentTime); } }
  function setSfx(on) { sfxOn = on; if (sfxBus) sfxBus.gain.value = on ? 1 : 0; }
  // 天車馬達：移動時一直嗡嗡響
  let mot = null; function motor(v) { if (!ctx) return; if (!mot) { const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = 92; o2.type = 'square'; o2.frequency.value = 139; f.type = 'lowpass'; f.frequency.value = 620; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(sfxBus); o.start(); o2.start(); mot = { g, v: 0 }; } if (mot.v !== v) { mot.v = v; mot.g.gain.setTargetAtTime(v * .07, ctx.currentTime, .04); } }
  return { motor, loaded: () => Object.keys(buf), init, sfx, load, ambient, stopAmbient, music: { start: musicStart, stop: musicStop, cut: musicCut, resume: musicResume, duck, beat: musicBeat, set bpm(v) { M.bpm = v; }, get bpm() { return M.bpm; } }, setMusic, setSfx, get musicOn() { return musicOn; }, get sfxOn() { return sfxOn; }, now: () => (ctx ? ctx.currentTime : 0), get ctx() { return ctx; } };
})();
