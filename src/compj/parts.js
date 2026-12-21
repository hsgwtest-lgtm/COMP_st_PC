/* 共通の3D部品（PLC実験室にない物を、同じ道具・同じ色で足す）：人、長さを選べるコンベア、単体のロボット、信号灯、箱 */
(function (G) {
'use strict';
const T = G.THREE, { Kit, MAT, lin, lathe, cylProf, chamferBox, plate, FONT } = G.KIT, { DIM, ik } = G.PLANT, { C, Lamp, mesh } = G.ST;
const V = (x, y, z) => new T.Vector3(x, y, z), DOWN = V(0, -1, 0);

/* ================= 人 =================
   足もとが原点、正面が +z。手は reach(左右, 場所) で動かす。左=0（画面で右）、右=1 */
const WEAR = { jacket: '#4d86b8', pants: '#33424f', cap: '#f4f1e6', brim: C.orange, skin: '#e9b48c', hair: '#3b2c25', shoe: '#20282a', glove: '#f6f4ec' };
const pg = {};
function personGeo(A, w) {
  const key = w.jacket + w.cap + w.brim; if (pg[key]) return pg[key]; const mk = f => { const k = new Kit(A); f(k); return k.build(); }, m = { bin: 'matte' };
  const limb = (k, r0, r1, l, hex) => k.rev([[0, -l - r1 * 0.5], [r1 * 0.8, -l - r1 * 0.4], [r1, -l], [r0, 0], [r0 * 0.75, r0 * 0.6], [0, r0 * 0.75]], 0, 0, 0, hex, { seg: 10, bin: 'matte' });
  return (pg[key] = {
    body: mk(k => {
      k.ext([[-0.155, 0], [0.155, 0], [0.205, 0.40], [0.17, 0.485], [0.06, 0.515], [-0.06, 0.515], [-0.17, 0.485], [-0.205, 0.40]], 0.215, 0, 0, 0, w.jacket, { c: 0.035, bin: 'matte' });
      k.box(0.318, 0.05, 0.222, 0, 0.012, 0, '#26323c', { bin: 'matte' }); k.box(0.012, 0.40, 0.006, 0, 0.26, 0.107, '#e8edf0', { bin: 'matte', c: 0 }); k.box(0.09, 0.075, 0.006, 0.095, 0.335, 0.108, '#ffffff', { bin: 'matte', c: 0 }); k.box(0.06, 0.016, 0.004, 0.095, 0.345, 0.112, C.green, { bin: 'matte', c: 0 });
      k.cyl(0.052, 0.09, 0, 0.535, 0, w.skin, { seg: 12, bin: 'matte' });
    }),
    head: mk(k => {
      k.rev([[0, -0.118], [0.055, -0.112], [0.092, -0.075], [0.106, -0.01], [0.106, 0.05], [0.09, 0.09], [0, 0.1]], 0, 0, 0, w.skin, { seg: 16, bin: 'matte' });
      k.rev([[0.111, 0.028], [0.114, 0.04], [0.108, 0.09], [0.078, 0.128], [0.03, 0.143], [0, 0.145]], 0, 0, 0, w.cap, { seg: 18, bin: 'matte' }); k.rev([[0.1135, 0.026], [0.1165, 0.028], [0.1165, 0.052], [0.113, 0.054]], 0, 0, 0, w.brim, { seg: 18, bin: 'matte' });
      k.ext([[-0.088, 0], [0.088, 0], [0.07, 0.066], [0.035, 0.086], [-0.035, 0.086], [-0.07, 0.066]], 0.014, 0, 0.036, 0.086, w.brim, { c: 0.004, bin: 'matte', rx: Math.PI / 2 - 0.12 });
      k.box(0.196, 0.115, 0.10, 0, -0.012, -0.062, w.hair, { bin: 'matte', c: 0.03 }); for (const x of [-1, 1]) k.box(0.02, 0.07, 0.05, x * 0.101, 0.008, 0.022, w.hair, { bin: 'matte', c: 0.006 });
      for (const x of [-0.038, 0.038]) k.box(0.015, 0.028, 0.008, x, 0.0, 0.1015, '#2b2320', { bin: 'matte', c: 0.003 }); k.box(0.026, 0.006, 0.006, 0, -0.052, 0.0985, '#a8624a', { bin: 'matte', c: 0 });
      for (const x of [-1, 1]) k.box(0.02, 0.05, 0.035, x * 0.108, 0.0, 0, w.skin, { bin: 'matte', c: 0.008 });
    }),
    leg: mk(k => { limb(k, 0.082, 0.056, 0.70, w.pants); k.ext([[-0.05, 0], [0.05, 0], [0.052, 0.13], [0.03, 0.17], [-0.03, 0.17], [-0.052, 0.13]], 0.07, 0, -0.765, -0.06, w.shoe, { c: 0.016, bin: 'matte', rx: Math.PI / 2 }); }),
    up: mk(k => limb(k, 0.062, 0.047, 0.28, w.jacket)),
    fore: mk(k => { limb(k, 0.046, 0.034, 0.20, w.jacket); k.cyl(0.036, 0.03, 0, -0.21, 0, '#e8edf0', { seg: 10, bin: 'matte' }); k.box(0.062, 0.085, 0.04, 0, -0.262, 0, w.glove, { c: 0.016, bin: 'matte' }); }),
  });
}
const LU = 0.28, LF = 0.27, HIP = 0.80, SH = 0.43;
class Person {
  constructor(A, wear) {
    const g = personGeo(A, Object.assign({}, WEAR, wear)), q = k => g[k].clone(); this.g = new T.Group();
    this.hip = new T.Group(); this.hip.position.y = HIP; this.body = q('body'); this.head = q('head'); this.head.position.y = 0.665; this.hip.add(this.body, this.head); this.leg = [q('leg'), q('leg')]; this.leg.forEach((l, i) => l.position.set(i ? -0.085 : 0.085, HIP, 0));
    this.up = [q('up'), q('up')]; this.fo = [q('fore'), q('fore')]; this.g.add(this.hip, ...this.leg, ...this.up, ...this.fo); this.ln = 0; this.hand = [V(0.24, 0.78, 0.1), V(-0.24, 0.78, 0.1)]; this.pose();
  }
  /* 手の場所（体の座標）を、なめらかに近づける。k：1で即座に */
  reach(i, x, y, z, k) { const h = this.hand[i]; h.x += (x - h.x) * k; h.y += (y - h.y) * k; h.z += (z - h.z) * k; }
  rest(k) { this.reach(0, 0.23, 0.74, 0.07, k); this.reach(1, -0.23, 0.74, 0.07, k); }
  lean(v, k) { this.ln += (v - this.ln) * k; }
  look(az, el, k) { const r = this.head.rotation; r.y += (az - r.y) * k; r.x += (el - r.x) * k; }
  walk(p, a) { const s = Math.sin(p) * a; this.leg[0].rotation.x = -s; this.leg[1].rotation.x = s; this.hip.position.y = HIP - Math.abs(Math.cos(p)) * 0.0 - Math.abs(s) * 0.035; if (a > 0.05) { this.reach(0, 0.24, 0.80, 0.06 + s * 0.42, 0.5); this.reach(1, -0.24, 0.80, 0.06 - s * 0.42, 0.5); } }
  pose() {
    this.hip.rotation.x = this.ln; const c = Math.cos(this.ln), s = Math.sin(this.ln), hy = this.hip.position.y;
    for (let i = 0; i < 2; i++) {
      const sg = i ? -1 : 1, S = V(sg * 0.205, hy + SH * c, SH * s), P = this.hand[i], D = P.clone().sub(S), L = LU + LF; let d = D.length(); if (d > L * 0.999) { D.multiplyScalar(L * 0.999 / d); d = L * 0.999; } d = Math.max(d, 0.08);
      const a = (LU * LU + d * d - LF * LF) / (2 * d), h = Math.sqrt(Math.max(0, LU * LU - a * a)), n = D.clone().divideScalar(d), pole = V(sg * 0.75, -0.75, -0.55); pole.addScaledVector(n, -pole.dot(n)).normalize();
      const E = S.clone().addScaledVector(n, a).addScaledVector(pole, h), end = S.clone().add(D);
      this.up[i].position.copy(S); this.up[i].quaternion.setFromUnitVectors(DOWN, E.clone().sub(S).normalize()); this.fo[i].position.copy(E); this.fo[i].quaternion.setFromUnitVectors(DOWN, end.sub(E).normalize());
    }
  }
}

/* ================= コンベア（長さと幅を選べる。作りはPLC実験室のコンベアと同じ） ================= */
function beltTex() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); let s = 3; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  g.fillStyle = '#34433f'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#3e4f4a'; g.fillRect(0, 0, 64, 3); g.fillStyle = '#2d3a37'; for (let i = 0; i < 90; i++) g.fillRect(R() * 64, R() * 64, 2, 1); g.fillStyle = '#dfe3d6'; g.fillRect(28, 2, 3, 8); g.fillRect(28, 54, 3, 8);
  const t = new T.CanvasTexture(cv); t.wrapS = t.wrapT = T.RepeatWrapping; t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t;
}
/* k に骨組みを積み、ベルトの面を返す。x0〜x1、z=0 中心 */
function belt(k, x0, x1, o) {
  o = o || {}; const w = o.w || 0.36, TOP = DIM.belt.top, L = x1 - x0, xc = (x0 + x1) / 2, n = Math.max(2, Math.round(L / 1.15) + 1), xs = Array.from({ length: n }, (_, i) => x0 + 0.16 + (L - 0.32) * i / (n - 1));
  for (const z of [-1, 1]) { k.box(L, 0.075, 0.035, xc, TOP - 0.045, z * (w / 2 + 0.032), C.alu, { bin: 'metal' }); k.box(L, 0.016, 0.004, xc, TOP - 0.045, z * (w / 2 + 0.051), C.graph, { c: 0 }); for (const x of xs) { k.box(0.045, TOP - 0.08, 0.045, x, (TOP - 0.08) / 2 + 0.02, z * (w / 2 + 0.03), C.alu, { bin: 'metal' }); k.cyl(0.035, 0.02, x, 0.012, z * (w / 2 + 0.03), C.black); } }
  for (const x of xs) k.box(0.04, 0.04, w, x, 0.25, 0, C.alu, { bin: 'metal' }); k.box(L, 0.012, w, xc, TOP - 0.075, 0, C.graph, { c: 0 });
  if (o.motor !== 0) { const mx = x1 - 0.3; k.box(0.14, 0.12, 0.12, mx, TOP - 0.16, 0.04, C.graph); k.cyl(0.055, 0.17, mx, TOP - 0.16, 0.18, '#4d8a78', { ax: 'z' }); k.cyl(0.05, 0.03, mx, TOP - 0.16, 0.275, C.graph, { ax: 'z' }); }
  for (const x of [x0, x1]) k.cyl(0.034, w, x, TOP - 0.035, 0, C.belt, { ax: 'z', seg: 18, c: 0.004 });
  const t = beltTex(); t.repeat.set(L / 0.1, 1); const m = new T.Mesh(new T.PlaneGeometry(L, w), new T.MeshStandardMaterial({ map: t, roughness: 0.85 })); m.rotation.x = -Math.PI / 2; m.position.set(xc, TOP, 0); m.receiveShadow = true; m.userData.roll = s => { t.offset.x = -(s / 0.1) % 1; }; return m;
}

