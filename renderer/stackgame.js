// 🏗️ 疊疊樂（16-bit 像素等角引擎＋三種房子主題＋隨機角色）——單機版疊疊樂_20261202修改版2.0 移植
// 16-bit 等角像素引擎：每個面都逐像素算出顏色（不靠反鋸齒），所以邊緣是乾淨的 2:1 階梯線
const PIX = (() => {
  'use strict';
  const cl = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const pk = (r, g, b, a = 255) => ((a << 24) | (cl(b) << 16) | (cl(g) << 8) | cl(r)) >>> 0;
  const memo = new Map();
  // C('#rrggbb', k)：k<1 變暗、k>1 變亮
  function C(h, k = 1) {
    const key = h + k; let v = memo.get(key);
    if (v === undefined) {
      const [r, g, b] = hex(h);
      v = k <= 1 ? pk(r * k, g * k, b * k) : pk(r + (255 - r) * (k - 1), g + (255 - g) * (k - 1), b + (255 - b) * (k - 1));
      memo.set(key, v);
    }
    return v;
  }
  function M(h1, h2, t) { const key = h1 + h2 + t; let v = memo.get(key); if (v === undefined) { const a = hex(h1), b = hex(h2); v = pk(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t); memo.set(key, v); } return v; }
  const hash = (x, y) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  class Buf {
    constructor(w, h) { this.w = w; this.h = h; this.d = new Uint32Array(w * h); }
    set(x, y, c) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return; this.d[y * this.w + x] = c; }
    get(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.d[y * this.w + x]; }
    blend(x, y, c, a) {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
      const i = y * this.w + x, o = this.d[i];
      if (!(o >>> 24)) { this.d[i] = ((Math.round(a * 255) << 24) | (c & 0xffffff)) >>> 0; return; }
      const mix = (s) => ((o >> s) & 255) * (1 - a) + ((c >> s) & 255) * a;
      this.d[i] = pk(mix(0), mix(8), mix(16), Math.max(o >>> 24, Math.round(a * 255)));
    }
    rect(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c); }
    canvas() {
      const cv = document.createElement('canvas'); cv.width = this.w; cv.height = this.h;
      cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(this.d.buffer), this.w, this.h), 0, 0);
      return cv;
    }
  }

  // 世界座標 → 畫面：x 往右下、z 往左下、y 往上（2:1 像素等角）
  function proj(ctx, p) { return [ctx.ox + (p[0] - p[2]) * ctx.U, ctx.oy + (p[0] + p[2]) * ctx.U / 2 - p[1] * ctx.U]; }
  // 在一個平面上逐像素上色：O 原點、Eu/Es 兩個方向（單位向量），u∈[0,uLen]、s∈[0,sLen]
  function plane(ctx, O, Eu, Es, uLen, sLen, inside, col) {
    const U = ctx.U, so = proj(ctx, O);
    const su = [(Eu[0] - Eu[2]) * U, (Eu[0] + Eu[2]) * U / 2 - Eu[1] * U], ss = [(Es[0] - Es[2]) * U, (Es[0] + Es[2]) * U / 2 - Es[1] * U];
    const det = su[0] * ss[1] - su[1] * ss[0]; if (Math.abs(det) < 1e-6) return;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    [[0, 0], [uLen, 0], [0, sLen], [uLen, sLen]].forEach(([u, s]) => { const x = so[0] + u * su[0] + s * ss[0], y = so[1] + u * su[1] + s * ss[1]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(ctx.buf.w - 1, Math.ceil(x1)); y1 = Math.min(ctx.buf.h - 1, Math.ceil(y1));
    for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
      const dx = px + 0.5 - so[0], dy = py + 0.5 - so[1];
      const u = (dx * ss[1] - dy * ss[0]) / det, s = (su[0] * dy - su[1] * dx) / det;
      if (u < 0 || u > uLen || s < 0 || s > sLen) continue;
      if (inside && !inside(u, s)) continue;
      const c = col(u, s, px, py); if (c) ctx.buf.set(px, py, c);
    }
  }
  // 三個看得到的面：L＝左前面（z+）、R＝右前面（x+）、T＝頂面
  const faceL = (ctx, x0, x1, y0, y1, z1, col) => plane(ctx, [x0, y0, z1], [1, 0, 0], [0, 1, 0], x1 - x0, y1 - y0, null, col);
  const faceR = (ctx, z0, z1, y0, y1, x1, col) => plane(ctx, [x1, y0, z1], [0, 0, -1], [0, 1, 0], z1 - z0, y1 - y0, null, col);
  const faceT = (ctx, x0, x1, z0, z1, y1, col) => plane(ctx, [x0, y1, z0], [1, 0, 0], [0, 0, 1], x1 - x0, z1 - z0, null, col);
  // 小方塊（女兒牆、冷氣、煙囪…）：自動描邊
  function box(ctx, x0, x1, y0, y1, z0, z1, cL, cR, cT, out) {
    const e = 1 / ctx.U, o = out || ctx.OUT;
    const edge = (u, s, ul, sl) => u < e || u > ul - e || s < e || s > sl - e;
    faceL(ctx, x0, x1, y0, y1, z1, (u, s, px, py) => (edge(u, s, x1 - x0, y1 - y0) ? o : typeof cL === 'function' ? cL(u, s, px, py) : cL));
    faceR(ctx, z0, z1, y0, y1, x1, (u, s, px, py) => (edge(u, s, z1 - z0, y1 - y0) ? o : typeof cR === 'function' ? cR(u, s, px, py) : cR));
    faceT(ctx, x0, x1, z0, z1, y1, (u, s, px, py) => (edge(u, s, x1 - x0, z1 - z0) ? o : typeof cT === 'function' ? cT(u, s, px, py) : cT));
  }
  // 3x5 像素字（招牌用）
  const FONT = { A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', K: '101101110101101', M: '101111111101101', N: '110101101101101', O: '111101101101111', P: '110101110100100', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', W: '101101111111101', Y: '101101010010010', Z: '111001010100111', 2: '110001010100111', 4: '101101111001001', '!': '010010010000010', ' ': '000000000000000', '+': '000010111010000' };
  const glyph = (ch, gx, gy) => { const g = FONT[ch] || FONT[' ']; return gx >= 0 && gx < 3 && gy >= 0 && gy < 5 && g[gy * 3 + gx] === '1'; };
  // 直式霓虹招牌（面向畫面，像真的掛在牆角的招牌）
  function vSign(buf, x, y, text, neon, dark, glow) {
    const h = text.length * 6 + 3, w = 7;
    for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) { const edge = i === -1 || j === -1 || i === w || j === h; if (edge) buf.blend(x + i, y + j, neon, 0.35); }
    buf.rect(x, y, w, h, neon); buf.rect(x + 1, y + 1, w - 2, h - 2, dark);
    [...text].forEach((ch, k) => { for (let gy = 0; gy < 5; gy++) for (let gx = 0; gx < 3; gx++) if (glyph(ch, gx, gy)) buf.set(x + 2 + gx, y + 2 + k * 6 + gy, glow); });
  }
  function hSign(buf, x, y, text, neon, dark, glow) {
    const w = text.length * 4 + 3, h = 9;
    for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) { const edge = i === -1 || j === -1 || i === w || j === h; if (edge) buf.blend(x + i, y + j, neon, 0.35); }
    buf.rect(x, y, w, h, neon); buf.rect(x + 1, y + 1, w - 2, h - 2, dark);
    [...text].forEach((ch, k) => { for (let gy = 0; gy < 5; gy++) for (let gx = 0; gx < 3; gx++) if (glyph(ch, gx, gy)) buf.set(x + 2 + k * 4 + gx, y + 2 + gy, glow); });
  }
  // 窗戶排列：每 2.2 單位一扇，一樓正面中間是門
  function wins(f, face, len) {
    const rows = Math.max(1, Math.round(f.h / 2)), rowH = f.h / rows, out = [];
    let n = Math.floor((len - 0.6) / 2.2); if (n < 1 && len >= 1.7) n = 1;
    if (n < 1) return out;
    const sp = len / n, ww = Math.min(1.2, sp * 0.5);
    for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
      const c = sp * (i + 0.5);
      out.push({ c, u0: c - ww / 2, u1: c + ww / 2, v0: r * rowH + rowH * 0.34, v1: r * rowH + rowH * 0.8, row: r, i, n, rowH, door: f.base && face === 'L' && r === 0 && i === Math.floor(n / 2) });
    }
    return out;
  }
  // 斜屋頂：L＝左前斜面、R＝右前斜面；回傳兩個平面參數
  function hipRoof(ctx, f, o, pitch, colFn) {
    const x0 = -f.w / 2 - o, x1 = f.w / 2 + o, z0 = -f.d / 2 - o, z1 = f.d / 2 + o, yb = f.h;
    const W = x1 - x0, D = z1 - z0;
    // 左前斜面（z+）：沿 x，往 -z 爬升
    const runL = D / 2, runR = W / 2, run = Math.min(runL, runR);
    const rise = run * pitch;
    const slopeL = Math.hypot(Math.min(runL, run), rise), slopeR = Math.hypot(Math.min(runR, run), rise);
    // 屋脊在較長的方向；兩個斜面都爬升 run 的水平距離
    const dirL = [0, rise / slopeL, -run / slopeL], dirR = [-run / slopeR, rise / slopeR, 0];
    // 右前斜面先畫（在後面一點），再畫左前斜面
    plane(ctx, [x1, yb, z1], [0, 0, -1], dirR, D, slopeR, (u, s) => { const t = s / slopeR * run; return u >= t - 1e-6 && u <= D - t + 1e-6; }, (u, s, px, py) => colFn('R', u, s, D, slopeR, run, px, py));
    plane(ctx, [x0, yb, z1], [1, 0, 0], dirL, W, slopeL, (u, s) => { const t = s / slopeL * run; return u >= t - 1e-6 && u <= W - t + 1e-6; }, (u, s, px, py) => colFn('L', u, s, W, slopeL, run, px, py));
    return { x0, x1, z0, z1, yb, rise, run };
  }
  function line3(ctx, a, b, c, alpha) {
    const pa = proj(ctx, a), pb = proj(ctx, b), n = Math.ceil(Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) * 1.5) + 1;
    for (let i = 0; i <= n; i++) { const t = i / n, x = Math.floor(pa[0] + (pb[0] - pa[0]) * t), y = Math.floor(pa[1] + (pb[1] - pa[1]) * t); alpha ? ctx.buf.blend(x, y, c, alpha) : ctx.buf.set(x, y, c); }
  }
  // 做一張精靈圖：painter(ctx) 在裡面畫；回傳畫布和原點（世界的 (0,0,0) 在畫布的哪裡）
  function sprite(U, ext, painter, OUT) {
    const [xa, xb, ya, yb, za, zb] = ext;
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (const x of [xa, xb]) for (const y of [ya, yb]) for (const z of [za, zb]) { const sx = (x - z) * U, sy = (x + z) * U / 2 - y * U; minX = Math.min(minX, sx); maxX = Math.max(maxX, sx); minY = Math.min(minY, sy); maxY = Math.max(maxY, sy); }
    const w = Math.ceil(maxX - minX) + 4, h = Math.ceil(maxY - minY) + 4;
    const ctx = { buf: new Buf(w, h), U, ox: Math.round(-minX) + 2, oy: Math.round(-minY) + 2, OUT };
    painter(ctx);
    return { cv: ctx.buf.canvas(), ox: ctx.ox, oy: ctx.oy, w, h };
  }
  return { C, M, hash, Buf, proj, plane, faceL, faceR, faceT, box, glyph, vSign, hSign, wins, hipRoof, line3, sprite, FONT };
})();

