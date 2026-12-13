import { expect, test } from "vite-plus/test";
import { colorFinder, toHex } from "./color";

// 公開データと同じ形: [メーカー, シリーズ, 品番, 色名, 色]
const colorOf = colorFinder([
  ["GSIクレオス", "Mr Color", "C47", "Clear Red", "#E60012"],
  ["タミヤ", "Acrylics Mini Flat", "XF-1", "Flat black", "#333333"],
  ["タミヤ", "Acrylics Mini Flat", "XF-85", "Rubber black", "#FFFFFF"],
  ["タミヤ", "Acrylics Mini Gloss", "X-2", "White", "#FFFFFF"],
  ["Games Workshop", "Base", "", "Leadbelcher", "#888D8F"],
  ["Games Workshop", "Air", "", "Leadbelcher", "#8A8A8A"],
  ["Games Workshop", "Base", "", "Abaddon Black", "#000000"],
  ["Games Workshop", "Air", "", "Abaddon Black", "#000000"],
]);
const paint = (maker: string, series: string, code: string, name: string, color = "") =>
  colorOf({ maker, series, code, name, quantity: 1, color });

test("色: 手入力を優先し、無ければ公開データから引く", () => {
  expect(paint("タミヤ", "Acrylics Mini Flat", "XF-1", "Flat black", "#101010")).toBe("#101010");
  expect(paint("タミヤ", "Acrylics Mini Flat", "xf1", "フラットブラック")).toBe("#333333");
  // 公開データに無い塗料は、色なし
  expect(paint("ガイアノーツ", "ガイアカラー", "001", "光沢ホワイト")).toBeUndefined();
});

test("色: シリーズを日本語で登録していても、品番で引く", () => {
  expect(paint("GSIクレオス", "Mr.カラー", "C47", "クリアーレッド")).toBe("#E60012");
  // 品番の無いメーカーは色名で引く
  expect(paint("Games Workshop", "ベース", "", "Abaddon Black")).toBe("#000000");
});

test("色: 当てはまる色が1つに決まらなければ、出さない", () => {
  // シリーズによって色が違う色名は、シリーズまで一致したときだけ出す
  expect(paint("Games Workshop", "ベース", "", "Leadbelcher")).toBeUndefined();
  expect(paint("Games Workshop", "Air", "", "Leadbelcher")).toBe("#8A8A8A");
  // 公開データに無いシリーズ(タミヤのエナメル)に、同じ品番のアクリルの色を出さない
  expect(paint("タミヤ", "エナメル", "XF-1", "フラットブラック")).toBeUndefined();
});

test("色: 公開データの白は、色名が白の塗料にだけ使う", () => {
  expect(paint("タミヤ", "Acrylics Mini Flat", "XF-85", "Rubber black")).toBeUndefined();
  expect(paint("タミヤ", "Acrylics Mini Gloss", "X-2", "ホワイト")).toBe("#FFFFFF");
});

test("手入力の色は、# の有無と大文字小文字をそろえる", () => {
  expect(toHex(" a1b2c3 ")).toBe("#A1B2C3");
  expect(toHex("#A1B2C3")).toBe("#A1B2C3");
  expect(toHex("#12345")).toBeUndefined();
  expect(toHex("12345g")).toBeUndefined();
  expect(toHex("")).toBeUndefined();
});
