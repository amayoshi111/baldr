# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 現状

一覧・検索・詳細・登録の画面と、認証、GitHub Actions からのデプロイまで。画像アップロード(写真)は未実装。
リモートの D1(`baldr`)は作成済みで、`cloudflare.config.ts` の `id` が指す。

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
- `bun run db:seed` — ローカルの D1 を見本データ(`scripts/seed.sql`)に置き換える。**ローカルで登録した塗料は全件消える。** `db:migrate` の後に実行する。
  `cf d1 query` は `--local` に対応していないので、`scripts/seed.ts` が wrangler に D1 だけの設定を渡して流す
- `bun run gen:catalog` — 入力補完用の塗料一覧 `static/catalog.json` を公開データセットから再生成(生成物はコミットする)

`bun test` は Bun 組み込みのテストランナーが起動してしまうので使わない(Vitest は `bun run test`)。

Worker の設定は `cloudflare.config.ts`(`@sveltejs/adapter-cloudflare` 10 から。`wrangler.jsonc` は読まれない)。コマンドは Cloudflare の CLI `cf` を使う。
型定義 `.cloudflare/types/index.d.ts` は `svelte-kit sync`(`check` が毎回実行する)が `cloudflare.config.ts` から生成する。コミットしない。
`cloudflare.config.ts` に `entrypoint` は書かない。Worker の入口はアダプターがビルド時に設定する(書くとエラーになる)。
`wrangler` は、テストの `getPlatformProxy` と `scripts/seed.ts` が使うので依存に残している。
https://svelte.dev/docs/kit/adapter-cloudflare

## SvelteKit v3 の注意

v2 までの記事やコード例はそのまま使えない。

- `svelte.config.js` は無い。アダプターとコンパイラの設定は `vite.config.ts` の `sveltekit()` に渡す
- D1 や R2 のバインディングは `import { env } from "cloudflare:workers"` で取得する(`event.platform.env` は使えない)
- `src/lib` は `#lib` で import する(雛形の既定。`package.json` の `imports` で定義)

## ツールチェイン(Vite+)

開発サーバー、ビルド、テスト、lint、整形は Vite+ (`vite-plus`、コマンドは `vp`) に統一している。設定は `vite.config.ts` に書く(`.oxlintrc.json` などは作らない)。

- テストの import は `vitest` ではなく `vite-plus/test`、`defineConfig` は `vite-plus` から
- `vite` は `@voidzero-dev/vite-plus-core` への別名で、`package.json` の `devDependencies` と `overrides` の2か所に同じ値を書く。
  `vite-plus` を上げるときは、その版が依存する `vite` の値(`node_modules/vite-plus/package.json`)に2か所とも合わせる。
  Dependabot は別名の依存を更新しないので、`vite-plus` の更新 PR では手で合わせる
- `.svelte` に対する範囲: 整形は全体、lint は `<script>` の中だけ(テンプレートは対象外。未使用変数も `.svelte` では検出されない)。
  型とテンプレートの検査は `bun run check`(`svelte-check`)が担う
- Markdown は整形の対象外にしている

https://viteplus.dev/guide/local-cli

## 何を作るか

所有している模型用塗料を管理する個人用 Web アプリ。
**目的は一つ: 店頭で、既に持っている塗料を重複して買わないこと。** 機能を足すときはこの目的に効くかで判断する。

- 対象メーカー: GSIクレオス、Vallejo、Games Workshop(Citadel Colour。2026-03 から Warhammer Colour に改称)、タミヤ、ガイアノーツ、ターナー色彩、ホルベイン画材。
  画面に出す名前は各社が名乗る社名(法人格は省く)にする。これ以外は「ほかのメーカー」を選び、メーカー名を入力して登録する
- 店頭でスマートフォンから検索・登録する(モバイル幅を基準に画面を作る)
- メーカーと色名を入力すると候補が補完される
- 利用者は所有者1人

1本の塗料に記録する項目: メーカー、シリーズ、品番、色名(うすめ液など色の無い品物は品名)、所有本数、メモ、色(カラーコード)と質感(どちらも任意。空なら公開データとシリーズ・色名から決める)、写真(1塗料1枚、任意)、登録日(自動保存。D1 の列名は `purchased_at` のまま)。

