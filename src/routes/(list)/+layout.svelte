<script lang="ts">
  import { onMount, setContext, untrack } from "svelte";
  import { afterNavigate, beforeNavigate } from "$app/navigation";
  import { page } from "$app/state";
  import { colorFinder } from "#lib/color.ts";
  import PaintRow from "#lib/components/PaintRow.svelte";
  import Swatch from "#lib/components/Swatch.svelte";
  import { codeOrder, match, narrow, normalize, registerHref, type Row } from "#lib/match.ts";
  import { center, hatch, heading, MAKERS, pill, solid, t } from "#lib/ui.ts";
  import { css, cx } from "#styled-system/css";
  import type { LayoutProps } from "./$types";

  let { data, children }: LayoutProps = $props();

  // 入力補完と検索、色に使う公開データ。1行は [メーカー, シリーズ, 品番, 色名, 色]
  let catalog = $state<string[][]>([]);
  onMount(async () => {
    const res = await fetch("/catalog.json").catch(() => null);
    if (res?.ok) catalog = await res.json();
  });
  // 塗料の色。詳細画面(子)も同じ公開データで引けるよう、関数を渡す(公開データは後から届くので、取り出す関数にする)
  const colorOf = $derived(colorFinder(catalog));
  setContext("colorOf", () => colorOf);

  let maker = $state<string | null>(null);
  let query = $state("");
  type Verdict =
    | { q: string; unknown: true }
    | ({ q: string; unknown: false } & ReturnType<typeof match>);
  let verdict = $state<Verdict | null>(null);
  let checking = $state(false);
  // 後から始めた検索や clear() の後に、遅れて届いた古い応答で判定を上書きしないための番号
  let last = 0;

  // 検索のたびに最新の所有塗料を取り直す。取れなければ「確認できない」とし、古い一覧では判定しない
  const check = async (event?: Event, q = query.trim()) => {
    if (event) {
      event.preventDefault();
      // 送信したら結果を先頭から見せる。タッチ端末ではキーボードも閉じる(PC は続けて打てるようフォーカスを残す)
      scrollTo(0, 0);
      if (matchMedia("(pointer: coarse)").matches) document.getElementById("q")?.blur();
    }
    const seq = ++last;
    // 記号だけの入力は空文字になり、全件に一致してしまう
    if (!normalize(q)) return void ((verdict = null), (checking = false));
    checking = true;
    let next: Verdict;
    try {
      // 公開データが無いと、日本語名で登録した塗料を英語の色名で検索したときに「持っていない」と誤る
      if (!catalog.length) {
        const c = await fetch("/catalog.json");
        if (!c.ok) throw new Error(String(c.status));
        catalog = await c.json();
      }
      const res = await fetch("/api/paints");
      if (!res.ok) throw new Error(String(res.status));
      next = { q, unknown: false, ...match(q, await res.json(), catalog) };
    } catch {
      next = { q, unknown: true };
    }
    if (seq !== last) return;
    verdict = next;
    checking = false;
  };
  // 詳細で本数の変更や削除をして一覧が読み直されたら、表示中の判定も取り直す
  $effect(() => {
    void data.paints;
    untrack(() => {
      // 検索中は割り込まない(利用者が始めた検索の応答を捨てないため)
      if (verdict && !checking) check(undefined, verdict.q);
    });
  });
  // 入力を変えたら判定を消し、入力しながらの絞り込みに戻す(進行中の検索の応答も捨てる)
  let head = $state<HTMLElement>();
  const edit = () => {
    // 一覧を下へ送ったまま入力しても、絞り込んだ結果を先頭から見せる。
    // モバイルはヘッダーも画面外へ送り、キーボードで狭くなった画面に行を出す(768px 以上はヘッダーが無く高さ 0)
    scrollTo(0, head?.offsetHeight ?? 0);
    last++;
    verdict = null;
    checking = false;
  };
  const clear = () => {
    query = "";
    edit();
  };

  const sum = (rows: Row[]) => rows.reduce((total, row) => total + row.quantity, 0);
  const tally = (rows: Row[]) => `${rows.length}種 ${sum(rows)}本`;
  // null は「すべて」
  const countOf = (name: string | null) =>
    sum(data.paints.filter((p) => !name || p.maker === name));
  // 絞り込みの選択肢。決まったメーカーの後に、ほかのメーカーとして登録した名前を並べる。
  // 絞り込み中のメーカーは、削除で0件になっても残す(選択肢から消えると選択欄が空欄になる)
  const makers = $derived([
    ...new Set([...MAKERS, ...data.paints.map((p) => p.maker), ...(maker ? [maker] : [])]),
  ]);
  const sub = (row: Row) => [row.maker, row.series].filter(Boolean).join("・");

  // メーカー → シリーズの順にまとめる(サーバーが同じ順に並べて返す)
  const groups = $derived.by(() => {
    const makers = new Map<string, Map<string, Row[]>>();
    for (const paint of narrow(query, data.paints, catalog)) {
      if (maker && paint.maker !== maker) continue;
      const series = makers.get(paint.maker) ?? new Map<string, Row[]>();
      makers.set(
        paint.maker,
        series.set(paint.series, [...(series.get(paint.series) ?? []), paint]),
      );
    }
    // サーバーの並びは文字列順(XF-1, XF-10, XF-2)なので、検索結果と同じく品番の数字の大小で並べ直す
    for (const series of makers.values()) {
      for (const rows of series.values()) {
        rows.sort((a, b) => codeOrder.compare(a.code, b.code));
      }
    }
    // シリーズの見出しの id は、目次から移動する先
    return [...makers].map(([name, series], m) => ({
      name,
      rows: [...series.values()].flat(),
      series: [...series].map(([seriesName, rows], s) => ({
        id: `s${m}-${s}`,
        name: seriesName || "シリーズ未設定",
        rows,
      })),
    }));
  });

  // 目次の現在地: 画面の上端にあるシリーズ
  let here = $state("");
  // 目次で選んだ直後は、位置から決め直さない(末尾のシリーズは上端まで届かず、手前のシリーズに戻ってしまう)
  let jumped = false;
  const locate = () => {
    if (jumped) return void (jumped = false);
    const heads = [...document.querySelectorAll("[data-series]")];
    // 96px は、上端に固定した帯(モバイル 56px、デスクトップ 90px)のすぐ下
    here = (heads.findLast((el) => el.getBoundingClientRect().top <= 96) ?? heads[0])?.id ?? "";
  };
  $effect(() => {
    void groups;
    void verdict;
    locate();
  });
  const current = $derived(
    groups
      .flatMap((g) => g.series.map((s) => ({ ...s, maker: g.name })))
      .find((s) => s.id === here),
  );
  let toc = $state<HTMLDialogElement>();
  const jump = (id: string) => {
    toc?.close();
    here = id;
    jumped = true;
    document.getElementById(id)?.scrollIntoView();
  };

  // 絞り込みで1件も残らなければ、入力が止まるのを待って検索する。
  // 手元の一覧だけで「持っていない」と見せず、最新の一覧で判定するため
  // 日本語入力の変換中も待たない。変換前のひらがなは normalize() がカタカナに寄せるので、カタカナの色名には一致する。
  // 漢字の色名は、変換するまで一致しない(読みを打っている間は「持っていない」と出る)
  $effect(() => {
    if (verdict || checking || groups.length || !normalize(query)) return;
    const timer = setTimeout(() => check(), 400);
    return () => clearTimeout(timer);
  });

  const onDetail = $derived(page.route.id?.endsWith("[id]") ?? false);
  const currentId = $derived(onDetail ? Number(page.params.id) : null);

  // 塗料を開いたり閉じたりするたびに一覧が先頭へ戻らないよう、移動の前の位置を控えて戻す。
  // モバイルで詳細を開いている間は一覧が隠れているので、詳細は先頭から見せる
  let listY = 0;
  const listShown = () => !onDetail || matchMedia("(min-width: 768px)").matches;
  beforeNavigate(() => {
    if (listShown()) listY = scrollY;
  });
  afterNavigate(({ type }) => {
    // 戻る・進むは SvelteKit が位置を戻す。ここで上書きすると、登録画面から戻ったときに先頭へ飛ぶ
    if (type !== "enter" && type !== "popstate" && listShown()) scrollTo(0, listY);
  });

  const sectionTitle = cx(
    t.std17,
    css({ pt: "32px", pb: "8px", borderBottom: "2px solid token(colors.ink)" }),
  );
  const verdictBox = css({
    px: "16px",
    py: "24px",
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  });
  // 本数(または 0 や ? の枠)と判定の言葉を、数字の下端でそろえて並べる
  const verdictLine = css({ display: "flex", alignItems: "baseline", columnGap: "16px" });
  const verdictMark = css({ flex: "none", w: "64px", h: "80px" });
