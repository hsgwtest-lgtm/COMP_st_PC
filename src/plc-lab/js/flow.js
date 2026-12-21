/* スーパースロー：PLCの1周を「入力の取込み・演算・出力の更新」に分け、信号の通り道を青い点で見せる。
   変化がない間はふつうの速さで回し、何かが変わる周だけ、直前まで巻き戻してゆっくり再生する */
(function (G) {
'use strict';
const { dev, oct } = G.PLC, NS = 'http://www.w3.org/2000/svg';
const RATE = [0.5, 1, 2.2], V = 0.1, GAP = 24;       // 速さの3段階、点の速さ（px/ms）、接点を抜けるときのため（px相当）
const BIT = ['X', 'Y', 'M', 'SM', 'T', 'ST', 'C'], SYM = { 5: '＝', 6: '≠', 7: '＞', 8: '＜', 9: '≧', 10: '≦' };
const DST = { MOV: 1, ADD: 2, SUB: 2, MUL: 2, DIV: 2, INC: 0, DEC: 0, BCD: 1, BIN: 1, PID: 3 };   // 結果が入る番号の位置
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = u => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u));

/* ================= PLCの中身を控える・戻す ================= */
class Snap {
  constructor(c) {
    this.c = c; const a = [...Object.values(c.m), c.tv.T, c.tv.ST, c.tc.T, c.tc.ST, c.cv, c.cp, c.out];
    c.code.forEach(r => a.push(r.prev, r.oprev, r.inp, r.outp, r.on));
    this.a = a.map(x => [x, x.slice()]); this.of = new Map(this.a);
    this.s = c.code.map(r => ({ mem: [], on: r.outs.map(() => 0), ln: r.links.map(l => l.map(() => 0)) })); this.save();
  }
  save() {
    const c = this.c; for (const [x, y] of this.a) y.set(x); this.t = [c.time, c.scans, c.err];
    c.code.forEach((r, i) => { const s = this.s[i]; s.mem = r.mem.map(m => m && Object.assign({}, m)); r.outs.forEach((o, k) => { s.on[k] = o.on; }); r.links.forEach((l, k) => l.forEach((q, j) => { s.ln[k][j] = q[2]; })); });
  }
  back() {
    const c = this.c; for (const [x, y] of this.a) x.set(y); [c.time, c.scans, c.err] = this.t;
    c.code.forEach((r, i) => { const s = this.s[i]; r.mem = s.mem.map(m => m && Object.assign({}, m)); r.outs.forEach((o, k) => { o.on = s.on[k]; }); r.links.forEach((l, k) => l.forEach((q, j) => { q[2] = s.ln[k][j]; })); });
  }
  /* 行 i の結果が、控えたときと同じか */
  same(r, i) { return [r.inp, r.outp, r.on].every(a => { const b = this.of.get(a); return a.every((v, k) => v === b[k]); }) && r.outs.every((o, k) => o.on === this.s[i].on[k]); }
}

/* ================= 信号の通り道 =================
   計算し終えた1行から、どの線をいつ通るかを並べる。時間の単位は px（点の速さで割ると ms） */
