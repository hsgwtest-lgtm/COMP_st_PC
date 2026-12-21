// アプリの中身を、画面なしで自動検証する。  node wiring-lab/tools/check.mjs
//   ・全実習：はじめの状態では不合格、用意した答えでは合格になる。1つの端子に3本以上つながない。毎回同じ結果になる
//   ・でたらめな配線：どんなつなぎ方でも止まらず、うまくいかない理由が出る
//   ・図面：答えの配線が、途切れのない図面になる。盤の端子がすべて置ける
//   ・説明の順番：実習とテストの文で使う言葉は、同じタームか、それより前の「読む」の文章（図だけは不可）で説明している
//   ・資料棚：用語の行き先のタームで、その言葉を使っている
//   ・確認テスト：正解の番号が正しく、同じ選択肢が重なっていない
//   ・教材の図：本文が呼ぶ図が、すべて figures.js にある
//   ・オフライン：index.html が読むファイルが、すべて sw.js の一覧にあり、一覧のファイルは実在する
//   ・共通の部品：PLC実験室の部品と同じである（compj/tools/same.mjs）
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
globalThis.window = globalThis;
globalThis.SHELL = { V: {}, page() {}, menu() {} };
for (const f of ['net', 'puz', 'sch', 'route', 'figures', 'terms1', 'terms2', 'terms3', 'reference']) vm.runInThisContext(read(`js/${f}.js`), { filename: f });
const { NET, PUZ, SCH, ROUTE, TERMS, REF, CK, FIGU } = globalThis;
let bad = 0;
const ng = (...a) => { bad++; console.log('NG', ...a); };

/* ---- 実習 ---- */
const gap = (x) => (!x ? true : x.k === 'gap' ? true : x.c ? x.c.some(gap) : false);
let wiresN = 0;
for (const m of PUZ.P) {
  const a = PUZ.init(m), b = PUZ.init(m, 1), J = PUZ.judge(m, a), A = PUZ.judge(m, b), W = PUZ.why(m, a, J);
  if (J.ok) ng(`実習 ${m.id} が、はじめの状態で合格する`);
  if (!A.ok) ng(`実習 ${m.id} の答えが不合格`, PUZ.why(m, b, A).t);
  if (!W.t || !((W.at || []).length || W.red)) ng(`実習 ${m.id} の、うまくいかなかった理由か、場所が出ない`);
  if (JSON.stringify(PUZ.judge(m, b).T.log) !== JSON.stringify(A.T.log)) ng(`実習 ${m.id} の結果が、毎回同じにならない`);
  if (m.hint.length < 1 || !m.why || !m.task) ng(`実習 ${m.id} の文が足りない`);
  const n = {}, ids = new Set(Object.keys(new NET.Sim(PUZ.conf(m, [])).node));
  for (const w of [...m.fixW, ...b]) for (const t of [w.a, w.b]) { n[t] = (n[t] || 0) + 1; if (n[t] === 3) ng(`実習 ${m.id} の答えは、端子 ${t} に3本つなぐ`); }
  for (const w of [...m.hidW, ...m.fixW, ...a, ...b]) for (const t of [w.a, w.b]) if (!ids.has(t)) ng(`実習 ${m.id} に、端子 ${t} がない`);
  if (PUZ.num(m) > b.length) ng(`実習 ${m.id} の「いちばん少ない本数」が、答えより多い`);
  wiresN += b.length;
  const D = SCH.build(new NET.Sim(PUZ.conf(m, b)));
  if (D.short || D.rungs.some((r) => r.bad || (r.H ? [...r.H, r.mid].some(gap) : gap(r.x)))) ng(`実習 ${m.id} の答えが、きれいな図面にならない`);
  const B = ROUTE.board(m, PUZ);
  for (const w of b) for (const t of [w.a, w.b]) if (!B.T[t]) ng(`実習 ${m.id} の端子 ${t} を、盤に置けない`);
  const way = ROUTE.route(B, [...m.fixW, ...ROUTE.tidy(B, b)]);
  if (way && way.some && way.some((w) => !w)) ng(`実習 ${m.id} の線の道が作れない`);
}
/* でたらめに線を抜き差しして、計算・理由・図面・引き回しが止まらないことを確かめる（乱数の種は固定） */
let seed = 7, tries = 0;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
for (const m of PUZ.P) {
  const ans = PUZ.init(m, 1), B = ROUTE.board(m, PUZ), ids = Object.keys(B.T), any = () => ids[Math.floor(rnd() * ids.length)];
  for (let k = 0; k < 45; k++) {
    let W = ans.map((w) => ({ ...w }));
    if (k % 3 === 0) for (let i = 0; i < 1 + rnd() * 3; i++) W.splice(Math.floor(rnd() * W.length), 1);
    if (k % 3 === 1) { const i = Math.floor(rnd() * W.length); W[i] = { ...W[i], b: any() }; }
    if (k % 3 === 2) W = Array.from({ length: Math.ceil(rnd() * ans.length * 1.3) }, () => ({ a: any(), b: any() }));
    W = W.filter((w) => w.a !== w.b); tries++;
    try {
      const J = PUZ.judge(m, W), y = J.ok ? null : PUZ.why(m, W, J);
      if (y && (!y.t || /undefined|NaN/.test(y.t) || y.t.length > 190)) ng(`実習 ${m.id} の理由の文`, y.t);
      if (y) for (const t of y.at) if (!B.T[t]) ng(`実習 ${m.id} の理由が、盤にない端子 ${t} を指す`);
      SCH.build(new NET.Sim(PUZ.conf(m, W))); ROUTE.route(B, [...m.fixW, ...ROUTE.tidy(B, W)]);
    } catch (e) { ng(`実習 ${m.id} のでたらめな配線で止まる`, e.message, JSON.stringify(W.map((w) => `${w.a}-${w.b}`))); }
  }
}
const used = TERMS.flatMap((t) => t.m);
if (used.length !== PUZ.P.length || new Set(used).size !== used.length) ng('タームに入っていない実習がある');

