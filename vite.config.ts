import adapter from "@sveltejs/adapter-cloudflare";
import { sveltekit } from "@sveltejs/kit/vite";
import pandacss from "@pandacss/vite";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [
    sveltekit({
      compilerOptions: {
        // Force runes mode for the project, except for libraries. Can be removed in svelte 6.
        runes: ({ filename }) =>
          filename.split(/[/\\]/).includes("node_modules") ? undefined : true,
      },
      adapter: adapter(),
      // 読み込み元を自サイトに限り、他サイトの枠内への表示を禁じる。起動用のインラインスクリプトには SvelteKit が nonce を付ける。
      // style 属性だけは許す(app.html と、サーバーで描画した部品が使う)
      csp: {
        directives: {
          "default-src": ["self"],
          "img-src": ["self", "data:"],
          "style-src-attr": ["unsafe-inline"],
          "base-uri": ["self"],
          "form-action": ["self"],
          "frame-ancestors": ["none"],
        },
      },
    }),
    pandacss(),
  ],
  // Panda CSS の生成物。src の外にあるので開発サーバーに読み取りを許可する
  server: { fs: { allow: ["styled-system"] } },
  // .svelte の整形は既定で無効のため明示する。lint は <script> だけが対象
  fmt: { svelte: true, ignorePatterns: ["*.md", "static/catalog.json", "styled-system"] },
  lint: { ignorePatterns: ["styled-system"] },
  // 既定はリポジトリ全体を探し、.claude/worktrees にある別ブランチの写しまで拾うので、src に限る
  test: { dir: "src", expect: { requireAssertions: true } },
});
