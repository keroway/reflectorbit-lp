import { expect, test } from "@playwright/test";
import {
  DOWNLOAD_AVAILABLE,
  DOWNLOAD_URL,
  SOURCE_AVAILABLE,
} from "../src/consts";

test("トップページが HTTP 200 を返す", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
});

test("主要セクションが存在する", async ({ page }) => {
  await page.goto("/");

  await expect(page.locator("section#top")).toBeVisible();
  await expect(page.locator("section#concept")).toBeVisible();
  await expect(page.locator("section#trailer")).toBeVisible();
  await expect(page.locator("section#screenshots")).toBeVisible();
  await expect(page.locator("section#how-to-play")).toBeVisible();
  await expect(page.locator("section#demo")).toBeVisible();
  await expect(page.locator("section#download")).toBeVisible();
  await expect(page.locator("footer")).toBeVisible();
});

test("Concept セクションの箇条書きは docs/copy.md と同期した 10 件・各項目のキーワードを保持する", async ({
  page,
}) => {
  // 実装 (Concept.astro の <li>) は docs/copy.md の文言を手で複製しており、
  // 構造的な同期チェックが無い(#77 で乖離が長期間気付かれなかった実績あり)。
  // 件数と代表キーワードを固定し、docs/copy.md との乖離を検知する。
  await page.goto("/");

  const items = page.locator("section#concept li");
  await expect(items).toHaveCount(10);

  const text = (await items.allTextContents()).join("\n");
  for (const keyword of [
    "Space/Shift で半径",
    "味方色（緑）に変色",
    "内周ほど高スコア",
    "PERFECT REFLECT",
    "Heavy",
    "Stage / Endless / Daily",
    "Shield カラー（EMBER / AURORA / SOLAR）",
    "Core HP",
    "Stage 10 の先も続く",
    "Boss",
    "発射予告の色と軌道で見分けて",
    "日付ベースの共通シード",
    "同日プレイヤー同士の「今日の記録」",
    '"!! BOSS !!" HUD',
  ]) {
    expect(text).toContain(keyword);
  }
});

test("How to Play 操作表とタップ/ホールド補足は docs/copy.md の文言と同期している (#410)", async ({
  page,
}) => {
  // 期待値は consts.ts を import せず docs/copy.md の表から直書きする。
  // 実装側だけが変わると落ちる(#202 と同種の乖離を CI で検知する)。
  await page.goto("/");

  const rows = page.locator("section#how-to-play table tr");
  await expect(rows).toHaveCount(7);

  const expected = [
    [
      "← / →（押しっぱなし）",
      "Shield を反時計 / 時計回りに回転（手動操作・離すと停止）",
    ],
    ["Space（押しっぱなし）", "軌道半径を縮小（内周へ）"],
    ["Shift（押しっぱなし）", "軌道半径を拡大（外周へ）"],
    ["P", "ポーズ / 再開"],
    ["F2", "プレイ中に反射予告ラインの表示を切り替える"],
    [
      "↑ / ↓",
      "タイトルメニューを選択（Space/Enter で決定。MODE & DIFFICULTY では Easy/Normal/Hard の難易度を切替）",
    ],
    [
      "R",
      "GAME OVER で同じモード・難易度のまま即リトライ（Space はタイトルへ戻る）",
    ],
  ];
  for (const [i, [key, desc]] of expected.entries()) {
    await expect(rows.nth(i).locator("th")).toHaveText(key);
    await expect(rows.nth(i).locator("td")).toHaveText(desc);
  }

  const supplement = await page
    .locator("section#how-to-play li")
    .first()
    .textContent();
  expect(supplement).toContain("0.15 秒未満");
  expect(supplement).toContain("±48px ダッシュ");

  const section = await page.locator("section#how-to-play").textContent();
  expect(section).toContain(
    "「MODE & DIFFICULTY」では ←/→ で Stage / Endless / Daily のモードを選べる"
  );
  expect(section).toContain("SETTINGS の KEY BINDINGS で変更できる");
  expect(section).toContain(
    "3 枚から 1 枚を選ぶ（全 9 種、1 ランで最大 5 枚）"
  );
});

test("Download セクションは docs/copy.md の 3 OS 分のファイル名を表示する (#410)", async ({
  page,
}) => {
  await page.goto("/");

  const items = page.locator("section#download li");
  await expect(items).toHaveCount(3);

  const expected = [
    ["Linux (x86_64)", "reflectorbit-linux-x86_64"],
    ["macOS (Apple Silicon)", "reflectorbit-macos-aarch64"],
    ["Windows (x86_64)", "reflectorbit-windows-x86_64.exe"],
  ];
  for (const [i, [os, file]] of expected.entries()) {
    await expect(items.nth(i)).toContainText(os);
    await expect(items.nth(i)).toContainText(file);
  }
});

test("Trailer / Screenshots / PlayableDemo / Download 注記は docs/copy.md の文言と同期している (#529)", async ({
  page,
}) => {
  // 期待値は src から import せず docs/copy.md から直書きする (#410 と同じ方針)。
  await page.goto("/");

  const trailer = page.locator("section#trailer");
  await expect(trailer.locator("h2")).toHaveText("トレーラー");
  await expect(trailer).toContainText(
    "反射して攻撃する軌道アクションを、プレイ画面のダイジェストで。"
  );
  await expect(trailer).toContainText("クリックしてトレーラーを再生");
  await expect(trailer).toContainText("※ 音声なし・ループ再生");

  const shots = page.locator("section#screenshots");
  await expect(shots.locator("h2")).toHaveText("実際の画面");
  const captions = shots.locator("figcaption");
  await expect(captions).toHaveText([
    "タイトル画面",
    "プレイ中—STAGE / LEFT / COMBO / RISK と Core HP",
    "GAME OVER—Core HP 0 で終了",
  ]);

  const demo = page.locator("section#demo");
  await expect(demo.locator("h2")).toHaveText("その場で試遊");
  await expect(demo).toContainText(
    "ブラウザ版をその場で起動。読み込みは「起動」を押したときだけ走るので、モバイルや低速回線でも軽い。"
  );
  await expect(demo).toContainText("クリックして試遊を起動");
  await expect(demo).toContainText(
    "←/→ で回転、Space/Shift で半径 / Web 版はタッチも対応"
  );
  await expect(demo).toContainText(
    "うまく動かない場合はブラウザ版を別タブで開く。"
  );

  const download = page.locator("section#download");
  await expect(download).toContainText(
    "配布バイナリは未署名のため初回起動時に OS 警告が出る場合がある（macOS: 右クリックで「開く」を選択 / Windows: 「詳細情報」→「実行」を選択）。"
  );
});