/* ---- 説明の順番 ----
   太字で紹介する言葉は、紹介より前（読む・実習・テスト・図のどこでも）に使わない。EASY は、ふだんの言葉として読めるもの */
const EASY = new Set(['電圧', '電流', '負荷', '非常停止', '接点', '端子', '端子台', '線番', 'タイムチャート', 'NPN', 'PNP', 'S/S', 'ショート', '短絡', '盤']);      // 見出しや表で、同じタームの中で説明しているもの
const KEY = [...new Set([...REF.WORD.map((w) => w[0]).filter((w) => !/[・（]|^3相$/.test(w)), '短絡', 'ショート', '正転', '逆転', '主接点', '補助接点', '導通', 'S/S'])];
const text = TERMS.map((t) => t.b.filter((b) => !['fig', 'lab'].includes(b[0])).map((b) => JSON.stringify(b)).join('\n'));
/* 動く図の文と機器も、本文と同じように調べる */
const DEVS = { R: 'リレー', T: 'タイマ', LS: 'リミットスイッチ', MC: '電磁接触器', OL: 'サーマルリレー' };
const figSay = (b) => (b[0] === 'fig' && CK[b[2]] ? CK[b[2]].say(FIGU.simOf(CK[b[2]])) + CK[b[2]].rows.split(/[| ]/).map((q) => DEVS[q.replace(/[\d!:].*/, '')] || '').join(' ') : '');
const flow = TERMS.flatMap((t) => [...t.b.map((b) => [t.n, `Term ${t.n} の読む${b[0] === 'fig' ? 'の図' : ''}`, JSON.stringify(b.slice(1)) + figSay(b), b[0]]), ...t.m.map((m) => [t.n, `実習 ${m.id}`, [m.title, m.task, ...m.hint, m.why, ...m.t.map((q) => q[3] || '')].join('\n'), 'm']), ...t.q.map((q, i) => [t.n, `Term ${t.n} のテスト${i + 1}`, JSON.stringify(q), 'q'])]);
for (const w of KEY) {
  const bold = new RegExp(`\\*\\*[^*]*${w.replace(/[/()]/g, '\\$&')}[^*]*\\*\\*`), at = flow.findIndex((f) => !['m', 'q', 'fig'].includes(f[3]) && bold.test(f[2])), n = at < 0 ? (flow.find((f) => !['m', 'q', 'fig'].includes(f[3]) && f[2].includes(w)) || [99])[0] : flow[at][0];
  if (n === 99) { ng(`「${w}」を、どの「読む」でも説明していない`); continue; }
  for (const f of flow) if (f[2].includes(w) && (EASY.has(w) || at < 0 ? f[0] < n && !EASY.has(w) : f[0] < n)) ng(`「${w}」を、Term ${n} より前に使っている`, f[1]);
}
for (const [w, , n] of REF.WORD) { const t = text[n - 1]; if (!t) ng(`用語「${w}」の行き先がない`); else if (!w.split(/[・（）]/).filter(Boolean).some((q) => t.includes(q))) ng(`用語「${w}」は、Term ${n} に出てこない`); }

