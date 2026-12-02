// gen-how-to-play-video.mjs の回帰テスト (#481)。
// 実際のスクリプトを一時ディレクトリへ複製し、npx / ffmpeg を偽コマンドに差し替えて実行する。
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import {
  chmod,
  cp,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const root = resolve(fileURLToPath(import.meta.url), "../..");
const execFileAsync = promisify(execFile);

// 最後の引数（npx は -o の値、ffmpeg は poster）へ出力する。
// EDIT_STYLE があれば MP4 の出力直後（WebM の前）に素材を書き換える。
const FAKE_COMMAND = `#!/usr/bin/env node
const fs = require("node:fs");
const out = process.argv.at(-1);
fs.writeFileSync(out, "rendered");
if (process.env.EDIT_STYLE && out.endsWith(".mp4")) {
  fs.appendFileSync(process.env.EDIT_STYLE, "body { opacity: 0.5; }");
}
`;

async function generate({ editDuringRender }) {
  const dir = await mkdtemp(join(tmpdir(), "gen-video-"));
  try {
    for (const path of [
      "scripts/gen-how-to-play-video.mjs",
      "scripts/asset-manifest.mjs",
      "video/how-to-play",
      "pnpm-lock.yaml",
    ]) {
      await cp(join(root, path), join(dir, path), { recursive: true });
    }
    await mkdir(join(dir, "public/videos"), { recursive: true });
    await mkdir(join(dir, "bin"));
    for (const name of ["npx", "ffmpeg"]) {
      await writeFile(join(dir, "bin", name), FAKE_COMMAND);
      await chmod(join(dir, "bin", name), 0o755);
    }
    await writeFile(join(dir, "asset-manifest.json"), "{}");
    const error = await execFileAsync(
      process.execPath,
      [join(dir, "scripts/gen-how-to-play-video.mjs")],
      {
        env: {
          ...process.env,
          PATH: `${join(dir, "bin")}${delimiter}${process.env.PATH}`,
          EDIT_STYLE: editDuringRender
            ? join(dir, "video/how-to-play/style.css")
            : "",
        },
      }
    ).then(
      () => null,
      (e) => e
    );
    const manifest = await readFile(join(dir, "asset-manifest.json"), "utf8");
    return { error, manifest: JSON.parse(manifest) };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("素材が変わらなければ記録する", async () => {
  const { error, manifest } = await generate({ editDuringRender: false });
  assert.equal(error, null);
  assert.ok(manifest["how-to-play-video"].source_hash);
});

test("MP4 と WebM の間で素材が変わったら記録を拒否する (#481)", async () => {
  const { error, manifest } = await generate({ editDuringRender: true });
  assert.match(error.stderr, /生成中にソースが変更された/);
  assert.deepEqual(manifest, {});
});
