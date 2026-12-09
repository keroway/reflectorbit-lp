import assert from "node:assert/strict";
import { test } from "node:test";
import {
  checkCss,
  checkSvgColors,
  checkThemeColorMeta,
  diffThemeTokens,
  parseDesignTokens,
  parsePaletteHex,
  parseThemeTokens,
} from "./check-video-colors.mjs";

test("SVG のパレット外 hex を検出し、コメントと url(#id) は無視する (#523)", () => {
  const palette = new Set(["adbdff"]);
  const svg = `<!-- #123456 --><stop stop-color="#e6faff"/><rect fill="url(#coreFill)"/><circle fill="#ADBDFF"/>`;
  assert.deepEqual(checkSvgColors(svg, palette), ["#e6faff"]);
});

test("@theme と design.md の不一致を検出する (#523)", () => {
  const css = "--color-rb-core: #adbdff; --color-rb-extra: #111111;";
  const md =
    "| Core | `#ADBDFF` | `--color-rb-core` | x |\n| S | `#FF33CC` | `--color-rb-shield` | x |\n| T | `#40FF94` | — | x |";
  const problems = diffThemeTokens(
    parseThemeTokens(css),
    parseDesignTokens(md)
  );
  assert.equal(problems.length, 2);
  assert.match(problems.join("\n"), /rb-shield.*@theme に無い/);
  assert.match(problems.join("\n"), /rb-extra.*design.md の表に無い/);
});

test("theme-color が --color-rb-bg と乖離したら検出する (#525)", () => {
  const tokens = parseThemeTokens("--color-rb-bg: #0a0a0f;");
  const ok = `{/* <meta name="theme-color" content="#111111" /> */}<meta name="theme-color" content="#0A0A0F" />`;
  assert.deepEqual(checkThemeColorMeta(ok, tokens), []);
  const bad = `<meta name="theme-color" content="#123456" />`;
  assert.equal(checkThemeColorMeta(bad, tokens).length, 1);
  assert.equal(
    checkThemeColorMeta("<meta charset='UTF-8' />", tokens).length,
    1
  );
  assert.equal(checkThemeColorMeta(ok, new Map()).length, 1);
});

const ALLOWED_HEX_SAMPLE = "adbdff"; // Core / Primary
const OFF_BRAND_RED = "ff0000";

test("6桁 hex のブランド外色を検出する", () => {
  assert.deepEqual(checkCss(`.probe { color: #${OFF_BRAND_RED}; }`), [
    `#${OFF_BRAND_RED}`,
  ]);
});

test("文字列末尾のエスケープされたバックスラッシュの後続宣言も検査する (#342)", () => {
  assert.deepEqual(
    checkCss(`.x { content: "\\\\"; color: #${OFF_BRAND_RED}; }`),
    [`#${OFF_BRAND_RED}`]
  );
});

test("セレクタ内のエスケープ引用符以降の宣言も検査する (#382)", () => {
  assert.deepEqual(
    checkCss(`.foo\\"bar { color: #${OFF_BRAND_RED}; } .later { color: red; }`),
    [`#${OFF_BRAND_RED}`, "red"]
  );
  assert.deepEqual(
    checkCss(`.foo\\'bar { color: #${OFF_BRAND_RED}; } .later { color: red; }`),
    [`#${OFF_BRAND_RED}`, "red"]
  );
});

test("ネストした属性セレクタの引用符内セミコロンで後続の色を見逃さない (#497)", () => {
  assert.deepEqual(
    checkCss(
      `.sample { &[data-mode=";"] { color: red; } } .next { background: #123456; }`
    ),
    ["#123456", "red"]
  );
  assert.deepEqual(
    checkCss(
      `.sample { color: #${OFF_BRAND_RED}; &[data-mode=";"] { color: red; } }`
    ),
    [`#${OFF_BRAND_RED}`, "red"]
  );
});

test("入力末尾で閉じられないブロックの宣言も検査する (#373)", () => {
  assert.deepEqual(checkCss(`.x { color: #${OFF_BRAND_RED};`), [
    `#${OFF_BRAND_RED}`,
  ]);
  assert.deepEqual(
    checkCss(`@media (min-width: 1px) { .x { color: #${OFF_BRAND_RED};`),
    [`#${OFF_BRAND_RED}`]
  );
  assert.deepEqual(checkCss(`.x { color: #${ALLOWED_HEX_SAMPLE};`), []);
});

