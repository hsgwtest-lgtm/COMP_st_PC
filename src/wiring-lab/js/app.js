/* 配線実験室の本体：工場の設備ごとの画面、記録、起動。画面の枠は ../compj/shell.js */
(function (G) {
'use strict';
const X = G.SHELL, { V, $, $$, el, esc, rich, icon } = X, Z = G.PUZ, T = G.TERMS, S = G.makeStore('pc-wirelab1', () => ({ own: null, slots: [] })), APP = G.APP = { floor: null };
const NAME = { board: '学習モード', bench: '実習盤', cab: '制御盤', conv: 'コンベア', motor: 'モーター', tool: '電線と工具', pc: 'パソコン', shelf: '資料棚' };
const snd = () => G.SND, open = m => { if (!APP.floor) { X.toast('この端末では3D表示を使えないため、実習盤を出せません', 1); return; } X.go('play', { m }); }, term = n => ['book', `Term ${n}　${T[n - 1].title}`, T[n - 1].sub, () => X.go('term', { n })];
const cutBr = G.FIG.br;
const order = T.flatMap(t => t.m), next = () => order.find(m => !m.ch && !X.mOk(m));
const tasks = (list, v) => { const b = el(`<div class="mis">${list.map((m, i) => `<button type="button" data-i="${i}"><span><b>${esc(m.id)}　${esc(m.title)}</b><small>${esc(m.task.replace(/\*\*/g, ''))}</small></span>${X.mOk(m) ? '<span class="stamp">合格</span>' : `<span class="go1">${icon('play')}</span>`}</button>`).join('')}</div>`); $$('button', b).forEach(q => { q.onclick = () => { snd().wake(); snd().click(); open(list[+q.dataset.i]); }; }); v.sc.append(b); };

/* ================= 設備ごとの画面 ================= */
V.st = p => {
  const id = p.id; if (id === 'bench') return bench(); if (id === 'cab') return G.REF.cab(); if (id === 'tool') return G.REF.tool();
  const v = X.page(0.5, id), b = v.sc, add = e => b.append(e), lead = t => add(el(`<p class="lead0">${rich(t)}</p>`)), h3 = t => add(el(`<h3>${esc(t)}</h3>`)); b.innerHTML = X.head(NAME[id]);
  if (id === 'conv') { lead('箱が右の端に着くと、センサが見つけてコンベアが止まります。ロボットが箱を持ち上げると、また動きます。'); h3('ここにつながる実習'); tasks(order.filter(m => /^(10-|15-3)/.test(m.id)), v); h3('くわしく学ぶ'); add(X.menu([term(10), term(15)])); }
  if (id === 'motor') { lead('3相200Vのモーターで、送風機を回しています。左の箱の緑が起動、赤が停止です。中に電磁接触器が入っています。'); h3('ここにつながる実習'); tasks(order.filter(m => /^1[1-4]-/.test(m.id)), v); h3('くわしく学ぶ'); add(X.menu([term(11), term(12), term(13)])); }
  return v;
};
/* 実習盤：36個の実習の記録 */
function bench() {
  const v = X.page(0.56, 'bench'), b = v.sc, n = order.filter(X.mOk).length, mn = order.filter(m => (S.d.ms[m.id] || {}).min).length, nx = next(); b.innerHTML = X.head(NAME.bench); b.append(el(`<p class="lead0">${order.length}問のうち、${n}問に合格しました。${mn ? `${mn}問は、いちばん少ない線でできています。` : ''}押すと開きます。</p>`)); if (nx) { const g = el(`<button type="button" class="labgo">${icon('play')}<span>次の実習　${esc(nx.id)} ${esc(nx.title)}</span></button>`); g.onclick = () => { snd().wake(); snd().click(); open(nx); }; b.append(g); }
  const o = el('<div class="slips"></div>'); T.forEach(t => { const r = el(`<div><small>${t.n}</small></div>`); t.m.forEach(m => { const q = el(`<button type="button" class="${X.mOk(m) ? 'ok' : ''} ${m === nx ? 'nx' : ''}" aria-label="${esc(m.id)} ${esc(m.title)}${X.mOk(m) ? ' 合格' : ''}"><b>${cutBr(m.title)}</b>${X.mOk(m) ? `<span><i>合格</i>${(S.d.ms[m.id] || {}).min ? '<em>最少</em>' : ''}</span>` : ''}</button>`); q.onclick = () => { snd().wake(); snd().click(); open(m); }; r.append(q); }); o.append(r); }); b.append(o);
  const z = el('<button type="button" class="btn sm" style="margin-top:14px">記録を消してはじめから</button>'); z.onclick = () => { snd().click(); X.modal('<h2>記録を消しますか</h2><p>合格のはんこ、途中の配線、テストの結果が消えます。保存した「自由配線」は残ります。</p><div class="row"><button type="button" class="btn sec" data-close>やめる</button><button type="button" class="btn stop" id="ok">消す</button></div>', q => { $('#ok', q).onclick = () => { S.d.terms = {}; S.d.ms = {}; S.save(); X.boardDraw(); X.home(); X.toast('記録を消しました'); }; }); }; if (Object.keys(S.d.ms).length + Object.keys(S.d.terms).length) b.append(z); return v;
}

/* ================= 起動 ================= */
APP.store = S;
X.start({
  name: '配線実験室', place: '工場', store: S, terms: T, stages: [['基礎', '電気の通り道を、線でつくる'], ['実践', 'リレーとタイマ、センサで、自動で動かす'], ['応用', 'モーターを安全に動かし、PLCにつなぐ']],
  learn: '「読む」でしくみをつかみ、「実習」で盤に線を張り、「テスト」で確かめます。', taskLead: '3Dの盤で、端子から端子へドラッグすると線がつながります。できたら「試運転」で、動きを確かめます。', taskIcon: icon('play'), openTask: open,
  dock: [icon('play'), '実習', () => X.go('st', { id: 'bench' })], pins: NAME, enter: id => (id === 'pc' ? X.go('free') : X.go('st', { id })), onHome: () => APP.floor && APP.floor.home(),
  world: cv => { const F = APP.floor = new G.Floor(cv); return F.w; }, fig: G.FIG, lab: id => { if (id === 'free') return X.go('free'); if (NAME[id]) return X.go('st', { id }); open(Z.by(id)); },
  tick: (dt, on) => { const F = APP.floor; if (!F || X.covered || X.cur.name === 'play' || X.cur.name === 'rig') return; if (F.mode !== 'home') F.home(); F.tick(dt / 1000, on); }, runT: ['電源を入れました', '電源を切りました']
});
})(window);
