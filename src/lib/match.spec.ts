import { expect, test } from "vite-plus/test";
import { match, narrow, normalize, suggest } from "./match";

const paints = [
  {
    id: 1,
    maker: "タミヤ",
    series: "アクリル",
    code: "XF-1",
    name: "フラットブラック",
    quantity: 2,
  },
  {
    id: 2,
    maker: "タミヤ",
    series: "アクリル",
    code: "XF-16",
    name: "フラットアルミ",
    quantity: 1,
  },
];
const catalog = [
  ["タミヤ", "アクリル", "XF-1", "フラットブラック"],
  ["タミヤ", "エナメル", "XF-1", "フラットブラック"],
  ["タミヤ", "アクリル", "XF-10", "フラットブラウン"],
  ["タミヤ", "アクリル", "XF-7", "フラットレッド"],
];

test("表記ゆれを吸収する", () => {
  expect(normalize("ＸＦ‐１")).toBe("xf1");
  expect(normalize(" xf 1 ")).toBe(normalize("XF-1"));
  // ダッシュ(U+2013, U+2014, U+2015)とマイナス記号(U+2212)
  expect(normalize("XF–1 XF—1 XF―1 XF−1")).toBe("xf1xf1xf1xf1");
  expect(normalize("ふらっとぶらっく")).toBe(normalize("フラットブラック"));
});

test("変換前のひらがなでも、カタカナの色名の所有塗料が残る", () => {
  expect(narrow("ふらっと", paints, catalog).map((p) => p.code)).toEqual(["XF-1", "XF-16"]);
  expect(match("ふらっとぶらっく", paints, catalog).owned.map((p) => p.code)).toEqual(["XF-1"]);
});

test("補完: 品番が一致する候補は、件数の上限で切られず先頭に出る", () => {
  const options = [
    { code: "MC218", text: "Aluminium" },
    { code: "C110", text: "Character Blue" },
    { code: "C12", text: "Olive Drab" },
    { code: "C1", text: "White" },
  ];
  expect(suggest(options, "c1", 3).map((o) => o.code)).toEqual(["C1", "C12", "C110"]);
  // 入力が空のときは、渡された順(所有塗料が先)のまま
  expect(suggest(options, "", 2).map((o) => o.code)).toEqual(["MC218", "C110"]);
});

test("品番で検索: 一致する品番を先頭に、持っている塗料と持っていない塗料を分けて返す", () => {
  const result = match("xf1", paints, catalog);
  expect(result.owned.map((p) => p.code)).toEqual(["XF-1", "XF-16"]);
  expect(result.notOwned.map((r) => [r.series, r.code])).toEqual([
    ["エナメル", "XF-1"],
    ["アクリル", "XF-10"],
  ]);
});

test("日本語名で登録した XF-1 を flat black で検索すると持っている", () => {
  const result = match("flat black", paints, [
    ["タミヤ", "Acrylics Mini Flat", "XF-1", "Flat Black"],
  ]);
  expect(result.owned.map((p) => p.id)).toEqual([1]);
});

test("日本語名で持っている XF-1 は、同じシリーズの英語名の行を別シリーズに出さない", () => {
  const owned = [
    {
      id: 1,
      maker: "タミヤ",
      series: "Acrylics Mini Flat",
      code: "XF-1",
      name: "フラットブラック",
      quantity: 2,
    },
  ];
  const result = match("XF-1", owned, [["タミヤ", "Acrylics Mini Flat", "XF-1", "Flat black"]]);
  expect(result.owned.map((p) => p.id)).toEqual([1]);
  expect(result.notOwned).toEqual([]);
});

test("シリーズの表記ゆれがあっても、持っている XF-1 を別シリーズに出さない", () => {
  const owned = [
    {
      id: 1,
      maker: "タミヤ",
      series: "acrylics mini flat",
      code: "XF-1",
      name: "Flat black",
      quantity: 1,
    },
  ];
  const result = match("XF-1", owned, [["タミヤ", "Acrylics Mini Flat", "XF-1", "Flat black"]]);
  expect(result.notOwned).toEqual([]);
});

