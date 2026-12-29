/* 虎尾大賽車（加分小工具版）：1～4 位學生＋電腦車。名單、入場券、獎金由小工具（kart.js）決定，這裡只管比賽。把規則（core）、畫面（view、podium）、聲音（sound）接起來 */
{
  'use strict';
  const K = window.KartCore, S = window.KartSound, $ = (i) => document.getElementById(i), CC = KartView.CC, SH = KartView.SH, CARS = K.CARS, CL = Object.keys(CARS);
  const INK = 'stroke="#33222b" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"';
  const ICON = {
    towel: `<svg viewBox="0 0 120 120"><path d="M22 34 Q60 10 98 34 L110 100 Q96 88 82 102 Q64 86 46 102 Q30 88 10 100 Z" fill="#fff" ${INK}/><path d="M20 50 Q60 26 101 50 M18 66 Q60 42 104 66" fill="none" stroke="#ff7fa8" stroke-width="8"/></svg>`,
    shield: `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="47" fill="#ffe680" stroke="#ffb300" stroke-width="10"/><path d="M60 32 L68 51 L88 53 L73 66 L78 86 L60 75 L42 86 L47 66 L32 53 L52 51Z" fill="#fff" ${INK}/></svg>`,
    rocket: `<svg viewBox="0 0 120 120"><g transform="rotate(-38 60 60)"><path d="M6 60 Q18 46 30 52 L30 68 Q18 74 6 60Z" fill="#ff8a1f" ${INK}/><path d="M30 44 L82 44 Q104 48 114 60 Q104 72 82 76 L30 76Z" fill="#fff" ${INK}/><circle cx="78" cy="60" r="9" fill="#7fd0ff" ${INK}/><path d="M40 44 L22 28 L58 44 M40 76 L22 92 L58 76" fill="#ff5a4f" ${INK}/></g></svg>`,
    syrup: `<svg viewBox="0 0 120 120"><ellipse cx="60" cy="98" rx="46" ry="14" fill="#8a4a1a" ${INK}/><path d="M60 10 Q90 48 90 68 A30 28 0 0 1 30 68 Q30 48 60 10Z" fill="#b8662a" ${INK}/><path d="M44 66 Q46 82 60 84" fill="none" stroke="#ffd9a0" stroke-width="7" stroke-linecap="round"/></svg>`,
    gong: `<svg viewBox="0 0 120 120"><path d="M14 112 V14 H106 V112" fill="none" stroke="#33222b" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 112 V14 H106 V112" fill="none" stroke="#e8503f" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M42 16 V34 M78 16 V34" ${INK}/><circle cx="60" cy="64" r="34" fill="#ffc21a" ${INK}/><circle cx="60" cy="64" r="15" fill="#ffe680" stroke="#d98a00" stroke-width="5"/></svg>`,
    none: `<svg viewBox="0 0 120 120"><rect x="24" y="24" width="72" height="72" rx="16" fill="none" stroke="#cfc6cb" stroke-width="7" stroke-dasharray="14 12"/></svg>`
  };
  const DOLL = { bear: '小熊', bunny: '兔子', cat: '貓咪', pig: '小豬', frog: '青蛙', chick: '小雞', panda: '貓熊', dog: '小狗', unicorn: '獨角獸', mouse: '老鼠' }, DL = Object.keys(DOLL);
  const ARROW = '<svg viewBox="-52 -52 104 104"><path d="M44 0 L2 38 L2 16 L-42 16 L-42 -16 L2 -16 L2 -38 Z" fill="#fff" stroke="#33222b" stroke-width="7" stroke-linejoin="round"/></svg>';
  const T = K.TRACK, V = KartView.create($('c'), T, K.at), PD = KartPodium(V, (k, n) => S.play(k, { k: n }));
  // 鍵盤：每人三個鍵＝左、右、用道具
  const KEYS = [{ KeyA: -1, KeyD: 1, KeyW: 0 }, { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 0 }, { KeyJ: -1, KeyL: 1, KeyI: 0 }, { Numpad4: -1, Numpad6: 1, Numpad8: 0, Digit4: -1, Digit6: 1, Digit8: 0 }], KN = [['A', 'D', 'W'], ['←', '→', '↑'], ['J', 'L', 'I'], ['4', '6', '8']];

  // ---------- 設定 ----------
  const post = (ev, m) => parent.postMessage({ src: 'race', ev, ...m }, '*');
  const set = { bots: 2, level: 'slow', laps: '5', items: 'all', use: 'auto', mode: 'garage', warm: '1', hint: '1', tune: 'm_new', voice: '1', cam: 'near', calm: matchMedia('(prefers-reduced-motion:reduce)').matches ? '1' : '0', snd: 1 };
  let all = [], seats = [], info = { prize: {}, cost: 2 }, warn = '';                // all：這一組的學生；seats：這場要比的
  const kid = (i) => all.find((s) => s.id === seats[i]);
  const save = () => { const { snd, ...x } = set; post('set', { set: x }); }, esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const nameOf = (i) => (kid(i) || {}).name || `${i + 1} 號`, fair = () => set.mode === 'fair' || seats.length + +set.bots === 2;
  const cars = (s) => CL.filter((k) => !CARS[k].lv || s.own.includes('car:' + k));
  function paint() {
    set.bots = Math.max(0, Math.min(+set.bots, 4 - Math.max(1, seats.length)));
    $('bots').innerHTML = [0, 1, 2, 3].slice(0, 5 - Math.max(1, seats.length)).map((n) => `<button data-b="${n}" aria-pressed="${n === set.bots}">${n}</button>`).join('');
    document.querySelectorAll('.seg[data-k]').forEach((g) => g.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(set[g.dataset.k]) === b.dataset.v)));
    $('roll').innerHTML = all.map((s) => `<button data-add="${esc(s.id)}" aria-pressed="${seats.includes(s.id)}">${esc(s.name)}<small>${s.tickets} 張</small></button>`).join('');
    $('cheer').innerHTML = seats.map((_, i) => { const p = kid(i); return `<button data-c="${i}" aria-pressed="${p.cheer > 0}">${SH[i]} ${esc(p.name)}：${p.cheer ? '加 ' + p.cheer : '不加'}</button>`; }).join('');
    const n = seats.length, pz = info.prize[n], poor = n > 1 ? seats.map((_, i) => kid(i)).filter((s) => s.tickets < info.cost) : [];
    $('mNote').classList.toggle('bad', !!(warn || poor.length));
    $('mNote').textContent = warn || (!n ? '點名字，選 1～4 位學生。' : poor.length ? `${poor.map((s) => s.name).join('、')} 的入場券不夠，比賽每人要 ${info.cost} 張。` : n === 1 ? '1 個人是練習：不用入場券，也沒有獎金。' : `每人 ${info.cost} 張入場券。獎金：${pz.map((v, i) => `第 ${i + 1} 名 ${v} 點`).join('、')}。`) + (n && !warn && fair() && n + set.bots > 1 ? '這場是公平賽，特長關掉。' : '');
    $('bGo').textContent = n > 1 ? '開始比賽' : '開始練習'; $('bGo').disabled = !n;
  }
  function cards() {
    const g = $('kids'); g.style.setProperty('--n', Math.max(1, seats.length)); g.dataset.n = seats.length;
    g.innerHTML = seats.map((_, i) => { const p = kid(i); return `<div class="kid" style="--mc:${CC[i]}"><header><b>${SH[i]}</b><strong>${esc(p.name)}</strong><button data-rm="${i}" aria-label="${esc(p.name)} 不參加">✕</button></header><img src="${V.thumb(p.car, p.doll, i)}" alt=""><div class="sel"><button data-i="${i}" data-w="car" data-s="-1" aria-label="上一台車">◀</button><div><b>${CARS[p.car].n}</b><span>${fair() ? K.LEVEL[CARS[p.car].lv] : CARS[p.car].say}</span></div><button data-i="${i}" data-w="car" data-s="1" aria-label="下一台車">▶</button></div><div class="sel"><button data-i="${i}" data-w="doll" data-s="-1" aria-label="上一個車手">◀</button><div><b>${DOLL[p.doll] || '小熊'}</b></div><button data-i="${i}" data-w="doll" data-s="1" aria-label="下一個車手">▶</button></div><button class="gr" data-gr="${i}">車庫${p.gift ? '，送 1 箱' : ''}</button></div>`; }).join('');
  }
  const refresh = () => { warn = ''; paint(); cards(); };
  $('roll').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; S.init(); const id = b.dataset.add; if (seats.includes(id)) seats = seats.filter((x) => x !== id); else if (seats.length < 4) seats.push(id); else { S.play('nope'); warn = '最多 4 位學生。'; paint(); return; } S.play('tap'); post('seats', { ids: seats }); refresh(); };
  $('kids').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; S.init();
    if (b.dataset.rm) { seats.splice(+b.dataset.rm, 1); S.play('tap'); post('seats', { ids: seats }); refresh(); return; }
    if (b.dataset.gr) { post('garage', { id: kid(+b.dataset.gr).id }); return; }
    const p = kid(+b.dataset.i), isCar = b.dataset.w === 'car', L = isCar ? cars(p) : DL, k = isCar ? 'car' : 'doll'; p[k] = L[(L.indexOf(p[k]) + +b.dataset.s + L.length) % L.length]; post('kid', { id: p.id, k, v: p[k] });
    if (isCar) setTimeout(() => S.play('horn', { k: p.car }), 40); else S.play('tap'); const at = `[data-i="${b.dataset.i}"][data-w="${b.dataset.w}"][data-s="${b.dataset.s}"]`; refresh(); const n = document.querySelector('#kids ' + at); n && n.focus({ preventScroll: true });
  });
  document.querySelectorAll('.seg[data-k]').forEach((g) => g.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; S.init(); set[g.dataset.k] = b.dataset.v; S.play('tap'); save(); refresh(); if (g.dataset.k === 'tune') { S.music(true, 1, set.tune); S.duck(1); clearTimeout(g.t); g.t = setTimeout(() => { if (st === 'menu') S.music(false); }, 9000); } }));
  $('bots').onclick = (e) => { const b = e.target.closest('button'); if (b) { set.bots = +b.dataset.b; S.init(); S.play('tap'); save(); refresh(); } };
  $('cheer').onclick = (e) => { const b = e.target.closest('button'); if (b) { const p = kid(+b.dataset.c); p.cheer = (p.cheer + 1) % 4; post('kid', { id: p.id, k: 'cheer', v: p.cheer }); S.play('tap'); refresh(); } };
  { const chev = (c, r) => `<svg viewBox="0 0 76 52"><rect x="3" y="3" width="70" height="46" rx="12" fill="${c}" stroke="#33222b" stroke-width="5"/><path d="${r ? 'M56 26 L34 42 L34 33 L18 33 L18 19 L34 19 L34 10Z' : 'M20 26 L42 42 L42 33 L58 33 L58 19 L42 19 L42 10Z'}" fill="#fff" stroke="#33222b" stroke-width="4" stroke-linejoin="round"/></svg>`; $('how').innerHTML = `<div>${chev('#ffb04d')}<b>按橘色，靠橘邊</b><span>按紫色，靠紫邊。油門會自己踩。</span></div><div><svg viewBox="0 0 76 52"><rect x="3" y="3" width="70" height="46" rx="12" fill="#9a5cff" stroke="#33222b" stroke-width="5"/><path d="M16 38 L30 26 L16 14 M36 38 L50 26 L36 14" fill="none" stroke="#fff" stroke-width="8" stroke-linejoin="round" stroke-linecap="round"/></svg><b>開過箭頭會加速</b><span>箭頭會左右輪流出現。</span></div><div><svg viewBox="0 0 76 52"><path d="M8 46 Q10 10 66 10" fill="none" stroke="#6d7280" stroke-width="22"/><path d="M19 48 Q22 20 68 20" fill="none" stroke="#5ff3e4" stroke-width="6"/><circle cx="24" cy="24" r="7" fill="#ff8a1f" stroke="#33222b" stroke-width="3"/></svg><b>彎道按住紫色甩尾</b><span>冒出火花再放開，會往前衝。</span></div>`; $('kit').innerHTML = [['rocket', '往前衝'], ['shield', '擋掉一次'], ['towel', '蓋住前一台'], ['syrup', '留給後面的車'], ['gong', '前面的車都變慢']].map(([k, t]) => `<div>${ICON[k]}<span><b>${K.ITEM[k]}</b>${t}</span></div>`).join(''); }

  // ---------- 介面 ----------
  const svgS = (on) => `<svg viewBox="0 0 24 24" fill="none" stroke="#33222b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="#ffd02e"/>${on ? '<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>' : '<path d="M17 9l5 6M22 9l-5 6"/>'}</svg>`;
  $('bPause').innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 4v16M17 4v16" stroke="#33222b" stroke-width="5" stroke-linecap="round"/></svg>';
  const snd = (v) => { set.snd = v ? 1 : 0; S.setOn(!!v); S.setMusic(!!v); $('bSnd').innerHTML = svgS(v); }; snd(set.snd); $('bSnd').onclick = () => { S.init(); snd(!set.snd); };
  const camera = (v) => { set.cam = v; V.setFull(v === 'full'); $('bCam').innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="#33222b" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round">${v === 'full' ? '<path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5"/><circle cx="12" cy="12" r="2.6" fill="#ffd02e"/>' : '<circle cx="11" cy="11" r="7" fill="#ffd02e"/><path d="M16.5 16.5L21 21M8 11h6M11 8v6"/>'}</svg>`; $('bCam').title = v === 'full' ? '現在：看全部賽道' : '現在：跟著車'; };
  $('bCam').onclick = () => { S.play('tap'); camera(set.cam === 'full' ? 'near' : 'full'); save(); };
  $('bExit').onclick = () => post('esc');
  const say = (t) => { if (set.voice !== '1' || !set.snd || !window.speechSynthesis) return; try { const L = speechSynthesis.getVoices(), v = L.find((x) => /zh[-_]TW/i.test(x.lang)) || L.find((x) => /^zh/i.test(x.lang)); if (!v) return; const u = new SpeechSynthesisUtterance(t); u.voice = v; u.lang = v.lang; u.rate = 1.05; u.pitch = 1.15; S.duck(.35); u.onend = u.onerror = () => { if (st !== 'pause') S.duck(1); }; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {} }; try { speechSynthesis.getVoices(); } catch (e) {}
  const show = (id) => ['menu', 'pause', 'over'].forEach((k) => { $(k).hidden = k !== id; });
  const pop = (txt, p, c) => { if (!p) return; const q = V.project(p.x, 1.5, p.z), e = document.createElement('div'); e.className = 'pop'; e.textContent = txt; e.style.left = Math.max(80, Math.min(innerWidth - 80, q.x)) + 'px'; e.style.top = q.y + 'px'; if (kn > 2) e.style.fontSize = 'clamp(18px,3.4vh,30px)'; if (c) e.style.color = c; $('pops').append(e); setTimeout(() => e.remove(), 950); while ($('pops').children.length > 2 + kn * 2) $('pops').firstChild.remove(); };
  let bT = 0; const banner = (a, b, sec = 2.4) => { const e = $('banner'); e.innerHTML = `<b>${esc(a)}</b><span>${esc(b || '')}</span>`; e.hidden = false; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); bT = sec; };
  const count = (t, c) => { const e = $('cnt'); e.hidden = !t; if (!t) return; e.textContent = t; e.style.color = c; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); };

  // ---------- 狀態 ----------
  let st = 'menu', G = null, prev = null, acc = 0, cntT = 0, cntN = 0, slowmo = 0, clock = 0, overT = 0, bumpT = 0, soon = '', bellT = 0, gongT = 0, warmN = 0, warmT = 0, kn = 0, P = [], off = [0, 0, 0, 0], fps = { n: 0, t: 0, bad: 0 };
  function deck() {   // 每位學生一組：橘色鈕、名牌、紫色鈕
    const D = $('deck'); D.style.setProperty('--n', kn); D.dataset.n = kn;
    D.innerHTML = seats.map((_, i) => `<div class="pad" style="--mc:${CC[i]}"><button class="dir" data-p="${i}" data-d="-1" aria-label="${esc(nameOf(i))} 靠橘邊">${ARROW}<small>靠橘邊</small><kbd>${KN[i][0]}</kbd><span class="tip" hidden></span></button><div class="card"><div class="nm">${SH[i]} ${esc(nameOf(i))}</div><div class="rk"></div><button class="item" data-p="${i}" aria-label="${esc(nameOf(i))} 用道具或按喇叭"></button><div class="ok" hidden><svg viewBox="0 0 24 24"><path d="M4 13l5 5L20 6" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></svg></div></div><button class="dir" data-p="${i}" data-d="1" aria-label="${esc(nameOf(i))} 靠紫邊">${ARROW}<small>靠紫邊</small><kbd>${KN[i][1]}</kbd><span class="tip" hidden></span></button></div>`).join('');
    P = [...D.children].map((el, i) => ({ i, el, L: el.children[0], R: el.children[2], rk: el.querySelector('.rk'), item: el.querySelector('.item'), ok: el.querySelector('.ok'), src: new Map(), early: -9, ang: 0, last: '', rollK: 0, rollT: 0, curbT: 0, passT: 0, tip: '', want: 0, asked: 0, hit: 0, miss: 0, warm: [], done: false, t0: 0 }));
    const n = G.cars.length; $('strip').innerHTML = G.cars.map((c, i) => { const y = n === 1 ? 50 : 19 + i * 61.8 / (n - 1); return `<i style="top:${y}%"></i><u class="${i < kn ? 'me' : ''}" id="mk${i}" style="top:${y}%;background:${CC[i]}">${SH[i]}</u>`; }).join('') + '<svg viewBox="0 0 30 30"><path d="M5 2v26" stroke="#33222b" stroke-width="3.4" stroke-linecap="round"/><path d="M6 4h20v13H6z" fill="#fff" stroke="#33222b" stroke-width="2.6"/><path d="M7 5h6v6H7zM19 5h6v6h-6zM13 11h6v5h-6z" fill="#33222b"/></svg>';
  }
  const dir = (p) => { let d = 0; for (const v of p.src.values()) d = v; return d; }, lamp = (p) => { const d = dir(p); p.L.classList.toggle('on', d < 0); p.R.classList.toggle('on', d > 0); };
  const live = () => st === 'race' || st === 'count' || st === 'warm';
  function press(p, id, d) { if (!p || !live() || p.src.get(id) === d) return; p.src.delete(id); p.src.set(id, d); lamp(p); pressed(p, d); }
  const lift = (p, id) => { if (p && p.src.delete(id)) lamp(p); };
  function pressed(p, d) {
    if (p.want) { if (d === p.want) p.hit++; else p.miss++; p.want = 0; }                              // 有提示時的第一下，按對還是按錯
    if (st === 'count') { p.early = clock; S.play(d < 0 ? 'left' : 'right', { vol: .6 }); } else if (st === 'race') { if (G.time <= .6) G.startBoost(p.i); }
    else if (st === 'warm' && !p.done && warmN < 2) { const want = warmN ? 1 : -1, first = p.warm[warmN] === undefined; if (first) p.warm[warmN] = { ok: d === want, t: +Math.max(0, clock - warmT).toFixed(1) }; if (d === want) { p.done = true; p.ok.hidden = false; off[p.i] = 0; p.shift = want; S.play('yes'); setTip(p, '', ''); } else S.play('nope'); }
  }
  addEventListener('keydown', (e) => {
    if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; const c = e.code;
    if (c === 'Escape' || c === 'KeyP') { if (live()) pause(); else if (st === 'pause') back(); else if (c === 'Escape') post('esc'); return; }
    if (!live()) return; if (c === 'KeyC') { $('bCam').click(); return; } if (c === 'Space') { e.preventDefault(); return; }
    let i = KEYS.findIndex((k, q) => q < kn && c in k); let m = KEYS[i]; if (i < 0 && kn === 1 && c in KEYS[1]) { i = 0; m = KEYS[1]; } if (i < 0) return; e.preventDefault(); if (e.repeat) return;
    if (m[c]) press(P[i], c, m[c]); else useNow(i);
  });
  addEventListener('keyup', (e) => P.forEach((p) => lift(p, e.code)));
  // 觸控：手指在自己的兩顆鈕之間滑動也算
  const under = (e) => { const r = document.elementFromPoint(e.clientX, e.clientY); return r && r.closest('.dir'); }, fing = new Map();
  $('deck').addEventListener('pointerdown', (e) => { const b = under(e); if (b) { e.preventDefault(); const p = P[+b.dataset.p]; fing.set(e.pointerId, p); press(p, 'f' + e.pointerId, +b.dataset.d); } });
  addEventListener('pointermove', (e) => { const p = fing.get(e.pointerId); if (!p) return; const b = under(e); if (b && +b.dataset.p === p.i) press(p, 'f' + e.pointerId, +b.dataset.d); });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (e) => { lift(fing.get(e.pointerId), 'f' + e.pointerId); fing.delete(e.pointerId); });
  const clear = () => { fing.clear(); P.forEach((p) => { p.src.clear(); lamp(p); }); };
  addEventListener('contextmenu', (e) => { if (e.target.closest('#deck')) e.preventDefault(); });
  // 有道具就用道具；沒有道具就是按喇叭
  const honk = [0, 0, 0, 0], useNow = (i) => { if (!G || (st !== 'race' && st !== 'count' && st !== 'warm')) return; const c = G.cars[i]; if (st === 'race' && c.it) { c.use = true; return; } if (clock - honk[i] < 1.4) return; honk[i] = clock; const h = (kid(i) || { eq: {} }).eq.horn; if (h) S.play(h, { vol: .7 }); else S.play('horn', { k: c.car, vol: .7 }); }; $('deck').addEventListener('click', (e) => { const b = e.target.closest('.item'); if (b) useNow(+b.dataset.p); });
  addEventListener('blur', clear);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clear(); if (live()) pause(); S.suspend(); } else S.resume(); });

  const layout = () => { const w = innerWidth, h = innerHeight; if (!w || !h) return; let f = { x: 0, y: 0, w, h }; if (!$('hud').hidden) { const a = $('strip').getBoundingClientRect(), b = $('deck').getBoundingClientRect(); f = { x: 0, y: a.bottom + 4, w, h: Math.max(90, b.top - a.bottom - 8) }; } V.resize(w, h, f); if (!$('over').hidden) { const r = $('res').getBoundingClientRect(); PD.resize(w, h, r.left > 60 ? { x: 0, y: 0, w: r.left, h } : { x: 0, y: 0, w, h: Math.max(120, r.top) }); } };
  addEventListener('resize', layout);
  const snap = () => { prev = { s: G.cars.map((c) => c.s), d: G.cars.map((c) => c.d) }; }, shuf = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function mk(demo) {
    const n = seats.length, used = seats.map((_, i) => kid(i)), bc = shuf(CL.filter((k) => !used.some((p) => p.car === k))), bd = shuf(DL.filter((k) => !used.some((p) => p.doll === k)));
    const L = used.map((p, i) => ({ name: nameOf(i), car: p.car, driver: p.doll, auto: set.use === 'auto', ...(demo ? { bot: 'norm' } : {}) })); const b = demo ? 4 - n : set.bots; for (let i = 0; i < b; i++) L.push({ name: '電腦', bot: demo ? 'good' : set.level, car: bc[i], driver: bd[i] }); return L;
  }
  const seed = () => Math.random() * 1e6 | 0;
  function demo() { V.setFull(false); G = K.create({ cars: mk(true), laps: 5, items: 'all', seed: seed() }); V.reset(G, []); snap(); acc = 0; }
  const gear = (p) => ({ smoke: p.eq.smoke ? Loot.BY[p.eq.smoke].c : null, flag: p.eq.flag ? p.eq.flag.slice(5) : '' });
  let asked = false, begun = false;                                                  // begun：已經喊 GO
  function ask() { if (asked || !seats.length) return; S.init(); asked = true; post('start', { ids: seats, laps: +set.laps, items: set.items, fair: fair(), bots: set.bots, use: set.use }); }
  function start() {
    begun = false;
    S.init(); try { speechSynthesis.cancel(); } catch (e) {} kn = seats.length; const cars = mk(false); G = K.create({ cars, laps: +set.laps, items: set.items, seed: seed(), fair: fair(), fast: cars.map((c, i) => i < kn ? kid(i).cheer * .01 : 0) }); G.goal = G.laps * G.L; G.items = set.items; V.calm = set.calm === '1'; V.reset(G, P0(kn), seats.map((_, i) => gear(kid(i)))); snap(); deck(); show(''); $('hud').hidden = false; soon = ''; $('gong').hidden = true; camera(set.cam); document.activeElement && document.activeElement.blur(); clear(); layout();
    slowmo = 0; acc = 0; bT = 0; off = [0, 0, 0, 0]; overT = 0; $('banner').hidden = true; $('pops').innerHTML = ''; count(''); fps = { n: 0, t: 0, bad: 0 }; S.music(false); S.quiet(); hudTick();
    if (set.warm === '1') { st = 'warm'; warmN = -1; warmNext(); } else ready();
  }
  const P0 = (n) => [...Array(n).keys()];
  function warmNext() {   // 開始前按按看：先橘再紫，全部人按對才往下
    warmN++; P.forEach((p) => { p.done = false; p.ok.hidden = true; p.shift = 0; }); if (warmN >= 2) return ready(); warmT = clock + .1; const o = warmN === 0; banner(o ? '大家按橘色！' : '換按紫色！', o ? '車子會靠橘邊' : '車子會靠紫邊', 999); say(o ? '大家按橘色' : '換按紫色'); $('bSkip').hidden = false; P.forEach((p) => setTip(p, o ? '按這顆' : '', o ? '' : '按這顆'));
  }
  $('bSkip').onclick = () => { if (st === 'warm') { warmN = 2; ready(); } };
  function ready() { st = 'count'; $('bSkip').hidden = true; P.forEach((p) => { p.ok.hidden = true; p.shift = 0; setTip(p, '', ''); p.src.clear(); lamp(p); }); cntT = .9; cntN = 4; banner('準備出發', fair() && G.cars.length > 1 ? '公平賽，車子只是造型' : '看到 GO 就按一下，會衝更快', 2.6); }
  let was = ''; function pause() { if (!live()) return; was = st; st = 'pause'; clear(); S.quiet(); S.duck(.25); show('pause'); $('bBack').focus({ preventScroll: true }); }
  function back() { st = was; show(''); S.init(); S.duck(1); clear(); }
  function menu() { st = 'menu'; S.music(false); S.quiet(); $('hud').hidden = true; count(''); show('menu'); refresh(); demo(); layout(); }
  $('bGo').onclick = $('bAgain').onclick = ask; $('bPause').onclick = pause; $('bBack').onclick = back; $('bMenu').onclick = menu;
  // 結束這場：還沒喊 GO 就退入場券；已經開跑就照目前的樣子算完名次
  $('bQuit').onclick = () => { if (begun && was === 'race' && kn > 1) { S.duck(1); finish(); } else { post('cancel'); menu(); } };

  // ---------- 規則事件 → 聲音、文字 ----------
  const WHY = { towel: '啪！被蓋住了', cane: '壓到甘蔗！', syrup: '踩到糖蜜！', gong: '頭昏昏～', train: '撞到五分車！' }, HIT = { towel: ['slap', .3], cane: ['cane', .18], syrup: ['squish', .22], gong: ['dizzy', 0], train: ['clang', .25] };
  function on(e) {
    V.event(e); const me = e.i >= 0 && e.i < kn, p = e.i >= 0 ? V.carPos(e.i) : null, U = me ? P[e.i] : null; if (st !== 'race') return;
    const big = kn > 2 ? .75 : kn > 1 ? .88 : 1, pan = p ? Math.max(-.7, Math.min(.7, (p.x - V.view.cx) / 12)) : 0, s = (k, v = 1, bv = .2) => { const vol = me || e.i < 0 ? v * big : bv; if (vol > 0) S.play(k, { vol, pan: kn > 1 ? pan : pan * .4 }); };
    switch (e.t) {
      case 'steer': if (me) S.play(e.k < 0 ? 'left' : 'right', { pan: kn > 1 ? (e.i / (kn - 1) - .5) * 1.2 : e.k * .5, vol: .8 * big }); break;
      case 'start': s(e.pk ? 'superstart' : 'start', 1, .12); if (me) pop(e.pk ? '超級起跑！' : '起跑加速！', p, '#ffe04a'); break;
      case 'pad': s(e.gold ? 'gold' : 'pad', 1, .14); if (e.pk) s('magnet', 1, .15); if (me) pop(e.pk ? '吸到了！' : e.gold ? '金色加速！' : '加速！', p, e.gold ? '#ffe04a' : '#fff'); break;
      case 'spark': s('spark' + e.lv, 1, 0); break;
      case 'release': s('release', 1, .12); if (me) pop(e.pk ? '特長甩尾！' : e.lv === 2 ? '大甩尾！' : '甩尾加速！', p, e.lv === 2 ? '#ffb04d' : '#8fd0ff'); break;
      case 'box': if (!e.full) s('box', 1, .15); else if (me) s('box', .5); break;
      case 'item': s('item', 1, 0); break;
      case 'rocket': s('rocket', 1, .25); if (me) pop('火箭！', p, '#ff8f7f'); break;
      case 'shield': s('shield', 1, .2); if (me) pop('金光護體！', p, '#ffe04a'); break;
      case 'shieldEnd': s('shieldEnd', .8, 0); break;
      case 'towel': S.play('fall', { vol: e.to < kn ? 1 : me ? .7 : .2 }); break;                         // 毛巾從天上掉下來，不說是誰用的
      case 'syrup': s('drop', 1, .2); if (me) pop('留下糖蜜！', p, '#ffc48a'); break;
      case 'gong': S.play('gong', { vol: me || e.to.some((x) => x < kn) ? 1 : .6 }); gongT = 1.1; { const g = $('gong'); g.hidden = false; g.classList.remove('in'); void g.offsetWidth; g.classList.add('in'); } break;
      case 'crush': s('crush', 1, .25); if (me) pop(e.kind === 'cane' ? '壓過去！' : '撞開！', p, '#d9f08a'); break;
      case 'hit': s(HIT[e.why][0], 1, HIT[e.why][1]); if (me) pop(WHY[e.why], p, '#ffd0da'); break;
      case 'block': s('block', 1, .3); if (me) pop('擋住了！', p, '#ffe04a'); break;
      case 'ok': if (me && e.why === 'towel') s('uncover', 1); break;
      case 'bump': if ((me || e.b < kn) && clock - bumpT > 1.2) { bumpT = clock; S.play('bump', { vol: .7 }); } break;
      case 'pass': if (me && clock - U.passT > 1) { U.passT = clock; s('pass', .8); } break;
      case 'passed': if (me && kn === 1 && clock - U.passT > .7) { U.passT = clock; s('passed', .8); } break;
      case 'lap': if (me && !e.last) s('lap'); break;
      case 'warn': soon = e.ph.id; S.play('warn'); banner(e.ph.say, e.ph.sub, 3.4); if (e.ph.id !== 'last') say(e.ph.say); break;
      case 'phase': soon = ''; S.play('phase'); if (e.ph.train) S.play('chug', { vol: .8 }); if (e.ph.id === 'last') { S.faster(1.12); S.play('last'); say('最後一圈'); } break;
      case 'finish': if (me) { s('finish'); banner(`${nameOf(e.i)}　第 ${e.place} 名！`, `${G.cars[e.i].fin.toFixed(1)} 秒`, 3); if (e.place === 1) { slowmo = set.calm === '1' ? 0 : .5; say(`${nameOf(e.i)}，第一名`); } } else { S.play('cheer', { vol: .4 }); if (e.place === 1) banner('第一台到終點了', '繼續開，跑完都有獎', 2.4); } break;
    }
  }
  const RL = ['rocket', 'shield', 'towel', 'syrup', 'gong'];
  function hudTick() {
    const n = Math.min(G.laps, G.phaseNo); $('lap').innerHTML = G.cars.slice(0, kn).every((c) => c.fin) ? '<b>完賽</b>' : `第 <b>${n}</b> 圈<small>／${G.laps}</small>`;
    G.cars.forEach((k, i) => { const f = Math.max(0, Math.min(1, k.s / (G.laps * G.L))); $('mk' + i).style.left = `calc(18px + (100% - 62px) * ${f.toFixed(4)})`; });
    P.forEach((p) => { const c = G.cars[p.i], r = st === 'warm' ? '' : c.fin ? `第 ${c.place} 名` : G.cars.length > 1 ? `第 ${c.rank || 1} 名` : '練習'; if (p.rk.textContent !== r) p.rk.textContent = r;
      if (c.roll > 0) { const L = RL.filter((x) => set.items === 'all' || x === 'rocket' || x === 'shield'), i = p.rollK % L.length, key = 'r' + i; if (p.last !== key) { p.last = key; p.item.className = 'item roll'; p.item.innerHTML = ICON[L[i]] + '<span>轉轉轉</span>'; } }
      else { const key = c.it || 'none'; if (p.last !== key) { p.last = key; p.item.className = 'item' + (c.it ? ' got' : ''); p.item.innerHTML = ICON[key] + `<span>${c.it ? (c.auto ? K.ITEM[c.it] : `按我或 ${KN[p.i][2]}`) : set.items === 'off' ? '沒有道具' : '道具'}</span>`; } } });
  }
  function setTip(p, L, R) { const key = L + '|' + R; if (p.tip === key) return; p.tip = key; for (const [b, t] of [[p.L, L], [p.R, R]]) { const s = b.querySelector('.tip'); s.textContent = t; s.hidden = !t; b.classList.toggle('hint', !!t); } }
  function hints() {   // 提醒什麼時候按哪一顆；順便記下「有提示時第一下按對了嗎」
    P.forEach((p) => { const c = G.cars[p.i], f = c.s / G.L; let L = '', R = '', w = 0; if (!c.fin && c.s < G.L * (+set.hint + .02)) {
      const u = ((f % 1) + 1) % 1, z = T.zones.find((q) => u >= q.a - .012 && u < q.b), nx = T.pads.map(([pf, pd]) => ({ pd, sec: ((pf - u + 1) % 1) * G.L / K.V })).sort((a, b) => a.sec - b.sec)[0];
      if (z) { R = c.h > G.R.dr1 ? '放開就衝！' : '按住甩尾'; w = c.h > 0 ? 0 : 1; } else if (nx.sec < 2 && Math.abs(c.d - nx.pd) > G.R.padHit - .1) { if (nx.pd < 0) { L = '去吃箭頭'; w = -1; } else { R = '去吃箭頭'; w = 1; } } }
      const key = L + '|' + R; if (key !== p.tip && w && dir(p) !== w) { p.want = w; p.asked++; } if (!L && !R) p.want = 0; setTip(p, L, R); });
  }

  // ---------- 主迴圈 ----------
  let last = performance.now();
  const turn = (p, a) => { p.L.firstElementChild.style.transform = `rotate(${a}rad)`; p.R.firstElementChild.style.transform = `rotate(${a + Math.PI}rad)`; };
  const HZ = { jeep: .72, rocketcar: 1.1, drifter: 1.2, gold: 1.32, magnet: .9 };
  function loop(now) {
    requestAnimationFrame(loop); const raw = (now - last) / 1000, dt = Math.min(.1, raw); last = now; if (document.hidden) return; clock += dt;
    if (st === 'over') { PD.draw(dt); return; } if (st === 'pause') { V.draw(0, 1, prev, { items: set.items, off }); return; }
    // 太慢就自動降畫質
    if (st === 'race' && raw < .5) { fps.n++; fps.t += raw; if (raw > .024) fps.bad += raw; else fps.bad = Math.max(0, fps.bad - raw * .7); if (fps.bad > 1.6 && V.ratio > .5) { V.setRatio(Math.max(.5, V.ratio * .8)); fps.bad = 0; } }
    if (st === 'warm') { P.forEach((p) => { const w = p.shift ? p.shift * .55 : dir(p) * .4; off[p.i] += (w - off[p.i]) * Math.min(1, dt * 7); G.cars[p.i].dir = dir(p) || (p.shift && Math.abs(w - off[p.i]) > .06 ? p.shift : 0); }); if (P.every((p) => p.done)) { overT += dt; if (overT > .9) { overT = 0; warmNext(); } } }
    else if (st === 'count') {
      P.forEach((p) => { off[p.i] += -off[p.i] * Math.min(1, dt * 7); G.cars[p.i].dir = 0; }); if (bT > 0) { bT -= dt; if (bT <= 0) $('banner').hidden = true; }
      cntT -= dt; if (cntT <= 0) { cntN--; if (cntN > 0) { count(String(cntN), ['', '#ffd02e', '#ff9a1f', '#ff5a4f'][cntN]); S.play('beep'); cntT = .85; } else { begun = true; count('GO!', '#7ed66b'); S.play('go'); st = 'race'; off = [0, 0, 0, 0]; S.music(true, 1, set.tune); S.duck(1); P.forEach((p) => { if (clock - p.early < .32) G.startBoost(p.i); }); setTimeout(() => count(''), 650); } }
    }
    let ts = 1; if (slowmo > 0) { slowmo -= dt; ts = .35; }
    if (st === 'race' || st === 'menu') { acc += dt * ts; const inp = [0, 0, 0, 0]; if (st === 'race') P.forEach((p) => { inp[p.i] = dir(p); });
      while (acc >= K.DT) { snap(); G.step(inp); acc -= K.DT; const ev = G.ev; G.ev = []; ev.forEach(on); if (st === 'menu' && G.done && G.time - Math.max(...G.cars.map((c) => c.fin)) > 2) demo(); } }
    V.draw(dt * ts, st === 'race' || st === 'menu' ? acc / K.DT : 1, prev, { items: G.items || 'all', scale: 1, soon, off: st === 'menu' ? null : off, onLand: () => st === 'race' && S.play('land', { vol: .7 }), onFire: () => st === 'race' && S.play('fire', { vol: .5 }) });
    if (st === 'race') {
      hudTick(); hints(); const run = P.filter((p) => !G.cars[p.i].fin), C = run.map((p) => G.cars[p.i]); S.engine(C.length ? C.reduce((a, c) => a + c.v, 0) / C.length : 0, kn === 1 ? HZ[C[0] && C[0].car] || 1 : 1); S.drift(Math.max(0, ...C.map((c) => c.h)));
      let near = false; run.forEach((p) => { const c = G.cars[p.i]; if (c.roll > 0) { p.rollT -= dt; if (p.rollT <= 0) { p.rollT = .085; p.rollK++; S.play('roll', { k: p.rollK % 4, vol: kn > 1 ? .45 : .7 }); } }
        if (G.phase.train && (((T.train.f - c.s / G.L) % 1 + 1) % 1) * G.L / K.V < 3.2) near = true; const d = dir(p); if (Math.abs(c.d) > G.R.dmax - .07 && d && Math.sign(c.d) === d && c.h <= 0) { p.curbT -= dt; if (p.curbT <= 0) { p.curbT = .08; S.play('curb', { vol: .4 }); } }
        if (c.v > .5) { let q = V.dirAngle(c.s, c.d) - p.ang; while (q > Math.PI) q -= 6.2832; while (q < -Math.PI) q += 6.2832; p.ang += q * Math.min(1, dt * 8); turn(p, p.ang); } });
      if (near) { bellT -= dt; if (bellT <= 0) { bellT = .32; S.play('bell', { vol: .7 }); } } if (gongT > 0) { gongT -= dt; if (gongT <= 0) $('gong').hidden = true; } if (bT > 0) { bT -= dt; if (bT <= 0) $('banner').hidden = true; }
      if (!run.length) { overT += dt; if (overT > 2.4) finish(); } else overT = 0;
    } else if (st === 'count' || st === 'warm') { P.forEach((p) => { p.ang = V.dirAngle(G.cars[p.i].s, G.cars[p.i].d); turn(p, p.ang); }); hudTick(); }
  }

  // ---------- 頒獎和紀錄 ----------
  function finish() {
    st = 'over'; overT = 0; let n = 0; while (!G.done && n++ < 20000) { G.step(null); G.ev = []; } if (!G.done) G.cars.slice().sort((a, b) => a.rank - b.rank).forEach((c, i) => { c.place = i + 1; c.fin = c.fin || G.time; }); S.quiet(); S.duck(.4); count(''); $('banner').hidden = true; $('gong').hidden = true; $('hud').hidden = true;
    const L = G.cars.slice().sort((a, b) => a.place - b.place), kids = L.filter((c) => c.i < kn); $('oT').textContent = L.length === 1 ? '練習完成' : `${L[0].i < kn ? nameOf(L[0].i) : '電腦車'} 第一名！`;
    $('oB').innerHTML = L.map((c) => { const me = c.i < kn; return `<div class="r"><i>${c.place}</i><div><b><span class="dot" style="background:${CC[c.i]};display:inline-grid;font-size:12px">${SH[c.i]}</span>${me ? esc(nameOf(c.i)) : '電腦車'}</b><span>${CARS[c.car].n}，${c.fin.toFixed(1)} 秒</span></div><em${me ? ` id="py${c.i}"` : ''}></em></div>`; }).join('');
    $('oN').textContent = kn > 1 ? '' : '練習不用入場券，也沒有獎金。'; $('bAgain').textContent = kn > 1 ? `再比一場，每人 ${info.cost} 張` : '再練習一次'; show('over'); $('res').scrollTop = 0; layout(); L.forEach((c) => { c.flag = c.i < kn ? gear(kid(c.i)).flag : ''; }); PD.show(L, set.calm === '1'); layout();
    post('result', { list: kids.map((c) => ({ id: seats[c.i], place: c.place, sec: c.fin, got: c.got, hits: c.hits })) });
  }
  // ---------- 跟小工具溝通 ----------
  addEventListener('message', (e) => {
    const d = e.data || {}; if (e.source !== parent || d.src !== 'widget') return; if (d.all) all = d.all;
    if (d.cmd === 'init') { info = { prize: d.prize, cost: d.cost }; for (const k of Object.keys(set)) if (d.set && d.set[k] !== undefined && k !== 'snd') set[k] = d.set[k]; seats = d.seats.filter((id) => all.some((s) => s.id === id)); snd(d.sound); refresh(); demo(); layout(); $('menu').classList.remove('wait'); }
    else if (d.cmd === 'go') { asked = false; start(); }
    else if (d.cmd === 'no') { asked = false; S.play('nope'); if (st !== 'menu') menu(); warn = d.text; paint(); }
    else if (d.cmd === 'paid') { seats.forEach((id, i) => { const el = $('py' + i); if (el && d.got[id] !== undefined) el.textContent = `+${d.got[id]} 點`; }); }
    else if (d.cmd === 'all') { if (st === 'menu') refresh(); }
    else if (d.cmd === 'key') document.body.dispatchEvent(new KeyboardEvent(d.down ? 'keydown' : 'keyup', { code: d.code, bubbles: true }));
  });
  window.__k = { get G() { return G; }, get st() { return st; }, get P() { return P; }, get seats() { return seats; }, V, S, set, ask, press: (i, d) => press(P[i], 't', d), lift: (i) => lift(P[i], 't'), step: (n, f) => { for (let i = 0; i < n; i++) { snap(); G.step(f ? f(G) : [0, 0, 0, 0]); const ev = G.ev; G.ev = []; ev.forEach(on); } } };
  V.resize(innerWidth, innerHeight, { x: 0, y: 0, w: innerWidth, h: innerHeight }); demo(); layout(); post('ready'); requestAnimationFrame(loop);
}
