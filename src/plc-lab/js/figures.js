/* 教材の中で動く図。それぞれ {tick(ms)} を返すと、見えている間だけ呼ばれる */
(function (G) {
'use strict';
const { esc } = G.LAD, $ = (e, q) => e.querySelector(q), $$ = (e, q) => [...e.querySelectorAll(q)];
const F = {};
const svg = (w, h, s) => `<svg viewBox="0 0 ${w} ${h}" class="fsvg">${s}</svg>`;
const tx = (x, y, t, c, a, s) => `<text x="${x}" y="${y}" class="${c || ''}" text-anchor="${a || 'middle'}"${s ? ` font-size="${s}"` : ''}>${t}</text>`;
const lampS = (x, y, r, c, id) => `<circle cx="${x}" cy="${y}" r="${r}" class="lp ${c}" data-l="${id}"/>`;
/* 押している間だけ入るボタン。
   PC：Shift＋クリック（または右クリック）で「押したまま」にし、もう一度クリックすると離す。マウスでも2つを同時に押せる。
   b._hold から、キーボードの数字キーでも押せる */
const LK = new Set();
const hold = (b, f) => {
  let lk = 0, skip = 0;
  const dn = () => { if (!b.classList.contains('dn')) { b.classList.add('dn'); f(1); } }, rel = () => { if (b.classList.contains('dn')) { b.classList.remove('dn'); f(0); } };
  const api = { down: () => { if (!lk) dn(); }, up: () => { if (!lk) rel(); }, locked: () => !!lk, toggle: () => lock(!lk), free: () => lock(0) };
  const lock = v => { if (!!lk === !!v) return; lk = v ? 1 : 0; b.classList.toggle('lk', !!v); if (v) { LK.add(api); dn(); } else { LK.delete(api); rel(); } if (hold.onlock) hold.onlock(b, !!v); };
  const on = e => { e.preventDefault(); if (e.shiftKey || e.button === 2) { skip = 1; api.toggle(); return; } if (lk) { skip = 1; lock(0); return; } skip = 0; try { b.setPointerCapture(e.pointerId); } catch (_) {} dn(); }, off = () => { if (skip) { skip = 0; return; } if (!lk) rel(); };
  b._hold = api; b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off);
  b.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); api.down(); } }); b.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') api.up(); }); b.addEventListener('contextmenu', e => e.preventDefault());
};
hold.free = () => [...LK].forEach(q => q.free());      // 画面を移るときは、押したままのボタンをすべて離す
const cls = (e, c, v) => e.classList.toggle(c, !!v);

F.relay = el => {
  el.innerHTML = svg(340, 168, `<g class="coil"><rect x="26" y="92" width="62" height="46" rx="3"/>${[0, 1, 2, 3, 4, 5].map(i => `<path d="M${32 + i * 10} 92L${36 + i * 10} 138"/>`).join('')}</g><rect class="core" x="46" y="78" width="22" height="14"/>${tx(57, 156, 'コイル', 's')}
    <g class="fld"><path d="M40 72q-8 -9 0 -18M74 72q8 -9 0 -18"/></g>
    <path class="wr" d="M112 66H104V128"/>${tx(106, 143, '24V', 'c')}<circle cx="112" cy="66" r="4" class="pv"/><g class="lev"><path class="lv" d="M112 66L204 47"/></g>
    <circle cx="206" cy="42" r="4.5" class="pt"/><circle cx="206" cy="90" r="4.5" class="pt"/><path class="wr wb" d="M206 42H272"/><path class="wr wa" d="M206 90H272"/>
    ${lampS(288, 42, 13, 'r', 'b')}${lampS(288, 90, 13, 'g', 'a')}${tx(240, 34, 'b接点', 's')}${tx(240, 108, 'a接点', 's')}${tx(288, 70, 'ふだん点く', 'c')}${tx(288, 120, '動くと点く', 'c')}`) + '<div class="ctl"><button type="button" class="btn sm">コイルに電気を流す</button></div>';
  const b = $(el, 'button'); let on = 0;
  const set = v => { on = v; cls(el, 'on', v); cls($(el, '[data-l=a]'), 'on', v); cls($(el, '[data-l=b]'), 'on', !v); cls($(el, '.wa'), 'p', v); cls($(el, '.wb'), 'p', !v); b.textContent = v ? 'コイルの電気を切る' : 'コイルに電気を流す'; G.SND && G.SND.click(); };
  b.onclick = () => set(on ? 0 : 1); cls($(el, '[data-l=b]'), 'on', 1); cls($(el, '.wb'), 'p', 1);
};

