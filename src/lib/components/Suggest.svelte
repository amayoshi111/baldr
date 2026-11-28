<script lang="ts" module>
  // text が入力欄に入る文字列、detail は候補一覧での補足表示(検索対象にも含める)
  export type Option = { key: string; text: string; detail?: string };
</script>

<script lang="ts" generics="T extends Option">
  import { Combobox, createListCollection } from "@ark-ui/svelte/combobox";
  import { css } from "#styled-system/css";

  let {
    label,
    name,
    options,
    value = $bindable(""),
    required = false,
    onpick,
  }: {
    label: string;
    name: string;
    options: T[];
    value?: string;
    required?: boolean;
    onpick?: (option: T) => void;
  } = $props();

  // 空白区切りの語をすべて含む候補を、描画が重くならない件数まで出す
  const shown = $derived.by(() => {
    const words = value.toLowerCase().split(/\s+/).filter(Boolean);
    const hit: T[] = [];
    for (const option of options) {
      const haystack = `${option.text} ${option.detail ?? ""}`.toLowerCase();
      if (words.every((word) => haystack.includes(word)) && hit.push(option) >= 50) break;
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
  {required}
  bind:inputValue={value}
  allowCustomValue
  openOnClick
  selectionBehavior="replace"
  onValueChange={({ items }) => items[0] && onpick?.(items[0])}
  class={css({ position: "relative" })}
>
  <Combobox.Label class={css({ display: "block", fontSize: "sm", color: "gray.600" })}>
    {label}
  </Combobox.Label>
  <Combobox.Control>
    <Combobox.Input
      autocomplete="off"
      class={css({
        w: "full",
        p: "2",
        borderWidth: "1px",
        borderColor: "gray.400",
        rounded: "md",
        fontSize: "md",
      })}
    />
  </Combobox.Control>
  <Combobox.Positioner>
    <Combobox.Content
      class={css({
        maxH: "60",
        overflowY: "auto",
        bg: "white",
        borderWidth: "1px",
        borderColor: "gray.300",
        rounded: "md",
        shadow: "md",
        zIndex: "10",
        _closed: { display: "none" },
      })}
    >
      {#each shown as option (option.key)}
        <Combobox.Item item={option} class={css({ p: "2", _highlighted: { bg: "blue.100" } })}>
          <Combobox.ItemText>{option.text}</Combobox.ItemText>
          {#if option.detail}
            <span class={css({ ml: "2", fontSize: "sm", color: "gray.600" })}>{option.detail}</span>
          {/if}
        </Combobox.Item>
      {/each}
    </Combobox.Content>
  </Combobox.Positioner>
</Combobox.Root>