色は、塗料を見分ける手がかりとして一覧・検索結果・詳細に出す。検索の判定には使わない。

作らないもの: 色での絞り込み、残量管理、欲しい物リスト、メーカー間の近似色検索、オフライン対応。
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
- 依存は最小限にする。数行で書けるものにライブラリを足さない

## アーキテクチャ

Cloudflare Workers にはファイルシステムが無いため、SQLite ファイルをアプリに同梱する方式は取れない。
D1 に Worker からバインディングで接続する。

| 役割 | 採用 | 無料枠(2026-11 時点) |
| --- | --- | --- |
| 配信・API | Workers(静的アセット配信込み) | 10万リクエスト/日、CPU 10ms/リクエスト |
| データ | D1 | 読み取り500万行/日、書き込み10万行/日、1DB 500MB |
| 画像 | R2(Standard) | 10GB、書き込み系100万回/月、読み取り系1000万回/月 |

この構成から来る実装上の決まり:

- **画像の縮小はブラウザ側で行ってからアップロードする。** CPU 10ms の制限があるため Worker 内で画像処理はしない
- 画像の実体は R2、D1 にはオブジェクトのキーだけを持つ
- D1 の課金単位は「走査した行数」。絞り込みに使う列にはインデックスを張る
- スキーマ変更は D1 のマイグレーションファイルとしてコミットする(ダッシュボードで直接変更しない)。
  1ファイルに1文だけを書き、`--` のコメントは書かない(テストが改行を空白に置き換えて流すため)
- 所有塗料は全件を1回のクエリで返し、絞り込みはブラウザ側で行う(数百件の想定。部分一致検索はインデックスが効かないため)
- 同じ塗料(メーカー・シリーズ・品番・色名が一致)の再登録は、行を増やさず本数を加算する
- D1 を使う関数は `D1Database` を引数で受け取る。テストは `getPlatformProxy`(保存なし。D1 だけを書いた設定を渡す)の D1 にマイグレーションを流して実行する

出典:
- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/d1/platform/pricing/
- https://developers.cloudflare.com/d1/platform/limits/
- https://developers.cloudflare.com/r2/pricing/

## 画面とスタイル

画面デザインは claude.ai のキャンバス「baldr 画面デザイン」が元。白地に黒(`ink`)の2色で、所有本数は黒地の数字、0本は斜線の枠で示す。
塗料の色を出す四角だけは、2色の例外。

- `src/routes/(list)/+layout.svelte` が一覧と検索を描く。詳細(`paints/[id]`)はその子で、モバイルでは全画面、768px 以上では右の列に出る。
  どちらもサーバーでは描画しない(`+layout.ts` の `ssr = false`)。全件の描画は件数に比例して重く、無料枠の CPU 10ms を超えるため
- 検索(`src/lib/match.ts`)は、実行のたびに `/api/paints` から最新の所有塗料を取り直して判定する。
  取得に失敗したら「確認できない」を出し、手元の古い一覧では判定しない(買い足した分の見落としを防ぐため)。
  `catalog.json` を読めていなければ検索のときに取り直し、それにも失敗したら「確認できない」にする(英語の色名から品番を引けないと、日本語名で登録した塗料を見落とすため)
- 検索欄に入力している間は、手元の一覧を絞り込んで見せる(`narrow()`)。これは判定ではない。
  1件も残らないときは、入力が止まるのを待って自動で検索し、最新の一覧で「持っていない」を判定する(手元の一覧だけで判定しない、を守るため)。
  日本語入力の変換中も、確定を待たずに自動で検索する。変換前のひらがなは `normalize()` がカタカナに寄せるので、カタカナの色名には一致する。
  漢字の色名は変換するまで一致せず、読みを打っている間は「持っていない」と出る。
  入力を変えると判定は消え、絞り込みに戻る。判定を待つ間も画面を空白にせず、状態を出す
- 判定は品番の完全一致か色名の部分一致で、絞り込み(品番も部分一致)より狭い。「持っていない」のときも、入力を一部に含む所有塗料は一覧で出し、
  判定の箱の中にもその件数を出す(品番の一部だけで検索した人に、持っている塗料を隠さないため。見出しだけを見て買わないため)
