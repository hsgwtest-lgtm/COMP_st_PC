/* 組立ライン（工程の数・置き場・検査・ロボットを、条件に合わせて組みかえる）。ベルトの中心が z=0、流れは左から右 */
(function (G) {
'use strict';
const T = G.THREE, { Kit, MAT, lin, FONT } = G.KIT, { C, mesh, screen, base, touch, halo } = G.ST, { Person, belt, Arm, bake } = G.PARTS, { EL, ORD, tk } = G.SIM, { Goods, bin } = G.GOODS, { DIM } = G.PLANT;
const TOP = DIM.belt.top, NMAX = 6, CAP = 8, ZW = -0.56, ZB = 0.295;
const LAMP = { work: '#1fd06e', wait: '#ffc21f', block: '#ff8a1f', down: '#ff4034', off: '#59645f' };
const LC = { dim: lin('#5a2f2b') }; for (const k in LAMP) LC[k] = lin(LAMP[k]);
const ease = u => (u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u));
const kindOf = (c, i) => (EL[c.el[i].k] ? c.el[i].k : ORD[i % ORD.length]);

class LineSet {
  constructor(A) {
    this.A = A; const s = this.s = base('line', '組立ライン'); this.g = s.g; this.fix = new T.Group(); this.g.add(this.fix); this.man = []; this.bins = {}; this.u = new Map(); this.gone = []; this.t = 0; this.rolled = 0;
    this.goods = new Goods(this.g, A, 110);
    /* 番号のついた行灯。色は、その工程の様子 */
    this.lamp = Array.from({ length: NMAX }, (_, i) => { const g = new T.Group(), k = new Kit(A); k.box(0.30, 0.22, 0.10, 0, 0, 0, C.graph, { c: 0.01 }); k.cyl(0.006, 0.16, -0.1, 0.18, 0, C.steel, { seg: 6, c: 0 }); k.cyl(0.006, 0.16, 0.1, 0.18, 0, C.steel, { seg: 6, c: 0 }); k.label(0.2, 0.17, 0, 0, 0.0545, String(i + 1), { bg: 'none', size: 0.98, dpm: 420 }); g.add(k.build({ cast: false })); const f = new T.Mesh(new T.PlaneGeometry(0.27, 0.19), new T.MeshBasicMaterial({ color: lin(LAMP.off), toneMapped: false })); f.position.z = 0.0515; g.add(f); g.userData.f = f.material; this.g.add(g); return g; });
    /* 置き場の数の表示：枠と、入っている数 */
    const sq = (w, hex) => { const m = new T.InstancedMesh(new T.BoxGeometry(w, w * 0.8, 0.006), new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), NMAX * CAP); for (let i = 0; i < NMAX * CAP; i++) m.setColorAt(i, lin(hex || '#fff')); m.count = 0; m.frustumCulled = false; this.g.add(m); return m; }; this.slot = sq(0.052); this.o3 = new T.Object3D(); this.cOn = lin('#ffc21f'); this.cOff = lin('#26332f'); this.cEdge = lin('#f4f1e4');
    /* 検査の門 */
    { const g = this.gate = new T.Group(), k = new Kit(A), h = '#7a55a8'; for (const z of [-1, 1]) k.box(0.05, 0.56, 0.05, 0, TOP + 0.2, z * 0.27, h); k.box(0.08, 0.09, 0.62, 0, TOP + 0.5, 0, h); k.box(0.03, 0.012, 0.40, 0, TOP + 0.452, 0, '#fffbe6', { bin: 'glow' }); k.label(0.22, 0.085, 0, TOP + 0.5, 0.3155, '検査', { dpm: 560, bg: '#fff' }); k.box(0.26, 0.2, 0.2, 0, 0.5, 0.50, C.red, { c: 0.008 }); k.label(0.2, 0.07, 0, 0.5, 0.6055, '不良品', { bg: '#fff', fg: '#c3271e' }); k.box(0.03, 0.4, 0.03, 0, 0.2, 0.5, C.graph); g.add(k.build()); g.visible = false; this.g.add(g); }
    this.bad = [];
    /* 止まる機械（自動ねじ締め機のような、上からかぶさる機械） */
    this.mach = Array.from({ length: 3 }, () => { const g = new T.Group(), k = new Kit(A); for (const x of [-1, 1]) k.box(0.045, 0.62, 0.05, x * 0.22, TOP + 0.24, -0.25, C.alu, { bin: 'metal' }); k.box(0.50, 0.16, 0.24, 0, TOP + 0.60, -0.16, C.beige, { c: 0.014 }); k.box(0.5, 0.03, 0.245, 0, TOP + 0.555, -0.16, C.orange, { c: 0.003 }); k.box(0.12, 0.07, 0.01, 0.13, TOP + 0.62, -0.036, C.dark); g.add(k.build()); const h = new T.Group(), q = new Kit(A); q.cyl(0.018, 0.16, 0, 0, 0, C.steel, { bin: 'metal', seg: 12 }); q.cyl(0.032, 0.06, 0, -0.05, 0, C.graph, { seg: 14 }); q.cyl(0.008, 0.06, 0, -0.10, 0, C.steel, { seg: 8, bin: 'metal' }); h.add(q.build()); h.position.set(0, TOP + 0.46, -0.10); g.add(h); g.userData.h = h; g.visible = false; this.g.add(g); return g; });
    /* 進みぐあいの表示板 */
    this.scr = screen(1.5, 0.42, 900, 252, 0, 0, 0); { const k = new Kit(A); k.box(1.58, 0.50, 0.07, 0, 0, -0.04, C.graph, { c: 0.01 }); for (const x of [-0.6, 0.6]) k.cyl(0.008, 0.3, x, 0.38, -0.04, C.steel, { seg: 6, c: 0 }); this.brd = new T.Group(); this.brd.add(k.build({ cast: false }), this.scr.m); this.g.add(this.brd); }
    s.pin = [0, 1.96, -0.5]; s.size = null; s.focus = w => this.view(w); s.sub = { play: w => this.view(w), wide: { t: [0, 1.0, 0], az: -14, el: 24, w: 5.2, h: 2.4 } };
    this.tp = touch(s, s.g, 1, 1.9, 1.2, 0, 0.95, -0.1);
  }
  /* 工程の中心の x */
  x(j) { return (j - (this.n - 1) / 2) * this.p; }
  setup(c, o) {
    o = o || {}; this.c = c; this.n = c.n; this.rob = o.rob == null ? -1 : o.rob; this.p = o.pitch || (c.n > 5 ? 0.97 : c.n > 4 ? 1.02 : c.n > 3 ? 1.08 : c.n > 2 ? 1.22 : 1.5); this.tail = o.tail == null ? 1.0 : o.tail; this.headL = o.head == null ? 0.95 : o.head; this.paced = !!o.paced;
    const X0 = this.X0 = this.x(0) - this.headL, X1 = this.X1 = this.x(this.n - 1) + this.tail, k = new Kit(this.A); this.fix.children.slice().forEach(m => { this.fix.remove(m); m.geometry.dispose(); if (m.userData.roll) { m.material.map.dispose(); m.material.dispose(); } }); const bm = belt(k, X0, X1, { w: 0.36 }); this.roll = bm.userData.roll;
    /* 手前の部品だな */
    k.box(X1 - X0 - 0.1, 0.014, 0.17, (X0 + X1) / 2, TOP - 0.004, ZB, C.alu, { bin: 'metal', c: 0.002 }); k.box(X1 - X0 - 0.1, 0.03, 0.01, (X0 + X1) / 2, TOP + 0.008, ZB + 0.085, C.alu, { bin: 'metal', c: 0 });
    /* 天井のレールと照明 */
    const rz = -0.30, ry = 2.22; for (const x of [X0 + 0.12, X1 - 0.12]) { k.box(0.05, ry, 0.05, x, ry / 2, -0.95, C.alu, { bin: 'metal' }); k.box(0.05, 0.05, 0.75, x, ry, -0.62, C.alu, { bin: 'metal' }); k.box(0.16, 0.012, 0.16, x, 0.006, -0.95, C.graph); } k.box(X1 - X0 - 0.24, 0.05, 0.05, (X0 + X1) / 2, ry, rz, C.alu, { bin: 'metal' });
    for (let j = 0; j < this.n; j++) { const x = this.x(j); k.box(0.62, 0.028, 0.09, x, ry - 0.05, -0.12, '#fffbe6', { bin: 'glow', c: 0.004 }); k.box(0.66, 0.02, 0.13, x, ry - 0.028, -0.12, C.white, { c: 0.004 }); k.box(0.68, 0.012, 0.50, x, 0.007, ZW - 0.02, '#2f3a3d', { bin: 'matte', c: 0.003 }); if (j < this.n - 1) k.box(0.012, 0.004, 1.3, x + this.p / 2, 0.004, -0.35, '#f2efe2', { c: 0, bin: 'matte' }); }
    /* 左端の材料だな */
    k.push(X0 - 0.02, 0, -0.42); k.box(0.5, 0.04, 0.42, 0, 0.56, 0, C.beige); for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(0.03, 0.56, 0.03, x * 0.22, 0.28, z * 0.18, C.graph); for (let i = 0; i < 6; i++) k.box(0.30, 0.03, 0.26, 0, 0.60 + i * 0.036, 0, i % 2 ? '#59686c' : '#4e5c61'); k.pop();
    const g = k.build(); while (g.children.length) this.fix.add(g.children[0]); this.fix.add(bm);
    this.tp.scale.x = X1 - X0; this.tp.position.x = (X0 + X1) / 2; this.tp.updateMatrix(); this.tp.updateMatrixWorld();
    this.lamp.forEach((l, j) => { l.visible = j < this.n; l.position.set(this.x(j), ry - 0.42, rz); }); if (o.wall) this.brd.position.set(...o.wall); else this.brd.position.set((X0 + X1) / 2, ry + 0.42, rz); this.s.off = [(X0 + X1) / 2, -0.1];
    for (let j = 0; j < this.n; j++) if (!this.man[j]) { const m = this.man[j] = new Person(this.A); m.a = 1; m.px = this.x(j); this.g.add(m.g); }
    this.man.forEach((m, j) => { m.g.visible = j < this.n && j !== this.rob; m.px = this.x(j); m.g.position.set(m.px, 0, ZW); });
    if (this.rob >= 0 && !this.arm) { this.arm = new Arm(this.A); this.g.add(this.arm.g); } if (this.arm) { this.arm.g.visible = this.rob >= 0; if (this.rob >= 0) this.arm.g.position.set(this.x(this.rob), 0, -0.74); }
    const ms = Object.keys(o.stops || c.stops || {}).map(Number).filter(j => j !== this.rob); this.mach.forEach((m, i) => { m.visible = i < ms.length; m.userData.j = ms[i]; if (i < ms.length) m.position.x = this.x(ms[i]); });
    this.reset(); this.kinds = c.el.map((_, i) => kindOf(c, i)); this.setBins(1);
  }
  reset() { this.u.clear(); this.gone.length = 0; this.bad.length = 0; }
  /* 部品箱を、受け持ちの工程の前へ。作業を移すと、箱も一緒に動く */
  setBins(now) {
    const c = this.c, by = Array.from({ length: this.n }, () => []); c.at.forEach((j, i) => by[j].push(i)); const used = new Set();
    c.el.forEach((e, i) => { const k = this.kinds[i]; let key = k + (c.el.slice(0, i).filter((_, q) => this.kinds[q] === k).length || ''); used.add(key); let b = this.bins[key]; if (!b) { b = this.bins[key] = { g: bin(this.A, k), x: 0, tx: 0, h: 0 }; this.g.add(b.g); now = 1; } const L = by[c.at[i]], n = L.length, q = L.indexOf(i), w = Math.min(0.155, (this.p - 0.06) / Math.max(1, n)); b.i = i; b.tx = this.x(c.at[i]) + (q - (n - 1) / 2) * w; if (now) b.x = b.tx; b.g.visible = true; });
    for (const k in this.bins) if (!used.has(k)) this.bins[k].g.visible = false; this.binOf = c.el.map((_, i) => Object.values(this.bins).find(b => b.g.visible && b.i === i));
  }
  /* 列の中の場所 */
  qpos(j, i) { const col = i % 2, row = i >> 1; return [this.x(j) - 0.345 - col * 0.325, TOP + row * 0.235, 0]; }
  view(w) {
    const a = w.align, W = w.W - w.inset.l - w.inset.r, H = w.H - w.inset.t - w.inset.b, el = 25, ok = a && a.n === this.n, xc = ok ? 0 : (this.X0 + this.X1) / 2, fw = ok ? W / (a.cw / this.p) : Math.max(this.n * this.p + 1.1, (w.W - w.inset.l - w.inset.r) / H * 3.2), vh = fw / W * H;
    const c = vh < 3.2 ? Math.max(-0.34 + vh / 2, 1.94 - vh / 2) : 1.26;      // 縦が足りないときは上を、もっと足りないときは番号札が見えるように足もとを切る
    return { t: [xc, (c - 0.04) / 0.906, -0.1], az: 0, el, w: fw, h: 0.1, ox: ok ? w.inset.l + W / 2 - a.cx : 0 };
  }

  /* 毎フレーム。sim：Flow、dt：秒、sp：何倍速か、fr：刻みの端数 */
  draw(sim, dt, sp, fr) {
    const c = this.c, G0 = this.goods, K = this.kinds, k = 1 - Math.exp(-dt * Math.min(45, 8 + sp * 0.3)), kb = 1 - Math.exp(-dt * 10), seen = new Set(), fast = sp > 40; this.t += dt; G0.begin();
    const have = (u, ex) => { const L = []; for (let i = 0; i < K.length; i++) if ((u.done >> i & 1) || i === ex) L.push(K[i]); return L; };
    const at = (u, x, y, z) => { let p = this.u.get(u.id); if (!p) { p = { x: u.t0 < 0 && !this.warm ? x : this.X0 + 0.12, y, z }; this.u.set(u.id, p); } p.x += (x - p.x) * k; const dy = y - p.y; p.y += dy * k; p.z += (z - p.z) * k; seen.add(u.id); p.u = u; return p; };
    let mv = 0;
    for (const S of sim.st) {
      const j = S.j, x = this.x(j), m = this.man[j], isR = j === this.rob, on = sim.has[j]; let f = 0, e = -1, kind = null;
      S.q.forEach((u, i) => { const [a, b, z] = this.qpos(j, i), p = at(u, a, b, z); G0.put(have(u), p.x, p.y, p.z, 0, u.ty); });
      if (S.u) {
        if (S.k < S.todo.length) { if (fast) { m.ph = (m.ph || j * 0.3) + dt * 4.2; e = S.todo[Math.floor(m.ph) % S.todo.length]; f = m.ph % 1; } else { e = S.todo[S.k]; f = Math.min(1, (S.p + (S.m === 'down' ? 0 : fr)) / Math.max(1, S.len)); } kind = K[e]; }
        const p = at(S.u, x, TOP, 0), ex = kind && f > 0.58 ? e : -1; G0.put(have(S.u, ex), p.x, p.y, p.z, 0, S.u.ty);
        if (kind && f > 0.24 && f <= 0.58 && S.m !== 'down' && kind !== 'test') { const b = this.binOf[e], q = ease((f - 0.24) / 0.34), bx = b ? b.x : x; G0.part(kind, bx + (p.x - bx) * q, TOP + 0.04 * (1 - q) + Math.sin(q * Math.PI) * 0.16, ZB * (1 - q), 0, 0.45 + 0.55 * q, S.u.ty); }
        mv = Math.max(mv, Math.abs(x - p.x));
      }
      /* 行灯 */
      const st = !on ? 'off' : S.m === 'down' ? 'down' : S.u ? (S.m === 'block' ? 'block' : 'work') : 'wait', L = this.lamp[j]; if (L.s !== st) { L.s = st; L.userData.f.color.copy(LC[st]); } if (st === 'down') L.userData.f.color.copy(Math.sin(this.t * 9) > -0.2 ? LC.down : LC.dim);
      /* 作業者・ロボット */
      if (isR) { if (this.arm) this.robot(x, e, f, st, kb); } else if (m) this.person(m, j, x, on, st, kind, e, f, kb, dt);
    }
    /* 出ていく製品、はねられた製品 */
    for (const [id, p] of this.u) if (!seen.has(id)) { this.u.delete(id); if (p.u.ng && sim.c.insp != null && !p.u.out) this.bad.push({ p, t: 0, k: have(p.u) }); else this.gone.push({ p, k: have(p.u), ty: p.u.ty }); }
    const v = Math.min(3.2, 0.34 + sp * 0.03); this.gone = this.gone.filter(q => { q.p.x += v * dt; q.p.y += (TOP - q.p.y) * k; q.p.z += (0 - q.p.z) * k; if (q.p.x > this.X1 - 0.12) { if (this.onExit) this.onExit(q); return false; } G0.put(q.k, q.p.x, q.p.y, q.p.z, 0, q.ty); mv = 1; return true; });
    this.bad = this.bad.filter(q => { q.t += dt * Math.max(1, sp / 20) * 1.6; const u = Math.min(1, q.t), gx = this.gate.position.x; G0.put(q.k, q.p.x + (gx - q.p.x) * u, q.p.y + Math.sin(u * Math.PI) * 0.22 - u * u * 0.2, q.p.z + (0.5 - q.p.z) * u, u * 1.2); return q.t < 1; });
    if (mv > 0.004) { this.rolled += dt * Math.min(1.4, 0.25 + sp * 0.02); this.roll(this.rolled); }
    /* 部品箱・機械・置き場の表示 */
    for (const key in this.bins) { const b = this.bins[key]; if (!b.g.visible) continue; const d = b.tx - b.x; b.x += d * kb; b.g.position.set(b.x, TOP + 0.004 + Math.min(0.16, Math.abs(d) * 0.4), ZB); }
    this.mach.forEach(m => { if (!m.visible) return; const S = sim.st[m.userData.j], w = S && S.u && S.m === 'work'; m.userData.h.position.y = TOP + 0.46 - (w ? (0.5 - 0.5 * Math.cos(this.t * 7)) * 0.12 : 0); });
    this.slots(sim); G0.end();
  }
  person(m, j, x, on, st, kind, e, f, kb, dt) {
    const H = TOP + 0.13; m.a += ((on ? 1 : 0) - m.a) * (1 - Math.exp(-dt * 5)); const away = 1 - m.a; m.g.visible = m.a > 0.03;
    m.px += (x - m.px) * kb; m.g.position.set(m.px, 0, ZW - away * 0.9); m.g.rotation.y = away * Math.PI; if (away > 0.05 && away < 0.95) m.walk(this.t * 10, 0.5); else m.walk(0, 0);
    if (kind && st === 'work') {
      const b = this.binOf[e], bx = (b ? b.x : x) - m.px, s = bx > 0.02 ? 0 : 1, o = 1 - s, sg = s ? -1 : 1;
      if (f < 0.24) { m.reach(s, bx, TOP + 0.10, ZB - ZW - 0.02, kb * 1.6); m.reach(o, -sg * 0.13, H, 0.50, kb); m.lean(0.26, kb); m.look(sg * 0.25, 0.42, kb); }
      else if (f < 0.58) { const q = ease((f - 0.24) / 0.34); m.reach(s, bx * (1 - q) + sg * 0.09 * q, H + Math.sin(q * Math.PI) * 0.12, (ZB - ZW) * (1 - q) + 0.55 * q, Math.min(1, kb * 2.2)); m.reach(o, -sg * 0.13, H, 0.50, kb); m.lean(0.2, kb); m.look(0, 0.5, kb); }
      else { const w = this.t * 13; m.reach(s, sg * 0.10 + Math.sin(w) * 0.018, H + 0.02 + Math.cos(w * 0.9) * 0.018, 0.56, kb * 2); m.reach(o, -sg * 0.12, H + Math.sin(w * 0.7) * 0.012, 0.54, kb * 2); m.lean(0.17, kb); m.look(0, 0.52, kb); }
    } else if (st === 'block') { m.reach(0, 0.14, H, 0.50, kb); m.reach(1, -0.14, H, 0.50, kb); m.lean(0.06, kb); m.look(0.7, 0.1, kb * 0.6); }
    else if (st === 'down') { m.reach(0, 0.16 + Math.sin(this.t * 6) * 0.06, 1.72, 0.12, kb); m.reach(1, -0.2, 0.98, 0.2, kb); m.lean(0, kb); m.look(0, -0.1, kb); }
    else if (on) { const w = Math.sin(this.t * 1.3 + j); m.reach(0, 0.19, 0.84, 0.15, kb * 0.6); m.reach(1, -0.19, 0.84, 0.15, kb * 0.6); m.lean(0.0 + w * 0.015, kb); m.look(-0.75 + w * 0.12, 0.12, kb * 0.5); }
    else m.rest(kb);
    m.pose();
  }
  robot(x, e, f, st, kb) {
    const a = this.arm, z0 = 0.74; let y = 1.22, dx = 0.32, dz = 0.36, o = 1;
    if (e >= 0 && st === 'work') { const b = this.binOf[e], bx = (b ? b.x : x) - x, bz = ZB + z0; if (f < 0.24) { dx = bx; dz = bz; y = TOP + 0.10 + 0.2 * (1 - ease(f / 0.2)); } else if (f < 0.58) { const q = ease((f - 0.24) / 0.34); dx = bx * (1 - q); dz = bz * (1 - q) + z0 * q; y = TOP + 0.10 + Math.sin(q * Math.PI) * 0.22 + 0.14 * q; o = 0; } else { dx = Math.sin(this.t * 7) * 0.05; dz = z0; y = TOP + 0.28 + Math.sin(this.t * 11) * 0.015; o = 1; } }
    a.to(dx, y, dz, 0, Math.min(1, kb * 1.5)); a.hand(o); a.eye.set(st === 'work' ? 1 : 0);
  }
  slots(sim) {
    const cap = sim.c.cap || [], m = this.slot; let n = 0; const o = this.o3; for (let j = 1; j < this.n; j++) { const c = Math.min(CAP, cap[j] || 0), q = sim.st[j].q.length; for (let i = 0; i < c; i++) { const w = 0.064; o.position.set(this.x(j) - this.p / 2 + 0.02 + (i % 4 - (Math.min(4, c) - 1) / 2) * w, TOP - 0.125 - (i >> 2) * 0.056, 0.245); o.updateMatrix(); m.setMatrixAt(n, o.matrix); m.setColorAt(n, i < q ? this.cOn : this.cOff); n++; } }
    if (n || m.count) { m.count = n; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }
  setGate(j) { this.gate.visible = j != null; if (j != null) this.gate.position.x = this.x(j) + this.p / 2 - (j === this.n - 1 ? 0.16 : 0.02); }
  /* 表示板：目標・実績・タクト */
  board(o) {
    const key = JSON.stringify(o); if (key === this.bk) return false; this.bk = key; const { g, tex } = this.scr, F = '"Kosugi Maru",sans-serif'; g.fillStyle = '#10211c'; g.fillRect(0, 0, 900, 252); g.textBaseline = 'middle';
    const cell = (x, w, t, v, hex, u) => { g.fillStyle = '#9fbfb0'; g.font = '34px ' + F; g.textAlign = 'left'; g.fillText(t, x, 42); g.fillStyle = hex; g.textAlign = 'right'; let uw = 0; if (u) { g.font = '34px ' + F; uw = g.measureText(u).width + 10; g.fillText(u, x + w - 6, 182); } let s = 122; do { g.font = `700 ${s -= 4}px "BIZ UDPGothic",` + F; } while (g.measureText(v).width > w - uw - 8 && s > 40); g.fillText(v, x + w - uw - 4, 148); };
    cell(30, 250, o.a[0], o.a[1], '#ffd21f', o.a[2]); cell(320, 250, o.b[0], o.b[1], o.ok ? '#4dffa0' : '#ffffff', o.b[2]); cell(610, 260, o.c[0], o.c[1], '#7cc0ff', o.c[2]); g.fillStyle = '#28443a'; g.fillRect(298, 26, 3, 200); g.fillRect(590, 26, 3, 200); if (o.bar != null) { g.fillStyle = '#28443a'; g.fillRect(30, 226, 840, 12); g.fillStyle = '#4dffa0'; g.fillRect(30, 226, 840 * Math.min(1, o.bar), 12); } tex.needsUpdate = true; return true;
  }
}
G.LineSet = LineSet;
})(window);
