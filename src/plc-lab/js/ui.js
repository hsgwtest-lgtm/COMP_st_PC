/* 画面の部品：番号札つきの文章、押しボタン、教材の中の動くラダー、判定結果、編集パレット */
(function (G) {
'use strict';
const { dev, fromIL, opInfo, CMP, isBit, OPS } = G.PLC, { Ladder, EDIT, esc } = G.LAD;
const $ = (q, e) => (e || document).querySelector(q), $$ = (q, e) => [...(e || document).querySelectorAll(q)];
const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild; };
const tube = s => { const d = dev(s); return `<span class="tb k-${d ? (d.k === 'KN' || d.k === 'H' ? 'K' : d.k) : 'M'}">${esc(s)}</span>`; };
const rich = t => esc(t).replace(/\{([A-Z]+\d+(?:Z\d)?)\}/g, (_, s) => tube(s)).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const ICON = {
  book: '<path d="M4 5c3-1.4 6-1.4 8 .4C14 3.6 17 3.6 20 5v13.5c-3-1.2-6-1.2-8 .6-2-1.8-5-1.8-8-.6zM12 5.4v13.7"/>', ladder: '<path d="M4 3v18M20 3v18M4 8h4.5M11 8h3M16 8h4M8.5 5.5v5M11 5.5v5M4 16h8.5M18.5 16H20"/><circle cx="15.5" cy="16" r="3"/>', play: '<path d="M7 4.5v15L19 12z"/>', chart: '<path d="M3 8h4V4h5v4h4v-4h5M3 19h6v-5h6v5h6"/>', hand: '<path d="M8 12V5.5a1.6 1.6 0 013.2 0V11m0-1V4.4a1.6 1.6 0 013.2 0V11m0-.5V6a1.6 1.6 0 013.2 0v8.5c0 4-2.4 6.5-6 6.5-3 0-4.4-1.4-6-4.2L3.8 13c-.8-1.5 1.2-2.8 2.4-1.5z"/>', lamp: '<path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.6 10.8c.5.5.8 1.2.8 2.2h5.6c0-1 .3-1.7.8-2.2A6 6 0 0012 3z"/>', warn: '<path d="M12 4L2.8 20h18.4zM12 10v4.5M12 17.2v.3"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>', cube: '<path d="M12 2.8l8.2 4.6v9.2L12 21.2l-8.2-4.6V7.4zM3.8 7.4L12 12l8.2-4.6M12 12v9.2"/>', undo: '<path d="M8 5L3.5 9.5 8 14M4 9.5h10a6 6 0 010 12h-3"/>', redo: '<path d="M16 5l4.5 4.5L16 14M20 9.5H10a6 6 0 000 12h3"/>', more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.4"/>', loop: '<path d="M4 12a8 8 0 0113.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 01-13.7 5.6L4 15.5M4 20v-4.5h4.5"/>', save: '<path d="M5 3.5h11l3.5 3.5v13.5h-15V3.5zM8 3.5V9h7V3.5M8 20.5V14h8v6.5"/>', arm: '<path d="M5 21h7M8.5 21v-5M8.5 16l-2-6 8-5 4 3.5v3.5M16.5 14.5v-2h4v2"/><circle cx="6.5" cy="10" r="1.8"/><circle cx="14.5" cy="5" r="1.6"/>', swap: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>', cut: '<circle cx="6" cy="6.5" r="2.6"/><circle cx="6" cy="17.5" r="2.6"/><path d="M8.2 8L20 18M8.2 16L20 6"/>', snd: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 010 6M18 6.5a8 8 0 010 11"/>', mute: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>', check: '<path d="M4 12.5l5.5 5.5L20 6.5"/>', slow: '<path d="M2.6 12h.01M6.6 12h.01" stroke-width="2.6"/><circle cx="15" cy="12" r="5.4" fill="currentColor"/>', pause: '<path d="M8.6 6v12M15.4 6v12" stroke-width="3.4"/>', stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="1.2" fill="currentColor"/>', back: '<path d="M14.5 5L8 12l6.5 7"/>', next: '<path d="M9.5 5L16 12l-6.5 7"/>', down: '<path d="M5 9l7 6.5L19 9"/>'
};
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[n] || ''}</svg>`;

/* 押しボタンの色 */
const PBC = { X0: ['#23a45c', '起動'], X1: ['#d7332a', '停止'], X2: ['#eebb17', 'リセット'], X3: ['#f1efe6', '予備'] };
const YC = { Y0: '#23d673', Y1: '#ff4a3d', Y2: '#ffc61f', Y3: '#fffbe9', Y5: '#ff4a3d', Y6: '#ffc61f', Y7: '#23d673', Y4: '#ff9a3d' };
const yc = y => YC[y] || '#ffb13b';
const pbHtml = (x, o) => { o = o || {}; const p = PBC[x]; return o.tg || !p ? `<button type="button" class="pb sq tog" data-tg="${x}" aria-pressed="false"><i>OFF</i>${x}<em>${esc(G.IO.short(x))}</em></button>` : `<button type="button" class="pb" data-pb="${x}" style="--pc:${p[0]}"><i></i>${x}<em>${p[1]}</em></button>`; };
/* root 内の押しボタンをまとめてつなぐ。set(名前, 0/1) */
function wire(root, set, get) {
  $$('[data-pb]', root).forEach(b => G.HOLD(b, v => { G.SND.wake(); G.SND.click(); set(b.dataset.pb, v); }));
  const show = (b, v) => { b.classList.toggle('on', !!v); b.setAttribute('aria-pressed', !!v); b.firstChild.textContent = v ? 'ON' : 'OFF'; };
  $$('[data-tg]', root).forEach(b => { b.onclick = () => { G.SND.wake(); G.SND.click(); const v = get(b.dataset.tg) ? 0 : 1; set(b.dataset.tg, v); show(b, v); }; show(b, get(b.dataset.tg)); });
  return () => $$('[data-tg]', root).forEach(b => { const v = get(b.dataset.tg); if ((b.getAttribute('aria-pressed') === 'true') !== !!v) show(b, v); });
}

/* スーパースローの操作板：いまの段階、説明の文、一時停止・1歩・速さ。動きそのものは flow.js */
class Slow {
  constructor(box, o) {
    if (Slow.now) Slow.now.o.off(); Slow.now = this; this.o = o;
    box.innerHTML = '<div class="sls"><span>① 入力の取込み</span><span>② 演算</span><span>③ 出力の更新</span></div><p class="say"></p><div class="slc"><button type="button" data-s="toggle"></button><button type="button" data-s="step">1歩進む</button><button type="button" data-s="speed"></button><button type="button" data-s="off">終わる</button></div>';
    const [P, , V] = $$('[data-s]', box), L = $$('.sls span', box), T = $('.say', box), N = { wait: ['loop', 'もう1周'], run: ['pause', '止める'], halt: ['play', '続ける'] };
    $$('[data-s]', box).forEach(b => { b.onclick = () => { G.SND.wake(); G.SND.click(); const k = b.dataset.s; k === 'off' ? o.off() : this.f[k](); }; });
    this.f = new G.FLOW.Flow(Object.assign({ say: (t, ph) => { T.innerHTML = rich(t); L.forEach((e, i) => e.classList.toggle('on', i === ph)); }, turn: f => { const n = N[f.mode === 'wait' ? 'wait' : f.halt ? 'halt' : 'run']; P.innerHTML = icon(n[0]) + n[1]; V.textContent = '速さ ' + ['½', '1', '2'][f.sp] + '倍'; } }, o));
  }
  end() { this.f.end(); if (Slow.now === this) Slow.now = null; }
}

/* 教材の中の動くラダー */
class Demo {
  constructor(box, o) {
    this.o = o; box.className = 'demo'; const p = fromIL(o.il, 3); this.p = p;
    const tg = o.tg || [], pr = o.press || [];
    box.innerHTML = `${o.mech ? `<svg viewBox="160 26 180 ${o.mech ? 190 : 0}" class="fsvg" style="max-width:260px">${G.FIG.ppSvg()}</svg>` : ''}<div class="ld"></div><div class="dft"><div class="dio"><div>${[...pr.map(x => [x, 0]), ...tg.map(x => [x, 1])].sort((a, b) => parseInt(a[0].slice(1)) - parseInt(b[0].slice(1))).map(([x, t]) => pbHtml(x, { tg: t })).join('')}</div><div>${(o.out || []).map(y => `<div class="lm" data-y="${y}" style="--pc:${yc(y)}"><i></i>${y}</div>`).join('')}${(o.vals || []).map(d => `<div class="vl" data-d="${d}">${d}<b>0</b></div>`).join('')}</div></div><div class="slw"></div></div>${o.sig ? '<canvas></canvas>' : ''}`;
    this.sim = new G.SIM.Sim(o.mech ? { plant: { ppAuto: false } } : { bench: true });
    if (o.mech === 2) this.sim.plant.pp.stuck = 'h';
    for (const k in o.init || {}) this.sim.set(k, o.init[k]);
    this.sim.load(p); this.lad = new Ladder($('.ld', box), {}); this.lad.set(p);
    this.box = box; this.ac = 0; this.k = 0;
    this.on = new Map(); this.off = new Map();      // 素早いクリックでも、必ず数スキャンは押したことにする
    wire(box, (x, v) => { const s = this.sim; if (!pr.includes(x)) return s.set(x, v); if (this.sl) return this.sl.f.input(x, v); if (v) { this.on.set(x, s.ms); this.off.delete(x); s.set(x, 1); } else if (s.ms - this.on.get(x) < 50 && !o.slow) this.off.set(x, this.on.get(x) + 50); else s.set(x, 0); }, x => this.sim.on(x));
    if (o.sig) this.live = new G.CHART.Live($('canvas', box), o.sig, 10000);
    this.y = $$('[data-y]', box); this.d = $$('[data-d]', box); this.slow = { p: 0, i: 0 }; this.entry();
  }
  entry() { const w = $('.slw', this.box); w.innerHTML = `<button type="button" class="btn sm slb">${icon('slow')}スーパースローで見る</button>`; w.firstChild.onclick = () => { G.SND.wake(); G.SND.click(); this.slowOn(); }; }
  slowOn() {
    const b = this.box, S = b.closest('.scroll'), ft = $('.dft', b), z = this.slow, c = this.sim.plc, q = (a, n) => $(`[data-${a}="${n}"] i`, b);
    if (z.on) { while (++z.i < c.code.length) c.exec(c.code[z.i]); c.refreshOut(); c.end(); z.on = 0; }
    const area = () => { const s = S.getBoundingClientRect(), f = ft.getBoundingClientRect(); return { left: s.left, right: s.right, top: s.top, bottom: Math.min(f.top, s.bottom) }; };
    const mc = this.o.mech && $('.fsvg', b); if (mc) $('.dio', b).firstElementChild.after(mc);      // 機械の絵は、いつも見えるように下の板へ移す
    b.classList.add('sl'); this.lad.tick(c, true); this.off.forEach((t, x) => this.sim.set(x, 0)); this.off.clear();
    this.sl = new Slow($('.slw', b), { sim: this.sim, lad: this.lad, src: x => q('pb', x) || q('tg', x) || (this.o.mech ? $('.car .cb', b) : null), dst: y => q('y', y), clip: area, after: () => this.live && this.live.sample(this.sim), vals: () => this.nums(), hold: (x, v) => { const e = $(`[data-pb="${x}"]`, b); if (e) e.classList.toggle('on', !!v); }, off: () => this.slowOff(),
      follow: e => { const a = area(), r = e.getBoundingClientRect(); let d = 0; if (r.bottom > a.bottom + 1) d = r.bottom - a.bottom + 8; if (r.top - d < a.top - 1) d = r.top - a.top - 8; if (d) S.scrollBy({ top: d, behavior: 'smooth' }); } });
  }
  slowOff() { if (!this.sl) return; this.sl.end(); this.sl = null; this.box.classList.remove('sl'); if (this.o.mech) this.box.prepend($('.fsvg', this.box)); this.entry(); }
  nums() { this.d.forEach(e => { const b = e.lastElementChild, v = String(this.sim.word(e.dataset.d)); if (b.textContent !== v) b.textContent = v; }); }
  rest() { if (this.sl) this.sl.f.rest(); }
  tick(ms) {
    const s = this.sim;
    if (this.sl) this.sl.f.tick(ms);
    else if (this.o.slow) this.slowTick(ms);
    else { this.ac = Math.min(120, this.ac + ms); while (this.ac >= 10) { this.ac -= 10; s.step(); if (this.live) this.live.sample(s); this.off.forEach((t, x) => { if (s.ms >= t) { this.off.delete(x); s.set(x, 0); } }); } }
    if (!this.sl) this.lad.tick(s.plc, true, this.o.slow ? this.slow.i : undefined);
    const O = s.outputs(); this.y.forEach(e => e.classList.toggle('on', !!O[dev(e.dataset.y).n]));
    if (++this.k % 4 === 0) { if (!this.sl || this.sl.f.mode === 'wait') this.nums(); if (this.live && !this.sl) this.live.draw(); if (this.o.mech) { G.FIG.ppDraw(this.box, s.plant); } }
  }
  slowTick(ms) { const z = this.slow, c = this.sim.plc; z.p += ms; if (z.p < 650) return; z.p = 0; if (!z.on) { z.on = 1; z.i = 0; c.refreshIn(this.sim.inputs()); c.begin(10); } else z.i++; if (z.i < c.code.length) c.exec(c.code[z.i]); else { c.refreshOut(); c.end(); z.on = 0; z.i = null; } }
  dispose() { this.slowOff(); this.lad.dispose(); }
}

/* 見えている部品だけ動かす */
class Stage {
  constructor(root) { this.l = []; this.vis = new Set(); this.io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) return this.vis.add(e.target); this.vis.delete(e.target); const q = this.l.find(x => x[0] === e.target); if (q && q[1].rest) q[1].rest(); }), { root, rootMargin: '40px' }); }
  add(e, o) { if (!o || !o.tick) return; this.l.push([e, o]); this.io.observe(e); }
  tick(ms) { this.l.forEach(([e, o]) => { if (this.vis.has(e)) o.tick(ms); }); }
  dispose() { this.io.disconnect(); this.l.forEach(([, o]) => o.dispose && o.dispose()); }
}

/* 教材のブロック → 画面 */
function lesson(root, blocks, stage, onLab) {
  for (const b of blocks) {
    const [k, a, c] = b; let e;
    if (k === 'h') e = el(`<h3>${rich(a)}</h3>`);
    else if (k === 'p') e = el(`<p>${rich(a)}</p>`);
    else if (k === 'list') e = el(`<ul>${a.map(t => `<li>${rich(t)}</li>`).join('')}</ul>`);
    else if (k === 'steps') e = el(`<ol>${a.map(t => `<li>${rich(t)}</li>`).join('')}</ol>`);
    else if (k === 'tip' || k === 'warn') e = el(`<div class="note ${k === 'warn' ? 'w' : ''}"><b class="t">${rich(a)}</b>${rich(c)}</div>`);
    else if (k === 'tbl') e = el(`<table><thead><tr>${a.map(t => `<th>${esc(t)}</th>`).join('')}</tr></thead><tbody>${c.map(r => `<tr>${r.map(t => `<td${String(t).replace(/\{[^}]*\}/g, '').length < 8 ? ' class="w"' : ''}>${rich(t)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
    else if (k === 'fig') { e = el('<div class="fig"></div>'); root.append(e); stage.add(e, G.FIG[a](e, c)); continue; }
    else if (k === 'demo') { e = el('<div></div>'); root.append(e); stage.add(e, new Demo(e, a)); continue; }
    else if (k === 'lab') { e = el(`<button type="button" class="labgo">${icon('cube')}<span>${rich(b[3])}</span></button>`); e.onclick = () => onLab(a, c, b[4]); }
    root.append(e);
  }
}

/* 判定結果 */
function resultHtml(m, r) {
  if (r.errs && r.errs.length) { const u = [...new Set(r.errs.map(e => `回路${e.rung + 1}：${e.msg}`))]; return `<h2>まだ動かせません</h2><p>先に直すところがあります。</p><div class="tl">${u.slice(0, 6).map(t => `<div class="ng"><i></i><span>${rich(t)}</span></div>`).join('')}</div>`; }
  return `<div class="tl">${r.tests.map(t => `<div class="${t.pass ? '' : 'ng'}"><i></i><span>${rich(t.name)}${t.pass ? '' : `<p class="msgx">${rich(t.msg)}</p>`}</span></div>`).join('')}${m.tests.slice(r.tests.length).map(t => `<div><i style="background:var(--line)"></i><span>${rich(t.name)}（まだ）</span></div>`).join('')}</div>`;
}
function resultChart(cv, m, r, cm) {
  const t = r.tests.find(x => !x.pass) || r.tests[0]; if (!t) return;
  const end = t.trace.t, a = t.at != null ? Math.max(0, t.at - 11000) : 0, b = t.at != null ? Math.min(end, t.at + 400) : Math.min(end, Math.max(3000, 14000));
  G.CHART.drawRows(cv, m.sig, t.trace.ch, a, b, { at: t.at, cm });
}

