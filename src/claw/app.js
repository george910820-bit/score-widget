import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import '../../renderer/claw3d.js';   // 收藏冊用的 10 種娃娃（ClawModel.plush）
window.THREE = THREE;
// 嵌在加分小工具裡（claw.html?embed）：入場券、點數、集氣條、收藏冊都由小工具管，這裡只負責玩和回報結果
const EMBED = /[?&]embed/.test(location.search), send = (ev, o) => { if (EMBED) parent.postMessage({ src: 'claw', ev, ...o }, '*'); };
['sfx', 'motor'].forEach((k) => { const f = GA[k]; GA[k] = (...a) => { try { return f(...a); } catch (e) { /* 聲音出錯不影響遊戲 */ } }; }); ['start', 'stop', 'cut'].forEach((k) => { const f = GA.music[k]; GA.music[k] = (...a) => { try { return f(...a); } catch (e) { /* 同上 */ } }; });
const $ = (id) => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.random() * a.length | 0], clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ======================================================================
// 設定（老師可改）
// ======================================================================
const DEF = { cost: 10, slip: 1, pity: 8, aimSec: 5, shake: 1, tol: 1, daily: 5,
  size: { S: { pts: 10, p: 80 }, M: { pts: 15, p: 50 }, L: { pts: 50, p: 8 }, C: { pts: 0, p: 50 } },
  capsule: ['免寫一題', '選一首歌', '坐老師的椅子', '當小隊長'] };
let CFG = JSON.parse(JSON.stringify(DEF));
const NAME = { S: '迷你', M: '', L: '金色大', C: '神秘扭蛋' }, KNAME = { bear: '小熊', bunny: '兔兔', cat: '貓咪', pig: '小豬', frog: '青蛙', chick: '小雞', panda: '熊貓', dog: '小狗', unicorn: '獨角獸', mouse: '老鼠', capsule: '' }, SCALE = { S: .8, M: 1, L: 1.35, C: 1 };
const kids = (EMBED ? [''] : ['小明', '小美', '小華']).map((n) => ({ name: n, pts: 100, pity: 0, plays: 0, tickets: 0 })); let own = {};
let who = 0, day = '';
const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
function newDay() { if (!EMBED && day !== today()) { day = today(); kids.forEach((k) => { k.plays = 0; }); } }   // 換日：次數歸零，點數和集氣條保留
function store() { if (EMBED) return; try { localStorage.setItem('claw-try', JSON.stringify({ day, kids, CFG })); } catch (e) { /* 存不進去就算了 */ } }
try { const o = !EMBED && JSON.parse(localStorage.getItem('claw-try')); if (o && o.kids && o.CFG) { day = o.day; o.kids.forEach((k, i) => kids[i] && Object.assign(kids[i], k)); CFG = { ...CFG, ...o.CFG }; } } catch (e) { /* 第一次玩 */ } newDay();

// ---------- 機率規則：只有這裡決定輸贏 ----------
// 沒對準＝miss（0 點、不集氣）；對準後集氣條滿了必中，否則看爪力機率；滑掉給安慰點並集氣一格；夾到後集氣條歸零
function decide(sz, kid, rand = Math.random) {
  if (!sz) return 'miss';
  if (kid.pity >= CFG.pity || rand() * 100 < CFG.size[sz].p) { kid.pity = 0; return 'win'; }
  kid.pity++; return 'slip';
}
// 平均每局拿回幾點（acc＝對準率）
function returnOf(sz, acc) { const { pts, p } = CFG.size[sz], q = 1 - p / 100, n = CFG.pity + 1; const tries = p > 0 ? (1 - Math.pow(q, n)) / (p / 100) : n; return acc * (pts + (tries - 1) * CFG.slip) / tries; }
function bestReturn() {   // 每次都對準、而且每一步都選最划算的娃娃
  let V = Array(CFG.pity + 1).fill(0), g = 0;
  for (let it = 0; it < 4000; it++) { const N = V.map((_, k) => Math.max(...['S', 'M', 'L'].map((z) => { const { pts, p } = CFG.size[z], w = k >= CFG.pity ? 1 : p / 100; return w * (pts + V[0]) + (1 - w) * (CFG.slip + V[Math.min(k + 1, CFG.pity)]); }))); g = N[0] - V[0]; V = N.map((v, i) => .5 * (v - N[0]) + .5 * (V[i] - V[0])); }
  return g;
}

