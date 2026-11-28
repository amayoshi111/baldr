<script lang="ts">
  import { onMount } from "svelte";
  import { enhance } from "$app/forms";
  import Suggest, { type Option } from "#lib/components/Suggest.svelte";
  import { css } from "#styled-system/css";
  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();

  type PaintOption = Option & { maker: string; series: string; code: string };

  // 入力補完用の公開データ。1行は [メーカー, シリーズ, 品番, 色名]
  let catalog = $state<string[][]>([]);
  onMount(async () => {
    const res = await fetch("/catalog.json");
    if (res.ok) catalog = await res.json();
  });

  let query = $state("");
  let maker = $state("");
  let name = $state("");
  let series = $state("");
  let code = $state("");

  // 補完の候補: 自分の登録履歴を先に、公開データを後に
  const known = $derived([
    ...data.paints.map((p) => [p.maker, p.series, p.code, p.name]),
    ...catalog,
  ]);
  const makerOptions = $derived(
    [...new Set(known.map((row) => row[0]))].map((text) => ({ key: text, text })),
  );
  const paintOptions = $derived.by(() => {
    const seen = new Set<string>();
    const options: PaintOption[] = [];
    for (const [rowMaker, rowSeries, rowCode, rowName] of known) {
      if (maker.trim() && rowMaker !== maker.trim()) continue;
      const key = [rowMaker, rowSeries, rowCode, rowName].join("\t");
      if (seen.has(key)) continue;
      seen.add(key);
      options.push({
        key,
        text: rowName,
        detail: [rowCode, rowSeries, maker.trim() ? "" : rowMaker].filter(Boolean).join(" / "),
        maker: rowMaker,
        series: rowSeries,
        code: rowCode,
      });
    }
    return options;
  });

  const owned = $derived.by(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return data.paints.filter((p) => {
      const haystack = `${p.maker} ${p.series} ${p.code} ${p.name} ${p.memo}`.toLowerCase();
      return words.every((word) => haystack.includes(word));
    });
  });

  const field = css({
    w: "full",
    p: "2",
    borderWidth: "1px",
    borderColor: "gray.400",
    rounded: "md",
    fontSize: "md",
  });
  const caption = css({ display: "block", fontSize: "sm", color: "gray.600" });
  const button = css({
    px: "4",
    py: "2",
    rounded: "md",
    bg: "blue.600",
    color: "white",
    fontWeight: "bold",
  });
  const stack = css({ display: "flex", flexDirection: "column", gap: "3" });
</script>

<svelte:head><title>baldr</title></svelte:head>

<main
  class={css({
    maxW: "xl",
    mx: "auto",
    p: "4",
    display: "flex",
    flexDirection: "column",
    gap: "6",
  })}
>
  <section class={stack}>
    <label>
      <span class={caption}>持っている塗料を探す(品番・色名・メーカー)</span>
      <input class={field} type="search" bind:value={query} autocomplete="off" />
    </label>
    <p class={css({ fontSize: "sm", color: "gray.600" })} aria-live="polite">
      {owned.length} 件 / 全 {data.paints.length} 件
    </p>
    <ul class={css({ display: "flex", flexDirection: "column", gap: "2" })}>
      {#each owned as paint (paint.id)}
        <li class={css({ borderWidth: "1px", borderColor: "gray.300", rounded: "md" })}>
          <details>
            <summary class={css({ p: "3", cursor: "pointer" })}>
              <strong>{paint.code} {paint.name}</strong>
              <span class={css({ ml: "2" })}>×{paint.quantity}</span>
              <span class={caption}>{paint.maker} {paint.series}</span>
            </summary>
            <form method="POST" action="?/update" use:enhance class={`${stack} ${css({ p: "3" })}`}>
              <input type="hidden" name="id" value={paint.id} />
              <label>
                <span class={caption}>本数</span>
                <input
                  class={field}
                  type="number"
                  name="quantity"
                  min="1"
                  value={paint.quantity}
                  required
                />
              </label>
              <label>
                <span class={caption}>メモ</span>
                <input class={field} name="memo" value={paint.memo} />
              </label>
              <p class={caption}>
                購入日 {new Date(paint.purchased_at).toLocaleDateString("ja-JP")}
              </p>
              <div class={css({ display: "flex", gap: "3", justifyContent: "space-between" })}>
                <button class={button}>保存</button>
                <button
                  class={css({
                    px: "4",
                    py: "2",
                    rounded: "md",
                    color: "red.700",
                    borderWidth: "1px",
                    borderColor: "red.700",
                  })}
                  formaction="?/delete"
                  onclick={(event) =>
                    confirm(`${paint.name} を削除しますか?`) || event.preventDefault()}
                >
                  削除
                </button>
              </div>
            </form>
          </details>
        </li>
      {/each}
    </ul>
  </section>

  <section>
    <h2 class={css({ fontSize: "lg", fontWeight: "bold", mb: "3" })}>塗料を登録</h2>
    <form
      method="POST"
      action="?/add"
      class={stack}
      use:enhance={() =>
        async ({ result, update }) => {
          await update();
          if (result.type === "success") maker = name = series = code = "";
        }}
    >
      <Suggest label="メーカー" name="maker" options={makerOptions} bind:value={maker} required />
      <Suggest
        label="色名(品番でも探せる)"
        name="name"
        options={paintOptions}
        bind:value={name}
        required
        onpick={(option) => {
          maker = option.maker;
          series = option.series;
          code = option.code;
        }}
      />
      <label>
        <span class={caption}>品番</span>
        <input class={field} name="code" bind:value={code} autocomplete="off" />
      </label>
      <label>
        <span class={caption}>シリーズ</span>
        <input class={field} name="series" bind:value={series} autocomplete="off" />
      </label>
      <label>
        <span class={caption}>本数</span>
        <input class={field} type="number" name="quantity" min="1" value="1" required />
      </label>
      <label>
        <span class={caption}>メモ</span>
        <input class={field} name="memo" />
      </label>
      {#if form?.message}
        <p class={css({ color: "red.700" })} role="alert">{form.message}</p>
      {/if}
      <button class={button}>登録</button>
    </form>
  </section>
</main>
