<script lang="ts">
  import { onMount, setContext, untrack } from "svelte";
  import { MediaQuery } from "svelte/reactivity";
  import { afterNavigate, beforeNavigate, goto } from "$app/navigation";
  import { page } from "$app/state";
  import { colorFinder } from "#lib/color.ts";
  import PaintRow from "#lib/components/PaintRow.svelte";
  import { codeOrder, match, narrow, normalize, registerHref, type Row } from "#lib/match.ts";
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
        rows.sort((a, b) => codeOrder.compare(a.code, b.code));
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
  const sections = $derived(groups.flatMap((g) => g.series));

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

  // Panda CSS の md と同じ境(768px)。これ以上の幅では、一覧を複数列に並べ、詳細を一覧に重ねて出す
  const wide = new MediaQuery("(min-width: 48rem)");
  // 詳細の入れ物。768px 以上はモーダルで開き、それより狭い画面ではページの一部として出す
  let sheet = $state<HTMLDialogElement>();
  $effect(() => {
    const modal = wide.current;
    // 画面の幅が境をまたいだときも、いったん閉じて出し方を切り替える
    sheet?.close();
    if (!onDetail) return;
    if (modal) sheet?.showModal();
    // show() は中の先頭のリンクへフォーカスを移すので、属性で開く
    else sheet?.setAttribute("open", "");
  });
  // Esc や枠の外で閉じるときは、一覧へ移動する(ダイアログは、移動の後に上の $effect が閉じる)
  const leave = (event?: Event) => {
    event?.preventDefault();
    goto("/");
  };

  // 塗料を開いたり閉じたりするたびに一覧が先頭へ戻らないよう、移動の前の位置を控えて戻す。
  // モバイルで詳細を開いている間は一覧が隠れているので、詳細は先頭から見せる
  let listY = 0;
  const listShown = () => !onDetail || wide.current;
  beforeNavigate(() => {
    if (listShown()) listY = scrollY;
  });
  afterNavigate(({ type, from }) => {
    // 戻る・進むは SvelteKit が位置を戻す。ここで上書きすると、登録画面から戻ったときに先頭へ飛ぶ
    if (type !== "enter" && type !== "popstate" && listShown()) scrollTo(0, listY);
    // ダイアログを閉じたら、開いた行へフォーカスを戻す(SvelteKit は移動のたびにフォーカスを外す)
    if (wide.current && !onDetail && from?.params?.id) {
      document
        .querySelector<HTMLElement>(`a[href="/paints/${from.params.id}"]`)
        ?.focus({ preventScroll: true });
    }
  });

  const wordmark = css({ fontSize: "20px", lineHeight: "1.3", fontWeight: "800" });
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
  // 検索結果の上に出す、次に試すことの案内
  const hint = css({ px: "16px", pb: "12px", md: { px: "8px" } });
  // 768px 以上のメーカーの見出し。行の高さを整数にして、見出しの線を画素の境に合わせる(17px の 1.5 倍は 25.5px)
  const makerHead = css({ fontSize: "17px", lineHeight: "26px", fontWeight: "700", color: "ink" });
  // 768px 以上: 検索欄と検索結果を、中央の同じ列に置く
  const frame = css({
    md: {
      display: "grid",
      gridTemplateColumns: "minmax(160px, 1fr) minmax(320px, 560px) minmax(160px, 1fr)",
      columnGap: "16px",
      px: "32px",
    },
  });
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
    aria-hidden="true"
  >
    <path d="M12 5v14M5 12h14"></path>
  </svg>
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
    aria-hidden="true"
  >
    <path d="M6 6l12 12M18 6L6 18"></path>
  </svg>
{/snippet}

<svelte:head><title>baldr</title></svelte:head>
<svelte:window onscroll={locate} />

