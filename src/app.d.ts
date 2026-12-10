// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
  namespace App {
    // interface Error {}
    // interface Locals {}
    // interface PageData {}
    // interface PageState {}
    // interface Platform {}
  }
  namespace Cloudflare {
    // Access のトークンの検証に使う値。リポジトリには置かず、Worker のシークレットとして設定する(未設定なら全要求を拒否する)
    interface Env {
      TEAM_DOMAIN?: string;
      POLICY_AUD?: string;
    }
  }
}

export {};