test("4桁 hex (alpha付き) のブランド外色を検出する (#210)", () => {
  assert.deepEqual(checkCss(".probe { color: #f00f; }"), ["#f00f"]);
});

test("空白区切り rgb() のブランド外色を検出する (#210)", () => {
  assert.deepEqual(checkCss(".probe { color: rgb(255 0 0); }"), [
    "rgb(255 0 0)",
  ]);
});

test("hsl() のブランド外色を検出する (#210)", () => {
  assert.deepEqual(checkCss(".probe { color: hsl(0 100% 50%); }"), [
    "hsl(0 100% 50%)",
  ]);
});

test("カンマ区切り hsl() のブランド外色を検出する", () => {
  assert.deepEqual(checkCss(".probe { color: hsl(0, 100%, 50%); }"), [
    "hsl(0, 100%, 50%)",
  ]);
});

test("許可色 (6桁 hex) は成功として扱う", () => {
  assert.deepEqual(checkCss(`.probe { color: #${ALLOWED_HEX_SAMPLE}; }`), []);
});

test("許可色と同値の 4桁 hex は成功として扱う", () => {
  // #adbdff の各桁を複製すると再現できないため、単色の許可値 (#0a0a0f -> 000f 相当) で検証する。
  assert.deepEqual(checkCss(".probe { color: #cccf; }"), []);
});

test("許可色と同値の rgb() は成功として扱う", () => {
  assert.deepEqual(checkCss(".probe { color: rgb(173, 189, 255); }"), []);
  assert.deepEqual(checkCss(".probe { color: rgb(173 189 255); }"), []);
});

test("許可色と同値の hsl() は成功として扱う", () => {
  // #adbdff (173,189,255) 相当の hsl 値。
  assert.deepEqual(checkCss(".probe { color: hsl(228.28 100% 83.92%); }"), []);
});

test("コメント内の旧色コードは無視し、実際の宣言だけを検査する (#221)", () => {
  assert.deepEqual(
    checkCss(
      `/* previous color: #${OFF_BRAND_RED} */\n.probe { color: #${ALLOWED_HEX_SAMPLE}; }`
    ),
    []
  );
});

test("コメントと同じ色コードが実際の宣言にあれば検出する (#221)", () => {
  assert.deepEqual(
    checkCss(
      `/* previous color: #${OFF_BRAND_RED} */\n.probe { color: #${OFF_BRAND_RED}; }`
    ),
    [`#${OFF_BRAND_RED}`]
  );
});

test("パーセント表記 rgb() のブランド外色を検出する (#246)", () => {
  assert.deepEqual(checkCss(".probe { color: rgb(100% 0% 0%); }"), [
    "rgb(100% 0% 0%)",
  ]);
});

test("大文字関数名 RGB() のブランド外色を検出する (#246)", () => {
  assert.deepEqual(checkCss(".probe { color: RGB(255 0 0); }"), [
    "RGB(255 0 0)",
  ]);
});

test("色名 (red) のブランド外色を検出する (#246)", () => {
  assert.deepEqual(checkCss(".probe { color: red; }"), ["red"]);
});

test("turn 単位の hsl() のブランド外色を検出する (#246)", () => {
  assert.deepEqual(checkCss(".probe { color: hsl(0turn 100% 50%); }"), [
    "hsl(0turn 100% 50%)",
  ]);
});

test("rad / grad 単位の hsl() と指数表記 rgb() のブランド外色を検出する (#317)", () => {
  assert.deepEqual(checkCss(".probe { color: hsl(0rad 100% 50%); }"), [
    "hsl(0rad 100% 50%)",
  ]);
  assert.deepEqual(checkCss(".probe { color: hsl(0grad 100% 50%); }"), [
    "hsl(0grad 100% 50%)",
  ]);
  assert.deepEqual(checkCss(".probe { color: rgb(1e2 0 0); }"), [
    "rgb(1e2 0 0)",
  ]);
});

