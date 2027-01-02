<script lang="ts">
  import { getContext } from "svelte";
  import { enhance, type SubmitFunction } from "$app/forms";
  import { afterNavigate } from "$app/navigation";
  import { toHex } from "#lib/color.ts";
  import BackLink from "#lib/components/BackLink.svelte";
  import Swatch from "#lib/components/Swatch.svelte";
  import type { Row } from "#lib/match.ts";
  import { button, font, input, primary, secondary, stepButton, stepper } from "#lib/ui.ts";
  import { css, cx } from "#styled-system/css";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();
  const paint = $derived(data.paint);
  // 色は、一覧(親のレイアウト)が読み込んだ公開データから引く
  const colorOf = getContext<() => (row: Row) => string | undefined>("colorOf");
  const color = $derived(colorOf()(paint));

  let editing = $state(false);
  let busy = $state(false);
  // 編集中の色。入力しながら、色の見え方を出す
  let draft = $state("");
  const startEditing = () => {
    draft = paint.color;
    editing = true;
  };
  // 別の塗料へ移ってもこの部品は使い回され、編集中の値が残る(前の塗料の色を次の塗料に保存してしまう)
  afterNavigate(() => (editing = false));
  const draftColor = $derived(toHex(draft));
  const preview = $derived(colorOf()({ ...paint, color: draftColor ?? "" }));

  // 送信中は二重に押せないようにし、成功しても入力欄を初期化しない(初期化すると表示が空になる)
  const submit =
    (done?: () => void): SubmitFunction =>
    () => {
      busy = true;
      return async ({ update, result }) => {
        await update({ reset: false });
        busy = false;
        if (result.type === "success") done?.();
      };
    };

  const block = css({ display: "flex", flexDirection: "column", gap: "8px" });
  const pair = css({
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "12px",
  });
</script>