// ======================================================================
// 3D 場景
// ======================================================================
let R; try { R = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { $('load').innerHTML = '這台電腦的瀏覽器沒有開啟 3D 功能（WebGL），所以跑不動。<br>請改用 Chrome 或 Edge，並開啟「硬體加速」。'; throw e; }
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .1, 60);
scene.add(new THREE.HemisphereLight('#ffffff', '#c9d2ea', 2.1));
const sun = new THREE.DirectionalLight('#fff6e6', 1.7); sun.position.set(-2.2, 6, 4.5); sun.target.position.set(0, 1.4, 0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
Object.assign(sun.shadow.camera, { left: -1.8, right: 1.8, top: 2.4, bottom: -2.4, near: 1, far: 14 }); scene.add(sun, sun.target);
const ground = new THREE.Mesh(new THREE.CircleGeometry(4.2, 48), new THREE.MeshLambertMaterial({ color: '#c3d1f3' })); ground.rotation.x = -Math.PI / 2; scene.add(ground);

const OUT = new THREE.MeshBasicMaterial({ color: '#33222b', side: THREE.BackSide });
OUT.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * .0115;'); };
function dress(root, cast) {   // 上陰影＋描邊
  const list = []; root.traverse((o) => { if (o.isMesh) list.push(o); });
  list.forEach((o) => { o.castShadow = cast && /_ol/.test(o.name); o.receiveShadow = true; if (/_ol/.test(o.name)) { const h = new THREE.Mesh(o.geometry, OUT); h.userData.hull = 1; o.add(h); } }); return root;
}
const FLOOR = 1.18, CH = { x: -.49, z: .33 }, TOP = 2.30, LIM = { x: .55, z0: -.34, z1: .37 };
const SLOTS = [   // 子代理試排過、不會互撞的位置（z 往玩家為正）
  { x: -.55, z: -.32, s: 'S' }, { x: -.22, z: -.32, s: 'M' }, { x: .12, z: -.32, s: 'M' }, { x: .5, z: -.32, s: 'C' }, { x: -.1, z: -.02, s: 'S' }, { x: .3, z: .02, s: 'L' }, { x: 0, z: .32, s: 'C' }, { x: .28, z: .36, s: 'S' }, { x: .55, z: .34, s: 'S' }];
const ALL = ['bear', 'bunny', 'cat', 'pig', 'frog', 'chick', 'panda', 'dog', 'unicorn', 'mouse'];   // 跟收藏冊同一套
const KINDS = { S: ALL, M: ALL, L: ALL, C: ['capsule'] }, OLD = 1.5;
const COLS = { C: ['#ff7f9b', '#58b8ff', '#9b7bff'] }, MAINC = { bear: '#b8733a', bunny: '#ff9ccb', cat: '#ff9a3c', chick: '#ffd21f' }, GOLD = '#ffc21a';
const TOPH = { bear: .40, bunny: .47, cat: .41, chick: .41, capsule: .23, pig: .37, frog: .37, panda: .37, dog: .35, unicorn: .42, mouse: .385 }, HALF = (k) => (k === 'capsule' ? .115 : .12);
// 收藏冊的娃娃 → 機台裡的貼紙風娃娃：同材質合併成一塊（少很多繪製次數），大塊的部分加描邊
function fromAlbum(kind) {
  const src = window.ClawModel.plush(kind, false), by = new Map(), g = new THREE.Group(); src.scale.setScalar(OLD); src.updateMatrixWorld(true); let main = null;
  src.traverse((o) => { if (!o.isMesh) return; main ||= o.material; const e = by.get(o.material) || []; e.push(o.geometry.clone().applyMatrix4(o.matrixWorld)); by.set(o.material, e); });
  [...by].forEach(([m, gs], i) => { gs.forEach((q) => q.computeBoundingSphere()); const big = Math.max(...gs.map((q) => q.boundingSphere.radius)) > .03, w = new THREE.Mesh(mergeGeometries(gs), new THREE.MeshStandardMaterial({ color: m.color, roughness: .75, transparent: m.transparent, opacity: m.opacity ?? 1 })); w.name = 'p' + i + (big ? '_ol' : ''); w.material.name = m === main ? 'MAIN' : 'part'; g.add(w); });
  return g;
}
function makeCrown() { const pts = []; const c = new THREE.CylinderGeometry(.056, .05, .036, 20); pts.push(c); for (let k = 0; k < 5; k++) { const q = new THREE.ConeGeometry(.018, .05, 10), a = k / 5 * Math.PI * 2; q.translate(Math.cos(a) * .042, .036, Math.sin(a) * .042); pts.push(q); } const m = new THREE.Mesh(mergeGeometries(pts), new THREE.MeshStandardMaterial({ color: '#ffe45c', roughness: .4 })); m.name = 'crown_ol'; const g = new THREE.Group(); g.add(m); return g; }
let P = {}, toys = [], fingers = [], cable, ring, beam, tag, ready = false;

function makeToy(i) {
  const sl = SLOTS[i], used = toys.filter((t) => t && t.i !== i), cnt = (k) => used.filter((t) => t.kind === k).length;
  const kind = KINDS[sl.s].slice().sort(() => Math.random() - .5).sort((a, b) => cnt(a) - cnt(b))[0], gold = sl.s === 'L';   // 種類盡量不重複；大娃娃是金色的
  const colr = kind === 'capsule' ? pick(COLS.C.filter((c) => !used.some((t) => t.colr === c)).concat(COLS.C).slice(0, 1)) : gold ? GOLD : MAINC[kind], g = P['toy_' + kind].clone(true), mats = {};
  g.traverse((o) => { if (o.isMesh && !o.userData.hull && o.material !== OUT) { const k = o.material.uuid; if (!mats[k]) { mats[k] = o.material.clone(); if (/^MAIN/.test(o.material.name) && colr) mats[k].color = new THREE.Color(colr); if (mats[k].emissive) { mats[k].emissive.set('#fff2b0'); mats[k].emissiveIntensity = 0; } } o.material = mats[k]; } });
  if (gold) { const c = P.crown.clone(true); c.position.set(0, kind === 'unicorn' ? .345 : .355, kind === 'unicorn' ? -.03 : 0); g.add(c); }
  const t = { g, i, kind, colr, gold, size: sl.s, sc: SCALE[sl.s], home: new THREE.Vector3(sl.x, FLOOR, sl.z), rot: rnd(-.35, .35), mats: Object.values(mats) };
  g.scale.setScalar(t.sc); g.position.copy(t.home); g.rotation.y = t.rot; scene.add(g); return t;
}
const topOf = (t) => Math.max(TOPH[t.kind], t.gold ? .43 : 0) * t.sc, grabHub = (t) => FLOOR + Math.max(.29, topOf(t) + .03);
function spr(txt, bg) { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); x.fillStyle = bg; x.strokeStyle = '#33222b'; x.lineWidth = 8; x.beginPath(); x.roundRect(8, 8, 240, 96, 40); x.fill(); x.stroke(); x.fillStyle = '#33222b'; x.font = '900 62px "Microsoft JhengHei","Noto Sans TC","Noto Sans CJK TC",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 128, 59); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }

new GLTFLoader().parse(Uint8Array.from(atob(window.CLAW_GLB), (c) => c.charCodeAt(0)).buffer, '', (gl) => {
  gl.scene.children.slice().forEach((n) => { P[n.name] = n; });
  P.toy_bunny = P.toy_rabbit; ['pig', 'frog', 'panda', 'dog', 'unicorn', 'mouse'].forEach((k) => { P['toy_' + k] = fromAlbum(k); }); P.crown = makeCrown(); delete P.toy_rabbit; delete P.toy_star;
  Object.entries(P).forEach(([k, n]) => dress(n, k !== 'body' && !/bulb/.test(k)));
  ['body', 'bar', 'trolley', 'hub', 'stick', 'btn', 'flap', 'bulb0', 'bulb1'].forEach((k) => scene.add(P[k]));
  P.stick.position.set(-.36, 1.12, .88); P.btn.position.set(.32, 1.12, .88); P.flap.position.set(-.45, .7, .672);
  for (let k = 0; k < 3; k++) { const a = Math.PI / 6 + k * Math.PI * 2 / 3, piv = new THREE.Group(), f = P.finger.clone(true); piv.rotation.y = -a; f.position.set(.05, .02, 0); piv.add(f); P.hub.add(piv); fingers.push(f); }
  cable = new THREE.Mesh(new THREE.CylinderGeometry(.011, .011, 1, 10), new THREE.MeshLambertMaterial({ color: '#6b7484' })); scene.add(cable);
  // 玻璃＋斜斜的反光
  const gm = (o) => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });
  const gz = .625, g1 = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), gm(.05)); g1.position.set(0, 1.94, gz); scene.add(g1);
  [[.42, .1], [.56, .04]].forEach(([x, w]) => { const s = new THREE.Shape([[-w - .2, -.72], [w - .2, -.72], [w + .2, .72], [-w + .2, .72]].map(([a, b]) => new THREE.Vector2(clamp(a + x, -.74, .74), b))); const m = new THREE.Mesh(new THREE.ShapeGeometry(s), gm(.12)); m.position.set(0, 1.94, gz + .003); scene.add(m); });
  // 落點光圈＋光柱
  ring = new THREE.Mesh(new THREE.RingGeometry(.1, .15, 40), new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: .95, depthTest: false })); ring.rotation.x = -Math.PI / 2; ring.renderOrder = 5; scene.add(ring);
  beam = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, 1, 28, 1, true), new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: .16, depthWrite: false, side: THREE.DoubleSide })); scene.add(beam);
  tag = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true })); tag.scale.set(.34, .17, 1); tag.renderOrder = 9; tag.visible = false; scene.add(tag);
  SLOTS.forEach((_, i) => { toys[i] = makeToy(i); }); ready = true; resize(); if (window.__noDraw) $('load').remove(); R.compile(scene, cam); ui(); send('ready');
}, (e) => { $('load').textContent = '3D 模型載入失敗：' + e; });

