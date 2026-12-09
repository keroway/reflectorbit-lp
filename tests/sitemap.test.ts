import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import config from "../astro.config.mjs";

// robots.txt の Sitemap 行は手書きで、実体の sitemap は astro.config.mjs の site と
// @astrojs/sitemap から生成される。両者が乖離しても気付けるよう整合を検証する (#527)。

const site = config.site;

function sitemapLines(robots: string): string[] {
  return robots
    .split(/\r?\n/)
    .map((line) => line.match(/^Sitemap:\s*(\S+)\s*$/i)?.[1])
    .filter((url): url is string => Boolean(url));
}

function locs(xml: string): string[] {
  return [...xml.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/g)].map((m) => m[1]);
}

test("robots.txt の Sitemap 行は astro.config の site 配下の sitemap-index.xml を指す", () => {
  expect(site).toBeTruthy();
  const expected = new URL("/sitemap-index.xml", site).href;
  expect(sitemapLines(readFileSync("public/robots.txt", "utf8"))).toEqual([
    expected,
  ]);
});

test("sitemap-index.xml が参照する sitemap はすべて 200 で、トップページの canonical を含む", async ({
  request,
}) => {
  const indexResponse = await request.get("/sitemap-index.xml");
  expect(indexResponse.status()).toBe(200);

  const sitemapUrls = locs(await indexResponse.text());
  expect(sitemapUrls.length).toBeGreaterThan(0);

  const html = await (await request.get("/")).text();
  const canonical = html.match(
    /<link[^>]*rel="canonical"[^>]*href="([^"]+)"/
  )?.[1];
  expect(canonical).toBeTruthy();

  const pageUrls: string[] = [];
  for (const url of sitemapUrls) {
    // index 内の参照先も site の origin でなければならない。
    expect(new URL(url).origin, url).toBe(new URL(site as string).origin);
    // preview は別オリジンで配信されるため、パスだけを取り出して取得する。
    const response = await request.get(new URL(url).pathname);
    expect(response.status(), url).toBe(200);
    pageUrls.push(...locs(await response.text()));
  }

  expect(pageUrls).toContain(canonical);
  for (const url of pageUrls) {
    expect(url.startsWith(`${new URL(site as string).origin}/`), url).toBe(
      true
    );
    // 404 ページ等、noindex のものは sitemap に載せない。
    expect(new URL(url).pathname, url).not.toMatch(/404/);
  }
});
