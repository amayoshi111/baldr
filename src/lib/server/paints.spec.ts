import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { getPlatformProxy } from "wrangler";
import {
  addPaint,
  changeQuantity,
  deletePaint,
  getPaint,
  listPaints,
  updatePaint,
  InputError,
} from "./paints";

let proxy: Awaited<ReturnType<typeof getPlatformProxy<Env>>>;

beforeAll(async () => {
  // getPlatformProxy は Wrangler の設定ファイルしか読まないので、D1 だけを書いた設定を渡す
  const configPath = join(mkdtempSync(join(tmpdir(), "baldr-")), "wrangler.json");
  writeFileSync(
    configPath,
    JSON.stringify({
      d1_databases: [{ binding: "DB", database_name: "baldr", database_id: "test" }],
    }),
  );
  proxy = await getPlatformProxy<Env>({ persist: false, configPath });
  // shortcut: exec は1行1文なので改行を潰している。SQL に -- コメントや改行入りの文字列を書くと壊れる
  for (const file of readdirSync("migrations").sort())
    await proxy.env.DB.exec(readFileSync(`migrations/${file}`, "utf8").replaceAll("\n", " "));
});
afterAll(() => proxy.dispose());

test("登録・再登録・更新・削除", async () => {
  const db = proxy.env.DB;
  await addPaint(db, { maker: "タミヤ", code: " XF-1 ", name: "Flat black" });
  await addPaint(db, { maker: "タミヤ", code: "XF-1", name: "Flat black", quantity: 2 });
  await addPaint(db, { maker: "Games Workshop", name: "Abaddon Black" });

  let paints = await listPaints(db);
  expect(paints.map((p) => [p.maker, p.code, p.quantity])).toEqual([
    ["Games Workshop", "", 1],
    ["タミヤ", "XF-1", 3],
  ]);
  expect(paints[0].purchased_at).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);

  const tamiya = paints[1];
  await changeQuantity(db, tamiya.id, -1);
  await changeQuantity(db, tamiya.id, -1);
  await updatePaint(db, tamiya.id, { ...tamiya, memo: "残り少ない" });
  // 同じメーカーの別の塗料を、既にある塗料と同じ内容には変えられない
  await addPaint(db, { maker: "タミヤ", code: "XF-2", name: "Flat white" });
  const white = (await listPaints(db)).find((p) => p.code === "XF-2")!;
  await expect(updatePaint(db, white.id, { ...tamiya })).rejects.toThrow("既に登録");
  await deletePaint(db, white.id);
  await deletePaint(db, paints[0].id);
  paints = await listPaints(db);
  expect(paints).toHaveLength(1);

  // 再登録ではメモを捨てずに足す
  await addPaint(db, { maker: "タミヤ", code: "XF-1", name: "Flat black", memo: "2本目" });
  expect(await getPaint(db, tamiya.id)).toMatchObject({ quantity: 2, memo: "残り少ない 2本目" });
  expect(await getPaint(db, 999)).toBeNull();

  // 1本から減らすのは入力の誤りとして返す
  await changeQuantity(db, tamiya.id, -1);
  await expect(changeQuantity(db, tamiya.id, -1)).rejects.toThrow(InputError);
  await changeQuantity(db, tamiya.id, 1);

  await expect(addPaint(db, { maker: " ", name: "x" })).rejects.toThrow();
  await expect(addPaint(db, { maker: "a", name: "x", quantity: 0 })).rejects.toThrow();
  await expect(changeQuantity(db, tamiya.id, 2)).rejects.toThrow(InputError);
  // 画面の表示が古くても、増減は現在の本数に足される
  await changeQuantity(db, tamiya.id, 1);
  expect(await getPaint(db, tamiya.id)).toMatchObject({ quantity: 3 });
});

test("XF-1 のあとに xf-1 を登録しても1行で2本", async () => {
  const db = proxy.env.DB;
  await addPaint(db, { maker: "ゆれ確認", code: "XF-1", name: "Flat black" });
  await addPaint(db, { maker: "ゆれ確認", code: "xf-1", name: "flat black", memo: "追加" });
  const rows = (await listPaints(db)).filter((p) => p.maker === "ゆれ確認");
  expect(rows).toMatchObject([{ code: "XF-1", quantity: 2, memo: "追加" }]);
});

