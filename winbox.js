// 視窗大小和位置的規則（主程式用，試玩頁也用同一份）
// 迷你橫條、迷你卡片：大小跟著內容；靠螢幕右邊時固定右緣，靠左時固定左緣，不會跑出螢幕
(function (root) {
  'use strict';
  const GAP = 0;
  function create(st, workArea) {
    // st：會存進 window.json 的東西
    const s = Object.assign({ width: 340, height: 520, mini: false, miniStyle: 'bar', barCap: 0, cardUserW: 0 }, st);
    let anchor = s.anchor || null;           // { right, x, y }，只在使用者移動視窗後更新
    const wa = () => workArea(anchor);
    function setAnchor(b) { anchor = { right: false, x: b.x + b.width / 2, y: b.y }; const w = wa(), right = b.x + b.width / 2 > w.x + w.width / 2; anchor = { right, x: right ? b.x + b.width : b.x, y: b.y }; s.anchor = anchor; }
    function place(width, height) {
      const w = wa(); width = Math.min(Math.round(width), w.width); height = Math.min(Math.round(height), w.height);
      let x = anchor.right ? anchor.x - width : anchor.x, y = anchor.y;
      x = Math.max(w.x + GAP, Math.min(w.x + w.width - width - GAP, x)); y = Math.max(w.y, Math.min(w.y + w.height - height, y));
      return { x: Math.round(x), y: Math.round(y), width, height };
    }
    return {
      state: s, setAnchor, place,
      full: () => place(Math.max(220, s.width), Math.max(160, s.height)),
      mini: (size) => place(size.w, size.h),
      minSize: () => (!s.mini ? [220, 160] : s.miniStyle === 'card' ? [180, 80] : [180, 36]),
      // 畫面量大小時需要知道的上限
      limits: () => { const w = wa(); return { maxW: w.width, maxH: w.height, barCap: s.barCap || 0, cardUserW: s.cardUserW || 0 }; },
      // 使用者自己拉了邊框：橫條記最長多長，卡片記寬度，一般視窗記寬高
      resized: (b, content) => {
        if (!s.mini) { s.width = b.width; s.height = b.height; }
        else if (content && Math.abs(b.width - content.w) <= 1) { /* 只拉了高度：高度一律自動 */ }
        else if (s.miniStyle === 'card') s.cardUserW = b.width;
        else s.barCap = content && b.width >= content.w ? 0 : b.width;
        setAnchor(b);
      }
    };
  }
  const WinBox = { create };
  if (typeof module !== 'undefined' && module.exports) module.exports = WinBox; else root.WinBox = WinBox;
})(this);