test("色名で検索: 持っていない", () => {
  const result = match("フラットレッド", paints, catalog);
  expect(result.owned).toEqual([]);
  expect(result.notOwned.map((r) => r.code)).toEqual(["XF-7"]);
});

test("品番の一部で検索: 入力を含む所有塗料を返す", () => {
  const result = match("16", paints, catalog);
  expect(result.owned.map((p) => p.code)).toEqual(["XF-16"]);
  expect(result.notOwned).toEqual([]);
});

test("色名で検索: 持っている塗料と同じ品番の、別シリーズの塗料を持っていない側に返す", () => {
  const result = match("ブラック", paints, catalog);
  expect(result.owned.map((p) => p.code)).toEqual(["XF-1"]);
  expect(result.notOwned.map((r) => [r.series, r.code])).toEqual([["エナメル", "XF-1"]]);
});

test("品番と色名を続けて入力しても、持っている", () => {
  expect(match("XF-1 フラットブラック", paints, catalog).owned.map((p) => p.id)).toEqual([1]);
  // 全角の空白で区切っても、順が逆でも同じ
  expect(match("フラットブラック　ＸＦ－１", paints, catalog).owned.map((p) => p.id)).toEqual([1]);
  // 品番が一致すれば、ほかの語が色名に無くても当たる(色名を英語で打った、メーカー名を付けた)
  expect(match("XF-1 flat black", paints, catalog).owned.map((p) => p.id)).toEqual([1]);
  expect(match("タミヤ XF-1", paints, catalog).owned.map((p) => p.id)).toEqual([1]);
  expect(narrow("タミヤ XF-1", paints, catalog).map((p) => p.id)).toEqual([1]);
  // 色名だけが合う XF-1 には当たらず、品番が一致する XF-16 に当たる
  expect(match("XF-16 フラットブラック", paints, catalog).owned.map((p) => p.id)).toEqual([2]);
  expect(narrow("XF フラット", paints, catalog).map((p) => p.code)).toEqual(["XF-1", "XF-16"]);
});

test("品番と色名を続けて入力: 持っていなければ、品番が一致する塗料を持っていない側に返す", () => {
  const result = match("XF-7 フラットレッド", paints, catalog);
  expect(result.owned).toEqual([]);
  expect(result.notOwned.map((r) => r.code)).toEqual(["XF-7"]);
});

test("入力しながらの絞り込みは、品番と色名の部分一致で所有塗料を残す", () => {
  expect(narrow("", paints, catalog)).toEqual(paints);
  expect(narrow("xf1", paints, catalog).map((p) => p.code)).toEqual(["XF-1", "XF-16"]);
  expect(narrow("アルミ", paints, catalog).map((p) => p.code)).toEqual(["XF-16"]);
  expect(narrow("x-9", paints, catalog)).toEqual([]);
});

test("絞り込みは、公開データの英語の色名からも日本語名の所有塗料を見つける", () => {
  const english = [["タミヤ", "Acrylics Mini Flat", "XF-1", "Flat Black"]];
  expect(narrow("flat black", paints, english).map((p) => p.code)).toEqual(["XF-1"]);
});

test("絞り込みは、品番が入力と一致する塗料を先頭に、残りを品番の数字の順に並べる", () => {
  const rows = ["XF-10", "XF-2", "XF-20", "X-2"].map((code, id) => ({
    id,
    maker: "タミヤ",
    series: "アクリル",
    code,
    name: "",
    quantity: 1,
  }));
  expect(narrow("2", rows, []).map((p) => p.code)).toEqual(["X-2", "XF-2", "XF-20"]);
  expect(narrow("xf2", rows, []).map((p) => p.code)).toEqual(["XF-2", "XF-20"]);
});
