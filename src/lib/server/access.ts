import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

// Cloudflare Access が要求に付ける署名付きトークンを検証する。Access の設定が外れても、検証できない要求は通さないため
// https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/

const deny = (reason: string) => new Response(reason, { status: 403 });

// 公開鍵は jose が保持し、鍵が切り替わると取り直す。要求のたびに作り直さないよう使い回す
let remote: { teamDomain: string; keys: JWTVerifyGetKey } | undefined;
const remoteKeys = (teamDomain: string) => {
  if (remote?.teamDomain !== teamDomain)
    remote = {
      teamDomain,
      keys: createRemoteJWKSet(new URL(`${teamDomain}/cdn-cgi/access/certs`)),
    };
  return remote.keys;
};

// 通してよければ undefined、拒否するなら 403 の応答を返す。設定が欠けているときも通さない
export const forbidden = async (
  request: Request,
  teamDomain: string | undefined,
  aud: string | undefined,
  keys?: JWTVerifyGetKey,
) => {
  if (!teamDomain || !aud) return deny("Access の設定(TEAM_DOMAIN と POLICY_AUD)がありません");
  const token = request.headers.get("cf-access-jwt-assertion");
  if (!token) return deny("Access を通っていない要求です");
  try {
    await jwtVerify(token, keys ?? remoteKeys(teamDomain), {
      issuer: teamDomain,
      audience: aud,
      algorithms: ["RS256"],
      requiredClaims: ["exp"],
    });
  } catch (error) {
    // 設定の誤り(発行元や AUD の不一致)を wrangler tail で見分けられるようにする。例外そのものはトークンの中身(メールアドレス)を持つので、理由の文だけを出す
    console.warn(
      "Access のトークンを検証できません:",
      error instanceof Error ? error.message : error,
    );
    return deny("Access のトークンを検証できません");
  }
};
