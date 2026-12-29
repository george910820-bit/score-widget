/* 虎尾大賽車 2.0：3D 畫面（three.js）。方塊車版，正式造型之後再換。 */
window.KartView = (() => {
  'use strict';
  const T3 = window.THREE, INK = '#33222b', CC = ['#ff5a4f', '#3d9bff', '#37c26b', '#ffd02e'], SH = ['●', '▲', '■', '★'];
  const FONT = '"PingFang TC","Microsoft JhengHei","Noto Sans TC","Noto Sans CJK TC",sans-serif';
  const V3 = T3.Vector3, col = (c) => new T3.Color(c);
  const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T3.CanvasTexture(c); t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 4; return t; };
  const grad = (() => { const t = new T3.DataTexture(new Uint8Array([165, 165, 165, 255, 220, 220, 220, 255, 255, 255, 255, 255]), 3, 1, T3.RGBAFormat); t.minFilter = t.magFilter = T3.NearestFilter; t.needsUpdate = true; return t; })();
  const toonV = () => new T3.MeshToonMaterial({ vertexColors: true, gradientMap: grad });
  const lineMat = (w) => { const m = new T3.MeshBasicMaterial({ color: INK, side: T3.BackSide }); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${w.toFixed(4)};`); }; m.customProgramCacheKey = () => 'ol' + w; return m; };

  // 把很多小零件合成一個網格：整個場景只要畫幾次，舊筆電也順
  class Batch {
    constructor() { this.p = []; this.n = []; this.c = []; this.o = []; }
    add(geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, line = true) {
      const g = geo.index ? geo.toNonIndexed() : geo, m = new T3.Matrix4().compose(new V3(x, y, z), new T3.Quaternion().setFromEuler(new T3.Euler(rx, ry, rz)), new V3(sx, sy, sz)), nm = new T3.Matrix3().getNormalMatrix(m);
      const a = g.attributes.position, b = g.attributes.normal, k = col(color), v = new V3(), P = this.base || null;
      const flip = sx * sy * sz < 0;      // 鏡射的零件要把三角形倒過來，不然會變黑
      for (let q = 0; q < a.count; q++) {
        const i = flip ? q - q % 3 + (2 - q % 3) : q; v.fromBufferAttribute(a, i).applyMatrix4(m); if (P) v.applyMatrix4(P); this.p.push(v.x, v.y, v.z); if (line) this.o.push(v.x, v.y, v.z);
        v.fromBufferAttribute(b, i).applyMatrix3(nm).normalize(); if (P) v.transformDirection(P); this.n.push(v.x, v.y, v.z); if (line) this.o.push(v.x, v.y, v.z);
        this.c.push(k.r, k.g, k.b);
      }
      return this;
    }
    group(x, y, z, ry = 0, s = 1) { this.base = new T3.Matrix4().compose(new V3(x, y, z), new T3.Quaternion().setFromEuler(new T3.Euler(0, ry, 0)), new V3(s, s, s)); return this; }
    end() { this.base = null; return this; }
    mesh(w = .03) {
      const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T3.Float32BufferAttribute(this.c, 3));
      const m = new T3.Mesh(g, toonV());
      if (w && this.o.length) { const P = [], N = []; for (let i = 0; i < this.o.length; i += 6) { P.push(this.o[i], this.o[i + 1], this.o[i + 2]); N.push(this.o[i + 3], this.o[i + 4], this.o[i + 5]); } const h = new T3.BufferGeometry(); h.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); h.setAttribute('normal', new T3.Float32BufferAttribute(N, 3)); m.add(new T3.Mesh(h, lineMat(w))); }
      return m;
    }
  }
  const Bx = (w, h, d, r = .05) => new T3.RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), Cy = (a, b, h, n = 14) => new T3.CylinderGeometry(a, b, h, n), Ic = (r, n = 2) => new T3.IcosahedronGeometry(r, n);

  function create(cv, T, at) {
    const R = new T3.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); R.outputColorSpace = T3.SRGBColorSpace;
    const sc = new T3.Scene(); sc.background = col('#79cf5f');
    sc.add(new T3.HemisphereLight('#ffffff', '#c4e0b0', 2.1)); const sun = new T3.DirectionalLight('#fff3dc', 1.9); sun.position.set(-7, 14, 8); sc.add(sun);
    const PITCH = 60 * Math.PI / 180, cam = new T3.PerspectiveCamera(28, 1, .5, 160);

    // ---------- 地面和賽道 ----------
    const grass = canvas(256, 256, (x) => { x.fillStyle = '#7fd364'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#76ca5c'; x.fillRect(0, 0, 128, 256); for (let i = 0; i < 240; i++) { x.fillStyle = i % 2 ? '#6abf51' : '#8fdd74'; const a = Math.random() * 256, b = Math.random() * 256; x.fillRect(a, b, 3, 7); } }); grass.wrapS = grass.wrapT = T3.RepeatWrapping; grass.repeat.set(24, 18);
    { const g = new T3.Mesh(new T3.PlaneGeometry(96, 72), new T3.MeshBasicMaterial({ map: grass })); g.rotation.x = -Math.PI / 2; g.position.y = -.02; sc.add(g); }
    const M = 400;
    function ribbon(a, b, y, mat, rep, s0 = 0, s1 = T.L) {
      const pos = [], uv = [], ix = [], n = Math.max(2, Math.round(M * (s1 - s0) / T.L));
      for (let k = 0; k <= n; k++) { const s = s0 + (s1 - s0) * k / n, p = at(T, s, a), q = at(T, s, b); pos.push(p.x, y, p.z, q.x, y, q.z); uv.push(0, (s - s0) / rep, 1, (s - s0) / rep); if (k < n) { const i = k * 2; ix.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); } }
      const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); g.setIndex(ix); mat.side = T3.DoubleSide; const m = new T3.Mesh(g, mat); sc.add(m); return m;
    }
    const flat = (c, o) => new T3.MeshBasicMaterial({ color: c, ...o }), HW = KartCore.RULE.hw, CW = .36, OUT = HW + CW + .07;
    ribbon(-HW - CW - .07, HW + CW + .07, 0, flat(INK), 1);
    ribbon(-HW, HW, .006, flat('#6d7280'), 1);
    // 左邊緣橘色三角、右邊緣紫色斜線：顏色加形狀，色弱也分得出來
    const edge = (l) => { const t = canvas(64, 128, (x) => { x.fillStyle = l ? '#ff9a1f' : '#9a5cff'; x.fillRect(0, 0, 64, 128); x.fillStyle = l ? '#fff0d0' : '#eadcff'; x.beginPath(); if (l) { x.moveTo(8, 40); x.lineTo(56, 40); x.lineTo(32, 92); } else { x.moveTo(0, 20); x.lineTo(64, 64); x.lineTo(64, 108); x.lineTo(0, 64); } x.fill(); }); t.wrapT = T3.RepeatWrapping; return new T3.MeshBasicMaterial({ map: t }); };
    ribbon(-HW - CW, -HW, .01, edge(1), .72); ribbon(HW, HW + CW, .01, edge(0), .72);
    { const t = canvas(16, 64, (x) => { x.clearRect(0, 0, 16, 64); x.fillStyle = '#ffffffb0'; x.fillRect(0, 0, 16, 30); }); t.wrapT = T3.RepeatWrapping; const lm = new T3.MeshBasicMaterial({ map: t, transparent: true }), lf = new T3.MeshBasicMaterial({ map: t, transparent: true, opacity: .45 }); ribbon(-.04, .04, .012, lm, 1.1); for (const d of [-1.03, 1.03]) ribbon(d - .03, d + .03, .012, lf, 1.1); }
    // 甩尾彎道：內側一條青色亮線
    T.zones.forEach((z) => { ribbon(HW - .3, HW - .08, .014, flat('#5ff3e4'), 1, z.a * T.L, z.b * T.L); });
    // 起跑線
    { const t = canvas(256, 48, (x) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 3; j++) { x.fillStyle = (i + j) % 2 ? '#222' : '#fff'; x.fillRect(i * 16, j * 16, 16, 16); } }); const p = at(T, 0, 0), m = new T3.Mesh(new T3.PlaneGeometry(HW * 2, .55), new T3.MeshBasicMaterial({ map: t })); m.rotation.set(-Math.PI / 2, 0, p.h + Math.PI / 2 + Math.PI / 2); m.rotation.z = p.h; m.position.set(p.x, .016, p.z); m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, p.h, 0); sc.add(m); }

    // ---------- 加速帶 ----------
    const padTex = (c, d) => canvas(128, 176, (x) => { x.fillStyle = c; x.beginPath(); x.roundRect(4, 4, 120, 168, 18); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 9; x.stroke(); x.fillStyle = d; for (const y of [26, 84]) { x.beginPath(); x.moveTo(24, y + 44); x.lineTo(64, y); x.lineTo(104, y + 44); x.lineTo(104, y + 66); x.lineTo(64, y + 24); x.lineTo(24, y + 66); x.fill(); } });
    const TX = { l: padTex('#ff9a1f', '#fff'), r: padTex('#9a5cff', '#fff'), g: padTex('#ffd21a', '#b35a00') };
    const flatAt = (tex, s, d, w, h, y) => { const p = at(T, s, d), m = new T3.Mesh(new T3.PlaneGeometry(w, h), new T3.MeshBasicMaterial({ map: tex, transparent: true })); m.rotation.order = 'YXZ'; m.rotation.set(-Math.PI / 2, p.h + Math.PI, 0); m.position.set(p.x, y, p.z); sc.add(m); return m; };
    const pads = T.pads.map(([f, d]) => ({ d, m: flatAt(d < 0 ? TX.l : TX.r, f * T.L, d, 1.35, 1.5, .02) }));

    // ---------- 場景（全部合成一個網格） ----------
    const S = new Batch(), sh = new Batch(), blob = (x, z, a, b = a) => sh.add(new T3.CircleGeometry(1, 18), '#5fb04a', x, -.008, z, -Math.PI / 2, 0, 0, a, b, 1, false);
    const tree = (x, z, s, c) => { S.group(x, 0, z, 0, s).add(Cy(.09, .13, .6, 8), '#9a6a3f', 0, .3, 0).add(Ic(.5), c, 0, .95, 0).add(Ic(.36), c, .32, .76, .14).end(); blob(x + .12, z + .06, .62 * s, .46 * s); };
    { // 糖廠（放在賽道中間）
      const X = 3.0, Z = -.9; blob(X, Z + .35, 3.4, 1.9);
      S.group(X, 0, Z).add(Bx(4.4, 1.5, 2), '#f6ecd6', 0, .75, 0).add(Bx(4.7, .2, 2.25), '#7b8794', 0, 1.56, 0);
      for (let i = 0; i < 3; i++) S.add(new T3.CylinderGeometry(.01, .86, .6, 4, 1), '#8f9cab', -1.45 + i * 1.45, 1.95, 0, 0, Math.PI / 4, 0, 1.15, 1, 1.5);
      for (let i = 0; i < 4; i++) S.add(Bx(.55, .55, .06, .02), '#7fd0ff', -1.6 + i * .8, .62, 1.02);
      S.add(Bx(1.1, 1, 1.3), '#e0806a', 2.75, .5, .25).add(Cy(.24, .38, 3.6), '#eadfcd', -2.75, 1.8, .1).add(Cy(.29, .31, .18), '#e8503f', -2.75, 3.1, .1).add(Cy(.27, .29, .18), '#e8503f', -2.75, 3.5, .1).end();
      const t = canvas(512, 116, (x) => { x.fillStyle = '#ffd02e'; x.fillRect(0, 0, 512, 116); x.strokeStyle = INK; x.lineWidth = 10; x.strokeRect(5, 5, 502, 106); x.fillStyle = INK; x.font = '900 78px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('虎尾糖廠', 256, 62); });
      const m = new T3.Mesh(new T3.PlaneGeometry(2.5, .57), new T3.MeshBasicMaterial({ map: t })); m.position.set(X, 1.72, Z + 1.24); m.rotation.x = -.55; sc.add(m);
    }
    { // 甘蔗田（左邊內場）
      const g = Cy(.05, .06, .9, 5), lf = new T3.ConeGeometry(.17, .5, 5); blob(-4.6, -.5, 2.6, 2.1);
      for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) { const x = -6.3 + i * .43 + (j % 2) * .16, z = -1.9 + j * .66, h = .85 + ((i * 7 + j * 5) % 4) * .1; if (Math.hypot((x + 4.6) / 2.4, (z + .5) / 1.9) > 1) continue; S.add(g, '#c9d86a', x, .45 * h, z, 0, 0, 0, 1, h, 1).add(lf, j % 2 ? '#4fb45a' : '#66c763', x, h * .9 + .15, z); }
    }
    { // 五分車（賽道後面的鐵軌）
      const Z = -11.9; S.add(Bx(44, .05, 1.1, .01), '#d8c39c', 0, .0, Z, 0, 0, 0, 1, 1, 1, false); for (const q of [-.28, .28]) S.add(Bx(44, .07, .07, .01), '#7a8291', 0, .07, Z + q, 0, 0, 0, 1, 1, 1, false); for (let i = -37; i < 38; i++) S.add(Bx(.14, .05, .9, .01), '#8d6b4a', i * .59, .035, Z, 0, 0, 0, 1, 1, 1, false);
      const wheel = (x) => { for (const q of [-.36, .36]) S.add(Cy(.18, .18, .09, 12), INK, x, .28, Z + q, Math.PI / 2, 0, 0, 1, 1, 1, false); };
      S.add(Bx(2, .75, .85, .1), '#ff8a2a', 5, .8, Z).add(Bx(.8, .8, .85, .08), '#ffd02e', 4.55, 1.45, Z).add(Bx(.95, .14, 1, .05), '#e8503f', 4.55, 1.92, Z).add(Cy(.11, .13, .4), INK, 5.6, 1.35, Z); [4.4, 5, 5.6].forEach(wheel);
      ['#58b8ff', '#7ed66b', '#ff7f9b'].forEach((c, i) => { const x = 2.6 - i * 2.2; S.add(Bx(1.9, .38, .85, .05), c, x, .58, Z); for (let j = 0; j < 7; j++) S.add(Cy(.1, .1, 1.7, 7), j % 2 ? '#7fae3a' : '#a9cf52', x, .88 + (j > 3 ? .18 : 0), Z - .3 + (j % 4) * .2 + (j > 3 ? .1 : 0), 0, 0, Math.PI / 2); wheel(x - .6); wheel(x + .6); });
    }
    { // 看台
      const X = -3.6, Z = -10.0; ['#8fa0ff', '#7c8df2', '#8fa0ff'].forEach((c, i) => S.add(Bx(5, .28, .42, .04), c, X, .14 + i * .28, Z - i * .4)); const cs = ['#ffcc80', '#ff8a80', '#fff176', '#80deea', '#f48fb1', '#a5d6a7'];
      for (let i = 0; i < 33; i++) { const r = i % 3; S.add(Ic(.12, 1), cs[i * 5 % 6], X - 2.3 + (i / 3 | 0) * .45 + r * .1, .42 + r * .28, Z - r * .4, 0, 0, 0, 1, 1.2, 1); }
    }
    [[-11.8, -7.2], [-13, -3], [-12.6, 1.6], [-12.2, 5.4], [-9.4, 7.6], [-5.6, 7.9], [-2.2, 6.6], [.6, 6.4], [3.4, 7.8], [7, 7.6], [10.4, 6], [12.4, 2.6], [12.7, -1.4], [12, -5.4], [9.8, -7.8], [8.4, -11.4], [-8.6, -11.6], [-.4, -11.8], [13.6, -9.6], [-14.4, -10], [6.6, 1.2], [-7, 1.4], [4.8, 2.0], [-1.6, 1.2], [15.4, 4.8], [-15.6, 4], [0.4, 9.8], [-12, 9.6], [12.4, 10], [6, 10.6]].map(([x, z]) => Math.hypot(x, z) > 6.5 ? [x * 1.2, z * 1.22] : [x, z]).forEach(([x, z], i) => {   // 樹不能擋到路：樹頂在畫面上會往上長，擋到就往下移
      const s = .95 + (i * 7 % 5) * .1, clear = (zz) => [0, .7, 1.5].every((h) => T.P.every((p) => Math.hypot(p[0] - x, p[1] - (zz - h * s)) > OUT + .05 + .5 * s)); let n = 0; while (!clear(z) && n++ < 12) z += .3 * (z > 5 ? 1 : 0) || 9e9; if (z < 1e3 && clear(z)) tree(x, z, s, ['#57c35a', '#66cc5c', '#3fae62'][i % 3]); });
    // 平交道：鐵軌從糖廠出來，穿過賽道
    const CR = at(T, T.train.f * T.L, 0), RX = CR.x, SIGN = [[.95, CR.z - OUT - .28], [-.95, CR.z + OUT + 1.55]];
    { const y0 = CR.z - OUT, y1 = CR.z + OUT, rail = (a, b, h) => { const m = (a + b) / 2, l = b - a; for (const q of [-.28, .28]) S.add(Bx(.07, h, l, .01), '#7a8291', RX + q, h, m, 0, 0, 0, 1, 1, 1, false); };
      for (const [a, b] of [[-3.6, y0], [y1, 17]]) { S.add(Bx(1.1, .05, b - a, .01), '#d8c39c', RX, 0, (a + b) / 2, 0, 0, 0, 1, 1, 1, false); rail(a, b, .06); for (let z = a + .3; z < b; z += .59) S.add(Bx(.9, .05, .14, .01), '#8d6b4a', RX, .035, z, 0, 0, 0, 1, 1, 1, false); }
      S.add(Bx(1.0, .02, y1 - y0, .005), '#a9845c', RX, .012, CR.z, 0, 0, 0, 1, 1, 1, false); rail(y0, y1, .014);
      for (const [ox, z] of SIGN) { S.group(RX + ox, 0, z).add(Cy(.05, .05, 1.5, 8), '#ffffff', 0, .75, 0).add(Bx(.26, .12, .1, .02), INK, 0, .98, .03); for (const q of [-1, 1]) S.add(Bx(.95, .15, .05, .02), '#ffffff', 0, 1.42, .05 + q * .01, 0, 0, q * .75).add(Bx(.2, .16, .06, .01), '#e8383f', q * .27, 1.42 + .25, .05 + q * .01, 0, 0, q * .75, 1, 1, 1, false).add(Bx(.2, .16, .06, .01), '#e8383f', -q * .27, 1.42 - .25, .05 + q * .01, 0, 0, q * .75, 1, 1, 1, false); S.end(); }
    }
    // 輪胎牆（彎道外側）
    for (const [f, s] of [[.18, -1], [.22, -1], [.26, -1], [.38, -1], [.62, -1], [.67, -1], [.72, -1], [.80, -1]]) for (let j = -3; j <= 3; j++) { const p = at(T, f * T.L + j * .36, s * (OUT + .45)); for (let h = 0; h < 2; h++) S.add(new T3.TorusGeometry(.13, .07, 6, 10), (j + h) % 2 ? '#ffffff' : '#ff5a4f', p.x, .07 + h * .14, p.z, Math.PI / 2, 0, 0); }
    { // 起跑拱門
      const p = at(T, 0, 0), A = at(T, 0, -OUT - .25), B = at(T, 0, OUT + .25); for (const q of [A, B]) S.add(Cy(.12, .15, 2.1), '#ff4f86', q.x, 1.05, q.z);
      const t = canvas(1024, 150, (x) => { x.fillStyle = '#ff4f86'; x.fillRect(0, 0, 1024, 150); x.fillStyle = '#fff'; x.font = '900 104px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('虎尾大賽車', 512, 80); });
      S.add(Bx(5.8, .62, .16, .05), '#ff4f86', p.x, 2.2, p.z, 0, p.h, 0);
      for (const q of [1, -1]) { const m = new T3.Mesh(new T3.PlaneGeometry(4.3, .56), new T3.MeshBasicMaterial({ map: t })); m.position.set(p.x + Math.sin(p.h) * .09 * q, 2.2, p.z + Math.cos(p.h) * .09 * q); m.rotation.y = p.h + (q < 0 ? Math.PI : 0); sc.add(m); }
    }
    { const m = sh.mesh(0); m.material = new T3.MeshBasicMaterial({ vertexColors: true }); sc.add(m); } sc.add(S.mesh(.03));
    const arch = at(T, 0, 0);

    // ---------- 會動的五分車 ----------
    const lampM = [flat('#5a2a2a'), flat('#5a2a2a')]; for (const [ox, z] of SIGN) [-1, 1].forEach((q, i) => { const m = new T3.Mesh(Ic(.1, 1), lampM[i]); m.position.set(RX + ox + q * .17, .98, z + .1); sc.add(m); });
    const redT = canvas(64, 64, (x) => { x.clearRect(0, 0, 64, 64); x.fillStyle = '#ff3b3bb8'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#ffffffc0'; x.beginPath(); x.moveTo(0, 0); x.lineTo(24, 0); x.lineTo(64, 40); x.lineTo(64, 64); x.lineTo(56, 64); x.lineTo(0, 8); x.fill(); }); redT.wrapS = redT.wrapT = T3.RepeatWrapping;
    const redZ = ribbon(.04, HW, .018, new T3.MeshBasicMaterial({ map: redT, transparent: true }), 1.4, T.train.f * T.L - 1.05, T.train.f * T.L + 1.05); redZ.visible = false;
    const train = new T3.Group(); { const B = new Batch(), wh = (z) => { for (const q of [-.4, .4]) B.add(Cy(.18, .18, .09, 12), INK, q, .26, z, 0, 0, Math.PI / 2, 1, 1, 1, false); };
      B.add(Bx(.85, .72, 2, .1), '#ff8a2a', 0, .72, 0).add(Bx(.88, .18, .12, .03), '#ffffff', 0, .5, 1.0).add(Bx(.3, .19, .13, .02), '#e8383f', -.22, .5, 1.003, 0, 0, 0, 1, 1, 1, false).add(Bx(.3, .19, .13, .02), '#e8383f', .28, .5, 1.003, 0, 0, 0, 1, 1, 1, false).add(Cy(.12, .12, .1, 12), '#fff6c0', 0, .86, 1.02, Math.PI / 2)
        .add(Bx(.85, .72, .8, .08), '#ffd02e', 0, 1.32, -.5).add(Bx(.98, .14, .98, .05), '#e8503f', 0, 1.74, -.5).add(Bx(.6, .36, .05, .02), '#7fd0ff', 0, 1.36, -.09).add(Cy(.11, .14, .42), INK, 0, 1.25, .55).add(Cy(.17, .12, .12), INK, 0, 1.5, .55); [-.62, 0, .62].forEach(wh);
      B.add(Bx(.85, .32, 1.8, .05), '#58b8ff', 0, .55, -2.1); for (let j = 0; j < 7; j++) B.add(Cy(.1, .1, 1.65, 7), j % 2 ? '#7fae3a' : '#a9cf52', -.3 + (j % 4) * .2 + (j > 3 ? .1 : 0), .82 + (j > 3 ? .18 : 0), -2.1, Math.PI / 2); wh(-1.55); wh(-2.65); train.add(B.mesh(.028)); }
    const TZ0 = CR.z - OUT - 1.25, TZ1 = CR.z - .3 - 1.06; let tz = 0, tsm = 0; train.position.set(RX, .06, TZ0); sc.add(train);

    // ---------- 糖蜜、大鑼的震波 ----------
    const gooG = (() => { const sh = new T3.Shape(), n = 26; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, k = .52 + Math.sin(a * 3 + 1) * .06 + Math.sin(a * 5) * .05; i ? sh.lineTo(Math.cos(a) * k, Math.sin(a) * k) : sh.moveTo(Math.cos(a) * k, Math.sin(a) * k); } return new T3.ShapeGeometry(sh); })();
    const goo = [...Array(12)].map(() => { const g = new T3.Group(), o = new T3.Mesh(gooG, flat('#fff')), k = new T3.Mesh(gooG, flat(INK)), b = new T3.Mesh(gooG, flat('#8a4a1a')), h = new T3.Mesh(gooG, flat('#c98434')); [[k, 1.28, .019], [o, 1.2, .021], [b, 1, .024], [h, .34, .027]].forEach(([m, s, y]) => { m.rotation.x = -Math.PI / 2; m.scale.setScalar(s); m.position.y = y; g.add(m); }); h.position.x = -.14; h.position.z = -.14; g.visible = false; sc.add(g); return { g, o, k: 0, id: 0 }; });
    const wave = new T3.Mesh(new T3.RingGeometry(.86, 1, 56), new T3.MeshBasicMaterial({ color: '#ffd21a', transparent: true, depthWrite: false })); wave.rotation.x = -Math.PI / 2; wave.position.y = .05; wave.visible = false; sc.add(wave); let wvT = 0;

    // ---------- 禮物箱、甘蔗 ----------
    const bx = new Batch().add(Bx(.56, .5, .56, .05), '#ff6fa8').add(Bx(.6, .14, .6, .04), '#ff8dbb', 0, .27, 0).add(Bx(.14, .56, .6, .02), '#ffe04a', 0, .03, 0).add(Bx(.6, .56, .14, .02), '#ffe04a', 0, .03, 0).add(new T3.TorusGeometry(.1, .045, 6, 10), '#ffe04a', -.1, .42, 0, 0, 0, .5).add(new T3.TorusGeometry(.1, .045, 6, 10), '#ffe04a', .1, .42, 0, 0, 0, -.5).mesh(.028);
    const boxes = []; T.boxes.forEach((f, q) => [-1.5, -.5, .5, 1.5].forEach((d, l) => { const m = bx.clone(), p = at(T, f * T.L, d); m.position.set(p.x, .45, p.z); m.visible = false; m.scale.setScalar(.001); sc.add(m); boxes.push({ m, key: q + '_' + l, k: 0 }); }));
    const cnB = new Batch(); [[-.25, .1, .1], [0, .1, -.1], [.25, .1, .06], [-.12, .29, .02], [.13, .29, -.04], [0, .47, 0]].forEach(([x, y, r], i) => { cnB.add(Cy(.1, .1, 1.25, 8), i % 2 ? '#a9cf52' : '#8fbf45', x, y, 0, Math.PI / 2 + r * .3, r, 0); for (const q of [-.3, .1, .45]) cnB.add(Cy(.112, .112, .05, 8), '#5d8a2c', x + Math.sin(r) * q, y, q, Math.PI / 2, r, 0, 1, 1, 1, false); }); [[-.4, .5], [.42, -.45], [.35, .5]].forEach(([x, z]) => cnB.add(new T3.ConeGeometry(.1, .6, 5), '#4fb45a', x, .12, z, 1.3, x * 2, 0));
    const cn0 = cnB.mesh(.03), canes = T.canes.map(([f, d]) => { const m = cn0.clone(), p = at(T, f * T.L, d); m.position.set(p.x, 8, p.z); m.scale.setScalar(1.3); m.rotation.y = p.h + .35; m.visible = false; sc.add(m); return { m, y: 8, vy: 0, sh: 0 }; });

    // ---------- 方塊車 ----------
    const wheelG = new Batch().add(Cy(.17, .17, .16, 14), '#3a3440', 0, 0, 0, 0, 0, Math.PI / 2).add(Cy(.08, .08, .18, 10), '#ffffff', 0, 0, 0, 0, 0, Math.PI / 2, 1, 1, 1, false).mesh(.018);
    const symTex = SH.map((s, i) => canvas(96, 96, (x) => { x.fillStyle = '#fff'; x.beginPath(); x.arc(48, 48, 44, 0, 7); x.fill(); x.strokeStyle = INK; x.lineWidth = 6; x.stroke(); x.fillStyle = INK; x.font = '900 58px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(s, 48, 51); }));
    const pinTex = (i, you) => canvas(200, 250, (x) => { x.fillStyle = CC[i]; x.strokeStyle = INK; x.lineWidth = 12; x.beginPath(); x.moveTo(74, 168); x.lineTo(100, 236); x.lineTo(126, 168); x.closePath(); x.fill(); x.stroke(); x.beginPath(); x.arc(100, 100, 80, 0, 7); x.fill(); x.stroke(); x.fillRect(82, 160, 36, 22); x.fillStyle = INK; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 ${you ? 96 : 100}px ` + FONT; x.fillText(you ? '你' : SH[i], 100, 104); });
    const skin = '#ffd9a0', towelT = canvas(256, 256, (x) => { x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#ff7fa8'; x.fillRect(0, 34, 256, 20); x.fillRect(0, 66, 256, 9); x.fillRect(0, 200, 256, 20); x.fillRect(0, 180, 256, 9); x.fillStyle = INK; x.font = '900 60px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('虎尾', 128, 128); });
    const towelMesh = () => { const g = new T3.Group(), geo = new T3.PlaneGeometry(1.15, 1.35, 10, 10), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -Math.pow(Math.abs(x) / .575, 4) * .34 - Math.pow(Math.abs(y) / .675, 4) * .34 + Math.sin(x * 9) * .02); } geo.computeVertexNormals(); const m = new T3.Mesh(geo, new T3.MeshToonMaterial({ map: towelT, gradientMap: grad, side: T3.DoubleSide })); m.rotation.x = -Math.PI / 2; const o = new T3.Mesh(geo, new T3.MeshBasicMaterial({ color: INK, side: T3.BackSide })); o.scale.set(1.05, 1.05, 1.02); o.position.z = -.012; m.add(o); g.add(m); return g; };
    const shadowM = new T3.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .24, depthWrite: false });
    // 車子造型在 cars.js（變身車），車手是收藏冊的娃娃
    function makeCar(i, you, type = 'sugar', driver = 'bear') {
      const c = CC[i], K = window.KartCars.build('morph', type, { color: c, driver }), g = new T3.Group(), body = K.body, wh = K.wh, ws = K.wr / .17; g.add(body, K.sh, ...wh);
      const ring = new T3.Mesh(new T3.RingGeometry(you ? .8 : .78, you ? .95 : .88, 36), new T3.MeshBasicMaterial({ color: c })); ring.rotation.x = -Math.PI / 2; ring.position.y = .026; g.add(ring);
      if (you) { const r2 = new T3.Mesh(new T3.RingGeometry(.95, 1.0, 36), flat('#fff')); r2.rotation.x = -Math.PI / 2; r2.position.y = .026; g.add(r2); }
      const flame = new T3.Group(); [['#ff7a1f', .16, .7], ['#ffe04a', .1, .45]].forEach(([k, r, h], j) => { const f = new T3.Mesh(new T3.ConeGeometry(r, h, 8), flat(k)); f.rotation.x = -Math.PI / 2; f.position.set(0, .4 + j * .01, -.7 - h / 2); flame.add(f); }); flame.visible = false; body.add(flame);
      const rk = new Batch().add(Cy(.13, .13, .5, 10), '#ffffff', 0, 0, 0, Math.PI / 2).add(new T3.ConeGeometry(.13, .24, 10), '#e8503f', 0, 0, .37, Math.PI / 2).add(Bx(.4, .04, .16, .01), '#e8503f', 0, 0, -.18).add(Bx(.04, .4, .16, .01), '#e8503f', 0, 0, -.18).mesh(.02); rk.position.set(0, 1.42, -.1); rk.visible = false; body.add(rk);
      const bub = new T3.Mesh(new T3.SphereGeometry(.98, 24, 16), new T3.MeshBasicMaterial({ color: '#ffdf4a', transparent: true, opacity: .26, depthWrite: false })); bub.position.y = .5; bub.scale.y = .92; const bl = new T3.Mesh(bub.geometry, new T3.MeshBasicMaterial({ color: '#ffb300', side: T3.BackSide, transparent: true, opacity: .8 })); bl.scale.setScalar(1.05); bub.add(bl); bub.visible = false; g.add(bub);
      const tw = towelMesh(); tw.visible = false; tw.position.y = 1.2; body.add(tw);
      const stars = new Batch(); for (let k = 0; k < 4; k++) { const a = k / 4 * 6.283; stars.add(new T3.OctahedronGeometry(.13), k % 2 ? '#ffe04a' : '#ffffff', Math.cos(a) * .5, 0, Math.sin(a) * .5); } const st = stars.mesh(.022); st.position.y = 1.42; st.visible = false; body.add(st);
      const dr = new Batch(); [[0, .42, .5, .3], [-.3, .28, .1, .22], [.3, .28, -.2, .24], [.05, 1.02, -.1, .24]].forEach(([x, y, z, q]) => dr.add(Ic(q, 1), '#8a4a1a', x, y, z, 0, 0, 0, 1, .55, 1)); const dg = dr.mesh(.018); dg.visible = false; body.add(dg);
      const pin = new T3.Sprite(new T3.SpriteMaterial({ map: pinTex(i, false), depthTest: false })); pin.renderOrder = 20 + (you ? 1 : 0); sc.add(pin); sc.add(g);
      return { lift: 0, ws, g, body, wh, ring, flame, rk, bub, tw, st, dg, pin, you, yaw: 0, roll: 0, sq: 0, hop: 0, px: 0, pz: 0, spin: 0, smoke: 0, twT: 0, bk: 0 };
    }
    let cars = [];
    const drop = { list: [] };   // 正在掉下來的毛巾
    const twPool = [0, 1, 2, 3].map(() => { const g = towelMesh(), s = new T3.Mesh(new T3.CircleGeometry(.7, 24), new T3.MeshBasicMaterial({ color: '#e8383f', transparent: true, opacity: .5, depthWrite: false })); s.rotation.x = -Math.PI / 2; g.visible = s.visible = false; sc.add(g, s); return { g, s, on: 0 }; });

    // ---------- 特效粒子 ----------
    const PN = 260, pm = new T3.InstancedMesh(Ic(1, 1), new T3.MeshBasicMaterial({ color: '#fff' }), PN), PA = [...Array(PN)].map(() => ({ t: 0 })); pm.frustumCulled = false; let pi = 0; const mm = new T3.Matrix4(), q0 = new T3.Quaternion(), vv = new V3(), sv = new V3(), kc = new T3.Color(); for (let i = 0; i < PN; i++) { pm.setMatrixAt(i, mm.makeScale(0, 0, 0)); pm.setColorAt(i, kc.set('#fff')); } sc.add(pm);
    const puff = (x, y, z, o = {}) => { const p = PA[pi]; pm.setColorAt(pi, kc.set(o.c || '#fff')); pm.instanceColor.needsUpdate = true; pi = (pi + 1) % PN; Object.assign(p, { x, y, z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, g: o.g || 0, r: o.r || .12, gr: o.gr || 0, T: o.T || .5, t: o.T || .5 }); };
    const burst = (x, y, z, n, cs, sp = 2.4, o = {}) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, e = Math.random() * 1.4; puff(x, y, z, { c: cs[i % cs.length], vx: Math.cos(a) * Math.cos(e) * sp * (.5 + Math.random() * .5), vz: Math.sin(a) * Math.cos(e) * sp * (.5 + Math.random() * .5), vy: Math.sin(e) * sp, g: o.g ?? 5, r: o.r || .07, T: o.T || .7 }); } };

    // ---------- 鏡頭 ----------
    const view = { w: 1, h: 1, free: { x: 0, y: 0, w: 1, h: 1 }, cx: 0, cz: 0, D: 30, ready: false, shake: 0, full: false };
    const ring = [...Array(40)].flatMap((_, i) => [-OUT, OUT].map((d) => at(T, i / 40 * T.L, d)));
    const vd = new V3(0, -Math.sin(PITCH), -Math.cos(PITCH)), up = new V3(0, Math.cos(PITCH), -Math.sin(PITCH));
    let ratio = 1;
    function resize(w, h, free) {
      view.w = w; view.h = h; view.free = free; const dpr = Math.min(window.devicePixelRatio || 1, 2), cap = Math.sqrt(2.4e6 / (w * h)); R.setPixelRatio(Math.max(.5, Math.min(dpr, cap) * ratio)); R.setSize(w, h, false); cam.aspect = w / h; cam.fov = 28; cam.setViewOffset(w, h, w / 2 - (free.x + free.w / 2), h / 2 - (free.y + free.h / 2), w, h); cam.updateProjectionMatrix(); view.ready = false;
    }
    function frame(pts, me, dt) {
      const full = view.full; if (full) pts = ring; const mx = full ? .15 : 1.25, mt = full ? .9 : 1.7, mb = full ? .1 : .8;
      const tv = Math.tan(cam.fov * Math.PI / 360), tY = tv * view.free.h / view.h, tX = tv * view.free.w / view.h;
      const need = (cx, cz) => { let D = 0; for (const p of pts) { const dx = p.x - cx, dz = p.z - cz, u = -dz * Math.sin(PITCH), f = -dz * Math.cos(PITCH); D = Math.max(D, (Math.abs(dx) + mx) / tX - f, (Math.abs(u) + (u > 0 ? mt : mb)) / tY - f); } return D; };
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
      let cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, D = need(cx, cz);
      const lo = Math.max(5.6 / tX, 3.9 / tY);           // 不要太近
      const hi = view.free.w / 34 / 2 / tX;                           // 小螢幕：車子至少看得清楚（每公尺 34 像素）
      D = Math.max(Math.min(lo, hi), D);
      if (D > hi && me && !full) { const hx = hi * tX - 2.4, hy = (hi * tY - 1.6) / Math.sin(PITCH); D = hi; cx = Math.max(me.x - hx * .55, Math.min(me.x + hx * .55, cx)); cz = Math.max(me.z - hy * .5, Math.min(me.z + hy * .5, cz)); }
      if (!view.ready) { view.cx = cx; view.cz = cz; view.D = D; view.ready = true; }
      const k = 1 - Math.exp(-dt * 2.6); view.cx += (cx - view.cx) * k; view.cz += (cz - view.cz) * k; view.D += (D - view.D) * (1 - Math.exp(-dt * (D > view.D ? 3 : 1.1)));
      const sx = view.shake > 0 ? (Math.random() - .5) * view.shake * .3 : 0; view.shake = Math.max(0, view.shake - dt * 3);
      cam.position.set(view.cx + sx, -vd.y * view.D, view.cz - vd.z * view.D); cam.up.set(0, 1, 0); cam.lookAt(view.cx + sx, 0, view.cz); cam.updateMatrixWorld();
    }
    const proj = new V3(); const project = (x, y, z) => { proj.set(x, y, z).project(cam); return { x: (proj.x + 1) / 2 * view.w, y: (1 - proj.y) / 2 * view.h }; };

    // ---------- 換一場 ----------
    let time = 0, G = null, kids = [], phase = '', fw = 0, calm = false;
    function reset(game, my, eqs = []) { cars.forEach((c) => { sc.remove(c.g, c.pin); c.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }); G = game; kids = my; cars = G.cars.map((c, i) => { const m = makeCar(i, kids.includes(i), c.car, c.driver), e = eqs[i] || {}; m.tail = e.smoke || null; m.puffT = 0; m.puffN = 0; if (e.flag) { m.flag = KartGear.flag(e.flag); m.flag.scale.setScalar(.5 / m.ws); m.flag.position.set(-.3, .45, -.55); m.body.add(m.flag); } return m; }); twPool.forEach((w) => { w.on = 0; w.g.visible = w.s.visible = false; }); canes.forEach((c) => { c.m.visible = false; c.y = 8; }); boxes.forEach((b) => { b.k = 0; b.m.visible = false; }); phase = ''; tz = 0; wvT = 0; pads.forEach((p) => { p.m.material.map = p.d < 0 ? TX.l : TX.r; }); PA.forEach((p) => { p.t = 0; }); view.ready = false; fw = 0; }
    // 規則發生的事 → 畫面
    function event(e) {
      const c = e.i >= 0 ? cars[e.i] : null, x = c && c.g.position.x, z = c && c.g.position.z;
      if (e.t === 'pad') { c.hop = 1; burst(x, .2, z, e.gold ? 14 : 8, e.gold ? ['#ffd21a', '#fff3a0'] : ['#ffb04d', '#fff'], 2.2); }
      else if (e.t === 'start' || e.t === 'release') burst(x, .15, z, 8, e.lv === 2 ? ['#ff8a1f', '#ffe04a'] : ['#58b8ff', '#fff'], 2);
      else if (e.t === 'box') burst(x, .6, z, 12, ['#ff6fa8', '#ffe04a', '#fff'], 2.6);
      else if (e.t === 'towel') { const w = twPool.find((q) => !q.on) || twPool[0]; w.on = 1; w.to = e.to; w.t = 0; w.T = G.R.towelFly; w.g.visible = w.s.visible = true; }
      else if (e.t === 'hit') { c.sq = 1; if (e.why === 'towel') { c.twT = G.R.towelT; c.tw.visible = true; burst(x, .9, z, 10, ['#fff', '#ffb3cb'], 2.4); } else if (e.why === 'syrup') burst(x, .2, z, 12, ['#8a4a1a', '#c98434'], 2.4); else if (e.why === 'gong') burst(x, .9, z, 8, ['#ffe04a', '#fff'], 2.2); else if (e.why === 'train') burst(x, .5, z, 14, ['#ff8a2a', '#ffe04a', '#fff'], 3); else burst(x, .3, z, 12, ['#a9cf52', '#5d8a2c', '#d9e88c'], 2.8); if (c.you && !calm) view.shake = 1; }
      else if (e.t === 'gong') { wvT = .75; wave.position.x = x; wave.position.z = z; }
      else if (e.t === 'crush') { c.hop = 1; if (e.kind === 'cane') canes[e.q].sh = 1; burst(x, .3, z, 18, e.kind === 'cane' ? ['#a9cf52', '#d9e88c', '#5d8a2c'] : ['#ffe04a', '#fff'], 3.4); }
      else if (e.t === 'cane') { canes[e.q].sh = 1; }
      else if (e.t === 'block') { c.bk = 1; burst(x, .8, z, 16, ['#ffd21a', '#fff'], 3); }
      else if (e.t === 'shield') c.bk = 1;
      else if (e.t === 'bump') { c.sq = Math.max(c.sq, .5); cars[e.b].sq = Math.max(cars[e.b].sq, .5); }
      else if (e.t === 'rocket') { burst(x, .4, z, 14, ['#ff8a1f', '#ffe04a', '#fff'], 2.6); }
      else if (e.t === 'pass') c.hop = Math.max(c.hop, .6);
      else if (e.t === 'finish') burst(arch.x, 2.4, arch.z, 26, CC, 4, { T: 1.4, g: 4, r: .09 });
      else if (e.t === 'phase') { phase = e.ph.id; if (e.ph.gold) { pads.forEach((p) => { p.m.material.map = TX.g; }); fw = 1; } }
    }
    function firework() { const cx = view.cx + (Math.random() - .5) * 12, cz = view.cz - 4 - Math.random() * 4, y = 4 + Math.random() * 2, cs = [['#ff5a8a', '#ffd21a'], ['#58b8ff', '#fff'], ['#9a5cff', '#ffe04a']][Math.random() * 3 | 0]; for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283, s = 3 + (i % 2) * 1.2; puff(cx, y, cz, { c: cs[i % 2], vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: 0, g: 2.2, r: .1, T: 1 }); } }

    function draw(dt, alpha, prev, opt) {
      time += dt; const pts = [], live = kids.filter((i) => !G.cars[i].fin), mine = { x: 0, z: 0, n: 0 };
      G.cars.forEach((c, i) => {
        const m = cars[i], s = prev.s[i] + (c.s - prev.s[i]) * alpha, d = prev.d[i] + (c.d - prev.d[i]) * alpha + (opt.off ? opt.off[i] : 0), p = at(T, s, d), g = m.g;
        g.position.set(p.x, 0, p.z); const dr = c.h > 0 ? 1 : 0, ty = -c.dir * (.16 + dr * .34);          // 往按的方向轉車頭；甩尾時轉更多
        m.yaw += (ty - m.yaw) * Math.min(1, dt * 10); g.rotation.y = p.h + m.yaw;
        m.hop = Math.max(0, m.hop - dt * 3); m.sq = Math.max(0, m.sq - dt * 3.5); m.bk = Math.max(0, m.bk - dt * 2);
        const sq = Math.sin(m.sq * Math.PI) * .28, bo = c.bo > 0; m.body.scale.set(1 + sq, 1 - sq, 1 + sq * .4 + (bo ? .05 : 0)); m.body.position.y = m.lift + Math.sin(m.hop * Math.PI) * .16 + Math.sin(time * 34 + i) * .008; m.body.rotation.z = m.yaw * .28; m.body.rotation.x = bo ? -.07 : 0;
        const roll = c.v * dt / (.17 * m.ws); m.wh.forEach((w, k) => { w.rotation.order = 'YXZ'; w.rotation.x += roll; if (k < 2) w.rotation.y = -c.dir * .4; });
        m.flame.visible = bo; if (bo) { const k = (c.why === 'rocket' ? 1.35 : 1) * (.85 + Math.random() * .3); m.flame.scale.set(k, k, k); m.flame.children[0].material.color.set(c.why === 'drift' ? '#3d9bff' : c.why === 'rocket' ? '#ff4b2f' : '#ff7a1f'); if (Math.random() < dt * 26) puff(p.x - Math.sin(p.h) * .9, .25, p.z - Math.cos(p.h) * .9, { c: Math.random() < .5 ? '#ffe04a' : '#ff8a1f', r: .1, T: .35, vy: .5 }); }
        // 造型：排氣煙一直冒，加速時更多；車旗會飄
        if (m.tail && c.v > .6) { m.puffT -= dt; if (m.puffT <= 0) { m.puffT = bo ? .035 : .11; puff(p.x - Math.sin(p.h) * .85, .3, p.z - Math.cos(p.h) * .85, { c: m.tail[m.puffN++ % m.tail.length], r: bo ? .15 : .1, gr: .3, T: bo ? .6 : .5, vy: .55 }); } }
        if (m.flag) KartGear.wave(m.flag, time + i);
        m.rk.visible = bo && c.why === 'rocket';
        m.bub.visible = c.sh > 0 && (c.sh > 2 || Math.sin(time * 16) > -.2); const bs = 1 + Math.sin(m.bk * 6) * .14 * m.bk + Math.sin(time * 4) * .015; m.bub.scale.set(bs, .92 * bs, bs);
        if (c.h > 0) { m.smoke += dt; if (m.smoke > .045) { m.smoke = 0; const sx = -Math.sin(g.rotation.y) * .55, sz = -Math.cos(g.rotation.y) * .55; puff(p.x + sx + (Math.random() - .5) * .3, .14, p.z + sz, { c: '#fff', r: .1, gr: .3, T: .55, vy: .5 }); if (c.h > G.R.dr1) { const hot = c.h > G.R.dr2; burst(p.x + sx, .1, p.z + sz, 2, hot ? ['#ff8a1f', '#ffe04a'] : ['#3d9bff', '#bfe6ff'], 2.2, { T: .35, r: .055 }); } } }
        m.st.visible = c.slow > 0 && c.by === 'gong'; if (m.st.visible) m.st.rotation.y = time * 7; m.dg.visible = c.slow > 0 && c.by === 'syrup';
        if (m.twT > 0) { m.twT -= dt; m.tw.position.y = 1.2 + Math.sin(time * 20) * .02; m.tw.rotation.z = 0; if (m.twT <= .25) { m.tw.position.y += (.25 - m.twT) * 5; m.tw.rotation.z = (.25 - m.twT) * 5; } if (m.twT <= 0 || !(c.slow > 0)) { m.twT = 0; m.tw.visible = false; } }
        const cs = Math.max(.95, view.D * .034) * (m.you ? .95 : .64); m.pin.scale.set(.8 * cs, cs, 1); m.pin.position.set(p.x, 1.55 + cs * .5 + Math.sin(m.hop * Math.PI) * .25, p.z);
        // 鏡頭先顧學生的車：衝線 2.5 秒後不用再拍；電腦車離學生太遠就不硬拍進來
        const far = c.fin && G.time - c.fin > 2.5, kid = kids.includes(i); if (kid ? !far : !far && (!live.length || live.some((k) => Math.abs(G.cars[k].s - c.s) < 9))) pts.push(p);
        if (kid && !c.fin) { mine.x += p.x; mine.z += p.z; mine.n++; pts.push(at(T, s + 2.6, 0)); }
      });
      if (!pts.length) pts.push(at(T, G.goal || 0, 0));
      // 變化：禮物箱、甘蔗
      const P = G.phase; boxes.forEach((b, i) => { const on = P.boxes && opt.items !== 'off' && !(G.boxOff[b.key] > G.time); b.k += ((on ? 1 : 0) - b.k) * Math.min(1, dt * (on ? 7 : 22)); b.m.visible = b.k > .03; if (b.m.visible) { b.m.scale.setScalar(b.k); b.m.rotation.y = time * 1.6 + i; b.m.position.y = .48 + Math.sin(time * 3 + i) * .06; } });
      canes.forEach((c, i) => { const on = P.canes.includes(i); c.sh = Math.max(0, c.sh - dt * 2.5); if (on) { c.m.visible = true; if (c.y > 0) { c.vy -= 26 * dt; c.y += c.vy * dt; if (c.y <= 0) { c.y = 0; if (Math.abs(c.vy) > 3) { c.vy *= -.28; c.y = .01; burst(c.m.position.x, .2, c.m.position.z, 10, ['#a9cf52', '#d8c39c'], 2.4); if (opt.onLand) opt.onLand(); } else c.vy = 0; } } } else { c.m.visible = false; c.y = 8 + i; c.vy = 0; } c.m.position.y = c.y; c.m.rotation.z = Math.sin(c.sh * 22) * .16 * c.sh; });
      { // 五分車：這一圈要過平交道就開出來，擋住紫色那半邊
        const on = P.train ? 1 : 0, was = tz; tz += Math.sign(on - tz) * Math.min(Math.abs(on - tz), dt * .55); const e = tz * tz * (3 - 2 * tz); train.position.z = TZ0 + (TZ1 - TZ0) * e; train.position.y = .06 + (tz !== was ? Math.abs(Math.sin(time * 16)) * .03 : 0); redZ.visible = !!on;
        const bl = on || (opt.soon === 'train' || opt.soon === 'mix'), w = Math.sin(time * 9) > 0; lampM[0].color.set(bl && w ? '#ff2b2b' : '#5a2a2a'); lampM[1].color.set(bl && !w ? '#ff2b2b' : '#5a2a2a');
        tsm += dt; if (tsm > (on ? .22 : .9)) { tsm = 0; puff(RX, 1.75, train.position.z + .55, { c: '#ffffff', r: .12, gr: .34, T: 1, vy: 1.1, vx: .3 }); } }
      { const L = G.drops; goo.forEach((q, i) => { const d = L[i]; if (!d) { q.g.visible = false; q.id = 0; return; } if (q.id !== d.id) { q.id = d.id; q.k = 0; const p = at(T, d.s, d.d); q.g.position.set(p.x, 0, p.z); q.g.rotation.y = d.id * 1.7; q.o.material.color.set(CC[d.by]); } q.k += (1 - q.k) * Math.min(1, dt * 9); const s = 1.12 * q.k * Math.min(1, d.t * 2) * (1 + Math.sin(time * 3 + d.id) * .03); q.g.visible = true; q.g.scale.set(s, 1, s); }); }
      if (wvT > 0) { wvT -= dt; const k = 1 - wvT / .75, s = .8 + k * 13; wave.visible = wvT > 0; wave.scale.set(s, s, 1); wave.material.opacity = Math.max(0, 1 - k) * .85; } else wave.visible = false;
      pads.forEach((p, i) => { const k = 1 + Math.sin(time * 5 + i) * (P.gold ? .07 : .03); p.m.scale.set(k, k, 1); });
      // 掉下來的毛巾：地上先出現紅圈，再「啪」蓋上去
      twPool.forEach((w) => { if (!w.on) return; w.t += dt * (opt.scale || 1); const t = cars[w.to].g.position, k = Math.min(1, w.t / w.T); w.s.position.set(t.x, .03, t.z); w.s.scale.setScalar(1.5 - k * .6); w.g.position.set(t.x + Math.sin(w.t * 7) * .3 * (1 - k), 1.05 + (1 - k) * (1 - k * .3) * 6.5, t.z); w.g.rotation.y = w.t * 3; if (k >= 1) { w.on = 0; w.g.visible = w.s.visible = false; } });
      if (fw > 0 && !calm) { fw -= dt; if (fw <= 0) { firework(); fw = .9 + Math.random() * .9; if (opt.onFire) opt.onFire(); } }
      // 粒子
      for (let i = 0; i < PN; i++) { const p = PA[i]; if (p.t <= 0) { if (p.r) { p.r = 0; pm.setMatrixAt(i, mm.makeScale(0, 0, 0)); } continue; } p.t -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y = Math.max(.04, p.y + p.vy * dt); p.z += p.vz * dt; const k = Math.max(0, p.t / p.T), s = (p.r + p.gr * (1 - k)) * Math.min(1, k * 2); pm.setMatrixAt(i, mm.compose(vv.set(p.x, p.y, p.z), q0, sv.set(s, s, s))); } pm.instanceMatrix.needsUpdate = true;
      if (mine.n) { mine.x /= mine.n; mine.z /= mine.n; } frame(pts, mine.n ? mine : null, dt);
      R.render(sc, cam);
    }
    // 選車畫面用的小圖：每台車各拍一張
    function thumbs(list) {
      const s2 = new T3.Scene(), k2 = new T3.PerspectiveCamera(26, 1.35, .1, 50), out = {}, pr = R.getPixelRatio(); s2.background = col('#e3f1ff'); s2.add(new T3.HemisphereLight('#ffffff', '#c4e0b0', 2.1)); const l2 = new T3.DirectionalLight('#fff3dc', 1.9); l2.position.set(4, 9, 7); s2.add(l2); k2.position.set(2.75, 2.2, 3.2); k2.lookAt(0, .56, 0); R.setPixelRatio(1); R.setSize(270, 200, false);
      for (const t of list) { const m = makeCar(0, false, t, 'bear'); sc.remove(m.g, m.pin); m.ring.visible = false; m.body.position.y = m.lift; s2.add(m.g); R.render(s2, k2); out[t] = cv.toDataURL('image/png'); s2.remove(m.g); }
      R.setPixelRatio(pr); return out;
    }
    // 選車畫面：車子＋娃娃＋顏色的小圖
    let tb = null; const tc = {};
    function thumb(type, driver, i) {
      const key = type + driver + i; if (tc[key]) return tc[key]; if (!tb) { const s2 = new T3.Scene(), k2 = new T3.PerspectiveCamera(26, 1.35, .1, 50); s2.background = col('#e3f1ff'); s2.add(new T3.HemisphereLight('#ffffff', '#c4e0b0', 2.1)); const l2 = new T3.DirectionalLight('#fff3dc', 1.9); l2.position.set(4, 9, 7); s2.add(l2); k2.position.set(2.45, 1.95, 2.85); k2.lookAt(0, .6, 0); tb = [s2, k2]; }
      const pr = R.getPixelRatio(), K = window.KartCars.build('morph', type, { color: CC[i], driver }); R.setPixelRatio(1); R.setSize(378, 280, false); tb[0].add(K.g); R.render(tb[0], tb[1]); tc[key] = cv.toDataURL('image/png'); tb[0].remove(K.g); K.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); R.setPixelRatio(pr); R.setSize(view.w, view.h, false); return tc[key];
    }
    const dirAngle = (s, d) => { const p = at(T, s, d), a = project(p.x, 0, p.z), b = (() => { const q = at(T, s, d - .5); return project(q.x, 0, q.z); })(); return Math.atan2(b.y - a.y, b.x - a.x); };   // 「往左」在螢幕上是哪個方向
    return { model: (t, d) => { const m = makeCar(0, false, t, d); sc.remove(m.g, m.pin); m.ring.visible = false; m.body.position.y = m.lift; return m; }, renderer: R, reset, event, draw, resize, project, dirAngle, thumbs, thumb, setFull(v) { view.full = !!v; }, get stat() { return R.info.render; }, view, cam, set calm(v) { calm = v; }, setRatio(v) { ratio = v; resize(view.w, view.h, view.free); }, get ratio() { return ratio; }, carPos: (i) => cars[i].g.position };
  }
  return { create, CC, SH, INK, kit: { Batch, Bx, Cy, Ic, canvas, toonV, grad, FONT } };
})();
