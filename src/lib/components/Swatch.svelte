<script lang="ts">
  import { FINISHES, type Look } from "#lib/color.ts";
  import { t } from "#lib/ui.ts";
  import { css, cx } from "#styled-system/css";

  // large: 詳細画面の、幅いっぱいの色見本
  let { look, large = false }: { look: Look; large?: boolean } = $props();

  // 白黒2色の画面の例外。枠は文字色にして、白い塗料や無色でも、白地・黒地のどちらでも形が見えるようにする
  const box = css({ flex: "none", border: "1px solid currentColor" });
  const small = css({ w: "48px", h: "16px" });
  const wide = css({ w: "full", h: "64px" });
  // 色は実行時に決まるので、CSS 変数(--c)で渡す。質感は各社の色見本にならって濃淡で描き分け、文字でも添える。
  // 濃淡の中にも、元の色のままの幅を残す(色を見比べられるように)
  const fill = {
    solid: css({ background: "var(--c)" }),
    none: css({ background: "var(--c)" }),
    // 斜めの光沢
    metallic: css({
      background:
        "linear-gradient(135deg, var(--c) 35%, color-mix(in srgb, var(--c), white 60%) 50%, var(--c) 65%, color-mix(in srgb, var(--c), black 20%))",
    }),
    // 白へ抜ける
    clear: css({
      background: "linear-gradient(90deg, var(--c) 40%, color-mix(in srgb, var(--c), white 85%))",
    }),
    // たまった所は濃く、薄い所は下地が透ける
    stain: css({
      background:
        "linear-gradient(90deg, color-mix(in srgb, var(--c), black 30%), var(--c) 35% 65%, color-mix(in srgb, var(--c), white 60%))",
    }),
  };
</script>

<!-- 色が分からなければ何も出さない。無色は白で出す -->
{#if look.color || look.finish === "none"}
  <span
    class={css({
      display: "flex",
      alignItems: "center",
      flexWrap: "wrap",
      columnGap: "8px",
      rowGap: "4px",
    })}
  >
    <span
      class={cx(box, large ? wide : small, fill[look.finish])}
      style:--c={look.color ?? "#FFFFFF"}
      aria-hidden="true"
    ></span>
    {#if look.color}<span class={t.mono16}>{look.color}</span>{/if}
    {#if look.finish !== "solid"}<span class={t.dns16}>{FINISHES[look.finish]}</span>{/if}
  </span>
{/if}
