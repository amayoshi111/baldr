# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## コマンド

パッケージマネージャーは bun。

- `bun run dev` — 開発サーバー
- `bun run lint` / `bun run fmt` — Vite+ (`vp check`) による整形と lint の検査 / 自動修正
- `bun run check` — 型検査(`svelte-check`)
- `bun run test` — テストを1回実行(Vite+ 同梱の Vitest)。単一ファイルは `bun run test src/lib/foo.spec.ts`、テスト名で絞るなら `bun run test -t "名前"`
- `bun run build` — 本番ビルド
- `bun run preview` — ビルド結果を Workers のローカル実行環境で動かす(`http://127.0.0.1:4173`。Access の代役つき。下の「認証とデプロイ」参照)
- `bun run db:migrate` — `migrations/` をローカルの D1(`.cloudflare/state`)に適用。`bun run dev` の前に一度実行する
- リモートの D1 へのマイグレーションは、main へのマージ時に GitHub Actions が適用する(手元からは流さない)
- `bun run db:seed` — ローカルの D1 を見本データ(`scripts/seed.sql`)に置き換える。**ローカルで登録した塗料は全件消える。** `db:migrate` の後に実行する
- `bun run gen:catalog` — 入力補完用の塗料一覧 `static/catalog.json` を公開データセットから再生成(生成物はコミットする)

`bun test` は Bun 組み込みのテストランナーが起動してしまうので使わない(Vitest は `bun run test`)。

Worker の設定は `cloudflare.config.ts`(`@sveltejs/adapter-cloudflare` 10 から。`wrangler.jsonc` は読まれない)。コマンドは Cloudflare の CLI `cf` を使う。
型定義 `.cloudflare/types/index.d.ts` は `svelte-kit sync`(`check` が毎回実行する)が `cloudflare.config.ts` から生成する。コミットしない。

## SvelteKit v3 の注意

v2 までの記事やコード例はそのまま使えない。

- `svelte.config.js` は無い。アダプターとコンパイラの設定は `vite.config.ts` の `sveltekit()` に渡す
- D1 や R2 のバインディングは `import { env } from "cloudflare:workers"` で取得する(`event.platform.env` は使えない)
- `src/lib` は `#lib` で import する(雛形の既定。`package.json` の `imports` で定義)

## ツールチェイン(Vite+)

開発サーバー、ビルド、テスト、lint、整形は Vite+ (`vite-plus`、コマンドは `vp`) に統一している。設定は `vite.config.ts` に書く(`.oxlintrc.json` などは作らない)。

- テストの import は `vitest` ではなく `vite-plus/test`、`defineConfig` は `vite-plus` から
- `.svelte` に対する範囲: 整形は全体、lint は `<script>` の中だけ(テンプレートは対象外。未使用変数も `.svelte` では検出されない)。
  型とテンプレートの検査は `bun run check`(`svelte-check`)が担う
- Markdown は整形の対象外にしている

## 依存関係

- 依存は最小限にする。数行で書けるものにライブラリを足さない
- `vite` は `@voidzero-dev/vite-plus-core` への別名で、`package.json` の `devDependencies` と `overrides` の2か所に同じ値を書く。
  `vite-plus` を上げるときは、その版が依存する `vite` の値(`node_modules/vite-plus/package.json`)に2か所とも合わせる。
  Dependabot は別名の依存を更新しないので、`vite-plus` の更新 PR では手で合わせる
- `overrides.ws`(`^8.23.4`)は脆弱性対策。miniflare と `@cloudflare/vite-plugin` が脆弱な 8.23.1 を完全固定で持つ。
  両方が 8.23.4 以上に依存するようになったら消す(消した後に `bun audit` が 0 件であることを確かめる)
- `wrangler` は、テストの `getPlatformProxy` と `scripts/seed.ts` が使うので依存に残している(コマンドは `cf` を使う)

## 何を作るか

所有している模型用塗料を管理する個人用 Web アプリ。
主な使い方は、店頭で品番か色名を検索して、持っている塗料かを確かめること。機能を足すときは、この使い方に効くかで判断する。