// ======================================================================
// 動畫小工具（跟著畫面時間跑）
// ======================================================================
const jobs = new Set(); const E = { io: (k) => k * k * (3 - 2 * k), out: (k) => 1 - Math.pow(1 - k, 3), in: (k) => k * k, lin: (k) => k };
const tw = (sec, fn, ease = 'io') => new Promise((res) => { const j = { t: 0, sec, fn: (k) => fn(E[ease](k), k), res }; jobs.add(j); });
const wait = (s) => tw(s, () => {});

// 爪子狀態
const C = { x: 0, z: .1, y: TOP, open: .12, vx: 0, vz: 0, swing: 0 };
let st = 'idle', aimLeft = 0, aimT = 0, target = null, held = null, view = 'full', shake = 0, clock = 0, kx = 0, kz = 0; const keys = {};
const openFor = (t) => clamp(Math.asin(clamp((HALF(t.kind) * t.sc * .92 - .075) / .27, 0, .9)), .02, .5);
function aligned() {
  let b = null, bd = 9; toys.forEach((t) => { if (!t) return; const d = Math.hypot(t.home.x - C.x, t.home.z - C.z), lim = (t.size === 'L' ? .15 : .1) * CFG.tol; if (d < lim && d / lim < bd) { bd = d / lim; b = t; } }); return b;
}

