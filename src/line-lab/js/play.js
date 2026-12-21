/* 実習の画面：操作した結果が、その場で3Dのラインに表れる。「判定」で1時間を早送りして合否を出す */
(function (G) {
'use strict';
const X = G.SHELL, { V, $, $$, el, esc, rich, icon, clamp } = X, Z = G.PUZ, { HZ, Flow, Cell, Pull, Paced, setup, tk } = G.SIM, snd = () => G.SND;
const cp = o => JSON.parse(JSON.stringify(o)), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const CAM = { yama: 'line/play', cell: 'cell', lay: 'cell', dan: 'shop/press', num: 'shop', loss: 'shop/press' };
const hm = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* ================= 3Dの場：パズルの条件で動かす ================= */
class Scene {
  constructor(m, s) { this.m = m; this.F = G.APP.floor; this.acc = 0; this.set(s, 1); }
  kind() { const m = this.m; return m.pace ? 'paced' : m.ed === 'yama' ? 'line' : m.ed === 'cell' || m.ed === 'lay' ? 'cell' : m.ed === 'dan' ? 'dan' : m.ed === 'loss' ? 'loss' : 'shop'; }
  /* 状態を反映する。first：場を組み直す。F（3D）がない端末では、計算だけを行う */
  set(s, first) {
    const { m, F } = this, k = this.kind(), c = this.c = Z.conf(m, s); this.s = s; if (F) F.mode = 'play'; const run = (S, sec) => { for (let i = 0; i < sec * HZ; i++) S.step(); return S; };
    if (k === 'line') {
      if (first) { if (F) { F.line.s.g.position.x = 0; F.line.setup(c, { rob: m.rob, stops: m.stops }); F.line.warm = 1; } this.sim = run(new Flow(c), 900); } else { this.sim.c = Object.assign({}, c, { at: c.at }); this.sim.sync(c.at); if (F) { F.line.c = this.sim.c; F.line.setBins(); } }
      if (F) F.line.setGate(c.insp == null ? null : c.insp);
    }
    if (k === 'cell') { if (F) { if (first) F.cell.live = 0; F.cell.setup(c); } this.sim = run(new Cell(c), 90); }
    if (k === 'shop') { const d = this.shopConf(c); if (F) { if (first) F.shop.setup(d); else { F.shop.c = d; F.shop.fly.length = F.shop.out.length = 0; } } this.sim = run(new Pull(d), 1200); this.sim.ev.length = 0; }
    if (k === 'dan') { const r = this.r = setup(c), sum = a => r.bar.filter(b => b[0] === a).reduce((t, b) => t + b[2] - b[1], 0); r.pre = sum(0); r.post = sum(3); if (F) F.shop.setDan(c, r); this.clock = null; }
    if (k === 'loss') { const d = { ty: ['A'], use: ['A'], every: 60, make: 52, order: ['A'], stock: { A: 3 }, cap: 6 }; if (F && first) F.shop.setup(d); this.sim = new Pull(d); }
    if (k === 'paced') { if (F) { if (first) { F.line.s.g.position.x = 0; F.line.setup(this.paceConf(), { paced: 1 }); } F.line.reset(); } this.sim = run(new Paced(c), 200); }
  }
  /* 順番のパズル：要る棚の分だけ、はじめに置いて流す */
  shopConf(c) { const m = this.m; if (m.ed !== 'seq') return c; const r = G.SIM.level(c.order, c.ty), st = {}; c.ty.forEach(k => { st[k] = Math.ceil(r.by[k].from) + 1; }); return { ty: c.ty, use: ['A', 'B', 'A', 'C'], every: 60, make: 60, order: c.order, stock: st }; }
  paceConf() { const m = this.m, n = m.st3.length, K = [['base', 'motor', 'board'], ['cable', 'cover', 'tray'], ['screw', 'panel', 'label'], ['test', 'box']], el = [], at = []; m.st3.forEach((q, j) => (n === 3 && j === 2 ? ['screw', 'panel', 'box'] : K[j]).forEach(k => { el.push({ k, s: 10 }); at.push(j); })); return { n, el, at, cap: [] }; }
  tick(dt, sp) {
    const { F } = this, k = this.kind(); let n = 0;
    if (k === 'dan') { if (this.clock != null) { this.clock += dt * (this.clock < 0 ? Math.max(1.6, this.r.pre / 3.5) : Math.max(1.3, this.r.stop / 7)); if (this.clock > this.r.stop + this.r.post + 0.6) this.clock = null; } else if (this.loop !== 0) { this.wait = (this.wait || 0) + dt; if (this.wait > 1.2) { this.wait = 0; this.clock = -Math.min(this.r.pre, 99) - 0.3; } } if (!F) return; F.shop.danAt(this.clock == null ? -99 : this.clock); F.shop.draw(null, dt, 12); X.lab.need = true; return; }
    this.acc += dt * sp * HZ; while (this.acc >= 1 && n++ < 6000) { this.acc--; this.sim.step(); } if (!F) { if (this.sim.ev) this.sim.ev.length = 0; return; }
    if (k === 'line') F.line.draw(this.sim, dt, sp, this.acc); else if (k === 'cell') F.cell.draw(this.sim, dt, sp, this.acc); else if (k === 'paced') this.pace(dt, sp); else F.shop.draw(this.sim, dt, sp); X.lab.need = true;
  }
  /* 止まらないコンベア：製品は等間隔で動き続け、人が一緒に歩く */
  pace(dt, sp) {
    const L = this.F.line, S = this.sim, n = S.w.length, p = L.p, TOP = G.PLANT.DIM.belt.top, Gd = L.goods, u = S.bt / S.T, K = L.kinds, kb = 1 - Math.exp(-dt * 10); L.t += dt; Gd.begin();
    const done = k => { const L0 = []; S.w.forEach((w, j) => { const ks = K.filter((_, i) => L.c.at[i] === j); if (w.k > k) L0.push(...ks); else if (w.k === k) { const f = 1 - w.left / S.need(j, k); ks.forEach((q, i) => { if (f > (i + 0.6) / ks.length) L0.push(q); }); } }); return L0; };
    for (let k = Math.floor(u) - n - 1; k <= Math.floor(u) + 1; k++) { const x = L.x(0) - p / 2 + (u - k) * p; if (x < L.X0 + 0.12 || x > L.X1 - 0.1) continue; Gd.put(done(k), x, TOP, 0, 0, S.ty(k)); }
    S.w.forEach((w, j) => { const m = L.man[j], x = L.x(0) - p / 2 + (u - w.k) * p, st = S.by === j ? 'down' : w.m === 'wait' ? 'wait' : 'work', tx = w.m === 'wait' ? L.x(j) - p / 2 + 0.1 : x, la = L.lamp[j]; la.userData.f.color.set(0).add(new G.THREE.Color({ work: '#1fd06e', wait: '#ffc21f', down: '#ff4034' }[st]).convertSRGBToLinear()); m.g.visible = true; m.a = 1; const d = tx - m.px; m.px += d * (1 - Math.exp(-dt * Math.min(40, 7 + sp * 0.4))); m.g.position.set(m.px, 0, -0.56); m.g.rotation.y = 0; if (Math.abs(d) > 0.16) m.walk(L.t * 9, 0.35); else m.walk(0, 0); const t = L.t * 12 + j; if (st === 'wait') { m.reach(0, 0.19, 0.84, 0.15, kb); m.reach(1, -0.19, 0.84, 0.15, kb); m.lean(0, kb); m.look(-0.6, 0.1, kb); } else { m.reach(0, 0.11 + Math.sin(t) * 0.04, TOP + 0.15 + Math.cos(t * 0.8) * 0.03, 0.55, kb * 2); m.reach(1, -0.11, TOP + 0.14 + Math.sin(t * 0.7) * 0.03, 0.53, kb * 2); m.lean(0.16, kb); m.look(0, 0.5, kb); } m.pose(); });
    if (S.by < 0) { L.rolled += dt * Math.min(1.6, sp / 36 * p); L.roll(L.rolled); } for (const q in L.bins) { const b = L.bins[q]; if (b.g.visible) { b.x = b.tx; b.g.position.set(b.x, TOP + 0.004, 0.295); } } L.slots({ c: {}, st: S.w.map(() => ({ q: [] })) }); Gd.end();
  }
  board(o) { if (this.F && (this.kind() === 'line' || this.kind() === 'paced') && this.F.line.board(o)) X.lab.need = true; }
}

/* ================= 画面 ================= */
const GI = { out: 'bars', good: 'bars', men: 'man', wip: 'cube', lead: 'clock', esc: 'warn', short: 'warn', kan: 'list', stock: 'cube', stop: 'clock', run: 'clock', bud: 'list', line: 'clock', shelf: 'cube' };
V.play = p => {
  const m = p.m, own = m.mine, view = $('#view'), R = own ? { seen: 1, s: { at: own.at } } : X.S.mis(m.id), yama = m.ed === 'yama' || m.pace; let s = Z.init(m), J0 = null, race = null, seen = !!R.seen, hist = [];
  if (R.s) try { const t = Object.assign(Z.init(m), cp(R.s)), k = Object.keys(Z.init(m)); if (k.every(q => typeof t[q] === typeof s[q] || s[q] == null) && (!t.at || t.at.length === s.at.length) && (!t.order || [...t.order].sort().join() === [...s.order].sort().join())) { Z.judge(m, t); s = t; } } catch (e) {}
  const n = m.ed === 'dan' ? m.cols.length : m.n || 4, T = G.TERMS.find(t => t.m.includes(m));
  view.innerHTML = `<div class="lhead"><h2>${own ? '' : esc(m.id) + '　'}${esc(m.title)}</h2>${own ? '' : `<button type="button" class="ic" data-a="task" aria-label="課題を見る">${icon('list')}</button>`}<button type="button" class="ic" data-a="undo" aria-label="元に戻す">${icon('undo')}</button></div><div class="goals2"></div><div class="box"><div class="ed"></div></div><div class="lfoot"><button type="button" class="btn sec n" data-a="hint">${own ? '自動で積む' : 'ヒント'}</button><button type="button" class="btn" data-a="go">${icon('play')}${m.ed === 'loss' ? '判定' : m.ed === 'dan' ? '替えてみる' : m.T === 3600 ? '1時間ためす' : `${m.T / 3600}時間ためす`}</button><button type="button" class="btn sec" data-a="skip">とばす</button></div>`;
  const sc = new Scene(m, s), act = q => $(`[data-a="${q}"]`, view), G2 = $('.goals2', view);
  const keep = () => { if (own) own.at = s.at.slice(); else R.s = cp(s); X.S.save(); }, L0 = () => G.SIM.load(Z.conf(m, s)), eff = () => { const l = L0(), n = l.filter(x => x).length; return Math.round(l.reduce((a, b) => a + b, 0) / (n * Math.max(...l)) * 100); };
  /* 条件の札。試したあとは、結果と合否も出す */
  let now = null; const goals = J => { const q = J || Z.judge(m, s), g = q.tests, est = !J && m.ed === 'yama' && !m.lock && !m.stops && !m.takt ? q.r.out : null; now = q.r.out;      // 「いま」の数は、ためしたときの結果と同じ計算で出す
    G2.innerHTML = g.map(t => `<span class="gc ${J ? (t.ok ? 'ok' : 'ng') : ''}">${J ? icon(t.ok ? 'check' : 'warn') : icon(GI[t.k])}<b>${own ? m.need + '個/時' : esc(t.n)}</b>${J ? `<em>${esc(t.v)}${t.u}</em>` : t.k === 'out' && est != null ? `<em class="${est >= m.need ? 'y' : ''}">いま ${est}個</em>` : ''}</span>`).join('') + (own ? `<span class="gc">${icon('man')}<b>${L0().filter(x => x).length}人</b></span><span class="gc"><b>編成${eff()}%</b></span>` : ''); };
  const E = G.EDIT.make($('.ed', view), m, s, { push: () => { hist.push(cp(s)); if (hist.length > 60) hist.shift(); act('undo').disabled = false; }, change: () => { J0 = null; sc.set(s); goals(); keep(); ready(); bd(); } });
  const bd = (o) => sc.board(o || { a: ['目標', String(m.need), '個/時'], b: ['いま', m.ed === 'yama' && !m.stops ? String(Math.min(999, now)) : '—', m.ed === 'yama' && !m.stops ? '個/時' : ''], c: m.takt ? ['赤い線', String(s.line), '秒'] : [T && T.n < 2 ? '赤い線' : 'タクト', String(+Z.takt(m).toFixed(1)), '秒'], ok: m.ed === 'yama' && Math.max(...G.SIM.load(Z.conf(m, s))) <= Z.takt(m) + 1e-6 });
  const ready = () => { const b = act('go'), y = m.ed === 'yama' && !m.lock && !m.takt ? Math.max(...G.SIM.load(Z.conf(m, s))) <= Z.takt(m) + 1e-6 && Z.judge(m, s).tests.filter(t => t.k === 'men').every(t => t.ok) : false; b.classList.toggle('pulse', y && !race); };
  const load = t => { for (const k in s) delete s[k]; Object.assign(s, cp(t)); E.sel = -1; if (E.card !== undefined) E.card = null; E.draw(); sc.set(s, m.ed === 'lay' ? 0 : 0); goals(); keep(); ready(); bd(); };
  act('undo').disabled = true; act('undo').onclick = () => { if (race) return; const h = hist.pop(); if (!h) return; snd().click(); load(h); act('undo').disabled = !hist.length; };
  act('skip').onclick = () => { snd().click(); if (race) race.skip = 1; }; if (!own) act('task').onclick = () => { snd().click(); brief(); }; act('hint').onclick = () => { if (race) return; snd().click(); if (own) { hist.push(cp(s)); act('undo').disabled = false; load({ at: own.auto() }); snd().full(); } else hints(); }; act('go').onclick = () => { if (race) return; snd().wake(); snd().relay(); X.running = true; start(); };
  goals(); bd(); ready();

  /* ---- 課題の説明 ---- */
  function brief() { const b = $('.box', view); if ($('.brief', b)) return; const rec = m.ngE ? `<div class="pa">${Object.keys(m.ngE).map(i => [m.ngN[i], Math.round(100 / m.ngE[i])]).sort((a, b) => b[1] - a[1]).map(([n, v]) => `<div><span>${n}</span><i style="width:${v * 5}%"></i><b>${v}</b></div>`).join('')}<small>100個あたりの不良の数</small></div>` : m.stopN ? `<div class="pa s">${Object.keys(m.stopN).map(j => `<p><b>${+j + 1}番</b>${m.stopN[j]}</p>`).join('')}</div>` : ''; const e = el(`<div class="brief"><div class="bs"><p>${rich(m.task)}</p>${rec}<ul>${Z.judge(m, s).tests.map(t => `<li>${icon(GI[t.k])}${esc(t.n)}</li>`).join('')}</ul></div><div class="row"><button type="button" class="btn sec" data-r>はじめの状態に戻す</button><button type="button" class="btn" data-s>${seen ? '続ける' : 'はじめる'}</button></div></div>`); b.append(e); view.classList.add('brf'); $('[data-r]', e).hidden = !seen || same(s, Z.init(m)); $('[data-r]', e).onclick = () => { snd().drop(); hist.push(cp(s)); act('undo').disabled = false; load(Z.init(m)); e.remove(); view.classList.remove('brf'); }; $('[data-s]', e).onclick = () => { snd().wake(); snd().click(); e.remove(); view.classList.remove('brf'); if (!seen) { seen = true; R.seen = 1; X.S.save(); } if (m.id === '1-1' && !R.ok && !hist.length) setTimeout(() => { if (X.cur && X.cur.p === p && !hist.length) { E.draw(1); E.coach(5, 1); } }, 90); }; }
  /* ---- ヒントと答え ---- */
  function hints() { const k = Math.min(m.hint.length, (R.h || 0) + 1); R.h = k; X.S.save(); X.modal(`<h2>ヒント</h2><ol class="hn">${m.hint.slice(0, k).map(t => `<li>${rich(t)}</li>`).join('')}</ol><div class="row">${k < m.hint.length ? '<button type="button" class="btn sec" id="mh">次のヒント</button>' : '<button type="button" class="btn sec" id="an">答えを見る</button>'}<button type="button" class="btn" data-close>やってみる</button></div>`, b => { const a = $('#mh', b), c = $('#an', b); if (a) a.onclick = () => { snd().click(); hints(); }; if (c) c.onclick = () => { snd().click(); X.modal(); hist.push(cp(s)); act('undo').disabled = false; R.an = 1; load(Z.init(m, m.ans)); X.toast('答えの形にしました。「ためす」で確かめてください'); }; }); }

  /* ---- 判定：早送りで試す ---- */
  function start() {
    const J = Z.judge(m, s), b = $('.box', view); if (m.ed === 'loss') { E.off = 1; race = { t: 0, J, still: 1 }; view.classList.add('run'); return; } E.off = 1; if (E.pick) E.pick(-1); view.classList.add('run'); act('go').classList.remove('pulse');
    const g = m.goal, sh = g.short != null, ml = el(`<div class="race"><div class="rt"><b class="rc">0</b><span>${m.ed === 'dan' ? '分' : g.shelf != null ? '箱' : sh ? '回の欠品' : g.good != null ? '個の良品' : '個'}</span><em class="rk">0:00</em></div>${m.ed === 'dan' ? '' : `<div class="ln2"><i>時間</i><u><s class="tm"></s></u></div>${sh || g.shelf != null ? '' : '<div class="ln2 a"><i>出来高</i><u><s class="ac"></s></u></div>'}`}<p class="rn"></p></div>`); b.append(ml);
    race = { t: 0, sp: 12, J, el: ml, n: 0, tk: 0 }; const c = Z.conf(m, s), F = sc.F, k = sc.kind();
    if (k === 'line') { sc.sim = new Flow(Object.assign({}, c, { at: c.at.slice() })); if (F) { F.line.warm = 0; F.line.reset(); F.line.c = sc.sim.c; F.line.setBins(); F.line.warm = 1; } } if (k === 'cell') sc.sim = new Cell(c); if (k === 'shop') { sc.sim = new Pull(sc.shopConf(c)); if (F) F.shop.fly.length = F.shop.out.length = 0; } if (k === 'paced') sc.sim = new Paced(c); if (k === 'dan') { sc.clock = -sc.r.pre - 0.2; sc.loop = 0; } sc.acc = 0; race.T = m.ed === 'seq' && !m.pace ? 1440 : m.T;
  }
  function step(dt) {
    const r = race, k = sc.kind(); r.t += dt; if (r.still) { if (r.t > 0.5) end(); return; } const e = r.el;
    if (k === 'dan') { const c = sc.clock == null ? sc.r.stop : sc.clock, v = clamp(c, 0, sc.r.stop); sc.tick(dt, 1); $('.rc', e).textContent = v.toFixed(1); $('.rk', e).textContent = c < 0 ? '動かしながら準備中' : c < sc.r.stop ? '機械は停止中' : '再開しました'; $('.rn', e).textContent = c < 0 ? '機械は、まだ動いています' : c < sc.r.stop ? `止めてよいのは${m.goal.stop}分まで` : '片づけは、動かしながら'; if (r.skip || c >= sc.r.stop + Math.min(1.4, sc.r.post)) end(); return; }
    const S = sc.sim, T = r.T, now = S.t / HZ, rest = T - now, big = T / 3600; let top = 620 * Math.max(1, big), sp = Math.min(top, r.sp * Math.pow(6.5, r.t)); if (rest < 240 * big) sp = Math.min(sp, Math.max(60 * big, rest * 2.6)); if (r.skip) { while (S.t < T * HZ) S.step(); sp = 1; } else { const lim = Math.max(0, T * HZ - S.t); sc.acc = Math.min(sc.acc, lim); if (dt * sp * HZ + sc.acc > lim) sp = lim > 0 ? (lim - sc.acc + 0.001) / (dt * HZ) : 0.0001; sc.tick(dt, sp); }
    const g = m.goal, v = k === 'shop' ? (g.shelf != null ? r.J.r.shelf : S.short) : g.good != null ? S.out - S.esc : S.out, t = Math.min(T, S.t / HZ), tgt = g.good || g.out; if (v !== r.n) { r.tk += dt; if (k !== 'shop') { if (performance.now() - (r.ls || 0) > 70) { snd().count(v / tgt); r.ls = performance.now(); } } else if (v > r.n) snd().bad(); r.n = v; $('.rc', e).textContent = v; if (tgt && v >= tgt && !r.hit) { r.hit = 1; e.classList.add('hit'); snd().full(); } }
    if (g.shelf != null) $('.rc', e).textContent = v; $('.rk', e).textContent = T > 3600 ? `${Math.floor(t / 3600)}時間${String(Math.floor(t % 3600 / 60)).padStart(2, '0')}分` : `${Math.floor(t / 60)}分${String(Math.floor(t % 60)).padStart(2, '0')}秒`; $('.tm', e).style.width = t / T * 100 + '%'; const a = $('.ac', e); if (a) a.style.width = Math.min(100, v / tgt * 100) + '%'; $('.rn', e).textContent = tgt ? `目標 ${tgt}個　この時刻の予定は ${Math.floor(tgt * t / T)}個` : g.shelf != null ? `棚は${g.shelf}箱分まで` : '欠品が出たら不合格';
    if (k === 'line' || k === 'paced') bd({ a: ['目標', String(tgt), '個'], b: ['できた数', String(v), '個'], c: ['時間', hm(t).replace(':', '分'), ''], ok: v >= tgt * t / T, bar: v / tgt }); if (k === 'shop' && sh(S) && !r.skip) { r.skip = 1; } if (S.t >= T * HZ - 0.5 || r.skip) end();
  }
  const sh = S => m.goal.short != null && S.short > m.goal.short && S.t > 300 * HZ;
  function end() { const r = race; race = null; E.off = 0; view.classList.remove('run'); if (r.el) r.el.remove(); sc.loop = 1; J0 = r.J; goals(J0); result(r.J); }
  function result(J) {
    if (own) return ownResult(J); const w = Z.why(m, s, J), tb = `<div class="tl">${J.tests.map(t => `<div class="${t.ok ? '' : 'ng'}"><i></i><span>${esc(t.n)}</span><b class="vv">${esc(t.v)}${t.u}</b></div>`).join('')}</div>`; if (J.ok) {
      snd().win(); const first = !R.ok; R.ok = 1; X.S.save(); const pass = X.passTerm(T); if (first && G.APP.onPass) G.APP.onPass(); const i = T.m.indexOf(m), nx = T.m[i + 1], quiz = !X.qOk(T), ef = m.ed === 'yama' && !m.lock && T.n > 3 && !/効率/.test(m.why) ? Math.round(J.r.load.reduce((a, b) => a + b, 0) / (J.r.load.filter(x => x).length * Math.max(...J.r.load)) * 100) : null;
      X.modal(`<div class="stamp big pop">合格<em>${esc(m.id)}</em></div>${tb}<p class="why">${rich(m.why)}${ef ? `<br><small>編成効率 ${ef}%</small>` : ''}</p>${pass ? `<p class="ps">Term ${T.n} を修了しました。</p>` : ''}<div class="row"><button type="button" class="btn sec" data-close>ラインを見る</button><button type="button" class="btn" id="nx">${nx ? '次の実習へ' : quiz ? 'テストへ' : G.TERMS[T.n] ? '次のタームへ' : '一覧へ'}</button></div>`, b => { $('#nx', b).onclick = () => { snd().click(); X.modal(); if (nx) X.go('play', { m: nx }, { rep: 1 }); else if (quiz) X.go('term', { n: T.n, tab: 2 }, { rep: 1 }); else if (G.TERMS[T.n]) X.go('term', { n: T.n + 1 }, { rep: 1 }); else X.go('learn', {}, { rep: 1 }); }; });
    } else { snd().bad(); X.modal(`<h2>${w.j != null ? 'ここで詰まりました' : 'もう少しです'}</h2>${tb}<p class="why">${rich(w.t)}</p><div class="row"><button type="button" class="btn sec" id="hh">ヒント</button><button type="button" class="btn" data-close>直してみる</button></div>`, b => { $('#hh', b).onclick = () => { snd().click(); hints(); }; }); }
    sc.set(s, m.ed === 'yama' ? 0 : 0);
  }
  function ownResult(J) { const l = L0(), k = own.min(), n = l.filter(x => x).length, d = J.tests[0], t = d.ok ? `必要な${m.need}個に足りています。${n > k ? `作業の合計から計算すると、いちばん少なくて${k}人です。` : 'この人数が、計算上の最少です。'}` : k > m.n ? `${m.n}人では足りません。作業の合計 ${own.sum()}秒 ÷ ${+Z.takt(m).toFixed(1)}秒 なので、最低${k}人いります。` : Z.why(m, s, J).t; if (d.ok) snd().win(); else snd().bad(); X.modal(`<h2>1時間に ${J.r.out}個</h2><div class="kpi"><div class="${d.ok ? 'g' : 'r'}">必要な数<b>${m.need}個</b></div><div>編成効率<b>${eff()}%</b></div><div>通り抜け<b>${J.r.lead < 60 ? Math.round(J.r.lead) + '秒' : `${Math.floor(J.r.lead / 60)}分${Math.round(J.r.lead % 60)}秒`}</b></div></div><p class="why">${rich(t)}</p><div class="row"><button type="button" class="btn" data-close>ラインへ戻る</button></div>`); sc.set(s, 0); }
  if (!seen) setTimeout(() => { if (X.cur && X.cur.p === p) brief(); }, 60);
  const H = innerHeight, cam = m.ed === 'seq' ? (m.pace ? 'line/play' : 'shop') : CAM[m.ed], h0 = m.ed === 'yama' ? 0.57 : m.ed === 'dan' ? 0.62 : m.ed === 'seq' ? (m.pace ? (m.st3.length > 3 ? 0.56 : 0.5) : 0.6) : m.ed === 'cell' || m.ed === 'lay' ? 0.6 : m.ed === 'loss' ? 0.62 : m.ty.length > 2 ? 0.64 : 0.56;
  const h = Math.max(h0, Math.min(0.68, 436 / H));      // 背の低い画面では、組みかえる場所を広めにとる
  return { cam, h, min: h, align: m.ed === 'yama' ? W => { const cw = (W - 34 - 8) / m.n; return { n: m.n, cw, cx: 34 + cw * m.n / 2 }; } : null, laid: () => { if (m.ed === 'yama' && sc.F && !X.wide && X.lab.align && sc.pit !== innerWidth) { sc.pit = innerWidth; const L = sc.F.line, cw = X.lab.align.cw, pt = clamp(cw / 94, 0.96, 1.86); if (Math.abs(pt - L.p) > 0.015) { const t = sc.sim; L.setup(L.c, { rob: m.rob, stops: m.stops, pitch: pt }); L.setGate(t.c.insp == null ? null : t.c.insp); L.warm = 1; L.bk = ''; bd(); X.lab.refit(X.lab.inset, 0); } } },
    tick: ms => { const dt = ms / 1000; if (race) return step(dt); if (!X.running) return; sc.tick(dt, m.ed === 'cell' || m.ed === 'lay' ? 3.4 : sc.kind() === 'shop' ? 22 : sc.kind() === 'paced' ? 7 : 8); if (E.live && sc.kind() === 'line' && !view.classList.contains('brf')) E.live(sc.sim); }, off: () => { if (E.dispose) E.dispose(); } };
};
G.Scene = Scene;
})(window);
