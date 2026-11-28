# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 現状

コードはまだ無い(README.md のみ)。ビルド・lint・テストのコマンドは存在しない。
雛形を作成したら、このファイルに「コマンド」節(単一テストの実行方法を含む)を追加すること。

## 何を作るか

所有している模型用塗料を管理する個人用 Web アプリ。
**目的は一つ: 店頭で、既に持っている塗料を重複して買わないこと。** 機能を足すときはこの目的に効くかで判断する。

- 対象メーカー: GSIクレオス、ファレホ、シタデル、タミヤ(最低限この4社)
- 店頭でスマートフォンから検索・登録する(モバイル幅を基準に画面を作る)
- メーカーと色名を入力すると候補が補完される
- 利用者は所有者1人

1本の塗料に記録する項目: メーカー、シリーズ、品番、色名、所有本数、メモ、写真(1塗料1枚、任意)、購入日(登録時に自動保存)。

作らないもの: カラーコード(HEX)、色見本、色での絞り込み、残量管理、欲しい物リスト、メーカー間の近似色検索、オフライン対応。
登録し忘れた塗料の検出は対象外(利用者の責任)。

## 確定している制約

- デプロイ先は Cloudflare。**無料枠を超えない**こと。有料プラン前提の機能は採用しない
- データベースは Cloudflare D1(SQLite 互換)。Cloudflare 外のデータベースサービスは使わない
- 認証は入れる(方式は未決定。下の「未決定事項」参照)。認証なしで書き込みや画像アップロードができる経路を作らない
- パッケージマネージャーは bun
- フレームワークは SvelteKit + `@sveltejs/adapter-cloudflare`
- スタイルはゼロランタイムの CSS、UI 部品はヘッドレスで現在も保守されているライブラリを使う
- デプロイは GitHub Actions から行う。URL は `workers.dev` のまま(独自ドメインは使わない)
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
- スキーマ変更は D1 のマイグレーションファイルとしてコミットする(ダッシュボードで直接変更しない)

出典:
- https://developers.cloudflare.com/workers/platform/limits/
- https://developers.cloudflare.com/d1/platform/pricing/
- https://developers.cloudflare.com/d1/platform/limits/
- https://developers.cloudflare.com/r2/pricing/

## 未決定事項(実装前に所有者へ確認すること)

1. **認証方式**: 認証を入れることは確定、何を使うかが未決定。
   候補の一つは Cloudflare Access(50人まで無料、`workers.dev` の URL にも適用可)。Worker の手前で認証するため、アプリ側にログイン画面やセッション管理のコードが要らない。
   https://developers.cloudflare.com/workers/configuration/routing/workers-dev/
2. **塗料マスターデータの入手元**: 入力補完に必要だが、入手元と利用条件が未確定。
   マスターデータに無い塗料も手入力で登録できること(補完は補助であり、登録の前提条件にしない)。

## Dependabot

同じ所有者の `lazy-note` リポジトリの `.github/dependabot.yml` と同じ方針にする。
`package.json` が無い状態で追加するとエラーになるため、雛形作成と同時に追加する。

- 毎週土曜 05:00(Asia/Tokyo)、`open-pull-requests-limit: 10`、担当者 `amkkr`
- パッケージ側(`package-ecosystem: "bun"`): コミット接頭辞 `deps`(`include: scope`)、直接・間接依存の両方を対象、関連パッケージは `groups` でまとめる
- `github-actions` も同じスケジュールで対象にし、`cooldown.default-days: 3`

https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-options-reference
