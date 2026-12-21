/* ライン実験室の本体：工場の設備ごとの画面、記録、起動。画面の枠は ../compj/shell.js */
(function (G) {
'use strict';
const X = G.SHELL, { V, $, $$, el, esc, rich, icon } = X, Z = G.PUZ, T = G.TERMS, S = G.makeStore('pc-linelab1', () => ({ own: null, slots: [] })), APP = G.APP = { floor: null };
const NAME = { board: '学習モード', line: '組立ライン', cell: 'U字ライン', shop: 'プレスと店', ship: '出荷場', pc: 'パソコン', cab: '制御盤', shelf: '資料棚' };
const snd = () => G.SND, open = m => X.go('play', { m }), term = n => ['book', `Term ${n}　${T[n - 1].title}`, T[n - 1].sub, () => X.go('term', { n })];
/* 実習の並び。合格した物にははんこ、次の1つには印をつける */
const order = T.flatMap(t => t.m), next = () => order.find(m => !m.ch && !X.mOk(m));
const tasks = (list, v) => { const b = el(`<div class="mis">${list.map((m, i) => `<button type="button" data-i="${i}"><span><b>${esc(m.id)}　${esc(m.title)}</b><small>${esc(m.task.replace(/\*\*/g, ''))}</small></span>${X.mOk(m) ? '<span class="stamp">合格</span>' : `<span class="go1">${icon('play')}</span>`}</button>`).join('')}</div>`); $$('button', b).forEach(q => { q.onclick = () => { snd().wake(); snd().click(); open(list[+q.dataset.i]); }; }); v.sc.append(b); };

/* ================= 設備ごとの画面 ================= */
const LAMP = [['#1fd06e', '作業中'], ['#ffc21f', '材料を待っている'], ['#ff8a1f', '次へ渡せない'], ['#ff4034', '機械が止まっている']];
V.st = p => {
  const id = p.id, v = X.page(0.5, id === 'line' ? 'line/wide' : id), b = v.sc, add = e => b.append(e), lead = t => add(el(`<p class="lead0">${rich(t)}</p>`)), h3 = t => add(el(`<h3>${esc(t)}</h3>`)); b.innerHTML = X.head(NAME[id]);
  if (id === 'line') { lead('左から入った底板に、4人で部品をつけていきます。右から、箱づめした小型プリンターが出てきます。'); add(el(`<div class="lmp">${LAMP.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join('')}</div>`)); h3('このラインの実習'); tasks(order.filter(m => ['1-1', '2-1', '3-1', '4-1', '5-1', '6-1', '12-1', '14-1', '15-1'].includes(m.id)), v); h3('くわしく学ぶ'); add(X.menu([term(1), term(3), term(4)])); }
  if (id === 'cell') { lead('2人で6台の機械を持っています。機械が削っている間に、次の機械へ歩きます。床の線が、それぞれの歩く道です。'); h3('このラインの実習'); tasks(order.filter(m => /^[78]-/.test(m.id)), v); h3('くわしく学ぶ'); add(X.menu([term(7), term(8)])); }
  if (id === 'shop') { lead('右の店から箱が1つ使われると、かんばんが外れます。左のプレス機は、外れたかんばんの分だけ作ります。'); h3('ここでの実習'); tasks(order.filter(m => /^(9|10|11|13-2)/.test(m.id)), v); h3('くわしく学ぶ'); add(X.menu([term(9), term(10), term(11)])); }
  if (id === 'cab') { lead('ラインのコンベアやロボットは、この中のPLCという装置が動かしています。プログラムの作り方は「PLC実験室」で学べます。'); const a = el(`<div class="menu"><a href="../plc-lab/">${icon('cube')}<span><b>PLC実験室を開く</b><small>ラダーを組んで、3Dのコンベアやロボットを動かします</small></span></a></div>`); add(a); h3('ここにつながる実習'); tasks(order.filter(m => /^15-[23]/.test(m.id)), v); }
  if (id === 'ship') return ship(v);
  return v;
};
/* 出荷場：33個の実習の記録 */
function ship(v) {
  const b = v.sc, n = order.filter(X.mOk).length, nx = next(); b.append(el(`<p class="lead0">合格した実習は、${order.length}個のうち${n}個です。押すと、その実習が開きます。</p>`)); if (nx) { const g = el(`<button type="button" class="labgo">${icon('play')}<span>次の実習　${esc(nx.id)} ${esc(nx.title)}</span></button>`); g.onclick = () => { snd().wake(); snd().click(); open(nx); }; b.append(g); }
  const o = el('<div class="slips"></div>'); T.forEach(t => { const r = el(`<div><small>${t.n}</small></div>`); t.m.forEach(m => { const q = el(`<button type="button" class="${X.mOk(m) ? 'ok' : ''} ${m === nx ? 'nx' : ''}" aria-label="${esc(m.id)} ${esc(m.title)}${X.mOk(m) ? ' 合格' : ''}"><b>${esc(m.title)}</b>${X.mOk(m) ? '<i>合格</i>' : ''}</button>`); q.onclick = () => { snd().wake(); snd().click(); open(m); }; r.append(q); }); o.append(r); }); b.append(o);
  const z = el('<button type="button" class="btn sm" style="margin-top:14px">記録を消してはじめから</button>'); z.onclick = () => { snd().click(); X.modal('<h2>記録を消しますか</h2><p>合格のはんこ、途中の状態、テストの結果が消えます。保存した「自分のライン」は残ります。</p><div class="row"><button type="button" class="btn sec" data-close>やめる</button><button type="button" class="btn stop" id="ok">消す</button></div>', q => { $('#ok', q).onclick = () => { S.d.terms = {}; S.d.ms = {}; S.save(); X.boardDraw(); X.home(); X.toast('記録を消しました'); }; }); }; if (Object.keys(S.d.ms).length + Object.keys(S.d.terms).length) b.append(z); return v;
}

/* パソコンの画面：山積み表 */
function pcDraw() {
  const s = APP.floor.w.st.pc.scr, g = s.g, m = Z.by('4-1'), st = Z.init(m, m.ans), E = G.SIM.EL; g.fillStyle = '#f4f1e4'; g.fillRect(0, 0, 640, 384); g.fillStyle = '#1c6650'; g.fillRect(0, 0, 640, 52); g.fillStyle = '#fff'; g.font = '30px "Kosugi Maru",sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('自分のライン', 22, 27);
  const off = [0, 0, 0, 0], k = 6.6; m.el.forEach((e, i) => { const j = st.at[i], h = e.s * k, x = 92 + j * 132; off[j] += h; g.fillStyle = E[e.k][2]; g.fillRect(x, 352 - off[j], 104, h - 3); }); g.fillStyle = '#34423b'; g.fillRect(70, 352, 540, 4); g.fillStyle = '#e0362b'; g.fillRect(70, 352 - 36 * k, 540, 5); g.textAlign = 'center'; g.font = '24px "Kosugi Maru",sans-serif'; g.fillStyle = '#34423b'; for (let j = 0; j < 4; j++) g.fillText(j + 1, 144 + j * 132, 370); s.tex.needsUpdate = true;
}

/* ================= 起動 ================= */
X.start({
  name: 'ライン実験室', place: '工場', store: S, terms: T, stages: [['基礎', 'ラインの速さは、何で決まるか'], ['実践', '止めない、歩かせない、ためない'], ['応用', '品種・不良・設備まで考えて、1本のラインをつくる']],
  learn: '「読む」で考え方をつかみ、「実習」でラインを組みかえ、「テスト」で確かめます。', taskLead: '組みかえると、3Dのラインがその場で変わります。決まったら「ためす」で、1時間ぶんを早送りして確かめます。', taskIcon: icon('play'), openTask: open,
  dock: [icon('bars'), '実習', () => X.go('st', { id: 'ship' })], pins: NAME, enter: id => (id === 'pc' ? X.go('own') : X.go('st', { id })), onHome: () => APP.floor && APP.floor.home(),
  world: cv => { const F = APP.floor = new G.Floor(cv); pcDraw(); return F.w; }, fig: G.FIG, lab: id => { if (id === 'own') return X.go('own'); if (NAME[id]) return X.go('st', { id }); open(Z.by(id)); },
  tick: (dt, on) => { const F = APP.floor; if (!F || X.covered || X.cur.name === 'play') return; if (F.mode !== 'home') F.home(); if (on) F.tick(dt / 1000); }, runT: ['ラインを動かしました', 'ラインを止めました']
});
APP.store = S;
})(window);