F.ioflow = el => {
  const X = [34, 102, 170, 238, 306], N = ['ボタン', '入力\nユニット', 'CPU', '出力\nユニット', 'ランプ'];
  el.innerHTML = svg(340, 128, X.map((x, i) => (i ? `<path class="wr" data-w="${i}" d="M${X[i - 1] + 25} 52H${x - 25}"/>` : '') + (i === 0 ? `<circle cx="${x}" cy="52" r="22" class="pbz"/><circle cx="${x}" cy="52" r="16" class="pbc" data-b="0"/>` : i === 4 ? `<circle cx="${x}" cy="52" r="22" class="pbz"/>${lampS(x, 52, 15, 'g', 'L')}` : `<rect x="${x - 25}" y="26" width="50" height="52" rx="4" class="bxx" data-b="${i}"/>${i === 2 ? `<path class="ldm" d="M${x - 15} 44h7m4 0h8m-15 -5v10m4 -10v10M${x - 15} 60h7m4 0h8m-15 -5v10m4 -10v10M${x + 10} 44h5M${x + 10} 60h5"/>` : `<circle cx="${x}" cy="46" r="5" class="led" data-d="${i}"/>${tx(x, 68, i === 1 ? 'X0' : 'Y0', 's')}`}`) + N[i].split('\n').map((t, k) => tx(x, 96 + k * 14, t, 's')).join('')).join('') + tx(68, 18, 'DC24V', 'c') + tx(272, 18, '電気を送る', 'c')) + '<p class="cap">ボタンを押している間の、信号の通り道です。</p>';
  const b = $(el, '[data-b="0"]'); let tm = []; b.setAttribute('tabindex', 0); b.setAttribute('role', 'button'); b.setAttribute('aria-label', 'ボタンを押す');
  const st = [v => cls($(el, '[data-w="1"]'), 'p', v), v => cls($(el, '[data-d="1"]'), 'on', v), v => { cls($(el, '[data-w="2"]'), 'p', v); cls($(el, '.ldm'), 'on', v); }, v => { cls($(el, '[data-w="3"]'), 'p', v); cls($(el, '[data-d="3"]'), 'on', v); }, v => { cls($(el, '[data-w="4"]'), 'p', v); cls($(el, '[data-l=L]'), 'on', v); }];
  hold(b, v => { tm.forEach(clearTimeout); tm = st.map((f, i) => setTimeout(() => f(v), i * 130)); });
};

F.octal = el => {
  el.innerHTML = '<div class="octg">' + [0, 1, 2].map(r => `<div class="octr"><b>${r ? r + '0番台' : '0番台'}</b>${[...Array(8)].map((_, c) => `<i data-n="${r * 8 + c}">X${(r * 8 + c).toString(8)}</i>`).join('')}</div>`).join('') + '</div><div class="ctl"><button type="button" class="btn sm" data-d="-1" aria-label="前へ">−</button><output></output><button type="button" class="btn sm" data-d="1" aria-label="次へ">＋</button></div>';
  let n = 7; const up = () => { $$(el, 'i').forEach(i => cls(i, 'on', +i.dataset.n === n)); $(el, 'output').innerHTML = `${n + 1}点目は <b>X${n.toString(8)}</b>`; };
  $$(el, 'button').forEach(b => { b.onclick = () => { n = Math.max(0, Math.min(23, n + +b.dataset.d)); up(); }; }); up();
};

F.scanring = el => {
  const C = 78, R = 56, P = a => [C + R * Math.cos(a), C + R * Math.sin(a)], A = k => -Math.PI / 2 + k * Math.PI * 2 / 3;
  const arc = k => { const a = A(k) + 0.09, b = A(k + 1) - 0.09, p = P(a), q = P(b); return `<path class="arc" data-a="${k}" d="M${p[0].toFixed(1)} ${p[1].toFixed(1)}A${R} ${R} 0 0 1 ${q[0].toFixed(1)} ${q[1].toFixed(1)}"/>`; };
  const row = (i, t, c) => `${tx(176, 25 + i * 36, t, 's', 'start')}${lampS(318, 21 + i * 36, 10, c, 'q' + i)}${i < 3 ? `<path class="ar" data-r="${i}" d="M318 ${33 + i * 36}v10m-4 -4l4 4l4 -4"/>` : ''}`;
  el.innerHTML = svg(340, 158, [0, 1, 2].map(arc).join('') + [0, 1, 2].map(k => { const p = P(A(k + 0.5)); return `<circle cx="${p[0]}" cy="${p[1]}" r="11" class="nd" data-n="${k}"/>${tx(p[0], p[1] + 4.5, k + 1, 'ndt')}`; }).join('') + `<circle r="6" class="run"/>` + tx(C, C - 4, 'スキャン', 'c') + tx(C, C + 15, '0', 'big', '', 17) + row(0, '実際のボタン X0', 'b') + row(1, '入力メモリ', 'b') + row(2, '出力メモリ Y0', 'g') + row(3, '実際のランプ', 'g')) + '<p class="cap now"></p><div class="ctl"><button type="button" class="btn sm">X0 を入れる</button></div>';
  let p = 0, n = 0, x = 0, im = 0, ym = 0, out = 0, last = -1; const T = ['① 入力の取込み：ボタンの状態を入力メモリへ写す', '② 演算：入力メモリを見て「LD X0, OUT Y0」を計算する', '③ 出力の更新：出力メモリをランプへ送る'], run = $(el, '.run'), b = $(el, 'button');
  const show = () => { [x, im, ym, out].forEach((v, i) => cls($(el, `[data-l=q${i}]`), 'on', v)); };
  b.onclick = () => { x = 1 - x; b.textContent = x ? 'X0 を切る' : 'X0 を入れる'; show(); };
  return { tick(ms) { p += ms / 1500; if (p >= 3) { p -= 3; n++; $(el, '.big').textContent = n; } const k = Math.floor(p); if (k !== last) { last = k; $$(el, '.arc').forEach((e, i) => cls(e, 'on', i === k)); $$(el, '.nd').forEach((e, i) => cls(e, 'on', i === k)); $$(el, '.ar').forEach((e, i) => cls(e, 'on', i === k)); $(el, '.now').textContent = T[k]; if (k === 0) im = x; if (k === 1) ym = im; if (k === 2) out = ym; show(); } const q = P(A(p)); run.setAttribute('cx', q[0]); run.setAttribute('cy', q[1]); } };
};

