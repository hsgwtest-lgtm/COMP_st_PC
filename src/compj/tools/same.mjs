// 共通の部品が、PLC実験室の部品と同じかを確かめる。  node compj/tools/same.mjs
//   ・設備や部屋の3Dモデルを作るファイルは、中身が1文字も違わないこと
//   ・寸法の表（compj/dim.js）は、PLC実験室の plant.js と同じ値であること
//   PLC実験室の設備を直したときは、直したファイルを compj/ に写し、使っているアプリの version.js を上げる
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let bad = 0;
for (const f of ['kit', 'stations', 'stations2']) if (read(`compj/${f}.js`) !== read(`plc-lab/js/${f}.js`)) { bad++; console.log(`NG compj/${f}.js が plc-lab/js/${f}.js と違う`); }
if (read('compj/three.min.js') !== read('plc-lab/vendor/three.min.js')) { bad++; console.log('NG three.min.js が違う'); }
const dim = (f) => { const c = vm.createContext({ console }); c.window = c.globalThis = c; vm.runInContext(read(f), c, { filename: f }); return JSON.stringify(c.PLANT.DIM); };
try { if (dim('compj/dim.js') !== dim('plc-lab/js/plant.js')) { bad++; console.log('NG 設備の寸法が違う'); } } catch (e) { bad++; console.log('NG 寸法を読めない', e.message); }
console.log(bad ? `${bad}件の違い` : 'OK 共通の部品は、PLC実験室と同じです');
process.exitCode = bad ? 1 : 0;
