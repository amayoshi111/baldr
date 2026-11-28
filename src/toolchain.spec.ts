import { readFileSync } from "node:fs";
import { expect, test } from "vite-plus/test";

const read = (path: string) => JSON.parse(readFileSync(path, "utf8"));

// Dependabot (bun) は別名で指定した依存を更新しないため、vite-plus だけが上がるとずれる
test("vite の別名指定が vite-plus の同梱する版と一致している", () => {
  const bundled = read("node_modules/vite-plus/package.json").dependencies.vite;
  const pkg = read("package.json");
  expect(pkg.overrides.vite).toBe(bundled);
  expect(pkg.devDependencies.vite).toBe(bundled);
});