// ======================================================================
// 一回合
// ======================================================================
let asking = false;
async function play() {
  const k = kids[who]; if (!ready || st !== 'idle' || asking || $('set').classList.contains('on')) return; newDay();
  try { GA.init(); } catch (e) { /* 這台電腦沒有音效裝置也能玩 */ }
  if (EMBED) { asking = true; send('play'); return; }   // 先問小工具：有沒有入場券、今天還能不能玩
  if (k.pts < CFG.cost) return say(`${k.name}的點數不夠，要 ${CFG.cost} 點才能玩`, 'bad');
  if (CFG.daily && k.plays >= CFG.daily) return say(`${k.name}今天玩滿 ${CFG.daily} 次了，明天再來！`, 'bad');
  k.pts -= CFG.cost; k.plays++; store(); begin(k);
}
async function begin(k) {
  st = 'busy'; ui(); GA.sfx('coin'); GA.music.start('party'); view = 'play';
  await wait(.5); say(k.pity >= CFG.pity ? '集氣滿了，這次對準就必中！' : '移動爪子，對準娃娃', 'info', 1.8);
  st = 'aim'; aimT = 0; aimLeft = CFG.aimSec || 0; ui();
}
async function drop() {
  if (st !== 'aim') return; st = 'busy'; padOff(); ui(); const k = kids[who]; GA.motor(0);
  const t = target = aligned(), wasFull = k.pity >= CFG.pity;
  tw(.12, (e) => { P.btn.position.y = 1.12 - .03 * e; }).then(() => tw(.2, (e) => { P.btn.position.y = 1.09 + .03 * e; }));
  // 下降：爪子張開；對準時稍微吸到娃娃正上方
  const sx = C.x, sz = C.z; let low;
  if (t) low = grabHub(t); else { low = FLOOR + .3; toys.forEach((o) => { if (o && Math.hypot(o.home.x - C.x, o.home.z - C.z) < .3) low = Math.max(low, FLOOR + topOf(o) + .1); }); if (Math.abs(C.x - CH.x) < .4 && Math.abs(C.z - CH.z) < .4) low = Math.max(low, FLOOR + .54); }
  await tw(.25, (e) => { C.open = .12 + .42 * e; }); GA.sfx('descend');
  await tw(.9, (e) => { C.y = TOP + (low - TOP) * e; if (t) { C.x = sx + (t.home.x - sx) * e; C.z = sz + (t.home.z - sz) * e; } });
  // 合爪：音樂停
  GA.music.cut(); const shut = t ? openFor(t) : 0; await tw(.28, (e) => { C.open = .54 + (shut - .54) * e; }, 'in'); GA.sfx('clunk'); shake = .4;
  await wait(.3);
  const res = decide(t && t.size, k), info = t ? { size: t.size, kind: t.kind, gold: t.gold } : {};
  send('drop', { ...info, p: t ? (wasFull ? 100 : CFG.size[t.size].p) : 0, full: wasFull });
  if (res === 'miss') {
    await tw(.8, (e) => { C.y = low + (TOP - low) * e; }); GA.sfx('huh'); say('沒對準，夾空了', 'bad', 1.8); send('result', { res, pity: k.pity });
  } else {
    held = t; held.off = t.home.y - low; let heart = 0; const lift = .95, ox = C.x, oz = C.z, trav = .55 + Math.hypot(ox - CH.x, oz - CH.z) * .75, total = lift + trav;
    const cut = res === 'slip' ? rnd(.12, .97) * total : 9;   // 滑掉的時間點：整段路平均隨機，沒有刻意加多「差一點」
    let now = 0, slipped = false;
    const beat = () => { if (now - heart > .42) { heart = now; GA.sfx('heart', { vol: .8 }); } };
    const chk = () => { if (!slipped && now >= cut) { slipped = true; GA.motor(0); slipToy(t); } };
    await tw(lift, (e, r) => { now = r * lift; C.y = low + (TOP - low) * e; C.swing = Math.sin(now * 13) * .07; if (!slipped) { beat(); chk(); } });
    GA.motor(slipped ? 0 : .5);
    if (!slipped || cut < 9) await tw(slipped ? .1 : trav, (e, r) => { if (slipped) return; now = lift + r * trav; C.x = ox + (CH.x - ox) * e; C.z = oz + (CH.z - oz) * e; C.swing = Math.sin(now * 13) * .06; beat(); chk(); });
    GA.motor(0); C.swing = 0;
    if (res === 'win') {
      await wait(.2); GA.sfx('unclamp'); tw(.2, (e) => { C.open = shut + (.54 - shut) * e; });
      held = null; const y0 = t.g.position.y; t.g.rotation.set(0, t.rot, 0);
      await tw(.42, (e) => { t.g.position.y = y0 + (.78 - y0) * e; }, 'in'); GA.sfx('thud'); shake = .5; t.g.visible = false;
      view = 'door'; await wait(.45); await prize(t, k, wasFull); toys[t.i] = null;
    } else {
      const near = cut > lift + trav * .6; k.pts += CFG.slip; GA.sfx('gauge'); ui(true); send('result', { res, ...info, pity: k.pity, near });
      say(`${near ? '哎呀，差一點！' : '掉下來了！'} 安慰獎 +${CFG.slip}，集氣 +1`, 'mid', 2.4); await wait(.9);
    }
  }
  await wait(.9); await home(); $('win').classList.remove('on');
  if (res === 'win') { toys[t.i] = makeToy(t.i); const n = toys[t.i]; n.g.scale.setScalar(.01); tw(.4, (e) => { n.g.scale.setScalar(n.sc * Math.max(.01, e)); }); GA.sfx('qpop'); }
  GA.music.stop(); view = 'full'; target = null; st = 'idle'; endT = clock; ui(); store(); send('idle');
}
function slipToy(t) {   // 滑掉：先直直掉下來，再彈回自己的位子
  held = null; GA.sfx('slip'); const p0 = t.g.position.clone(), h = Math.max(.2, p0.y - FLOOR - .32), y1 = p0.y - h; const s0 = C.open; tw(.15, (e) => { C.open = s0 + .16 * e; });
  tw(.16 + h * .28, (e) => { t.g.position.y = p0.y - h * e; t.g.rotation.z = e * .6; }, 'in').then(() => { GA.sfx('boing'); return tw(.5, (e, r) => { t.g.position.set(p0.x + (t.home.x - p0.x) * r, y1 + (FLOOR - y1) * r + Math.sin(r * Math.PI) * .22, p0.z + (t.home.z - p0.z) * r); t.g.rotation.z = .6 * (1 - r) + Math.sin(r * 9) * .2 * (1 - r); }, 'lin'); })
    .then(() => { t.g.position.copy(t.home); t.g.rotation.set(0, t.rot, 0); return tw(.25, (e, r) => { const q = Math.sin(r * Math.PI) * .14; t.g.scale.set(t.sc * (1 + q), t.sc * (1 - q), t.sc * (1 + q)); }); });
}
async function prize(t, k, full) {   // 取物口打開，娃娃滑出來
  const g = t.g; g.visible = true; g.position.set(-.45, .29, .6); g.scale.setScalar(.05); const big = t.sc * (t.size === 'L' ? .8 : 1);
  tw(.3, (e) => { P.flap.rotation.x = -1.5 * e; }); GA.sfx('cheer'); GA.sfx('win'); boom();
  let txt; if (t.size === 'C') { txt = pick(CFG.capsule.length ? CFG.capsule : ['神秘獎']); } else { k.pts += CFG.size[t.size].pts; txt = '+' + CFG.size[t.size].pts; }
  $('winN').textContent = txt; $('winN').className = t.size === 'C' ? (txt.length > 24 ? 'xlong' : 'long') : ''; const isNew = EMBED && t.size !== 'C' && !own[(t.gold ? 'gold:' : '') + t.kind]; if (isNew) own[(t.gold ? 'gold:' : '') + t.kind] = 1;
  $('winS').textContent = (full ? '集氣必中！' : '') + `${k.name}夾到${NAME[t.size]}${KNAME[t.kind]}` + (isNew ? '　📒 收藏冊新朋友！' : ''); send('result', { res: 'win', size: t.size, kind: t.kind, gold: t.gold, reward: t.size === 'C' ? txt : '', pity: k.pity }); $('win').classList.add('on'); ui();
  await tw(.6, (e, r) => { g.scale.setScalar(Math.max(.05, big * e)); g.position.set(-.45, .29 + Math.sin(r * Math.PI) * .12, .6 + .42 * e); g.rotation.y = Math.sin(r * 6) * .3; });
  await wait(1.5); tw(.3, (e) => { P.flap.rotation.x = -1.5 * (1 - e); }); scene.remove(g); t.mats.forEach((m) => m.dispose());
}
async function home() { const x = C.x, z = C.z, y = C.y, o = C.open; await tw(.5, (e) => { C.x = x * (1 - e); C.z = z + (.1 - z) * e; C.y = y + (TOP - y) * e; C.open = o + (.12 - o) * e; }); }

