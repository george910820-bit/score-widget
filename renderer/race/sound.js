/* 虎尾大賽車 2.0：聲音。每個動作一個聲音；自己的車大聲，別人的車小聲。 */
window.KartSound = (() => {
  'use strict';
  let ctx = null, sfx, mus, noise, on = true, musOn = true; const buf = {};
  (function preload() { const S = window.KART_SAMPLES; if (!S) return; let oc; try { oc = new OfflineAudioContext(1, 44100, 44100); } catch (e) { return; } for (const k in S) { const b = atob(S[k]), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); oc.decodeAudioData(a.buffer).then((x) => { buf[k] = x; }).catch(() => {}); } })();
  // 自己寫的賽車曲：152 拍、16 小節，開網頁時先算好存起來
  (function tune() {
    let oc; const BPM = 152, e8 = 60 / BPM / 2, bars = 16, len = bars * 8 * e8, sr = 32000; try { oc = new OfflineAudioContext(2, Math.round(len * sr), sr); } catch (e) { return; }
    const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, hz = (n) => 440 * Math.pow(2, (N[n[0]] + (n.includes('#') ? 1 : 0) + 12 * (+n.slice(-1) + 1) - 69) / 12), out = oc.createGain(); out.gain.value = .56; out.connect(oc.destination);
    const nb = oc.createBuffer(1, sr, sr), nd = nb.getChannelData(0); let sd = 7; for (let i = 0; i < nd.length; i++) { sd = (sd * 16807) % 2147483647; nd[i] = sd / 1073741823 - 1; }
    const v = (type, f, t, dur, vol, pan = 0, f2) => { const a = oc.createOscillator(), g = oc.createGain(), p = oc.createStereoPanner(); a.type = type; a.frequency.setValueAtTime(f, t); if (f2) a.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.setValueAtTime(vol, t + dur * .55); g.gain.linearRampToValueAtTime(0, t + dur); p.pan.value = pan; a.connect(g).connect(p).connect(out); a.start(t); a.stop(t + dur + .01); };
    const nz = (t, dur, vol, type, f, pan = 0) => { const s = oc.createBufferSource(), q = oc.createBiquadFilter(), g = oc.createGain(), p = oc.createStereoPanner(); s.buffer = nb; q.type = type; q.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); p.pan.value = pan; s.connect(q).connect(g).connect(p).connect(out); s.start(t, (t * 7) % .5, dur + .02); };
    const mel = ['D5 - G5 - B5 - A5 G5', 'E5 - G5 - D5 - - .', 'E5 - G5 - A5 - B5 A5', 'G5 - E5 - D5 - - .', 'D5 - G5 - B5 - A5 G5', 'E5 - G5 - A5 - - .', 'B5 - D6 - B5 A5 G5 E5', 'G5 - - - . . D5 E5', 'B5 - B5 A5 B5 - D6 -', 'A5 - A5 G5 A5 - B5 -', 'G5 - G5 E5 G5 - A5 -', 'D5 E5 G5 A5 B5 - D6 -', 'E6 - D6 - B5 - A5 -', 'G5 - A5 B5 D6 - - .', 'E6 D6 B5 A5 G5 A5 B5 G5', 'A5 - - . D5 E5 F#5 A5'];
    const ch = { G: ['G2', 'D3', 'G4', 'B4', 'D5'], C: ['C3', 'G2', 'G4', 'C5', 'E5'], Am: ['A2', 'E3', 'A4', 'C5', 'E5'], Em: ['E2', 'B2', 'G4', 'B4', 'E5'], D: ['D3', 'A2', 'F#4', 'A4', 'D5'] }, prog = ['G', 'C', 'Am', 'G', 'G', 'Am', 'Em', 'G', 'G', 'D', 'C', 'G', 'C', 'G', 'Em', 'D'];
    mel.forEach((bar, b) => { const t0 = b * 8 * e8, q = bar.split(' '), c = ch[prog[b]]; q.forEach((n, i) => { if (n === '-' || n === '.') return; let k = 1; while (q[i + k] === '-') k++; const t = t0 + i * e8, f = hz(n); v('square', f, t, k * e8 * .92, .085, -.1); v('triangle', f, t, k * e8 * .95, .13, .1); if (b >= 8) v('triangle', f / 2, t, k * e8 * .9, .06, .3); });
      for (let i = 0; i < 8; i++) { const t = t0 + i * e8; v('triangle', hz(c[i % 4 === 2 ? 1 : 0]) * (i % 2 ? 2 : 1), t, e8 * .8, .26); if (i % 2) for (let j = 2; j < 5; j++) v('square', hz(c[j]) / 2, t, e8 * .4, .022, (j - 3) * .5); nz(t, .035, i % 2 ? .11 : .06, 'highpass', 7000, .25); if (i % 4 === 0) v('sine', 150, t, .16, .5, 0, 45); if (i % 4 === 2) { nz(t, .13, .26, 'bandpass', 1900); v('triangle', 210, t, .08, .14, 0, 120); } }
      if (b % 8 === 7) for (let i = 0; i < 4; i++) nz(t0 + (4 + i) * e8, .09, .2, 'bandpass', 1200 + i * 300, -.4 + i * .27); });
    oc.startRendering().then((x) => { buf.m_new = x; }).catch(() => {});
  })();
  const MV = .26;
  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    ctx = new (window.AudioContext || window.webkitAudioContext)(); const cp = ctx.createDynamicsCompressor(); cp.threshold.value = -16; cp.ratio.value = 5; cp.connect(ctx.destination);
    sfx = ctx.createGain(); sfx.gain.value = on ? .9 : 0; sfx.connect(cp); mus = ctx.createGain(); mus.gain.value = musOn ? MV : 0; mus.connect(cp);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  let B = null;   // 這個聲音要接到哪裡（音量＋左右）
  function o(type, f, t, dur, vol, f2, att = .006) { const a = ctx.createOscillator(), g = ctx.createGain(); a.type = type; a.frequency.setValueAtTime(f, t); if (f2) a.frequency.exponentialRampToValueAtTime(f2, t + dur); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + dur); a.connect(g).connect(B); a.start(t); a.stop(t + dur + .05); return a; }
  function n(t, dur, vol, type, f, f2, q, att = .004) { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur); if (q) fl.Q.value = q; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(fl).connect(g).connect(B); s.start(t, Math.random()); s.stop(t + dur + .05); }
  function rec(k, t, vol = 1, rate = 1) { if (!buf[k]) return false; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf[k]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(B); s.start(t); return true; }
  const bell = (f, t, d = .5, v = .16) => { o('sine', f, t, d, v); o('sine', f * 2.76, t, d * .5, v * .3); };
  const S = {
    beep: (t) => { o('square', 440, t, .16, .12); o('sine', 440, t, .2, .2); },
    go: (t) => { o('square', 880, t, .5, .12); o('sine', 880, t, .6, .22); n(t, .5, .12, 'bandpass', 700, 2600, 1); },
    left: (t) => { n(t, .11, .16, 'bandpass', 900, 1700, 1.4); o('triangle', 330, t, .07, .06, 392); },
    right: (t) => { n(t, .11, .16, 'bandpass', 1300, 2500, 1.4); o('triangle', 494, t, .07, .06, 587); },
    start: (t) => { n(t, .5, .3, 'lowpass', 700, 3000); o('sawtooth', 110, t, .45, .13, 330); },
    pad: (t) => { o('sawtooth', 150, t, .38, .15, 520); n(t, .42, .26, 'bandpass', 600, 3400, .9); o('square', 660, t, .09, .05, 990); },
    gold: (t) => { S.pad(t); [1047, 1319, 1568, 2093].forEach((f, i) => bell(f, t + .04 + i * .05, .4, .09)); },
    spark1: (t) => { o('triangle', 880, t, .14, .16, 1320); n(t, .1, .1, 'highpass', 5000); },
    spark2: (t) => { o('triangle', 1175, t, .12, .16, 1760); o('triangle', 1760, t + .07, .2, .14, 2350); n(t, .16, .14, 'highpass', 5000); },
    release: (t) => { n(t, .4, .28, 'bandpass', 500, 2800, 1); o('sawtooth', 180, t, .3, .12, 480); },
    box: (t) => { if (!rec('pop', t, .45, 1.25)) n(t, .12, .4, 'lowpass', 4000, 500); [988, 1319, 1760].forEach((f, i) => o('sine', f, t + .03 + i * .045, .18, .1)); },
    roll: (t, p) => o('square', 700 + (p.k || 0) * 90, t, .035, .07),
    item: (t) => { o('triangle', 784, t, .1, .2); o('triangle', 1175, t + .09, .26, .2); },
    rocket: (t) => { n(t, .4, .3, 'bandpass', 500, 5200, 1.6); o('sawtooth', 300, t, .36, .08, 1600); n(t + .34, .5, .5, 'lowpass', 1800, 160); o('sine', 130, t + .34, .4, .5, 42); },
    fall: (t) => { o('sine', 1750, t, .85, .16, 420, .03); o('triangle', 875, t, .85, .05, 210, .03); },
    slap: (t) => { n(t, .09, .8, 'highpass', 1400); n(t, .16, .6, 'lowpass', 1100, 300); o('sine', 170, t, .16, .5, 60); },
    uncover: (t) => { if (!rec('boing', t, .5, 1.3)) o('sine', 260, t, .25, .2, 640); },
    shield: (t) => { [523, 659, 784, 1047].forEach((f, i) => { o('sine', f, t + i * .06, .7, .12); o('triangle', f * 2, t + i * .06, .35, .04); }); },
    shieldEnd: (t) => { o('sine', 784, t, .12, .1); o('sine', 523, t + .1, .2, .1); },
    block: (t) => { bell(2093, t, .8, .24); bell(3136, t + .03, .6, .12); n(t, .05, .3, 'highpass', 4000); },
    cane: (t) => { [0, .05, .11].forEach((d, i) => { n(t + d, .06, .5, 'bandpass', 1500 + i * 500, null, 2); o('square', 210 - i * 30, t + d, .05, .12); }); },
    land: (t) => { o('sine', 120, t, .2, .4, 50); n(t, .12, .3, 'bandpass', 900, null, 1); S.cane(t + .05); },
    drop: (t) => { o('sine', 340, t, .13, .3, 110); n(t + .06, .22, .3, 'lowpass', 900, 200, 5); o('sine', 190, t + .12, .16, .2, 80); },      // 糖蜜掉下去「啵滋」
    squish: (t) => { [0, .11, .2].forEach((q, i) => { n(t + q, .13, .5, 'bandpass', 700 - i * 150, 220, 5); o('sine', 260 - i * 50, t + q, .12, .3, 90); }); },
    gong: (t) => { if (!rec('gong', t, .9)) [196, 293, 411, 523].forEach((f, i) => o('sine', f, t, 1.6 - i * .2, .2)); o('sine', 147, t, 1.3, .3, 140); n(t, .3, .14, 'bandpass', 2400, 900, 1); },
    dizzy: (t) => { for (let i = 0; i < 4; i++) o('triangle', 900 - i * 110, t + i * .13, .15, .16, 700 - i * 110); },
    clang: (t) => { bell(311, t, .5, .3); bell(466, t, .35, .2); n(t, .09, .7, 'highpass', 1800); o('sine', 110, t, .2, .5, 55); },
    bell: (t) => { bell(1245, t, .28, .2); bell(1480, t + .15, .28, .16); },      // 平交道「噹噹」
    chug: (t) => { for (let i = 0; i < 6; i++) n(t + i * .26 - i * i * .008, .14, .4, 'bandpass', 480 + (i % 2) * 180, 260, 1.2); },
    crush: (t) => { [0, .04, .09, .15].forEach((q, i) => n(t + q, .07, .5, 'bandpass', 1100 + (i % 2) * 900, null, 1.6)); o('sine', 120, t, .22, .5, 50); o('triangle', 523, t + .14, .1, .16); o('triangle', 784, t + .22, .18, .16); },      // 大腳吉普壓過去
    magnet: (t) => { o('sawtooth', 220, t, .26, .12, 1300); o('sine', 660, t + .2, .2, .2, 990); },
    superstart: (t) => { n(t, 1.5, .4, 'bandpass', 500, 4200, 1); o('sawtooth', 90, t, 1.4, .16, 420); },
    horn: (t, p) => { const f = { sugar: 523, towelcar: 587, cane: 494, rocketcar: 659, jeep: 262, drifter: 740, magnet: 440, gold: 880 }[p.k] || 523; for (const q of [0, .16]) { o('square', f, t + q, .12, .1); o('square', f * 1.26, t + q, .12, .08); } if (p.k === 'gold') [1319, 1568, 2093].forEach((z, i) => bell(z, t + .3 + i * .07, .4, .12)); },
    // ---- 開箱 ----
    knock: (t, p) => { const k = p.k || 1; n(t, .08, .7, 'bandpass', 900 + k * 260, 400, 2); o('sine', 150 + k * 25, t, .14, .5, 60); o('square', 330 + k * 70, t, .05, .08); },
    shatter: (t) => { n(t, .35, .8, 'highpass', 1500, 500); n(t, .3, .6, 'lowpass', 900, 200); [0, .05, .11, .18, .26].forEach((q, i) => o('square', 520 - i * 60, t + q, .05, .08)); },
    whistle: (t) => { for (const d of [0, .22]) { o('sawtooth', 587, t + d, .18, .08, null, .02); o('sawtooth', 740, t + d, .18, .08, null, .02); } n(t, .4, .12, 'highpass', 3000); },
    drum: (t, p) => { const k = p.k || 0; o('sine', 170 + k * 6, t, .16, .6, 70); n(t, .06, .35, 'bandpass', 700, 300, 1); if (k % 2) o('square', 1250, t, .04, .05); },
    curtain: (t) => n(t, .8, .4, 'bandpass', 500, 2200, .8, .1),
    tier0: (t) => { [659, 880].forEach((f, i) => { o('triangle', f, t + i * .1, .25, .2); }); },
    tier1: (t) => { [659, 880, 1175].forEach((f, i) => { o('triangle', f, t + i * .09, .28, .2); o('sine', f * 2, t + i * .09, .2, .07); }); },
    tier2: (t) => { [523, 659, 784, 1047, 1319].forEach((f, i) => { o('square', f, t + i * .09, .26, .08); o('triangle', f, t + i * .09, .36, .18); }); [1568, 2093].forEach((f, i) => bell(f, t + .5 + i * .1, .6, .12)); },
    tier3: (t) => { rec('gong', t, .5); rec('cheer', t + .2, .6); [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => { o('square', f, t + i * .1, .3, .08); o('triangle', f, t + i * .1, .5, .18); }); [1047, 1319, 1568].forEach((f) => o('sawtooth', f, t + .7, .9, .06)); for (let i = 0; i < 6; i++) bell(1568 + i * 262, t + .8 + i * .07, .6, .1); },
    parts: (t) => { [0, .08, .16].forEach((q, i) => bell(1400 + i * 260, t + q, .2, .14)); n(t, .05, .2, 'highpass', 4000); },
    coin: (t) => { o('square', 988, t, .07, .1); o('square', 1319, t + .07, .28, .1); },
    nope: (t) => { o('triangle', 220, t, .12, .2); o('triangle', 185, t + .13, .2, .2); },
    'horn:duck': (t) => { for (const q of [0, .22]) { o('sawtooth', 420, t + q, .14, .16, 300); n(t + q, .13, .2, 'bandpass', 1100, 800, 6); } },
    'horn:train': (t) => { S.whistle(t); S.whistle(t + .45); },
    'horn:opera': (t) => { rec('gong', t, .45); [0, .12, .24, .36, .42, .48].forEach((q, i) => { o('sine', 180, t + q, .1, .5, 80); if (i > 2) n(t + q, .08, .3, 'highpass', 5000); }); [784, 880, 1047, 880].forEach((f, i) => o('sawtooth', f, t + .5 + i * .11, .12, .1)); },
    yes: (t) => { o('triangle', 988, t, .09, .18); o('triangle', 1319, t + .08, .2, .2); },
    hop: (t, p) => { const f = [523, 587, 659, 784][p.k || 0]; o('sine', 200, t, .16, .4, 90); o('triangle', f, t + .05, .25, .2); },
    fanfare: (t) => { [[523, 0, .14], [523, .15, .1], [523, .26, .1], [698, .38, .3], [880, .7, .14], [784, .86, .14], [880, 1.02, .14], [1047, 1.18, .7]].forEach(([f, q, l]) => { o('sawtooth', f, t + q, l, .08); o('square', f / 2, t + q, l, .05); o('triangle', f, t + q, l, .14); }); rec('crash', t + 1.18, .4); rec('cheer', t + .9, .7); },
    bump: (t) => o('sine', 420, t, .1, .32, 170),
    pass: (t) => { o('triangle', 1047, t, .1, .15); o('triangle', 1397, t + .08, .18, .15); },
    passed: (t) => { o('triangle', 523, t, .1, .1); o('triangle', 415, t + .09, .16, .1); },
    lap: (t) => { bell(1568, t, .5); bell(1568, t + .16, .7); },
    last: (t) => { [0, .13, .26, .39].forEach((d) => bell(1760, t + d, .5, .18)); [523, 659, 784, 1047].forEach((f, i) => o('square', f, t + .55 + i * .09, .22, .08)); },
    warn: (t) => { for (const d of [0, .42]) { o('sawtooth', 587, t + d, .32, .07, null, .03); o('sawtooth', 740, t + d, .32, .07, null, .03); n(t + d, .32, .05, 'highpass', 3000, null, null, .05); } },   // 五分車汽笛「嗶－嗶－」
    phase: (t) => [659, 784, 1047].forEach((f, i) => { o('square', f, t + i * .08, .2, .07); o('sine', f, t + i * .08, .25, .12); }),
    finish: (t) => { rec('crash', t, .5); rec('cheer', t, .7); [784, 988, 1175, 1568].forEach((f, i) => { o('square', f, t + i * .1, .28, .08); o('sine', f, t + i * .1, .4, .14); }); },
    cheer: (t) => { rec('cheer', t, .35); },
    fire: (t) => { o('sine', 500, t, .3, .05, 1500); n(t + .3, .5, .16, 'lowpass', 1600, 200); n(t + .4, .5, .05, 'highpass', 5000); },
    curb: (t) => { n(t, .04, .22, 'lowpass', 500); o('square', 95, t, .035, .1); },
    tap: (t) => { o('sine', 700, t, .06, .14, 950); }
  };
  // 每個聲音量過最大音量後調整，讓動作聲蓋得過音樂
  const LOUD = { left: 9, right: 9, start: 7, pad: 8, gold: 3.2, spark1: 5, spark2: 3.5, release: 9, box: 1.6, roll: 7, item: 2.7, fall: 3.6, slap: 2.2, uncover: 1.2, shield: 1.9, shieldEnd: 2.6, block: 2.5, cane: 2.5, land: 1.8, bump: 4.5, pass: 3, passed: 3, lap: 2, last: 1.6, warn: 2.8, phase: 2, fire: 2.5, curb: 10, beep: 6, go: 4, tap: 6, drop: 2, squish: 1.6, gong: 1, dizzy: 2.6, clang: 1.3, bell: 1.8, chug: 2, crush: 1.6, magnet: 2.6, superstart: 3, horn: 2.4, yes: 2.4, hop: 1.8, fanfare: 1.6, knock: 1.3, shatter: 1.4, whistle: 2.8, drum: 1.5, curtain: 2, tier0: 2.2, tier1: 2, tier2: 1.6, tier3: 1.1, parts: 2.2, coin: 3, nope: 2.4, 'horn:duck': 2.4, 'horn:train': 2.4, 'horn:opera': 1.4 };
  const lastAt = {}; function play(k, p = {}) { if (!ctx || !on || !S[k] || ctx.state !== 'running') return; if (ctx.currentTime - (lastAt[k] ?? -1) < .045) return; lastAt[k] = ctx.currentTime; const g = ctx.createGain(); g.gain.value = (p.vol ?? 1) * (LOUD[k] || 1); if (ctx.createStereoPanner) { const s = ctx.createStereoPanner(); s.pan.value = p.pan || 0; g.connect(s).connect(sfx); } else g.connect(sfx); B = g; S[k](ctx.currentTime + .005, p); }
  // 一直響的聲音：引擎、甩尾「吱——」
  let eng = null, skid = null;
  function loops() { if (eng || !ctx) return; const a = ctx.createOscillator(), b = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(); a.type = 'sawtooth'; b.type = 'square'; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0; a.connect(f); b.connect(f); f.connect(g).connect(sfx); a.start(); b.start(); eng = { a, b, f, g };
    const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), h = ctx.createGain(); s.buffer = noise; s.loop = true; q.type = 'bandpass'; q.frequency.value = 2300; q.Q.value = 7; h.gain.value = 0; s.connect(q).connect(h).connect(sfx); s.start(); skid = { q, g: h }; }
  function engine(v, hz = 1) { if (!ctx) return; loops(); const t = ctx.currentTime, f = 46 + v * 17 * hz; eng.a.frequency.setTargetAtTime(f, t, .06); eng.b.frequency.setTargetAtTime(f * 1.5, t, .06); eng.f.frequency.setTargetAtTime(260 + v * 110, t, .08); eng.g.gain.setTargetAtTime(v > .05 ? .045 : 0, t, .08); }
  function drift(h) { if (!ctx) return; loops(); const t = ctx.currentTime; skid.g.gain.setTargetAtTime(h > 0 ? .16 : 0, t, .03); skid.q.frequency.setTargetAtTime(h > 1.4 ? 3300 : h > .7 ? 2700 : 2100, t, .03); }
  function quiet() { if (eng) { engine(0); drift(0); } }
  // 背景音樂
  let src = null; function music(play_, rate = 1, which = 'm_new') { const mb = buf[which] || buf.m_race; if (!ctx) return; if (src) { try { src.stop(); } catch (e) {} src = null; } if (!play_ || !mb) return; src = ctx.createBufferSource(); src.buffer = mb; src.loop = true; src.playbackRate.value = rate; src.connect(mus); src.start(); }
  const faster = (r) => { if (src) src.playbackRate.setTargetAtTime(r, ctx.currentTime, .4); };
  const duck = (l) => { if (ctx) mus.gain.setTargetAtTime(musOn ? MV * l : 0, ctx.currentTime, .1); };
  return { init, play, engine, drift, quiet, music, faster, duck, setOn(v) { on = v; if (sfx) sfx.gain.value = v ? .9 : 0; }, setMusic(v) { musOn = v; if (mus) mus.gain.value = v ? MV : 0; }, get on() { return on; }, get ctx() { return ctx; }, suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); }, resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); }, names: Object.keys(S) };
})();