test("404 ページは docs/copy.md の文言と同期している (#529)", async ({
  page,
}) => {
  await page.goto("/404");

  await expect(page.locator("main")).toContainText("Error 404 — Off Orbit");
  await expect(page.locator("h1")).toHaveText("軌道を外れた");
  await expect(page.locator("main")).toContainText(
    "お探しのページは重力圏の外へ弾き飛ばされたようだ。 リンクが古いか、ページが移動した可能性があります。"
  );
  await expect(
    page.getByRole("link", { name: "↩ トップに戻る" })
  ).toHaveAttribute("href", "/");
  await expect(
    page.getByRole("link", { name: "▶ ブラウザで遊ぶ" })
  ).toHaveAttribute("href", "https://reflectorbit-play.keroway.com");
});

test("Trailer セクションはクリックまで video をロードしない（ファサード方式）", async ({
  page,
}) => {
  await page.goto("/");

  const section = page.locator("section#trailer");
  const playButton = section.locator("#trailer-play");
  await expect(playButton).toBeVisible();
  // クリック前は <video> 要素が存在しない = 動画ファイルはロードされない
  await expect(section.locator("video")).toHaveCount(0);

  await playButton.click();

  const video = section.locator("video");
  await expect(video).toHaveCount(1);
  await expect(video).toHaveAttribute("muted", "");
  await expect(video).toHaveAttribute("playsinline", "");
  await expect(video).toHaveAttribute("controls", "");
});

test("Trailer はクリック後に通常時はループし、reduce 時はループしない", async ({
  page,
}) => {
  await page.goto("/");

  const section = page.locator("section#trailer");
  await section.locator("#trailer-play").click();
  const video = section.locator("video");
  await expect(video).toHaveCount(1);
  expect(await video.evaluate((el: HTMLVideoElement) => el.loop)).toBe(true);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();

  await section.locator("#trailer-play").click();
  await expect(video).toHaveCount(1);
  expect(await video.evaluate((el: HTMLVideoElement) => el.loop)).toBe(false);
});

test("Trailer は再生開始後に reduce へ変わるとループを止めて停止する", async ({
  page,
}) => {
  // ローカルのプレビューでは動画素材が無く media error で video が除去されるため、
  // error リスナー登録を無効化し、play / pause は呼び出しだけ記録する。
  await page.addInitScript(() => {
    const w = window as unknown as { __pauseCalls: number };
    w.__pauseCalls = 0;
    const original = HTMLVideoElement.prototype.addEventListener;
    HTMLVideoElement.prototype.addEventListener = function (
      this: HTMLVideoElement,
      type: string,
      ...rest: unknown[]
    ) {
      if (type === "error") return;
      return (original as (...args: unknown[]) => void).call(
        this,
        type,
        ...rest
      );
    } as typeof original;
    HTMLMediaElement.prototype.play = () => Promise.resolve();
    HTMLMediaElement.prototype.pause = function (this: HTMLMediaElement) {
      if (this.closest("#trailer-frame")) w.__pauseCalls += 1;
    };
  });
  await page.goto("/");

  const section = page.locator("section#trailer");
  await section.locator("#trailer-play").click();
  const video = section.locator("video");
  await expect(video).toHaveCount(1);
  expect(await video.evaluate((el: HTMLVideoElement) => el.loop)).toBe(true);

  // ページ再読込なしで設定だけを切り替える
  await page.emulateMedia({ reducedMotion: "reduce" });

  await expect
    .poll(() => video.evaluate((el: HTMLVideoElement) => el.loop))
    .toBe(false);
  expect(
    await page.evaluate(
      () => (window as unknown as { __pauseCalls: number }).__pauseCalls
    )
  ).toBe(1);
});

test("Trailer の再生に失敗すると失敗表示と再試行導線が出る", async ({
  page,
}) => {
  await page.goto("/");

  const section = page.locator("section#trailer");
  const playButton = section.locator("#trailer-play");

  await playButton.click();

  const video = section.locator("video");
  await expect(video).toHaveCount(1);

  // 実ブラウザの media error 発火タイミングは環境依存で不安定なため、
  // video.play() reject / <video> の error イベントに反応する実装側のハンドラを
  // 合成イベントで決定論的に検証する。
  await video.evaluate((el: HTMLVideoElement) =>
    el.dispatchEvent(new Event("error"))
  );

  const errorPanel = section.locator("#trailer-error");
  await expect(errorPanel).toBeVisible();
  await expect(section.locator("#trailer-retry")).toBeVisible();
  await expect(errorPanel.locator('a[href="#screenshots"]')).toBeVisible();
  await expect(playButton).toBeHidden();
  await expect(video).toHaveCount(0);

  await section.locator("#trailer-retry").click();

  await expect(errorPanel).toBeHidden();
  await expect(section.locator("video")).toHaveCount(1);
});

test("Trailer は旧 video の遅延 play() reject で再試行後の video を消さない", async ({
  page,
}) => {
  // play() の reject を任意のタイミングで起こせるようにする（#319）。
  await page.addInitScript(() => {
    const rejecters: Array<(reason: unknown) => void> = [];
    (window as unknown as { __rejectPlay: (i: number) => void }).__rejectPlay =
      (i) => rejecters[i]?.(new Error("late reject"));
    HTMLMediaElement.prototype.play = () =>
      new Promise<void>((_, reject) => {
        rejecters.push(reject);
      });
  });
  await page.goto("/");

  const section = page.locator("section#trailer");
  await section.locator("#trailer-play").click();
  const video = section.locator("video");
  await expect(video).toHaveCount(1);

  await video.evaluate((el: HTMLVideoElement) =>
    el.dispatchEvent(new Event("error"))
  );
  const errorPanel = section.locator("#trailer-error");
  await expect(errorPanel).toBeVisible();

  await section.locator("#trailer-retry").click();
  await expect(video).toHaveCount(1);
  await expect(errorPanel).toBeHidden();

  // 最初の再生試行の Promise が遅れて reject する。
  await page.evaluate(() =>
    (window as unknown as { __rejectPlay: (i: number) => void }).__rejectPlay(0)
  );
  // microtask を流してから状態を確認する。
  await page.evaluate(() => new Promise((r) => setTimeout(r, 50)));

  await expect(video).toHaveCount(1);
  await expect(errorPanel).toBeHidden();
});

