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
          rule: { value: "#949494" },
          sub: { value: "#4D4D4D" },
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
      fontFamily: "'Noto Sans JP','Hiragino Kaku Gothic ProN','Yu Gothic',Meiryo,sans-serif",
    },
    ":focus-visible": {
      outline: "4px solid #000",
      outlineOffset: "2px",
      boxShadow: "0 0 0 2px #FFD43D",
    },
    "input::placeholder": { color: "#666666", opacity: 1 },
    p: { wordBreak: "auto-phrase", textWrap: "pretty" },
  },
});
