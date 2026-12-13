// 入力補完用の塗料一覧 static/catalog.json を公開データセットから生成する。実行: bun run gen:catalog
// 出典: https://github.com/Arcturus5404/miniature-paints (MIT License, Copyright (c) 2022 Rick Fleuren)
import { writeFileSync } from "node:fs";

const COMMIT = "22791a682e1d155da388f4f856cd7196cd9f2677";
const BASE = `https://raw.githubusercontent.com/Arcturus5404/miniature-paints/${COMMIT}/paints`;

const MAKERS = [
  { file: "MrHobby", maker: "GSIクレオス" },
  { file: "Vallejo", maker: "Vallejo" },
  { file: "Citadel_Colour", maker: "Games Workshop" },
  { file: "Tamiya", maker: "タミヤ" },
];

// データセットでは数字だけの品番を、店頭の表記に合わせる
const CODE_PREFIX: Record<string, string> = { "Mr Color": "C", "Mr Metal Color": "MC" };

// 1行は [メーカー, シリーズ, 品番, 色名, 色(#RRGGBB)]
const rows: string[][] = [];
for (const { file, maker } of MAKERS) {
  const res = await fetch(`${BASE}/${file}.md`);
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  const lines = (await res.text()).split("\n").filter((line) => line.startsWith("|"));
  const header = lines[0].split("|").slice(1, -1);
  const col = (name: string) => header.indexOf(name);
  const before = rows.length;
  for (const line of lines.slice(2)) {
    const cells = line.split("|").slice(1, -1);
    const name = cells[col("Name")].trim();
    const series = cells[col("Set")].trim();
    let code = col("Code") < 0 ? "" : cells[col("Code")].trim();
    if (/^\d+$/.test(code)) code = (CODE_PREFIX[series] ?? "") + code;
    // Hex の列は「![#F1F7FA](画像の URL) `#F1F7FA`」の形
    const color = cells[col("Hex")]?.match(/#[0-9A-Fa-f]{6}/)?.[0].toUpperCase();
    if (!color) throw new Error(`${file}: 色を読めない行がある(形式が変わった可能性): ${line}`);
    if (name || code) rows.push([maker, series, code, name, color]);
  }
  if (rows.length - before < 100)
    throw new Error(`${file}: 行数が少なすぎる(形式が変わった可能性)`);
}

// データセットには同じ塗料の行が複数あり、候補一覧のキーが重複するので除く。
// 色だけが違う行もあるので、色を除いた4列で比べる(色は後の行のものが残る)
const unique = [...new Map(rows.map((r) => [r.slice(0, 4).join("\t"), r])).values()];
writeFileSync("static/catalog.json", `${JSON.stringify(unique)}\n`);
console.log(`${unique.length} 件を static/catalog.json に書き出した`);
