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
    }),
    pandacss(),
  ],
  // Panda CSS の生成物。src の外にあるので開発サーバーに読み取りを許可する
  server: { fs: { allow: ["styled-system"] } },
  // .svelte の整形は既定で無効のため明示する。lint は <script> だけが対象
  fmt: { svelte: true, ignorePatterns: ["*.md", "static/catalog.json", "styled-system"] },
  lint: { ignorePatterns: ["styled-system"] },
  test: {
    expect: { requireAssertions: true },
    projects: [
      {
        extends: "./vite.config.ts",
        test: {
          name: "server",
          environment: "node",
          include: ["src/**/*.{test,spec}.{js,ts}"],
          exclude: ["src/**/*.svelte.{test,spec}.{js,ts}"],
        },
      },
    ],
  },
});
