<script lang="ts">
  import { t } from "#lib/ui.ts";
  import { css, cx } from "#styled-system/css";

  // large: 詳細画面の、幅いっぱいの色見本
  let { color, large = false }: { color?: string; large?: boolean } = $props();

  // 白黒2色の画面の例外。枠は文字色にして、白い塗料でも、白地・黒地のどちらでも形が見えるようにする
  const box = css({ flex: "none", border: "1px solid currentColor" });
  const small = css({ w: "48px", h: "16px" });
  const wide = css({ w: "full", h: "64px" });
</script>

<!-- 色が分からなければ何も出さない -->
{#if color}
  <span class={css({ display: "flex", alignItems: "center", columnGap: "8px" })}>
    <span class={cx(box, large ? wide : small)} style:background={color} aria-hidden="true"></span>
    <span class={t.mono16}>{color}</span>
  </span>
{/if}
