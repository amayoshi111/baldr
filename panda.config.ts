import { defineConfig } from "@pandacss/dev";

export default defineConfig({
  presets: ["@pandacss/preset-base", "@pandacss/preset-panda"],
  preflight: true,
  include: ["./src/**/*.{js,ts,svelte}"],
  outdir: "styled-system",
  theme: {
    extend: {
      tokens: {
        colors: {
          ink: { value: "#1A1A1A" },
          paper: { value: "#FFFFFF" },
          // 補足の文字。白地でも fill の上でも 4.5:1 以上
          sub: { value: "#666666" },
          // 行の区切り線
          line: { value: "#E5E5E5" },
          // 入力欄と押せる部品の地
          fill: { value: "#F2F2F2" },
          // 色の分からない色見本の点線。白地に 3:1
          rule: { value: "#949494" },
          // 押せない状態の記号
          faint: { value: "#B8B8B8" },
          subOnInk: { value: "#CCCCCC" },
          danger: { value: "#CE0000" },
        },
      },
    },
  },
  globalCss: {
    body: {
      bg: "paper",
      color: "ink",
      fontFamily:
        "system-ui,-apple-system,'Hiragino Sans','Noto Sans JP','Yu Gothic',Meiryo,sans-serif",
    },
    ":focus-visible": { outline: "2px solid token(colors.ink)", outlineOffset: "2px" },
    // 入力欄は枠の内側に線を引き、欄の外に太い枠を出さない
    "input:focus-visible, textarea:focus-visible": { outlineOffset: "-2px" },
    "input::placeholder, textarea::placeholder": { color: "sub", opacity: 1 },
    p: { wordBreak: "auto-phrase", textWrap: "pretty" },
  },
});
