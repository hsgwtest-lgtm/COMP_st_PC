// まとめて確かめる。  node tools/check.mjs
//   ・3つのアプリの中身の検査（src/*/tools/check.mjs）
//   ・共通の部品が、PLC実験室の部品と同じか（src/compj/tools/same.mjs）
//   ・リポジトリ直下の単一HTMLが、src/ から作り直したものと同じか（tools/build.mjs --check）
import { execFileSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const runs = [
  ['PLC実験室', 'src/plc-lab/tools/check.mjs', 'src/plc-lab'],
  ['配線実験室', 'src/wiring-lab/tools/check.mjs', 'src/wiring-lab'],
  ['ライン実験室', 'src/line-lab/tools/check.mjs', 'src/line-lab'],
  ['共通の部品', 'src/compj/tools/same.mjs', 'src'],
  ['単一HTML', 'tools/build.mjs', '.', ['--check']],
];
let bad = 0;
for (const [name, file, cwd, args = []] of runs) {
  try {
    const out = execFileSync(process.execPath, [path.join(root, file), ...args], { cwd: path.join(root, cwd), encoding: 'utf8' });
    console.log(`${name}：${out.trim().split('\n').pop()}`);
  } catch (e) { bad++; console.log(`${name}：NG\n${String(e.stdout || '')}${String(e.stderr || '')}`); }
}
process.exitCode = bad ? 1 : 0;
