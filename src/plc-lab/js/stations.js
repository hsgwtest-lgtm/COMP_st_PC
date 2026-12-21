/* 実験室に置く設備の3Dモデル。どれも床の中心が原点、正面が +z */
(function (G) {
'use strict';
const T = G.THREE, { Kit, MAT, lin, lathe, cylProf, plate, link, FONT } = G.KIT, { DIM } = G.PLANT;
const D2R = Math.PI / 180;
const C = {
  beige: '#cbc5b0', beige2: '#b7b09a', white: '#f1f0e8', steel: '#aeb8b5', alu: '#c9d0cd', dark: '#2d3638', graph: '#3c474a', black: '#1f2628',
  orange: '#f0641f', orange2: '#cf4c10', red: '#d7332a', green: '#22a45d', amber: '#f2a21c', yellow: '#f6c61d', blue: '#2267cf', sky: '#7fb8dd',
  belt: '#33413d', wood: '#c99f6b', duct: '#8f9a98', pcb: '#2f7d5f', part: '#2b6fd6', cap: '#f4f2ea'
};

/* ---- 光る部品 ---- */
let haloTex;
function halo(hex, size) {
  if (!haloTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(0.35, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64); haloTex = new T.CanvasTexture(c);
  }
  const s = new T.Sprite(new T.SpriteMaterial({ map: haloTex, color: new T.Color(hex), blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 }));
  s.scale.set(size, size, 1); s.visible = false;
  return s;
}
class Lamp {                        // 表示灯：消灯時はくすんだ樹脂、点灯で発光
  constructor(geo, hex, glow, onHex) {
    this.off = lin(hex).multiplyScalar(0.42); this.onc = lin(onHex || hex);
    this.mat = new T.MeshStandardMaterial({ color: this.off.clone(), roughness: 0.3, metalness: 0, emissive: new T.Color(0, 0, 0), transparent: true, opacity: 0.96 });
    this.mesh = new T.Mesh(geo, this.mat); this.mesh.castShadow = true;
    if (glow) { this.h = halo(hex, glow); this.mesh.add(this.h); }
    this.v = -1; this.set(0);
  }
  at(x, y, z) { this.mesh.position.set(x, y, z); return this; }
  set(v) {
    if (v === this.v) return false;
    this.v = v;
    this.mat.color.copy(v ? this.onc : this.off);
    this.mat.emissive.copy(this.onc).multiplyScalar(v ? 0.95 : 0);
    if (this.h) this.h.visible = !!v;
    return true;
  }
}
class Leds {                        // 小さなLEDの集まり（1回の描画）
  constructor(n, w, h, d) {
    this.m = new T.InstancedMesh(new T.BoxGeometry(w, h, d || 0.004), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), n);
    this.i = 0; this.on = []; this.off = []; this.v = []; this.o = new T.Object3D();
  }
  add(x, y, z, on, off, rx) {
    this.o.position.set(x, y, z); this.o.rotation.set(rx || 0, 0, 0); this.o.updateMatrix();
    this.m.setMatrixAt(this.i, this.o.matrix);
    this.on[this.i] = lin(on); this.off[this.i] = lin(off || '#4a5552'); this.v[this.i] = -1;
    this.m.setColorAt(this.i, this.off[this.i]);
    return this.i++;
  }
  set(i, v) { v = v ? 1 : 0; if (this.v[i] === v) return false; this.v[i] = v; this.m.setColorAt(i, v ? this.on[i] : this.off[i]); this.m.instanceColor.needsUpdate = true; return true; }
}
const mesh = (geo, hex, bin, o) => {
  const m = new T.MeshStandardMaterial(Object.assign({ color: lin(hex), roughness: bin === 'metal' ? 0.32 : 0.45, metalness: bin === 'metal' ? 0.8 : 0.02, envMap: MAT.satin.envMap, envMapIntensity: bin === 'metal' ? 1 : 0.55 }, o || {}));
  const r = new T.Mesh(geo, m); r.castShadow = true; r.receiveShadow = true; return r;
};
function screen(w, h, pw, ph, x, y, z, o) {
  const cv = document.createElement('canvas'); cv.width = pw; cv.height = ph;
  const tex = new T.CanvasTexture(cv); tex.encoding = T.sRGBEncoding; tex.anisotropy = 4;
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.position.set(x, y, z); if (o) m.rotation.set(o.rx || 0, o.ry || 0, 0);
  return { m, cv, g: cv.getContext('2d'), tex };
}
const base = (id, name) => { const g = new T.Group(); g.userData.station = id; return { id, name, g, acts: [] }; };
/* 触れる場所：見えない箱 */
const pickMat = new T.MeshBasicMaterial({ visible: false });
function touch(st, parent, w, h, d, x, y, z, act) {
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), pickMat);
  m.position.set(x, y, z); m.userData.station = st.id; if (act) { m.userData.act = act; st.acts.push(m); } else st.pick = m;
  parent.add(m); return m;
}

