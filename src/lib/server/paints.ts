import { isFinish, toHex } from "#lib/color.ts";
import { normalize } from "#lib/match.ts";

export type Paint = {
  id: number;
  maker: string;
  series: string;
  code: string;
  name: string;
  quantity: number;
  memo: string;
  // 手で入力した色(#RRGGBB)と質感。空なら、画面が公開データとシリーズ・色名から決める(color.ts)
  color: string;
  finish: string;
  photo_key: string | null;
  purchased_at: string;
};

export type NewPaint = Pick<Paint, "maker" | "name"> &
  Partial<Pick<Paint, "series" | "code" | "quantity" | "memo">>;

// 入力の誤り。画面にそのまま表示してよいメッセージを持つ
export class InputError extends Error {}

// 上限が無いと 1e308 のような値も整数として通り、整数でない数として保存される
const validQuantity = (n: number) => Number.isInteger(n) && n >= 1 && n <= 999;

// 一覧は全件を1回で返すので、1件を際限なく長くできないようにする
const tooLong = (fields: string[], memo: string) =>
  fields.some((field) => field.length > 100) || memo.length > 1000;
const TOO_LONG = "メモは1000文字まで、ほかの項目は100文字まで";

// 所有数は数百件の想定。全件を返し、絞り込みはブラウザ側で行う
export const listPaints = async (db: D1Database) =>
  (await db.prepare("SELECT * FROM paints ORDER BY maker, series, code, name").all<Paint>())
    .results;

// 一意制約は完全一致なので、表記ゆれ(xf-1 と XF-1 など)はここで同じ塗料とみなす
const findSame = async (
  db: D1Database,
  maker: string,
  series: string,
  code: string,
  name: string,
  exceptId?: number,
) =>
  (
    await db
      .prepare("SELECT id, series, code, name FROM paints WHERE maker = ?")
      .bind(maker)
      .all<Pick<Paint, "id" | "series" | "code" | "name">>()
  ).results.find(
    (p) =>
      p.id !== exceptId &&
      normalize(p.series) === normalize(series) &&
      normalize(p.code) === normalize(code) &&
      normalize(p.name) === normalize(name),
  );

// 同じ塗料を再登録したら行を増やさず本数を足す(メモは捨てずに後ろへ足す)
export const addPaint = async (db: D1Database, input: NewPaint) => {
  const maker = input.maker.trim();
  const name = input.name.trim();
  const quantity = input.quantity ?? 1;
  if (!maker || !name) throw new InputError("メーカーと色名は必須");
  if (!validQuantity(quantity)) throw new InputError("本数は1〜999の整数");
  const series = input.series?.trim() ?? "";
  const code = input.code?.trim() ?? "";
  const memo = input.memo?.trim() ?? "";
  if (tooLong([maker, series, code, name], memo)) throw new InputError(TOO_LONG);
  const same = await findSame(db, maker, series, code, name);
  if (same) {
    await db
      .prepare(
        `UPDATE paints SET quantity = quantity + ?1,
           memo = CASE WHEN ?2 = '' THEN memo WHEN memo = '' THEN ?2 ELSE memo || ' ' || ?2 END
         WHERE id = ?3`,
      )
      .bind(quantity, memo, same.id)
      .run();
    return;
  }
  await db
    .prepare(
      "INSERT INTO paints (maker, series, code, name, quantity, memo) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .bind(maker, series, code, name, quantity, memo)
    .run();
};

export const getPaint = (db: D1Database, id: number) =>
  db.prepare("SELECT * FROM paints WHERE id = ?").bind(id).first<Paint>();

// 画面の値で上書きすると、別の画面で再登録した分を失うため、増減だけを受け取って足す
export const changeQuantity = async (db: D1Database, id: number, change: number) => {
  if (change !== 1 && change !== -1) throw new InputError("本数は1本ずつ増減する");
  const { meta } = await db
    .prepare("UPDATE paints SET quantity = quantity + ?1 WHERE id = ?2 AND quantity + ?1 >= 1")
    .bind(change, id)
    .run();
  if (meta.changes === 0)
    throw new InputError(
      (await getPaint(db, id)) ? "本数は1本より減らせない" : "この塗料は登録されていません",
    );
};

export const updatePaint = async (
  db: D1Database,
  id: number,
  input: Pick<Paint, "series" | "code" | "name" | "memo" | "color" | "finish">,
) => {
  const name = input.name.trim();
  if (!name) throw new InputError("色名は必須");
  const series = input.series.trim();
  const code = input.code.trim();
  const memo = input.memo.trim();
  if (tooLong([series, code, name], memo)) throw new InputError(TOO_LONG);
  // 空欄は「手入力なし」として保存する
  const color = input.color.trim() && toHex(input.color);
  if (color === undefined) throw new InputError("色は #RRGGBB の形(16進数6桁)で入力する");
  const finish = input.finish;
  if (finish && !isFinish(finish)) throw new InputError("質感の値が正しくない");
  const paint = await getPaint(db, id);
  if (!paint) throw new InputError("この塗料は登録されていません");
  if (await findSame(db, paint.maker, series, code, name, id))
    throw new InputError("同じ塗料が既に登録されている");
  await db
    .prepare(
      "UPDATE paints SET series = ?, code = ?, name = ?, memo = ?, color = ?, finish = ? WHERE id = ?",
    )
    .bind(series, code, name, memo, color, finish, id)
    .run();
};

export const deletePaint = async (db: D1Database, id: number) => {
  await db.prepare("DELETE FROM paints WHERE id = ?").bind(id).run();
};
