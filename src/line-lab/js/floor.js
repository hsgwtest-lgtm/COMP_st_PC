/* 工場：PLC実験室と同じ部屋に、組立ライン・U字ライン・プレスと店・出荷場を並べる。ホームでは全部が動き、パズルではその場へ寄る */
(function (G) {
'use strict';
const T = G.THREE, { Kit, lin, plate } = G.KIT, S = G.ST, { C, base, touch, mesh } = S, { Arm, carton, bake } = G.PARTS, { Flow, Cell, Pull, HZ } = G.SIM, Z = G.PUZ;
const HOME = { t: [0.02, 0.42, -0.42], az: -9, el: 43, w: 6.8, h: 7.2, wide: { az: -20, el: 31, w: 9.0, h: 6.5, t: [0.15, 0.36, 0.30] } };
const LX = -0.78, LZ = 0.12;                 // ホームでの組立ラインの場所
const HIDE = { line: ['shop', 'cell', 'pc', 'ship', 'cab', 'board', 'shelf'], cell: ['pc', 'line', 'ship', 'shop'], shop: ['line', 'cell', 'pc', 'ship', 'board', 'shelf', 'cab'], board: ['line', 'shop', 'cell', 'pc', 'ship'], shelf: ['line', 'shop', 'cell', 'pc', 'ship'], cab: ['line', 'shop', 'cell', 'pc', 'ship'], ship: ['cell', 'pc'], pc: ['cell', 'ship', 'line', 'shop'] };

/* ================= 出荷場：ロボットが箱をパレットに積む ================= */
class Ship {
  constructor(A) {
    const s = this.s = base('ship', '出荷場'), k = new Kit(A); this.g = s.g; this.arm = new Arm(A); this.g.add(this.arm.g); this.q = []; this.n = 0; this.ph = 0; this.st = 'wait'; this.p = [0.62, 1.2, 0.1];
    /* パレット（PLC実験室の木製パレットと同じ作り。箱が4つ並ぶ大きさ） */
    const px = this.px = 0.06, pz = this.pz = 0.86; for (const z of [-0.30, 0, 0.30]) k.box(0.80, 0.022, 0.15, px, 0.085, pz + z, C.wood, { bin: 'matte' }); for (const x of [-0.34, 0, 0.34]) k.box(0.08, 0.07, 0.76, px + x, 0.038, pz, '#b08654', { bin: 'matte' });
    for (let i = 0; i < 4; i++) for (const a of [-1, 1]) for (const b of [-1, 1]) if (i < 1) { k.box(0.16, 0.004, 0.035, px + a * 0.44, 0.003, pz + b * 0.52, C.yellow, { c: 0, bin: 'matte' }); k.box(0.035, 0.004, 0.16, px + a * 0.50, 0.003, pz + b * 0.46, C.yellow, { c: 0, bin: 'matte' }); }
    this.g.add(bake((() => { const q = new T.Group(); q.add(k.build()); return q; })()));
    this.box = Array.from({ length: 13 }, () => { const b = new Kit(A); carton(b, 0.34, 0.27, 0.32, 0, 0, 0, { mark: '#1c6650' }); const m = bake((() => { const q = new T.Group(); q.add(b.build()); return q; })()); m.visible = false; this.g.add(m); return m; }); this.hold = this.box[12];
    s.pin = [0.05, 1.72, 0.1]; s.size = null; s.focus = { t: [0.05, 0.72, 0.45], az: -20, el: 24, w: 2.4, h: 1.9 }; touch(s, s.g, 1.25, 1.6, 1.7, 0.05, 0.8, 0.45);
  }
  at(i) { return [this.px + (i % 2 ? 0.18 : -0.18), 0.096 + Math.floor(i / 4) * 0.272, this.pz + ((i >> 1) % 2 ? 0.17 : -0.17)]; }
  arrive() { if (this.q.length < 2) this.q.push(1); }
  draw(dt, src) {
    const a = this.arm, go = (x, y, z, v) => { const d = Math.hypot(x - this.p[0], y - this.p[1], z - this.p[2]), s = Math.min(d, dt * v); if (d > 1e-4) { this.p[0] += (x - this.p[0]) / d * s; this.p[1] += (y - this.p[1]) / d * s; this.p[2] += (z - this.p[2]) / d * s; } return d < 0.012; }, [sx, sy, sz] = src, H = 0.27; let open = 1;
    const t = this.at(this.n % 12), up = 1.32; if (this.st === 'wait') { go(sx, sy + H + 0.22, sz, 1.6); if (this.q.length) this.st = 'down'; } else if (this.st === 'down') { if (go(sx, sy + H - 0.04, sz, 1.1)) { this.st = 'lift'; this.q.shift(); } } else { open = 0; if (this.st === 'lift') { if (go(sx, up, sz, 1.5)) this.st = 'move'; } else if (this.st === 'move') { if (go(t[0], up, t[2], 1.7)) this.st = 'put'; } else if (this.st === 'put') { if (go(t[0], t[1] + H - 0.04, t[2], 1.2)) { const b = this.box[this.n % 12]; b.position.set(...t); b.visible = true; this.n++; this.st = 'back'; } } else { open = 1; if (go(t[0], up, t[2], 1.8)) { this.st = 'wait'; if (this.n % 12 === 0) this.box.forEach((b, i) => { if (i < 12) b.visible = false; }); } } }
    a.to(this.p[0], this.p[1], this.p[2], 0, 1); a.hand(open); a.eye.set(1); const car = this.st === 'lift' || this.st === 'move' || this.st === 'put'; this.hold.visible = car || (this.q.length > 0 && this.st !== 'wait'); if (car) this.hold.position.set(this.p[0], this.p[1] - H + 0.04, this.p[2]); else this.hold.position.set(sx, sy, sz); this.wait = this.q.length;
  }
}

/* ================= 工場 ================= */
class Floor {
  constructor(canvas) {
    const w = this.w = new G.World(canvas, { home: HOME, hide: HIDE, zone: false, theme: () => this.line && this.line.goods.theme() }), A = w.atlas;
    this.line = new G.LineSet(A); this.cell = new G.CellSet(A); this.shop = new G.ShopSet(A); this.ship = new Ship(A);
    w.put(S.cabinet(A), -2.35, -3.22, 0, [[-2.35, -3.2, 1.25, 0.5]]); w.put(S.board(A), 0.05, G.ROOM.WZ, 0); w.put(S.shelf(A), 2.55, G.ROOM.WZ + 0.2, 0, [[2.55, -3.3, 1.1, 0.4]]); w.put(S.desk(A), 2.12, 2.42, -8, [[2.12, 2.42, 1.15, 0.6, -0.14], [2.02, 3.02, 0.45, 0.45]]);
    w.put(this.line.s, LX, LZ, 0); w.put(this.cell.s, -1.62, 2.16, 0, [[-1.62, 1.44, 1.7, 0.6], [-2.58, 2.54, 0.6, 1.4], [-0.66, 2.54, 0.6, 1.4]]); w.put(this.shop.s, 0.32, -1.82, 0, [[-1.23, -1.97, 1.25, 1.0], [1.32, -2.2, 1.3, 0.9], [-2.43, -2.07, 0.8, 0.6]]); w.put(this.ship.s, 2.36, -0.62, 0, [[2.42, 0.24, 0.9, 0.85], [2.36, -0.62, 0.5, 0.5]]);
    /* 床の区画線：工場を4つの区域に分ける */
    const k = new Kit(A), ln = (W, D, x, z) => k.box(W, 0.004, D, x, 0.003, z, '#f2efe2', { c: 0, bin: 'matte' }); ln(9.6, 0.06, 0, -1.02); ln(9.6, 0.06, 0, 1.08); ln(0.06, 2.45, 0.55, 2.33); ln(9.6, 0.06, 0, 3.56); for (const x of [-3.42, 3.42]) ln(0.06, 4.6, x, 1.28);
    for (let i = 0; i < 14; i++) k.box(0.1, 0.005, 0.09, 1.82 + i * 0.1, 0.0035, 0.80, i % 2 ? '#20292a' : C.yellow, { c: 0, bin: 'matte' }); w.scene.add(k.build());
    this.line.onExit = () => { if (this.mode === 'home') this.ship.arrive(); }; this.mode = ''; this.acc = [0, 0, 0]; this.home(); w.ready();
  }
  /* ホーム：見本のラインを流す */
  home() {
    if (this.mode === 'home') return; this.mode = 'home'; const m = Z.by('4-1'), c = Z.conf(m, Z.init(m, m.ans)); this.line.s.g.position.x = LX; this.line.setup(c, { tail: 0.92, head: 0.72, pitch: 1.03, wall: [-0.12 - LX, 2.73, G.ROOM.WZ + 0.09 - LZ] }); this.line.setGate(null); this.sl = new Flow(c); for (let i = 0; i < 5 * 220; i++) this.sl.step(); this.line.board({ a: ['目標', '100', '個/時'], b: ['いま', '100', '個/時'], c: ['タクト', '36', '秒'], ok: 1 });
    const q = Z.by('8-2'), d = Z.conf(q, Z.init(q, q.ans)); this.cell.live = 0; this.cell.setup(d); this.sc = new Cell(d); for (let i = 0; i < 5 * 100; i++) this.sc.step();
    const p = Z.by('11-2'), e = Z.conf(p, Z.init(p, { K: { A: 5, B: 4, C: 3 } })); this.shop.setup(e); this.sp = new Pull(e); for (let i = 0; i < 5 * 900; i++) this.sp.step(); this.sp.ev.length = 0; this.w.picks && this.w.scan();
  }
  run(i, sim, dt, sp) { this.acc[i] += dt * sp * HZ; let n = 0; while (this.acc[i] >= 1 && n++ < 4000) { this.acc[i]--; sim.step(); } return this.acc[i]; }
  /* ホームの1コマ */
  tick(dt) {
    if (this.mode !== 'home') return; const st = this.w.st, v = id => st[id].g.visible; if (v('line') || v('ship')) { const f = this.run(0, this.sl, dt, 8); if (v('line')) this.line.draw(this.sl, dt, 8, f); const L = this.line, o = this.ship.g.position; this.ship.draw(dt, [LX + L.X1 - 0.14 - o.x, G.PLANT.DIM.belt.top, LZ - o.z]); }
    if (v('cell')) { const f = this.run(1, this.sc, dt, 3.2); this.cell.draw(this.sc, dt, 3.2, f); } if (v('shop')) { this.run(2, this.sp, dt, 16); this.shop.draw(this.sp, dt, 16); } this.w.need = true;
  }
}
G.Floor = Floor;
})(window);
