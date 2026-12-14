# 運用手順

デプロイは main への push で GitHub Actions(`.github/workflows/deploy.yml`)が行う。ここには、手で行う設定と復旧の手順をまとめる。

## Access と Worker のシークレット

- 検証に使う `TEAM_DOMAIN`(`https://<チーム名>.cloudflareaccess.com`。末尾にスラッシュを付けない)と `POLICY_AUD`(Access のアプリケーションの AUD タグ)は Worker のシークレット。
  設定は `bunx wrangler secret put TEAM_DOMAIN --name baldr` と `bunx wrangler secret put POLICY_AUD --name baldr`(デプロイでは消えない)。
  どちらも `cloudflare.config.ts` に `bindings.secret()` で宣言してあり、本番に無ければデプロイが失敗する。
  値はダッシュボードの Worker の「Access」タブにある(AUD タグと、JWKS の URL から `/cdn-cgi/access/certs` を除いた部分)。
  ダッシュボードから入れるときは、タイプを「シークレット」にする(「テキスト」の変数は、設定ファイルに無ければ次のデプロイで消える)
- Access は Worker 単位で「All traffic」に掛ける。ホスト名やパスを指定した形で作ると、`__data.json` やフォームの送信先が対象から漏れる。
  Access のアプリケーションを作り直すと AUD タグが変わるので、`POLICY_AUD` を入れ直す

## GitHub Actions のトークン

- `CLOUDFLARE_API_TOKEN` と `CLOUDFLARE_ACCOUNT_ID` は GitHub の Environment `production` のシークレット。この Environment は main からの実行だけが使える。リポジトリのシークレットには置かない
- トークンはアカウント所有の API トークンで、ポリシーは2つだけにする: 「指定された Workers」で `baldr` を選んだ Workers の Editor と、アカウント全体の D1 の Edit(D1 はデータベース単位に絞れない)。
  IP アドレスの制限は掛けない(GitHub の実行環境の IP は他の利用者と共用で、毎週変わる)
- Editor は Worker を作成・削除できない。Worker を作り直すときは、先にダッシュボードで同じ名前の Worker を作り、Access を掛け直してからデプロイする

## 復旧と停止

- D1 を過去の状態に戻すときは Time Travel を使う(無料プランは過去7日まで)。`bunx cf d1 time-travel get-bookmark <D1 の id>` で現在の位置を控えてから、`bunx cf d1 time-travel restore <D1 の id> --timestamp=<時刻>`。データベースをその場で上書きする
- 公開を止めるときは、`cloudflare.config.ts` の `workersDev` を false にしてマージする(ダッシュボードで止めても、次のデプロイで設定ファイルの値に戻る)

## 出典

- https://developers.cloudflare.com/workers/configuration/cloudflare-access/
- https://developers.cloudflare.com/workers/configuration/routing/workers-dev/
- https://developers.cloudflare.com/workers/authorization/workers/
- https://docs.github.com/en/actions/reference/runners/github-hosted-runners#ip-addresses
- https://developers.cloudflare.com/d1/reference/time-travel/
- https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments
