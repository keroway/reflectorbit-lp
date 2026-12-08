import { readFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { parseHeaders } from "../scripts/check-headers.mjs";
import { PLAY_URL } from "../src/consts";

// astro preview は public/_headers を適用しないため、本番 (Cloudflare Pages) の CSP を
// 文書レスポンスに付与して、ページ自身が必要とするソースが足りているかを確かめる (#519)。

type HeaderBlock = {
  path: string;
  directives: { key: string; value: string }[];
};

const blocks: HeaderBlock[] = parseHeaders(
  readFileSync("public/_headers", "utf8")
);
const csp = blocks
  .find((block) => block.path === "/*")
  ?.directives.find(
    (d) => d.key.toLowerCase() === "content-security-policy"
  )?.value;

type CspWindow = Window & { __cspViolations: string[] };

async function openWithCsp(page: Page, path: string) {
  if (!csp)
    throw new Error("public/_headers の /* ブロックに CSP がありません");

  await page.addInitScript(() => {
    const w = window as unknown as CspWindow;
    w.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (e) => {
      w.__cspViolations.push(`${e.effectiveDirective} ${e.blockedURI}`);
    });
  });
  // 試遊 iframe も pathname が "/" なので、自サイトのオリジンに限定する。
  const playOrigin = new URL(PLAY_URL).origin;
  await page.route(
    (url) => url.origin !== playOrigin && url.pathname === path,
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: { ...response.headers(), "content-security-policy": csp },
      });
    }
  );

  const response = await page.goto(path);
  expect(response?.headers()["content-security-policy"]).toBe(csp);
}

const violations = (page: Page) =>
  page.evaluate(() => (window as unknown as CspWindow).__cspViolations);

test("本番の CSP を適用してもトップページが違反なく動く (#519)", async ({
  page,
}) => {
  // 外部への実通信を避ける。frame-src の判定はリクエスト前なので代替応答でも効く。
  await page.route(`${new URL(PLAY_URL).origin}/**`, (route) =>
    route.fulfill({ contentType: "text/html", body: "<p>demo stub</p>" })
  );
  await openWithCsp(page, "/");

  // Layout の is:inline スクリプトと HowToPlay のスクリプトが実行されている
  await expect(page.locator("html")).toHaveClass(/\bjs\b/);
  const howTo = page.locator("video.how-to-play-video");
  await howTo.scrollIntoViewIfNeeded();
  await expect(howTo).toHaveAttribute("autoplay", "");
  await expect
    .poll(() => howTo.evaluate((el: HTMLVideoElement) => el.readyState))
    .toBeGreaterThan(0);

  // lazy 画像を読み込ませ、img-src の違反が出る機会を作る
  for (const img of await page.locator("img").all()) {
    await img.scrollIntoViewIfNeeded();
    await expect
      .poll(() => img.evaluate((el: HTMLImageElement) => el.naturalWidth))
      .toBeGreaterThan(0);
  }

  await page.locator("#trailer-play").click();
  const trailer = page.locator("#trailer-frame video");
  await expect
    .poll(() => trailer.evaluate((el: HTMLVideoElement) => el.readyState))
    .toBeGreaterThan(0);

  await page.locator("#demo-launch").click();
  await expect(
    page.frameLocator("#demo-frame iframe").getByText("demo stub")
  ).toBeVisible();

  expect(await violations(page)).toEqual([]);
});

test("本番の CSP を適用しても 404 ページが違反なく表示される (#519)", async ({
  page,
}) => {
  await openWithCsp(page, "/__nonexistent_path__/");

  await expect(page.locator("html")).toHaveClass(/\bjs\b/);
  await page.waitForLoadState("networkidle");
  expect(await violations(page)).toEqual([]);
});
