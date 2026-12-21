/* 盤の操作：端子から端子へ線を引く、線を外す、ボタンを押す、テスターを当てる。実習と「自由配線」で同じ物を使う */
(function (G) {
'use strict';
const X = G.SHELL, { $, el, esc, icon, clamp } = X, { Sim, mark, split } = G.NET, { route } = G.ROUTE, snd = () => G.SND;
/* 端子の役目。指の近くの札に出す */
const ROLE = { R: { 1: 'b接点', 5: 'a接点', 9: '共通', 4: 'b接点', 8: 'a接点', 12: '共通', 13: 'コイル −', 14: 'コイル ＋' }, PB: { 1: 'b接点', 2: 'b接点', 3: 'a接点', 4: 'a接点' }, SS: { 3: '接点', 4: '接点' }, W3: { 0: '共通', 1: '1の側', 3: '3の側' }, LS: { COM: '共通', NO: 'a接点', NC: 'b接点' }, PH: { br: '電源 ＋', bl: '電源 0V', bk: '出力' }, MC: { 1: '動力 入口', 3: '動力 入口', 5: '動力 入口', 2: '動力 出口', 4: '動力 出口', 6: '動力 出口', 13: 'a接点', 14: 'a接点', 21: 'b接点', 22: 'b接点', A1: 'コイル', A2: 'コイル' }, OL: { 95: 'b接点', 96: 'b接点', 97: 'a接点', 98: 'a接点' }, PLC: { SS: '入力のもと', COM: '出力のもと', X0: '入力', X1: '入力', X2: '入力', X3: '入力', Y0: '出力', Y1: '出力', Y2: '出力' } };
ROLE.T = ROLE.R; ROLE.ES = ROLE.PB;
const key = w => (w.a < w.b ? w.a + '|' + w.b : w.b + '|' + w.a), mom = h => !h.pw && !h.tog && !h.box;      // mom：押している間だけ入るボタン
/* 札に出す名前：「R1 の 14番」 */
const nm = (d, t) => (d.ty === 'P' ? '＋24V' : d.ty === 'N' ? '0V' : d.ty === 'TB' ? `端子台 ${t.slice(1)}番 ${t[0] === 'a' ? '上' : '下'}` : `${d.id}　${mark(d, t)}${/^\d+$/.test(t) && !/\//.test(mark(d, t)) ? '番' : ''}`), role = (d, t) => (ROLE[d.ty] || {})[t] || '';

class Rig {
  /* o：{ conf(W) → 盤の設定, L：割り付け, W：はじめの線, fix：動かせない線, zone, edit(W), state(), busy() } */
  constructor(o) {
    this.o = o; this.B = G.APP.floor && G.APP.floor.bench; this.w = X.lab; this.fix = o.fix || []; this.W = o.W.map(w => ({ ...w })); this.hist = []; this.S = new Sim(o.conf(this.W)); this.off = this.S.w.length - this.W.length; this.P = new Map(); this.src = null; this.mode = 'wire'; this.probe = { r: null, b: null, at: 'r' }; this.acc = 0; this.on0 = {}; this.lk = new Set(); this.kd = new Map();
    if (this.B) { this.B.netc = null; this.B.load(o.L, this.S, { zone: o.zone }); this.show(); }
    this.ui = el('<div id="rig"><div class="wtag" hidden></div><button type="button" class="wbtn" hidden></button><i class="prb r" hidden></i><i class="prb b" hidden></i><div class="hand" hidden></div></div>'); document.body.append(this.ui); this.tag = $('.wtag', this.ui); this.cut = $('.wbtn', this.ui); this.cut.innerHTML = icon('trash') + '外す'; this.cut.onclick = () => { const i = this.sel; this.unsel(); if (i != null) this.remove(i); };
    this.h = { down: e => this.down(e), move: e => this.drag(e), up: e => this.up(e), wheel: e => { if (e.target === this.cv) this.unsel(); } }; this.cv = $('#gl'); for (const [k, f] of [['pointerdown', 'down'], ['pointermove', 'move'], ['pointerup', 'up'], ['pointercancel', 'up'], ['wheel', 'wheel']]) document.addEventListener(k, this.h[f], true);
    this.h.kd = e => this.key1(e, 1); this.h.ku = e => this.key1(e, 0); this.h.bl = () => this.kd.forEach((id, k) => this.key1({ key: k }, 0)); document.addEventListener('keydown', this.h.kd); document.addEventListener('keyup', this.h.ku); addEventListener('blur', this.h.bl);
  }
  dispose() { this.unlock(); document.removeEventListener('keydown', this.h.kd); document.removeEventListener('keyup', this.h.ku); removeEventListener('blur', this.h.bl); for (const [k, f] of [['pointerdown', 'down'], ['pointermove', 'move'], ['pointerup', 'up'], ['pointercancel', 'up'], ['wheel', 'wheel']]) document.removeEventListener(k, this.h[f], true); this.ui.remove(); if (this.B && this.B.g) { this.B.mark(); this.B.pull(null); this.B.bad = null; this.B.select(-1); } snd().run(0, 0, 0); }

  /* ---- 線の出し入れ ---- */
  all() { return [...this.fix, ...this.W]; }
  show(from) { if (this.B) { const n = this.off - this.fix.length; this.B.set(this.all().map((w, i) => { w.k = n + i; return w; }), from); } }
  apply(W, from, quiet) { this.W = W; const p = this.S.on; this.S.wire([...this.S.c.wires.slice(0, this.off), ...W]); this.S.trip = null; if (this.B) this.B.bad = null; this.show(from); if (!quiet) this.o.edit && this.o.edit(W); return p; }
  push() { this.hist.push(this.W.map(w => ({ ...w }))); if (this.hist.length > 80) this.hist.shift(); this.o.state && this.o.state(); }
  undo() { const h = this.hist.pop(); if (!h) return; this.halt(); this.unsel(); this.drop(); snd().pick(); this.apply(h); this.o.state && this.o.state(); }
  put(W, rec) { if (rec !== 0) this.push(); this.unsel(); this.drop(); this.apply(W.map(w => ({ ...w }))); }
  use(t) { return this.all().reduce((n, w) => n + (w.a === t) + (w.b === t), 0); }
  can(a, b) { if (a === b) return 'self'; if (this.use(b) >= 2) return 'full'; if (this.all().some(w => key(w) === key({ a, b }))) return 'dup'; return ''; }
  connect(a, b, pts) { const c = this.can(a, b); if (c || this.use(a) >= 2) { snd().bad(); X.toast(c === 'dup' ? 'その2つは、もうつながっています' : '1つの端子につなげるのは2本までです。となりの端子へ渡します', 1); return false; } this.push(); const W = this.W.concat([{ a, b }]), i = this.fix.length + W.length - 1; this.apply(W, pts && [i, pts]); if (this.B) { this.B.spin(a); this.B.spin(b); } snd().drop(); setTimeout(() => snd().relay(), 160); return true; }
  remove(i) { const j = i - this.fix.length; if (j < 0) return; const w = this.W[j]; this.push(); this.halt(); if (this.B) { this.B.spin(w.a, -1); this.B.spin(w.b, -1); } this.apply(this.W.filter((_, k) => k !== j)); snd().pick(); }
  /* ---- 電源 ---- */
  power(v) { this.S.power(v); if (v) { if (this.B) this.B.bad = null; snd().relay(); } else snd().click(); this.o.state && this.o.state(); }
  halt(say) { if (!this.S.on) return; this.S.power(0); snd().click(); if (say) X.toast(say); this.o.state && this.o.state(); }
  tripped() { const q = this.S.trip; if (this.B) { this.B.bad = { wires: q.wires, cons: q.cons }; const c = q.cons[q.cons.length - 1], e = c != null && this.B.elems.find(z => z.kind === 'c' && z.i === c), w = this.B.cur[q.wires[0] - (this.off - this.fix.length)], p = e ? e.P[12] : w ? w.P[36] : [this.o.L.W / 2, 2]; this.B.zap(p[0], p[1]); } snd().thud(); snd().air(); setTimeout(() => snd().bad(), 120); this.o.state && this.o.state(); if (this.o.trip) this.o.trip(q); }

  /* ---- 指 ---- */
  uv(e) { return this.B && this.B.g ? this.B.uv(this.w, e.clientX, e.clientY) : null; }
  locked() { return !!(this.o.busy && this.o.busy()); }
  down(e) {
    if (e.target !== this.cv || !this.B || !this.w) return; e.stopPropagation(); e.preventDefault(); snd().wake(); try { this.cv.setPointerCapture(e.pointerId); } catch (_) {} const p = this.uv(e), q = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), k: 'none', mv: 0 }; this.P.set(e.pointerId, q); this.stopHand();
    if (this.w.goal || !p) return; const others = [...this.P.values()].filter(z => z !== q); const h = this.B.hot(p[0], p[1]);
    if (others.length) { if (h && others.every(z => z.k === 'press')) { this.press(q, h); return; } if (others.some(z => z.k === 'press')) return; this.pull(null); this.P.forEach(z => { z.k = 'two'; }); this.gap = null; return; }
    if (this.locked()) { q.k = 'view'; return; } if (e.button > 0) { q.k = 'view'; if (e.button === 2 && h && mom(h)) q.rb = h; return; } const t = this.B.near(p[0], p[1], this.mode === 'wire' ? 0.56 : 0.85); if (t) { q.k = 'term'; q.term = t; if (this.mode === 'wire') this.grab(q, t, p); return; } if (h) { if (mom(h) && (e.shiftKey || this.lk.has(h.id))) { q.k = 'lock'; this.lockT(h); return; } this.press(q, h); return; }
    const w = this.mode === 'wire' ? this.B.wireAt(p[0], p[1], 0.3) : -1; q.k = w >= 0 ? 'wire' : 'view'; q.w = w;
  }
  grab(q, t, p) { this.unsel(); if (this.src && this.src !== t) { q.second = 1; } else if (this.src === t) { q.again = 1; } if (this.S.on) this.halt('配線する前に、電源を切りました'); if (this.use(t) >= 2 && !q.second) { q.k = 'view'; q.full = t; return; } snd().pick(); q.from = q.second ? this.src : t; this.hint(q.second ? this.src : t, q.second ? t : null, e2(q)); }
  hint(a, b, at) { const ok = this.o.L ? Object.keys(this.o.L.T).filter(t => t !== a && this.use(t) < 2) : []; this.B.mark(a, b, ok); this.label(a, b, at); }
  label(a, b, at, bad) { const T = this.tag, D = this.S.dev, f = t => { const [d, q] = split(t), r = role(D[d], q); return `<b>${esc(nm(D[d], q))}</b>${r ? `<small>${esc(r)}</small>` : ''}`; }; T.innerHTML = (b ? f(b) : f(a)) + (bad ? `<em>${esc(bad)}</em>` : ''); T.classList.toggle('ng', !!bad); T.hidden = false; this.put1(at); }
  put1(at) { const T = this.tag, w = T.offsetWidth, h = T.offsetHeight, s = `translate(${clamp(at[0] - w / 2, 6, innerWidth - w - 6).toFixed(1)}px,${Math.max(54, at[1] - h - 46).toFixed(1)}px)`; if (s !== this.tagS) T.style.transform = this.tagS = s; }
  pull(q) { if (!q) { this.B && this.B.pull(null); this.tag.hidden = true; if (!this.src) this.B && this.B.mark(); } }
  drag(e) {
    const q = this.P.get(e.pointerId); if (!q) return; e.stopPropagation(); const dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY; q.mv = Math.max(q.mv, Math.hypot(q.x - q.x0, q.y - q.y0)); if (q.mv > 8) this.unsel();
    if (q.k === 'two') { const a = [...this.P.values()]; if (a.length < 2) return; const d = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y), x = (a[0].x + a[1].x) / 2, y = (a[0].y + a[1].y) / 2; if (this.gap) { this.w.zoom(this.gap[0] / d); this.w.pan(x - this.gap[1], y - this.gap[2]); } this.gap = [d, x, y]; return; }
    if (q.k === 'view' || q.k === 'wire') { if (q.mv > 9) { q.k = 'view'; q.rb = null; if (e.buttons & 6 || this.w.user.z < 0.9) this.w.pan(dx, dy); else this.w.orbit(dx, dy); } return; }
    if (q.k === 'term' && this.mode !== 'wire') { const p = this.uv(e), t = p && this.B.near(p[0], p[1], 0.8); if (t && t !== q.term) { q.term = t; this.probeAt(t); } return; }
    if (q.k === 'term' && q.mv > 10) { if (q.second) { q.second = 0; q.from = q.term; this.src = null; } q.pull = 1; this.src = null; const p = this.uv(e); if (!p) return; const a = q.from, t = this.B.near(p[0], p[1], 0.98, z => z !== a), c = t ? this.can(a, t) : ''; const to = t && !c ? t : null; if (to !== q.to) { q.to = to; if (to) snd().click(); } const T1 = to && this.B.term[to]; q.pts = this.B.pull(a, T1 ? T1.x : p[0], T1 ? T1.y : p[1], !!T1); this.B.mark(a, to, q.ok || (q.ok = Object.keys(this.o.L.T).filter(z => z !== a && this.use(z) < 2))); this.label(a, t || null, e2(q), c === 'full' ? 'もう2本つながっています' : c === 'dup' ? 'もうつながっています' : ''); }
  }
  up(e) {
    const q = this.P.get(e.pointerId); if (!q) return; e.stopPropagation(); this.P.delete(e.pointerId); const tap = q.mv < 10 && e.type === 'pointerup'; if (q.k === 'press') { this.release(q); return; } if (q.k === 'lock') return; if (q.rb) { if (tap) this.lockT(q.rb); return; } if (e.button > 0) return; if (q.k === 'two') { this.P.forEach(z => { z.k = 'none'; }); return; }
    if (q.k === 'term' && this.mode !== 'wire') { if (tap) this.probeAt(q.term); return; }
    if (q.full && tap) { const p = this.B.term[q.full]; this.label(q.full, null, this.B.screen(this.w, p.x, p.y), 'もう2本つながっています'); clearTimeout(this.tt); this.tt = setTimeout(() => { if (!this.src) this.tag.hidden = true; }, 1500); snd().bad(); return; }
    if (q.k === 'term') {
      if (q.pull) { const a = q.from, b = q.to, pts = q.pts; this.B.pull(null); this.tag.hidden = true; this.B.mark(); if (b && e.type === 'pointerup') this.connect(a, b, pts); else snd().pick(); return; }
      if (!tap) { this.drop(); return; } if (q.second) { const a = this.src; this.drop(); this.connect(a, q.term); return; } if (q.again) { this.drop(); return; } this.src = q.term; const t = this.B.term[q.term]; this.hint(q.term, null, this.B.screen(this.w, t.x, t.y)); this.tag.insertAdjacentHTML('beforeend', '<em class="go">つなぐ先をクリック</em>'); return;
    }
    if (!tap) return; if (q.k === 'wire' && q.w >= this.fix.length) { this.pickW(q.w, e.clientX, e.clientY); return; } if (q.k === 'wire') { X.toast('灰色の線は、配線ずみです。外せません'); return; } if (this.src) this.drop(); this.unsel(); const now = performance.now(); if (now - (this.lastTap || 0) < 320 && !this.locked()) { this.w.go(this.w.view); this.lastTap = 0; } else this.lastTap = now;
  }
  drop() { this.src = null; this.tag.hidden = true; if (this.B) { this.B.mark(); this.B.pull(null); } }
  pickW(i, x, y) { this.sel = i; this.B.select(i); snd().click(); const b = this.cut; b.hidden = false; const w = b.offsetWidth; b.style.transform = `translate(${clamp(x - w / 2, 8, innerWidth - w - 8).toFixed(0)}px,${Math.max(56, y - 66).toFixed(0)}px)`; }
  unsel() { if (this.sel != null) { this.sel = null; this.cut.hidden = true; if (this.B) this.B.select(-1); } }

  /* ---- 盤の上の機器 ---- */
  press(q, h) { q.k = 'press'; q.h = h; const s = this.S.s[h.id]; this.drop(); this.unsel(); if (h.pw) { this.power(this.S.on ? 0 : 1); return; } if (h.rst) { s.rst = 1; s.in = 0; snd().click(); return; } if (h.box) { const c = this.S.s[h.id]; c.p = 0.08; c.gone = 0; snd().pick(); return; } if (h.tog) { const k = this.S.c.link && this.S.c.link[h.id] ? 'hand' : 'in'; s[k] = s[k] ? 0 : 1; snd().click(); return; } s.in = 1; snd().click(); }
  /* PC：ボタンを押したままにする／離す（Shift＋クリック、右クリック） */
  lockT(h) { const s = this.S.s[h.id], on = !this.lk.has(h.id); if (!s) return; if (on) this.lk.add(h.id); else this.lk.delete(h.id); if (h.rst) s.rst = on ? 1 : 0; else s.in = on ? 1 : 0; this.drop(); this.unsel(); if (on) { snd().click(); if (!Rig.said++) X.toast(`${h.id}を押したままにしました。もう一度クリックすると離れます`); } else snd().pick(); this.lkUI(); }
  /* 押したままのボタンには「押したまま」の札をつける。札は盤を動かしてもついていく */
  lkUI() { this.ui.querySelectorAll('.lkb').forEach(e => e.remove()); this.lk.forEach(id => this.ui.append(el(`<i class="lkb" data-id="${esc(id)}">押したまま</i>`))); }
  unlock() { this.lk.forEach(id => { const s = this.S.s[id]; if (s) { s.in = 0; s.rst = 0; } }); this.lk.clear(); this.lkUI(); }
  /* PC：数字キー 1〜9 で PB1〜PB9 を押す。キーは同時に押せる */
  key1(e, v) {
    const k = e.key; if (!/^[1-9]$/.test(k)) return;
    if (!v) { const id = this.kd.get(k); if (!id) return; this.kd.delete(k); const s = this.S.s[id]; if (s && !this.lk.has(id)) s.in = 0; snd().pick(); return; }
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || this.kd.has(k) || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || !$('#modal').hidden || this.locked() || !this.B) return; const id = 'PB' + k, s = this.S.s[id]; if (!s || this.lk.has(id)) return; e.preventDefault(); this.kd.set(k, id); s.in = 1; snd().wake(); snd().click(); this.drop(); this.unsel();
  }
  release(q) { const h = q.h, s = this.S.s[h.id]; if (!h.pw && !h.tog && !h.box) { if (h.rst) s.rst = 0; else s.in = 0; } if (!h.pw) snd().pick(); }

  /* ---- テスター ---- */
  tester(mode) { this.mode = mode; this.drop(); this.unsel(); if (mode === 'wire') { this.probe.r = this.probe.b = null; } else if (!this.probe.b) { this.probe.b = 'N.1'; this.probe.at = 'r'; } if (mode === 'ohm') this.halt('つながりは、電源を切ってはかります'); if (mode === 'volt' && !this.S.on) this.power(1); this.read = null; }
  probeAt(t) { this.probe[this.probe.at] = t; snd().click(); this.read = null; this.o.probe && this.o.probe(); }
  measure() { const { r, b } = this.probe; if (!r || !b) return null; return this.mode === 'volt' ? this.S.volt(r, b) : this.S.on ? NaN : this.S.ohm(r, b); }

  /* ---- 使い方の手 ---- */
  hand(a, b, n) { if (!this.B) return; const h = $('.hand', this.ui); h.innerHTML = icon('hand'); h.style.opacity = 0; h.hidden = false; this.hd = { a, b, t: -0.5, n: n || 3 }; }
  stopHand() { if (this.hd) { this.hd = null; $('.hand', this.ui).hidden = true; if (this.B && !this.src) { this.B.pull(null); this.B.mark(); } } }

  /* ---- 毎フレーム ---- */
  tick(dt, run) {
    const S = this.S; if (run !== false && !this.held) { this.acc += dt; let n = 0; while (this.acc >= 0.01 && n++ < 12) { this.acc -= 0.01; const was = S.on; S.step(); if (was && S.trip && !S.on) { this.tripped(); break; } } if (this.acc > 0.1) this.acc = 0; }
    this.noise(S); if (!this.B) return; if (this.hd) { const h = this.hd; h.t += dt; const u = clamp(h.t / 1.25, 0, 1), k = u * u * (3 - 2 * u), a = this.B.term[h.a], b = this.B.term[h.b], x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k, e = $('.hand', this.ui), p = this.B.screen(this.w, x, y); e.style.transform = `translate(${(p[0] - 10).toFixed(1)}px,${(p[1] - 3).toFixed(1)}px)`; e.style.opacity = h.t < -0.3 ? 0 : h.t > 1.7 ? Math.max(0, 1 - (h.t - 1.7) * 4) : 1; if (h.t > 0 && h.t < 1.9) { this.B.pull(h.a, x, y, k > 0.98); this.B.mark(h.a, k > 0.9 ? h.b : null); } else { this.B.pull(null); this.B.mark(); } if (h.t > 2.3) { if (--h.n <= 0) this.stopHand(); else h.t = -0.6; } }
    if (this.lk.size && this.B) this.ui.querySelectorAll('.lkb').forEach(e => { const h = this.B.c.hot.find(q => q.id === e.dataset.id && !q.info); if (!h) return; const s = this.B.screen(this.w, h.x, h.y, .4), t = `translate(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px) translate(-50%,-190%)`; if (e.style.transform !== t) e.style.transform = t; });
    if (this.src && !this.P.size && !this.tag.hidden) { const t = this.B.term[this.src]; this.put1(this.B.screen(this.w, t.x, t.y)); }      // 選んだ端子の名札は、盤を動かしてもついていく
    for (const k of ['r', 'b']) { const e = $('.prb.' + k, this.ui), t = this.mode !== 'wire' && this.probe[k] && this.B.term[this.probe[k]]; e.hidden = !t; if (t) { const p = this.B.screen(this.w, t.x, t.y, 0.32); e.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`; e.classList.toggle('act', this.probe.at === k); } }
    if (this.B.tick(dt)) this.w.need = true;
  }
  noise(S) { let v = 0, b = 0, k = 0; for (const id in S.s) { const s = S.s[id], ty = S.dev[id].ty; if (ty === 'R' || ty === 'MC' || ty === 'T') { const on = ty === 'T' ? s.on : s.on0; if (this.on0[id] !== undefined && this.on0[id] !== on) k = ty === 'MC' ? 2 : 1; this.on0[id] = on; } if (ty === 'MD' || ty === 'CV') v = Math.max(v, Math.abs(s.w) * 0.16); if (ty === 'M3') v = Math.max(v, s.hum ? 0.06 : Math.abs(s.w) * 0.3); if (ty === 'BZ' && Math.abs(s.v) > 18) b = 1; } const t = performance.now(); if (k && t - (this.kt || 0) > 45) { this.kt = t; snd().relay(); if (k === 2) snd().thud(); } snd().run(v, 0, b); }
}
const e2 = q => [q.x, q.y];
Rig.said = 0; G.Rig = Rig; G.Rig.key = key; G.Rig.nm = nm;
})(window);
