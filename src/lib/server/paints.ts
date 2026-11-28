export type Paint = {
  id: number;
  maker: string;
  series: string;
  code: string;
  name: string;
  quantity: number;
  memo: string;
  photo_key: string | null;
  purchased_at: string;
};

export type NewPaint = Pick<Paint, "maker" | "name"> &
  Partial<Pick<Paint, "series" | "code" | "quantity" | "memo">>;

// 入力の誤り。画面にそのまま表示してよいメッセージを持つ
export class InputError extends Error {}

const validQuantity = (n: number) => Number.isInteger(n) && n >= 1;

// 所有数は数百件の想定。全件を返し、絞り込みはブラウザ側で行う
export const listPaints = async (db: D1Database) =>
  (await db.prepare("SELECT * FROM paints ORDER BY maker, series, code, name").all<Paint>())
    .results;

// 同じ塗料を再登録したら行を増やさず本数を足す
export const addPaint = async (db: D1Database, input: NewPaint) => {
  const maker = input.maker.trim();
  const name = input.name.trim();
  const quantity = input.quantity ?? 1;
  if (!maker || !name) throw new InputError("メーカーと色名は必須");
  if (!validQuantity(quantity)) throw new InputError("本数は1以上の整数");
  await db
    .prepare(
      `INSERT INTO paints (maker, series, code, name, quantity, memo) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (maker, series, code, name) DO UPDATE SET quantity = quantity + excluded.quantity`,
    )
    .bind(
      maker,
      input.series?.trim() ?? "",
      input.code?.trim() ?? "",
      name,
      quantity,
      input.memo?.trim() ?? "",
    )
    .run();
};

export const updatePaint = async (db: D1Database, id: number, quantity: number, memo: string) => {
  if (!validQuantity(quantity)) throw new InputError("本数は1以上の整数");
  await db
    .prepare("UPDATE paints SET quantity = ?, memo = ? WHERE id = ?")
    .bind(quantity, memo.trim(), id)
    .run();
};

export const deletePaint = async (db: D1Database, id: number) => {
  await db.prepare("DELETE FROM paints WHERE id = ?").bind(id).run();
};
