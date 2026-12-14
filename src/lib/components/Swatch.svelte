<script lang="ts">
  import { css, cx } from "#styled-system/css";

  // large: 詳細画面の、幅いっぱいの色見本
  let { color, large = false }: { color?: string; large?: boolean } = $props();

  const small = css({ flex: "none", w: "40px", h: "40px", rounded: "10px" });
  const wide = css({ display: "block", w: "full", h: "112px", rounded: "16px" });
  // 内側の薄い枠で、白い塗料も白地から浮かせる
  const known = css({ boxShadow: "inset 0 0 0 1px rgba(0, 0, 0, 0.12)" });
  // 色の分からない塗料(うすめ液など)は、点線の空枠で行の並びをそろえる
  const unknown = css({ border: "1px dashed token(colors.rule)" });
</script>

<span
  class={cx(large ? wide : small, color ? known : unknown)}
  style:background={color}
  aria-hidden="true"
></span>
