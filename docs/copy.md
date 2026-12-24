# LP コピー素材

LP に載せる文言の正典。`src/` 側の実装と同時に更新する運用とする。

## タイトル / キャッチコピー

- タイトル: **REFLECTORBIT**
- 由来: _Reflect_（反射） + _Orbit_（軌道）
- キャッチコピー案:
  - 「弾くな、撃ち返せ。」
  - 「←/→ で回転、Space/Shift で軌道半径を変えて操る軌道反射アクション。」

## コンセプト（Concept セクション）

> 中心の Core を周回する Shield を操り、重力に引かれて加速する Meteor を反射。
> 弾き返したメテオは緑（味方色）に変わり、外周の Spawner を攻撃・破壊する——
> 「守る」だけでなく「反射して攻撃する」軌道アクション。

オリジナリティの核:

- **操作**: ←/→ で回転、Space/Shift で軌道半径を変える
- 反射した弾は味方色（緑）に変色——「防御 → 攻撃」への転換が視覚でわかる
- **内周ほど高スコア**（最大 2.2×）。攻めるほど報われるリスクリワード設計
- 最適反射で発動する **PERFECT REFLECT** でボーナス＆連鎖コンボ
- **Meteor は Normal / Arc（曲がる）/ Fast（高速）/ Heavy（要 2 回反射）の 4 種**。発射予告の色と軌道で見分けて反射する
- **Stage / Endless / Daily の 3 モード**。Daily は日付ベースの共通シードで同日プレイヤー同士の「今日の記録」を競える
- 遊ぶほど **Shield カラー（EMBER / AURORA / SOLAR）がコスメティックにアンロック**——スコアに影響しない見た目の到達目標
- **Core HP**: 最大 100（Hard は 80）。Meteor の直撃で −10、スコア 500 点ごとに +1。0 以下で GAME OVER
- **Stage 進行**: 外周 Spawner の撃破ノルマ（LEFT）を達成するとクリアボーナスと次ステージへ。**Stage 10 の先も続く**（11 以降は編成を変えながら終わりなく進む）
- **Spawner は 4 種**: Normal（静止砲台）/ Rotating（軌道移動）/ Warper（定期ワープ）/ **Boss**（高 HP・専用弾幕・"!! BOSS !!" HUD）——反射攻撃の見せ場が段階的に広がる

## 操作方法（How to Play セクション）

| キー                      | 動作                                                                                                 |
| ------------------------- | ---------------------------------------------------------------------------------------------------- |
| **← / →**（押しっぱなし） | Shield を反時計 / 時計回りに回転（手動操作・離すと停止）                                             |
| **Space**（押しっぱなし） | 軌道半径を縮小（内周へ）                                                                             |
| **Shift**（押しっぱなし） | 軌道半径を拡大（外周へ）                                                                             |
| **P**                     | ポーズ / 再開                                                                                        |
| **F2**                    | プレイ中に反射予告ラインの表示を切り替える                                                           |
| **↑ / ↓**                 | タイトルメニューを選択（Space/Enter で決定。MODE & DIFFICULTY では Easy/Normal/Hard の難易度を切替） |
| **R**                     | GAME OVER で同じモード・難易度のまま即リトライ（Space はタイトルへ戻る）                             |

> 軌道半径を能動的に変えて、Meteor の落下タイミングと Shield の位置を合わせる。
> 内周に寄るほどリスクが高まる代わりにスコア倍率が上がり、外周は安定してコンボを繋ぎやすい。
>
> **キー割当**: SETTINGS の KEY BINDINGS で変更できる（縮小 / 拡大 / 左回転 / 右回転 / ポーズの 5 操作）。
>
> **タップ / ホールド**: Space / Shift を短くタップ（&lt;0.15s）すると ±48px ダッシュ、
> 長押しはゆっくりと半径を変化させる。瞬間的な位置合わせと継続的な軌道調整を使い分ける。
> **アップグレードカード**: 偶数ステージのクリア時に 3 枚から 1 枚を選ぶ（全 9 種、1 ランで最大 5 枚）。
> PERFECT 判定角・軌道半径の変化速度・コンボ猶予などを強化し、同じステージでも別の強みで攻略できる。
>
> タイトルメニューの「MODE & DIFFICULTY」で ←/→ により **Stage / Endless / Daily** のモードを、
> ↑/↓ により **Easy / Normal / Hard** の難易度を切り替えられる。