F.truth = el => {
  let a = 1, b = 0;
  const up = () => { el.innerHTML = `<div class="ctl"><button type="button" class="sw ${a ? 'on' : ''}" data-k="a">X0 ${a ? 'ON' : 'OFF'}</button><button type="button" class="sw ${b ? 'on' : ''}" data-k="b">X1 ${b ? 'ON' : 'OFF'}</button></div><table class="tt"><thead><tr><th>X0</th><th>X1</th><th>AND（直列）</th><th>OR（並列）</th><th>片方だけ</th></tr></thead><tbody>${[[0, 0], [0, 1], [1, 0], [1, 1]].map(([p, q]) => `<tr class="${p === a && q === b ? 'on' : ''}">${[p, q, p & q, p | q, p ^ q].map((v, i) => `<td class="${v ? 'v1' : ''}">${v ? 'ON' : '・'}</td>`).join('')}</tr>`).join('')}</tbody></table>`; $$(el, '.sw').forEach(s => { s.onclick = () => { s.dataset.k === 'a' ? a = 1 - a : b = 1 - b; up(); }; }); };
  up();
};

F.bounce = el => {
  const E = [[8, 1], [9.4, 0], [10.6, 1], [12.4, 0], [13.2, 1], [15.1, 0], [15.8, 1], [58, 0], [59.2, 1], [60.6, 0], [62.2, 1], [62.9, 0]], W = 90;
  el.innerHTML = '<canvas></canvas><div class="ctl"><label>入力フィルタ <input type="range" min="0" max="20" value="0" step="1"> <output></output></label></div><p class="cap"></p>';
  const cv = $(el, 'canvas'), r = $(el, 'input');
  const filt = t => { if (!t) return E; const o = []; let cur = 0; E.forEach((e, i) => { const nx = i + 1 < E.length ? E[i + 1][0] : 999; if (nx - e[0] >= t && e[1] !== cur) { cur = e[1]; o.push([e[0] + t, cur]); } }); return o; };
  const draw = () => { const t = +r.value, f = filt(t), [g, w, h] = G.CHART.prep(cv, 116), X = v => 66 + v / W * (w - 74), ink = G.CHART.css(cv, '--ink'), pw = G.CHART.css(cv, '--pw'), sub = G.CHART.css(cv, '--ink2'); [[E, 14, '接点'], [f, 66, 'PLCの入力']].forEach(([e, y, n], k) => { g.fillStyle = ink; g.font = '12px "BIZ UDPGothic",sans-serif'; g.textBaseline = 'middle'; g.fillText(n, 0, y + 15); g.strokeStyle = k ? pw : sub; g.lineWidth = 2; g.beginPath(); let v = 0; g.moveTo(X(0), y + 30); e.forEach(([q, s]) => { g.lineTo(X(q), v ? y : y + 30); g.lineTo(X(q), s ? y : y + 30); v = s; }); g.lineTo(X(W), v ? y : y + 30); g.stroke(); }); g.fillStyle = sub; g.font = '10px sans-serif'; g.textAlign = 'center'; for (let q = 0; q <= 80; q += 20) g.fillText(q + 'ms', X(q), 110); g.textAlign = 'left'; const n = f.filter(e => e[1]).length; $(el, 'output').textContent = t + 'ms'; $(el, '.cap').textContent = `1回押しただけなのに、接点は数msの間ばたつきます（チャタリング）。いまの設定では ${n}回 に数えられます。`; };
  r.oninput = draw; new ResizeObserver(draw).observe(cv); draw();
};