test("Trailer は再生 Promise の保留中に reduce へ変わっても AbortError で video を消さない", async ({
  page,
}) => {
  // pause() が保留中の play() を AbortError で reject する実ブラウザの挙動を再現する（#360）。
  await page.addInitScript(() => {
    let rejectPlay: ((reason: unknown) => void) | undefined;
    HTMLMediaElement.prototype.play = () =>
      new Promise<void>((_, reject) => {
        rejectPlay = reject;
      });
    HTMLMediaElement.prototype.pause = () => {
      rejectPlay?.(new DOMException("interrupted by pause", "AbortError"));
    };
    const original = HTMLVideoElement.prototype.addEventListener;
    HTMLVideoElement.prototype.addEventListener = function (
      this: HTMLVideoElement,
      type: string,
      ...rest: unknown[]
    ) {
      if (type === "error") return;
      return (original as (...args: unknown[]) => void).call(
        this,
        type,
        ...rest
      );
    } as typeof original;
  });
  await page.goto("/");

  const section = page.locator("section#trailer");
  await section.locator("#trailer-play").click();
  const video = section.locator("video");
  await expect(video).toHaveCount(1);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect
    .poll(() => video.evaluate((el: HTMLVideoElement) => el.loop))
    .toBe(false);
  // microtask を流してから状態を確認する。
  await page.evaluate(() => new Promise((r) => setTimeout(r, 50)));

  await expect(video).toHaveCount(1);
  await expect(section.locator("#trailer-error")).toBeHidden();
});

test("Trailer は reduce 切替後の旧 play() の遅延 NotSupportedError で停止済み video を消さない", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __rejectPlay?: (r: unknown) => void };
    HTMLMediaElement.prototype.play = () =>
      new Promise<void>((_, reject) => {
        w.__rejectPlay = reject;
      });
    HTMLMediaElement.prototype.pause = () => {};
    const original = HTMLVideoElement.prototype.addEventListener;
    HTMLVideoElement.prototype.addEventListener = function (
      this: HTMLVideoElement,
      type: string,
      ...rest: unknown[]
    ) {
      if (type === "error") return;
      return (original as (...args: unknown[]) => void).call(
        this,
        type,
        ...rest
      );
    } as typeof original;
  });
  await page.goto("/");

  const section = page.locator("section#trailer");
  await section.locator("#trailer-play").click();
  const video = section.locator("video");
  await expect(video).toHaveCount(1);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect
    .poll(() => video.evaluate((el: HTMLVideoElement) => el.loop))
    .toBe(false);

  await page.evaluate(() => {
    const w = window as unknown as { __rejectPlay?: (r: unknown) => void };
    w.__rejectPlay?.(new DOMException("not supported", "NotSupportedError"));
  });
  await page.evaluate(() => new Promise((r) => setTimeout(r, 50)));

  await expect(video).toHaveCount(1);
  await expect(section.locator("#trailer-error")).toBeHidden();
});

test("Playable Demo セクションはクリックまで iframe をロードしない（ファサード方式）", async ({
  page,
}) => {
  await page.goto("/");

  const section = page.locator("section#demo");
  const launchButton = section.locator("#demo-launch");
  await expect(launchButton).toBeVisible();
  // クリック前は <iframe> 要素が存在しない = 埋め込みはロードされない
  await expect(section.locator("iframe")).toHaveCount(0);

  // 外部ゲーム URL へ実通信せず、読み込み中の状態を決定論的に保つため保留する。
  const playUrl = await section
    .locator("#demo-frame")
    .getAttribute("data-play-url");
  expect(playUrl).toBeTruthy();
  await page.route(playUrl ?? "", async (_route) => {
    await new Promise(() => {});
  });

  await launchButton.click();

  const iframe = section.locator("iframe");
  await expect(iframe).toHaveCount(1);

  // #demo-loading は iframe より前面（z-index）にあり、隠れない
  const loading = section.locator("#demo-loading");
  const loadingZIndex = await loading.evaluate(
    (el) => getComputedStyle(el).zIndex
  );
  const iframeZIndex = await iframe.evaluate(
    (el) => getComputedStyle(el).zIndex
  );
  expect(Number(loadingZIndex)).toBeGreaterThan(Number(iframeZIndex));
});

for (const target of [
  { name: "Trailer", link: "#trailer-play", media: "#trailer-frame video" },
  { name: "PlayableDemo", link: "#demo-launch", media: "#demo-frame iframe" },
]) {
  test(`${target.name} の起動リンクは修飾キー付きクリックをページ内起動に変えず、通常クリックは変える (#472)`, async ({
    page,
  }) => {
    await page.goto("/");
    // 外部への実遷移・実通信を避けるため document の bubble で defaultPrevented を記録してから打ち消す
    const result = await page.evaluate(
      ({ link, media }) => {
        const el = document.querySelector(link) as HTMLElement;
        let seen = false;
        const onClick = (e: Event) => {
          seen = e.defaultPrevented;
          e.preventDefault();
        };
        document.addEventListener("click", onClick);
        const out: Record<string, { prevented: boolean; media: number }> = {};
        for (const mod of ["ctrlKey", "metaKey", "shiftKey", "altKey"]) {
          el.dispatchEvent(
            new MouseEvent("click", {
              bubbles: true,
              cancelable: true,
              [mod]: true,
            })
          );
          out[mod] = {
            prevented: seen,
            media: document.querySelectorAll(media).length,
          };
        }
        el.dispatchEvent(
          new MouseEvent("click", { bubbles: true, cancelable: true })
        );
        out.plain = {
          prevented: seen,
          media: document.querySelectorAll(media).length,
        };
        document.removeEventListener("click", onClick);
        return out;
      },
      { link: target.link, media: target.media }
    );
    for (const mod of ["ctrlKey", "metaKey", "shiftKey", "altKey"]) {
      expect(result[mod]).toEqual({ prevented: false, media: 0 });
    }
    expect(result.plain.prevented).toBe(true);
    expect(result.plain.media).toBe(1);
  });
}