// 四種房子主題：公寓、日式木屋（明亮村莊風）、城堡、商店街（賽博龐克夜景）
const THEMES = (() => {
  'use strict';
  const { C, M, hash, plane, faceL, faceR, faceT, box, wins, hipRoof, line3, vSign, hSign, glyph } = PIX;
  const OUT = '#2a1d2e';
  const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };

  // 共用：描邊（左面最左邊、右面最右邊、底線）
  function sil(face, u, s, len, e) { if (s < e) return true; return face === 'L' ? u < e : u > len - e; }
  const shadeK = (face) => (face === 'L' ? 1 : 0.78);
  function topFace(ctx, f, colFn) {
    const e = 1 / ctx.U, x0 = -f.w / 2, z0 = -f.d / 2;
    faceT(ctx, x0, -x0, z0, -z0, f.h, (u, s, px, py) => (u < e || s < e || u > f.w - e || s > f.d - e ? C(OUT) : colFn(u, s, px, py)));
  }
  // 斜的小屋簷／遮陽棚（從牆上往外往下）
  function slope(ctx, face, f, y, len0, out, drop, ext, colFn) {
    const sl = Math.hypot(out, drop);
    if (face === 'L') plane(ctx, [-f.w / 2 - ext, y, f.d / 2], [1, 0, 0], norm([0, -drop, out]), f.w + ext * 2, sl, null, (u, s, px, py) => colFn(u, s, f.w + ext * 2, sl, 1, px, py));
    else plane(ctx, [f.w / 2, y, f.d / 2 + ext], [0, 0, -1], norm([out, -drop, 0]), f.d + ext * 2, sl, null, (u, s, px, py) => colFn(u, s, f.d + ext * 2, sl, 0.8, px, py));
  }
  function lantern(buf, x, y, body, band, glowA) {
    for (let j = -2; j < 10; j++) for (let i = -2; i < 7; i++) buf.blend(x + i, y + j, body, glowA * (1 - Math.hypot(i - 2, j - 4) / 7));
    buf.rect(x + 1, y, 3, 1, band); buf.rect(x, y + 1, 5, 6, body); buf.rect(x + 1, y + 7, 3, 1, band);
    buf.rect(x + 1, y + 2, 1, 3, C('#ffffff', 1)); buf.set(x + 2, y - 1, band);
  }

  // =============== 公寓（台式公寓：磁磚牆、鐵窗、冷氣、曬衣、盆栽、頂樓加蓋） ===============
  const APT = {
    key: 'apt', name: '公寓', mood: 'day',
    tiles: ['#e9dfc9', '#dcdcd4', '#ecd3cb', '#d3e3d6', '#f0ede4', '#d9e2ec', '#efe0b0'],
    curtains: ['#ff8fb0', '#ffd23f', '#7fb8ff', '#9be36a', null, null, '#c9a0ff'],
    acAt(f, face, w) { return !f.base && hash(f.seed * 13 + w.i, w.row * 5 + (face === 'L' ? 1 : 2)) < (face === 'R' ? 0.55 : 0.25); },
    grillAt(f, face, w) { return hash(f.seed * 7 + w.i, w.row * 3 + (face === 'L' ? 4 : 9)) < 0.55; },
    floor(ctx, f) {
      const e = 1 / ctx.U, tile = this.tiles[f.pal % this.tiles.length], slab = '#a9aaa4', post = '#bdbdb5';
      const col = (face, ws) => (u, s, px, py) => {
        const len = face === 'L' ? f.w : f.d, k = shadeK(face);
        if (sil(face, u, s, len, e)) return C(OUT);
        if (s < 0.3) return s > 0.3 - e ? C(slab, k * 1.15) : C(slab, k);   // 樓板
        if (u < 0.3 || u > len - 0.3) return C(post, (face === 'L' && u > len - e) ? 1.25 : k);
        for (const w of ws) {
          if (w.door) {   // 一樓：半開的鐵捲門小店
            const cu = Math.abs(u - w.c);
            if (cu <= 1.15 && s <= w.rowH * 0.86) {
              if (cu > 1.15 - e || s > w.rowH * 0.86 - e) return C(OUT);
              if (s > w.rowH * 0.5) return ((s * ctx.U) | 0) % 2 ? C('#8f96a0', k) : C('#b3b9c2', k);
              if (s > w.rowH * 0.5 - 2 * e) return C('#5a5f69');
              if (s < 0.75 && cu < 0.9) return C('#c98b55', k);    // 櫃台
              return C('#ffe3a0', k);
            }
            continue;
          }
          const ww = w.u1 - w.u0, wh = w.v1 - w.v0, grill = this.grillAt(f, face, w);
          if (u >= w.u0 - 0.12 && u <= w.u1 + 0.12 && s >= w.v0 - 0.12 && s <= w.v1 + 0.12) {
            const du = u - w.u0, dv = s - w.v0;
            if (u < w.u0 - 0.12 + e || u > w.u1 + 0.12 - e || s < w.v0 - 0.12 + e || s > w.v1 + 0.12 - e) return C(OUT);
            if (du < 0 || du > ww || dv < 0 || dv > wh) return grill ? C('#4a4e58', k) : C('#c8ccd0', k);
            if (grill && (((du * ctx.U) | 0) % 2 === 1 || Math.abs(dv - wh * 0.5) < e / 2)) return C('#3d4048', k);   // 鐵窗
            const cur = this.curtains[(f.seed + w.i * 3 + w.row) % this.curtains.length];
            if (cur && du < ww * 0.42) return C(cur, k * (((du * ctx.U) | 0) % 2 ? 0.88 : 1));
            if (f.lit) return C(hash(f.seed, w.i + w.row * 7) < 0.75 ? (dv > wh * 0.5 ? '#ffe58a' : '#ffc94a') : '#3a3f6b', k);
            const gl = (du + (wh - dv)) * ctx.U; if (gl > 2 && gl < 3.2) return C('#e9f8ff');
            return C(dv > wh * 0.55 ? '#a8d4ea' : '#6fa8cc', k);
          }
        }
        // 磁磚牆
        if (((u / 0.5) % 1) < e || (((s - 0.3) / 0.5) % 1) < e) return C(tile, k * 0.9);
        if (s < 0.3 + 2 * e && (px + py) % 2) return C(tile, k * 0.85);
        if (hash(px * 3 + f.seed, py) < 0.04) return C(tile, k * 0.93);
        return C(tile, k);
      };
      const wl = wins(f, 'L', f.w), wr = wins(f, 'R', f.d);
      faceL(ctx, -f.w / 2, f.w / 2, 0, f.h, f.d / 2, col('L', wl));
      faceR(ctx, -f.d / 2, f.d / 2, 0, f.h, f.w / 2, col('R', wr));
      // 陽台地板（灰色地磚）
      topFace(ctx, f, (u, s) => ((u % 0.6) < e * 1.4 || (s % 0.6) < e * 1.4 ? C('#9e9b92') : C('#c4c0b5')));
      // 陽台欄杆（只有露出來的時候看得到）
      const rail = (u, s, len) => (s > 0.42 - e ? C('#e6e9ee') : ((u * ctx.U) | 0) % 3 === 0 ? C('#9aa0a8') : 0);
      plane(ctx, [-f.w / 2, f.h, -f.d / 2 + 0.05], [1, 0, 0], [0, 1, 0], f.w, 0.45, null, (u, s) => rail(u, s, f.w));
      plane(ctx, [-f.w / 2 + 0.05, f.h, f.d / 2], [0, 0, -1], [0, 1, 0], f.d, 0.45, null, (u, s) => rail(u, s, f.d));
      // 冷氣機
      const ac = (face, w) => {
        const y = w.v0 - 0.55;
        if (face === 'L') { const x = -f.w / 2 + w.c; box(ctx, x - 0.5, x + 0.5, y, y + 0.5, f.d / 2, f.d / 2 + 0.5, (u, s) => ((u * ctx.U) | 0) % 2 ? C('#dfe3ea') : C('#c3c8d2'), C('#a9afbb'), C('#eef1f5'), C(OUT)); }
        else { const z = f.d / 2 - w.c; box(ctx, f.w / 2, f.w / 2 + 0.5, y, y + 0.5, z - 0.5, z + 0.5, C('#c3c8d2'), (u, s) => ((u * ctx.U) | 0) % 2 ? C('#a9afbb') : C('#8f96a3'), C('#eef1f5'), C(OUT)); }
      };
      wl.forEach((w) => { if (!w.door && this.acAt(f, 'L', w)) ac('L', w); });
      wr.forEach((w) => { if (!w.door && this.acAt(f, 'R', w)) ac('R', w); });
    },
    after(ctx, f) {
      // 陽台盆栽（燒在頂面上，被下一層蓋住就看不到）
      const n = 2 + ((hash(f.seed, 77) * 3) | 0);
      for (let i = 0; i < n; i++) {
        const fx = -f.w / 2 + 0.6 + hash(f.seed, i * 3) * (f.w - 1.2), fz = f.d / 2 - 0.5 - hash(i, f.seed) * 1.2;
        const p = PIX.proj(ctx, [fx, f.h, fz]);
        ACT.bake(ctx.buf, 'plant', Math.round(p[0]) - 2, Math.round(p[1]) - 5, hash(i, f.seed * 3) < 0.4 ? { g: '#ff6fb0', q: '#2e7d32' } : null);
      }
      if (f.base) {
        // 一樓停機車＋手搖飲招牌
        const cols = ['#e0362b', '#3c6cff', '#f0f0f0', '#ffd23f'];
        [-3.2, -1.6, 2.2].forEach((x, i) => { const p = PIX.proj(ctx, [x, 0, f.d / 2 + 1.0]); ACT.bake(ctx.buf, 'scooter', Math.round(p[0]) - 6, Math.round(p[1]) - 7, { t: cols[(i + f.seed) % 4] }, i % 2); });
        const w = wins(f, 'L', f.w).find((x) => x.door);
        if (w) { const p = PIX.proj(ctx, [-f.w / 2 + w.c, w.rowH * 0.95, f.d / 2]); hSign(ctx.buf, Math.round(p[0]) - 8, Math.round(p[1]) - 5, 'TEA', C('#ff8a3c'), C('#fff3d6'), C('#c23a10')); }
      }
    },
    // 會動的裝飾：曬衣竿、貓
    decor(f) {
      const out = [];
      if (f.base) return out;
      const face = hash(f.seed, 5) < 0.5 ? 'L' : 'R', len = face === 'L' ? f.w : f.d;
      const ws = wins(f, face, len);
      if (ws.length && hash(f.seed, 11) < 0.55) {
        const w = ws[(hash(f.seed, 12) * ws.length) | 0];
        const clothes = [0, 1, 2].map((i) => ({ kind: ['shirt', 'pants', 'sock', 'shirt'][(f.seed + i) % 4], col: ['#ff6f91', '#3c8cff', '#ffd23f', '#7dd36a', '#ffffff', '#ff8a3c'][(f.seed * 3 + i) % 6] }));
        out.push({ kind: 'laundry', face, c: w.c, y: w.v1 + 0.2, clothes });
      }
      const wr = wins(f, 'R', f.d).filter((w) => this.acAt(f, 'R', w));
      if (wr.length && hash(f.seed, 21) < 0.35) out.push({ kind: 'cat', face: 'R', c: wr[0].c, y: wr[0].v0 - 0.05, col: ['#f0a050', '#2b2b2b', '#e9e4da', '#9a8f86'][f.seed % 4] });
      return out;
    },
    roof(ctx, f) {
      const e = 1 / ctx.U, y = f.h;
      // 女兒牆
      const wallC = (u, s) => (s > 0.55 - e ? C('#e6e3da') : C('#cfcbbf'));
      plane(ctx, [-f.w / 2, y, -f.d / 2], [1, 0, 0], [0, 1, 0], f.w, 0.6, null, wallC);
      plane(ctx, [-f.w / 2, y, -f.d / 2], [0, 0, 1], [0, 1, 0], f.d, 0.6, null, wallC);
      // 頂樓加蓋（藍色鐵皮屋）
      const sw = Math.min(f.w - 1.2, 5.5), sd = Math.min(f.d - 1.2, 4.5), sx = -f.w / 2 + 0.6, sz = -f.d / 2 + 0.6;
      const roofSh = { w: sw, d: sd, h: 1.6 };
      box(ctx, sx, sx + sw, y, y + 1.6, sz, sz + sd, (u, s) => (((u / 0.3) | 0) % 2 ? C('#cfd6dd') : C('#b8c0c9')), (u, s) => (((u / 0.3) | 0) % 2 ? C('#a9b2bc') : C('#97a0ab')), C('#3a78c9'), C(OUT));
      const run = sd + 0.4, rise = 0.5, sl = Math.hypot(run, rise);
      plane(ctx, [sx - 0.2, y + 1.6, sz + sd + 0.2], [1, 0, 0], [0, rise / sl, -run / sl], sw + 0.4, sl, null, (u, s, px, py) => (u < e || u > sw + 0.4 - e || s < e ? C(OUT) : (((u / 0.35) % 1) < e * 1.5 ? C('#2a5a9c') : C('#4a8ee0'))));
      // 水塔
      const tx = f.w / 2 - 1.4, tz = f.d / 2 - 1.6;
      [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].forEach(([a, b]) => box(ctx, tx + a - 0.08, tx + a + 0.08, y, y + 1.1, tz + b - 0.08, tz + b + 0.08, C('#7a8099'), C('#5a6078'), C('#9aa0b8'), C(OUT)));
      box(ctx, tx - 0.75, tx + 0.75, y + 1.1, y + 2.5, tz - 0.75, tz + 0.75, (u, s) => (Math.abs(s - 0.7) < 0.1 ? C('#9aa3ad') : C('#e3e7ec')), (u, s) => (Math.abs(s - 0.7) < 0.1 ? C('#7d8690') : C('#c2c8cf')), C('#f2f4f6'), C(OUT));
      // 天線
      line3(ctx, [f.w / 2 - 0.6, y, -f.d / 2 + 0.8], [f.w / 2 - 0.6, y + 2.6, -f.d / 2 + 0.8], C('#7a8099'));
      line3(ctx, [f.w / 2 - 1.1, y + 2.2, -f.d / 2 + 0.8], [f.w / 2 - 0.1, y + 2.2, -f.d / 2 + 0.8], C('#7a8099'));
      line3(ctx, [f.w / 2 - 0.9, y + 1.8, -f.d / 2 + 0.8], [f.w / 2 - 0.3, y + 1.8, -f.d / 2 + 0.8], C('#7a8099'));
      return roofSh;
    }
  };
  // =============== 城堡（賽博龐克：深色石牆＋霓虹線＋發光箭窗） ===============
  const CASTLE = {
    key: 'castle', name: '城堡', mood: 'night',
    stones: ['#433c66', '#3d3a5e', '#4a3f6b', '#3a3560'],
    glows: ['#ffd23f', '#3cf2ff', '#ff4fd8', '#7dff6a'],
    floor(ctx, f) {
      const e = 1 / ctx.U, stone = this.stones[f.pal % this.stones.length], glow = this.glows[f.seed % this.glows.length];
      const col = (face, ws) => (u, s, px, py) => {
        const len = face === 'L' ? f.w : f.d, k = shadeK(face);
        if (sil(face, u, s, len, e)) return C(OUT);
        // 底部霓虹線
        if (s < 0.32) {
          const ny = 0.14;
          if (Math.abs(s - ny) < e / 2 + 0.001) return C('#3cf2ff');
          if (Math.abs(s - ny) < e * 1.5) return M('#1d1830', '#3cf2ff', 0.45);
          return C('#1d1830', k);
        }
        for (const w of ws) {
          if (w.door) {
            const cu = Math.abs(u - w.c), top = w.rowH * 0.62, rad = 0.95;
            const inArch = cu <= rad && (s <= top || Math.hypot(cu, s - top) <= rad);
            const inFrame = cu <= rad + 0.2 && (s <= top || Math.hypot(cu, s - top) <= rad + 0.2);
            if (inArch) { if ((u / 0.3) % 1 < e || (s / 0.35) % 1 < e) return M('#120d22', '#3cf2ff', 0.7); return C('#120d22'); }
            if (inFrame) return C('#6a6296', k);
            continue;
          }
          const cu = Math.abs(u - w.c), v0 = w.v0 - 0.12, v1 = w.v1 + 0.12;
          if (cu < 0.17 && s >= v0 && s <= v1) return C(glow);
          if (cu < 0.17 + e * 1.5 && s >= v0 - e * 1.5 && s <= v1 + e * 1.5) return M(stone, glow, 0.5);
        }
        // 霓虹旗幟
        if (!f.base && f.seed % 3 === 0 && face === 'L' && len > 4) {
          const cu = Math.abs(u - len / 2);
          if (cu < 0.5 && s > 0.55 && s < f.h - 0.12) {
            if (cu > 0.5 - e) return C('#ff5fe0');
            if (Math.abs(cu) + Math.abs(s - f.h * 0.55) < 0.28) return C('#3cf2ff');
            return C('#9c1f80', k);
          }
        }
        // 石磚
        const row = ((s - 0.32) / 0.5) | 0, fs = (s - 0.32) % 0.5, off = row % 2 ? 0.5 : 0;
        const fu = (u + off) % 1;
        if (fs < e || fu < e) return C('#262040', k);
        const bk = 0.88 + hash(((u + off) | 0) + f.seed * 17, row + f.seed) * 0.2;
        if (fs > 0.5 - e) return C(stone, k * 1.25);
        if (face === 'L' && u > len - e) return C(stone, 1.3);
        return C(stone, k * bk);
      };
      faceL(ctx, -f.w / 2, f.w / 2, 0, f.h, f.d / 2, col('L', wins(f, 'L', f.w)));
      faceR(ctx, -f.d / 2, f.d / 2, 0, f.h, f.w / 2, col('R', wins(f, 'R', f.d)));
      topFace(ctx, f, (u, s) => ((u % 1) < e * 1.4 || (s % 1) < e * 1.4 ? C('#2a2444') : C('#3e3860')));
      // 城垛：後面兩邊先畫，前面兩邊後畫
      const mer = (x, z) => box(ctx, x - 0.3, x + 0.3, f.h, f.h + 0.65, z - 0.3, z + 0.3, C('#4d4676'), C('#3a345c'), C('#625a8f'), C(OUT));
      const xs = [], zs = [];
      for (let x = -f.w / 2 + 0.3; x <= f.w / 2 - 0.3 + 1e-6; x += Math.max(1.1, (f.w - 0.6) / Math.max(1, Math.round((f.w - 0.6) / 1.3)))) xs.push(x);
      for (let z = -f.d / 2 + 0.3; z <= f.d / 2 - 0.3 + 1e-6; z += Math.max(1.1, (f.d - 0.6) / Math.max(1, Math.round((f.d - 0.6) / 1.3)))) zs.push(z);
      xs.forEach((x) => mer(x, -f.d / 2 + 0.3)); zs.forEach((z) => mer(-f.w / 2 + 0.3, z));
      zs.forEach((z) => mer(f.w / 2 - 0.3, z)); xs.forEach((x) => mer(x, f.d / 2 - 0.3));
    },
    decor(f) {
      const out = [];
      const ws = wins(f, 'L', f.w).filter((w) => !w.door);
      if (ws.length && hash(f.seed, 31) < 0.5) { const w = ws[(hash(f.seed, 32) * ws.length) | 0]; out.push({ kind: 'torch', face: 'L', c: w.c - 0.55, y: w.v1 - 0.1 }, { kind: 'torch', face: 'L', c: w.c + 0.55, y: w.v1 - 0.1 }); }
      if (!f.base && hash(f.seed, 33) < 0.45) out.push({ kind: 'knight', x: -f.w / 2 + 0.8 + hash(f.seed, 34) * (f.w - 1.6), z: f.d / 2 - 0.35, y: f.h });
      return out;
    },
    after(ctx, f) {
      if (!f.base && hash(f.seed, 35) < 0.3) { const p = PIX.proj(ctx, [f.w / 2 - 1.2, f.h, f.d / 2 - 1.0]); ACT.bake(ctx.buf, 'chest', Math.round(p[0]) - 2, Math.round(p[1]) - 4); }
      if (!f.base) return;
      const w = wins(f, 'L', f.w).find((x) => x.door); if (!w) return;
      [-1.5, 1.5].forEach((d) => { const p = PIX.proj(ctx, [-f.w / 2 + w.c + d, w.rowH * 0.75, f.d / 2 + 0.15]); lantern(ctx.buf, Math.round(p[0]) - 2, Math.round(p[1]) - 4, C('#3cf2ff'), C('#1d1830'), 0.3); });
    },
    roof(ctx, f) {
      const e = 1 / ctx.U;
      const r = hipRoof(ctx, f, 0.35, 1.7, (face, u, s, len, sl, run, px, py) => {
        const k = face === 'L' ? 1 : 0.75, t = s / sl * run;
        if (s < e) return C('#3cf2ff');
        if (s < 2.2 * e) return M('#2b2647', '#3cf2ff', 0.45);
        if (u - t < e * 1.6 || len - t - u < e * 1.6) return C('#ff4fd8');
        if (u - t < e * 3 || len - t - u < e * 3) return M('#2b2647', '#ff4fd8', 0.4);
        if ((s / 0.45) % 1 < e) return C('#1e1a33', k);
        return C(((u * 2 + ((s / 0.45) | 0)) | 0) % 2 ? '#332d55' : '#2b2647', k);
      });
      // 塔尖天線＋紅燈
      const W = r.x1 - r.x0, D = r.z1 - r.z0, yr = r.yb + r.rise;
      line3(ctx, [0, yr, 0], [0, yr + 1.8, 0], C('#9aa0c0'));
      const tip = PIX.proj(ctx, [0, yr + 1.9, 0]);
      for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) ctx.buf.blend(Math.floor(tip[0]) + i, Math.floor(tip[1]) + j, C('#ff3b5c'), Math.max(0, 0.6 - Math.hypot(i, j) / 5));
      ctx.buf.rect(Math.floor(tip[0]) - 1, Math.floor(tip[1]) - 1, 2, 2, C('#ff3b5c'));
      if (W !== D) { /* 長方形時屋脊上也加一條霓虹 */ }
    }
  };

  // =============== 商店街（賽博龐克：每層一家店，霓虹招牌、冷氣、亮著的櫥窗） ===============
  const WORDS = ['GAME', 'CAFE', 'BOOK', 'SHOP', 'BAR', 'PIZZA', 'NEON', 'TOYS', 'ARCADE', '24H'];
  const SHOP = {
    key: 'shop', name: '商店街', mood: 'night',
    walls: ['#3d4462', '#45405e', '#3a4a5e', '#4a3f58'],
    inside: ['#ffb547', '#36d6c8', '#ff6fb0', '#9f7bff', '#7dff6a'],
    neons: ['#3cf2ff', '#ff4fd8', '#ffd23f', '#7dff6a', '#ff7a3c'],
    floor(ctx, f) {
      const e = 1 / ctx.U, wall = this.walls[f.pal % this.walls.length];
      const inside = this.inside[f.seed % this.inside.length], neon = this.neons[(f.seed + 2) % this.neons.length];
      const word = f.base ? 'RAMEN' : WORDS[f.seed % WORDS.length];
      const signTop = f.h - 0.12, signBot = f.h - 0.12 - 7 / ctx.U;
      const col = (face) => (u, s, px, py) => {
        const len = face === 'L' ? f.w : f.d, k = shadeK(face);
        if (sil(face, u, s, len, e)) return C(OUT);
        if (u < 0.22 || u > len - 0.22) return C(wall, (face === 'L' && u > len - e) ? 1.3 : k * 0.85);
        // 招牌帶（只有左前面有字）
        if (face === 'L' && s >= signBot && s <= signTop && len > 2.2) {
          if (s > signTop - e || s < signBot + e || u < 0.3 + e || u > len - 0.3 - e) return C(neon);
          return ((u * ctx.U) | 0) % 4 === 0 ? M('#151826', neon, 0.25) : C('#151826');
        }
        // 櫥窗
        const w0 = 0.32, w1 = face === 'L' ? signBot - 0.12 : f.h - 0.35;
        if (s >= w0 && s <= w1) {
          const panes = Math.max(1, Math.round((len - 0.44) / 1.6)), pw = (len - 0.44) / panes, pu = (u - 0.22) % pw;
          if (s < w0 + e || s > w1 - e || pu < e) return C('#151826');
          if (face === 'R' && !f.base) {   // 側面：百葉窗
            return ((s * ctx.U) | 0) % 2 ? M('#1d2236', inside, 0.55) : M('#1d2236', inside, 0.8);
          }
          const dv = s - w0, g = (pu + (w1 - s)) * ctx.U;
          if (g > 2 && g < 3.5) return M(inside, '#ffffff', 0.55);
          if ((dv / 0.33) % 1 < e) return M(inside, '#151826', 0.5);   // 櫃子
          if (hash(Math.floor(u * 2.2) + f.seed, f.seed) < 0.3 && dv < 0.5 && Math.abs((u * 2.2) % 1 - 0.5) < 0.14) return C('#1d2236');   // 店裡的人影
          return C(inside, dv > (w1 - w0) * 0.7 ? 1.15 : 1);
        }
        if (s < 0.32 && s > 0.32 - 2 * e && (px + py) % 2) return C(wall, k * 0.8);
        if (hash(px, py * 7 + f.seed) < 0.07) return C(wall, k * 0.85);   // 髒汙
        if (((u - 0.22) / 2) % 1 < e && s > w1) return C(wall, k * 0.8);
        return C(wall, k);
      };
      faceL(ctx, -f.w / 2, f.w / 2, 0, f.h, f.d / 2, col('L'));
      faceR(ctx, -f.d / 2, f.d / 2, 0, f.h, f.w / 2, col('R'));
      topFace(ctx, f, (u, s) => ((u % 1.2) < e * 1.4 || (s % 1.2) < e * 1.4 ? C('#2e3350') : C('#4a5172')));
      // 右側牆上的冷氣
      if (f.d > 2.5 && !f.base) {
        const z = f.d / 2 - f.d * 0.3, y = f.h * 0.35;
        box(ctx, f.w / 2, f.w / 2 + 0.45, y, y + 0.55, z - 0.4, z + 0.4, C('#8a90a8'), (u, s) => ((s * ctx.U) | 0) % 2 ? C('#4a4f66') : C('#6b7088'), C('#a9afc5'), C(OUT));
      }
      // 一樓：拉麵店紅色遮陽棚
      if (f.base && f.w > 3) {
        const aw = (u, s, len, sl, k) => { if (s > sl - 0.2 && ((u / 0.25) | 0) % 2) return 0; if (u < e || u > len - e || s < e) return C(OUT); return C(((u / 0.5) | 0) % 2 ? '#b8262a' : '#e0362b', (s > sl * 0.7 ? 0.85 : 1) * k); };
        slope(ctx, 'L', f, 0.32 + (f.h / 2) * 0.9, f.w, 0.85, 0.5, -0.15, aw);
      }
      // 頂面的小通風口
      box(ctx, -f.w / 2 + 0.5, -f.w / 2 + 1.1, f.h, f.h + 0.4, -f.d / 2 + 0.5, -f.d / 2 + 1.1, C('#8a90a8'), C('#6b7088'), C('#a9afc5'), C(OUT));
    },
    decor(f) {
      const out = [];
      if (!f.base && hash(f.seed, 41) < 0.35) out.push({ kind: 'robocat', x: -f.w / 2 + 1 + hash(f.seed, 42) * (f.w - 2), z: f.d / 2 - 0.3, y: f.h });
      if (!f.base) out.push({ kind: 'steam', x: -f.w / 2 + 0.8, z: -f.d / 2 + 0.8, y: f.h + 0.4 });
      return out;
    },
    after(ctx, f) {
      // 頂面的自動販賣機
      if (!f.base && hash(f.seed, 43) < 0.35) { const x = f.w / 2 - 1.3, z = 0; box(ctx, x - 0.4, x + 0.4, f.h, f.h + 1.1, z - 0.3, z + 0.3, (u, s) => (s > 0.35 && s < 1.0 && u > 0.1 && u < 0.7 ? (((s * ctx.U) | 0) % 2 ? C('#ff6fb0') : C('#ffd23f')) : C('#e0362b')), C('#9c1f1f'), C('#ff6a5a'), C(OUT)); }
      // 正面招牌（面向畫面，字才看得清楚）
      if (f.w > 2.2) {
        const word = f.base ? 'RAMEN' : WORDS[f.seed % WORDS.length], sm = f.h - 0.12 - 3.5 / ctx.U;
        const p = PIX.proj(ctx, [0, sm, f.d / 2]), sw = word.length * 4 + 3;
        hSign(ctx.buf, Math.round(p[0] - sw / 2), Math.round(p[1] - 4), word, C(this.neons[(f.seed + 2) % this.neons.length]), C('#151826'), C('#ffffff'));
      }
      // 牆角的直式霓虹招牌
      if (f.base || f.seed % 2 === 0) {
        const word = f.base ? 'RAMEN' : ['BAR', '24H', 'CAFE', 'GAME', 'TOYS'][f.seed % 5];
        const p = PIX.proj(ctx, [f.w / 2, f.h - 0.3, f.d / 2]);
        vSign(ctx.buf, Math.round(p[0]) + 2, Math.round(p[1]), word, C(this.neons[(f.seed + 4) % 5]), C('#151826'), C('#ffffff'));
      }
      if (f.base) {
        const p = PIX.proj(ctx, [-f.w / 2 + 1.2, f.h * 0.55, f.d / 2 + 0.2]);
        lantern(ctx.buf, Math.round(p[0]), Math.round(p[1]), C('#e0362b'), C('#151826'), 0.3);
        const q = PIX.proj(ctx, [-f.w / 2 + 2.4, f.h * 0.55, f.d / 2 + 0.2]);
        lantern(ctx.buf, Math.round(q[0]), Math.round(q[1]), C('#3c8cff'), C('#151826'), 0.3);
      }
    },
    roof(ctx, f) {
      // 頂樓：大看板＋水塔＋天線
      const e = 1 / ctx.U, y = f.h;
      const tx = f.w / 2 - 1.6, tz = -f.d / 2 + 1.4;
      box(ctx, tx - 0.7, tx + 0.7, y, y + 1.6, tz - 0.7, tz + 0.7, (u, s) => (((s / 0.4) | 0) % 2 ? C('#7a6a5a') : C('#8f7d6a')), (u, s) => (((s / 0.4) | 0) % 2 ? C('#5f5246') : C('#6f6052')), C('#a89580'), C(OUT));
      const bw = Math.min(f.w - 1, 6.5), bz = 0;
      [-bw / 2 + 0.5, bw / 2 - 0.5].forEach((x) => box(ctx, x - 0.12, x + 0.12, y, y + 1.0, bz - 0.12, bz + 0.12, C('#7a8099'), C('#5a6078'), C('#9aa0b8'), C(OUT)));
      const word = 'HUWEI', textW = word.length * 4 - 1;
      box(ctx, -bw / 2, bw / 2, y + 1.0, y + 2.4, bz - 0.15, bz + 0.15, (u, s, px, py) => {
        const len = bw, bh = 1.4;
        if (u < e * 2 || u > len - e * 2 || s < e * 2 || s > bh - e * 2) return C('#ff4fd8');
        const start = len / 2 - textW / 2 / ctx.U, gx = Math.floor((u - start) * ctx.U), gy = Math.floor((bh / 2 + 3 / ctx.U - s) * ctx.U);
        if (gx >= 0 && gx < textW && glyph(word[(gx / 4) | 0], gx % 4, gy)) return C('#3cf2ff');
        return C('#151826');
      }, C('#2a2f45'), C('#3a4058'), C(OUT));
      line3(ctx, [-f.w / 2 + 1, y, -f.d / 2 + 1.5], [-f.w / 2 + 1, y + 3, -f.d / 2 + 1.5], C('#9aa0c0'));
      const tip = PIX.proj(ctx, [-f.w / 2 + 1, y + 3.1, -f.d / 2 + 1.5]);
      for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) ctx.buf.blend(Math.floor(tip[0]) + i, Math.floor(tip[1]) + j, C('#ff3b5c'), Math.max(0, 0.6 - Math.hypot(i, j) / 5));
      ctx.buf.rect(Math.floor(tip[0]) - 1, Math.floor(tip[1]) - 1, 2, 2, C('#ff3b5c'));
    }
  };

  return { list: [APT, CASTLE, SHOP], OUT, lantern };
})();

