/* 電気の計算：機器と線から、電圧と電流を求める。3Dの盤・判定・教材の図・自動検証は、すべてこの計算だけを使う
   時間は0.01秒ずつ進む。線は0.1Ω、閉じた接点は0.05Ωとして、つながりごとの電圧を連立方程式で解く */
(function (G) {
'use strict';
const DT = 0.01, VS = 24, GW = 10, GC = 20, GS = 5, TRIP = 8, LEAK = 1e-7;
const C = (a, b, nc, q) => ({ a, b, nc: nc ? 1 : 0, q: q || 'on' }), seq = n => Array.from({ length: n }, (_, i) => String(i + 1));
const PBT = { a: ['3', '4'], b: ['1', '2'], ab: ['1', '2', '3', '4'] }, PBC = d => [d.v !== 'a' && C('1', '2', 1, 'in'), d.v !== 'b' && C('3', '4', 0, 'in')].filter(Boolean);
const RT = ['1', '5', '8', '4', '9', '13', '14', '12'], RC2 = [C('9', '1', 1), C('9', '5', 0), C('12', '4', 1), C('12', '8', 0)];

/* ================= 機器の種類 =================
   t：端子　c：接点 {a, b, nc:b接点なら1, q:動かす状態}　l：負荷 {a, b, r}　m：動力（200V）の端子 */
const TY = {
  P: { n: '＋24V', t: d => seq(d.k) }, N: { n: '0V', t: d => seq(d.k) },
  PB: { n: '押しボタン', t: d => PBT[d.v], c: PBC }, ES: { n: '非常停止ボタン', t: d => PBT[d.v], c: PBC },
  SS: { n: 'セレクタスイッチ', t: () => ['3', '4'], c: () => [C('3', '4', 0, 'in')] },
  W3: { n: '3路スイッチ', t: () => ['0', '1', '3'], c: () => [C('0', '1', 1, 'in'), C('0', '3', 0, 'in')] },
  LS: { n: 'リミットスイッチ', t: () => ['COM', 'NO', 'NC'], c: () => [C('COM', 'NO', 0, 'in'), C('COM', 'NC', 1, 'in')] },
  PH: { n: 'センサ', t: () => ['br', 'bl', 'bk'], c: d => [d.v === 'pnp' ? C('br', 'bk', 0, 'out') : C('bk', 'bl', 0, 'out')], l: () => [{ a: 'br', b: 'bl', r: 2400, k: 'pw' }] },
  R: { n: 'リレー', t: () => RT, c: () => RC2, l: () => [{ a: '14', b: '13', r: 650, k: 'coil' }] },
  T: { n: 'タイマ', t: () => RT, c: () => RC2, l: () => [{ a: '14', b: '13', r: 900, k: 'coil' }] },
  L: { n: 'ランプ', t: () => ['X1', 'X2'], l: d => [{ a: 'X1', b: 'X2', r: d.v === 'big' ? 12 : 480, k: 'lamp' }] },
  BZ: { n: 'ブザー', t: () => ['X1', 'X2'], l: () => [{ a: 'X1', b: 'X2', r: 900, k: 'bz' }] },
  MD: { n: '直流モーター', t: () => ['p', 'm'], l: () => [{ a: 'p', b: 'm', r: 120, k: 'motor' }] },
  CV: { n: 'コンベア', t: () => ['p', 'm'], l: () => [{ a: 'p', b: 'm', r: 120, k: 'motor' }] },
  MC: { n: '電磁接触器', t: () => ['1', '3', '5', '2', '4', '6', '13', '21', 'A1', '14', '22', 'A2'], m: ['1', '3', '5', '2', '4', '6'], c: () => [C('1', '2'), C('3', '4'), C('5', '6'), C('13', '14'), C('21', '22', 1)], l: () => [{ a: 'A1', b: 'A2', r: 100, k: 'coil' }] },
  OL: { n: 'サーマルリレー', t: () => ['95', '96', '97', '98'], c: () => [C('95', '96', 1, 'trip'), C('97', '98', 0, 'trip')] },
  S3: { n: '3相200V', t: () => ['R', 'S', 'T'], m: ['R', 'S', 'T'] }, M3: { n: '3相モーター', t: () => ['U', 'V', 'W'], m: ['U', 'V', 'W'] },
  TB: { n: '端子台', t: d => [...seq(d.k).map(i => 'a' + i), ...seq(d.k).map(i => 'b' + i)], c: d => seq(d.k).map(i => C('a' + i, 'b' + i, 1, '_')) },
  PLC: { n: 'PLC', t: () => ['SS', 'X0', 'X1', 'X2', 'X3', '24', '0V', 'COM', 'Y0', 'Y1', 'Y2'], c: () => [0, 1, 2].map(i => C('COM', 'Y' + i, 0, 'y' + i)), l: () => [...[0, 1, 2, 3].map(i => ({ a: 'SS', b: 'X' + i, r: 4300, k: 'x' + i })), { a: '24', b: '0V', r: 480, k: 'pw' }] }
};
const COL = { br: '茶', bl: '青', bk: '黒', SS: 'S/S', 24: '24V', p: '＋', m: '−' }, MAINN = { 1: '1/L1', 3: '3/L2', 5: '5/L3', 2: '2/T1', 4: '4/T2', 6: '6/T3' };
const split = id => { const i = id.indexOf('.'); return [id.slice(0, i), id.slice(i + 1)]; };
/* 端子の印字と、文の中での呼び方 */
const mark = (d, t) => (d.ty === 'P' ? '＋' : d.ty === 'N' ? '0V' : COL[t] && d.ty !== 'R' ? COL[t] : d.ty === 'MC' && MAINN[t] ? MAINN[t] : d.ty === 'TB' ? t.slice(1) : t);
const say = (d, t) => (d.ty === 'P' ? '＋24V' : d.ty === 'N' ? '0V' : d.ty === 'PH' ? `${d.id}の${COL[t]}い線`.replace('茶い', '茶色い') : d.ty === 'TB' ? `端子台の${t.slice(1)}番（${t[0] === 'a' ? '上' : '下'}）` : /^\d+$/.test(t) && d.ty !== 'PLC' ? `${d.id}の${t}番` : `${d.id}の${COL[t] || t}`);

/* ================= 連立方程式（対称なので、軸の入れかえなしで解ける） ================= */
function solve(n, E, src) {
  const A = new Float64Array(n * n), b = new Float64Array(n); for (let i = 0; i < n; i++) A[i * n + i] = LEAK;
  for (const e of E) { const { a, b: q, g } = e; if (a === q) continue; if (a) A[a * n + a] += g; if (q) A[q * n + q] += g; if (a && q) { A[a * n + q] -= g; A[q * n + a] -= g; } }
  for (const s of src) { if (s.g) A[s.n * n + s.n] += s.g; b[s.n] += s.i; }
  for (let k = 1; k < n; k++) { const p = A[k * n + k]; for (let i = k + 1; i < n; i++) { const f = A[i * n + k] / p; if (!f) continue; for (let j = k + 1; j < n; j++) A[i * n + j] -= f * A[k * n + j]; b[i] -= f * b[k]; } }
  const V = new Float64Array(n); for (let i = n - 1; i > 0; i--) { let s = b[i]; for (let j = i + 1; j < n; j++) s -= A[i * n + j] * V[j]; V[i] = s / A[i * n + i]; } return V;
}

/* ================= 1つの盤 =================
   c.dev：{ id: {ty, v, …} }　c.wires：[{a, b, cut, hid}]　c.prog：PLCの中身　c.link：{センサ: コンベア} */
class Sim {
  constructor(c) {
    this.c = c; this.dev = c.dev; this.t = 0; this.s = {}; this.node = {}; this.ids = [null, null]; this.cons = []; this.loads = []; this.main = new Set(); let n = 2;      // 0 = 0V、1 = ＋24V
    for (const id in c.dev) {
      const d = c.dev[id], y = TY[d.ty]; d.id = id; this.s[id] = { in: 0, on: 0, trip: 0, x: 0, el: 0, v: 0, w: 0, p: 0.08, heat: 0, flip: [], lag: 0.01 * ((+id.slice(-1) || 1) - 1) };
      for (const t of y.t(d)) { const k = `${id}.${t}`, q = d.ty === 'P' ? 1 : d.ty === 'N' ? 0 : n++; this.node[k] = q; if (q > 1) this.ids[q] = k; if (y.m && y.m.includes(t)) this.main.add(q); }
      for (const q of y.c ? y.c(d) : []) this.cons.push({ d: id, q: q.q, nc: q.nc, a: this.node[`${id}.${q.a}`], b: this.node[`${id}.${q.b}`], ta: q.a, tb: q.b });
      for (const q of y.l ? y.l(d) : []) this.loads.push({ d: id, k: q.k, g: 1 / q.r, a: this.node[`${id}.${q.a}`], b: this.node[`${id}.${q.b}`], ta: q.a, tb: q.b });
    }
    this.n = n; this.m3 = Object.keys(c.dev).filter(i => c.dev[i].ty === 'M3'); this.s3 = Object.keys(c.dev).filter(i => c.dev[i].ty === 'S3'); this.on = 0; this.trip = null; this.cut = null; this.wire(c.wires || []);
  }
  /* 線を入れかえる */
  wire(W) { this.w = W.map(w => ({ a: this.node[w.a], b: this.node[w.b], cut: w.cut, ta: w.a, tb: w.b })); this.memo = new Map(); this.r = null; this.look(); }
  power(v) { this.on = v ? 1 : 0; if (v) this.trip = null; this.r = null; this.look(); }
  set(id, v) { this.s[id].in = v ? 1 : 0; }
  act(c) { const s = this.s[c.d]; return c.q === '_' ? 0 : c.q === 'out' ? (s.in && s.pw ? 1 : 0) : s[c.q] ? 1 : 0; }
  closed(c) { return (c.nc ? !this.act(c) : this.act(c)) && !(this.s[c.d].pull); }
  live(w) { return !w.cut && !(this.cut && (w.ta.startsWith(this.cut + '.') || w.tb.startsWith(this.cut + '.'))); }
  /* いまの接点の形で、電圧と電流を求める。同じ形は覚えておく */
  look() {
    const key = this.cons.map(c => (this.closed(c) ? 1 : 0)).join('') + this.loads.map(l => (this.s[l.d].rev && l.k === 'coil' ? 1 : 0)).join('') + this.on + (this.cut || ''); if (key === this.key && this.r) return this.r; this.key = key; let r = this.memo.get(key);
    if (!r) {
      const E = []; this.w.forEach((w, i) => { if (this.live(w)) E.push({ a: w.a, b: w.b, g: GW, w: i }); }); this.cons.forEach((c, i) => { if (this.closed(c)) E.push({ a: c.a, b: c.b, g: GC, c: i }); });
      const cut = E.length; this.loads.forEach((l, i) => E.push({ a: l.a, b: l.b, g: this.s[l.d].rev && l.k === 'coil' ? 2 : l.g, l: i })); r = { E };
      /* 3相：どの端子まで、どの相が来ているか */
      if (this.s3.length) { const U = this.union(E.slice(0, cut)), id = this.s3[0], ph = {}; for (const q of ['R', 'S', 'T']) { const k = U(this.node[`${id}.${q}`]); ph[k] = (ph[k] || '') + q; } r.ph = i => ph[U(i)] || ''; r.bad = Object.values(ph).find(q => q.length > 1) || null; for (let i = 0; i < this.n; i++) if (!this.main.has(i) && ph[U(i)]) r.mix = i; r.dir = {};
        for (const m of this.m3) { const L = ['U', 'V', 'W'].map(q => r.ph(this.node[`${m}.${q}`])), k = new Set(L.filter(Boolean)); r.dir[m] = k.size === 3 ? ('RSTRS'.includes(L.join('')) ? 1 : -1) : k.size === 2 ? 2 : 0; if (k.size > 1) ['U', 'V', 'W'].forEach((q, i) => { if (L[i]) E.push({ a: this.node[`${m}.${q}`], b: 0, g: 1 / 30, m }); }); } }
      const src = []; if (this.on) { src.push({ n: 1, g: GS, i: GS * VS }); for (const id of this.s3) for (const q of ['R', 'S', 'T']) src.push({ n: this.node[`${id}.${q}`], g: GS, i: GS * VS }); }
      r.V = solve(this.n, E, src); for (const e of E) e.i = (r.V[e.a] - r.V[e.b]) * e.g; r.sum = this.on ? (VS - r.V[1]) * GS : 0;
      r.iw = new Float64Array(this.w.length); r.ic = new Float64Array(this.cons.length); r.il = new Float64Array(this.loads.length); for (const e of E) { if (e.w != null) r.iw[e.w] = e.i; else if (e.c != null) r.ic[e.c] = e.i; else if (e.l != null) r.il[e.l] = e.i; }
      if (this.memo.size > 400) this.memo.clear(); this.memo.set(key, r);
    }
    return (this.r = r);
  }
  union(E) { const p = Array.from({ length: this.n }, (_, i) => i), f = i => { while (p[i] !== i) i = p[i] = p[p[i]]; return i; }; for (const e of E) p[f(e.a)] = f(e.b); return f; }
  /* 線だけでつながっている範囲（色分けと図面に使う） */
  nets() { return this.union(this.w.filter(w => !w.cut)); }
  step() {
    this.t += DT; let r = this.look(); const D = this.dev, S = this.s;
    if (this.on) {
      for (const l of this.loads) if (l.k === 'coil' && D[l.d].ty !== 'MC') { const v = r.V[l.a] - r.V[l.b], s = S[l.d]; if (v < -1 && !s.rev) { s.rev = 1; r = this.look(); } else if (s.rev && v > -0.05) s.rev = 0; }      // コイルの＋と−が逆：中のダイオードに大きな電流が流れる
      if (r.sum > TRIP || r.bad || r.mix != null) { this.fail(r); r = this.look(); }
    }
    const V = r.V;
    for (const l of this.loads) { const s = S[l.d], d = D[l.d], v = V[l.a] - V[l.b]; if (l.k === 'coil') s.v = v; else if (l.k === 'pw') s.pw = v > 15 ? 1 : 0; else if (l.k[0] === 'x') s[l.k] = Math.abs(v) > 15 && s.pw ? 1 : 0; else { s.v = v; if (l.k === 'motor') { s.w += (v / VS - s.w) * DT / 0.12; if (Math.abs(s.w) < 1e-3) s.w = 0; if (d.ty === 'CV') { s.p += s.w * DT * 0.30; if (s.p > 1.12) { s.gone = 1; s.p = 1.12; } if (s.p < 0.02) s.p = 0.02; } } } }
    for (const id in D) {
      const d = D[id], s = S[id];
      if (d.ty === 'R' || d.ty === 'MC' || d.ty === 'T') {
        const want = s.on0 ? s.v > 2.4 : s.v >= 19.2; if (want !== !!s.on0) { s.x += DT; if (s.x >= (want ? 0.015 + s.lag : 0.010) - 1e-9) { s.on0 = want ? 1 : 0; s.x = 0; s.el = 0; s.flip.push(this.t); if (s.flip.length > 8) s.flip.shift(); } } else s.x = 0;
        if (d.ty === 'T') { if (s.on0) { s.el += DT; if (s.el >= d.set - 1e-6) s.on = 1; } else { s.on = 0; s.el = 0; } } else s.on = s.on0 ? 1 : 0;
      }
      if (d.ty === 'OL') { const m = this.m3[0], k = m && r.dir ? r.dir[m] : 0, hot = k === 2 || ((k || !m) && s.in); s.heat = Math.max(0, s.heat + (hot ? DT : -DT * 0.5)); if (s.heat > 1) s.trip = 1; if (s.rst && !s.in) { s.trip = 0; s.heat = 0; } }
      if (d.ty === 'M3') { const k = r.dir && this.on ? r.dir[id] : 0, g = k === 2 ? 0 : k || 0; s.dir = g; s.hum = k === 2 ? 1 : 0; s.w += (g - s.w) * DT / 0.3; if (Math.abs(s.w) < 1e-3) s.w = 0; }
      if (d.ty === 'PLC') { if (!s.pw || !this.on) { s.y0 = s.y1 = s.y2 = 0; s.mem = {}; } else this.c.prog(s, s.mem || (s.mem = {}), DT); }
    }
    for (const q in this.c.link || {}) { const p = S[this.c.link[q]].p, at = p > 0.78 && p < 1.0 && !S[this.c.link[q]].gone; S[q].in = at || S[q].hand ? 1 : 0; }
  }
  /* 短絡：ブレーカーが落ちる。大きな電流が通った道を控えておく */
  fail(r) {
    const k = r.mix != null ? 'mix' : r.bad ? 'phase' : 'short', big = e => Math.abs(e.i) > 3; let E = r.E.filter(big);
    if (k === 'phase') { const id = this.s3[0], a = this.node[`${id}.${r.bad[0]}`], b = this.node[`${id}.${r.bad[1]}`]; E = this.path(a, b) || []; }
    const rev = Object.keys(this.s).find(i => this.s[i].rev); this.trip = { k, rev, wires: E.filter(e => e.w != null).map(e => e.w), cons: E.filter(e => e.c != null).map(e => e.c), at: this.t }; this.on = 0; for (const i in this.s) this.s[i].rev = 0; this.r = null;
  }
  /* 2つの場所を結ぶ、線と閉じた接点の道（いちばん短いもの） */
  path(a, b, opt) {
    const E = this.look().E.filter(e => e.l == null && e.m == null), adj = Array.from({ length: this.n }, () => []); for (const e of E) { adj[e.a].push([e.b, e]); adj[e.b].push([e.a, e]); } const prev = new Map([[a, null]]), q = [a];
    while (q.length) { const u = q.shift(); if (u === b) break; for (const [v, e] of adj[u]) if (!prev.has(v)) { prev.set(v, [u, e]); q.push(v); } } if (opt) return prev; if (!prev.has(b)) return null; const out = []; for (let u = b; prev.get(u); u = prev.get(u)[0]) out.unshift(prev.get(u)[1]); return out;
  }
  /* 見える結果：ランプ 1=つく 0.5=暗い、モーター 1=正転 -1=逆転 */
  val(id) {
    const d = this.dev[id], s = this.s[id]; if (!d) { const [q, t] = split(id); return this.s[q][t.toLowerCase()] ? 1 : 0; }
    if (d.ty === 'L' || d.ty === 'BZ') { const v = Math.abs(s.v); return v > 18 ? 1 : v > 3 ? 0.5 : 0; } if (d.ty === 'MD' || d.ty === 'CV') return s.v > 14 ? 1 : s.v < -14 ? -1 : 0; if (d.ty === 'M3') return s.hum ? 0.5 : s.dir || 0; if (d.ty === 'OL') return s.trip; return s.on || (d.ty === 'PB' || d.ty === 'SS' ? s.in : 0);
  }
  buzz(id) { const f = this.s[id].flip; return f.length > 6 && f[f.length - 1] - f[0] < 1; }
  /* テスター。V：赤−黒の電圧。R：抵抗（電源を切ってはかる。つながっていなければ Infinity） */
  volt(a, b) { const V = this.look().V; return V[this.node[a]] - V[this.node[b]]; }
  ohm(a, b) { const p = this.node[a], q = this.node[b]; if (p === q) return 0; const on = this.on; this.on = 0; this.r = null; const E = this.look().E.filter(e => e.m == null).map(e => ({ a: e.a, b: e.b, g: e.g })), src = []; if (p) src.push({ n: p, i: 1 }); if (q) src.push({ n: q, i: -1 }); const V = solve(this.n, E, src); this.on = on; this.r = null; this.look(); const r = V[p] - V[q]; return r > 1e5 ? Infinity : r; }
}
G.NET = { Sim, TY, DT, split, mark, say, COL };
})(typeof window !== 'undefined' ? window : globalThis);
