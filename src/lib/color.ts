// 色と質感: 手で入力した値を優先し、無ければ公開データ(catalog.json)とシリーズ・色名から決める
import { key, normalize, type Row } from "#lib/match.ts";

// 質感。色の四角の描き方と、添える文字を決める(Swatch.svelte)。編集画面の選択肢もこの順
export const FINISHES = {
  solid: "通常",
  metallic: "メタリック",
  clear: "クリア",
  stain: "染め",
  none: "無色",
} as const;
export type Finish = keyof typeof FINISHES;
export const isFinish = (value: string): value is Finish => Object.hasOwn(FINISHES, value);

// color が無ければ「色は未登録」。ただし無色は白で描く。manual は、色が手入力か公開データか
export type Look = { color?: string; finish: Finish; manual: boolean };

// 手で入力した色を、保存する形(#RRGGBB の大文字)にする。# は省ける。色として読めなければ undefined
export const toHex = (text: string) => {
  const hex = text.trim().replace(/^#/, "").toUpperCase();
  return /^[0-9A-F]{6}$/.test(hex) ? `#${hex}` : undefined;
};

// 判定は、全角半角と大文字小文字だけをそろえた文字列で行う(語の区切りを使うので、空白は残す)
const fold = (text = "") => text.normalize("NFKC").toLowerCase();

// 無色: うすめ液、ニス、つや消し剤、メディウム。「Medium Blue」のように色名の頭に付く medium は色
const NONE =
  /thinner|varnish|retarder|reducer|improver|cleaner|(flat|clear) base|medium( xpress)?$|ardcoat|stormshield|[薄うす]め液|溶剤|シンナー|リターダー|メディウム$|ニス$|バーニッシュ|フラットベース|トップコート|クリーナー/;
// 無色のクリア: つやの種類などを除くと「クリア」しか残らない色名(Flat Clear、スーパークリアーIII)。Clear Red は色付き
const CLEAR_MODIFIER =
  /flat|matte?|semi|gloss|super|smooth|premium|ex|uv|cut|\bi{1,3}\b|フラット|マット|セミ|グロス|スーパー|スムース|プレミアム|カット|つや消し|艶消し|つやあり|半光沢|光沢|[\s\-・ー]/g;
const plainClear = (name: string) => /^(clear|クリ[アヤ])$/.test(name.replace(CLEAR_MODIFIER, ""));

// 染め: 下地を透かして、溝に濃くたまる塗料(Contrast、Xpress Color、Speedpaint)
const STAIN = /contrast|xpress|speedpaint|コントラスト|エクスプレス|スピードペイント/;

// クリア: 色の付いた透明な塗料。シェイド、ウォッシュ、インクも下地が透ける。語の頭の clear だけを見る(Nuclear を拾わない)
const CLEAR_NAME =
  /\bclear|クリ[アヤ]|transparent|トランスペアレント|smoke|スモーク|\bink\b|インク|wash|ウォッシュ|glaze|グレーズ/;
const CLEAR_SERIES =
  /\bclear|クリ[アヤ]|shade|シェイド|wash|ウォッシュ|glaze|グレーズ|\bink\b|インク/;

// メタリック: シリーズ名か、色名の金属の語で判定する。品番の無い Games Workshop は固有の色名を並べる
const METAL_SERIES = /metal|liquid gold|メタル|メタリック/;
const METAL =
  /metal|silver|\bgold\b|copper|\bbronze\b|\bbrass|alumin|\bchrome\b|\bsteel\b|\biron\b|stainless|chain ?mail|\balloy\b|\btin\b|leadbelcher|retributor armour|screaming bell|ironbreaker|necron compound|golden griffon|sigmarite|メタリック|メタル|ガンメタ|シルバー|ゴールド|カッパー|ブロンズ|ブラス(?!ト)|アルミ|クロー?ム|スチール|アイアン|ステンレス|^[金銀銅]$|\([金銀銅]\)|黒鉄色|焼鉄色|真鍮/;
// 金属の語を含むが、金属色ではない色名(Bronze Green、Steel Legion Drab、クロームイエロー)と、金属用の下地剤
const NOT_METAL =
  /(silver|steel) gr[ae]y|(gold|bronze|copper) (brown|yellow|ochre)|bronze (green|flesh)|chrome (green|yellow|orange|oxide)|steel (blue|legion)|iron oxide|metal primer|(シルバー|スチール)グレ|(ゴールド|ブロンズ|カッパー)(ブラウン|イエロー|オーカー)|ブロンズグリーン|クロー?ム(グリーン|イエロー|オレンジ|オキサイド)|スチールブルー|メタルプライマー/;

// 所有塗料の表記と、一致した公開データの表記(英語)の両方で判定する。無色 → 染め → クリア → メタリック → 通常
const detect = (paint: Row, row?: string[]): Finish => {
  const series = [paint.series, row?.[1]].map(fold);
  const names = [paint.name, row?.[3]].map(fold);
  if (names.some((name) => NONE.test(name) || plainClear(name))) return "none";
  if (series.some((s) => STAIN.test(s))) return "stain";
  if (names.some((name) => CLEAR_NAME.test(name)) || series.some((s) => CLEAR_SERIES.test(s)))
    return "clear";
  if (
    series.some((s) => METAL_SERIES.test(s)) ||
    names.some((name) => METAL.test(name) && !NOT_METAL.test(name))
  )
    return "metallic";
  return "solid";
};

// 公開データには、白でない塗料に白が入っている行がある(タミヤの XF-81 以降など。色が分からないときの仮の値とみられる)。
// 色名が白でなければ使わない
const known = (row?: string[]) =>
  row && (row[4] !== "#FFFFFF" || /white|snow/i.test(row[3])) ? row[4] : undefined;

// 公開データに無いシリーズ。品番が同じでも、ほかのシリーズの色を出さない(タミヤのエナメルにアクリルの色を出さない)
const UNLISTED_SERIES = /エナメル|enamel/i;

// 公開データ(1行は [メーカー, シリーズ, 品番, 色名, 色])から、塗料の色と質感を引く関数を作る
export const lookFinder = (catalog: string[][]) => {
  const exact = new Map<string, string[]>();
  // シリーズを日本語で登録した塗料(「Mr.カラー」の C1)も引けるよう、メーカーと品番(無ければ色名)だけでも引く
  const loose = new Map<string, string[][]>();
  for (const row of catalog) {
    const [maker, series, code, name] = row;
    exact.set(key({ maker, series, code, name, quantity: 0 }), row);
    const k = `${maker}\t${normalize(code) || normalize(name)}`;
    loose.set(k, [...(loose.get(k) ?? []), row]);
  }
  return (paint: Row): Look => {
    let row = exact.get(key(paint));
    if (!row && !UNLISTED_SERIES.test(paint.series)) {
      const rows =
        loose.get(`${paint.maker}\t${normalize(paint.code) || normalize(paint.name)}`) ?? [];
      // シリーズによって色が違う色名(Games Workshop の Base と Air)は、どれか分からないので使わない
      if (new Set(rows.map((r) => r[4])).size === 1) row = rows[0];
    }
    const finish = paint.finish && isFinish(paint.finish) ? paint.finish : detect(paint, row);
    return {
      color: paint.color || (finish === "none" ? undefined : known(row)),
      finish,
      manual: Boolean(paint.color),
    };
  };
};