test("編集でも、表記ゆれで既にある塗料と同じ内容には変えられない", async () => {
  const db = proxy.env.DB;
  const maker = "編集ゆれ確認";
  await addPaint(db, { maker, series: "アクリル", code: "XF-1", name: "Flat black" });
  await addPaint(db, { maker, series: "アクリル", code: "XF-2", name: "Flat white" });
  const [black, white] = (await listPaints(db)).filter((p) => p.maker === maker);
  await expect(
    updatePaint(db, white.id, { ...white, code: "xf-1", name: "flat black" }),
  ).rejects.toThrow("既に登録");
  // 照合から自分自身を除くので、自分の表記ゆれには書き換えられる
  await updatePaint(db, black.id, { ...black, code: "xf-1" });
  expect(await getPaint(db, black.id)).toMatchObject({ code: "xf-1" });
});

test("削除済みの塗料の本数を変えると、登録されていないと返す", async () => {
  const db = proxy.env.DB;
  await addPaint(db, { maker: "削除確認", name: "Flat black" });
  const [paint] = (await listPaints(db)).filter((p) => p.maker === "削除確認");
  await deletePaint(db, paint.id);
  const result = changeQuantity(db, paint.id, 1);
  await expect(result).rejects.toThrow(InputError);
  await expect(result).rejects.toThrow("登録されていません");
});

test("本数と文字数の上限を超える入力は弾く", async () => {
  const db = proxy.env.DB;
  const maker = "上限確認";
  await expect(addPaint(db, { maker, name: "x", quantity: 1e308 })).rejects.toThrow(InputError);
  await expect(addPaint(db, { maker, name: "x", quantity: 1000 })).rejects.toThrow(InputError);
  await expect(addPaint(db, { maker, name: "x".repeat(101) })).rejects.toThrow(InputError);
  await expect(addPaint(db, { maker, name: "x", memo: "x".repeat(1001) })).rejects.toThrow(
    InputError,
  );
  // 上限ちょうどは通る
  await addPaint(db, { maker, name: "x".repeat(100), quantity: 999, memo: "x".repeat(1000) });
  const [paint] = (await listPaints(db)).filter((p) => p.maker === maker);
  expect(paint.quantity).toBe(999);
  await expect(updatePaint(db, paint.id, { ...paint, code: "x".repeat(101) })).rejects.toThrow(
    InputError,
  );
  await expect(updatePaint(db, paint.id, { ...paint, memo: "x".repeat(1001) })).rejects.toThrow(
    InputError,
  );
});

test("色と質感は、手で入力した値を保存し、空欄で手入力なしに戻す", async () => {
  const db = proxy.env.DB;
  const maker = "色確認";
  await addPaint(db, { maker, code: "001", name: "光沢ホワイト" });
  const [paint] = (await listPaints(db)).filter((p) => p.maker === maker);
  // 登録した時点では手入力なし
  expect(paint).toMatchObject({ color: "", finish: "" });

  // # の有無と大文字小文字は、保存するときにそろえる
  await updatePaint(db, paint.id, { ...paint, color: " a1b2c3 ", finish: "metallic" });
  expect(await getPaint(db, paint.id)).toMatchObject({ color: "#A1B2C3", finish: "metallic" });
  // 再登録で本数を足しても、手入力は消えない
  await addPaint(db, { maker, code: "001", name: "光沢ホワイト" });
  expect(await getPaint(db, paint.id)).toMatchObject({ quantity: 2, color: "#A1B2C3" });

  for (const bad of [{ color: "12345g" }, { color: "#fff" }, { finish: "shiny" }]) {
    const result = updatePaint(db, paint.id, { ...paint, ...bad });
    await expect(result).rejects.toThrow(InputError);
  }
  expect(await getPaint(db, paint.id)).toMatchObject({ color: "#A1B2C3", finish: "metallic" });

  await updatePaint(db, paint.id, { ...paint, color: "", finish: "" });
  expect(await getPaint(db, paint.id)).toMatchObject({ color: "", finish: "" });
});