/* ================= 編集パレット ================= */
const PS = {
  NO: '<path d="M2 11h11M21 11h11M13 3v16M21 3v16"/>', NC: '<path d="M2 11h11M21 11h11M13 3v16M21 3v16M10 18L24 4"/>', P: '<path d="M2 11h10M22 11h10M12 3v16M22 3v16M17 17V6m-3.5 3.5L17 6l3.5 3.5"/>', F: '<path d="M2 11h10M22 11h10M12 3v16M22 3v16M17 5v11m-3.5 -3.5L17 16l3.5 -3.5"/>', CMP: '<path d="M2 11h5M27 11h5M11 4H8v14h3M23 4h3v14h-3M14 8.5h6M14 13.5h6"/>', H: '<path d="M2 11h30"/>', V: '<path d="M17 2v18M4 4h13M4 18h13"/>', DEL: '<path d="M9 4l16 14M25 4L9 18"/>',
  OUT: '<path d="M2 11h6M26 11h6M11 3Q5 11 11 19M23 3Q29 11 23 19"/>', KEY: '<rect x="3" y="3" width="28" height="16" rx="2"/><path d="M8 8h1M14 8h1M20 8h1M26 8h1M10 14h14"/>'
};
const sv = n => `<svg viewBox="0 0 34 22">${PS[n]}</svg>`;
const OTHER = [['PLS', '立上り'], ['PLF', '立下り'], ['ALT', '交互'], ['ADD', '足す'], ['SUB', '引く'], ['MUL', '掛ける'], ['DIV', '割る'], ['INC', '＋1'], ['DEC', '−1'], ['SFTL', 'シフト'], ['ZRST', '一括RST'], ['BCD', 'BCD'], ['BIN', 'BIN'], ['PID', 'PID']];
const DEF = { MOV: ['K0', 'D0'], ADD: ['D0', 'K1', 'D0'], SUB: ['D0', 'K1', 'D0'], MUL: ['D0', 'K2', 'D10'], DIV: ['D0', 'K2', 'D10'], INC: ['D0'], DEC: ['D0'], SFTL: ['M50', 'M100', 'K16', 'K1'], ZRST: ['M0', 'M9'], BCD: ['D0', 'D1'], BIN: ['D0', 'D1'], PID: ['D10', 'D100', 'D20', 'D110'], PLS: [null], PLF: [null], ALT: [null], SET: [null], RST: [null] };

