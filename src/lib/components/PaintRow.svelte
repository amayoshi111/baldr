<script lang="ts">
  import { getContext } from "svelte";
  import { css, cx } from "#styled-system/css";
  import { registerHref, type Row } from "#lib/match.ts";
  import { center, t } from "#lib/ui.ts";
  import Badge from "./Badge.svelte";
  import Swatch from "./Swatch.svelte";

  // sub: 品番と色名の下に出す補足(メーカー・シリーズ)
  let { row, sub = "", current = false }: { row: Row; sub?: string; current?: boolean } = $props();
  // 色は、一覧(src/routes/(list)/+layout.svelte)が読み込んだ公開データから引く
  const colorOf = getContext<() => (row: Row) => string | undefined>("colorOf");

  const line = css({
    display: "flex",
    columnGap: "16px",
    minH: "64px",
    borderBottom: "1px solid token(colors.rule)",
  });
  const info = css({
    flex: "1",
    minW: "0",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    gap: "4px",
    py: "8px",
  });
  const label = $derived(`${row.code} ${row.name} ${sub}`);
</script>

{#snippet body()}
  <span
    class={css({ display: "flex", alignItems: "baseline", flexWrap: "wrap", columnGap: "8px" })}
  >
    <!-- 品番の無い塗料で、空の要素に列間が付いて色名がずれないようにする -->
    {#if row.code}<span class={t.mono17}>{row.code}</span>{/if}<span class={t.dns17}>
      {row.name}
    </span>
  </span>
  {#if sub}<span class={cx(t.dns16, css({ color: "sub" }))}>{sub}</span>{/if}
  <Swatch color={colorOf()(row)} />
{/snippet}

{#if row.id}
  <a
    href="/paints/{row.id}"
    aria-label="{label} {row.quantity}本所有"
    aria-current={current ? "true" : undefined}
    class={cx(line, css({ "&[aria-current=true]": { bg: "#F2F2F2" } }))}
  >
    <Badge quantity={row.quantity} />
    <span class={info}>{@render body()}</span>
  </a>
{:else}
  <div class={line}>
    <Badge quantity={0} />
    <span class={info}>{@render body()}</span>
    <span class={center}>
      <a
        href={registerHref(row)}
        aria-label="{label}を登録"
        class={cx(
          t.oln16,
          center,
          css({ w: "64px", h: "44px", border: "2px solid token(colors.ink)", rounded: "22px" }),
        )}
      >
        登録
      </a>
    </span>
  </div>
{/if}
