// bun run db:seed: scripts/seed.sql をローカルの D1 に流す。
// cf d1 query は --local に対応していないので、wrangler に D1 だけを書いた設定を渡して実行する
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import config from "../cloudflare.config.ts";

const { name, id } = config.worker.env.DB;
const configPath = join(mkdtempSync(join(tmpdir(), "baldr-")), "wrangler.json");
writeFileSync(
  configPath,
  JSON.stringify({ d1_databases: [{ binding: "DB", database_name: name, database_id: id }] }),
);
// 保存先は開発サーバー(.cloudflare/state)と同じにする
const args = `d1 execute ${name} --local --persist-to .cloudflare/state --file scripts/seed.sql -c ${configPath}`;
const { exitCode } = Bun.spawnSync(["bunx", "wrangler", ...args.split(" ")], {
  stdio: ["inherit", "inherit", "inherit"],
});
process.exit(exitCode);
