/* COMPJの共通の枠：画面の行き来、下から出るパネル、ホームの銘板、学習モード（読む→実習→テスト）、起動。
   PLC実験室の app.js と同じ操作感にする。アプリは SHELL.start({...}) に自分の中身を渡す */
(function (G) {
'use strict';
const $ = (q, e) => (e || document).querySelector(q), $$ = (q, e) => [...(e || document).querySelectorAll(q)];
const el = h => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild; };
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rich = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ICON = {
  book: '<path d="M4 5c3-1.4 6-1.4 8 .4C14 3.6 17 3.6 20 5v13.5c-3-1.2-6-1.2-8 .6-2-1.8-5-1.8-8-.6zM12 5.4v13.7"/>', play: '<path d="M7 4.5v15L19 12z"/>', cube: '<path d="M12 2.8l8.2 4.6v9.2L12 21.2l-8.2-4.6V7.4zM3.8 7.4L12 12l8.2-4.6M12 12v9.2"/>', lamp: '<path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.6 10.8c.5.5.8 1.2.8 2.2h5.6c0-1 .3-1.7.8-2.2A6 6 0 0012 3z"/>', warn: '<path d="M12 4L2.8 20h18.4zM12 10v4.5M12 17.2v.3"/>', list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>', undo: '<path d="M8 5L3.5 9.5 8 14M4 9.5h10a6 6 0 010 12h-3"/>', more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.4"/>', loop: '<path d="M4 12a8 8 0 0113.7-5.6L20 8.5M20 4v4.5h-4.5M20 12a8 8 0 01-13.7 5.6L4 15.5M4 20v-4.5h4.5"/>', save: '<path d="M5 3.5h11l3.5 3.5v13.5h-15V3.5zM8 3.5V9h7V3.5M8 20.5V14h8v6.5"/>', swap: '<path d="M4 8h14l-4-4M20 16H6l4 4"/>', snd: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 010 6M18 6.5a8 8 0 010 11"/>', mute: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>', check: '<path d="M4 12.5l5.5 5.5L20 6.5"/>', pause: '<path d="M8.6 6v12M15.4 6v12" stroke-width="3.4"/>', back: '<path d="M14.5 5L8 12l6.5 7"/>', next: '<path d="M9.5 5L16 12l-6.5 7"/>', down: '<path d="M5 9l7 6.5L19 9"/>', up: '<path d="M12 19V5.5M6 11l6-6 6 6"/>', clock: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7v5.2l3.6 2.2"/>', man: '<circle cx="12" cy="7" r="3.4"/><path d="M5 20.5c0-4.4 2.8-7.5 7-7.5s7 3.1 7 7.5"/>', bars: '<path d="M4 20V9.5h4V20M10 20V4.5h4V20M16 20v-7h4v7M2.5 20h19"/>', trash: '<path d="M4.5 6.5h15M9.5 6V4h5v2M6.5 6.5l1 14h9l1-14M10 10.5v6M14 10.5v6"/>', plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', hand: '<path d="M8 12V5.5a1.6 1.6 0 013.2 0V11m0-1V4.4a1.6 1.6 0 013.2 0V11m0-.5V6a1.6 1.6 0 013.2 0v8.5c0 4-2.4 6.5-6 6.5-3 0-4.4-1.4-6-4.2L3.8 13c-.8-1.5 1.2-2.8 2.4-1.5z"/>', out: '<path d="M12 15.5V4M7.5 8L12 3.8 16.5 8M5 13v7h14v-7"/>'
};
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[n] || ''}</svg>`;
const V = {}, X = { V, $, $$, el, esc, rich, icon, ICON, clamp };
let A = null, S = null, lab = null, cur = null, stack = [], ratio = 0.5, wide = false, covered = false, dragging = false, fresh = false, toastT = 0, pinE = [], pinK = '', on = true; const SND = () => G.SND;
Object.defineProperties(X, { cur: { get: () => cur }, lab: { get: () => lab }, wide: { get: () => wide }, S: { get: () => S }, running: { get: () => on, set: v => { on = v; runBtn(); } } });
X.calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

X.toast = (t, e) => { const b = $('#toast'); b.innerHTML = rich(t); b.className = 'on' + (e ? ' e' : ''); clearTimeout(toastT); toastT = setTimeout(() => { b.className = ''; }, 3600); };
X.modal = (html, f, o) => { const m = $('#modal'); if (!html) { m.hidden = true; m.textContent = ''; m.onclose = null; return null; } m.innerHTML = `<div class="mbox" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false; m.onclose = (o && o.close) || null; $$('[data-close]', m).forEach(b => { b.onclick = () => { SND().click(); shut(); }; }); if (f) f(m.firstElementChild); const b = $('.btn:not(.sec):not(.stop)', m) || $('button', m); b && b.focus({ preventScroll: true }); return m.firstElementChild; };
const shut = () => { const f = $('#modal').onclose; X.modal(); if (f) f(); };
function runBtn() { const b = $('#run'); if (!b) return; b.setAttribute('aria-pressed', on); b.lastElementChild.textContent = on ? 'RUN' : 'STOP'; }