function route(r, g) {
  const { R, C, cells, inp, on, links, outs } = r, X = c => g.rl + c * g.cw, Y = y => y * g.rh + g.cy, segs = [], stops = [], T = [], D = [];
  T[0] = Array(R).fill(Infinity); for (let y = 0; y < R; y++) if (cells[y * C]) T[0][y] = 0;
  const seg = (t0, t1, x0, y0, x1, y1, o) => segs.push(Object.assign({ t0, t1, x0, y0, x1, y1 }, o));
  for (let c = 0; c < C; c++) {
    const d = Array(R).fill(Infinity);
    for (let y = 0; y < R; y++) {
      const k = y * C + c, e = cells[k], t = T[c][y]; if (!e || !inp[k] || t === Infinity) continue;
      const a = X(c), b = X(c + 1), m = (a + b) / 2, yy = Y(y);
      if (e.t === 0) { seg(t, t + g.cw, a, yy, b, yy, { k, s: 'L' }); d[y] = t + g.cw; continue; }
      const h = e.t >= 5 ? g.cw / 2 - 4 : 6.5, t1 = t + (m - h - a); seg(t, t1, a, yy, m - h, yy, { k, s: 'L' });
      if (!on[k]) { stops.push({ t: t1, x: m - h, y: yy, k }); continue; }
      const t2 = t1 + 2 * h + GAP; seg(t1, t2, m - h, yy, m + h, yy, { k, s: 'gap' }); d[y] = t2 + (b - m - h); seg(t2, d[y], m + h, yy, b, yy, { k, s: 'R' });
    }
    const q = d.slice();
    for (const [a, b, any] of links[c + 1]) if (any) {       // 縦線：先に届いた段から、ほかの段へ広がる
      for (let y = a; y <= b; y++) for (let p = a; p <= b; p++) q[y] = Math.min(q[y], d[p] + Math.abs(p - y) * g.rh);
      for (let y = a + 1; y <= b; y++) { const dn = q[y - 1] + g.rh <= q[y] + 0.01, f = dn ? y - 1 : y, t = q[f]; if (t === Infinity) continue;
        /* その先に何もない段へは、線の色だけを付ける（点は出さない） */
        let go = 0; for (let z = dn ? y : a; z <= (dn ? b : y - 1); z++) if (c + 1 < C ? cells[z * C + c + 1] : outs.some(o => o.y === z)) go = 1;
        seg(t, t + g.rh, X(c + 1), Y(f), X(c + 1), Y(dn ? y : y - 1), { v: [y, c + 1], still: !go }); }
    }
    D[c + 1] = d; T[c + 1] = q;
  }
  outs.forEach((o, i) => {
    const t = T[C][o.y]; if (!o.on || t === Infinity) return;
    const a = X(C), b = g.w - g.rr, m = (a + b) / 2, h = o.op === 'OUT' ? Math.min(30, g.ow / 2 - 12) : g.ow / 2 - 5, yy = Y(o.y), t1 = t + (m - h - a), t2 = t1 + GAP;
    seg(t, t1, a, yy, m - h, yy, { o: i, s: 'L' }); seg(t2, t2 + (b - m - h), m + h, yy, b, yy, { o: i, s: 'R' });
  });
  /* 出力の段 y に届いた信号が、どの接点を通ってきたか（左から順） */
  const path = y => { const l = []; for (let c = C; c > 0; c--) { if (D[c][y] > T[c][y] + 0.01) { let p = y; for (let z = 0; z < R; z++) if (Math.abs(D[c][z] + Math.abs(z - y) * g.rh - T[c][y]) < 0.01) p = z; y = p; } const k = y * C + c - 1; if (!cells[k]) break; if (cells[k].t) l.unshift(k); } return l; };
  return { segs, stops, path, end: Math.max(1, ...segs.map(s => s.t1), ...stops.map(s => s.t)) };
}

