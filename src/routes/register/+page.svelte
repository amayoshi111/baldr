<script lang="ts">
  import { onMount } from "svelte";
  import { enhance } from "$app/forms";
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import BackLink from "#lib/components/BackLink.svelte";
  import Ruler from "#lib/components/Ruler.svelte";
  import Suggest, { type Option } from "#lib/components/Suggest.svelte";
  import { unowned, type Row } from "#lib/match.ts";
  import {
    center,
    field,
    labelRow,
    MAKERS,
    monoFamily,
    mustMark,
    optionalMark,
    pill,
    solid,
    stack,
    t,
    toggle,
  } from "#lib/ui.ts";
  import { css, cx } from "#styled-system/css";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();

  let catalog = $state<string[][]>([]);
  onMount(async () => {
    const res = await fetch("/catalog.json").catch(() => null);
    if (res?.ok) catalog = await res.json();
  });

  // 照合結果の「登録」から来たときは、その塗料を入力済みにする
  const preset = page.url.searchParams;
  const presetMaker = preset.get("maker") ?? "";
  let maker = $state(presetMaker);
  // 決まったメーカー以外は「ほかのメーカー」を選び、名前を入力する
  let other = $state(presetMaker !== "" && !MAKERS.includes(presetMaker));
  // null は「ほかのメーカー」
  const choose = (name: string | null) => {
    if (name === null && other) return;
    other = name === null;
    maker = name ?? "";
  };
  // 公開データに無いメーカーは、候補が登録履歴からしか出ない(読み込む前と失敗したときは判定しない)
  const noCatalog = $derived(
    catalog.length > 0 && (other || maker !== "") && !catalog.some(([name]) => name === maker),
  );
  // 入力したことのあるメーカー名。表記ゆれで別の塗料にならないよう候補に出す
  const otherMakers = $derived(
    [...new Set(data.paints.map((p) => p.maker))].filter((name) => !MAKERS.includes(name)),
  );
  let name = $state(preset.get("name") ?? "");
  let series = $state(preset.get("series") ?? "");
  let code = $state(preset.get("code") ?? "");
  let quantity = $state(1);
  let busy = $state(false);

  // 候補: 選んだメーカーの所有塗料(本数つき)を先に、公開データ(0本)を後に
  const rows = $derived<Row[]>(
    [...data.paints, ...unowned(data.paints, catalog)].filter((row) => row.maker === maker),
  );
  const options = $derived(
    rows.map((row) => ({
      key: [row.series, row.code, row.name].join("\t"),
      text: row.name,
      code: row.code,
      detail: row.series,
      count: row.quantity,
      id: row.id,
    })),
  );
  // 候補に無いシリーズもそのまま入力できる(補完データの無いメーカーのため)
  const seriesOptions = $derived(
    [...new Set(rows.map((row) => row.series))]
      .filter(Boolean)
      .map((item) => ({ key: item, text: item })),
  );

  const pick = (option: Option & { id?: number }) => {
    // 持っている塗料を選んだら新規登録にせず、本数を変える画面へ進む
    if (option.id) return goto(`/paints/${option.id}`);
    series = option.detail ?? "";
    code = option.code ?? "";
  };

  const round = cx(
    center,
    css({
      w: "56px",
      h: "56px",
      rounded: "28px",
      border: "2px solid token(colors.ink)",
      cursor: "pointer",
      _disabled: { opacity: "0.4" },
    }),
  );
</script>

<svelte:head><title>塗料を登録 - baldr</title></svelte:head>

