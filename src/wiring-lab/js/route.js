/* 盤の割り付けと、線の引き回し。単位は u（端子1つ分の幅）。左上が原点、yは下向き
   左の縦列が＋24V、右の縦列が0V。機器は段ごとに並べ、段の間のダクトに線を通す */
(function (G) {
'use strict';
const SW = 1, SC = 0.5, HEAD = 1, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/* 種類ごとの大きさと、端子の並び。u：上の辺、b：下の辺（1段目は下、最後の段は上だけを使う） */
const FORM = {
  PB: d => ({ w: d.v === 'ab' ? 4 : 2, h: 2.6, t: { a: ['3', '4'], b: ['1', '2'], ab: ['1', '2', '3', '4'] }[d.v] }), ES: d => FORM.PB(d), SS: () => ({ w: 2, h: 2.6, t: ['3', '4'] }), W3: () => ({ w: 3, h: 3.0, t: ['1', '0', '3'] }),
  LS: () => ({ w: 3, h: 3.1, t: ['NO', 'COM', 'NC'] }), PH: () => ({ w: 3, h: 3.1, t: ['br', 'bk', 'bl'] }),
  R: () => ({ w: 4, h: 3.4, u: ['1', '5', '8', '4'], b: ['9', '13', '14', '12'] }), T: () => FORM.R(), L: () => ({ w: 2, h: 2.2, t: ['X1', 'X2'] }), BZ: () => ({ w: 2, h: 2.2, t: ['X1', 'X2'] }), MD: () => ({ w: 3, h: 2.8, t: ['p', 'm'] }), CV: () => ({ w: 5, h: 3.1, t: ['p', 'm'], at: [0.8, 1.8] }),
  MC: d => (d.v === 'c' ? { w: 3, h: 3.4, u: ['13', '21', 'A1'], b: ['14', '22', 'A2'] } : d.v === 'm' ? { w: 3, h: 3.4, u: ['1', '3', '5'], b: ['2', '4', '6'] } : { w: 6, h: 3.4, u: ['1', '3', '5', '13', '21', 'A1'], b: ['2', '4', '6', '14', '22', 'A2'] }),
  OL: () => ({ w: 3.4, h: 3.4, u: ['95', '97'], b: ['96', '98'], at: [0.5, 1.5] }), S3: () => ({ w: 3, h: 2.0, t: ['R', 'S', 'T'] }), M3: () => ({ w: 3, h: 3.1, t: ['U', 'V', 'W'] }),
  TB: d => ({ w: d.k, h: 1.9, u: Array.from({ length: d.k }, (_, i) => 'a' + (i + 1)), b: Array.from({ length: d.k }, (_, i) => 'b' + (i + 1)) }),
  PLC: d => ({ w: 6, h: d.v ? 2.7 : 3.4, u: d.v === 'o' ? [] : ['SS', 'X0', 'X1', 'X2', 'X3'], b: d.v === 'i' ? [] : ['COM', 'Y0', 'Y1', 'Y2'] })
};
/* rows：[[機器…]…]　p,n：電源の端子の数　gut：段の間の高さ */
function place(rows, p, n, gut) {
  const R = rows.map(r => r.map(d => Object.assign({ d }, FORM[d.ty](d)))), gap = (a, b) => (a.d.ty === 'CV' && (b.d.ty === 'LS' || b.d.ty === 'PH') ? 0 : a.d.ty === 'L' && b.d.ty === 'L' && a.many ? 0.3 : 0.5); R.forEach(r => { if (r.length > 3 && r.every(m => m.d.ty === 'L')) r.forEach(m => { m.many = 1; }); });
  const wr = r => r.reduce((a, m, i) => a + m.w + (i ? gap(r[i - 1], m) : 0), 0), H0 = HEAD + R.reduce((a, r) => a + Math.max(...r.map(m => m.h)), 0) + (gut ? gut.reduce((a, b) => a + b, 0) : 1.6 * R.length), IW = Math.max(4.4, 0.76 * H0 - 2 * (SW + SC), ...R.map(wr)),      // 縦長の盤は、スマホの画面の形まで横に広げて、線の通り道をとる
    W = IW + 2 * (SW + SC), one = R.length === 1, T = {}, mods = [], G1 = []; let y = HEAD;
  const both = r => r.some(m => m.u), G0 = (i) => { const h = gut ? gut[G1.length] || 1.6 : 1.6; G1.push({ y0: y, y1: y + h, up: i - 1, dn: i }); y += h; };
  R.forEach((r, i) => {
    if (one || (i === 0 && both(r) && r.some(m => m.u && m.u.length))) G0(i); else if (i === 0) y += 0.1; const h = Math.max(...r.map(m => m.h)), top = i > 0 || one || both(r), gu = G1.length - 1; const fr = r.filter((m, j) => j && gap(r[j - 1], m) > 0).length, sp = fr ? Math.min(1.1, (IW - wr(r)) / (fr + 1.4)) : 0; let x = SW + SC + (IW - wr(r) - sp * fr) / 2; const chans = [SW + SC / 2];
    r.forEach((m, j) => {
      if (j) { let g = gap(r[j - 1], m); if (g > 0) g += sp; if (g >= 0.3) chans.push(x + g / 2); x += g; } const edge = m.u ? 2 : top ? 1 : -1; m.x = x; m.y = edge === -1 ? y + h - m.h : y; m.row = i; m.edge = edge;
      const put = (L, e) => L.forEach((t, k) => { const tx = x + (m.at ? m.at[k] : (m.w - L.length) / 2 + 0.5 + k); if (!m.d.hid) T[`${m.d.id}.${t}`] = { x: tx, y: e > 0 ? m.y + 0.42 : m.y + m.h - 0.42, e, g: e > 0 ? gu : gu + 1, d: m.d.id, t }; (m.pins = m.pins || []).push({ t, x: tx, y: e > 0 ? m.y + 0.42 : m.y + m.h - 0.42, e }); });
      if (m.u) { put(m.u, 1); put(m.b, -1); } else put(m.t, edge); mods.push(m); x += m.w;
    });
    chans.push(W - SW - SC / 2); y += h; G1.rows = (G1.rows || []).concat([{ chans, y0: y - h, y1: y }]); if (!one && (i < R.length - 1 || (both(r) && r.some(m => m.b && m.b.length)))) G0(i + 1);
  });
  y += one || !both(R[R.length - 1]) ? 0.15 : 0;
  /* 電源の端子：＋は上のダクトから、0Vは下のダクトから順に置く。1つのダクトに2つまで */
  const strip = (id, k, x, rev, e) => { const g = G1.map((q, i) => i), o = rev ? g.slice().reverse() : g, c = g.map(() => 0); for (let i = 0; i < k; i++) { let q = o[i % o.length]; if (c[q] >= 2) q = o.slice().sort((a, b) => c[a] - c[b])[0]; c[q]++; } let n = 0; g.forEach(i => { for (let j = 0; j < c[i]; j++) { const G2 = G1[i], cy = (G2.y0 + G2.y1) / 2; T[`${id}.${++n}`] = { x, y: cy + (j - (c[i] - 1) / 2) * 0.96, e: 0, side: e, g: i, d: id, t: String(n) }; } }); };
  strip('P', p, SW / 2, 0, 1); strip('N', n, W - SW / 2, 1, -1); return { W, H: y, IW, mods, T, G: G1, rows: G1.rows, head: HEAD, SW, SC };
}

/* ================= 引き回し =================
   横の線は下の層、縦の線は上の層を通すので、交わっても重ならない */
const ZH = 0.15, ZV = 0.31;
function route(L, W) {
  const T = L.T, H = L.G.map(() => []), V = L.rows.map(() => new Map()), out = [], cnt = {}; W.forEach(w => [w.a, w.b].forEach(t => { cnt[t] = (cnt[t] || 0) + 1; })); const nth = {};
  W.forEach((w, i) => {
    const a = T[w.a], b = T[w.b]; if (!a || !b) { out[i] = null; return; } const off = t => { const k = (nth[t] = (nth[t] || 0) + 1), q = T[t]; return q.e ? (cnt[t] > 1 ? (k - 1.5) * 0.26 : 0) + (q.e > 0 ? 0.05 : -0.05) : 0; }, o = { w, a, b, oa: off(w.a), ob: off(w.b), seg: [], via: [] };
    let x = a.x + o.oa, g = a.g; const xb = b.x + o.ob, dir = Math.sign(b.g - a.g); let from = a.e > 0 ? 1 : a.e < 0 ? -1 : 0;      // from：この端が、ダクトの下から来る(1) 上から来る(-1) 横(0)
    while (g !== b.g) { const r = dir > 0 ? L.G[g].dn : L.G[g].up, ch = L.rows[r].chans, u = V[r]; let best = null; for (const c of ch) { const n = (u.get(c) || []).length, s = Math.abs(x - c) + Math.abs(xb - c) + n * 0.22 + (c === ch[0] || c === ch[ch.length - 1] ? 0.15 : 0); if (!best || s < best[0]) best = [s, c]; } const c = best[1]; if (!u.has(c)) u.set(c, []); const v = { o, r, c, k: u.get(c).length }; u.get(c).push(v); const s = { o, g, x0: x, x1: c, ea: from, eb: dir > 0 ? 1 : -1, v1: v, t0: g === a.g ? a : null }; H[g].push(s); o.seg.push(s); o.via.push(v); x = c; from = dir > 0 ? -1 : 1; g += dir; s.next = 1; }
    const s = { o, g, x0: x, x1: xb, ea: from, eb: b.e > 0 ? 1 : b.e < 0 ? -1 : 0, v0: o.via[o.via.length - 1], t0: g === a.g ? a : null, t1: b }; H[g].push(s); o.seg.push(s); out[i] = o;
  });
  V.forEach(u => u.forEach(l => l.forEach(v => { v.x = v.c + (v.k - (l.length - 1) / 2) * Math.min(0.2, 0.46 / Math.max(1, l.length - 1)); })));
  H.forEach((S, g) => {
    S.forEach(s => { if (s.v0) s.x0 = s.v0.x; if (s.v1) s.x1 = s.v1.x; s.lo = Math.min(s.x0, s.x1) - 0.1; s.hi = Math.max(s.x0, s.x1) + 0.1; const n = s.ea + s.eb, len = s.hi - s.lo; s.sc = n < 0 ? (n === -2 ? -100 + len : -50 + len) : n > 0 ? (n === 2 ? 100 - len : 50 - len) : s.ea ? 0 : 0; });
    S.sort((a, b) => a.sc - b.sc || a.lo - b.lo); let K = 0; S.forEach((s, i) => { let l = 0; for (let j = 0; j < i; j++) if (S[j].lo < s.hi && S[j].hi > s.lo) l = Math.max(l, S[j].l + 1); s.l = l; K = Math.max(K, l + 1); }); const q = L.G[g], h = q.y1 - q.y0 - 0.5, d = K > 1 ? Math.min(0.26, h / (K - 1)) : 0, c = (q.y0 + q.y1) / 2; S.forEach(s => { s.y = c + (s.l - (K - 1) / 2) * d; }); q.K = Math.max(q.K || 0, K);
  });
  return out.map(o => {
    if (!o) return null; const P = [], { a, b } = o, S = o.seg, e = S[S.length - 1], push = (x, y) => { const l = P[P.length - 1]; if (!l || Math.abs(l[0] - x) > 1e-3 || Math.abs(l[1] - y) > 1e-3) P.push([x, y]); };
    if (S.length === 1 && a.e * b.e < 0 && Math.abs(S[0].x0 - S[0].x1) < 0.22) return smooth([[a.x, a.y], [a.x + (b.x - a.x) * 0.4, a.y + (b.y - a.y) * 0.4], [a.x + (b.x - a.x) * 0.6, a.y + (b.y - a.y) * 0.6], [b.x, b.y]]);      // 真下の端子へは、まっすぐ
    const jog = (t, s) => t.x + t.side * (0.62 + (Math.abs(s.y - t.y) < 0.03 ? 0 : s.l * 0.07)); push(a.x, a.y); if (!a.e) { const x = jog(a, S[0]); push(x, a.y); push(x, S[0].y); } else if (Math.abs(o.oa) > 0.1) push(a.x + o.oa, a.y - a.e * 0.34);
    S.forEach((s, i) => { if (i || a.e) push(s.x0, s.y); if (i < S.length - 1 || b.e) push(s.x1, s.y); }); if (!b.e) { const x = jog(b, e); push(x, e.y); push(x, b.y); } else if (Math.abs(o.ob) > 0.1) push(b.x + o.ob, b.y - b.e * 0.34); push(b.x, b.y); return smooth(P);
  });
}
/* 角を丸め、同じ間かくの点に直す。横の部分は下の層、縦の部分は上の層の高さにする */
const K = 72;
function smooth(P) {
  const Q = [], r0 = 0.2, n = P.length; const lay = (a, b) => (Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1]) * 3 ? ZH : ZV);
  for (let i = 0; i < n; i++) { const p = P[i]; if (i === 0 || i === n - 1) { Q.push([p[0], p[1], ZV]); continue; } const a = P[i - 1], b = P[i + 1], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), r = Math.min(r0, la / 2, lb / 2), za = lay(a, p), zb = lay(p, b); if (r < 1e-3) continue; const s = [p[0] + (a[0] - p[0]) / la * r, p[1] + (a[1] - p[1]) / la * r], e = [p[0] + (b[0] - p[0]) / lb * r, p[1] + (b[1] - p[1]) / lb * r]; for (let k = 0; k <= 5; k++) { const t = k / 5, u = 1 - t; Q.push([u * u * s[0] + 2 * u * t * p[0] + t * t * e[0], u * u * s[1] + 2 * u * t * p[1] + t * t * e[1], za + (zb - za) * t]); } }
  return sample(Q);
}
function sample(Q) { const D = [0]; for (let i = 1; i < Q.length; i++) D.push(D[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])); const L = D[D.length - 1] || 1, o = []; let j = 0; for (let i = 0; i < K; i++) { const d = L * i / (K - 1); while (j < Q.length - 2 && D[j + 1] < d) j++; const t = clamp((d - D[j]) / (D[j + 1] - D[j] || 1), 0, 1), a = Q[j], b = Q[j + 1]; o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); } o.len = L; return o; }
/* 電源側の端子を、相手と同じダクトの、いちばん近い所へ割り当て直す */
function tidy(B, W, use) {
  const n = {}; (use || []).forEach(w => [w.a, w.b].forEach(t => { n[t] = (n[t] || 0) + 1; })); const near = (q, o) => { let b = null; for (const t in B.T) if (t.startsWith(q + '.')) { const p = B.T[t], k = n[t] || 0; if (k >= 2) continue; const s = Math.abs(p.g - o.g) * 10 + Math.abs(p.y - o.y) * 0.1 + k * 0.6; if (!b || s < b[0]) b = [s, t]; } if (!b) return null; n[b[1]] = (n[b[1]] || 0) + 1; return b[1]; };
  return W.map(w => { const r = { ...w }; for (const [k, o] of [['a', 'b'], ['b', 'a']]) if (/^[PN]\./.test(w[k]) && B.T[w[o]]) r[k] = near(w[k][0], B.T[w[o]]) || w[k]; return r; });
}
/* 実習の割り付け。ダクトの高さは、答えの線が通るだけの広さに合わせる */
function board(m, Z) { if (m.B) return m.B; Z.conf(m, []); const B = place(m.L, m.p, m.n), W = [...m.fixW, ...Z.init(m, 1)], W0 = [...m.fixW, ...Z.init(m)]; route(B, W); route(B, W0); const gut = B.G.map(q => clamp(0.9 + Math.max(q.K || 1, 2) * 0.2, 1.3, 2.4)); return (m.B = place(m.L, m.p, m.n, gut)); }
G.ROUTE = { place, route, tidy, smooth, sample, board, FORM, K, ZH, ZV };
})(typeof window !== 'undefined' ? window : globalThis);