F.bits16 = el => {
  let v = 10; const s16 = n => (n << 16) >> 16;
  el.innerHTML = `<div class="bits">${[...Array(16)].map((_, i) => `<button type="button" data-b="${15 - i}" aria-label="ビット${15 - i}"><b></b><small>${15 - i}</small></button>`).join('')}</div><div class="bv"><span>10進 <b class="dc"></b></span><span>16進 <b class="hx"></b></span></div><div class="ctl"><button type="button" class="btn sm" data-a="-1">−1</button><button type="button" class="btn sm" data-a="1">＋1</button><button type="button" class="btn sm" data-a="max">32767にする</button><button type="button" class="btn sm" data-a="0">0</button></div><p class="cap">マスを押すとビットが入れ替わります。32767にしてから ＋1 を押してみてください。</p>`;
  const up = () => { $$(el, '.bits button').forEach(b => { const o = (v >> +b.dataset.b) & 1; cls(b, 'on', o); b.firstChild.textContent = o; }); $(el, '.dc').textContent = v; $(el, '.hx').textContent = 'H' + (v & 0xffff).toString(16).toUpperCase().padStart(4, '0'); };
  el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.b) v = s16(v ^ (1 << +b.dataset.b)); else v = b.dataset.a === 'max' ? 32767 : b.dataset.a === '0' ? 0 : s16(v + +b.dataset.a); up(); }); up();
};

F.bcd = el => {
  el.innerHTML = '<div class="ctl"><label>D0の値 <input type="range" min="0" max="99" value="27"> <output></output></label></div><div class="bcdg"></div><p class="cap">表示器や数字スイッチは、1桁を4ビットで表す**BCD**で値をやり取りすることがあります。同じ27でもビットの並びが違うので、BCD命令・BIN命令で変換します。</p>'.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  const r = $(el, 'input'), up = () => { const v = +r.value, bits = (n, w) => [...n.toString(2).padStart(w, '0')].map(c => `<i class="${c === '1' ? 'on' : ''}">${c}</i>`).join(''); $(el, 'output').textContent = v; $(el, '.bcdg').innerHTML = `<b>BIN</b><span>${bits(v >> 4, 4)}</span><span>${bits(v & 15, 4)}</span><em>PLCの計算用</em><b>BCD</b><span>${bits(Math.floor(v / 10), 4)}</span><span>${bits(v % 10, 4)}</span><em>${Math.floor(v / 10)} と ${v % 10}</em>`; }; r.oninput = up; up();
};

/* 空圧ピック＆プレースを2Dで描く */
function ppSvg() { return `<path class="fr" d="M176 46H330M186 46V196M320 46V196M170 196H336"/><rect class="fx" x="196" y="170" width="38" height="26"/><rect class="fx" x="272" y="170" width="38" height="26"/><rect class="wk" data-w="a" x="204" y="152" width="22" height="18" rx="2"/><rect class="wk" data-w="b" x="280" y="152" width="22" height="18" rx="2"/><g class="car"><rect class="cb" x="-13" y="34" width="26" height="56" rx="2"/><g class="hd"><path class="rd" d="M0 60V118"/><path class="pd" d="M-9 124L-5 116H5L9 124Z"/><rect class="wk" data-w="h" x="-11" y="124" width="22" height="18" rx="2"/></g></g>${tx(215, 210, '取出台', 'c')}${tx(291, 210, '払出台', 'c')}`; }
function ppDraw(el, pl) { const p = pl.pp; $(el, '.car').setAttribute('transform', `translate(${215 + 76 * p.h} 0)`); $(el, '.hd').setAttribute('transform', `translate(0 ${28 * p.v})`); for (const [k, v] of [['a', p.a], ['b', p.b], ['h', p.hold]]) $(el, `[data-w=${k}]`).style.display = v ? '' : 'none'; }
F.ppSvg = ppSvg; F.ppDraw = ppDraw;
F.sfc = el => {
  const S = [['下降', 'X23'], ['吸着', 'X24'], ['上昇', 'X22'], ['横へ前進', 'X21'], ['下降', 'X23'], ['放す', 'T6'], ['上昇', 'X22'], ['横へ後退', 'X20']];
  el.innerHTML = svg(340, 292, S.map(([n, c], i) => { const y = 8 + i * 35; return `<g data-s="${i}"><rect class="st" x="8" y="${y}" width="96" height="22" rx="2"/>${tx(20, y + 15.5, i + 1, 'sn')}${tx(64, y + 15.5, n, 's')}</g><path class="tr" d="M56 ${y + 22}v13M46 ${y + 28.5}h20"/>${tx(72, y + 32.5, c, 'c', 'start')}`; }).join('') + ppSvg()) + '<p class="cap">左の工程図と右の機械が、一緒に動きます。横線の右が、次へ進む条件です。</p>';
  const sim = new G.SIM.Sim({}); sim.load(G.SAMPLES.find(s => s.id === 'pp').il); sim.run(200); sim.press('X0'); let ac = 0, q = -1;
  return { tick(ms) { ac = Math.min(80, ac + ms * 0.7); while (ac >= 10) { ac -= 10; sim.step(); } let k = -1; for (let i = 0; i < 8; i++) if (sim.plc.m.M[31 + i]) k = i; if (k !== q) { q = k; $$(el, '[data-s]').forEach(g => cls(g, 'on', +g.dataset.s === k)); } ppDraw(el, sim.plant); } };
};

