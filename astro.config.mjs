// @ts-check
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "astro/config";

// 独自ドメイン (reflectorbit.keroway.com) のルートで静的配信するため、
// GitHub Pages 系の `base` サブパスは不要。site だけ設定して canonical / OGP / sitemap を生成する。
// 注: reflectorbit-play.keroway.com はゲーム本体のプレイ URL。LP とは別の Worker で配信している。
export default defineConfig({
  site: "https://reflectorbit.keroway.com",
  integrations: [sitemap()],
  server: {
    host: "127.0.0.1",
    port: 4321,
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