Web 版はタッチ / ポインタ操作にも対応。

> 操作表の下には Space=縮小 / Shift=拡大 の対比を見せる図解動画（HyperFrames 生成、
> `public/videos/how-to-play.mp4`/`.webm`）を併設。動画と操作表で役割を重複させず、
> 操作表の情報だけで完結する構成にする（動画はあくまで視覚的補助）。

## トレーラー（Trailer セクション、草案・詳細は `docs/video.md`）

- 見出し: **トレーラー**
- リード: 「反射して攻撃する軌道アクションを、プレイ画面のダイジェストで。」
- 再生ボタン: 「クリックしてトレーラーを再生」
- 注記: 「※ 音声なし・ループ再生」
- 現状はスクリーンショット3枚のスライドショーによる**プレースホルダ**動画（実写プレイ映像の収録は #85 待ち、詳細は `docs/video.md`）

## スクリーンショット（Screenshots セクション）

- 見出し: **実際の画面**（eyebrow は Screenshots）
- 本体 `assets/press/screenshot-{title,playing,gameover}.png`（#411）を `public/screenshots/` に反映し、タイトル画面・プレイ中・GAME OVER の 3 枚をギャラリー表示
- キャプション例: 「タイトル画面」/「プレイ中—STAGE / LEFT / COMBO / RISK と Core HP」/「GAME OVER—Core HP 0 で終了」
- 本体でスクショが差し替わったら同じ手順で LP 側も更新する

## 試遊（Playable Demo セクション）

- 見出し: **その場で試遊**
- リード: 「ブラウザ版をその場で起動。読み込みは「起動」を押したときだけ走るので、モバイルや低速回線でも軽い。」
- 起動ボタン: 「クリックして試遊を起動」（補足: 「←/→ で回転、Space/Shift で半径 / Web 版はタッチも対応」）
- フォールバック: 「うまく動かない場合はブラウザ版を別タブで開く。」 → <https://reflectorbit-play.keroway.com>

## CTA

- 主 CTA: 「▶ ブラウザで今すぐプレイ」 → <https://reflectorbit-play.keroway.com>
- 副 CTA: 「ネイティブ版をダウンロード」 → <https://github.com/keroway/reflectorbit-releases/releases/latest>
  （成果物配布専用の公開リポジトリ。本体ソースは非公開のまま）
  - `src/consts.ts` の `DOWNLOAD_AVAILABLE` で有効/無効を切替（現在 true）

## ダウンロード（Download セクション）

| プラットフォーム      | ファイル名                        |
| --------------------- | --------------------------------- |
| Linux (x86_64)        | `reflectorbit-linux-x86_64`       |
| macOS (Apple Silicon) | `reflectorbit-macos-aarch64`      |
| Windows (x86_64)      | `reflectorbit-windows-x86_64.exe` |

- 「最新リリースを見る」 → <https://github.com/keroway/reflectorbit-releases/releases/latest>
- ※ 配布バイナリは未署名のため初回起動時に OS 警告が出る場合がある（macOS: 右クリックで「開く」を選択 / Windows: 「詳細情報」→「実行」を選択）。

## フッター

- ゲーム本体（本体ソースの公開後）: <https://github.com/keroway/reflectorbit>
- 制作者 GitHub（本体非公開時のフォールバック先・到達可能）: <https://github.com/keroway>
  - `src/consts.ts` の `SOURCE_AVAILABLE` で切替（現在 false。本体ソースは非公開のまま運用する方針）
- 制作: keroway

## 404 ページ（src/pages/404.astro）

世界観（軌道・反射）に寄せたダーク / ネオン調の 404。トップとブラウザ版プレイへ復帰させる。

- ラベル: 「Error 404 — Off Orbit」
- 見出し: 「404」 → 「軌道を外れた」
- 本文: 「お探しのページは重力圏の外へ弾き飛ばされたようだ。リンクが古いか、ページが移動した可能性があります。」
- 主 CTA: 「↩ トップに戻る」 → `/`
- 副 CTA: 「▶ ブラウザで遊ぶ」 → <https://reflectorbit-play.keroway.com>
