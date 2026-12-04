// gen-og.mjs の回帰テスト (#485)。
// 実際のスクリプトを一時ディレクトリへ複製して実行する（依存は node_modules をリンク）。
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import {
  cp,
  mkdir,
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

async function generate({ initialManifest, blockManifestTmp = false }) {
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
    await writeFile(join(dir, "asset-manifest.json"), initialManifest);
    // 一時ファイルの位置をディレクトリにして、書き込みを失敗させる。
    if (blockManifestTmp) await mkdir(join(dir, "asset-manifest.json.tmp"));

    const error = await execFileAsync(process.execPath, [
      join(dir, "scripts/gen-og.mjs"),
    ]).then(
      () => null,
      (e) => e
    );
    return {
      error,
      png: await readFile(join(dir, "public/og-default.png"), "utf8"),
      manifest: await readFile(join(dir, "asset-manifest.json"), "utf8"),
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("マニフェストが不正なら既存の PNG とマニフェストを残す (#485)", async () => {
  const { error, png, manifest } = await generate({ initialManifest: "{" });
  assert.match(error.stderr, /不正な JSON/);
  assert.equal(png, "previous");
  assert.equal(manifest, "{");
});

test("マニフェストの書き込みに失敗したら PNG を戻す (#487)", async () => {
  const { error, png, manifest } = await generate({
    initialManifest: "{}",
    blockManifestTmp: true,
  });
  assert.match(error.stderr, /EISDIR/);
  assert.equal(png, "previous");
  assert.equal(manifest, "{}");
});