/* ================= ことばにする ================= */
const val = (c, d) => c.rd(d), sec = ms => (ms / 1000).toFixed(1) + '秒';
/* 命令を実行する前の状態。あとで「変わった・変わらない」を言うために控える */
function before(c, r, o, i) { const d = o.a[0], k = d && d.k, w = o.a[DST[o.op]]; return { b: c.m[k] && k !== 'D' && k !== 'Z' ? c.m[k][d.n] : 0, t: c.tv[k] ? c.tv[k][d.n] : 0, go: c.tc[k] ? c.tc[k][d.n] : 0, cp: k === 'C' ? c.cp[d.n] : 0, was: r.oprev[i], w: w ? val(c, w) : 0 }; }
function contact(e) { const s = e.d && `{${e.d.s}}`; return e.t === 2 ? s + ' のb接点' : e.t === 3 ? s + ' の立上り接点' : e.t === 4 ? s + ' の立下り接点' : e.t >= 5 ? `「${e.a.s}${SYM[e.t]}${e.b.s}」` : s; }
function why(c, e, one) {                // 通れない理由。one＝止まった場所が1つだけのとき
  const s = e.d && `{${e.d.s}}`, b = e.d && c.m[e.d.k][e.d.n];
  if (e.t === 1) return `${s} がOFF`; if (e.t === 2) return one ? `${s} がONなので、b接点が開いて、ここで止まる` : `${s} がON（b接点は開く）`;
  if (e.t === 3) return !b ? `${s} がOFF` : one ? `${s} はONのまま。変わった瞬間ではないので、ここで止まる` : `${s} はONのまま（立上りではない）`;
  if (e.t === 4) return b ? `${s} がまだON` : one ? `${s} はOFFのまま。変わった瞬間ではないので、ここで止まる` : `${s} はOFFのまま（立下りではない）`;
  const n = [e.a, e.b].filter(d => !/^[KH]$/.test(d.k)).map(d => `{${d.s}} は${val(c, d)}`).join('、'), t = `「${e.a.s}${SYM[e.t]}${e.b.s}」に合わない`; return one ? `${n}で、${t}ので、ここで止まる` : `${n}（${t}）`;
}
function effect(c, o, p, wrote) {        // 出力側で起きたこと
  const on = o.on, d = o.a[0], s = d && `{${d.s}}`, bit = d && c.m[d.k] && !/^[DZ]$/.test(d.k) ? c.m[d.k][d.n] : 0, up = on && !p.was, run = on && (!o.pulse || up);
  const turn = () => (bit ? (p.b ? `${s} はONのまま` : `${s} がONになる`) : p.b ? `${s} がOFFになる` + (wrote && wrote.has(d.s) ? '（上の行の結果を、上書きする）' : '') : `${s} はOFFのまま`);
  switch (o.op) {
    case 'OUT':
      if (d.k === 'T' || d.k === 'ST') {
        const set = sec(val(c, o.k) * 100);
        if (on) return bit ? (p.b ? `${s} はONのまま` : `${s} に届き続け、設定の${set}になった。${s} がONになる`) : p.go ? `${s} は時間を測っている（${sec(c.tv[d.k][d.n])}／${set}）` : `${s} が時間を測り始める（設定 ${set}）`;
        if (d.k === 'ST') return p.t ? `${s} は止まるが、測った時間は残る（${sec(p.t)}）` : `${s} は止まったまま`;
        return p.t || p.b ? `${s} は0秒に戻る` : `${s} は止まったまま`;
      }
      if (d.k === 'C') { const n = `${c.cv[d.n]}回／${val(c, o.k)}回`; return up && !p.b ? `${s} が1回数える（${n}）` + (bit ? `。設定に届き、${s} がONになる` : '') : on ? `${s} は数えない（ONのままなので）` : `${s} は、次にONになるのを待つ`; }
      return turn();
    case 'PLS': case 'PLF': return bit ? `${s} が、この1周だけONになる` : turn();
    case 'SET': return run ? (p.b ? `${s} はONのまま` : `${s} をONにして、覚えておく`) : `SETは実行しない。${s} は${bit ? 'ON' : 'OFF'}のまま`;
    case 'RST': { const z = /^(D|Z|T|ST|C)$/.test(d.k); return run ? (z ? `${s} を0に戻す` : p.b ? `${s} をOFFに戻す` : `${s} はOFFのまま`) : 'RSTは実行しない'; }
    case 'ALT': return run ? `${s} を逆にして、${bit ? 'ON' : 'OFF'}にする` : 'ALTは実行しない';
  }
  const name = o.op + (o.pulse ? 'P' : ''); if (!run) return on ? `${name}は実行しない（ONになった最初の1周だけ）` : `${name}は実行しない`;
  if (o.op === 'ZRST') return `${s} から {${o.a[1].s}} までを、まとめて0にする`; if (o.op === 'SFTL') return `{${o.a[1].s}} から並ぶ${val(c, o.a[2])}個を、${val(c, o.a[3])}つずらす`;
  const w = o.a[DST[o.op]]; return `${name}を実行し、${w.k === 'KN' ? w.s : `{${w.s}}`} は${val(c, w)}${val(c, w) === p.w ? 'のまま' : 'になる'}`;
}
/* 1行の計算を、短い文にする */
function words(c, r, P, pre, wrote) {
  const w = r.outs.find(o => o.on), E = !w && r.outs.length > 1 && r.outs.every(o => o.op !== 'OUT') ? ['命令は、どれも実行しない'] : r.outs.map((o, i) => effect(c, o, pre[i], wrote));
  const eff = E.slice(0, 2).join('。') + (E.length > 2 ? `。ほか${E.length - 2}つも同じように決まる` : '') + '。';
  if (w) {
    const l = P.path(w.y).map(k => r.cells[k]), t = l.map(contact).reduce((a, q) => a + (a && 'と') + (a && q[0] === '{' ? ' ' : '') + q + (q.endsWith('}') ? ' ' : ''), '');
    return `${t}を通って、${eff}${l.some(e => e.t === 3 || e.t === 4) ? '（変わった瞬間の、この1周だけ通る）' : ''}`;
  }
  const l = [...new Map(P.stops.map(q => [why(c, r.cells[q.k]), r.cells[q.k]])).values()], na = t => t + (/(ON|OFF|）)$/.test(t) ? 'な' : '');
  if (l.length === 1) { const t = why(c, l[0], 1); return (t.endsWith('止まる') ? t : `${t}なので、ここで止まる`) + '。' + eff; }
  return `${na(l.slice(0, 2).map(e => why(c, e)).join('、'))}${l.length > 2 ? 'ど' : 'の'}で、どの段も途中で止まる。`.replace('などで', 'など') + eff;
}

