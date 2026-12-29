/* 車庫：畫面和動畫。點數、開箱結果由小工具（renderer/garage.js）決定，這裡只負責演出 */
{
  'use strict';
  const L = window.Loot, S = window.KartSound, C = KartCore.CARS, $ = (i) => document.getElementById(i), post = (ev, m) => parent.postMessage({ src: 'race', ev, ...m }, '*');
  const HALF = { 'car:rocketcar': [8, 14], 'car:jeep': [8, 14], 'car:drifter': [9, 17], 'car:magnet': [9, 17], 'car:gold': [17, 25] };   // 一半的人、最倒楣 5% 要幾箱（模擬 4 萬人）
  let s = null, lootOn = true; const ui = { m: 'sugar', snd: 1, want: 'car:gold' };   // 定案：敲糖磚
  const snd = (k, n) => S.play(k, { k: n }), stage = LootStage($('c'), snd), calm = matchMedia('(prefers-reduced-motion:reduce)').matches; stage.calm = calm;
  const TH = stage.thumbs(Object.keys(C)); let tab = 'garage', busy = false, ask = '';

  const icon = (on) => `<svg viewBox="0 0 24 24" fill="none" stroke="#33222b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="#ffd02e"/>${on ? '<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>' : '<path d="M17 9l5 6M22 9l-5 6"/>'}</svg>`;
  const setSnd = (v) => { ui.snd = v ? 1 : 0; S.setOn(!!v); S.setMusic(!!v); $('bSnd').innerHTML = icon(v); }; setSnd(ui.snd);
  let mus = false; const wake = () => { S.init(); if (!mus) { mus = true; setTimeout(() => { S.music(true, .82); S.duck(.45); }, 150); } }; addEventListener('pointerdown', wake); addEventListener('keydown', wake);
  $('bSnd').onclick = () => setSnd(!ui.snd); document.addEventListener('visibilitychange', () => document.hidden ? S.suspend() : S.resume());

  const horn = () => { const h = s.eq.horn; if (h) snd('horn:' + h.slice(5)); else snd('horn', s.eq.car); };
  const show = () => { if (tab === 'garage') stage.garageShow(s.eq.car, s.eq); };
  function paint() {
    $('pt').textContent = s.points; $('pa').textContent = s.parts; $('who1').textContent = `${s.name || ''}的車庫`;
    const how = L.can(s), left = L.RULE.daily - s.today, b = $('bOpen'); b.disabled = busy || how === 'limit' || how === 'poor';
    b.textContent = how === 'free' ? '開這週送的 1 箱，不用點數' : how === 'limit' ? '今天的 3 箱開完了，明天再來' : how === 'poor' ? `點數不夠，一箱要 ${L.RULE.cost} 點` : `開 1 箱，${L.RULE.cost} 點`;
    $('oNote').textContent = (how === 'limit' ? '每人每天最多買 3 箱。' : `今天還可以買 ${left} 箱。`) + (s.free ? '' : '每週會送 1 箱，不玩賽車也有。');
    const to = L.RULE.pity - s.miss; $('pity').innerHTML = [...Array(L.RULE.pity)].map((_, i) => `<span class="${i < s.miss ? 'on' : ''}"></span>`).join(''); $('pityT').textContent = to === 1 ? '下一箱一定是史詩級以上。' : `最慢再開 ${to} 箱，一定有史詩級以上。`;
    const w = L.BY[ui.want], t = L.TIER[w.lv], h = HALF[ui.want]; $('think').innerHTML = s.own.includes(ui.want) ? `你已經有${w.n}了。` : `想要${w.n}：直接買要 <b>${t.buy} 點</b>。開箱的話，一半的人要開 <b>${h[0]} 箱（${h[0] * 10} 點）</b>，最倒楣的 5% 要 ${h[1]} 箱以上。`;
    $('cars').innerHTML = Object.entries(C).map(([k, c]) => { const id = 'car:' + k, q = L.TIER[c.lv], own = !c.lv || s.own.includes(id), eq = s.eq.car === k; return `<div class="car ${eq ? 'eq' : ''} ${own ? '' : 'no'}"><img src="${TH[k]}" alt=""><i style="background:${q.c}">${q.n}</i><b>${c.n}</b><span>${c.say}</span>` + (own ? `<button class="btn" data-use="${k}" ${eq ? 'disabled' : ''}>${eq ? '正在開' : '開這台'}</button>` : `<button class="btn" data-buy="${id}" data-by="points" ${s.points < q.buy ? 'disabled' : ''}>${ask === id + 'points' ? `確定花 ${q.buy} 點？` : `${q.buy} 點買`}</button><button class="btn" data-buy="${id}" data-by="parts" ${s.parts < q.need ? 'disabled' : ''}>${ask === id + 'parts' ? `確定用 ${q.need} 個？` : `${q.need} 個零件換`}</button>`) + '</div>'; }).join('');
    for (const k of ['smoke', 'horn', 'flag']) $('k-' + k).innerHTML = `<button data-eq="${k}" data-id="" aria-pressed="${!s.eq[k]}">${k === 'horn' ? '原本的' : '不用'}</button>` + L.ITEMS.filter((x) => x.kind === k).map((x) => { const own = s.own.includes(x.id); return `<button data-eq="${k}" data-id="${x.id}" aria-pressed="${s.eq[k] === x.id}" ${own ? '' : 'disabled'}>${x.n}${own ? '' : '（還沒有）'}</button>`; }).join('');
    $('who').innerHTML = Object.keys(HALF).map((id) => `<button data-w="${id}" aria-pressed="${id === ui.want}">${L.BY[id].n}</button>`).join(''); $('cB').textContent = `${t.buy} 點`; $('cH').textContent = `${h[0] * 10} 點`; $('cU').textContent = `最倒楣的 5% 要 ${h[1] * 10} 點以上`; $('b100').textContent = '讓 100 個學生開箱看看';
    document.querySelectorAll('#pick button').forEach((x) => { x.setAttribute('aria-pressed', x.dataset.m === ui.m); x.disabled = busy; }); document.querySelectorAll('#tabs button').forEach((x) => x.setAttribute('aria-selected', x.dataset.t === tab)); for (const k of ['open', 'garage', 'cmp']) $('p-' + k).hidden = k !== tab; $('pick').hidden = true; $('tabs').hidden = !lootOn;
  }
  $('odds').innerHTML = [3, 2, 1, 0].map((k) => { const t = L.TIER[k], it = L.ITEMS.filter((x) => x.lv === k); return `<li><i style="background:${t.c}">${t.n}</i><b>${Math.round(t.p * 100)}%</b><span>${it.map((x) => x.n).join('、')}。重複換 ${t.dup} 個零件</span></li>`; }).join('');

  function open() {
    if (busy) return; const how = L.can(s); if (how === 'limit' || how === 'poor') { snd('nope'); return; } busy = true; post('busy', { v: 1 }); post('open');
  }
  // 小工具已經扣好點數、決定好結果，這裡把動畫演完才寫出來
  function play(r) {
    const g = r.g; ask = ''; snd(g.how === 'free' ? 'tap' : 'coin'); $('res').hidden = true;
    if (tab !== 'open') { tab = 'open'; stage.setView('open'); }
    paint(); $('pa').textContent = s.parts - g.parts; pityHold(g, r.miss);
    stage.start(g, () => { busy = false; post('busy', { v: 0 }); $('cue').hidden = true; const t = L.TIER[g.lv], e = $('res'); e.innerHTML = `<i style="background:${t.c}">${t.n}</i><b>${g.item.n}</b><p>${g.dup ? `已經有了，換成 ${g.parts} 個零件` : g.item.say || { smoke: '新的排氣煙，到車庫裝上', horn: '新的喇叭，到車庫裝上', flag: '新的車旗，到車庫裝上' }[g.item.kind]}</p><p>到現在，開箱一共花了 ${s.spent} 點</p>`; e.hidden = false; stage.pad(8, e.offsetHeight + 14); if (g.dup) snd('parts'); paint(); });
    $('cue').hidden = false; cue();
  }
  const pityHold = (g, m) => { const to = L.RULE.pity - m; $('pity').innerHTML = [...Array(L.RULE.pity)].map((_, i) => `<span class="${i < m ? 'on' : ''}"></span>`).join(''); $('pityT').textContent = '開箱中…'; if (g.sure) $('pityT').textContent = '這一箱是保底，一定是史詩級以上。'; };
  const cue = () => { $('cue').textContent = stage.mode === 'sugar' ? (stage.hits < 3 ? `點糖磚 3 下，還有 ${3 - stage.hits} 下` : '') : '點一下可以跳過'; };
  $('bOpen').onclick = open;
  const poke = () => { if (stage.st !== 'play') return; if (stage.mode === 'sugar') { stage.tap(); cue(); } else stage.skip(); };
  let t0 = 0; $('stage').addEventListener('pointerdown', (e) => { if (e.target.closest('#pick')) return; if (tab === 'garage') { horn(); return; } if (performance.now() - t0 < 130) return; t0 = performance.now(); poke(); });
  addEventListener('keydown', (e) => { if (e.code === 'Space' && !e.repeat && stage.st === 'play') { e.preventDefault(); poke(); } if (e.code === 'Escape' && !busy) post('esc'); }); $('bBack').onclick = () => { if (!busy) post('esc'); };
  $('pick').onclick = (e) => { const b = e.target.closest('button'); if (!b || busy) return; ui.m = b.dataset.m; snd('tap'); $('res').hidden = true; stage.setMode(ui.m); paint(); };
  $('tabs').onclick = (e) => { const b = e.target.closest('button'); if (!b || busy) return; tab = b.dataset.t; ask = ''; snd('tap'); $('res').hidden = true; if (tab === 'garage') show(); else stage.setView('open'); paint(); };
  $('p-garage').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.use) { s.eq.car = b.dataset.use; ask = ''; post('eq', { k: 'car', v: b.dataset.use }); show(); horn(); }
    else if (b.dataset.buy) { const id = b.dataset.buy, k = id + b.dataset.by; if (ask !== k) { ask = k; snd('tap'); } else { ask = ''; post('buy', { id, by: b.dataset.by }); } }
    else if (b.dataset.eq) { s.eq[b.dataset.eq] = b.dataset.id; post('eq', { k: b.dataset.eq, v: b.dataset.id }); show(); if (b.dataset.eq === 'horn') horn(); else snd('tap'); }
    paint();
  });
  $('who').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; ui.want = b.dataset.w; snd('tap'); $('sim').hidden = true; paint(); };
  $('b100').onclick = () => {
    const d = L.TIER[L.BY[ui.want].lv].buy / 10, a = [...Array(100)].map(() => L.until(ui.want, Math.random() * 2e9 | 0)).sort((x, y) => x - y), more = a.filter((x) => x > d).length, mx = a[99], cnt = Array(mx + 1).fill(0); a.forEach((x) => cnt[x]++); const top = Math.max(...cnt);
    $('sim').hidden = false; $('sT').textContent = `${more} 個人花得比直接買還多。最幸運的只花 ${a[0] * 10} 點，最倒楣的花了 ${mx * 10} 點。`; $('dots').innerHTML = a.map((x) => `<i class="${x > d ? 'm' : ''}"></i>`).join(''); $('bars').innerHTML = cnt.slice(1).map((v, i) => `<i class="${i + 1 > d ? 'm' : ''}" style="height:${v / top * 100}%"></i>`).join(''); $('axM').textContent = `直接買＝${d} 箱`; $('axR').textContent = `${mx} 箱`; snd('parts'); $('b100').textContent = '再換 100 個學生';
  };
  const lay = () => { const r = $('stage').getBoundingClientRect(); if (r.width > 10 && r.height > 10) stage.resize(r.width, r.height); }; new ResizeObserver(lay).observe($('stage'));
  addEventListener('message', (e) => {
    const d = e.data || {}; if (e.source !== parent || d.src !== 'widget') return; if (d.s) s = { ...d.s, hist: [], name: d.s.name || (s && s.name) || '' };
    if (d.cmd === 'init') { lootOn = d.loot; s.name = d.name || ''; $('ptL').textContent = d.bank ? '分數庫 ' : ''; setSnd(d.sound); tab = lootOn && s.free ? 'open' : 'garage'; if (tab === 'garage') show(); else stage.setView('open'); paint(); }
    else if (d.cmd === 'open') { if (d.r) play(d.r); else { busy = false; post('busy', { v: 0 }); snd('nope'); paint(); } }
    else if (d.cmd === 'buy') { if (d.ok) { snd('tier' + L.BY[d.id].lv); show(); } else snd('nope'); paint(); }
    else if (d.cmd === 'key') document.body.dispatchEvent(new KeyboardEvent(d.down ? 'keydown' : 'keyup', { code: d.code, bubbles: true }));
  });
  stage.setMode(ui.m); lay(); post('ready'); let last = performance.now();
  (function loop(n) { requestAnimationFrame(loop); const dt = Math.min(.05, Math.max(0, (n - last) / 1000)); last = n; if (document.hidden) return; stage.frame(dt || 0); $('fl').style.opacity = stage.flash > 0 ? stage.flash * 2.4 : 0; })(last);
  window.__loot = { get s() { return s; }, stage, L, S, open, poke, get busy() { return busy; } };
}
