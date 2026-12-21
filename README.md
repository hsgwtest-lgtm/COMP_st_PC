# COMP_st_PC

COMPJ の教材アプリを、PCで開ける**1つのHTMLファイル**にしたものです。社内展開用。

| ファイル | 中身 |
| --- | --- |
| `index.html` | 3つのアプリを並べた入口と、PCでの操作のしかた |
| `plc-lab.html` | PLC実験室（PLCとラダー）約1.6MB |
| `wiring-lab.html` | 配線実験室（電気配線）約1.6MB |
| `line-lab.html` | ライン実験室（生産ライン）約1.5MB |

どのファイルも、それだけで動きます。外から読み込む物はないので、ネットにつながっていないPCでも使えます。Microsoft Edge か Google Chrome で開いてください。

## 配り方

- **ファイルで配る**：共有フォルダなどに置き、ダブルクリックで開きます。
- **GitHub Pages**：Settings → Pages → Branch を `main`・`/ (root)` にすると、`https://hsgwtest-lgtm.github.io/COMP_st_PC/` で入口が開きます。

進み具合は、使っているブラウザの中に残ります。ブラウザやPCを変えると、はじめからになります。

## PCでの操作

| したいこと | 操作 |
| --- | --- |
| 見たい所に近づく | 3Dの設備をクリック |
| 回す・動かす・拡大 | ドラッグで回す、右ドラッグ（ホイールを押してのドラッグ）で動かす、ホイールで拡大・縮小 |
| 押しボタン | 押している間だけ入ります。`Shift`＋クリック（または右クリック）で押したままになり、もう一度クリックすると離れます |
| 2つを同時に押す | 1つを押したままにして、もう1つをクリックします。数字キーでも押せます |
| 数字キー | PLC実験室は `0`〜`3` で X0〜X3、配線実験室は `1`〜`9` で PB1〜PB9。キーは同時に押せます |
| 戻る | `Esc` |

## スマホ版（hsgwtest-lgtm/information）との違い

- マウスとキーボードで操作できるようにした（上の表）。押したままのボタンには、黄色い点線か「押したまま」の札がつきます。画面を移ると、押したままのボタンはすべて離れます
- 画面の言葉を、PCの操作に合わせた（「タップ」→「クリック」、「指でなぞる」→「ドラッグする」など）
- オフライン用の仕組み（service worker）と、ホーム画面に追加するための設定を外した
- 記録の名前を `pc-plclab1`・`pc-wirelab1`・`pc-linelab1` にした。同じブラウザでも、スマホ版の記録とは混ざりません
- 版番号は `PC 1.0.0` から数える

## 直し方

```sh
# 1. src/ のファイルを直し、そのアプリの version.js の番号を上げる
# 2. 1つのHTMLに組み立て直す
node tools/build.mjs
# 3. まとめて確かめる（3アプリの検査、共通の部品、組み立て直し忘れ）
node tools/check.mjs
```

- `src/` は、hsgwtest-lgtm/information の `a4f2dad`（PLC実験室 1.1.0・配線実験室 1.0.0・ライン実験室 1.0.0）の写しに、PC向けの直しを入れたものです。スマホ版を直しても、こちらには自動では入りません。同じ直しを入れてください（`src/*/README.md` はスマホ版の説明のままです）。
- 画面に新しい漢字を使ったら、フォントを作り直します：
  `python3 src/plc-lab/tools/build-fonts.py src/plc-lab <@fontsource の場所>`、配線とラインは `python3 src/compj/tools/build-fonts.py src/wiring-lab <@fontsource の場所>`（`src/` の中で実行）
- `tools/build.mjs` は、CSS・JS・フォント・アイコンを、元のファイルと1文字も変えずに中へ入れます。外のファイルを読む所が残っていると、止まって知らせます。

## 使っているもの

- [Three.js](https://threejs.org/) r128（MIT License）
- Kosugi Maru（Apache License 2.0）、BIZ UDPGothic（SIL Open Font License 1.1）。画面に出る文字だけを抜き出しています

使用許諾の文は、各HTMLファイルの最後（`<script type="text/plain" id="licenses">`）にも入っています。
