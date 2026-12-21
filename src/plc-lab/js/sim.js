/* PLC＋設備を 10ms 刻みで動かす。実機モードも自動判定も同じものを使う */
(function (G) {
'use strict';
const { Plc, dev, fromIL } = G.PLC;
const { Plant, O } = G.PLANT;
const DT = 10;

class Sim {
  constructor(opt) {
    opt = opt || {};
    this.plc = new Plc();
    this.plant = opt.bench ? null : new Plant(opt.plant);
    this.xin = new Uint8Array(64);          // bench のときの入力
    this.fx = {}; this.fy = {};             // 強制ON/OFF
    this.yo = new Uint8Array(64);
    this.ms = 0;
    this.tr = null;
  }
  load(prog, keep) {
    const p = typeof prog === 'string' ? fromIL(prog) : prog;
    const e = this.plc.load(p, keep);
    if (!e.length && !keep) this.plc.start();
    return e;
  }
  inputs() {
    const src = this.plant ? this.plant.X : this.xin;
    const keys = Object.keys(this.fx);
    if (!keys.length) return src;
    const x = this._x || (this._x = new Uint8Array(64));
    x.set(src);
    for (const k of keys) x[k] = this.fx[k];
    return x;
  }
  outputs() {
    this.yo.set(this.plc.out);
    for (const k in this.fy) this.yo[k] = this.fy[k];
    return this.yo;
  }
  step() { this.plc.scan(this.inputs(), DT); this.tail(); }
  tail() {                                  // PLCの1周のあと：設備と時計を10ms進める
    if (this.plant) this.plant.step(DT / 1000, this.outputs(), this.plc.m.D);
    this.ms += DT;
    if (this.tr) this.tr.sample(this);
  }
  run(ms) { for (let t = 0; t < ms; t += DT) this.step(); }
  set(name, v) {                            // 'X0' などを操作
    const d = dev(name), n = d.n, p = this.plant;
    if (!p) { this.xin[n] = v ? 1 : 0; return; }
    if (n < 4) p.pb[n] = v ? 1 : 0;
    else if (n === 4) p.sel = v ? 1 : 0;
    else if (n === 5) p.door = v ? 1 : 0;
    else if (n === 7) p.es = v ? 0 : 1;
    else this.fx[n] = v ? 1 : 0;
    p.sense();
  }
  press(name, ms) { this.set(name, 1); this.run(ms || 150); this.set(name, 0); }
  on(name) { return this.read(name) !== 0; }
  read(name) {
    const d = dev(name);
    if (d.k === 'Y') return this.outputs()[d.n];
    if (d.k === 'X') return this.inputs()[d.n];
    if (d.k === 'D' || d.k === 'Z') return this.plc.rd(d);
    return this.plc.m[d.k][d.n];
  }
  word(name) { return this.plc.rd(dev(name)); }
}

/* 変化点だけを記録するトレース */
class Trace {
  constructor(sig) { this.sig = sig; this.d = sig.map(dev); this.ch = sig.map(() => []); this.t = 0; this.marks = []; }
  sample(sim) {
    this.t = sim.ms;
    this.d.forEach((d, i) => {
      const v = d.k === 'D' || d.k === 'C' || d.k === 'T' && false ? sim.plc.rd(d) : sim.read(this.sig[i]);
      const c = this.ch[i];
      if (!c.length || c[c.length - 1][1] !== v) c.push([sim.ms, v]);
    });
  }
}
class Fail extends Error {}
/* テスト台本から使う道具 */
class Bench {
  constructor(sim) { this.s = sim; }
  get plant() { return this.s.plant; }
  run(ms) { this.s.run(ms); }
  press(x, ms) { this.s.press(x, ms || 150); }
  hold(x) { this.s.set(x, 1); this.s.run(30); }
  off(x) { this.s.set(x, 0); this.s.run(30); }
  on(n) { return this.s.on(n); }
  word(n) { return this.s.word(n); }
  ok(c, msg) { if (!c) throw new Fail(msg); }
  want(n, v, msg) { if ((this.s.read(n) !== 0) !== !!v) throw new Fail(msg || n + ' が ' + (v ? 'ON' : 'OFF') + ' になりません'); }
  until(f, ms, msg) { for (let t = 0; t < ms; t += DT) { if (f()) return t; this.s.step(); } if (msg) throw new Fail(msg); return -1; }
  keep(n, v, ms, msg) { for (let t = 0; t < ms; t += DT) { this.s.step(); this.want(n, v, msg); } }
  never(f, ms, msg) { for (let t = 0; t < ms; t += DT) { this.s.step(); if (f()) throw new Fail(msg); } }
}
/* 課題の自動判定。tests: [{name, run(t)}] */
function judge(mission, prog) {
  const errs = G.PLC.check(prog).filter(e => e.level === 'error');
  if (errs.length) return { pass: false, errs, tests: [] };
  const tests = [];
  for (const t of mission.tests) {
    const sim = new Sim({ bench: mission.bench, plant: Object.assign({}, mission.plant, t.plant) });
    if (mission.xinit) for (const k in mission.xinit) sim.set(k, mission.xinit[k]);
    sim.load(prog);
    sim.tr = new Trace(mission.sig);
    const r = { name: t.name, pass: true, msg: '', trace: sim.tr };
    try { sim.run(100); t.run(new Bench(sim)); }
    catch (e) {
      if (!(e instanceof Fail)) throw e;
      r.pass = false; r.msg = e.message; r.at = sim.ms;
      sim.run(300);
    }
    if (r.pass && sim.plc.err) { r.pass = false; r.msg = '演算エラー：' + sim.plc.err; }
    sim.run(100);
    r.trace.t = sim.ms;
    tests.push(r);
    if (!r.pass) break;
  }
  return { pass: tests.every(t => t.pass), errs: [], tests };
}
G.SIM = { Sim, Trace, Bench, judge, DT };
})(typeof window !== 'undefined' ? window : globalThis);
