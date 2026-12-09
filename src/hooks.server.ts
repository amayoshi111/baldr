import type { Handle } from "@sveltejs/kit/hooks";
import { env } from "cloudflare:workers";
import { dev } from "$app/env";
import { forbidden } from "#lib/server/access.ts";

// 塗料のデータに届く経路(ページ、__data.json、フォームの送信、/api)はすべてここを通る。通す経路を列挙せず、全部を検証する。
// 開発サーバーの手前には Access が無いので検証しない。dev はビルド時に決まる定数で、ビルド結果では常に false
export const handle: Handle = async ({ event, resolve }) => {
  if (!dev) {
    const denied = await forbidden(event.request, env.TEAM_DOMAIN, env.POLICY_AUD);
    if (denied) return denied;
  }
  return resolve(event);
};
