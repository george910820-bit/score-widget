/* 虎尾大賽車 2.0：比賽規則（不含畫面和聲音）。瀏覽器和 Node 都能跑，所以可以快轉 50 場。
   車子沿著賽道走：s＝開了多遠，d＝左右位置（負＝左邊橘色，正＝右邊紫色）。 */
(function (root, make) { const m = make(); if (typeof module === 'object' && module.exports) module.exports = m; else root.KartCore = m; })(typeof self !== 'undefined' ? self : this, () => {
  'use strict';
  const DT = 1 / 60, V = 2.71;      // V＝沒有加速時的速度
  const RULE = {
    hw: 2.05, lane: 1.3, home: .5, room: 1.4, lat: 2.6, dmax: 1.67, W: .868, len: 1.232,          // 路的一半寬、加速帶在哪、放開按鈕會停的範圍、左右移動速度、最靠邊的位置、車寬、車長
    padGain: .40, padT: 1.5, goldT: 2.2, padHit: .75,    // 加速帶
    dr1: .7, dr2: 1.4, drGain: .30, drT1: .7, drT2: 1.2, // 甩尾：按多久、快多少、快多久
    startGain: .35, startT: .8,                          // 起跑加速
    rocketGain: .45, shieldT: 8, towelK: .6, towelT: 1.2, towelFly: .9, range: 6, imm: 4, hitMax: 4,
    syT: 8, syW: .66, syK: .7, syTime: 1.0,               // 糖蜜：留在路上幾秒、多寬、壓到剩幾成速度、慢幾秒
    gongK: .75, gongT: 1.2, gongFly: .55,                // 大鑼
    caneW: .9, caneK: .75, caneT: .8,                   // 甘蔗
    trainK: .6, trainT: .9,                              // 撞到五分車
    roul: 1.0, autoUse: .7,
    cuFree: 1.5, cu: .02, cuMax: .08, rescue: 15
  };
  const TRACK = (() => {
    const raw = [0,-6.609,0.102,-6.61,0.205,-6.61,0.307,-6.612,0.409,-6.614,0.511,-6.616,0.614,-6.619,0.716,-6.622,0.818,-6.626,0.92,-6.629,1.023,-6.633,1.125,-6.637,1.227,-6.642,1.329,-6.647,1.431,-6.652,1.534,-6.657,1.636,-6.662,1.738,-6.668,1.84,-6.673,1.942,-6.679,2.044,-6.685,2.147,-6.689,2.249,-6.695,2.351,-6.7,2.453,-6.706,2.555,-6.71,2.657,-6.716,2.76,-6.721,2.862,-6.726,2.964,-6.729,3.066,-6.734,3.168,-6.738,3.271,-6.741,3.373,-6.745,3.475,-6.747,3.577,-6.749,3.68,-6.752,3.782,-6.753,3.884,-6.754,3.987,-6.754,4.089,-6.754,4.191,-6.753,4.293,-6.752,4.396,-6.75,4.498,-6.746,4.6,-6.743,4.702,-6.738,4.805,-6.732,4.907,-6.726,5.009,-6.719,5.111,-6.71,5.212,-6.701,5.314,-6.69,5.416,-6.678,5.517,-6.666,5.619,-6.65,5.72,-6.635,5.821,-6.62,5.922,-6.602,6.022,-6.584,6.123,-6.565,6.223,-6.546,6.324,-6.527,6.424,-6.507,6.525,-6.487,6.625,-6.466,6.725,-6.446,6.825,-6.425,6.925,-6.404,7.025,-6.381,7.125,-6.359,7.224,-6.335,7.324,-6.312,7.423,-6.287,7.522,-6.263,7.621,-6.237,7.72,-6.21,7.819,-6.183,7.917,-6.155,8.015,-6.125,8.113,-6.094,8.21,-6.061,8.307,-6.029,8.403,-5.994,8.498,-5.958,8.594,-5.921,8.689,-5.883,8.783,-5.844,8.877,-5.803,8.97,-5.76,9.062,-5.716,9.154,-5.67,9.244,-5.621,9.333,-5.571,9.421,-5.519,9.507,-5.464,9.592,-5.408,9.675,-5.348,9.757,-5.286,9.837,-5.222,9.914,-5.155,9.99,-5.086,10.062,-5.014,10.132,-4.94,10.2,-4.863,10.265,-4.784,10.327,-4.703,10.387,-4.62,10.444,-4.535,10.499,-4.448,10.551,-4.361,10.602,-4.271,10.649,-4.181,10.695,-4.089,10.739,-3.997,10.781,-3.903,10.82,-3.809,10.858,-3.714,10.894,-3.618,10.929,-3.522,10.962,-3.425,10.994,-3.328,11.024,-3.231,11.053,-3.132,11.081,-3.034,11.107,-2.935,11.131,-2.835,11.153,-2.736,11.174,-2.635,11.194,-2.535,11.212,-2.434,11.229,-2.334,11.245,-2.232,11.259,-2.131,11.272,-2.03,11.284,-1.928,11.295,-1.826,11.304,-1.725,11.312,-1.623,11.319,-1.52,11.324,-1.418,11.329,-1.316,11.331,-1.214,11.333,-1.112,11.333,-1.009,11.331,-0.907,11.327,-0.805,11.323,-0.702,11.317,-0.6,11.309,-0.498,11.3,-0.396,11.288,-0.295,11.276,-0.193,11.263,-0.092,11.247,0.009,11.23,0.11,11.212,0.211,11.192,0.311,11.171,0.411,11.148,0.511,11.125,0.611,11.101,0.71,11.074,0.809,11.047,0.907,11.018,1.006,10.988,1.103,10.958,1.201,10.925,1.298,10.891,1.395,10.857,1.491,10.821,1.587,10.783,1.682,10.745,1.777,10.706,1.871,10.665,1.965,10.623,2.058,10.579,2.151,10.534,2.242,10.488,2.334,10.44,2.424,10.392,2.514,10.341,2.603,10.29,2.692,10.237,2.779,10.182,2.866,10.126,2.951,10.068,3.036,10.009,3.119,9.948,3.201,9.885,3.282,9.821,3.362,9.755,3.44,9.688,3.517,9.619,3.593,9.548,3.666,9.476,3.739,9.402,3.81,9.327,3.879,9.251,3.948,9.174,4.015,9.096,4.081,9.017,4.146,8.936,4.209,8.855,4.271,8.772,4.332,8.69,4.392,8.606,4.45,8.521,4.508,8.436,4.565,8.349,4.619,8.263,4.674,8.175,4.727,8.087,4.779,7.998,4.829,7.909,4.879,7.819,4.927,7.728,4.974,7.637,5.021,7.545,5.065,7.452,5.108,7.358,5.149,7.263,5.188,7.168,5.226,7.073,5.262,6.977,5.298,6.881,5.332,6.784,5.365,6.686,5.397,6.589,5.427,6.49,5.455,6.392,5.482,6.292,5.507,6.193,5.529,6.092,5.55,5.992,5.568,5.891,5.584,5.789,5.597,5.687,5.606,5.585,5.613,5.483,5.617,5.381,5.618,5.278,5.614,5.176,5.606,5.075,5.595,4.973,5.581,4.873,5.563,4.773,5.54,4.674,5.515,4.576,5.486,4.478,5.456,4.382,5.422,4.286,5.386,4.191,5.347,4.097,5.307,4.004,5.265,3.911,5.222,3.819,5.177,3.728,5.131,3.637,5.084,3.546,5.036,3.456,4.988,3.366,4.94,3.276,4.89,3.187,4.84,3.098,4.79,3.009,4.74,2.92,4.689,2.831,4.638,2.742,4.589,2.652,4.539,2.562,4.49,2.472,4.442,2.381,4.395,2.289,4.35,2.197,4.305,2.105,4.262,2.011,4.221,1.916,4.182,1.821,4.145,1.724,4.111,1.627,4.079,1.529,4.049,1.431,4.022,1.332,3.996,1.232,3.972,1.133,3.948,1.033,3.926,0.933,3.905,0.833,3.883,0.733,3.863,0.632,3.843,0.532,3.823,0.431,3.805,0.33,3.788,0.23,3.77,0.129,3.754,0.027,3.739,-0.074,3.726,-0.175,3.713,-0.277,3.701,-0.379,3.69,-0.481,3.682,-0.583,3.673,-0.685,3.667,-0.787,3.662,-0.889,3.66,-0.992,3.658,-1.094,3.659,-1.196,3.661,-1.298,3.666,-1.4,3.672,-1.502,3.68,-1.604,3.691,-1.706,3.704,-1.807,3.719,-1.907,3.738,-2.008,3.758,-2.107,3.784,-2.205,3.813,-2.302,3.844,-2.398,3.88,-2.492,3.92,-2.584,3.964,-2.675,4.012,-2.764,4.062,-2.851,4.115,-2.937,4.171,-3.022,4.228,-3.105,4.287,-3.188,4.348,-3.269,4.41,-3.349,4.474,-3.429,4.538,-3.508,4.603,-3.588,4.667,-3.668,4.731,-3.748,4.794,-3.829,4.857,-3.909,4.92,-3.991,4.982,-4.073,5.043,-4.155,5.104,-4.238,5.164,-4.322,5.222,-4.406,5.28,-4.492,5.335,-4.579,5.389,-4.667,5.441,-4.757,5.491,-4.848,5.538,-4.94,5.582,-5.034,5.623,-5.129,5.661,-5.225,5.696,-5.322,5.727,-5.421,5.754,-5.521,5.777,-5.621,5.796,-5.722,5.811,-5.824,5.823,-5.926,5.83,-6.028,5.835,-6.131,5.836,-6.233,5.834,-6.335,5.829,-6.437,5.821,-6.539,5.811,-6.64,5.798,-6.742,5.783,-6.842,5.766,-6.943,5.746,-7.043,5.726,-7.143,5.704,-7.243,5.681,-7.342,5.656,-7.441,5.629,-7.539,5.601,-7.637,5.571,-7.734,5.54,-7.831,5.508,-7.928,5.473,-8.023,5.437,-8.118,5.397,-8.212,5.357,-8.305,5.314,-8.397,5.271,-8.489,5.226,-8.58,5.179,-8.671,5.132,-8.761,5.083,-8.85,5.033,-8.938,4.981,-9.025,4.928,-9.112,4.873,-9.198,4.817,-9.282,4.759,-9.366,4.7,-9.448,4.639,-9.529,4.577,-9.608,4.513,-9.686,4.447,-9.763,4.379,-9.838,4.309,-9.911,4.238,-9.982,4.164,-10.052,4.089,-10.119,4.012,-10.184,3.933,-10.248,3.853,-10.31,3.772,-10.37,3.689,-10.428,3.605,-10.484,3.519,-10.539,3.433,-10.593,3.346,-10.644,3.257,-10.694,3.168,-10.743,3.078,-10.79,2.987,-10.836,2.896,-10.88,2.804,-10.923,2.711,-10.965,2.617,-11.005,2.523,-11.044,2.429,-11.081,2.333,-11.117,2.238,-11.152,2.142,-11.185,2.045,-11.218,1.948,-11.248,1.85,-11.277,1.752,-11.306,1.654,-11.333,1.555,-11.358,1.456,-11.382,1.357,-11.405,1.257,-11.426,1.157,-11.446,1.056,-11.464,0.956,-11.481,0.855,-11.496,0.754,-11.51,0.652,-11.523,0.551,-11.533,0.449,-11.542,0.347,-11.549,0.245,-11.554,0.143,-11.557,0.041,-11.559,-0.062,-11.559,-0.164,-11.556,-0.266,-11.552,-0.368,-11.546,-0.471,-11.539,-0.573,-11.53,-0.675,-11.519,-0.776,-11.507,-0.878,-11.493,-0.979,-11.478,-1.08,-11.461,-1.181,-11.443,-1.282,-11.424,-1.383,-11.404,-1.483,-11.383,-1.583,-11.36,-1.683,-11.336,-1.782,-11.31,-1.881,-11.284,-1.98,-11.256,-2.078,-11.228,-2.177,-11.198,-2.275,-11.167,-2.372,-11.135,-2.469,-11.102,-2.566,-11.068,-2.662,-11.032,-2.758,-10.996,-2.854,-10.958,-2.949,-10.919,-3.043,-10.878,-3.137,-10.837,-3.231,-10.794,-3.324,-10.75,-3.416,-10.705,-3.508,-10.659,-3.6,-10.612,-3.69,-10.562,-3.78,-10.512,-3.869,-10.46,-3.957,-10.407,-4.044,-10.352,-4.13,-10.295,-4.216,-10.237,-4.3,-10.178,-4.383,-10.116,-4.465,-10.052,-4.545,-9.987,-4.623,-9.919,-4.7,-9.85,-4.776,-9.779,-4.849,-9.706,-4.921,-9.631,-4.99,-9.554,-5.058,-9.476,-5.124,-9.396,-5.188,-9.314,-5.25,-9.232,-5.31,-9.148,-5.368,-9.063,-5.426,-8.976,-5.48,-8.889,-5.534,-8.801,-5.585,-8.712,-5.636,-8.622,-5.684,-8.531,-5.731,-8.44,-5.777,-8.347,-5.821,-8.255,-5.865,-8.161,-5.906,-8.067,-5.947,-7.973,-5.986,-7.878,-6.024,-7.782,-6.061,-7.687,-6.097,-7.591,-6.132,-7.494,-6.166,-7.397,-6.198,-7.3,-6.231,-7.203,-6.262,-7.105,-6.292,-7.007,-6.322,-6.909,-6.351,-6.811,-6.379,-6.712,-6.406,-6.613,-6.433,-6.514,-6.459,-6.415,-6.484,-6.316,-6.509,-6.216,-6.533,-6.117,-6.557,-6.017,-6.579,-5.917,-6.601,-5.817,-6.622,-5.717,-6.641,-5.616,-6.659,-5.515,-6.676,-5.414,-6.692,-5.312,-6.706,-5.211,-6.717,-5.109,-6.729,-5.007,-6.738,-4.905,-6.747,-4.803,-6.755,-4.701,-6.761,-4.599,-6.766,-4.497,-6.77,-4.395,-6.773,-4.292,-6.776,-4.19,-6.778,-4.088,-6.779,-3.985,-6.779,-3.883,-6.778,-3.781,-6.777,-3.679,-6.775,-3.576,-6.773,-3.474,-6.771,-3.372,-6.767,-3.27,-6.764,-3.167,-6.759,-3.065,-6.754,-2.963,-6.749,-2.861,-6.745,-2.759,-6.739,-2.657,-6.733,-2.554,-6.727,-2.452,-6.721,-2.35,-6.715,-2.248,-6.709,-2.146,-6.702,-2.044,-6.696,-1.942,-6.689,-1.84,-6.683,-1.737,-6.677,-1.635,-6.67,-1.533,-6.665,-1.431,-6.659,-1.329,-6.653,-1.227,-6.647,-1.125,-6.642,-1.023,-6.637,-0.92,-6.633,-0.818,-6.628,-0.716,-6.624,-0.614,-6.62,-0.511,-6.617,-0.409,-6.615,-0.307,-6.613,-0.205,-6.612,-0.102,-6.61], N = raw.length / 2, P = [];
    for (let i = 0; i < N; i++) P.push([raw[i * 2], raw[i * 2 + 1]]);
    let L = 0; for (let i = 0; i < N; i++) { const a = P[i], b = P[(i + 1) % N]; L += Math.hypot(b[0] - a[0], b[1] - a[1]); }
    const ang = P.map((_, i) => { const a = P[(i - 4 + N) % N], b = P[(i + 4) % N]; return Math.atan2(b[0] - a[0], b[1] - a[1]); });
    return { name: '糖廠站', N, P, L, ang,
      zones: [[.14, .28, 1], [.34, .43, 1], [.57, .72, 1]].map(([a, b, sg]) => ({ a, b, sg })),   // 可以甩尾的彎道，都往右
      pads: [[.045, -1.3], [.12, 1.3], [.465, -1.3], [.90, 1.3]], boxes: [.15, .65],
      canes: [[.50, .85], [.80, -.85]], train: { f: .505, d: .85 } };
  })();
  // 賽道位置 → 地圖座標
  function at(T, s, d) {
    const u = ((s / T.L) % 1 + 1) % 1 * T.N, i = Math.floor(u) % T.N, j = (i + 1) % T.N, f = u - Math.floor(u), a = T.P[i], b = T.P[j];
    let da = T.ang[j] - T.ang[i]; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
    const h = T.ang[i] + da * f, sx = Math.sin(h), cz = Math.cos(h);
    return { x: a[0] + (b[0] - a[0]) * f - cz * d, z: a[1] + (b[1] - a[1]) * f + sx * d, h };
  }
  // 每一圈的變化
  const PHASE = {
    warm: { id: 'warm', boxes: 0, canes: [], gold: 0 },
    box: { id: 'box', boxes: 1, canes: [], gold: 0, say: '禮物箱出現！', sub: '開過去就有道具' },
    train: { id: 'train', boxes: 1, canes: [], train: 1, gold: 0, say: '五分車要過平交道！', sub: '紫色那邊會擋住，靠橘邊' },
    cane2: { id: 'cane2', boxes: 1, canes: [0, 1], gold: 0, say: '甘蔗掉在路上！', sub: '左邊右邊都有，閃開' },
    mix: { id: 'mix', boxes: 1, canes: [1], train: 1, gold: 0, say: '五分車來了！', sub: '紫色那邊會擋住，靠橘邊' },
    last: { id: 'last', boxes: 1, canes: [], gold: 1, say: '最後一圈！', sub: '金色加速帶，衝更久' }
  };
  const PLAN = { 5: ['warm', 'box', 'train', 'cane2', 'last'], 3: ['box', 'mix', 'last'] };
  // 電腦車手的程度：pad 會不會去吃加速帶、drift 會不會甩尾、wrong 按反、rt 反應秒數、notice 發現按反要幾秒、lapse 分心（每秒機率）、lapseT 分心幾秒
  const KID = {
    weak: { n: '弱', pad: .45, drift: .25, wrong: .30, rt: .75, notice: 1.0, lapse: 1 / 12, lapseT: 4, early: .5, off: .35, start: .2 },
    slow: { n: '慢', pad: .65, drift: .35, wrong: .10, rt: 1.0, notice: .8, lapse: 1 / 40, lapseT: 2, early: .4, off: .35, start: .2 },
    adhd: { n: '常分心', pad: .75, drift: .6, wrong: .20, rt: .35, notice: .5, lapse: 1 / 12, lapseT: 4, early: .4, off: .25, start: .5 },
    norm: { n: '普通', pad: .75, drift: .5, wrong: .10, rt: .45, notice: .6, lapse: 1 / 45, lapseT: 2, early: .3, off: .25, start: .5 },
    good: { n: '高手', pad: .97, drift: .95, wrong: .02, rt: .2, notice: .3, lapse: 0, lapseT: 0, early: .05, off: .1, start: .9 },
    idle: { n: '都不按', idle: 1, pad: 0, drift: 0, start: 0 }
  };
  // 道具機率：第一名、中間、最後一名
  const TABLE = {
    all: [[['shield', .45], ['syrup', .35], ['rocket', .20]], [['rocket', .35], ['towel', .30], ['syrup', .20], ['shield', .15]], [['rocket', .45], ['gong', .30], ['towel', .25]]],
    safe: [[['shield', .65], ['rocket', .35]], [['rocket', .7], ['shield', .3]], [['rocket', 1]]]
  };
  const DUO = [['rocket', .64], ['towel', .36]];   // 只剩兩台車時，後面那台不出大鑼
  // 車庫：level＝等級，perk＝特長。買來的車最多只快 0.3%，其他都是特長
  const CARS = {
    sugar: { n: '小糖車', lv: 0, say: '沒有特長' }, towelcar: { n: '毛巾車', lv: 0, say: '沒有特長' }, cane: { n: '甘蔗車', lv: 0, say: '沒有特長' },
    rocketcar: { n: '火箭頭', lv: 1, perk: 'start', say: '起跑加速 3 倍久' }, jeep: { n: '大腳吉普', lv: 1, perk: 'tire', say: '不怕路上的障礙' },
    drifter: { n: '甩尾跑車', lv: 2, perk: 'drift', say: '甩尾加速久 20%' }, magnet: { n: '磁鐵車', lv: 2, perk: 'magnet', say: '加速帶比較好吃到' },
    gold: { n: '金光戰車', lv: 3, perk: 'shield', fast: .003, say: '開場有護體，快一點點' }
  }, LEVEL = ['普通', '稀有', '史詩', '傳說'];
  const PERK = { startX: 3, driftX: 1.2, magnetX: 1.1 };
  const ITEM = { shield: '金光護體', rocket: '火箭', towel: '虎尾毛巾', syrup: '糖蜜', gong: '布袋戲大鑼' };
  const ATTACK = { towel: 1, syrup: 1, gong: 1 };
  function rng(seed) { let x = (Math.imul(seed, 2654435761) | 0) || 1; const n = () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return (x >>> 0) % 1e6 / 1e6; }; for (let i = 0; i < 5; i++) n(); return n; }

  function create(o) {
    const T = TRACK, R = { ...RULE, ...(o.rule || {}) }, L = T.L, laps = o.laps || 5, r = rng(o.seed || 1), n = o.cars.length, plan = PLAN[laps];
    const goal = laps * L, items = o.items || 'all';
    const grid = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[grid[i], grid[j]] = [grid[j], grid[i]]; }
    const cars = o.cars.map((c, i) => ({
      i, car: c.car || 'sugar', driver: c.driver || 'bear', perk: !o.fair && CARS[c.car] && CARS[c.car].perk || '', plus: !o.fair && CARS[c.car] && CARS[c.car].fast || 0, used: 0, name: c.name, bot: c.bot ? KID[c.bot] : null, level: c.bot || null, auto: c.auto !== false, plan: {}, lapse: 0, keep: 0,
      s: -.8 - 1.6 * (grid[i] % 2), d: (grid[i] - (n - 1) / 2) * 1.08, v: 0, dir: 0, lastK: 0, pressIn: false, h: 0,
      bo: 0, bg: 0, why: '', it: null, itT: 0, roll: 0, use: false, sh: 0, slow: 0, slowK: 1, by: '', imm: 0, push: 0, lap: 0, fin: 0, place: 0, rank: 0,
      hits: 0, blocks: 0, loss: 0, pads: 0, drifts: 0, got: 0, canes: 0, bump: 0, startOk: false, one: !!c.one, side: grid[i] >= n / 2 ? 1 : -1, down: false, hold: false, skip: false, shove: 0, tap: 0, tapT: 0, hitBy: { towel: 0, syrup: 0, gong: 0 }, trains: 0
    }));
    const G = { T, R, L, laps, cars, time: 0, dropNo: 0, phase: PHASE[plan[0]], phaseNo: 1, warned: 0, ev: [], fly: [], drops: [], haz: [], boxOff: {}, done: false, firstFin: 0, leadCh: 0 };
    let leader = -1, order = cars.map((c) => c.i);
    const emit = (t, c, x) => G.ev.push({ t, i: c ? c.i : -1, ...x });
    const zone = (f) => T.zones.find((c) => f >= c.a && f < c.b);
    const boost = (c, t, g, why) => { if (c.bo > 0 && c.bg > g) c.bo = Math.max(c.bo, t); else { c.bo = t; c.bg = g; } c.why = why; };
    // 被打：護體擋掉；4 秒內不會再被打；一場最多 4 次。回傳 true＝這次攻擊用掉了
    const hit = (c, k, t, why) => {
      if (c.sh > 0) { if (ATTACK[why]) { if (c.sh > 100) c.used++; c.sh = 0; c.blocks++; emit('block', c, { why }); return true; } return false; }
      if (ATTACK[why]) { if (c.imm > 0 || c.hits >= R.hitMax) return false; c.hits++; c.hitBy[why]++; c.imm = t + R.imm; } else if (why === 'train') c.trains++; else c.canes++;
      c.slow = t; c.slowK = k; c.by = why; c.loss += t * (1 - k); emit('hit', c, { why }); return true;
    };
    // 這一圈路上的障礙
    const layout = () => { G.haz = G.phase.canes.map((q) => ({ id: 'c' + q, f: T.canes[q][0], d: T.canes[q][1], kind: 'cane', q })); if (G.phase.train) G.haz.push({ id: 't', f: T.train.f - .014, d: T.train.d, kind: 'train', q: 0 }); }; layout();
    const front = () => { let m = -1e9; for (const c of cars) if (c.s > m) m = c.s; return m; };
    function useItem(c, lead) {
      const k = c.it; c.it = null; c.itT = 0; c.use = false;
      if (k === 'rocket') { const g = (lead - c.s) / V; boost(c, g < 1 ? .6 : g < 2.5 ? 1.0 : 1.5, R.rocketGain, 'rocket'); emit('rocket', c); }
      else if (k === 'shield') { c.sh = Math.max(c.sh, R.shieldT); emit('shield', c); }
      else if (k === 'syrup') { const q = { id: ++G.dropNo, s: c.s - .95, d: c.d, by: c.i, t: R.syT, arm: .3 }; q.f = ((q.s / L) % 1 + 1) % 1; G.drops.push(q); emit('syrup', c, { id: q.id }); }
      else if (k === 'gong') {
        const to = cars.filter((z) => z !== c && !z.fin && z.s > c.s && (z.s - c.s) / V < R.range);
        if (!to.length) { boost(c, .6, R.rocketGain, 'rocket'); emit('rocket', c, { swap: 1 }); }
        else { to.forEach((z) => G.fly.push({ to: z, t: R.gongFly, kind: 'gong' })); emit('gong', c, { to: to.map((z) => z.i) }); }
      } else {
        let to = null; for (const z of cars) if (z !== c && !z.fin && z.s > c.s && (z.s - c.s) / V < R.range && (!to || z.s < to.s)) to = z;
        if (!to) { boost(c, .6, R.rocketGain, 'rocket'); emit('rocket', c, { swap: 1 }); }     // 前面沒有車：變成小火箭
        else { G.fly.push({ to, t: R.towelFly, kind: 'towel' }); emit('towel', c, { to: to.i }); }
      }
    }
    const PADS = T.pads.map(([f, d], i) => ({ id: i, f, d }));
    // 電腦車手：決定按左、按右或不按
    function drive(c) {
      const K = c.bot, t = G.time; if (K.idle) return 0;
      if (c.lapse > 0) { c.lapse -= DT; return c.keep; }
      if (K.lapse && r() < K.lapse * DT) { c.lapse = K.lapseT * (.5 + r()); c.keep = r() < .5 ? 0 : c.lastK; return c.keep; }
      const lap = Math.floor(c.s / L), f = c.s / L - lap, cv = zone(f);
      const flip = (q, want) => { if (q.wrong) { if (q.w0 === undefined) q.w0 = t; if (t - q.w0 < K.notice) return -want; } return want; };
      const ahead = (pf) => { let g = pf - f, l = lap; if (g < -.001) { g += 1; l++; } return { sec: g * L / V, l }; };
      const soon = (list) => { let b = null; for (const x of list) { const a = ahead(x.f); if (a.sec < 2.2 && (!b || a.sec < b.sec)) b = { ...x, id: a.l + '_' + x.id, sec: a.sec }; } return b; };
      // 障礙和糖蜜：看得到就閃
      const near = (list, W, see) => {
        const h = soon(list); if (!h || Math.abs(c.d - h.d) >= W + .1) return 0;
        const q = c.plan['h' + h.id] || (c.plan['h' + h.id] = { go: r() < see, at: t + K.rt * (.6 + r() * .8), wrong: r() < K.wrong });
        if (!q.go || t < q.at || h.sec > 1.3) return 0;
        const okR = h.d + W < R.dmax, okL = h.d - W > -R.dmax; return flip(q, okR && okL ? (c.d >= h.d ? 1 : -1) : okR ? 1 : -1);
      };
      let away = near(G.haz, R.caneW, K.pad * .9 + .05); if (!away) away = near(G.drops.filter((q) => q.by !== c.i), R.syW, K.pad * .6); if (away) return away;
      const p = soon(PADS);
      if (p) {
        const q = c.plan['p' + p.id] || (c.plan['p' + p.id] = { go: r() < K.pad, off: (r() - .5) * 2 * K.off, wrong: r() < K.wrong, at: t + K.rt * (.6 + r() * .8) });
        const need = Math.abs(p.d - c.d) / R.lat, busy = cv && c.h > 0 && K.drift > .5;
        if (q.go && t >= q.at && Math.abs(p.d - c.d) > .3 && (!busy || p.sec < need + .25)) return flip(q, Math.sign(p.d + q.off - c.d));
      }
      if (cv) {
        const id = 'c' + lap + cv.a, q = c.plan[id] || (c.plan[id] = { go: r() < K.drift, at: t + K.rt * (.6 + r() * .8), wrong: r() < K.wrong, rel: cv.b - K.early * r() * (cv.b - cv.a) });
        if (q.go && t >= q.at && f < q.rel) { const w = flip(q, cv.sg); if (w === cv.sg && c.lastK === w && !c.pressIn) return 0; return w; }
      }
      return 0;
    }
    // 起跑：GO 前 0.3 秒到後 0.6 秒按下去就有起跑加速，按太早不處罰
    G.startBoost = (i) => { const c = cars[i]; if (c.startOk || G.time > .6) return false; c.startOk = true; const pk = c.perk === 'start'; if (pk) c.used++; boost(c, R.startT * (pk ? PERK.startX : 1), R.startGain, 'start'); if (c.one) c.skip = true; emit('start', c, { pk }); return true; };
    cars.forEach((c) => { if (c.perk === 'shield') c.sh = 999; });
    cars.forEach((c) => { if (c.bot && r() < (c.bot.start || 0)) c.startAt = .05 + r() * .4; });

    // 一顆按鈕：按一下換到另一邊；彎道（或彎道前半秒內）按住就往內側甩尾
    function oneKey(c, down, up) {
      if (G.time <= DT * 1.5) c.down = down;
      if (down && !c.down) {
        if (c.skip && G.time < .7) c.skip = false;            // 起跑那一下只算起跑加速
        else { c.tap = up && c.side === up.sg ? G.time : 0; if (up) { c.side = up.sg; c.hold = true; } else { c.side = -c.side; c.hold = false; } emit('steer', c, { k: c.side }); }
      }
      if (!down && c.down && c.tap && G.time - c.tap < .25) { c.side = -c.side; emit('steer', c, { k: c.side }); }      // 彎道裡短按一下，一樣是換邊
      if (!down) { c.hold = false; c.tap = 0; } c.down = down; c.pressIn = !!(c.hold && up);
      if (c.pressIn) return up.sg;
      if (!up) c.hold = false;                              // 出彎就算結束，下一個彎要重新按
      const g = c.side * R.lane - c.d; return Math.abs(g) > (c.lastK ? .035 : .12) ? Math.sign(g) : 0;
    }
    G.step = (input) => {
      G.time += DT; const lead = front();
      // 每圈變化：領先的車開到終點線時換；3 秒前先提醒
      if (G.phaseNo < laps) {
        const left = (G.phaseNo * L - lead) / V;
        if (left < 3 && G.warned < G.phaseNo) { G.warned = G.phaseNo; emit('warn', null, { ph: PHASE[plan[G.phaseNo]] }); }
        if (left <= 0) { G.phase = PHASE[plan[G.phaseNo]]; G.phaseNo++; layout(); emit('phase', null, { ph: G.phase }); }
      }
      for (const c of cars) {
        if (c.startAt && G.time >= c.startAt) { c.startAt = 0; G.startBoost(c.i); }
        if (c.fin) {   // 衝線後慢慢停在前面
          const stop = goal + 9.5 - c.place * 1.7; c.v = Math.min(c.v, Math.max(0, (stop - c.s) * 1.1)); c.s += c.v * DT; c.d += ((c.place % 2 ? -.9 : .9) - c.d) * DT * 1.5; c.dir = 0; c.h = 0; if (c.sh > 0) c.sh -= DT; continue;
        }
        let k = c.bot ? drive(c) : (input && input[c.i]) || 0;
        const lap = Math.floor(c.s / L), f = c.s / L - lap, cv = zone(f), up = cv || zone((f + .5 * V / L) % 1);
        if (c.one) { if (c.bot) { const w = k; if (c.tapT > 0) c.tapT -= DT; if (w && up && w === up.sg) k = 1; else { if (w && w !== c.side && !c.down && !(c.tapT > 0)) c.tapT = .12; k = c.tapT > 0 ? 1 : 0; } } k = oneKey(c, !!k, up); }
        else if (k !== c.lastK && k) emit('steer', c, { k });
        c.dir = k;
        if (c.shove > 0) { c.shove -= DT; c.d = Math.max(-R.dmax, c.d - Math.sign(T.train.d) * 7 * DT); if (c.d < -.35) c.shove = 0; }      // 撞到五分車：被彈到旁邊
        else if (k) c.d = Math.max(-R.dmax, Math.min(R.dmax, c.d + k * R.lat * DT)); else if (!c.one && Math.abs(c.d) > R.home) c.d -= (c.d - Math.sign(c.d) * R.home) * .5 * DT;      // 放開就留在自己的位置，只有太靠邊才會慢慢回來一點
        // 甩尾：在彎道（或彎道前半秒內）按下往內的方向，一直按住
        if (!c.one) if (k !== c.lastK) c.pressIn = !!(k && up && k === up.sg); else if (!up) c.pressIn = false;
        c.lastK = k;
        if (k && cv && k === cv.sg && c.pressIn && !c.slow) { const b = c.h; c.h += DT; if (!b) emit('drift', c); if (b < R.dr1 && c.h >= R.dr1) emit('spark', c, { lv: 1 }); if (b < R.dr2 && c.h >= R.dr2) emit('spark', c, { lv: 2 }); }
        else if (c.h > 0) { if (c.h >= R.dr1) { const lv = c.h >= R.dr2 ? 2 : 1; c.drifts++; const pk = c.perk === 'drift'; if (pk) c.used++; boost(c, (lv === 2 ? R.drT2 : R.drT1) * (pk ? PERK.driftX : 1), R.drGain, 'drift'); emit('release', c, { lv, pk }); } else emit('driftEnd', c); c.h = 0; }
        // 速度
        let cu = Math.max(0, Math.min(R.cuMax, ((lead - c.s) / V - R.cuFree) * R.cu)); const left = laps - c.s / L; if (left < .5) cu *= Math.max(0, left) / .5;
        let v = V * (1 + cu + c.plus + (o.fast && o.fast[c.i] || 0));
        if (c.bo > 0) { v *= 1 + c.bg; c.bo -= DT; if (c.bo <= 0) { c.bg = 0; c.why = ''; } }
        if (c.slow > 0) { c.slow -= DT; v = Math.min(v, V) * c.slowK; if (c.slow <= 0) { c.slow = 0; emit('ok', c, { why: c.by }); c.by = ''; } }
        if (G.firstFin && G.time - G.firstFin > R.rescue) v = V * 2;
        c.v += (v - c.v) * Math.min(1, DT * 9);
        const s0 = c.s; c.s += c.v * DT + c.push; c.push = 0;
        const pass = (pf) => { const a = (Math.floor(s0 / L) + pf) * L; return (s0 < a && c.s >= a) || (s0 < a + L && c.s >= a + L); };
        for (let q = 0; q < T.pads.length; q++) if (pass(T.pads[q][0]) && Math.abs(c.d - T.pads[q][1]) < R.padHit * (c.perk === 'magnet' ? PERK.magnetX : 1)) { const pk = Math.abs(c.d - T.pads[q][1]) >= R.padHit; if (pk) c.used++; c.pads++; boost(c, G.phase.gold ? R.goldT : R.padT, R.padGain, 'pad'); emit('pad', c, { q, gold: G.phase.gold, pk }); }
        if (G.phase.boxes && items !== 'off') for (let q = 0; q < T.boxes.length; q++) if (pass(T.boxes[q])) {
          const lane = c.d < -1 ? 0 : c.d < 0 ? 1 : c.d < 1 ? 2 : 3; G.boxOff[q + '_' + lane] = G.time + 1.2; emit('box', c, { q, lane, full: !!(c.it || c.roll > 0) });
          if (!c.it && c.roll <= 0) { c.roll = R.roul; }
        }
        for (const h of G.haz) if (pass(h.f) && Math.abs(c.d - h.d) < R.caneW) {
          if (c.perk === 'tire') { c.used++; emit('crush', c, { kind: h.kind, q: h.q }); if (h.kind === 'train') c.shove = .3; continue; }      // 大腳吉普：壓過甘蔗、撞開不減速
          if (h.kind === 'cane') { emit('cane', c, { q: h.q }); hit(c, R.caneK, R.caneT, 'cane'); } else { emit('train', c); hit(c, R.trainK, R.trainT, 'train'); c.shove = .3; }
        }
        for (const q of G.drops) if (q.t > 0 && q.arm <= 0 && q.by !== c.i && pass(q.f) && Math.abs(c.d - q.d) < R.syW && hit(c, R.syK, R.syTime, 'syrup')) { q.t = 0; emit('splat', c, { id: q.id }); }
        // 道具
        if (c.roll > 0) {
          c.roll -= DT;
          if (c.roll <= 0) {
            const alive = cars.filter((z) => !z.fin), rank = alive.filter((z) => z.s > c.s).length, W = items === 'all' && alive.length === 2 && rank === 1 ? DUO : TABLE[items][rank === 0 ? 0 : rank === alive.length - 1 ? 2 : 1];
            const u = r(); let q = 0; for (const [kk, w] of W) { q += w; if (u < q) { c.it = kk; break; } } if (!c.it) c.it = W[0][0];
            c.got++; c.itT = c.auto ? (c.bot && !c.bot.idle ? c.bot.rt * (1 + r()) : R.autoUse) : 1e9; emit('item', c, { k: c.it });
          }
        } else if (c.it) { c.itT -= DT; if (c.itT <= 0 || c.use) useItem(c, lead); }
        if (c.sh > 0) { c.sh -= DT; if (c.sh <= 0) { c.sh = 0; emit('shieldEnd', c); } }
        if (c.imm > 0) c.imm -= DT;
        if (c.bump > 0) c.bump -= DT;
        const l2 = Math.floor(c.s / L);
        if (l2 > c.lap) {
          c.lap = l2;
          if (l2 >= laps) { c.fin = G.time; c.place = cars.filter((z) => z.fin).length; c.bo = 0; c.slow = 0; c.by = ''; c.it = null; c.roll = 0; if (c.place === 1) G.firstFin = G.time; emit('finish', c, { place: c.place }); }
          else emit('lap', c, { lap: l2 + 1, last: l2 + 1 === laps });
        }
      }
      for (const f of G.fly) if (f.t > 0) { f.t -= DT; if (f.t <= 0 && !f.to.fin) hit(f.to, f.kind === 'gong' ? R.gongK : R.towelK, f.kind === 'gong' ? R.gongT : R.towelT, f.kind); }
      if (G.fly.length) G.fly = G.fly.filter((f) => f.t > 0);
      for (const q of G.drops) { q.t -= DT; q.arm -= DT; } if (G.drops.length) G.drops = G.drops.filter((q) => q.t > 0);
      // 碰車：只會互相推開，不會變慢
      for (let it = 0; it < 2; it++) for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
        const A = cars[a], B = cars[b]; if (A.fin || B.fin) continue; const ds = A.s - B.s, dd = A.d - B.d, over = R.W + .16 - Math.abs(dd);
        // 還沒碰到但很近：慢慢讓開，畫面上才看得清楚每台車
        if (!it && over <= 0 && Math.abs(ds) < R.len * 1.15 && Math.abs(dd) < R.room) { const q = Math.sign(dd) * Math.min(1.5 * DT, (R.room - Math.abs(dd)) / 2); A.d = Math.max(-R.dmax, Math.min(R.dmax, A.d + q)); B.d = Math.max(-R.dmax, Math.min(R.dmax, B.d - q)); }
        if (Math.abs(ds) < R.len && over > 0) {
          const sg = dd < 0 ? -1 : dd > 0 ? 1 : (a % 2 ? 1 : -1), q = sg * Math.min(5.5 * DT, over), lim = (x) => Math.max(-R.dmax, Math.min(R.dmax, x)), a0 = A.d, b0 = B.d;
          A.d = lim(a0 + q / 2); B.d = lim(b0 - q / 2);      // 一人讓一半；有一台已經靠邊，就由另一台全讓
          const left = q - (A.d - a0) + (B.d - b0); if (Math.abs(left) > 1e-6) { const b1 = B.d; B.d = lim(B.d - left); A.d = lim(A.d + left - (b1 - B.d)); }
          if (Math.abs(A.d - B.d) < R.W * .6) { const p = .8 * DT * (ds < 0 ? -1 : 1); A.push += p; B.push -= p; }
          if (over > .22 && A.bump <= 0 && B.bump <= 0) { A.bump = B.bump = .8; emit('bump', A, { b }); }
        }
      }
      // 名次
      const od = cars.slice().sort((x, y) => (x.fin || 1e9) - (y.fin || 1e9) || y.s - x.s); od.forEach((c, i) => { c.rank = i + 1; });
      if (od[0].i !== leader) { if (leader >= 0) G.leadCh++; leader = od[0].i; }
      const no = od.map((c) => c.i); if (G.time > 1) for (const c of cars) { const was = order.indexOf(c.i), now = no.indexOf(c.i); if (now < was && !c.fin) emit('pass', c, { place: now + 1 }); else if (now > was && !c.fin) emit('passed', c, { place: now + 1 }); } order = no;
      if (cars.every((c) => c.fin)) G.done = true;
    };
    return G;
  }
  // 快轉跑完一場
  function run(o) { const G = create(o); while (!G.done && G.time < 240) { G.step(null); G.ev.length = 0; } return G; }
  return { DT, V, RULE, TRACK, PHASE, PLAN, KID, ITEM, CARS, LEVEL, PERK, TABLE, at, create, run };
});
