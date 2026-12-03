// gen-og.mjs の回帰テスト (#485)。
// 実際のスクリプトを一時ディレクトリへ複製して実行する（依存は node_modules をリンク）。
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import {
  cp,
  mkdtemp,
  readFile,
  rm,
  symlink,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const root = resolve(fileURLToPath(import.meta.url), "../..");
const execFileAsync = promisify(execFile);

test("マニフェストが不正なら既存の PNG とマニフェストを残す (#485)", async () => {
  const dir = await mkdtemp(join(tmpdir(), "gen-og-"));
  try {
    for (const path of [
      "scripts/gen-og.mjs",
      "scripts/asset-manifest.mjs",
      "public/og-default.svg",
      "pnpm-lock.yaml",
    ]) {
      await cp(join(root, path), join(dir, path), { recursive: true });
    }
    await symlink(join(root, "node_modules"), join(dir, "node_modules"), "dir");
    await writeFile(join(dir, "public/og-default.png"), "previous");
    await writeFile(join(dir, "asset-manifest.json"), "{");

    await assert.rejects(
      execFileAsync(process.execPath, [join(dir, "scripts/gen-og.mjs")]),
      /不正な JSON/
    );
    assert.equal(
      await readFile(join(dir, "public/og-default.png"), "utf8"),
      "previous"
    );
    assert.equal(await readFile(join(dir, "asset-manifest.json"), "utf8"), "{");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