/* ================= 画面 ================= */
const svg = (t, c, p) => { const e = document.createElementNS(NS, t); if (c) e.setAttribute('class', c); if (p) p.append(e); return e; };
const dot = (p, c) => { const g = svg('g', 'dot ' + (c || ''), p), s = /mem/.test(c) ? 0.8 : 1; svg('circle', 'a', g).setAttribute('r', 11 * s); svg('circle', 'b', g).setAttribute('r', 5.5 * s); return g; };
const put = (e, x, y) => e.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
let lay = null; const layer = () => { if (!lay) { lay = svg('svg', '', document.body); lay.id = 'fly'; lay.setAttribute('aria-hidden', 'true'); } return lay; };

class Flow {
  /* sim, lad,  src(X)・dst(Y)＝部品がある場所,  clip()＝ラダーが見えている範囲,  follow(要素)＝見える位置へ,
     after()＝10msごと,  say(文, 段),  turn()＝操作ボタンの描き直し,  hold(X, 0/1)＝押しボタンの見た目 */
  constructor(o) {
    this.o = o; this.sim = o.sim; this.lad = o.lad; this.sp = 1; this.ac = 0; this.rel = new Map(); this.halt = false; this.one = false; this.n = 0;
    this.ov = svg('g', '', layer()); this.lad.hook = () => this.cut(); this.lad.el.classList.add('slow'); this.prep(); this.code.length > 8 ? this.idle() : this.begin(true);      // 長いプログラムは全部を見せると長いので、変化を待つところから始める
  }
  get c() { return this.sim.plc; }
  prep() {
    const c = this.c, seen = new Map(); this.code = c.code; this.sn = new Snap(c);
    this.code.forEach(r => r.cells.forEach(e => { if (e && e.d) seen.set(e.d.s, e.d); })); this.used = [...seen.values()];
    this.eye = this.used.filter(d => d.k !== 'SM').map(d => [c.m[d.k], this.sn.of.get(c.m[d.k]), d.n]);
  }
  /* 次の1周で、接点の番号か出力が変わるか。時計（SM）だけの変化は数えない */
  changed() { return this.eye.some(([a, b, n]) => a[n] !== b[n]) || this.code.some((r, i) => r.outs.some((o, k) => o.on !== this.sn.s[i].on[k])); }
  ahead() { this.sn.save(); this.c.scan(this.sim.inputs(), 10); if (this.changed()) { this.sn.back(); return true; } this.tail(); return false; }
  tail() { this.sim.tail(); if (this.o.after) this.o.after(); }

