// bun run preview: ビルド結果を Workers のローカル実行環境(wrangler dev)で動かす。
// ローカルには Cloudflare Access が無いので、手前でその代役をする: 鍵を作って公開し、要求に署名付きトークンを付けて渡す。
// アプリ側に「検証を外す」設定を持たせないためで、本番と同じ検証がそのまま動く
import { exportJWK, generateKeyPair, SignJWT } from "jose";

// この代役は誰にでもトークンを付けるので、同じネットワークの他の端末から届かないよう、待ち受けは手元の端末だけにする
const host = "127.0.0.1";
const port = 4173;
const origin = `http://${host}:${port}`;
const worker = `http://${host}:${port + 1}`;
const { publicKey, privateKey } = await generateKeyPair("RS256");
const certs = { keys: [{ ...(await exportJWK(publicKey)), kid: "preview" }] };

const args = `--ip ${host} --port ${port + 1} --var TEAM_DOMAIN:${origin} --var POLICY_AUD:preview`;
Bun.spawn(["bunx", "wrangler", "dev", ...args.split(" ")], {
  stdio: ["inherit", "inherit", "inherit"],
  onExit: () => process.exit(1),
});

Bun.serve({
  hostname: host,
  port,
  async fetch(request) {
    const { pathname, search } = new URL(request.url);
    if (pathname === "/cdn-cgi/access/certs") return Response.json(certs);
    const token = await new SignJWT()
      .setProtectedHeader({ alg: "RS256", kid: "preview" })
      .setIssuer(origin)
      .setAudience("preview")
      .setExpirationTime("1m")
      .sign(privateKey);
    const headers = new Headers(request.headers);
    headers.set("cf-access-jwt-assertion", token);
    // fetch は圧縮された本文を展開して返すので、圧縮させない(展開済みの本文に圧縮のヘッダーが残ると、ブラウザが読めない)
    headers.set("accept-encoding", "identity");
    // Host は元のまま渡す(フォーム送信の Origin の検査が、ブラウザから見た URL と一致するように)
    return fetch(worker + pathname + search, {
      method: request.method,
      headers,
      body: request.body,
      redirect: "manual",
    });
  },
});
console.log(`Access の代役つきで ${origin} を開く`);
