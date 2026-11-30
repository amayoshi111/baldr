import { env } from "cloudflare:workers";
import { listPaints } from "#lib/server/paints.ts";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async () => ({ paints: await listPaints(env.DB) });
