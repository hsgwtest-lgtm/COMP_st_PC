# 画面に出る文字だけを集めて、フォントを1ファイルずつにまとめる
#   python3 compj/tools/build-fonts.py <アプリのフォルダ> <@fontsource の場所>
#   アプリの js・css・index.html に加えて、アプリが読み込む compj の部品の文字も集める
#   必要なもの：pip install fonttools brotli ／ npm i @fontsource/kosugi-maru @fontsource/biz-udpgothic
import glob, os, re, sys, tempfile
from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont

app, root = sys.argv[1], sys.argv[2]
html = open(app + '/index.html', encoding='utf-8').read()
share = [os.path.normpath(os.path.join(app, f)) for f in re.findall(r'(?:src|href)="(\.\./compj/[^"]+\.(?:js|css))"', html) if 'three.min' not in f]
text = html + ''.join(open(f, encoding='utf-8').read() for f in glob.glob(app + '/js/*.js') + [app + '/css/app.css'] + share)
used = {ord(c) for c in text if ord(c) > 0x7e}
base = {c for a, b in [(0x20, 0x7f), (0x3000, 0x3020), (0x3041, 0x3097), (0x309b, 0x309f), (0x30a0, 0x3100), (0xff01, 0xff5f)] for c in range(a, b)}
# コメントや名前に打ち込まれやすい、設備の言葉
extra = {ord(c) for c in '搬送供給昇降旋回回転把持解放吸着真空圧力流量温度湿度重量速度加速減速停止起動非常異常警報点灯点滅表示検出検査判定良品不良品排出投入払出整列位置決原点復帰待機完了開始終了準備確認選択切替左右前後上下開閉入出力内外大中小高低長短強弱青赤黄緑白黒橙紫灰第一二三四五六七八九十百千万円個数量回秒分時日月年工程作業設備機械装置治具金型溶接塗装組立加工洗浄乾燥梱包出荷倉庫棚箱袋瓶缶板棒軸弁管槽炉冷却加熱油水気電源線端子盤操作制御信号通信接続遮断安全扉柵人手自動手動連続単独運転保全点検修理交換記録履歴品種段取設定変更初期値現在目標上限下限範囲以上以下未満'}
want = used | base | extra
out = app + '/fonts'; os.makedirs(out, exist_ok=True)

for pkg, w in [('kosugi-maru', 400), ('biz-udpgothic', 400), ('biz-udpgothic', 700)]:
    left, parts, tmp = set(want), [], tempfile.mkdtemp()
    files = sorted(glob.glob(f'{root}/{pkg}/files/{pkg}-*-{w}-normal.woff2'), key=lambda f: (not re.search(r'-\d+-\d+-normal', f), f))
    for f in files:                                   # 文字の範囲ごとに分かれたファイルから、使う文字だけ抜く
        font = TTFont(f); hit = left & set(font.getBestCmap())
        if not hit: continue
        o = subset.Options(); o.layout_features = []; o.drop_tables += ['GSUB', 'GPOS', 'GDEF', 'BASE', 'vhea', 'vmtx', 'VORG', 'STAT', 'DSIG', 'meta']; o.hinting = False; o.notdef_outline = True; o.name_IDs = ['*']
        s = subset.Subsetter(o); s.populate(unicodes=hit); s.subset(font); font.flavor = None
        p = f'{tmp}/{len(parts)}.ttf'; font.save(p); parts.append(p); left -= hit
    m = Merger().merge(parts); m.flavor = 'woff2'; p = f'{out}/{pkg}-{w}.woff2'; m.save(p)
    n = set(TTFont(p).getBestCmap())
    print(f'{pkg}-{w}: {len(n)}文字 {os.path.getsize(p) // 1024}KB ／ フォントにない文字: ' + ''.join(map(chr, sorted(used - n))))
