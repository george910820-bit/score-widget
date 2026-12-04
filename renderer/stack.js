// 🏗️ 疊疊樂：用 1 張入場券，蓋越高拿越多點（技巧遊戲）
(() => {
  'use strict';
  const K = Arcade.kit;
  const LVS = [{ name: '簡單', sub: '慢慢來' }, { name: '普通', sub: '剛剛好' }, { name: '挑戰', sub: '超快！' }];
  const HOUSES = [{ key: 'apt', ic: '🏢', name: '公寓' }, { key: 'castle', ic: '🏰', name: '城堡' }, { key: 'shop', ic: '🏪', name: '商店街' }, { key: 'rand', ic: '🎲', name: '隨機' }];
  const per = () => Math.max(1, Number(K.A().stackPer) || 2);
  const bestOf = () => { const d = W.data; if (!d.arcade) d.arcade = {}; if (!d.arcade.stackBest) d.arcade.stackBest = {}; return d.arcade.stackBest; };

  function stack(student, back) {
    const sh = K.shell({ student, icon: '🏗️', title: '疊疊樂', bg: '#160c35', back });
    sh.root.classList.add('st');
    sh.info(''); sh.actions('');
    sh.stage.innerHTML = '<div class="st-wrap"><div class="st-game"></div><div class="st-card hidden"></div></div>';
    const card = sh.stage.querySelector('.st-card');
    let theme = K.A().stackTheme || 'apt', lv = Number(K.A().stackLv ?? 1), playing = false;
    const game = StackGame.create(sh.stage.querySelector('.st-game'), { theme, onEnd });
    sh.cleanup.push(() => game.destroy());

    function intro() {
      playing = false; sh.setBusy(false);
      game.demo(theme);
      const best = bestOf()[lv] || 0;
      card.innerHTML = `
        <div class="st-h1">疊疊樂</div>
        <p>樓層會滑來滑去，<b>看準時機點一下</b>（或按空白鍵）蓋上去。<br><b>剛好對齊＝完美！</b>連續 3 次完美，樓層會長回來！</p>
        <div class="st-lbl">要蓋什麼？</div>
        <div class="st-row">${HOUSES.map((h) => `<button class="st-btn${h.key === theme ? ' sel' : ''}" data-th="${h.key}">${h.ic}<br>${h.name}</button>`).join('')}</div>
        <div class="st-lbl">難度</div>
        <div class="st-row">${LVS.map((l, i) => `<button class="st-btn lv${i === lv ? ' sel' : ''}" data-lv="${i}">${l.name}<small>${l.sub}</small></button>`).join('')}</div>
        <p class="st-note">每蓋 ${per()} 層得 1 點${best ? `・這個難度全班最高 ${best} 層` : ''}</p>
        <button class="st-go">開工！（用 1 張入場券）</button>`;
      card.classList.remove('hidden');
      card.querySelectorAll('[data-th]').forEach((b) => b.onclick = () => { theme = b.dataset.th; K.A().stackTheme = theme; W.save(); Sound.tick(); intro(); });
      card.querySelectorAll('[data-lv]').forEach((b) => b.onclick = () => { lv = Number(b.dataset.lv); K.A().stackLv = lv; W.save(); Sound.tick(); intro(); });
      card.querySelector('.st-go').onclick = start;
    }
    function start() {
      if (playing) return;
      if (!K.spend(student, 1, '疊疊樂')) return;
      Research.decide(student, '疊疊樂', `${(HOUSES.find((h) => h.key === theme) || {}).name}・${LVS[lv].name}`, { cost: K.price() });
      sh.sub(); playing = true; sh.setBusy(true);
      card.classList.add('hidden');
      game.start(theme, lv);
    }
    function onEnd(r) {
      playing = false; sh.setBusy(false);
      const prize = Math.floor(r.h / per());
      const best = bestOf(), isBest = r.h > (best[lv] || 0);
      if (isBest) best[lv] = r.h;
      K.record(student, '疊疊樂', 1, prize, { floors: r.h, perfects: r.perfects, house: r.themeName });
      sh.sub();
      sh.result(`蓋了 ${r.h} 層！+${prize} 點`, prize > 0, [
        `完美 ${r.perfects} 次・最長連續完美 ${r.bestCombo} 次${isBest && r.h > 0 ? '・🏆 全班新紀錄！' : ''}`,
        `每蓋 ${per()} 層得 1 點`,
        prize >= K.price() ? '比入場券的價值還多，厲害！' : '看準對齊的那一瞬間，會越蓋越高'
      ], [
        ...(student.zoneTickets > 0 ? [{ label: '再蓋一棟', primary: true, onClick: intro }] : []),
        { label: '回遊樂場', onClick: () => sh.close() }
      ]);
    }
    sh.onKey = (e) => {
      if (playing && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); game.place(); return true; }
      return false;
    };
    sh.onSpace = () => { if (!playing && !card.classList.contains('hidden')) start(); };
    intro();
  }
  Arcade.register('stack', stack);
})();