/* ================= 画面の行き来 ================= */
X.go = (name, p, o) => { o = o || {}; if (cur && !o.rep) stack.push({ name: cur.name, p: cur.p, y: cur.sc ? cur.sc.scrollTop : 0 }); show(name, p || {}, 0); };
X.back = () => { const b = stack.pop(); b ? show(b.name, b.p, b.y) : show('home', {}); };
X.home = () => { if (fresh) return location.reload(); stack = []; show('home', {}); };
function show(name, p, y) {
  const view = $('#view'); if (cur && cur.off) cur.off(); X.modal(); view.textContent = ''; view.className = ''; cur = null; const c = V[name](p) || {}; cur = Object.assign(c, { name, p });
  const H = name === 'home'; $('#sheet').hidden = H && !!lab; $('#dock').classList.toggle('off', !H || !lab); $('#pins').classList.toggle('off', !H || !lab); $('#back').hidden = H; $('#brand').hidden = !H; $('#hint').classList.toggle('off', !H || !lab || !!S.d.hinted); document.body.dataset.page = name;
  $('#back span').textContent = stack.length ? '戻る' : A.place; if (!H) ratio = cur.h || 0.5; X.layout(); if (lab) lab.go(cur.cam || 'home'); if (cur.sc && y) cur.sc.scrollTop = y; if (cur.shown) cur.shown(); if (H) drawDock(); if (H && fresh) location.reload();
}
X.layout = () => {
  const W = innerWidth, H = innerHeight, top = $('#top').offsetHeight || 48; wide = W >= 820 || (W > H * 1.1 && H < 560); document.body.classList.toggle('wide', wide);
  let i = { t: wide ? 26 : top, r: 0, b: wide ? 12 : 84, l: 0 }; const R = document.documentElement.style; R.setProperty('--sh-r', '0px');
  if (cur && (cur.name !== 'home' || !lab)) { if (wide) { const w = !lab ? Math.min(W - 24, 860) : Math.round(clamp(W * (ratio > 0.9 ? 0.54 : 0.44), 350, ratio > 0.9 ? 720 : 600)); R.setProperty('--sh-w', w + 'px'); R.setProperty('--sh-r', w + 'px'); i = { t: 12, r: w, b: 8, l: 0 }; } else { const h = Math.round(ratio > 0.9 || !lab ? H - top - 6 : H * ratio); R.setProperty('--sh-h', h + 'px'); i = { t: top, r: 0, b: h, l: 0 }; } }
  covered = !wide && cur && cur.name !== 'home' && ratio > 0.9;
  if (lab) { lab.align = cur && cur.align && !wide ? cur.align(W) : null; const ch = lab.W !== W || lab.H !== H; if (ch) lab.resize(W, H, i); if (JSON.stringify(lab.inset) !== JSON.stringify(i)) lab.refit(i, !ch); const h = cur && cur.name === 'home'; lab.cut(h ? 0 : i.r, h || covered ? 0 : i.b, !ch && !dragging); } if (cur && cur.laid) cur.laid();
};
X.ratio = r => { ratio = r; X.layout(); };
function grab() {
  const g = $('#grab'), sheet = $('#sheet'); let y0 = 0, r0 = 0, mv = 0; g.addEventListener('pointerdown', e => { y0 = e.clientY; r0 = ratio; mv = 0; dragging = true; g.setPointerCapture(e.pointerId); sheet.style.transition = 'none'; });
  g.addEventListener('pointermove', e => { if (!y0) return; const d = y0 - e.clientY; if (Math.abs(d) > 4) mv = 1; ratio = clamp(r0 + d / innerHeight, cur.min || 0.24, 0.89); X.layout(); }); const up = () => { if (!y0) return; y0 = 0; dragging = false; sheet.style.transition = ''; if (!mv) { ratio = cur.min ? cur.h : ratio > 0.6 ? 0.42 : 0.72; X.layout(); } }; g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up);
}