  tick(ms) {
    if (this.c.code !== this.code) { this.clean(); this.mode = 'wait'; this.prep(); }
    this.ov.style.display = ''; if (this.mode === 'play') return this.play(ms);
    this.ac = Math.min(120, this.ac + ms);
    while (this.ac >= 10) { this.ac -= 10; this.free(10); if (!this.c.run) { this.tail(); continue; } if (this.ahead()) { this.ac = 0; return this.begin(false); } }
    this.lad.tick(this.c, this.c.run);
  }
  rest() { this.ov.style.display = 'none'; }        // 画面の外へ出たとき

  /* ---------------- 再生 ---------------- */
  begin(full) {
    if (full) this.sn.save(); this.mode = 'play'; this.full = full; this.n++; this.wrote = new Set(); this.im = {}; for (const k of BIT) this.im[k] = this.c.m[k].slice();
    this.lad.all(this.c); this.by = new Map(); this.lad.refs.forEach(f => f && f.cells.forEach(e => { if (!e.B || !e.c.d) return; e.d0 = dev(e.c.d); const l = this.by.get(e.d0.s); l ? l.push(e) : this.by.set(e.d0.s, [e]); }));
    this.show(); this.plan = ['in', ...this.code.keys(), 'out']; this.k = -1; this.next(); this.o.turn(this);
  }
  play(ms) {
    if (this.halt) { if (this.hang) this.hang(); return; } if (this.fin) return this.next();
    while (this.one && this.acts[this.a] && this.acts[this.a].read) this.a++;
    const A = this.acts[this.a], r = RATE[this.sp];
    if (A) {
      this.t += ms * (A.read ? clamp(r, 0.7, 1.5) : r); const u = Math.min(1, this.t / A.T); if (A.draw) A.draw(u); this.hang = A.draw ? () => A.draw(u) : null;
      if (u < 1) return; this.hang = null; if (A.end) A.end(); this.t = 0; if (++this.a < this.acts.length) return;
    }
    this.fin = true; if (this.one) { this.halt = true; this.o.turn(this); }
  }
  next() {
    if (this.leave) { this.leave(); this.leave = null; } if (++this.k >= this.plan.length) return this.done();
    const p = this.plan[this.k]; this.acts = []; this.a = 0; this.t = 0; this.fin = false; this.hang = null; p === 'in' ? this.stIn() : p === 'out' ? this.stOut() : this.stRung(p);
  }
  done() { this.c.end(); this.tail(); if (this.ahead()) this.begin(false); else this.idle(); }
  idle() { this.mode = 'wait'; this.n = 0; this.one = this.halt = false; this.clean(); this.say(-1, '変化がないので、ふつうの速さで動いています。**ボタンを押すと、その瞬間からスローになります。**'); this.o.turn(this); }
  clean() { if (this.leave) { this.leave(); this.leave = null; } this.ov.textContent = ''; this.lad.el.classList.remove('calc'); this.lad.fresh(); }
  /* 途中の1周を、動きなしで最後まで終わらせる */
  cut() { if (this.mode !== 'play') return; const c = this.c; for (let j = this.k + 1; j < this.plan.length; j++) if (typeof this.plan[j] === 'number') c.exec(this.code[this.plan[j]]); c.refreshOut(); c.end(); this.tail(); this.idle(); }
  end() { if (this.c.code === this.code) this.cut(); this.rel.forEach((t, x) => { this.sim.set(x, 0); this.press(x, 0); }); this.rel.clear(); this.clean(); this.ov.remove(); this.lad.hook = null; this.lad.el.classList.remove('slow'); }

