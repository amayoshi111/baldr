<script lang="ts">
  import { t } from "#lib/ui.ts";
  import { css, cx } from "#styled-system/css";
</script>

<a
  href="/"
  class={cx(
    t.oln16,
    css({
      alignSelf: "flex-start",
      h: "44px",
      display: "flex",
      alignItems: "center",
      gap: "8px",
    }),
  )}
>
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.5"
    aria-hidden="true"
  >
    <path d="M15 5l-7 7 7 7"></path>
  </svg>
  一覧に戻る
</a>
