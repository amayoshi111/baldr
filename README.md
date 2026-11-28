# baldr

所有している模型用塗料を管理する個人用 Web アプリ。店頭で、既に持っている塗料を重複して買わないために使う。

SvelteKit を Cloudflare Workers にデプロイする構成。パッケージマネージャーは [Bun](https://bun.com/)。

## 開発

```sh
bun install
bun run dev
```

| コマンド | 内容 |
| --- | --- |
| `bun run dev` | 開発サーバーを起動する |
| `bun run lint` | Biome で lint と整形の検査をする |
| `bun run fmt` | Biome で整形と自動修正をする |
| `bun run check` | 型を検査する |
| `bun run test` | テストを1回実行する |
| `bun run build` | 本番用にビルドする |
| `bun run preview` | ビルド結果を Workers のローカル実行環境で動かす |
