// HyperFrames (npx hyperframes) を使い、video/how-to-play/ の HTML/CSS コンポジションを
// public/videos/how-to-play.mp4 / .webm / -poster.jpg に書き出す。
// 出力はコミット対象。ローカルで `npm run video:howtoplay:gen` を実行して更新する運用で、
// Cloudflare Pages の `npm run build` では再生成しない（scripts/gen-og.mjs と同じ方針）。
//
// 前提: HyperFrames CLI の実行には Chrome と FFmpeg が必要
// （`npx hyperframes doctor` で確認できる）。webm は HyperFrames が `--format webm` で
// 直接書き出せるため、ffmpeg でのフォーマット変換は行わない（先頭フレームの poster 抽出にのみ
// ffmpeg を使う）。
// バージョンは package.json の devDependencies に固定した hyperframes を使う
// （`npx --no-install` でローカル依存のみ解決し、都度最新版を取得しないことで再生成結果の
// 再現性を担保する）。
import { execFileSync } from "node:child_process";
import { mkdtemp, rename, rm, stat } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { computeSourceHash, updateManifest } from "./asset-manifest.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const compositionDir = resolve(root, "video", "how-to-play");
const outDir = resolve(root, "public", "videos");
const mp4Path = resolve(outDir, "how-to-play.mp4");
const webmPath = resolve(outDir, "how-to-play.webm");
const posterPath = resolve(outDir, "how-to-play-poster.jpg");

function run(command, args) {
  console.log(`$ ${command} ${args.join(" ")}`);
  execFileSync(command, args, { stdio: "inherit" });
}

// 最初のレンダリング前のソースハッシュを控え、生成中に変わった場合は記録させない (#481)。
const sourceHash = await computeSourceHash("how-to-play-video");

// 3 点とも成功するまで公開用パスには触れない (#483)。
// rename を使えるよう同じファイルシステム上で、かつ public/ の外に作る（残っても配信されない）。
const tmpDir = await mkdtemp(resolve(root, ".how-to-play-tmp-"));
try {
  const outputs = [mp4Path, webmPath, posterPath].map((path) => ({
    path,
    tmp: join(tmpDir, basename(path)),
  }));
  const [mp4, webm, poster] = outputs;

  for (const [format, { tmp }] of [
    ["mp4", mp4],
    ["webm", webm],
  ]) {
    run("npx", [
      "--no-install",
      "hyperframes",
      "render",
      compositionDir,
      "--format",
      format,
      "-o",
      tmp,
    ]);
  }
  run("ffmpeg", [
    "-y",
    "-i",
    mp4.tmp,
    "-frames:v",
    "1",
    "-q:v",
    "3",
    poster.tmp,
  ]);

  // 反映の途中で失敗しないよう、全出力と素材を先に検証する。
  for (const { tmp } of outputs) {
    if ((await stat(tmp)).size === 0) {
      throw new Error(`生成物が空です: ${basename(tmp)}`);
    }
  }
  if ((await computeSourceHash("how-to-play-video")) !== sourceHash) {
    throw new Error(
      "how-to-play-video: 生成中にソースが変更されたため記録しません。pnpm run video:howtoplay:gen を再実行してください"
    );
  }
  for (const { tmp, path } of outputs) {
    await rename(tmp, path);
  }
} finally {
  await rm(tmpDir, { recursive: true, force: true });
}

console.log(`wrote ${mp4Path}`);
console.log(`wrote ${webmPath}`);
console.log(`wrote ${posterPath}`);
// ソース一式のハッシュを記録し、CI の asset-drift(再生成ではなくハッシュ照合)が
// 「ソース編集後に生成コマンドが実行されたか」を環境非依存に検証できるようにする (#185)
await updateManifest("how-to-play-video", undefined, {
  expectedSourceHash: sourceHash,
});
