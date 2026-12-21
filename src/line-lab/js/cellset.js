/* U字ライン：機械の台数・場所・受け持ちを変えられる。作業者は、決まった道を歩いて回る */
(function (G) {
'use strict';
const T = G.THREE, { Kit, lin } = G.KIT, { C, base, touch, Lamp } = G.ST, { Person, bake } = G.PARTS, { HZ, tk } = G.SIM, { lathe } = G.KIT;
const WHO = ['#2f74d8', '#f0641f', '#22a45d'], KIND = ['旋盤', '穴あけ', 'ねじ切り', '面取り', '洗浄', '検査'];
const ease = u => (u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u));
/* 加工の進み具合が見える、軸の部品 */
function piece(k, n, x, y, z) { const h = '#b7c0bd'; k.cyl(0.034, 0.11, x, y, z, h, { bin: 'metal', seg: 16, ax: 'x' }); if (n > 0) k.cyl(0.024, 0.07, x + 0.08, y, z, h, { bin: 'metal', seg: 14, ax: 'x' }); if (n > 1) k.cyl(0.009, 0.004, x - 0.056, y, z, C.black, { ax: 'x', seg: 10, c: 0 }); if (n > 2) for (let i = 0; i < 3; i++) k.cyl(0.027, 0.006, x + 0.055 + i * 0.016, y, z, '#8d9793', { ax: 'x', seg: 14, c: 0 }); if (n > 3) k.cyl(0.03, 0.008, x + 0.118, y, z, '#dfe6e3', { ax: 'x', seg: 14, c: 0 }); }
function machine(A, i) {
  const g = new T.Group(), k = new Kit(A), top = ['#2f7f6a', '#3c78a8', '#59676a', '#4d8a78', '#3c78a8', '#7a55a8'][i];
  k.box(0.62, 0.08, 0.50, 0, 0.04, 0, C.graph); k.box(0.60, 0.72, 0.48, 0, 0.44, 0, C.beige, { c: 0.014 }); k.box(0.60, 0.56, 0.26, 0, 1.08, -0.11, C.beige, { c: 0.014 }); k.box(0.60, 0.10, 0.48, 0, 1.40, 0, top, { c: 0.014 }); k.box(0.605, 0.03, 0.485, 0, 0.80, 0, top, { c: 0.004 });
  for (const x of [-1, 1]) k.box(0.03, 0.56, 0.22, x * 0.285, 1.08, 0.13, C.beige, { c: 0.006 }); k.box(0.54, 0.02, 0.22, 0, 0.83, 0.13, C.graph, { c: 0 }); k.box(0.14, 0.10, 0.10, -0.17, 0.93, 0.08, C.steel, { bin: 'metal' });
  k.label(0.36, 0.085, 0, 1.40, 0.2415, KIND[i], { dpm: 420 }); k.box(0.12, 0.16, 0.015, 0.215, 0.58, 0.243, C.dark); k.cyl(0.018, 0.02, 0.215, 0.61, 0.255, C.green, { ax: 'z', seg: 14 }); k.cyl(0.018, 0.02, 0.215, 0.55, 0.255, C.red, { ax: 'z', seg: 14 }); k.label(0.17, 0.15, -0.17, 0.58, 0.2425, String(i + 1), { dpm: 420, size: 0.9 });
  g.add(bake((() => { const q = new T.Group(); q.add(k.build()); return q; })()));
  const tool = new T.Group(), t = new Kit(A); if (i === 5) { t.box(0.16, 0.05, 0.12, 0, 0.1, 0, '#7a55a8'); t.box(0.1, 0.008, 0.08, 0, 0.07, 0, '#fffbe6', { bin: 'glow', c: 0 }); } else if (i === 4) { for (const x of [-0.06, 0, 0.06]) t.cyl(0.01, 0.12, x, 0.08, 0, '#7fb8dd', { seg: 8 }); } else { t.cyl(0.04, 0.14, 0, 0.13, 0, C.graph, { seg: 16 }); t.cyl(0.012, 0.10, 0, 0.02, 0, C.steel, { seg: 10, bin: 'metal' }); } tool.add(t.build({ cast: false })); tool.position.set(0.06, 1.06, 0.1); g.add(tool);
  const door = new T.Group(), d = new Kit(A); d.box(0.54, 0.36, 0.012, 0, 0, 0, '#cfe6ea', { bin: 'glass', c: 0 }); d.box(0.54, 0.025, 0.02, 0, -0.18, 0, C.graph, { c: 0 }); d.box(0.54, 0.025, 0.02, 0, 0.18, 0, C.graph, { c: 0 }); d.box(0.14, 0.02, 0.03, 0, -0.13, 0.018, C.alu, { bin: 'metal' }); door.add(d.build({ cast: false })); door.position.set(0, 1.04, 0.245); g.add(door);
  const lamp = new Lamp(lathe([[0, 0], [0.04, 0], [0.04, 0.09], [0.03, 0.1], [0, 0.1]], 18), '#25d673', 0.4); lamp.at(0.22, 1.45, -0.05); g.add(lamp.mesh);
  const w = [0, 1].map(v => { const q = new Kit(A); piece(q, i - 1 + v, 0, 0, 0); const m = new T.Group(); m.add(q.build()); m.position.set(0.02, 0.93, 0.1); g.add(m); return m; });
  return { g, tool, door, lamp, w, d: 0 };
}
class CellSet {
  constructor(A) {
    this.A = A; const s = this.s = base('cell', 'U字ライン'); this.g = s.g; this.m = Array.from({ length: 6 }, (_, i) => { const m = machine(A, i); this.g.add(m.g); return m; }); this.man = WHO.map((h, i) => { const p = new Person(A, { jacket: ['#4d86b8', '#d9773c', '#4f9a6b'][i], brim: h }); this.g.add(p.g); return p; });
    this.path = []; this.t = 0; s.pin = [0, 0.12, 1.5]; s.size = null; s.focus = () => (this.row ? { t: [0, 0.78, -0.2], az: 0, el: 30, w: this.n * 0.86 + 1.5, h: 2.1 } : { t: [0, 0.66, 0.12], az: 0, el: 50, w: 3.3, h: 3.0 }); s.sub = { wide: { t: [0, 0.6, 0.1], az: -24, el: 34, w: 3.6, h: 2.4 } }; this.tp = touch(s, s.g, 2.9, 1.5, 2.5, 0, 0.75, 0);
    const k = new Kit(A); k.box(0.34, 0.5, 0.28, 0, 0.25, 0, C.blue, { c: 0.01 }); for (let i = 0; i < 5; i++) piece(k, 0, -0.06 + (i % 2) * 0.09, 0.55 + (i >> 1) * 0.05, -0.06 + (i % 3) * 0.06); k.label(0.24, 0.08, 0, 0.36, 0.1415, '材料', { dpm: 420 }); this.inb = new T.Group(); this.inb.add(k.build()); this.g.add(this.inb);
    const q = new Kit(A); q.box(0.34, 0.5, 0.28, 0, 0.25, 0, C.green, { c: 0.01 }); for (let i = 0; i < 5; i++) piece(q, 4, -0.06 + (i % 2) * 0.09, 0.55 + (i >> 1) * 0.05, -0.06 + (i % 3) * 0.06); q.label(0.24, 0.08, 0, 0.36, 0.1415, '完成', { dpm: 420 }); this.outb = new T.Group(); this.outb.add(q.build()); this.g.add(this.outb);
    this.held = this.man.map(p => { const q = new Kit(A); piece(q, 3, 0, 0, 0); const m = new T.Group(); m.add(q.build({ cast: false })); p.g.add(m); return m; });
  }
  setup(c) {
    this.c = c; const n = c.m.length; this.row = c.m.every(m => m.z === c.m[0].z); this.n = n;
    this.m.forEach((m, i) => { m.g.visible = i < n; if (i >= n) return; const q = c.m[i]; m.tx = q.x; m.tz = q.z; m.ry = this.row ? 0 : Math.abs(q.x) > 0.7 ? (q.x < 0 ? Math.PI / 2 : -Math.PI / 2) : 0; if (m.x == null || !this.live) { m.x = m.tx; m.z = m.tz; m.r = m.ry; } });
    const f = c.m[0], l = c.m[n - 1], side = q => (this.row ? [q.x + (q === f ? -0.55 : 0.55), q.z] : [q.x * 1.02, q.z + 0.43]); const [ax, az] = side(f), [bx, bz] = side(l); this.inb.position.set(ax, 0, az); this.outb.position.set(bx, 0, bz); this.inb.visible = this.outb.visible = true;
    this.man.forEach((p, i) => { const r = c.w[i]; p.g.visible = !!(r && r.length); p.on = p.g.visible; if (p.on) { const [x, z] = this.stand(r[0]); if (p.x == null) { p.x = x; p.z = z; p.r = 0; } } }); this.paths(); this.live = 1;
  }
  /* 機械の前の、立つ場所 */
  stand(i) { const q = this.c.m[i], d = 0.50; if (this.row) return [q.x, q.z + d]; return Math.abs(q.x) > 0.7 ? [q.x + (q.x < 0 ? d : -d), q.z] : [q.x, q.z + d]; }
  face(i) { const q = this.c.m[i]; if (this.row) return Math.PI; return Math.abs(q.x) > 0.7 ? (q.x < 0 ? -Math.PI / 2 : Math.PI / 2) : Math.PI; }
  /* 歩く道を、床の線で示す */
  paths() {
    this.path.forEach(m => { this.g.remove(m); m.geometry.dispose(); m.material.dispose(); }); this.path = [];
    this.c.w.forEach((r, w) => {
      if (!r.length) return; const pos = [], off = (w - 0.5) * 0.07, W = 0.045, quad = (a, b, c, d, y) => pos.push(a[0], y, a[1], b[0], y, b[1], c[0], y, c[1], a[0], y, a[1], c[0], y, c[1], d[0], y, d[1]), y = 0.012 + w * 0.002;
      r.forEach((i, k) => { const a = this.stand(i), b = this.stand(r[(k + 1) % r.length]), p = [a[0] + off, a[1] + off], q = [b[0] + off, b[1] + off], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz); for (let t = 0; t < 14; t++) { const u = t / 14 * Math.PI * 2, v = (t + 1) / 14 * Math.PI * 2, R = 0.11; pos.push(p[0], y, p[1], p[0] + Math.cos(v) * R, y, p[1] + Math.sin(v) * R, p[0] + Math.cos(u) * R, y, p[1] + Math.sin(u) * R); } if (L < 0.05) return; const ux = dx / L, uz = dz / L, nx = -uz * W / 2, nz = ux * W / 2; quad([p[0] + nx, p[1] + nz], [q[0] + nx, q[1] + nz], [q[0] - nx, q[1] - nz], [p[0] - nx, p[1] - nz], y); const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, s = 0.075; pos.push(mx + ux * s, y + 0.001, mz + uz * s, mx - ux * s + uz * s, y + 0.001, mz - uz * s - ux * s, mx - ux * s - uz * s, y + 0.001, mz - uz * s + ux * s); });
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: lin(WHO[w]), side: T.DoubleSide, toneMapped: false })); m.renderOrder = 2; this.g.add(m); this.path.push(m);
    });
  }
  draw(sim, dt, sp, fr) {
    this.t += dt; const kb = 1 - Math.exp(-dt * 10), km = 1 - Math.exp(-dt * 7), fast = sp > 40;
    this.m.forEach((m, i) => {
      if (i >= this.n) return; const S = sim.m[i], run = S.busy > 0, w = sim.w.find(q => q.s === 'hand' && q.r[q.k] === i); m.x += (m.tx - m.x) * km; m.z += (m.tz - m.z) * km; let dr = ((m.ry - m.r + Math.PI * 3) % (Math.PI * 2)) - Math.PI; m.r += dr * km; const mv = Math.hypot(m.tx - m.x, m.tz - m.z); m.g.position.set(m.x, Math.min(0.12, mv * 0.5), m.z); m.g.rotation.y = m.r;
      m.d += ((w ? 1 : 0) - m.d) * kb; m.door.position.y = 1.04 + m.d * 0.27; m.lamp.set(run ? 1 : 0); m.tool.position.y = 1.06 - (run ? 0.055 + 0.03 * Math.sin(this.t * 9 + i) : 0); m.tool.children[0].rotation.y = run && i < 4 ? this.t * 22 : 0; m.w[0].visible = run; m.w[1].visible = !run && !!S.part;
    });
    sim.w.forEach((w, i) => {
      const p = this.man[i]; if (!p.on) return; const at = w.r[w.k], a = this.stand(at); let x = a[0], z = a[1], r = this.face(at), wk = 0;
      if (w.s === 'walk') { const b = this.stand(w.r[(w.k + 1) % w.r.length]), u = Math.min(1, (w.p + fr) / w.len); x += (b[0] - x) * u; z += (b[1] - z) * u; if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.02) r = Math.atan2(b[0] - a[0], b[1] - a[1]); wk = 1; }
      const kk = fast ? 1 - Math.exp(-dt * 30) : 1 - Math.exp(-dt * 16); p.x += (x - p.x) * kk; p.z += (z - p.z) * kk; let dr = ((r - p.r + Math.PI * 5) % (Math.PI * 2)) - Math.PI; p.r += dr * (1 - Math.exp(-dt * 12)); p.g.position.set(p.x, 0, p.z); p.g.rotation.y = p.r;
      if (wk) { p.walk(this.t * 9, 0.42); p.lean(0.05, kb); p.look(0, 0.1, kb); } else { p.walk(0, 0); if (w.s === 'hand') { const t = this.t * 8; p.reach(0, 0.10 + Math.sin(t) * 0.03, 0.98 + Math.cos(t * 0.8) * 0.03, 0.44, kb * 1.6); p.reach(1, -0.10, 0.97 + Math.sin(t * 0.7) * 0.02, 0.43, kb * 1.6); p.lean(0.14, kb); p.look(0, 0.4, kb); } else { p.reach(0, 0.19, 0.86, 0.16, kb); p.reach(1, -0.19, 0.86, 0.16, kb); p.lean(0, kb); p.look(Math.sin(this.t * 0.9) * 0.4, 0.1, kb); } }
      p.pose(); const h = this.held[i]; h.visible = !!w.hand && wk === 1; if (h.visible) h.position.copy(p.hand[0]).add(new T.Vector3(0, 0.02, 0.05));
    });
  }
}
G.CellSet = CellSet; G.WHO = WHO;
})(window);
