import { redirect } from "@sveltejs/kit";
import { env } from "cloudflare:workers";
import { run, text } from "#lib/server/form.ts";
import { addPaint, listPaints } from "#lib/server/paints.ts";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => ({ paints: await listPaints(env.DB) });

export const actions: Actions = {
  default: async ({ request }) => {
    const form = await request.formData();
    const failure = await run(() =>
      addPaint(env.DB, {
        maker: text(form, "maker"),
        series: text(form, "series"),
        code: text(form, "code"),
        name: text(form, "name"),
        quantity: Number(form.get("quantity")),
        memo: text(form, "memo"),
      }),
    );
    if (failure) return failure;
    redirect(303, "/");
  },
};