/* ================= 共通の部品 ================= */
X.menu = (items, two) => { const b = el(`<div class="menu ${two ? 'two' : ''}">${items.map(([i, t, s], k) => `<button type="button" data-i="${k}">${icon(i)}<span><b>${esc(t)}</b>${s ? `<small>${rich(s)}</small>` : ''}</span></button>`).join('')}</div>`); $$('button', b).forEach(q => { q.onclick = () => { SND().wake(); SND().click(); items[+q.dataset.i][3](); }; }); return b; };
X.page = (h, cam) => { const b = el('<div class="scroll pad"></div>'); $('#view').append(b); return { sc: b, h, cam }; };
X.head = t => `<div class="hd"><h2 class="plate">${esc(t)}</h2></div>`;
/* 見えている部品だけ動かす */
X.Stage = class { constructor(root) { this.l = []; this.vis = new Set(); this.io = new IntersectionObserver(es => es.forEach(e => (e.isIntersecting ? this.vis.add(e.target) : this.vis.delete(e.target))), { root, rootMargin: '40px' }); } add(e, o) { if (!o || !o.tick) return; this.l.push([e, o]); this.io.observe(e); } tick(ms) { this.l.forEach(([e, o]) => { if (this.vis.has(e)) o.tick(ms); }); } dispose() { this.io.disconnect(); this.l.forEach(([, o]) => o.dispose && o.dispose()); } };
/* 教材のブロック → 画面。fig は A.fig[名前](箱, 設定) が作る */
X.lesson = (root, blocks, stage) => {
  for (const b of blocks) {
    const [k, a, c] = b; let e;
    if (k === 'h') e = el(`<h3>${rich(a)}</h3>`); else if (k === 'p') e = el(`<p>${rich(a)}</p>`); else if (k === 'list') e = el(`<ul>${a.map(t => `<li>${rich(t)}</li>`).join('')}</ul>`); else if (k === 'steps') e = el(`<ol>${a.map(t => `<li>${rich(t)}</li>`).join('')}</ol>`);
    else if (k === 'tip' || k === 'warn') e = el(`<div class="note ${k === 'warn' ? 'w' : ''}"><b class="t">${rich(a)}</b>${rich(c)}</div>`);
    else if (k === 'tbl') e = el(`<table><thead><tr>${a.map(t => `<th>${esc(t)}</th>`).join('')}</tr></thead><tbody>${c.map(r => `<tr>${r.map(t => `<td${String(t).length < 8 ? ' class="w"' : ''}>${rich(t)}</td>`).join('')}</tr>`).join('')}</tbody></table>`);
    else if (k === 'fig') { e = el('<div class="fig"></div>'); root.append(e); stage.add(e, A.fig[a](e, c)); continue; }
    else if (k === 'lab') { e = el(`<button type="button" class="labgo">${icon('cube')}<span>${rich(c)}</span></button>`); e.onclick = () => { SND().click(); A.lab(a); }; }
    root.append(e);
  }
};