- 対象メーカー: GSIクレオス、Vallejo、Games Workshop(Citadel Colour。2026-03 から Warhammer Colour に改称)、タミヤ、ガイアノーツ、ターナー色彩、ホルベイン画材。
  画面に出す名前は各社が名乗る社名(法人格は省く)にする。これ以外は「ほかのメーカー」を選び、メーカー名を入力して登録する
- 店頭でスマートフォンから検索・登録する(モバイル幅を基準に画面を作る)
- 利用者は所有者1人

写真(1塗料1枚、任意)は未実装。色の無い品物(うすめ液など)は色名の欄に品名を入れる。登録日の D1 の列名は `purchased_at` のまま。

作らないもの: 質感(メタリック・クリアなど)の表示、色での絞り込み、残量管理、欲しい物リスト、メーカー間の近似色検索、オフライン対応。
登録し忘れた塗料の検出は対象外(利用者の責任)。

## 確定している制約

- デプロイ先は Cloudflare。**無料枠を超えない**こと。有料プラン前提の機能は採用しない
- データベースは Cloudflare D1(SQLite 互換)。Cloudflare 外のデータベースサービスは使わない
- 認証は Cloudflare Access と、Worker 側でのトークンの検証の二重にする(下の「認証とデプロイ」参照)。認証なしで書き込みや画像アップロードができる経路を作らない
- パッケージマネージャーは bun
- フレームワークは SvelteKit + `@sveltejs/adapter-cloudflare`
- スタイルは Panda CSS、UI 部品は Ark UI(Svelte 版)を使う。ダイアログや数値入力など HTML 標準の要素で足りるものは標準の要素を使う
- デプロイは GitHub Actions から行う。URL は `workers.dev` のまま(独自ドメインは使わない)
- 機微な値(トークン、アカウント ID、workers.dev の URL、Access のチーム名と AUD タグ)をリポジトリとワークフローのログに出さない。公開リポジトリなので、ログも誰でも読める

## 無料枠から来る決まり

Workers は CPU 10ms/リクエスト、D1 は走査した行数で課金される。

- **画像の縮小はブラウザ側で行ってからアップロードする。** CPU 10ms の制限があるため Worker 内で画像処理はしない
- 画像の実体は R2、D1 にはオブジェクトのキーだけを持つ
- 絞り込みに使う列にはインデックスを張る
- スキーマ変更は D1 のマイグレーションファイルとしてコミットする(ダッシュボードで直接変更しない)。
  1ファイルに1文だけを書き、`--` のコメントは書かない(テストが改行を空白に置き換えて流すため)
- D1 を使う関数は `D1Database` を引数で受け取る。テストは `getPlatformProxy`(保存なし。D1 だけを書いた設定を渡す)の D1 にマイグレーションを流して実行する

## 画面とスタイル

画面は、塗料を色見本つきで並べる一覧として作る。「持っている」「持っていない」を大きな見出しや判定の表示で強調しない。

- 白地に、文字は `ink`、補足は `sub` を使う。色が付くのは塗料の色見本だけにする
- 塗料の行は、色見本、品番と色名、右端の本数(「2本」のように単位を付ける)の順に並べる。本数を行の先頭に置くと番号に見える
- 検索欄は画面の上端に固定し、結果を欄のすぐ下に並べる。キーボードを出したまま、入力欄と結果を続けて見られるようにする
- 名前は省略記号で切らずに折り返す
- 色(`ink` など)は `panda.config.ts` のトークン、文字組みと共通の形は `src/lib/ui.ts`
- Panda CSS は `@pandacss/vite` で組み込み、生成物 `styled-system/` は `bun install`(`prepare`)が作る。import は `#styled-system/css`
- `css()` の引数はビルド時に決まる値で書く(実行時の値を渡すと CSS が出力されない)。状態で切り替えるときは別々の `css()` を選ぶ。
  同じプロパティを上書きしたいときは `cx()` で重ねず、1つの `css()` に書く