F.modes = el => {
  const B = { stop: [64, 34, '停止'], auto: [250, 34, '自動運転'], cyc: [250, 124, 'サイクル停止中'], man: [64, 124, '手動'] };
  el.innerHTML = svg(340, 160, `<path class="ma" d="M112 26H196m-7 -5l7 5l-7 5"/>${tx(154, 18, '起動', 'c')}<path class="ma" d="M250 54V102m-5 -7l5 7l5 -7"/>${tx(258, 82, '停止ボタン', 'c', 'start')}<path class="ma" d="M196 112L112 48m9 1l-9 -1l3 8"/>${tx(204, 72, 'サイクル終了', 'c')}<path class="ma" d="M56 54V102m-5 -7l5 7l5 -7M74 104V56m-5 7l5 -7l5 7"/>${tx(84, 82, '切替', 'c', 'start')}` + Object.entries(B).map(([k, [x, y, t]]) => `<g data-m="${k}"><rect class="st" x="${x - 52}" y="${y - 19}" width="104" height="38" rx="3"/>${tx(x, y + 5, t, 's')}</g>`).join('')) + '<p class="cap msg"></p><div class="ctl"><button type="button" class="btn sm" data-a="go">起動</button><button type="button" class="btn sm" data-a="st">停止</button><button type="button" class="btn sm" data-a="sel">自動⇄手動</button></div>';
  let s = 'stop', t = 0; const M = { stop: '待機しています。起動で自動運転、切替で手動へ。', auto: '連続で生産しています。手動へ切り替えると、自動は切れます。', cyc: 'いまのサイクルを最後まで終えてから止まります。', man: 'ボタンを押している間だけ、1軸ずつ動かせます。起動は受け付けません。' };
  const set = k => { s = k; t = 0; $$(el, '[data-m]').forEach(g => cls(g, 'on', g.dataset.m === k)); $(el, '.msg').textContent = M[k]; };
  el.addEventListener('click', e => { const a = e.target.dataset.a; if (a === 'go' && s === 'stop') set('auto'); if (a === 'st' && s === 'auto') set('cyc'); if (a === 'sel') set(s === 'man' ? 'stop' : 'man'); }); set('stop');
  return { tick(ms) { if (s === 'cyc' && (t += ms) > 2600) set('stop'); } };
};

F.wirecut = el => {
  const row = (y, k, t) => `${tx(8, y - 22, t, 's', 'start')}<circle cx="22" cy="${y + 8}" r="12" class="psu"/>${tx(22, y + 12, '24V', 'c')}<path class="wr" data-w="${k}1" d="M34 ${y + 8}H70"/><g data-sw="${k}"><circle cx="72" cy="${y + 8}" r="3" class="pt"/><circle cx="104" cy="${y + 8}" r="3" class="pt"/><path class="lv" d="M72 ${y + 8}L104 ${y + 8}"/></g><path class="wr" data-w="${k}2" d="M106 ${y + 8}H150"/><path class="wr" data-w="${k}3" d="M168 ${y + 8}H206"/><g data-x="${k}" class="cutm">${`<path d="M150 ${y + 8}H168" class="wr" data-w="${k}4"/>`}</g><rect x="206" y="${y - 9}" width="50" height="34" rx="3" class="bxx"/><circle cx="218" cy="${y + 8}" r="5" class="led" data-d="${k}"/>${tx(238, y + 12, '入力', 'c')}<rect x="270" y="${y - 9}" width="64" height="34" rx="3" class="res" data-r="${k}"/>${tx(302, y + 13, '', 's rt')}`;
  el.innerHTML = svg(340, 150, row(38, 'a', 'a接点で配線した停止ボタン') + row(112, 'b', 'b接点で配線した停止ボタン')) + '<div class="ctl"><button type="button" class="btn sm" data-a="p">停止を押す</button><button type="button" class="btn sm" data-a="c">線を切る</button></div><p class="cap msg"></p>';
  let p = 0, c = 0; const up = () => { for (const k of ['a', 'b']) { const closed = k === 'a' ? p : !p, x = closed && !c, run = k === 'a' ? !x : x, y = k === 'a' ? 46 : 120; $(el, `[data-sw=${k}] .lv`).setAttribute('d', closed ? `M72 ${y}L104 ${y}` : `M72 ${y}L100 ${y - 13}`); cls($(el, `[data-w=${k}1]`), 'p', 1); cls($(el, `[data-w=${k}2]`), 'p', closed); cls($(el, `[data-w=${k}3]`), 'p', x); cls($(el, `[data-w=${k}4]`), 'p', x); $(el, `[data-x=${k}]`).style.visibility = c ? 'hidden' : ''; cls($(el, `[data-d=${k}]`), 'on', x); const r = $(el, `[data-r=${k}]`); cls(r, 'go', run); r.nextElementSibling.textContent = run ? '運転中' : '停止'; } $(el, '[data-a=c]').textContent = c ? '線をつなぐ' : '線を切る'; $(el, '.msg').textContent = c ? (p ? '線が切れています。上は押しても止まりません。下は、切れた時点で止まっています。' : '線が切れました。下はすぐ止まり、異常に気づけます。上は動き続け、断線に気づけません。') : p ? 'どちらも止まりました。ふだんは同じ働きです。' : 'どちらも運転中です。まず「停止を押す」、次に「線を切る」を試してください。'; };
  hold($(el, '[data-a=p]'), v => { p = v; up(); }); $(el, '[data-a=c]').onclick = () => { c = 1 - c; up(); }; up();
};

