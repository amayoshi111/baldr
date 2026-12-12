<script lang="ts">
  import { css, cx } from "#styled-system/css";
  import { center, hatch, solid, t } from "#lib/ui.ts";

  let { quantity }: { quantity: number } = $props();

  // 列の幅に合わせて伸ばすと、広い画面で横長の板になる
  const box = css({ flex: "none", w: "64px" });
</script>

<!-- 所有本数。0本は斜線の枠で、1本以上は黒地で示す(色だけに頼らない) -->
{#if quantity > 0}
  <span class={cx(t.std28, solid, center, box)}>{quantity}</span>
{:else}
  <span class={cx(t.std28, hatch, center, box)}>
    <span class={css({ bg: "paper", px: "6px" })}>0</span>
  </span>
{/if}
