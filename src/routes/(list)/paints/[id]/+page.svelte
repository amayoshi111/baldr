<script lang="ts">
  import { enhance } from "$app/forms";
  import Ruler from "#lib/components/Ruler.svelte";
  import { center, field, pill, solid, t } from "#lib/ui.ts";
  import { css, cx } from "#styled-system/css";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();
  const paint = $derived(data.paint);

  let editing = $state(false);
  let busy = $state(false);

  // 送信中は二重に押せないようにし、成功しても入力欄を初期化しない(初期化すると表示が空になる)
  const submit = (done?: () => void) => () => {
    busy = true;
    return async ({
      update,
      result,
    }: {
      update: (o: { reset: boolean }) => Promise<void>;
      result: { type: string };
    }) => {
      await update({ reset: false });
      busy = false;
      if (result.type === "success") done?.();
    };
  };

  const stack = css({ display: "flex", flexDirection: "column", gap: "8px" });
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

<header
  class={css({
    hideFrom: "md",
    p: "16px 16px 0",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  })}
>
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
      aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg
    >
    一覧に戻る
  </a>
  <Ruler />
</header>

<div class={css({ p: "16px", display: "flex", flexDirection: "column", gap: "4px" })}>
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
      name="quantity"
      value={paint.quantity - 1}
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
      name="quantity"
      value={paint.quantity + 1}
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
  <p class={cx(t.dns16, css({ color: "subOnInk" }))}>変更はすぐに保存します</p>
</section>

<div class={css({ p: "24px 16px", display: "flex", flexDirection: "column", gap: "24px" })}>
  {#if form?.message}<p role="alert" class={cx(t.std17, css({ color: "danger" }))}>
      {form.message}
    </p>{/if}

  {#if editing}
    <form
      method="POST"
      action="/paints/{paint.id}?/update"
      use:enhance={submit(() => (editing = false))}
      class={css({ display: "flex", flexDirection: "column", gap: "16px" })}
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
          columnGap: "32px",
        })}
      >
        <button class={cx(t.oln16, pill, solid)} disabled={busy}>保存する</button>
        <button type="button" class={cx(t.oln16, pill)} onclick={() => (editing = false)}
          >やめる</button
        >
      </div>
    </form>
  {:else}
    <section class={stack}>
      <h2 class={t.std17}>メモ</h2>
      <p class={cx(t.std16, css({ whiteSpace: "pre-wrap" }))}>{paint.memo || "なし"}</p>
    </section>
    <dl class={css({ display: "flex", flexDirection: "column", gap: "4px" })}>
      <dt class={t.std17}>購入日</dt>
      <dd class={t.mono16}>{new Date(paint.purchased_at).toLocaleDateString("sv-SE")}</dd>
      <dd class={cx(t.dns16, css({ color: "sub" }))}>登録した日を自動で保存</dd>
    </dl>
    <div
      class={css({
        display: "grid",
        gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
        columnGap: "32px",
      })}
    >
      <button type="button" class={cx(t.oln16, pill)} onclick={() => (editing = true)}
        >編集する</button
      >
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
