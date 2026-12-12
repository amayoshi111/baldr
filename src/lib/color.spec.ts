import { expect, test } from "vite-plus/test";
import { lookFinder, toHex } from "./color";

// 公開データと同じ形: [メーカー, シリーズ, 品番, 色名, 色]
const lookOf = lookFinder([
  ["GSIクレオス", "Mr Color", "C8", "Silver", "#DCDDDD"],
  ["GSIクレオス", "Mr Color", "C46", "Clear", "#FFFFFF"],
  ["GSIクレオス", "Mr Color", "C47", "Clear Red", "#E60012"],
  ["GSIクレオス", "Mr Color", "C61", "Burnt Iron", "#4D4F52"],
  ["GSIクレオス", "Mr Color GX", "GX100", "Super Clear III", "#FFFFFF"],
  ["タミヤ", "Acrylics Mini Flat", "XF-1", "Flat black", "#333333"],
  ["タミヤ", "Acrylics Mini Flat", "XF-85", "Rubber black", "#FFFFFF"],
  ["タミヤ", "Acrylics Mini Gloss", "X-2", "White", "#FFFFFF"],
  ["Games Workshop", "Base", "", "Leadbelcher", "#888D8F"],
  ["Games Workshop", "Air", "", "Leadbelcher", "#8A8A8A"],
  ["Games Workshop", "Base", "", "Abaddon Black", "#000000"],
  ["Games Workshop", "Air", "", "Abaddon Black", "#000000"],
  ["Games Workshop", "Contrast", "", "Blood Angels Red", "#860B0E"],
  ["Games Workshop", "Shade", "", "Nuln Oil", "#14100E"],
  ["Games Workshop", "Technical", "", "Lahmian Medium", "#F9F9F9"],
]);
const paint = (maker: string, series: string, code: string, name: string, more = {}) =>
  lookOf({ maker, series, code, name, quantity: 1, ...more });

test("色: 手入力を優先し、無ければ公開データから引く", () => {
  const manual = paint("タミヤ", "Acrylics Mini Flat", "XF-1", "Flat black", { color: "#101010" });
  expect(manual).toMatchObject({ color: "#101010", manual: true });
  expect(paint("タミヤ", "Acrylics Mini Flat", "xf1", "フラットブラック")).toMatchObject({
    color: "#333333",
    manual: false,
  });
  // 公開データに無い塗料は、色なし
  expect(paint("ガイアノーツ", "ガイアカラー", "001", "光沢ホワイト").color).toBeUndefined();
});

test("色: シリーズを日本語で登録していても、品番で引く", () => {
  expect(paint("GSIクレオス", "Mr.カラー", "C47", "クリアーレッド").color).toBe("#E60012");
  // 品番の無いメーカーは色名で引く
  expect(paint("Games Workshop", "ベース", "", "Abaddon Black").color).toBe("#000000");
});

test("色: 当てはまる色が1つに決まらなければ、出さない", () => {
  // シリーズによって色が違う色名は、シリーズまで一致したときだけ出す
  expect(paint("Games Workshop", "ベース", "", "Leadbelcher").color).toBeUndefined();
  expect(paint("Games Workshop", "Air", "", "Leadbelcher").color).toBe("#8A8A8A");
  // 公開データに無いシリーズ(タミヤのエナメル)に、同じ品番のアクリルの色を出さない
  expect(paint("タミヤ", "エナメル", "XF-1", "フラットブラック").color).toBeUndefined();
});

test("色: 公開データの白は、色名が白の塗料にだけ使う", () => {
  expect(paint("タミヤ", "Acrylics Mini Flat", "XF-85", "Rubber black").color).toBeUndefined();
  expect(paint("タミヤ", "Acrylics Mini Gloss", "X-2", "ホワイト").color).toBe("#FFFFFF");
});

test("質感: 無色は、色を出さずに無色とする", () => {
  // 公開データに無くても、色名で判定する
  expect(paint("GSIクレオス", "", "", "Mr.カラー うすめ液")).toEqual({
    color: undefined,
    finish: "none",
    manual: false,
  });
  expect(paint("ガイアノーツ", "", "Ex-03", "Ex-クリアー").finish).toBe("none");
  expect(paint("GSIクレオス", "水性ホビーカラー", "H20", "つや消しクリアー").finish).toBe("none");
  // 日本語名で登録していても、品番が一致した公開データの英語名で判定する
  expect(paint("GSIクレオス", "Mr.カラーGX", "GX100", "上塗り用").finish).toBe("none");
  // 公開データの色が白でなくても、色は出さない
  expect(paint("Games Workshop", "Technical", "", "Lahmian Medium")).toMatchObject({
    color: undefined,
    finish: "none",
  });
  // 色名の頭に付く medium は色
  expect(paint("Vallejo", "Model Color", "70.963", "Medium Blue").finish).toBe("solid");
});

test("質感: 染め・クリア・メタリックを、シリーズと色名から判定する", () => {
  expect(paint("Games Workshop", "Contrast", "", "Blood Angels Red").finish).toBe("stain");
  expect(paint("Vallejo", "Xpress Color", "72.421", "Copper Brown").finish).toBe("stain");
  expect(paint("GSIクレオス", "Mr Color", "C47", "Clear Red").finish).toBe("clear");
  expect(paint("Games Workshop", "Air", "", "Angron Red Clear").finish).toBe("clear");
  expect(paint("Games Workshop", "Shade", "", "Nuln Oil").finish).toBe("clear");
  // clear を含むだけの語(Nuclear)は、クリアにしない
  expect(paint("ほかのメーカー", "", "", "Nuclear Yellow").finish).toBe("solid");
  expect(paint("GSIクレオス", "Mr Color", "C8", "Silver").finish).toBe("metallic");
  expect(paint("GSIクレオス", "Mr.カラー", "C61", "焼鉄色").finish).toBe("metallic");
  expect(paint("ガイアノーツ", "ガイアカラー", "009", "ブライトシルバー").finish).toBe("metallic");
  // 品番の無い Games Workshop の金属色は、固有の色名で判定する
  expect(paint("Games Workshop", "ベース", "", "Leadbelcher").finish).toBe("metallic");
});

test("質感: 金属の語を含んでいても、金属色でない色名は通常とする", () => {
  for (const name of [
    "Steel Legion Drab",
    "Bronze Green",
    "Bronzed Flesh",
    "Golden Yellow",
    "Silver Grey",
    "IJA Chrome Yellow",
    "クロームイエロー",
    "金茶",
  ])
    expect(paint("ほかのメーカー", "", "", name).finish, name).toBe("solid");
});

test("質感: 手入力を優先する。知らない値は無視して判定する", () => {
  expect(paint("GSIクレオス", "Mr Color", "C8", "Silver", { finish: "solid" }).finish).toBe(
    "solid",
  );
  expect(paint("GSIクレオス", "Mr Color", "C8", "Silver", { finish: "toString" }).finish).toBe(
    "metallic",
  );
});

test("手入力の色は、# の有無と大文字小文字をそろえる", () => {
  expect(toHex(" a1b2c3 ")).toBe("#A1B2C3");
  expect(toHex("#A1B2C3")).toBe("#A1B2C3");
  expect(toHex("#12345")).toBeUndefined();
  expect(toHex("12345g")).toBeUndefined();
  expect(toHex("")).toBeUndefined();
});