  /* ---------------- 操作 ---------------- */
  toggle() { if (this.mode === 'wait') { this.one = false; this.begin(true); } else { this.halt = !this.halt; this.one = false; } this.o.turn(this); }
  step() { this.one = true; if (this.mode === 'wait') this.begin(true); else { this.halt = false; if (this.fin) this.next(); } this.o.turn(this); }
  speed() { this.sp = (this.sp + 1) % RATE.length; this.o.turn(this); }
  press(x, v) { if (this.o.hold) this.o.hold(x, v); }
  /* 指を離しても、押したことによる変化を見せ終えるまでは、押したままにしておく */
  input(x, v) { if (v) { this.rel.delete(x); this.sim.set(x, 1); this.press(x, 1); } else this.rel.set(x, 350); }
  free(ms) { this.rel.forEach((t, x) => { if (t > ms) this.rel.set(x, t - ms); else { this.rel.delete(x); this.sim.set(x, 0); this.press(x, 0); } }); }

  /* ---------------- 表示の部品 ---------------- */
  say(ph, t) { this.o.say(t, ph, this.n); }
  show() { this.by.forEach(l => l.forEach(e => { if (e.c.t !== 'NO' && e.c.t !== 'NC') return; const v = this.im[e.d0.k][e.d0.n]; e.g.classList.toggle('on', !!(e.c.t === 'NC' ? 1 - v : v)); })); }
  pull() { for (const k of ['Y', 'M', 'T', 'ST', 'C']) this.im[k].set(this.c.m[k]); this.show(); }
  pos(q) {
    if (!q) return null; if (typeof q === 'function') return q(); const r = q.getBoundingClientRect(); if (!r.width && !r.height) return null;
    let x = r.left + r.width / 2, y = r.top + r.height / 2; if (this.lad.el.contains(q)) { const c = this.o.clip && this.o.clip(); if (c) { x = clamp(x, c.left + 4, c.right - 4); y = clamp(y, c.top + 4, c.bottom - 4); } } return [x, y];
  }
  /* 部品から部品へ飛ぶ点。行き先は毎コマ測り直すので、スクロールしてもずれない */
  fly(a, b, cls) {
    const l = svg('path', 'fp ' + cls, this.ov), d = dot(this.ov, cls);
    const go = u => { const p = this.pos(a), q = this.pos(b); if (!p || !q) { l.style.display = d.style.display = 'none'; return; } l.style.display = d.style.display = ''; const k = 0.14, cx = (p[0] + q[0]) / 2 - (q[1] - p[1]) * k, cy = (p[1] + q[1]) / 2 + (q[0] - p[0]) * k, e = ease(u), f = 1 - e; l.setAttribute('d', `M${p[0].toFixed(1)} ${p[1].toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${q[0].toFixed(1)} ${q[1].toFixed(1)}`); put(d, f * f * p[0] + 2 * f * e * cx + e * e * q[0], f * f * p[1] + 2 * f * e * cy + e * e * q[1]); };
    go(0); return { go, off() { l.remove(); d.remove(); } };
  }
  wave(e) { const g = this.lad.g, s = e.g.ownerSVGElement; if (!s) return; const q = svg('circle', 'wave', s); q.setAttribute('cx', g.rl + (e.x + 0.5) * g.cw); q.setAttribute('cy', e.y * g.rh + g.cy); q.setAttribute('r', 9); setTimeout(() => q.remove(), 750); }

