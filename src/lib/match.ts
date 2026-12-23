// 検索: 入力(品番か色名)を、所有塗料と公開データの一覧に突き合わせる
export type Row = {
  id?: number;
  maker: string;
  series: string;
  code: string;
  name: string;
  quantity: number;
  memo?: string;
  // 手で入力した色(#RRGGBB)。空なら公開データから引く(color.ts)
  color?: string;
};

// 表記ゆれを吸収する: 全角半角・大文字小文字・空白・ハイフン・中黒・ピリオド・ひらがなとカタカナ。
// 日本語入力の変換で入るダッシュ(U+2013, U+2014, U+2015)とマイナス記号(U+2212)も、ハイフンと同じに扱う
export const normalize = (text: string) =>
  text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\-‐–—―−ー・.]/g, "")
    // ひらがなはカタカナに寄せる(変換前の「ふらっと」を、カタカナの色名「フラット」に一致させる)
    .replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

// 表記ゆれは addPaint と同じく吸収する。色名は日本語と英語で違うことがあるので、品番があれば品番で比べる(品番の無い Games Workshop は色名)
export const key = (row: Row) =>
  [row.maker, normalize(row.series), normalize(row.code) || normalize(row.name)].join("\t");

// 公開データ(1行は [メーカー, シリーズ, 品番, 色名, 色])のうち、所有していないものを0本の行にする
export const unowned = (paints: Row[], catalog: string[][]): Row[] => {
  const owned = new Set(paints.map(key));
  return catalog
    .map(([maker, series, code, name]) => ({ maker, series, code, name, quantity: 0 }))
    .filter((row) => !owned.has(key(row)));
};

// 品番の順(XF-2 を XF-10 より前)。比較のたびに作ると遅いので、1つを使い回す
export const codeOrder = new Intl.Collator("ja", { numeric: true });

// 品番が入力と一致するものを先頭に、残りは品番の順に並べる
const byCode = (q: string) => (a: Row, b: Row) =>
  Number(normalize(b.code) === q) - Number(normalize(a.code) === q) ||
  codeOrder.compare(a.code, b.code);

// 入力補完の絞り込み: 品番+色名の部分一致。品番が入力と一致する候補、次に入力で始まる候補(品番の順)を先に出す。
// 並べ替えてから件数を切る(C1 が C110 などに押し出されて候補から消えないように)
export const suggest = <T extends { code?: string; text: string }>(
  options: T[],
  query: string,
  limit = 50,
): T[] => {
  const q = normalize(query);
  const hit = options.filter((o) => normalize(`${o.code ?? ""}${o.text}`).includes(q));
  if (!q) return hit.slice(0, limit);
  // 順位は候補ごとに1回だけ求める(比較のたびに求めると、Vallejo で「7」と打って1000件を並べるときに重い)
  return hit
    .map((option) => {
      const code = normalize(option.code ?? "");
      return { option, rank: code === q ? 0 : code.startsWith(q) ? 1 : 2 };
    })
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        (a.rank === 1 ? codeOrder.compare(a.option.code ?? "", b.option.code ?? "") : 0),
    )
    .slice(0, limit)
    .map(({ option }) => option);
};

// 日本語名で登録した塗料も英語の色名で見つけられるよう、公開データの色名から品番を引く
const codesByName = (q: string, catalog: string[][]) =>
  new Set(
    catalog
      .filter(([, , code, name]) => normalize(code) && normalize(name).includes(q))
      .map(([maker, , code]) => `${maker}\t${normalize(code)}`),
  );

// ラベルのとおりに「XF-1 フラットブラック」と品番と色名を続けた入力は、全体では品番にも色名にも一致しないので、語ごとに比べる
const words = (query: string) => query.split(/\s+/).map(normalize).filter(Boolean);

// 入力しながらの絞り込み: 品番か色名に入力を含む所有塗料。
// match の hits を必ず含む(ここで1件も残らなければ、手元の一覧では「持っていない」)
export const narrow = <T extends Row>(query: string, paints: T[], catalog: string[][]): T[] => {
  const q = normalize(query);
  if (!q) return paints;
  const nameCodes = codesByName(q, catalog);
  const ws = words(query);
  return paints.filter(
    (p) =>
      normalize(p.code).includes(q) ||
      normalize(p.name).includes(q) ||
      nameCodes.has(`${p.maker}\t${normalize(p.code)}`) ||
      ws.includes(normalize(p.code)) ||
      ws.every((w) => normalize(p.code).includes(w) || normalize(p.name).includes(w)),
  );
};

export const match = (query: string, paints: Row[], catalog: string[][]) => {
  const q = normalize(query);
  const master = unowned(paints, catalog);
  const nameCodes = codesByName(q, catalog);
  const ws = words(query);
  const hits = paints.filter(
    (p) =>
      normalize(p.code) === q ||
      normalize(p.name).includes(q) ||
      nameCodes.has(`${p.maker}\t${normalize(p.code)}`) ||
      // 色名は日本語と英語で違うことがあるので、どれかの語が品番に一致すれば、ほかの語は問わない
      ws.includes(normalize(p.code)) ||
      ws.every((w) => normalize(p.name).includes(w)),
  );
  const hitCodes = new Set(hits.map((p) => normalize(p.code)).filter(Boolean));
  const sameCode = master.filter((row) => hitCodes.has(normalize(row.code)));
  const near = [...paints, ...master].filter((row) => {
    const code = normalize(row.code);
    return code.startsWith(q) && code !== q && !hits.includes(row);
  });
  near.sort(byCode(q));
  // 持っていないときに出す登録候補
  const candidates = master
    .filter((row) => {
      const code = normalize(row.code);
      return code.startsWith(q) || normalize(row.name).includes(q) || ws.includes(code);
    })
    .sort(byCode(q));
  return {
    hits,
    total: hits.reduce((sum, p) => sum + p.quantity, 0),
    sameCode,
    near,
    candidates,
    // 入力を一部に含む所有塗料。「持っていない」のときにも見せる(品番の一部だけを打った人に、持っている塗料を隠さない)
    partial: narrow(query, paints, catalog),
  };
};

export const registerHref = (row: Partial<Row>) =>
  `/register?${new URLSearchParams({
    maker: row.maker ?? "",
    series: row.series ?? "",
    code: row.code ?? "",
    name: row.name ?? "",
  })}`;
