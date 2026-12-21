// アプリの中身を、画面なしで自動検証する。  node plc-lab/tools/check.mjs
//   ・全課題：模範解答で合格し、解く前の回路では不合格になる
//   ・説明の順番：課題で初めて使う記号や命令は、その章の「読む」の文章（図だけは不可）で説明している
//   ・見本の回路：エラーなく読み込め、60秒動かしてもロボットや実習機がぶつからない
//   ・スーパースロー：巻き戻して1行ずつ計算し直しても、ふつうの実行と同じ結果になり、説明の文に欠けがない
//   ・保存の形：回路を文字にして戻しても、同じ回路になる
//   ・オフライン：index.html が読むファイルが、すべて sw.js の一覧にある
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
for (const f of ['plc', 'io', 'plant', 'sim', 'programs', 'terms1', 'terms2', 'terms3', 'flow']) vm.runInThisContext(read(`js/${f}.js`), { filename: f });
const { PLC, SIM, TERMS, SAMPLES, FLOW } = globalThis;
let bad = 0;
const ng = (...a) => { bad++; console.log('NG', ...a); };

let n = 0;
for (const t of TERMS) {
  for (const m of t.m) {
    n++;
    const r = SIM.judge(m, PLC.fromIL(m.ans));
    if (!r.pass) ng(`課題 ${m.id} の模範解答が不合格`, JSON.stringify(r.errs), r.tests.map((x) => `${x.name}:${x.msg || ''}`).join(' / '));
    if (m.tpl && SIM.judge(m, PLC.fromIL(m.tpl)).pass) ng(`課題 ${m.id} が、解く前の回路で合格する`);
  }
  for (const b of t.b) if (b[0] === 'demo' && PLC.check(PLC.fromIL(b[1].il)).some((e) => e.level === 'error')) ng(`Term ${t.n} の図のラダーにエラー`);
}