/* ================= 操作盤 ================= */
function panel(A) {
  const s = base('panel', '操作盤'), k = new Kit(A), th = 50.6 * D2R;
  k.box(1.0, 0.08, 0.46, 0, 0.04, 0, C.graph);
  k.ext([[-0.27, 0.08], [0.25, 0.08], [0.25, 0.80], [0.29, 0.86], [0.29, 0.91], [-0.13, 1.255], [-0.27, 1.255]], 1.06, 0, 0, 0, C.beige, { ry: -Math.PI / 2, c: 0.014 });
  k.box(0.86, 0.56, 0.012, 0, 0.44, 0.252, C.beige2, { c: 0.004 });
  k.cyl(0.018, 0.03, 0.36, 0.46, 0.265, C.graph, { ax: 'z' });
  k.label(0.3, 0.075, 0, 0.66, 0.2625, '操作盤', { screws: 1 });
  /* 傾いた盤面 */
  const fc = [0, 1.079, 0.083];
  k.push(fc[0], fc[1], fc[2], -th);
  k.box(1.0, 0.52, 0.012, 0, 0, 0.002, C.white, { c: 0.004, bin: 'matte' });
  const U = [0.04, 0.17, 0.30, 0.43];
  U.forEach((u, i) => {
    k.cyl(0.04, 0.012, u, 0.155, 0.012, C.steel, { ax: 'z', bin: 'metal' });
    k.cyl(0.046, 0.018, u, 0.0, 0.014, C.steel, { ax: 'z', bin: 'metal' });
    k.label(0.1, 0.034, u, 0.098, 0.0095, ['緑 Y0', '赤 Y1', '黄 Y2', '白 Y3'][i], { dpm: 900, line: '#8d8a7d' });
    k.label(0.12, 0.036, u, -0.07, 0.0095, ['起動 X0', '停止 X1', 'リセット X2', '予備 X3'][i], { dpm: 900, line: '#8d8a7d' });
  });
  k.box(0.40, 0.27, 0.03, -0.265, 0.095, 0.014, C.dark, { c: 0.01 });
  k.cyl(0.045, 0.018, -0.40, -0.155, 0.014, C.graph, { ax: 'z' });
  k.cyl(0.02, 0.022, -0.40, -0.155, 0.02, C.black, { ax: 'z' });
  k.label(0.11, 0.034, -0.40, -0.222, 0.0095, 'ブザー Y4', { dpm: 900, line: '#8d8a7d' });
  k.cyl(0.042, 0.018, -0.20, -0.155, 0.014, C.steel, { ax: 'z', bin: 'metal' });
  k.label(0.17, 0.034, -0.20, -0.222, 0.0095, '手動 − 自動 X4', { dpm: 900, line: '#8d8a7d' });
  k.cyl(0.085, 0.01, 0.30, -0.165, 0.011, C.yellow, { ax: 'z', seg: 28 });
  k.label(0.17, 0.034, 0.10, -0.165, 0.0095, '非常停止 X7', { dpm: 900, line: '#8d8a7d', fg: '#c3271e' });
  k.pop();
  s.g.add(k.build());
  const face = new T.Group(); face.position.set(...fc); face.rotation.x = -th; s.g.add(face);
  s.pb = U.map((u, i) => {
    const m = mesh(lathe([[0, 0], [0.034, 0], [0.034, 0.024], [0.029, 0.029], [0, 0.029]], 22), ['#0c6e37', '#a81610', '#c98f00', '#d8d5c8'][i]);
    const g = new T.Group(); m.rotation.x = Math.PI / 2; g.add(m); g.position.set(u, 0, 0.018); face.add(g);
    touch(s, face, 0.12, 0.12, 0.09, u, -0.01, 0.04, 'pb' + i);
    return g;
  });
  s.lamps = U.map((u, i) => { const l = new Lamp(lathe([[0.03, 0], [0.03, 0.012], [0.024, 0.026], [0.012, 0.033], [0, 0.034]], 18), ['#1fd06e', '#ff4034', '#ffc61f', '#fffbe9'][i], 0.2); l.mesh.rotation.x = Math.PI / 2; l.at(u, 0.155, 0.016); face.add(l.mesh); return l; });
  const sel = new T.Group(); sel.add(mesh(lathe([[0, 0], [0.033, 0], [0.033, 0.014], [0, 0.014]], 20).rotateX(Math.PI / 2), C.black));
  const kn = mesh(G.KIT.chamferBox(0.018, 0.066, 0.026, 0.005), C.black); kn.position.z = 0.026; sel.add(kn);
  const tick = mesh(new T.BoxGeometry(0.005, 0.026, 0.002), C.white); tick.position.set(0, 0.018, 0.0395); sel.add(tick);
  sel.position.set(-0.20, -0.155, 0.018); face.add(sel); s.sel = sel; touch(s, face, 0.14, 0.12, 0.09, -0.20, -0.155, 0.04, 'sel');
  const es = new T.Group(), em = mesh(lathe([[0, 0], [0.026, 0], [0.026, 0.03], [0.058, 0.036], [0.06, 0.05], [0.05, 0.064], [0.02, 0.07], [0, 0.07]], 26), '#a51710'); em.rotation.x = Math.PI / 2; es.add(em);
  es.position.set(0.30, -0.165, 0.014); face.add(es); s.es = es; touch(s, face, 0.18, 0.15, 0.12, 0.30, -0.165, 0.05, 'es');
  s.hmi = screen(0.352, 0.22, 384, 240, -0.265, 0.095, 0.0315); face.add(s.hmi.m);
  s.face = face;
  /* 番号 → 部品の場所 [親, x, y, z]。スーパースローで、信号がどこから来てどこへ行くかを示すのに使う */
  s.at = { X4: [face, -0.20, -0.155, 0.05], X7: [face, 0.30, -0.165, 0.08], Y4: [face, -0.40, -0.155, 0.04] }; U.forEach((u, i) => { s.at['X' + i] = [face, u, 0, 0.05]; s.at['Y' + i] = [face, u, 0.155, 0.05]; });
  touch(s, s.g, 1.15, 1.3, 0.7, 0, 0.65, 0);
  s.focus = { t: [0, 1.04, 0.1], az: 0, el: 44, w: 1.18, h: 0.74 }; s.sub = { lad: { t: [0, 1.075, 0.09], az: 0, el: 50, w: 1.06, h: 0.5 } };      // sub.lad：ラダー画面の低い窓に、動くところだけを大きく収める
  s.pin = [0, 1.46, 0]; s.size = [1.25, 0.8];
  return s;
}

