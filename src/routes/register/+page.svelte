<script lang="ts">
  import { onMount } from "svelte";
  import { enhance } from "$app/forms";
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { colorFinder } from "#lib/color.ts";
  import BackLink from "#lib/components/BackLink.svelte";
  import Suggest, { type Option } from "#lib/components/Suggest.svelte";
  import { unowned, type Row } from "#lib/match.ts";
  import {
    button,
    chip,
    font,
    input,
    labelRow,
    MAKERS,
    primary,
    stepButton,
    stepper,
  } from "#lib/ui.ts";
  import { css, cx } from "#styled-system/css";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();

  let catalog = $state<string[][]>([]);
  onMount(async () => {
    const res = await fetch("/catalog.json").catch(() => null);
    if (res?.ok) catalog = await res.json();
  });
  const colorOf = $derived(colorFinder(catalog));

  // 検索結果の「登録」から来たときは、その塗料を入力済みにする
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
      color: colorOf(row),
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

  const block = css({ display: "flex", flexDirection: "column", gap: "8px" });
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
  <title>塗料を登録 - baldr</title>
</svelte:head>

<div class={css({ maxW: "480px", mx: "auto" })}>
  <header class={css({ px: "8px", pt: "8px" })}>
    <BackLink />
  </header>

  <form
    method="POST"
    class={css({ p: "8px 16px 40px", display: "flex", flexDirection: "column", gap: "24px" })}
    use:enhance={() => {
      busy = true;
      return async ({ update }) => {
        await update({ reset: false });
        busy = false;
      };
    }}
  >
    <h1 class={font.title}>塗料を登録</h1>

    <div role="group" aria-labelledby="maker-label" class={block}>
      <span id="maker-label" class={font.heading}>メーカー</span>
      <div class={css({ display: "flex", flexWrap: "wrap", gap: "8px" })}>
        {#each MAKERS as name (name)}
          <button
            type="button"
            aria-pressed={!other && maker === name}
            onclick={() => choose(name)}
            class={chip}
          >
            {name}
          </button>
        {/each}
        <button type="button" aria-pressed={other} onclick={() => choose(null)} class={chip}>
          ほかのメーカー
        </button>
      </div>
      {#if other}
        <label for="maker-name" class={cx(font.heading, css({ mt: "8px" }))}>メーカー名</label>
        <input
          id="maker-name"
          list="maker-names"
          bind:value={maker}
          required
          autocomplete="off"
          class={input}
        />
        <datalist id="maker-names">
          {#each otherMakers as name (name)}<option value={name}></option>{/each}
        </datalist>
      {/if}
      <input type="hidden" name="maker" value={maker} />
    </div>

    <!-- うすめ液など、色の無い品物も登録するため「品名」とも呼ぶ -->
    <Suggest label="色名・品名" name="name" {options} bind:value={name} onpick={pick} />

    <Suggest
      label="シリーズ"
      required={false}
      name="series"
      options={seriesOptions}
      bind:value={series}
      openLabel="シリーズの候補を開く"
      asIs="のまま入力する"
    />

    <div class={block}>
      <div class={labelRow}>
        <label for="code" class={font.heading}>品番</label><span class={font.sub}>任意</span>
      </div>
      <input
        id="code"
        name="code"
        bind:value={code}
        autocomplete="off"
        autocapitalize="characters"
        class={input}
      />
    </div>

    <div role="group" aria-labelledby="count-label" class={block}>
      <span id="count-label" class={font.heading}>本数</span>
      <div class={stepper}>
        <button
          type="button"
          aria-label="1本減らす"
          disabled={quantity <= 1}
          onclick={() => quantity--}
          class={stepButton}
        >
          {@render sign("M6 12h12")}
        </button>
        <output class={css({ textAlign: "center" })}>
          <span class={cx(font.num, css({ fontSize: "28px", lineHeight: "1", fontWeight: "800" }))}>
            {quantity}
          </span><span class={css({ fontSize: "16px", fontWeight: "600", ml: "2px" })}>本</span>
        </output>
        <button type="button" aria-label="1本増やす" onclick={() => quantity++} class={stepButton}>
          {@render sign("M12 6v12M6 12h12")}
        </button>
      </div>
      <input type="hidden" name="quantity" value={quantity} />
    </div>

    <div class={block}>
      <div class={labelRow}>
        <label for="memo" class={font.heading}>メモ</label><span class={font.sub}>任意</span>
      </div>
      <textarea
        id="memo"
        name="memo"
        rows="3"
        class={cx(input, css({ py: "12px", lineHeight: "1.6", resize: "vertical" }))}
      ></textarea>
    </div>

    {#if form?.message}
      <p role="alert" class={cx(font.body, css({ color: "danger" }))}>
        {form.message}
      </p>
    {/if}
    <button class={cx(button, primary, css({ w: "full" }))} disabled={busy}>登録する</button>
  </form>
</div>