/* ================= ホーム ================= */
const nextTerm = () => A.terms.find(t => !(S.d.terms[t.n] && S.d.terms[t.n].pass)) || A.terms[0];
function drawDock() { const t = nextTerm(), any = Object.keys(S.d.terms).length || Object.keys(S.d.ms).length, d = $('#dock'); d.innerHTML = `<button type="button" class="lead">${icon('book')}<span><b>${any ? '学習のつづき' : '学習をはじめる'}</b><small>Term ${t.n}　${esc(t.title)}</small></span></button><button type="button" class="sub">${A.dock[0]}${esc(A.dock[1])}</button>`; d.children[0].onclick = () => { SND().wake(); SND().click(); any ? X.go('term', { n: t.n }) : X.go('learn'); }; d.children[1].onclick = () => { SND().wake(); SND().click(); A.dock[2](); }; }
X.enter = id => { SND().wake(); SND().click(); if (!S.d.hinted) { S.d.hinted = 1; S.save(); } if (id === 'light') return light(); if (id === 'board') return X.go('learn'); if (id === 'shelf') return X.go('ref'); A.enter ? A.enter(id) : X.go('st', { id }); };
function light() { const n = document.documentElement.dataset.light === 'night' ? 'day' : 'night'; S.d.set.light = n; S.save(); theme(); SND().relay(); }
function theme() { const r = document.documentElement, n = S.d.set.light || (matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day'); r.dataset.light = n; if (lab) lab.setTheme(n); }
V.home = () => { if (!lab) { const v = X.page(1); v.sc.append(el('<p class="lead0">この端末では3D表示を使えません。学習モードと、ほかの機能は、そのまま使えます。</p>'), X.menu(['board', ...Object.keys(A.pins).filter(k => k !== 'board')].map(k => [k === 'board' ? 'book' : 'cube', A.pins[k], '', () => X.enter(k)]))); return v; } if (A.onHome) A.onHome(); return { cam: 'home' }; };

/* ================= 学習 ================= */
const mOk = m => !!(S.d.ms[m.id] && S.d.ms[m.id].ok), qOk = t => { const r = S.d.terms[t.n] || {}; return !!r.pass || r.quiz === t.q.length; };
const stampDate = () => { const d = new Date(); return `'${String(d.getFullYear()).slice(2)}.${d.getMonth() + 1}.${d.getDate()}`; };
X.passTerm = t => { const r = S.term(t.n); if (!r.pass && qOk(t) && t.m.every(m => m.ch || mOk(m))) { r.pass = stampDate(); S.save(); X.boardDraw(); return true; } return false; }; X.mOk = mOk; X.qOk = qOk;
V.learn = () => {
  const T = A.terms, v = X.page(1, 'board'), n = T.filter(t => (S.d.terms[t.n] || {}).pass).length; v.sc.innerHTML = X.head('学習モード') + `<p class="lead0">${esc(A.learn)}全${T.length}タームのうち、合格は${n}つです。どこからでも始められます。</p>`;
  for (const [g, d] of A.stages) { v.sc.append(el(`<div class="stage"><h3 style="margin:0">${g}編</h3><small>${esc(d)}</small></div>`)); const o = el('<ol class="terms"></ol>'); T.filter(t => t.stage === g).forEach(t => { const r = S.d.terms[t.n] || {}, st = [r.read, t.m.every(m => m.ch || mOk(m)), qOk(t)], li = el(`<li><button type="button"><span class="n">${t.n}</span><span><b>${esc(t.title)}</b><small>${esc(t.sub)}</small></span>${r.pass ? `<span class="stamp">合格<em>${esc(r.pass)}</em></span>` : `<span class="pg" aria-label="読む・実習・テストの進み">${st.map(x => `<i class="${x ? 'on' : ''}"></i>`).join('')}</span>`}</button></li>`); li.firstChild.onclick = () => { SND().click(); X.go('term', { n: t.n }); }; o.append(li); }); v.sc.append(o); }
  return v;
};
V.term = p => {
  const t = A.terms[p.n - 1], view = $('#view'); S.d.last = t.n; view.innerHTML = `<div class="lhead"><h2>Term ${t.n}　${esc(t.title)}</h2></div><div style="padding:0 12px 8px;flex:none"><div class="seg"><button type="button">読む</button><button type="button">実習</button><button type="button">テスト</button></div></div><div class="scroll pad"></div>`; const sc = $('.scroll', view), B = $$('.seg button', view), v = { h: 1, cam: 'board', sc }; let stage = null;
  const set = k => {
    p.tab = k; if (stage) { stage.dispose(); stage = null; } sc.textContent = ''; sc.scrollTop = 0; B.forEach((b, i) => { b.classList.toggle('on', i === k); b.setAttribute('aria-pressed', i === k); });
    if (k === 0) { const r = el('<article class="les"></article>'); sc.append(r); stage = new X.Stage(sc); r.append(el(`<ul class="goals">${t.goals.map(g => `<li>${esc(g)}</li>`).join('')}</ul>`)); X.lesson(r, t.b, stage); const b = el('<button type="button" class="btn" style="width:100%;margin:10px 0 6px">実習へ進む</button>'); b.onclick = () => { SND().click(); S.term(t.n).read = 1; S.save(); set(1); }; r.append(b); }
    if (k === 1) { sc.append(el(`<p class="lead0" style="margin-top:4px">${esc(A.taskLead)}</p>`)); const o = el('<div class="mis"></div>'); t.m.forEach(m => { const b = el(`<button type="button"><span><b>${m.ch ? 'チャレンジ　' : ''}${esc(m.title)}</b><small>${esc(m.task.replace(/\*\*/g, ''))}</small></span>${mOk(m) ? '<span class="stamp">合格</span>' : `<span style="width:32px;margin:0 auto;color:var(--btn)">${A.taskIcon}</span>`}</button>`); b.onclick = () => { SND().wake(); SND().click(); A.openTask(m, t); }; o.append(b); }); sc.append(o); }
    if (k === 2) quiz(sc, t, set);
  };
  B.forEach((b, i) => { b.onclick = () => { SND().click(); set(i); }; }); set(p.tab || 0); v.tick = ms => stage && stage.tick(ms); v.off = () => stage && stage.dispose(); return v;
};
/* 選択肢は、問題ごとに決まった順番で混ぜる（正解がいつも同じ場所に来ないように） */
const mix = (n, seed) => { const a = Array.from({ length: n }, (_, i) => i); let s = seed * 7919 + 13; for (let i = n - 1; i > 0; i--) { s = (s * 1103515245 + 12345) & 0x7fffffff; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function quiz(sc, t, set) {
  const ans = t.q.map(() => -1); sc.append(el('<p class="lead0" style="margin-top:4px">全問正解で合格です。まちがえても、選び直せます。</p>')); let miss = 0;
  t.q.forEach((q, i) => { const b = el(`<div class="qz"><p><b>${i + 1}.</b> ${rich(q[0])}</p><div class="op">${mix(q[1].length, t.n * 10 + i).map(k => `<button type="button" data-k="${k}">${rich(q[1][k])}</button>`).join('')}</div><p class="ex" hidden>${rich(q[3])}</p></div>`); $$('[data-k]', b).forEach(o => { o.onclick = () => { if (ans[i] === q[2]) return; const k = +o.dataset.k; ans[i] = k; $$('[data-k]', b).forEach(x => x.classList.remove('ng')); if (k === q[2]) { o.classList.add('ok'); $('.ex', b).hidden = false; SND().relay(); } else { o.classList.add('ng'); miss++; SND().bad(); } const ok = ans.filter((a, j) => a === t.q[j][2]).length, r = S.term(t.n); if (ok > (r.quiz || 0)) { r.quiz = ok; S.save(); } if (ok === t.q.length) done(); }; }); sc.append(b); });
  function done() { X.passTerm(t); const r = S.term(t.n), rest = t.m.filter(m => !m.ch && !mOk(m)), nx = A.terms[t.n]; SND().good(); X.modal(`${r.pass ? `<div class="stamp big pop">合格<em>${r.pass}</em></div><h2 style="text-align:center">Term ${t.n} 修了</h2>` : '<h2>全問正解です</h2>'}<p>${miss ? `途中のまちがいは${miss}回でした。` : 'まちがいなしでした。'}${r.pass ? (nx ? `次は Term ${nx.n}「${esc(nx.title)}」です。` : 'これで全タームの最後まで来ました。') : `残りは実習「${esc(rest[0] ? rest[0].title : '')}」です。`}</p><div class="row"><button type="button" class="btn sec" data-close>解説を読み返す</button><button type="button" class="btn" id="nx">${r.pass ? (nx ? '次のタームへ' : '一覧へ') : '実習へ'}</button></div>`, b => { $('#nx', b).onclick = () => { X.modal(); if (!r.pass) set(1); else if (nx) X.go('term', { n: nx.n }, { rep: 1 }); else X.go('learn', {}, { rep: 1 }); }; }); }
}
/* 3Dのホワイトボード：タームの一覧と、合格のはんこ */
X.boardDraw = () => {
  if (!lab) return; const s = lab.st.board.scr, g = s.g, T = A.terms, F = '"Kosugi Maru","Hiragino Maru Gothic ProN",sans-serif'; g.fillStyle = '#fafbf7'; g.fillRect(0, 0, 1024, 576); g.textBaseline = 'middle'; g.fillStyle = '#1d4fa8'; g.font = '52px ' + F; g.textAlign = 'left'; g.fillText('学習モード', 40, 56); g.fillStyle = '#34423b'; g.font = '26px ' + F; g.textAlign = 'right'; g.fillText(`合格 ${T.filter(t => (S.d.terms[t.n] || {}).pass).length} ／ ${T.length}`, 984, 60); g.strokeStyle = '#1d4fa8'; g.lineWidth = 4; g.beginPath(); g.moveTo(40, 94); g.lineTo(984, 94); g.stroke();
  T.forEach((t, i) => { const x = 40 + Math.floor(i / 5) * 320, y = 140 + (i % 5) * 86, r = S.d.terms[t.n] || {}; g.textAlign = 'left'; g.fillStyle = '#c5281f'; g.font = '40px ' + F; g.fillText(t.n, x, y); g.fillStyle = '#17231e'; let fs = 27; g.font = fs + 'px ' + F; const bt = t.bt || t.title; while (g.measureText(bt).width > 226 && fs > 15) g.font = --fs + 'px ' + F; g.fillText(bt, x + 56, y); if (r.pass) { g.save(); g.translate(x + 262, y); g.rotate(-0.18); g.strokeStyle = g.fillStyle = '#d7332a'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 30, 0, 7); g.stroke(); g.font = '24px ' + F; g.textAlign = 'center'; g.fillText('合格', 0, 1); g.restore(); } }); s.tex.needsUpdate = true; lab.need = true;
};

/* ================= 3Dへのタッチ ================= */
let idle = 0;
function touch3d() {
  const cv = $('#gl'), P = new Map(); let moved = 0, t0 = 0, d0 = 0, cx = 0, cy = 0;
  cv.addEventListener('pointerdown', e => { idle = 0; SND().wake(); P.set(e.pointerId, [e.clientX, e.clientY]); try { cv.setPointerCapture(e.pointerId); } catch (_) {} if (P.size === 1) { moved = 0; t0 = performance.now(); } else { const a = [...P.values()]; d0 = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); cx = (a[0][0] + a[1][0]) / 2; cy = (a[0][1] + a[1][1]) / 2; moved = 99; } });
  cv.addEventListener('pointermove', e => { const q = P.get(e.pointerId); if (!q) { if (e.pointerType === 'mouse') { const h = lab.pick(e.clientX, e.clientY); cv.style.cursor = h && (cur.name === 'home' || h.act) ? 'pointer' : 'grab'; lab.setHover(cur.name === 'home' && h ? h.station : null); } return; } idle = 0; const dx = e.clientX - q[0], dy = e.clientY - q[1]; q[0] = e.clientX; q[1] = e.clientY; if (P.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved > 9) lab.orbit(dx, dy); } else if (P.size === 2) { const a = [...P.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), x = (a[0][0] + a[1][0]) / 2, y = (a[0][1] + a[1][1]) / 2; if (d0) lab.zoom(d0 / d); lab.pan(x - cx, y - cy); d0 = d; cx = x; cy = y; } });
  const up = e => { if (!P.delete(e.pointerId)) return; if (P.size === 0 && moved < 10 && performance.now() - t0 < 600 && e.type === 'pointerup') { const h = lab.pick(e.clientX, e.clientY); if (!h) return; if (cur.name === 'home') X.enter(h.station); else if (h.act && cur.act) cur.act(h.act); } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('wheel', e => { e.preventDefault(); idle = 0; lab.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  const pins = $('#pins'); for (const id in A.pins) { const b = el(`<button type="button" class="pin plate" data-id="${id}">${A.pins[id]}</button>`); b.onclick = () => X.enter(id); pins.append(b); } pinE = $$('.pin', pins).map(b => [b, b.dataset.id, 0]);
}
function pins() {
  const c = lab.cur, k = [c.az, c.el, c.d, c.t.x, c.t.z, lab.W, lab.H].map(v => v.toFixed(2)).join(); if (k === pinK) return; pinK = k; const R = [];
  for (const q of pinE) { const [x, y] = lab.screenOf(q[1]), w = q[2] || (q[2] = q[0].offsetWidth); R.push([q[0], clamp(x - w / 2, 4, lab.W - w - 4), clamp(y - 30, 56, lab.H - 130), w]); }
  for (let n = 0; n < 4; n++) for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i], b = R[j], ox = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]), oy = 27 - Math.abs(a[2] - b[2]); if (ox > 0 && oy > 0) { const s = a[2] <= b[2] ? -1 : 1; a[2] += s * oy / 2; b[2] -= s * oy / 2; } }      // 名札どうしが重なったら、上下にずらす
  for (const [e, x, y] of R) e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
}

