import { readdirSync, readFileSync } from "node:fs";
import { afterAll, beforeAll, expect, test } from "vite-plus/test";
import { getPlatformProxy } from "wrangler";
import { addPaint, deletePaint, listPaints, updatePaint } from "./paints";

let proxy: Awaited<ReturnType<typeof getPlatformProxy<Env>>>;

beforeAll(async () => {
  proxy = await getPlatformProxy<Env>({ persist: false });
  // shortcut: exec は1行1文なので改行を潰している。SQL に -- コメントや改行入りの文字列を書くと壊れる
  for (const file of readdirSync("migrations").sort())
    await proxy.env.DB.exec(readFileSync(`migrations/${file}`, "utf8").replaceAll("\n", " "));
});
afterAll(() => proxy.dispose());

test("登録・再登録・更新・削除", async () => {
  const db = proxy.env.DB;
  await addPaint(db, { maker: "タミヤ", code: " XF-1 ", name: "Flat black" });
  await addPaint(db, { maker: "タミヤ", code: "XF-1", name: "Flat black", quantity: 2 });
  await addPaint(db, { maker: "シタデル", name: "Abaddon Black" });

  let paints = await listPaints(db);
  expect(paints.map((p) => [p.maker, p.code, p.quantity])).toEqual([
    ["シタデル", "", 1],
    ["タミヤ", "XF-1", 3],
  ]);
  expect(paints[0].purchased_at).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);

  await updatePaint(db, paints[1].id, 1, "残り少ない");
  await deletePaint(db, paints[0].id);
  paints = await listPaints(db);
  expect(paints).toHaveLength(1);
  expect(paints[0]).toMatchObject({ quantity: 1, memo: "残り少ない" });

  await expect(addPaint(db, { maker: " ", name: "x" })).rejects.toThrow();
  await expect(addPaint(db, { maker: "a", name: "x", quantity: 0 })).rejects.toThrow();
  await expect(updatePaint(db, paints[0].id, 1.5, "")).rejects.toThrow();
});