test("解釈できない rgb() / hsl() 構文は違反として拒否する (#317)", () => {
  assert.deepEqual(checkCss(".probe { color: rgb(from red r g b); }"), [
    "rgb(from red r g b)",
    "red",
  ]);
  assert.deepEqual(checkCss(".probe { color: hsl(none 100% 50%); }"), [
    "hsl(none 100% 50%)",
  ]);
});

test("rad / grad 単位の許可色 hsl() は成功として扱う (#317)", () => {
  // 228.28deg = 3.9843rad = 253.64grad。
  assert.deepEqual(
    checkCss(".probe { color: hsl(253.64grad 100% 83.92%); }"),
    []
  );
});

test("パーセント表記の許可色 rgb() は成功として扱う (#246)", () => {
  // #adbdff (173,189,255) 相当のパーセント値 (67.84%, 74.12%, 100%)。
  assert.deepEqual(checkCss(".probe { color: rgb(67.84% 74.12% 100%); }"), []);
});

test("符号付き・範囲外の rgb() は表示色へ補正して照合する (#499)", () => {
  assert.deepEqual(checkCss(".probe { color: rgb(+173 +189 +255); }"), []);
  assert.deepEqual(checkCss(".probe { color: rgb(173 189 300); }"), []);
  assert.deepEqual(checkCss(".probe { color: rgb(173, 189, 300); }"), []);
  assert.deepEqual(checkCss(".probe { color: rgb(+255 0 0); }"), [
    "rgb(+255 0 0)",
  ]);
  assert.deepEqual(checkCss(".probe { color: rgb(-5 0 0); }"), ["rgb(-5 0 0)"]);
});

test("クラス名の色名は誤検出しない (#248)", () => {
  assert.deepEqual(checkCss(`.red { color: #${ALLOWED_HEX_SAMPLE}; }`), []);
});

test("ID セレクタの hex は誤検出しない (#248)", () => {
  assert.deepEqual(checkCss(`#abc { color: #${ALLOWED_HEX_SAMPLE}; }`), []);
});

test("表示文字列中の色名は誤検出しない (#248)", () => {
  assert.deepEqual(
    checkCss(
      `.probe::before { content: "red"; color: #${ALLOWED_HEX_SAMPLE}; }`
    ),
    []
  );
});

test("エスケープ済み引用符を含む表示文字列中の色名は誤検出しない (#343)", () => {
  assert.deepEqual(
    checkCss(`.x { content: "say \\"red\\""; color: #${ALLOWED_HEX_SAMPLE}; }`),
    []
  );
  assert.deepEqual(
    checkCss(`.x { content: 'it\\'s red'; color: #${ALLOWED_HEX_SAMPLE}; }`),
    []
  );
  // 文字列の後ろにある実際の禁止色は引き続き検出する
  assert.equal(
    checkCss(`.x { content: "say \\"red\\""; color: red; }`).length,
    1
  );
});

test("画像 URL 中の色名は誤検出しない (#248)", () => {
  assert.deepEqual(
    checkCss('.probe { background-image: url("/images/black.svg"); }'),
    []
  );
});

test("クォート無し url() 中の色名も誤検出しない (#248)", () => {
  assert.deepEqual(
    checkCss(".probe { background-image: url(/images/black.svg); }"),
    []
  );
});

test("クォート無し url() 内の波括弧はブロック境界にならない (#414)", () => {
  assert.deepEqual(
    checkCss(".x { background-image: url(/images/icon.svg); color: red; }"),
    ["red"]
  );
  assert.deepEqual(
    checkCss(".x { background-image: url(/images/}.svg); color: red; }"),
    ["red"]
  );
  assert.deepEqual(
    checkCss(".x { background-image: url(/images/}.svg); color: #123456; }"),
    ["#123456"]
  );
  assert.deepEqual(
    checkCss('.x { background-image: url("/images/}.svg"); color: red; }'),
    ["red"]
  );
});

test("クォート無し url() 内の /* はコメント開始にならない (#416)", () => {
  assert.deepEqual(
    checkCss(".x { background-image: url(/images/*/icon.svg); color: red; }"),
    ["red"]
  );
  assert.deepEqual(
    checkCss(
      ".x { background-image: url(/images/*/icon.svg); color: #123456; }"
    ),
    ["#123456"]
  );
  assert.deepEqual(
    checkCss(
      ".x { background-image: url(/images/*/icon.svg); color: rgb(255 0 0); }"
    ),
    ["rgb(255 0 0)"]
  );
  assert.deepEqual(
    checkCss('.x { background-image: url("/images/*/icon.svg"); color: red; }'),
    ["red"]
  );
  assert.deepEqual(
    checkCss(
      ".x { /* color: red; */ background: url(/a/b.svg); color: #adbdff; }"
    ),
    []
  );
});

