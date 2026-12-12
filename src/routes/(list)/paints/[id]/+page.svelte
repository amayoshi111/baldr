<script lang="ts">
  import { getContext } from "svelte";
  import { enhance, type SubmitFunction } from "$app/forms";
  import { afterNavigate } from "$app/navigation";
  import { FINISHES, toHex, type Look } from "#lib/color.ts";
  import BackLink from "#lib/components/BackLink.svelte";
  import Swatch from "#lib/components/Swatch.svelte";
  import type { Row } from "#lib/match.ts";
  import { center, field, monoFamily, pill, solid, stack, t } from "#lib/ui.ts";
  import { css, cx } from "#styled-system/css";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();
  const paint = $derived(data.paint);
  // 色と質感は、一覧(親のレイアウト)が読み込んだ公開データから引く
  const lookOf = getContext<() => (row: Row) => Look>("lookOf");
  const look = $derived(lookOf()(paint));

  let editing = $state(false);
  let busy = $state(false);
  // 編集中の色と質感。入力しながら、色の見え方を出す
  let draft = $state({ color: "", finish: "" });
  const startEditing = () => {
    draft = { color: paint.color, finish: paint.finish };
    editing = true;
  };
  // 別の塗料へ移ってもこの部品は使い回され、編集中の値が残る(前の塗料の色を次の塗料に保存してしまう)
  afterNavigate(() => (editing = false));
  const draftColor = $derived(toHex(draft.color));
  const preview = $derived(lookOf()({ ...paint, color: draftColor ?? "", finish: draft.finish }));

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

  const round = cx(
    center,
    css({
      w: "56px",
      h: "56px",
      rounded: "28px",
      cursor: "pointer",
      _disabled: { opacity: "0.4", cursor: "not-allowed" },
    }),
  );
</script>

<svelte:head><title>{paint.code} {paint.name} - baldr</title></svelte:head>

<header class={css({ hideFrom: "md", display: "flex", p: "16px 16px 0" })}>
  <BackLink />
</header>

<div
  class={css({
    p: "16px",
    display: "flex",
    flexDirection: "column",
    gap: "4px",
    // 左のメニューと上端をそろえる
    md: { pt: "32px" },
  })}
>
  <p class={cx(t.dns16, css({ color: "sub" }))}>
    {[paint.maker, paint.series].filter(Boolean).join("・")}
  </p>
  <h1 class={css({ display: "flex", flexDirection: "column" })}>
    <span class={t.dsp48}>{paint.code}</span><span class={t.std28}>{paint.name}</span>
  </h1>
</div>

<section aria-labelledby="count-label" class={cx(solid, stack, css({ p: "24px 16px" }))}>
  <h2 id="count-label" class={t.oln16}>所有本数</h2>
  <form
    method="POST"
    action="/paints/{paint.id}?/quantity"
    use:enhance={submit()}
    class={css({ display: "flex", alignItems: "center", gap: "16px" })}
  >
    <output class={css({ flex: "1" })}
      ><span class={t.dsp64}>{paint.quantity}</span><span class={t.std28}>本</span></output
    >
    <button
      name="change"
      value="-1"
      aria-label="1本減らす"
      disabled={busy || paint.quantity <= 1}
      class={cx(round, css({ border: "2px solid token(colors.paper)" }))}
    >
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.5"
        aria-hidden="true"><path d="M5 12h14"></path></svg
      >
    </button>
    <button
      name="change"
      value="1"
      aria-label="1本増やす"
      disabled={busy}
      class={cx(round, css({ bg: "paper", color: "ink" }))}
    >
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2.5"
        aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg
      >
    </button>
  </form>
</section>

