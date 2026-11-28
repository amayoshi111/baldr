<script lang="ts">
  import { css, cx } from "#styled-system/css";
  import { registerHref, type Row } from "#lib/match.ts";
  import { center, grid4, t } from "#lib/ui.ts";
  import Badge from "./Badge.svelte";

  // sub: 品番と色名の下に出す補足(メーカー・シリーズ)
  let { row, sub = "", current = false }: { row: Row; sub?: string; current?: boolean } = $props();

  const line = cx(grid4, css({ minH: "64px", borderBottom: "1px solid token(colors.rule)" }));
  const info = css({
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    gap: "2px",
    py: "8px",
  });
  const label = $derived(`${row.code} ${row.name} ${sub}`);
</script>

{#snippet body()}
  <span
    class={css({ display: "flex", alignItems: "baseline", flexWrap: "wrap", columnGap: "8px" })}
  >
    <span class={t.mono17}>{row.code}</span><span class={t.dns17}>{row.name}</span>
  </span>
  {#if sub}<span class={cx(t.dns16, css({ color: "sub" }))}>{sub}</span>{/if}
{/snippet}

{#if row.id}
  <a
    href="/paints/{row.id}"
    aria-label="{label} {row.quantity}本所有"
    aria-current={current ? "true" : undefined}
    class={cx(line, css({ "&[aria-current=true]": { bg: "#F2F2F2" } }))}
  >
    <Badge quantity={row.quantity} />
    <span class={cx(info, css({ gridColumn: "span 3" }))}>{@render body()}</span>
  </a>
{:else}
  <div class={line}>
    <Badge quantity={0} />
    <span class={cx(info, css({ gridColumn: "span 2" }))}>{@render body()}</span>
    <span class={css({ display: "flex", alignItems: "center", justifyContent: "flex-end" })}>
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
