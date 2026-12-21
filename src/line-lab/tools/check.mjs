// アプリの中身を、画面なしで自動検証する。  node line-lab/tools/check.mjs
//   ・全実習：はじめの状態では不合格、用意した答えでは合格になる。答えは作業の順番を守っている
//   ・説明の順番：実習の文で使う言葉は、同じタームか、それより前の「読む」の文章（図だけは不可）で説明している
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
for (const f of ['sim', 'puz', 'terms1', 'terms2', 'terms3']) vm.runInThisContext(read(`js/${f}.js`), { filename: f });
const { SIM, PUZ, TERMS } = globalThis;
let bad = 0;
const ng = (...a) => { bad++; console.log('NG', ...a); };

/* ---- 実習 ---- */
for (const m of PUZ.P) {
  const a = PUZ.init(m), b = PUZ.init(m, m.ans), J = PUZ.judge(m, a), A = PUZ.judge(m, b);
  if (J.ok) ng(`実習 ${m.id} が、はじめの状態で合格する`);
  if (!A.ok) ng(`実習 ${m.id} の答えが不合格`, A.tests.map((t) => `${t.n}:${t.v}`).join(' / '));
  if (!PUZ.why(m, a, J).t) ng(`実習 ${m.id} の、うまくいかなかった理由が出ない`);
  if (m.pre && m.ed === 'yama' && !(SIM.okAt(m.pre, a.at) && SIM.okAt(m.pre, b.at))) ng(`実習 ${m.id} の割り当てが、作業の順番を守っていない`);
  if (JSON.stringify(PUZ.judge(m, b).tests) !== JSON.stringify(A.tests)) ng(`実習 ${m.id} の結果が、毎回同じにならない`);
  if (m.hint.length < 1 || !m.why || !m.task) ng(`実習 ${m.id} の文が足りない`);
}
const used = TERMS.flatMap((t) => t.m);
if (used.length !== PUZ.P.length || new Set(used).size !== used.length) ng('タームに入っていない実習がある');

/* ---- 説明の順番 ---- */
const WORD = ['作業', '工程', '山積み', 'タクトタイム', 'ボトルネック', '改善', '編成効率', '仕掛り', 'リードタイム', 'リトルの法則', '置き場', '1周', 'U字', '段取り', '内段取り', '外段取り', 'シングル段取り', '在庫', '欠品', 'ロット', '平準化', 'かんばん', '検査', '不良', 'ポカヨケ', 'ちょこ停', 'ロス', 'コンベア', 'ロボット'];
const text = TERMS.map((t) => t.b.filter((b) => !['fig', 'lab'].includes(b[0])).map((b) => JSON.stringify(b)).join('\n'));
TERMS.forEach((t, i) => {
  const say = text.slice(0, i + 1).join('\n');
  for (const m of t.m) { const s = [m.task, m.why, ...m.hint].join('\n'); for (const w of WORD) if (s.includes(w) && !say.includes(w)) ng(`実習 ${m.id} の「${w}」を、Term ${t.n} までに説明していない`); }
  for (const q of t.q) for (const w of WORD) if (JSON.stringify(q).includes(w) && !say.includes(w)) ng(`Term ${t.n} のテストの「${w}」を、まだ説明していない`);
});

/* ---- テストと図 ---- */
const figs = new Set([...read('js/figures.js').matchAll(/^F\.(\w+) = /gm)].map((x) => x[1])), seen = new Set();
TERMS.forEach((t, i) => {
  if (t.n !== i + 1) ng('タームの番号が続いていない', t.n);
  if (t.q.length < 4 || t.goals.length !== 3 || !t.m.length) ng(`Term ${t.n} の材料が足りない`);
  t.q.forEach((q, k) => { if (q[2] !== 0 || q[1].length !== 3 || new Set(q[1]).size !== 3 || !q[3]) ng(`Term ${t.n} のテスト${k + 1}の形`); });
  for (const b of t.b) { if (b[0] === 'fig') { seen.add(b[1]); if (!figs.has(b[1])) ng(`Term ${t.n} の図「${b[1]}」がない`); } if (b[0] === 'lab' && b[1] !== 'own' && !PUZ.by(b[1])) ng(`Term ${t.n} のボタンの行き先「${b[1]}」がない`); }
});
for (const f of figs) if (!seen.has(f)) ng(`図「${f}」を、どこでも使っていない`);

/* ---- オフラインの一覧 ---- */
const html = read('index.html'), sw = read('sw.js'), list = [...sw.matchAll(/^ {2}'([^']+)',/gm)].map((x) => x[1]);
for (const [, u] of html.matchAll(/(?:src|href)="(\.[^"]+)"/g)) if (!list.includes(u)) ng('sw.js の一覧にない', u);
for (const u of list) if (u !== './' && !fs.existsSync(path.join(root, u))) ng('一覧にあるのに、ファイルがない', u);
for (const [, u] of read('fonts/font.css').matchAll(/url\(\.\/([^)]+)\)/g)) if (!list.includes('./fonts/' + u)) ng('sw.js の一覧にないフォント', u);
if (!/APP_VERSION = '\d+\.\d+\.\d+'/.test(read('version.js'))) ng('version.js の形');
try { execFileSync(process.execPath, [path.join(root, '..', 'compj', 'tools', 'same.mjs')]); } catch (e) { ng('共通の部品', String(e.stdout)); }

console.log(bad ? `${bad}件の問題` : `OK 実習${PUZ.P.length}・ターム${TERMS.length}・問題${TERMS.reduce((a, t) => a + t.q.length, 0)}・図${figs.size}・一覧${list.length}`);
process.exitCode = bad ? 1 : 0;
