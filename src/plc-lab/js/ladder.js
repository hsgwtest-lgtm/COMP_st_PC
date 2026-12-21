/* ラダーの編集操作と表示（SVG）。通電はPLCの実行結果をそのまま色にする */
(function (G) {
'use strict';
const { dev, opInfo, CMP, rungEmpty, emptyRung, clone, widen } = G.PLC;

/* ================= 編集操作（回路データだけを触る） ================= */
const blank = n => ({ cells: Array(n).fill(null), v: Array(n + 1).fill(0), out: null });
const ensure = (r, y) => { while (r.rows.length <= y) r.rows.push(blank(r.cols)); return r.rows[y]; };
function linkUp(r, y, b) {
  for (let q = y; q > 0; q--) {
    if (!r.rows[q].v[b]) r.rows[q].v[b] = 1;
    const u = r.rows[q - 1];
    if ((b > 0 && u.cells[b - 1]) || u.cells[b] || (b === r.cols && u.out)) break;
  }
}
const linked = (r, y, b) => !!(r.rows[y].v[b] || (r.rows[y + 1] && r.rows[y + 1].v[b]));
function trim(r) {
  while (r.rows.length > 1) { const w = r.rows[r.rows.length - 1]; if (w.out || w.cells.some(Boolean)) break; r.rows.pop(); }
}
const EDIT = {
  place(r, y, x, cell) {
    const w = ensure(r, y), had = w.cells[x];
    w.cells[x] = cell;
    if (had) return;
    if (y === 0) {
      for (let c = x - 1; c >= 0; c--) if (!w.cells[c]) w.cells[c] = { t: 'H' };
      if (w.out) for (let c = x + 1; c < r.cols; c++) if (!w.cells[c]) w.cells[c] = { t: 'H' };
      return;
    }
    if (x > 0) {
      if (w.cells[x - 1]) { if (w.v[x] === 1 && !(r.rows[y + 1] && r.rows[y + 1].v[x])) w.v[x] = 0; }
      else if (!linked(r, y, x)) linkUp(r, y, x);
    }
    if (x + 1 < r.cols && w.cells[x + 1]) { if (w.v[x + 1] === 1) w.v[x + 1] = 0; }
    else if (w.out) { for (let c = x + 1; c < r.cols; c++) if (!w.cells[c]) w.cells[c] = { t: 'H' }; if (w.v[r.cols] === 1) w.v[r.cols] = 0; }
    else if (!linked(r, y, x + 1)) linkUp(r, y, x + 1);
  },
  out(r, y, o) {
    const w = ensure(r, y), had = w.out;
    w.out = o;
    if (had) return;
    let last = -1; w.cells.forEach((c, i) => { if (c) last = i; });
    if (y === 0) { for (let c = 0; c < r.cols; c++) if (!w.cells[c]) w.cells[c] = { t: 'H' }; return; }
    if (last >= 0) { if (last + 1 <= r.cols && w.v[last + 1] === 1) w.v[last + 1] = 0; for (let c = last + 1; c < r.cols; c++) w.cells[c] = { t: 'H' }; }
    else linkUp(r, y, r.cols);
  },
  del(r, y, x) {
    const w = r.rows[y]; if (!w) return;
    if (x === r.cols) {
      if (!w.out) return; w.out = null;
      const dep = r.rows.slice(1).some(q => q.v[r.cols]) && y === 0;
      if (!dep) { let c = r.cols - 1; while (c >= 0 && w.cells[c] && w.cells[c].t === 'H') w.cells[c--] = null; if (y > 0) { if (c >= 0) linkUp(r, y, c + 1); else w.v[r.cols] = 0; } }
      trim(r); return;
    }
    const c = w.cells[x]; if (!c) return;
    const right = w.cells.slice(x + 1).some(Boolean) || w.out;
    if ((y === 0 || w.out) && right && c.t !== 'H') { w.cells[x] = { t: 'H' }; return; }
    w.cells[x] = null;
    if (y === 0) { for (let q = x - 1; !right && q >= 0 && w.cells[q] && w.cells[q].t === 'H'; q--) w.cells[q] = null; trim(r); return; }
    const below = b => r.rows[y + 1] && r.rows[y + 1].v[b];
    if (x > 0 && w.cells[x - 1]) linkUp(r, y, x); else if (w.v[x] === 1 && !below(x)) w.v[x] = 0;
    if (x + 1 < r.cols && w.cells[x + 1]) linkUp(r, y, x + 1); else if (w.v[x + 1] === 1 && !below(x + 1)) w.v[x + 1] = 0;
    trim(r);
  },
  vline(r, y, b) { const w = ensure(r, y + 1); w.v[b] = w.v[b] ? 0 : 2; if (!w.v[b]) trim(r); },
  insert(p, i) { p.rungs.splice(i, 0, emptyRung(p.cols)); },
  remove(p, i) { p.rungs.splice(i, 1); if (!p.rungs.length) p.rungs.push(emptyRung(p.cols)); },
  move(p, i, d) { const j = i + d; if (j < 0 || j >= p.rungs.length) return i; const [r] = p.rungs.splice(i, 1); p.rungs.splice(j, 0, r); return j; }
};

/* ================= 表示 ================= */
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let mc; const tw = (s, px, b) => { mc = mc || document.createElement('canvas').getContext('2d'); mc.font = (b ? '700 ' : '') + px + 'px "BIZ UDPGothic","Hiragino Sans",sans-serif'; return mc.measureText(s).width; };
const fit = (s, px, w, b) => { const m = tw(s, px, b); return m > w ? Math.max(7, px * w / m) : px; };
const arrow = (t, m, Y) => (t === 'P' ? `M${m} ${Y + 8}V${Y - 7}M${m - 3.5} ${Y - 2.5}L${m} ${Y - 7.5}L${m + 3.5} ${Y - 2.5}` : t === 'F' ? `M${m} ${Y - 8}V${Y + 7}M${m - 3.5} ${Y + 2.5}L${m} ${Y + 7.5}L${m + 3.5} ${Y + 2.5}` : '');
const SYM = { '=': '＝', '<>': '≠', '>': '＞', '<': '＜', '>=': '≧', '<=': '≦' };

class Ladder {
  constructor(el, o) {
    this.el = el; this.o = o || {}; this.refs = []; this.sel = null; this.errs = []; this.vis = new Set();
    el.classList.add('ladder');
    el.addEventListener('click', e => this.click(e));
    this.io = G.IntersectionObserver ? new IntersectionObserver(es => es.forEach(x => { const i = +x.target.dataset.i; x.isIntersecting ? this.vis.add(i) : this.vis.delete(i); }), { root: this.o.scroll || null, rootMargin: '80px' }) : null;
    this.ro = new ResizeObserver(() => { const w = el.clientWidth; if (w && w !== this.W && this.p) this.draw(); }); this.ro.observe(el);
  }
  dispose() { this.ro.disconnect(); if (this.io) this.io.disconnect(); }
  set(p) { this.p = p; this.draw(); }
  cm(d) { return (this.p.cm && this.p.cm[d]) || G.IO.short(d) || ''; }
  metrics() {
    const W = this.W = this.el.clientWidth || 360, n = this.p.cols, rl = 11, rr = 9;
    let ow = Math.min(168, Math.max(96, W * 0.28)), cw = (W - rl - rr - ow) / n;
    if (cw > 108) { cw = 108; ow = Math.min(210, W - rl - rr - cw * n); }
    if (cw < 48) cw = 48;
    this.g = { rl, rr, cw, ow, n, rh: this.o.compact ? 52 : 66, w: rl + rr + cw * n + ow, cy: 27 };
  }
  draw() {
    if (this.hook) this.hook();
    this.metrics(); this.el.textContent = ''; this.refs = []; this.vis.clear(); if (this.io) this.io.disconnect();
    this.p.rungs.forEach((r, i) => { const s = document.createElement('section'); s.className = 'rung'; s.dataset.i = i; this.el.append(s); this.rung(i, s); if (this.io) this.io.observe(s); else this.vis.add(i); });
    if (this.o.edit) { const b = document.createElement('button'); b.className = 'addrung'; b.dataset.act = 'add'; b.type = 'button'; b.textContent = '＋ 回路を追加'; this.el.append(b); }
  }
  redraw(i) { const s = this.el.children[i]; if (s) this.rung(i, s); }
  rung(i, box) {
    const r = this.p.rungs[i], { rl, cw, ow, n, rh, w, rr, cy } = this.g, sel = this.sel && this.sel.i === i ? this.sel : null;
    const rows = Math.max(r.rows.length, sel && this.o.edit ? Math.min(r.rows.length + 1, 8) : 1);
    const ref = { cells: [], outs: [], links: [] }; this.refs[i] = ref;
    const hasErr = {}; this.errs.filter(e => e.rung === i).forEach(e => { hasErr[e.row + ',' + (e.col < 0 ? n : e.col)] = e.level; });
    let s = '', H = rows * rh + 2;
    const xB = c => rl + c * cw, yB = y => y * rh + cy, T = (x, y, px, t, cls, b, mw) => `<text x="${x}" y="${y}" class="${cls || ''}" font-size="${fit(t, px, mw || cw - 4, b).toFixed(1)}"${b ? ' font-weight="700"' : ''}>${esc(t)}</text>`;
    const ln = (x1, y1, x2, y2, cls) => `<path class="w ${cls || ''}" d="M${x1.toFixed(1)} ${y1}L${x2.toFixed(1)} ${y2}"/>`;
    const note = (t, x, y, mw, cls) => {                     // コメント2行
      let a = [t]; if (t && tw(t, 10) > mw) { const sp = t.search(/[ 　]/); let c = sp > 0 ? sp : t.length; if (sp <= 0) while (c > 1 && tw(t.slice(0, c), 10) > mw) c--; a = [t.slice(0, c), t.slice(c).trim()]; }
      return a.slice(0, 2).map((q, k) => T(x, y + k * 11, 10, q, 'cm ' + (cls || ''), 0, mw)).join('');
    };
    s += `<path class="rail" d="M${rl} 0V${H}"/><path class="rail2" d="M${w - rr} 0V${H}"/>`;
    r.rows.forEach((q, y) => {
      const Y = yB(y), y0 = y * rh;
      q.cells.forEach((c, x) => {
        if (!c) return;
        const a = xB(x), b = a + cw, m = a + cw / 2, id = `${y},${x}`;
        if (c.t === 'H') { s += `<g data-k="${id}">${ln(a, Y, b, Y, 'l')}</g>`; return; }
        if (c.t === 'Q') { s += `<g data-k="${id}">${ln(a, Y, m - 15, Y, 'l')}${ln(m + 15, Y, b, Y, 'r')}<rect class="q" x="${m - 15}" y="${Y - 14}" width="30" height="28" rx="4"/><text class="qt" x="${m}" y="${Y + 6}" font-size="17" font-weight="700">？</text></g>`; return; }
        if (CMP[c.t]) {
          const h = cw / 2 - 4;
          s += `<g data-k="${id}">${ln(a, Y, m - h, Y, 'l')}${ln(m + h, Y, b, Y, 'r')}<rect class="bx${c.a && c.b ? '' : ' q'}" x="${m - h}" y="${Y - 17}" width="${2 * h}" height="34" rx="2"/>${T(m, Y - 4, 12, c.a || '？', 'dv', 1, 2 * h - 4)}${T(m, Y + 11, 12, SYM[c.t] + ' ' + (c.b || '？'), 'dv', 1, 2 * h - 4)}<text class="val" x="${m}" y="${Y + 29}" font-size="11"></text></g>`;
          return;
        }
        const g = 6.5, nm = c.d || '？';
        s += `<g data-k="${id}">${ln(a, Y, m - g, Y, 'l')}${ln(m + g, Y, b, Y, 'r')}<rect class="ct" x="${m - g}" y="${Y - 10}" width="${2 * g}" height="20"/><path class="sy" d="M${m - g} ${Y - 10}V${Y + 10}M${m + g} ${Y - 10}V${Y + 10}${c.t === 'NC' ? `M${m - 10} ${Y + 10}L${m + 10} ${Y - 10}` : arrow(c.t, m, Y)}"/>${c.t === 'NO' ? '' : `<path class="sy2" d="${c.t === 'NC' ? `M${m - g + 1} ${Y + 8}L${m + g - 1} ${Y - 8}` : arrow(c.t, m, Y)}"/>`}`;
        if (this.o.led && /^X/.test(nm)) s += `<circle class="il" cx="${(m + tw(nm, 13, 1) / 2 + 8).toFixed(1)}" cy="${y0 + 7.5}" r="4"/>`;
        s += c.d ? T(m, y0 + 12, 13, nm, 'dv', 1) : `<rect class="q" x="${m - 15}" y="${y0 + 0.5}" width="30" height="15" rx="3"/>${T(m, y0 + 12.5, 12, '？', 'qt', 1)}`;
        if (c.d && !this.o.compact) s += note(this.cm(c.d), m, Y + 24, cw - 4);
        s += `<text class="val" x="${m}" y="${Y + 34}" font-size="11"></text></g>`;
      });
      for (let c = 1; c <= n; c++) if (q.v[c]) s += `<path class="w v" data-v="${y},${c}" d="M${xB(c)} ${yB(y - 1)}V${Y}"/>`;
      const o = q.out; if (!o) return;
      const a = xB(n), b = w - rr, m = (a + b) / 2, id = `${y},o`;
      if (o.op === 'Q') { s += `<g data-k="${id}">${ln(a, Y, m - 24, Y, 'l')}${ln(m + 24, Y, b, Y, 'r')}<rect class="q" x="${m - 24}" y="${Y - 15}" width="48" height="30" rx="4"/><text class="qt" x="${m}" y="${Y + 6}" font-size="17" font-weight="700">？</text></g>`; return; }
      if (o.op === 'OUT') {
        const h = Math.min(30, ow / 2 - 12), nm = o.a[0] || '？', d = dev(o.a[0]), tc = d && /^(T|ST|C)$/.test(d.k);
        s += `<g data-k="${id}">${ln(a, Y, m - h, Y, 'l')}${ln(m + h, Y, b, Y, 'r')}<path class="ct" d="M${m - h + 5} ${Y - 11}Q${m - h - 5} ${Y} ${m - h + 5} ${Y + 11}H${m + h - 5}Q${m + h + 5} ${Y} ${m + h - 5} ${Y - 11}Z"/><path class="sy" d="M${m - h + 5} ${Y - 11}Q${m - h - 5} ${Y} ${m - h + 5} ${Y + 11}M${m + h - 5} ${Y - 11}Q${m + h + 5} ${Y} ${m + h - 5} ${Y + 11}"/>${o.a[0] ? T(m, Y + 4.5, 13, nm, 'dv in', 1, 2 * h - 8) : `<rect class="q" x="${m - 15}" y="${Y - 9}" width="30" height="18" rx="3"/>${T(m, Y + 5, 13, '？', 'qt', 1)}`}`;
        if (tc) s += T(m, y0 + 11, 12, o.k || '？', 'kv', 1, ow - 8) + `<text class="val" x="${m}" y="${Y + 25}" font-size="11"></text>` + (this.o.compact ? '' : note(this.cm(nm), m, Y + 36, ow - 8));
        else if (o.a[0] && !this.o.compact) s += note(this.cm(nm), m, Y + 24, ow - 8);
        s += '</g>'; return;
      }
      const args = o.a.map(t => t || '？'), one = args.length === 1, h = ow / 2 - 5, q2 = o.q && o.a.some(t => !t);
      s += `<g data-k="${id}">${ln(a, Y, m - h, Y, 'l')}${ln(m + h, Y, b, Y, 'r')}<rect class="bx ct${q2 ? ' q' : ''}" x="${m - h}" y="${Y - (one ? 12 : 18)}" width="${2 * h}" height="${one ? 24 : 36}" rx="2"/>`;
      if (one) s += T(m, Y + 4.5, 13, o.op + ' ' + args[0], 'dv in', 1, 2 * h - 6) + (this.o.compact ? '' : note(this.cm(args[0]), m, Y + 25, ow - 8));
      else s += T(m, Y - 4.5, 12, o.op, 'dv in', 1, 2 * h - 6) + T(m, Y + 11, 12, args.join('  '), 'dv in', 1, 2 * h - 6);
      s += `<text class="val" x="${m}" y="${Y + (one ? (this.cm(args[0]) && !this.o.compact ? 37 : 26) : 30)}" font-size="${one ? 11 : 10}"></text></g>`;
    });
    if (this.o.edit && !r.rows.some(q => q.out) && (sel || !rungEmpty(r))) { const m = xB(n) + (w - rr - xB(n)) / 2; s += `<rect class="gc" x="${m - 32}" y="${cy - 13}" width="64" height="26" rx="13"/><text class="gr" x="${m}" y="${cy + 4.5}" font-size="12">出力</text>`; }
    if (sel && this.o.edit && rows > r.rows.length) s += `<text class="gr" x="${rl + (cw * n) / 2}" y="${(rows - 1) * rh + cy + 4}" font-size="12">この段に置くと、並列（OR）になります</text>`;
    if (this.o.edit || this.o.tapX) for (let y = 0; y < rows; y++) for (let x = 0; x <= n; x++) s += `<rect class="hit" data-r="${y}" data-c="${x}" x="${xB(x)}" y="${y * rh}" width="${x === n ? ow : cw}" height="${rh}"/>`;
    for (const k in hasErr) { const [y, x] = k.split(',').map(Number); s += `<rect class="er ${hasErr[k]}" x="${xB(x) + 2}" y="${y * rh + 1}" width="${(x === n ? ow : cw) - 4}" height="${rh - 4}" rx="3"/>`; }
    if (sel && this.o.edit) s += `<rect class="cur" x="${xB(sel.c) + 1}" y="${sel.r * rh + 1}" width="${(sel.c === n ? ow : cw) - 2}" height="${rh - 3}" rx="3"/>`;
    const head = r.head ? `<h4>${esc(r.head)}</h4>` : '';
    const empty = rungEmpty(r) && !sel;
    box.innerHTML = `${head}<div class="rh"><span class="no">${i + 1}</span><span class="nt">${esc(r.note || '')}</span>${this.o.edit ? `<button type="button" class="more" data-act="menu" aria-label="回路${i + 1}の操作">⋯</button>` : ''}</div><div class="sc"><svg width="${w}" height="${H}" viewBox="0 0 ${w} ${H}" role="img" aria-label="回路${i + 1}">${s}</svg>${empty && this.o.edit ? '<span class="ghost">ここをクリックして接点を置く</span>' : ''}</div>`;
    box.classList.toggle('sel', !!sel);
    /* 監視用の参照 */
    box.querySelectorAll('g[data-k]').forEach(g => {
      const [y, x] = g.dataset.k.split(','), q = r.rows[+y];
      const e = { y: +y, x: +x, L: g.querySelector('.l'), R: g.querySelector('.r'), B: g.querySelector('.ct'), V: g.querySelector('.val'), I: g.querySelector('.il'), g, s: -1 };
      if (x === 'o') { e.o = q.out; ref.outs.push(e); } else { e.c = q.cells[+x]; ref.cells.push(e); }
      const d = [];
      if (e.c) { if (CMP[e.c.t]) d.push(e.c.a, e.c.b); else if (/^(T|ST|C)\d/.test(e.c.d || '')) d.push(); }
      if (e.o && e.o.a) { if (e.o.op === 'OUT') { if (/^(T|ST|C)\d/.test(e.o.a[0] || '')) d.push(e.o.a[0]); } else if (opInfo(e.o.op) && e.o.a.length > 1 || /^(INC|DEC)/.test(e.o.op)) d.push(...e.o.a); }
      e.w = d.map(t => dev(t)).map(t => (t && /^(D|T|ST|C|Z|KN)$/.test(t.k) ? t : null));
    });
    box.querySelectorAll('[data-v]').forEach(p => { const [y, c] = p.dataset.v.split(',').map(Number); ref.links.push({ p, y, c, s: -1 }); });
  }
  click(e) {
    const t = e.target.closest('[data-act],.hit,.nt'), box = e.target.closest('.rung'); if (!t) return;
    if (t.dataset.act === 'add') return this.o.onAct && this.o.onAct('add', this.p.rungs.length);
    const i = +box.dataset.i;
    if (t.dataset.act === 'menu') return this.o.onAct && this.o.onAct('menu', i, t);
    if (t.classList.contains('nt')) return this.o.edit && this.o.onAct && this.o.onAct('note', i);
    const r = +t.dataset.r, c = +t.dataset.c;
    if (this.o.edit) this.select({ i, r, c }); else if (this.o.tapX) { const q = this.p.rungs[i].rows[r], cell = q && q.cells[c]; if (cell && cell.d) this.o.tapX(cell.d); }
  }
  select(s) {
    const old = this.sel; this.sel = s;
    if (old && (!s || old.i !== s.i)) this.redraw(old.i);
    if (s) this.redraw(s.i);
    if (this.o.onSel) this.o.onSel(s);
  }
  reveal(i) { const s = this.el.children[i]; if (s) s.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
  setErrs(e) { const old = new Set(this.errs.map(x => x.rung)); this.errs = e; new Set([...old, ...e.map(x => x.rung)]).forEach(i => this.redraw(i)); }
  /* 通電表示。live=false で消灯。peek(X番号)=入力の状態（止まっている間も、入力の表示灯だけは点ける） */
  tick(plc, live, cursor, peek) {
    if (!this.refs.length) return;
    const slow = (this.n = (this.n || 0) + 1) % 5 === 0, by = this.code(plc);
    this.vis.forEach(i => {
      const f = this.refs[i]; if (!f) return; this.paint(f, live ? by.get(i) : null); if (slow || cursor) this.vals(f, plc, live);
      if (this.o.led) f.cells.forEach(e => { if (!e.I) return; const v = !live && peek && peek(e.c.d) ? 1 : 0; if (e.i !== v) { e.i = v; e.I.classList.toggle('lit', !!v); } });
    });
    if (cursor !== this.cur0) { if (this.cur0 != null && this.el.children[this.cur0]) this.el.children[this.cur0].classList.remove('exec'); this.cur0 = cursor; if (cursor != null && this.el.children[cursor]) this.el.children[cursor].classList.add('exec'); }
  }
  code(plc) { return this.by && this.byCode === plc.code ? this.by : (this.byCode = plc.code, this.by = new Map(plc.code.map(c => [c.i, c]))); }
  all(plc) { const by = this.code(plc); this.fresh(); this.refs.forEach((f, i) => { if (f) { this.paint(f, by.get(i)); this.vals(f, plc, true); } }); }      // 画面の外の行も含めて描く
  fresh() { this.refs.forEach(f => f && [...f.cells, ...f.outs, ...f.links].forEach(e => { e.s = -1; })); }
  paint(f, cr) {
    const set = (e, s, up) => { if (e.s !== s) { e.s = s; up(s); } };
    f.cells.forEach(e => {
      const k = cr && e.x < cr.C && e.y < cr.R ? e.y * cr.C + e.x : -1;
      set(e, k < 0 ? 0 : cr.inp[k] | (cr.on[k] << 1) | (cr.outp[k] << 2), s => { e.L && e.L.classList.toggle('p', !!(s & 1)); e.R && e.R.classList.toggle('p', !!(s & 4)); if (e.c.t !== 'H') e.g.classList.toggle('on', !!(s & 2)); });
    });
    f.outs.forEach(e => { const o = cr && cr.outs.find(q => q.y === e.y); set(e, o && o.on ? 1 : 0, s => { e.L && e.L.classList.toggle('p', !!s); e.R && e.R.classList.toggle('p', !!s); e.g.classList.toggle('on', !!s); }); });
    f.links.forEach(e => { let s = 0; if (cr && cr.links[e.c]) for (const L of cr.links[e.c]) if (e.y > L[0] && e.y <= L[1]) s = L[2]; set(e, s, () => e.p.classList.toggle('p', !!s)); });
  }
  /* 時間・回数・数値の今の値 */
  vals(f, plc, live) {
    [...f.cells, ...f.outs].forEach(e => {
      if (!e.V || !e.w) return;
      let t = '';
      if (live && e.w.some(Boolean)) {
        if (e.o && e.o.op === 'OUT') t = /^(T|ST)/.test(e.o.a[0]) ? (plc.tv[e.w[0].k][e.w[0].n] / 1000).toFixed(1) + '秒' : plc.rd(e.w[0]) + '回';
        else { const u = [...new Set(e.w.filter(Boolean))]; t = u.length === 1 ? String(plc.rd(u[0])) : u.map(d => d.s + '=' + plc.rd(d)).join(' '); }
      }
      if (e.vt !== t) { if (e.o && t.length > 11 && t.length !== (e.vt || '').length) e.V.setAttribute('font-size', fit(t, 10, this.g.ow - 4, 1).toFixed(1)); e.vt = t; e.V.textContent = t; }
    });
  }
}
/* 机のモニタなどに描く小さなラダー */
function thumb(g, W, H, prog, plc, col) {
  g.fillStyle = col.bg; g.fillRect(0, 0, W, H);
  g.fillStyle = col.bar; g.fillRect(0, 0, W, 26); g.fillStyle = col.bt; g.font = '15px "Kosugi Maru",sans-serif'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(col.title || 'ラダー', 12, 14);
  const by = new Map((plc ? plc.code : []).map(c => [c.i, c])), n = prog.cols, cw = (W - 150) / n; let y = 50, k = 0;
  const st = Math.max(0, col.from || 0);
  for (let i = st; i < prog.rungs.length && y < H - 14; i++) {
    const r = prog.rungs[i], cr = by.get(i); k++;
    r.rows.forEach((q, ry) => {
      if (y > H - 8) return;
      q.cells.forEach((c, x) => { if (!c) return; const a = 20 + x * cw, m = a + cw / 2, id = ry * n + x, on = cr && cr.outp[id]; g.strokeStyle = on ? col.on : col.ln; g.lineWidth = on ? 4 : 2; g.beginPath(); if (c.t === 'H') { g.moveTo(a, y); g.lineTo(a + cw, y); } else { g.moveTo(a, y); g.lineTo(m - 7, y); g.moveTo(m + 7, y); g.lineTo(a + cw, y); g.moveTo(m - 7, y - 9); g.lineTo(m - 7, y + 9); g.moveTo(m + 7, y - 9); g.lineTo(m + 7, y + 9); if (c.t === 'NC') { g.moveTo(m - 10, y + 8); g.lineTo(m + 10, y - 8); } } g.stroke(); if (cr && cr.on[id] && c.t !== 'H') { g.fillStyle = col.on; g.fillRect(m - 6, y - 8, 12, 16); } });
      for (let c = 1; c <= n; c++) if (q.v[c]) { g.strokeStyle = col.ln; g.lineWidth = 2; g.beginPath(); g.moveTo(20 + c * cw, y - 26); g.lineTo(20 + c * cw, y); g.stroke(); }
      if (q.out) { const a = 20 + n * cw, o = cr && cr.outs.find(z => z.y === ry), on = o && o.on; g.strokeStyle = on ? col.on : col.ln; g.lineWidth = on ? 4 : 2; g.beginPath(); g.moveTo(a, y); g.lineTo(a + 34, y); g.moveTo(a + 84, y); g.lineTo(W - 14, y); g.stroke(); g.beginPath(); g.ellipse(a + 59, y, 25, 10, 0, 0, 7); if (on) { g.fillStyle = col.on; g.fill(); } g.stroke(); g.fillStyle = on ? col.bg : col.ln; g.font = '12px sans-serif'; g.textAlign = 'center'; g.fillText((q.out.a && q.out.a[0]) || '', a + 59, y + 1); }
      y += 26;
    });
    y += 10;
  }
  g.strokeStyle = col.ln; g.lineWidth = 3; g.beginPath(); g.moveTo(19, 34); g.lineTo(19, H - 8); g.moveTo(W - 13, 34); g.lineTo(W - 13, H - 8); g.stroke();
}
G.LAD = { EDIT, Ladder, thumb, esc, ensure, trim };
})(window);
