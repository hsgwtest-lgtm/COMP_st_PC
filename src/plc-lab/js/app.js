/* アプリ本体：画面の行き来、3Dとの連動、PLCの実行 */
(function (G) {
'use strict';
const solo = !!(navigator.standalone || (G.matchMedia && matchMedia('(display-mode: standalone)').matches));
const { $, $$, el, tube, rich, icon, pbHtml, wire, Slow, Stage, lesson, resultHtml, resultChart, Palette, esc } = G.UI;
const { fromIL, pack, unpack, check, emptyRung, widen, clone, dev, oct } = G.PLC, { Ladder, EDIT, thumb } = G.LAD, { Sim } = G.SIM, S = G.STORE, O = G.PLANT.O;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smp = id => G.SAMPLES.find(s => s.id === id), TM = G.TERMS, SND = G.SND;
const MIS = {}; TM.forEach(t => t.m.forEach(m => { m.term = t; MIS[m.id] = m; }));
const NAME = { panel: '操作盤', cab: '制御盤', line: 'コンベア', robot: 'ロボットセル', pp: '空圧実習機', tank: '水槽', pc: 'パソコン', board: '学習モード', shelf: '資料棚' };
let rec = null, recR = null, hist = null; const ROBS = ['X12', 'Y30', 'X31', 'X32', 'X33'];
let lab = null, sim, ws, cur = null, stack = [], ratio = 0.5, acc = 0, flow = null, byHand = -9e9, toastT = 0, evN = 0, lastY = new Uint8Array(64), wide = false;
const view = $('#view'), sheet = $('#sheet');

/* ================= プログラムの入れ替え ================= */
/* スーパースローの最中なら終える。プログラムや設備を入れ替える前に呼ぶ */
const endSlow = () => { if (flow) Slow.now.o.off(); };
function newSim(opt) { endSlow(); sim = new Sim({ plant: opt }); rec = new G.CHART.Live(null, (ws && ws.sig) || ['X0'], 12000, x => (ws.prog.cm && ws.prog.cm[x]) || G.IO.short(x)); recR = new G.CHART.Live(null, ROBS, 12000); hist = { t: [], l: [], m: [], s: [] }; evN = 0; lastY.fill(0); tapOff.clear(); if (lab) { lab.st.line.works.sync([]); lab.need = true; } }
const copyOpt = o => JSON.parse(JSON.stringify(o || {}));
function open(w, go) { ws = Object.assign({ undo: [], redo: [], live: false }, w); newSim(copyOpt(ws.plant)); if (go !== false) write(true); }
function openSample(id) { const s = smp(id); open({ kind: 'sample', id, name: s.name, st: s.st, sig: s.sig, plant: s.plant, trend: s.trend, desc: s.desc, prog: fromIL(s.il) }); return s; }
function openFree(p, name) { open({ kind: 'free', id: 'free', name: name || '自由につくる', st: (ws && ws.st) || 'line', sig: ['X0', 'X1', 'Y0', 'Y10'], prog: p }, true); keep(); }
function openMission(m) { const r = S.mis(m.id); let p = null; if (r.p) try { p = unpack(r.p); } catch (e) {} open({ kind: 'mission', id: m.id, name: `実習 ${m.id}　${m.title}`, m, st: m.st, sig: m.sig, plant: m.plant, trend: m.trend, prog: p || template(m) }, false); sim.plc.stop(); runBtn(); }
const template = m => (m.tpl ? fromIL(m.tpl) : { cols: 4, rungs: [emptyRung(4)] });
function keep() { const s = pack(ws.prog); if (ws.kind === 'mission') S.mis(ws.id).p = s; else if (ws.kind === 'free') S.d.free = { p: s, n: ws.name }; else return; S.save(); }
function write(quiet) {
  const e = check(ws.prog), bad = e.filter(x => x.level === 'error'); ws.errs = e;
  if (bad.length) { if (!quiet) { toast(`回路${bad[0].rung + 1}：${bad[0].msg}`, 1); SND.bad(); } return false; }
  if (ws.prog.rungs.every(G.PLC.rungEmpty)) { if (!quiet) toast('まだ回路がありません。マスをクリックして接点を置きます'); sim.plc.load(ws.prog); return false; }
  endSlow(); sim.plc.stop(); sim.plc.load(ws.prog); sim.plc.start(); ws.live = true; SND.relay(); runBtn(); return true;
}
function toast(t, e) { const b = $('#toast'); b.innerHTML = rich(t); b.className = 'on' + (e ? ' e' : ''); clearTimeout(toastT); toastT = setTimeout(() => { b.className = ''; }, 3600); }
function runBtn() { const b = $('#run'); b.setAttribute('aria-pressed', sim.plc.run); b.lastElementChild.textContent = sim.plc.run ? (flow ? 'スロー' : 'RUN') : 'STOP'; b.classList.toggle('err', !!sim.plc.err); }

/* ================= 画面の行き来 ================= */
const V = {};
function go(name, p, o) { o = o || {}; if (cur && !o.rep) stack.push({ name: cur.name, p: cur.p, y: cur.sc ? cur.sc.scrollTop : 0 }); show(name, p || {}, 0); }
function back() { const b = stack.pop(); b ? show(b.name, b.p, b.y) : show('home', {}); }
function home() { if (fresh) return location.reload(); stack = []; show('home', {}); }
function show(name, p, y) {
  G.HOLD.free(); if (cur && cur.off) cur.off(); modal(); view.textContent = ''; view.className = '';
  cur = Object.assign({ name, p }, V[name](p) || {});
  const H = name === 'home'; sheet.hidden = H && !!lab; $('#dock').classList.toggle('off', !H || !lab); $('#pins').classList.toggle('off', !H || !lab); $('#back').hidden = H; $('#brand').hidden = !H; $('#hint').classList.toggle('off', !H || !lab || !!S.d.hinted);
  $('#back span').textContent = stack.length ? '戻る' : '実験室';
  if (!H) ratio = cur.h || 0.5; layout(); if (lab) { lab.go(cur.cam || 'home'); lab.focus(cur.part || null); } if (cur.sc && y) cur.sc.scrollTop = y;
  cur.sc || view.scrollTo(0, 0); if (H) drawDock();
}
function layout() {
  const W = innerWidth, H = innerHeight, top = $('#top').offsetHeight || 48; wide = W >= 820 || (W > H * 1.1 && H < 560); document.body.classList.toggle('wide', wide);
  let i = { t: wide ? 26 : top, r: 0, b: wide ? 12 : 84, l: 0 }; const R = document.documentElement.style; R.setProperty('--sh-r', '0px');
  if (cur && (cur.name !== 'home' || !lab)) { if (wide) { const w = !lab ? Math.min(W - 24, 860) : Math.round(clamp(W * (ratio > 0.9 ? 0.54 : 0.44), 350, ratio > 0.9 ? 720 : 600)); R.setProperty('--sh-w', w + 'px'); R.setProperty('--sh-r', w + 'px'); i = { t: 12, r: w, b: 8, l: 0 }; } else { const h = Math.round(ratio > 0.9 || !lab ? H - top - 6 : H * ratio); R.setProperty('--sh-h', h + 'px'); i = { t: top, r: 0, b: h, l: 0 }; } }
  const ops = $('#ops'), op = !!(lab && cur && cur.ops && (wide || H - i.b - top > 112)), ob = op ? 62 : 0, sb = i.b; ops.hidden = !op; document.body.classList.toggle('opson', op && !wide); i.b += ob;      // 操作列のぶん、設備を上へ寄せる
  covered = !wide && cur && cur.name !== 'home' && ratio > 0.9;
  if (lab) { const ch = lab.W !== W || lab.H !== H; if (ch) lab.resize(W, H, i); if (JSON.stringify(lab.inset) !== JSON.stringify(i)) lab.refit(i, !ch); const h = cur && cur.name === 'home'; lab.cut(h ? 0 : i.r, h || covered ? 0 : sb, !ch && !dragging); }
}
let covered = false, dragging = false, fresh = false;
/* パネルの高さ：つまみのドラッグ */
{ const g = $('#grab'); let y0 = 0, r0 = 0, mv = 0; g.addEventListener('pointerdown', e => { y0 = e.clientY; r0 = ratio; mv = 0; dragging = true; g.setPointerCapture(e.pointerId); sheet.style.transition = $('#ops').style.transition = 'none'; }); g.addEventListener('pointermove', e => { if (!y0) return; const d = y0 - e.clientY; if (Math.abs(d) > 4) mv = 1; ratio = clamp(r0 + d / innerHeight, 0.24, 0.89); layout(); }); g.addEventListener('pointerup', () => { if (!y0) return; y0 = 0; dragging = false; sheet.style.transition = $('#ops').style.transition = ''; if (!mv) { ratio = ratio > 0.6 ? 0.42 : 0.72; layout(); } }); }

/* ================= 共通の部品 ================= */
const tapT = new Map(), tapOff = new Map();      // 素早いクリックでも、必ず数スキャンは押したことにする
const setX = (x, v) => {
  const pb = /^X[0-3]$/.test(x); if (lab) lab.need = true;
  if (flow && pb) return flow.input(x, v); if (!pb) return sim.set(x, v); if (v) { tapT.set(x, sim.ms); tapOff.delete(x); return sim.set(x, 1); }
  if (sim.ms - tapT.get(x) < 50) tapOff.set(x, tapT.get(x) + 50); else sim.set(x, 0);
}, getX = x => sim.on(x);      // スローの間、押しボタンは「変化を見せ終えるまで押したまま」にする
function strip(list, extra) {            // 手元の押しボタンの列
  const b = el(`<div class="strip ${list.length + (extra || []).length > 7 ? 'many' : ''}">${list.map(x => (x === 'X7' ? '<button type="button" class="pb" data-es="1" style="--pc:#d7332a"><i></i>X7<em>非常停止</em></button>' : pbHtml(x, { tg: x === 'X4' || x === 'X5' }))).join('')}${(extra || []).map(([k, c, t, s]) => `<button type="button" class="pb sq" data-x="${k}" style="--pc:${c}"><i></i>${t}<em>${s}</em></button>`).join('')}</div>`);
  const up = wire(b, setX, getX), es = $('[data-es]', b); if (es) es.onclick = () => { SND.wake(); SND.thud(); sim.set('X7', sim.plant.es ? 1 : 0); es.classList.toggle('on', !!sim.plant.es); };
  $$('[data-x]', b).forEach(q => { q.onclick = () => { SND.wake(); SND.click(); const k = q.dataset.x; if (k === 'ok') sim.plant.feedOne(0); if (k === 'ng') sim.plant.feedOne(1); if (k === 'clr') { sim.plant.parts = sim.plant.parts.filter(w => w.where !== 'belt'); } }; });
  return [b, () => { up(); if (es) es.classList.toggle('on', !!sim.plant.es); }];
}
const FEED = [['ok', '#2b6fd6', '良品', '流す'], ['ng', '#d7332a', '不良品', '流す']];
function ioRow(list) { const b = el(`<div class="io">${list.map(n => `<span class="iol" data-n="${n}">${tube(n)}${esc(G.IO.short(n))}</span>`).join('')}</div>`), q = $$('.iol', b).map(e => [e, e.dataset.n, -1]); return [b, () => q.forEach(r => { const v = sim.on(r[1]) ? 1 : 0; if (v !== r[2]) { r[2] = v; r[0].classList.toggle('on', !!v); } })]; }
const menu = (items, two) => { const b = el(`<div class="menu ${two ? 'two' : ''}">${items.map(([i, t, s], k) => `<button type="button" data-i="${k}">${icon(i)}<span><b>${esc(t)}</b>${s ? `<small>${rich(s)}</small>` : ''}</span></button>`).join('')}</div>`); $$('button', b).forEach(q => { q.onclick = () => { SND.click(); items[+q.dataset.i][3](); }; }); return b; };
const runSample = (id, o) => { openSample(id); go('lad', { mon: 1 }, o); if (smp(id).sig.includes('X0') || /X0/.test(smp(id).il)) toast('起動 {X0} を押すと動き出します'); };
const mSample = id => { const s = smp(id); return ['play', s.name, s.desc, () => runSample(id)]; };
const mTerm = n => { const t = TM[n - 1]; return ['book', `Term ${n}　${t.title}`, t.sub, () => go('term', { n })]; };
function page(h, cam) { const b = el('<div class="scroll pad"></div>'); view.append(b); return { sc: b, h, cam }; }
const head = t => `<div class="hd"><h2 class="plate">${esc(t)}</h2></div>`;
function modal(html, f) { const m = $('#modal'); if (!html) { m.hidden = true; m.textContent = ''; return null; } m.innerHTML = `<div class="mbox" role="dialog" aria-modal="true">${html}</div>`; m.hidden = false; $$('[data-close]', m).forEach(b => { b.onclick = () => modal(); }); if (f) f(m.firstElementChild); const b = $('button', m); b && b.focus({ preventScroll: true }); return m.firstElementChild; }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') modal(); });

/* ================= ホーム ================= */
V.home = () => { if (ws.kind === 'mission') demo(6000); if (!lab) { const v = page(1); v.sc.append(el(`<p class="lead0">${G.THREE ? 'この端末では3D表示を使えません。' : '3Dの部品を読み込めなかったので、3Dなしで表示しています。通信を確かめて開き直すと、3Dの実験室になります。'}設備の操作と学習モードは、そのまま使えます。</p>`), menu(['board', ...Object.keys(NAME).filter(k => k !== 'board')].map(k => [k === 'board' ? 'book' : 'cube', NAME[k], '', () => enter(k)]))); return v; } return { cam: 'home' }; };
/* 見本の自動運転を、途中まで進んだ状態で始める */
function demo(ms) { openSample('demo'); const ff = t => { for (let i = 0; i < t; i += 10) { sim.step(); record(); } }; ff(300); sim.set('X0', 1); ff(200); sim.set('X0', 0); ff(ms); evN = sim.plant.events.length; runBtn(); }
function nextTerm() { const t = TM.find(t => !(S.d.terms[t.n] && S.d.terms[t.n].pass)); return t || TM[0]; }
function drawDock() { const t = nextTerm(), any = Object.keys(S.d.terms).length || Object.keys(S.d.ms).length; const d = $('#dock'); d.innerHTML = `<button type="button" class="lead">${icon('book')}<span><b>${any ? '学習のつづき' : '学習をはじめる'}</b><small>Term ${t.n}　${esc(t.title)}</small></span></button><button type="button" class="sub">${icon('ladder')}ラダー</button>`; d.children[0].onclick = () => { SND.wake(); any ? go('term', { n: t.n }) : go('learn'); }; d.children[1].onclick = () => { SND.wake(); go('lad', { mon: 1 }); }; }
function enter(id) { SND.wake(); SND.click(); if (!S.d.hinted) { S.d.hinted = 1; S.save(); } if (id === 'light') return light(); if (id === 'board') return go('learn'); if (id === 'shelf') return go('ref'); go('st', { id }); }
function light() { const n = document.documentElement.dataset.light === 'night' ? 'day' : 'night'; S.d.set.light = n; S.save(); theme(); SND.relay(); }
function theme() { const r = document.documentElement, t = r.dataset.theme, n = S.d.set.light || (t === 'dark' || t === 'light' ? (t === 'dark' ? 'night' : 'day') : matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day'); r.dataset.light = n; if (lab) lab.setTheme(n); }

/* ================= 設備ごとの画面 ================= */
V.st = p => {
  const id = p.id, v = page(0.52, id), b = v.sc, T = []; b.innerHTML = head(NAME[id]);
  const add = x => { if (Array.isArray(x)) { b.append(x[0]); T.push(x[1]); } else b.append(x); }, lead = t => add(el(`<p class="lead0">${rich(t)}</p>`)), h3 = t => add(el(`<h3>${esc(t)}</h3>`));
  const now = () => add(el(`<p class="kv2">PLCのプログラム：<b>${esc(ws.name)}</b></p>`));
  if (id === 'panel') {
    lead('ボタンは入力 {X0}〜、ランプは出力 {Y0}〜につながっています。3Dのボタンも、そのまま押せます。'); add(strip(['X0', 'X1', 'X2', 'X3', 'X4', 'X7'])); add(ioRow(['X0', 'X1', 'X2', 'X3', 'X4', 'X7', 'Y0', 'Y1', 'Y2', 'Y3', 'Y4'])); now();
    add(menu([mSample('lamp'), mSample('flick'), ['cut', '停止ボタンの線を切ってみる', 'a接点とb接点の配線を、断線させて比べます', () => go('wire')], mTerm(3)]));
  }
  if (id === 'cab') {
    lead('電源・PLC・リレー・インバータが入った箱です。中の機器に触れると、説明が出ます。');
    add(menu([['loop', 'PLCに寄って、スキャンを見る', '信号が伝わるようすを、スーパースローで見ます', () => go('plc')], ['chart', '入出力を監視する', 'ON/OFFと数値の一覧。強制ON/OFFもここで', () => go('mon')], ['ladder', 'いま動いているラダー', esc(ws.name), () => go('lad', { mon: 1 })]]));
    h3('中の機器'); add(menu(Object.entries(G.REF.PART).map(([k, q]) => ['cube', q[0], '', () => part(k)]), 1));
  }
  if (id === 'line') {
    lead('ワークはマガジンからベルトへ出て、検査・排出を通り、終端でロボットを待ちます。'); add(strip(['X0', 'X1', 'X2', 'X3'], [...FEED, ['clr', '#8a938e', 'ベルト', '空にする']])); add(ioRow(['X10', 'X11', 'X13', 'X12', 'X14', 'X16', 'Y10', 'Y11', 'Y12', 'Y13']));
    h3('手動で動かす'); const j = el('<div class="jog"><button type="button" data-f="9">逆転<br>Y11</button><button type="button" data-f="10">排出<br>Y12</button><button type="button" data-f="8">正転<br>Y10</button></div>'); $$('button', j).forEach(q => G.HOLD(q, v => { SND.wake(); if (v) { SND.relay(); sim.fy[q.dataset.f] = 1; } else delete sim.fy[q.dataset.f]; })); add(j); now();
    add(menu([mSample('hold'), mSample('fr'), mSample('count'), mSample('track'), mTerm(6)]));
  }
  if (id === 'robot') {
    lead('終端のワークをつかみ、2×3のパレットへ積みます。下のペンダントで、手で動かすこともできます。');
    const sg = el('<div class="seg" style="margin-bottom:8px"><button type="button">PLCで自動</button><button type="button">手で動かす</button></div>'); add(sg); const man = v => { if (v) sim.plc.stop(); else if (!sim.plc.run) sim.plc.start(); runBtn(); mk(); }, mk = () => { const a = sim.plc.run; sg.children[0].classList.toggle('on', a); sg.children[1].classList.toggle('on', !a); j.hidden = a; if (!a && sim.plant.rb.busy) toast('いまの動作が終わると、手で動かせます'); }; [...sg.children].forEach((q, i) => { q.onclick = () => { SND.wake(); SND.relay(); man(i); }; });
    const j = el('<div class="jog">' + [['l', '左'], ['u', '上'], ['r', '右'], ['f', '手前'], ['d', '下'], ['b', '奥'], ['g', 'ハンド'], ['h', '原点へ'], ['s', '積む動作']].map(([k, t]) => `<button type="button" data-j="${k}">${t}</button>`).join('') + '</div>'); let dir = null; const D = { l: [-1, 0, 0], r: [1, 0, 0], u: [0, 1, 0], d: [0, -1, 0], f: [0, 0, 1], b: [0, 0, -1] };
    $$('button', j).forEach(q => { const k = q.dataset.j; if (D[k]) G.HOLD(q, v => { SND.wake(); dir = v ? D[k] : null;  }); else q.onclick = () => { SND.wake(); SND.click(); const P = sim.plant; if (P.rb.busy) return toast('いまの動作が終わるまで待ってください'); if (k === 'g') P.jogGrip(!P.rb.grab); if (k === 'h') P.jogHome(); if (k === 's') { const n = P.pallet.slots.findIndex(s => !s); if (!P.parts.some(w => w.where === 'belt' && Math.abs(w.s - 2.27) < 0.03)) { toast('終端にワークがありません。コンベアで流してから試してください'); return; } P.start(0, n < 0 ? 6 : n); } }; });
    add(j); let r0 = null; T.push(() => { if (r0 !== sim.plc.run) { r0 = sim.plc.run; mk(); } }); const kv = el('<div class="kv2"></div>'); add(kv); let n = 0; T.push(ms => { if (dir && !sim.plant.rb.busy) { const s = 0.28 * ms / 1000; sim.plant.jogXYZ(dir[0] * s, dir[1] * s, dir[2] * s); } if (++n % 6) return; const r = sim.plant.rb, t = r.tcp || { x: 0, y: 0, z: 0 }; kv.innerHTML = r.err ? `<span style="color:var(--stop)">異常：<b>${esc(r.err)}</b></span>` : `<span>先端 X <b>${Math.round(t.x * 1000)}</b> Y <b>${Math.round(t.z * 1000)}</b> 高さ <b>${Math.round(t.y * 1000)}</b> mm</span><span>関節 <b>${r.q.map(q => Math.round(q * 57.3) + '°').join(' ')}</b></span>`; });
    const r = el('<div class="row" style="margin-top:10px"><button type="button" class="btn sm">異常をリセット</button><button type="button" class="btn sm">パレットを交換</button></div>'); r.children[0].onclick = () => { sim.plant.robotReset(); SND.click(); }; r.children[1].onclick = () => { sim.plant.swapPallet(); SND.click(); }; add(r);
    h3('PLCとの信号'); const cv = el('<canvas style="width:100%;background:var(--plate);border-radius:6px"></canvas>'); add(cv); T.push(() => { if (n % 4 === 0) { recR.cv = cv; recR.draw(); } }); add(ioRow(['X30', 'X31', 'X32', 'X33', 'X34', 'X35', 'Y30', 'Y32', 'Y34', 'Y35'])); now(); add(menu([mSample('robot'), mSample('demo'), mTerm(11), mTerm(13)]));
  }
  if (id === 'pp') {
    lead('2本のシリンダと吸着パッドで、ワークを左から右へ運びます。電磁弁には、手で押せるボタンが付いています。');
    h3('弁を手で押す'); const j = el('<div class="jog">' + [[16, '前進', 'Y20'], [17, '下降', 'Y21'], [18, '吸着', 'Y22']].map(([f, t, y]) => `<button type="button" data-f="${f}">${t}<br>${y}</button>`).join('') + '</div>'); $$('button', j).forEach(q => { const f = q.dataset.f; q.onclick = () => { SND.wake(); SND.air(); if (sim.fy[f]) delete sim.fy[f]; else sim.fy[f] = 1; q.classList.toggle('dn', !!sim.fy[f]); }; q.classList.toggle('dn', !!sim.fy[f]); }); add(j); add(ioRow(['X20', 'X21', 'X22', 'X23', 'X24', 'X25', 'X26', 'Y20', 'Y21', 'Y22']));
    const r = el('<div class="row" style="margin-top:8px"><button type="button" class="btn sm"></button></div>'), sb = r.firstChild; const su = () => { sb.textContent = sim.plant.pp.stuck ? '引っかかりを直す' : '横軸を引っかける（故障の再現）'; }; sb.onclick = () => { sim.plant.pp.stuck = sim.plant.pp.stuck ? '' : 'h'; SND.thud(); su(); }; su(); add(r); now(); add(strip(['X0', 'X1', 'X2'])); add(menu([mSample('pp'), mSample('cyl'), mTerm(8), mTerm(10)]));
    v.off = () => { [16, 17, 18].forEach(f => delete sim.fy[f]); };
  }
  if (id === 'tank') {
    lead('水位は {D100} に0〜4000で入ります。弁を開けると水が抜け、ポンプの働きが試されます。'); const [c, u] = drain(); T.push(u); add(c); add(trend(v, T)); add(ioRow(['X40', 'X41', 'Y40', 'Y41'])); now(); add(menu([mSample('level'), mSample('pid'), mTerm(14)]));
  }
  if (id === 'pc') {
    lead('ラダーを書いて、PLCへ送る机です。'); add(menu([['ladder', 'いまのラダーを開く', ws.name, () => go('lad', { mon: 1 })], ['list', 'サンプルから選ぶ', 'すぐ動く見本が' + G.SAMPLES.filter(s => !s.hide).length + '本あります', () => go('smp')], ['play', '新しくつくる', '何もない状態から組みます', () => { openFree({ cols: 4, rungs: [emptyRung(4)] }); go('lad', {}); }], ...(S.d.free ? [['undo', '前回の続き', S.d.free.n, () => { openFree(unpack(S.d.free.p), S.d.free.n); go('lad', {}); }]] : []), ['save', '保存した回路', S.d.slots.length ? S.d.slots.length + '件' : 'まだありません', () => go('slots')]]));
  }
  v.tick = ms => { T.forEach(f => f(ms)); }; return v;
};
function drain() { const c = el('<div class="ctl"><label>排水の弁 <input type="range" min="0" max="70" step="5"><output></output></label></div>'), i = $('input', c), o = $('output', c); let k = -1; i.oninput = () => { sim.plant.tk.valve = i.value / 100; }; return [c, () => { const n = Math.round(sim.plant.tk.valve * 100); if (n === k) return; k = n; i.value = n; o.textContent = n + '%'; }]; }
function trend(v, T) { const w = el('<div><canvas style="width:100%;background:var(--plate);border-radius:6px"></canvas><div class="lg"><span class="a">水位</span><span class="b">ポンプ指令</span><span class="c">目標</span></div></div>'); let n = 400; T.push(ms => { if ((n += ms) < 400 || hist.t.length < 2) return; n = 0; const D = sim.plc.m.D; $('.c', w).hidden = !D[10]; G.CHART.trend(w.firstChild, hist, 50000, { h: 130, lines: [...(D[10] ? [{ k: 's', c: '--ink2', w: 1.2, dash: [5, 4] }] : []), { k: 'm', c: '--amber', w: 1.4 }, { k: 'l', c: '--pw', w: 2.5 }] }); }); return w; }
function record() {                      // チャート用の記録（10msごと）
  rec.sample(sim); recR.sample(sim); if (sim.ms % 200) return; const d = hist, D = sim.plc.m.D; d.t.push(sim.ms); d.l.push(sim.plant.tk.level); d.m.push(sim.plant.tk.pump * 100); d.s.push(D[10] ? D[10] / 40 : -9); if (d.t.length > 300) for (const q in d) d[q].shift();
}
/* 制御盤の機器の説明：カメラが寄り、その機器だけが明るく残る */
const part = k => go('part', { k }, { rep: cur.name === 'part' });
V.part = p => {
  const P = G.REF.PART, K = Object.keys(P), i = K.indexOf(p.k), q = P[p.k], v = page(0.46, 'cab/p_' + p.k); v.part = p.k;
  v.sc.innerHTML = head(q[0]) + `<p>${esc(q[1])}</p><div class="note" style="margin-top:10px"><b class="t">現場では</b>${esc(q[2])}</div>`;
  if (p.k === 'plc') v.sc.append(menu([['slow', 'PLCに寄って、スキャンを見る', '信号が伝わるようすを、スーパースローで見ます', () => go('plc')]]));
  const r = el(`<div class="pnav"><button type="button" class="btn sec">${icon('back')}<span></span></button><button type="button" class="btn sec"><span></span>${icon('next')}</button></div>`);
  [-1, 1].forEach((d, n) => { const k = K[(i + d + K.length) % K.length]; $('span', r.children[n]).textContent = P[k][0]; r.children[n].onclick = () => { SND.click(); part(k); }; }); v.sc.append(r); return v;
};

/* ラダーと操作板を持つ画面で、スーパースローを入り切りする。strip＝押しボタンの列、hold＝押しボタンの見た目 */
function slowBox(o) {
  let sl = null; const box = o.box;
  const entry = () => { box.innerHTML = `<button type="button" class="btn sm slb">${icon('slow')}スーパースローで見る</button>`; box.firstChild.onclick = () => { SND.wake(); SND.click(); on(); }; };
  const off = () => { if (!sl) return; sl.end(); sl = null; flow = null; if (o.entry) entry(); else box.textContent = ''; if (o.turn) o.turn(0); runBtn(); };
  const on = () => {
    if (!sim.plc.run) sim.plc.start(); if (o.turn) o.turn(1); const ld = o.lad(), body = o.body, area = () => body.getBoundingClientRect();
    sl = new Slow(box, { sim, lad: ld, after: record, off, hold: o.hold, clip: area, src: x => o.key(x) || (() => lab && lab.at(x)), dst: y => (o.key(y) || (() => lab && lab.at(y))),
      follow: e => { const a = area(), r = e.getBoundingClientRect(); let d = 0; if (r.bottom > a.bottom + 1) d = r.bottom - a.bottom + 8; if (r.top - d < a.top - 1) d = r.top - a.top - 8; if (d) body.scrollBy({ top: d, behavior: 'smooth' }); } }); flow = sl.f; runBtn();
  };
  if (o.entry) entry(); return { on, off, get active() { return !!sl; } };
}
/* PLCに寄って、スキャンを見る */
V.plc = p => {
  if (p.demo) openSample('hold'); view.innerHTML = `<div class="lhead"><h2>PLCのスキャン　${esc(ws.name)}</h2></div><p class="cap pad" style="margin:0 0 6px;padding-bottom:0;flex:none">LEDが点いている番号が、いまONの入出力です。</p><div class="lbody"></div><div class="lslow"></div>`;
  const body = $('.lbody', view), f = $('.lslow', view), box = el('<div></div>'), [sb, su] = strip(['X0', 'X1', 'X2', 'X3']), w = el('<div class="slw"></div>'); body.append(box); f.append(sb, w);
  const L = new Ladder(box, { compact: 1, scroll: body }); L.set(ws.prog); const key = x => $(`[data-pb="${x}"]`, sb);
  const S1 = slowBox({ box: w, body, lad: () => L, entry: 1, key: x => { const k = key(x); return k && k.firstChild; }, hold: (x, v) => { const k = key(x); if (k) k.classList.toggle('on', !!v); } }); S1.on();
  return { h: 0.7, cam: 'cab/plc', sc: body, tick() { su(); if (!flow) L.tick(sim.plc, sim.plc.run); }, off() { S1.off(); L.dispose(); } };
};

/* 断線の実験 */
V.wire = () => {
  const v = page(0.56, 'panel'); v.sc.innerHTML = head('断線の実験') + '<p class="lead0">停止ボタンの配線を2通りで試します。起動してから線を切り、そのあと停止を押してください。</p><div class="seg"><button type="button" data-w="hold">a接点で配線</button><button type="button" data-w="holdb">b接点で配線</button></div>';
  const [sb, su] = strip(['X0', 'X1']); v.sc.append(sb); const r = el('<div class="row"><button type="button" class="btn sm"></button></div>'), c = r.firstChild, m = el('<p class="cap msg" style="font-size:15px"></p>'), [io, iu] = ioRow(['X0', 'X1', 'Y10', 'Y0', 'Y1']), box = el('<div style="margin-top:8px"></div>'); v.sc.append(r, m, io, box); const L = new Ladder(box, {});
  const B = $$('.seg button', v.sc), set = id => { openSample(id); L.set(ws.prog); B.forEach(b => b.classList.toggle('on', b.dataset.w === id)); cu(); }, cu = () => { c.textContent = sim.plant.cut.X1 ? 'X1の線をつなぐ' : 'X1の線を切る'; }; B.forEach(b => { b.onclick = () => { SND.click(); set(b.dataset.w); }; }); c.onclick = () => { SND.relay(); sim.plant.cut.X1 = sim.plant.cut.X1 ? 0 : 1; sim.plant.sense(); cu(); }; set('hold'); let t0 = '';
  v.tick = () => { su(); iu(); L.tick(sim.plc, true); const run = sim.on('Y10'), cut = sim.plant.cut.X1, nc = sim.plant.opt.pb2nc, t = !cut ? (run ? 'コンベアが動いています。線を切ってみてください。' : '止まっています。まず起動 {X0} を押します。') : nc ? '線が切れたので、すぐ止まりました。直すまで起動もできません。故障に気づける、安全な側の止まり方です。' : run ? '線が切れたのに動き続けています。停止 {X1} を押しても止まりません。非常停止で動力を断つしかない、危険な状態です。' : '止まってはいますが、線が切れていることに誰も気づけません。このまま起動すると、止められなくなります。'; if (t !== t0) { t0 = t; m.innerHTML = rich(t); } };
  v.off = () => L.dispose(); return v;
};

/* ================= 3Dの手前の操作列 =================
   ラダーの画面を開いたまま、設備を動かす。書き込んで実行・入力のボタン・手動運転が1列に並び、PLCが止まっていても使える */
const FACE = { X0: ['起動', '#1c8a4c', '#fff'], X1: ['停止', '#cf2f25', '#fff'], X2: ['リセット', '#f0bd1a', '#17251f'], X3: ['予備', '#f4f1e6', '#17251f'] };
const MOVE = { line: [[8, '正転', 'Y10'], [9, '逆転', 'Y11'], [10, '排出', 'Y12']], robot: [[8, '正転', 'Y10']], pp: [[16, '前進', 'Y20', 1], [17, '下降', 'Y21', 1], [18, '吸着', 'Y22', 1]], tank: [[32, '給水', 'Y40']] };
function opsBar(M, o) {                  // o: go(), slow(), back()
  const st = ws.st, b = el('<div class="ops"></div>'), T = []; let list = '';
  const uses = () => (M ? M.ans + M.task : pack(ws.prog)), need = x => new RegExp(x + '(?!\\d)').test(uses());
  const key = (c, t, n, a) => { const k = el(`<button type="button" class="k ${c}" ${a || ''}><b>${t}</b><small>${n}</small></button>`); b.append(k); return k; };
  const tap = (k, f) => { k.onclick = () => { SND.wake(); SND.click(); byHand = performance.now(); f(); }; return k; }, hold = (k, f) => G.HOLD(k, v => { SND.wake(); SND.click(); byHand = performance.now(); f(v); });
  const lit = (k, f) => { let s = -1; T.push(() => { const v = f() ? 1 : 0; if (v !== s) { s = v; k.classList.toggle('on', !!v); } }); };
  const build = () => {
    b.textContent = ''; T.length = 0; let told = 0;
    const g = tap(key('go', '', ''), o.go); let gs = ''; T.push(() => { const r = sim.plc.run, s = r && ws.live ? 's' : r ? 'w' : 'g'; if (s === gs) return; gs = s; g.className = 'k go ' + s; g.innerHTML = icon(s === 's' ? 'stop' : 'play') + `<b>${{ s: '止める', w: '書き込む', g: '動かす' }[s]}</b>`; });
    const sl = tap(key('sl', '', ''), o.slow); sl.innerHTML = icon('slow') + '<b>スロー</b>'; lit(sl, () => flow);
    for (const x in FACE) if (M || ws.kind === 'sample' ? need(x) : 1) { const [t, c, i] = FACE[x], k = key('r', t, x, `data-x="${x}" style="--kc:${c};--ki:${i}"`); hold(k, v => { setX(x, v); if (v && !sim.plc.run && !told++) toast(ws.prog.rungs.every(G.PLC.rungEmpty) ? 'PLCは止まっています。回路を組んで「動かす」を押すと、ボタンに反応します' : 'PLCは止まっています。「動かす」を押すと、ラダーのとおりに動きます'); }); lit(k, () => sim.on(x)); }
    if ($$('.k.r[data-x]', b).length > 1 && !S.d.pcTip) { S.d.pcTip = 1; S.save(); setTimeout(() => toast('ボタンは、Shift＋クリックで押したままにできます。キーボードの 0〜3 でも押せます'), 900); }      // PC：同時押しのしかたを一度だけ伝える
    /* この向きの3Dでは見えないランプを、ここに出す（操作盤のランプと、ロボットの横の積層灯） */
    const lamps = () => [...new Set(uses().match(/\bY[0-7]\b/g) || [])].filter(y => st !== 'panel' || y > 'Y4').sort().forEach(y => { const k = el(`<span class="k lp" data-x="${y}" style="--kc:${G.UI.yc(y)}"><i></i><small>${y}</small></span>`); b.append(k); lit(k, () => sim.on(y)); }); if (M) lamps();
    if (need('X4')) { const k = tap(key('q', '', 'X4'), () => setX('X4', sim.plant.sel ? 0 : 1)); let z = -1; T.push(() => { const v = sim.plant.sel; if (v !== z) { z = v; k.firstChild.textContent = v ? '自動' : '手動'; k.classList.toggle('on', !!v); } }); }
    if (need('X5')) { const k = tap(key('q', '', 'X5'), () => setX('X5', sim.plant.door ? 0 : 1)); let z = -1; T.push(() => { const v = sim.plant.door; if (v !== z) { z = v; k.firstChild.textContent = v ? '扉 閉' : '扉 開'; } }); }
    if (need('X7') || !M) { const k = tap(key('r es', '非常', '停止'), () => { SND.thud(); sim.set('X7', sim.plant.es ? 1 : 0); }); lit(k, () => sim.plant.es); }
    if (M && M.bench) [...new Set(M.ans.match(/\bX[1-7]\d\b/g) || [])].forEach(x => { const k = key('q', G.IO.short(x), x, `data-x="${x}"`); hold(k, v => { if (flow) flow.input(x, v); else if (v) sim.set(x, 1); else delete sim.fx[dev(x).n]; }); lit(k, () => sim.on(x)); });
    if (st === 'line' || st === 'robot') { tap(key('q fd', '良品', '流す', 'style="--kc:#2b6fd6;--ki:#fff"'), () => sim.plant.feedOne(0)); if (!M || need('X13') || need('Y12')) tap(key('q fd', '不良品', '流す', 'style="--kc:#c9453b;--ki:#fff"'), () => sim.plant.feedOne(1)); }
    for (const [n, t, y, stay] of MOVE[st] || []) { const k = key('q mv', t, y), f = v => { if (v) { sim.fy[n] = 1; (st === 'pp' ? SND.air : SND.relay)(); } else delete sim.fy[n]; }; if (stay) tap(k, () => f(!sim.fy[n])); else hold(k, f); lit(k, () => sim.outputs()[n]); }
    if (st === 'tank') { const k = tap(key('q mv', '排水', ''), () => { const t = sim.plant.tk; t.valve = t.valve > 0.5 ? 0 : t.valve > 0.1 ? 0.7 : 0.35; }); let z = -1; T.push(() => { const v = Math.round(sim.plant.tk.valve * 100); if (v !== z) { z = v; k.lastChild.textContent = v + '%'; } }); }
    if (st === 'robot') { tap(key('q mv', '積む', '1個'), () => { const P = sim.plant, n = P.pallet.slots.findIndex(q => !q); if (P.rb.err) P.robotReset(); else if (P.rb.busy) toast('いまの動作が終わるまで待ってください'); else if (!P.parts.some(w => w.where === 'belt' && Math.abs(w.s - 2.27) < 0.03)) toast('終端にワークがありません。「良品」を流し、「正転」で終端まで運びます'); else P.start(0, n < 0 ? 6 : n); }); }
    if (!M) lamps(); tap(key('q mv', icon('loop'), '戻す', 'aria-label="設備を最初の状態に戻す"'), o.back);
  };
  build(); list = Object.keys(FACE).concat('X4', 'X5', 'X7').filter(need).join();
  return { el: b, tick() { T.forEach(f => f()); }, sync() { const l = Object.keys(FACE).concat('X4', 'X5', 'X7').filter(need).join(); if (l !== list) { list = l; build(); } }, key: x => $(`[data-x="${x}"]`, b), hold: (x, v) => { const k = $(`[data-x="${x}"]`, b); if (k) k.classList.toggle('dn', !!v); if (!v && dev(x).n > 7) delete sim.fx[dev(x).n]; } };
}

/* ================= ラダー画面 ================= */
V.lad = p => {
  const M = ws.kind === 'mission' ? ws.m : null; let edit = !p.mon, v = { h: p.h || 0.7, cam: ws.st + '/lad', p, ops: 1 };
  view.innerHTML = `<div class="lhead"><h2>${esc(ws.name)}</h2><span class="chip"></span><button type="button" class="ic" data-a="more" aria-label="メニュー">${icon('more')}</button></div>${M ? `<div class="task" tabindex="0" role="button" aria-expanded="true"></div>` : ''}<div class="ctrl pad" style="padding-bottom:0"></div><div class="lbody"><div class="ld"></div></div><div class="pal" hidden></div><div class="lslow" hidden></div><div class="lfoot"></div>`;
  const chip = $('.chip', view), ctrl = $('.ctrl', view), body = $('.lbody', view), foot = $('.lfoot', view), task = $('.task', view); v.sc = body; const T = []; let L, sel = null, fold = () => {};
  if (task) {
    task.innerHTML = rich(M.task);
    fold = f => { task.classList.toggle('min', f); const m = task.classList.contains('min'), w = task.clientWidth - 40; task.setAttribute('aria-expanded', !m); $$('.tb', task).forEach(t => { t.style.visibility = m && t.offsetLeft + t.offsetWidth > w ? 'hidden' : ''; }); };
    task.onclick = () => fold(); task.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fold(); } }; if (p.mon) fold(true);
  }
  const pal = new Palette($('.pal', view), { prog: () => ws.prog, devs: M ? M.dv : null, more: devPool(), cm: s => (ws.prog.cm && ws.prog.cm[s]) || G.IO.short(s), push: () => { ws.undo.push(pack(ws.prog)); if (ws.undo.length > 60) ws.undo.shift(); ws.redo = []; }, changed: i => { touched(); L.errs = L.errs.filter(e => e.rung !== i); L.redraw(i); }, hist: () => [ws.undo.length, ws.redo.length], close: () => L.select(null), undo: u => (u ? undo('undo', 'redo') : undo('redo', 'undo')), advance: s => { const n = { i: s.i, r: s.r, c: Math.min(ws.prog.cols, s.c + 1) }; if (s.r > 0) return pal.draw(); L.select(n); } });
  const touched = () => { if (ws.live) { ws.live = false; } if (ws.kind === 'sample') { ws.kind = 'free'; ws.id = 'free'; ws.name += '（改造）'; $('h2', view).textContent = ws.name; } keep(); bar(); ops.sync(); };
  const mk = () => { SL.off(); if (L) L.dispose(); const d = el('<div class="ld"></div>'); body.replaceChildren(d); L = new Ladder(d, { edit, led: 1, scroll: body, tapX: edit ? null : tapX, onSel: s => { if (s) SL.off(); if (s && !sel && task && !wide) fold(true); sel = s; pal.show(s); foot.hidden = !!s; }, onAct: act }); L.sel = null; L.set(ws.prog); if (ws.errs && ws.errs.length && edit) L.setErrs(ws.errs); pal.show(null); foot.hidden = false; };
  const tapX = d => { const k = dev(d); if (k.k !== 'X') return; SND.wake(); SND.click(); if (k.n < 4) { setX(d, 1); setTimeout(() => setX(d, 0), 250); } else if (k.n === 4 || k.n === 5 || k.n === 7) sim.set(d, sim.on(d) ? 0 : 1); else { const n = sim.on(d) ? 0 : 1; sim.fx[k.n] = n; toast(`{${d}} を強制${n ? 'ON' : 'OFF'}にしました。解除は監視画面から`); } };
  /* この画面のまま、書き込んで動かす。課題では、何度でも同じ条件で試せるように、設備を最初の状態へ戻してから始める */
  const start = () => {
    const slow = SL.active; if (M && !check(ws.prog).some(x => x.level === 'error')) newSim(copyOpt(ws.plant));
    if (!write()) { if (ws.errs.length) { if (!edit) mode(true); L.setErrs(ws.errs); const f = ws.errs.find(x => x.level === 'error'); if (f) L.reveal(f.rung); } return false; }
    if (sel) L.select(null); if (M) fold(true); bar(); if (slow) SL.on(); else toast(M ? '設備を最初の状態に戻して、動かしています' : 'PLCへ書き込み、RUNにしました'); return true;
  };
  const halt = () => { SL.off(); sim.plc.stop(); SND.relay(); runBtn(); bar(); };
  const reset = () => { const r = ws.live && sim.plc.run, slow = SL.active; newSim(copyOpt(ws.plant)); ws.live = false; if (r) write(true); runBtn(); bar(); if (r && slow) SL.on(); toast('設備を、最初の状態に戻しました'); };
  const SL = slowBox({ box: $('.lslow', view), body, lad: () => L, key: x => ops.key(x), hold: (x, f) => ops.hold(x, f), turn: f => { $('.lslow', view).hidden = !f; foot.hidden = !!f; if (task) task.hidden = !!f; } });
  const ops = opsBar(M, { go: () => (ws.live && sim.plc.run ? halt() : start()), slow: () => { if (SL.active) return SL.off(); if (!(ws.live && sim.plc.run) && !start()) return; if (sel) L.select(null); SL.on(); }, back: reset });
  v.flip = () => { sim.plc.run ? halt() : start(); }; if (lab) $('#ops').replaceChildren(ops.el);
  const act = (a, i, t) => { if (a === 'add') { pal.o.push(); ws.prog.rungs.push(emptyRung(ws.prog.cols)); touched(); L.sel = null; L.draw(); L.select({ i, r: 0, c: 0 }); L.reveal(i); } if (a === 'menu') rungMenu(i); if (a === 'note') noteOf(i); };
  const re = i => { touched(); L.sel = null; L.draw(); pal.show(null); foot.hidden = false; if (i != null) L.reveal(i); };
  function rungMenu(i) { modal(`<h2>回路${i + 1}</h2><div class="menu">${[['up', '上に回路を入れる'], ['dn', '下に回路を入れる'], ['cp', '複製する'], ['mu', '1つ上へ'], ['md', '1つ下へ'], ['nt', 'コメントを書く'], ['rm', 'この回路を削除']].map(([k, t]) => `<button type="button" data-m="${k}" style="grid-template-columns:1fr">${t}</button>`).join('')}</div>`, b => { $$('[data-m]', b).forEach(q => { q.onclick = () => { const k = q.dataset.m, R = ws.prog.rungs; modal(); if (k === 'nt') return noteOf(i); pal.o.push(); let j = i; if (k === 'up') EDIT.insert(ws.prog, i); if (k === 'dn') EDIT.insert(ws.prog, j = i + 1); if (k === 'cp') R.splice(j = i + 1, 0, clone(R[i])); if (k === 'mu') j = EDIT.move(ws.prog, i, -1); if (k === 'md') j = EDIT.move(ws.prog, i, 1); if (k === 'rm') { EDIT.remove(ws.prog, i); j = null; } re(j); }; }); }); }
  function noteOf(i) { modal(`<h2>回路${i + 1}のコメント</h2><input type="text" id="note" maxlength="60" placeholder="この回路がしていること"><div class="row"><button type="button" class="btn sec" data-close>やめる</button><button type="button" class="btn" id="noteok">決める</button></div>`, b => { const t = $('#note', b); t.value = ws.prog.rungs[i].note || ''; t.focus(); $('#noteok', b).onclick = () => { pal.o.push(); ws.prog.rungs[i].note = t.value.trim(); modal(); touched(); L.redraw(i); }; }); }
  const undo = (a, b) => { if (!ws[a].length) return; ws[b].push(pack(ws.prog)); ws.prog = unpack(ws[a].pop()); L.p = ws.prog; const q = sel, R = ws.prog.rungs; re(); if (q && R[q.i]) L.select({ i: q.i, r: Math.min(q.r, R[q.i].rows.length), c: Math.min(q.c, ws.prog.cols) }); };
  function bar() {
    const run = sim.plc.run && ws.live; chip.className = 'chip ' + (run ? 'run' : ws.live ? '' : 'mod'); chip.textContent = run ? '運転中' : ws.live ? 'STOP' : edit ? '未書込み' : '未書込み';
    if (edit) { foot.innerHTML = `<button type="button" class="ic" data-a="undo" aria-label="元に戻す" ${ws.undo.length ? '' : 'disabled'}>${icon('undo')}</button><button type="button" class="ic" data-a="redo" aria-label="やり直す" ${ws.redo.length ? '' : 'disabled'}>${icon('redo')}</button>${M ? '<button type="button" class="btn sec" data-a="hint">ヒント</button><button type="button" class="btn" data-a="judge">判定</button>' : '<button type="button" class="btn sec" data-a="chk">チェック</button><button type="button" class="btn" data-a="run">書き込んで実行</button>'}`; }
    else foot.innerHTML = `<button type="button" class="btn sec" data-a="edit">編集する</button>${M ? '<button type="button" class="btn" data-a="judge">判定</button>' : '<button type="button" class="btn sec" data-a="mon">監視画面</button>'}`;
  }
  function mode(e) {
    edit = e; v.p = Object.assign({}, p, { mon: !e }); ctrl.textContent = ''; T.length = 0; if (!lab) ctrl.append(ops.el);
    if (ws.st === 'tank') { const t = trend(v, T); ctrl.append(t); T.push(() => { t.hidden = edit && !(ws.live && sim.plc.run); }); }      // 水位の動きは、動かしている間だけ出す
    if (!e && ws.desc) ctrl.append(el(`<p class="cap" style="margin:0 0 6px">${rich(ws.desc)}</p>`));
    mk(); bar();
  }
  view.onclick = e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const a = b.dataset.a; SND.wake(); SND.click(); if (a === 'undo') undo('undo', 'redo'); if (a === 'redo') undo('redo', 'undo'); if (a === 'edit') mode(true); if (a === 'mon') go('mon'); if (a === 'more') more(); if (a === 'hint') hint(); if (a === 'judge') judge(); if (a === 'chk') { const e = check(ws.prog); ws.errs = e; L.setErrs(e); toast(e.length ? `回路${e[0].rung + 1}：${e[0].msg}${e.length > 1 ? `（ほか${e.length - 1}件）` : ''}` : '問題は見つかりませんでした', e.length); if (e.length) L.reveal(e[0].rung); } if (a === 'run') start(); };
  let hn = 0; function hint() { const H = M.hint, f = S.mis(M.id); hn = Math.min(H.length, hn + 1); modal(`<h2>ヒント</h2><ol style="padding-left:1.4em">${H.slice(0, hn).map(t => `<li style="margin-bottom:8px">${rich(t)}</li>`).join('')}</ol><div class="row">${hn < H.length ? '<button type="button" class="btn sec" id="hm">次のヒント</button>' : '<button type="button" class="btn sec" id="ans">模範解答を見る</button>'}<button type="button" class="btn" data-close>回路に戻る</button></div>`, b => { const n = $('#hm', b), a = $('#ans', b); if (n) n.onclick = hint; if (a) a.onclick = answer; }); }
  function answer() { modal(`<h2>模範解答</h2><div class="ansl"></div><div class="why" style="margin-top:10px">${rich(M.why)}</div><div class="row"><button type="button" class="btn sec" id="use">この回路を使う</button><button type="button" class="btn" data-close>閉じる</button></div>`, b => { const q = new Ladder($('.ansl', b), {}); q.set(fromIL(M.ans, ws.prog.cols)); $('#use', b).onclick = () => { pal.o.push(); ws.prog = fromIL(M.ans, 4); modal(); mode(true); touched(); }; }); }
  function judge() {
    const r = G.SIM.judge(M, ws.prog); ws.errs = r.errs; const tested = r.tests.length;
    if (r.pass) { const f = S.mis(M.id), first = !f.ok; f.ok = 1; S.save(); SND.good(); const t = passTerm(M.term), nx = M.term.m[M.term.m.indexOf(M) + 1]; modal(`<div class="stamp big pop">合格<em>${stampDate()}</em></div><h2 style="text-align:center">${rich(M.title)}</h2>${resultHtml(M, r)}<canvas></canvas><div class="why">${rich(M.why)}</div>${t ? `<p style="margin-top:12px;font-weight:700">Term ${M.term.n} を修了しました。</p>` : ''}<div class="row"><button type="button" class="btn sec" id="see">3Dで動かす</button><button type="button" class="btn" id="nx">${nx ? '次の実習へ' : qOk(M.term) ? '学習の一覧へ' : '確認テストへ'}</button></div>`, b => { resultChart($('canvas', b), M, r, pal.o.cm); $('#see', b).onclick = () => { modal(); start(); }; $('#nx', b).onclick = () => { modal(); if (nx) { openMission(nx); go('lad', {}, { rep: 1 }); } else if (qOk(M.term)) { stack = []; go('learn', {}, { rep: 1 }); } else { stack = stack.filter(s => s.name === 'learn'); go('term', { n: M.term.n, tab: 2 }, { rep: 1 }); } }; }); boardDraw(); }
    else { SND.bad(); const f = S.mis(M.id); f.ng = (f.ng || 0) + 1; S.save(); modal(`${tested ? '<h2>あと少し</h2>' : ''}${resultHtml(M, r)}${tested ? '<canvas></canvas>' : ''}<div class="row"><button type="button" class="btn sec" id="hh">ヒント</button><button type="button" class="btn" data-close>直す</button></div>`, b => { if (tested) resultChart($('canvas', b), M, r, pal.o.cm); $('#hh', b).onclick = hint; }); if (!edit) mode(true); if (r.errs.length) { L.setErrs(r.errs); L.reveal(r.errs[0].rung); } }
  }
  function more() {
    const I = [['ed', edit ? '監視に切り替える' : '編集に切り替える'], ...(M ? [['rs', '課題を最初の状態に戻す'], ['an', '模範解答を見る']] : [['sm', 'サンプルから選ぶ'], ['nw', '新しくつくる'], ['sv', '名前を付けて保存'], ['sl', '保存した回路']]), ['nm', '番号に名前を付ける'], ['cl', '横のマスを1つ増やす'], ['tx', 'テキストで書き出す・読み込む'], ['mo', '監視画面（入出力と数値）']];
    modal(`<h2>${esc(ws.name)}</h2><div class="menu">${I.map(([k, t]) => `<button type="button" data-m="${k}" style="grid-template-columns:1fr">${t}</button>`).join('')}</div>`, b => $$('[data-m]', b).forEach(q => { q.onclick = () => { const k = q.dataset.m; modal(); if (k === 'ed') mode(!edit); if (k === 'rs') { pal.o.push(); ws.prog = template(M); ws.errs = null; mode(true); touched(); } if (k === 'an') answer(); if (k === 'sm') go('smp'); if (k === 'nw') { openFree({ cols: 4, rungs: [emptyRung(4)] }); go('lad', {}, { rep: 1 }); } if (k === 'sv') saveAs(); if (k === 'sl') go('slots'); if (k === 'nm') names(); if (k === 'cl') { if (ws.prog.cols >= 10) return toast('横は10マスまでです。内部リレーMで2行に分けます'); pal.o.push(); widen(ws.prog, ws.prog.cols + 1); if (!edit) mode(true); re(); } if (k === 'tx') text(); if (k === 'mo') go('mon'); }; }));
  }
  function saveAs() { modal(`<h2>名前を付けて保存</h2><input type="text" id="sn" maxlength="40"><div class="row"><button type="button" class="btn sec" data-close>やめる</button><button type="button" class="btn" id="so">保存する</button></div>`, b => { const t = $('#sn', b); t.value = ws.name; t.select(); $('#so', b).onclick = () => { const n = t.value.trim() || '無題', d = new Date(); if (S.d.slots.length >= 30 && !S.d.slots.some(q => q.n === n)) return toast('保存できるのは30件までです。使わない回路を削除してから保存してください', 1); S.d.slots = [{ n, p: pack(ws.prog), t: `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`, st: ws.st }, ...S.d.slots.filter(s => s.n !== n)].slice(0, 30); S.save(); modal(); toast('保存しました：' + n); }; }); }
  function names() { const u = new Set(); ws.prog.rungs.forEach(r => r.rows.forEach(w => { w.cells.forEach(c => c && [c.d, c.a, c.b].forEach(x => x && u.add(x))); if (w.out && w.out.a) w.out.a.forEach(x => x && u.add(x)); })); const l = [...u].filter(x => /^(M|T|ST|C|D)\d/.test(x) && !/Z/.test(x)).sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : parseInt(a.replace(/\D/g, '')) - parseInt(b.replace(/\D/g, ''))); modal(`<h2>番号に名前を付ける</h2>${l.length ? l.map(x => `<div class="row" style="margin:0 0 8px;flex-wrap:nowrap"><span style="min-width:74px">${tube(x)}</span><input type="text" maxlength="12" data-n="${x}"></div>`).join('') : '<p>名前を付けられる番号が、まだ使われていません。</p>'}<div class="row"><button type="button" class="btn" id="ok">決める</button></div>`, b => { $$('[data-n]', b).forEach(i => { i.value = (ws.prog.cm && ws.prog.cm[i.dataset.n]) || G.IO.short(i.dataset.n); }); $('#ok', b).onclick = () => { const cm = {}; $$('[data-n]', b).forEach(i => { const t = i.value.trim(); if (t && t !== G.IO.short(i.dataset.n)) cm[i.dataset.n] = t; }); ws.prog.cm = cm; keep(); modal(); L.draw(); }; }); }
  function text() { modal(`<h2>テキストで書き出す・読み込む</h2><p class="cap">メモに貼って控えたり、ほかの人に渡したりできます。読み込むときは、貼り付けて「読み込む」を押します。</p><textarea id="tx" spellcheck="false"></textarea><div class="row"><button type="button" class="btn sec" id="cp">コピー</button><button type="button" class="btn" id="im">読み込む</button></div>`, b => { const t = $('#tx', b); t.value = pack(ws.prog); $('#cp', b).onclick = () => { t.select(); (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject()).then(() => toast('コピーしました'), () => toast('選択した文字を、Ctrl＋C でコピーしてください')); }; $('#im', b).onclick = () => { let q; try { const s = t.value.trim(); q = s[0] === '{' ? unpack(s) : fromIL(s, 4); } catch (e) { return toast('読み込めませんでした。' + e.message, 1); } pal.o.push(); ws.prog = q; modal(); mode(true); touched(); }; }); }
  const key = e => { if (!edit || !$('#modal').hidden || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); return undo('undo', 'redo'); } if ((e.ctrlKey || e.metaKey) && e.key === 'y') { e.preventDefault(); return undo('redo', 'undo'); } if (!sel) return; const n = ws.prog.cols, R = ws.prog.rungs, q = Object.assign({}, sel), mv = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[e.key]; if (mv) { e.preventDefault(); q.c = clamp(q.c + mv[1], 0, n); q.r += mv[0]; if (q.r < 0) { if (!q.i) return; q.i--; q.r = R[q.i].rows.length - 1; } else if (q.r > R[q.i].rows.length) { if (q.i + 1 >= R.length) return; q.i++; q.r = 0; } L.select(q); return L.reveal(q.i); } const k = { F5: 'NO', F6: 'NC', F7: 'OUT', F9: e.shiftKey ? 'V' : 'H', Delete: 'DEL', Backspace: 'DEL' }[e.key]; if (k) { e.preventDefault(); const b = $(`.pal [data-k="${k}"]`, view); if (b) b.click(); } if (e.key === 'Escape') L.select(null); };
  addEventListener('keydown', key);
  v.tick = ms => { T.forEach(f => f(ms)); ops.tick(); if (!flow) L.tick(sim.plc, ws.live && sim.plc.run, undefined, x => sim.on(x)); const r = sim.plc.run; if (v.r !== r) { v.r = r; bar(); } };
  v.off = () => { SL.off(); removeEventListener('keydown', key); view.onclick = null; L.dispose(); $('#ops').textContent = ''; sim.fx = {}; sim.fy = {}; };
  mode(edit); return v;
};
const devPool = () => { const st = { panel: 0, line: 1, pp: 2, robot: 3, tank: 4 }[ws.st] || 0; return Object.keys(G.IO.T).filter(k => { const d = dev(k); return (d.k === 'X' || d.k === 'Y') && Math.floor(d.n / 8) === st; }); };

