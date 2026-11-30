import { fail } from "@sveltejs/kit";
import { InputError } from "./paints.ts";

export const text = (form: FormData, key: string) => String(form.get(key) ?? "");

// 入力の誤りだけを 400 として画面に返す。それ以外の例外は 500 にする
export const run = async (work: () => Promise<void>) => {
  try {
    await work();
  } catch (error) {
    if (error instanceof InputError) return fail(400, { message: error.message });
    throw error;
  }
};
