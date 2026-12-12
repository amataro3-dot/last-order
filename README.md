# LAST ORDER(ラストオーダー)

Muddy's Games の怪盗ゲーム。舞台は横浜・大倉山のまわり。怪盗1人が逃げて、刑事チームが推理して追いかける。2〜8人(ひとり練習は CPU と)。

- 仕様・引き継ぎ: `amataro3-dot/muddys-notes` の `last-order/`
- 公開: https://muddys-games.com/last-order/ (GitHub Pages)

## ファイル
| ファイル | 中身 |
| --- | --- |
| `map.js` | 地図(マス・つなぎ方・画面の位置)。マスを足す・消す・動かすときは、ここだけ直す |
| `rules.js` | ルール(数字は `RULES`)と CPU。画面なし |
| `draw.js` | 地図を SVG で描く |
| `main.js` | 画面の切りかえ・ひとり練習・対戦(ルーム) |
| `net.js` | Firebase(サイト共通のプロジェクト。`lo-rooms`、怪盗の居場所は `lo-secret`) |
| `backguard.js` | 戻るボタンの確認(全ゲーム共通) |
| `tests/sim.mjs` | ルールの確認と、CPU 同士の勝ちの割合(`node tests/sim.mjs`) |
| `tools/set-version.mjs` | キャッシュよけの番号をそろえる(`node tools/set-version.mjs 2`) |

## しくみ(対戦)
- 怪盗の居場所は `lo-secret/{ルーム}/{怪盗のuid}` に書く(怪盗にしか読めない)。
- 怪盗の居場所が関わる判定(逮捕・聞き込み・姿を見せる・時間切れ)は、怪盗のスマホが進める。
- 刑事は `game/moves/p{コマ}` に行き先を書く。全員そろうか時間切れで、怪盗のスマホが動かす。
- 怪盗の接続が60秒切れたら、管理者のスマホが「刑事の勝ち」にする。
