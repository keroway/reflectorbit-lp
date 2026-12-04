// gen-how-to-play-video.mjs の回帰テスト (#481)。
// 実際のスクリプトを一時ディレクトリへ複製し、npx / ffmpeg を偽コマンドに差し替えて実行する。
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import {
  chmod,
  cp,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";

const root = resolve(fileURLToPath(import.meta.url), "../..");
const execFileAsync = promisify(execFile);

// 最後の引数（npx は -o の値、ffmpeg は poster）へ出力する。
// EDIT_STYLE があれば MP4 の出力直後（WebM の前）に素材を書き換える。
const FAKE_COMMAND = `#!/usr/bin/env node
const fs = require("node:fs");
const out = process.argv.at(-1);
fs.writeFileSync(out, "rendered");
if (process.env.FAIL_ON && out.endsWith(process.env.FAIL_ON)) process.exit(1);
if (process.env.EDIT_STYLE && out.endsWith(".mp4")) {
  fs.appendFileSync(process.env.EDIT_STYLE, "body { opacity: 0.5; }");
}
`;

// 公開用パスの WebM への rename だけを失敗させる (#487)。
const FAIL_WEBM_RENAME = `
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
const rename = fs.promises.rename;
fs.promises.rename = async (from, to) => {
  if (to.endsWith("how-to-play.webm")) throw new Error("EACCES: injected");
  return rename(from, to);
};
syncBuiltinESMExports();
`;

const OUTPUTS = [
  "how-to-play.mp4",
  "how-to-play.webm",
  "how-to-play-poster.jpg",
];
const PREVIOUS = ["previous", "previous", "previous"];

async function generate({
  editDuringRender = false,
  failOn = "",
  initialManifest = "{}",
  failWebmRename = false,
  blockManifestTmp = false,
}) {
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
    for (const name of OUTPUTS) {
      await writeFile(join(dir, "public/videos", name), "previous");
    }
    await mkdir(join(dir, "bin"));
    for (const name of ["npx", "ffmpeg"]) {
      await writeFile(join(dir, "bin", name), FAKE_COMMAND);
      await chmod(join(dir, "bin", name), 0o755);
    }
    await writeFile(join(dir, "asset-manifest.json"), initialManifest);
    if (blockManifestTmp) await mkdir(join(dir, "asset-manifest.json.tmp"));
    const preload = [];
    if (failWebmRename) {
      await writeFile(join(dir, "fail-rename.mjs"), FAIL_WEBM_RENAME);
      preload.push(
        "--import",
        pathToFileURL(join(dir, "fail-rename.mjs")).href
      );
    }
    const error = await execFileAsync(
      process.execPath,
      [...preload, join(dir, "scripts/gen-how-to-play-video.mjs")],
      {
        env: {
          ...process.env,
          PATH: `${join(dir, "bin")}${delimiter}${process.env.PATH}`,
          FAIL_ON: failOn,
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
    const outputs = await Promise.all(
      OUTPUTS.map((name) => readFile(join(dir, "public/videos", name), "utf8"))
    );
    const leftovers = (await readdir(dir)).filter((n) =>
      n.startsWith(".how-to-play-tmp-")
    );
    return { error, manifest, outputs, leftovers };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("素材が変わらなければ記録する", async () => {
  const { error, manifest, outputs, leftovers } = await generate({});
  assert.equal(error, null);
  assert.deepEqual(outputs, ["rendered", "rendered", "rendered"]);
  assert.deepEqual(leftovers, []);
  assert.ok(JSON.parse(manifest)["how-to-play-video"].source_hash);
});

test("マニフェストが不正なら既存の生成物とマニフェストを残す (#485)", async () => {
  const { error, manifest, outputs, leftovers } = await generate({
    initialManifest: "{",
  });
  assert.match(error.stderr, /不正な JSON/);
  assert.equal(manifest, "{");
  assert.deepEqual(outputs, PREVIOUS);
  assert.deepEqual(leftovers, []);
});

test("MP4 と WebM の間で素材が変わったら記録を拒否する (#481)", async () => {
  const { error, manifest, outputs } = await generate({
    editDuringRender: true,
  });
  assert.match(error.stderr, /生成中にソースが変更された/);
  assert.equal(manifest, "{}");
  assert.deepEqual(outputs, PREVIOUS);
});

for (const [step, options] of [
  ["WebM の反映", { failWebmRename: true }],
  ["マニフェストの書き込み", { blockManifestTmp: true }],
]) {
  test(`${step}に失敗したら既存の生成物とマニフェストを戻す (#487)`, async () => {
    const { error, manifest, outputs, leftovers } = await generate(options);
    assert.match(error.stderr, /EACCES: injected|EISDIR/);
    assert.deepEqual(outputs, PREVIOUS);
    assert.equal(manifest, "{}");
    assert.deepEqual(leftovers, []);
  });
}

for (const [step, failOn] of [
  ["WebM 生成", ".webm"],
  ["ポスター抽出", ".jpg"],
]) {
  test(`${step}に失敗したら既存の生成物とマニフェストを残す (#483)`, async () => {
    const { error, manifest, outputs, leftovers } = await generate({ failOn });
    assert.ok(error);
    assert.deepEqual(outputs, PREVIOUS);
    assert.equal(manifest, "{}");
    assert.deepEqual(leftovers, []);
  });
}