test("クォート無し url() 内の波括弧で囲まれた色名は誤検出しない (#414)", () => {
  assert.deepEqual(
    checkCss(
      ".x { background-image: url(/images/{red}.svg); color: #adbdff; }"
    ),
    []
  );
  assert.deepEqual(
    checkCss(
      '.x { background-image: url("/images/{red}.svg"); color: #adbdff; }'
    ),
    []
  );
});

test("文字列中の url( は後続の色宣言を読み飛ばさない (#364)", () => {
  assert.deepEqual(checkCss(".x { color: #123456; }"), ["#123456"]);
  assert.deepEqual(
    checkCss(
      '.x { content: "url("; color: #123456; background-image: url("image.png"); }'
    ),
    ["#123456"]
  );
  assert.deepEqual(
    checkCss(
      '.x { content: "url("; color: red; background-image: url("image.png"); }'
    ),
    ["red"]
  );
});

test("宣言値の色名は引き続き検出する (#248)", () => {
  assert.deepEqual(checkCss('.red-alert { content: "red"; color: red; }'), [
    "red",
  ]);
});

test("文字列中の閉じ括弧の後の宣言も検出する (#250)", () => {
  assert.deepEqual(checkCss('.probe::before { content: "}"; color: red; }'), [
    "red",
  ]);
});

test("@media 内のネストしたクラスセレクタは誤検出しない (#250)", () => {
  assert.deepEqual(
    checkCss(
      `@media (min-width: 1px) { .red { color: #${ALLOWED_HEX_SAMPLE}; } }`
    ),
    []
  );
});

test("@media 内のネストした ID セレクタは誤検出しない (#250)", () => {
  assert.deepEqual(
    checkCss(
      `@media (min-width: 1px) { #abc { color: #${ALLOWED_HEX_SAMPLE}; } }`
    ),
    []
  );
});

test("@media 内のネストしたセレクタでもブランド外色は検出する (#250)", () => {
  assert.deepEqual(
    checkCss(`@media (min-width: 1px) { .red { color: #${OFF_BRAND_RED}; } }`),
    [`#${OFF_BRAND_RED}`]
  );
});

test("ネストしたルール (&:hover) の直前の親宣言も検出する (#252)", () => {
  assert.deepEqual(
    checkCss(
      `.probe { color: #${OFF_BRAND_RED}; &:hover { color: #${ALLOWED_HEX_SAMPLE}; } }`
    ),
    [`#${OFF_BRAND_RED}`]
  );
});

test("ネストした @media の直前の親宣言も検出する (#252)", () => {
  assert.deepEqual(
    checkCss(
      `.probe { color: #${OFF_BRAND_RED}; @media (min-width: 1px) { color: #${ALLOWED_HEX_SAMPLE}; } }`
    ),
    [`#${OFF_BRAND_RED}`]
  );
});

test("ネストしたルール自身のブランド外色も検出する (#252)", () => {
  assert.deepEqual(
    checkCss(
      `.probe { color: #${ALLOWED_HEX_SAMPLE}; &:hover { color: #${OFF_BRAND_RED}; } }`
    ),
    [`#${OFF_BRAND_RED}`]
  );
});

test("color() をパレット比較できない色関数として拒否する (#294)", () => {
  assert.deepEqual(checkCss(".probe { color: color(srgb 1 0 0); }"), [
    "color(",
  ]);
});

test("hwb() をパレット比較できない色関数として拒否する (#294)", () => {
  assert.deepEqual(checkCss(".probe { color: hwb(0 0% 0%); }"), ["hwb("]);
});

test("device-cmyk() を拒否する (#341)", () => {
  assert.deepEqual(checkCss(".x { color: device-cmyk(0 1 1 0); }"), [
    "device-cmyk(",
  ]);
  assert.deepEqual(checkCss(".x { color: DEVICE-CMYK(0 1 1 0); }"), [
    "DEVICE-CMYK(",
  ]);
});

