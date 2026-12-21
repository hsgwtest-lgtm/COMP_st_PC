/* ラインの計算。画面とは切り離してあり、3D表示・判定・自動検査が同じものを使う。
   時間は整数の刻み（1刻み＝0.2秒）で進めるので、同じ条件なら毎回おなじ結果になる */
(function (G) {
'use strict';
const HZ = 5, tk = s => Math.round(s * HZ);      // 1秒＝5刻み

/* ================= 作業（製品につける部品） ================= */
/* k: [短い名前, 作業の名前, 色, 先に終えておく作業] */
const EL = {
  base: ['底板', '底板を置く', '#5b6b70', []],
  motor: ['モーター', 'モーターをつける', '#f0641f', ['base']],
  board: ['基板', '基板をつける', '#22a45d', ['base']],
  roller: ['ローラー', 'ローラーを入れる', '#2f74d8', ['base']],
  cable: ['配線', '配線をつなぐ', '#f2b91c', ['motor', 'board']],
  tray: ['トレイ', '用紙トレイを入れる', '#7fb8dd', ['base']],
  cover: ['カバー', 'カバーをかぶせる', '#f1eee2', ['motor', 'board', 'roller', 'cable']],
  screw: ['ねじ', 'ねじをしめる', '#a9b3b0', ['cover']],
  panel: ['パネル', '操作パネルをつける', '#3f4fa3', ['cover']],
  label: ['銘板', '銘板をはる', '#d7332a', ['cover']],
  test: ['確認', '動くか確かめる', '#9a62ba', ['panel', 'cable', 'tray']],
  box: ['箱づめ', '箱に入れる', '#b98e5c', ['base', 'motor', 'board', 'roller', 'cable', 'tray', 'cover', 'screw', 'panel', 'label', 'test']],
};
const ORD = Object.keys(EL);
/* 作業の並び [{k, s, …}] から、先に終えておく番号の表をつくる */
function preOf(el) { const at = {}; el.forEach((e, i) => { (at[e.k] = at[e.k] || []).push(i); }); return el.map((e, i) => e.pre ? e.pre.slice() : (EL[e.k] ? EL[e.k][3] : []).flatMap(k => at[k] || []).filter(j => j !== i)); }
/* 作業 i を置ける工程の範囲 [いちばん左, いちばん右] と、その理由になる作業 */
function range(pre, at, i, n) { let lo = 0, hi = n - 1, by = -1, to = -1; pre[i].forEach(j => { if (at[j] > lo || (at[j] === lo && by < 0 && at[j] > 0)) { lo = Math.max(lo, at[j]); by = j; } }); pre.forEach((p, j) => { if (p.includes(i) && at[j] < hi) { hi = at[j]; to = j; } }); return { lo, hi, by, to }; }
const okAt = (pre, at) => pre.every((p, i) => p.every(j => at[j] <= at[i]));

/* ================= 流れるライン ================= */
/* c: { el:[{k,s,ty?}], at:[工程番号], n, cap:[各工程の手前に置ける数], stops:{工程:[周期,止まる,最初]秒}, ng:{工程:何個に1個}, ngE:{作業:何個に1個},
        insp:すき間の番号(その工程の後ろ) , seq:[品種], lim:ラインに入れる数の上限, vary:ばらつき, two:{工程:1} } */
class Flow {
  constructor(c, o) {
    this.c = c; o = o || {}; this.n = c.n; this.t = 0; this.id = 0; this.out = 0; this.bad = 0; this.esc = 0; this.rel = 0; this.outs = []; this.ev = []; this.log = !!o.log;
    this.st = Array.from({ length: c.n }, (_, j) => ({ j, u: null, q: [], todo: [], k: 0, p: 0, len: 0, m: 'wait', made: 0, sum: { work: 0, wait: 0, block: 0, down: 0 } }));
    this.wipS = 0; this.wipM = 0; this.ldS = 0; this.ldN = 0; this.seed = c.seed || 7; this.units = []; this.cE = {}; this.byE = {}; this.sync();
    if (o.fill !== false) {      // はじめは、どの工程にも1個ずつある（前の日の続き）
      const act = this.act.slice(), lim = c.lim || 99; let left = lim;
      for (let a = act.length - 1; a >= 0 && left > 0; a--, left--) { const u = this.make(1); this.c.el.forEach((e, i) => { if (this.at[i] < act[a]) u.done |= 1 << i; }); this.begin(this.st[act[a]], u); }
      if (c.pile) c.pile.forEach((m, j) => { for (let i = 0; i < m; i++) { const u = this.make(1); this.c.el.forEach((e, x) => { if (this.at[x] < j) u.done |= 1 << x; }); this.st[j].q.push(u); } });
      this.units.sort((a, b) => a.id - b.id);
    }
  }
  /* 割り当てを読み直す。流れている途中の製品は、済んだ作業をそのまま覚えている */
  sync(at) {
    if (at) this.c.at = at.slice(); this.at = this.c.at; const has = Array(this.n).fill(0); this.at.forEach(j => { has[j] = 1; }); this.act = has.map((v, j) => (v ? j : -1)).filter(j => j >= 0); this.has = has;
    this.st.forEach(S => { if (S.u) this.plan(S, S.todo[S.k]); });
  }
  rnd() { this.seed = this.seed * 16807 % 2147483647; return this.seed / 2147483647; }
  sec(i, ty) { const e = this.c.el[i]; return e.ty && e.ty[ty] != null ? e.ty[ty] : e.s; }
  make(old) { const q = this.c.seq, u = { id: this.id++, done: 0, ty: q ? q[this.rel++ % q.length] : 0, ng: 0, t0: old ? -1 : this.t, x: 0 }; this.units.push(u); return u; }
  plan(S, cur) {
    const u = S.u, L = []; for (let i = 0; i < this.at.length; i++) if (this.at[i] <= S.j && !(u.done >> i & 1)) L.push(i);
    const same = cur != null && L.includes(cur); if (same) { L.splice(L.indexOf(cur), 1); L.unshift(cur); } else S.p = 0;
    S.todo = L; S.k = 0; S.len = L.length ? this.dur(S, L[0]) : 0;
  }
  dur(S, i) { let s = this.sec(i, S.u.ty); if (this.c.two && this.c.two[S.j]) s /= 2; if (this.c.vary) s *= 1 + this.c.vary * (2 * this.rnd() - 1); return Math.max(1, tk(s)); }
  begin(S, u) { S.u = u; S.p = 0; this.plan(S); S.m = S.todo.length ? 'work' : 'block'; }
  wip() { return this.units.length; }
  down(j) { const s = this.c.stops && this.c.stops[j]; if (!s) return false; const t = this.t - tk(s[2] == null ? s[0] : s[2]); return t >= 0 && t % tk(s[0]) < tk(s[1]); }
  gone(u) { this.units.splice(this.units.indexOf(u), 1); }
  step() {
    const c = this.c, w = this.units.length;
    for (let j = this.n - 1; j >= 0; j--) {
      const S = this.st[j], dn = this.down(j);
      if (dn) S.m = 'down';
      else if (S.u && S.k < S.todo.length) { S.m = 'work'; if (++S.p >= S.len) { const i = S.todo[S.k], ne = c.ngE && c.ngE[i]; S.u.done |= 1 << i; if (ne && (this.cE[i] = (this.cE[i] || 0) + 1) % ne === 0) { S.u.ng = 1; this.byE[i] = (this.byE[i] || 0) + 1; } S.p = 0; S.k++; if (S.k < S.todo.length) S.len = this.dur(S, S.todo[S.k]); else { S.made++; const g = c.ng && c.ng[j]; if (g && S.made % g === 0) S.u.ng = 1; } } }
      S.sum[dn ? 'down' : S.u ? (S.m === 'block' ? 'block' : 'work') : 'wait']++;
      if (S.u && S.k >= S.todo.length && !dn) this.pass(S);
      if (!S.u && !dn) this.pull(S);
    }
    this.t++; this.wipS += w; if (w > this.wipM) this.wipM = w;
  }
  next(j) { for (let a = j + 1; a < this.n; a++) if (this.has[a] || this.st[a].u || this.st[a].q.length) return a; return -1; }
  /* 終わった製品を次へ渡す。次がいっぱいなら、持ったまま待つ */
  pass(S) {
    const u = S.u, c = this.c, ins = c.insp; let a = this.next(S.j);
    if (ins != null && u.ng && S.j <= ins && (a < 0 || a > ins)) { this.bad++; if (this.log) this.ev.push(['bad', u, S.j]); this.gone(u); S.u = null; return; }
    if (a < 0) { this.out++; if (u.ng) this.esc++; this.outs.push(this.t + 1); if (u.t0 >= 0) { this.ldS += this.t + 1 - u.t0; this.ldN++; } if (this.log) this.ev.push(['out', u, S.j]); this.gone(u); S.u = null; return; }
    const N = this.st[a], cap = (c.cap && c.cap[a]) || 0;
    if (!N.u && !N.q.length && !this.down(a)) { S.u = null; this.begin(N, u); } else if (N.q.length < cap) { S.u = null; N.q.push(u); } else S.m = 'block';
  }
  pull(S) {
    if (S.q.length) { this.begin(S, S.q.shift()); return; }
    if (S.j === this.act[0] && this.has[S.j] && this.units.length < (this.c.lim || 99)) { this.begin(S, this.make()); return; }
    S.m = 'wait';
  }
  /* いまの集計 */
  stat() { const t = this.t || 1, sec = t / HZ; return { out: this.out, good: this.out - this.esc, bad: this.bad, esc: this.esc, wip: this.wipS / t, wipM: this.wipM, lead: this.ldN ? this.ldS / this.ldN / HZ : 0, men: this.act.reduce((a, j) => a + (this.c.two && this.c.two[j] ? 2 : 1), 0), rate: this.out / sec * 3600, st: this.st.map(S => Object.assign({}, S.sum)) }; }
}
const load = (c, ty) => { const L = Array(c.n).fill(0); c.at.forEach((j, i) => { const e = c.el[i]; L[j] += (e.ty && ty != null && e.ty[ty] != null ? e.ty[ty] : e.s) / (c.two && c.two[j] ? 2 : 1); }); return L; };
function trial(c, T) { const f = new Flow(Object.assign({}, c, { at: c.at.slice() })), N = tk(T || 3600); for (let i = 0; i < N; i++) f.step(); return Object.assign(f.stat(), { outs: f.outs, load: load(c), byE: f.byE }); }

/* ================= 歩いて回るライン（機械の多台持ち・U字） ================= */
/* c: { m:[{n,h:手の秒,a:機械の秒,x,z}], w:[[回る順番の機械番号]], v:1秒に歩くm } */
class Cell {
  constructor(c) {
    this.c = c; this.t = 0; this.out = 0; this.outs = []; this.m = c.m.map(() => ({ busy: 0, part: 1 })); this.slot = c.m.map((_, i) => (i ? 1 : 1e9));
    this.w = c.w.map((r, i) => ({ i, r, k: 0, s: r.length ? 'wait' : 'off', p: 0, len: 0, hand: 0, from: null, sum: { hand: 0, walk: 0, wait: 0 }, loops: 0 }));
    this.own = c.m.map((_, i) => c.w.findIndex(r => r.includes(i)));
  }
  dist(a, b) { const p = this.c.m[a], q = this.c.m[b]; return Math.hypot((p.sx == null ? p.x : p.sx) - (q.sx == null ? q.x : q.sx), (p.sz == null ? p.z : p.sz) - (q.sz == null ? q.z : q.sz)); }
  walk(a, b) { return a === b ? 0 : Math.max(1, Math.round(this.dist(a, b) / (this.c.v || 1))); }      // 歩く時間は1秒きざみ
  step() {
    const M = this.m, c = this.c, L = c.m.length;
    M.forEach(m => { if (m.busy > 0) m.busy--; });
    for (const w of this.w) {
      if (w.s === 'off') continue;
      if (w.s === 'walk') { w.sum.walk++; if (++w.p >= w.len) { w.k = (w.k + 1) % w.r.length; if (!w.k) w.loops++; w.s = 'wait'; } }
      if (w.s === 'hand') {
        w.sum.hand++; if (++w.p >= w.len) {
          const i = w.r[w.k], m = M[i], had = m.part; if (!w.hand) { if (i) this.slot[i]--; } m.part = 1; m.busy = tk(c.m[i].a); w.hand = 0;
          if (had) { if (i === L - 1) { this.out++; this.outs.push(this.t + 1); } else if (w.r[(w.k + 1) % w.r.length] === i + 1) w.hand = 1; else this.slot[i + 1]++; }
          const nx = w.r[(w.k + 1) % w.r.length]; w.len = tk(this.walk(i, nx)); w.p = 0; w.s = w.len ? 'walk' : 'wait'; if (!w.len) { w.k = (w.k + 1) % w.r.length; if (!w.k) w.loops++; }
        }
      } else if (w.s === 'wait') {
        const i = w.r[w.k], m = M[i], full = i < L - 1 && w.r[(w.k + 1) % w.r.length] !== i + 1 && this.slot[i + 1] > 1;
        if (m.busy <= 0 && (w.hand || this.slot[i] > 0) && !full) { w.s = 'hand'; w.p = 0; w.len = tk(c.m[i].h); } else w.sum.wait++;
      }
    }
    this.t++;
  }
  /* 標準作業組合せ票：1人が1周する間の、手・歩き・機械の時間 */
  sheet(i) { const r = this.c.w[i], S = []; let t = 0; r.forEach((m, k) => { const M = this.c.m[m], wk = this.walk(m, r[(k + 1) % r.length]); S.push({ m, t, h: M.h, a: M.a, w: wk }); t += M.h + wk; }); const need = Math.max(0, ...r.map(m => this.c.m[m].h + this.c.m[m].a)); return { S, loop: t, ct: Math.max(t, need), neck: need > t ? r.find(m => this.c.m[m].h + this.c.m[m].a === need) : -1 }; }
  stat() { return { out: this.out, men: this.w.filter(w => w.s !== 'off').length, walk: this.w.reduce((a, w) => a + w.sum.walk, 0) / HZ, wait: this.w.reduce((a, w) => a + w.sum.wait, 0) / HZ, rate: this.out / (this.t / HZ) * 3600 }; }
}
function cellTrial(c, T) { const f = new Cell(c), N = tk(T || 3600); for (let i = 0; i < N; i++) f.step(); return Object.assign(f.stat(), { outs: f.outs, sheet: c.w.map((_, i) => f.sheet(i)), miss: f.own.filter(x => x < 0).length }); }

/* ================= 店（かんばん・ロット・順番） ================= */
/* c: { ty:['A',…], use:[取りに来る順], every:取りに来る間隔, make:1箱の秒, setup:段取りの秒, K:{A:枚数} または order:[作る順], stock:{A:はじめの在庫}, cap:店に置ける箱数(品種ごと), move:作ってから店に届くまでの秒,
        lot:まとめて作る数（在庫が rp まで減った品種を、lot 箱つづけて作る） } */
class Pull {
  constructor(c) { this.c = c; this.t = 0; this.stock = {}; c.ty.forEach(k => { this.stock[k] = c.K ? c.K[k] : c.stock[k]; }); this.post = []; this.i = 0; this.oi = 0; this.cur = c.first || c.ty[0]; this.job = null; this.left = 0; this.set = 0; this.short = 0; this.took = 0; this.made = 0; this.sumS = 0; this.maxS = 0; this.sets = 0; this.setT = 0; this.idle = 0; this.ev = []; this.hist = []; this.lack = null; this.way = []; this.run = 0; if (c.lot) this.rp = Math.ceil((c.setup + c.make * (c.lot + 1)) / (c.every * c.ty.length)) + 2; }
  pick() { const c = this.c; if (c.lot) { if (this.run > 0) { this.run--; return this.cur; } const k = c.ty.slice().sort((a, b) => this.stock[a] - this.stock[b])[0]; if (this.stock[k] > this.rp) return null; this.run = c.lot - 1; return k; } if (c.order) { const k = c.order[this.oi % c.order.length]; if (c.cap && this.stock[k] >= c.cap) return null; this.oi++; return k; } if (!this.post.length) return null; return this.post.shift(); }
  step() {
    const c = this.c;
    if (this.job) { if (this.set > 0) { this.set--; this.setT++; } else if (--this.left <= 0) { this.made++; this.ev.push(['make', this.job, this.t + 1]); if (c.move) this.way.push([this.job, this.t + 1 + tk(c.move)]); else this.stock[this.job]++; this.job = null; } }
    this.t++; while (this.way.length && this.way[0][1] <= this.t) { const w = this.way.shift(); this.stock[w[0]]++; this.ev.push(['put', w[0], this.t]); }
    if (this.t % tk(c.every) === 0) { const k = c.use[this.i++ % c.use.length]; if (this.stock[k] > 0) { this.stock[k]--; this.took++; if (c.K) this.post.push(k); this.ev.push(['take', k, this.t]); } else { this.short++; if (!this.lack) this.lack = [k, this.t / HZ]; this.ev.push(['short', k, this.t]); } }
    if (!this.job) { const k = this.pick(); if (k) { this.job = k; this.left = tk(c.make); if (k !== this.cur && c.setup) { this.set = tk(c.setup); this.sets++; } this.cur = k; } else this.idle++; }
    const s = c.ty.reduce((a, k) => a + this.stock[k], 0); this.sumS += s; if (s > this.maxS) this.maxS = s; if (this.t % tk(c.hist || 30) === 0) this.hist.push(c.ty.map(k => this.stock[k]));
  }
  stat() { const t = this.t || 1; return { short: this.short, took: this.took, made: this.made, stock: this.sumS / t, stockM: this.maxS, sets: this.sets, setT: this.setT / t, idle: this.idle / t, lack: this.lack }; }
}
function pullTrial(c, T) { const f = new Pull(c), N = tk(T || 3600); for (let i = 0; i < N; i++) f.step(); return Object.assign(f.stat(), { hist: f.hist }); }

/* 作る順番のくり返しに対して、切らさないために要る棚の大きさ（品種ごと）。使う速さは一定とする */
function level(order, ty) {
  const n = order.length, out = {}; let sum = 0;
  ty.forEach(k => { const rate = order.filter(x => x === k).length / n, S = []; let v = 0, lo = 0, hi = 0; order.forEach(x => { v -= rate; lo = Math.min(lo, v); if (x === k) v += 1; hi = Math.max(hi, v); S.push(v); }); const need = Math.ceil(hi - lo - 1e-9); out[k] = { need, from: -lo, S: S.map(q => q - lo), rate }; sum += need; });
  return { by: out, shelf: sum };
}

/* ================= 止まらずに動くコンベア（混流） ================= */
/* c: { takt, st:[{t:{品種:秒}, z:はみ出してよい秒}], seq:[品種] }  作業者は製品と一緒に歩く。受け持ちの端まで来ても終わらなければ、コンベアが止まる */
class Paced {
  constructor(c) { this.c = c; this.t = 0; this.bt = 0; this.T = tk(c.takt); this.stop = 0; this.by = -1; this.w = c.st.map((q, j) => ({ k: -j, left: 0, late: 0, stop: 0, idle: 0, m: 'work' })); this.w.forEach((w, j) => { w.left = this.need(j, w.k); }); }
  ty(k) { const q = this.c.seq; return q[((k % q.length) + q.length) % q.length]; }
  need(j, k) { const t = this.c.st[j].t, y = this.ty(k); return tk(t[y] == null ? t.A : t[y]); }
  step() {
    let by = -1; this.w.forEach((w, j) => { if (this.bt >= (w.k + j + 1) * this.T + tk(this.c.st[j].z)) by = j; });
    this.w.forEach((w, j) => { const a = (w.k + j) * this.T; if (this.bt >= a) { w.m = 'work'; w.late = (this.bt - a) / this.T; if (--w.left <= 0) { w.k++; w.left = this.need(j, w.k); } } else { w.m = 'wait'; w.idle++; w.late = 0; } });
    if (by < 0) this.bt++; else { this.stop++; this.w[by].stop++; } this.by = by; this.t++;
  }
  get out() { return Math.floor(this.bt / this.T); }
  stat() { return { out: this.out, stop: this.stop / HZ, st: this.w.map(w => ({ stop: w.stop / HZ, idle: w.idle / HZ })) }; }
}
function pacedTrial(c, T) { const f = new Paced(c), N = tk(T || 3600); for (let i = 0; i < N; i++) f.step(); return f.stat(); }

/* ================= 段取り替え ================= */
/* c: { job:[{n, s:分, in:1(止めないとできない), pre:[番号]}], at:[0=止める前, 1=止めている間(人1), 2=止めている間(人2), 3=動かした後] } */
function setup(c) {
  const free = [0, 0, 0, 0], end = [], bar = []; let stop = 0;
  c.job.forEach((j, i) => { const a = c.at[i], inn = a === 1 || a === 2, s0 = Math.max(free[a], inn ? Math.max(0, ...(j.pre || []).filter(p => c.at[p] === 1 || c.at[p] === 2).map(p => end[p])) : 0); end[i] = s0 + j.s; free[a] = end[i]; bar.push([a, s0, end[i]]); if (inn) stop = Math.max(stop, end[i]); });
  const ng = c.job.map((j, i) => (j.in && c.at[i] !== 1 && c.at[i] !== 2 ? i : -1)).filter(i => i >= 0);
  return { stop, out: free[0] + free[3], bar, ng, men: c.at.includes(2) ? 2 : 1 };
}

G.SIM = { HZ, tk, EL, ORD, preOf, range, okAt, Flow, trial, load, Cell, cellTrial, Pull, pullTrial, level, Paced, pacedTrial, setup };
})(typeof window === 'undefined' ? globalThis : window);
