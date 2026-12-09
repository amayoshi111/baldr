import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWTVerifyGetKey } from "jose";
import { beforeAll, expect, test, vi } from "vite-plus/test";
import { forbidden } from "./access";

const teamDomain = "https://team.cloudflareaccess.com";
const aud = "this-app";
const soon = () => Math.floor(Date.now() / 1000) + 300;

let keys: JWTVerifyGetKey;
let ours: CryptoKey;
let theirs: CryptoKey;

beforeAll(async () => {
  const pair = await generateKeyPair("RS256");
  ours = pair.privateKey;
  theirs = (await generateKeyPair("RS256")).privateKey;
  keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(pair.publicKey)), kid: "k" }] });
  // 拒否の理由を出す警告で、テストの出力を埋めない
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

// Access が発行するものと同じ形のトークン。claims で一部を差し替える
const sign = (claims: Record<string, unknown> = {}, key = ours) =>
  new SignJWT({ iss: teamDomain, aud: [aud], exp: soon(), ...claims })
    .setProtectedHeader({ alg: "RS256", kid: "k" })
    .sign(key);

// 既定は正しい設定。undefined を渡して「未設定」を試せるよう、既定引数ではなくまとめて受け取る
const check = async (
  token?: string,
  [team, to]: [string | undefined, string | undefined] = [teamDomain, aud],
) =>
  (
    await forbidden(
      new Request("https://baldr.example/api/paints", {
        headers: token ? { "cf-access-jwt-assertion": token } : {},
      }),
      team,
      to,
      keys,
    )
  )?.status;

test("このアプリ宛ての有効なトークンは通す", async () => {
  expect(await check(await sign())).toBeUndefined();
});

test("トークンが無い要求は拒否する", async () => {
  expect(await check()).toBe(403);
});

test("設定が欠けていたら、有効なトークンでも拒否する", async () => {
  const token = await sign();
  expect(await check(token, [undefined, aud])).toBe(403);
  expect(await check(token, [teamDomain, undefined])).toBe(403);
  expect(await check(token, ["", ""])).toBe(403);
});

test.each<[string, () => Promise<string>]>([
  ["別のアプリ宛て", () => sign({ aud: ["another-app"] })],
  ["別のチームが発行", () => sign({ iss: "https://attacker.cloudflareaccess.com" })],
  ["期限切れ", () => sign({ exp: soon() - 600 })],
  ["期限なし", () => sign({ exp: undefined })],
  ["まだ有効になっていない", () => sign({ nbf: soon() })],
  ["別の鍵で署名", () => sign({}, theirs)],
  [
    "共通鍵で署名",
    () =>
      new SignJWT({ iss: teamDomain, aud: [aud], exp: soon() })
        .setProtectedHeader({ alg: "HS256", kid: "k" })
        .sign(new TextEncoder().encode("0123456789abcdef0123456789abcdef")),
  ],
  [
    "署名なし",
    async () => {
      const part = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, "");
      return `${part({ alg: "none" })}.${part({ iss: teamDomain, aud: [aud], exp: soon() })}.`;
    },
  ],
  ["壊れた文字列", async () => "not-a-token"],
])("%sのトークンは拒否する", async (_, make) => {
  expect(await check(await make())).toBe(403);
});
