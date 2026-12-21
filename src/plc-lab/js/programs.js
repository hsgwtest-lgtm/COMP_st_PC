/* サンプルプログラム */
(function (G) {
'use strict';
const PP_STEPS = `
## 空圧ピック＆プレース（工程歩進）
# 開始条件：原位置にいて、取出台にワークがあり、払出台が空
LD X20, AND X22, AND X25, ANI X26, OUT M29
# 条件がそろったら工程1へ（M30は工程の実行中）
LD M1, AND M29, ANI M30, SET M31, SET M30
# 工程1 下降 → 下降端で工程2へ
LD M31, AND X23, SET M32, RST M31
# 工程2 吸着 → 吸着確認で工程3へ
LD M32, AND X24, SET M33, RST M32
# 工程3 上昇 → 上昇端で工程4へ
LD M33, AND X22, SET M34, RST M33
# 工程4 横へ前進 → 前進端で工程5へ
LD M34, AND X21, SET M35, RST M34
# 工程5 下降 → 下降端で工程6へ
LD M35, AND X23, SET M36, RST M35
# 工程6 吸着を切る → 0.3秒後に工程7へ
LD M36, OUT T6 K3
LD T6, SET M37, RST M36
# 工程7 上昇 → 上昇端で工程8へ
LD M37, AND X22, SET M38, RST M37
# 工程8 横へ後退 → 後退端でサイクル完了
LD M38, AND X20, RST M38, RST M30
# 縦軸 下降：工程1・2・5・6
LD M31, OR M32, OR M35, OR M36, OUT Y21
# 吸着：工程2〜5
LD M32, OR M33, OR M34, OR M35, OUT Y22
# 横軸 前進：工程4〜7
LD M34, OR M35, OR M36, OR M37, OUT Y20
`;
const LINE = `
## 供給とコンベア
# 4.5秒休んで0.5秒ONをくり返す
LD M1, ANI T1, OUT T0 K45
LD T0, OUT T1 K5
# 入口が空いていれば1個供給
LD T0, AND X17, OUT Y13
# 終端にワークがない間だけ正転
LD M1, ANI X12, OUT Y10
`;
const REJ = `
## 検査と排出（シフトレジスタ）
# 背の高い不良品を見つけたら記憶
LDP X13, SET M50
# 5cm送るごとに1ビットずつ先へ送る
LDP X16, SFTL M50 M100 K16 K1, RST M50
# 12ピッチ（60cm）先で排出。前進端で戻す
LDP M112, OR Y12, ANI X14, OUT Y12
`;
const ROBOT = `
## ロボット
# 終端にワークがあり、待機中でパレットがあれば起動
LD M1, AND X12, AND X30, AND X35, SET Y30
# 完了を受けたら起動を落とす
LD X32, OR M90, RST Y30
# 置くたびに生産数と位置番号を＋1
LDP X32, INC D0, INC D200
# 6個積んだら位置を0へ戻してパレット交換
LD>= D200 K6, MOV K0 D200, SET M20
LD M20, OUT Y32
# パレットが動き出したら交換指令を落とす
LD M20, ANI X35, RST M20
`;
const S = [
  { id: 'lamp', name: '押している間だけ点灯', st: 'panel', sig: ['X0', 'Y0'], term: 1,
    desc: '起動ボタンX0を押している間だけ緑ランプY0が点く、いちばん短いラダーです。',
    il: `# 起動ボタンを押している間だけ緑ランプ\nLD X0, OUT Y0` },
  { id: 'hold', name: '自己保持でコンベア運転', st: 'line', sig: ['X0', 'X1', 'Y10', 'Y0'], term: 4,
    desc: '起動で動き、手を離しても動き続け、停止で止まります。',
    il: `# 起動で保持、停止で解除（停止優先）\nLD X0, OR Y10, ANI X1, OUT Y10\n# 運転中は緑、停止中は赤\nLD Y10, OUT Y0\nLDI Y10, OUT Y1` },
  { id: 'holdb', hide: 1, name: 'b接点で配線した停止ボタン', st: 'panel', sig: ['X0', 'X1', 'Y10'], term: 10, plant: { pb2nc: true },
    desc: '停止ボタンX1をb接点で配線した形。正常なときX1はONなので、ラダーはa接点で書きます。',
    il: `# X1は正常時ON。切れたら（押す・断線）止まる\nLD X0, OR Y10, AND X1, OUT Y10\nLD Y10, OUT Y0\nLDI Y10, OUT Y1` },
  { id: 'fr', name: '正転・逆転インターロック', st: 'line', sig: ['X0', 'X3', 'X1', 'Y10', 'Y11'], term: 4,
    desc: '起動X0で正転、予備X3で逆転。反対側が動いている間は入りません。',
    il: `# 正転：逆転中は入らない\nLD X0, OR Y10, ANI X1, ANI Y11, OUT Y10\n# 逆転：正転中は入らない\nLD X3, OR Y11, ANI X1, ANI Y10, OUT Y11` },
  { id: 'flick', name: 'フリッカと起動予告', st: 'panel', sig: ['X0', 'M0', 'T0', 'Y2', 'Y4', 'Y10'], term: 5,
    desc: '起動を押すと黄ランプが点滅してブザーが鳴り、3秒後にコンベアが動きます。',
    il: `# 運転指令を保持\nLD X0, OR M0, ANI X1, OUT M0\n# 3秒の予告時間\nLD M0, OUT T0 K30\n# 0.5秒ごとの点滅\nLD M0, ANI T2, OUT T1 K5\nLD T1, OUT T2 K5\n# 予告中：黄ランプ点滅とブザー\nLD M0, ANI T0, MPS, AND T1, OUT Y2, MPP, OUT Y4\n# 予告が終わったら運転\nLD T0, OUT Y10` },
  { id: 'count', name: '5個流したら止まる', st: 'line', sig: ['X0', 'X10', 'C0', 'Y10', 'Y0'], term: 6,
    desc: '入口センサで数え、5個目で止まります。リセットX2でやり直せます。',
    il: `# 起動で運転、5個で停止\nLD X0, OR Y10, ANI X1, ANI C0, OUT Y10\n# 入口センサで数える\nLD X10, OUT C0 K5\n# 満了ランプ\nLD C0, OUT Y0\n# リセット\nLD X2, RST C0\n# 2秒ごとに供給\nLD Y10, ANI T1, OUT T0 K20\nLD T0, OUT T1 K3\nLD T0, AND X17, OUT Y13` },
  { id: 'cyl', name: 'シリンダ1往復', st: 'pp', sig: ['X0', 'Y20', 'X21', 'X20'], term: 8,
    desc: '起動で横軸が前進し、前進端のオートスイッチを見て戻ります。',
    il: `# 後退端にいるとき起動で前進、前進端で戻る\nLD X0, AND X20, OR Y20, ANI X21, OUT Y20` },
  { id: 'pp', name: 'ピック＆プレース（工程歩進）', st: 'pp', sig: ['M1', 'Y21', 'X23', 'Y22', 'X24', 'X22', 'Y20', 'X21', 'X20'], term: 8,
    desc: '8つの工程を順番に進める、生産設備でいちばん出番の多い形です。',
    il: `## 運転\n# 起動で連続運転、停止はサイクルの終わりまで動いて止まる\nLD X0, OR M1, ANI X1, AND X7, OUT M1\nLD M1, OUT Y0` + PP_STEPS },
  { id: 'robot', name: 'ロボット連携とパレタイジング', st: 'robot', sig: ['X12', 'X30', 'Y30', 'X31', 'X32', 'X33'], term: 11,
    desc: 'コンベアの終端からロボットがつかみ、2×3のパレットへ順番に積みます。',
    plant: { ng: [] },
    il: `## 運転\n# 起動で連続運転\nLD X0, OR M1, ANI X1, AND X7, AND X5, OUT M1\nLD M1, OUT Y0, OUT Y7\n# ロボット異常\nLD X34, SET M90\nLD X2, RST M90, OUT Y31` + LINE + ROBOT },
  { id: 'track', name: '不良品の追跡と排出', st: 'line', sig: ['X11', 'X13', 'X16', 'M100', 'M112', 'Y12'], term: 12,
    desc: '検査位置で見つけた不良を、ベルトの送りに合わせて記憶ごと運び、60cm先ではじき出します。',
    il: `## 運転\nLD X0, OR M1, ANI X1, AND X7, AND X5, OUT M1\nLD M1, OUT Y0, OUT Y7\nLD X34, SET M90\nLD X2, RST M90, OUT Y31` + LINE + REJ + ROBOT },
  { id: 'level', name: '水位のON/OFF制御', st: 'tank', plant: { valve: 0.35 }, sig: ['X40', 'X41', 'Y40'], term: 14,
    desc: '下限で給水を始め、上限で止めます。2点の間は前の状態を保ちます。',
    il: `# 下限を切ったら給水、上限で停止\nLDI X40, OR Y40, ANI X41, OUT Y40` },
  { id: 'pid', name: '水位のPID制御', st: 'tank', plant: { valve: 0.35 }, sig: ['Y40'], term: 14, trend: 1,
    desc: '水位60%を保つように、ポンプの回転数を連続で変えます。弁を動かして外乱を試せます。',
    il: `# 最初のスキャンで設定値を書く：目標60%、100ms周期、逆動作、Kp=300%、Ti=6.0秒\nLD SM402, MOV K2400 D10, MOV K100 D20, MOV K1 D21, MOV K300 D23, MOV K60 D24\n# 目標値D10と水位D100から、ポンプ指令D110を計算\nLD SM400, PID D10 D100 D20 D110` },
  { id: 'demo', name: '全自動ライン（デモ運転）', st: 'robot', plant: { valve: 0.35 }, sig: ['M1', 'Y10', 'X12', 'Y30', 'X31', 'X32', 'Y12', 'Y32'], term: 15,
    desc: '供給・検査・排出・ロボット・空圧・水槽までを1台のPLCで動かします。',
    il: `## 運転準備と自動運転
# 非常停止・扉が正常で、異常がなければ準備OK
LD X7, AND X5, ANI M90, OUT M0
# 自動運転：自動モードで起動。停止か準備OFFで解除
LD X0, OR M1, ANI X1, AND M0, AND X4, OUT M1` + LINE + REJ + ROBOT + PP_STEPS + `
## 水槽
# 下限で給水、上限で停止
LDI X40, OR Y40, ANI X41, OUT Y40
## 異常
# 横軸が3秒たっても前進端に届かない
LD Y20, ANI X21, OUT T10 K30
# ロボット異常か渋滞を記憶
LD X34, OR T10, SET M90
# リセット
LD X2, RST M90, OUT Y31
## 表示
# 自動運転中：緑
LD M1, OUT Y0, OUT Y7
# 準備OKで停止中：黄
LD M0, ANI M1, OUT Y2, OUT Y6
# 異常：赤の点滅とブザー
LD M90, AND SM412, OUT Y1, OUT Y5, OUT Y4` }
];
G.SAMPLES = S;
})(typeof window !== 'undefined' ? window : globalThis);