/* ================= 毎フレーム ================= */
let last = 0, secT = 0, fpsN = 0, fpsT = 0, drew = false, half = false;
function frame(t) {
  requestAnimationFrame(frame); const gap = t - last; if (document.hidden || !cur) { last = t; return; } idle += gap; if (idle > 20000 && cur.name === 'home' && gap < 30 && (half = !half)) return;      // ホームを眺めているだけのときは、描く回数を半分にして電池を節約する
  last = t; const dt = Math.min(60, gap || 16); if (A.tick) A.tick(dt, on); if (cur.tick) cur.tick(dt);
  if (lab && !covered) { lab.stepCam(dt / 1000); const draw = lab.need; if (draw) { lab.render(); if (drew && gap < 250) { fpsN++; fpsT += gap; } } drew = draw; if (cur.name === 'home') pins(); if (cur.over) cur.over();
    if (fpsN >= 120) { if (fpsN / fpsT * 1000 < 22 && lab.dpr > 1) { lab.dpr = Math.max(1, lab.dpr - 0.25); lab.size(lab.cutv); } fpsN = 0; fpsT = 0; }
    if ((secT += dt) > 5000) { secT = 0; lab.room.tickClock(); lab.need = true; } }
}
X.frame = frame;
Object.defineProperty(X, 'covered', { get: () => covered });