/* サンプル・保存 */
V.smp = () => { const v = page(0.72, ws.st); v.sc.innerHTML = head('サンプル'); v.sc.append(menu(G.SAMPLES.filter(s => !s.hide).map(s => ['play', s.name, s.desc, () => runSample(s.id, { rep: 1 })]))); return v; };
V.slots = () => { const v = page(0.6, 'pc'); const dr = () => { v.sc.innerHTML = head('保存した回路') + (S.d.slots.length ? '' : '<p class="lead0">ラダー画面の「⋯」から、名前を付けて保存できます。</p>'); S.d.slots.forEach((s, i) => { const r = el(`<div class="row" style="flex-wrap:nowrap;margin-bottom:8px"><button type="button" class="btn sec" style="flex:1;text-align:left"><span></span><small style="display:block;font-weight:400;color:var(--ink2)">${esc(s.t)}</small></button><button type="button" class="btn sec">削除</button></div>`); $('span', r).textContent = s.n; r.children[0].onclick = () => { openFree(unpack(s.p), s.n); go('lad', { mon: 1 }, { rep: 1 }); }; r.children[1].onclick = () => modal(`<h2>「${esc(s.n)}」を削除しますか</h2><p>元に戻せません。</p><div class="row"><button type="button" class="btn sec" data-close>残す</button><button type="button" class="btn stop" id="dl">削除する</button></div>`, b => { $('#dl', b).onclick = () => { S.d.slots.splice(i, 1); S.save(); modal(); dr(); }; }); v.sc.append(r); }); }; dr(); return v; };

