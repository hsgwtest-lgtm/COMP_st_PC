/* 図面：いまの配線を、展開接続図（横書き）に直して描く。左の縦線が＋24V、右の縦線が0V
   つながりを「直列」と「並列」に少しずつまとめていき、1本の道になったら1行として描く */
(function (G) {
'use strict';
const { mark, split } = G.NET, CW = 62, RH = 54, JW = 9, BUS = 15;
const flip = x => (x.k === 'S' ? { k: 'S', c: x.c.slice().reverse().map(flip) } : x.k === 'P' ? { k: 'P', c: x.c.map(flip) } : Object.assign({}, x, { rev: !x.rev }));
const first = x => (x.c ? Math.min(...x.c.map(first)) : (x.k === 'l' ? 1000 : 0) + x.i), isLoad = x => (x.c ? x.c.some(isLoad) : x.k === 'l' || x.k === 'gap'), loadOf = x => (x.c ? Math.min(...x.c.map(loadOf)) : x.k === 'l' ? x.i : 999);
const rank = x => (isLoad(x) ? 1000 + loadOf(x) : first(x));
const ser = (a, b) => ({ k: 'S', c: [...(a.k === 'S' ? a.c : [a]), ...(b.k === 'S' ? b.c : [b])] }), par = (a, b) => ({ k: 'P', c: [...(a.k === 'P' ? a.c : [a]), ...(b.k === 'P' ? b.c : [b])].sort((p, q) => rank(p) - rank(q)) });

/* 1つのかたまりを、直列・並列にまとめる */
function reduce(L, P, N, loose) {
  L = L.slice(); const turn = (e, a) => (e.a === a ? e : { a, b: e.a, x: flip(e.x) });
  for (let g = 0; g < 400; g++) {
    const at = new Map(); L.forEach(e => [e.a, e.b].forEach(n => at.set(n, (at.get(n) || 0) + 1))); const inn = n => n !== P && n !== N;
    const d = L.findIndex(e => e.a === e.b || (inn(e.a) && at.get(e.a) === 1) || (inn(e.b) && at.get(e.b) === 1)); if (d >= 0) { loose.push(L[d].x); L.splice(d, 1); continue; }
    let hit = 0; for (let i = 0; i < L.length && !hit; i++) for (let j = i + 1; j < L.length; j++) { const e = L[i], f = L[j]; if ((e.a === f.a && e.b === f.b) || (e.a === f.b && e.b === f.a)) { if ((e.a === P && e.b === N) || (e.a === N && e.b === P)) continue; L[i] = { a: e.a, b: e.b, x: par(e.x, turn(f, e.a).x) }; L.splice(j, 1); hit = 1; break; } } if (hit) continue;
    for (const [n, k] of at) if (inn(n) && k === 2) { const q = L.filter(e => e.a === n || e.b === n); if (q.length !== 2) continue; const e = turn(q[0], q[0].a === n ? q[0].b : q[0].a), f = turn(q[1], n); if (e.a === f.b) continue; L = L.filter(z => !q.includes(z)); L.push({ a: e.a, b: f.b, x: ser(e.x, f.x) }); hit = 1; break; } if (!hit) break;
  }
  return L.map(e => (e.a === N || e.b === P ? { a: e.b, b: e.a, x: flip(e.x) } : e));
}
/* 盤の配線 → 行の集まり */
function build(S, o) {
  o = o || {}; const U = S.nets(), P = U(1), N = U(0), E = [], rungs = [], loose = [], main = []; if (P === N) return { short: 1, rungs, loose, main };
  S.cons.forEach((c, i) => { if (!S.main.has(c.a)) E.push({ a: U(c.a), b: U(c.b), x: { k: 'c', i } }); }); S.loads.forEach((l, i) => { if (l.k !== 'pw') E.push({ a: U(l.a), b: U(l.b), x: { k: 'l', i } }); });
  const use = new Set(S.w.filter(w => !w.cut).flatMap(w => [U(w.a), U(w.b)])); const on = n => use.has(n) || n === P || n === N, C1 = x => x.k === 'l' ? S.loads[x.i].k[0] === 'x' : ['R', 'T', 'LS', 'W3', 'PLC'].includes(S.dev[S.cons[x.i].d].ty);      // 切りかえ接点の、使っていない側は描かない
  const F = E.filter(e => e.a !== e.b && (use.has(e.a) || use.has(e.b)) && (!C1(e.x) || (on(e.a) && on(e.b))));
  const p = new Map(), f = i => { if (!p.has(i)) p.set(i, i); while (p.get(i) !== i) i = p.get(i); return i; }; F.forEach(e => { if (e.a !== P && e.a !== N && e.b !== P && e.b !== N) p.set(f(e.a), f(e.b)); }); const G1 = new Map(); F.forEach((e, i) => { const k = e.a !== P && e.a !== N ? f(e.a) : e.b !== P && e.b !== N ? f(e.b) : 'd' + i; if (!G1.has(k)) G1.set(k, []); G1.get(k).push(e); });
  for (const L of G1.values()) {
    const hp = L.some(e => e.a === P || e.b === P), hn = L.some(e => e.a === N || e.b === N); let M = L;
    if (!(hp && hn)) { if (!hp && !hn) { L.forEach(e => loose.push(e.x)); continue; } const at = new Map(); L.forEach(e => [e.a, e.b].forEach(n => at.set(n, (at.get(n) || 0) + 1))); const ends = [...at].filter(([n, k]) => k === 1 && n !== P && n !== N).map(q => q[0]); if (!ends.length) { L.forEach(e => loose.push(e.x)); continue; } const used = ends.filter(n => use.has(n)), z = (used.length ? used : ends).pop(); M = L.concat([hp ? { a: z, b: N, x: { k: 'gap', i: 900 } } : { a: P, b: z, x: { k: 'gap', i: 900 } }]); }
    const R = reduce(M, P, N, loose); if (R.every(e => e.a === P && e.b === N)) R.forEach(e => rungs.push({ x: e.x }));
    else if (R.length === 5) { const mid = R.find(e => e.a !== P && e.a !== N && e.b !== P && e.b !== N); if (mid) { const g = (a, b) => { const e = R.find(q => (q.a === a && q.b === b) || (q.a === b && q.b === a)); return e && (e.a === a ? e.x : flip(e.x)); }, H = [g(P, mid.a), g(mid.a, N), g(P, mid.b), g(mid.b, N)]; if (H.every(Boolean)) { rungs.push({ H, mid: mid.x }); continue; } } rungs.push({ bad: 1 }); } else rungs.push({ bad: 1 });
  }
  const wt = r => { if (r.bad) return 9e3; if (r.H) return 500; const i = loadOf(r.x); return S.loads[i] && S.loads[i].k[0] === 'x' ? i - 1e3 : i; }; rungs.sort((a, b) => wt(a) - wt(b));
  /* 動力の線：どの相が、どの接点を通って、モーターのどこへ行くか */
  if (S.s3.length) { const nm = new Map(); for (const q of ['R', 'S', 'T']) nm.set(U(S.node[`${S.s3[0]}.${q}`]), q); const to = new Map(); for (const m of S.m3) for (const q of ['U', 'V', 'W']) to.set(U(S.node[`${m}.${q}`]), q); S.cons.forEach((c, i) => { if (S.main.has(c.a)) { const a = nm.get(U(c.a)), b = to.get(U(c.b)); if (a || b) main.push({ i, a: a || '？', b: b || '？' }); } }); }
  return { rungs, loose, main };
}

/* ================= 図記号（横書き）。JISをもとに簡単にしたもの ================= */
const line = (x1, y1, x2, y2, c) => `<path d="M${x1} ${y1}L${x2} ${y2}"${c ? ` class="${c}"` : ''}/>`;
const OP = { PB: '<path d="M-6 17H6M-6 17v-3M6 17v-3"/>', ES: '<path d="M-7 15Q0 23 7 15Z" class="fl"/>', SS: '<path d="M-6 16H6M-6 16v3M6 16v-3"/>', W3: '<path d="M-6 16H6M-6 16v3M6 16v-3"/>', LS: '<path d="M-5 18H5L0 11Z"/>', PH: '<path d="M0 11l5 4.5-5 4.5-5-4.5z"/>', T: '<path d="M-7 18Q0 9 7 18"/>', OL: '<path d="M-6 18v-4h4v4h4v-4h4v4"/>' };
function symbol(S, x) {
  if (x.k === 'gap') return '<g class="gapm"><path d="M-12 0H12" stroke-dasharray="2 4"/><text y="-9" class="q">？</text></g>';
  if (x.k === 'c') { const c = S.cons[x.i], d = S.dev[c.d], ty = d.ty, op = OP[ty]; if (ty === 'TB') return '<circle r="4"/>'; const y1 = c.nc ? -4 : 5; return '<circle class="pt" cx="-9" r="1.9"/><circle class="pt" cx="9" r="1.9"/>' + (c.nc ? '<path d="M9 0V-8"/><path class="k" d="M-9 0L11 -6.5"/><path class="o" d="M-9 0L7 -12"/>' : '<path class="o" d="M-9 0L8 10"/><path class="k" d="M-9 0L9 0"/>') + (op ? `<path class="ds" d="M0 ${y1}V${ty === 'T' ? 13.5 : ty === 'LS' || ty === 'PH' ? 11 : ty === 'OL' ? 14 : 16}"/>${op}` : ''); }
  const l = S.loads[x.i], d = S.dev[l.d]; if (l.k === 'coil') return d.ty === 'T' ? '<rect x="-8" y="-8" width="20" height="16"/><path d="M-8 -8h-7v16h7M-15 -8l7 16M-8 -8l-7 16"/>' : '<rect x="-10" y="-8" width="20" height="16"/>'; if (l.k === 'lamp') return '<circle r="10" class="lp"/><path d="M-7 -7L7 7M7 -7L-7 7"/>'; if (l.k === 'bz') return '<path d="M-10 5A10 10 0 0 1 10 5Z" class="lp"/>'; if (l.k === 'motor') return '<circle r="11" class="lp"/><text y="4.5" class="m">M</text>'; return `<rect x="-13" y="-8" width="26" height="16" class="lp"/><text y="4" class="m s">${l.k.toUpperCase()}</text>`;
}
const keyOf = x => (x.k === 'c' ? 'c' : x.k === 'l' ? 'l' : 'g') + x.i, keys = x => (x.k === 'S' ? keys(x.c[0]) : x.k === 'P' ? x.c.flatMap(keys) : [keyOf(x)]);
const size = x => { if (!x.c) return { w: CW, h: RH }; const c = x.c.map(size); return x.k === 'S' ? { w: c.reduce((a, q) => a + q.w, 0), h: Math.max(...c.map(q => q.h)) } : { w: Math.max(...c.map(q => q.w)) + 2 * JW, h: c.reduce((a, q) => a + q.h, 0) }; };

/* 描く。戻り値 {svg の要素, tick(S)：電気の流れている所を光らせる} */
function draw(S, o) {
  o = o || {}; const B = build(S, o), O = [], W0 = B.rungs.map(r => (r.bad ? 200 : r.H ? CW * 3 + 40 : size(r.x).w)), W = Math.max(o.min || 250, ...W0) + 2 * BUS; let y = 32, name = {};
  const hl = (x1, x2, yy, k) => { if (x2 - x1 > 0.5) O.push(`<path class="w" data-k="${k.join()}" d="M${x1} ${yy}H${x2}"/>`); }, vl = (x, y1, y2, k) => O.push(`<path class="w" data-k="${k.join()}" d="M${x} ${y1}V${y2}"/>`), dot = (x, yy) => O.push(`<circle class="dt" cx="${x}" cy="${yy}" r="2.6"/>`);
  const TOP = [], NU = o.num ? S.nets() : null, nn = new Map(), num = (n, x, yy) => { const k = NU(n); if (k === NU(1) || k === NU(0)) return; if (!nn.has(k)) nn.set(k, nn.size + 1); TOP.push(`<g class="nu"><circle cx="${x}" cy="${yy}" r="7.5"/><text x="${x}" y="${yy + 3.8}">${nn.get(k)}</text></g>`); };      // 線番：つながっている線には同じ番号
  const one = (x, X, Y, w) => { if (NU && x.k !== 'gap') { const q = x.k === 'c' ? S.cons[x.i] : S.loads[x.i]; num(x.rev ? q.a : q.b, X + w - 1, Y + 11); if (x.k === 'l') num(x.rev ? q.b : q.a, X + 3, Y + 11); } const cx = X + w / 2, k = [keyOf(x)], hw = x.k === 'gap' ? 12 : x.k === 'l' && S.loads[x.i].k[0] === 'x' ? 13 : 10; hl(X, cx - hw, Y, k); hl(cx + hw, X + w, Y, k); let t = ''; if (x.k !== 'gap') { const q = x.k === 'c' ? S.cons[x.i] : S.loads[x.i], d = S.dev[q.d], a = mark(d, x.rev ? q.tb : q.ta), b = mark(d, x.rev ? q.ta : q.tb), hide = d.ty === 'TB' || d.ty === 'PLC', xt = x.k === 'l' && d.ty === 'T' ? 5 : 0; t = `<text class="nm" x="${cx}" y="${Y - 14}">${d.ty === 'PLC' && x.k === 'c' ? q.tb : d.ty === 'TB' ? '端子台' + a : d.id}</text>` + (hide ? '' : `<text class="no ae" x="${cx - 14 - xt}" y="${Y - 4}">${a}</text><text class="no as" x="${cx + 14}" y="${Y - 4}">${b}</text>`); name[q.d] = 1; } O.push(`<g class="e" data-k="${k[0]}" data-d="${x.k === 'c' ? S.cons[x.i].d : ''}" transform="translate(${cx} ${Y})">${x.k === 'c' ? `<rect class="hit" x="${-CW / 2}" y="-24" width="${CW}" height="48"/>` : ''}${symbol(S, x)}</g>${t}`); };
  function put(x, X, Y, w, toN) {
    if (!x.c) return one(x, X, Y, w); const sz = x.c.map(size);
    if (x.k === 'S') { const sum = sz.reduce((a, q) => a + q.w, 0), j = Math.max(0, x.c.findIndex(isLoad)), gap = x.c.some(isLoad) ? j : x.c.length; let c = X; x.c.forEach((q, i) => { let e = sz[i].w; if (i === gap || (gap === x.c.length && i === gap - 1)) { const ex = w - sum; if (q.k === 'P' && isLoad(q)) e += ex; else if (gap === x.c.length) { put(q, c, Y, e, 0); hl(c + e, c + e + ex, Y, keys(q)); c += e + ex; return; } else { hl(c, c + ex, Y, keys(q)); c += ex; } } put(q, c, Y, e, toN && i === x.c.length - 1); c += e; }); return; }
    let yy = Y; const R = toN ? X + w : X + w - JW; x.c.forEach((q, i) => { hl(X + (i ? JW : 0), X + JW, yy, i ? keys(q) : keys(x)); put(q, X + JW, yy, R - X - JW, toN); if (!toN && !i) hl(R, X + w, Y, keys(x)); if (i) { const k = x.c.slice(i).flatMap(keys), p = yy - sz[i - 1].h; vl(X + JW, p, yy, k); if (!toN) vl(R, p, yy, k); if (i < x.c.length - 1) { dot(X + JW, yy); if (!toN) dot(R, yy); } } else { dot(X + JW, Y); if (!toN) dot(R, Y); } yy += sz[i].h; });
  }
  const X0 = BUS, X1 = W - BUS; for (const r of B.rungs) {
    y += 8; if (r.bad) { O.push(`<text class="msg" x="${W / 2}" y="${y + 18}">図面に直せない形の配線があります</text>`); y += 36; continue; }
    if (r.H) { const c = (X0 + X1) / 2, y2 = y + RH * 2, h = (X1 - X0) / 2, v = (e, a, yy) => put(e, a, yy, h, 0); v(r.H[0], X0, y); v(r.H[1], c, y); v(r.H[2], X0, y2); v(r.H[3], c, y2); dot(c, y); dot(c, y2); const k = [keyOf(r.mid)], q = S.loads[r.mid.i]; vl(c, y, y + RH - 12, k); vl(c, y + RH + 12, y2, k); O.push(`<g class="e" data-k="${k[0]}" transform="translate(${c} ${y + RH})">${symbol(S, r.mid)}</g><text class="nm as" x="${c + 15}" y="${y + RH + 4}">${q ? q.d : ''}</text>`); y += RH * 3; continue; }
    put(r.x, X0, y, X1 - X0, 1); y += size(r.x).h;
  }
  if (!B.rungs.length) { O.push(`<text class="msg" x="${W / 2}" y="${y + 24}">${B.short ? '＋24Vと0Vが直接つながっています' : o.empty || '線をつなぐと、ここに図面ができます'}</text>`); y += 50; }
  const yb = y - 20; let H = `<path class="bus p" d="M${X0} 16V${yb}"/><path class="bus n" d="M${X1} 16V${yb}"/><text class="bl as" x="${X0 - 12}" y="11">＋24V</text><text class="bl ae" x="${X1 + 12}" y="11">0V</text>`;
  if (B.main.length) { O.push(`<text class="bl as" x="4" y="${y + 8}">動力（200V）</text>`); y += 20; const n = Math.max(1, Math.floor(W / 118)), cw = W / n; B.main.forEach((m, i) => { const c = S.cons[m.i], x = (i % n) * cw + cw / 2, yy = y + 14 + Math.floor(i / n) * 42, k = ['c' + m.i]; hl(x - 42, x - 10, yy, k); hl(x + 10, x + 42, yy, k); O.push(`<g class="e" data-k="${k[0]}" transform="translate(${x} ${yy})">${symbol(S, { k: 'c', i: m.i })}</g><text class="nm" x="${x}" y="${yy - 12}">${c.d}</text><text class="ph" x="${x - 49}" y="${yy + 4}">${m.a}</text><text class="ph" x="${x + 49}" y="${yy + 4}">${m.b}</text>`); }); y += Math.ceil(B.main.length / n) * 42; }
  if (!B.main.length) y -= 14; const t = document.createElement('template'); t.innerHTML = `<svg class="sch" viewBox="0 0 ${W} ${Math.round(y)}" style="--w:${W}" role="img" aria-label="${o.label || '展開接続図'}">${H}${O.join('')}${TOP.join('')}</svg>`; const el = t.content.firstElementChild; el.h = y; el.w = W;
  const ww = [...el.querySelectorAll('.w')].map(e => [e, e.dataset.k.split(','), null]), ee = [...el.querySelectorAll('.e')].map(e => [e, e.dataset.k, '']);
  const cur = (S, k) => { const i = +k.slice(1), r = S.r; return k[0] === 'c' ? r.ic[i] : k[0] === 'l' ? r.il[i] : 0; };
  const tick = S => { if (!S.r) S.look(); for (const q of ww) { const v = q[1].some(k => Math.abs(cur(S, k) || 0) > 0.0008); if (v !== q[2]) { q[2] = v; q[0].classList.toggle('on', v); } } for (const q of ee) { const k = q[1], i = +k.slice(1), on = Math.abs(cur(S, k) || 0) > 0.0008, cl = k[0] === 'c' && S.closed(S.cons[i]), z = (on ? 'on ' : '') + (cl ? 'cl ' : '') + (k[0] === 'l' && S.loads[i].k !== 'coil' && on ? (Math.abs(S.s[S.loads[i].d].v) > 18 ? 'lit' : 'dim') : ''); if (z !== q[2]) { q[2] = z; q[0].setAttribute('class', 'e ' + z); } } };
  return { el, tick, B };
}
G.SCH = { build, draw, symbol, OP };
})(typeof window !== 'undefined' ? window : globalThis);