// ---------- 彩帶 ----------
const conf = []; { const g = new THREE.PlaneGeometry(.05, .03); ['#ff4fa3', '#ffd02e', '#35d6ff', '#7dffb0', '#ff8a3d'].forEach((c) => { const m = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }); for (let i = 0; i < 16; i++) { const o = new THREE.Mesh(g, m); o.visible = false; scene.add(o); conf.push({ o, v: new THREE.Vector3(), l: 0 }); } }); }
function boom() { conf.forEach((c) => { c.o.visible = true; c.o.position.set(-.45, .6, 1); c.v.set(rnd(-1.4, 1.8), rnd(1.4, 3.4), rnd(-.2, 1)); c.l = rnd(1.4, 2.3); }); }

// ======================================================================
// 每一格
// ======================================================================
// 畫質預算：直接限制「總像素」，筆電 1080p 維持原生，4K 大屏不會畫到 830 萬像素
const MAXPX = 2.4e6, SC = [1, .84, .7, .58]; let W = 1, H = 1, lv = 0, dirty = true; const camP = new THREE.Vector3(0, 2, 12), camT = new THREE.Vector3(0, 1.7, 0); let camInit = false;
function resize() {
  if (!innerWidth || !innerHeight) return; W = innerWidth; H = innerHeight; R.setPixelRatio(Math.min(2, devicePixelRatio || 1, Math.sqrt(MAXPX / (W * H))) * SC[lv]); R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); dirty = true;
  document.documentElement.style.setProperty('--z', clamp(Math.min(W / 1366, H / 768), 1, 4).toFixed(3));   // 介面跟著畫面等比放大
}
addEventListener('resize', resize);
function fitD(h, w) { const t = Math.tan(cam.fov * Math.PI / 360); return Math.max(h / 2 / t, w / 2 / t / cam.aspect); }
const VP = new THREE.Vector3(), VT = new THREE.Vector3();
function camera(dt) {
  if (view === 'play') { const d = fitD(2.05, 1.85) + .65; VT.set(C.x * .08, 1.86, 0); VP.set(C.x * .3 + .12, 2.95, d); }
  else if (view === 'door') { const d = fitD(1.9, 1.9) + .8; VT.set(-.25, .82, .6); VP.set(-.15, 1.5, d); }
  else { const d = fitD(3.95, 2.3) + .8; VT.set(0, 1.72, 0); VP.set(.9, 2.5, d); }
  const k = camInit ? 1 - Math.exp(-dt * 4.5) : 1; camInit = true; camP.lerp(VP, k); camT.lerp(VT, k); cam.position.copy(camP); if (shake > 0 && CFG.shake) cam.position.x += Math.sin(clock * 70) * .02 * shake; cam.lookAt(camT);
}
function step(dt) {
  clock += dt; shake = Math.max(0, shake - dt * 2);
  [...jobs].forEach((j) => { j.t += dt; const k = Math.min(1, j.t / j.sec); j.fn(k); if (k >= 1) { jobs.delete(j); j.res(); } });
  if (!ready) return;
  // 移動
  if (st === 'aim') {
    aimT += dt;
    const ix = clamp((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0) + kx, -1, 1), iz = clamp((keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0) + kz, -1, 1), n = Math.hypot(ix, iz) || 1, a = 1 - Math.exp(-dt * 12);
    C.vx += (ix / n * .62 - C.vx) * a; C.vz += (iz / n * .62 - C.vz) * a; C.x = clamp(C.x + C.vx * dt, -LIM.x, LIM.x); C.z = clamp(C.z + C.vz * dt, LIM.z0, LIM.z1); GA.motor(ix || iz ? 1 : 0);
    if (CFG.aimSec) { const b = Math.ceil(aimLeft); aimLeft -= dt; if (Math.ceil(aimLeft) !== b && aimLeft > 0 && aimLeft < 3) GA.sfx('tick'); $('timeIn').style.width = clamp(aimLeft / CFG.aimSec, 0, 1) * 100 + '%'; if (aimLeft <= 0) { drop(); } }
  } else { const f = Math.pow(.8, dt * 60); C.vx *= f; C.vz *= f; }
  const swx = -C.vx * .22 + C.swing, swz = C.vz * .22;
  P.stick.rotation.z = -C.vx * .55; P.stick.rotation.x = C.vz * .55;
  P.bar.position.set(0, 2.62, C.z); P.trolley.position.set(C.x, 2.65, C.z);
  const L = 2.62 - (C.y + .28); P.hub.position.set(C.x + Math.sin(swx) * L, C.y, C.z - Math.sin(swz) * L); P.hub.rotation.set(-swz * .8, 0, swx * .8);
  const a = new THREE.Vector3(C.x, 2.62, C.z), b = P.hub.position.clone(); b.y += .27; const d = b.clone().sub(a), len = d.length(); cable.position.copy(a).addScaledVector(d, .5); cable.scale.y = len; cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), d.normalize());
  fingers.forEach((f) => { f.rotation.z = C.open; });
  if (held) { held.g.position.set(P.hub.position.x, C.y + held.off, P.hub.position.z); held.g.rotation.set(-swz, held.rot, swx); }
  // 瞄準提示：對準時光圈變綠、娃娃發亮、頭上出現點數
  const aim = st === 'aim', al = aim ? aligned() : null, c = al ? '#1fd65f' : '#ff3b3b'; ring.visible = beam.visible = aim;
  if (aim) { ring.position.set(C.x, FLOOR + .006, C.z); ring.material.color.set(c); beam.material.color.set(c); const top = C.y - .3; beam.position.set(C.x, (top + FLOOR) / 2, C.z); beam.scale.y = top - FLOOR; ring.position.x = al ? al.home.x : C.x; ring.position.z = al ? al.home.z : C.z; ring.material.depthTest = !!al; ring.scale.setScalar((al ? 1.25 * al.sc : 1) + Math.sin(clock * 8) * .06); }
  if (al !== step.last) { if (al) { GA.sfx('lock'); tag.material.map = al.size === 'C' ? tagT.C : (tagT[al.size] ||= spr('+' + CFG.size[al.size].pts, { S: '#bfe3ff', M: '#ffe08a', L: '#ffb0c8' }[al.size])); tag.material.needsUpdate = true; } step.last = al; }
  tag.visible = !!al; if (al) tag.position.set(al.home.x, FLOOR + topOf(al) + .16 + Math.sin(clock * 6) * .015, al.home.z);
  toys.forEach((t) => { if (!t) return; const g = t === al ? .22 + Math.sin(clock * 9) * .08 : 0; t.mats.forEach((m) => { if (m.emissive) m.emissiveIntensity = g; }); if (st === 'idle' && t.g.position.y === FLOOR) t.g.rotation.z = Math.sin(clock * 1.6 + t.i) * .02; });
  const on = (clock * (st === 'idle' ? 1.5 : 5) | 0) % 2; ['bulb0', 'bulb1'].forEach((n, i) => P[n].traverse((o) => { if (o.isMesh && o.material !== OUT) o.material.emissiveIntensity = on === i ? .9 : .05; }));
  conf.forEach((c2) => { if (c2.l <= 0) return; c2.l -= dt; c2.v.y -= 4.4 * dt; c2.o.position.addScaledVector(c2.v, dt); c2.o.rotation.x += dt * 9; c2.o.rotation.y += dt * 6; if (c2.o.position.y < .02) { c2.o.position.y = .02; c2.v.set(0, 0, 0); } c2.o.visible = c2.l > 0; });
  camera(dt);
}
const tagT = { C: spr('？獎', '#e2d4ff') };
let last = performance.now(), drawn = 0;
// 自動畫質：先量空畫面的更新率（30／60／120Hz），之後每 45 格比一次（去掉最慢 4 格的偶發卡頓）
const PF = { base: 0, b: [], before: 0, from: 0, lock: false, ok: 0, skip: 0 };
function pace(raw) {
  if (raw > 1 || PF.skip > 0) { PF.skip--; PF.b.length = 0; return; }
  PF.b.push(raw); let sum = 0; PF.b.forEach((v) => { sum += v; });
  if (!PF.base) { if (PF.b.length >= 16) { PF.base = clamp(PF.b.sort((a, b) => a - b)[8], 1 / 62, 1 / 24); PF.b.length = 0; $('load').remove(); } return; }
  if (PF.lock || PF.b.length < 45 && !(sum > 1.2 && PF.b.length > 11)) return;
  const v = PF.b.sort((a, b) => a - b), n = v.length - Math.min(4, v.length >> 2), avg = v.slice(0, n).reduce((a, b) => a + b, 0) / n; PF.base = clamp(v[n >> 1], 1 / 62, PF.base); PF.b.length = 0;
  if (PF.before && lv >= PF.from + 2 && avg > PF.before * .9) { lv = PF.from; PF.lock = true; resize(); return; }   // 降了也沒變快＝不是顯示卡的問題，還原
  if (avg > PF.base * 1.17) { PF.ok = 0; if (lv < SC.length - 1) { if (!PF.before) { PF.before = avg; PF.from = lv; } lv = Math.min(SC.length - 1, lv + (avg > PF.base * 2.4 ? 2 : 1)); PF.skip = 3; resize(); } }
  else { PF.ok++; PF.before = 0; }
}
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (raw <= 0) return;
  if (ready && !window.__noDraw) pace(raw);
  for (let n = window.__speed || 1; n > 0; n--) for (let left = Math.min(.25, raw); left > 1e-4;) { const d = Math.min(.034, left); step(d); left -= d; }   // 慢電腦補步數，遊戲時間不會變慢
  if (window.__noDraw || !ready || !PF.base) return;
  if ($('set').classList.contains('on') && !dirty) return;                 // 開老師設定時畫面不動，不重畫
  if (!dirty && now - drawn < 9.5) return;                                 // 120／144Hz 螢幕只畫一半
  if (!dirty && PF.ok > 1 && st === 'idle' && !jobs.size && camP.distanceToSquared(VP) < 1e-5 && now - drawn < 30) return;   // 待機 30 格就夠
  dirty = false; drawn = now; R.render(scene, cam);
}
addEventListener('visibilitychange', () => { PF.skip = 5; PF.b.length = 0; });
requestAnimationFrame(loop);