</script>

<svelte:head><title>baldr</title></svelte:head>
<svelte:window onscroll={locate} />

<div
  class={css({
    minH: "100dvh",
    display: "flex",
    flexDirection: "column",
    md: { display: "grid", gridTemplateColumns: "240px minmax(0, 1fr) 384px", alignItems: "start" },
  })}
>
  <!-- デスクトップ: 左のメニュー -->
  <nav
    aria-label="メニュー"
    class={css({
      hideBelow: "md",
      position: "sticky",
      top: "0",
      // シリーズが並ぶと画面より背が高くなるので、メニューの中で送れるようにする(中身は縮めない)
      maxH: "100dvh",
      overflowY: "auto",
      "& > *": { flexShrink: "0" },
      p: "32px 16px",
      display: "flex",
      flexDirection: "column",
      gap: "32px",
    })}
  >
    <span class={t.mono17}>baldr</span>
    <div>
      <span class={t.dsp64}>{sum(data.paints)}</span><span class={t.std28}>本</span>
      <div class={t.mono16}>{data.paints.length}種</div>
    </div>
    <a href="/register" class={cx(t.oln16, pill, solid)}>塗料を登録</a>
    <div
      role="group"
      aria-labelledby="nav-maker"
      class={css({ display: "flex", flexDirection: "column" })}
    >
      <h2 id="nav-maker" class={cx(t.std17, css({ mb: "8px" }))}>メーカー</h2>
      {#each [null, ...makers] as name (name ?? "")}
        <button
          type="button"
          aria-pressed={maker === name}
          onclick={() => (maker = name)}
          class={cx(
            t.dns16,
            css({
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              minH: "44px",
              // 文字は見出しと左端をそろえ、選択中の黒地だけを外へ 8px 広げる
              mx: "-8px",
              px: "8px",
              cursor: "pointer",
              _pressed: { bg: "ink", color: "paper", fontWeight: "700" },
            }),
          )}
        >
          <span>{name ?? "すべて"}</span>
          <span class={t.mono16}>{countOf(name)}</span>
        </button>
        <!-- 選んだメーカーの下にシリーズを並べ、押すとその見出しへ移動する(判定の表示中は見出しが無いので出さない) -->
        {#if name && maker === name && !verdict}
          {#each groups[0]?.series ?? [] as s (s.id)}
            <button
              type="button"
              aria-current={s.id === here ? "true" : undefined}
              onclick={() => jump(s.id)}
              class={cx(
                t.dns16,
                css({
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  minH: "44px",
                  mx: "-8px",
                  pl: "24px",
                  pr: "8px",
                  textAlign: "left",
                  cursor: "pointer",
                  "&[aria-current=true]": { bg: "#F2F2F2", fontWeight: "700" },
                }),
              )}
            >
              <span>{s.name}</span>
              <span class={t.mono16}>{s.rows.length}</span>
            </button>
          {/each}
        {/if}
      {/each}
    </div>
  </nav>

  <!-- 一覧と検索。モバイルで詳細を開いている間は隠す -->
  <div
    class={cx(
      css({
        flex: "1",
        display: "flex",
        flexDirection: "column",
        minH: "100dvh",
        md: { borderInline: "2px solid token(colors.ink)" },
      }),
      onDetail && css({ hideBelow: "md" }),
    )}
  >
    <header
      bind:this={head}
      class={css({ hideFrom: "md", display: "flex", alignItems: "center", gap: "16px", p: "16px" })}
    >
      <span class={t.mono17}>baldr</span>
      <span class={cx(t.mono16, css({ flex: "1" }))}>{tally(data.paints)}</span>
      <!-- 検索欄の隣には置かない(入力欄の右は検索の送信ボタンの位置で、押し間違える) -->
      <a href="/register" class={cx(t.oln16, pill)}>塗料を登録</a>
    </header>

    <!-- モバイル: 現在地のシリーズを上端に固定する。押すと目次が開く。入力中は出さず、その高さを行に使う -->
    {#if !verdict && !query && current}
      <button
        type="button"
        aria-haspopup="dialog"
        onclick={() => toc?.showModal()}
        class={css({
          hideFrom: "md",
          position: "sticky",
          top: "0",
          display: "flex",
          alignItems: "center",
          gap: "8px",
          minH: "56px",
          px: "16px",
          bg: "ink",
          color: "paper",
          textAlign: "left",
          cursor: "pointer",
        })}
      >
        <span
          class={cx(
            t.dns17,
            css({
              flex: "1",
              minW: "0",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }),
          )}
        >
          {current.maker}・{current.name}
        </span>
        <span class={cx(t.mono16, css({ flex: "none", color: "subOnInk" }))}>
          {tally(current.rows)}
        </span>
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          aria-hidden="true"
        >
          <path d="M5 9l7 7 7-7"></path>
        </svg>
      </button>
    {/if}

    <!-- 差し込まれた要素は読み上げられないことがあるため、常にある要素を読み上げ対象にする -->
    <div aria-live="polite" class={css({ display: "contents" })}>
      {#if verdict?.unknown}
        <section
          role="alert"
          aria-label="判定"
          class={cx(verdictBox, css({ borderBottom: "2px solid token(colors.ink)" }))}
        >
          <div class={heading}>
            <span class={t.oln16}>判定</span>
            <span class={cx(t.mono16, css({ color: "sub" }))}>入力 {verdict.q}</span>
          </div>
          <div class={verdictLine}>
            <span
              class={cx(
                t.dsp64,
                center,
                verdictMark,
                css({ border: "2px dashed token(colors.ink)" }),
              )}
            >
              ?
            </span>
            <h1 class={t.std28}>確認できない</h1>
          </div>
          <p class={cx(t.std17, css({ mt: "8px", color: "danger" }))}>通信に失敗しました</p>
          <button
            type="button"
            class={cx(t.oln16, pill, solid, css({ h: "56px", rounded: "28px" }))}
            onclick={() => check()}
            disabled={checking}
          >
            もう一度検索する
          </button>
          <!-- Access のログインが切れると、取り直しは何度やっても失敗する(ログイン画面への転送をブラウザが読めない)。読み込み直せばログインに進む -->
          <p class={cx(t.std16, css({ color: "sub" }))}>
            繰り返し失敗するときは、ページを読み込み直してください(ログインが切れていることがあります)
          </p>
        </section>
      {:else if verdict && verdict.hits.length > 0}
        <section aria-label="判定" class={cx(verdictBox, solid)}>
          <div class={heading}>
            <span class={t.oln16}>判定</span>
            <span class={cx(t.mono16, css({ color: "subOnInk" }))}>入力 {verdict.q}</span>
          </div>
          <div class={verdictLine}>
            <span class={css({ whiteSpace: "nowrap" })}>
              <span class={t.dsp64}>{verdict.total}</span><span class={t.std28}>本</span>
            </span>
            <h1 class={t.std28}>持っている</h1>
          </div>
          {#each verdict.hits as hit (hit.id)}
            <a
              href="/paints/{hit.id}"
              class={css({
                display: "flex",
                flexDirection: "column",
                gap: "4px",
                mt: "8px",
                borderTop: "1px solid #767676",
                pt: "16px",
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
                <span class={t.mono17}>{hit.code}</span><span class={t.dns17}>{hit.name}</span>
                <span class={t.mono16}>{hit.quantity}本</span>
              </span>
              <span class={cx(t.dns16, css({ color: "subOnInk" }))}>{sub(hit)}</span>
              {#if hit.memo}<span class={cx(t.dns16, css({ color: "subOnInk" }))}>
                  メモ:{hit.memo}
                </span>{/if}
              <Swatch color={colorOf(hit)} />
            </a>
          {/each}
        </section>
      {:else if verdict}
        <section
          aria-label="判定"
          class={cx(verdictBox, css({ borderBottom: "2px solid token(colors.ink)" }))}
        >
          <div class={heading}>
            <span class={t.oln16}>判定</span>
            <span class={cx(t.mono16, css({ color: "sub" }))}>入力 {verdict.q}</span>
          </div>
          <div class={verdictLine}>
            <span class={cx(t.dsp64, hatch, center, verdictMark)}>0</span>
            <h1 class={t.std28}>持っていない</h1>
          </div>
          <!-- 見出しだけを見て買わないよう、下の一覧に所有塗料があることを判定の中でも伝える -->
          {#if verdict.partial.length}
            <p class={cx(t.std17, css({ mt: "8px" }))}>
              入力を含む所有塗料が{verdict.partial.length}種あります
            </p>
          {/if}
          <!-- 公開データの色名は英語だけ。候補から登録した塗料は日本語の色名では見つからないので、色名での検索(数字が無い)には品番も試すよう伝える -->
          {#if !/\d/.test(normalize(verdict.q))}
            <p class={cx(t.std16, css({ color: "sub" }))}>
              色名は登録したときの表記で探します。品番でも確かめてください
            </p>
          {/if}
        </section>
      {/if}
    </div>
    {#if verdict?.unknown}
      <main class={css({ flex: "1" })}></main>
    {:else if verdict && verdict.hits.length > 0}
      <main class={css({ flex: "1", px: "16px" })}>
        {#if verdict.sameCode.length}
          <h2 class={sectionTitle}>同じ品番の別シリーズ</h2>
          {#each verdict.sameCode as row (row)}<PaintRow {row} sub={sub(row)} />{/each}
        {/if}
        {#if verdict.near.length}
          <h2 class={sectionTitle}>品番が近い塗料</h2>
          {#each verdict.near.slice(0, 10) as row (row)}<PaintRow {row} sub={sub(row)} />{/each}
        {/if}
      </main>
    {:else if verdict}
      <main class={css({ flex: "1", px: "16px" })}>
        {#if verdict.partial.length}
          <h2 class={sectionTitle}>入力を含む所有塗料</h2>
          {#each verdict.partial as row (row.id)}<PaintRow {row} sub={sub(row)} />{/each}
        {/if}
        {#if verdict.candidates.length}
          <h2 class={sectionTitle}>候補 {verdict.candidates.length}種</h2>
          {#each verdict.candidates.slice(0, 20) as row (row)}<PaintRow
              {row}
              sub={sub(row)}
            />{/each}
        {/if}
        <a href={registerHref({ name: verdict.q })} class={cx(t.oln16, pill, css({ my: "32px" }))}>
          手入力で登録する
        </a>
      </main>
    {:else}
      <main class={css({ flex: "1", px: "16px", pb: "32px" })}>
        {#each groups as g (g.name)}
          <div
            class={cx(
              heading,
              css({ pt: "32px", pb: "8px", borderBottom: "2px solid token(colors.ink)" }),
            )}
          >
            <h1 class={t.std28}>{g.name}</h1>
            <span class={t.mono16}>{tally(g.rows)}</span>
          </div>
          {#each g.series as s (s.id)}
            <!-- 目次から移動したとき、上端に固定した帯の下に見出しが来るようにする -->
            <div
              id={s.id}
              data-series
              class={cx(
                heading,
                css({
                  pt: "16px",
                  pb: "8px",
                  borderBottom: "1px solid token(colors.rule)",
                  scrollMarginTop: "56px",
                  md: { scrollMarginTop: "90px" },
                }),
              )}
            >
              <h2 class={t.std17}>{s.name}</h2>
              <span class={cx(t.mono16, css({ color: "sub" }))}>{tally(s.rows)}</span>
            </div>
            {#each s.rows as row (row.id)}<PaintRow {row} current={row.id === currentId} />{/each}
          {/each}
        {:else}
          <!-- 絞り込みで残らなかったときは、判定が出るまでの間も画面を空白にしない(「持っていない」とは書かない) -->
          <p class={cx(t.std16, css({ py: "24px" }))}>
            {#if normalize(query)}
              検索中…
            {:else}
              {maker ? `${maker}の塗料は登録されていません。` : "まだ塗料が登録されていません。"}
            {/if}
          </p>
        {/each}
      </main>
    {/if}

    <!-- モバイル: 親指の届く画面下に固定。デスクトップ: 一覧の上 -->
    <footer
      class={css({
        position: "sticky",
        bottom: "0",
        p: "16px",
        bg: "paper",
        borderTop: "2px solid token(colors.ink)",
        display: "flex",
        flexDirection: "column",
        gap: "8px",
        md: {
          order: "-1",
          top: "0",
          bottom: "auto",
          borderTopWidth: "0",
          borderBottom: "2px solid token(colors.ink)",
        },
      })}
    >
      {#if !verdict}
        <div class={css({ display: "flex", hideFrom: "md" })}>
          <label
            for="maker"
            class={cx(t.oln16, solid, center, css({ flex: "none", w: "85px", roundedLeft: "8px" }))}
          >
            メーカー
          </label>
          <select
            id="maker"
            bind:value={maker}
            class={css({
              flex: "1",
              minW: "0",
              h: "48px",
              px: "8px",
              fontSize: "16px",
              fontWeight: "700",
              bg: "paper",
              border: "2px solid token(colors.ink)",
              borderLeftWidth: "0",
              roundedRight: "8px",
            })}
          >
            {#each [null, ...makers] as name (name ?? "")}
              <option value={name}>{name ?? "すべて"} {countOf(name)}本</option>
            {/each}
          </select>
        </div>
      {/if}
      <form role="search" onsubmit={check} class={css({ display: "flex", gap: "8px" })}>
        <div class={css({ flex: "1", minW: "0", display: "flex" })}>
          <label for="q" class={css({ srOnly: true })}>品番か色名で検索</label>
          <input
            id="q"
            name="q"
            type="text"
            inputmode="search"
            enterkeyhint="search"
            placeholder="品番か色名"
            autocomplete="off"
            bind:value={query}
            oninput={edit}
            class={css({
              flex: "1",
              minW: "0",
              h: "56px",
              px: "12px",
              fontSize: "17px",
              border: "2px solid token(colors.ink)",
              roundedLeft: "8px",
              roundedRight: query ? "0" : "8px",
            })}
          />
          {#if query}
            <button
              type="button"
              aria-label="入力を消す"
              onclick={clear}
              class={cx(
                center,
                css({
                  w: "48px",
                  h: "56px",
                  border: "2px solid token(colors.ink)",
                  borderLeftWidth: "0",
                  roundedRight: "8px",
                  cursor: "pointer",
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
                aria-hidden="true"
              >
                <path d="M5 5l14 14M19 5L5 19"></path>
              </svg>
            </button>
          {/if}
        </div>
        <button
          type="submit"
          class={cx(
            t.oln16,
            solid,
            center,
            css({ gap: "8px", h: "56px", px: "12px", rounded: "8px", cursor: "pointer" }),
          )}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2.5"
            aria-hidden="true"
          >
            <circle cx="10.5" cy="10.5" r="6.5"></circle><path d="M15.5 15.5 21 21"></path>
          </svg>
          検索
        </button>
      </form>
    </footer>
  </div>

  <!-- 詳細。モバイルでは全画面、デスクトップでは右の列 -->
  <aside
    aria-label="選択中の塗料"
    class={cx(
      // 編集中は画面より背が高くなる。固定したままでは下のボタンに届かないので、列の中で送れるようにする
      css({ md: { position: "sticky", top: "0", maxH: "100dvh", overflowY: "auto" } }),
      !onDetail && css({ hideBelow: "md" }),
    )}
  >
    {@render children()}
  </aside>

  <!-- モバイル: 目次。シリーズを押すと、その見出しへ移動する -->
  <dialog
    bind:this={toc}
    aria-labelledby="toc-title"
    class={css({
      // 画面の下から出す(dialog の既定の中央寄せと幅の上限を外す)
      position: "fixed",
      inset: "auto 0 0 0",
      m: "0",
      w: "full",
      maxW: "none",
      maxH: "85dvh",
      overflowY: "auto",
      p: "0 16px 32px",
      bg: "paper",
      color: "ink",
      borderTop: "2px solid token(colors.ink)",
      _backdrop: { bg: "rgba(26, 26, 26, 0.5)" },
    })}
  >
    <div
      class={css({
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        minH: "56px",
      })}
    >
      <h2 id="toc-title" class={t.std17}>目次</h2>
      <button
        type="button"
        aria-label="目次を閉じる"
        onclick={() => toc?.close()}
        class={cx(center, css({ w: "44px", h: "44px", cursor: "pointer" }))}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          aria-hidden="true"
        >
          <path d="M5 5l14 14M19 5L5 19"></path>
        </svg>
      </button>
    </div>
    {#each groups as g (g.name)}
      <div
        class={cx(
          heading,
          css({ pt: "16px", pb: "8px", borderBottom: "2px solid token(colors.ink)" }),
        )}
      >
        <span class={t.std17}>{g.name}</span>
        <span class={t.mono16}>{tally(g.rows)}</span>
      </div>
      <div class={css({ display: "flex", flexWrap: "wrap", gap: "8px", pt: "8px" })}>
        {#each g.series as s (s.id)}
          <button
            type="button"
            aria-current={s.id === here ? "true" : undefined}
            onclick={() => jump(s.id)}
            class={cx(
              t.oln16,
              css({
                display: "flex",
                alignItems: "center",
                gap: "8px",
                minH: "44px",
                px: "12px",
                border: "2px solid token(colors.ink)",
                rounded: "8px",
                cursor: "pointer",
                "&[aria-current=true]": { bg: "ink", color: "paper" },
              }),
            )}
          >
            {s.name}<span class={t.mono16}>{s.rows.length}</span>
          </button>
        {/each}
      </div>
    {/each}
  </dialog>
</div>
