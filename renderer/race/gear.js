/* 車旗：車庫和比賽共用 */
window.KartGear = (() => {
  'use strict';
  const T = window.THREE, { Batch, Cy, Ic, canvas } = KartView.kit, INK = KartView.INK, flat = (c, o) => new T.MeshBasicMaterial({ color: c, ...o });
  const flagTex = { smile: () => canvas(160, 110, (x) => { x.fillStyle = '#ffd02e'; x.fillRect(0, 0, 160, 110); x.fillStyle = INK; x.beginPath(); x.arc(58, 42, 8, 0, 7); x.arc(102, 42, 8, 0, 7); x.fill(); x.strokeStyle = INK; x.lineWidth = 8; x.beginPath(); x.arc(80, 54, 27, .3, 2.84); x.stroke(); }), stripe: () => canvas(160, 110, (x) => { for (let i = 0; i < 5; i++) { x.fillStyle = i % 2 ? '#fff' : '#3d9bff'; x.fillRect(i * 32, 0, 32, 110); } }), cane: () => canvas(160, 110, (x) => { x.fillStyle = '#fff'; x.fillRect(0, 0, 160, 110); for (const q of [50, 80, 110]) { x.fillStyle = '#8fbf45'; x.fillRect(q - 9, 24, 18, 80); x.fillStyle = '#5d8a2c'; for (let y = 38; y < 100; y += 20) x.fillRect(q - 9, y, 18, 4); x.fillStyle = '#37a24f'; x.beginPath(); x.moveTo(q, 34); x.lineTo(q - 20, 6); x.lineTo(q, 16); x.lineTo(q + 20, 6); x.fill(); } }) };
  const mkFlag = (k) => { const g = new T.Group(); g.add(new Batch().add(Cy(.045, .045, 1.9, 8), '#ffffff', 0, .95, 0).add(Ic(.09, 1), '#ffd02e', 0, 1.94, 0).mesh(.02)); const geo = new T.PlaneGeometry(1.1, .75, 12, 1); geo.translate(.58, 0, 0); const f = new T.Mesh(geo, new T.MeshBasicMaterial({ map: flagTex[k](), side: T.DoubleSide })), o = new T.Mesh(geo, flat(INK, { side: T.DoubleSide })); o.scale.set(1.04, 1.1, 1); o.position.z = -.012; f.position.y = 1.5; f.add(o); g.add(f); g.userData.f = f; return g; };
  // 旗子飄動
  const wave = (g, t) => { const p = g.userData.f.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 5 - t * 7) * .07 * p.getX(i)); p.needsUpdate = true; };
  return { flag: mkFlag, wave };
})();
