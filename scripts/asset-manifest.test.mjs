// asset-manifest.mjs の readManifest / updateManifest の回帰テスト (#280)。
// 実行: node --test scripts/asset-manifest.test.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, win32 } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  assertInstalledVersion,
  computeOutputHashes,
  computeSourceHash,
  findMismatchedOutputs,
  readManifest,
  resolveDependencyVersions,
  toPosixPath,
  updateManifest,
} from "./asset-manifest.mjs";

async function withTempManifest(fn) {
  const dir = await mkdtemp(join(tmpdir(), "asset-manifest-"));
  try {
    await fn(join(dir, "asset-manifest.json"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("ファイルが無ければ新規作成として空オブジェクトを返す", async () => {
  await withTempManifest(async (path) => {
    assert.deepEqual(await readManifest(path), {});
    await updateManifest("og", path);
    assert.deepEqual(Object.keys(JSON.parse(await readFile(path, "utf8"))), [
      "og",
    ]);
  });
});

test("更新しても他キーを保持する", async () => {
  await withTempManifest(async (path) => {
    const other = { source_hash: "abc", generated_at: "2026-01-01T00:00:00Z" };
    await writeFile(path, JSON.stringify({ "how-to-play-video": other }));
    await updateManifest("og", path);
    const result = JSON.parse(await readFile(path, "utf8"));
    assert.deepEqual(result["how-to-play-video"], other);
    assert.ok(result.og.source_hash);
  });
});

test("異なるキーを同時に更新しても両方の記録が残る (#476)", async () => {
  await withTempManifest(async (path) => {
    const old = { source_hash: "old", output_hashes: {} };
    await writeFile(
      path,
      JSON.stringify({ og: old, "how-to-play-video": old })
    );
    await Promise.all([
      updateManifest("og", path),
      updateManifest("how-to-play-video", path),
    ]);
    const result = JSON.parse(await readFile(path, "utf8"));
    for (const key of ["og", "how-to-play-video"]) {
      assert.equal(result[key].source_hash, await computeSourceHash(key));
      assert.deepEqual(
        result[key].output_hashes,
        await computeOutputHashes(key)
      );
    }
  });
});

test("ロックが残っていれば停止し、マニフェストもロックも変えない (#476)", async () => {
  await withTempManifest(async (path) => {
    await writeFile(path, "{}");
    await writeFile(`${path}.lock`, "999\n");
    await assert.rejects(
      updateManifest("og", path, { lockTimeoutMs: 100 }),
      /取得できません/
    );
    assert.equal(await readFile(path, "utf8"), "{}");
    assert.equal(await readFile(`${path}.lock`, "utf8"), "999\n");
  });
});

test("生成開始後にソースが変わっていれば記録を拒否する (#479)", async () => {
  await withTempManifest(async (path) => {
    await writeFile(path, "{}");
    await assert.rejects(
      updateManifest("og", path, { expectedSourceHash: "before-change" }),
      /生成中にソースが変更された/
    );
    assert.equal(await readFile(path, "utf8"), "{}");
    await updateManifest("og", path, {
      expectedSourceHash: await computeSourceHash("og"),
    });
    assert.ok((await readManifest(path)).og.source_hash);
  });
});

test("不正 JSON のときは停止し、ファイルを書き換えない", async () => {
  await withTempManifest(async (path) => {
    const broken = '{"how-to-play-video": {';
    await writeFile(path, broken);
    await assert.rejects(updateManifest("og", path), /不正な JSON/);
    assert.equal(await readFile(path, "utf8"), broken);
  });
});

test("トップレベルが非オブジェクトの JSON は拒否し、ファイルを書き換えない", async () => {
  for (const content of ["[]", "null", "42", '"text"']) {
    await withTempManifest(async (path) => {
      await writeFile(path, content);
      await assert.rejects(
        updateManifest("og", path),
        /JSON オブジェクトではありません/
      );
      assert.equal(await readFile(path, "utf8"), content);
    });
  }
});

test("ENOENT 以外の読み込み失敗（ディレクトリ等）は停止する", async () => {
  await withTempManifest(async (path) => {
    const dir = join(path, "..");
    await assert.rejects(readManifest(dir), /読み込めません/);
  });
});

const lock = (
  sharp,
  hyperframes,
  extra = "",
  rootSharp = sharp
) => `lockfileVersion: '9.0'

importers:

  .:
    devDependencies:
      hyperframes:
        specifier: ${hyperframes}
        version: ${hyperframes}(@types/node@24.0.0)
      sharp:
        specifier: ^0.35.4
        version: ${rootSharp}(@types/node@24.0.0)

packages:

  '@img/sharp-linux-x64@${sharp}':
    cpu: [x64]

  hyperframes@${hyperframes}:
    engines: {node: '>=22'}

  sharp@${sharp}:
    engines: {node: '>=20'}
${extra}
snapshots:

  sharp@${sharp}(@types/node@24.0.0):
    dependencies: {}
`;

async function hashWithLock(key, text) {
  const dir = await mkdtemp(join(tmpdir(), "asset-lock-"));
  try {
    const path = join(dir, "pnpm-lock.yaml");
    await writeFile(path, text);
    return await computeSourceHash(key, path);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("ルート importer の解決バージョンを取り出す（peer 付きサフィックスは除く）", () => {
  assert.deepEqual(
    resolveDependencyVersions(lock("0.35.5", "0.8.1"), ["sharp"]),
    ["root:sharp@0.35.5\n"]
  );
});

test("インストール済みの版が lockfile の解決値と違えば例外にする (#495)", () => {
  assert.doesNotThrow(() =>
    assertInstalledVersion(lock("0.35.5", "0.8.1"), "sharp", "0.35.5")
  );
  assert.throws(
    () =>
      assertInstalledVersion(
        lock("0.35.5", "0.8.1", "", "0.35.6"),
        "sharp",
        "0.35.5"
      ),
    /0\.35\.5.*0\.35\.6.*frozen-lockfile/s
  );
});

test("CRLF の lockfile でも LF と同じ解決バージョンを返す (#454)", () => {
  const lf = lock("0.35.5", "0.8.1");
  const crlf = lf.replaceAll("\n", "\r\n");
  assert.deepEqual(
    resolveDependencyVersions(crlf, ["sharp"]),
    resolveDependencyVersions(lf, ["sharp"])
  );
});

test("pnpm 12 の環境用ドキュメント（pnpm のみの importer）が先頭にあっても読める", () => {
  const env = `lockfileVersion: '9.0'

importers:

  .:
    packageManagerDependencies:
      pnpm:
        specifier: 12.22.0
        version: 12.22.0

packages:

  pnpm@12.22.0:
    engines: {node: '>=22'}

snapshots:

  pnpm@12.22.0: {}
---
`;
  assert.deepEqual(
    resolveDependencyVersions(env + lock("0.35.5", "0.8.1"), ["sharp"]),
    ["root:sharp@0.35.5\n"]
  );
});

test("依存が lockfile に無ければ例外にする", () => {
  assert.throws(
    () => resolveDependencyVersions("packages:\n", ["sharp"]),
    /ルート importer に sharp の解決バージョンがありません/
  );
});

test("生成ツールのバージョンが変わるとそのキーのハッシュだけ変わる (#366)", async () => {
  const base = lock("0.35.5", "0.8.1");
  const sharpUp = lock("0.35.6", "0.8.1");
  const hyperUp = lock("0.35.5", "0.8.2");
  assert.notEqual(
    await hashWithLock("og", base),
    await hashWithLock("og", sharpUp)
  );
  assert.equal(
    await hashWithLock("og", base),
    await hashWithLock("og", hyperUp)
  );
  assert.notEqual(
    await hashWithLock("how-to-play-video", base),
    await hashWithLock("how-to-play-video", hyperUp)
  );
  assert.equal(
    await hashWithLock("how-to-play-video", base),
    await hashWithLock("how-to-play-video", sharpUp)
  );
});

test("無関係な依存の追加・更新ではハッシュが変わらない (#366)", async () => {
  const extra = "\n  other@9.9.9:\n    engines: {node: '>=20'}\n";
  assert.equal(
    await hashWithLock("og", lock("0.35.5", "0.8.1")),
    await hashWithLock("og", lock("0.35.5", "0.8.1", extra))
  );
});

test("複数バージョン共存時もルート importer の参照先が変わればハッシュが変わる (#406)", async () => {
  // packages には 0.35.4 / 0.35.5 の両方がある（集合は同じ）まま、ルートの参照先だけ切り替える
  const both = "\n  sharp@0.35.4:\n    engines: {node: '>=20'}\n";
  assert.notEqual(
    await hashWithLock("og", lock("0.35.5", "0.8.1", both, "0.35.5")),
    await hashWithLock("og", lock("0.35.5", "0.8.1", both, "0.35.4"))
  );
});

test("OS のローカル作業ファイルはソースハッシュに影響せず、実素材の追加は影響する (#494)", async () => {
  const dir = fileURLToPath(new URL("../video/how-to-play/", import.meta.url));
  const junk = join(dir, ".DS_Store");
  const real = join(dir, "__hash-probe.txt");
  const before = await computeSourceHash("how-to-play-video");
  try {
    await writeFile(junk, "local-only");
    assert.equal(await computeSourceHash("how-to-play-video"), before);
    await writeFile(real, "asset");
    assert.notEqual(await computeSourceHash("how-to-play-video"), before);
  } finally {
    await rm(junk, { force: true });
    await rm(real, { force: true });
  }
});

test("ハッシュ入力の相対パスは Windows 形式でも POSIX 形式と同じになる (#498)", () => {
  const winRel = win32.relative("C:\\repo", "C:\\repo\\scripts\\og\\a.svg");
  assert.equal(winRel, "scripts\\og\\a.svg");
  assert.equal(toPosixPath(winRel, win32.sep), "scripts/og/a.svg");
  assert.equal(toPosixPath("scripts/og/a.svg", "/"), "scripts/og/a.svg");
});

test("生成物が別の非空ファイルに置き換わると不一致として返す (#473)", async () => {
  const dir = await mkdtemp(join(tmpdir(), "asset-output-"));
  try {
    const output = "public/og-default.png";
    await mkdir(join(dir, "public"));
    await writeFile(join(dir, output), "generated");
    const recorded = await computeOutputHashes("og", dir);
    assert.deepEqual(await findMismatchedOutputs("og", recorded, dir), []);
    await writeFile(join(dir, output), "<svg>replaced</svg>");
    assert.deepEqual(await findMismatchedOutputs("og", recorded, dir), [
      output,
    ]);
    assert.deepEqual(await findMismatchedOutputs("og", undefined, dir), [
      output,
    ]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("CLI の update は拒否し、マニフェストを書き換えない (#489)", async () => {
  const manifest = new URL("../asset-manifest.json", import.meta.url);
  const before = await readFile(manifest, "utf8");
  const script = fileURLToPath(
    new URL("./asset-manifest.mjs", import.meta.url)
  );
  const result = spawnSync(process.execPath, [script, "update", "og"], {
    encoding: "utf8",
  });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /usage: .* verify/);
  assert.equal(await readFile(manifest, "utf8"), before);
});

test("無関係な推移依存として別バージョンが追加されてもハッシュは変わらない (#406)", async () => {
  const extraVersion = "\n  sharp@0.35.4:\n    engines: {node: '>=20'}\n";
  assert.equal(
    await hashWithLock("og", lock("0.35.5", "0.8.1")),
    await hashWithLock("og", lock("0.35.5", "0.8.1", extraVersion))
  );
});
