/* 設備モデル：操作盤・コンベア・空圧ピック＆プレース・6軸ロボット・水槽。描画から独立しているので高速に空回しできる */
(function (G) {
'use strict';
const O = s => parseInt(s, 8);           // 'Y10' の 10 → 内部番号 8
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = u => u * u * u * (u * (u * 6 - 15) + 10);

/* 寸法（m）。ライン座標：x=ベルトの流れ、z=手前、y=上。ベルト終端が x≒0 */
const DIM = {
  belt: { len: 2.4, top: 0.80, w: 0.26, v: 0.30 },
  s: { feed: 0.14, in: 0.36, insp: 0.86, rej: 1.46, end: 2.27, stop: 2.335 },
  part: 0.12,
  robot: { x: 0.62, z: -0.30, ped: 0.34, d1: 0.43, a1: 0.12, l2: 0.54, l3: 0.54, tool: 0.21 },
  pallet: { x: 0.95, z: 0.52, top: 0.52, px: 0.17, pz: 0.17 },
  pp: { ax: -0.2, bx: 0.2, down: 0.13 }
};
const sx = s => s - DIM.belt.len;        // ベルト位置 → x

/* ---- ロボットの逆運動学（ハンドは常に真下向き） ---- */
const R = DIM.robot;
function ik(x, y, z, yaw) {
  const dx = x - R.x, dz = z - R.z;
  const q1 = Math.atan2(-dz, dx);
  const r = Math.hypot(dx, dz) - R.a1, h = y + R.tool - (R.ped + R.d1);
  const d = clamp(Math.hypot(r, h), 0.25, R.l2 + R.l3 - 1e-4);
  const a = Math.atan2(h, r);
  const u = Math.acos(clamp((R.l2 * R.l2 + d * d - R.l3 * R.l3) / (2 * R.l2 * d), -1, 1));
  const w = Math.acos(clamp((R.l2 * R.l2 + R.l3 * R.l3 - d * d) / (2 * R.l2 * R.l3), -1, 1));
  const q2 = a + u;                      // 上腕の仰角
  const fore = q2 - (Math.PI - w);       // 前腕の絶対角
  return [q1, q2, fore - q2, 0, -Math.PI / 2 - fore, q1 - (yaw || 0)];
}
function fk(q) {
  const c1 = Math.cos(q[0]), s1 = Math.sin(q[0]);
  const a2 = q[1], a3 = q[1] + q[2], a5 = a3 + q[4] * Math.cos(q[3]);
  const r = R.a1 + R.l2 * Math.cos(a2) + R.l3 * Math.cos(a3) + R.tool * Math.cos(a5);
  const y = R.ped + R.d1 + R.l2 * Math.sin(a2) + R.l3 * Math.sin(a3) + R.tool * Math.sin(a5);
  return { x: R.x + r * c1, y, z: R.z - r * s1 };
}
const HOME = ik(0.28, 1.28, 0.16, 0);
const LIM = [[-185, 185], [-20, 150], [-160, 10], [-190, 190], [-130, 130], [-360, 360]].map(a => a.map(v => v * Math.PI / 180));
const VMAX = [2.6, 2.4, 2.8, 4, 4, 5];
const PRG = ['ピック→プレース', '取出しだけ', '置きだけ', '原点へ戻る'];

class Plant {
  constructor(opt) {
    this.opt = Object.assign({ ng: [0, 0, 1, 0, 0, 0, 1, 0], ppAuto: true, level: 40, valve: 0, pb2nc: false, sel: 1 }, opt || {});
    this.X = new Uint8Array(64);
    this.reset();
  }
  reset() {
    const o = this.opt;
    this.t = 0; this.power = true;
    this.events = [];
    this.pb = [0, 0, 0, 0]; this.sel = o.sel; this.door = 1; this.es = 0; this.cut = {};
    this.lamp = new Uint8Array(8);
    /* コンベア */
    this.v = 0; this.pos = 0; this.trip = false;
    this.parts = []; this.nid = 1; this.fed = 0;
    this.feed = { ext: 0, busy: 0, was: 0 };
    this.rej = { ext: 0 };
    this.rejected = { ok: 0, ng: 0 }; this.placed = 0; this.ngPlaced = 0;
    /* ロボット */
    this.rb = { q: HOME.slice(), steps: [], i: 0, t: 0, busy: false, done: false, doneT: 0, err: '', was: 0, wait: 0, hand: null, grip: 0, grab: false, jog: null, cycles: 0, prg: 0, speed: 0 };
    this.pallet = { slots: [null, null, null, null, null, null], off: 0, phase: 'in', was: 0, out: 0 };
    /* 空圧 */
    this.pp = { h: 0, v: 0, vac: 0, hold: null, a: o.ppAuto ? this.mk('pp') : null, b: null, ta: 0, tb: 0, crash: false, crashes: 0, drops: 0, moved: 0, vh: 0, vv: 0, stuck: '' };
    /* 水槽 */
    this.tk = { level: o.level, valve: o.valve, pump: 0, flow: 0 };
    this.sense();
  }
  mk(where) { return { id: this.nid++, ng: 0, where, s: 0, x: 0, y: 0, z: 0, ry: 0, t: 0 }; }
  ev(type, msg) { this.events.push({ t: this.t, type, msg }); if (this.events.length > 200) this.events.shift(); }
  get palletFull() { return this.pallet.slots.every(Boolean); }
  belt() { return this.parts.filter(p => p.where === 'belt'); }
  canFeed() { return this.feed.busy <= 0 && !this.parts.some(p => p.where === 'belt' && p.s < DIM.s.feed + 0.17); }
  feedOne(ng) {
    if (!this.canFeed()) { this.ev('warn', '入口が空いていないので供給できません'); return false; }
    this.feed.busy = 0.45; this.feed.ng = ng;
    return true;
  }
  step(dt, Y, D) {
    this.t += dt;
    const y = n => Y[n];
    this.lamp.set(Y.subarray(0, 8));
    /* 安全回路：非常停止と扉はPLCを通さずに動力を断つ */
    this.power = !this.es && !!this.door;
    if (!this.power && this.rb.busy) this.fail(this.es ? '非常停止で中断しました' : '扉が開いたため中断しました');
    const cutY = n => (this.power ? Y[n] : 0);
    this.stepBelt(dt, cutY);
    this.stepRobot(dt, cutY, D);
    if (!this.es) this.stepPP(dt, y);
    this.stepTank(dt, y, D);
    this.sense();
    if (D) D[100] = Math.round(clamp(this.tk.level, 0, 100) * 40);
  }
  /* ---------------- コンベア・供給・排出 ---------------- */
  stepBelt(dt, y) {
    const S = DIM.s, f = y(O('10')), b = y(O('11'));
    if (f && b) { if (!this.trip) this.ev('error', '正転と逆転が同時にON。主回路が短絡し、ブレーカが落ちました'); this.trip = true; }
    const tv = this.trip ? 0 : (f - b) * DIM.belt.v;
    this.v += clamp(tv - this.v, -1.6 * dt, 1.6 * dt);
    const dx = this.v * dt;
    this.pos += dx;
    const L = this.belt().sort((p, q) => q.s - p.s);
    if (dx >= 0) {
      let lim = S.end;
      for (const p of L) { p.s = Math.min(p.s + dx, Math.max(p.s, lim)); lim = p.s - DIM.part - 0.012; }
    } else {
      let lim = 0.08;
      for (const p of L.reverse()) { p.s = Math.max(p.s + dx, Math.min(p.s, lim)); lim = p.s + DIM.part + 0.012; }
    }
    for (const p of L) { p.x = sx(p.s); p.y = DIM.belt.top; p.z = 0; }
    /* 供給 */
    const fd = this.feed, yf = y(O('13'));
    if (yf && !fd.was) this.feedOne();
    fd.was = yf;
    if (fd.busy > 0) {
      fd.busy -= dt;
      if (fd.busy <= 0) {
        const p = this.mk('belt');
        p.s = S.feed; p.x = sx(p.s); p.y = DIM.belt.top;
        const a = this.opt.ng;
        p.ng = fd.ng != null ? +fd.ng : a.length ? a[this.fed % a.length] : 0;
        this.fed++;
        this.parts.push(p);
      }
    }
    fd.ext += clamp((fd.busy > 0 ? 1 : 0) - fd.ext, -5 * dt, 5 * dt);
    /* 排出 */
    const rj = this.rej, e0 = rj.ext;
    rj.ext = clamp(rj.ext + (y(O('12')) ? 1 : -1) * dt / 0.22, 0, 1);
    if (rj.ext > e0) for (const p of this.parts) {
      if (p.where === 'belt' && Math.abs(p.s - S.rej) < 0.085 && rj.ext > 0.3) { p.where = 'rej'; p.t = 0; }
    }
    for (const p of this.parts) if (p.where === 'rej') {
      p.t += dt / 0.8;
      const u = Math.min(1, p.t);
      p.z = 0.62 * Math.min(1, u * 1.3);
      p.y = DIM.belt.top - (u > 0.3 ? 0.42 * Math.pow((u - 0.3) / 0.7, 1.6) : 0);
      p.ry = u * 0.5;
      if (p.t >= 1 && !p.cnt) { p.cnt = 1; this.rejected[p.ng ? 'ng' : 'ok']++; if (!p.ng) this.ev('warn', '良品を排出してしまいました'); }
    }
    const gone = this.parts.filter(p => p.where === 'rej' && p.t > 1);
    if (gone.length > 4) { const k = gone[0]; this.parts = this.parts.filter(p => p !== k); }
  }
  /* ---------------- ロボット ---------------- */
  seq(prg, n) {
    const S = DIM.s, P = DIM.pallet, st = [];
    const px = sx(S.end), pk = DIM.belt.top + 0.05;
    const tx = P.x + ((n % 3) - 1) * P.px, tz = P.z + (Math.floor(n / 3) - 0.5) * P.pz, ty = P.top + 0.05;
    const pick = () => st.push({ k: 'j', q: ik(px, pk + 0.24, 0, 0) }, { k: 'l', p: [px, pk, 0] }, { k: 'g', on: 1 }, { k: 'l', p: [px, pk + 0.24, 0] });
    const place = () => st.push({ k: 'j', q: ik(tx, ty + 0.26, tz, 0) }, { k: 'c', n }, { k: 'l', p: [tx, ty, tz] }, { k: 'g', on: 0, n }, { k: 'l', p: [tx, ty + 0.26, tz] });
    if (prg === 0) { pick(); place(); }
    if (prg === 1) pick();
    if (prg === 2) place();
    if (prg === 3) st.push({ k: 'j', q: HOME.slice() });
    return st;
  }
  fail(msg) { const r = this.rb; r.err = msg; r.busy = false; r.steps = []; this.ev('error', 'ロボット異常：' + msg); }
  start(prg, n) {
    const r = this.rb;
    if (r.busy || r.err) return false;
    if (prg > 3) { this.fail('プログラム ' + prg + ' は登録されていません'); return false; }
    if ((prg === 0 || prg === 2) && (n < 0 || n > 5)) { this.fail('置き位置 ' + n + ' は範囲外です（0〜5）'); return false; }
    r.prg = prg; r.steps = this.seq(prg, n); r.i = 0; r.t = 0; r.busy = true; r.done = false; r.jog = null; r.cur = null;
    return true;
  }
  stepRobot(dt, y, D) {
    const r = this.rb, go = y(O('30'));
    if (y(O('31')) && r.err) this.robotReset();
    if (go && !r.was) r.wait = 0.03;
    r.was = go;
    if (r.wait > 0) { r.wait -= dt; if (r.wait <= 0 && !r.busy) this.start(y(O('34')) + 2 * y(O('35')) + 4 * y(O('36')), D ? D[200] : 0); }
    if (r.done) { r.doneT += dt; if (!go && r.doneT > 0.1) r.done = false; }
    const q0 = r.q.slice();
    if (r.busy) this.runStep(dt);
    else if (r.jog && !r.err) {
      let mv = false;
      for (let i = 0; i < 6; i++) { const d = clamp(r.jog[i] - r.q[i], -VMAX[i] * 0.5 * dt, VMAX[i] * 0.5 * dt); if (Math.abs(d) > 1e-6) { r.q[i] += d; mv = true; } }
      if (!mv) r.jog = null;
    }
    r.speed = Math.max(...r.q.map((v, i) => Math.abs(v - q0[i]))) / Math.max(dt, 1e-6);
    r.grip += clamp((r.grab ? 1 : 0) - r.grip, -6 * dt, 6 * dt);
    const t = fk(r.q); r.tcp = t;
    if (r.hand) { r.hand.x = t.x; r.hand.y = t.y - 0.05; r.hand.z = t.z; r.hand.ry = 0; }
    /* パレット */
    const p = this.pallet, ex = y(O('32'));
    if (ex && !p.was && p.phase === 'in') this.swapPallet();
    p.was = ex;
    if (p.phase === 'out') { p.off += dt / 1.3; if (p.off >= 1) { p.phase = 'new'; p.off = 1; this.parts = this.parts.filter(w => w.where !== 'pal'); p.slots.fill(null); p.out++; } }
    else if (p.phase === 'new') { p.off -= dt / 1.3; if (p.off <= 0) { p.off = 0; p.phase = 'in'; } }
    for (const w of this.parts) if (w.where === 'pal') this.palPos(w);
  }
  palPos(w) { const P = DIM.pallet, n = w.n; w.x = P.x + ((n % 3) - 1) * P.px; w.z = P.z + (Math.floor(n / 3) - 0.5) * P.pz + this.palletZ(); w.y = P.top; w.ry = 0; }
  palletZ() { return ease(clamp(this.pallet.off, 0, 1)) * 1.1; }
  swapPallet() {
    const r = this.rb;
    if (this.pallet.phase !== 'in') return false;
    if (r.busy && (r.prg === 0 || r.prg === 2)) { this.ev('error', 'ロボット動作中にパレットを動かしました。接触のおそれがあります'); this.fail('パレット交換と干渉'); return false; }
    this.pallet.phase = 'out'; return true;
  }
  robotReset() {
    const r = this.rb;
    if (!this.power) return;
    if (r.hand) { this.parts = this.parts.filter(w => w !== r.hand); r.hand = null; }
    r.grab = false; r.err = ''; r.busy = false; r.done = false; r.steps = []; r.cur = null; r.jog = HOME.slice();
  }
  runStep(dt) {
    const r = this.rb;
    let s = r.steps[r.i];
    if (!s) { r.busy = false; r.done = true; r.doneT = 0; r.cycles++; return; }
    if (!r.cur) {
      const c = { t: 0 };
      if (s.k === 'j') { c.a = r.q.slice(); c.T = Math.max(0.12, ...s.q.map((v, i) => Math.abs(v - r.q[i]) * 1.875 / VMAX[i])); }
      if (s.k === 'l') { const p = fk(r.q); c.a = [p.x, p.y, p.z]; c.T = Math.max(0.2, Math.hypot(...s.p.map((v, i) => v - c.a[i])) * 1.875 / 0.95); }
      if (s.k === 'g') { c.T = 0.22; if (s.on) r.grab = true; }
      if (s.k === 'c') {
        c.T = 0;
        if (this.pallet.phase !== 'in') return this.fail('パレットがありません');
        if (r.hand && this.pallet.slots[s.n]) return this.fail('位置 ' + s.n + ' には、もうワークがあります');
      }
      r.cur = c;
    }
    const c = r.cur;
    c.t += dt;
    const u = c.T ? Math.min(1, c.t / c.T) : 1, e = ease(u);
    if (s.k === 'j') r.q = s.q.map((v, i) => c.a[i] + (v - c.a[i]) * e);
    if (s.k === 'l') { const p = s.p.map((v, i) => c.a[i] + (v - c.a[i]) * e); r.q = ik(p[0], p[1], p[2], 0); }
    if (u >= 1) {
      if (s.k === 'g') this.grasp(s);
      r.cur = null; r.i++;
      if (r.i >= r.steps.length) { r.busy = false; r.done = true; r.doneT = 0; r.cycles++; }
    }
  }
  grasp(s) {
    const r = this.rb;
    if (s.on) {
      const p = this.parts.find(w => w.where === 'belt' && Math.abs(w.s - DIM.s.end) < 0.03);
      if (p) { p.where = 'hand'; r.hand = p; } else this.ev('warn', '空づかみ：終端にワークがありません');
    } else {
      r.grab = false;
      const p = r.hand;
      if (p) { p.where = 'pal'; p.n = s.n; this.pallet.slots[s.n] = p; this.placed++; if (p.ng) { this.ngPlaced++; this.ev('warn', '不良品をパレットに積みました'); } this.palPos(p); }
      r.hand = null;
    }
  }
  jogJoint(i, d) {
    const r = this.rb;
    if (r.busy) return;
    r.jog = r.jog || r.q.slice();
    r.jog[i] = clamp(r.jog[i] + d, LIM[i][0], LIM[i][1]);
  }
  jogXYZ(dx, dy, dz) {
    const r = this.rb;
    if (r.busy) return;
    const p = fk(r.jog || r.q);
    const x = p.x + dx, y = clamp(p.y + dy, 0.5, 1.75), z = p.z + dz;
    const d = Math.hypot(x - R.x, z - R.z);
    if (d < 0.3 || d > 1.1) return;
    r.jog = ik(x, y, z, 0);
  }
  jogHome() { const r = this.rb; if (!r.busy) r.jog = HOME.slice(); }
  jogGrip(on) {
    const r = this.rb;
    if (r.busy) return;
    r.grab = on;
    const t = fk(r.q);
    if (on && !r.hand) { const p = this.parts.find(w => w.where === 'belt' && Math.hypot(w.x - t.x, w.y + 0.05 - t.y, w.z - t.z) < 0.07); if (p) { p.where = 'hand'; r.hand = p; } }
    if (!on && r.hand) { this.parts = this.parts.filter(w => w !== r.hand); r.hand = null; }
  }
  /* ---------------- 空圧ピック＆プレース ---------------- */
  stepPP(dt, y) {
    const p = this.pp, yh = y(O('20')), yv = y(O('21')), yc = y(O('22'));
    const h0 = p.h, v0 = p.v;
    let dh = (yh ? 1 : -1) * dt / 0.65, dv = (yv ? 1 : -1) * dt / 0.38;
    if (p.stuck === 'h' && yh) dh = 0;
    if (p.stuck === 'v' && yv) dv = 0;
    if (p.v > 0.2 && clamp(p.h + dh, 0, 1) !== p.h) {
      if (!p.crash) { p.crashes++; this.ev('error', '干渉：縦軸が下がったまま横へ動こうとしました'); }
      p.crash = true; dh = 0;
    } else if (p.v < 0.05) p.crash = false;
    p.h = clamp(p.h + dh, 0, 1); p.v = clamp(p.v + dv, 0, 1);
    p.vh = (p.h - h0) / dt; p.vv = (p.v - v0) / dt;
    p.vac = clamp(p.vac + (yc ? 1 : -1) * dt / 0.12, 0, 1);
    if (yc && p.vac > 0.9 && !p.hold && p.v > 0.97) {
      if (p.h < 0.03 && p.a) { p.hold = p.a; p.a = null; p.ta = 0; }
      else if (p.h > 0.97 && p.b) { p.hold = p.b; p.b = null; }
    }
    if (!yc && p.vac < 0.4 && p.hold) {
      if (p.v > 0.97 && p.h > 0.97 && !p.b) { p.b = p.hold; p.moved++; p.tb = 0; }
      else if (p.v > 0.97 && p.h < 0.03 && !p.a) p.a = p.hold;
      else { p.drops++; this.ev('error', '落下：持ち上げたまま吸着を切りました'); p.fall = { x: p.h, t: 0 }; }
      p.hold = null;
    }
    if (p.fall) { p.fall.t += dt; if (p.fall.t > 1.2) p.fall = null; }
    if (this.opt.ppAuto) {
      if (!p.a && !(p.hold && p.h < 0.4)) { p.ta += dt; if (p.ta > 0.9) { p.a = this.mk('pp'); p.ta = 0; p.na = 0; } }
      if (p.b && (p.v < 0.1 || p.h < 0.5)) { p.tb += dt; if (p.tb > 1.0) { p.b = null; p.tb = 0; } }
    }
  }
  /* ---------------- 水槽 ---------------- */
  stepTank(dt, y, D) {
    const t = this.tk;
    const cmd = y(O('40')) ? 1 : D ? clamp(D[110] / 4000, 0, 1) : 0;
    t.pump += (cmd - t.pump) * Math.min(1, dt / 0.35);
    const inn = 13 * t.pump, out = (9 * t.valve + (y(O('41')) ? 9 : 0)) * Math.sqrt(Math.max(0, t.level) / 100);
    t.flow = inn; t.out = out;
    t.level = clamp(t.level + (inn - out) * dt, 0, 103);
    if (t.level > 102 && !t.over) { t.over = true; this.ev('error', '水槽があふれました'); }
    if (t.level < 95) t.over = false;
  }
  /* ---------------- 入力 ---------------- */
  sense() {
    const X = this.X, S = DIM.s, c = this.cut, set = (n, v) => { X[O(n)] = v && !c['X' + n] ? 1 : 0; };
    set('0', this.pb[0]); set('1', this.opt.pb2nc ? !this.pb[1] : this.pb[1]); set('2', this.pb[2]); set('3', this.pb[3]);
    set('4', this.sel); set('5', this.door); set('7', !this.es);
    let a = 0, b = 0, e = 0, t = 0;
    for (const p of this.parts) if (p.where === 'belt') {
      if (Math.abs(p.s - S.in) < 0.062) a = 1;
      if (Math.abs(p.s - S.insp) < 0.062) { b = 1; if (p.ng) t = 1; }
      if (Math.abs(p.s - S.end) < 0.05) e = 1;
    }
    set('10', a); set('11', b); set('12', e); set('13', t);
    set('14', this.rej.ext > 0.97); set('15', this.rej.ext < 0.03);
    set('16', Math.floor(this.pos / 0.025) & 1); set('17', this.canFeed());
    const p = this.pp;
    set('20', p.h < 0.03); set('21', p.h > 0.97); set('22', p.v < 0.03); set('23', p.v > 0.97);
    set('24', !!p.hold); set('25', !!p.a); set('26', !!p.b); set('27', 1);
    const r = this.rb;
    set('30', !r.busy && !r.done && !r.err && !r.jog); set('31', r.busy); set('32', r.done); set('33', !!r.hand); set('34', !!r.err);
    set('35', this.pallet.phase === 'in'); set('36', r.q.every((v, i) => Math.abs(v - HOME[i]) < 0.01));
    set('40', this.tk.level >= 25); set('41', this.tk.level >= 75);
  }
}
G.PLANT = { Plant, DIM, ik, fk, HOME, LIM, PRG, sx, O };
})(typeof window !== 'undefined' ? window : globalThis);