// [名前, 回路での見つけ方, 文章での見つけ方]
const SM = (n) => [`SM${n}`, new RegExp(`\\bSM${n}\\b`), new RegExp(`\\{SM${n}\\}`)];
const IDEA = [
  ['b接点', /\b(LDI|ANI|ORI)\b/, /b接点/], ['タイマ', /\bT\d/, /タイマ/], ['積算タイマ', /\bST\d/, /積算タイマ/], ['カウンタ', /\bC\d/, /カウンタ|\{C\d/],
  ['内部リレー', /\bM\d/, /内部リレー/], ['SET', /\bSET\b/, /SET/], ['RST', /\bRST\b/, /RST/], ['立上り', /\b(LDP|ANDP|ORP)\b/, /立上り/], ['データレジスタ', /\bD\d/, /データレジスタ/],
  ['MOV', /\bMOV\b/, /MOV/], ['INC', /\bINC\b/, /INC/], ['四則演算', /\b(ADD|SUB|MUL|DIV)\b/, /ADD・SUB・MUL・DIV/], ['比較接点', /\b(LD|AND|OR)(>=|<=|<>|=|>|<)/, /比較接点/], ['SFTL', /\bSFTL\b/, /SFTL/], ['PID', /\bPID\b/, /PID/],
  SM(400), SM(402), SM(410), SM(412),
];
const told = new Set(), text = {};
for (const t of TERMS) {
  text[t.n] = JSON.stringify(t.b.filter((b) => !['demo', 'fig', 'lab'].includes(b[0])));
  for (const m of t.m) {
    for (const [name, il, say] of IDEA) {
      if (told.has(name) || !il.test(m.ans.replace(/#.*$/gm, ''))) continue;
      told.add(name);                                     // この課題が初出。同じ章か、ヒントで「（Term n）」と名指しした章に説明がいる
      const refs = [...JSON.stringify(m.hint).matchAll(/Term (\d+)/g)].map((x) => +x[1]);
      if (![t.n, ...refs].some((n) => n <= t.n && say.test(text[n]))) ng(`課題 ${m.id} で初めて使う「${name}」の説明が、Term ${t.n} の「読む」にない`);
    }
  }
}

for (const s of SAMPLES) {
  const sim = new SIM.Sim({ plant: s.plant });
  if (sim.load(PLC.fromIL(s.il)).length) { ng(`見本「${s.name}」を読み込めない`); continue; }
  sim.run(300); sim.press('X0', 200); sim.run(60000);
  const p = sim.plant;
  if (p.pp.crashes || p.pp.drops || p.rb.err) ng(`見本「${s.name}」で設備の異常`, p.pp.crashes, p.pp.drops, p.rb.err);
}

let rows = 0;
const geo = { rl: 11, rr: 9, cw: 80, ow: 100, rh: 66, w: 440, cy: 27 };
const circuits = [...TERMS.flatMap((t) => t.b.filter((b) => b[0] === 'demo').map((b) => [`Term ${t.n} の図`, b[1].il, true])), ...SAMPLES.map((s) => [`見本「${s.name}」`, s.il, false, s.plant]), ...TERMS.flatMap((t) => t.m.map((m) => [`課題 ${m.id}`, m.ans, m.bench, m.plant]))];
for (const [name, il, bench, plant] of circuits) {
  const mk = () => { const s = new SIM.Sim(bench ? { bench: true } : { plant: JSON.parse(JSON.stringify(plant || {})) }); s.load(il); return s; };
  const a = mk(), b = mk(), c = b.plc, snap = new FLOW.Snap(c), xs = [...new Set(il.match(/X\d+/g) || [])];
  let seed = 11; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let k = 0; k < 900; k++) {
    if (k % 41 === 0 && xs.length) { const x = xs[Math.floor(rnd() * xs.length)], v = rnd() < 0.6 ? 1 : 0; for (const s of [a, b]) if (bench || /^X[0-7]$/.test(x)) s.set(x, v); else s.fx[PLC.dev(x).n] = v; }
    a.step();
    snap.save(); c.scan(b.inputs(), 10); snap.back();                 // 1周だけ先読みして、巻き戻す
    c.refreshIn(b.inputs()); c.begin(10); const wrote = new Set();
    for (const r of c.code) {
      const pre = r.outs.map((o, i) => FLOW.before(c, r, o, i)); c.exec(r); rows++;
      const p = FLOW.route(r, geo), t = FLOW.words(c, r, p, pre, wrote); r.outs.forEach((o) => { if (o.op === 'OUT') wrote.add(o.a[0].s); });
      if (/undefined|NaN|null|object/.test(t) || !Number.isFinite(p.end)) { ng(`${name} の回路${r.i + 1}の説明がおかしい`, t); k = 1e9; break; }
      if (r.outs.some((o) => o.on) !== p.segs.some((s) => s.o != null)) { ng(`${name} の回路${r.i + 1}で、点がコイルに届く・届かないが合わない`); k = 1e9; break; }
    }
    c.refreshOut(); c.end(); b.tail();
    if (['X', 'Y', 'M', 'T', 'ST', 'C', 'D', 'Z'].some((q) => a.plc.m[q].some((v, i) => v !== c.m[q][i]))) { ng(`${name}：スローで実行した結果が、ふつうの実行と違う（${k * 10}ms）`); break; }
  }
}

const canon = (p) => JSON.stringify(p.rungs.map((r) => [r.note || '', r.head || '', r.rows.map((w) => [w.cells.map((c) => c && [c.t, c.d || null, c.a || null, c.b || null]), w.out && [w.out.op, w.out.a || null, w.out.k || null], w.v])]));
for (const il of [...SAMPLES.map((s) => s.il), ...TERMS.flatMap((t) => t.m.flatMap((m) => [m.ans, m.tpl].filter(Boolean)))]) {
  const p = PLC.fromIL(il);
  if (canon(PLC.unpack(PLC.pack(p))) !== canon(p)) ng('保存して戻すと回路が変わる', il.slice(0, 60));
}

const list = new Set([...read('sw.js').matchAll(/^ {2}'\.\/([^']*)',$/gm)].map((m) => m[1]));
const need = [...read('index.html').matchAll(/(?:src|href)="\.\/([^"]+)"/g)].map((m) => m[1]).concat([...read('fonts/font.css').matchAll(/url\(\.\/([^)]+)\)/g)].map((m) => 'fonts/' + m[1]));
for (const f of need) if (!list.has(f)) ng(`sw.js の一覧にない: ${f}`);
for (const f of list) if (f && !fs.existsSync(path.join(root, f))) ng(`一覧にあるファイルがない: ${f}`);

console.log(`${TERMS.length}ターム・${n}課題・見本${SAMPLES.length}本・スローで計算し直した行${rows}・オフライン用${list.size}ファイル：${bad ? bad + '件の問題' : '問題なし'}`);
process.exit(bad ? 1 : 0);
