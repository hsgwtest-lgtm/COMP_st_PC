/* 実験室の床・壁・窓・小物 */
(function (G) {
'use strict';
const T = G.THREE, { Kit, MAT, lin, plate, FONT } = G.KIT, { C, mesh, touch, base } = G.ST;
const WZ = -3.5;                    // 奥の壁
function room(A, o) {
  o = o || {};
  const g = new T.Group(), k = new Kit(A);
  /* 床 */
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const c = cv.getContext('2d');
  c.fillStyle = '#1f6a53'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { c.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,20,10,.07)'; const r = Math.random() * 2.2; c.fillRect(Math.random() * 512, Math.random() * 512, r, r); }
  const ft = new T.CanvasTexture(cv); ft.wrapS = ft.wrapT = T.RepeatWrapping; ft.repeat.set(18, 18); ft.encoding = T.sRGBEncoding; ft.anisotropy = 4;
  const fm = new T.MeshStandardMaterial({ map: ft, roughness: 0.62, metalness: 0, envMap: MAT.matte.envMap, envMapIntensity: 0.3 });
  const floor = new T.Mesh(new T.PlaneGeometry(40, 40), fm); floor.rotation.x = -Math.PI / 2; floor.position.z = 8; floor.receiveShadow = true; g.add(floor);
  /* 区画線 */
  const line = (w, d, x, z, hex, ry) => k.box(w, 0.004, d, x, 0.003, z, hex, { c: 0, bin: 'matte', ry: ry || 0 });
  if (o.zone !== false) {            // PLC実験室の区画線と、ロボットの可動範囲の虎模様
  line(9.6, 0.07, 0, 1.22, '#f2efe2'); line(9.6, 0.07, 0, 3.05, '#f2efe2');
  line(0.07, 4.3, -3.3, -0.93, '#f2efe2'); line(0.07, 4.3, 3.35, -0.93, '#f2efe2');
  /* 虎模様：ロボットの可動範囲 */
  for (let i = 0; i < 18; i++) line(0.115, 0.1, -0.10 + i * 0.115 - 0.0, 1.10, i % 2 ? '#20292a' : C.yellow);
  }
  /* 安全通路：2本の白線と床の文字 */
  line(13, 0.07, 0, 4.15, '#f2efe2');
  const paint = t => (x, w, h) => { x.fillStyle = 'rgba(242,239,226,.94)'; x.font = h * 0.9 + 'px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, w / 2, h * 0.54); };
  for (const x of [-4.6, 0.1, 4.8]) k.label(2.0, 0.52, x, 0.0085, 3.6, paint('安全通路'), { rx: -Math.PI / 2, dpm: 260 });
  for (const x of [-2.2, 2.4]) { line(0.62, 0.09, x - 0.06, 3.6, '#f2efe2'); for (const q of [-1, 1]) k.box(0.34, 0.004, 0.09, x + 0.16, 0.0035, 3.6 + q * 0.095, '#f2efe2', { c: 0, bin: 'matte', ry: q * 0.7 }); }
  /* 壁 */
  k.box(24, 4.6, 0.1, 0, 2.3, WZ - 0.05, '#e7e2d1', { c: 0, bin: 'matte' }); k.box(24, 1.12, 0.012, 0, 0.56, WZ + 0.004, '#8fb5a2', { c: 0, bin: 'matte' }); k.box(24, 0.04, 0.02, 0, 1.13, WZ + 0.008, '#5c7d6e', { c: 0, bin: 'matte' }); k.box(24, 0.12, 0.03, 0, 0.06, WZ + 0.012, '#3e5249', { c: 0, bin: 'matte' });
  /* 窓 */
  const win = new T.MeshBasicMaterial({ color: 0xffffff }); const wcv = document.createElement('canvas'); wcv.width = 64; wcv.height = 64; const wt = new T.CanvasTexture(wcv); wt.encoding = T.sRGBEncoding; win.map = wt;
  const wx = [-4.7, -2.35, 0, 2.35, 4.7];
  wx.forEach(x => { const m = new T.Mesh(new T.PlaneGeometry(2.0, 0.92), win); m.position.set(x, 3.36, WZ + 0.012); g.add(m); for (const y of [-1, 1]) k.box(2.1, 0.05, 0.06, x, 3.36 + y * 0.47, WZ + 0.03, C.alu, { bin: 'metal' }); for (const q of [-1, -0.34, 0.34, 1]) k.box(0.045, 0.94, 0.05, x + q * 1.02, 3.36, WZ + 0.03, C.alu, { bin: 'metal' }); });
  /* 壁の小物 */
  k.label(1.2, 0.24, 1.36, 2.70, WZ + 0.02, (x, w, h) => {
    x.fillStyle = '#fbfaf3'; x.fillRect(0, 0, w, h); x.strokeStyle = '#1e8a55'; x.lineWidth = h * 0.05; x.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1);
    x.fillStyle = '#17231e'; x.font = h * 0.62 + 'px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('安全', w * 0.25, h * 0.53); x.fillText('第一', w * 0.75, h * 0.53);
    x.fillStyle = '#1e8a55'; const u = h * 0.22; x.fillRect(w / 2 - u / 2, h / 2 - u * 1.5, u, u * 3); x.fillRect(w / 2 - u * 1.5, h / 2 - u / 2, u * 3, u);
  }, { dpm: 420 });
  k.box(1.24, 0.28, 0.02, 1.36, 2.70, WZ + 0.006, '#cfcab8');
  k.label(0.52, 0.72, 3.55, 1.95, WZ + 0.015, (x, w, h) => { x.fillStyle = '#fffdf4'; x.fillRect(0, 0, w, h); x.fillStyle = '#1d5fbf'; x.fillRect(0, 0, w, h * 0.24); x.fillStyle = '#fff'; x.font = h * 0.17 + 'px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('５Ｓ', w / 2, h * 0.125); x.fillStyle = '#17231e'; x.font = h * 0.105 + 'px ' + FONT; ['整理', '整頓', '清掃', '清潔', 'しつけ'].forEach((t, i) => x.fillText(t, w / 2, h * (0.33 + i * 0.135))); }, { dpm: 330 });
  k.label(0.6, 0.42, -3.95, 1.95, WZ + 0.015, (x, w, h) => { x.fillStyle = '#f6c61d'; x.fillRect(0, 0, w, h); x.fillStyle = '#17231e'; x.font = h * 0.3 + 'px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('指差呼称', w / 2, h * 0.33); x.font = h * 0.17 + 'px ' + FONT; x.fillText('スイッチ よし', w / 2, h * 0.72); }, { dpm: 330 });
  /* ケーブルラック（はしご形） */
  for (const z of [0.05, 0.25]) k.box(9.6, 0.045, 0.016, -0.4, 2.335, WZ + z, C.steel, { bin: 'metal', c: 0 }); for (let i = 0; i < 40; i++) k.box(0.022, 0.016, 0.2, -5.15 + i * 0.245, 2.32, WZ + 0.15, C.steel, { bin: 'metal', c: 0 });
  [['#2b3436', 0.10], ['#3a5fa8', 0.14], ['#2b3436', 0.175], ['#8d9793', 0.21]].forEach(([h, z]) => k.cyl(0.013, 9.5, -0.4, 2.345, WZ + z, h, { ax: 'x', seg: 7, c: 0 }));
  for (const x of [-4.6, -3.1, 1.75, 3.6]) k.box(0.03, 0.22, 0.28, x, 2.22, WZ + 0.14, C.steel, { bin: 'metal', c: 0 });
  for (const x of [-2.55, -2.45, -2.35]) k.cyl(0.016, 0.34, x, 2.18, WZ + 0.16, C.graph, { seg: 8, c: 0 });
  /* 消火器 */
  k.push(-1.42, 0, WZ + 0.2); k.cyl(0.075, 0.42, 0, 0.25, 0, C.red, { seg: 18, c: 0.03 }); k.cyl(0.03, 0.06, 0, 0.48, 0, C.black, { seg: 12 }); k.box(0.1, 0.02, 0.03, 0.03, 0.52, 0, C.black); k.pipe([[0.03, 0.49, 0], [0.11, 0.42, 0.02], [0.1, 0.22, 0.04]], 0.01, C.black); k.label(0.09, 0.13, 0, 0.27, 0.076, '消\n火\n器', { bg: 'none', fg: '#fff', dpm: 700 }); k.pop();
  /* 観葉植物 */
  k.push(1.55, 0, WZ + 0.28); k.rev([[0, 0], [0.11, 0], [0.145, 0.26], [0.125, 0.26], [0.12, 0.235], [0, 0.235]], 0, 0, 0, '#ece7d6', { seg: 16 }); for (let i = 0; i < 9; i++) { const a = i * 2.4, t = 0.35 + (i % 3) * 0.2; k.ext([[0, 0], [0.05, 0.16], [0.035, 0.36], [0, 0.5], [-0.035, 0.36], [-0.05, 0.16]], 0.008, Math.cos(a) * 0.03, 0.24, Math.sin(a) * 0.03, i % 2 ? '#2f8a4c' : '#3fa35d', { c: 0, bin: 'matte', rx: Math.sin(a) * t, rz: -Math.cos(a) * t, ry: 0 }); } k.pop();
  /* 左右の景色（横長の画面で見える） */
  k.push(-5.25, 0, WZ + 0.45); for (const x of [-0.95, 0.95]) for (const z of [-0.3, 0.3]) k.box(0.06, 2.0, 0.06, x, 1.0, z, '#2f6fb0'); for (let i = 0; i < 3; i++) { k.box(2.0, 0.05, 0.66, 0, 0.25 + i * 0.68, 0, C.orange); for (let j = 0; j < 4; j++) if ((i * 4 + j) % 5 !== 3) { const h = 0.26 + ((i + j) % 3) * 0.07; k.box(0.4, h, 0.5, -0.69 + j * 0.46, 0.28 + i * 0.68 + h / 2, 0, [C.blue, '#b98e5c', C.beige, '#b98e5c', C.green][(i * 3 + j) % 5], { c: 0.02, bin: 'matte' }); } } k.pop();
  k.push(5.35, 0, WZ + 0.03); for (let i = 0; i < 17; i++) k.box(2.1, 0.135, 0.05, 0, 0.07 + i * 0.137, 0, i % 2 ? '#c2c9c4' : '#b4bcb7', { c: 0.01 }); k.box(2.3, 0.22, 0.2, 0, 2.5, 0.06, C.graph); for (const x of [-1.1, 1.1]) k.box(0.1, 2.5, 0.12, x, 1.25, 0.03, C.yellow); k.label(0.5, 0.16, 0, 1.5, 0.032, '搬入口', { dpm: 360 }); k.pop();
  k.push(4.35, 0, -1.7, 0, 0.2); for (let i = 0; i < 5; i++) { for (const z of [-0.35, 0, 0.35]) k.box(0.95, 0.02, 0.16, 0, 0.105 + i * 0.115, z, C.wood, { bin: 'matte' }); for (const x of [-0.4, 0, 0.4]) k.box(0.1, 0.075, 0.9, x, 0.055 + i * 0.115, 0, '#a87d4b', { bin: 'matte' }); } k.pop();
  k.push(-4.4, 0, -0.9, 0, -0.3); for (const [x, z, h] of [[0, 0, C.blue], [0.5, 0.18, '#7d8a86'], [0.12, 0.52, C.blue]]) { k.cyl(0.23, 0.72, x, 0.37, z, h, { seg: 22, c: 0.02 }); for (const y of [0.22, 0.5]) k.cyl(0.238, 0.025, x, y, z, h, { seg: 22, c: 0.006 }); } k.pop();
  g.add(k.build());
  /* 時計 */
  const ck = new T.Group(), kk = new Kit(A); kk.cyl(0.2, 0.04, 0, 0, 0.02, C.graph, { ax: 'z', seg: 32 }); kk.cyl(0.182, 0.006, 0, 0, 0.041, '#fbfaf3', { ax: 'z', seg: 32, c: 0, bin: 'matte' }); for (let i = 0; i < 12; i++) kk.box(0.008, i % 3 ? 0.018 : 0.032, 0.003, Math.sin(i * Math.PI / 6) * 0.158, Math.cos(i * Math.PI / 6) * 0.158, 0.046, C.black, { c: 0, rz: -i * Math.PI / 6 }); ck.add(kk.build());
  const hand = (w, l, hx) => { const m = mesh(new T.BoxGeometry(w, l, 0.004).translate(0, l * 0.4, 0), hx); const q = new T.Group(); q.add(m); q.position.z = 0.05; ck.add(q); return q; };
  const hh = hand(0.014, 0.1, C.black), hm = hand(0.009, 0.15, C.black); ck.position.set(-1.28, 2.68, WZ); g.add(ck);
  const tickClock = () => { const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60; hm.rotation.z = -m / 60 * Math.PI * 2; hh.rotation.z = -((d.getHours() % 12) + m / 60) / 12 * Math.PI * 2; };
  tickClock();
  /* 照明スイッチ */
  const sw = base('light', '照明'); const sk = new Kit(A); sk.box(0.11, 0.17, 0.014, 0, 0, 0.007, C.white); sk.label(0.1, 0.03, 0, 0.115, 0.004, '照明', { dpm: 900 }); sw.g.add(sk.build()); const rk = mesh(G.KIT.chamferBox(0.05, 0.08, 0.016, 0.004), '#fdfcf6'); rk.position.z = 0.016; sw.g.add(rk); sw.g.position.set(-1.28, 1.42, WZ + 0.005); g.add(sw.g); sw.rk = rk; touch(sw, sw.g, 0.3, 0.36, 0.14, 0, 0.02, 0.04); 
  /* 足元の影 */
  const sc = document.createElement('canvas'); sc.width = sc.height = 64; const sg = sc.getContext('2d'); const id = sg.createImageData(64, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const dx = Math.max(0, Math.abs(x - 31.5) - 12) / 19, dy = Math.max(0, Math.abs(y - 31.5) - 12) / 19, d = Math.min(1, Math.hypot(dx, dy)); id.data[(y * 64 + x) * 4 + 3] = 255 * Math.pow(1 - d, 1.7) * 0.5; } sg.putImageData(id, 0, 0);
  const sm = new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const blob = (x, z, w, d, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w * 1.45, d * 1.45), sm); m.rotation.set(-Math.PI / 2, 0, ry || 0); m.position.set(x, 0.0065, z); m.renderOrder = 1; g.add(m); return m; };
  /* 窓の空 */
  const sky = night => { const q = wcv.getContext('2d'), r = q.createLinearGradient(0, 0, 0, 64); if (night) { r.addColorStop(0, '#10263a'); r.addColorStop(1, '#2a4c5e'); } else { r.addColorStop(0, '#9fd0ea'); r.addColorStop(1, '#eef6ee'); } q.fillStyle = r; q.fillRect(0, 0, 64, 64); if (night) { q.fillStyle = '#dfe9d8'; for (const [x, y] of [[9, 12], [30, 8], [50, 18], [41, 26], [18, 24]]) q.fillRect(x, y, 1, 1); } wt.needsUpdate = true; };
  return { g, tickClock, sw, blob, sky, floor: fm, WZ };
}
G.ROOM = { room, WZ };
})(window);
