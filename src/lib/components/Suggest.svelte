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
  import { field, labelRow, mustMark, optionalMark, t } from "#lib/ui.ts";
  import Badge from "./Badge.svelte";

  let {
    label,
    help = "",
    name,
    options,
    value = $bindable(""),
    required = true,
    openLabel = "",
    asIs = "のまま登録する",
    onpick,
  }: {
    label: string;
    help?: string;
    name: string;
    options: T[];
    value?: string;
    required?: boolean;
    // 渡すと入力欄の右に候補を開くボタンを置く。値はボタンの読み上げ名
    openLabel?: string;
    // 候補に無い値をそのまま使う行の文言。「値」の後ろに続ける
    asIs?: string;
    onpick?: (option: T) => void;
  } = $props();

  let open = $state(false);
  // 候補を開くボタンで開いたときは、入力済みの値で絞り込まずに全部出す(別の候補に変えられるように)
  let all = $state(false);

  // 表記ゆれを吸収して絞り込み、描画が重くならない件数まで出す
  const shown = $derived.by(() => {
    const q = all ? "" : normalize(value);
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

  // 候補を開くボタンと1つの枠に見せるため、入力欄の右の枠と角丸を外す
  const beforeOpen = css({
    flex: "1",
    minW: "0",
    minH: "56px",
    px: "12px",
    border: "2px solid token(colors.ink)",
    borderRightWidth: "0",
    roundedLeft: "8px",
    fontSize: "17px",
    bg: "paper",
  });
  // 本数のある候補は、左に本数の枠を置く
  const counted = css({
    display: "grid",
    gridTemplateColumns: "64px 1fr",
    columnGap: "16px",
    minH: "64px",
    borderBottom: "1px solid token(colors.rule)",
    cursor: "pointer",
    _highlighted: { bg: "#F2F2F2" },
  });
  const plain = css({
    display: "flex",
    minH: "56px",
    px: "12px",
    borderBottom: "1px solid token(colors.rule)",
    cursor: "pointer",
    _highlighted: { bg: "#F2F2F2" },
  });
</script>

<Combobox.Root
  {collection}
  {name}
  {required}
  bind:inputValue={value}
  bind:open
  onOpenChange={(details) => (all = details.open && details.reason === "trigger-click")}
  onInputValueChange={(details) => {
    if (details.reason === "input-change") all = false;
  }}
  allowCustomValue
  translations={{ resultsCount: (count) => `候補${count}件`, noResults: "候補なし" }}
  openOnClick={options.length > 0}
  selectionBehavior="replace"
  onSelect={({ itemValue }) => {
    const option = shown.find((o) => o.key === itemValue);
    if (option) onpick?.(option);
  }}
  class={css({ display: "flex", flexDirection: "column", gap: "8px" })}
>
  <div class={labelRow}>
    <Combobox.Label class={t.std17}>{label}</Combobox.Label>
    <span class={cx(t.std16, required ? mustMark : optionalMark)}
      >{required ? "※必須" : "任意"}</span
    >
  </div>
  <!-- 改行(\n)はそのまま行を分ける -->
  {#if help}<p id="{name}-help" class={cx(t.std16, css({ color: "sub", whiteSpace: "pre-line" }))}>
      {help}
    </p>{/if}
  <Combobox.Control class={css({ display: "flex" })}>
    <Combobox.Input
      autocomplete="off"
      aria-describedby={help ? `${name}-help` : undefined}
      class={openLabel ? beforeOpen : field}
    />
    {#if openLabel}
      <!-- 候補が無いときは開いても何も出ないので、押せなくする -->
      <Combobox.Trigger
        aria-label={openLabel}
        disabled={options.length === 0}
        class={css({
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flex: "none",
          w: "48px",
          h: "56px",
          border: "2px solid token(colors.ink)",
          borderLeftWidth: "0",
          roundedRight: "8px",
          cursor: "pointer",
          _disabled: { color: "rule", cursor: "default" },
        })}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          aria-hidden="true"><path d="M5 9l7 7 7-7"></path></svg
        >
      </Combobox.Trigger>
    {/if}
  </Combobox.Control>
  <!-- 候補は入力欄の下にそのまま並べる(浮かせると仮想キーボードと重なるため) -->
  <!-- 候補も入力も無いときは、枠だけの空の一覧を出さない -->
  <Combobox.Content
    class={shown.length === 0 && !value.trim()
      ? css({ display: "none" })
      : css({
          border: "2px solid token(colors.ink)",
          rounded: "8px",
          maxH: "360px",
          overflowY: "auto",
          _closed: { display: "none" },
        })}
  >
    {#each shown as option (option.key)}
      <Combobox.Item item={option} class={option.count === undefined ? plain : counted}>
        {#if option.count !== undefined}<Badge quantity={option.count} />{/if}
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
            <!-- 品番の無い候補(シリーズ、シタデルなど)で、空の要素に列間が付いて文字がずれないようにする -->
            {#if option.code}<span class={t.mono17}>{option.code}</span>{/if}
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
        「{value.trim()}」{asIs}
      </button>
    {/if}
  </Combobox.Content>
</Combobox.Root>