test("PlayableDemo の iframe 読み込みに失敗すると失敗表示と再試行導線が出る", async ({
  page,
}) => {
  await page.goto("/");

  const section = page.locator("section#demo");
  const launchButton = section.locator("#demo-launch");
  const playUrl = await section
    .locator("#demo-frame")
    .getAttribute("data-play-url");
  expect(playUrl).toBeTruthy();
  // 外部ゲーム URL へ実通信せず、実 load が合成 error より先に状態を変えないよう保留する。
  await page.route(playUrl ?? "", async (_route) => {
    await new Promise(() => {});
  });

  await launchButton.click();

  const iframe = section.locator("iframe");
  await expect(iframe).toHaveCount(1);

  // error イベントは iframe 自体のエラー（ネットワーク到達不能等）でのみ発火し、
  // X-Frame-Options / CSP frame-ancestors によるブロック時は load が発火する
  // （issue #219 で実測済み、その場合は下の別テストを参照）。
  // ここではハンドラ自体の分岐ロジックを合成イベントで決定論的に検証する。
  await iframe.evaluate((el: HTMLIFrameElement) =>
    el.dispatchEvent(new Event("error"))
  );

  const errorPanel = section.locator("#demo-error");
  await expect(errorPanel).toBeVisible();
  await expect(section.locator("#demo-retry")).toBeVisible();
  await expect(
    errorPanel.getByRole("link", { name: "別タブで開く" })
  ).toBeVisible();
  await expect(launchButton).toBeHidden();
  await expect(section.locator("iframe")).toHaveCount(0);

  await section.locator("#demo-retry").click();

  await expect(errorPanel).toBeHidden();
  await expect(section.locator("iframe")).toHaveCount(1);
});

test("PlayableDemo は旧 iframe の遅延 load で再試行後の読み込み表示を消さない", async ({
  page,
}) => {
  await page.goto("/");

  const section = page.locator("section#demo");
  const playUrl = await section
    .locator("#demo-frame")
    .getAttribute("data-play-url");
  expect(playUrl).toBeTruthy();
  // 実ネットワークの load が先に表示を消さないよう、読み込みを止める。
  await page.route(playUrl ?? "", async (_route) => {
    await new Promise(() => {});
  });

  await section.locator("#demo-launch").click();
  const iframe = section.locator("iframe");
  await expect(iframe).toHaveCount(1);

  // 旧 iframe の参照を保持したまま error → 再試行する（#335）。
  const oldIframe = await iframe.elementHandle();
  await iframe.evaluate((el: HTMLIFrameElement) =>
    el.dispatchEvent(new Event("error"))
  );
  await section.locator("#demo-retry").click();
  await expect(iframe).toHaveCount(1);

  const loading = section.locator("#demo-loading");
  await expect(loading).toBeVisible();

  // 旧 iframe の load が遅れて届いても、現在の読み込み表示は維持される。
  await oldIframe?.evaluate((el) => el.dispatchEvent(new Event("load")));
  await expect(loading).toBeVisible();

  // 現 iframe の load でのみ消える。
  await iframe.evaluate((el: HTMLIFrameElement) =>
    el.dispatchEvent(new Event("load"))
  );
  await expect(loading).toBeHidden();
});

for (const via of ["起動", "再試行"] as const) {
  for (const movedAway of [false, true]) {
    test(`PlayableDemo は${via}後の load で${movedAway ? "移動済みのフォーカスを奪わない" : "iframe へフォーカスを移す"} (#515)`, async ({
      page,
    }) => {
      await page.goto("/");

      const section = page.locator("section#demo");
      const playUrl = await section
        .locator("#demo-frame")
        .getAttribute("data-play-url");
      expect(playUrl).toBeTruthy();
      // 実通信を止め、load は合成イベントで任意のタイミングに起こす。
      await page.route(playUrl ?? "", async (_route) => {
        await new Promise(() => {});
      });

      await section.locator("#demo-launch").focus();
      await page.keyboard.press("Enter");
      const iframe = section.locator("iframe");
      await expect(iframe).toHaveCount(1);

      if (via === "再試行") {
        await iframe.evaluate((el: HTMLIFrameElement) =>
          el.dispatchEvent(new Event("error"))
        );
        await section.locator("#demo-retry").focus();
        await page.keyboard.press("Enter");
        await expect(iframe).toHaveCount(1);
      }

      const other = section.getByRole("link", {
        name: "ブラウザ版を別タブで開く",
      });
      if (movedAway) await other.focus();
      await iframe.evaluate((el: HTMLIFrameElement) =>
        el.dispatchEvent(new Event("load"))
      );

      await expect(movedAway ? other : iframe).toBeFocused();
    });
  }
}

test("PlayableDemo: X-Frame-Options: DENY で埋め込み先がブロックされると load が発火する(error ではない、既知の限界)", async ({
  page,
}) => {
  // 実ブラウザ(Chromium)の実測: X-Frame-Options / CSP frame-ancestors によるブロックは
  // load を発火し、error は発火しない（issue #219）。このテストはその事実を固定し、
  // 将来の実装がこの限界を前提としたまま壊れないようにするための回帰テスト。
  // 検出できない旨は docs/development.md にも記録している。
  await page.route("https://reflectorbit-play.keroway.com/**", (route) =>
    route.fulfill({
      status: 200,
      headers: { "X-Frame-Options": "DENY", "content-type": "text/html" },
      body: "<html><body>blocked</body></html>",
    })
  );

  await page.addInitScript(() => {
    (window as unknown as { __iframeEvent: string | null }).__iframeEvent =
      null;
    const origAppendChild = Node.prototype.appendChild;
    Node.prototype.appendChild = function <T extends Node>(child: T): T {
      if (child instanceof HTMLIFrameElement) {
        const w = window as unknown as { __iframeEvent: string | null };
        child.addEventListener("load", () => {
          if (w.__iframeEvent === null) w.__iframeEvent = "load";
        });
        child.addEventListener("error", () => {
          if (w.__iframeEvent === null) w.__iframeEvent = "error";
        });
      }
      return origAppendChild.call(this, child) as T;
    };
  });

  await page.goto("/");
  await page.locator("section#demo #demo-launch").click();

  const result = await page.waitForFunction(
    () => (window as unknown as { __iframeEvent: string | null }).__iframeEvent,
    { timeout: 5000 }
  );
  expect(await result.jsonValue()).toBe("load");
});

