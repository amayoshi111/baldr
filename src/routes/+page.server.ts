import { fail } from "@sveltejs/kit";
import { env } from "cloudflare:workers";
import { addPaint, deletePaint, InputError, listPaints, updatePaint } from "#lib/server/paints.ts";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => ({ paints: await listPaints(env.DB) });

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

// 入力の誤りだけを 400 として画面に返す。それ以外の例外は 500 にする
const run = async (work: () => Promise<void>) => {
  try {
    await work();
  } catch (error) {
    if (error instanceof InputError) return fail(400, { message: error.message });
    throw error;
  }
};

export const actions: Actions = {
  add: async ({ request }) => {
    const form = await request.formData();
    return run(() =>
      addPaint(env.DB, {
        maker: text(form, "maker"),
        series: text(form, "series"),
        code: text(form, "code"),
        name: text(form, "name"),
        quantity: Number(form.get("quantity")),
        memo: text(form, "memo"),
      }),
    );
  },
  update: async ({ request }) => {
    const form = await request.formData();
    return run(() =>
      updatePaint(env.DB, Number(form.get("id")), Number(form.get("quantity")), text(form, "memo")),
    );
  },
  delete: async ({ request }) => {
    const form = await request.formData();
    await deletePaint(env.DB, Number(form.get("id")));
  },
};