<div class={css({ maxW: "384px", mx: "auto" })}>
  <header class={css({ p: "16px 16px 0", display: "flex", flexDirection: "column", gap: "8px" })}>
    <BackLink />
    <Ruler />
  </header>

  <form
    method="POST"
    class={css({ p: "16px 16px 24px", display: "flex", flexDirection: "column", gap: "24px" })}
    use:enhance={() => {
      busy = true;
      return async ({ update }) => {
        await update({ reset: false });
        busy = false;
      };
    }}
  >
    <h1 class={t.std28}>塗料を登録</h1>

    <div role="group" aria-labelledby="maker-label" class={stack}>
      <div id="maker-label" class={labelRow}>
        <span class={t.std17}>メーカー</span><span class={cx(t.std16, mustMark)}>※必須</span>
      </div>
      <div
        class={css({
          display: "grid",
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
          columnGap: "32px",
          rowGap: "8px",
        })}
      >
        {#each MAKERS as name (name)}
          <button
            type="button"
            aria-pressed={!other && maker === name}
            onclick={() => choose(name)}
            class={cx(t.oln16, toggle)}
          >
            {name}
          </button>
        {/each}
        <button
          type="button"
          aria-pressed={other}
          onclick={() => choose(null)}
          class={cx(t.oln16, toggle)}
        >
          ほかのメーカー
        </button>
      </div>
      {#if other}
        <label for="maker-name" class={t.std17}>メーカー名</label>
        <input
          id="maker-name"
          list="maker-names"
          bind:value={maker}
          required
          autocomplete="off"
          class={field}
        />
        <datalist id="maker-names">
          {#each otherMakers as name (name)}<option value={name}></option>{/each}
        </datalist>
      {/if}
      <!-- 差し込まれた要素は読み上げられないことがあるため、常にある要素を読み上げ対象にする -->
      <div aria-live="polite" class={css({ display: "contents" })}>
        {#if noCatalog}
          <p class={cx(t.std16, css({ color: "sub" }))}>
            {other ? "このメーカー" : maker}は補完用のデータがありません。<br
            />候補は自分の登録履歴から出ます。
          </p>
        {/if}
      </div>
      <input type="hidden" name="maker" value={maker} />
    </div>

    <div class={stack}>
      <!-- うすめ液など、色の無い品物も登録するため「品名」とも呼ぶ -->
      <Suggest
        label="色名・品名"
        help={"品番でも探せます。\n候補にない塗料もそのまま登録できます。"}
        name="name"
        {options}
        bind:value={name}
        onpick={pick}
      />
      <p class={t.std16}>
        黒い数字は、持っている本数です。<br />選ぶと新規登録にならず、本数を変更します。
      </p>
    </div>

    <Suggest
      label="シリーズ"
      required={false}
      help="同じ色名でもシリーズ違いは別の塗料です。"
      name="series"
      options={seriesOptions}
      bind:value={series}
      openLabel="シリーズの候補を開く"
      asIs="のまま入力する"
    />

    <div class={stack}>
      <div class={labelRow}>
        <label for="code" class={t.std17}>品番</label><span class={cx(t.std16, optionalMark)}
          >任意</span
        >
      </div>
      <input
        id="code"
        name="code"
        bind:value={code}
        autocomplete="off"
        autocapitalize="characters"
        class={cx(field, monoFamily)}
      />
    </div>

    <div role="group" aria-labelledby="count-label" class={stack}>
      <div id="count-label" class={labelRow}>
        <span class={t.std17}>所有本数</span><span class={cx(t.std16, mustMark)}>※必須</span>
      </div>
      <div class={css({ display: "flex", alignItems: "center", justifyContent: "space-between" })}>
        <button
          type="button"
          aria-label="1本減らす"
          disabled={quantity <= 1}
          onclick={() => quantity--}
          class={round}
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
        <output class={css({ display: "flex", alignItems: "baseline", gap: "4px" })}
          ><span class={t.std28}>{quantity}</span><span class={t.std17}>本</span></output
        >
        <button
          type="button"
          aria-label="1本増やす"
          onclick={() => quantity++}
          class={cx(round, solid)}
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
      </div>
      <input type="hidden" name="quantity" value={quantity} />
    </div>

    <div class={stack}>
      <div class={labelRow}>
        <label for="memo" class={t.std17}>メモ</label><span class={cx(t.std16, optionalMark)}
          >任意</span
        >
      </div>
      <textarea
        id="memo"
        name="memo"
        rows="3"
        class={css({
          w: "full",
          h: "96px",
          p: "12px",
          border: "2px solid token(colors.ink)",
          rounded: "8px",
          fontSize: "16px",
          lineHeight: "1.7",
          bg: "paper",
          resize: "vertical",
        })}></textarea>
    </div>

    {#if form?.message}<p role="alert" class={cx(t.std17, css({ color: "danger" }))}>
        {form.message}
      </p>{/if}
    <button class={cx(t.oln16, pill, solid, css({ h: "56px", rounded: "28px" }))} disabled={busy}
      >登録する</button
    >
  </form>
</div>
