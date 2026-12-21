// src/ の3アプリを、それぞれ1つのHTMLファイルにまとめる。
//   node tools/build.mjs           … リポジトリ直下に plc-lab.html・wiring-lab.html・line-lab.html・index.html を作る
//   node tools/build.mjs --check   … 作り直した結果が、いまのファイルと同じかだけを確かめる（直し忘れの確認）
//
// まとめ方（置きかえは必ず関数で渡す。文字列で渡すと、JSの中の $$ や $& が書きかわってしまう）
//   ・<link rel="stylesheet"> は <style> に、フォントは data: のURLにして中へ入れる
//   ・<script defer src> は、本文の最後に同じ順で並べる（defer と同じく、画面の部品ができてから動く）
//   ・アイコンも data: のURLにする。外から読むファイルは1つも残さない
//   ・Three.js とフォントの使用許諾の文は、ファイルの最後に入れる
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(root, 'src');
const APPS = [
  { dir: 'plc-lab', out: 'plc-lab.html', about: 'PLCとラダー。自分で組んだラダーのとおりに、ロボットやコンベアが動きます。' },
  { dir: 'wiring-lab', out: 'wiring-lab.html', about: '電気配線。盤に線を張って、ランプやリレー、モーターを動かします。' },
  { dir: 'line-lab', out: 'line-lab.html', about: '生産ライン。人と機械の受け持ちや並べ方を変えて、ラインを組みかえます。' },
];
const LICENSES = ['compj/LICENSE-three.txt', 'plc-lab/fonts/LICENSE-Kosugi-Maru.txt', 'plc-lab/fonts/LICENSE-BIZ-UDPGothic.txt'];
const MIME = { '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' };

const fail = (m) => { console.error('NG', m); process.exit(1); };
const read = (f) => { if (!fs.existsSync(f)) fail(`ファイルがない: ${path.relative(root, f)}`); return fs.readFileSync(f); };
const dataUrl = (f) => `data:${MIME[path.extname(f)]};base64,${read(f).toString('base64')}`;
/* 中に入れる文が、<script> や <style> を途中で閉じてしまわないか */
const safe = (text, tag, name) => { if (new RegExp(`</${tag}`, 'i').test(text) || (tag === 'script' && /<!--/.test(text))) fail(`${name} に </${tag} か <!-- があるため、そのまま入れられない`); return text; };

function build(app) {
  const base = path.join(SRC, app.dir), at = (u) => path.resolve(base, u), html = read(path.join(base, 'index.html')).toString();
  const version = /APP_VERSION = '([^']+)'/.exec(read(path.join(base, 'version.js')).toString())[1], title = /<title>([^<]+)<\/title>/.exec(html)[1];
  const defer = [];
  let out = html
    .replace(/<link rel="icon" href="([^"]+)"[^>]*>/, (_, u) => `<link rel="icon" href="${dataUrl(at(u))}">`)
    .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, u) => {
      let css = read(at(u)).toString();
      css = css.replace(/url\((?!data:)['"]?([^)'"]+)['"]?\)/g, (__, f) => `url(${dataUrl(path.resolve(path.dirname(at(u)), f))})`);
      return `<style>/* ${u} */\n${safe(css.trim(), 'style', u)}\n</style>`;
    })
    .replace(/<script src="([^"]+)"><\/script>/g, (_, u) => `<script>/* ${u} */\n${safe(read(at(u)).toString().trim(), 'script', u)}\n</script>`)
    .replace(/<script defer src="([^"]+)"><\/script>\n/g, (_, u) => { defer.push(u); return ''; });
  if (!defer.length) fail(`${app.dir}: defer の script が見つからない`);
  const js = defer.map((u) => `<script>/* ${u} */\n${safe(read(at(u)).toString().trim(), 'script', u)}\n</script>`).join('\n');
  const lic = LICENSES.map((f) => `===== ${path.basename(f)} =====\n${read(path.join(SRC, f)).toString().trim()}`).join('\n\n');
  if (!out.includes('</body>')) fail(`${app.dir}: </body> がない`);
  out = out.replace('</body>', () => `${js}\n<script type="text/plain" id="licenses">\n使っている部品の使用許諾（Three.js r128、Kosugi Maru、BIZ UDPGothic）\n\n${safe(lic, 'script', 'licenses')}\n</script>\n</body>`);
  out = out.replace('<!DOCTYPE html>\n', () => `<!DOCTYPE html>\n<!-- ${title} ${version}。COMPJ PC版。この1つのファイルだけで動きます（https://github.com/hsgwtest-lgtm/COMP_st_PC の src/${app.dir}/ から tools/build.mjs で作ったもの） -->\n`);
  /* 中に入れたJSとCSSが、元のファイルと1文字も違わないか */
  for (const [, u, body] of out.matchAll(/<(?:script|style)>\/\* ([^ ]+) \*\/\n([\s\S]*?)\n<\/(?:script|style)>/g)) if (!/\.css$/.test(u) && body !== read(at(u)).toString().trim()) fail(`${app.dir}: ${u} が元と違う形で入った`);
  /* 外のファイルを読みに行く所が残っていないか */
  const tags = out.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '').replace(/<style>[\s\S]*?<\/style>/g, ''), left = [...tags.matchAll(/(?:src|href)="(?!data:|https?:|#|mailto:)([^"]+)"/g)].map((m) => m[1]);
  if (left.length) fail(`${app.dir}: まだ外のファイルを読む所がある ${left.join(' ')}`);
  return { out, version, title, size: Buffer.byteLength(out) };
}

