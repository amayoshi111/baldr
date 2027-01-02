<script lang="ts" module>
  // text が入力欄に入る文字列。count があれば塗料の候補として色見本を付け、1本以上なら所有本数を出す
  export type Option = {
    key: string;
    text: string;
    code?: string;
    detail?: string;
    count?: number;
    color?: string;
  };
</script>

<script lang="ts" generics="T extends Option">
  import { Combobox, createListCollection } from "@ark-ui/svelte/combobox";
  import { css, cx } from "#styled-system/css";
  import { suggest } from "#lib/match.ts";
  import { font, input, labelRow } from "#lib/ui.ts";
  import Swatch from "./Swatch.svelte";

  let {
    label,
    name,
    options,
    value = $bindable(""),
    required = true,
    openLabel = "",
    asIs = "のまま登録する",
    onpick,
  }: {
    label: string;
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
  const shown = $derived(suggest(options, all ? "" : value));
  const collection = $derived(
    createListCollection({
      items: shown,
      itemToString: (option) => option.text,
      itemToValue: (option) => option.key,
    }),
  );

  // 候補を開くボタンを入力欄の右端に重ねるので、文字がボタンの下に入らないよう右を空ける
  const beforeOpen = css({
    w: "full",
    minH: "48px",
    pl: "14px",
    pr: "52px",
    rounded: "12px",
    bg: "fill",
    fontSize: "17px",
  });
  const item = css({
    display: "flex",
    alignItems: "center",
    gap: "12px",
    minH: "56px",
    px: "12px",
    py: "8px",
    borderBottom: "1px solid token(colors.line)",
    cursor: "pointer",
    _highlighted: { bg: "fill" },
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
    <Combobox.Label class={font.heading}>{label}</Combobox.Label>
    {#if !required}<span class={font.sub}>任意</span>{/if}
  </div>
  <Combobox.Control class={css({ position: "relative" })}>
    <Combobox.Input autocomplete="off" class={openLabel ? beforeOpen : input} />
    {#if openLabel}
      <!-- 候補が無いときは開いても何も出ないので、押せなくする -->
      <Combobox.Trigger
        aria-label={openLabel}
        disabled={options.length === 0}
        class={css({
          position: "absolute",
          right: "4px",
          top: "4px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          w: "40px",
          h: "40px",
          rounded: "10px",
          color: "ink",
          cursor: "pointer",
          _disabled: { color: "faint", cursor: "default" },
        })}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M6 9l6 6 6-6"></path>
        </svg>
      </Combobox.Trigger>
    {/if}
  </Combobox.Control>
  <!-- 候補は入力欄の下にそのまま並べる(浮かせると仮想キーボードと重なるため) -->
  <!-- 候補も入力も無いときは、枠だけの空の一覧を出さない -->
  <Combobox.Content
    class={
      shown.length === 0 && !value.trim()
        ? css({ display: "none" })
        : css({
            border: "1px solid token(colors.line)",
            rounded: "12px",
            maxH: "360px",
            overflowY: "auto",
            _closed: { display: "none" },
          })
    }
  >
    {#each shown as option (option.key)}
      <Combobox.Item item={option} class={item}>
        {#if option.count !== undefined}<Swatch color={option.color} />{/if}
        <span class={css({ flex: "1", minW: "0" })}>
          <span class={css({ display: "block", fontSize: "16px", lineHeight: "1.5" })}>
            <!-- 品番の無い候補(シリーズ、Games Workshop など)で、空の要素に余白が付いて文字がずれないようにする -->
            {#if option.code}
              <span class={cx(font.num, css({ fontWeight: "700", mr: "0.5em" }))}>
                {option.code}
              </span>
            {/if}<Combobox.ItemText>{option.text}</Combobox.ItemText>
          </span>
          {#if option.detail}
            <span class={cx(font.sub, css({ display: "block" }))}>
              {option.detail}
            </span>
          {/if}
        </span>
        {#if option.count}
          <span class={cx(font.num, css({ flex: "none", fontSize: "15px", fontWeight: "700" }))}>
            {option.count}本
          </span>
        {/if}
      </Combobox.Item>
    {/each}
    {#if value.trim()}
      <button
        type="button"
        class={cx(
          font.body,
          css({ w: "full", minH: "56px", px: "12px", textAlign: "left", cursor: "pointer" }),
        )}
        onclick={() => (open = false)}
      >
        「{value.trim()}」{asIs}
      </button>
    {/if}
  </Combobox.Content>
</Combobox.Root>
