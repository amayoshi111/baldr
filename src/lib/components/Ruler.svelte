<script lang="ts">
  import { css, cx } from "#styled-system/css";
  import { grid4 } from "#lib/ui.ts";

  const tick = css({ h: "8px", borderLeft: "2px solid token(colors.ink)" });
</script>

<!-- 4列グリッドの位置を示す目盛り(装飾) -->
<div aria-hidden="true" class={cx(grid4, css({ borderTop: "2px solid token(colors.ink)" }))}>
  <div class={tick}></div>
  <div class={tick}></div>
  <div class={tick}></div>
  <div class={tick}></div>
</div>
