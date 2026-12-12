// 画面デザインの文字組みと共通部品のスタイル。名前はデザイン側の呼び名(用途-サイズ太さ-行送り)に合わせている
import { css } from "#styled-system/css";

const mono = "'Noto Sans Mono','Noto Sans JP',ui-monospace,monospace";

export const t = {
  dsp64: css({ fontSize: "64px", lineHeight: "1.4", fontWeight: "700" }),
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

// 4列のグリッド(列間32px)。本数の枠が1列、内容が残り
export const grid4 = css({
  display: "grid",
  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
  columnGap: "32px",
});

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