/* ================= ロボット（腕はPLC実験室のロボットセルと同じ物） ================= */
let cell = null;
class Arm {
  constructor(A) {
    cell = G.ST.robot(A); const R = DIM.robot, k = new Kit(A); this.J = cell.J; this.fing = cell.fing; this.eye = cell.eye; this.g = new T.Group(); this.J[0].position.set(0, 0, 0); this.R = R;
    k.box(0.46, 0.03, 0.46, 0, 0.015, 0, C.graph); k.box(0.30, R.ped - 0.05, 0.30, 0, R.ped / 2, 0, C.dark); k.box(0.36, 0.025, 0.36, 0, R.ped - 0.012, 0, C.graph); for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl(0.014, 0.02, x * 0.19, 0.036, z * 0.19, C.steel, { seg: 6, bin: 'metal', c: 0 });
    k.rev([[0, 0], [0.155, 0], [0.155, 0.03], [0.135, 0.05], [0.135, 0.10], [0, 0.10]], 0, R.ped, 0, C.graph, { seg: 28 }); k.box(0.12, 0.07, 0.07, 0.02, R.ped + 0.05, -0.15, C.graph); this.g.add(k.build(), this.J[0]);
    this.q = null; this.tip = V(0, 0, 0); this.to(0.45, 1.2, 0, 0, 1); this.hand(1);
  }
  /* 手先を、台の中心から見た (x, y, z) へ。k：近づける割合 */
  to(x, y, z, yaw, k) {
    const p = this.tip; if (k >= 1) p.set(x, y, z); else { p.x += (x - p.x) * k; p.y += (y - p.y) * k; p.z += (z - p.z) * k; } const t = ik(p.x + this.R.x, p.y, p.z + this.R.z, yaw || 0); if (!this.q) this.q = t.slice(); else t.forEach((v, i) => { if (i === 0 || i === 5) { const d = ((v - this.q[i] + Math.PI * 3) % (Math.PI * 2)) - Math.PI; this.q[i] += d; } else this.q[i] = v; });
    const q = this.q, J = this.J; J[0].rotation.y = q[0]; J[1].rotation.z = q[1]; J[2].rotation.z = q[2]; J[3].rotation.x = q[3]; J[4].rotation.z = q[4]; J[5].rotation.x = q[5];
  }
  hand(open) { const p = 0.067 + 0.03 * open; this.fing[0].position.z = -p; this.fing[1].position.z = p; }
}
/* 掃除したパレット（ロボットセルの物） */
const pallet = A => { if (!cell) cell = G.ST.robot(A); const p = cell.pal.clone(); p.position.set(0, 0, 0); return p; };