- フォームは `use:enhance` で `update({ reset: false })` を使う(既定の初期化は、値を変えていない入力欄を空にしてしまう)
- `#lib/...` の import は拡張子まで書く(`#lib/server/paints.ts`)

## 認証とデプロイ

Worker の手前で Cloudflare Access がログインを求め、Worker 側でも Access が要求に付けた署名付きトークンを検証する(`src/hooks.server.ts`、`src/lib/server/access.ts`)。
Access の設定が外れたり誤ったりしても、検証できない要求は 403 で止まる。

- 検証に使う `TEAM_DOMAIN` と `POLICY_AUD` は Worker のシークレット。未設定なら全要求を拒否する。設定と復旧の手順は `docs/operations.md`
- 静的アセット(`static/` と `/_app/`)は Worker を通らずに配信され、守っているのは Access だけ。公開されて困るものを `static/` に置かない。
  写真は R2 に置き、Worker を通る経路から返す
- 開発サーバーは検証しない(`$app/env` の `dev`。ビルド時に決まる定数で、ビルド結果では常に false)。検証を外すための設定や環境変数は作らない
- `bun run preview` では `scripts/preview.ts` が Access の代役をする(鍵を作って公開し、要求にトークンを付けて Worker に渡す)。
  Worker に直接つなぐ `http://127.0.0.1:4174` は、本番で Access を通らなかった要求と同じく 403 になる。
  代役は誰にでもトークンを付けるので、待ち受けは手元の端末(127.0.0.1)に限っている

デプロイは `.github/workflows/deploy.yml`。main への push で、lint・型検査・テスト・ビルド、マイグレーションの適用、デプロイ、「ログインなしでは `/api/paints` を読めない」ことの確認までを1つのジョブで行う。
デプロイは `cf deploy --prebuilt` で、直前の `bun run build` の出力(`.cloudflare/output`)をそのまま出す。手元からはデプロイしない。

- マイグレーションは、適用済みのファイルを書き換えず、新しい番号のファイルを足す。デプロイより先に適用されるので、古いコードが動かなくなる変更(列の削除など)は2回のマージに分ける

## 入力補完のデータ

候補は二つの合成: 公開データセット [Arcturus5404/miniature-paints](https://github.com/Arcturus5404/miniature-paints)(MIT ライセンス)と、利用者自身の登録履歴。

- データセットの色名は英語のみで、日本語名は無い。日本語の色名は登録履歴からしか補完されない
- データセットに無い塗料も手入力で登録できること(補完は補助であり、登録の前提条件にしない)
- `static/catalog.json` はブラウザが静的ファイルとして取得する。候補と色の表示に D1 の読み取りは発生しない
- メーカー公式サイトから色名や色を取得してリポジトリに入れない(タミヤは私的利用を超える複製・転載を禁じている)

## Dependabot

同じ所有者の `lazy-note` リポジトリの `.github/dependabot.yml` と同じ方針にする。

- `cooldown` は、パッケージ側だけ `default-days: 7` を書く(公開から7日未満の版は更新対象にしない)。
  `github-actions` 側は書かず、GitHub の既定に任せる(2026-07-14 から、設定が無くても全エコシステムの version updates に3日の cooldown が掛かる)

<!--
出典(Claude Code は HTML コメントを読み込まないので、人が確かめるための記録として置く)

- https://svelte.dev/docs/kit/adapter-cloudflare
- https://viteplus.dev/guide/local-cli
- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/d1/platform/pricing/
- https://developers.cloudflare.com/d1/platform/limits/
- https://developers.cloudflare.com/r2/pricing/
- https://panda-css.com/docs/installation/svelte
- https://ark-ui.com/svelte/docs/components/combobox
- https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta/name/viewport
- https://developer.chrome.com/blog/viewport-resize-behavior
- https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/
- https://github.com/Arcturus5404/miniature-paints/tree/main/paints
- https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference
- https://github.blog/changelog/2026-07-14-dependabot-version-updates-introduce-default-package-cooldown/
- https://code.claude.com/docs/en/memory
-->