// ======================================================================
// 介面
// ======================================================================
let sayT = 0; function say(t, cls = 'info', sec = 2.2) { const m = $('msg'); m.textContent = t; m.className = 'on ' + cls; clearTimeout(sayT); sayT = setTimeout(() => { m.className = cls; }, sec * 1000); }
function priceTag() {   // 投幣機小螢幕：顯示現在一局幾點
  if (!ready) return; if (!priceTag.m) { const m = priceTag.m = new THREE.Mesh(new THREE.PlaneGeometry(.31, .112), new THREE.MeshBasicMaterial()); m.position.set(.42, .68, .735); scene.add(m); }
  const txt = EMBED ? '1張券' : CFG.cost + '點'; if (priceTag.v === txt) return; priceTag.v = txt; const c = document.createElement('canvas'); c.width = 310; c.height = 112; const x = c.getContext('2d'); x.fillStyle = '#2b2f42'; x.fillRect(0, 0, 310, 112); x.fillStyle = '#7dffb0'; x.font = '900 ' + (EMBED ? 76 : 82) + 'px "Microsoft JhengHei","Noto Sans TC","Noto Sans CJK TC",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 155, 60); priceTag.m.material.map?.dispose(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; priceTag.m.material.map = t; priceTag.m.material.needsUpdate = true;
}
function ui(pop) {
  priceTag();
  const k = kids[who];
  $('kids').innerHTML = kids.map((q, i) => `<button data-i="${i}" class="${i === who ? 'on' : ''}" ${st !== 'idle' ? 'disabled' : ''}><b>${q.name}</b><span>${q.pts} 點</span></button>`).join('');
  $('kids').querySelectorAll('button').forEach((b) => b.onclick = () => { who = +b.dataset.i; b.blur(); ui(); });
  const left = CFG.pity - k.pity, full = left <= 0; $('pity').className = (full ? 'full' : '') + (pop ? ' pop' : '');
  $('pityT').textContent = full ? '集氣滿了！對準就必中' : `集氣條　再掉 ${left} 次就必中`; $('pityB').innerHTML = Array.from({ length: CFG.pity }, (_, i) => `<i class="${i < k.pity ? 'on' : ''}"></i>`).join('');
  $('prize').innerHTML = [['L', '金色大'], ['M', '中娃娃'], ['S', '迷你']].map(([z, n]) => `<div class="${z}"><span>${n}</span><b>+${CFG.size[z].pts}</b></div>`).join('') + `<div class="C"><span>扭蛋</span><b>？</b></div><div class="Z"><span>掉落</span><b>+${CFG.slip}</b></div>`;
  $('pad').classList.toggle('off', st !== 'aim'); $('time').style.visibility = st === 'aim' && CFG.aimSec ? 'visible' : 'hidden';
  const b = $('go'); b.disabled = st === 'busy'; b.className = st === 'aim' ? 'grab' : ''; const lf = CFG.daily ? CFG.daily - k.plays : 1;
  b.innerHTML = st === 'aim' ? '抓！<small>空白鍵</small>' : st === 'busy' ? '……' : lf <= 0 ? `今天玩完了<small>每天 ${CFG.daily} 次</small>` : (EMBED ? (k.tickets > 0 ? '投 1 張入場券' : '入場券用完了') : `投 ${CFG.cost} 點`) + `<small>空白鍵${CFG.daily ? `・今天還有 ${lf} 次` : ''}</small>`;
}
function padOff() { document.querySelectorAll('#pad .dn').forEach((b) => b.classList.remove('dn')); kx = kz = 0; }
let endT = -9; const main = () => { if (st === 'idle' && clock - endT > .3) play(); else if (st === 'aim' && aimT > .3) drop(); };   // 連打空白鍵不會一直花點數
$('go').onclick = (e) => { e.currentTarget.blur(); main(); };
$('go').onpointerdown = (e) => { if (!e.isPrimary && st === 'aim' && aimT > .3) drop(); };   // 一手按方向、另一手按「抓！」
addEventListener('keydown', (e) => { if ($('set').classList.contains('on')) { if (e.key === 'Escape') closeSet(); return; } if (EMBED && e.key === 'Escape') return send('key:Escape'); if (/^Arrow/.test(e.key)) { keys[e.key] = 1; e.preventDefault(); } if (/^(Space|Enter|NumpadEnter)$/.test(e.code)) { e.preventDefault(); if (!e.repeat) main(); } });
addEventListener('keyup', (e) => { delete keys[e.key]; }); addEventListener('blur', () => { Object.keys(keys).forEach((k) => delete keys[k]); padOff(); GA.motor(0); });
// 切走分頁／最小化：聲音一起暫停，回來再接著響
document.addEventListener('visibilitychange', () => { const a = GA.ctx; if (!a) return; if (document.hidden) { GA.motor(0); a.suspend(); } else a.resume(); });
document.querySelectorAll('#pad button').forEach((b) => { const [dx, dz] = b.dataset.d.split(',').map(Number), off = () => { if (b.classList.contains('dn')) { b.classList.remove('dn'); kx -= dx; kz -= dz; } }; b.oncontextmenu = (e) => e.preventDefault(); b.onpointerdown = (e) => { e.preventDefault(); if (e.button) return; b.setPointerCapture(e.pointerId); if (!b.classList.contains('dn')) { b.classList.add('dn'); kx += dx; kz += dz; } }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = off; });
let allow = true, wantM = true, wantS = true; const applySound = () => { GA.setMusic(allow && wantM); GA.setSfx(allow && wantS); };
$('mus').onclick = (e) => { wantM = !wantM; applySound(); e.currentTarget.textContent = wantM ? '🎵 音樂：開' : '🎵 音樂：關'; e.currentTarget.blur(); };
$('sfx').onclick = (e) => { wantS = !wantS; applySound(); e.currentTarget.textContent = wantS ? '🔊 音效：開' : '🔇 音效：關'; e.currentTarget.blur(); };