<div class={css({ p: "24px 16px 32px", display: "flex", flexDirection: "column", gap: "24px" })}>
  {#if form?.message}<p role="alert" class={cx(t.std17, css({ color: "danger" }))}>
      {form.message}
    </p>{/if}

  {#if editing}
    <form
      method="POST"
      action="/paints/{paint.id}?/update"
      use:enhance={submit(() => (editing = false))}
      class={css({ display: "flex", flexDirection: "column", gap: "24px" })}
    >
      <label class={stack}
        ><span class={t.std17}>色名</span><input
          class={field}
          name="name"
          value={paint.name}
          required
          autocomplete="off"
        /></label
      >
      <label class={stack}
        ><span class={t.std17}>シリーズ</span><input
          class={field}
          name="series"
          value={paint.series}
          autocomplete="off"
        /></label
      >
      <label class={stack}
        ><span class={t.std17}>品番</span><input
          class={field}
          name="code"
          value={paint.code}
          autocomplete="off"
          autocapitalize="characters"
        /></label
      >
      <div class={stack}>
        <label for="color" class={t.std17}>色</label>
        <input
          id="color"
          class={cx(field, monoFamily)}
          name="color"
          bind:value={draft.color}
          placeholder="#RRGGBB"
          autocomplete="off"
          autocapitalize="characters"
          spellcheck="false"
          aria-describedby="color-hint"
        />
        <p id="color-hint" class={cx(t.std16, css({ color: "sub" }))}>
          16進数6桁で入力します。空欄にすると、公開データの色を使います
        </p>
      </div>
      <label class={stack}
        ><span class={t.std17}>質感</span><select
          class={field}
          name="finish"
          bind:value={draft.finish}
        >
          <option value="">自動(シリーズと色名から判定)</option>
          {#each Object.entries(FINISHES) as [value, label] (value)}
            <option {value}>{label}</option>
          {/each}
        </select></label
      >
      <div class={stack}>
        <span class={t.std17}>色の見え方</span>
        {#if draft.color.trim() && !draftColor}
          <p class={t.std16}>色を読めません(例: #1A2B3C)</p>
        {:else if preview.color || preview.finish === "none"}
          <Swatch look={preview} large />
        {:else}
          <p class={t.std16}>色は未登録</p>
        {/if}
      </div>
      <label class={stack}
        ><span class={t.std17}>メモ</span><textarea
          class={cx(field, css({ py: "12px" }))}
          name="memo"
          rows="3"
          value={paint.memo}></textarea></label
      >
      <div
        class={css({
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          columnGap: "16px",
        })}
      >
        <button class={cx(t.oln16, pill, solid)} disabled={busy}>保存する</button>
        <button type="button" class={cx(t.oln16, pill)} onclick={() => (editing = false)}
          >やめる</button
        >
      </div>
    </form>
  {:else}
    <section class={css({ display: "flex", flexDirection: "column", gap: "4px" })}>
      <h2 class={t.std17}>色</h2>
      {#if look.color || look.finish === "none"}
        <Swatch {look} large />
        <!-- 公開データの色は出どころが分からず、誤りもある。メーカーの色見本とは違うことを伝える -->
        {#if look.color}
          <p class={cx(t.std16, css({ color: "sub" }))}>
            {look.manual ? "手入力" : "公開データの参考値"}
          </p>
        {/if}
      {:else}
        <p class={t.std16}>未登録</p>
      {/if}
    </section>
    <section class={css({ display: "flex", flexDirection: "column", gap: "4px" })}>
      <h2 class={t.std17}>メモ</h2>
      <p class={cx(t.std16, css({ whiteSpace: "pre-wrap" }))}>{paint.memo || "なし"}</p>
    </section>
    <dl class={css({ display: "flex", flexDirection: "column", gap: "4px" })}>
      <dt class={t.std17}>登録日</dt>
      <dd class={t.mono16}>{new Date(paint.purchased_at).toLocaleDateString("sv-SE")}</dd>
    </dl>
    <div
      class={css({
        display: "grid",
        gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
        columnGap: "16px",
      })}
    >
      <button type="button" class={cx(t.oln16, pill)} onclick={startEditing}>編集する</button>
      <form
        method="POST"
        action="/paints/{paint.id}?/delete"
        use:enhance
        class={css({ display: "contents" })}
      >
        <button
          class={cx(t.oln16, pill, css({ borderColor: "danger", color: "danger" }))}
          onclick={(event) =>
            confirm(`${paint.code} ${paint.name} を削除しますか?`) || event.preventDefault()}
        >
          削除する
        </button>
      </form>
    </div>
  {/if}
</div>
