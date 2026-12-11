# みんなの盤あそび

1台の端末で1〜4人で遊べるボードゲーム集です。ビルド不要で、`index.html` を開けば動きます。

- **Four in a Row**：列を選んでコマを落とす四目並べ。盤は 6×5 / 7×6 / 8×7 / 9×7 / 10×8
- **五目並べ**：13×13 / 15×15。禁じ手なし、6つ以上も勝ち
- **かさねてサンモク**：大きいコップを小さいコップにかぶせられる三目並べ（1〜2人）
- **四方早押し**：画面の四面に1人ずつ座る早押し対決（2〜4人）
- **くるくるリバーシ**：1手ごとに、盤の輪が1マスずつ回るリバーシ。6×6 / 8×8 / 10×10、右・左・交互・なし（1〜2人）
- **はしわたし**：点と点の間に棒を置き、先に向こう岸までつないだら勝ち。赤は上→下、青は左→右。棒は交差できない。小 / 中 / 大（1〜2人）
- **通せんぼ**：1マス進むか壁を置くかを選び、先に向こう側へ着いたら勝ち。赤は上→下、青は左→右。5×5 / 7×7 / 9×9（1〜2人）
- **トランプ間違い探し**：散らばったカードを覚え、カーテンの後に1枚だけ変わったカードを当てる。かんたん6枚・ふつう10枚・むずかしい15枚（何人でも）
- **ハイ＆ロー**：次のカードが上か下かを声で予想し、タップした場所に次のカードを出す。並べ方は3種類（何人でも）

## ルール

- **Four in a Row**：先に4つ並べたら勝ち（初期設定 8×7）
- **五目並べ**：先に5つ並べたら勝ち（初期設定 13×13）
- **かさねてサンモク**：大・中・小のコップを2つずつ持ち、置くか動かして3つ並べたら勝ち。動かして相手の3つ並びが現れたら相手の勝ち
- **四方早押し**：数かぞえ・体内時計・連打・反射神経の4ルールとミックス。3 / 5点先取

Four in a Row と五目並べは、1人ならCPUと対戦、2人は1対1、3人は2対1、4人は2対2のチーム戦です。CPUが入るのは1人のときだけです。

CPUの強さは、よわい / ふつう / つよい。

## 公開（GitHub Pages）

Settings → Pages → Source を「Deploy from a branch」、Branch を `main` / `(root)` にして保存します。

## 構成

- `js/engine.js`：盤と勝敗判定、CPU（αβ探索）。ブラウザでは Web Worker として別スレッドで動く
- `js/cups.js`：かさねてサンモクのルールとCPU
- `js/cups-view.js`：かさねてサンモクの盤と操作
- `js/quick.js`（体内時計の邪魔もここ）：四方早押しのルールと画面
- `js/reversi.js`：くるくるリバーシのルールとCPU
- `js/reversi-view.js`：くるくるリバーシの画面
- `js/bridge.js`：はしわたしのルールとCPU
- `js/bridge-view.js`：はしわたしの画面
- `js/maze.js`：通せんぼのルールとCPU
- `js/maze-view.js`：通せんぼの画面
- `js/cards.js`：トランプの共通部品
- `js/cards-view.js`：ハイ＆ローの画面
- `js/spot.js`：トランプ間違い探し
- `js/sound.js`：効果音
- `js/app.js`：画面と進行。ゲームは `GAMES` に追加
- `css/style.css`：見た目
- `test/engine.test.js`：`node test/engine.test.js`
- `test/cups.test.js`：`node test/cups.test.js`
- `test/reversi.test.js`：`node test/reversi.test.js`
- `test/bridge.test.js`：`node test/bridge.test.js`
- `test/maze.test.js`：`node test/maze.test.js`
- `test/cards.test.js`：`node test/cards.test.js`