test("SiteNav の各リンクをクリックすると対象セクションへ遷移する", async ({
  page,
}) => {
  await page.goto("/");

  const targets = [
    { label: "Concept", id: "concept" },
    { label: "Trailer", id: "trailer" },
    { label: "Screenshots", id: "screenshots" },
    { label: "How to Play", id: "how-to-play" },
    { label: "Playable Demo", id: "demo" },
    { label: "Download", id: "download" },
  ];

  const nav = page.locator('nav[aria-label="サイト内ナビゲーション"]');
  for (const { label, id } of targets) {
    const link = nav.getByRole("link", { name: label, exact: true });
    await expect(link).toHaveAttribute("href", `#${id}`);
    await link.click();
    await expect(page).toHaveURL(new RegExp(`#${id}$`));
    await expect(page.locator(`section#${id}`)).toBeInViewport();
  }
});

test("PlayableDemo の常設フォールバックリンクは起動前から表示され PLAY_URL を指す", async ({
  page,
}) => {
  await page.goto("/");

  const section = page.locator("section#demo");
  // 起動前（iframe ロード前）から存在すること
  await expect(section.locator("iframe")).toHaveCount(0);

  const fallbackLink = section.getByRole("link", {
    name: "ブラウザ版を別タブで開く",
  });
  await expect(fallbackLink).toBeVisible();
  await expect(fallbackLink).toHaveAttribute("target", "_blank");
  await expect(fallbackLink).toHaveAttribute("rel", "noopener");

  const frameEl = section.locator("#demo-frame");
  const playUrl = await frameEl.getAttribute("data-play-url");
  expect(playUrl).toBeTruthy();
  await expect(fallbackLink).toHaveAttribute("href", playUrl ?? "");
});

test("PlayableDemo は iframe の読み込みが 8 秒経っても完了しない場合、遅延フォールバックに切り替わる", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/");

  const section = page.locator("section#demo");
  const frameEl = section.locator("#demo-frame");
  const playUrl = await frameEl.getAttribute("data-play-url");
  expect(playUrl).toBeTruthy();

  // iframe のドキュメント読み込みを止め、load イベントを発火させない
  await page.route(playUrl ?? "", async (_route) => {
    // レスポンスを返さないまま握り続け、load が完了しない状態を模す
    await new Promise(() => {});
  });

  await section.locator("#demo-launch").click();

  const loading = section.locator("#demo-loading");
  await expect(loading).toBeVisible();
  await expect(loading.getByRole("link", { name: "別タブで開く" })).toHaveCount(
    0
  );

  await page.clock.fastForward(8000);

  const fallbackLink = loading.getByRole("link", { name: "別タブで開く" });
  await expect(fallbackLink).toBeVisible();
  await expect(fallbackLink).toHaveAttribute("href", playUrl ?? "");
  await expect(fallbackLink).toHaveAttribute("target", "_blank");
});

test("How to Play セクションに図解動画が表示される", async ({ page }) => {
  await page.goto("/");

  const video = page.locator("section#how-to-play video.how-to-play-video");
  await expect(video).toBeVisible();
  await expect(video).toHaveAttribute("muted", "");
  await expect(video).toHaveAttribute("loop", "");
  await expect(video).toHaveAttribute(
    "poster",
    "/videos/how-to-play-poster.jpg"
  );
});

test("How to Play 図解動画の再生に失敗すると失敗表示と再試行導線が出る", async ({
  page,
}) => {
  await page.goto("/");

  const section = page.locator("section#how-to-play");
  const video = section.locator("video.how-to-play-video");
  await expect(video).toBeVisible();

  // 実ブラウザの media error 発火タイミングは環境依存で不安定なため、
  // video.play() reject / <video> の error イベントに反応する実装側のハンドラを
  // 合成イベントで決定論的に検証する。
  await video.evaluate((el: HTMLVideoElement) =>
    el.dispatchEvent(new Event("error"))
  );

  const errorPanel = section.locator("#how-to-play-error");
  await expect(errorPanel).toBeVisible();
  await expect(section.locator("#how-to-play-retry")).toBeVisible();
  await expect(errorPanel.locator('a[href="#how-to-play"]')).toBeVisible();
  // poster を維持する方針のため video 要素自体は残す
  await expect(video).toHaveCount(1);

  await section.locator("#how-to-play-retry").click();

  await expect(errorPanel).toBeHidden();
});

for (const [rejection, expectError] of [
  ["NotAllowedError", false],
  ["AbortError", false],
  ["NotSupportedError", true],
] as const) {
  test(`How to Play 図解動画の play() が ${rejection} で拒否されたとき失敗表示は ${expectError ? "出る" : "出ない"}`, async ({
    page,
  }) => {
    await page.addInitScript((name) => {
      HTMLMediaElement.prototype.play = () =>
        Promise.reject(new DOMException("rejected", name));
    }, rejection);
    await page.goto("/");

    const section = page.locator("section#how-to-play");
    const video = section.locator("video.how-to-play-video");
    await expect(video).toBeVisible();
    // 手動再生できるよう controls は常に残る
    await expect(video).toHaveAttribute("controls", "");

    const errorPanel = section.locator("#how-to-play-error");
    if (expectError) {
      await expect(errorPanel).toBeVisible();
      await section.locator("#how-to-play-retry").click();
      // 再試行でも同じ理由で拒否されれば再び表示される
      await expect(errorPanel).toBeVisible();
    } else {
      await expect(errorPanel).toBeHidden();
    }
  });
}

test("How to Play 再試行が成功した後に古い play() が拒否されても失敗表示を再表示しない", async ({
  page,
}) => {
  // 1 回目は保留 Promise（後で拒否）、2 回目以降は成功を返す
  await page.addInitScript(() => {
    let calls = 0;
    HTMLMediaElement.prototype.play = () => {
      calls += 1;
      if (calls === 1) {
        return new Promise<void>((_, reject) => {
          (
            window as unknown as { rejectFirstPlay: () => void }
          ).rejectFirstPlay = () =>
            reject(new DOMException("late", "NotSupportedError"));
        });
      }
      return Promise.resolve();
    };
  });
  await page.goto("/");

  const section = page.locator("section#how-to-play");
  const video = section.locator("video.how-to-play-video");
  await expect(video).toBeVisible();

  await video.evaluate((el: HTMLVideoElement) =>
    el.dispatchEvent(new Event("error"))
  );
  const errorPanel = section.locator("#how-to-play-error");
  await expect(errorPanel).toBeVisible();

  await section.locator("#how-to-play-retry").click();
  await expect(errorPanel).toBeHidden();

  await page.evaluate(() =>
    (window as unknown as { rejectFirstPlay: () => void }).rejectFirstPlay()
  );
  // 拒否の microtask を消化させてから、失敗表示が戻っていないことを確認する
  await page.evaluate(() => new Promise((r) => setTimeout(r, 50)));
  await expect(errorPanel).toBeHidden();
});