/* 3つのアプリを並べる入口。どのPCにもある書体で表示し、ファイルを小さく保つ */
function launcher(made) {
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const cards = APPS.map((a, i) => `  <li>
    <img src="${dataUrl(path.join(SRC, a.dir, 'icons', 'icon-192.png'))}" alt="" width="72" height="72">
    <div>
      <h2>${esc(made[i].title)}<small>${esc(made[i].version)}</small></h2>
      <p>${esc(a.about)}</p>
      <p class="go"><a class="open" href="./${a.out}">開く</a><a href="./${a.out}" download>ファイルを保存</a><span>${(made[i].size / 1048576).toFixed(1)}MB</span></p>
    </div>
  </li>`).join('\n');
  return `<!DOCTYPE html>
<!-- COMPJ PC版の入口。tools/build.mjs で作ったもの -->
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>COMPJ PC版</title>
<link rel="icon" href="${dataUrl(path.join(SRC, 'plc-lab', 'icons', 'icon.svg'))}">
<style>
:root{--bg:#e9e6da;--plate:#f7f4ea;--ink:#17251f;--ink2:#56635d;--go:#1c6650;--line:#d3cfbf;font-family:"BIZ UDPGothic","Yu Gothic UI","Meiryo","Hiragino Sans",sans-serif;color:var(--ink);background:var(--bg)}
body{margin:0;padding:40px 20px 56px}main{max-width:760px;margin:0 auto}
h1{font-size:28px;margin:0 0 6px;letter-spacing:.02em}.lead{margin:0 0 28px;color:var(--ink2);line-height:1.7}
ul{list-style:none;padding:0;margin:0;display:grid;gap:14px}
li{display:grid;grid-template-columns:72px 1fr;gap:18px;align-items:start;background:var(--plate);border:1px solid var(--line);border-radius:10px;padding:18px 20px}
li img{border-radius:16px}h2{font-size:20px;margin:2px 0 4px}h2 small{font-size:13px;font-weight:400;color:var(--ink2);margin-left:10px}
li p{margin:0;line-height:1.65}.go{display:flex;flex-wrap:wrap;align-items:center;gap:8px 18px;margin-top:12px}
.go a{color:var(--go);font-weight:700}.go a.open{background:var(--go);color:#fff;text-decoration:none;padding:8px 22px;border-radius:7px}.go span{color:var(--ink2);font-size:13px}
h3{font-size:16px;margin:34px 0 8px}table{border-collapse:collapse;width:100%;background:var(--plate);border-radius:8px;overflow:hidden}
th,td{text-align:left;padding:8px 14px;border-bottom:1px solid var(--line);font-size:15px;vertical-align:top}th{font-weight:700;white-space:nowrap;width:12em}
.note{color:var(--ink2);font-size:14px;line-height:1.75}kbd{font:inherit;border:1px solid var(--line);border-bottom-width:2px;border-radius:4px;padding:0 6px;background:#fff}
a:focus-visible{outline:3px solid #ffd21f;outline-offset:2px}
</style>
</head>
<body>
<main>
<h1>COMPJ PC版</h1>
<p class="lead">工場の3Dの中で、PLC・電気配線・生産ラインを学ぶ教材です。どれも1つのHTMLファイルだけで動くので、保存したファイルをダブルクリックしても開けます。</p>
<ul>
${cards}
</ul>
<h3>PCでの操作</h3>
<table>
<tr><th>見たい所に近づく</th><td>3Dの設備をクリック</td></tr>
<tr><th>回す・動かす</th><td>ドラッグで回す、右ドラッグで動かす、ホイールで拡大・縮小</td></tr>
<tr><th>押しボタン</th><td>押している間だけ入ります。<kbd>Shift</kbd>＋クリック（または右クリック）で押したままになり、もう一度クリックすると離れます</td></tr>
<tr><th>数字キー</th><td>PLC実験室は <kbd>0</kbd>〜<kbd>3</kbd> で X0〜X3、配線実験室は <kbd>1</kbd>〜<kbd>9</kbd> で PB1〜PB9 を押せます。2つのキーを同時に押せます</td></tr>
<tr><th>戻る</th><td><kbd>Esc</kbd></td></tr>
</table>
<h3>知っておくこと</h3>
<p class="note">進み具合は、使っているブラウザの中に残ります。ブラウザやPCを変えると、はじめからになります。Microsoft Edge か Google Chrome で開いてください。3D表示が使えないPCでは、3Dの代わりに設備の一覧が出て、学習モードなどはそのまま使えます。</p>
</main>
</body>
</html>
`;
}

const check = process.argv.includes('--check'), made = APPS.map(build), files = APPS.map((a, i) => [a.out, made[i].out]).concat([['index.html', launcher(made)]]);
let diff = 0;
for (const [name, text] of files) {
  const f = path.join(root, name), now = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '';
  if (check) { if (now !== text) { diff++; console.log('古い', name); } continue; }
  if (now !== text) fs.writeFileSync(f, text);
  console.log(name.padEnd(16), `${(Buffer.byteLength(text) / 1048576).toFixed(2)}MB`);
}
if (check) { console.log(diff ? `${diff}個のファイルが古いままです。node tools/build.mjs で作り直してください` : 'OK すべて最新です'); process.exitCode = diff ? 1 : 0; }