// 背景：天空、雲、城市剪影、地面、樹（白天村莊／賽博龐克夜景）
const SCENE = (() => {
  'use strict';
  const { C, M, hash, Buf, plane, faceL, faceR, faceT, sprite } = PIX;
  const OUT = THEMES.OUT;
  // 天空色帶：h 是蓋到第幾層（越高越暗）
  function sky(g, lw, lh, mood, h, t) {
    const day = [[0, '#4fc3e8', '#b8eef8'], [25, '#ff9f7a', '#ffd9a0'], [45, '#4a3a8c', '#d97aa0'], [65, '#0d0a2a', '#2a1d5a']];
    const night = [[0, '#160c35', '#c2408c'], [30, '#0f0a2c', '#6a2a7e'], [60, '#07051a', '#26144a']];
    const stops = mood === 'day' ? day : night;
    let a = stops[0], b = stops[stops.length - 1];
    for (let i = 0; i < stops.length - 1; i++) if (h >= stops[i][0] && h < stops[i + 1][0]) { a = stops[i]; b = stops[i + 1]; break; }
    const k = h >= stops[stops.length - 1][0] ? 1 : Math.max(0, (h - a[0]) / (b[0] - a[0]));
    const N = 16, bh = Math.ceil(lh / N);
    const hx = (c) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const mix = (c1, c2, kk) => c1.map((v, i) => Math.round(v + (c2[i] - v) * kk));
    const top = mix(hx(a[1]), hx(b[1]), k), bot = mix(hx(a[2]), hx(b[2]), k);
    for (let i = 0; i < N; i++) { const q = i / (N - 1); g.fillStyle = `rgb(${mix(top, bot, q * q)})`; g.fillRect(0, i * bh, lw, bh); }
    const darkK = mood === 'day' ? Math.max(0, Math.min(1, (h - 35) / 20)) : 1;
    // 星星
    if (darkK > 0) for (let i = 0; i < 90; i++) { const x = Math.round((i * 97.3) % lw), y = Math.round((i * 53.7 + h * 3) % (lh * 0.8)); g.fillStyle = `rgba(255,255,255,${darkK * (Math.sin((t || 0) * 2 + i) > 0 ? 0.95 : 0.35)})`; g.fillRect(x, y, i % 7 ? 1 : 2, i % 7 ? 1 : 2); }
    return darkK;
  }
  function cloudSprite(seed) {
    const b = new Buf(48, 20), base = C('#ffffff'), sh = C('#cfeaf5'), o = C('#9fcbe0');
    const blobs = [[10, 12, 7], [20, 9, 9], [31, 11, 7], [39, 14, 5], [24, 14, 7]].map(([x, y, r]) => [x + ((hash(seed, x) * 4) | 0) - 2, y, r]);
    const inside = (x, y) => blobs.some(([bx, by, r]) => (x - bx) ** 2 + ((y - by) * 1.4) ** 2 <= r * r) && y < 18;
    for (let y = 0; y < 20; y++) for (let x = 0; x < 48; x++) if (inside(x, y)) {
      if (!inside(x, y + 1) || !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1)) b.set(x, y, o);
      else b.set(x, y, y > 13 ? sh : base);
    }
    return b.canvas();
  }
  function citySprite(w, h, seed) {
    const b = new Buf(w, h);
    let x = 0, i = 0;
    while (x < w) {
      const bw = 10 + ((hash(seed, i) * 18) | 0), bh = 20 + ((hash(i, seed) * (h - 26)) | 0), far = i % 2;
      const col = far ? C('#2a1b55') : C('#1c1240');
      for (let yy = h - bh; yy < h; yy++) for (let xx = x; xx < x + bw && xx < w; xx++) b.set(xx, yy, col);
      for (let yy = h - bh + 3; yy < h - 2; yy += 3) for (let xx = x + 2; xx < x + bw - 2; xx += 3) {
        const r = hash(xx * 7 + seed, yy);
        if (r < 0.35) b.set(xx, yy, r < 0.08 ? C('#ff4fd8') : r < 0.16 ? C('#3cf2ff') : C('#ffd27a'));
      }
      if (hash(i, 3) < 0.4) { const sx = x + 2, sy = h - bh + 4; for (let k = 0; k < 6; k++) b.set(sx + k, sy, C(['#ff4fd8', '#3cf2ff'][i % 2])); }
      if (hash(i, 9) < 0.3) for (let k = 1; k < 6; k++) b.set(x + (bw >> 1), h - bh - k, C('#6a5a9a'));
      x += bw + ((hash(i, 5) * 3) | 0); i++;
    }
    return b.canvas();
  }
  // 地面：草地＋石子路（白天）／柏油＋霓虹邊線＋斑馬線（夜晚）
  function groundSprite(U, mood, half, door) {
    const S = half;
    return sprite(U, [-S, S, -1.2, 0.1, -S, S], (ctx) => {
      const e = 1 / ctx.U;
      if (mood === 'day') {
        faceL(ctx, -S, S, -1.2, 0, S, (u, s) => (u < e || s < e || u > 2 * S - e ? C(OUT) : s > 1.2 - 0.3 ? C('#4f9a2a') : C('#8a5a3b', hash(u * 3 | 0, s * 8 | 0) < 0.2 ? 0.85 : 1)));
        faceR(ctx, -S, S, -1.2, 0, S, (u, s) => (u > 2 * S - e || s < e ? C(OUT) : s > 1.2 - 0.3 ? C('#3f8222') : C('#6e4630', hash(u * 3 | 0, s * 8 | 0) < 0.2 ? 0.85 : 1)));
        faceT(ctx, -S, S, -S, S, 0, (u, s, px, py) => {
          const x = u - S, z = s - S;
          if (door && Math.abs(x) < 1.3 && z > 4) {   // 石子路
            const row = (z / 0.6) | 0;
            if ((z % 0.6) < e * 1.5 || ((x + (row % 2) * 0.4) / 0.8) % 1 < e * 1.5) return C('#9c8a68');
            return C('#d8c49a', 0.92 + hash(row, (x / 0.8) | 0) * 0.12);
          }
          const r = hash(px, py);
          if (r < 0.04) return C('#9be36a');
          if (r < 0.055) return C(['#ff6f91', '#ffd23f', '#ffffff'][(px + py) % 3]);
          return ((Math.floor(x / 2) + Math.floor(z / 2)) % 2 === 0) ? C('#6cc23a') : C('#62b532');
        });
      } else {
        faceL(ctx, -S, S, -1.2, 0, S, (u, s) => (u < e || s < e || u > 2 * S - e ? C(OUT) : s > 1.2 - 0.25 ? C('#3cf2ff') : C('#231d3a')));
        faceR(ctx, -S, S, -1.2, 0, S, (u, s) => (u > 2 * S - e || s < e ? C(OUT) : s > 1.2 - 0.25 ? M('#3cf2ff', '#000000', 0.3) : C('#1b1630')));
        faceT(ctx, -S, S, -S, S, 0, (u, s, px, py) => {
          const x = u - S, z = s - S;
          if (door && Math.abs(x) < 1.6 && z > 5.5 && z < 9.5) return ((x + 2) / 0.6 | 0) % 2 ? C('#ff4fd8', 0.8) : C('#2b2742');   // 斑馬線
          if (Math.abs(z - 10.5) < 0.08 && ((x / 1.2) | 0) % 2) return C('#3cf2ff');
          if (Math.abs(x - z) % 4 < e * 2 || Math.abs(x + z) % 4 < e * 2) return C('#332c52');
          const r = hash(px, py);
          if (r < 0.05) return C('#3a3358');
          return C('#2b2742');
        });
      }
    }, PIX.C(OUT));
  }
  // 面向畫面的樹：白天綠樹、日式櫻花、夜晚霓虹棕櫚
  function treeSprite(kind) {
    const b = new Buf(30, 40);
    const leaf = kind === 'sakura' ? ['#ffb7d0', '#f58bb0', '#d9668e'] : kind === 'palm' ? ['#3cf2ff', '#1fb7c8', '#127a8a'] : ['#6fd04a', '#46a83a', '#2f7a2c'];
    for (let y = 22; y < 39; y++) for (let x = 13; x < 17; x++) b.set(x, y, x === 13 || x === 16 ? C(OUT) : C(kind === 'palm' ? '#6a5a9a' : '#8a5a3b', x === 15 ? 0.8 : 1));
    if (kind === 'palm') {
      const fr = [[-1, -0.3], [1, -0.3], [-0.8, 0.35], [0.8, 0.35], [0, -1]];
      fr.forEach(([dx, dy]) => { for (let k = 0; k < 11; k++) { const x = Math.round(15 + dx * k), y = Math.round(21 + dy * k + (k * k) / 14); b.set(x, y, C(leaf[k % 2])); b.set(x, y + 1, C(leaf[2])); } });
      return b.canvas();
    }
    const blobs = [[15, 14, 10], [9, 19, 6], [21, 19, 6], [15, 8, 7]];
    const inside = (x, y) => blobs.some(([bx, by, r]) => (x - bx) ** 2 + (y - by) ** 2 <= r * r);
    for (let y = 0; y < 30; y++) for (let x = 0; x < 30; x++) if (inside(x, y)) {
      if (!inside(x + 1, y) || !inside(x - 1, y) || !inside(x, y + 1) || !inside(x, y - 1)) { b.set(x, y, C(OUT)); continue; }
      const lit = (x - 11) ** 2 + (y - 8) ** 2 < 40, dark = y > 20 || x > 22;
      let c = lit ? leaf[0] : dark ? leaf[2] : leaf[1];
      if (!lit && !dark && hash(x, y) < 0.18) c = leaf[0];
      b.set(x, y, C(c));
    }
    if (kind === 'sakura') for (let i = 0; i < 6; i++) b.set(3 + i * 4, 32 + (i % 3), C('#ffb7d0'));
    return b.canvas();
  }
  return { sky, cloudSprite, citySprite, groundSprite, treeSprite };
})();