/* ================= 制御盤 ================= */
function cabinet(A) {
  const s = base('cab', '制御盤'), k = new Kit(A), W = 1.2, H = 1.92, D = 0.4, y0 = 0.1, yc = y0 + H / 2;
  k.box(W, 0.1, D, 0, 0.05, 0, C.graph);
  k.box(W, H, 0.02, 0, yc, -D / 2 + 0.01, C.beige);
  for (const x of [-1, 1]) k.box(0.025, H, D, x * (W / 2 - 0.0125), yc, 0, C.beige);
  for (const y of [y0 + 0.0125, y0 + H - 0.0125]) k.box(W, 0.025, D, 0, y, 0, C.beige);
  k.box(W - 0.09, H - 0.1, 0.012, 0, yc, -0.15, '#e6dfc6', { bin: 'matte' });
  /* 扉（左に開いた状態） */
  k.push(-W / 2 + 0.01, yc, D / 2, 0, -100 * D2R);
  k.box(W - 0.02, H, 0.03, W / 2, 0, 0, C.beige, { c: 0.012 });
  k.box(W - 0.12, H - 0.12, 0.008, W / 2, 0, -0.018, C.beige2, { c: 0.002 });
  k.label(0.62, 0.42, W / 2, 0.34, -0.0235, docSheet, { ry: Math.PI, dpm: 420 });
  k.box(0.66, 0.06, 0.05, W / 2, 0.10, -0.045, '#bfe0d8');
  k.cyl(0.03, 0.02, W - 0.1, 0, 0.022, C.graph, { ax: 'z' });
  k.label(0.36, 0.09, W / 2, 0.72, 0.0165, '制御盤 CP-1', { screws: 1 });
  k.pop();
  /* 配線ダクト */
  const zb = -0.14;
  const duct = (w, h, x, y) => {
    k.box(w, h, 0.07, x, y, zb + 0.035, C.duct, { c: 0.004 });
    if (w > h) for (let i = -Math.floor(w / 0.05); i <= w / 0.05; i++) { const q = x + i * 0.025; if (Math.abs(q - x) < w / 2 - 0.01) for (const e of [-1, 1]) k.box(0.007, 0.02, 0.05, q, y + e * (h / 2), zb + 0.04, '#6c7775', { c: 0, bin: 'matte' }); }
  };
  [1.565, 1.05, 0.64, 0.27].forEach(y => duct(0.98, 0.062, 0, y));
  for (const x of [-1, 1]) duct(0.062, 1.62, x * 0.52, 1.08);
  /* 機器ごとに、積んだ部品の範囲を控える（説明のとき、その機器だけを明るく描くため） */
  const P = {}, R = {}; let at = null; const from = () => { at = k.mark(); }, grab = id => { R[id] = [at, k.mark()]; from(); };
  const rail = y => { k.box(0.96, 0.035, 0.012, 0, y, zb + 0.008, C.steel, { bin: 'metal', c: 0 }); from(); };
  const part = (id, x, y, w, h) => { if (!R[id]) grab(id); P[id] = [x, y, w, h]; touch(s, s.g, w + 0.02, h + 0.04, 0.2, x, y, -0.02, 'part:' + id); };
  const wires = (x0, x1, y, dir, n, hex) => { for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * (n === 1 ? 0.5 : i / (n - 1)); k.cyl(0.0035, 0.055, x, y + dir * 0.02, zb + 0.06, Array.isArray(hex) ? hex[i % hex.length] : hex, { seg: 5, c: 0 }); } from(); };
  /* 1段目：ブレーカ・サーキットプロテクタ・電源 */
  rail(1.76);
  k.box(0.13, 0.22, 0.10, -0.37, 1.76, zb + 0.06, C.dark); k.box(0.035, 0.06, 0.04, -0.37, 1.76, zb + 0.12, C.black); k.label(0.1, 0.04, -0.37, 1.84, zb + 0.1115, '漏電遮断器', { dpm: 900 });
  part('elb', -0.37, 1.76, 0.13, 0.22);
  for (let i = 0; i < 5; i++) { k.box(0.04, 0.15, 0.09, -0.235 + i * 0.044, 1.76, zb + 0.055, C.white); k.box(0.016, 0.034, 0.03, -0.235 + i * 0.044, 1.77, zb + 0.105, i === 4 ? C.red : C.blue); }
  k.label(0.2, 0.03, -0.147, 1.655, zb + 0.02, 'サーキットプロテクタ', { dpm: 900 }); part('cp', -0.147, 1.76, 0.22, 0.15);
  k.box(0.2, 0.22, 0.12, 0.13, 1.76, zb + 0.07, '#59676a'); for (let i = 0; i < 7; i++) k.box(0.14, 0.006, 0.004, 0.13, 1.80 - i * 0.014, zb + 0.131, '#39464a', { c: 0 });
  k.label(0.15, 0.04, 0.13, 1.685, zb + 0.1315, 'DC24V 電源', { dpm: 900 }); part('ps', 0.13, 1.76, 0.2, 0.22);
  k.box(0.16, 0.2, 0.1, 0.36, 1.76, zb + 0.06, C.yellow); k.box(0.12, 0.05, 0.004, 0.36, 1.80, zb + 0.112, C.dark, { c: 0 }); k.label(0.13, 0.04, 0.36, 1.71, zb + 0.1115, '安全リレー', { dpm: 900 }); part('saf', 0.36, 1.76, 0.16, 0.2);
  wires(-0.42, -0.32, 1.60, 1, 3, [C.red, C.white, C.black]); wires(-0.235, -0.06, 1.61, 1, 5, C.black); wires(0.06, 0.2, 1.60, 1, 5, C.blue); wires(0.31, 0.41, 1.6, 1, 4, C.blue);
  /* 2段目：PLC */
  rail(1.31);
  k.box(0.20, 0.34, 0.13, -0.375, 1.31, zb + 0.075, '#d8d6cb'); k.box(0.16, 0.10, 0.006, -0.375, 1.405, zb + 0.142, C.dark, { c: 0 });
  k.label(0.16, 0.045, -0.375, 1.30, zb + 0.1405, 'CPU PL-40', { dpm: 900, bg: 'none', size: 0.8 });
  k.label(0.05, 0.085, -0.335, 1.405, zb + 0.1455, 'RUN\nERR\nBAT', { dpm: 1000, bg: 'none', fg: '#e9efe9', size: 0.86 });
  k.box(0.06, 0.05, 0.01, -0.41, 1.21, zb + 0.142, C.dark, { c: 0 }); k.box(0.05, 0.07, 0.01, -0.335, 1.215, zb + 0.142, C.graph, { c: 0 });
  const mod = (x, ttl, rows, hex) => {
    k.box(0.36, 0.34, 0.13, x, 1.31, zb + 0.075, '#d8d6cb'); k.box(0.33, 0.185, 0.006, x, 1.375, zb + 0.142, C.dark, { c: 0 });
    k.box(0.33, 0.032, 0.006, x, 1.266, zb + 0.142, hex, { c: 0 }); k.label(0.32, 0.03, x, 1.266, zb + 0.1455, ttl, { dpm: 1000, bg: 'none', fg: '#fff', size: 0.84 });
    k.label(0.30, 0.02, x + 0.025, 1.456, zb + 0.1455, (g, w, h) => { g.fillStyle = '#b9c8c0'; g.font = h * 0.95 + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 8; i++) g.fillText(i, w * (i + 0.5) / 8, h / 2); }, { dpm: 1000 });
    k.label(0.04, 0.155, x - 0.145, 1.369, zb + 0.1455, (g, w, h) => { g.fillStyle = '#fff'; g.font = h * 0.135 + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; rows.forEach((t, i) => g.fillText(t, w / 2, h * (i + 0.5) / 5)); }, { dpm: 1000 });
    for (let i = 0; i < 12; i++) { k.box(0.024, 0.07, 0.03, x - 0.151 + i * 0.0275, 1.19, zb + 0.145, '#4c5a58', { c: 0.003 }); k.cyl(0.007, 0.004, x - 0.151 + i * 0.0275, 1.185, zb + 0.162, C.steel, { ax: 'z', seg: 8, bin: 'metal', c: 0 }); }
  };
  mod(-0.075, '入力 X', ['X0', 'X10', 'X20', 'X30', 'X40'], '#1d5fbf'); mod(0.30, '出力 Y', ['Y0', 'Y10', 'Y20', 'Y30', 'Y40'], '#c4441a'); grab('plc');
  wires(-0.22, 0.07, 1.098, 1, 12, C.blue); wires(0.15, 0.45, 1.098, 1, 12, [C.blue, C.blue, C.blue, C.red]);
  s.led = new Leds(83, 0.02, 0.017, 0.006);
  s.ledX = []; s.ledY = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) {
    const y = 1.431 - r * 0.031, o = 0.025 + (c - 3.5) * 0.0375;
    s.ledX.push(s.led.add(-0.075 + o, y, zb + 0.148, '#35f07f', '#31443d')); s.ledY.push(s.led.add(0.30 + o, y, zb + 0.148, '#ff9d1c', '#46403a'));
  }
  s.ledS = [0, 1, 2].map(i => s.led.add(-0.425, 1.433 - i * 0.028, zb + 0.148, ['#35f07f', '#ff3b2e', '#ff9d1c'][i], '#31443d'));
  s.g.add(s.led.m);
  part('plc', -0.02, 1.31, 0.9, 0.34);
  /* 3段目：リレー・電磁接触器・インバータ */
  rail(0.85);
  for (let i = 0; i < 6; i++) { const x = -0.43 + i * 0.05; k.box(0.044, 0.15, 0.06, x, 0.85, zb + 0.04, '#4b5755'); k.box(0.036, 0.085, 0.06, x, 0.862, zb + 0.095, '#5aa0dd', { c: 0.004 }); }
  k.label(0.28, 0.03, -0.305, 0.755, zb + 0.02, 'リレーターミナル', { dpm: 900 }); part('ry', -0.305, 0.85, 0.3, 0.16);
  for (let i = 0; i < 3; i++) { const x = -0.065 + i * 0.1; k.box(0.086, 0.12, 0.1, x, 0.885, zb + 0.06, '#3d4a4d'); k.box(0.05, 0.03, 0.012, x, 0.89, zb + 0.114, C.white); k.box(0.08, 0.07, 0.08, x, 0.785, zb + 0.05, C.black); k.cyl(0.011, 0.012, x - 0.018, 0.785, zb + 0.095, C.red, { ax: 'z', seg: 10 }); k.label(0.05, 0.026, x, 0.932, zb + 0.1115, 'MC' + (i + 1), { dpm: 1100 }); }
  part('mc', 0.035, 0.84, 0.3, 0.2);
  k.box(0.19, 0.30, 0.15, 0.36, 0.845, zb + 0.085, '#49565a'); k.box(0.13, 0.05, 0.006, 0.36, 0.93, zb + 0.162, '#131a1a', { c: 0 }); k.cyl(0.02, 0.014, 0.40, 0.86, zb + 0.165, C.steel, { ax: 'z', bin: 'metal' }); k.box(0.05, 0.02, 0.008, 0.33, 0.85, zb + 0.162, C.green); k.box(0.05, 0.02, 0.008, 0.33, 0.82, zb + 0.162, C.red); k.label(0.15, 0.035, 0.36, 0.745, zb + 0.1615, 'インバータ', { dpm: 900 });
  part('inv', 0.36, 0.845, 0.19, 0.3);
  wires(-0.43, -0.18, 0.69, 1, 10, C.blue); wires(-0.1, 0.17, 0.69, 1, 9, [C.red, C.white, C.black]); wires(0.29, 0.43, 0.675, 1, 5, C.black); wires(-0.1, 0.17, 1.0, -1, 9, [C.red, C.white, C.black]);
  /* 4段目：端子台 */
  rail(0.45);
  for (let i = 0; i < 34; i++) { const x = -0.44 + i * 0.0262, hx = i < 14 ? '#c9c6b8' : i < 26 ? '#8db6e6' : i < 32 ? '#c9c6b8' : '#8cc152'; k.box(0.0235, 0.13, 0.06, x, 0.45, zb + 0.04, hx, { c: 0.002 }); k.cyl(0.007, 0.004, x, 0.48, zb + 0.072, C.steel, { ax: 'z', seg: 8, bin: 'metal', c: 0 }); k.cyl(0.007, 0.004, x, 0.42, zb + 0.072, C.steel, { ax: 'z', seg: 8, bin: 'metal', c: 0 }); }
  k.label(0.3, 0.03, 0, 0.355, zb + 0.02, '端子台 TB1', { dpm: 900 }); grab('tb'); wires(-0.43, 0.42, 0.325, 1, 30, [C.blue, C.blue, C.yellow]); wires(-0.43, 0.42, 0.575, 1, 30, C.blue);
  part('tb', 0, 0.45, 0.94, 0.15);
  /* 天井の照明と換気 */
  k.box(0.7, 0.03, 0.05, 0, y0 + H - 0.05, 0.1, '#fffbe6', { bin: 'glow' });
  const all = k.build(); s.g.add(all);
  touch(s, s.g, 1.3, 2.05, 0.6, 0, 1.0, 0.05);
  s.focus = { t: [0, 1.12, 0], az: 12, el: 10, w: 1.32, h: 1.75 };
  s.sub = { plc: { t: [-0.0, 1.325, 0], az: 0, el: 6, w: 1.0, h: 0.42 } };
  /* 機器1つだけの明るい絵。ふだんは描かず、説明のときに暗くした画面へ重ねる（lab.js の spot） */
  s.spot = {};
  for (const id in P) {
    const [x, y, w, h] = P[id], g = k.slice(all, ...R[id]); g.visible = false; s.g.add(g); s.spot[id] = g;
    g.userData.light = () => { const q = glow(w, h); q.position.set(x, y, zb + 0.02); g.add(q); g.traverse(m => m.layers.set(1)); g.userData.light = null; };      // 初めて見るときに用意する
    s.sub['p_' + id] = { t: [x, y, -0.08], az: 13 - x * 12, el: 9, w: w + 0.26, h: h + 0.17 };
  }
  s.pin = [0, 2.22, 0]; s.size = [1.4, 0.7];
  return s;
}
/* 機器のうしろから漏れる、やわらかい光。四角の影だけを描き、明るさとして足す */
function glow(w, h) {
  const m = 0.12, k = Math.min(420, 360 / (Math.max(w, h) + 2 * m)), c = document.createElement('canvas'), W = c.width = Math.round((w + 2 * m) * k), H = c.height = Math.round((h + 2 * m) * k), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.shadowColor = '#b08c1c'; g.shadowBlur = m * k * 0.95; g.shadowOffsetX = 2 * W; g.fillStyle = '#fff'; const e = m * 0.62 * k; g.fillRect(e - 2 * W, e, W - 2 * e, H - 2 * e);
  const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return new T.Mesh(new T.PlaneGeometry(w + 2 * m, h + 2 * m), new T.MeshBasicMaterial({ map: t, blending: T.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
}
function docSheet(g, w, h) {       // 盤の扉に貼った展開接続図
  g.fillStyle = '#fbfaf4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#30423b'; g.lineWidth = 1.5;
  g.strokeRect(6, 6, w - 12, h - 12);
  for (let i = 0; i < 6; i++) { const y = 22 + i * 24; g.beginPath(); g.moveTo(18, y); g.lineTo(w - 18, y); g.stroke(); for (let j = 0; j < 3; j++) { const x = 40 + j * 52; g.clearRect(x, y - 3, 8, 6); g.fillStyle = '#fbfaf4'; g.fillRect(x, y - 4, 9, 8); g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x, y + 7); g.moveTo(x + 9, y - 7); g.lineTo(x + 9, y + 7); g.stroke(); } g.beginPath(); g.arc(w - 40, y, 7, 0, 7); g.fill(); g.stroke(); }
  g.beginPath(); g.moveTo(18, 14); g.lineTo(18, h - 30); g.moveTo(w - 18, 14); g.lineTo(w - 18, h - 30); g.stroke();
  g.fillStyle = '#17231e'; g.font = '13px ' + FONT; g.textAlign = 'left'; g.fillText('展開接続図  E-03', 16, h - 13);
}
G.ST = { C, D2R, Lamp, Leds, halo, mesh, screen, base, touch, panel, cabinet };
})(window);
