/* コンベア・6軸ロボット・空圧・水槽・机・ホワイトボード・本棚 */
(function (G) {
'use strict';
const T = G.THREE, { Kit, MAT, lin, lathe, cylProf, plate, link, FONT, chamferBox } = G.KIT, { DIM, sx } = G.PLANT;
const { C, D2R, Lamp, Leds, halo, mesh, screen, base, touch } = G.ST;
const TOP = DIM.belt.top, LEN = DIM.belt.len;

/* ================= ワーク（箱＋蓋） ================= */
let wg;
function workGeo(A) {
  if (wg) return wg;
  const mk = ng => {
    const k = new Kit(A);
    k.box(0.118, 0.072, 0.118, 0, 0.036, 0, C.part, { c: 0.008 });
    if (ng) { k.push(0.004, 0.118, 0, 0, 0.12, 0.13); k.box(0.122, 0.03, 0.122, 0, 0, 0, C.cap, { c: 0.007 }); k.box(0.05, 0.004, 0.05, 0, 0.016, 0, C.red, { c: 0 }); k.pop(); k.box(0.07, 0.04, 0.07, 0, 0.085, 0, '#8a6a43', { c: 0.004 }); }
    else { k.box(0.122, 0.03, 0.122, 0, 0.086, 0, C.cap, { c: 0.007 }); k.box(0.05, 0.004, 0.05, 0, 0.102, 0, C.sky, { c: 0 }); }
    return k.build();
  };
  wg = [mk(0), mk(1)];
  return wg;
}
class Works {                       // 箱の使い回し
  constructor(par, A) { this.par = par; this.A = A; this.map = new Map(); this.free = [[], []]; }
  sync(list, keep) {
    const seen = new Set();
    for (const p of list) {
      seen.add(p.id);
      let m = this.map.get(p.id);
      if (!m) { const k = p.ng ? 1 : 0; m = this.free[k].pop() || workGeo(this.A)[k].clone(); m.userData.k = k; this.par.add(m); m.visible = true; this.map.set(p.id, m); }
      m.position.set(p.x, p.y, p.z); m.rotation.y = p.ry || 0;
    }
    for (const [id, m] of this.map) if (!seen.has(id)) { m.visible = false; this.par.remove(m); this.free[m.userData.k].push(m); this.map.delete(id); }
  }
}

/* ================= コンベア ================= */
function line(A) {
  const s = base('line', 'コンベア'), k = new Kit(A), S = DIM.s, w = DIM.belt.w;
  const x0 = -LEN + 0.02, x1 = 0.02, xc = (x0 + x1) / 2, L = x1 - x0;
  for (const z of [-1, 1]) { k.box(L, 0.075, 0.035, xc, TOP - 0.045, z * (w / 2 + 0.032), C.alu, { bin: 'metal' }); k.box(L, 0.016, 0.004, xc, TOP - 0.045, z * (w / 2 + 0.051), C.graph, { c: 0 }); }
  for (const x of [x0 + 0.2, xc, x1 - 0.2]) for (const z of [-1, 1]) { k.box(0.045, TOP - 0.08, 0.045, x, (TOP - 0.08) / 2 + 0.02, z * (w / 2 + 0.03), C.alu, { bin: 'metal' }); k.cyl(0.035, 0.02, x, 0.012, z * (w / 2 + 0.03), C.black); }
  for (const x of [x0 + 0.2, xc, x1 - 0.2]) k.box(0.04, 0.04, w, x, 0.25, 0, C.alu, { bin: 'metal' });
  k.box(L, 0.012, w, xc, TOP - 0.075, 0, C.graph, { c: 0 });
  /* 駆動モータ */
  k.box(0.14, 0.12, 0.12, x1 - 0.24, TOP - 0.16, 0.2, C.graph); k.cyl(0.055, 0.17, x1 - 0.24, TOP - 0.16, 0.34, '#4d8a78', { ax: 'z' }); k.cyl(0.05, 0.03, x1 - 0.24, TOP - 0.16, 0.435, C.graph, { ax: 'z' });
  for (let i = 0; i < 5; i++) k.cyl(0.059, 0.006, x1 - 0.24, TOP - 0.16, 0.29 + i * 0.025, '#4d8a78', { ax: 'z', c: 0 });
  /* 終端ストッパ */
  k.box(0.02, 0.07, w + 0.03, sx(S.stop) + 0.012, TOP + 0.03, 0, C.yellow); for (let i = -2; i <= 2; i++) k.box(0.0215, 0.071, 0.025, sx(S.stop) + 0.012, TOP + 0.03, i * 0.056, C.black, { c: 0, rx: 0.0 });
  /* 光電センサ（投光器が奥、反射板が手前） */
  const sens = (x, h, lab) => {
    k.box(0.012, h + 0.12, 0.03, x, TOP + h / 2 - 0.02, -w / 2 - 0.065, C.steel, { bin: 'metal', c: 0 }); k.box(0.034, 0.06, 0.03, x, TOP + h, -w / 2 - 0.04, C.black);
    k.box(0.012, h + 0.10, 0.03, x, TOP + h / 2 - 0.03, w / 2 + 0.065, C.steel, { bin: 'metal', c: 0 }); k.box(0.04, 0.045, 0.012, x, TOP + h, w / 2 + 0.058, C.red);
    if (lab) k.label(0.105, 0.036, x, TOP - 0.045, w / 2 + 0.0545, lab, { dpm: 800 });
  };
  sens(sx(S.in), 0.05, '入口 X10'); sens(sx(S.insp) - 0.0, 0.05, '検査 X11'); sens(sx(S.insp) + 0.055, 0.122, ''); k.label(0.105, 0.036, sx(S.insp) + 0.13, TOP - 0.045, w / 2 + 0.0545, '背高 X13', { dpm: 800 }); sens(sx(S.end) - 0.03, 0.05, '終端 X12');
  /* 供給マガジン */
  const fx = sx(S.feed);
  for (const z of [-1, 1]) k.box(0.15, 0.62, 0.01, fx, TOP + 0.45, z * 0.075, C.white, { bin: 'glass', c: 0 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(0.016, 0.64, 0.016, fx + x * 0.072, TOP + 0.45, z * 0.085, C.alu, { bin: 'metal' });
  k.box(0.20, 0.02, 0.21, fx, TOP + 0.15, 0, C.graph, { c: 0.003 }); for (const x of [-1, 1]) k.box(0.02, 0.24, 0.02, fx + x * 0.09, TOP + 0.04, -0.175, C.alu, { bin: 'metal' });
  k.box(0.19, 0.03, 0.09, fx, TOP + 0.14, -0.14, C.alu, { bin: 'metal' });
  k.label(0.14, 0.04, fx, TOP + 0.145, 0.107, '供給 Y13', { dpm: 800 });
  /* 排出シリンダ（奥）と不良品の赤箱（手前） */
  const rx = sx(S.rej);
  k.box(0.07, 0.07, 0.22, rx, TOP + 0.06, -0.32, C.alu, { bin: 'metal' }); k.box(0.05, 0.2, 0.05, rx, TOP - 0.08, -0.32, C.alu, { bin: 'metal' }); k.box(0.12, 0.02, 0.1, rx, TOP - 0.02, -0.26, C.steel, { bin: 'metal' });
  k.box(0.014, 0.014, 0.02, rx + 0.02, TOP + 0.1, -0.25, C.black); k.box(0.014, 0.014, 0.02, rx + 0.02, TOP + 0.1, -0.39, C.black);
  k.push(rx, TOP - 0.10, w / 2 + 0.16, 0.62); k.box(0.2, 0.01, 0.24, 0, 0, 0, C.steel, { bin: 'metal' }); for (const x of [-1, 1]) k.box(0.01, 0.06, 0.24, x * 0.1, 0.03, 0, C.steel, { bin: 'metal' }); k.pop();
  const bx = 0.34, by = 0.22, bz = 0.30, zc = 0.56, yb = TOP - 0.42 - 0.02;
  k.box(bx, 0.015, bz, rx, yb, zc, C.red); for (const q of [-1, 1]) { k.box(bx, by, 0.015, rx, yb + by / 2, zc + q * bz / 2, C.red); k.box(0.015, by, bz, rx + q * bx / 2, yb + by / 2, zc, C.red); }
  k.label(0.2, 0.07, rx, yb + 0.12, zc + bz / 2 + 0.0085, '不良品', { bg: '#fff', fg: '#c3271e' });
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(0.025, yb, 0.025, rx + x * 0.14, yb / 2, zc + z * 0.12, C.graph);
  s.g.add(k.build());
  /* ベルト */
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const g = cv.getContext('2d');
  g.fillStyle = '#34433f'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#3e4f4a'; g.fillRect(0, 0, 64, 3); g.fillStyle = '#2d3a37'; for (let i = 0; i < 90; i++) g.fillRect(Math.random() * 64, Math.random() * 64, 2, 1); g.fillStyle = '#dfe3d6'; g.fillRect(28, 2, 3, 8); g.fillRect(28, 54, 3, 8);
  const bt = new T.CanvasTexture(cv); bt.wrapS = bt.wrapT = T.RepeatWrapping; bt.encoding = T.sRGBEncoding; bt.repeat.set(L / 0.1, 1); bt.anisotropy = 8;
  const bm = new T.Mesh(new T.PlaneGeometry(L, w), new T.MeshStandardMaterial({ map: bt, roughness: 0.85 })); bm.rotation.x = -Math.PI / 2; bm.position.set(xc, TOP, 0); bm.receiveShadow = true; s.g.add(bm); s.belt = bt;
  s.rollers = [x0, x1].map(x => { const r = new T.Group(), m = mesh(lathe(cylProf(0.034, w, 0.004), 18), C.belt); m.rotation.x = Math.PI / 2; r.add(m); const q = mesh(new T.BoxGeometry(0.05, 0.006, w + 0.004), '#dfe3d6'); r.add(q); r.position.set(x, TOP - 0.035, 0); s.g.add(r); return r; });
  /* 動く部品 */
  const rod = new T.Group(); const r1 = mesh(lathe(cylProf(0.011, 0.26, 0.002), 10), C.steel, 'metal'); r1.rotation.x = Math.PI / 2; r1.position.z = -0.10; rod.add(r1); const pl = mesh(chamferBox(0.11, 0.07, 0.016, 0.004), C.orange); pl.position.z = 0.03; rod.add(pl); rod.position.set(rx, TOP + 0.06, -0.205); s.g.add(rod); s.rod = rod;
  s.stack = workGeo(A)[0].clone(); s.stack.clear(); for (let i = 0; i < 4; i++) { const m = workGeo(A)[0].clone(); m.position.set(0, i * 0.103, 0); s.stack.add(m); } s.stack.position.set(fx, TOP + 0.165, 0); s.g.add(s.stack);
  s.drop = workGeo(A)[0].clone(); s.drop.visible = false; s.g.add(s.drop);
  s.led = new Leds(12, 0.014, 0.014, 0.014); const lz = -w / 2 - 0.04;
  s.ls = [[sx(S.in), 0.05], [sx(S.insp), 0.05], [sx(S.end) - 0.03, 0.05], [sx(S.insp) + 0.055, 0.122]].map(([x, h]) => s.led.add(x, TOP + h + 0.036, lz, '#ffae2b', '#5c4b2b'));
  s.lr = [s.led.add(rx + 0.02, TOP + 0.112, -0.25, '#ff4a3d', '#5a2f2b'), s.led.add(rx + 0.02, TOP + 0.112, -0.39, '#ff4a3d', '#5a2f2b')]; s.g.add(s.led.m);
  const beam = new T.MeshBasicMaterial({ color: '#ff3b2f', transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false });
  s.beams = [[sx(S.in), 0.05], [sx(S.insp), 0.05], [sx(S.end) - 0.03, 0.05], [sx(S.insp) + 0.055, 0.122]].map(([x, h]) => { const m = new T.Mesh(new T.BoxGeometry(0.004, 0.004, w + 0.1), beam); m.position.set(x, TOP + h, 0.01); s.g.add(m); return m; });
  s.works = new Works(s.g, A);
  const mot = [s.g, x1 - 0.24, TOP - 0.16, 0.36], cyl = [s.g, rx, TOP + 0.1, -0.3]; s.at = { X10: [s.g, sx(S.in), TOP + 0.09, lz], X11: [s.g, sx(S.insp), TOP + 0.09, lz], X12: [s.g, sx(S.end) - 0.03, TOP + 0.09, lz], X13: [s.g, sx(S.insp) + 0.055, TOP + 0.16, lz], X14: [s.g, rx + 0.02, TOP + 0.11, -0.25], X15: [s.g, rx + 0.02, TOP + 0.11, -0.39], X16: mot, X17: [s.g, fx, TOP + 0.3, 0.08], Y10: mot, Y11: mot, Y12: cyl, Y13: [s.g, fx, TOP + 0.145, 0.11] };
  touch(s, s.g, LEN * 0.9, 0.7, 0.6, xc - 0.12, TOP - 0.1, 0);
  touch(s, s.g, 0.24, 0.8, 0.3, fx, TOP + 0.4, 0, 'feed');
  touch(s, s.g, 0.2, 0.2, 0.36, x1 - 0.24, TOP - 0.17, 0.32, 'jog8'); touch(s, s.g, 0.14, 0.14, 0.26, rx, TOP + 0.08, -0.32, 'jog10');
  s.focus = { t: [xc + 0.02, TOP - 0.06, 0.1], az: 0, el: 36, w: 2.62, h: 1.2 }; s.sub = { lad: { t: [xc + 0.01, TOP + 0.05, 0.04], az: 0, el: 34, w: 2.6, h: 0.72 } };
  s.pin = [sx(S.insp) + 0.1, TOP + 0.42, 0]; s.size = [2.7, 0.75]; s.off = [xc, 0];
  return s;
}

/* ================= ロボット ================= */
function robot(A) {
  const s = base('robot', 'ロボットセル'), R = DIM.robot, P = DIM.pallet, k = new Kit(A);
  const ys = R.ped + R.d1;
  /* 架台と固定ベース */
  k.push(R.x, 0, R.z);
  k.box(0.46, 0.03, 0.46, 0, 0.015, 0, C.graph); k.box(0.30, R.ped - 0.05, 0.30, 0, R.ped / 2, 0, C.dark); k.box(0.36, 0.025, 0.36, 0, R.ped - 0.012, 0, C.graph);
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl(0.014, 0.02, x * 0.19, 0.036, z * 0.19, C.steel, { seg: 6, bin: 'metal', c: 0 });
  k.rev([[0, 0], [0.155, 0], [0.155, 0.03], [0.135, 0.05], [0.135, 0.10], [0, 0.10]], 0, R.ped, 0, C.graph, { seg: 28 }); k.box(0.12, 0.07, 0.07, 0.02, R.ped + 0.05, -0.15, C.graph);
  k.label(0.22, 0.07, 0, 0.19, 0.1505, 'ロボット架台', { dpm: 500 }); k.label(0.22, 0.07, -0.1505, 0.19, 0, 'ロボット架台', { dpm: 500, ry: -Math.PI / 2 });
  k.pop();
  /* 制御装置・柵・床の配線カバー */
  k.box(0.40, 0.52, 0.30, 1.28, 0.28, -0.72, C.white, { c: 0.015 }); k.box(0.34, 0.1, 0.01, 1.28, 0.44, -0.565, C.dark); k.cyl(0.016, 0.02, 1.16, 0.33, -0.56, C.red, { ax: 'z', seg: 12 }); k.label(0.26, 0.06, 1.28, 0.2, -0.5695, 'ロボット制御装置', { dpm: 700 });
  const fz = -1.02, fx0 = -0.25, fx1 = 1.62, fh = 1.42, post = (x, z) => { k.box(0.045, fh, 0.045, x, fh / 2, z, C.yellow); k.box(0.11, 0.012, 0.11, x, 0.008, z, C.yellow); };
  const pane = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax); k.push((ax + bx) / 2, 0, (az + bz) / 2, 0, ry); k.box(L - 0.05, 0.025, 0.02, 0, fh - 0.03, 0, C.yellow); k.box(L - 0.05, 0.025, 0.02, 0, 0.14, 0, C.yellow); k.box(L - 0.06, fh - 0.2, 0.006, 0, 0.75, 0, C.white, { bin: 'glass', c: 0 }); k.pop(); };
  [fx0, 0.69, fx1].forEach(x => post(x, fz)); pane(fx0, fz, 0.69, fz); pane(0.69, fz, fx1, fz); post(fx1, -0.30); pane(fx1, fz, fx1, -0.30); post(fx1, 0.50);
  k.label(0.3, 0.15, 0.22, 1.02, fz + 0.005, '可動範囲内\n立入禁止', { bg: '#f6c61d', dpm: 420 });
  /* パレット台とローラ、梱包機 */
  k.box(0.60, 0.05, 0.08, P.x, P.top - 0.12, P.z - 0.24, C.alu, { bin: 'metal' });
  for (const x of [-1, 1]) { k.box(0.035, 0.06, 1.05, P.x + x * 0.295, P.top - 0.08, P.z + 0.30, C.alu, { bin: 'metal' }); for (const z of [-0.2, 0.25]) k.box(0.04, P.top - 0.1, 0.04, P.x + x * 0.295, (P.top - 0.1) / 2, P.z + z, C.alu, { bin: 'metal' }); }
  for (let i = 0; i < 11; i++) k.cyl(0.016, 0.56, P.x, P.top - 0.066, P.z - 0.18 + i * 0.075, C.steel, { ax: 'x', seg: 10, bin: 'metal', c: 0 });
  const mz = P.z + 1.0; k.box(0.78, 0.44, 0.84, P.x, 0.24, mz, C.white, { c: 0.02 }); for (const x of [-1, 1]) k.box(0.08, 0.36, 0.84, P.x + x * 0.35, 0.62, mz, C.white, { c: 0.02 }); k.box(0.78, 0.12, 0.84, P.x, 0.82, mz, C.white, { c: 0.02 }); k.box(0.64, 0.36, 0.6, P.x, 0.62, mz + 0.11, C.graph, { c: 0 });
  k.box(0.785, 0.05, 0.845, P.x, 0.73, mz, C.orange, { c: 0.004 }); k.label(0.34, 0.1, P.x, 0.55, mz + 0.4215, '梱包機', { screws: 1, dpm: 480 }); k.box(0.3, 0.12, 0.01, P.x, 0.34, mz + 0.42, C.dark); k.cyl(0.012, 0.02, P.x + 0.22, 0.34, mz + 0.425, C.green, { ax: 'z', seg: 12 });
  for (let i = 0; i < 9; i++) k.box(0.058, 0.2, 0.004, P.x - 0.25 + i * 0.0625, 0.67, mz - 0.4, '#27312f', { c: 0, bin: 'matte' });
  /* 積層信号灯の柱 */
  k.cyl(0.016, 0.16, fx0, fh + 0.08, fz, C.steel, { bin: 'metal', seg: 10 }); k.cyl(0.056, 0.024, fx0, fh + 0.165, fz, C.graph); k.cyl(0.05, 0.02, fx0, fh + 0.535, fz, C.graph);
  s.g.add(k.build());
  s.tower = [['#ffce36', 1], ['#25d673', 0], ['#ff4034', 2]].map(([h, i]) => { const l = new Lamp(lathe([[0, 0], [0.05, 0], [0.05, 0.108], [0, 0.108]], 22), h, 0.62); l.at(fx0, fh + 0.18 + i * 0.116, fz); s.g.add(l.mesh); if (l.h) l.h.position.y = 0.054; return l; });
  /* 扉 */
  const door = new T.Group(), dk = new Kit(A); dk.box(0.035, fh - 0.06, 0.035, 0, fh / 2, 0.02, C.yellow); dk.box(0.035, fh - 0.06, 0.035, 0, fh / 2, 0.76, C.yellow); for (const y of [0.13, 0.75, fh - 0.06]) dk.box(0.03, 0.03, 0.74, 0, y, 0.39, C.yellow); dk.box(0.006, fh - 0.2, 0.72, 0, fh / 2, 0.39, C.white, { bin: 'glass', c: 0 }); dk.box(0.06, 0.1, 0.04, 0.0, 0.9, 0.68, C.red); door.add(dk.build()); door.position.set(fx1, 0, -0.29); s.g.add(door); s.door = door; touch(s, door, 0.12, fh, 0.8, 0, fh / 2, 0.39, 'door');
  /* パレット */
  const pal = new T.Group(), pk = new Kit(A); for (const z of [-1, 0, 1]) pk.box(0.54, 0.022, 0.1, 0, -0.011, z * 0.13, C.wood, { bin: 'matte' }); for (const x of [-1, 0, 1]) pk.box(0.06, 0.028, 0.36, x * 0.23, -0.036, 0, '#b08654', { bin: 'matte' }); pal.add(pk.build()); pal.position.set(P.x, P.top, P.z); s.g.add(pal); s.pal = pal;
  /* 可動部 */
  const J = [], jg = (par, x, y, z) => { const g = new T.Group(); g.position.set(x, y, z); par.add(g); J.push(g); return g; };
  const add = (par, f) => { const q = new Kit(A); f(q); par.add(q.build()); };
  const j1 = jg(s.g, R.x, 0, R.z);
  add(j1, q => {
    q.rev([[0, 0], [0.135, 0], [0.135, 0.035], [0.12, 0.05], [0.12, 0.15], [0, 0.15]], 0, R.ped + 0.10, 0, C.orange, { seg: 28 });
    q.ext([[-0.15, 0], [0.09, 0], [0.205, 0.16], [0.205, 0.27], [0.13, 0.32], [0.02, 0.30], [-0.15, 0.16]], 0.13, 0, R.ped + 0.20, 0.025, C.orange, { c: 0.016 });
    q.cyl(0.10, 0.10, R.a1, ys, 0.135, C.graph, { ax: 'z', seg: 24 }); q.cyl(0.055, 0.03, R.a1, ys, 0.195, C.dark, { ax: 'z', seg: 18 }); q.box(0.12, 0.11, 0.15, -0.10, R.ped + 0.36, 0.0, C.graph, { c: 0.012 });
  });
  const j2 = jg(j1, R.a1, ys, 0);
  add(j2, q => {
    q.ext(link(R.l2, 0.098, 0.078), 0.085, 0, 0, -0.088, C.orange, { c: 0.012 }); q.ext(link(R.l2 * 0.62, 0.044, 0.036), 0.012, R.l2 * 0.2, 0, -0.1325, C.orange2, { c: 0.003 });
    q.cyl(0.088, 0.06, 0, 0, -0.02, C.graph, { ax: 'z', seg: 24 }); q.cyl(0.05, 0.016, 0, 0, -0.137, C.graph, { ax: 'z', seg: 18 }); q.cyl(0.042, 0.016, R.l2, 0, -0.137, C.graph, { ax: 'z', seg: 18 });
    q.label(0.20, 0.056, R.l2 * 0.5, 0, -0.1395, 'LAB-6', { bg: 'none', fg: '#ffffff', size: 0.95, ry: Math.PI, dpm: 700 }); q.label(0.20, 0.056, R.l2 * 0.5, 0, -0.0445, 'LAB-6', { bg: 'none', fg: '#ffffff', size: 0.95, dpm: 700 });
    q.pipe([[0.05, 0.10, -0.06], [0.16, 0.115, -0.05], [0.36, 0.105, -0.05], [0.50, 0.09, -0.04]], 0.013, C.black);
  });
  const j3 = jg(j2, R.l2, 0, 0);
  add(j3, q => {
    q.cyl(0.074, 0.15, 0, 0, 0.022, C.graph, { ax: 'z', seg: 24 }); q.cyl(0.04, 0.02, 0, 0, 0.105, C.dark, { ax: 'z', seg: 16 });
    q.ext([[-0.13, -0.04], [-0.09, -0.065], [0.10, -0.065], [0.34, -0.046], [0.34, 0.046], [0.10, 0.072], [-0.09, 0.072], [-0.13, 0.045]], 0.12, 0, 0, 0.018, C.orange, { c: 0.014 }); q.box(0.05, 0.075, 0.085, -0.14, 0.003, 0.018, C.graph, { c: 0.008 });
    q.pipe([[-0.05, 0.085, 0.0], [0.06, 0.115, 0.0], [0.22, 0.10, 0.0], [0.36, 0.068, 0.0]], 0.012, C.black); q.box(0.03, 0.03, 0.04, 0.2, 0.07, 0.0, C.dark);
  });
  const j4 = jg(j3, 0, 0, 0);
  add(j4, q => { q.cyl(0.046, 0.03, 0.355, 0, 0.004, C.graph, { ax: 'x', seg: 20 }); q.ext([[0.365, -0.036], [0.50, -0.036], [0.565, -0.012], [0.565, 0.012], [0.50, 0.036], [0.365, 0.036]], 0.03, 0, 0, -0.05, C.orange, { c: 0.007 }); q.ext([[0.365, -0.036], [0.50, -0.036], [0.565, -0.012], [0.565, 0.012], [0.50, 0.036], [0.365, 0.036]], 0.03, 0, 0, 0.05, C.orange, { c: 0.007 }); q.box(0.05, 0.07, 0.11, 0.395, 0, 0, C.orange, { c: 0.01 }); });
  const j5 = jg(j4, R.l3, 0, 0);
  add(j5, q => { q.cyl(0.042, 0.066, 0, 0, 0, C.graph, { ax: 'z', seg: 22 }); q.cyl(0.022, 0.14, 0, 0, 0, C.steel, { ax: 'z', seg: 14, bin: 'metal' }); q.cyl(0.034, 0.05, 0.04, 0, 0, C.graph, { ax: 'x', seg: 20 }); });
  const j6 = jg(j5, 0, 0, 0);
  add(j6, q => { q.cyl(0.038, 0.016, 0.072, 0, 0, C.steel, { ax: 'x', seg: 22, bin: 'metal' }); q.box(0.05, 0.075, 0.15, 0.105, 0, 0, C.dark, { c: 0.008 }); q.box(0.012, 0.05, 0.17, 0.134, 0, 0, C.steel, { bin: 'metal', c: 0.002 }); q.box(0.02, 0.012, 0.04, 0.105, 0.043, 0, C.blue); });
  s.fing = [-1, 1].map(() => { const f = new T.Group(); add(f, q => { q.box(0.10, 0.05, 0.014, 0.185, 0, 0, C.steel, { bin: 'metal', c: 0.003 }); q.box(0.03, 0.05, 0.03, 0.145, 0, 0, C.graph, { c: 0.004 }); }); j6.add(f); return f; });
  for (const f of [0, 1]) { const pad = mesh(new T.BoxGeometry(0.07, 0.044, 0.005), C.black); pad.position.set(0.198, 0, (f ? -1 : 1) * 0.0085); s.fing[f].add(pad); }
  s.J = J;
  s.eye = new Lamp(lathe([[0.03, 0], [0.03, 0.012], [0.02, 0.02], [0, 0.021]], 18), '#ffb13b', 0.22); s.eye.at(0.02, R.ped + 0.525, 0.03); j1.add(s.eye.mesh);
  touch(s, s.g, 0.95, 1.5, 0.95, R.x + 0.02, 0.75, R.z + 0.05); touch(s, s.g, 0.7, 0.5, 1.6, P.x, 0.5, P.z + 0.5);
  s.focus = { t: [0.42, 0.80, 0.05], az: -24, el: 27, w: 1.95, h: 1.5 }; s.sub = { lad: { t: [0.42, 0.88, 0.05], az: -24, el: 30, w: 1.8, h: 1.12 } };
  const box = [s.g, 1.28, 0.44, -0.55], pl = [s.g, P.x, P.top + 0.02, P.z]; s.at = { X5: [door, 0, 0.9, 0.68], X33: [j6, 0.16, 0, 0], X35: pl, Y32: pl }; for (const n of ['X30', 'X31', 'X32', 'X34', 'X36', 'Y30', 'Y31', 'Y34', 'Y35', 'Y36']) s.at[n] = box; [['Y6', 0], ['Y7', 1], ['Y5', 2]].forEach(([n, i]) => { s.at[n] = [s.g, fx0, fh + 0.234 + i * 0.116, fz]; });
  s.pin = [R.x + 0.05, 1.78, R.z]; s.size = [2.0, 2.2]; s.off = [0.72, -0.02];
  return s;
}

/* ================= 空圧ピック＆プレース ================= */
function pneu(A) {
  const s = base('pp', '空圧ピック＆プレース'), k = new Kit(A), q = DIM.pp, y0 = 0.80;
  k.box(1.08, 0.04, 0.54, 0, y0 - 0.06, 0, C.white, { c: 0.008 }); for (const x of [-1, 1]) for (const z of [-1, 1]) { k.box(0.045, y0 - 0.1, 0.045, x * 0.48, (y0 - 0.1) / 2 + 0.02, z * 0.22, C.alu, { bin: 'metal' }); k.cyl(0.03, 0.02, x * 0.48, 0.012, z * 0.22, C.black); }
  k.box(1.0, 0.03, 0.03, 0, 0.2, -0.22, C.alu, { bin: 'metal' }); k.box(1.0, 0.02, 0.42, 0, 0.22, 0, C.beige2);
  k.box(1.0, 0.018, 0.46, 0, y0 - 0.03, 0, C.alu, { bin: 'metal', c: 0.003 }); for (let i = -4; i <= 4; i++) k.box(1.0, 0.002, 0.006, 0, y0 - 0.0205, i * 0.048, C.graph, { c: 0 });
  const yb = y0 - 0.02;
  for (const x of [-1, 1]) { k.box(0.05, 0.40, 0.05, x * 0.40, yb + 0.20, -0.13, C.alu, { bin: 'metal' }); k.box(0.08, 0.012, 0.09, x * 0.40, yb + 0.006, -0.13, C.graph); }
  k.box(0.86, 0.055, 0.05, 0, yb + 0.40, -0.13, C.alu, { bin: 'metal' }); k.box(0.80, 0.012, 0.014, 0, yb + 0.40, -0.098, C.steel, { bin: 'metal' }); for (const x of [-1, 1]) k.box(0.03, 0.075, 0.07, x * 0.405, yb + 0.40, -0.125, C.graph);
  for (const x of [q.ax, q.bx]) k.box(0.018, 0.016, 0.024, x, yb + 0.434, -0.11, C.black);
  for (const [x, t] of [[q.ax, '取出台 X25'], [q.bx, '払出台 X26']]) { k.box(0.13, 0.055, 0.13, x, yb + 0.027, 0.02, C.graph); k.box(0.10, 0.01, 0.10, x, yb + 0.058, 0.02, C.white, { c: 0.002 }); k.label(0.125, 0.034, x, yb + 0.027, 0.0855, t, { dpm: 900 }); }
  /* 電磁弁マニホールド */
  k.box(0.26, 0.03, 0.10, 0, yb + 0.015, 0.165, C.graph); ['前進 Y20', '下降 Y21', '吸着 Y22'].forEach((t, i) => { const x = -0.08 + i * 0.08; k.box(0.06, 0.07, 0.085, x, yb + 0.062, 0.165, C.white); k.box(0.03, 0.018, 0.03, x, yb + 0.104, 0.145, C.dark); k.cyl(0.009, 0.01, x, yb + 0.1, 0.188, C.orange, { seg: 10 }); k.label(0.056, 0.022, x, yb + 0.05, 0.2085, t, { dpm: 1300 }); });
  const pu = (a, b, h, hex) => k.pipe([a, [a[0], a[1] + 0.05, a[2] - 0.03], [(a[0] + b[0]) / 2, h, (a[2] + b[2]) / 2], b], 0.0055, hex, { t: 0.5, n: 22 });
  pu([-0.095, yb + 0.09, 0.125], [-0.40, yb + 0.42, -0.11], yb + 0.24, C.sky); pu([-0.065, yb + 0.09, 0.125], [0.40, yb + 0.42, -0.11], yb + 0.30, C.sky); pu([0.0, yb + 0.09, 0.125], [0.36, yb + 0.43, -0.13], yb + 0.2, '#e8e6da');
  /* 三点セット */
  k.box(0.06, 0.07, 0.06, -0.45, yb + 0.13, 0.12, C.graph); k.cyl(0.026, 0.07, -0.45, yb + 0.065, 0.12, '#cfe6ea', { seg: 16 }); k.cyl(0.02, 0.03, -0.45, yb + 0.18, 0.12, C.dark, { seg: 14 }); k.cyl(0.033, 0.016, -0.45, yb + 0.13, 0.158, C.white, { ax: 'z', seg: 20 }); k.box(0.003, 0.022, 0.003, -0.447, yb + 0.137, 0.1675, C.red, { rz: -0.5, c: 0 }); k.label(0.1, 0.026, -0.42, yb + 0.012, 0.2, '元圧 X27', { dpm: 900 });
  k.label(0.36, 0.07, 0, y0 - 0.16, 0.222, '空圧実習機', { screws: 1 }); k.box(0.42, 0.1, 0.01, 0, y0 - 0.16, 0.214, C.beige2);
  s.g.add(k.build());
  /* 動く部分 */
  const car = new T.Group(), ck = new Kit(A); ck.box(0.11, 0.10, 0.045, 0, yb + 0.40, -0.075, C.graph); ck.box(0.05, 0.20, 0.05, 0, yb + 0.40, -0.03, C.alu, { bin: 'metal' }); for (const y of [0.32, 0.48]) ck.box(0.062, 0.02, 0.062, 0, yb + y, -0.03, C.graph); ck.box(0.016, 0.016, 0.02, 0.033, yb + 0.455, -0.03, C.black); ck.box(0.016, 0.016, 0.02, 0.033, yb + 0.345, -0.03, C.black); ck.pipe([[0, yb + 0.5, -0.04], [0.02, yb + 0.58, -0.08], [0.08, yb + 0.56, -0.13], [0.12, yb + 0.46, -0.14]], 0.0055, C.sky); car.add(ck.build()); s.g.add(car); s.car = car;
  const hd = new T.Group(), hk = new Kit(A); hk.cyl(0.012, 0.22, 0, 0.13, 0, C.steel, { bin: 'metal', seg: 12 }); hk.box(0.07, 0.016, 0.05, 0, 0.026, 0, C.graph); hk.cyl(0.014, 0.02, 0, 0.012, 0, C.steel, { seg: 12, bin: 'metal' }); hk.cyl(0.024, 0.014, 0, -0.002, 0, '#d9663a', { seg: 18, r2: 0.012, c: 0 }); hd.add(hk.build()); car.add(hd); s.head = hd;
  s.yb = yb;
  const wk = () => { const g = new T.Group(), z = new Kit(A); z.cyl(0.033, 0.05, 0, 0.025, 0, C.part, { seg: 22, c: 0.005 }); z.cyl(0.022, 0.006, 0, 0.052, 0, C.cap, { seg: 18, c: 0.001 }); g.add(z.build()); g.visible = false; return g; };
  s.wa = wk(); s.wa.position.set(q.ax, yb + 0.063, 0.02); s.wb = wk(); s.wb.position.set(q.bx, yb + 0.063, 0.02); s.wh = wk(); s.wf = wk(); s.g.add(s.wa, s.wb, s.wh, s.wf);
  s.led = new Leds(9, 0.012, 0.01, 0.012); s.ls = [s.led.add(q.ax, yb + 0.446, -0.11, '#ff4a3d', '#5a2f2b'), s.led.add(q.bx, yb + 0.446, -0.11, '#ff4a3d', '#5a2f2b')]; s.ly = [0, 1, 2].map(i => s.led.add(-0.08 + i * 0.08, yb + 0.118, 0.145, '#ffae2b', '#5c4b2b')); s.g.add(s.led.m);
  s.led2 = new Leds(2, 0.018, 0.01, 0.012); s.lv = [s.led2.add(0.044, yb + 0.455, -0.03, '#ff4a3d', '#5a2f2b'), s.led2.add(0.044, yb + 0.345, -0.03, '#ff4a3d', '#5a2f2b')]; car.add(s.led2.m);
  for (let i = 0; i < 3; i++) touch(s, s.g, 0.078, 0.12, 0.12, -0.08 + i * 0.08, yb + 0.075, 0.17, 'valve' + i);
  s.at = { X20: [s.g, q.ax, yb + 0.446, -0.11], X21: [s.g, q.bx, yb + 0.446, -0.11], X22: [car, 0.044, yb + 0.455, -0.03], X23: [car, 0.044, yb + 0.345, -0.03], X24: [hd, 0, 0, 0], X25: [s.g, q.ax, yb + 0.06, 0.06], X26: [s.g, q.bx, yb + 0.06, 0.06], X27: [s.g, -0.45, yb + 0.13, 0.16] }; for (let i = 0; i < 3; i++) s.at['Y2' + i] = [s.g, -0.08 + i * 0.08, yb + 0.11, 0.165];
  touch(s, s.g, 1.1, 1.3, 0.6, 0, 0.66, 0);
  s.focus = { t: [0, yb + 0.22, 0], az: -14, el: 24, w: 1.06, h: 0.72 }; s.sub = { lad: { t: [0, yb + 0.24, 0], az: -14, el: 24, w: 1.04, h: 0.56 } }; s.pin = [0, yb + 0.72, 0]; s.size = [1.35, 0.8];
  return s;
}

/* ================= 水槽 ================= */
function tank(A) {
  const s = base('tank', '水槽'), k = new Kit(A), r = 0.25, y0 = 0.62, h = 0.64;
  k.box(0.74, 0.05, 0.62, 0, 0.10, 0, C.graph); k.box(0.70, 0.30, 0.56, 0, 0.28, 0, '#3c78a8', { c: 0.02 }); k.box(0.74, 0.04, 0.60, 0, 0.45, 0, C.graph); for (const x of [-1, 1]) for (const z of [-1, 1]) { k.box(0.04, 0.5, 0.04, x * 0.33, 0.35, z * 0.27, C.alu, { bin: 'metal' }); k.cyl(0.03, 0.06, x * 0.33, 0.04, z * 0.27, C.black); }
  k.cyl(r + 0.03, 0.035, 0, y0 - 0.018, 0, C.graph, { seg: 36 }); k.cyl(0.09, 0.12, 0, y0 - 0.08, 0, C.graph, { seg: 20 }); k.rev([[r - 0.01, 0], [r + 0.022, 0], [r + 0.022, 0.03], [r - 0.01, 0.03]], 0, y0 + h, 0, C.graph, { seg: 36 });
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; k.cyl(0.009, h, Math.cos(a) * (r + 0.012), y0 + h / 2, Math.sin(a) * (r + 0.012), C.steel, { bin: 'metal', seg: 8, c: 0 }); }
  /* 目盛 */
  k.push(0, 0, 0, 0, 0.32); k.label(0.11, h * 0.98, 0, y0 + h / 2, r + 0.006, (g, w, H) => { g.fillStyle = 'rgba(250,250,244,.86)'; g.fillRect(0, 0, w, H); g.fillStyle = '#17231e'; g.font = w * 0.30 + 'px ' + FONT; g.textBaseline = 'middle'; g.textAlign = 'right'; for (let i = 0; i <= 20; i++) { const y = H * (1 - i / 20); g.fillRect(0, y - 1.2, i % 4 ? w * 0.16 : w * 0.3, 2.4); if (i % 4 === 0 && i > 0 && i < 20) g.fillText(i * 5, w * 0.94, y); } }, { dpm: 520 }); k.pop();
  /* 配管・ポンプ・弁 */
  const pvc = '#8d9aa0'; k.cyl(0.07, 0.16, 0.48, 0.17, 0.05, '#2f7f9e', { seg: 20 }); k.box(0.16, 0.05, 0.2, 0.48, 0.065, 0.05, C.graph); k.cyl(0.05, 0.10, 0.48, 0.30, 0.05, C.graph, { seg: 18 });
  k.pipe([[0.36, 0.20, 0.05], [0.42, 0.20, 0.05]], 0.02, pvc, { seg: 10 }); k.pipe([[0.48, 0.34, 0.05], [0.48, y0 + h + 0.12, 0.05], [0.47, y0 + h + 0.15, 0.05], [0.10, y0 + h + 0.15, 0.0], [0.06, y0 + h + 0.14, 0], [0.06, y0 + h + 0.05, 0]], 0.02, pvc, { t: 0.05, n: 60, seg: 10 }); k.label(0.13, 0.04, 0.48, 0.17, 0.1225, 'ポンプ Y40', { dpm: 800 });
  k.pipe([[0, y0 - 0.12, 0.05], [0, 0.50, 0.12], [-0.02, 0.50, 0.30], [-0.02, 0.42, 0.32]], 0.02, pvc, { t: 0.1, n: 30, seg: 10 }); k.cyl(0.032, 0.06, -0.02, 0.505, 0.22, C.steel, { ax: 'z', bin: 'metal', seg: 14 });
  /* フロートスイッチ */
  for (const [f, t] of [[0.25, '下限 X40'], [0.75, '上限 X41']]) { const y = y0 + h * f; k.box(0.05, 0.034, 0.034, -r - 0.035, y, 0.04, C.black); k.label(0.11, 0.034, -r - 0.10, y, 0.06, t, { dpm: 900 }); k.cyl(0.012, 0.06, -r + 0.02, y, 0.04, C.orange, { ax: 'x', seg: 10 }); }
  /* 指示計 */
  k.box(0.24, 0.15, 0.07, 0.40, y0 + 0.30, 0.18, C.dark); k.box(0.02, 0.34, 0.02, 0.40, y0 + 0.08, 0.16, C.alu, { bin: 'metal' }); k.label(0.2, 0.034, 0.40, y0 + 0.248, 0.2155, '水位 %', { dpm: 800, bg: 'none', fg: '#dfe8e2' });
  s.g.add(k.build());
  const gl = new T.Mesh(new T.CylinderGeometry(r, r, h, 40, 1, true), MAT.glass); gl.position.y = y0 + h / 2; gl.renderOrder = 6; s.g.add(gl);
  const wm = new T.MeshStandardMaterial({ color: lin('#2f9fd0'), transparent: true, opacity: 0.62, roughness: 0.1, envMap: MAT.satin.envMap, envMapIntensity: 0.9 }); const wt = new T.Mesh(new T.CylinderGeometry(r - 0.006, r - 0.006, 1, 40, 1, false), wm); wt.renderOrder = 4; s.g.add(wt); s.water = wt; s.th = h; s.ty = y0;
  const st = new T.Mesh(new T.CylinderGeometry(0.011, 0.013, 1, 10), new T.MeshStandardMaterial({ color: lin('#8fd4ee'), transparent: true, opacity: 0.75, roughness: 0.1 })); s.g.add(st); s.stream = st; s.sy = y0 + h + 0.05;
  const vh = new T.Group(), v = mesh(chamferBox(0.016, 0.016, 0.12, 0.004), C.blue); v.position.z = 0.04; vh.add(v); vh.position.set(-0.02, 0.55, 0.22); s.g.add(vh); s.valve = vh; touch(s, s.g, 0.2, 0.2, 0.3, -0.02, 0.52, 0.26, 'drain');
  s.at = { X40: [s.g, -r - 0.035, y0 + h * 0.25, 0.06], X41: [s.g, -r - 0.035, y0 + h * 0.75, 0.06], Y40: [s.g, 0.48, 0.24, 0.08], Y41: [s.g, -0.02, 0.5, 0.26] };
  s.meter = screen(0.2, 0.075, 160, 60, 0.40, y0 + 0.315, 0.2165); s.g.add(s.meter.m);
  touch(s, s.g, 1.0, 1.4, 0.7, 0.08, 0.72, 0);
  s.focus = { t: [0.06, 0.86, 0], az: -10, el: 16, w: 1.12, h: 1.2 }; s.sub = { lad: { t: [0.1, 0.94, 0], az: -10, el: 14, w: 1.1, h: 0.86 } }; s.pin = [0.05, 1.62, 0]; s.size = [1.15, 0.9]; s.off = [0.08, 0];
  return s;
}

/* ================= PCデスク ================= */
function desk(A) {
  const s = base('pc', 'プログラミング机'), k = new Kit(A);
  k.box(1.14, 0.035, 0.62, 0, 0.72, 0, C.wood, { c: 0.008, bin: 'matte' }); for (const x of [-1, 1]) { k.box(0.04, 0.68, 0.5, x * 0.52, 0.36, 0, C.graph, { c: 0.006 }); }
  k.box(1.0, 0.2, 0.02, 0, 0.58, -0.26, C.graph); k.box(0.34, 0.46, 0.44, 0.33, 0.44, 0.02, C.beige); for (let i = 0; i < 3; i++) { k.box(0.31, 0.13, 0.012, 0.33, 0.58 - i * 0.145, 0.243, C.beige2); k.box(0.1, 0.012, 0.012, 0.33, 0.61 - i * 0.145, 0.252, C.graph); }
  k.box(0.20, 0.012, 0.16, -0.08, 0.745, -0.14, C.graph); k.box(0.035, 0.16, 0.03, -0.08, 0.82, -0.17, C.graph); k.box(0.62, 0.385, 0.03, -0.08, 1.06, -0.15, C.dark, { c: 0.01 });
  k.box(0.40, 0.016, 0.14, -0.10, 0.747, 0.12, C.white); for (let r = 0; r < 4; r++) for (let c = 0; c < 13; c++) k.box(0.022, 0.008, 0.022, -0.273 + c * 0.0288, 0.758, 0.075 + r * 0.03, r === 3 && c > 3 && c < 9 ? C.beige2 : '#d7d4c8', { c: 0 });
  k.box(0.05, 0.02, 0.085, 0.18, 0.749, 0.13, C.white, { c: 0.008 }); k.cyl(0.036, 0.08, 0.43, 0.778, 0.16, C.orange, { seg: 18 }); k.cyl(0.03, 0.004, 0.43, 0.816, 0.16, '#4a2c1a', { seg: 16, c: 0 }); k.box(0.22, 0.03, 0.28, 0.42, 0.753, -0.12, C.blue); k.box(0.2, 0.02, 0.27, 0.43, 0.778, -0.12, C.white); k.box(0.21, 0.024, 0.27, 0.41, 0.80, -0.11, C.green, { ry: 0.12 });
  /* 椅子 */
  k.push(-0.12, 0, 0.62, 0, 0.42); k.cyl(0.2, 0.03, 0, 0.05, 0, C.graph, { seg: 5 }); k.cyl(0.025, 0.36, 0, 0.24, 0, C.steel, { bin: 'metal', seg: 12 }); k.box(0.42, 0.07, 0.40, 0, 0.44, 0, C.blue, { c: 0.025, bin: 'matte' }); k.box(0.40, 0.36, 0.05, 0, 0.74, 0.20, C.blue, { c: 0.02, bin: 'matte' }); k.box(0.05, 0.3, 0.03, 0, 0.55, 0.22, C.graph); k.pop();
  s.g.add(k.build());
  s.scr = screen(0.585, 0.35, 640, 384, -0.08, 1.06, -0.1335); s.g.add(s.scr.m);
  touch(s, s.g, 1.2, 1.35, 1.1, 0, 0.66, 0.2);
  s.focus = { t: [-0.08, 1.02, -0.1], az: 8, el: 10, w: 0.86, h: 0.62 }; s.pin = [-0.05, 1.5, -0.1]; s.size = [1.35, 0.95]; s.off = [0, 0.1];
  return s;
}

/* ================= ホワイトボード ================= */
function board(A) {
  const s = base('board', '学習モード'), k = new Kit(A), W = 2.1, H = 1.18, y = 1.62;
  k.box(W + 0.08, H + 0.08, 0.035, 0, y, 0.02, C.alu, { bin: 'metal' }); k.box(W * 0.9, 0.02, 0.09, 0, y - H / 2 - 0.045, 0.07, C.alu, { bin: 'metal' }); ['#1d5fbf', '#d7332a', '#1f2628'].forEach((c, i) => k.cyl(0.011, 0.13, -0.5 + i * 0.16, y - H / 2 - 0.022, 0.07, c, { ax: 'x', seg: 10 })); k.box(0.16, 0.04, 0.05, 0.5, y - H / 2 - 0.014, 0.07, C.blue);
  s.g.add(k.build());
  s.scr = screen(W, H, 1024, 576, 0, y, 0.0405); s.scr.m.material.dispose(); s.scr.m.material = new T.MeshStandardMaterial({ map: s.scr.tex, roughness: 0.35, envMap: MAT.satin.envMap, envMapIntensity: 0.25 }); s.g.add(s.scr.m);
  touch(s, s.g, W, H + 0.1, 0.2, 0, y, 0.1);
  s.focus = { t: [0, y, 0], az: 0, el: 4, w: W + 0.2, h: H + 0.2 }; s.pin = [0, y + H / 2 - 0.16, 0.05]; s.size = null;
  return s;
}

/* ================= 本棚 ================= */
function shelf(A) {
  const s = base('shelf', '資料棚'), k = new Kit(A), W = 1.06, H = 1.9, D = 0.34;
  for (const x of [-1, 1]) k.box(0.03, H, D, x * W / 2, H / 2, 0, C.beige); k.box(W, H, 0.015, 0, H / 2, -D / 2, C.beige2); for (let i = 0; i < 6; i++) k.box(W, 0.025, D, 0, 0.05 + i * 0.365, 0, C.beige);
  const cols = ['#33607f', '#3f7a63', C.white, '#d9d4c2', '#6f7d78', C.white, '#3c78a8', '#59676a', C.beige2, '#c9803f']; let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 5; i++) { let x = -W / 2 + 0.05; const yb = 0.063 + i * 0.365; while (x < W / 2 - 0.1) { if (rnd() < 0.1) { x += 0.07; continue; } const w = 0.035 + rnd() * 0.045, h = 0.22 + rnd() * 0.08, lean = rnd() < 0.08 ? 0.16 : 0; const c = cols[Math.floor(rnd() * cols.length)]; k.box(w, h, 0.22, x + w / 2 + lean * 0.1, yb + h / 2, 0.01, c, { c: 0.004, rz: lean }); if (w > 0.05) k.box(w * 0.6, 0.06, 0.002, x + w / 2, yb + h * 0.62, 0.121, C.white, { c: 0 }); x += w + 0.004 + lean * 0.2; } }
  [['命令一覧', -0.28, 4], ['用語集', 0.22, 4], ['図面', -0.1, 2]].forEach(([t, x, i]) => k.label(0.2, 0.05, x, 0.05 + i * 0.365, D / 2 + 0.002, t, { dpm: 700 }));
  k.box(0.34, 0.22, 0.26, -0.25, H + 0.06, 0, '#b98e5c', { bin: 'matte' }); k.box(0.06, 0.221, 0.262, -0.25, H + 0.06, 0, '#d9c39a', { c: 0, bin: 'matte' });
  s.g.add(k.build());
  touch(s, s.g, 1.15, 2.1, 0.5, 0, 1.0, 0);
  s.focus = { t: [0, 1.15, 0], az: -10, el: 8, w: 1.3, h: 1.5 }; s.pin = [0.1, 2.28, 0]; s.size = [1.25, 0.6];
  return s;
}
Object.assign(G.ST, { line, robot, pneu, tank, desk, board, shelf, Works, workGeo });
})(window);