// 像素角色與小物件（用文字畫的像素圖）＋會動的角色
const ACT = (() => {
  'use strict';
  const PAL = { k: '#2a1d2e', w: '#ffffff', s: '#f5c9a0', h: '#6b3f24', y: '#ffd23f', Y: '#c98a10', p: '#ff6fb0', P: '#c23a7a', b: '#3c6cff', B: '#23409a', r: '#e0362b', R: '#9c1f1f', g: '#4caf50', q: '#2e7d32', G: '#8a90a8', D: '#4a4f66', c: '#3cf2ff', m: '#ff4fd8', o: '#ff8a3c', n: '#8a5a3b', N: '#5a3420', e: '#1a1220', l: '#c8ccd0', v: '#9f7bff', a: '#f0a050', t: '#ff6fb0' };
  const ART = {
    princess0: ['   y y y ', '   yyyyy ', '  hhhhhhh', '  hsssssh', '  hsesesh', '  hsssssh', '  hhsrshh', '   kpppk ', '  sppppps', '   ppppp ', '  ppppppp', ' ppppppppp', ' PPPPPPPPP'],
    princess1: ['   y y y  s', '   yyyyy  s', '  hhhhhhh s', '  hsssssh s', '  hsesesh s', '  hsssssh s', '  hhsrshhs ', '   kpppkp ', '  spppppp ', '   ppppp ', '  ppppppp', ' ppppppppp', ' PPPPPPPPP'],
    prince0: ['   yyyyy  ', '   yhyhy  ', '  hhhhhhh ', '  hsssssh ', '  hsesesh ', '  hsssss  ', '   ssrs   ', '  bbbbbbb ', ' sbbyybbs ', '  bbbbbbb ', '  BBBBBBB ', '  BB   BB ', '  kk   kk '],
    prince1: ['   yyyyy   w', '   yhyhy   w', '  hhhhhhh  w', '  hsssssh  w', '  hsesesh  w', '  hsssss   w', '   ssrs   yyy', '  bbbbbbbs y', ' sbbyybb    ', '  bbbbbbb ', '  BBBBBBB ', '  BB   BB ', '  kk   kk '],
    knight0: ['  GGG  ', ' GGGGG ', ' GcccG ', ' GGGGG ', 'DGGGGGD', 'DGGyGGD', ' GGGGG ', ' D   D ', ' k   k '],
    res0: [' hhhhh ', 'hhhhhhh', 'hsesesh', 'hsssssh', ' ssrss ', 'ttttttt', 'ttttttt'],
    res1: ['       s', ' hhhhh s', 'hhhhhhhs', 'hsesesht', 'hsssssht', ' ssrsstt', 'ttttttt ', 'ttttttt '],
    cat0: ['a   a   ', 'aa aa   ', 'aeaea   ', 'aaaaa  a', 'aaaaa  a', 'aaaaaaa '],
    cat1: ['a   a   ', 'aa aa   ', 'aeaea  a', 'aaaaa a ', 'aaaaaa  ', 'aaaaaa  '],
    bat0: ['m   m', 'mm mm', ' kkk ', '  k  '], bat1: ['     ', 'mkkkm', ' kkk ', '  k  '],
    bird0: ['k   k', ' k k ', '  k  '], bird1: ['     ', 'kk kk', '  k  '],
    drone0: ['GGG   GGG', ' D     D ', ' DDDDDDD ', '  DcDcD  '], drone1: ['lGl   lGl', ' D     D ', ' DDDDDDD ', '  DmDmD  '],
    box: ['nnn', 'nNn', 'nnn'],
    car: ['    kkkkk     ', '   kccccck    ', '  kmmmmmmmmk  ', ' kmmmmmmmmmmmk', ' kkmmkkkmmkkk ', '   yy    yy   '],
    ufo0: ['    kccck    ', '   kcwccck   ', ' kkGGGGGGGkk ', 'kGyGGyGGyGGGk', ' kkGGGGGGGkk '], ufo1: ['    kccck    ', '   kcwccck   ', ' kkGGGGGGGkk ', 'kGGGyGGyGGyGk', ' kkGGGGGGGkk '],
    balloon: ['   rrrrr   ', '  rryyyrr  ', ' rrryyyrrr ', 'rrbbyyybbrr', 'rrbbyyybbrr', 'rrbbyyybbrr', ' rrbyyybrr ', '  rbyyybr  ', '   rryrr   ', '    k k    ', '    k k    ', '    nnn    ', '    nnn    '],
    shirt: [' ttt ', 'ttttt', ' ttt ', ' ttt '], pants: ['tttt', 't  t', 't  t'], sock: ['t ', 't ', 'tt'],
    robocat0: ['G   G  ', 'GG GG  ', 'GcGcG  ', 'GGGGG  m', 'GGGGGGG ', 'G G G G '], robocat1: ['G   G  ', 'GG GG m', 'GcGcG m', 'GGGGG  ', 'GGGGGGG ', ' G G G G'],
    scooter: ['        kk  ', '   ttttk    ', '  ttttttt   ', ' ktttttttk  ', 'kkk     kkk ', 'kwk     kwk ', 'kkk     kkk '],
    chest: ['nnnnn', 'nyyyn', 'nnynn', 'nnnnn'],
    flame0: ['  c  ', ' cwc ', ' ccc ', '  D  ', '  D  '], flame1: [' c   ', ' cc  ', ' cwc ', '  D  ', '  D  '],
    umbrella: ['  ppppp  ', ' ppppppp ', 'ppppppppp', '    k    ', '    k    '],
    heart: [' p p ', 'ppppp', ' ppp ', '  p  '],
    plant: [' g q ', 'gqgqg', ' qgq ', ' nnn ', ' NnN '],
    walker0: [' hh ', ' ss ', 'tttt', ' tt ', ' B B'], walker1: [' hh ', ' ss ', 'tttt', ' tt ', 'B  B']
  };
  const cache = new Map();
  function sprite(name, over, flip) {
    const key = name + JSON.stringify(over || {}) + (flip ? 'f' : '');
    if (cache.has(key)) return cache.get(key);
    const rows = ART[name], w = Math.max(...rows.map((r) => r.length)), h = rows.length;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d');
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === ' ' || ch === '.') return; g.fillStyle = (over && over[ch]) || PAL[ch] || '#ff00ff'; g.fillRect(flip ? w - 1 - x : x, y, 1, 1); }));
    cache.set(key, cv); return cv;
  }
  // 把像素圖直接燒進精靈圖（Buf）裡
  function bake(buf, name, x, y, over, flip) {
    const rows = ART[name], w = Math.max(...rows.map((r) => r.length));
    rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === ' ' || ch === '.') return; const hx = (over && over[ch]) || PAL[ch]; buf.set(flip ? x + w - 1 - i : x + i, y + j, PIX.C(hx)); }));
  }
  const size = (name) => [Math.max(...ART[name].map((r) => r.length)), ART[name].length];
  return { sprite, bake, size, PAL, ART };
})();