- 検索欄の並びは、入力欄、消すボタン、「検索」の送信ボタン。入力欄の右は送信ボタンの位置なので、ほかの操作を置かない(「登録」を置いて押し間違えた)。
  モバイルの「塗料を登録」はヘッダーに置く。送信では最上部へ戻し、タッチ端末のキーボードを閉じる
- 入力のたびに一覧を先頭へ戻す。モバイルではヘッダーも画面外へ送り、入力がある間は現在地の帯(目次)を出さない
  (キーボードが出ている間は見える高さが小さく、行が見えなくなるため)
- `src/app.html` の viewport に `interactive-widget=resizes-content` を指定している。既定ではキーボードが出てもレイアウトが縮まず、
  下端の検索欄を見せるために表示範囲が下へずれて、上にある判定と一覧が画面外になる。Chrome 系の Android で効く(iPhone は未確認)
  https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta/name/viewport / https://developer.chrome.com/blog/viewport-resize-behavior
- 目次: シリーズの見出しへ移動する。モバイルは、上端に固定した現在地の帯を押すと開く `<dialog>`。768px 以上は、左メニューで選んだメーカーの下にシリーズが並ぶ
- 検索と補完の絞り込みは `normalize()` で表記ゆれ(全角半角、大文字小文字、空白、ハイフン、ひらがなとカタカナ)を吸収する。
  同じ塗料かどうかの判定(登録・編集)にも同じ関数を使う
- 登録で所有済みの候補を選んだら、新規登録にせず詳細画面へ進める
- 塗料の色と質感(`src/lib/color.ts`)は、色の四角とカラーコードで出す(`src/lib/components/Swatch.svelte`)。
  色は、編集画面で手入力した値、無ければ公開データ(`catalog.json`)の値。公開データは、メーカー・シリーズ・品番(無ければ色名)の一致で引く。
  シリーズが一致しなくても、同じメーカー・品番の色が1つに決まれば使う(シリーズを日本語で登録した塗料のため)。決まらなければ色を出さない。
  公開データの色は出どころが分からず誤りもあるので、詳細では「公開データの参考値」と添える
- 質感は、通常・メタリック・クリア・染め(Contrast、Xpress Color)・無色(うすめ液、ニス、メディウム)。編集画面で選んだ値、無ければシリーズと色名から判定する。
  各社の色見本にならって濃淡で描き分け、色や模様だけで伝えないよう文字も添える。無色は色を出さず、白い四角と「無色」にする
  https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html
- 色の四角には、実行時の色を CSS 変数で渡し、濃淡は `color-mix()` で作る(`css()` には実行時の値を書けない)。枠は文字色にする(白い塗料でも形が見えるように)
  https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/color_value/color-mix / https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html
- 色の入力欄は文字の入力欄にする(`<input type="color">` は空欄にできず、「手入力なし」に戻せない)
  https://developer.mozilla.org/docs/Web/HTML/Element/input/color
- 色(`ink` など)は `panda.config.ts` のトークン、文字組みと共通の形は `src/lib/ui.ts`。名前はデザイン側の呼び名に合わせている
- Panda CSS は `@pandacss/vite` で組み込み、生成物 `styled-system/` は `bun install`(`prepare`)が作る。import は `#styled-system/css`
- `css()` の引数はビルド時に決まる値で書く(実行時の値を渡すと CSS が出力されない)。状態で切り替えるときは別々の `css()` を選ぶ。
  同じプロパティを上書きしたいときは `cx()` で重ねず、1つの `css()` に書く
- メーカーの選択肢は `src/lib/ui.ts` の `MAKERS`(登録画面のボタンの並び順)。一覧の絞り込みには、これに続けて、ほかのメーカーとして登録した名前も出す
- 入力補完は `src/lib/components/Suggest.svelte`(Ark UI の Combobox)。色名とシリーズに使い、候補に無い値もそのまま送信される(`allowCustomValue`)
- フォームは `use:enhance` で `update({ reset: false })` を使う(既定の初期化は、値を変えていない入力欄を空にしてしまう)
- `#lib/...` の import は拡張子まで書く(`#lib/server/paints.ts`)

https://panda-css.com/docs/installation/svelte / https://ark-ui.com/svelte/docs/components/combobox

## 認証とデプロイ

