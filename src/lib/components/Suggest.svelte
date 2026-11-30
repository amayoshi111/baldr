<script lang="ts" module>
  // text が入力欄に入る文字列。count があれば所有本数として表示する
  export type Option = {
    key: string;
    text: string;
    code?: string;
    detail?: string;
    count?: number;
  };
</script>

<script lang="ts" generics="T extends Option">
  import { Combobox, createListCollection } from "@ark-ui/svelte/combobox";
  import { css, cx } from "#styled-system/css";
  import { normalize } from "#lib/match.ts";
  import { field, t } from "#lib/ui.ts";
  import Badge from "./Badge.svelte";

  let {
    label,
    help = "",
    name,
    options,
    value = $bindable(""),
    onpick,
  }: {
    label: string;
    help?: string;
    name: string;
    options: T[];
    value?: string;
    onpick?: (option: T) => void;
  } = $props();

  let open = $state(false);

  // 表記ゆれを吸収して絞り込み、描画が重くならない件数まで出す
  const shown = $derived.by(() => {
    const q = normalize(value);
    const hit: T[] = [];
    for (const option of options) {
      if (normalize(`${option.code ?? ""}${option.text}`).includes(q) && hit.push(option) >= 50)
        break;
    }
    return hit;
  });
  const collection = $derived(
    createListCollection({
      items: shown,
      itemToString: (option) => option.text,
      itemToValue: (option) => option.key,
    }),
  );
</script>

<Combobox.Root
  {collection}
  {name}
  required
  bind:inputValue={value}
  bind:open
  allowCustomValue
  openOnClick
  selectionBehavior="replace"
  onSelect={({ itemValue }) => {
    const option = shown.find((o) => o.key === itemValue);
    if (option) onpick?.(option);
  }}
  class={css({ display: "flex", flexDirection: "column", gap: "8px" })}
>
  <div class={css({ display: "flex", justifyContent: "space-between", alignItems: "baseline" })}>
    <Combobox.Label class={t.std17}>{label}</Combobox.Label>
    <span class={t.std16}>※必須</span>
  </div>
  {#if help}<p class={t.std16}>{help}</p>{/if}
  <Combobox.Control>
    <Combobox.Input autocomplete="off" class={field} />
  </Combobox.Control>
  <!-- 候補は入力欄の下にそのまま並べる(浮かせると仮想キーボードと重なるため) -->
  <Combobox.Content
    class={css({
      border: "2px solid token(colors.ink)",
      rounded: "8px",
      maxH: "360px",
      overflowY: "auto",
      _closed: { display: "none" },
    })}
  >
    {#each shown as option (option.key)}
      <Combobox.Item
        item={option}
        class={css({
          display: "grid",
          gridTemplateColumns: "64px 1fr",
          columnGap: "16px",
          minH: "64px",
          borderBottom: "1px solid token(colors.rule)",
          cursor: "pointer",
          _highlighted: { bg: "#F2F2F2" },
        })}
      >
        <Badge quantity={option.count ?? 0} />
        <span
          class={css({
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            gap: "2px",
            py: "8px",
          })}
        >
          <span
            class={css({
              display: "flex",
              alignItems: "baseline",
              flexWrap: "wrap",
              columnGap: "8px",
            })}
          >
            <span class={t.mono17}>{option.code}</span>
            <Combobox.ItemText class={t.dns17}>{option.text}</Combobox.ItemText>
          </span>
          {#if option.detail}<span class={cx(t.dns16, css({ color: "sub" }))}>{option.detail}</span
            >{/if}
        </span>
      </Combobox.Item>
    {/each}
    {#if value.trim()}
      <button
        type="button"
        class={cx(
          t.dns17,
          css({ w: "full", minH: "56px", px: "12px", textAlign: "left", cursor: "pointer" }),
        )}
        onclick={() => (open = false)}
      >
        「{value.trim()}」のまま登録する
      </button>
    {/if}
  </Combobox.Content>
</Combobox.Root>
