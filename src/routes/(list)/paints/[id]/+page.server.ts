import { error, redirect } from "@sveltejs/kit";
import { env } from "cloudflare:workers";
import { run, text } from "#lib/server/form.ts";
import { changeQuantity, deletePaint, getPaint, updatePaint } from "#lib/server/paints.ts";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ params }) => {
  const paint = await getPaint(env.DB, Number(params.id));
  if (!paint) error(404, "この塗料は登録されていません");
  return { paint };
};

export const actions: Actions = {
  quantity: async ({ request, params }) => {
    const form = await request.formData();
    return run(() => changeQuantity(env.DB, Number(params.id), Number(form.get("change"))));
  },
  update: async ({ request, params }) => {
    const form = await request.formData();
    return run(() =>
      updatePaint(env.DB, Number(params.id), {
        series: text(form, "series"),
        code: text(form, "code"),
        name: text(form, "name"),
        memo: text(form, "memo"),
        color: text(form, "color"),
        finish: text(form, "finish"),
      }),
    );
  },
  delete: async ({ params }) => {
    await deletePaint(env.DB, Number(params.id));
    redirect(303, "/");
  },
};