Worker の手前で Cloudflare Access がログインを求め、Worker 側でも Access が要求に付けた署名付きトークンを検証する(`src/hooks.server.ts`、`src/lib/server/access.ts`)。
Access の設定が外れたり誤ったりしても、検証できない要求は 403 で止まる。

- 検証に使う `TEAM_DOMAIN`(`https://<チーム名>.cloudflareaccess.com`。末尾にスラッシュを付けない)と `POLICY_AUD`(Access のアプリケーションの AUD タグ)は Worker のシークレット。
  未設定なら全要求を拒否する。設定は `bunx wrangler secret put TEAM_DOMAIN --name baldr` と `bunx wrangler secret put POLICY_AUD --name baldr`(デプロイでは消えない)。
  どちらも `cloudflare.config.ts` に `bindings.secret()` で宣言してあり、本番に無ければデプロイが失敗する。
  値はダッシュボードの Worker の「Access」タブにある(AUD タグと、JWKS の URL から `/cdn-cgi/access/certs` を除いた部分)。
  ダッシュボードから入れるときは、タイプを「シークレット」にする(「テキスト」の変数は、設定ファイルに無ければ次のデプロイで消える)
- Access は Worker 単位で「All traffic」に掛ける。ホスト名やパスを指定した形で作ると、`__data.json` やフォームの送信先が対象から漏れる。
  Access のアプリケーションを作り直すと AUD タグが変わるので、`POLICY_AUD` を入れ直す
- 静的アセット(`static/` と `/_app/`)は Worker を通らずに配信され、守っているのは Access だけ。公開されて困るものを `static/` に置かない。
  写真は R2 に置き、Worker を通る経路から返す
- 開発サーバーは検証しない(`$app/env` の `dev`。ビルド時に決まる定数で、ビルド結果では常に false)。検証を外すための設定や環境変数は作らない
- `bun run preview` では `scripts/preview.ts` が Access の代役をする(鍵を作って公開し、要求にトークンを付けて Worker に渡す)。
  Worker に直接つなぐ `http://127.0.0.1:4174` は、本番で Access を通らなかった要求と同じく 403 になる。
  代役は誰にでもトークンを付けるので、待ち受けは手元の端末(127.0.0.1)に限っている

デプロイは `.github/workflows/deploy.yml`。main への push で、lint・型検査・テスト・ビルド、マイグレーションの適用、デプロイ、「ログインなしでは `/api/paints` を読めない」ことの確認までを1つのジョブで行う。
デプロイは `cf deploy --prebuilt` で、直前の `bun run build` の出力(`.cloudflare/output`)をそのまま出す。手元からはデプロイしない。

- `CLOUDFLARE_API_TOKEN` と `CLOUDFLARE_ACCOUNT_ID` は GitHub の Environment `production` のシークレット。この Environment は main からの実行だけが使える。リポジトリのシークレットには置かない
- トークンはアカウント所有の API トークンで、ポリシーは2つだけにする: 「指定された Workers」で `baldr` を選んだ Workers の Editor と、アカウント全体の D1 の Edit(D1 はデータベース単位に絞れない)。
  IP アドレスの制限は掛けない(GitHub の実行環境の IP は他の利用者と共用で、毎週変わる)
- Editor は Worker を作成・削除できない。Worker を作り直すときは、先にダッシュボードで同じ名前の Worker を作り、Access を掛け直してからデプロイする
- マイグレーションは、適用済みのファイルを書き換えず、新しい番号のファイルを足す。デプロイより先に適用されるので、古いコードが動かなくなる変更(列の削除など)は2回のマージに分ける
- D1 を過去の状態に戻すときは Time Travel を使う(無料プランは過去7日まで)。`bunx cf d1 time-travel get-bookmark <D1 の id>` で現在の位置を控えてから、`bunx cf d1 time-travel restore <D1 の id> --timestamp=<時刻>`。データベースをその場で上書きする
- 公開を止めるときは、`cloudflare.config.ts` の `workersDev` を false にしてマージする(ダッシュボードで止めても、次のデプロイで設定ファイルの値に戻る)

出典:
- https://developers.cloudflare.com/workers/configuration/cloudflare-access/
- https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/
- https://developers.cloudflare.com/workers/configuration/routing/workers-dev/
- https://developers.cloudflare.com/workers/authorization/workers/
- https://docs.github.com/en/actions/reference/runners/github-hosted-runners#ip-addresses
- https://developers.cloudflare.com/d1/reference/time-travel/
- https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments

