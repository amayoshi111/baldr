# baldr

所有している模型用塗料を管理する個人用 Web アプリ。店頭で、既に持っている塗料を重複して買わないために使う。

SvelteKit を Cloudflare Workers にデプロイする構成。パッケージマネージャーは [Bun](https://bun.com/)、ツールチェインは [Vite+](https://viteplus.dev/)。

## 開発

```sh
bun install
bun run dev
```

| コマンド | 内容 |
| --- | --- |
| `bun run dev` | 開発サーバーを起動する |
| `bun run lint` | 整形と lint の検査をする |
| `bun run fmt` | 整形と自動修正をする |
| `bun run check` | 型を検査する |
| `bun run test` | テストを1回実行する |
| `bun run build` | 本番用にビルドする |
| `bun run preview` | ビルド結果を Workers のローカル実行環境で動かす |

## デプロイ

main にマージすると、GitHub Actions が検査、D1 のマイグレーションの適用、Cloudflare Workers へのデプロイを行う。

利用には Cloudflare Access でのログインが要る。Worker 側でも Access のトークンを検証し、検証できない要求は拒否する。

シークレットの設定や D1 の復旧など、手で行う作業は [docs/operations.md](docs/operations.md) にある。
