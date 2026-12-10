# みんなの盤あそび

1台の端末で1〜4人で遊べるボードゲーム集です。ビルド不要で、`index.html` を開けば動きます。

- **Four in a Row**：列を選んでコマを落とす四目並べ。盤は 6×5 / 7×6 / 8×7 / 9×7 / 10×8
- **五目並べ**：13×13 / 15×15。禁じ手なし、6つ以上も勝ち
- **かさねてサンモク**：大きいコップを小さいコップにかぶせられる三目並べ（1〜2人）

## ルール

- **Four in a Row**：先に4つ並べたら勝ち（初期設定 8×7）
- **五目並べ**：先に5つ並べたら勝ち（初期設定 13×13）
- **かさねてサンモク**：大・中・小のコップを2つずつ持ち、置くか動かして3つ並べたら勝ち。動かして相手の3つ並びが現れたら相手の勝ち

Four in a Row と五目並べは、1人ならCPUと対戦、2人は1対1、3人は2対1、4人は2対2のチーム戦です。CPUが入るのは1人のときだけです。

CPUの強さは、よわい / ふつう / つよい。

## 公開（GitHub Pages）

Settings → Pages → Source を「Deploy from a branch」、Branch を `main` / `(root)` にして保存します。

## 構成

- `js/engine.js`：盤と勝敗判定、CPU（αβ探索）。ブラウザでは Web Worker として別スレッドで動く
- `js/cups.js`：かさねてサンモクのルールとCPU
- `js/cups-view.js`：かさねてサンモクの盤と操作
- `js/app.js`：画面と進行。ゲームは `GAMES` に追加
- `css/style.css`：見た目
- `test/engine.test.js`：`node test/engine.test.js`
- `test/cups.test.js`：`node test/cups.test.js`