window.StackGame = (() => {
  'use strict';
  const { C, hash } = PIX;
  let rootEl = null, alive = false, rafId = 0, tmo = [], ro = null, opts = {};
  const $q = (q) => rootEl.querySelector(q);
  const later = (fn, ms) => { const id = setTimeout(() => { if (alive) fn(); }, ms); tmo.push(id); return id; };
  const OUTC = C(THEMES.OUT);
  // ================= 設定 =================
  const LEVELS = [
    { speed: 7, accel: 0.10, max: 13, perfect: 0.45 },
    { speed: 10, accel: 0.16, max: 18, perfect: 0.32 },
    { speed: 13, accel: 0.22, max: 24, perfect: 0.22 }
  ];
  const BASE = 10, H = 2, BASE_H = 4, GROW = 0.6, U = 8;
  const MILESTONES = { 10: '🏫 比學校還高！', 20: '🌳 比大樹還高！', 30: '☁️ 蓋到雲上面了！', 45: '✈️ 飛機都看到你了！', 60: '🌙 快碰到月亮了！', 80: '🚀 蓋到太空了！' };
  const RARE = { apt: '🎈 稀有：熱氣球飛過來了！', castle: '🐉 稀有：黃金龍出現了！', shop: '👽 稀有：UFO 來參觀了！' };

  // ================= 聲音（16-bit 風） =================
  // 用加分小工具本身的音效設定（音效關掉就不出聲、音量跟著主音量）
  const ac = () => { const r = window.Sound && Sound.raw ? Sound.raw() : null; return r ? r.ctx : null; };
  const OUTN = () => Sound.raw().out;
  function tone(f, t, dur, type = 'square', vol = 0.1, f2) {
    const a = ac(); if (!a) return;
    const o = a.createOscillator(), g = a.createGain(), s = a.currentTime + t;
    o.type = type; o.frequency.setValueAtTime(f, s); if (f2) o.frequency.exponentialRampToValueAtTime(f2, s + dur);
    g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(vol, s + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
    o.connect(g).connect(OUTN()); o.start(s); o.stop(s + dur + 0.02);
  }
  function noise(t, dur, vol = 0.2, freq = 800, type = 'lowpass') {
    const a = ac(); if (!a) return;
    const b = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), s = a.currentTime + t;
    src.buffer = b; f.type = type; f.frequency.value = freq; g.gain.value = vol;
    src.connect(f).connect(g).connect(OUTN()); src.start(s);
  }
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1568, 1760];
  let lastPop = 0;
  const S = {
    drop() { noise(0, 0.08, 0.25, 700); tone(140, 0, 0.1, 'square', 0.08, 70); },
    cut(frac) { noise(0, 0.12, 0.15 + frac * 0.2, 2400); tone(330, 0, 0.07, 'square', 0.05, 180); },
    perfect(n) { const f = SCALE[Math.min(n - 1, SCALE.length - 1)]; tone(f, 0, 0.09, 'square', 0.09); tone(f * 2, 0.07, 0.18, 'square', 0.06); if (n >= 3) tone(f * 1.5, 0.12, 0.2, 'triangle', 0.1); },
    grow() { [0, 0.05, 0.1, 0.15].forEach((t, i) => tone(784 * [1, 1.26, 1.5, 2][i], t, 0.1, 'square', 0.06)); },
    fall() { tone(600, 0, 0.5, 'square', 0.06, 80); noise(0.05, 0.4, 0.12, 500); },
    roof() { noise(0, 0.15, 0.3, 500); tone(110, 0, 0.18, 'square', 0.1, 60); [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.25 + i * 0.09, 0.14, 'square', 0.07)); },
    mile() { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.07, 0.12, 'square', 0.07)); },
    pop() { const n = performance.now(); if (n - lastPop < 250) return; lastPop = n; tone(880, 0, 0.06, 'square', 0.05, 1320); tone(1320, 0.05, 0.08, 'triangle', 0.06); },
    roar() { noise(0, 0.6, 0.18, 400, 'bandpass'); tone(160, 0, 0.5, 'sawtooth', 0.05, 90); },
    buzz() { tone(220, 0, 0.3, 'sawtooth', 0.025, 240); },
    ding() { tone(1568, 0, 0.12, 'square', 0.05); tone(2093, 0.06, 0.2, 'triangle', 0.06); },
    rare() { [784, 988, 1175, 1568, 1976, 2349].forEach((f, i) => tone(f, i * 0.06, 0.18, 'square', 0.06)); },
    boom() { noise(0, 0.35, 0.18, 900); tone(90, 0, 0.3, 'square', 0.06, 50); }
  };

  // ================= 畫面 =================
  let cv = null, g0 = null;
  const off = document.createElement('canvas'), g = off.getContext('2d');
  let W = 0, Hh = 0, DPR = 1, PX = 3, lw = 0, lh = 0;
  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1); W = rootEl.clientWidth || 800; Hh = rootEl.clientHeight || 600;
    cv.width = Math.round(W * DPR); cv.height = Math.round(Hh * DPR);
    PX = Math.max(2, Math.min(4, Math.floor(W / 190), Math.floor(Hh / 220)));
    lw = Math.ceil(W / PX); lh = Math.ceil(Hh / PX); off.width = lw; off.height = lh;
    if ((state === 'over' || state === 'menu') && stack.length) frameHouse(true);
  }
  const view = { camY: 0, zoom: 1, ox: 0.5, oy: 0.68 }, viewT = { ...view };
  let shake = 0, shakeX = 0, shakeY = 0;
  const P = (x, y, z) => ({ x: lw * view.ox + (x - z) * U * view.zoom + shakeX, y: lh * view.oy + (x + z) * U / 2 * view.zoom - (y - view.camY) * U * view.zoom + shakeY });
  function blit(img, x, y, w, h, alpha) { if (alpha != null) g.globalAlpha = alpha; g.drawImage(img, Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); g.globalAlpha = 1; }
  function drawSpriteAt(sp, x, y, z, o = {}) {
    const p = P(x, y, z), zm = view.zoom, sy = 1 - (o.sq || 0) * 0.22;
    const img = o.flash > 0 ? flashOf(sp) : sp.cv;
    if (o.flash > 0) { blit(sp.cv, p.x - sp.ox * zm, p.y - sp.oy * zm * sy, sp.w * zm, sp.h * zm * sy, o.alpha); g.globalAlpha = o.flash * 0.75; }
    blit(img, p.x - sp.ox * zm, p.y - sp.oy * zm * sy, sp.w * zm, sp.h * zm * sy, o.flash > 0 ? o.flash * 0.75 : o.alpha);
  }
  function flashOf(sp) {
    if (sp.fl) return sp.fl;
    const c = document.createElement('canvas'); c.width = sp.w; c.height = sp.h; const x = c.getContext('2d');
    x.drawImage(sp.cv, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, sp.w, sp.h);
    return (sp.fl = c);
  }
  // 小像素圖（角色）畫在畫面座標，底部置中
  function chr(name, x, y, o = {}) {
    const img = ACT.sprite(name, o.pal, o.flip), zm = o.zm ?? view.zoom;
    blit(img, x - img.width * zm / 2, y - img.height * zm, img.width * zm, img.height * zm, o.alpha);
  }
  function px(x, y, c, s = 1) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), s, s); }
  function lineS(a, b, c) { const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y))); for (let i = 0; i <= n; i++) px(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n, c); }

  // ================= 主題、場景 =================
  let T = THEMES.list[0], themeChoice = 'apt', sceneCache = {};
  function scene() {
    if (sceneCache[T.key]) return sceneCache[T.key];
    const sc = { ground: SCENE.groundSprite(U, T.mood, 22, true), tree: SCENE.treeSprite(T.mood === 'day' ? 'oak' : 'palm'), clouds: [0, 1, 2, 3].map((i) => SCENE.cloudSprite(i + 1)), city: T.mood === 'night' ? [SCENE.citySprite(520, 110, 4), SCENE.citySprite(520, 80, 9)] : null };
    return (sceneCache[T.key] = sc);
  }
  const TREES = [[-12, -3], [5, -14], [-15, 6], [13, 4], [-6, 13], [9, 12]];

  // ================= 遊戲狀態 =================
  let L = LEVELS[1], lvIdx = 1;
  let stack = [], cur = null, falling = [], ripples = [], sparks = [], actors = [], state = 'menu', roof = null;
  let combo = 0, bestCombo = 0, perfects = 0, t = 0, lastInput = 0, hitStop = 0, skyH = 0, pal0 = 0;
  let timers = {}, tour = null;

  function render(f) {
    f.sp = PIX.sprite(U, [-f.w / 2 - 1.8, f.w / 2 + 1.8, -4.5, f.h + 1.8, -f.d / 2 - 1.8, f.d / 2 + 1.8], (ctx) => { T.floor(ctx, f); if (T.after) T.after(ctx, f); }, OUTC);
    return f;
  }
  function mkFloor(o) { const f = render({ h: H, ...o }); f.decor = T.decor ? T.decor(f) : []; return f; }
  const baseFloor = () => mkFloor({ x: 0, z: 0, w: BASE, d: BASE, y: 0, h: BASE_H, base: true, pal: pal0, seed: 1 });
  function resetView() { Object.assign(view, { camY: 0, zoom: 1, ox: 0.5, oy: 0.68 }); Object.assign(viewT, view); }
  function pickTheme() {
    const key = themeChoice === 'rand' ? THEMES.list[(Math.random() * THEMES.list.length) | 0].key : themeChoice;
    T = THEMES.list.find((x) => x.key === key);
    rootEl.dataset.mood = T.mood;
  }
  function newGame() {
    pickTheme();
    pal0 = Math.floor(Math.random() * 7);
    stack = [baseFloor()];
    falling = []; ripples = []; sparks = []; actors = []; roof = null;
    combo = 0; bestCombo = 0; perfects = 0;
    resetView(); tour = null; skyH = 0; timers = { pop: 2, fly: 5, rare: 14, car: 1, walk: 0 };
    spawnWalkers();
    spawn();
    state = 'play';
    setScore(0);
    $q('.sg-hint').classList.remove('hide');
    if (themeChoice === 'rand') toast('ms', `🎲 這次蓋：${T.name}！`, 1400);
  }
  const top = () => stack[stack.length - 1];
  const height = () => stack.length - 1;
  function spawn() {
    const p = top(), n = height() + 1, axis = n % 2 ? 'x' : 'z';
    const speed = Math.min(L.max, L.speed + n * L.accel), range = 12;
    cur = render({ x: axis === 'x' ? -range : p.x, z: axis === 'z' ? -range : p.z, w: p.w, d: p.d, y: p.y + p.h, h: H, pal: pal0 + n, seed: (n * 37 + 11) % 97, lit: T.key === 'apt' && n >= 35, axis, dir: 1, speed, range });
    viewT.camY = cur.y - 1;
  }
  function setScore(v) { const el = $q('.sg-score'); el.textContent = v; el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); later(() => el.classList.remove('pop'), 120); }
  function toast(id, text, ms) { const el = $q('.sg-' + id); el.textContent = text; el.classList.add('on'); clearTimeout(el._t); el._t = later(() => el.classList.remove('on'), ms); }

  function place() {
    if (state !== 'play' || !cur) return;
    const now = performance.now();
    if (now - lastInput < 120) return;
    lastInput = now;
    $q('.sg-hint').classList.add('hide');
    const p = top(), ax = cur.axis, sizeK = ax === 'x' ? 'w' : 'd';
    const delta = cur[ax] - p[ax], size = p[sizeK];
    let perfect = false;
    if (Math.abs(delta) <= L.perfect) {
      perfect = true; combo++; perfects++; bestCombo = Math.max(bestCombo, combo);
      cur[ax] = p[ax];
      let grew = false;
      if (combo >= 3) {
        const other = ax === 'x' ? 'd' : 'w';
        if (cur[sizeK] < BASE) { cur[sizeK] = Math.min(BASE, cur[sizeK] + GROW); grew = true; }
        else if (cur[other] < BASE) { cur[other] = Math.min(BASE, cur[other] + GROW); grew = true; }
      }
      if (grew) render(cur);
      S.perfect(combo); if (grew) S.grow();
      ripples.push({ b: { ...cur }, t: 0 });
      burst(cur, 10 + combo * 2, true);
      hitStop = 0.05; shake = Math.min(0.25, 0.1 + combo * 0.02);
      toast('combo', combo >= 3 ? `完美 ×${combo}！樓層變大了！` : combo === 2 ? '完美 ×2！' : '完美！', 900);
      cur.flash = 1;
    } else {
      const overlap = size - Math.abs(delta);
      if (overlap <= 0) {
        falling.push({ ...cur, vy: 0, vx: (delta > 0 ? 1 : -1) * 3, life: 0 });
        cur = null; S.fall(); shake = 0.8; gameOver(); return;
      }
      combo = 0;
      const keepCenter = p[ax] + delta / 2, cutSize = Math.abs(delta), cutCenter = keepCenter + Math.sign(delta) * (overlap / 2 + cutSize / 2);
      const piece = { ...cur, vy: 0, vx: Math.sign(delta) * 2.5, life: 0 };
      piece[sizeK] = cutSize; piece[ax] = cutCenter; render(piece);
      falling.push(piece);
      cur[sizeK] = overlap; cur[ax] = keepCenter; render(cur);
      const frac = cutSize / size;
      S.drop(); S.cut(frac);
      shake = 0.15 + frac * 0.5; hitStop = frac > 0.3 ? 0.06 : 0;
      burst(piece, 6, false);
    }
    cur.squash = 1;
    cur.decor = T.decor ? T.decor(cur) : [];
    stack.push(cur);
    const h = height(); setScore(h);
    if (MILESTONES[h]) { toast('ms', MILESTONES[h], 1600); S.mile(); burst(cur, 30, true); }
    onPlace(cur, perfect);
    spawn();
  }
  function burst(b, n, gold) {
    const c = P(b.x, b.y + b.h, b.z);
    for (let i = 0; i < n; i++) sparks.push({ x: c.x, y: c.y, vx: (Math.random() - 0.5) * 3, vy: -Math.random() * 2.5 - 0.6, life: 0, max: 0.6 + Math.random() * 0.5, c: gold ? ['#ffd23f', '#ffffff', '#ffe98a'][i % 3] : ['#ffffff', '#c8ccd0'][i % 2], s: Math.random() < 0.3 ? 2 : 1 });
  }

  // ================= 隨機元素（角色、飛來飛去的東西） =================
  const visibleFloors = () => stack.filter((f) => { const p = P(f.x, f.y + f.h / 2, f.z); return p.y > 10 && p.y < lh - 10; });
  // 窗戶探頭：住戶／公主／王子／騎士
  function popAt(f, who) {
    if (!f) return;
    const face = Math.random() < 0.6 ? 'L' : 'R', len = face === 'L' ? f.w : f.d;
    let ws = PIX.wins(f, face, len).filter((w) => !w.door);
    if (T.key === 'shop') ws = [{ c: 0.8 + Math.random() * (len - 1.6), v0: 0.35 }];
    if (!ws.length) return;
    const w = ws[(Math.random() * ws.length) | 0];
    const pos = face === 'L' ? [f.x - f.w / 2 + w.c, f.y + w.v0 + 0.05, f.z + f.d / 2] : [f.x + f.w / 2, f.y + w.v0 + 0.05, f.z + f.d / 2 - w.c];
    const shirts = ['#ff6f91', '#3c8cff', '#ffd23f', '#7dd36a', '#ff8a3c', '#9f7bff'], hairs = ['#6b3f24', '#2b2b2b', '#e0b050', '#9a9a9a', '#c0502a'];
    const pal = T.key === 'shop' ? { t: ['#3cf2ff', '#ff4fd8', '#7dff6a'][(Math.random() * 3) | 0], h: ['#ff4fd8', '#3cf2ff', '#2b2b2b'][(Math.random() * 3) | 0] } : { t: shirts[(Math.random() * 6) | 0], h: hairs[(Math.random() * 5) | 0] };
    const kind = who || (T.key === 'castle' ? ['princess', 'prince', 'knight'][(Math.random() * 3) | 0] : 'res');
    S.pop();
    actors.push({ layer: 'front', life: 0, max: 2.6, pos, kind, pal, flip: face === 'R',
      draw(a) {
        const p = P(...a.pos), k = Math.min(1, a.life / 0.2, (a.max - a.life) / 0.25);
        const fr = a.kind === 'knight' ? 'knight0' : a.kind + (((a.life * 4) | 0) % 2 && a.life > 0.3 ? '1' : '0');
        const img = ACT.sprite(fr, a.pal, a.flip), zm = view.zoom;
        const hgt = img.height * zm * k;
        g.drawImage(img, 0, 0, img.width, Math.max(1, Math.round(img.height * k)), Math.round(p.x - img.width * zm / 2), Math.round(p.y - hgt), Math.round(img.width * zm), Math.max(1, Math.round(hgt)));
        if (a.life > 0.3 && a.life < 1.6 && ((a.life * 3) | 0) % 2 === 0 && a.kind !== 'knight') chr('heart', p.x + 6, p.y - img.height * zm - 2 - (a.life % 0.66) * 6, { zm });
      } });
  }
  // 從樓上跳出來：王子撐傘飄下去、公主抓氣球飛上去
  function jumpOut(f) {
    const p = P(f.x - f.w / 4, f.y + 1, f.z + f.d / 2), prince = Math.random() < 0.5, dir = Math.random() < 0.5 ? -1 : 1;
    S.pop();
    actors.push({ layer: 'front', life: 0, max: 5, x: p.x, y: p.y, prince, dir,
      update(a, dt) { a.x += a.dir * 14 * dt; a.y += (a.prince ? 16 : -14) * dt; a.x += Math.sin(a.life * 3) * 0.3; },
      draw(a) {
        const zm = Math.max(0.5, view.zoom);
        if (a.prince) { chr('umbrella', a.x, a.y - 12 * zm, { zm }); chr('prince0', a.x, a.y, { zm, flip: a.dir < 0 }); }
        else { g.fillStyle = '#ff6fb0'; g.fillRect(Math.round(a.x) - 3, Math.round(a.y - 26 * zm), 6, 7); px(a.x - 1, a.y - 25 * zm, '#ffffff'); lineS({ x: a.x, y: a.y - 19 * zm }, { x: a.x, y: a.y - 12 * zm }, '#2a1d2e'); chr('princess1', a.x, a.y, { zm, flip: a.dir < 0 }); }
      } });
  }
  // 霓虹飛龍（程式畫的長長的龍），gold＝稀有黃金龍
  function dragon(gold) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    S.roar();
    actors.push({ layer: 'front', life: 0, max: 30, dir, x: dir > 0 ? -40 : lw + 40, by: lh * (0.18 + Math.random() * 0.35), trail: [], gold, fire: 0,
      update(a, dt) {
        a.x += a.dir * (lw / 5.5) * dt; const y = a.by + Math.sin(a.x * 0.035) * 14;
        a.trail.unshift({ x: a.x, y }); if (a.trail.length > 60) a.trail.pop();
        if ((a.dir > 0 && a.x > lw + 80) || (a.dir < 0 && a.x < -80)) a.max = 0;
        a.fire -= dt; if (a.fire < -1.5 && Math.random() < dt) a.fire = 0.5;
        if (a.fire > 0) for (let i = 0; i < 3; i++) sparks.push({ x: a.x + a.dir * 7, y: y + 1, vx: a.dir * (1.5 + Math.random() * 1.5), vy: (Math.random() - 0.5) * 0.8, life: 0, max: 0.35 + Math.random() * 0.2, c: ['#ffd23f', '#ff8a3c', '#ffffff'][(Math.random() * 3) | 0], s: 2 });
        if (a.gold && Math.random() < 0.5) sparks.push({ x: a.trail[a.trail.length - 1]?.x || a.x, y: a.trail[a.trail.length - 1]?.y || y, vx: 0, vy: 0.3, life: 0, max: 0.6, c: '#fff6c8', s: 1 });
      },
      draw(a) {
        const body = a.gold ? '#ffd23f' : '#ff4fd8', dark = a.gold ? '#c98a10' : '#9c1f80', spine = a.gold ? '#ffffff' : '#3cf2ff', out = '#2a1d2e';
        const segs = []; for (let i = 0; i < 12; i++) { const p = a.trail[Math.min(a.trail.length - 1, i * 4)]; if (p) segs.push({ ...p, r: Math.max(1.5, 5 - i * 0.32) }); }
        const disc = (x, y, r, c) => { g.fillStyle = c; for (let j = -Math.ceil(r); j <= Math.ceil(r); j++) { const w = Math.floor(Math.sqrt(Math.max(0, r * r - j * j))); g.fillRect(Math.round(x - w), Math.round(y + j), w * 2 + 1, 1); } };
        // 翅膀
        const wseg = segs[2]; if (wseg) { const flap = Math.sin(a.life * 10); const tip = { x: wseg.x - a.dir * 6, y: wseg.y - 14 * flap }; for (let k = 0; k < 8; k++) lineS({ x: wseg.x - a.dir * k * 0.6, y: wseg.y }, { x: tip.x + a.dir * k * 0.5, y: tip.y + k * 0.8 * Math.sign(flap || 1) }, k < 1 || k > 6 ? out : dark); }
        for (let i = segs.length - 1; i >= 0; i--) disc(segs[i].x, segs[i].y, segs[i].r + 1, out);
        for (let i = segs.length - 1; i >= 0; i--) { disc(segs[i].x, segs[i].y, segs[i].r, i % 2 ? body : dark); px(segs[i].x, segs[i].y - segs[i].r, spine); }
        const h = segs[0]; if (!h) return;
        disc(h.x + a.dir * 2, h.y, 5, out); disc(h.x + a.dir * 2, h.y, 4, body);
        px(h.x + a.dir * 3, h.y - 2, '#ffffff', 2); px(h.x + a.dir * 4, h.y - 2, out);
        lineS({ x: h.x - a.dir * 1, y: h.y - 4 }, { x: h.x - a.dir * 5, y: h.y - 9 }, spine);
        lineS({ x: h.x + a.dir * 1, y: h.y - 4 }, { x: h.x - a.dir * 2, y: h.y - 10 }, spine);
        g.fillStyle = dark; g.fillRect(Math.round(h.x + a.dir * 4 - (a.dir < 0 ? 4 : 0)), Math.round(h.y + 1), 4, 2);
      } });
  }
  function flock(kind, n) {
    const dir = Math.random() < 0.5 ? 1 : -1, y0 = lh * (0.12 + Math.random() * 0.3), sp = 30 + Math.random() * 20;
    for (let i = 0; i < n; i++) actors.push({ layer: 'front', life: -i * 0.12, max: 20, x: (dir > 0 ? -10 : lw + 10) - dir * Math.abs(i - n / 2) * 6, y: y0 + Math.abs(i - (n - 1) / 2) * 4 + (kind === 'bat' ? Math.random() * 10 : 0), dir, kind,
      update(a, dt) { a.x += a.dir * sp * dt; a.y += Math.sin(a.life * 6 + a.x * 0.1) * 0.25; if (a.x < -30 || a.x > lw + 30) a.max = 0; },
      draw(a) { chr(a.kind + (((a.life * 8) | 0) % 2), a.x, a.y, { zm: 1, flip: a.dir < 0 }); } });
  }
  function car() {
    const dir = Math.random() < 0.5 ? 1 : -1, y = lh * (0.1 + Math.random() * 0.55), sp = 45 + Math.random() * 45;
    const cols = [{ m: '#ff4fd8', c: '#3cf2ff' }, { m: '#3cf2ff', c: '#ff4fd8' }, { m: '#ffd23f', c: '#3cf2ff' }, { m: '#7dff6a', c: '#ff4fd8' }][(Math.random() * 4) | 0];
    actors.push({ layer: 'back', life: 0, max: 20, x: dir > 0 ? -20 : lw + 20, y, dir, cols,
      update(a, dt) { a.x += a.dir * sp * dt; if (a.x < -40 || a.x > lw + 40) a.max = 0; },
      draw(a) { for (let k = 1; k < 14; k++) { g.globalAlpha = 0.5 * (1 - k / 14); px(a.x - a.dir * (7 + k * 2), a.y - 1, a.cols.c, 2); } g.globalAlpha = 1; chr('car', a.x, a.y + 2, { zm: 1, flip: a.dir < 0, pal: a.cols }); } });
  }
  function drone(target) {
    const dir = Math.random() < 0.5 ? 1 : -1;
    S.buzz();
    actors.push({ layer: 'front', life: 0, max: 12, x: dir > 0 ? -12 : lw + 12, y: lh * 0.25, dir, target, phase: target ? 0 : 2, box: !!target, by: 0, bvy: 0, hold: 0,
      update(a, dt) {
        if (a.phase === 0) { const tp = P(...a.target); const tx = tp.x, ty = tp.y - 22; a.x += (tx - a.x) * Math.min(1, dt * 2.5); a.y += (ty - a.y) * Math.min(1, dt * 2.5); if (Math.hypot(tx - a.x, ty - a.y) < 2) { a.phase = 1; a.by = a.y + 6; } }
        else if (a.phase === 1) { const tp = P(...a.target); a.bvy += 60 * dt; a.by += a.bvy * dt; if (a.by >= tp.y - 2) { a.by = tp.y - 2; if (a.box) { S.ding(); burst({ x: a.target[0], y: a.target[1] - 2, z: a.target[2], h: 2 }, 8, true); } a.box = false; a.hold += dt; if (a.hold > 0.4) a.phase = 2; } }
        else { a.x += a.dir * 50 * dt; a.y -= 10 * dt; if (a.x < -30 || a.x > lw + 30) a.max = 0; }
        a.y += Math.sin(a.life * 8) * 0.15;
      },
      draw(a) {
        chr('drone' + (((a.life * 12) | 0) % 2), a.x, a.y, { zm: 1 });
        if (a.phase === 0 && a.box) chr('box', a.x, a.y + 4, { zm: 1 });
        if (a.phase === 1) { if (a.box || a.hold < 0.4) chr('box', a.x, a.by + 3, { zm: 1 }); }
      } });
  }
  function koi() {
    [0, Math.PI].forEach((ph, i) => actors.push({ layer: 'both', life: 0, max: 1e9, ph, col: i ? '#ff6fb0' : '#3cf2ff', koi: true,
      pos(a) { const tp = top(), ang = a.life * 0.7 + a.ph; return { ang, w: [tp.x + Math.cos(ang) * 7.5, tp.y + 0.5 + Math.sin(a.life * 1.3 + a.ph) * 0.8, tp.z + Math.sin(ang) * 7.5] }; },
      front(a) { const { ang } = a.pos(a); return Math.cos(ang) + Math.sin(ang) > 0; },
      draw(a) {
        const { ang, w } = a.pos(a), p = P(...w), dir = -Math.sin(ang) + Math.cos(ang) > 0 ? 1 : -1, tail = Math.sin(a.life * 10) > 0 ? 1 : 0;
        g.globalAlpha = 0.8; g.fillStyle = a.col;
        g.fillRect(Math.round(p.x - 3), Math.round(p.y - 1), 7, 3); g.fillRect(Math.round(p.x - 2), Math.round(p.y - 2), 5, 1);
        g.fillRect(Math.round(p.x - dir * 5), Math.round(p.y - 1 - tail), 2, 2); g.fillRect(Math.round(p.x - dir * 6), Math.round(p.y - tail), 1, 2);
        g.fillStyle = '#ffffff'; g.fillRect(Math.round(p.x + dir * 2), Math.round(p.y - 1), 1, 1);
        if (((a.life * 6) | 0) % 3 === 0) { g.globalAlpha = 0.5; g.fillStyle = a.col; g.fillRect(Math.round(p.x - dir * 8), Math.round(p.y + 1), 1, 1); }
        g.globalAlpha = 1;
      } }));
  }
  function balloon() {
    const dir = Math.random() < 0.5 ? 1 : -1;
    actors.push({ layer: 'back', life: 0, max: 40, x: dir > 0 ? -10 : lw + 10, y: lh * 0.3, dir,
      update(a, dt) { a.x += a.dir * 14 * dt; a.y += Math.sin(a.life) * 0.1; if (a.x < -20 || a.x > lw + 20) a.max = 0; if (Math.random() < 0.3) sparks.push({ x: a.x + (Math.random() - 0.5) * 14, y: a.y - 8 + (Math.random() - 0.5) * 14, vx: 0, vy: 0.1, life: 0, max: 0.5, c: '#fff6c8', s: 1 }); },
      draw(a) { chr('balloon', a.x, a.y, { zm: 1 }); } });
  }
  function ufo() {
    const dir = Math.random() < 0.5 ? 1 : -1;
    actors.push({ layer: 'front', life: 0, max: 40, x: dir > 0 ? -12 : lw + 12, y: lh * 0.22, dir,
      update(a, dt) { a.x += a.dir * 30 * dt; a.y += Math.sin(a.life * 3) * 0.3; if (a.x < -20 || a.x > lw + 20) a.max = 0; },
      draw(a) {
        if (((a.life * 2) | 0) % 2) { g.globalAlpha = 0.25; g.fillStyle = '#7dff6a'; for (let j = 0; j < 30; j++) g.fillRect(Math.round(a.x - 3 - j / 4), Math.round(a.y + 1 + j), Math.round(6 + j / 2), 1); g.globalAlpha = 1; }
        chr('ufo' + (((a.life * 6) | 0) % 2), a.x, a.y, { zm: 1 });
      } });
  }
  function spawnWalkers() {
    if (T.key === 'castle') return;
    for (let i = 0; i < 3; i++) actors.push({ layer: 'front', life: Math.random() * 5, max: 1e9, wx: -14 + i * 9, dir: i % 2 ? 1 : -1, sp: 1.2 + Math.random() * 0.8, pal: { t: ['#ff6f91', '#3c8cff', '#ffd23f', '#3cf2ff', '#ff4fd8'][(Math.random() * 5) | 0], h: ['#6b3f24', '#2b2b2b', '#e0b050'][i % 3] },
      update(a, dt) { a.wx += a.dir * a.sp * dt; if (a.wx > 16) a.dir = -1; if (a.wx < -16) a.dir = 1; },
      draw(a) { const p = P(a.wx, 0, BASE / 2 + 3); if (p.y > lh + 10) return; chr('walker' + (((a.life * 5) | 0) % 2), p.x, p.y, { pal: a.pal, flip: a.dir < 0 }); } });
  }
  function firework(x, y) {
    const cols = T.mood === 'night' ? ['#3cf2ff', '#ff4fd8', '#ffd23f', '#7dff6a'] : ['#ff6f91', '#ffd23f', '#3c8cff', '#ffffff'];
    const c = cols[(Math.random() * cols.length) | 0];
    for (let i = 0; i < 26; i++) { const an = i / 26 * Math.PI * 2; sparks.push({ x, y, vx: Math.cos(an) * 1.6, vy: Math.sin(an) * 1.6, life: 0, max: 0.9, c, s: 1, drag: 0.94 }); }
    S.boom();
  }
  function onPlace(f, perfect) {
    const big = perfect && combo >= 3;
    if (T.key === 'apt') { if (Math.random() < (perfect ? 0.7 : 0.3)) later(() => popAt(f), 250); if (big) flock('bird', 5); }
    if (T.key === 'castle') { if (Math.random() < (perfect ? 0.5 : 0.2)) later(() => jumpOut(f), 300); else if (Math.random() < 0.4) later(() => popAt(f), 250); if (big) dragon(false); }
    if (T.key === 'shop') { if (perfect || Math.random() < 0.3) drone([f.x, f.y + f.h, f.z]); if (big) later(() => popAt(f), 300); }
  }
  function ambient(dt) {
    for (const k in timers) timers[k] -= dt;
    if (timers.pop <= 0) { timers.pop = 2.2 + Math.random() * 2.5; const vf = visibleFloors().filter((f) => !f.base || T.key !== 'shop'); if (vf.length) popAt(vf[(Math.random() * vf.length) | 0]); }
    if (timers.fly <= 0) {
      timers.fly = 7 + Math.random() * 6;
      if (T.key === 'apt') flock('bird', 3 + ((Math.random() * 4) | 0));
      if (T.key === 'castle') (Math.random() < 0.5 ? dragon(false) : flock('bat', 6 + ((Math.random() * 5) | 0)));
      if (T.key === 'shop') drone(null);
    }
    if (T.key === 'shop' && timers.car <= 0) { timers.car = 1.2 + Math.random() * 2; car(); }
    if (timers.rare <= 0) {
      timers.rare = 14 + Math.random() * 10;
      if (Math.random() < 0.18) { S.rare(); toast('ms', RARE[T.key], 1800); if (T.key === 'apt') balloon(); if (T.key === 'castle') dragon(true); if (T.key === 'shop') ufo(); }
    }
    if (T.key === 'shop' && !actors.some((a) => a.koi)) koi();
  }

  // ================= 結束：封頂、拉遠看整棟 =================
  function frameHouse(instant) {
    const tp = top(), topY = tp.y + tp.h + 5, span = topY + 4;
    const land = W >= Hh, regionH = land ? lh * 0.82 : lh * 0.52;
    const need = (span + BASE * 0.7) * U;
    // 只用 1 倍或 0.5 倍（像素才不會糊掉）；太高放不下就慢慢上下巡覽整棟
    viewT.zoom = need <= regionH ? 1 : 0.5;
    viewT.camY = (topY - 2) / 2; tour = null;
    if (need * 0.5 > regionH) { const half = regionH / 2 / (U * 0.5) - 3; tour = { lo: half - 2, hi: topY - half + 2 }; viewT.camY = tour.hi; }
    viewT.ox = land ? 0.33 : 0.5; viewT.oy = land ? 0.55 : 0.32;
    if (instant) Object.assign(view, viewT);
  }
  function gameOver() {
    state = 'over';
    const h = height();
    $q('.sg-hint').classList.add('hide');
    later(() => { frameHouse(); roof = { b: top(), drop: 14, v: 0, landed: false, sp: null }; }, 650);
    later(() => { if (opts.onEnd) opts.onEnd({ h, perfects, bestCombo, theme: T.key, themeName: T.name }); }, 2600);
  }
  function finale() {
    S.roof(); shake = 0.5;
    toast('ms', T.key === 'castle' ? '🏰 城堡完工！' : T.key === 'shop' ? '🏪 商店街開幕！' : '🏠 封頂完成！', 1500);
    for (let i = 0; i < 5; i++) later(() => firework(lw * (0.15 + Math.random() * 0.7), lh * (0.1 + Math.random() * 0.3)), 200 + i * 260);
    if (T.key === 'castle') later(() => dragon(Math.random() < 0.25), 400);
    if (T.key === 'shop') for (let i = 0; i < 3; i++) later(() => drone(null), i * 300);
    if (T.key === 'apt') later(() => flock('bird', 6), 300);
    stack.slice(-4).forEach((f, i) => later(() => popAt(f), 300 + i * 200));
  }

  // ================= 主迴圈 =================
  let last = performance.now();
  function frame(now) {
    let dt = Math.min(0.05, (now - last) / 1000); last = now;
    t += dt;
    if (hitStop > 0) { hitStop -= dt; dt *= 0.15; }
    if (state === 'play' && cur) {
      cur[cur.axis] += cur.dir * cur.speed * dt;
      const base = cur.axis === 'x' ? top().x : top().z;
      if (cur[cur.axis] > base + cur.range) { cur[cur.axis] = base + cur.range; cur.dir = -1; }
      if (cur[cur.axis] < base - cur.range) { cur[cur.axis] = base - cur.range; cur.dir = 1; }
    }
    if (state === 'play' || state === 'over') ambient(dt);
    if (state === 'over' && tour && roof && roof.landed) viewT.camY = tour.lo + (tour.hi - tour.lo) * (0.5 + 0.5 * Math.cos((t - roof.at) * 0.45));
    const k = Math.min(1, dt * (state === 'over' ? 2.5 : 5));
    for (const key of ['camY', 'zoom', 'ox', 'oy']) view[key] += (viewT[key] - view[key]) * k;
    if (state !== 'over') skyH = Math.max(0, view.camY / H - 2);
    if (roof && !roof.landed) {
      roof.v += 60 * dt; roof.drop -= roof.v * dt;
      if (roof.drop <= 0) { roof.drop = 0; roof.landed = true; roof.at = t; burst({ ...roof.b, y: roof.b.y }, 40, true); finale(); }
    }
    falling.forEach((f) => { f.vy -= 30 * dt; f.y += f.vy * dt; f[f.axis] += f.vx * dt; f.life += dt; });
    falling = falling.filter((f) => f.life < 2.5);
    stack.forEach((b) => { if (b.squash) b.squash = Math.max(0, b.squash - dt * 6); if (b.flash) b.flash = Math.max(0, b.flash - dt * 2.5); });
    ripples.forEach((r) => { r.t += dt; }); ripples = ripples.filter((r) => r.t < 0.6);
    actors.forEach((a) => { a.life += dt; if (a.update && a.life > 0) a.update(a, dt); }); actors = actors.filter((a) => a.life < a.max);
    sparks.forEach((s) => { s.vy += (s.drag ? 1.2 : 4) * dt; s.x += s.vx; s.y += s.vy; if (s.drag) { s.vx *= s.drag; s.vy *= s.drag; } s.life += dt; s.vx *= 0.97; }); sparks = sparks.filter((s) => s.life < s.max);
    shake = Math.max(0, shake - dt * 2.5);
    draw();
    if (alive) rafId = requestAnimationFrame(frame);
  }
  function drawDecor(f) {
    const zm = view.zoom;
    for (const d of f.decor || []) {
      if (d.kind === 'laundry') {
        const w0 = d.face === 'L' ? [f.x - f.w / 2 + d.c, f.y + d.y, f.z + f.d / 2] : [f.x + f.w / 2, f.y + d.y, f.z + f.d / 2 - d.c];
        const w1 = d.face === 'L' ? [w0[0], w0[1], w0[2] + 1.5] : [w0[0] + 1.5, w0[1], w0[2]];
        const a = P(...w0), b = P(...w1); lineS(a, b, '#9aa0a8');
        d.clothes.forEach((c, i) => { const q = (i + 0.7) / 3.2, x = a.x + (b.x - a.x) * q, y = a.y + (b.y - a.y) * q; const flut = Math.sin(t * 4 + i * 2) > 0.3 ? 1 : 0; chr(c.kind, x + flut * zm, y + ACT.size(c.kind)[1] * zm + 1, { pal: { t: c.col } }); });
      } else if (d.kind === 'cat') {
        const p = P(f.x + f.w / 2 + 0.3, f.y + d.y, f.z + f.d / 2 - d.c);
        chr(((t * 1.5) | 0) % 2 ? 'cat1' : 'cat0', p.x, p.y, { pal: { a: d.col } });
      } else if (d.kind === 'torch') {
        const p = P(f.x - f.w / 2 + d.c, f.y + d.y, f.z + f.d / 2 + 0.05);
        g.globalAlpha = 0.25 + 0.1 * Math.sin(t * 12); g.fillStyle = '#3cf2ff'; g.fillRect(Math.round(p.x - 3 * zm), Math.round(p.y - 8 * zm), Math.round(6 * zm), Math.round(7 * zm)); g.globalAlpha = 1;
        chr(((t * 8 + d.c) | 0) % 2 ? 'flame1' : 'flame0', p.x, p.y);
      } else if (d.kind === 'knight' || d.kind === 'robocat') {
        const off = Math.sin(t * 0.7 + f.seed) * 1.2, dir = Math.cos(t * 0.7 + f.seed) > 0 ? 1 : -1;
        const p = P(f.x + d.x + off, f.y + d.y, f.z + d.z);
        chr(d.kind === 'knight' ? 'knight0' : 'robocat' + (((t * 4) | 0) % 2), p.x, p.y + (d.kind === 'knight' && ((t * 4) | 0) % 2 ? -1 : 0), { flip: dir < 0 });
      } else if (d.kind === 'steam') {
        for (let i = 0; i < 3; i++) { const ph = (t * 0.6 + i / 3 + f.seed * 0.1) % 1, p = P(f.x + d.x, f.y + d.y + ph * 2, f.z + d.z); g.globalAlpha = 0.5 * (1 - ph); g.fillStyle = '#c8ccd8'; g.fillRect(Math.round(p.x - 1 + Math.sin(ph * 6) * 2), Math.round(p.y), Math.max(1, Math.round(3 * zm)), Math.max(1, Math.round(2 * zm))); }
        g.globalAlpha = 1;
      }
    }
  }
  function draw() {
    shakeX = shake > 0 ? Math.round((Math.random() - 0.5) * shake * 10) : 0;
    shakeY = shake > 0 ? Math.round((Math.random() - 0.5) * shake * 10) : 0;
    g.imageSmoothingEnabled = false;
    const sc = scene();
    const dark = SCENE.sky(g, lw, lh, T.mood, skyH, t);
    // 遠景
    if (sc.clouds && T.mood === 'day' && dark < 1) { g.globalAlpha = 1 - dark; sc.clouds.forEach((c, i) => { const x = ((i * 137 + t * (4 + i * 2)) % (lw + 80)) - 50, y = ((i * 53 + skyH * 6) % (lh * 0.9)) - 10; g.drawImage(c, Math.round(x), Math.round(y)); }); g.globalAlpha = 1; }
    if (sc.city) { const base = lh * view.oy + view.camY * U * view.zoom * 0.35; sc.city.forEach((c, i) => { const y = Math.round(base - (i ? 40 : 95) - 10); if (y < lh) for (let x = -((t * (i ? 3 : 1.5)) % c.width); x < lw; x += c.width) g.drawImage(c, Math.round(x), y); }); }
    if (T.mood === 'night' && skyH < 40) { const mx = Math.round(lw * 0.82), my = Math.round(lh * 0.14); g.fillStyle = '#fff6c8'; g.fillRect(mx - 6, my - 4, 12, 8); g.fillRect(mx - 4, my - 6, 8, 12); g.fillStyle = '#1a1040'; g.fillRect(mx - 1, my - 7, 8, 10); }
    if (T.mood === 'day' && dark < 0.6) { const mx = Math.round(lw * 0.84), my = Math.round(lh * 0.14); g.fillStyle = '#ffe14d'; g.fillRect(mx - 7, my - 4, 14, 8); g.fillRect(mx - 4, my - 7, 8, 14); g.fillRect(mx - 6, my - 6, 12, 12); }
    actors.forEach((a) => { if (a.layer === 'back' || (a.layer === 'both' && !a.front(a))) a.draw(a); });
    // 地面＋樹
    const gp = P(0, 0, 0);
    if (gp.y - sc.ground.oy * view.zoom < lh + 20) {
      drawSpriteAt(sc.ground, 0, 0, 0);
      TREES.forEach(([x, z]) => { if (x + z < 0) { const p = P(x, 0, z); chr2(sc.tree, p); } });
    }
    const from = state === 'play' ? Math.max(0, stack.length - 30) : 0;
    for (let i = from; i < stack.length; i++) { const f = stack[i]; drawSpriteAt(f.sp, f.x, f.y, f.z, { sq: f.squash, flash: f.flash }); drawDecor(f); }
    if (roof) {
      if (!roof.sp) { const b = roof.b; roof.sp = PIX.sprite(U, [-b.w / 2 - 1.8, b.w / 2 + 1.8, -0.5, b.h + 12, -b.d / 2 - 1.8, b.d / 2 + 1.8], (ctx) => T.roof(ctx, b), OUTC); }
      drawSpriteAt(roof.sp, roof.b.x, roof.b.y + roof.drop, roof.b.z);
    }
    if (gp.y < lh + 60) TREES.forEach(([x, z]) => { if (x + z >= 0) { const p = P(x, 0, z); chr2(sc.tree, p); } });
    ripples.forEach((r) => {
      const k = r.t / 0.6, b = r.b, grow = 1 + k * 0.5, yy = b.y + b.h;
      const pts = [P(b.x - b.w / 2 * grow, yy, b.z - b.d / 2 * grow), P(b.x + b.w / 2 * grow, yy, b.z - b.d / 2 * grow), P(b.x + b.w / 2 * grow, yy, b.z + b.d / 2 * grow), P(b.x - b.w / 2 * grow, yy, b.z + b.d / 2 * grow)];
      g.globalAlpha = 1 - k; for (let i = 0; i < 4; i++) lineS(pts[i], pts[(i + 1) % 4], '#ffffff'); g.globalAlpha = 1;
    });
    if (cur && state === 'play') drawSpriteAt(cur.sp, cur.x, cur.y, cur.z);
    falling.forEach((f) => drawSpriteAt(f.sp, f.x, f.y, f.z, { alpha: Math.max(0, 1 - f.life / 2.5) }));
    actors.forEach((a) => { if (a.life >= 0 && (a.layer === 'front' || (a.layer === 'both' && a.front(a)))) a.draw(a); });
    sparks.forEach((s) => { g.globalAlpha = Math.max(0, 1 - s.life / s.max); g.fillStyle = s.c; g.fillRect(Math.round(s.x), Math.round(s.y), s.s, s.s); });
    g.globalAlpha = 1;
    g0.setTransform(1, 0, 0, 1, 0, 0); g0.imageSmoothingEnabled = false;
    g0.drawImage(off, 0, 0, lw, lh, 0, 0, lw * PX * DPR, lh * PX * DPR);
  }
  function chr2(img, p) { const zm = view.zoom; blit(img, p.x - 15 * zm, p.y - 38 * zm, img.width * zm, img.height * zm); }

  function demo() {
    pickTheme(); pal0 = 2; actors = []; sparks = []; falling = []; cur = null;
    stack = [baseFloor()];
    for (let i = 1; i <= 5; i++) stack.push(mkFloor({ x: i > 2 ? -0.6 : 0, z: i > 4 ? 0.5 : 0, w: i > 2 ? 8.8 : BASE, d: i > 4 ? 9 : BASE, y: BASE_H + (i - 1) * H, pal: pal0 + i, seed: (i * 37 + 11) % 97 }));
    roof = { b: top(), drop: 0, landed: true, sp: null };
    resetView(); frameHouse(true); skyH = 0; state = 'menu';
    if (T.key === 'shop') koi();
  }
  function create(el, o) {
    destroy();
    rootEl = el; opts = o || {}; alive = true; tmo = [];
    el.innerHTML = '<canvas class="sg-cv"></canvas><div class="sg-hud"><div class="sg-score">0</div><div class="sg-unit">樓</div></div><div class="sg-combo"></div><div class="sg-ms"></div><div class="sg-hint hide">👆 點畫面（或按空白鍵）放下這層樓</div>';
    cv = $q('.sg-cv'); g0 = cv.getContext('2d');
    cv.addEventListener('pointerdown', (e) => { e.preventDefault(); if (window.Sound) Sound.unlock(); place(); });
    ro = new ResizeObserver(() => resize()); ro.observe(el);
    state = 'menu'; themeChoice = opts.theme || 'apt';
    resize(); demo();
    last = performance.now(); rafId = requestAnimationFrame(frame);
    return api;
  }
  function start(themeKey, lv) { themeChoice = themeKey; lvIdx = lv; L = LEVELS[lv]; $q('.sg-hud').classList.add('on'); newGame(); }
  function destroy() { alive = false; cancelAnimationFrame(rafId); tmo.forEach(clearTimeout); tmo = []; if (ro) ro.disconnect(); ro = null; actors = []; sparks = []; }
  const api = { create, start, place, destroy, demo: (k) => { themeChoice = k; demo(); }, isPlaying: () => state === 'play', themes: THEMES.list.map((x) => ({ key: x.key, name: x.name })) };
  window.__stack = { state: () => ({ state, h: height(), combo, theme: T.key, actors: actors.length }), place: () => place(), alignNow: (d = 0) => { if (cur) cur[cur.axis] = top()[cur.axis] + d; }, spawn: (k) => ({ dragon: () => dragon(false), gold: () => dragon(true), ufo, balloon, bats: () => flock('bat', 8), birds: () => flock('bird', 5), drone: () => drone([top().x, top().y + top().h, top().z]), jump: () => jumpOut(top()), pop: () => popAt(top()) }[k]()) };
  return api;
})();