class Palette {
  constructor(box, o) { this.b = box; this.o = o; this.arg = 0; this.kp = null; box.addEventListener('click', e => this.click(e)); }
  show(sel) { if (!sel) { this.b.hidden = true; this.s = null; return; } if (!this.s || this.s.i !== sel.i || this.s.r !== sel.r || this.s.c !== sel.c) { this.arg = 0; this.kp = null; this.more = false; } this.s = sel; this.b.hidden = false; const c = this.get(); if (c && c.q && !this.isOut()) { const f = this.slots(c).findIndex(x => !x.v); if (f >= 0) this.arg = f; } else if (c && this.isOut() && c.a) { const f = this.slots(c).findIndex(x => !x.v); if (f >= 0) this.arg = f; } this.draw(); }
  isOut() { return this.s.c === this.o.prog().cols; }
  get() { const r = this.o.prog().rungs[this.s.i], w = r && r.rows[this.s.r]; return w ? (this.isOut() ? w.out : w.cells[this.s.c]) : null; }
  slots(c) {                           // いまの要素のオペランド
    if (!c) return [];
    if (this.isOut()) { if (!c.a) return []; const s = c.a.map((v, i) => ({ v, set: x => { c.a[i] = x; }, kind: opInfo(c.op) ? opInfo(c.op).args[i] : 'b' })); if (c.op === 'OUT' && c.a[0] && /^(T|ST|C)\d/.test(c.a[0])) s.push({ v: c.k, set: x => { c.k = x; }, kind: 's', k: 1 }); return s; }
    if (CMP[c.t]) return [{ v: c.a, set: x => { c.a = x; }, kind: 's' }, { v: c.b, set: x => { c.b = x; }, kind: 's' }];
    if (c.t === 'H' || c.t === 'Q') return [];
    return [{ v: c.d, set: x => { c.d = x; }, kind: 'c' }];
  }
  chips(kind) {
    const P = this.o.prog(), used = new Set(), dv = this.o.devs || []; const add = s => { if (s && dev(s)) used.add(dev(s).s); };
    dv.forEach(add); P.rungs.forEach(r => r.rows.forEach(w => { w.cells.forEach(c => c && (add(c.d), add(c.a), add(c.b))); if (w.out && w.out.a) { w.out.a.forEach(add); add(w.out.k); } }));
    (this.o.more || []).forEach(add);
    const D = { c: ['X0', 'X1', 'X2', 'X3', 'M0', 'M1', 'T0', 'C0', 'SM400', 'SM402', 'SM412'], b: ['Y0', 'Y1', 'Y2', 'Y3', 'M0', 'M1', 'M2'], s: ['D0', 'D1', 'K0', 'K1', 'K5', 'K10'], d: ['D0', 'D1', 'D2'], r: ['M0', 'C0', 'T0', 'D0'], z: ['M0', 'D0'] }[kind] || []; D.forEach(add);
    const ok = { c: d => isBit(d), b: d => /^(Y|M|T|C|ST)$/.test(d.k), s: d => /^(D|K|H|T|C|Z|KN)$/.test(d.k), d: d => /^(D|Z)$/.test(d.k) || (d.k === 'KN' && d.bk !== 'X'), r: d => /^(Y|M|T|ST|C|D|Z)$/.test(d.k), z: d => /^(Y|M|T|C|D)$/.test(d.k) }[kind];
    const ord = 'X Y M T ST C D Z SM K H KN'.split(' '), pri = kind === 'b' ? { Y: -5, M: -4 } : {}; const inDv = new Set(dv);
    return [...used].map(dev).filter(ok).sort((a, b) => (inDv.has(b.s) - inDv.has(a.s)) || ((pri[a.k] || ord.indexOf(a.k)) - (pri[b.k] || ord.indexOf(b.k))) || ((a.n || a.v || 0) - (b.n || b.v || 0))).map(d => d.s);
  }
  draw() {
    const c = this.get(), out = this.isOut(), S = this.slots(c), P = (k, t, i, on) => `<button type="button" class="pk ${i ? '' : 'txt'} ${on ? 'on' : ''}" data-k="${k}">${i ? sv(i) : ''}${t}</button>`;
    if (this.kp) return this.keypad();
    const tip = S.length ? '' : out ? '右端のマスには、出力する命令を置きます' : c && c.t === 'H' ? '線の上に、接点を重ねて置けます' : this.s.r > 0 ? 'ここに置くと、上の段と並列（OR）になります' : '置きたい接点を選んでください', n = this.o.hist();
    let h = `<div class="pt"><button type="button" data-k="UNDO" aria-label="元に戻す" ${n[0] ? '' : 'disabled'}>${icon('undo')}</button><button type="button" data-k="REDO" aria-label="やり直す" ${n[1] ? '' : 'disabled'}>${icon('redo')}</button><span>${tip}</span><button type="button" class="cl" data-k="CLOSE">閉じる${icon('down')}</button></div>`;
    if (!out) h += `<div class="pr">${P('NO', 'a接点', 'NO', c && c.t === 'NO')}${P('NC', 'b接点', 'NC', c && c.t === 'NC')}${P('P', '立上り', 'P', c && c.t === 'P')}${P('F', '立下り', 'F', c && c.t === 'F')}${P('CMP', '比較', 'CMP', c && CMP[c.t])}${P('H', '横線', 'H', c && c.t === 'H')}${P('V', '縦線', 'V', this.vOn())}${P('DEL', '消す', 'DEL')}</div>`;
    else { const o = c && c.op, inf = o && opInfo(o), b = inf && inf.base, t0 = c && c.a && c.a[0] || ''; h += `<div class="pr">${P('OUT', '出力', 'OUT', o === 'OUT' && !/^(T|ST|C)\d/.test(t0))}${P('SET', 'SET', 0, o === 'SET')}${P('RST', 'RST', 0, o === 'RST')}${P('TIM', 'タイマ', 0, o === 'OUT' && /^(T|ST)\d/.test(t0))}${P('CNT', 'カウンタ', 0, o === 'OUT' && /^C\d/.test(t0))}${P('MOV', '転送', 0, b === 'MOV')}${P('MORE', 'その他', 0, this.more || OTHER.some(x => x[0] === b))}${P('DEL', '消す', 'DEL')}</div>`; if (this.more || OTHER.some(x => x[0] === b)) h += `<div class="pr">${OTHER.map(([k, t]) => P(k, t, 0, b === k)).join('')}</div>`; }
    if (S.length) {
      const a = S[Math.min(this.arg, S.length - 1)] || S[0], inf = out && opInfo(c.op);
      if (S.length > 1 || (c && CMP[c.t]) || (inf && inf.p)) h += `<div class="slot">${out ? `<span>${esc(c.op)}</span>` : ''}${S.map((s, i) => `${!out && i === 1 ? `<select id="cmpop" aria-label="比較の種類" style="height:38px;border-radius:5px;background:var(--plate);border:0;padding:0 6px;font-weight:700">${[['=', '＝'], ['<>', '≠'], ['>', '＞'], ['<', '＜'], ['>=', '≧'], ['<=', '≦']].map(([v, t]) => `<option value="${v.replace('<', '&lt;')}" ${c.t === v ? 'selected' : ''}>${t}</option>`).join('')}</select>` : ''}<button type="button" data-slot="${i}" class="${i === this.arg ? 'on' : ''}">${s.v || '？'}${s.k ? (/^(T|ST)/.test(c.a[0]) && /^K/.test(s.v || '') ? `（${(+s.v.slice(1) / 10).toFixed(1)}秒）` : '（回数）') : ''}</button>`).join('')}${inf && inf.p ? `<button type="button" data-p="1" class="${inf.pulse ? 'on' : ''}">${inf.pulse ? '1回だけ' : '毎スキャン'}</button>` : ''}</div>`;
      const num = a.kind === 's' && /^K/.test(a.v || 'K');
      h += `<div class="pr"><button type="button" class="dc kb" data-kb="1" aria-label="番号を入力">${sv('KEY')}</button>${num && a.v ? [-10, -1, 1, 10].map(n => `<button type="button" class="dc k-K" data-step="${n}"><b>${n > 0 ? '＋' : '−'}${Math.abs(n)}</b><small>${a.k && /^(T|ST)/.test(c.a[0]) ? (Math.abs(n) / 10).toFixed(1) + '秒' : '値'}</small></button>`).join('') : ''}${this.chips(a.kind).map(s => `<button type="button" class="dc k-${dev(s).k === 'KN' || dev(s).k === 'H' ? 'K' : dev(s).k} ${a.v === s ? 'on' : ''}" data-dv="${s}"><b>${s}</b><small>${esc(this.o.cm(s) || '・')}</small></button>`).join('')}</div>`;
    }
    this.b.innerHTML = h; const q = $('#cmpop', this.b); if (q) q.onchange = () => this.edit(() => { c.t = q.value; });
  }
  vOn() { const r = this.o.prog().rungs[this.s.i], w = r.rows[this.s.r + 1]; return !!(w && w.v[this.s.c + 1]); }
  edit(f, keep) { this.o.push(); f(this.o.prog().rungs[this.s.i]); this.o.changed(this.s.i); if (!keep) this.draw(); }
  click(e) {
    const t = e.target.closest('button'); if (!t) return; const d = t.dataset, c = this.get(), { r, c: x } = this.s; G.SND.click();
    if (this.kp) return this.key(t);
    if (d.slot) { this.arg = +d.slot; return this.draw(); }
    if (d.kb) { const a = this.slots(c)[this.arg] || this.slots(c)[0], v = dev(a.v); this.kp = { kind: a.kind, ty: v ? (v.k === 'KN' || v.k === 'H' ? 'K' : v.k) : { c: 'X', b: 'Y', s: 'K', d: 'D', r: 'M', z: 'M' }[a.kind], n: '' }; return this.draw(); }
    if (d.step) { const a = this.slots(c)[this.arg]; return this.edit(() => a.set('K' + Math.max(-32768, Math.min(32767, +a.v.slice(1) + +d.step)))); }
    if (d.p) return this.edit(() => { const i = opInfo(c.op); c.op = i.pulse ? i.base : i.base + 'P'; });
    if (d.dv) return this.put(d.dv);
    if (!d.k) return; if (d.k === 'CLOSE') return this.o.close(); if (d.k === 'UNDO' || d.k === 'REDO') return this.o.undo(d.k === 'UNDO');
    if (d.k === 'MORE') { this.more = !this.more; return this.draw(); }
    if (d.k === 'DEL') return this.edit(R => EDIT.del(R, r, x));
    if (d.k === 'V') return this.edit(R => EDIT.vline(R, r, x + 1));
    if (!this.isOut()) {
      if (d.k === 'H') return this.edit(R => EDIT.place(R, r, x, { t: 'H' }));
      if (d.k === 'CMP') { this.arg = 0; return this.edit(R => EDIT.place(R, r, x, { t: '>=', a: c && c.a || 'D0', b: c && c.b || 'K5' })); }
      const dd = c && c.d || null; return this.edit(R => EDIT.place(R, r, x, dd ? { t: d.k, d: dd } : { t: d.k, d: null }));
    }
    const cur = c && c.a && c.a[0]; this.more = OTHER.some(q => q[0] === d.k); this.arg = 0;
    const free = k => { const s = new Set(); this.o.prog().rungs.forEach(q => q.rows.forEach(w => w.out && w.out.op === 'OUT' && w.out.a && s.add(w.out.a[0]))); let n = 0; while (s.has(k + n)) n++; return k + n; };
    this.edit(R => {
      if (d.k === 'TIM') { EDIT.out(R, r, { op: 'OUT', a: [free('T')], k: 'K10' }); this.arg = 1; }
      else if (d.k === 'CNT') { EDIT.out(R, r, { op: 'OUT', a: [free('C')], k: 'K5' }); this.arg = 1; }
      else if (d.k === 'OUT' || d.k === 'SET' || d.k === 'RST' || d.k === 'PLS' || d.k === 'PLF' || d.k === 'ALT') EDIT.out(R, r, { op: d.k, a: [cur && G.PLC.opInfo(d.k) && okFor(d.k, cur) ? cur : null] });
      else EDIT.out(R, r, { op: d.k, a: DEF[d.k].slice() });
    });
  }
  put(v) {
    const c = this.get(), S = this.slots(c), a = S[Math.min(this.arg, S.length - 1)]; if (!a) return;
    this.edit(() => { a.set(v); if (c.q && this.slots(c).every(s => s.v)) delete c.q; if (this.isOut() && c.op === 'OUT') { const tc = /^(T|ST|C)\d/.test(c.a[0] || ''); if (tc && !c.k) c.k = /^C/.test(c.a[0]) ? 'K5' : 'K10'; if (!tc) delete c.k; } }, true);
    const n = this.slots(this.get()), next = n.findIndex(s => !s.v); if (next >= 0) this.arg = next; else if (this.isOut() && n.length > 1 && this.arg < n.length - 1) this.arg++;
    if (next < 0 && !this.isOut() && n.length === 1 && this.o.advance) this.o.advance(this.s); else this.draw();
  }
  keypad() {
    const k = this.kp, T = { c: ['X', 'Y', 'M', 'T', 'C', 'ST', 'SM'], b: ['Y', 'M', 'T', 'C', 'ST'], s: ['K', 'D', 'T', 'C', 'Z', 'H'], d: ['D', 'Z'], r: ['Y', 'M', 'T', 'C', 'D', 'ST', 'Z'], z: ['M', 'D', 'Y', 'T', 'C'] }[k.kind], s = k.ty + (k.neg ? '-' : '') + k.n, d = k.n ? dev(s) : null, o = k.ty === 'X' || k.ty === 'Y';
    const dg = k.ty === 'H' ? [...'0123456789ABCDEF'] : [...'01234567', ...'89'];
    this.b.innerHTML = `<div class="kpd"><b>${s}</b><span>${k.n && !d ? (o ? 'X・Yは8進数です。8と9は使えません' : '範囲を超えています') : d ? esc(this.o.cm(d.s) || '') : o ? '8進数：7の次は10' : ''}</span></div><div class="kp">${T.map(t => `<button type="button" class="ty ${t === k.ty ? 'on' : ''}" data-ty="${t}">${t}</button>`).join('')}${'<i></i>'.repeat((8 - T.length % 8) % 8)}${dg.map(n => `<button type="button" data-n="${n}" ${o && n > '7' ? 'disabled' : ''}>${n}</button>`).join('')}${k.ty === 'K' ? '<button type="button" data-n="-">±</button>' : ''}<button type="button" data-n="del" aria-label="1文字消す">⌫</button><button type="button" data-n="esc" style="font-size:13px">戻る</button><button type="button" class="ok" style="grid-column:span 2" data-n="ok" ${d ? '' : 'disabled'}>決定</button></div>`;
  }
  key(t) { const k = this.kp, d = t.dataset; if (d.ty) { k.ty = d.ty; k.n = k.ty === 'X' || k.ty === 'Y' ? k.n.replace(/[^0-7]/g, '') : k.n; } else if (d.n === 'esc') this.kp = null; else if (d.n === 'del') k.n = k.n.slice(0, -1); else if (d.n === '-') k.neg = !k.neg; else if (d.n === 'ok') { const v = dev(k.ty + (k.neg ? '-' : '') + k.n); this.kp = null; if (v) return this.put(v.s); } else if (d.n && k.n.length < 5) k.n += d.n; this.draw(); }
}
const okFor = (op, s) => { const d = dev(s); return d && (op === 'RST' ? !/^(X|SM)$/.test(d.k) : /^(Y|M)$/.test(d.k)); };
G.UI = { $, $$, el, tube, rich, icon, pbHtml, wire, Slow, Demo, Stage, lesson, resultHtml, resultChart, Palette, yc, esc };
})(window);