/* ================= 監視画面 ================= */
V.mon = () => {
  const v = page(0.72, ws.st); v.sc.classList.add('mon'); let tab = 0, T = [], L = null; v.sc.innerHTML = head('監視') + '<div class="seg"><button type="button">入出力</button><button type="button">チャート</button><button type="button">M・T・C</button><button type="button">D 数値</button></div><div class="bd"></div>'; const B = $$('.seg button', v.sc), bd = $('.bd', v.sc);
  const set = k => {
    tab = k; T = []; L = null; bd.textContent = ''; B.forEach((b, i) => b.classList.toggle('on', i === k));
    if (k === 0) { bd.append(el('<p class="cap">クリックすると強制ON → 強制OFF → 解除の順に切り替わります。実機では、人が離れていることを確かめてから行います。</p>'), (() => { const b = el('<div class="row" style="margin-top:6px"><button type="button" class="btn sm">強制をすべて解除</button></div>'); b.firstChild.onclick = () => { sim.fx = {}; sim.fy = {}; SND.relay(); }; return b; })()); G.IO.GROUPS.forEach(g => { bd.append(el(`<h3>${g.name}</h3>`)); for (const K of ['X', 'Y']) { const l = Object.keys(G.IO.T).filter(n => { const d = dev(n); return d.k === K && Math.floor(d.n / 8) * 8 === g.base; }); const m = el(`<div class="mg" style="margin-bottom:5px">${l.map(n => `<button type="button" data-n="${n}"><b>${n}</b>${esc(G.IO.short(n))}</button>`).join('')}</div>`); $$('button', m).forEach(b => { const d = dev(b.dataset.n), F = () => (K === 'X' ? sim.fx : sim.fy); let s = -1; b.onclick = () => { SND.relay(); const f = F(); if (f[d.n] === undefined) f[d.n] = 1; else if (f[d.n]) f[d.n] = 0; else delete f[d.n]; }; T.push(() => { const a = sim.on(b.dataset.n) ? 1 : 0, z = F()[d.n] !== undefined, q = a + (z ? 2 : 0); if (q !== s) { s = q; b.classList.toggle('on', !!a); b.classList.toggle('fz', z); } }); }); bd.append(m); } }); }
    if (k === 1) { const cv = el('<canvas style="width:100%;background:var(--plate);border-radius:6px;margin-top:10px"></canvas>'), [s, u] = strip(['X0', 'X1', 'X2', 'X3']); bd.append(cv, s, el(`<p class="cap">${esc(ws.name)}の主な信号です。右端が今、左端が12秒前。</p>`)); let n = 0; T.push(u, () => { if (++n % 3 === 0) { rec.cv = cv; rec.draw(); } }); }
    if (k === 2) { const u = used(/^(M|T|ST|C)\d/); bd.append(u.length ? list(u, T, s => /^M/.test(s) ? (sim.on(s) ? 'ON' : '・') : /^(T|ST)/.test(s) ? (sim.word(s) / 10).toFixed(1) + '秒' + (sim.on(s) ? ' ON' : '') : sim.word(s) + (sim.on(s) ? ' ON' : '')) : el('<p class="cap">このプログラムでは使っていません。</p>')); }
    if (k === 3) { const u = [...new Set([...used(/^(D|Z)\d/), 'D0', 'D1', 'D100', 'D110', 'D200'])].filter(x => !/Z\d$/.test(x) || /^Z/.test(x)), l = list(u, T, s => String(sim.word(s))); l.classList.add('tapv'); [...l.children].forEach((c, i) => { c.tabIndex = 0; c.setAttribute('role', 'button'); c.onclick = () => setWord(u[i]); }); bd.append(el('<p class="cap">値をクリックすると、書き換えられます（現在値変更）。プログラムが毎スキャン書いている番号は、すぐ元に戻ります。</p>'), l); }
  };
  const setWord = n => modal(`<h2>${n} の値を変える</h2><input type="number" id="wv" min="-32768" max="32767" inputmode="numeric" style="width:100%;height:48px;border-radius:7px;border:1.5px solid var(--line);background:var(--plate);padding:0 12px"><div class="row"><button type="button" class="btn sec" data-close>やめる</button><button type="button" class="btn" id="wk">書き込む</button></div>`, b => { const t = $('#wv', b); t.value = sim.word(n); t.select(); $('#wk', b).onclick = () => { const x = Math.round(+t.value); if (!(x >= -32768 && x <= 32767)) return toast('−32768〜32767の数を入れてください', 1); sim.plc.wr(dev(n), x); SND.relay(); modal(); }; });
  const used = re => { const u = new Set(); ws.prog.rungs.forEach(r => r.rows.forEach(w => { w.cells.forEach(c => c && [c.d, c.a, c.b].forEach(x => x && re.test(x) && u.add(x))); if (w.out && w.out.a) w.out.a.forEach(x => x && re.test(x) && u.add(x)); })); return [...u].sort((a, b) => a.replace(/\d.*/, '').localeCompare(b.replace(/\d.*/, '')) || parseInt(a.replace(/\D+/, '')) - parseInt(b.replace(/\D+/, ''))); };
  const list = (u, T, f) => { const d = el(`<div class="vt" style="margin-top:10px">${u.map(s => `<div>${s} <span style="color:var(--ink2)">${esc((ws.prog.cm && ws.prog.cm[s]) || G.IO.short(s))}</span><b></b></div>`).join('')}</div>`), b = $$('b', d); let n = 0; T.push(() => { if (n++ % 5) return; u.forEach((s, i) => { const t = f(s); if (b[i].textContent !== t) b[i].textContent = t; }); }); return d; };
  B.forEach((b, i) => { b.onclick = () => { SND.click(); set(i); }; }); set(0); v.tick = ms => T.forEach(f => f(ms)); return v;
};