test("oklch() / oklab() / lab() / lch() / color-mix() を拒否する (#294)", () => {
  assert.deepEqual(checkCss(".probe { color: oklch(60% 0.25 30); }"), [
    "oklch(",
  ]);
  assert.deepEqual(checkCss(".probe { color: OKLAB(60% 0.1 0.1); }"), [
    "OKLAB(",
  ]);
  assert.deepEqual(checkCss(".probe { color: lab(50% 40 59); }"), ["lab("]);
  assert.deepEqual(checkCss(".probe { color: lch(50% 80 30); }"), ["lch("]);
  assert.deepEqual(
    checkCss(
      ".probe { color: color-mix(in srgb, currentcolor 50%, transparent); }"
    ),
    ["color-mix("]
  );
});

test("contrast-color() は許可色を引数にしても関数ごと拒否する (#431)", () => {
  assert.deepEqual(
    checkCss(`.probe { color: contrast-color(#${ALLOWED_HEX_SAMPLE}); }`),
    ["contrast-color("]
  );
  assert.deepEqual(
    checkCss(`.probe { color: CONTRAST-COLOR(#${ALLOWED_HEX_SAMPLE}); }`),
    ["CONTRAST-COLOR("]
  );
});

test("エスケープされた contrast-color() も拒否する (#431)", () => {
  assert.equal(
    checkCss(`.probe { color: contrast\\2d color(#${ALLOWED_HEX_SAMPLE}); }`)
      .length,
    1
  );
});

test("contrast-color は文字列・URL・コメント内では誤検出しない (#431)", () => {
  assert.deepEqual(
    checkCss(
      '.probe { content: "contrast-color(x)"; background: url("a/contrast-color(x).png"); } /* contrast-color(x) */'
    ),
    []
  );
});

test("プロパティ名 color / background-color は色関数として誤検出しない (#294)", () => {
  assert.deepEqual(
    checkCss(
      `.probe { color: #${ALLOWED_HEX_SAMPLE}; background-color: #${ALLOWED_HEX_SAMPLE}; }`
    ),
    []
  );
});

test("CSS 変数名・var() 参照・アニメーション名の色名は誤検出しない (#323)", () => {
  assert.deepEqual(
    checkCss(".x { --brand-blue: #adbdff; color: var(--brand-blue); }"),
    []
  );
  assert.deepEqual(checkCss(".x { animation: blue 1s; color: #adbdff; }"), []);
  assert.deepEqual(checkCss(".x { animation-name: red; color: #adbdff; }"), []);
});

test("非 ASCII を含む CSS 変数参照名の色名は誤検出しない (#437)", () => {
  assert.deepEqual(
    checkCss(".x { --色-red: #adbdff; color: var(--色-red); }"),
    []
  );
  assert.deepEqual(
    checkCss(".x { --色-red: #adbdff; color: var(--色-red, #ff33cc); }"),
    []
  );
  assert.deepEqual(checkCss(".x { color: red; }"), ["red"]);
});

test("Grid のライン名・配置指定の色名は誤検出しない (#346)", () => {
  assert.deepEqual(
    checkCss(
      ".x { grid-template-columns: [red] 1fr [blue]; grid-column: red / blue; color: #adbdff; }"
    ),
    []
  );
  assert.deepEqual(
    checkCss(
      ".x { grid-template-rows: [red] 1fr [blue]; grid-row: red / blue; color: #adbdff; }"
    ),
    []
  );
  assert.deepEqual(
    checkCss(
      ".x { grid-column-start: red; grid-row-end: blue; color: #adbdff; }"
    ),
    []
  );
  assert.deepEqual(
    checkCss(".x { grid-template: [red] 1fr / [blue] 1fr; color: #adbdff; }"),
    []
  );
});

test("Grid プロパティを除外しても実際の color: red は検出する (#346)", () => {
  assert.deepEqual(checkCss(".x { grid-column: red / blue; color: red; }"), [
    "red",
  ]);
});

test("container shorthand と timeline 名の識別子は色名として誤検出しない (#386)", () => {
  assert.deepEqual(
    checkCss(".x { container: red / inline-size; color: #adbdff; }"),
    []
  );
  assert.deepEqual(
    checkCss(".x { scroll-timeline-name: --red; color: #adbdff; }"),
    []
  );
  assert.deepEqual(
    checkCss(".x { view-timeline-name: --red; color: #adbdff; }"),
    []
  );
  assert.deepEqual(
    checkCss(".x { timeline-scope: --red; color: #adbdff; }"),
    []
  );
});

