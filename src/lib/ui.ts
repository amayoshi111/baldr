// 文字組みと共通部品のスタイル
import { css } from "#styled-system/css";

// 入力欄の見出しの行。任意の欄は見出しのすぐ右に「任意」を添える
export const labelRow = css({ display: "flex", alignItems: "baseline", gap: "8px" });

// 文字組み。数字の桁をそろえるときは num を重ねる
export const font = {
  title: css({ fontSize: "24px", lineHeight: "1.35", fontWeight: "700" }),
  heading: css({ fontSize: "17px", lineHeight: "1.5", fontWeight: "700" }),
  body: css({ fontSize: "16px", lineHeight: "1.6" }),
  sub: css({ fontSize: "14px", lineHeight: "1.5", color: "sub" }),
  num: css({ fontVariantNumeric: "tabular-nums" }),
};

export const button = css({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "6px",
  h: "48px",
  px: "16px",
  rounded: "12px",
  fontSize: "15px",
  lineHeight: "1.3",
  fontWeight: "600",
  whiteSpace: "nowrap",
  cursor: "pointer",
  _disabled: { opacity: "0.4", cursor: "not-allowed" },
});
// ヘッダーに置く低いボタン
export const compactButton = css({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "4px",
  h: "40px",
  px: "14px",
  rounded: "10px",
  fontSize: "15px",
  lineHeight: "1.3",
  fontWeight: "600",
  whiteSpace: "nowrap",
  cursor: "pointer",
});
export const primary = css({ bg: "ink", color: "paper" });
export const secondary = css({ bg: "fill", color: "ink" });

// 押して選ぶ丸い札(メーカーの絞り込み・登録画面のメーカー・目次)
export const chip = css({
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  minH: "36px",
  px: "12px",
  rounded: "18px",
  bg: "fill",
  fontSize: "14px",
  lineHeight: "1.3",
  fontWeight: "600",
  cursor: "pointer",
  _pressed: { bg: "ink", color: "paper" },
  "&[aria-current=true]": { bg: "ink", color: "paper" },
});

// iPhone は 16px 未満の入力欄にフォーカスすると画面を拡大するので、文字は 17px にする
export const input = css({
  w: "full",
  minH: "48px",
  px: "14px",
  rounded: "12px",
  bg: "fill",
  fontSize: "17px",
});

// 本数の増減。− と + は同じ形にし、押せないときだけ記号を薄くする
export const stepper = css({
  display: "grid",
  gridTemplateColumns: "56px 1fr 56px",
  alignItems: "center",
  gap: "8px",
});
export const stepButton = css({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  w: "56px",
  h: "56px",
  rounded: "14px",
  bg: "fill",
  color: "ink",
  cursor: "pointer",
  _disabled: { color: "faint", cursor: "not-allowed" },
});

// 一覧の区切りの見出し。上端に固定した検索欄(高さ 64px)の下に貼り付く
export const sectionHead = css({
  position: "sticky",
  top: "64px",
  zIndex: "1",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "baseline",
  gap: "12px",
  px: "16px",
  pt: "16px",
  pb: "6px",
  bg: "paper",
  boxShadow: "0 1px 0 token(colors.line)",
  fontSize: "14px",
  lineHeight: "1.4",
  color: "sub",
  // 長いシリーズ名は、語の途中ではなく空白で折り返す
  wordBreak: "keep-all",
  overflowWrap: "anywhere",
  // 768px 以上は、塗料の行と同じ余白にして、文字の左右の端を行にそろえる
  md: { px: "8px" },
});

// 登録画面のボタンと一覧の絞り込みに、この順で並べる。名前は各社が名乗る社名(法人格は省く)。
// 変えるときは、登録済みの行を書き換えるマイグレーションと build-catalog.ts も合わせる。ほかのメーカーは名前を入力して登録する
export const MAKERS = [
  "GSIクレオス",
  "Vallejo",
  "Games Workshop",
  "タミヤ",
  "ガイアノーツ",
  "ターナー色彩",
  "ホルベイン画材",
];