{#snippet sign(path: string)}
  <svg
    width="24"
    height="24"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.5"
    stroke-linecap="round"
    aria-hidden="true"
  >
    <path d={path}></path>
  </svg>
{/snippet}

<svelte:head>
  <title>{paint.code} {paint.name} - baldr</title>
</svelte:head>

<header class={css({ hideFrom: "md", px: "8px", pt: "8px" })}>
  <BackLink />
</header>

<div
  class={css({
    display: "flex",
    flexDirection: "column",
    gap: "28px",
    p: "8px 16px 40px",
    // 768px 以上は、一覧のレイアウトがこのページをダイアログで出す
    "dialog:modal &": { p: "20px 24px 24px" },
  })}
>
  <div
    class={css({
      display: "flex",
      flexDirection: "column",
      gap: "4px",
      // ダイアログの右上には、閉じるボタンがある
      "dialog:modal &": { pr: "44px" },
    })}
  >
    <p class={font.sub}>{[paint.maker, paint.series].filter(Boolean).join("・")}</p>
    <h1 class={css({ display: "flex", flexDirection: "column", overflowWrap: "anywhere" })}>
      {#if paint.code}
        <span
          class={cx(font.num, css({ fontSize: "30px", lineHeight: "1.25", fontWeight: "800" }))}
        >
          {paint.code}
        </span>
      {/if}
      <span class={css({ fontSize: "22px", lineHeight: "1.4", fontWeight: "700" })}>
        {paint.name}
      </span>
    </h1>
  </div>

  {#if !editing}
    <section aria-labelledby="color-label" class={block}>
      <h2 id="color-label" class={font.sub}>色</h2>
      {#if color}
        <Swatch {color} large />
        <!-- 公開データの色は出どころが分からず、誤りもある。メーカーの色見本とは違うことを伝える -->
        <p class={cx(font.sub, css({ display: "flex", flexWrap: "wrap", columnGap: "12px" }))}>
          <span class={cx(font.num, css({ color: "ink", fontWeight: "600" }))}>{color}</span>
          <span>{paint.color ? "手入力" : "公開データの参考値"}</span>
        </p>
      {:else}
        <p class={font.body}>未登録</p>
      {/if}
    </section>
  {/if}

  <section aria-labelledby="count-label" class={block}>
    <h2 id="count-label" class={font.sub}>本数</h2>
    <form
      method="POST"
      action="/paints/{paint.id}?/quantity"
      use:enhance={submit()}
      class={stepper}
    >
      <button
        name="change"
        value="-1"
        aria-label="1本減らす"
        disabled={busy || paint.quantity <= 1}
        class={stepButton}
      >
        {@render sign("M6 12h12")}
      </button>
      <output class={css({ textAlign: "center" })}>
        <span class={cx(font.num, css({ fontSize: "28px", lineHeight: "1", fontWeight: "800" }))}>
          {paint.quantity}
        </span><span class={css({ fontSize: "16px", fontWeight: "600", ml: "2px" })}>本</span>
      </output>
      <button name="change" value="1" aria-label="1本増やす" disabled={busy} class={stepButton}>
        {@render sign("M12 6v12M6 12h12")}
      </button>
    </form>
  </section>

  {#if form?.message}
    <p role="alert" class={cx(font.body, css({ color: "danger" }))}>
      {form.message}
    </p>
  {/if}

  {#if editing}
    <form
      method="POST"
      action="/paints/{paint.id}?/update"
      use:enhance={submit(() => (editing = false))}
      class={css({ display: "flex", flexDirection: "column", gap: "20px" })}
    >
      <label class={block}>
        <span class={font.heading}>色名</span><input
          class={input}
          name="name"
          value={paint.name}
          required
          autocomplete="off"
        />
      </label>
      <label class={block}>
        <span class={font.heading}>シリーズ</span><input
          class={input}
          name="series"
          value={paint.series}
          autocomplete="off"
        />
      </label>
      <label class={block}>
        <span class={font.heading}>品番</span><input
          class={input}
          name="code"
          value={paint.code}
          autocomplete="off"
          autocapitalize="characters"
        />
      </label>
      <div class={block}>
        <label for="color" class={font.heading}>色</label>
        <input
          id="color"
          class={input}
          name="color"
          bind:value={draft}
          placeholder="#RRGGBB"
          autocomplete="off"
          autocapitalize="characters"
          spellcheck="false"
          aria-describedby="color-hint"
        />
        <p id="color-hint" class={font.sub}>
          16進数6桁で入力します。空欄にすると、公開データの色を使います
        </p>
        {#if draft.trim() && !draftColor}
          <p class={cx(font.body, css({ color: "danger" }))}>色を読めません(例: #1A2B3C)</p>
        {:else if preview}
          <Swatch color={preview} large />
        {/if}
      </div>
      <label class={block}>
        <span class={font.heading}>メモ</span><textarea
          class={cx(input, css({ py: "12px", lineHeight: "1.6" }))}
          name="memo"
          rows="3"
          value={paint.memo}
        ></textarea>
      </label>
      <div class={pair}>
        <button class={cx(button, primary)} disabled={busy}>保存する</button>
        <button type="button" class={cx(button, secondary)} onclick={() => (editing = false)}>
          やめる
        </button>
      </div>
    </form>
  {:else}
    <section aria-labelledby="memo-label" class={block}>
      <h2 id="memo-label" class={font.sub}>メモ</h2>
      <p class={cx(font.body, css({ whiteSpace: "pre-wrap" }))}>{paint.memo || "なし"}</p>
    </section>
    <dl class={block}>
      <dt class={font.sub}>登録日</dt>
      <dd class={cx(font.body, font.num)}>
        {new Date(paint.purchased_at).toLocaleDateString("sv-SE")}
      </dd>
    </dl>
    <div class={pair}>
      <button type="button" class={cx(button, secondary)} onclick={startEditing}>編集する</button>
      <form
        method="POST"
        action="/paints/{paint.id}?/delete"
        use:enhance
        class={css({ display: "contents" })}
      >
        <button
          class={cx(button, css({ bg: "fill", color: "danger" }))}
          onclick={(event) =>
            confirm(`${paint.code} ${paint.name} を削除しますか?`) || event.preventDefault()
          }
        >
          削除する
        </button>
      </form>
    </div>
  {/if}
</div>