F.shake = el => {
  el.innerHTML = '<canvas></canvas><p class="cap now"></p>'; const S = ['Y30', 'X31', 'X32', 'X30', 'X33'], cv = $(el, 'canvas'), smp = G.SAMPLES.find(s => s.id === 'robot');
  const sim = new G.SIM.Sim({ plant: smp.plant }); sim.load(smp.il); sim.run(200); sim.press('X0'); sim.run(8500); const L = new G.CHART.Live(cv, S, 9000); let ac = 0, q = '', k = 0;
  return { tick(ms) { ac = Math.min(100, ac + ms); while (ac >= 10) { ac -= 10; sim.step(); L.sample(sim); } if (++k % 3 === 0) L.draw(); const on = n => sim.on(n); const t = on('Y30') && !on('X31') && !on('X32') ? '起動ON。ロボットの返事を待っています。' : on('X31') ? '動作中ON。ロボットが動いています。' : on('X32') && on('Y30') ? '完了ON。PLCが起動を落とします。' : on('X32') ? '起動OFF。ロボットが完了を落とします。' : '待機中。次のワークを待っています。'; if (t !== q) { q = t; $(el, '.now').textContent = t; } } };
};

F.shift = el => {
  const N = 9, W = 32, x0 = 30, rej = 6;
  el.innerHTML = svg(340, 172, `<rect class="blt" x="14" y="62" width="312" height="12" rx="6"/>${[...Array(N)].map((_, i) => `<path class="tk" d="M${x0 + i * W} 62v12"/>`).join('')}<path class="sen" d="M${x0} 20v40"/>${tx(x0, 14, '検査', 'c')}<g class="cyl"><rect x="${x0 + rej * W - 9}" y="12" width="18" height="18" class="cb"/><path class="rd" d="M${x0 + rej * W} 30v10"/></g>${tx(x0 + rej * W, 9, '排出', 'c')}<g class="prt"></g>${[...Array(N)].map((_, i) => `<rect class="bt${i === rej ? ' tg' : ''}" data-b="${i}" x="${x0 + i * W - 14}" y="104" width="28" height="26" rx="2"/>${tx(x0 + i * W, 121.5, '0', 'bn')}${i % 3 === 0 ? tx(x0 + i * W, 144, 'M' + (100 + i), 'c') : ''}`).join('')}${tx(170, 164, 'ベルトの1ピッチと、ビット1つが対応する', 'c')}`) + '<div class="ctl"><button type="button" class="btn sm" data-a="ng">不良を流す</button><button type="button" class="btn sm" data-a="ok">良品を流す</button><button type="button" class="btn sm" data-a="run">ベルトを止める</button></div>';
  let P = [], bits = Array(N).fill(0), on = 1, pos = 0, ej = 0; const g = $(el, '.prt'); P.push({ p: 3.2, ng: 1 }, { p: 1.4, ng: 0 }); bits[3] = 1;
  el.addEventListener('click', e => { const a = e.target.dataset.a; if (a === 'run') { on = 1 - on; e.target.textContent = on ? 'ベルトを止める' : 'ベルトを動かす'; } else if (a && !P.some(q => q.p < 0.6)) P.push({ p: -0.5, ng: a === 'ng' ? 1 : 0 }); });
  return { tick(ms) { if (on) { const d = ms / 900; pos += d; P.forEach(q => { const a = q.p; if (!q.out) q.p += d; if (a < 0 && q.p >= 0 && q.ng) q.mark = 1; }); if (pos >= 1) { pos -= 1; const m = P.find(q => q.mark); bits.unshift(m ? 1 : 0); bits.pop(); if (m) m.mark = 0; if (bits[rej]) { ej = 500; const t = P.filter(q => !q.out).sort((a, b) => Math.abs(a.p - rej - 0.3) - Math.abs(b.p - rej - 0.3))[0]; if (t && Math.abs(t.p - rej - 0.3) < 0.8) t.out = 1; } $$(el, '.bt').forEach((b, i) => { cls(b, 'on', bits[i]); b.nextElementSibling.textContent = bits[i]; }); } } ej = Math.max(0, ej - ms); $(el, '.cyl').setAttribute('transform', `translate(0 ${ej > 0 ? 14 : 0})`); P.forEach(q => { if (q.out) q.out += ms / 350; }); P = P.filter(q => q.p < N + 0.2 && !(q.out > 3)); g.innerHTML = P.map(q => `<g transform="translate(${x0 + q.p * W} ${q.out ? 42 + q.out * 14 : 42})" opacity="${q.out ? Math.max(0, 1.3 - q.out / 3) : 1}"><rect class="wk" x="-10" y="4" width="20" height="16" rx="2"/><rect class="${q.ng ? 'lidn' : 'lid'}" x="-11" y="${q.ng ? -6 : 0}" width="22" height="5" ${q.ng ? 'transform="rotate(-12)"' : ''}/></g>`).join(''); } };
};

