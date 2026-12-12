import { json } from "@sveltejs/kit";
import { env } from "cloudflare:workers";
import { listPaints } from "#lib/server/paints.ts";

// 検索のたびに最新の所有塗料を返す(古い一覧で判定しないため、キャッシュさせない)
export const GET = async () =>
  json(await listPaints(env.DB), { headers: { "cache-control": "no-store" } });