/* ---- テストと図 ---- */
const figs = new Set([...read('js/figures.js').matchAll(/^F\.(\w+) = /gm)].map((x) => x[1])), seen = new Set(['symall', 'steps']);      // 資料棚と、電線と工具で使う
TERMS.forEach((t, i) => {
  if (t.n !== i + 1) ng('タームの番号が続いていない', t.n);
  if (t.q.length < 4 || t.goals.length !== 3 || !t.m.length) ng(`Term ${t.n} の材料が足りない`);
  t.q.forEach((q, k) => { if (q[2] !== 0 || q[1].length !== 3 || new Set(q[1]).size !== 3 || !q[3]) ng(`Term ${t.n} のテスト${k + 1}の形`); });
  for (const b of t.b) { if (b[0] === 'fig') { seen.add(b[1]); if (!figs.has(b[1])) ng(`Term ${t.n} の図「${b[1]}」がない`); } if (b[0] === 'lab' && !['free', 'cab', 'tool', 'conv', 'motor', 'bench'].includes(b[1]) && !PUZ.by(b[1])) ng(`Term ${t.n} のボタンの行き先「${b[1]}」がない`); }
});
for (const f of figs) if (!seen.has(f)) ng(`図「${f}」を、どこでも使っていない`);

/* ---- オフラインの一覧 ---- */
const html = read('index.html'), sw = read('sw.js'), list = [...sw.matchAll(/^ {2}'([^']+)',/gm)].map((x) => x[1]);
for (const [, u] of html.matchAll(/(?:src|href)="(\.[^"]+)"/g)) if (!list.includes(u)) ng('sw.js の一覧にない', u);
for (const u of list) if (u !== './' && !fs.existsSync(path.join(root, u))) ng('一覧にあるのに、ファイルがない', u);
for (const [, u] of read('fonts/font.css').matchAll(/url\(\.\/([^)]+)\)/g)) if (!list.includes('./fonts/' + u)) ng('sw.js の一覧にないフォント', u);
if (!/APP_VERSION = '\d+\.\d+\.\d+'/.test(read('version.js'))) ng('version.js の形');
try { execFileSync(process.execPath, [path.join(root, '..', 'compj', 'tools', 'same.mjs')]); } catch (e) { ng('共通の部品', String(e.stdout)); }

console.log(bad ? `${bad}件の問題` : `OK 実習${PUZ.P.length}・ターム${TERMS.length}・でたらめ${tries}・問題${TERMS.reduce((a, t) => a + t.q.length, 0)}・図${figs.size}・用語${REF.WORD.length}・一覧${list.length}`);
process.exitCode = bad ? 1 : 0;