F.palidx = el => {
  let n = 4; el.innerHTML = `<div class="palw"><div class="palg">${[...Array(6)].map((_, i) => `<button type="button" data-n="${i}">${i}</button>`).join('')}</div><div class="palt"></div></div><div class="ctl"><button type="button" class="btn sm" data-d="-1" aria-label="前の番号">−</button><output></output><button type="button" class="btn sm" data-d="1" aria-label="次の番号">＋</button></div>`;
  const up = () => { $$(el, '.palg button').forEach(b => { const k = +b.dataset.n; cls(b, 'on', k === n); cls(b, 'was', k < n); }); const r = Math.floor(n / 3), c = n % 3; $(el, 'output').innerHTML = `位置番号 <b>${n}</b>`; $(el, '.palt').innerHTML = `<p>${n} ÷ 3 ＝ <b>${r}</b> あまり <b>${c}</b></p><p>段（D20）＝ ${r}<br>列（D21）＝ ${c}</p><p>横 ${c}×170 ＝ <b>${c * 170}</b>mm<br>縦 ${r}×170 ＝ <b>${r * 170}</b>mm</p>`; };
  el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; n = b.dataset.n ? +b.dataset.n : (n + +b.dataset.d + 6) % 6; up(); }); up();
};

F.scale = el => {
  el.innerHTML = '<div class="ctl"><label>水位 <input type="range" min="0" max="100" value="60"> <output></output></label></div><div class="scl"></div><div class="ctl"><button type="button" class="btn sm">センサの線を切る</button></div><p class="cap"></p>';
  let cut = 0; const r = $(el, 'input'), b = $(el, 'button'); const up = () => { const v = +r.value, ma = cut ? 0 : 4 + v * 0.16, d = cut ? -1000 : v * 40; $(el, 'output').textContent = v + '%'; $(el, '.scl').innerHTML = [['センサの電流', ma.toFixed(2) + ' mA', Math.max(0, ma / 20 * 100)], ['A/D変換値 D100', cut ? '範囲外' : d, cut ? 0 : v], ['÷4 した値 D30', cut ? '—' : d / 4 + '（' + v.toFixed(1) + '%）', cut ? 0 : v]].map(([n, t, w]) => `<div><span>${n}</span><i><u style="width:${w}%"></u></i><b>${t}</b></div>`).join(''); b.textContent = cut ? 'センサの線をつなぐ' : 'センサの線を切る'; $(el, '.cap').textContent = cut ? '4mAを下回ったので「水位0%」ではなく「断線」だと分かります。0〜10Vの信号では、この区別がつきません。' : '4mAが0%、20mAが100%です。'; };
  r.oninput = up; b.onclick = () => { cut = 1 - cut; up(); }; up();
};

