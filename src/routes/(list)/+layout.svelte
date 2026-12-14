<script lang="ts">
  import { onMount, setContext, untrack } from "svelte";
  import { afterNavigate, beforeNavigate } from "$app/navigation";
  import { page } from "$app/state";
  import { colorFinder } from "#lib/color.ts";
  import PaintRow from "#lib/components/PaintRow.svelte";
  import { match, narrow, normalize, registerHref, type Row } from "#lib/match.ts";
  import {
    button,
    chip,
    compactButton,
    font,
    MAKERS,
    primary,
    secondary,
    sectionHead,
  } from "#lib/ui.ts";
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
  // 後から始めた検索や clear() の後に、遅れて届いた古い応答で結果を上書きしないための番号
  let last = 0;

  // 検索欄を上端に置いたまま、結果を先頭から見せる。
  // モバイルはヘッダーを画面外へ送り、キーボードで狭くなった画面に行を出す(768px 以上はヘッダーが無く高さ 0)
  let head = $state<HTMLElement>();
  const toTop = () => scrollTo(0, head?.offsetHeight ?? 0);

  // 最新の所有塗料を取り直して検索する。取れなければ「確かめられない」とし、古い一覧で「持っていない」と出さない
  const check = async (event?: Event, q = query.trim()) => {
    if (event) {
      event.preventDefault();
      toTop();
      // タッチ端末では送信でキーボードを閉じる(PC は続けて打てるようフォーカスを残す)
      if (matchMedia("(pointer: coarse)").matches) document.getElementById("q")?.blur();
    }
    const seq = ++last;
    // 記号だけの入力は空文字になり、全件に一致してしまう
    if (!normalize(q)) return void ((verdict = null), (checking = false));
    checking = true;
    let next: Verdict;
    try {
      // 公開データが無いと、日本語名で登録した塗料を英語の色名で検索したときに見落とす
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
  // 詳細で本数の変更や削除をして一覧が読み直されたら、表示中の結果も取り直す
  $effect(() => {
    void data.paints;
    untrack(() => {
      // 検索中は割り込まない(利用者が始めた検索の応答を捨てないため)
      if (verdict && !checking) check(undefined, verdict.q);
    });
  });
  // 入力を変えたら結果を消し、手元の一覧での絞り込みに戻す(進行中の検索の応答も捨てる)
  const edit = () => {
    toTop();
    last++;
    verdict = null;
    checking = false;
  };
  const clear = () => {
    query = "";
    edit();
    document.getElementById("q")?.focus();
  };
  // 入力が止まったら、最新の一覧で検索する。
  // 日本語入力の変換中も待たない。変換前のひらがなは normalize() がカタカナに寄せるので、カタカナの色名には一致する
  $effect(() => {
    if (verdict || checking || !normalize(query)) return;
    const timer = setTimeout(() => check(), 400);
    return () => clearTimeout(timer);
  });

  const searching = $derived(normalize(query) !== "");
  // 最新の一覧で確かめるまでは、手元の一覧で絞り込んだ所有塗料だけを出す
  const fresh = $derived(verdict && !verdict.unknown ? verdict : null);
  const owned = $derived(fresh ? fresh.owned : narrow(query, data.paints, catalog));
  const notOwned = $derived(fresh?.notOwned ?? []);

  const sum = (rows: Row[]) => rows.reduce((total, row) => total + row.quantity, 0);
  const tally = (rows: Row[]) => `${rows.length}種 ${sum(rows)}本`;
  // null は「すべて」
  const kinds = (name: string | null) =>
    data.paints.filter((p) => !name || p.maker === name).length;
  // 絞り込みの選択肢: 塗料のあるメーカー。決まったメーカーの後に、ほかのメーカーとして登録した名前を並べる。
  // 絞り込み中のメーカーは、削除で0件になっても残す(消えると、何で絞り込んでいるか分からなくなる)
  const makers = $derived(
    [...new Set([...MAKERS, ...data.paints.map((p) => p.maker)])].filter(
      (name) => name === maker || data.paints.some((p) => p.maker === name),
    ),
  );
  const sub = (row: Row) => [row.maker, row.series].filter(Boolean).join("・");

  // メーカー → シリーズの順にまとめる(サーバーが同じ順に並べて返す)
  const groups = $derived.by(() => {
    const makers = new Map<string, Map<string, Row[]>>();
    for (const paint of data.paints) {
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
        rows.sort((a, b) => a.code.localeCompare(b.code, "ja", { numeric: true }));
      }
    }
    // シリーズの id は、目次から移動する先
    return [...makers].map(([name, series], m) => ({
      name,
      series: [...series].map(([seriesName, rows], s) => ({
        id: `s${m}-${s}`,
        name: seriesName,
        rows,
      })),
    }));
  });
  const sections = $derived(groups.flatMap((g) => g.series.map((s) => ({ ...s, maker: g.name }))));

  // 目次の現在地: 検索欄のすぐ下にあるシリーズ
  let here = $state("");
  // 目次で選んだ直後は、位置から決め直さない(末尾のシリーズは上端まで届かず、手前のシリーズに戻ってしまう)
  let jumped = false;
  const locate = () => {
    if (jumped) return void (jumped = false);
    const heads = [...document.querySelectorAll("[data-series]")];
    // 72px は、上端に固定した検索欄(64px)のすぐ下
    here = (heads.findLast((el) => el.getBoundingClientRect().top <= 72) ?? heads[0])?.id ?? "";
  };
  $effect(() => {
    void sections;
    void searching;
    locate();
  });
  let toc = $state<HTMLDialogElement>();
  const jump = (id: string) => {
    toc?.close();
    here = id;
    jumped = true;
    document.getElementById(id)?.scrollIntoView();
  };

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

  const wordmark = css({ fontSize: "20px", lineHeight: "1.3", fontWeight: "800" });
  const navItem = css({
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "8px",
    minH: "40px",
    px: "12px",
    rounded: "10px",
    fontSize: "15px",
    textAlign: "left",
    cursor: "pointer",
    _hover: { bg: "fill" },
    _pressed: { bg: "fill", fontWeight: "700" },
  });
  const navSeries = css({
    minH: "36px",
    py: "8px",
    pl: "24px",
    pr: "12px",
    rounded: "10px",
    fontSize: "14px",
    lineHeight: "1.4",
    color: "sub",
    textAlign: "left",
    cursor: "pointer",
    _hover: { bg: "fill" },
    "&[aria-current=true]": { color: "ink", fontWeight: "700" },
  });
  const searchInput = css({
    w: "full",
    h: "48px",
    pl: "42px",
    pr: "44px",
    rounded: "12px",
    bg: "fill",
    fontSize: "17px",
  });
  const iconButton = css({
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    w: "40px",
    h: "40px",
    rounded: "10px",
    color: "sub",
    cursor: "pointer",
  });
  const strongHead = css({ color: "ink", fontWeight: "700" });
</script>

{#snippet plus()}
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.5"
    stroke-linecap="round"
    aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg
  >
{/snippet}

{#snippet cross()}
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.5"
    stroke-linecap="round"
    aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg
  >
{/snippet}

<svelte:head><title>baldr</title></svelte:head>
<svelte:window onscroll={locate} />

<div
  class={css({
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
      p: "20px 12px 32px",
      display: "flex",
      flexDirection: "column",
      gap: "20px",
    })}
  >
    <div class={css({ px: "12px" })}>
      <div class={wordmark}>baldr</div>
      <div class={cx(font.sub, font.num)}>{tally(data.paints)}</div>
    </div>
    <a href="/register" class={cx(button, primary)}>{@render plus()}塗料を登録</a>
    <div
      role="group"
      aria-labelledby="nav-maker"
      class={css({ display: "flex", flexDirection: "column", gap: "2px" })}
    >
      <h2 id="nav-maker" class={cx(font.sub, css({ px: "12px", pb: "4px" }))}>メーカー</h2>
      {#each [null, ...makers] as name (name ?? "")}
        <button
          type="button"
          aria-pressed={maker === name}
          onclick={() => (maker = name)}
          class={navItem}
        >
          <span>{name ?? "すべて"}</span>
          <span class={cx(font.num, css({ color: "sub", fontWeight: "400" }))}>{kinds(name)}</span>
        </button>
        <!-- 選んだメーカーの下にシリーズを並べ、押すとその見出しへ移動する(検索中は見出しが無いので出さない) -->
        {#if name && maker === name && !searching}
          {#each groups[0]?.series ?? [] as s (s.id)}
            <button
              type="button"
              aria-current={s.id === here ? "true" : undefined}
              onclick={() => jump(s.id)}
              class={navSeries}
            >
              {s.name || "シリーズなし"}
            </button>
          {/each}
        {/if}
      {/each}
    </div>
  </nav>

  <!-- 一覧と検索。モバイルで詳細を開いている間は隠す -->
  <div
    class={cx(
      css({ md: { minH: "100dvh", borderInline: "1px solid token(colors.line)" } }),
      onDetail && css({ hideBelow: "md" }),
    )}
  >
    <header
      bind:this={head}
      class={css({
        hideFrom: "md",
        display: "flex",
        alignItems: "center",
        gap: "12px",
        p: "12px 16px 4px",
      })}
    >
      <div
        class={css({ flex: "1", minW: "0", display: "flex", alignItems: "baseline", gap: "8px" })}
      >
        <span class={wordmark}>baldr</span>
        <span class={cx(font.sub, font.num)}>{tally(data.paints)}</span>
      </div>
      <a href="/register" class={cx(compactButton, primary)}>{@render plus()}塗料を登録</a>
    </header>

    <!-- 検索欄は上端に固定する。キーボードが出ても、結果は欄のすぐ下に並ぶ -->
    <div
      class={css({
        position: "sticky",
        top: "0",
        zIndex: "2",
        display: "flex",
        gap: "8px",
        h: "64px",
        px: "16px",
        py: "8px",
        bg: "paper",
      })}
    >
      <form
        role="search"
        onsubmit={check}
        class={css({ position: "relative", flex: "1", minW: "0" })}
      >
        <label for="q" class={css({ srOnly: true })}>品番か色名で検索</label>
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2.5"
          stroke-linecap="round"
          aria-hidden="true"
          class={css({
            position: "absolute",
            left: "14px",
            top: "14px",
            color: "sub",
            pointerEvents: "none",
          })}
        >
          <circle cx="10.5" cy="10.5" r="6.5"></circle><path d="M15.5 15.5 20 20"></path>
        </svg>
        <input
          id="q"
          name="q"
          type="text"
          inputmode="search"
          enterkeyhint="search"
          placeholder="品番・色名で検索"
          autocomplete="off"
          autocorrect="off"
          spellcheck="false"
          bind:value={query}
          oninput={edit}
          class={searchInput}
        />
        {#if query}
          <button
            type="button"
            aria-label="入力を消す"
            onclick={clear}
            class={cx(iconButton, css({ position: "absolute", right: "4px", top: "4px" }))}
          >
            {@render cross()}
          </button>
        {/if}
      </form>
      {#if !searching && sections.length > 1}
        <button
          type="button"
          aria-haspopup="dialog"
          onclick={() => toc?.showModal()}
          class={cx(button, secondary, css({ hideFrom: "md" }))}
        >
          目次
        </button>
      {/if}
    </div>

    {#if !searching}
      {#if makers.length > 1}
        <div
          role="group"
          aria-label="メーカーで絞り込む"
          class={css({
            hideFrom: "md",
            display: "flex",
            flexWrap: "wrap",
            gap: "8px",
            px: "16px",
            pt: "4px",
            pb: "8px",
          })}
        >
          {#each [null, ...makers] as name (name ?? "")}
            <button
              type="button"
              aria-pressed={maker === name}
              onclick={() => (maker = name)}
              class={chip}
            >
              {name ?? "すべて"}<span class={cx(font.num, css({ fontWeight: "400" }))}
                >{kinds(name)}</span
              >
            </button>
          {/each}
        </div>
      {/if}
      <main class={css({ minH: "calc(100dvh - 64px)", pb: "32px" })}>
        {#each sections as s (s.id)}
          <!-- 目次から移動したとき、上端に固定した検索欄の下に見出しが来るようにする -->
          <section id={s.id} data-series class={css({ scrollMarginTop: "64px" })}>
            <h2 class={sectionHead}>
              <span
                >{s.maker}{#if s.name}・<span class={strongHead}>{s.name}</span>{/if}</span
              >
            </h2>
            {#each s.rows as row (row.id)}<PaintRow {row} current={row.id === currentId} />{/each}
          </section>
        {:else}
          <p class={cx(font.body, css({ p: "24px 16px", color: "sub" }))}>
            {maker ? `${maker}の塗料は登録されていません。` : "まだ塗料が登録されていません。"}
          </p>
        {/each}
      </main>
    {:else}
      <main class={css({ minH: "calc(100dvh - 64px)", pb: "32px" })}>
        <!-- 差し込まれた要素は読み上げられないことがあるため、常にある要素を読み上げ対象にする -->
        <div aria-live="polite">
          {#if verdict?.unknown}
            <div
              role="alert"
              class={css({ display: "flex", alignItems: "center", gap: "12px", p: "12px 16px" })}
            >
              <p class={cx(font.body, css({ flex: "1", color: "danger" }))}>
                通信できず、持っていない塗料を確かめられません
              </p>
              <button
                type="button"
                class={cx(compactButton, secondary)}
                onclick={() => check()}
                disabled={checking}>もう一度</button
              >
            </div>
          {:else if !owned.length}
            <p class={cx(font.body, css({ p: "16px" }))}>
              {fresh ? `「${fresh.q}」に一致する塗料は持っていません` : "確認中…"}
            </p>
          {/if}
        </div>
        {#if owned.length}
          <section>
            <h2 class={sectionHead}>
              <span class={strongHead}>持っている</span><span class={font.num}>{tally(owned)}</span>
            </h2>
            {#each owned as row (row.id)}<PaintRow
                {row}
                sub={sub(row)}
                current={row.id === currentId}
              />{/each}
          </section>
        {/if}
        {#if notOwned.length}
          <section>
            <h2 class={sectionHead}>
              <span class={strongHead}>持っていない</span><span class={font.num}
                >{notOwned.length}種</span
              >
            </h2>
            {#each notOwned.slice(0, 20) as row (row)}<PaintRow {row} sub={sub(row)} />{/each}
            {#if notOwned.length > 20}
              <p class={cx(font.sub, css({ p: "12px 16px" }))}>ほか{notOwned.length - 20}種</p>
            {/if}
          </section>
        {/if}
        {#if fresh}
          <div class={css({ p: "24px 16px" })}>
            <a
              href={registerHref({ name: fresh.q })}
              class={cx(button, secondary, css({ w: "full" }))}
              >{@render plus()}「{fresh.q}」を手入力で登録</a
            >
          </div>
        {/if}
      </main>
    {/if}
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
      roundedTop: "20px",
      _backdrop: { bg: "rgba(0, 0, 0, 0.4)" },
    })}
  >
    <div
      class={css({
        position: "sticky",
        top: "0",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        minH: "56px",
        bg: "paper",
      })}
    >
      <h2 id="toc-title" class={font.heading}>目次</h2>
      <button
        type="button"
        aria-label="目次を閉じる"
        onclick={() => toc?.close()}
        class={cx(iconButton, css({ mr: "-8px" }))}
      >
        {@render cross()}
      </button>
    </div>
    {#each groups as g (g.name)}
      <h3 class={cx(font.sub, css({ pt: "12px", pb: "8px" }))}>{g.name}</h3>
      <div class={css({ display: "flex", flexWrap: "wrap", gap: "8px" })}>
        {#each g.series as s (s.id)}
          <button
            type="button"
            aria-current={s.id === here ? "true" : undefined}
            onclick={() => jump(s.id)}
            class={chip}
          >
            {s.name || "シリーズなし"}
          </button>
        {/each}
      </div>
    {/each}
  </dialog>
</div>
