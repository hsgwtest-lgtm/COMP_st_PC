/* 製品（小型プリンター）と、その部品。作業が1つ終わるごとに、部品が1つ増える。同じ部品はまとめて1回で描く */
(function (G) {
'use strict';
const T = G.THREE, { Kit, MAT, lin } = G.KIT, { C } = G.ST, { EL, ORD } = G.SIM;
const B = { bin: 'satin' }, M = { bin: 'satin', c: 0 };
/* 原点は、ベルトの上・製品の底の中心。幅0.30 高さ0.22 奥行0.26 */
const PART = {
  base(k) { k.box(0.30, 0.03, 0.26, 0, 0.022, 0, '#59686c', B); for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(0.04, 0.01, 0.04, x * 0.12, 0.004, z * 0.1, C.black, M); k.box(0.27, 0.012, 0.23, 0, 0.04, 0, '#46545a', M); },
  motor(k) { k.cyl(0.04, 0.075, -0.09, 0.09, -0.05, EL.motor[2], { seg: 18 }); k.cyl(0.015, 0.02, -0.09, 0.137, -0.05, C.steel, { seg: 10 }); k.box(0.095, 0.012, 0.095, -0.09, 0.052, -0.05, C.orange2, M); },
  board(k) { k.box(0.13, 0.01, 0.12, 0.07, 0.055, -0.05, EL.board[2], M); k.box(0.035, 0.016, 0.035, 0.055, 0.067, -0.06, C.black, M); k.box(0.02, 0.014, 0.05, 0.11, 0.066, -0.045, '#e8e6da', M); k.box(0.012, 0.026, 0.012, 0.09, 0.072, -0.09, C.amber, M); },
  roller(k) { k.cyl(0.028, 0.25, 0, 0.085, 0.065, EL.roller[2], { ax: 'x', seg: 18 }); for (const x of [-1, 1]) k.box(0.012, 0.07, 0.05, x * 0.132, 0.075, 0.065, C.steel, M); },
  cable(k) { k.pipe([[-0.06, 0.12, -0.03], [-0.02, 0.15, 0.0], [0.04, 0.13, -0.01], [0.10, 0.08, -0.03]], 0.009, EL.cable[2], { seg: 6, n: 14, bin: 'satin' }); k.pipe([[-0.07, 0.11, -0.01], [-0.02, 0.135, 0.025], [0.05, 0.115, 0.015], [0.11, 0.08, -0.06]], 0.007, '#d7332a', { seg: 5, n: 14, bin: 'satin' }); },
  tray(k) { k.box(0.22, 0.014, 0.12, 0, 0.05, 0.165, EL.tray[2], B); for (const x of [-1, 1]) k.box(0.012, 0.035, 0.12, x * 0.107, 0.062, 0.165, EL.tray[2], M); k.box(0.17, 0.006, 0.09, 0, 0.061, 0.165, '#ffffff', M); },
  cover(k) { k.ext([[-0.13, 0.04], [0.13, 0.04], [0.13, 0.135], [0.075, 0.205], [-0.13, 0.205]], 0.30, 0, 0, 0, '#f6f4ea', { ry: -Math.PI / 2, c: 0.014, bin: 'satin' }); k.box(0.21, 0.03, 0.006, 0, 0.088, 0.1305, C.black, M); k.box(0.20, 0.005, 0.10, 0, 0.207, -0.055, '#d9d6c8', M); },
  screw(k) { for (const x of [-1, 1]) for (const z of [0.045, -0.105]) k.cyl(0.011, 0.01, x * 0.128, 0.207, z, '#7c8784', { seg: 8, c: 0 }); for (const x of [-1, 1]) k.cyl(0.010, 0.008, x * 0.1505, 0.08, 0.06, '#7c8784', { ax: 'x', seg: 8, c: 0 }); },
  panel(k) { k.push(0.065, 0.172, 0.104, 0.67); k.box(0.12, 0.066, 0.014, 0, 0, 0, EL.panel[2], { c: 0.004 }); k.box(0.062, 0.042, 0.004, -0.02, 0.002, 0.008, '#9fd8f2', M); for (const y of [-0.014, 0.014]) k.box(0.02, 0.014, 0.006, 0.037, y, 0.009, y > 0 ? '#3fe08a' : C.orange, M); k.pop(); },
  label(k) { k.push(-0.085, 0.172, 0.1035, 0.67); k.box(0.10, 0.03, 0.006, 0, 0, 0, EL.label[2], M); k.box(0.066, 0.008, 0.003, 0, 0, 0.004, '#ffffff', M); k.pop(); },
  test(k) { k.box(0.17, 0.10, 0.003, 0, 0.245, -0.075, '#ffffff', { c: 0, rx: -0.2 }); for (let i = 0; i < 3; i++) k.box(0.12 - i * 0.02, 0.007, 0.002, -0.01 * i, 0.27 - i * 0.02, -0.0775, [EL.test[2], '#8b9691', '#8b9691'][i], { c: 0, rx: -0.2 }); },
  box(k) { G.PARTS.carton(k, 0.34, 0.27, 0.32, 0, 0, 0.01, { mark: EL.box ? '#1c6650' : '' }); k.box(0.12, 0.06, 0.002, 0.08, 0.1, 0.1715, '#ffffff', M); k.box(0.07, 0.03, 0.003, 0.08, 0.1, 0.172, '#59686c', M); }
};
const HIDE = {};      // 箱に入ったら、中の部品は描かない
class Goods {
  constructor(par, A, cap) {
    this.mc = MAT.satin.clone(); this.mb = MAT.matte.clone();      // 品種ごとに色を変える部品。同じ素材を使い回すと、色の指定が効かない
    this.n = cap || 90; this.m = {}; this.c = {}; this.o = new T.Object3D(); this.white = new T.Color(1, 1, 1); this.ty = { A: lin('#9cc3f5'), B: lin('#f9ad7c'), C: lin('#8fd8ab') };
    for (const kind of ORD) { const k = new Kit(A); PART[kind](k); const grp = k.build(), g = this.join(grp), m = new T.InstancedMesh(g, kind === 'box' ? this.mb : kind === 'cover' ? this.mc : MAT.satin, this.n); m.castShadow = kind !== 'screw' && kind !== 'label'; m.receiveShadow = true; m.frustumCulled = false; if (kind === 'cover' || kind === 'box') { for (let i = 0; i < this.n; i++) m.setColorAt(i, this.white); } m.count = 0; par.add(m); this.m[kind] = m; this.c[kind] = 0; }
  }
  theme() { this.mc.envMapIntensity = MAT.satin.envMapIntensity; this.mb.envMapIntensity = MAT.matte.envMapIntensity; }
  join(grp) { const L = grp.children.map(c => c.geometry); if (L.length === 1) return L[0]; const g = new T.BufferGeometry(); for (const a of ['position', 'normal', 'color']) { const n = L.reduce((s, q) => s + q.attributes[a].array.length, 0), f = new Float32Array(n); let o = 0; L.forEach(q => { f.set(q.attributes[a].array, o); o += q.attributes[a].array.length; }); g.setAttribute(a, new T.BufferAttribute(f, 3)); } return g; }
  begin() { for (const k in this.c) this.c[k] = 0; }
  /* 部品を1つ置く */
  part(kind, x, y, z, ry, s, ty) { const i = this.c[kind]; if (i >= this.n) return; const o = this.o, m = this.m[kind]; o.position.set(x, y, z); o.rotation.set(0, ry || 0, 0); o.scale.setScalar(s || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (m.instanceColor) m.setColorAt(i, this.ty[ty] || this.white); this.c[kind] = i + 1; }
  /* 製品を1つ置く。kinds：ついている部品の名前 */
  put(kinds, x, y, z, ry, ty) { if (kinds.includes('box')) return this.part('box', x, y, z, ry, 1, ty); for (const k of kinds) this.part(k, x, y, z, ry, 1, ty); }
  end() { for (const k in this.m) { const m = this.m[k]; if (m.count || this.c[k]) { m.count = this.c[k]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } m.visible = m.count > 0; } }
}
/* 部品箱：作業の色の箱に、その部品が入っている */
function bin(A, kind) {
  const k = new Kit(A), h = EL[kind][2], w = 0.142, d = 0.15; k.box(w, 0.008, d, 0, 0.006, 0, h, M); for (const x of [-1, 1]) k.box(0.008, 0.075, d, x * (w / 2 - 0.004), 0.04, 0, h, M); k.box(w, 0.052, 0.008, 0, 0.03, d / 2 - 0.004, h, M); k.box(w, 0.088, 0.008, 0, 0.046, -d / 2 + 0.004, h, M);
  const p = new Kit(A), s = { base: 0.36, motor: 0.8, board: 0.8, roller: 0.42, cable: 0.62, tray: 0.46, cover: 0.36, screw: 0.4, panel: 0.85, label: 1.1, test: 0.6, box: 0.33 }[kind], g = new T.Group(), q = [];
  PART[kind](p); const grp = p.build(); grp.updateMatrixWorld(); const bb = new T.Box3().setFromObject(grp), c = bb.getCenter(new T.Vector3()); for (const [x, y, z, r] of [[-0.028, 0.042, 0.02, 0.3], [0.03, 0.044, -0.018, -0.5], [0.0, 0.066, 0.0, 0.9]]) { const t = grp.clone(); t.position.set(x, y, z).sub(c.clone().multiplyScalar(s).applyAxisAngle(new T.Vector3(0, 1, 0), r)); t.rotation.y = r; t.scale.setScalar(s); q.push(t); }
  g.add(k.build(), ...q); return G.PARTS.bake(g, { cast: false });
}
G.GOODS = { PART, Goods, bin, W: 0.30, H: 0.22 };
})(window);
