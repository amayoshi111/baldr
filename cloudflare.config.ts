import { bindings, defineConfig } from "cf/config";

// Worker の入口は書かない。アダプターがビルド時に設定する(書くとエラーになる)
export default defineConfig({
  worker: {
    name: "baldr",
    compatibilityDate: "2026-11-28",
    workersDev: true,
    previewUrls: false,
    env: {
      DB: bindings.d1({
        name: "baldr",
        id: "5d787bb9-36c0-45a5-99b1-6e8494132b01",
      }),
      // Access のトークンの検証に使う。値は Worker のシークレット(設定には書かない)
      TEAM_DOMAIN: bindings.secret(),
      POLICY_AUD: bindings.secret(),
    },
  },
});