/* ================= 学習 ================= */
const qOk = t => { const r = S.d.terms[t.n] || {}; return !!r.pass || r.quiz === t.q.length; }, mOk = m => !!(S.d.ms[m.id] && S.d.ms[m.id].ok);
const stampDate = s => { if (s) return s; const d = new Date(); return `'${String(d.getFullYear()).slice(2)}.${d.getMonth() + 1}.${d.getDate()}`; };
function passTerm(t) { const r = S.term(t.n); if (!r.pass && qOk(t) && t.m.every(m => m.ch || mOk(m))) { r.pass = stampDate(); S.save(); boardDraw(); return true; } return false; }
V.learn = () => {
  const v = page(1, 'board'), n = TM.filter(t => (S.d.terms[t.n] || {}).pass).length; v.sc.innerHTML = head('学習モード') + `<p class="lead0">読む・組む・テストで1ターム。全${TM.length}タームのうち、合格は${n}つです。どこからでも始められます。</p>`;
  for (const [g, d] of [['基礎', 'PLCの考え方と、基本の回路'], ['実践', '設備を動かすための型'], ['応用', 'ロボット・数値・ライン全体']]) { v.sc.append(el(`<div class="stage"><h3 style="margin:0">${g}編</h3><small>${d}</small></div>`)); const o = el('<ol class="terms"></ol>'); TM.filter(t => t.stage === g).forEach(t => { const r = S.d.terms[t.n] || {}, st = [r.read, t.m.every(m => m.ch || mOk(m)), qOk(t)]; const li = el(`<li><button type="button"><span class="n">${t.n}</span><span><b>${esc(t.title)}</b><small>${esc(t.sub)}</small></span>${r.pass ? `<span class="stamp">合格<em>${r.pass}</em></span>` : `<span class="pg" aria-label="読む・実習・テストの進み">${st.map(x => `<i class="${x ? 'on' : ''}"></i>`).join('')}</span>`}</button></li>`); li.firstChild.onclick = () => { SND.click(); go('term', { n: t.n }); }; o.append(li); }); v.sc.append(o); }
  return v;
};
V.term = p => {
  const t = TM[p.n - 1]; S.d.last = t.n; view.innerHTML = `<div class="lhead"><h2>Term ${t.n}　${esc(t.title)}</h2></div><div style="padding:0 12px 8px;flex:none"><div class="seg"><button type="button">読む</button><button type="button">実習</button><button type="button">テスト</button></div></div><div class="scroll pad"></div>`; const sc = $('.scroll', view), B = $$('.seg button', view), v = { h: 1, cam: 'board', sc }; let stage = null;
  const set = k => {
    p.tab = k; if (stage) { stage.dispose(); stage = null; } sc.textContent = ''; sc.scrollTop = 0; B.forEach((b, i) => b.classList.toggle('on', i === k));
    if (k === 0) { const r = el('<article class="les"></article>'); sc.append(r); stage = new Stage(sc); r.append(el(`<ul class="goals">${t.goals.map(g => `<li>${esc(g)}</li>`).join('')}</ul>`)); lesson(r, t.b, stage, (st, sm, m) => { if (m === 'scan') return go('plc', { demo: 1 }); if (m === 'wire') return go('wire'); if (m === 'valve') return go('st', { id: 'pp' }); sm ? runSample(sm) : go('lad', { mon: 1 }); }); const b = el('<button type="button" class="btn" style="width:100%;margin:10px 0 6px">実習へ進む</button>'); b.onclick = () => { S.term(t.n).read = 1; S.save(); set(1); }; r.append(b); }
    if (k === 1) { sc.append(el('<p class="lead0" style="margin-top:4px">自分でラダーを組みます。「判定」で、決められた操作を自動で試します。</p>')); const o = el('<div class="mis"></div>'); t.m.forEach(m => { const b = el(`<button type="button"><span><b>${m.ch ? 'チャレンジ　' : ''}${esc(m.title)}</b><small>${esc(m.task.replace(/[{}]|\*\*/g, ''))}</small></span>${mOk(m) ? '<span class="stamp">合格</span>' : `<span style="width:32px;margin:0 auto;color:var(--btn)">${icon('ladder')}</span>`}</button>`); b.onclick = () => { SND.click(); openMission(m); go('lad', {}); }; o.append(b); }); sc.append(o); }
    if (k === 2) quiz(sc, t);
  };
  B.forEach((b, i) => { b.onclick = () => { SND.click(); set(i); }; }); set(p.tab || 0); v.tick = ms => stage && stage.tick(ms); v.off = () => stage && stage.dispose(); return v;
};
function quiz(sc, t) {
  const ans = t.q.map(() => -1), bx = []; sc.append(el('<p class="lead0" style="margin-top:4px">全問正解で合格です。まちがえても、選び直せます。</p>')); let miss = 0;
  t.q.forEach((q, i) => { const b = el(`<div class="qz"><p><b>${i + 1}.</b> ${rich(q[0])}</p><div class="op">${q[1].map((c, k) => `<button type="button" data-k="${k}">${rich(c)}</button>`).join('')}</div><p class="ex" hidden>${rich(q[3])}</p></div>`); $$('[data-k]', b).forEach(o => { o.onclick = () => { if (ans[i] === q[2]) return; const k = +o.dataset.k; ans[i] = k; $$('[data-k]', b).forEach(x => x.classList.remove('ng')); if (k === q[2]) { o.classList.add('ok'); $('.ex', b).hidden = false; SND.relay(); } else { o.classList.add('ng'); miss++; SND.bad(); } const ok = ans.filter((a, j) => a === t.q[j][2]).length; const r = S.term(t.n); if (ok > (r.quiz || 0)) { r.quiz = ok; S.save(); } if (ok === t.q.length) done(); }; }); bx.push(b); sc.append(b); });
  function done() { const p = passTerm(t), r = S.term(t.n), rest = t.m.filter(m => !m.ch && !mOk(m)), nx = TM[t.n]; SND.good(); modal(`${r.pass ? `<div class="stamp big pop">合格<em>${r.pass}</em></div><h2 style="text-align:center">Term ${t.n} 修了</h2>` : '<h2>全問正解です</h2>'}<p>${miss ? `途中のまちがいは${miss}回でした。` : 'まちがいなしでした。'}${r.pass ? (nx ? `次は Term ${nx.n}「${esc(nx.title)}」です。` : 'これで全タームの最後まで来ました。') : `残りは実習「${esc(rest[0] ? rest[0].title : '')}」です。`}</p><div class="row"><button type="button" class="btn sec" data-close>解説を読み返す</button><button type="button" class="btn" id="nx">${r.pass ? (nx ? '次のタームへ' : '一覧へ') : '実習へ'}</button></div>`, b => { $('#nx', b).onclick = () => { modal(); if (!r.pass) go('term', { n: t.n, tab: 1 }, { rep: 1 }); else if (nx) go('term', { n: nx.n }, { rep: 1 }); else go('learn', {}, { rep: 1 }); }; }); }
}

