// 画面デザインの文字組みと共通部品のスタイル。名前はデザイン側の呼び名(用途-サイズ太さ-行送り)に合わせている
import { css } from "#styled-system/css";

const mono = "'Noto Sans Mono','Noto Sans JP',ui-monospace,monospace";

export const t = {
  // 数字1行にしか使わない。行送りを付けると、数字の上下に空きが出て周りとの間隔が狂う
  dsp64: css({ fontSize: "64px", lineHeight: "1", fontWeight: "700" }),
  dsp48: css({ fontSize: "48px", lineHeight: "1.4", fontWeight: "700" }),
  std28: css({ fontSize: "28px", lineHeight: "1.5", fontWeight: "700", letterSpacing: ".01em" }),
  std17: css({ fontSize: "17px", lineHeight: "1.7", fontWeight: "700", letterSpacing: ".02em" }),
  std16: css({ fontSize: "16px", lineHeight: "1.7", fontWeight: "400", letterSpacing: ".02em" }),
  dns17: css({ fontSize: "17px", lineHeight: "1.3", fontWeight: "700" }),
  dns16: css({ fontSize: "16px", lineHeight: "1.3", fontWeight: "400" }),
  oln16: css({ fontSize: "16px", lineHeight: "1", fontWeight: "700", letterSpacing: ".02em" }),
  mono17: css({ fontFamily: mono, fontSize: "17px", lineHeight: "1.5", fontWeight: "700" }),
  mono16: css({ fontFamily: mono, fontSize: "16px", lineHeight: "1.5", fontWeight: "400" }),
};

// 持っていない(0本)を表す斜線
export const hatch = css({
  border: "2px solid token(colors.ink)",
  backgroundImage:
    "repeating-linear-gradient(135deg, token(colors.rule) 0 1px, transparent 1px 8px)",
});

export const center = css({ display: "flex", alignItems: "center", justifyContent: "center" });

export const pill = css({
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  h: "48px",
  px: "16px",
  border: "2px solid token(colors.ink)",
  rounded: "24px",
  cursor: "pointer",
});

export const solid = css({ bg: "ink", color: "paper" });

export const field = css({
  w: "full",
  minH: "56px",
  px: "12px",
  border: "2px solid token(colors.ink)",
  rounded: "8px",
  fontSize: "17px",
  bg: "paper",
});

export const stack = css({ display: "flex", flexDirection: "column", gap: "8px" });

// 左に見出し、右に補足を並べる行
export const heading = css({
  display: "flex",
  justifyContent: "space-between",
  alignItems: "baseline",
});

// 入力欄の見出しの行。見出しのすぐ右に「※必須」か「任意」を添える
export const labelRow = css({ display: "flex", alignItems: "baseline", gap: "8px" });
export const mustMark = css({ color: "danger" });
export const optionalMark = css({ color: "sub" });

// 品番の入力欄など、文字組みは変えずに書体だけを等幅にする
export const monoFamily = css({ fontFamily: mono });

// 押して選ぶボタン(登録画面のメーカー)
export const toggle = css({
  h: "48px",
  border: "2px solid token(colors.ink)",
  rounded: "8px",
  cursor: "pointer",
  _pressed: { bg: "ink", color: "paper" },
});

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