// ---------- 老師設定 ----------
const F = [['size.S.pts', '小娃娃 點數', 0, 99], ['size.S.p', '小娃娃 夾牢 %', 0, 100], ['size.M.pts', '中娃娃 點數', 0, 199], ['size.M.p', '中娃娃 夾牢 %', 0, 100], ['size.L.pts', '大娃娃 點數', 0, 500], ['size.L.p', '大娃娃 夾牢 %', 0, 100], ['size.C.p', '扭蛋 夾牢 %', 0, 100], ['pity', '掉幾次後必中', 1, 20], ['cost', '一局花幾點', 1, 100], ['slip', '掉落安慰點數', 0, 20], ['aimSec', '移動秒數（0＝不限時）', 0, 60], ['daily', '每人每天幾次（0＝不限）', 0, 50]];
const get = (p) => p.split('.').reduce((o, k) => o[k], CFG), put = (p, v) => { const a = p.split('.'), l = a.pop(); a.reduce((o, k) => o[k], CFG)[l] = v; };
function openSet() { if (st !== 'idle') return say('等這一局結束再改設定', 'bad'); $('fs').innerHTML = F.map(([p, n, a, b]) => `<label>${n}<input type="number" inputmode="numeric" data-p="${p}" min="${a}" max="${b}" value="${get(p)}"></label>`).join('') + `<label>對準難度<select id="tol"><option value="1.4">簡單</option><option value="1">普通</option><option value=".7">困難</option></select></label><label>畫面震動<select id="shk"><option value="1">開</option><option value="0">關</option></select></label>`; $('shk').value = CFG.shake; $('shk').onchange = (e) => { CFG.shake = +e.target.value; }; $('tol').value = String(CFG.tol).replace(/^0/, ''); $('tol').onchange = (e) => { CFG.tol = +e.target.value; }; $('caps').value = CFG.capsule.join('\n');
  $('fs').querySelectorAll('input').forEach((i) => i.oninput = () => { const v = Math.round(+i.value); if (i.value === '' || !isFinite(v)) return; put(i.dataset.p, clamp(v, +i.min, +i.max)); calc(); }); $('fs').querySelectorAll('input').forEach((i) => i.onchange = () => { i.value = get(i.dataset.p); }); calc(); $('set').classList.add('on'); }