/* ================= 資料棚 ================= */
V.ref = p => {
  const v = page(1, 'shelf'), R = G.REF; v.sc.classList.add('ref'); v.sc.innerHTML = '<div class="hd"><h2 class="plate">資料棚</h2><i class="sp"></i>' + (G.claude ? '<claude-comment></claude-comment><claude-share></claude-share>' : '') + '</div><div class="seg"><button type="button">命令</button><button type="button">用語</button><button type="button">入出力</button><button type="button">心得</button></div><input class="find" type="search" id="find" placeholder="探す言葉" aria-label="資料を探す"><div class="bd"></div>'; const B = $$('.seg button', v.sc), bd = $('.bd', v.sc), f = $('#find', v.sc); let k = p.tab || 0, Ls = [];
  const draw = () => { Ls.forEach(l => l.dispose()); Ls = []; bd.textContent = ''; p.tab = k; B.forEach((b, i) => b.classList.toggle('on', i === k)); const q = f.value.trim().toLowerCase(), hit = (...s) => !q || s.join(' ').toLowerCase().includes(q); let n = 0;
    if (k === 0) { R.CMD.filter(c => hit(c[0], c[1], c[2])).forEach(c => { n++; const e = el(`<div class="it"><h4>${c[0] ? `<code>${esc(c[0])}</code>` : ''}${esc(c[1])}</h4>${rich(c[2])}<div class="ld"></div></div>`); bd.append(e); const l = new Ladder($('.ld', e), { compact: 1 }); l.set(fromIL(c[3], 3)); Ls.push(l); }); if (!q) bd.append(el(`<table><thead><tr><th>特殊リレー</th><th>働き</th><th>FX互換の番号</th></tr></thead><tbody>${R.SPR.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`)); }
    if (k === 1) R.WORD.filter(w => hit(...w)).forEach(w => { n++; bd.append(el(`<div class="it"><h4>${esc(w[0])}</h4>${esc(w[1])}</div>`)); });
    if (k === 2) { const l = Object.entries(G.IO.T).filter(([a, b]) => hit(a, ...b)); n = l.length; if (n) bd.append(el(`<table><thead><tr><th>番号</th><th>名前</th><th>つながる物</th></tr></thead><tbody>${l.map(([a, b]) => `<tr><td>${tube(a)}</td><td>${esc(b[0])}</td><td>${esc(b[1])}</td></tr>`).join('')}</tbody></table>`)); }
    if (k === 3) { R.RULE.filter(w => hit(...w)).forEach(w => { n++; bd.append(el(`<div class="it"><h4>${esc(w[0])}</h4>${esc(w[1])}</div>`)); }); if (!q) bd.append(el(`<div class="src"><h3>この教材について</h3><p>学習用のシミュレーターです。実際の設備を設計・変更するときは、メーカーの取扱説明書と社内の安全基準に従ってください。</p>${G.APP_VERSION ? `<p>バージョン ${esc(G.APP_VERSION)}</p>` : ''}${G.APP_VERSION && !solo ? '<p>Safariの共有ボタンから「ホーム画面に追加」すると、全画面のアプリになり、電波がなくても使えます。記録は、追加する前のSafariとは別になります。</p>' : ''}<h3>確かめた資料</h3><ul>${R.SRC.map(([t, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join('')}</ul></div>`)); }
    if (!n) bd.append(el('<p class="lead0">見つかりませんでした。ほかの言葉か、別の見出しで探してください。</p>')); };
  B.forEach((b, i) => { b.onclick = () => { SND.click(); k = i; draw(); }; }); f.oninput = draw; draw(); v.off = () => Ls.forEach(l => l.dispose()); return v;
};