test("How to Play reduced-motion 切替後に旧 play() が拒否されても失敗表示を出さない (#367)", async ({
  page,
}) => {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = () =>
      new Promise<void>((_, reject) => {
        (window as unknown as { rejectFirstPlay: () => void }).rejectFirstPlay =
          () => reject(new DOMException("late", "NotSupportedError"));
      });
  });
  await page.goto("/");

  const section = page.locator("section#how-to-play");
  await expect(section.locator("video.how-to-play-video")).toBeVisible();
  const errorPanel = section.locator("#how-to-play-error");
  await expect(errorPanel).toBeHidden();

  await page.emulateMedia({ reducedMotion: "reduce" });
  // change イベントの反映 (autoplay 属性の除去) を待ってから旧 play() を拒否する
  await expect(section.locator("video.how-to-play-video")).not.toHaveAttribute(
    "autoplay",
    ""
  );
  await page.evaluate(() =>
    (window as unknown as { rejectFirstPlay: () => void }).rejectFirstPlay()
  );
  await page.evaluate(() => new Promise((r) => setTimeout(r, 50)));
  await expect(errorPanel).toBeHidden();
});

test("How to Play 再試行はメディア読み込みを load() で再実行してから再生する (#340)", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as { calls: string[] };
    w.calls = [];
    const origLoad = HTMLMediaElement.prototype.load;
    HTMLMediaElement.prototype.load = function () {
      w.calls.push("load");
      return origLoad.call(this);
    };
    HTMLMediaElement.prototype.play = () => {
      w.calls.push("play");
      return Promise.resolve();
    };
  });
  await page.goto("/");

  const section = page.locator("section#how-to-play");
  const video = section.locator("video.how-to-play-video");
  await expect(video).toBeVisible();

  await video.evaluate((el: HTMLVideoElement) =>
    el.dispatchEvent(new Event("error"))
  );
  const errorPanel = section.locator("#how-to-play-error");
  await expect(errorPanel).toBeVisible();

  await page.evaluate(
    () => ((window as unknown as { calls: string[] }).calls.length = 0)
  );
  await section.locator("#how-to-play-retry").click();
  await expect(errorPanel).toBeHidden();

  const calls = await page.evaluate(
    () => (window as unknown as { calls: string[] }).calls
  );
  expect(calls).toEqual(["load", "play"]);
});

// 合成イベントではなく実リクエストを失敗させる。source 子要素の読み込み失敗は
// <video> ではなく各 <source> に error が発火する (#514)。
for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`How to Play の動画が全て取得できないと失敗表示が出る (${reducedMotion}, #514)`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await page.route(/\/videos\/how-to-play\.(webm|mp4)$/, (route) =>
      route.abort()
    );
    await page.goto("/");

    const section = page.locator("section#how-to-play");
    const video = section.locator("video.how-to-play-video");
    await video.scrollIntoViewIfNeeded();
    // reduce 時は自動再生しないので、ネイティブ controls 相当の手動再生をする
    if (reducedMotion === "reduce") {
      await video.evaluate((el: HTMLVideoElement) => {
        el.play().catch(() => {});
      });
    }

    const errorPanel = section.locator("#how-to-play-error");
    await expect(errorPanel).toBeVisible();

    // 再試行後の読み込み失敗も同じように表示される
    await section.locator("#how-to-play-retry").click();
    await expect(errorPanel).toBeVisible();
  });

  test(`Trailer の動画が全て取得できないと失敗表示が出る (${reducedMotion}, #514)`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion });
    await page.route(/\/videos\/trailer\.(webm|mp4)$/, (route) =>
      route.abort()
    );
    await page.goto("/");

    const section = page.locator("section#trailer");
    await section.locator("#trailer-play").click();

    const errorPanel = section.locator("#trailer-error");
    await expect(errorPanel).toBeVisible();
    await expect(section.locator("video")).toHaveCount(0);

    await section.locator("#trailer-retry").click();
    await expect(errorPanel).toBeVisible();
    await expect(section.locator("video")).toHaveCount(0);
  });
}

test("Trailer はキーボードでの再生・再試行・失敗でフォーカスを引き継ぐ (#520)", async ({
  page,
}) => {
  // 実際の再生結果に左右されないよう、失敗は合成イベントで起こす。
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = () => Promise.resolve();
  });
  await page.goto("/");

  const section = page.locator("section#trailer");
  const video = section.locator("video");
  const retry = section.locator("#trailer-retry");
  const fail = () =>
    video.evaluate((el: HTMLVideoElement) =>
      el.dispatchEvent(new Event("error"))
    );

  await section.locator("#trailer-play").focus();
  await page.keyboard.press("Enter");
  await expect(video).toBeFocused();

  await fail();
  await expect(retry).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(video).toBeFocused();

  // 利用者が別の要素へ移動していたら、失敗してもフォーカスを奪わない
  const other = section.locator('p > a[href="#screenshots"]');
  await other.focus();
  await fail();
  await expect(retry).toBeVisible();
  await expect(other).toBeFocused();
});

test("How to Play はキーボードでの再試行・失敗でフォーカスを引き継ぐ (#520)", async ({
  page,
}) => {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = () => Promise.resolve();
  });
  await page.goto("/");

  const section = page.locator("section#how-to-play");
  const video = section.locator("video.how-to-play-video");
  const retry = section.locator("#how-to-play-retry");
  const fail = () =>
    video.evaluate((el: HTMLVideoElement) =>
      el.dispatchEvent(new Event("error"))
    );

  await fail();
  await retry.focus();
  await page.keyboard.press("Enter");
  await expect(video).toBeFocused();

  // video にフォーカスがある状態の失敗では、パネルの再試行ボタンへ移す
  await fail();
  await expect(retry).toBeFocused();

  const other = page.locator('section#trailer p > a[href="#screenshots"]');
  await other.focus();
  await fail();
  await expect(other).toBeFocused();
});

test("How to Play はスクリプト実行前に全 source が失敗していても失敗表示を出す (#514)", async ({
  page,
}) => {
  // error イベントを取り逃した状態を networkState の差し替えで再現する
  await page.addInitScript(() => {
    Object.defineProperty(HTMLMediaElement.prototype, "networkState", {
      get: () => HTMLMediaElement.NETWORK_NO_SOURCE,
    });
  });
  await page.goto("/");

  await expect(
    page.locator("section#how-to-play #how-to-play-error")
  ).toBeVisible();
});

