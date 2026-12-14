<script lang="ts">
  import { getContext } from "svelte";
  import { css, cx } from "#styled-system/css";
  import { registerHref, type Row } from "#lib/match.ts";
  import { font } from "#lib/ui.ts";
  import Swatch from "./Swatch.svelte";

  // sub: 品番と色名の下に出す補足(メーカー・シリーズ)
  let { row, sub = "", current = false }: { row: Row; sub?: string; current?: boolean } = $props();
  // 色は、一覧(src/routes/(list)/+layout.svelte)が読み込んだ公開データから引く
  const colorOf = getContext<() => (row: Row) => string | undefined>("colorOf");

  const line = css({
    display: "flex",
    alignItems: "center",
    gap: "12px",
    pl: "16px",
    "&[aria-current=true]": { bg: "fill" },
    // 区切りの最後の行は線を引かない(次の見出しの線と二重になる)
    "&:last-child > span:last-child": { borderBottomWidth: "0" },
  });
  // 区切り線は色見本の右から引く
  const body = css({
    flex: "1",
    minW: "0",
    display: "flex",
    alignItems: "center",
    gap: "12px",
    minH: "64px",
    py: "10px",
    pr: "16px",
    borderBottom: "1px solid token(colors.line)",
  });
  // 品番と色名の間の空白で折り返し、色名を語の途中で切らない
  const title = css({
    display: "block",
    fontSize: "16px",
    lineHeight: "1.5",
    wordBreak: "keep-all",
    overflowWrap: "anywhere",
  });
  const code = css({ fontWeight: "700", fontVariantNumeric: "tabular-nums", mr: "0.5em" });
  // 本数は右端に単位つきで出す。2本以上は濃くして目に留める
  const one = css({
    flex: "none",
    fontSize: "15px",
    color: "sub",
    fontVariantNumeric: "tabular-nums",
  });
  const many = css({
    flex: "none",
    fontSize: "15px",
    fontWeight: "700",
    fontVariantNumeric: "tabular-nums",
  });
  const register = css({
    flex: "none",
    display: "flex",
    alignItems: "center",
    h: "32px",
    px: "12px",
    rounded: "16px",
    bg: "fill",
    fontSize: "14px",
    fontWeight: "600",
  });
</script>

<a
  href={row.id ? `/paints/${row.id}` : registerHref(row)}
  aria-current={current ? "true" : undefined}
  class={line}
>
  <Swatch color={colorOf()(row)} />
  <span class={body}>
    <span class={css({ flex: "1", minW: "0" })}>
      <span class={title}>
        {#if row.code}<span class={code}>{row.code}</span>{/if}{row.name}
      </span>
      {#if sub}<span class={cx(font.sub, css({ display: "block" }))}>{sub}</span>{/if}
    </span>
    {#if row.id}
      <span class={row.quantity > 1 ? many : one}>{row.quantity}本</span>
    {:else}
      <span class={register}>登録</span>
    {/if}
  </span>
</a>