/* ================= 3Dの中の画面 ================= */
function boardDraw() {
  if (!lab) return; const s = lab.st.board.scr, g = s.g, F = '"Kosugi Maru","Hiragino Maru Gothic ProN",sans-serif'; g.fillStyle = '#fafbf7'; g.fillRect(0, 0, 1024, 576); g.textBaseline = 'middle'; g.fillStyle = '#1d4fa8'; g.font = '52px ' + F; g.textAlign = 'left'; g.fillText('学習モード', 40, 56); g.fillStyle = '#34423b'; g.font = '26px ' + F; g.textAlign = 'right'; g.fillText(`合格 ${TM.filter(t => (S.d.terms[t.n] || {}).pass).length} ／ ${TM.length}`, 984, 60); g.strokeStyle = '#1d4fa8'; g.lineWidth = 4; g.beginPath(); g.moveTo(40, 94); g.lineTo(984, 94); g.stroke();
  TM.forEach((t, i) => { const x = 40 + Math.floor(i / 5) * 320, y = 140 + (i % 5) * 86, r = S.d.terms[t.n] || {}; g.textAlign = 'left'; g.fillStyle = '#c5281f'; g.font = '40px ' + F; g.fillText(t.n, x, y); g.fillStyle = '#17231e'; let fs = 27; g.font = fs + 'px ' + F; const bt = t.bt || t.title; while (g.measureText(bt).width > 226 && fs > 15) g.font = --fs + 'px ' + F; g.fillText(bt, x + 56, y); if (r.pass) { g.save(); g.translate(x + 262, y); g.rotate(-0.18); g.strokeStyle = g.fillStyle = '#d7332a'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 30, 0, 7); g.stroke(); g.font = '24px ' + F; g.textAlign = 'center'; g.fillText('合格', 0, 1); g.restore(); } }); s.tex.needsUpdate = true; lab.need = true;
}
let scrT = 999, hmiK = '', metK = '', pcK = 3;
function screens(ms) {
  if ((scrT += ms) < 260) return; scrT = 0; const vw = cur.name === 'home' ? 'home' : (cur.cam || ''), N = document.documentElement.dataset.light === 'night', F = '"Kosugi Maru",sans-serif';
  if (vw === 'home' || vw === 'panel') { const err = sim.plant.rb.err || sim.on('Y5') || sim.on('M90'), P = sim.plant, run = sim.plc.run && (sim.on('Y10') || P.rb.busy || sim.on('M1') || sim.on('Y20')), t = !sim.plc.run ? 'PLC 停止中' : P.es ? '非常停止' : err ? '異常' : run ? '運転中' : '停止中', d0 = sim.word('D0'), k = [t, d0, sim.word('D1'), sim.word('D200'), P.rejected.ng].join(); if (k !== hmiK) { hmiK = k; const h = lab.st.panel.hmi, g = h.g; g.fillStyle = '#12302a'; g.fillRect(0, 0, 384, 240); g.fillStyle = t === '運転中' ? '#1f9d5b' : t === '異常' || t === '非常停止' ? '#cf2f25' : '#4d625a'; g.fillRect(0, 0, 384, 58); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = '32px ' + F; g.fillText(t, 18, 31); g.font = '20px ' + F; g.fillStyle = '#a9c9bb'; g.fillText('生産数 D0', 18, 88); g.fillText('不良 排出', 218, 88); g.fillText('D1', 18, 192); g.fillText('置き位置 D200', 218, 192); g.fillStyle = '#fff'; g.font = '54px ' + F; g.fillText(d0, 18, 138); g.fillStyle = '#ffd21f'; g.fillText(P.rejected.ng, 218, 138); g.fillStyle = '#fff'; g.font = '26px ' + F; g.fillText(sim.word('D1'), 60, 192); g.fillText(sim.word('D200'), 218, 220); h.tex.needsUpdate = true; lab.need = true; } }
  if (vw === 'home' || vw === 'tank') { const t = sim.plant.tk.level.toFixed(1); if (t !== metK) { metK = t; const m = lab.st.tank.meter, g = m.g; g.fillStyle = '#0d1614'; g.fillRect(0, 0, 160, 60); g.fillStyle = '#ff5a3c'; g.font = '700 46px "BIZ UDPGothic",monospace'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(t, 148, 32); m.tex.needsUpdate = true; lab.need = true; } }
  if (vw === 'pc' || (vw === 'home' && ++pcK % 4 === 0)) { const s = lab.st.pc.scr; thumb(s.g, 640, 384, ws.prog, ws.live ? sim.plc : null, { bg: N ? '#16332b' : '#fbfbf7', bar: '#1c6650', bt: '#fff', ln: N ? '#b9cfc4' : '#42534b', on: N ? '#7cc0ff' : '#1263d6', title: ws.name }); s.tex.needsUpdate = true; lab.need = true; }
}