test("container / timeline 名を除外しても実際の color: red は検出する (#386)", () => {
  assert.deepEqual(
    checkCss(".x { container: red / inline-size; color: red; }"),
    ["red"]
  );
});

test("animation-timeline / font-palette の参照名は色名として誤検出しない (#427)", () => {
  assert.deepEqual(
    checkCss(
      ".x { scroll-timeline-name: --red; animation-timeline: --red; color: #adbdff; }"
    ),
    []
  );
  assert.deepEqual(
    checkCss(".x { font-palette: --blue; color: #adbdff; }"),
    []
  );
});

test("animation-timeline を除外しても実際の color: red は検出する (#427)", () => {
  assert.deepEqual(checkCss(".x { animation-timeline: --red; color: red; }"), [
    "red",
  ]);
});

test("view-transition-class / font-variant-alternates の識別子は色名として誤検出しない (#429)", () => {
  assert.deepEqual(
    checkCss(".x { view-transition-class: red; color: #adbdff; }"),
    []
  );
  assert.deepEqual(
    checkCss(".x { font-variant-alternates: styleset(red); color: #adbdff; }"),
    []
  );
});

test("view-transition-class / font-variant-alternates を除外しても実際の color: blue は検出する (#429)", () => {
  assert.deepEqual(
    checkCss(".x { view-transition-class: red; color: blue; }"),
    ["blue"]
  );
  assert.deepEqual(
    checkCss(".x { font-variant-alternates: styleset(red); color: blue; }"),
    ["blue"]
  );
});

test("anchor-name / position-anchor / anchor-scope の識別子は色名として誤検出しない (#388)", () => {
  assert.deepEqual(checkCss(".x { anchor-name: --red; color: #adbdff; }"), []);
  assert.deepEqual(
    checkCss(".x { position-anchor: --blue; color: #adbdff; }"),
    []
  );
  assert.deepEqual(checkCss(".x { anchor-scope: --red; color: #adbdff; }"), []);
});

test("anchor 系を除外しても実際の color: red は検出する (#388)", () => {
  assert.deepEqual(checkCss(".x { anchor-name: --red; color: red; }"), ["red"]);
});

test("position-try / position-try-fallbacks の識別子は色名として誤検出しない (#396)", () => {
  assert.deepEqual(
    checkCss(".x { position-try-fallbacks: --red; color: #adbdff; }"),
    []
  );
  assert.deepEqual(
    checkCss(".x { position-try: --blue; color: #adbdff; }"),
    []
  );
  assert.deepEqual(
    checkCss(".x { position-try-fallbacks: --red, --blue; color: #adbdff; }"),
    []
  );
  assert.deepEqual(
    checkCss(".x { position-try-fallbacks: --red; color: red; }"),
    ["red"]
  );
});

test("counter() と timeline shorthand の識別子は色名として誤検出しない (#398)", () => {
  assert.deepEqual(
    checkCss(
      ".x { counter-reset: red; content: counter(red); color: #adbdff; }"
    ),
    []
  );
  assert.deepEqual(
    checkCss(".x { content: counters(blue, '.'); color: #adbdff; }"),
    []
  );
  assert.deepEqual(
    checkCss(".x { scroll-timeline: --red block; color: #adbdff; }"),
    []
  );
  assert.deepEqual(
    checkCss(".x { view-timeline: --blue block; color: #adbdff; }"),
    []
  );
  assert.deepEqual(
    checkCss(".x { scroll-timeline: --red block; color: red; }"),
    ["red"]
  );
});

test("list-style / list-style-type の独自カウンタースタイル名は色名として誤検出しない (#400)", () => {
  assert.deepEqual(
    checkCss(
      '@counter-style red { system: cyclic; symbols: "*"; suffix: " "; } .x { list-style-type: red; color: #adbdff; }'
    ),
    []
  );
  assert.deepEqual(
    checkCss(".x { list-style: red inside; color: #adbdff; }"),
    []
  );
  assert.deepEqual(checkCss(".x { list-style-type: red; color: red; }"), [
    "red",
  ]);
});