function calc() { const f = (v) => v.toFixed(1), b = bestReturn(), bad = b > CFG.cost; $('calc').className = bad ? 'bad' : ''; $('calc').innerHTML = `<b>每花 ${CFG.cost} 點，平均拿回：</b><br>只夾小 ${f(returnOf('S', .8))} 點・只夾中 ${f(returnOf('M', .8))} 點・只夾大 ${f(returnOf('L', .8))} 點<small>（假設 10 次對準 8 次）</small><br>最厲害的玩法：${f(b)} 點 ${bad ? '⚠️ 超過成本，學生可以一直賺點數' : '✅ 不會穩賺'}`; }
function closeSet() { CFG.capsule = $('caps').value.split('\n').map((s) => s.trim()).filter(Boolean); kids.forEach((k) => { k.pity = Math.min(k.pity, CFG.pity); }); ['S', 'M', 'L'].forEach((z) => { tagT[z]?.dispose(); delete tagT[z]; }); $('set').classList.remove('on'); store(); ui(); }
// ---------- 跟加分小工具溝通 ----------
if (EMBED) {
  document.body.classList.add('embed'); $('book').onclick = (e) => { e.currentTarget.blur(); if (st === 'idle') send('book'); };
  addEventListener('message', (e) => {
    const d = e.data || {}, k = kids[0]; if (d.src !== 'widget') return;
    if (d.cfg) { CFG = { ...CFG, ...d.cfg, size: { ...CFG.size, ...d.cfg.size } }; ['S', 'M', 'L'].forEach((z) => { tagT[z]?.dispose(); delete tagT[z]; }); }
    if (d.kid) Object.assign(k, d.kid); if (d.own) own = { ...d.own };
    if (d.cmd === 'sound') allow = d.on !== false, applySound();
    else if (d.cmd === 'go') { asking = false; begin(k); }
    else if (d.cmd === 'no') { asking = false; say(d.text, 'bad'); ui(); }
    else if (d.cmd === 'key') dispatchEvent(new KeyboardEvent(d.down ? 'keydown' : 'keyup', { key: d.key, code: d.code }));
    else ui();
  });
}
$('gear').onclick = (e) => { e.currentTarget.blur(); openSet(); }; $('setX').onclick = closeSet; $('setD').onclick = () => { const caps = $('caps').value; CFG = JSON.parse(JSON.stringify(DEF)); CFG.capsule = caps.split('\n').map((s) => s.trim()).filter(Boolean); $('set').classList.remove('on'); openSet(); }; let sure = 0; $('setR').onclick = (e) => { const b = e.currentTarget; if (!sure) { sure = setTimeout(() => { sure = 0; b.textContent = '重設學生點數'; }, 3000); b.textContent = '再按一次，確定重設'; return; } clearTimeout(sure); sure = 0; b.textContent = '重設學生點數'; kids.forEach((k) => { k.pts = 100; k.pity = 0; k.plays = 0; }); closeSet(); say('三位學生都重設成 100 點', 'info'); };
window.__claw = { C, kids, SLOTS, get st() { return st; }, get cfg() { return CFG; }, get toys() { return toys; }, decide, returnOf, bestReturn, play, drop, step, aligned, draw: () => R.render(scene, cam), info: R.info };