F.pidsim = el => {
  el.innerHTML = '<canvas></canvas><div class="lg"><span class="a">水位</span><span class="b">ポンプ指令</span><span class="c">目標</span></div><div class="sl"><label>P 比例ゲイン<input type="range" data-k="p" min="20" max="900" step="10" value="300"><output></output></label><label>I 積分時間<input type="range" data-k="i" min="5" max="200" step="5" value="60"><output></output></label><label>D 微分時間<input type="range" data-k="d" min="0" max="200" step="10" value="0"><output></output></label></div><p class="cap res"></p><div class="ctl"><button type="button" class="btn sm" data-s="50,0,0">Pだけ・弱い</button><button type="button" class="btn sm" data-s="50,10,0">Iが強すぎ</button><button type="button" class="btn sm" data-s="300,60,0">ちょうどよい</button></div>';
  const cv = $(el, 'canvas'), I = k => $(el, `[data-k=${k}]`);
  const calc = () => { const p = +I('p').value, i = +I('i').value, d = +I('d').value; $(el, '[data-k=p]+output').textContent = p + '%'; $(el, '[data-k=i]+output').textContent = (i / 10).toFixed(1) + '秒'; $(el, '[data-k=d]+output').textContent = d ? (d / 100).toFixed(1) + '秒' : 'なし';
    const sim = new G.SIM.Sim({ plant: { level: 20, valve: 0.35, ppAuto: false } }); sim.load(G.PIDSRC('K' + p, 'K' + i).replace('MOV K1 D21', `MOV K1 D21, MOV K${d} D26`)); const S = { t: [], l: [], m: [], s: [] }; let hi = 0, settle = -1;
    const pOnly = el.dataset.ponly; if (pOnly) { sim.run(20); sim.plc.m.D[24] = 0; }
    for (let k = 0; k < 600; k++) { sim.run(100); if (pOnly) sim.plc.m.D[24] = 0; if (k === 400) sim.plant.tk.valve = 0.6; const l = sim.plant.tk.level; S.t.push(sim.ms); S.l.push(l); S.m.push(sim.plc.m.D[110] / 40); S.s.push(60); if (k < 400) { hi = Math.max(hi, l); if (Math.abs(l - 60) > 2) settle = -1; else if (settle < 0) settle = k / 10; } }
    G.CHART.trend(cv, S, 60000, { h: 170, lines: [{ k: 's', c: '--ink2', w: 1.2, dash: [5, 4] }, { k: 'm', c: '--amber', w: 1.5 }, { k: 'l', c: '--pw', w: 2.5 }] });
    $(el, '.res').textContent = `最大 ${hi.toFixed(1)}%。` + (settle < 0 ? '40秒たっても60±2%に落ち着きません。' : `${settle.toFixed(0)}秒で60±2%に落ち着きます。`) + 'グラフの −20秒で、弁を大きく開けて乱しています。'; };
  el.addEventListener('input', () => { delete el.dataset.ponly; calc(); }); el.addEventListener('click', e => { const s = e.target.dataset.s; if (!s) return; const [p, i, d] = s.split(','); I('p').value = p; I('i').value = i === '0' ? 200 : i; I('d').value = d; if (i === '0') { el.dataset.ponly = 1; I('p').value = 100; } else delete el.dataset.ponly; calc(); if (i === '0') $(el, '[data-k=i]+output').textContent = 'なし'; });
  let w = 0; new ResizeObserver(() => { if (cv.clientWidth !== w) { w = cv.clientWidth; calc(); } }).observe(cv);
};

F.rooms = el => {
  const R = [['運転準備', '動かしてよいか', '回路1', 'g'], ['モード', '自動・手動・サイクル停止', '回路2', 'b'], ['工程', '供給・検査・ロボットの歩進', '回路3〜', 'n'], ['出力', 'Yへのまとめ', 'OUTは1か所', 'o'], ['異常', '監視と記憶', 'M90〜', 'r'], ['表示', 'ランプ・画面・上位へ', 'Y0〜Y7', 'y']];
  el.innerHTML = `<ol class="rooms">${R.map(([a, b, c, k]) => `<li class="${k}"><b>${a}</b><span>${b}</span><em>${c}</em></li>`).join('')}</ol><p class="cap">実験室のデモ運転も、この順番で書いてあります。</p>`;
};

F.oee = el => {
  const D = [['stop', '止まっていた時間（480分のうち）', 0, 200, 48, '分'], ['cnt', '作った数（基準は1個30秒）', 100, 900, 700, '個'], ['ng', '不良の数', 0, 100, 21, '個']];
  el.innerHTML = `<div class="sl">${D.map(([k, n, a, b, v]) => `<label>${n}<input type="range" data-k="${k}" min="${a}" max="${b}" value="${v}"><output></output></label>`).join('')}</div><div class="scl"></div>`;
  const up = () => { const v = k => +$(el, `[data-k=${k}]`).value; D.forEach(d => { $(el, `[data-k=${d[0]}]+output`).textContent = v(d[0]) + d[5]; }); const run = 480 - v('stop'), A = run / 480, P = Math.min(1, v('cnt') * 0.5 / run), Q = (v('cnt') - v('ng')) / v('cnt'), E = A * P * Q; $(el, '.scl').innerHTML = [['時間稼働率', A], ['性能稼働率', P], ['良品率', Q], ['設備総合効率', E]].map(([n, r], i) => `<div class="${i === 3 ? 'tot' : ''}"><span>${n}</span><i><u style="width:${(r * 100).toFixed(1)}%"></u></i><b>${(r * 100).toFixed(1)}%</b></div>`).join(''); };
  el.addEventListener('input', up); up();
};
G.FIG = F; G.HOLD = hold;
})(window);