test("list-style 系の画像関数内の色名は検出する (#462)", () => {
  assert.deepEqual(
    checkCss(".x { list-style-image: linear-gradient(red, blue); }"),
    ["red", "blue"]
  );
  assert.deepEqual(
    checkCss(".x { list-style: linear-gradient(red, blue) inside; }"),
    ["red", "blue"]
  );
  assert.deepEqual(
    checkCss(".x { list-style: red linear-gradient(red, blue) inside; }"),
    ["red", "blue"]
  );
});

test("list-style の var() 参照名は色名として誤検出せず、フォールバックは検査する (#490)", () => {
  assert.deepEqual(
    checkCss(".x { --red: square; list-style: var(--red); }"),
    []
  );
  assert.deepEqual(
    checkCss(".x { list-style: var(--marker, linear-gradient(red, blue)); }"),
    ["red", "blue"]
  );
});

test("counter() / counters() のスタイル引数は色名として誤検出しない (#402)", () => {
  const def = '@counter-style red { system: cyclic; symbols: "*"; } ';
  assert.deepEqual(
    checkCss(`${def}.x { content: counter(item, red); color: #adbdff; }`),
    []
  );
  assert.deepEqual(
    checkCss(`${def}.x { content: counters(item, ".", red); color: #adbdff; }`),
    []
  );
  assert.deepEqual(
    checkCss(`${def}.x { content: counter(item, red); color: red; }`),
    ["red"]
  );
});

test("attr() の属性名は色名として誤検出しない (#412)", () => {
  assert.deepEqual(
    checkCss(".x { content: attr(data-red); color: #adbdff; }"),
    []
  );
  assert.deepEqual(
    checkCss(".x { content: attr(data-blue); color: #adbdff; }"),
    []
  );
  assert.deepEqual(checkCss(".x { content: attr(data-red); color: red; }"), [
    "red",
  ]);
  assert.deepEqual(
    checkCss(".x { color: attr(data-red type(<color>), red); }"),
    ["red"]
  );
});

test("anchor() / anchor-size() の参照識別子は色名として誤検出しない (#393)", () => {
  assert.deepEqual(
    checkCss(".x { left: anchor(--red left); color: #adbdff; }"),
    []
  );
  assert.deepEqual(
    checkCss(".x { width: anchor-size(--blue width); color: #adbdff; }"),
    []
  );
});

test("anchor() 除外後も同じルールの color: red と var() フォールバックの色は検出する (#393)", () => {
  assert.deepEqual(checkCss(".x { left: anchor(--red left); color: red; }"), [
    "red",
  ]);
  assert.deepEqual(
    checkCss(".x { left: anchor(--a left, var(--b, red)); color: #adbdff; }"),
    ["red"]
  );
});

test("CSS システム色を拒否する (#348)", () => {
  assert.deepEqual(
    checkCss(".x { color: CanvasText; background-color: Canvas; }"),
    ["CanvasText", "Canvas"]
  );
  assert.deepEqual(
    checkCss(".x { color: LinkText; border-color: ButtonText; }"),
    ["LinkText", "ButtonText"]
  );
  assert.deepEqual(checkCss(".x { color: canvastext; }"), ["canvastext"]);
  assert.deepEqual(checkCss(".x { color: var(--c, Highlight); }"), [
    "Highlight",
  ]);
});

test("システム色と同名の識別子・表示文字列・ハイフン付き語は誤検出しない (#348)", () => {
  assert.deepEqual(
    checkCss(
      '.canvas { --window: #adbdff; color: var(--window); content: "Canvas"; transition: background 1s; }'
    ),
    []
  );
  assert.deepEqual(checkCss(".x { color: #adbdff; mask-mode: mark-up; }"), []);
});

test("CSS エスケープされた色名・色関数名も検出する (#325)", () => {
  assert.deepEqual(checkCss(".x { color: \\72 ed; }"), ["red"]);
  assert.deepEqual(checkCss(".x { color: r\\65 d; }"), ["red"]);
  assert.deepEqual(checkCss(".x { color: \\72 gb(255 0 0); }"), [
    "rgb(255 0 0)",
  ]);
  assert.deepEqual(checkCss(".x { color: \\000072ed; }"), ["red"]);
  assert.deepEqual(checkCss(".x { color: \\#ff0000; }"), ["#ff0000"]);
});

