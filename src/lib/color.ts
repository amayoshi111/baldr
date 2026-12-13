// 色: 手で入力した値を優先し、無ければ公開データ(catalog.json)から引く
import { key, normalize, type Row } from "#lib/match.ts";

// 手で入力した色を、保存する形(#RRGGBB の大文字)にする。# は省ける。色として読めなければ undefined
export const toHex = (text: string) => {
  const hex = text.trim().replace(/^#/, "").toUpperCase();
  return /^[0-9A-F]{6}$/.test(hex) ? `#${hex}` : undefined;
};

// 公開データには、白でない塗料に白が入っている行がある(タミヤの XF-81 以降など。色が分からないときの仮の値とみられる)。
// 色名が白でなければ使わない
const known = (row?: string[]) =>
  row && (row[4] !== "#FFFFFF" || /white|snow/i.test(row[3])) ? row[4] : undefined;

// 公開データに無いシリーズ。品番が同じでも、ほかのシリーズの色を出さない(タミヤのエナメルにアクリルの色を出さない)
const UNLISTED_SERIES = /エナメル|enamel/i;

// 公開データ(1行は [メーカー, シリーズ, 品番, 色名, 色])から、塗料の色を引く関数を作る。分からなければ undefined
export const colorFinder = (catalog: string[][]) => {
  const exact = new Map<string, string[]>();
  // シリーズを日本語で登録した塗料(「Mr.カラー」の C1)も引けるよう、メーカーと品番(無ければ色名)だけでも引く
  const loose = new Map<string, string[][]>();
  for (const row of catalog) {
    const [maker, series, code, name] = row;
    exact.set(key({ maker, series, code, name, quantity: 0 }), row);
    const k = `${maker}\t${normalize(code) || normalize(name)}`;
    loose.set(k, [...(loose.get(k) ?? []), row]);
  }
  return (paint: Row) => {
    if (paint.color) return paint.color;
    let row = exact.get(key(paint));
    if (!row && !UNLISTED_SERIES.test(paint.series)) {
      const rows =
        loose.get(`${paint.maker}\t${normalize(paint.code) || normalize(paint.name)}`) ?? [];
      // シリーズによって色が違う色名(Games Workshop の Base と Air)は、どれか分からないので使わない
      if (new Set(rows.map((r) => r[4])).size === 1) row = rows[0];
    }
    return known(row);
  };
};
