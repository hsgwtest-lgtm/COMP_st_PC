/* プレス機と、部品の店（かんばん・ロット・段取り）。左のプレス機で作った箱が、ベルトで店へ届き、手前のベルトで使う所へ出ていく */
(function (G) {
'use strict';
const T = G.THREE, { Kit, MAT, lin, lathe } = G.KIT, { C, base, touch, Lamp } = G.ST, { Person, belt, bake } = G.PARTS, { HZ } = G.SIM;
const TY = { A: '#2f74d8', B: '#f0641f', C: '#22a45d' }, PX = -1.55, SX = 1.0, ease = u => (u < 0 ? 0 : u > 1 ? 1 : u * u * (3 - 2 * u));
function box(k, h, x, y, z) { k.box(0.27, 0.13, 0.20, x, y + 0.066, z, h, { c: 0.008 }); k.box(0.29, 0.018, 0.22, x, y + 0.125, z, h, { c: 0.004 }); k.box(0.22, 0.012, 0.15, x, y + 0.132, z, '#dfe3d6', { c: 0 }); k.box(0.10, 0.06, 0.003, x - 0.05, y + 0.066, z + 0.1005, '#ffffff', { c: 0 }); }
class ShopSet {
  constructor(A) {
    this.A = A; const s = this.s = base('shop', 'プレスと店'); this.g = s.g; this.t = 0; this.man = [new Person(A), new Person(A, { jacket: '#4f9a6b', brim: '#22a45d' })]; this.man.forEach(p => this.g.add(p.g)); this.man[1].g.visible = false;
    const k = new Kit(A), B = this.belts = [];
    /* プレス機 */
    k.push(PX, 0, -0.15); k.box(1.16, 0.10, 0.94, 0, 0.05, 0, C.graph); k.box(1.10, 0.62, 0.88, 0, 0.41, 0, '#2f7f6a', { c: 0.02 }); for (const x of [-1, 1]) k.box(0.20, 0.80, 0.80, x * 0.45, 1.10, -0.03, '#2f7f6a', { c: 0.02 }); k.box(1.12, 0.52, 0.86, 0, 1.74, -0.02, '#2f7f6a', { c: 0.03 }); k.box(1.125, 0.05, 0.865, 0, 1.52, -0.02, C.orange, { c: 0.004 }); k.box(0.72, 0.05, 0.74, 0, 0.745, 0, C.steel, { bin: 'metal' });
    k.label(0.5, 0.13, 0, 1.80, 0.4115, 'プレス機', { screws: 1, dpm: 440 }); k.box(0.2, 0.3, 0.06, 0.66, 1.18, 0.30, C.beige); k.cyl(0.026, 0.02, 0.66, 1.26, 0.335, C.green, { ax: 'z' }); k.cyl(0.026, 0.02, 0.66, 1.17, 0.335, C.red, { ax: 'z' }); k.box(0.03, 0.6, 0.03, 0.66, 0.85, 0.28, C.graph); k.pop();
    /* 型の棚 */
    k.push(-2.75, 0, -0.25); for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(0.05, 1.3, 0.05, x * 0.38, 0.65, z * 0.28, C.blue); for (const y of [0.30, 0.82, 1.28]) k.box(0.80, 0.035, 0.62, 0, y, 0, C.orange); k.label(0.42, 0.1, 0, 1.28, 0.3125, '型の棚', { dpm: 420 }); k.pop();
    /* 店の棚 */
    k.push(SX, 0, -0.35); for (const x of [-0.62, 0.62]) for (const z of [-0.5, 0.42]) k.box(0.045, 1.60, 0.045, x, 0.80, z, C.alu, { bin: 'metal' }); for (const z of [-0.5, 0.42]) k.box(1.28, 0.045, 0.045, 0, 1.60, z, C.alu, { bin: 'metal' }); k.box(1.28, 0.03, 0.96, 0, 0.50, -0.04, C.beige2); for (let i = 0; i < 4; i++) k.box(0.012, 0.10, 0.96, -0.60 + i * 0.40, 0.56, -0.04, C.alu, { bin: 'metal', c: 0 }); k.label(0.62, 0.15, 0, 1.70, 0.445, '部品の店', { screws: 1, dpm: 420 }); k.pop();
    ['A', 'B', 'C'].forEach((t, i) => k.label(0.16, 0.12, SX - 0.40 + i * 0.40, 0.43, 0.095, t, { dpm: 420, fg: TY[t], size: 0.92 }));
    /* かんばんのポスト */
    k.push(-0.35, 0, 0.42); k.box(0.04, 1.0, 0.04, 0, 0.5, -0.02, C.graph); k.box(0.62, 0.46, 0.03, 0, 1.16, 0, C.white, { c: 0.008 }); k.box(0.56, 0.07, 0.004, 0, 1.33, 0.017, '#1c6650', { c: 0 }); k.label(0.4, 0.06, 0, 1.33, 0.0205, 'かんばん', { bg: 'none', fg: '#fff', dpm: 520, size: 0.9 }); k.box(0.3, 0.02, 0.24, 0, 0.01, 0, C.graph); k.pop();
    B.push(belt(k, PX + 0.62, SX - 0.72, { w: 0.30, motor: 0 })); this.g.add(bake((() => { const q = new T.Group(); q.add(k.build()); return q; })()));
    const f = new Kit(A), o = belt(f, 0.25, 2.75, { w: 0.30 }); const fg = new T.Group(); fg.add(f.build(), o); fg.position.set(0, -0.30, 0.62); this.g.add(fg); B.push(o); B.forEach((b, i) => { if (!i) this.g.add(b); });
    /* 動く部分：スライドと型 */
    const sl = new T.Group(), sk = new Kit(A); sk.box(0.68, 0.16, 0.66, 0, 0, 0, C.beige, { c: 0.012 }); for (const x of [-0.24, 0.24]) sk.cyl(0.035, 0.32, x, 0.2, 0, C.steel, { bin: 'metal', seg: 14 }); sl.add(sk.build()); this.g.add(sl); this.slide = sl;
    const die = t => { const g = new T.Group(), up = new Kit(A), lo = new Kit(A); lo.box(0.56, 0.11, 0.48, 0, 0.055, 0, TY[t]); lo.box(0.34, 0.03, 0.28, 0, 0.12, 0, C.steel, { bin: 'metal' }); up.box(0.56, 0.11, 0.48, 0, 0, 0, TY[t]); up.box(0.30, 0.03, 0.24, 0, -0.065, 0, C.steel, { bin: 'metal' }); const u = new T.Group(), l = new T.Group(); u.add(up.build()); l.add(lo.build()); g.add(u, l); g.userData = { u, l }; this.g.add(g); return g; }; this.die = { A: die('A'), B: die('B'), C: die('C') };
    this.lamp = [['#25d673', 0], ['#ffce36', 1], ['#ff4034', 2]].map(([h, i]) => { const l = new Lamp(lathe([[0, 0], [0.05, 0], [0.05, 0.108], [0, 0.108]], 22), h, 0.5); l.at(PX + 0.46, 2.02 + i * 0.116, -0.15); this.g.add(l.mesh); if (l.h) l.h.position.y = 0.054; return l; });
    /* 箱・かんばん（まとめて描く） */
    const inst = (f, n) => { const q = new Kit(A); f(q); const L = {}; for (const t in TY) { const z = new Kit(A); f(z, TY[t]); const m = new T.InstancedMesh(z.build().children[0].geometry, MAT.satin, n); m.count = 0; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; this.g.add(m); L[t] = m; } return L; };
    this.bx = inst((q, h) => box(q, h || TY.A, 0, 0, 0), 90); this.kb = inst((q, h) => { q.box(0.10, 0.07, 0.006, 0, 0, 0, '#fffdf0', { c: 0 }); q.box(0.10, 0.022, 0.008, 0, 0.026, 0, h || TY.A, { c: 0 }); q.box(0.06, 0.008, 0.008, 0, -0.006, 0, '#8b9691', { c: 0 }); }, 24); this.o = new T.Object3D(); this.cnt = {};
    { const q = new Kit(A); q.box(0.02, 0.30, 0.02, -0.11, 0.15, 0, C.red); q.box(0.24, 0.13, 0.012, 0.01, 0.25, 0, C.red); q.label(0.22, 0.11, 0.01, 0.25, 0.0075, '欠品', { bg: 'none', fg: '#fff', dpm: 560, size: 0.8 }); const z = new T.Group(); z.add(q.build()); this.flag = Array.from({ length: 5 }, () => { const m = z.clone(); m.visible = false; this.g.add(m); return m; }); }
    s.pin = [0.2, 2.0, -0.2]; s.size = null; s.focus = () => ({ t: [0.0, 0.86, 0.05], az: 0, el: 26, w: 4.7, h: 2.4 }); s.sub = { press: { t: [PX - 0.1, 0.98, 0.0], az: 0, el: 22, w: 3.5, h: 2.5 }, wide: { t: [0, 0.9, 0], az: -16, el: 26, w: 5, h: 2.4 } }; this.tp = touch(s, s.g, 4.6, 2.1, 1.7, -0.1, 1.05, 0);
    this.cur = 'A'; this.fly = []; this.out = []; this.sy = 1.36; this.roll = [0, 0]; this.dieAt('A');
  }
  dieAt(t) { for (const k in this.die) { const d = this.die[k], i = 'ABC'.indexOf(k); d.position.set(k === t ? PX : -2.75, 0, k === t ? -0.15 : -0.25); d.userData.y = k === t ? 0.77 : [0.32, 0.84, 1.30][i]; d.userData.in = k === t; } this.cur = t; }
  setup(c) { this.c = c; this.mode = 'shop'; this.man[1].g.visible = false; this.fly.length = this.out.length = 0; this.dieAt(c.first || c.ty[0]); this.flag.forEach(f => { f.visible = false; f.on = 0; }); this.ev = 0; this.pos = {}; }
  put(m, t, x, y, z, ry) { const L = m[t], i = this.cnt[t + (m === this.kb ? 'k' : '')] || 0; if (i >= L.instanceMatrix.count) return; const o = this.o; o.position.set(x, y, z); o.rotation.set(0, ry || 0, 0); o.updateMatrix(); L.setMatrixAt(i, o.matrix); this.cnt[t + (m === this.kb ? 'k' : '')] = i + 1; }
  flush() { for (const t in TY) { for (const [m, s] of [[this.bx, ''], [this.kb, 'k']]) { const n = this.cnt[t + s] || 0, q = m[t]; if (n || q.count) { q.count = n; q.instanceMatrix.needsUpdate = true; } q.visible = n > 0; } } this.cnt = {}; }
  press(run, dt, sp) { const y = run ? 1.36 - Math.max(0, Math.sin(this.t * Math.min(14, 3 + sp * 0.12))) * 0.22 : 1.40; this.sy += (y - this.sy) * (1 - Math.exp(-dt * 26)); this.slide.position.set(PX, this.sy, -0.15); for (const k in this.die) { const d = this.die[k], q = d.userData; q.l.position.y = q.y; q.u.position.y = q.in ? this.sy - 0.13 : q.y + 0.20; } }
  lampSet(n) { this.lamp.forEach((l, i) => l.set(i === n ? 1 : 0)); }
  slot(t, i) { const x = SX - 0.40 + 'ABC'.indexOf(t) * 0.40, d = i % 4, l = i >> 2; return [x, 0.515 + l * 0.148, 0.0 - d * 0.225]; }
  /* 店：sim は Pull（順番のパズルは、いつも同じ速さで使う簡単な動き） */
  draw(sim, dt, sp) {
    if (this.mode === 'dan') return this.drawDan(dt); this.t += dt; const c = this.c, kb = 1 - Math.exp(-dt * 10), k = 1 - Math.exp(-dt * Math.min(40, 7 + sp * 0.1)), p = this.man[0], seti = sim.job && sim.set > 0; this.press(sim.job && !seti, dt, sp); this.lampSet(seti ? 1 : sim.job ? 0 : 1);
    const want = sim.job || sim.cur; if (want !== this.cur) this.dieAt(want);
    /* 起きたことを、箱とかんばんの動きにする */
    sim.ev.splice(0).forEach(([e, t]) => {
      if (e === 'make' && !c.move) this.fly.push({ t, u: 0 }); if (e === 'take') { const [x, y, z] = this.slot(t, 0); if (this.out.length < 14) this.out.push({ t, x, y, z, u: 0 }); if (c.K && this.fly.length < 20) this.fly.push({ t, u: 0, card: 1, x, y: y + 0.1, z: 0.12 }); } if (e === 'short') { const f = this.flag.find(q => !q.on); if (f) { f.on = 1; f.x = SX - 0.40 + 'ABC'.indexOf(t) * 0.40; } }
    });
    const spd = Math.min(3, 0.6 + sp * 0.012), top = G.PLANT.DIM.belt.top, bx0 = PX + 0.70, bx1 = SX - 0.82;
    if (c.move) sim.way.forEach(w => { const u = 1 - Math.max(0, w[1] - sim.t) / (c.move * HZ); this.put(this.bx, w[0], bx0 + (bx1 - bx0) * u, top, 0); });
    this.fly = this.fly.filter(q => { q.u += dt * spd * (q.card ? 1.4 : 1.1); if (q.card) { const u = ease(q.u), n = Math.min(17, sim.post.length - 1), tx = -0.35 - 0.22 + (n % 6) * 0.088 * 1.0, ty = 1.245 - Math.floor(n / 6) * 0.082; this.put(this.kb, q.t, q.x + (tx - q.x) * u, q.y + (ty - q.y) * u + Math.sin(u * Math.PI) * 0.25, q.z + (0.46 - q.z) * u); } else this.put(this.bx, q.t, bx0 + (bx1 - bx0) * Math.min(1, q.u), top, 0); return q.u < 1; });
    c.ty.forEach(t => { const n = Math.min(40, Math.max(0, sim.stock[t] - (c.move ? 0 : this.fly.filter(q => !q.card && q.t === t).length))); for (let i = 0; i < n; i++) { const [x, y, z] = this.slot(t, i); this.put(this.bx, t, x, y, z); if (c.K && i < 12) this.put(this.kb, t, x + 0.06, y + 0.07, z + 0.106); } });
    sim.post.slice(0, 18).forEach((t, i) => { if (i < sim.post.length - this.fly.filter(q => q.card).length) this.put(this.kb, t, -0.35 - 0.22 + (i % 6) * 0.088, 1.245 - Math.floor(i / 6) * 0.082, 0.46); });
    this.out = this.out.filter(q => { q.u = Math.min(1, q.u + dt * spd * 2.2); if (q.u >= 1) q.x += dt * spd * 0.9; const u = ease(q.u); this.put(this.bx, q.t, q.x, q.y + (0.50 - q.y) * u + Math.sin(u * Math.PI) * 0.08, q.z + (0.62 - q.z) * u); return q.x < 2.6; });
    this.flag.forEach(f => { if (!f.on) return; f.x += dt * spd * 0.9; f.visible = f.x < 2.6; if (!f.visible) f.on = 0; f.position.set(f.x, 0.50, 0.62); });
    this.belts[0].userData.roll(this.roll[0] += (c.move ? dt * 0.12 : this.fly.length ? dt * spd * 1.3 : 0)); this.belts[1].userData.roll(this.roll[1] += dt * spd * 0.9);
    /* 作業者 */
    p.g.position.set(PX + 0.1, 0, 0.72); p.g.rotation.y = Math.PI; p.walk(0, 0); if (seti) { const w = this.t * 9; p.reach(0, 0.16, 0.98 + Math.sin(w) * 0.06, 0.48, kb); p.reach(1, -0.16, 0.98 - Math.sin(w) * 0.06, 0.48, kb); p.lean(0.22, kb); p.look(0, 0.35, kb); } else if (sim.job) { const u = Math.sin(this.t * 2.4); p.reach(0, 0.14, 0.96 + u * 0.05, 0.42, kb); p.reach(1, -0.18, 0.92 - u * 0.05, 0.36, kb); p.lean(0.08, kb); p.look(0, 0.25, kb); } else { p.reach(0, 0.19, 0.86, 0.16, kb); p.reach(1, -0.19, 0.86, 0.16, kb); p.lean(0, kb); p.look(0.5, 0.05, kb); } p.pose();
    this.flush();
  }
  /* 段取り替え：時計 m（分。止めた瞬間が0）に合わせて、人と型を動かす */
  setDan(c, r) { this.mode = 'dan'; this.c = c; this.r = r; this.m = -99; this.fly.length = this.out.length = 0; this.flag.forEach(f => { f.visible = false; f.on = 0; }); this.dieAt('A'); this.man[1].g.visible = r.men > 1; this.flush(); }
  danAt(m) { this.m = m; }
  drawDan(dt) {
    this.t += dt; const { r, c } = this, m = this.m, kb = 1 - Math.exp(-dt * 9), run = m < 0 || m >= r.stop, idle = m === -99; this.press(run, dt, 12); this.lampSet(run ? 0 : 1);
    /* 型の入れかえ：外す（出す）仕事の間に古い型が、入れる仕事の間に次の型が動く */
    const find = re => c.job.findIndex(j => re.test(j.n)), io = find(/古い型を(外す|出す)/), ii = find(/次の型を(つける|入れる)/), g = i => { const b = r.bar[i]; return b && (b[0] === 1 || b[0] === 2) ? Math.max(0, Math.min(1, (m - b[1]) / (b[2] - b[1]))) : 0; }, uo = ease(g(io)), ui = ease(g(ii)), a = this.die.A, b = this.die.B;
    a.userData.in = uo <= 0; b.userData.in = ui >= 1; a.position.set(PX - uo * 1.2, 0, -0.15 - uo * 0.1); a.userData.y = uo > 0 ? 0.77 + (0.32 - 0.77) * Math.max(0, uo * 2 - 1) : 0.77; b.position.set(-2.75 + ui * (PX + 2.75), 0, -0.25 + ui * 0.10); b.userData.y = 0.84 + (0.77 - 0.84) * ui;
    const SP = [[/ボルト.*前|前のボルト/, PX - 0.12, 0.66, Math.PI], [/後ろのボルト/, PX + 0.95, -0.35, -Math.PI / 2], [/ホース/, PX + 0.88, 0.25, -Math.PI * 0.7], [/ためし/, PX + 0.55, 0.62, Math.PI], [/運ぶ|点検|片づけ/, -2.75, 0.50, Math.PI], [/工具|記録/, -0.35, 0.95, Math.PI], [/./, PX - 0.3, 0.68, Math.PI]];
    for (let i = 0; i < (r.men > 1 ? 2 : 1); i++) {
      const p = this.man[i]; let job = -1; r.bar.forEach((q, k) => { const in1 = q[0] === 1 || q[0] === 2, who = q[0] === 2 ? 1 : 0; if (who !== i) return; const t0 = in1 ? q[1] : q[0] === 0 ? q[1] - r.pre : r.stop + q[1], t1 = t0 + q[2] - q[1]; if (m >= t0 && m < t1) job = k; });
      const s = job < 0 ? [0, PX + (i ? 0.95 : 0.35), 0.82, Math.PI] : SP.find(q => q[0].test(c.job[job].n)); if (p.x == null) { p.x = s[1]; p.z = s[2]; p.r = s[3]; } const dx = s[1] - p.x, dz = s[2] - p.z, L = Math.hypot(dx, dz), st = Math.min(L, dt * 2.6), wk = L > 0.06; if (L > 1e-4) { p.x += dx / L * st; p.z += dz / L * st; } const tr = wk ? Math.atan2(dx, dz) : s[3]; let dr = ((tr - p.r + Math.PI * 5) % (Math.PI * 2)) - Math.PI; p.r += dr * (1 - Math.exp(-dt * 10)); p.g.position.set(p.x, 0, p.z); p.g.rotation.y = p.r;
      if (wk) { p.walk(this.t * 11, 0.45); p.lean(0.05, kb); p.look(0, 0.1, kb); } else { p.walk(0, 0); if (job >= 0) { const w = this.t * 9; p.reach(0, 0.15, 0.97 + Math.sin(w) * 0.07, 0.46, kb * 1.4); p.reach(1, -0.14, 0.95 + Math.cos(w * 0.8) * 0.05, 0.45, kb * 1.4); p.lean(0.18, kb); p.look(0, 0.35, kb); } else { p.reach(0, 0.19, 0.86, 0.16, kb); p.reach(1, -0.19, 0.86, 0.16, kb); p.lean(0, kb); p.look(0.3, 0.05, kb); } } p.pose();
    }
    this.flush();
  }
}
G.ShopSet = ShopSet; G.TYC = TY;
})(window);
