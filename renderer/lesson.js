// 這堂課分數：每組可以開關。上課從 0 開始，下課存進分數庫；忘記按下課，50 分鐘後自動存
window.Lesson = (() => {
  'use strict';
  const GAP = 50 * 60e3;
  const esc = (t) => String(t).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const on = (c = W.cls()) => !!(c && c.lesson && c.lesson.on);
  const total = (c) => c.students.reduce((a, s) => a + s.today, 0);
  const expired = (c, now) => on(c) && c.lesson.last > 0 && (now - c.lesson.last >= GAP || now < c.lesson.last);
  let note = {};        // 組別 → { text, until }
  let cur = null;       // 結算頁

  // 真的把分數存進分數庫（呼叫的人要先記一份復原點）
  function store(c, auto) {
    const t = new Date(Date.now()).toISOString(), out = [];
    c.students.forEach((s) => {
      const n = s.today; if (!n) return;
      out.push({ id: s.id, n, before: s.score }); s.score += n; s.today = 0;
      W.data.history.push({ t, type: 'deposit', classId: c.id, studentId: s.id, name: s.name, delta: n, score: s.score, auto: !!auto });
    });
    c.lesson.last = 0;
    return out;
  }

  // 每一組都檢查：太久沒加減分，就當作上一堂已經下課
  function roll() {
    const now = Date.now(), old = W.data.classes.filter((c) => expired(c, now)); if (!old.length) return false;
    const has = old.filter((c) => total(c) !== 0); old.forEach((c) => { if (!has.includes(c)) c.lesson.last = 0; });
    if (has.length) { W.snapshot('自動存入上一堂'); has.forEach((c) => { store(c, true); note[c.id] = { text: '上一堂已自動存入分數庫', until: now + 5 * 60e3, tick: now + 10e3 }; }); }
    W.save(); return has.length > 0;
  }
  const busy = () => cur || W.blocked() || Countdown.isOpen();
  function tick() { if (!busy() && roll()) W.renderAll(); else W.renderLesson(); }
  setInterval(tick, 60e3);
  // 復原之後，已經過期的組別重新計時，不然馬上又會自動存一次
  function afterUndo() { const now = Date.now(); W.data.classes.forEach((c) => { if (expired(c, now)) c.lesson.last = now; }); note = {}; }
  const noteOf = (c) => { const n = note[c.id]; return n && n.until > Date.now() ? n : null; };
  const touch = (c) => { c.lesson.last = Date.now(); delete note[c.id]; };

  // ---------- 開關 ----------
  async function setOn(c, v) {
    if (v) { W.snapshot('打開這堂課分數'); c.lesson = { on: true, last: 0 }; c.students.forEach((s) => { s.today = 0; }); W.save(); return true; }
    const n = c.students.filter((s) => s.today).length;
    if (n && !(await W.confirm(`「${c.name}」還有 ${n} 位學生的分數沒存。\n關掉後會先存進分數庫，不會不見。`, '存入並關掉'))) return false;
    W.snapshot('關掉這堂課分數'); store(c, false); c.lesson.on = false; W.save(); return true;
  }

  // ---------- 下課結算 ----------
  function open(opts) {
    close(true); document.getElementById('toast').classList.add('hidden'); const root = document.createElement('div'); root.className = 'ls-overlay'; document.body.appendChild(root);
    cur = { root, opts: opts || {}, done: false }; Sound.unlock(); render();
  }
  function close(silent) { if (!cur) return; const c = cur; cur = null; c.root.remove(); clearTimeout(c.tm); W.renderAll(); if (!silent && c.opts.onClose) c.opts.onClose(); }
  function render() {
    const c = W.cls(), sum = total(c), any = c.students.some((s) => s.today);
    cur.root.innerHTML = `
      <div class="lotto-top"><div class="ls-title">🔔 下課了　${esc(c.name)}</div><span class="grow"></span><button class="icon-btn lotto-x" data-ls="close" title="關閉（Esc）">✕</button></div>
      <div class="ls-body"><div class="ls-list">${c.students.map((s) => `
        <div class="ls-row${s.today ? '' : ' zero'}" data-sid="${s.id}">${Avatar.html(s, 44)}<b class="ls-name">${esc(s.name)}</b>
          <span class="ls-today"><small>這堂課</small><b>+${s.today}</b></span>
          <span class="ls-arrow">➜</span>
          <span class="ls-bank"><small>分數庫</small>${s.hideBank ? '<b>•••</b>' : `<b data-n="${s.score}">${s.score}</b>${s.today ? `<i>變成 ${s.score + s.today}</i>` : ''}`}</span></div>`).join('') || '<div class="empty">這個班級還沒有學生</div>'}</div></div>
      <div class="ls-foot"><div class="ls-msg" aria-live="polite">${any ? `一共 ${sum} 分` : '這堂課還沒有分數'}</div>
        <div class="btn-row center"><button class="primary ls-go${any ? '' : ' off'}" data-ls="store">存入分數庫</button><button data-ls="close">先不要</button></div>
        ${any ? '<button class="ls-skip" data-ls="void">這堂不算</button>' : ''}</div>`;
  }
  function finish(text, undo) {
    if (!cur) return; cur.done = true;
    cur.root.querySelector('.ls-foot').innerHTML = `<div class="ls-msg ok" aria-live="polite">${text}</div><div class="btn-row center"><button class="primary ls-go" data-ls="close">${esc(cur.opts.back || '完成')}</button>${undo ? '<button data-ls="undo">復原</button>' : ''}</div>`;
  }
  function deposit() {
    const c = W.cls(); if (cur.done || !c.students.some((s) => s.today)) { Sound.minus(); return; }
    cur.done = true; W.snapshot('下課存入分數庫'); const rows = store(c, false); W.save(); W.renderAll();      // 先存好，再播動畫
    const root = cur.root, calm = matchMedia('(prefers-reduced-motion:reduce)').matches; let skip = calm; root.querySelector('.ls-foot').innerHTML = '<div class="ls-msg">存入中…（點一下跳過）</div>';
    const end = () => { if (!cur || cur.root !== root || cur.ended) return; cur.ended = true; clearTimeout(cur.tm); rows.forEach((r) => put(r, 1)); Sound.fanfare && Sound.fanfare(); finish('存好了！下一堂從 0 開始', true); };
    const put = (r, k) => { const el = root.querySelector(`[data-sid="${r.id}"]`); if (!el) return; el.querySelector('.ls-today b').textContent = '+' + Math.round(r.n * (1 - k)); const b = el.querySelector('.ls-bank b[data-n]'); if (b) b.textContent = r.before + Math.round(r.n * k); const i = el.querySelector('.ls-bank i'); if (i) i.style.visibility = 'hidden'; if (k >= 1) el.classList.add('in'); };
    root.querySelector('.ls-body').addEventListener('click', end); root.querySelector('.ls-foot').addEventListener('click', () => { if (cur && !cur.ended) end(); });
    if (skip) { end(); return; }
    const step = Math.min(420, 1900 / rows.length), DUR = 700, t0 = performance.now(); const sounded = new Set();
    rows.forEach((r, i) => fly(root, r, i * step, Math.min(6, Math.max(3, r.n))));
    const loop = (now) => { if (!cur || cur.root !== root || cur.ended) return; const t = now - t0; let all = true; rows.forEach((r, i) => { const k = Math.max(0, Math.min(1, (t - i * step - 350) / DUR)); if (t > i * step && !sounded.has(i)) { sounded.add(i); Sound.store(i); } if (k < 1) all = false; if (k > 0) put(r, k); }); if (all) { cur.tm = setTimeout(end, 250); return; } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  function fly(root, r, delay, n) {
    const el = root.querySelector(`[data-sid="${r.id}"]`); if (!el) return; const a = el.querySelector('.ls-today'), b = el.querySelector('.ls-bank'), dx = b.offsetLeft + b.offsetWidth / 2 - a.offsetLeft - a.offsetWidth / 2;
    for (let i = 0; i < n; i++) { const s = document.createElement('span'); s.className = 'ls-star'; s.textContent = '★'; s.style.left = a.offsetLeft + a.offsetWidth / 2 + 'px'; s.style.setProperty('--dx', dx + 'px'); s.style.animationDelay = delay + i * 90 + 'ms'; el.appendChild(s); setTimeout(() => s.remove(), delay + i * 90 + 900); }
  }
  async function voidIt() {
    if (!(await W.confirm('這堂課的分數不存，全部歸 0。\n已經從分數庫扣掉的不會還。', '這堂不算')) || !cur) return;
    const c = W.cls(); W.snapshot('這堂不算'); c.students.forEach((s) => { s.today = 0; }); c.lesson.last = 0;
    W.data.history.push({ t: new Date(Date.now()).toISOString(), type: 'void', classId: c.id, studentId: null, name: '（這堂不算，沒有存入）', delta: 0, score: 0 });
    W.save(); W.renderAll(); Sound.minus(); render(); finish('這堂課的分數已經清掉', true);
  }
  document.addEventListener('click', (e) => {
    const b = cur && e.target.closest('[data-ls]'); if (!b || !cur.root.contains(b)) return; const a = b.dataset.ls;
    if (a === 'close') close(); else if (a === 'store') { e.stopPropagation(); deposit(); } else if (a === 'void') voidIt(); else if (a === 'undo') { W.undo(); document.getElementById('toast').classList.add('hidden'); cur.done = cur.ended = false; render(); }
  });
  function onKey(e) { if (e.key === 'Escape') { const m = document.getElementById('modal'); if (!m.classList.contains('hidden')) document.getElementById('modalCancel').click(); else close(); } else if (e.key === 'Enter' && !cur.done && !e.target.closest('button')) deposit(); }
  return { on, total, roll, tick, afterUndo, noteOf, touch, setOn, store, open, close, onKey, isOpen: () => !!cur, GAP };
})();