/* ================= 積層信号灯 ================= */
function tower(A, o) {
  o = o || {}; const g = new T.Group(), k = new Kit(A), y = o.y || 1.5; k.cyl(0.016, y, 0, y / 2, 0, C.steel, { bin: 'metal', seg: 10 }); k.cyl(0.06, 0.02, 0, 0.01, 0, C.graph); k.cyl(0.056, 0.024, 0, y + 0.012, 0, C.graph); k.cyl(0.05, 0.02, 0, y + 0.382, 0, C.graph); g.add(k.build());
  const L = [['#25d673', 0], ['#ffce36', 1], ['#ff4034', 2]].map(([h, i]) => { const l = new Lamp(lathe([[0, 0], [0.05, 0], [0.05, 0.108], [0, 0.108]], 22), h, 0.62); l.at(0, y + 0.027 + i * 0.116, 0); g.add(l.mesh); if (l.h) l.h.position.y = 0.054; return l; });
  return { g, set: n => L.map((l, i) => l.set(i === n ? 1 : 0)).some(Boolean) };
}

/* ================= 段ボール箱 ================= */
function carton(k, w, h, d, x, y, z, o) { o = o || {}; k.box(w, h, d, x, y + h / 2, z, o.hex || '#c79a66', { c: 0.006, bin: 'matte' }); k.box(0.05, 0.003, d + 0.002, x, y + h + 0.0005, z, '#e2c596', { c: 0, bin: 'matte' }); k.box(0.05, h * 0.32, 0.003, x, y + h * 0.84, z + d / 2 + 0.0005, '#e2c596', { c: 0, bin: 'matte' }); if (o.mark) k.box(w * 0.34, h * 0.3, 0.003, x - w * 0.22, y + h * 0.36, z + d / 2 + 0.0005, o.mark, { c: 0, bin: 'matte' }); }

/* 動かない部品の集まりを、素材ごとに1つのメッシュへまとめる（描画の回数を減らす） */
function bake(g, o) {
  o = o || {}; g.updateMatrixWorld(true); const inv = new T.Matrix4().copy(g.matrixWorld).invert(), by = new Map(); g.traverse(m => { if (!m.isMesh) return; const q = m.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv, m.matrixWorld)); if (!by.has(m.material)) by.set(m.material, []); by.get(m.material).push(q); });
  const out = new T.Group(); by.forEach((L, mat) => { const geo = new T.BufferGeometry(); for (const a of Object.keys(L[0].attributes)) { const f = new Float32Array(L.reduce((n, q) => n + q.attributes[a].array.length, 0)); let i = 0; L.forEach(q => { f.set(q.attributes[a].array, i); i += q.attributes[a].array.length; }); geo.setAttribute(a, new T.BufferAttribute(f, L[0].attributes[a].itemSize)); } const m = new T.Mesh(geo, mat); m.castShadow = o.cast !== false && mat !== MAT.glow && mat !== MAT.glass; m.receiveShadow = true; out.add(m); }); return out;
}
G.PARTS = { bake, Person, WEAR, belt, beltTex, Arm, pallet, tower, carton };
})(window);
