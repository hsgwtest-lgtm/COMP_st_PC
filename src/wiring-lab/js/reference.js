/* 資料棚：用語・図記号・端子の番号・心得・出典。制御盤の中と、電線と工具の画面もここで作る */
(function (G) {
'use strict';
const { V, $, $$, el, esc, rich, icon } = G.SHELL, X = G.SHELL, solo = !!(navigator.standalone || (G.matchMedia && matchMedia('(display-mode: standalone)').matches)), snd = () => G.SND;
/* [言葉, 意味, くわしいターム] */
const WORD = [
  ['a接点', 'ふだんは開いていて、動くと閉じる接点。NO、メーク接点ともいいます。', 2],
  ['圧着端子', '電線の端に、専用の工具でつぶしてつける金具。丸形、Y形、棒形などがあります。', 4],
  ['インターロック', '片方が動いている間、もう片方が動けないようにすること。', 8],
  ['S/S', 'PLCの入力の、共通の端子。＋24Vと0Vのどちらをつなぐかで、入力の向きが決まります。', 15],
  ['欠相', '3相の3本のうち、1本が切れていること。モーターがうなるだけで回らず、熱くなります。', 13],
  ['コイル', '電線を巻いた部品。電気を流すと電磁石になり、接点を動かします。', 6],
  ['COM', '共通（コモン）の端子。いくつかの接点が、ここを一緒に使います。', 10],
  ['c接点', '共通の端子が、a接点の側とb接点の側を切りかえる接点。', 3],
  ['サーマルリレー', '電流で温まり、過負荷が続くと接点を動かす部品。モーターを守ります。', 12],
  ['3相', '山の来る時がずれた、3本の電気。工場のモーターを回すのに使います。', 11],
  ['自己保持', 'リレーが、自分の接点で自分のコイルに電気を送り続けること。', 7],
  ['シンク・ソース', 'PLCの入出力の、電流の向きの呼び方。何から見た向きかで、呼び方が逆になることがあります。説明書の図で確かめます。', 15],
  ['正転・逆転', 'モーターの、いつもの向きの回転と、反対向きの回転。', 13],
  ['接点', 'くっついたり離れたりして、電気の道をつなぐ・切る部分。', 2],
  ['線番', '線の両端につける番号。線だけでつながっている所は、ぜんぶ同じ番号です。', 4],
  ['セレクタスイッチ', 'つまみを回して切りかえるスイッチ。回した位置で止まります。', 7],
  ['操作回路', 'ボタンやコイルなど、機械を動かす指示を出す側の回路。', 11],
  ['タイマ', 'コイルに電気が来てから、決めた時間がたつと接点が動く部品。', 9],
  ['タイムチャート', '横を時間として、部品の入り切りを並べて描いた図。', 9],
  ['端子', '線をねじなどで留める所。', 1],
  ['端子台', '盤の外と中の線をつなぐ、中つぎの部品。', 4],
  ['短絡（ショート）', '＋と−が、負荷を通らずに直接つながること。大きな電流が流れて危険です。', 1],
  ['直列', '1本道に並べるつなぎ方。', 3],
  ['テスター', '電圧や、つながっているかをはかる道具。回路計ともいいます。', 5],
  ['展開接続図', '電気の流れる順に、機器を並べて描いた図。シーケンス図ともいいます。', 1],
  ['電圧', '電気を押し出す強さ。単位はV（ボルト）。', 1],
  ['電磁接触器', '3本の太い接点を一度に入り切りする、大きなリレー。図面では MC と書きます。', 11],
  ['電流', '流れる電気の量。単位はA（アンペア）。', 1],
  ['導通', '線や接点がつながっていて、電気が通ること。', 5],
  ['動力回路', 'モーターなど、力を出す側の回路。', 11],
  ['NPN', '物を見つけると、出力が0Vにつながる種類のセンサ。', 10],
  ['b接点', 'ふだんは閉じていて、動くと開く接点。NC、ブレーク接点ともいいます。', 2],
  ['PNP', '物を見つけると、出力が＋24Vにつながる種類のセンサ。', 10],
  ['非常停止', 'とっさに機械を止めるボタン。赤いきのこ形で、下地は黄色です。', 14],
  ['フェールセーフ', 'こわれたときに、安全な側へ倒れるようにしておく考え方。', 14],
  ['負荷', 'ランプ、コイル、モーターなど、電気を使って働く物。', 1],
  ['ブレーカー', '大きすぎる電流が流れると、自動で電源を切る部品。', 1],
  ['並列', '道を枝分かれさせて並べるつなぎ方。', 3],
  ['補助接点', '電磁接触器についている、操作用の小さな接点。', 11],
  ['リミットスイッチ', '動いてきた物に押されて切りかわるスイッチ。', 10],
  ['リレー', '電磁石で接点を動かす部品。', 6],
  ['渡り配線', '同じ所どうしを、端子から端子へ順につないでいくこと。', 4],
  ['過負荷', 'モーターに無理な力がかかり、電流が増えすぎること。', 12]
];
/* [機器, [[番号, 役目]…], ターム] */
const PIN = [
  ['押しボタン', [['3−4', 'a接点'], ['1−2', 'b接点']], 2], ['リレー・タイマ（8本足）', [['14 ＋ ／ 13 −', 'コイル'], ['9', '共通1'], ['5 ／ 1', '9のa接点側 ／ b接点側'], ['12', '共通2'], ['8 ／ 4', '12のa接点側 ／ b接点側']], 6], ['リミットスイッチ', [['COM', '共通'], ['NO', 'a接点の側'], ['NC', 'b接点の側']], 10], ['3本線のセンサ', [['茶', '＋24V'], ['青', '0V'], ['黒', '出力']], 10],
  ['電磁接触器（MC）', [['1/L1 3/L2 5/L3', '主接点の入口'], ['2/T1 4/T2 6/T3', '主接点の出口'], ['A1 ・ A2', 'コイル'], ['13−14', '補助a接点'], ['21−22', '補助b接点']], 11], ['サーマルリレー（OL）', [['95−96', 'b接点（過負荷で開く）'], ['97−98', 'a接点（過負荷で閉じる）']], 12], ['3相モーター', [['U ・ V ・ W', '3本の線の入口']], 11], ['PLC', [['S/S', '入力の共通'], ['X0…', '入力'], ['COM', '出力の共通'], ['Y0…', '出力']], 15]
];
const RULE = [
  ['電源を切ってから、つなぐ', '切ったことを、テスターの電圧で確かめます。ほかの人が入れないように、札をかけるか鍵をかけます。'],
  ['1つの端子に、2本まで', 'できれば1本にします。足りないときは、となりの端子へ渡します。'],
  ['番号を通してから、圧着する', '線番の筒は、端子をつけたあとでは通せません。'],
  ['つないだら、引っぱる', '圧着した所とねじで締めた所を、軽く引いて確かめます。'],
  ['ダクトに、つめこまない', '線がつまると熱がこもり、あとから直せなくなります。'],
  ['動力と操作を、分けて通す', '太い200Vの線と、24Vの信号の線を一緒に束ねると、信号が乱れることがあります。'],
  ['通電の前に、確かめる', '図面の線を1本ずつ色でぬりながら、つながりを確かめます。＋24Vと0Vがつながっていないことも、テスターで見ます。'],
  ['1つずつ、動かす', 'はじめから全部を動かさず、入力、出力、動作の順に確かめます。'],
  ['変えたら、図面も直す', '現場だけ直して図面が古いままだと、次の人がまちがえます。']
];
const SRC = [
  ['リレーの端子の番号（コイル13・14、接点の番号）', 'オムロン MY 取扱説明書（RSコンポーネンツ掲載）', 'https://docs.rs-online.com/3809/A700000008068069.pdf'],
  ['電磁接触器とサーマルリレーの端子の番号', '三菱電機 S-Tシリーズ 取扱説明書', 'https://www.mitsubishielectric.co.jp/fa/products/lvd/lvsw/support/QR/pdf/st10st12st20.pdf'],
  ['サーマルの働き、正転・逆転の機械のインターロック', '三菱電機 電磁開閉器', 'https://www.mitsubishielectric.co.jp/fa/products/lvd/lvsw/items/lvms/'],
  ['自己保持とタイマの説明', '三菱電機「はじめてのシーケンサ 入門編」', 'https://fa-alarm.mitsubishielectric.co.jp/fa/service-support/global/satellite/pdf/jy997d41501e.pdf'],
  ['S/S端子のつなぎ方', '三菱電機 FAQ 入力配線（FX3シリーズ）', 'https://fa-faq.mitsubishielectric.com/faq/show/22272'],
  ['NPNとPNPのつなぎ方', 'ピーアンドエフ　センサの出力の説明', 'https://pepperl-fuchs.com/japan/ja/42485.htm'],
  ['端子1つの本数、テスターの使い方、線の色、安全', '日本プラントメンテナンス協会「3級技能検定の実技試験課題を用いた人材育成マニュアル」', 'https://waza.mhlw.go.jp/shidousya/pdf/denkikeihozen.pdf'],
  ['圧着端子の形、ねじのゆるみ', '日本電機工業会「制御盤内の電線接続方式」', 'https://www.jema-net.or.jp/jema/data/S7219(20231127).pdf'],
  ['ボタンの色', '厚生労働省 掲載「設備安全マニュアル」', 'https://www.mhlw.go.jp/content/11300000/001410515.pdf'],
  ['非常停止にb接点を使う理由', 'DigiKey 技術フォーラム', 'https://forum.digikey.com/t/topic/44293'],
  ['低圧電気取扱の特別教育', '厚生労働省 資料', 'https://www.mhlw.go.jp/content/11302000/000505516.pdf']
];
V.ref = p => {
  const v = X.page(1, 'shelf'), b = v.sc, go = n => `<button type="button" class="tgo" data-n="${n}">Term ${n}</button>`; b.innerHTML = X.head('資料棚') + '<div class="seg sg5"><button type="button">用語</button><button type="button">図記号</button><button type="button">番号</button><button type="button">心得</button><button type="button">出典</button></div><div class="ref"></div>'; const o = $('.ref', b), B = $$('.seg button', b);
  const set = k => {
    p.tab = k; B.forEach((q, i) => { q.classList.toggle('on', i === k); q.setAttribute('aria-pressed', i === k); }); b.scrollTop = 0;
    if (k === 0) { o.innerHTML = '<input class="find" type="search" placeholder="言葉を探す" aria-label="言葉を探す"><div></div>'; const l = o.lastElementChild, up = q => { const L = WORD.filter(w => !q || w[0].toLowerCase().includes(q.toLowerCase()) || w[1].includes(q)); l.innerHTML = L.map(([n, d, t]) => `<div class="it"><h4>${esc(n)}</h4>${rich(d)} ${go(t)}</div>`).join('') || '<p class="lead0">見つかりませんでした。短い言葉で、もう一度探してください。</p>'; wire(); }; $('input', o).oninput = e => up(e.target.value.trim()); up(''); }
    if (k === 1) { o.innerHTML = '<p class="lead0" style="margin-top:12px">横に線が走る図面での形です。よく使われる形を、簡単にして描いています。細かい決まりは、日本産業規格（JIS C 0617）で確かめてください。</p><div class="fig"></div>'; G.FIG.symall($('.fig', o)); }
    if (k === 2) o.innerHTML = '<p class="lead0" style="margin-top:12px">この実習盤で使う番号です。実物では、本体の表示と説明書を確かめてください。</p>' + PIN.map(([n, L, t]) => `<div class="it"><h4>${esc(n)}</h4><dl class="pn">${L.map(([a, d]) => `<dt>${esc(a)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>${go(t)}</div>`).join('');
    if (k === 3) o.innerHTML = '<h3>線を張るときの、9つの心得</h3>' + RULE.map(([n, d], i) => `<div class="it"><h4>${i + 1}. ${esc(n)}</h4>${esc(d)}</div>`).join('');
    if (k === 4) o.innerHTML = `<div class="src"><p>次の資料で確かめました（2026年12月）。</p><ul>${SRC.map(([w, t, u]) => `<li>${esc(w)}<br><a href="${u}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join('')}</ul><h3>この教材について</h3><p>電気の計算は、盤の上の機器と線から電圧と電流を求めて動かしています。ランプの電流、リレーが動く電圧、タイマの時間などの数字は、分かりやすいように決めたもので、特定の製品の値ではありません。</p><p>図記号は、日本産業規格（JIS C 0617）の原本とは照らし合わせていません。線の太さと色の決まりは、図面と職場の基準を確かめてください。</p><p>この教材で学べるのは、24Vの操作回路と、200Vの回路の考え方です。本物の200Vを扱う資格や教育の代わりにはなりません。</p><p>3Dの表示には three.js（MITライセンス）、文字には Kosugi Maru と BIZ UDPGothic を使っています。</p><p>記録と「自由配線」は、この端末の中だけに保存されます。どこにも送りません。</p>${solo ? '' : '<p>Safariの共有ボタンから「ホーム画面に追加」すると、全画面のアプリになり、電波がなくても使えます。記録は、追加する前のSafariとは別になります。</p>'}<p>バージョン ${esc(G.APP_VERSION || '')}</p></div>`;
    wire();
  }, wire = () => $$('.tgo', o).forEach(q => { q.onclick = () => { snd().click(); X.go('term', { n: +q.dataset.n }); }; });
  B.forEach((q, i) => { q.onclick = () => { snd().click(); set(i); }; }); set(p.tab || 0); return v;
};

/* ================= 制御盤の中 =================
   部品を選ぶと、そこへ近づいて、役目とつながる線を説明する */
const CAB = [
  ['elb', '漏電遮断器', '盤ぜんたいの元栓です。ショートと、電気が外へもれることの両方を見張り、危ないときに切ります。', '工場の200Vがここから入り、下の機器へ分かれていきます。', 1],
  ['cp', 'サーキットプロテクタ', '回路を小分けにして守る、小さなブレーカーです。', 'どのレバーが落ちたかで、ショートした回路が分かります。', 1],
  ['ps', 'DC24V 電源', '交流の200Vや100Vから、操作用の直流24Vを作ります。', '実習盤の＋24Vと0Vは、この部品の出口にあたります。', 1],
  ['saf', '安全リレー', '非常停止や安全扉を見張る、専用のリレーです。中が二重になっていて、片方の接点がくっついても止められます。', '危険が大きい機械では、ふつうのリレーのかわりにこれを使います。', 14],
  ['plc', 'PLC', 'ボタンやセンサの線を入力につなぎ、プログラムで判断して、出力につないだ機器を動かします。', '左が頭脳、まん中の青い帯が入力、右の赤い帯が出力です。', 15],
  ['ry', 'リレー', 'PLCの小さな出力を受けて、少し大きな電流を入り切りします。', '並べて使うので、1つずつに名札と線番をつけます。', 6],
  ['mc', '電磁接触器とサーマル', '上の段が200Vの3本を入り切りする電磁接触器、下の段がモーターを守るサーマルリレーです。', '赤いボタンは、サーマルの復帰です。', 12],
  ['inv', 'インバータ', '3相の電気を作り直して、モーターの速さを変える機器です。', '実習には出てきませんが、つなぐ端子はモーターと同じU・V・Wです。', 11],
  ['tb', '端子台', '盤の外へ行く線が、すべてここを通ります。', '番号順に並んでいるので、故障したときは、まずここで電圧を見ます。', 4]
];
let mk = null;
function frame(s, id) { const T = G.THREE; if (mk) { mk.parent && mk.parent.remove(mk); mk.geometry.dispose(); mk = null; } if (!id || !s) return; const f = s.sub['p_' + id], w = f.w - 0.2, h = f.h - 0.1, sh = new T.Shape(), r = (a, b, p) => { p.moveTo(-a / 2, -b / 2); p.lineTo(a / 2, -b / 2); p.lineTo(a / 2, b / 2); p.lineTo(-a / 2, b / 2); p.closePath(); }; r(w + 0.03, h + 0.03, sh); const q = new T.Path(); r(w, h, q); sh.holes.push(q); mk = new T.Mesh(new T.ShapeGeometry(sh), new T.MeshBasicMaterial({ color: new T.Color('#ffd21f').convertSRGBToLinear(), toneMapped: false, depthTest: false, transparent: true })); mk.renderOrder = 9; mk.position.set(f.t[0], f.t[1], 0.045); s.g.add(mk); X.lab.need = true; }
function cab() {
  const v = X.page(0.46, 'cab'), b = v.sc; b.innerHTML = X.head('制御盤') + '<p class="lead0">実際の盤の中です。部品をクリックすると、役目が分かります。3Dの盤を直接クリックしても選べます。</p><div class="cbx"></div><div class="cbd"></div>'; const o = $('.cbx', b), d = $('.cbd', b), s = X.lab && X.lab.st.cab;
  const pick = i => { snd().click(); const q = CAB[i]; $$('button', o).forEach((e, j) => { e.classList.toggle('on', i === j); e.setAttribute('aria-pressed', i === j); }); d.innerHTML = `<div class="it"><h4>${esc(q[1])}</h4><p>${esc(q[2])}</p><p>${esc(q[3])}</p><button type="button" class="tgo">Term ${q[4]}</button></div>`; $('.tgo', d).onclick = () => { snd().click(); X.go('term', { n: q[4] }); }; if (X.lab) { X.lab.go('cab/p_' + q[0]); frame(s, q[0]); } d.scrollIntoView({ block: 'nearest', behavior: X.calm() ? 'auto' : 'smooth' }); };
  CAB.forEach((q, i) => { const e = el(`<button type="button">${esc(q[1])}</button>`); e.onclick = () => pick(i); o.append(e); }); v.act = a => { const i = CAB.findIndex(q => 'part:' + q[0] === a); if (i >= 0) pick(i); }; v.off = () => frame(); const w = el('<p class="lead0" style="margin-top:14px">中のPLCを動かすプログラムは「PLC実験室」で学べます。</p>'), a = el(`<div class="menu"><a href="../plc-lab/">${icon('cube')}<span><b>PLC実験室を開く</b><small>ラダーを組んで、3Dの設備を動かします</small></span></a></div>`); b.append(w, a); return v;
}
/* 電線と工具 */
function tool() {
  const v = X.page(0.62, 'tool'), b = v.sc; b.innerHTML = X.head('電線と工具') + '<p class="lead0">盤の線は、長さをはかって切り、番号を通し、端に金具をつけてからねじで留めます。</p><h3>1本の線ができるまで</h3><div class="fig a"></div><h3>端につける金具</h3><div class="fig b"></div><h3>そろえる工具</h3>'; G.FIG.make($('.a', b)); G.FIG.lug($('.b', b)); b.append(el(`<div class="ref">${[['ワイヤストリッパ', '中の銅線を傷つけずに、皮だけをむきます。'], ['圧着工具', '金具の大きさに合う歯を選んで、最後までにぎります。とちゅうで離すと、抜けやすくなります。'], ['ドライバー', 'ねじの溝に合う大きさを使います。強さの決まったねじには、トルクドライバーを使います。'], ['テスター', '電圧と導通をはかります。使う前に、動くことが分かっている所で試します。']].map(([n, d]) => `<div class="it"><h4>${n}</h4>${d}</div>`).join('')}</div>`), el('<h3>くわしく学ぶ</h3>'), X.menu([['book', 'Term 4　渡り配線と端子台', 'きれいに配って、あとで調べやすくする', () => X.go('term', { n: 4 })], ['book', 'Term 5　テスターで探す', '24Vが来ている所の、境目を見つける', () => X.go('term', { n: 5 })]])); return v;
}
G.REF = { WORD, PIN, RULE, SRC, CAB, cab, tool };
})(window);
