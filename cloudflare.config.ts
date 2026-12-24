// Cloudflare Workers Static Assets の設定。手順は docs/development.md の「デプロイ」。
// 配信ディレクトリはここではなく cf の引数（cf deploy dist）で指定する。
import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "reflectorbit-lp",
    compatibilityDate: "2026-12-01",
    // 公開先は独自ドメインだけにする。
    workersDev: false,
    previewUrls: false,
    domains: ["reflectorbit.keroway.com"],
    assets: { notFoundHandling: "404-page" },
  },
});