test("prefers-reduced-motion: reduce では図解動画の自動再生・ループが止まる", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");

  const video = page.locator("section#how-to-play video.how-to-play-video");
  await expect(video).toBeVisible();
  await expect(video).toHaveAttribute("controls", "");
  await expect(video).not.toHaveAttribute("autoplay", "");
  await expect(video).not.toHaveAttribute("loop", "");
});

test.describe("JavaScript 無効", () => {
  test.use({ javaScriptEnabled: false });

  test("reduced-motion: reduce では図解動画に loop が付かず controls で手動再生できる", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    const video = page.locator("section#how-to-play video.how-to-play-video");
    await expect(video).toHaveAttribute("controls", "");
    await expect(video).not.toHaveAttribute("loop", "");
  });

  test("reduced-motion: reduce では Hero 背景に SMIL で動く要素が表示されない (#532)", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");

    const animated = page.locator(
      ".hero-svg :has(> animate, > animateTransform)"
    );
    expect(await animated.count()).toBeGreaterThan(0);
    for (const el of await animated.all()) {
      await expect(el).toHaveCSS("display", "none");
    }
    // 動かない軌道の楕円は残る
    await expect(page.locator(".hero-svg ellipse").first()).not.toHaveCSS(
      "display",
      "none"
    );
  });

  test("reduced-motion の指定が無ければ Hero 背景の動く要素は表示される (#532)", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");

    await expect(
      page.locator(".hero-svg circle.hero-orbiter").first()
    ).not.toHaveCSS("display", "none");
  });

  test("トレーラー再生・試遊起動は動作しないボタンではなく動画・ブラウザ版へのリンクになる", async ({
    page,
  }) => {
    await page.goto("/");

    const trailer = page.locator("section#trailer #trailer-play");
    await expect(trailer).toHaveAttribute("href", "/videos/trailer.mp4");
    expect(await trailer.evaluate((el) => el.tagName)).toBe("A");

    const demo = page.locator("section#demo #demo-launch");
    const playUrl = await page
      .locator("section#demo #demo-frame")
      .getAttribute("data-play-url");
    await expect(demo).toHaveAttribute("href", playUrl ?? "");
    await expect(demo).toHaveAttribute("target", "_blank");
    await expect(demo).toHaveAttribute("rel", "noopener");
  });
});

test("prefers-reduced-motion: reduce では Hero 背景 SVG の SMIL アニメーションが止まる", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");

  const paused = await page.evaluate(() => {
    const svg = document.querySelector<SVGSVGElement>(".hero-svg");
    return svg?.animationsPaused();
  });
  expect(paused).toBe(true);
});

test("通常時は Hero 背景 SVG の SMIL アニメーションが再生されている", async ({
  page,
}) => {
  await page.goto("/");

  const paused = await page.evaluate(() => {
    const svg = document.querySelector<SVGSVGElement>(".hero-svg");
    return svg?.animationsPaused();
  });
  expect(paused).toBe(false);
});

test("Hero の周回する円は回転中心から離れており、時刻を変えると表示位置が動く", async ({
  page,
}) => {
  await page.goto("/");

  const result = await page.evaluate(() => {
    const svg = document.querySelector<SVGSVGElement>(".hero-svg");
    if (!svg) return null;
    svg.pauseAnimations();
    const circles = Array.from(
      svg.querySelectorAll<SVGCircleElement>("circle.hero-orbiter")
    );
    const center = (c: SVGCircleElement) => {
      const r = c.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    };
    svg.setCurrentTime(0);
    const before = circles.map(center);
    svg.setCurrentTime(2);
    const after = circles.map(center);
    return {
      count: circles.length,
      moved: before.map((b, i) =>
        Math.hypot(b.x - after[i].x, b.y - after[i].y)
      ),
    };
  });
  expect(result?.count).toBe(3);
  for (const d of result?.moved ?? []) expect(d).toBeGreaterThan(1);
});

test("Hero SVG の SMIL は keyTimes が 0 で始まり 1 で終わり values と個数が一致する", async ({
  page,
}) => {
  await page.goto("/");

  const broken = await page.evaluate(() =>
    Array.from(
      document.querySelectorAll(".hero-svg [keyTimes], .hero-svg [keytimes]")
    )
      .map((el) => {
        const times = (el.getAttribute("keyTimes") ?? "").split(";");
        const values = (el.getAttribute("values") ?? "").split(";");
        return {
          attr: el.getAttribute("attributeName"),
          first: times[0].trim(),
          last: times[times.length - 1].trim(),
          sameLength: times.length === values.length,
        };
      })
      .filter((a) => a.first !== "0" || a.last !== "1" || !a.sameLength)
  );
  expect(broken).toEqual([]);
});

test("存在しないパスは HTTP 404 を返し、検索エンジン向けメタデータを含まない", async ({
  page,
}) => {
  const response = await page.goto("/__nonexistent_path__/");
  expect(response?.status()).toBe(404);

  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex, nofollow"
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(
    0
  );
});

test("トップページは VideoGame の JSON-LD を保持する", async ({ page }) => {
  await page.goto("/");

  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(
    1
  );
});

test("@mobile 320px 幅でページが横スクロールしない", async ({ page }) => {
  await page.goto("/");

  const { scrollWidth, clientWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);

  // 見出しが見切れずビューポート内に収まっていること
  const box = await page.locator("section#top h1").boundingBox();
  if (box === null) {
    throw new Error("Hero見出しの boundingBox が取得できませんでした");
  }
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(clientWidth);
});

// ─────────── public 配下のアセット参照 (#509) ───────────
//
// asset-manifest は src 側の参照文字列を読まないため、パスの打ち間違いや
// 改名漏れはここで検知する。期待パスは直書きせず、ページから集めて取得する。