  /* ---------------- 段階ごとの動き ---------------- */
  stIn() {
    const c = this.c, old = this.im.X, xs = this.used.filter(d => d.k === 'X'); c.refreshIn(this.sim.inputs()); c.begin(10); this.im.SM.set(c.m.SM); this.show();
    const ch = xs.filter(d => old[d.n] !== c.m.X[d.n]), all = this.full && this.n === 1, F = [], nm = d => `${G.IO.short(d.s)} {${d.s}}`; let top = null;
    (all ? xs : ch).forEach(d => { const s = this.o.src(d.s); (this.by.get(d.s) || []).forEach(e => { top = top || e; F.push(this.fly(s, e.B, c.m.X[d.n] ? '' : 'off')); }); });
    const on = xs.filter(d => c.m.X[d.n]);
    this.say(0, ch.length ? `入力の状態を、まとめて写し取る。${ch.slice(0, 3).map(d => `${nm(d)} が${c.m.X[d.n] ? 'ON' : 'OFF'}になった`).join('。')}。` : all ? `入力の状態を、まとめて写し取る。${!xs.length ? 'この回路は、入力を使っていない。' : on.length ? `いまONなのは ${on.slice(0, 4).map(d => `{${d.s}}`).join('')}${on.length > 4 ? 'など' : ''}。` : 'いまは、どれもOFF。'}` : `${this.n}周目。前の周から0.01秒後で、入力は変わっていない。`);
    if (F.length) { this.o.follow(top.g.closest('.rung')); this.acts.push({ T: 1000, draw: u => F.forEach(f => f.go(u)), end: () => { F.forEach(f => f.off()); this.im.X.set(c.m.X); this.show(); ch.forEach(d => (this.by.get(d.s) || []).forEach(e => this.wave(e))); } }); } else this.im.X.set(c.m.X);
    this.acts.push({ T: F.length ? 1100 : 900, read: 1 });
  }
  stRung(j) {
    const c = this.c, r = this.code[j], box = this.lad.el.children[r.i], f = this.lad.refs[r.i], pre = r.outs.map((o, i) => before(c, r, o, i)); c.exec(r);
    if (!f || !box) return; box.classList.add('exec'); this.lad.el.classList.add('calc'); this.leave = () => { box.classList.remove('exec'); this.lad.el.classList.remove('calc'); };
    const fin = () => { r.outs.forEach(o => { if (o.op === 'OUT') this.wrote.add(o.a[0].s); }); };
    if (!this.full && this.code.length > 4 && this.sn.same(r, j)) { this.pull(); fin(); this.acts.push({ T: 70 }); return; }      // 長いプログラムでは、前の周と同じ行は流すだけにする
    const P = route(r, this.lad.g), at = new Map(f.cells.map(e => [e.y * r.C + e.x, e])), ov = svg('g', 'flow', box.querySelector('svg')), add = (e, k) => e && e.classList.add(k), cut = (e, k) => e && e.classList.remove(k), outOf = o => f.outs.find(e => e.y === o.y), old = this.leave;
    this.leave = () => { ov.remove(); old(); }; const txt = `回路${r.i + 1}${this.code.length > 4 ? '／' + this.code.length : ''}：` + words(c, r, P, pre, this.wrote); this.o.follow(box); this.say(1, txt); fin();
    f.cells.forEach(e => { cut(e.L, 'p'); cut(e.R, 'p'); if (e.c.t !== 'NO' && e.c.t !== 'NC' && e.c.t !== 'H') cut(e.g, 'on'); }); f.links.forEach(e => cut(e.p, 'p')); f.outs.forEach(e => { cut(e.L, 'p'); cut(e.R, 'p'); if (e.o.op !== 'OUT') cut(e.g, 'on'); });
    const tag = (e, y, t, k) => {                         // 接点のすぐ右上に「通る・止まる」
      const g = this.lad.g, nm = e.g.querySelector('.dv'), cmp = e.c.a, w = nm && !cmp ? nm.getComputedTextLength() / 2 : 0; if (g.cw < 62) return;
      const q = svg('text', 'tg ' + k, ov); q.setAttribute('x', g.rl + (e.x + (cmp ? 1 : 0.5)) * g.cw + Math.max(cmp ? 19 : 28, w + 20)); q.setAttribute('y', y - 8); q.setAttribute('font-size', 11); q.textContent = t;
    };
    const run = d => {
      for (const s of P.segs) {
        if (s.q === 2 || d < s.t0) continue; const e = s.k != null ? at.get(s.k) : null;
        if (!s.q) { s.q = 1; if (!s.still) { s.d = dot(ov); if (s.s !== 'gap') s.l = svg('path', 'w p', ov); else { add(e.g, 'on'); tag(e, s.y0, '通る', 'ok'); } } }
        if (d >= s.t1) { s.q = 2; if (s.d) s.d.remove(); if (s.l) s.l.remove(); if (s.v) { const q = f.links.find(z => z.y === s.v[0] && z.c === s.v[1]); if (q) add(q.p, 'p'); } else if (e) { if (s.s !== 'gap') add(e[s.s], 'p'); } else { const q = outOf(r.outs[s.o]); if (q) { add(q[s.s], 'p'); add(q.g, 'on'); } } continue; }
        if (s.still) continue; const u = (d - s.t0) / (s.t1 - s.t0), x = s.x0 + (s.x1 - s.x0) * u, y = s.y0 + (s.y1 - s.y0) * u; if (s.l) s.l.setAttribute('d', `M${s.x0} ${s.y0}L${x.toFixed(1)} ${y.toFixed(1)}`); put(s.d, x, y);
      }
      for (const s of P.stops) if (!s.q && d >= s.t) { s.q = 1; put(dot(ov, 'stop'), s.x - 3, s.y); tag(at.get(s.k), s.y, '止まる', 'ng'); }
    };
    this.acts.push({ T: 260 }, { T: P.end / V, draw: u => run(u * P.end), end: () => {
      f.outs.forEach(e => { const o = r.outs.find(q => q.y === e.y); e.g.classList.toggle('on', !!(o && o.on)); }); this.lad.refs.forEach(q => q && this.lad.vals(q, c, true)); if (this.o.vals) this.o.vals();
      /* 番号の値が変わったら、同じ番号の接点もいっしょに変わる */
      const F = []; this.used.forEach(d => { if (d.k === 'X' || d.k === 'SM' || this.im[d.k][d.n] === c.m[d.k][d.n]) return; const s = f.outs.find(e => e.o.a && e.o.a[0] === d.s) || f.outs[0]; (this.by.get(d.s) || []).forEach(e => F.push(this.fly(s.B || s.g, e.B, 'mem' + (c.m[d.k][d.n] ? '' : ' off')))); });
      if (F.length) this.say(1, txt + '同じ番号の接点も変わる。');
      if (F.length) this.acts.splice(this.a + 1, 0, { T: 900, draw: u => F.forEach(q => q.go(u)), end: () => { F.forEach(q => q.off()); this.pull(); } }); else this.pull();
    } }, { T: 1300, read: 1 });
  }
  stOut() {
    const c = this.c, outs = []; this.lad.refs.forEach(f => f && f.outs.forEach(e => { if (e.o && e.o.a) outs.push(e); }));
    const of = n => outs.filter(e => e.o.a.some(a => { const d = dev(a); return d && ((d.k === 'Y' && d.n === n) || (d.k === 'KN' && d.bk === 'Y' && n >= d.n && n < d.n + d.w)); })).pop();
    const ch = [], F = []; for (let n = 0; n < 64; n++) if (c.m.Y[n] !== c.out[n]) ch.push(n);
    const all = this.full && this.n === 1, ls = all ? [...Array(64).keys()].filter(n => of(n) && (c.m.Y[n] || ch.includes(n))) : ch; let top = null;
    ls.forEach(n => { const e = of(n), q = this.o.dst('Y' + oct(n)); if (e && q) { top = top || e; F.push(this.fly(e.B || e.g, q, c.m.Y[n] ? '' : 'off')); } });
    const nm = n => { const s = 'Y' + oct(n); return `${G.IO.short(s)} {${s}}`; };
    this.say(2, `計算した結果を、まとめて外へ送る。${ch.length ? ch.slice(0, 3).map(n => `${nm(n)} が${c.m.Y[n] ? 'ON' : 'OFF'}になる`).join('。') + (ch.length > 3 ? '。ほかも同じ' : '') : '変わった出力はない'}。`);
    if (F.length) { this.o.follow(top.g.closest('.rung')); this.acts.push({ T: 1000, draw: u => F.forEach(f => f.go(u)), end: () => { F.forEach(f => f.off()); c.refreshOut(); } }); } else c.refreshOut();
    this.acts.push({ T: 1200, read: 1 });
  }
}
G.FLOW = { Flow, Snap, route, before, words };
})(typeof window !== 'undefined' ? window : globalThis);