/* ================= はじまり ================= */
X.start = async a => {
  A = a; S = a.store; const bar = $('#bootbar'); bar.style.width = '55%'; G.SND.set(!!S.d.set.snd); $('#brand').firstChild.textContent = a.name; $('#ver').textContent = G.APP_VERSION || '';
  $('#back').onclick = () => { SND().click(); X.back(); }; $('#run').onclick = () => { SND().wake(); SND().relay(); on = !on; runBtn(); if (lab) lab.need = true; X.toast(on ? a.runT[0] : a.runT[1]); }; runBtn();
  const snd = () => { $('#snd').innerHTML = icon(S.d.set.snd ? 'snd' : 'mute'); $('#snd').setAttribute('aria-label', S.d.set.snd ? '音を消す' : '音を出す'); }; $('#snd').onclick = () => { S.d.set.snd = S.d.set.snd ? 0 : 1; SND().set(!!S.d.set.snd); SND().wake(); S.save(); snd(); SND().click(); }; snd(); grab();
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && !$('[data-hold]', $('#modal'))) shut(); });
  if (document.fonts && document.fonts.load) await Promise.race([Promise.all(['40px "Kosugi Maru"', '16px "BIZ UDPGothic"', '700 40px "BIZ UDPGothic"'].map(f => document.fonts.load(f, 'ライン0'))), new Promise(r => setTimeout(r, 2500))]).catch(() => {});      // 3Dの銘板に使う文字を待つ
  bar.style.width = '75%'; await new Promise(r => setTimeout(r, 30)); try { lab = a.world($('#gl')); } catch (e) { console.warn(e); lab = null; $('#gl').hidden = true; }
  theme(); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme);
  if (lab) { touch3d(); lab.resize(innerWidth, innerHeight); X.boardDraw(); } show('home', {}); if (lab) { const c = lab.spec('home'); Object.assign(lab.cur, c, { t: c.t.clone(), el: c.el + 16, az: c.az - 20, d: c.d * 1.35 }); lab.goal = null; lab.go('home'); if (lab.goal) lab.goal.T = 1.5; }
  addEventListener('resize', () => { pinE.forEach(q => { q[2] = 0; }); pinK = ''; X.layout(); }); document.addEventListener('contextmenu', e => { if (e.target.closest('#gl,.nc')) e.preventDefault(); }); document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('#modal').hidden) shut(); else if (cur.name !== 'home') X.back(); } }); document.addEventListener('visibilitychange', () => SND().sleep(document.hidden)); document.addEventListener('pointerdown', () => { idle = 0; }, true);
  bar.style.width = '100%'; requestAnimationFrame(frame); setTimeout(() => { const b = $('#boot'); if (b) { b.style.opacity = 0; b.style.pointerEvents = 'none'; setTimeout(() => b.remove(), 520); } }, 180);
  /* 新しい版：ホームにいるときか、ホームへ戻ったときに切り替える */
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) { const had = !!navigator.serviceWorker.controller; navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(r => { document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); }); }).catch(() => {}); navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had || fresh) return; fresh = true; if (cur && cur.name === 'home' && $('#modal').hidden) location.reload(); }); }
};
G.SHELL = X;
})(window);