test("エスケープを含んでも許可色・文字列・URL・セレクタは誤検出しない (#325)", () => {
  assert.deepEqual(checkCss(".x { color: #adbdff; }"), []);
  assert.deepEqual(checkCss('.x { content: "\\72 ed"; color: #adbdff; }'), []);
  assert.deepEqual(
    checkCss(".x { background: url(/a/\\72 ed.svg); color: #adbdff; }"),
    []
  );
  assert.deepEqual(checkCss(".\\72 ed { color: #adbdff; }"), []);
});

test("エスケープされた url 関数名の中身は色として誤検出しない (#404)", () => {
  for (const fn of ["url", "u\\72l", "\\75rl", "\\000075 rl", "U\\52 L"]) {
    assert.deepEqual(
      checkCss(
        `.x { background-image: ${fn}(/images/red.svg); color: #adbdff; }`
      ),
      [],
      fn
    );
  }
  assert.deepEqual(
    checkCss(".x { background-image: u\\72l(/images/red.svg); color: red; }"),
    ["red"]
  );
});

test("CSS 変数の値や通常プロパティの色名は引き続き検出する (#323)", () => {
  assert.deepEqual(checkCss(".x { color: blue; }"), ["blue"]);
  assert.deepEqual(checkCss(".x { --brand-blue: blue; }"), ["blue"]);
  assert.deepEqual(checkCss(".x { color: var(--c, red); }"), ["red"]);
});

test("末尾セミコロンを省略した隣接ルールでも色名を検出する (#331)", () => {
  assert.deepEqual(checkCss(".a{color:red}"), ["red"]);
  assert.deepEqual(checkCss(".a{color:red}.b{color:#adbdff}"), ["red"]);
  assert.deepEqual(checkCss(".a{color:red;}.b{color:#adbdff}"), ["red"]);
  assert.deepEqual(checkCss(".a{color:#adbdff}.b{color:blue}"), ["blue"]);
  assert.deepEqual(checkCss(".red{color:#adbdff}.blue{color:#ff33cc}"), []);
});

test("文字列内のコメント記号で後続宣言を見逃さない (#338)", () => {
  assert.deepEqual(
    checkCss('.x { content: "/*"; color: #ff0000; --label: "*/"; }'),
    ["#ff0000"]
  );
  assert.deepEqual(
    checkCss('.x { content: "/*"; color: rgb(255 0 0); --label: "*/"; }'),
    ["rgb(255 0 0)"]
  );
  assert.deepEqual(checkCss(".x { content: '/*'; color: red; --l: '*/'; }"), [
    "red",
  ]);
});

const SWAPPED_TABLE = [
  "| 名前 | hex | トークン | 本体定数 | 用途 |",
  "|---|---|---|---|---|",
  "| Core / Primary | `#112233` | `--color-rb-core` | `CORE_COLOR` | 旧 `#ADBDFF` から変更 |",
  "| Background | `#0A0A0F` | `--color-rb-bg` | clear | ほぼ黒 |",
].join("\n");

test("配色表の hex 列だけを許可色として読む (#493)", () => {
  const palette = parsePaletteHex(SWAPPED_TABLE);
  assert.deepEqual([...palette].sort(), ["0a0a0f", "112233"]);
  // Core を入れ替えた表では新色を許可し、旧色（用途欄の記載）を拒否する
  assert.deepEqual(checkCss(".x { color: #112233; }", palette), []);
  assert.deepEqual(checkCss(".x { color: #adbdff; }", palette), ["#adbdff"]);
  assert.deepEqual(checkCss(".x { color: rgb(17, 34, 51); }", palette), []);
});

test("配色表から hex を取得できなければ明示的に失敗する (#493)", () => {
  assert.throws(() => parsePaletteHex("# design\n\n本文 `#ADBDFF` のみ"));
});

test("実コメントは従来どおり除去し、コメント内の色は無視する (#338)", () => {
  assert.deepEqual(checkCss(".x { /* color: red; */ color: #adbdff; }"), []);
  assert.deepEqual(checkCss(".x { color: #adbdff; /* #ff0000 */ }"), []);
});
