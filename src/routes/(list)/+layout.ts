// 全件の描画は件数に比例して重く、サーバーで行うと Workers 無料枠の CPU 時間(1リクエスト 10ms)を超えるため
export const ssr = false;