## 入力補完のデータ

候補は二つの合成: 公開データセット [Arcturus5404/miniature-paints](https://github.com/Arcturus5404/miniature-paints)(MIT ライセンス)と、利用者自身の登録履歴。

- データセットの色名は英語のみで、日本語名は無い。日本語の色名は登録履歴からしか補完されない
- 対象の7社のうち、データセットに収録があるのは GSIクレオス・Vallejo・Games Workshop・タミヤの4社。ガイアノーツ・ターナー色彩・ホルベイン画材と、ほかのメーカーは候補が登録履歴からしか出ない
  https://github.com/Arcturus5404/miniature-paints/tree/main/paints
- データセットに無い塗料も手入力で登録できること(補完は補助であり、登録の前提条件にしない)
- 公開データセットは `scripts/build-catalog.ts` で `static/catalog.json`(1行が `[メーカー, シリーズ, 品番, 色名, 色]`)に変換して同梱する。
  ブラウザが静的ファイルとして取得して絞り込むので、候補と色の表示に D1 の読み取りは発生しない
- データセットの色(`Hex` の列)は参考値として使う。README には "scraped and used by the Miniature Painter Pro team"(チームがスクレイピングして使っている)とあるだけで、
  取得元が分からず、誤りがある。違っていれば編集画面で手入力する
  - 白でない塗料に白(`#FFFFFF`)が入っている(タミヤの XF-81〜XF-91、TS-91〜TS-100 など。色が分からないときの仮の値とみられる)。色名が白でない白は使わない(`color.ts`)
  - メタリックに、白に近い値が入っているものがある(Vallejo Liquid Gold の 70.791 Gold が `#EEE6E3`)
- Mr.カラーの品番はデータセットでは数字のみ(`1`)。店頭の表記(`C1`)に合わせて変換する(Mr.メタルカラーは `MC`)。Games Workshop には品番が無い
- タミヤのエナメルは収録されていない。最後の更新は 2025-03-27 で、`build-catalog.ts` が固定しているコミットが最新(2026-11 時点)
  https://github.com/Arcturus5404/miniature-paints/commits/main
- 収録は全製品ではない。Vallejo True Metallic Metal、Model Color と Game Color の補助剤(調べた20品番のすべて)、最後の更新より後の製品(ウォーハンマー・トーンプロなど)は無い
- メーカー公式サイトから色名や色を取得してリポジトリに入れない(タミヤは私的利用を超える複製・転載を禁じている)。
  公開データに無い色は、利用者が色見本を見て、編集画面で1本ずつ入力する

## Dependabot

同じ所有者の `lazy-note` リポジトリの `.github/dependabot.yml` と同じ方針にする。
`package.json` が無い状態で追加するとエラーになるため、雛形作成と同時に追加する。

- 毎週土曜 05:00(Asia/Tokyo)、`open-pull-requests-limit: 10`、担当者 `amkkr`
- パッケージ側(`package-ecosystem: "bun"`): コミット接頭辞 `deps`(`include: scope`)、直接・間接依存の両方を対象、patch と minor は全パッケージを1本の PR にまとめ(`groups` の先頭の `minor-and-patch`)、major は関連パッケージごとの `groups` でまとめる
- `github-actions` も同じスケジュールで対象にする
- Dependabot の PR は `.github/workflows/dependabot-review.yml` が Claude にレビューさせ、結果を PR にコメントする(形式は `.github/DEPENDABOT_REVIEW_TEMPLATE.md`。マージはしない)。
  トークン `CLAUDE_CODE_OAUTH_TOKEN` は Dependabot のシークレットに置く(Dependabot が起こした実行は Actions のシークレットを読めない)
- `cooldown` は、パッケージ側だけ `default-days: 7` を書く(公開から7日未満の版は更新対象にしない)。
  `github-actions` 側は書かず、GitHub の既定に任せる(2026-07-14 から、設定が無くても全エコシステムの version updates に3日の cooldown が掛かる)

https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference
https://github.blog/changelog/2026-07-14-dependabot-version-updates-introduce-default-package-cooldown/