test("ページが参照する画像・動画はすべて取得できる (#509)", async ({
  page,
}) => {
  await page.goto("/");

  const refs = await page.evaluate(() => {
    const attrs = (selector: string, name: string) =>
      Array.from(document.querySelectorAll(selector), (el) =>
        el.getAttribute(name)
      );
    // Trailer の <video> はクリックで生成される。media error で除去される前に
    // 属性を読めるよう、クリックと収集を同じ evaluate 内で行う。
    document.querySelector<HTMLElement>("#trailer-play")?.click();
    return [
      ...attrs("img", "src"),
      ...attrs("video", "poster"),
      ...attrs("video source", "src"),
      ...attrs('link[rel="icon"]', "href"),
      // og:image / twitter:image は本番の絶対 URL なのでパス部分だけを使う
      ...attrs(
        'meta[property="og:image"], meta[name="twitter:image"]',
        "content"
      ).map((url) => url && new URL(url).pathname),
    ];
  });

  const paths = [...new Set(refs)];
  // 収集漏れで空振りしないよう件数を固定する（アセットを増減したら更新する）:
  // スクリーンショット 3 / poster 2 / 動画 source 4 / favicon 1 / OGP 1
  expect(paths).toHaveLength(11);

  const contentTypes: Record<string, string> = {
    jpg: "image/jpeg",
    mp4: "video/mp4",
    png: "image/png",
    svg: "image/svg+xml",
    webm: "video/webm",
  };
  for (const path of paths) {
    const response = await page.request.get(path ?? "");
    expect.soft(response.status(), `${path} の status`).toBe(200);
    expect
      .soft(response.headers()["content-type"], `${path} の content-type`)
      .toContain(contentTypes[path?.split(".").pop() ?? ""]);
  }
});

// ─────────── プレイ導線のリンク先 (#508) ───────────
//
// 期待値は consts.ts の PLAY_URL を import せず docs/copy.md から直書きする。
// 定数側の誤変更も検知するため。

test("Hero とフッターのプレイ導線はブラウザ版 URL を指す (#508)", async ({
  page,
}) => {
  await page.goto("/");

  await expect(
    page
      .locator("section#top")
      .getByRole("link", { name: "ブラウザで今すぐプレイ" })
  ).toHaveAttribute("href", "https://reflectorbit-play.keroway.com");
  await expect(
    page.locator("footer").getByRole("link", { name: "ブラウザで遊ぶ" })
  ).toHaveAttribute("href", "https://reflectorbit-play.keroway.com");
});

test("404 ページの CTA はトップとブラウザ版 URL を指す (#508)", async ({
  page,
}) => {
  await page.goto("/__nonexistent_path__/");

  const main = page.locator("main");
  await expect(
    main.getByRole("link", { name: "トップに戻る" })
  ).toHaveAttribute("href", "/");
  await expect(
    main.getByRole("link", { name: "ブラウザで遊ぶ" })
  ).toHaveAttribute("href", "https://reflectorbit-play.keroway.com");
});

// ─────────── ソースリポジトリ公開ゲート (SOURCE_AVAILABLE) の不変条件 ───────────
//
// SOURCE_AVAILABLE は SiteFooter / Layout の sameAs にまたがる。
// 未公開側・公開側の両方を対で置く。フラグを倒した瞬間に、倒し忘れた箇所が
// 落ちて分かるようにするため。片側だけだと「倒したら全部 skip されて緑」に
// なり、検証していないのと同じになる。
//
// 注意: DOWNLOAD_URL は keroway/reflectorbit-releases（配布専用の公開ミラー）を指し、
// リポジトリ名が "reflectorbit" の前方一致になる。部分一致の contain チェックは
// ミラー URL を本体リポ URL と誤検知するため、href の完全一致で見ること。

test("本体ソース非公開の間、到達不能な本体リポ URL へリンクしない", async ({
  page,
}) => {
  test.skip(SOURCE_AVAILABLE, "公開後は本体リポ URL が載るのが正");
  await page.goto("/");

  await expect(
    page.locator("a[href='https://github.com/keroway/reflectorbit']")
  ).toHaveCount(0);

  const ld = JSON.parse(
    await page.locator('script[type="application/ld+json"]').innerText()
  );
  expect(ld.sameAs).toBeUndefined();
  expect(ld.author.url).toBe("https://github.com/keroway");
  expect(ld.publisher.url).toBe("https://github.com/keroway");
});

test("本体ソース公開後は本体リポへリンクし JSON-LD sameAs に含める", async ({
  page,
}) => {
  test.skip(!SOURCE_AVAILABLE, "非公開の間は載せないのが正");
  await page.goto("/");

  await expect(
    page.locator("a[href='https://github.com/keroway/reflectorbit']")
  ).not.toHaveCount(0);

  const ld = JSON.parse(
    await page.locator('script[type="application/ld+json"]').innerText()
  );
  expect(ld.sameAs).toEqual(["https://github.com/keroway/reflectorbit"]);
});

// ─────────── ダウンロード公開ゲート (DOWNLOAD_AVAILABLE) の不変条件 ───────────

test("ダウンロード未公開の間、ダウンロード CTA は disabled でリリース URL へリンクせず offers も出さない", async ({
  page,
}) => {
  test.skip(DOWNLOAD_AVAILABLE, "公開後はリンクが有効になるのが正");
  await page.goto("/");

  await expect(
    page.locator("section#download [aria-disabled='true']")
  ).toBeVisible();
  await expect(
    page.locator("section#top [aria-disabled='true']")
  ).toBeVisible();
  await expect(page.locator("a[href*='releases/latest']")).toHaveCount(0);

  const ld = JSON.parse(
    await page.locator('script[type="application/ld+json"]').innerText()
  );
  // 到達できない商品を InStock と主張しないこと。件数ではなく中身を見る。
  expect(ld.offers).toBeUndefined();
});

test("ダウンロード公開後はリリース URL へリンクし JSON-LD に InStock の offers を持つ", async ({
  page,
}) => {
  test.skip(!DOWNLOAD_AVAILABLE, "未公開の間は載せないのが正");
  await page.goto("/");

  // Hero と Download の両方を個別に検証する（片方だけ残っても通さない）
  await expect(
    page
      .locator("section#top")
      .getByRole("link", { name: "ネイティブ版をダウンロード" })
  ).toHaveAttribute("href", DOWNLOAD_URL);
  await expect(
    page
      .locator("section#download")
      .getByRole("link", { name: "最新リリースを見る" })
  ).toHaveAttribute("href", DOWNLOAD_URL);
  await expect(page.locator("[aria-disabled='true']")).toHaveCount(0);

  const ld = JSON.parse(
    await page.locator('script[type="application/ld+json"]').innerText()
  );
  expect(ld.offers).toMatchObject({
    availability: "https://schema.org/InStock",
    url: DOWNLOAD_URL,
  });
});