<!-- 幅は 1440px まで。340px 以上の列が3つ入る幅で、それより広い画面では中央に置く -->
<div class={css({ maxW: "1440px", mx: "auto" })}>
  <!-- 一覧と検索。モバイルで詳細を開いている間は隠す -->
  <div class={cx(onDetail && css({ hideBelow: "md" }))}>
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

    <!-- 検索欄は上端に固定する。キーボードが出ても、結果は欄のすぐ下に並ぶ。768px 以上は、左に名前と件数、右に登録のボタンを並べる -->
    <div
      class={cx(
        css({
          position: "sticky",
          top: "0",
          zIndex: "2",
          display: "flex",
          gap: "8px",
          h: "64px",
          px: "16px",
          py: "8px",
          bg: "paper",
          md: { alignItems: "center" },
        }),
        frame,
      )}
    >
      <div class={css({ hideBelow: "md", display: "flex", alignItems: "baseline", gap: "8px" })}>
        <span class={wordmark}>baldr</span>
        <span class={cx(font.sub, font.num)}>{tally(data.paints)}</span>
      </div>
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
      <a href="/register" class={cx(button, primary, css({ hideBelow: "md", justifySelf: "end" }))}>
        {@render plus()}塗料を登録
      </a>
    </div>

    {#if !searching}
      {#if makers.length > 1}
        <div
          role="group"
          aria-label="メーカーで絞り込む"
          class={css({
            display: "flex",
            flexWrap: "wrap",
            gap: "8px",
            px: "16px",
            pt: "4px",
            pb: "8px",
            md: { px: "32px" },
          })}
        >
          {#each [null, ...makers] as name (name ?? "")}
            <button
              type="button"
              aria-pressed={maker === name}
              onclick={() => (maker = name)}
              class={chip}
            >
              {name ?? "すべて"}<span class={cx(font.num, css({ fontWeight: "400" }))}>
                {kinds(name)}
              </span>
            </button>
          {/each}
        </div>
      {/if}
      <!-- 高さの下限は、モバイルでヘッダーを画面外へ送るためのもの。768px 以上では、塗料が少ないときに余分に送れてしまうので外す -->
      <main
        class={css({
          minH: "calc(100dvh - 64px)",
          pb: "32px",
          md: { minH: "0", px: "24px" },
        })}
      >
        {#each groups as g (g.name)}
          <!-- 768px 以上は、メーカーごとに見出しを1つ出し、シリーズをまたいで行を複数列に並べる。
               シリーズで区切ると、列が埋まらない段がシリーズごとにできる。シリーズ名は各行に出す -->
          <div class={css({ md: { pb: "24px" } })}>
            <h2 class={cx(sectionHead, css({ hideBelow: "md" }))}>
              <span class={makerHead}>{g.name}</span>
              <span class={font.num}>{tally(g.series.flatMap((s) => s.rows))}</span>
            </h2>
            <div
              class={css({
                md: {
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
                  columnGap: "32px",
                },
              })}
            >
              {#each g.series as s (s.id)}
                <!-- 目次から移動したとき、上端に固定した検索欄の下に見出しが来るようにする -->
                <section
                  id={s.id}
                  data-series
                  class={css({ scrollMarginTop: "64px", md: { display: "contents" } })}
                >
                  <h2 class={cx(sectionHead, css({ hideFrom: "md" }))}>
                    <span>
                      {g.name}{#if s.name}・<span class={strongHead}>{s.name}</span>{/if}
                    </span>
                  </h2>
                  {#each s.rows as row (row.id)}<PaintRow
                      {row}
                      sub={s.name}
                      wideOnly
                      current={row.id === currentId}
                    />{/each}
                </section>
              {/each}
            </div>
          </div>
        {:else}
          <p class={cx(font.body, css({ p: "24px 16px", color: "sub", md: { px: "8px" } }))}>
            {maker ? `${maker}の塗料は登録されていません。` : "まだ塗料が登録されていません。"}
          </p>
        {/each}
      </main>
    {:else}
      <main class={cx(css({ minH: "calc(100dvh - 64px)", pb: "32px" }), frame)}>
        <!-- 768px 以上は、検索欄と同じ列に結果を並べる -->
        <div class={css({ minW: "0", md: { gridColumn: "2" } })}>
          <!-- 差し込まれた要素は読み上げられないことがあるため、常にある要素を読み上げ対象にする -->
          <div aria-live="polite">
            {#if verdict?.unknown}
              <div
                role="alert"
                class={css({
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  p: "12px 16px",
                  md: { px: "8px" },
                })}
              >
                <p class={cx(font.body, css({ flex: "1", color: "danger" }))}>
                  通信できず、持っていない塗料を確かめられません
                </p>
                <button
                  type="button"
                  class={cx(compactButton, secondary)}
                  onclick={() => check()}
                  disabled={checking}
                >
                  もう一度
                </button>
              </div>
              <!-- Access のログインが切れると、取り直しは何度やっても失敗する(ログイン画面への転送をブラウザが読めない)。読み込み直せばログインに進む -->
              <p class={cx(font.sub, hint)}>
                繰り返し失敗するときは、ページを読み込み直してください(ログインが切れていることがあります)
              </p>
            {:else if !owned.length}
              <p class={cx(font.body, css({ p: "16px", md: { px: "8px" } }))}>
                {fresh ? `「${fresh.q}」に一致する塗料は持っていません` : "確認中…"}
              </p>
              <!-- 公開データの色名は英語だけ。候補から登録した塗料は日本語の色名では見つからないので、色名での検索(数字が無い)には品番も試すよう伝える -->
              {#if fresh && !/\d/.test(normalize(fresh.q))}
                <p class={cx(font.sub, hint)}>
                  色名は登録したときの表記で探します。品番でも確かめてください
                </p>
              {/if}
            {/if}
          </div>
          {#if owned.length}
            <section>
              <h2 class={sectionHead}>
                <span class={strongHead}>持っている</span><span class={font.num}>
                  {tally(owned)}
                </span>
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
                <span class={strongHead}>持っていない</span><span class={font.num}>
                  {notOwned.length}種
                </span>
              </h2>
              {#each notOwned.slice(0, 20) as row (row)}<PaintRow {row} sub={sub(row)} />{/each}
              {#if notOwned.length > 20}
                <p class={cx(font.sub, css({ p: "12px 16px", md: { px: "8px" } }))}>
                  ほか{notOwned.length - 20}種
                </p>
              {/if}
            </section>
          {/if}
          {#if fresh}
            <div class={css({ p: "24px 16px", md: { px: "0" } })}>
              <a
                href={registerHref({ name: fresh.q })}
                class={cx(button, secondary, css({ w: "full" }))}
              >
                {@render plus()}「{fresh.q}」を手入力で登録
              </a>
            </div>
          {/if}
        </div>
      </main>
    {/if}
  </div>

  <!-- 詳細。モバイルでは全画面のページ、768px 以上では一覧に重ねるダイアログ(開き方は上の $effect) -->
  <dialog
    bind:this={sheet}
    aria-label="選択中の塗料"
    oncancel={leave}
    onpointerdown={(event) =>
      // 枠の外を押したら閉じる。右端の 16px はスクロールバーの場所なので、押しても閉じない(編集中の入力が消える)
      wide.current && event.target === sheet && event.clientX < sheet.clientWidth - 16 && leave()}
    class={css({
      // モバイル: ページの一部として流し込む(dialog の既定の位置と幅、余白を外す)
      position: "static",
      w: "full",
      maxW: "none",
      m: "0",
      p: "0",
      bg: "paper",
      color: "ink",
      // 768px 以上: 画面全体を覆い、中の枠を上から 96px に置く
      "&:modal": {
        position: "fixed",
        inset: "0",
        h: "full",
        maxH: "none",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        p: "32px 16px",
        bg: "transparent",
        // 編集中は画面より背が高くなるので、ダイアログの中で送れるようにする
        overflowY: "auto",
        overscrollBehavior: "contain",
        // 画面が低いときは、下のボタンまで収まるよう、枠の上の空きを 32px まで詰める
        _before: { content: '""', flex: "0 1 64px" },
        _backdrop: { bg: "rgba(0, 0, 0, 0.4)" },
      },
    })}
  >
    <div
      class={css({
        "dialog:modal > &": {
          position: "relative",
          flex: "none",
          w: "full",
          maxW: "440px",
          bg: "paper",
          rounded: "20px",
        },
      })}
    >
      {#if wide.current}
        <a
          href="/"
          aria-label="閉じる"
          class={cx(iconButton, css({ position: "absolute", top: "12px", right: "16px" }))}
        >
          {@render cross()}
        </a>
      {/if}
      {@render children()}
    </div>
  </dialog>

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