/* ================= 3Dへのタッチ ================= */
/* ================= PC：押したまま・数字キー ================= */
let lockT = 0;
const lockSay = v => { if (v && !lockT++) toast('押したままにしました。もう一度クリックすると離れます'); };
G.HOLD.onlock = (b, v) => lockSay(v);
/* 数字キー 0〜3 で、X0〜X3 の押しボタンを押す。キーは同時に押せる */
function pcKeys() {
  const KD = new Map(), mid = q => { const r = q.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth ? Math.abs(r.top + r.height / 2 - innerHeight / 2) : -1; };
  /* 押すボタン：操作板にあればそれ。なければ、いま見えている図のうち、画面のまん中にいちばん近いもの */
  const pick = n => { const L = [...document.querySelectorAll(`.k[data-x="X${n}"],[data-pb="X${n}"]`)].filter(q => q._hold && q.offsetParent && mid(q) >= 0); return L.find(q => q.classList.contains('k')) || L.sort((a, b) => mid(a) - mid(b))[0]; };
  document.addEventListener('keydown', e => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !/^[0-7]$/.test(e.key) || KD.has(e.key) || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || !$('#modal').hidden) return; const b = pick(e.key); if (!b) return; e.preventDefault(); KD.set(e.key, b); b._hold.down(); });
  document.addEventListener('keyup', e => { const b = KD.get(e.key); if (!b) return; KD.delete(e.key); b._hold.up(); });
  addEventListener('blur', () => { KD.forEach(b => b._hold.up()); KD.clear(); });
}
function touch3d() {
  const cv = $('#gl'), P = new Map(); let press = null, moved = 0, t0 = 0, d0 = 0, cx = 0, cy = 0;
  const doAct = (st, a, on) => {
    const p = sim.plant; if (/^pb/.test(a)) { setX('X' + a[2], on); if (on) SND.click(); return true; }
    if (/^jog/.test(a)) { const f = +a.slice(3); byHand = performance.now(); if (on) { sim.fy[f] = 1; SND.relay(); } else delete sim.fy[f]; return true; }
    if (/^valve/.test(a)) { const f = 16 + +a[5]; if (on) { sim.fy[f] = 1; SND.air(); } else delete sim.fy[f]; return true; }
    if (!on) return false; byHand = performance.now();
    if (a === 'sel') sim.set('X4', p.sel ? 0 : 1); if (a === 'es') { sim.set('X7', p.es ? 1 : 0); SND.thud(); toast(p.es ? '非常停止。安全回路が動力を断ちました' : '非常停止を戻しました。起動するまで動きません'); } if (a === 'feed') p.feedOne(0); if (a === 'door') { sim.set('X5', p.door ? 0 : 1); toast(p.door ? '扉を閉めました' : '扉を開けました。ロボットとコンベアの動力が切れます'); } if (a === 'drain') { p.tk.valve = p.tk.valve > 0.5 ? 0 : p.tk.valve > 0.1 ? 0.7 : 0.35; toast(`排水の弁：${Math.round(p.tk.valve * 100)}%`); } if (/^part:/.test(a) && cur.name !== 'plc') part(a.slice(5)); SND.click(); return true;
  };
  cv.addEventListener('pointerdown', e => { SND.wake(); P.set(e.pointerId, [e.clientX, e.clientY]); try { cv.setPointerCapture(e.pointerId); } catch (_) {} if (P.size === 1) { moved = 0; t0 = performance.now(); press = null; const h = cur.name !== 'home' ? lab.pick(e.clientX, e.clientY) : null; if (h && h.act && /^pb/.test(h.act) && lock3(h, e)) { moved = 99; return; } if (h && h.act && /^(pb|valve|jog)/.test(h.act)) { press = h; doAct(h.station, h.act, 1); } } else { const a = [...P.values()]; d0 = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); cx = (a[0][0] + a[1][0]) / 2; cy = (a[0][1] + a[1][1]) / 2; moved = 99; } });
  cv.addEventListener('pointermove', e => { const q = P.get(e.pointerId); if (!q) { if (e.pointerType === 'mouse') { const h = lab.pick(e.clientX, e.clientY); cv.style.cursor = h && (cur.name === 'home' || h.act) ? 'pointer' : 'grab'; lab.setHover(cur.name === 'home' && h ? h.station : null); } return; } const dx = e.clientX - q[0], dy = e.clientY - q[1]; q[0] = e.clientX; q[1] = e.clientY; if (press) return; if (P.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved > 9) { if (e.buttons & 6) lab.pan(dx, dy); else lab.orbit(dx, dy); } } else if (P.size === 2) { const a = [...P.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]), x = (a[0][0] + a[1][0]) / 2, y = (a[0][1] + a[1][1]) / 2; if (d0) lab.zoom(d0 / d); lab.pan(x - cx, y - cy); d0 = d; cx = x; cy = y; } });
  const up = e => { if (!P.delete(e.pointerId)) return; if (press) { doAct(press.station, press.act, 0); press = null; return; } if (P.size === 0 && !(e.button > 0) && moved < 10 && performance.now() - t0 < 600 && e.type === 'pointerup') { const h = lab.pick(e.clientX, e.clientY); if (!h) return; if (cur.name === 'home') enter(h.station); else if (h.act) doAct(h.station, h.act, 1); } };
  /* PC：3Dの押しボタンを押したままにする。操作板に同じボタンがあれば、そちらと一緒に動かす */
  const L3 = new Set(), lock3 = (h, e) => { const x = 'X' + h.act[2], k = [...document.querySelectorAll(`.k[data-x="${x}"]`)].find(q => q._hold), on = L3.has(h.act); if (k) { if (!(e.shiftKey || e.button === 2) && !k._hold.locked()) return false; k._hold.toggle(); return true; } if (!(e.shiftKey || e.button === 2) && !on) return false; if (on) { L3.delete(h.act); doAct(h.station, h.act, 0); } else { L3.add(h.act); doAct(h.station, h.act, 1); } lockSay(!on); return true; };
  const free0 = G.HOLD.free; G.HOLD.free = () => { free0(); L3.forEach(a => setX('X' + a[2], 0)); L3.clear(); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('wheel', e => { e.preventDefault(); lab.zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  const pins = $('#pins'); for (const id in NAME) { const b = el(`<button type="button" class="pin plate" data-id="${id}">${NAME[id]}</button>`); b.onclick = () => enter(id); pins.append(b); } pinE = $$('.pin', pins).map(b => [b, b.dataset.id, 0]);
}
let pinE = [], pinK = '';
function pins() { const c = lab.cur, k = [c.az, c.el, c.d, c.t.x, c.t.z, lab.W, lab.H].map(v => v.toFixed(2)).join(); if (k === pinK) return; pinK = k; for (const q of pinE) { const [x, y] = lab.screenOf(q[1]), w = q[2] || (q[2] = q[0].offsetWidth); q[0].style.transform = `translate(${clamp(x - w / 2, 4, lab.W - w - 4).toFixed(1)}px,${clamp(y - 30, 56, lab.H - 130).toFixed(1)}px)`; } }

/* ================= 毎フレーム ================= */
let last = 0, secT = 0, fpsN = 0, fpsT = 0, drew = false;
function frame(t) {
  requestAnimationFrame(frame); const gap = t - last, dt = Math.min(60, gap || 16); last = t; if (document.hidden) return; advance(dt); if (cur.tick) cur.tick(dt);
  if (lab && !covered) { lab.stepCam(dt / 1000); lab.sync(sim, dt); screens(dt); const draw = lab.need; if (draw) { lab.render(); if (drew && gap < 250) { fpsN++; fpsT += gap; } } drew = draw; if (cur.name === 'home') pins();
    if (fpsN >= 120) { if (fpsN / fpsT * 1000 < 22 && lab.dpr > 1) { lab.dpr = Math.max(1, lab.dpr - 0.25); lab.size(lab.cutv); } fpsN = 0; fpsT = 0; }      // 続けて描いたコマの間隔だけで測る。省電力の30コマでは下げない
    if ((secT += dt) > 5000) { secT = 0; lab.room.tickClock(); lab.need = true; } }
}
function advance(dt) {
  if (flow) flow.tick(dt); else { acc += dt; let n = 0; while (acc >= 10 && n < 12) { acc -= 10; n++; sim.step(); record(); tapOff.forEach((t, x) => { if (sim.ms >= t) { tapOff.delete(x); sim.set(x, 0); } }); } if (n >= 12) acc = 0; }
  const Y = sim.outputs(); let ch = 0, air = 0; for (let i = 0; i < 40; i++) if (Y[i] !== lastY[i]) { lastY[i] = Y[i]; if (i === 10 || i === 11 || (i > 15 && i < 19)) air = 1; else if (i !== 4) ch = 1; } if (ch) SND.relay(); if (air) SND.air(); const still = flow && flow.mode === 'play'; SND.run(still ? 0 : sim.plant.v, still ? 0 : sim.plant.rb.speed, !still && Y[4]);
  const ev = sim.plant.events; if (ev.length > evN) { const e = ev[ev.length - 1]; if (cur.name !== 'home' && !covered && !(ws.kind === 'mission' && !ws.live && performance.now() - byHand > 2500)) { toast(e.msg, e.type === 'error'); if (e.type === 'error') SND.bad(); } } evN = ev.length; if (sim.plc.err && !sim.told) { sim.told = 1; toast(sim.plc.err, 1); runBtn(); }
}

/* ================= はじまり ================= */
function start() {
  const bar = $('#bootbar'); bar.style.width = '70%';
  $('#back').onclick = () => { SND.click(); back(); }; $('#run').onclick = () => { SND.wake(); if (cur.flip) return cur.flip(); SND.relay(); endSlow(); if (sim.plc.run) sim.plc.stop(); else { if (!ws.live && !write()) return; if (!sim.plc.run) sim.plc.start(); } runBtn(); toast(sim.plc.run ? 'PLCをRUNにしました' : 'PLCをSTOPにしました。出力はすべてOFFです'); };
  const snd = () => { $('#snd').innerHTML = icon(S.d.set.snd ? 'snd' : 'mute'); $('#snd').setAttribute('aria-label', S.d.set.snd ? '音を消す' : '音を出す'); }; $('#snd').onclick = () => { S.d.set.snd = S.d.set.snd ? 0 : 1; SND.set(!!S.d.set.snd); SND.wake(); S.save(); snd(); SND.click(); }; SND.set(!!S.d.set.snd); snd();
  try { lab = new G.Lab($('#gl')); } catch (e) { console.warn(e); lab = null; $('#gl').hidden = true; }
  theme(); new MutationObserver(theme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', theme);
  demo(47600);
  if (lab) { touch3d(); lab.resize(innerWidth, innerHeight); boardDraw(); } show('home', {}); if (lab) { const c = lab.spec('home'); Object.assign(lab.cur, c, { t: c.t.clone(), el: c.el + 16, az: c.az - 20, d: c.d * 1.35 }); lab.goal = null; lab.go('home'); if (lab.goal) lab.goal.T = 1.5; }
  addEventListener('resize', () => { pinE.forEach(q => { q[2] = 0; }); layout(); }); document.addEventListener('contextmenu', e => { if (e.target.closest('#gl,.pb,.jog')) e.preventDefault(); }); document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('#modal').hidden) modal(); else if (cur.name !== 'home' && !(cur.name === 'lad' && $('.pal:not([hidden])'))) back(); } });
  if (document.fonts && document.fonts.load) {       // 文字の形が届いたら、3Dの銘板と画面を描き直す
    const fc = $('#fcss'), css = new Promise(r => { if (!fc || fc.media === 'all') return r(); fc.addEventListener('load', () => setTimeout(r, 0)); fc.addEventListener('error', r); });
    css.then(() => Promise.all(['32px "Kosugi Maru"', '16px "BIZ UDPGothic"', '700 16px "BIZ UDPGothic"'].map(f => document.fonts.load(f, '操作盤起動停止安全第一不良品学習制御盤水槽空圧資料棚')))).then(() => setTimeout(() => { pinE.forEach(q => { q[2] = 0; }); pinK = ''; if (!lab) return; lab.atlas.redraw(); boardDraw(); hmiK = ''; lab.need = true; }, 60)).catch(() => {});
  }
  S.link(() => { if (cur.name === 'home') drawDock(); boardDraw(); theme(); });
  ['touchend', 'click'].forEach(k => document.addEventListener(k, () => SND.wake(), { passive: true, capture: true }));      // iPhoneは指を離したときにしか音を始められない
  if (G.APP_VERSION && $('#ver')) $('#ver').textContent = G.APP_VERSION;
  $('#gl').addEventListener('webglcontextrestored', () => { if (lab) lab.need = true; }); document.addEventListener('visibilitychange', () => { SND.sleep(document.hidden); if (lab) lab.need = true; });
  /* PC版は1つのHTMLファイルで動くので、オフライン用の仕組み（service worker）は使わない */
  pcKeys();
  requestAnimationFrame(t => { last = t; frame(t); bar.style.width = '100%'; setTimeout(() => { const b = $('#boot'); b.style.opacity = 0; setTimeout(() => b.remove(), 520); }, 120); });
  G.APPX = { get lab() { return lab; }, get sim() { return sim; }, get ws() { return ws; }, get cur() { return cur; }, go, show, openMission, openSample, MIS, home, frame, advance };
}
start();
})(window);
