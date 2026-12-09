// video/**/*.css で使われている色が docs/design.md のブランドカラー表から外れていないかを検証する。
// HyperFrames コンポジション (video/) は Biome の対象外 (*.css) かつ site.yml の paths からも
// 漏れていたため、ブランドカラーの乖離が CI をすり抜けていた（#158）。
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const videoDir = resolve(root, "video");

const designDocPath = resolve(root, "docs", "design.md");

// docs/design.md のブランドカラー表から許可 hex（小文字6桁）を取り出す。
// 表の行は `| 名前 | \`#RRGGBB\` | ...` で、hex は2列目だけを読む。
// 用途欄の旧色（`旧シアン #33E6FF`）や本文中の例示色は拾わない (#493)。
export function parsePaletteHex(markdown) {
  const palette = new Set();
  for (const line of markdown.split("\n")) {
    const cells = line.split("|");
    // 先頭・末尾の `|` の外側は空文字になるため、2列目は cells[2]
    const match = /^\s*`#([0-9a-fA-F]{6})`\s*$/.exec(cells[2] ?? "");
    if (cells.length >= 4 && match) palette.add(match[1].toLowerCase());
  }
  if (palette.size === 0) {
    throw new Error(
      "docs/design.md のブランドカラー表から hex を1件も取得できませんでした"
    );
  }
  return palette;
}

export function loadPalette(path = designDocPath) {
  return parsePaletteHex(readFileSync(path, "utf8"));
}

// CSS 標準の拡張色名 (transparent / currentcolor を除く)。brand palette は
// すべて hex 定義のため、これらの名前が使われていれば即ブランド外とみなす。
const CSS_COLOR_NAMES = [
  "aliceblue",
  "antiquewhite",
  "aqua",
  "aquamarine",
  "azure",
  "beige",
  "bisque",
  "black",
  "blanchedalmond",
  "blue",
  "blueviolet",
  "brown",
  "burlywood",
  "cadetblue",
  "chartreuse",
  "chocolate",
  "coral",
  "cornflowerblue",
  "cornsilk",
  "crimson",
  "cyan",
  "darkblue",
  "darkcyan",
  "darkgoldenrod",
  "darkgray",
  "darkgreen",
  "darkgrey",
  "darkkhaki",
  "darkmagenta",
  "darkolivegreen",
  "darkorange",
  "darkorchid",
  "darkred",
  "darksalmon",
  "darkseagreen",
  "darkslateblue",
  "darkslategray",
  "darkslategrey",
  "darkturquoise",
  "darkviolet",
  "deeppink",
  "deepskyblue",
  "dimgray",
  "dimgrey",
  "dodgerblue",
  "firebrick",
  "floralwhite",
  "forestgreen",
  "fuchsia",
  "gainsboro",
  "ghostwhite",
  "gold",
  "goldenrod",
  "gray",
  "green",
  "greenyellow",
  "grey",
  "honeydew",
  "hotpink",
  "indianred",
  "indigo",
  "ivory",
  "khaki",
  "lavender",
  "lavenderblush",
  "lawngreen",
  "lemonchiffon",
  "lightblue",
  "lightcoral",
  "lightcyan",
  "lightgoldenrodyellow",
  "lightgray",
  "lightgreen",
  "lightgrey",
  "lightpink",
  "lightsalmon",
  "lightseagreen",
  "lightskyblue",
  "lightslategray",
  "lightslategrey",
  "lightsteelblue",
  "lightyellow",
  "lime",
  "limegreen",
  "linen",
  "magenta",
  "maroon",
  "mediumaquamarine",
  "mediumblue",
  "mediumorchid",
  "mediumpurple",
  "mediumseagreen",
  "mediumslateblue",
  "mediumspringgreen",
  "mediumturquoise",
  "mediumvioletred",
  "midnightblue",
  "mintcream",
  "mistyrose",
  "moccasin",
  "navajowhite",
  "navy",
  "oldlace",
  "olive",
  "olivedrab",
  "orange",
  "orangered",
  "orchid",
  "palegoldenrod",
  "palegreen",
  "paleturquoise",
  "palevioletred",
  "papayawhip",
  "peachpuff",
  "peru",
  "pink",
  "plum",
  "powderblue",
  "purple",
  "rebeccapurple",
  "red",
  "rosybrown",
  "royalblue",
  "saddlebrown",
  "salmon",
  "sandybrown",
  "seagreen",
  "seashell",
  "sienna",
  "silver",
  "skyblue",
  "slateblue",
  "slategray",
  "slategrey",
  "snow",
  "springgreen",
  "steelblue",
  "tan",
  "teal",
  "thistle",
  "tomato",
  "turquoise",
  "violet",
  "wheat",
  "white",
  "whitesmoke",
  "yellow",
  "yellowgreen",
];
const NAMED_COLOR_PATTERN = new RegExp(
  `\\b(?:${CSS_COLOR_NAMES.join("|")})\\b`,
  "gi"
);

// CSS Color 4 のシステム色 (非推奨キーワード含む)。ユーザーエージェントや OS 設定で
// 実際の色が決まりパレットと比較できないため、色名と同様に無条件で拒否する。
// `mark` / `menu` 等の一般語を含むので、ハイフン付き識別子の一部は拾わない。
const CSS_SYSTEM_COLORS = [
  "AccentColor",
  "AccentColorText",
  "ActiveBorder",
  "ActiveCaption",
  "ActiveText",
  "AppWorkspace",
  "Background",
  "ButtonBorder",
  "ButtonFace",
  "ButtonHighlight",
  "ButtonShadow",
  "ButtonText",
  "Canvas",
  "CanvasText",
  "CaptionText",
  "Field",
  "FieldText",
  "GrayText",
  "Highlight",
  "HighlightText",
  "InactiveBorder",
  "InactiveCaption",
  "InactiveCaptionText",
  "InfoBackground",
  "InfoText",
  "LinkText",
  "Mark",
  "MarkText",
  "Menu",
  "MenuText",
  "Scrollbar",
  "SelectedItem",
  "SelectedItemText",
  "ThreeDDarkShadow",
  "ThreeDFace",
  "ThreeDHighlight",
  "ThreeDLightShadow",
  "ThreeDShadow",
  "VisitedText",
  "Window",
  "WindowFrame",
  "WindowText",
];
const SYSTEM_COLOR_PATTERN = new RegExp(
  `(?<![\\w-])(?:${CSS_SYSTEM_COLORS.join("|")})(?![\\w-])`,
  "gi"
);

function normalizeHex(hex) {
  const h = hex.toLowerCase();
  // 3桁・4桁 (alpha付き) は各桁を複製して6桁化し、4桁目の alpha は落とす
  if (h.length === 3 || h.length === 4) {
    return h
      .slice(0, 3)
      .split("")
      .map((c) => c + c)
      .join("");
  }
  // 8桁 (alpha付き) は末尾2桁を落として比較する
  return h.length === 8 ? h.slice(0, 6) : h;
}

function rgbToHex(r, g, b) {
  return [r, g, b].map((v) => Number(v).toString(16).padStart(2, "0")).join("");
}

// `50%` のようなパーセント表記は 0-255 レンジへ変換し、整数値はそのまま使う。
// CSS の表示色と同じく 0-255 へ丸めて範囲補正する (`+173`・`300`・`-5` を含む)。
function rgbChannel(value) {
  const raw = value.endsWith("%")
    ? (Number.parseFloat(value) / 100) * 255
    : Number(value);
  return Math.min(255, Math.max(0, Math.round(raw)));
}

function hslToHex(h, unit, s, l) {
  // `turn` は 1turn = 360deg、`grad` は 400grad = 360deg、`rad` は 2π rad = 360deg。
  // `deg` (省略時含む) はそのまま度として扱う。
  const factor = { turn: 360, grad: 0.9, rad: 180 / Math.PI }[unit] ?? 1;
  const degrees = Number(h) * factor;
  const hue = ((degrees % 360) + 360) % 360;
  const sat = Number(s) / 100;
  const light = Number(l) / 100;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return rgbToHex(
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255)
  );
}

function findCssFiles(dir) {
  const results = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      results.push(...findCssFiles(full));
    } else if (extname(entry) === ".css") {
      results.push(full);
    }
  }
  return results;
}

// 文字列リテラル内の `/*` `*/` はコメント境界ではないため、引用符とバックスラッシュ
// エスケープを認識して走査する。文字列はそのまま残し、後段で除去する。
function stripComments(css) {
  let out = "";
  let quote = null;
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    if (quote) {
      out += ch;
      if (ch === "\\" && i + 1 < css.length) {
        out += css[++i];
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    // 引用符なし url(...) の中身は `/*` を含めて1トークンで、コメント開始ではない (#416)。
    // 引用符付きは下の文字列処理に任せる。
    URL_OPEN.lastIndex = i;
    const urlOpen = URL_OPEN.exec(css);
    if (urlOpen) {
      let j = i + urlOpen[0].length;
      let k = j;
      while (k < css.length && /\s/.test(css[k])) k++;
      if (css[k] !== '"' && css[k] !== "'") {
        while (j < css.length && css[j] !== ")") {
          j += css[j] === "\\" ? 2 : 1;
        }
        const end = Math.min(j + 1, css.length);
        out += css.slice(i, end);
        i = end - 1;
        continue;
      }
    }
    // 文字列の外でも `\"` 等のエスケープは直後の1文字を消費する (#382)
    if (ch === "\\" && i + 1 < css.length) {
      out += ch + css[++i];
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      out += ch;
      continue;
    }
    if (ch === "/" && css[i + 1] === "*") {
      const end = css.indexOf("*/", i + 2);
      if (end === -1) break;
      i = end + 1;
      continue;
    }
    out += ch;
  }
  return out;
}

// セレクタ (`.red`, `#abc` 等) や at-rule プレリュードは宣言値ではないため、
// `{ ... }` の中身だけを検査対象として残す。文字列リテラル中の `{`/`}` は
// ブロック境界として扱わない。ネストしたルール (`.x { color: red; &:hover { ... } }`)
// に入るときは、そのネスト境界のバッファ全体ではなく直近のセミコロン以降
// （ネストしたルールのセレクタ/at-rule プレリュード部分）だけを捨て、それより前の
// 親宣言はバッファが破棄される前に out へ確定させる（ネストしたルール自身の宣言は、
// それが閉じる `}` で別途 out に積まれる）。
function extractDeclarations(css) {
  let depth = 0;
  const bufStack = [];
  // bufStack と並行し、各バッファの最後の「引用符外セミコロン」の直後の位置を持つ
  const boundaryStack = [];
  let out = "";
  let quote = null;
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    if (quote) {
      if (depth > 0) bufStack[depth - 1] += ch;
      if (ch === "\\" && i + 1 < css.length) {
        // バックスラッシュは直後の1文字を消費する（`"\\"` の閉じ引用符を見逃さない）
        i++;
        if (depth > 0) bufStack[depth - 1] += css[i];
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    // 文字列の外でも `\"` `\{` 等のエスケープは直後の1文字を消費する (#382)
    if (ch === "\\" && i + 1 < css.length) {
      i++;
      if (depth > 0) bufStack[depth - 1] += ch + css[i];
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      if (depth > 0) bufStack[depth - 1] += ch;
      continue;
    }
    // 引用符なし url(...) の中身は波括弧もセミコロンも含めて1トークン (#414)。
    // 引用符付きは上の文字列処理に任せる。
    URL_OPEN.lastIndex = i;
    const urlOpen = URL_OPEN.exec(css);
    if (urlOpen) {
      let j = i + urlOpen[0].length;
      let k = j;
      while (k < css.length && /\s/.test(css[k])) k++;
      if (css[k] !== '"' && css[k] !== "'") {
        while (j < css.length && css[j] !== ")") {
          j += css[j] === "\\" ? 2 : 1;
        }
        const end = Math.min(j + 1, css.length);
        if (depth > 0) bufStack[depth - 1] += css.slice(i, end);
        i = end - 1;
        continue;
      }
    }
    if (ch === "{") {
      if (depth > 0) {
        // 宣言境界は引用符・url()・エスケープの外のセミコロンだけ (#497)。
        // `[data-mode=";"]` 内のセミコロンで切ると引用符が途中で途切れる。
        out += bufStack[depth - 1].slice(0, boundaryStack[depth - 1]);
        bufStack[depth - 1] = "";
        boundaryStack[depth - 1] = 0;
      }
      bufStack.push("");
      boundaryStack.push(0);
      depth++;
      continue;
    }
    if (ch === "}") {
      if (depth > 0) {
        // 末尾セミコロンを省略したルールが隣接しても宣言境界が残るよう `;` で区切る
        out += `${bufStack.pop()};`;
        boundaryStack.pop();
        depth--;
      }
      continue;
    }
    if (depth > 0) {
      bufStack[depth - 1] += ch;
      if (ch === ";") boundaryStack[depth - 1] = bufStack[depth - 1].length;
    }
  }
  // 入力末尾で閉じられなかったブロックの宣言も黙って捨てず検査対象に含める (#373)
  while (bufStack.length > 0) out += `${bufStack.pop()};`;
  return out;
}

// `url(...)` の中身と文字列リテラルは色値ではないため、検査前に空にする
// (`content: "red"` や `url("/images/black.svg")` を誤検出させないため)。
// 文字列の内外を区別するため、引用符とエスケープを認識して1文字ずつ走査する
// (`content: "url("; color: red` で文字列中の `url(` が後続の宣言を巻き込まないように)。
function skipString(css, start) {
  const quote = css[start];
  let i = start + 1;
  while (i < css.length && css[i] !== quote) {
    i += css[i] === "\\" ? 2 : 1;
  }
  return i + 1;
}

// 関数名 `url` の各文字は CSS エスケープ (`u\72l(` / `\75rl(` / `\000075 rl(`) でも書ける (#404)。
const URL_ESC = (lower, upper, hex) =>
  `(?:[${lower}${upper}]|\\\\0{0,4}${hex}(?:\\r\\n|[ \\t\\n\\r\\f])?)`;
const URL_OPEN = new RegExp(
  `${URL_ESC("u", "U", "(?:75|55)")}${URL_ESC("r", "R", "(?:72|52)")}${URL_ESC("l", "L", "(?:6[cC]|4[cC])")}\\(`,
  "y"
);

function stripUrlsAndStrings(declarations) {
  let out = "";
  let i = 0;
  while (i < declarations.length) {
    const ch = declarations[i];
    if (ch === '"' || ch === "'") {
      i = skipString(declarations, i);
      out += '""';
      continue;
    }
    URL_OPEN.lastIndex = i;
    const urlOpen = URL_OPEN.exec(declarations);
    if (urlOpen) {
      let j = i + urlOpen[0].length;
      while (j < declarations.length && /\s/.test(declarations[j])) j++;
      if (declarations[j] === '"' || declarations[j] === "'") {
        j = skipString(declarations, j);
      }
      while (j < declarations.length && declarations[j] !== ")") {
        j += declarations[j] === "\\" ? 2 : 1;
      }
      out += "url()";
      i = j + 1;
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

// 色を値に取らないプロパティ。ここに識別子（アニメーション名等）として色名が
// 現れても色ではないため、色名検査から外す。
const NON_COLOR_PROPERTIES = new Set([
  "animation",
  "animation-name",
  "transition",
  "transition-property",
  "will-change",
  "font-family",
  "font",
  "counter-reset",
  "counter-increment",
  "counter-set",
  "list-style",
  "list-style-type",
  "grid",
  "grid-area",
  "grid-template",
  "grid-template-areas",
  "grid-template-columns",
  "grid-template-rows",
  "grid-column",
  "grid-column-start",
  "grid-column-end",
  "grid-row",
  "grid-row-start",
  "grid-row-end",
  "view-transition-name",
  "container-name",
  "container",
  "scroll-timeline-name",
  "view-timeline-name",
  "scroll-timeline",
  "view-timeline",
  "timeline-scope",
  "animation-timeline",
  "font-palette",
  "view-transition-class",
  "font-variant-alternates",
  "anchor-name",
  "anchor-scope",
  "position-anchor",
  "position-try",
  "position-try-fallbacks",
]);

// 括弧の外にある識別子（関数名を除く）を空白に置き換え、関数呼び出しは残す。
function dropTopLevelIdentifiers(value) {
  let out = "";
  let depth = 0;
  let word = "";
  const flush = (next) => {
    if (word) out += next === "(" ? word : " ";
    word = "";
  };
  for (const ch of value) {
    if (depth > 0) {
      out += ch;
      if (ch === "(") depth++;
      else if (ch === ")") depth--;
      continue;
    }
    if (/[\w\u0080-￿-]/.test(ch)) {
      word += ch;
      continue;
    }
    flush(ch);
    out += ch;
    if (ch === "(") depth++;
  }
  flush("");
  return out;
}

// `var(--x)` の参照名を除く。識別子は非 ASCII 文字（U+0080 以上）も含む (#437)。
function dropVarNames(value) {
  return value.replace(/var\(\s*--[\w\u0080-￿-]+/gi, "var(");
}

// 色名検査の対象テキストを返す。プロパティ名（`--brand-blue` 等）、`var(--x)` の
// 参照識別子、色を値に取らないプロパティの宣言は色ではないため除く。
// 値の位置（`color: blue` / `--brand-blue: blue`）は残す。
function namedColorScope(declarations) {
  const kept = [];
  for (const decl of declarations.split(";")) {
    const colon = decl.indexOf(":");
    if (colon === -1) {
      kept.push(decl);
      continue;
    }
    const property = decl.slice(0, colon).trim().toLowerCase();
    if (property === "list-style") {
      // 短縮形はカウンタースタイル名（括弧の外の識別子）だけ除き、
      // 画像関数（`linear-gradient(red, blue)` 等）の中身は検査する (#462)
      kept.push(dropTopLevelIdentifiers(dropVarNames(decl.slice(colon + 1))));
      continue;
    }
    if (NON_COLOR_PROPERTIES.has(property)) continue;
    kept.push(
      dropVarNames(decl.slice(colon + 1))
        .replace(/\b(anchor(?:-size)?)\(\s*--[\w\u0080-￿-]+/gi, "$1(")
        // 先頭のカウンター名と、後続のスタイル引数（独自 @counter-style 名）を除く
        .replace(/\b(counters?)\(\s*[\w\u0080-￿-]+(?:\s*,[^()]*)?/gi, "$1(")
        // attr() の属性名（`ns|name` 形式を含む）を除く。型・フォールバックは残す
        .replace(/\battr\(\s*(?:[\w\u0080-￿-]*\|)?[\w\u0080-￿-]+/gi, "attr(")
    );
  }
  return kept.join(";");
}

// CSS エスケープ (`\72 ed` = `red`, `r\65 d`, `\72 gb(...)`) を解釈した文字列に戻す。
// 文字列・URL は除去済みの宣言に対して使うこと。不正なコードポイントは U+FFFD。
function unescapeCss(css) {
  return css.replace(
    /\\(?:([0-9a-fA-F]{1,6})(?:\r\n|[ \t\n\r\f])?|([^\n\r\f]))/g,
    (_, hex, ch) => {
      if (ch !== undefined) return ch;
      const code = Number.parseInt(hex, 16);
      const valid =
        code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff);
      return valid ? String.fromCodePoint(code) : "�";
    }
  );
}

export function checkCss(rawCss, palette = loadPalette()) {
  const css = unescapeCss(
    stripUrlsAndStrings(extractDeclarations(stripComments(rawCss)))
  );
  const violations = [];

  for (const match of css.matchAll(/#([0-9a-fA-F]{3,8})\b/g)) {
    const hex = normalizeHex(match[1]);
    if (hex.length === 6 && !palette.has(hex)) {
      violations.push(`#${match[1]}`);
    }
  }

  // カンマ区切り (`rgb(255, 0, 0)`)・空白区切り (`rgb(255 0 0)`)、整数・パーセント値
  // (`rgb(100% 0% 0%)`)、大文字関数名 (`RGB(...)`) を検査する。
  // 指数表記 (`1e2`) も受け付ける。
  const CHANNEL = "[+-]?\\d+(?:\\.\\d+)?(?:e[+-]?\\d+)?%?";
  // パレットと照合できた rgb/hsl 呼び出しの開始位置。ここに無い呼び出しは
  // 解釈できない構文として後段で拒否する。
  const recognized = new Set();
  for (const match of css.matchAll(
    new RegExp(
      `rgba?\\(\\s*(${CHANNEL})\\s*,\\s*(${CHANNEL})\\s*,\\s*(${CHANNEL})\\s*(?:,[^)]+)?\\)`,
      "gi"
    )
  )) {
    recognized.add(match.index);
    const hex = rgbToHex(
      rgbChannel(match[1]),
      rgbChannel(match[2]),
      rgbChannel(match[3])
    );
    if (!palette.has(hex)) {
      violations.push(match[0]);
    }
  }

  for (const match of css.matchAll(
    new RegExp(
      `rgba?\\(\\s*(${CHANNEL})\\s+(${CHANNEL})\\s+(${CHANNEL})\\s*(?:\\/[^)]+)?\\)`,
      "gi"
    )
  )) {
    recognized.add(match.index);
    const hex = rgbToHex(
      rgbChannel(match[1]),
      rgbChannel(match[2]),
      rgbChannel(match[3])
    );
    if (!palette.has(hex)) {
      violations.push(match[0]);
    }
  }

  // カンマ区切り・空白区切り、`deg`/`turn`/`rad`/`grad` サフィックス、alpha 付き、
  // 大文字関数名の hsl() を検査する。
  for (const match of css.matchAll(
    /hsla?\(\s*(-?\d+(?:\.\d+)?)(deg|turn|rad|grad)?[,\s]+(\d+(?:\.\d+)?)%[,\s]+(\d+(?:\.\d+)?)%\s*(?:[,/][^)]+)?\)/gi
  )) {
    recognized.add(match.index);
    const hex = hslToHex(match[1], match[2]?.toLowerCase(), match[3], match[4]);
    if (!palette.has(hex)) {
      violations.push(match[0]);
    }
  }

  // 上の正規表現で解釈できなかった rgb()/hsl() は、黙って通さず拒否する。
  for (const match of css.matchAll(/(?<![\w-])(?:rgba?|hsla?)\([^)]*\)?/gi)) {
    if (!recognized.has(match.index)) {
      violations.push(match[0]);
    }
  }

  // パレットと比較できない色関数は黙って通さず、無条件で違反として拒否する
  // (`color(srgb 1 0 0)` / `hwb(...)` / `oklch(...)` / `device-cmyk(...)` / `contrast-color(...)` 等。#294, #341, #431)。
  for (const match of css.matchAll(
    /(?<![\w-])(?:color-mix|color|hwb|oklch|oklab|lab|lch|device-cmyk|contrast-color)\(/gi
  )) {
    violations.push(match[0]);
  }

  // CSS 標準の色名 (`red` 等) は brand palette がすべて hex 定義のため、
  // 使われていれば無条件でブランド外として検出する。
  const namedScope = namedColorScope(css);
  for (const match of namedScope.matchAll(NAMED_COLOR_PATTERN)) {
    violations.push(match[0]);
  }

  // システム色キーワード (`CanvasText` / `LinkText` 等。#348)。
  for (const match of namedScope.matchAll(SYSTEM_COLOR_PATTERN)) {
    violations.push(match[0]);
  }

  return violations;
}

function checkFile(path, palette) {
  return checkCss(readFileSync(path, "utf8"), palette);
}

// public/*.svg の hex 色（`#rgb` / `#rrggbb`、alpha 付き含む）がパレット外でないかを検査する。
// XML コメントは除外する。`url(#id)` の参照は hex ではないため、`#` 直前が `(` のものは拾わない (#523)。
export function checkSvgColors(rawSvg, palette = loadPalette()) {
  const svg = rawSvg.replace(/<!--[\s\S]*?-->/g, "");
  const violations = [];
  for (const match of svg.matchAll(/(?<!\()#([0-9a-fA-F]{3,8})\b/g)) {
    const hex = normalizeHex(match[1]);
    if (hex.length === 6 && !palette.has(hex)) violations.push(`#${match[1]}`);
  }
  return violations;
}

// `--color-rb-*: #xxxxxx` を { トークン名: 小文字 hex } で返す。
export function parseThemeTokens(css) {
  const tokens = new Map();
  for (const m of css.matchAll(
    /(--color-rb-[\w-]+)\s*:\s*#([0-9a-fA-F]{6})\b/g
  )) {
    tokens.set(m[1], m[2].toLowerCase());
  }
  return tokens;
}

// design.md の表から { トークン名: 小文字 hex } を返す（トークン列が `—` の行は除く）。
export function parseDesignTokens(markdown) {
  const tokens = new Map();
  for (const line of markdown.split("\n")) {
    const cells = line.split("|");
    const hex = /^\s*`#([0-9a-fA-F]{6})`\s*$/.exec(cells[2] ?? "");
    const token = /^\s*`(--color-rb-[\w-]+)`\s*$/.exec(cells[3] ?? "");
    if (hex && token) tokens.set(token[1], hex[1].toLowerCase());
  }
  return tokens;
}

// global.css の @theme と design.md の表のトークン名・hex の不一致を文字列で返す。
export function diffThemeTokens(cssTokens, designTokens) {
  const problems = [];
  for (const [name, hex] of designTokens) {
    const actual = cssTokens.get(name);
    if (actual === undefined) {
      problems.push(`${name}: design.md にあるが global.css の @theme に無い`);
    } else if (actual !== hex) {
      problems.push(`${name}: design.md=#${hex} / global.css=#${actual}`);
    }
  }
  for (const name of cssTokens.keys()) {
    if (!designTokens.has(name)) {
      problems.push(`${name}: global.css にあるが design.md の表に無い`);
    }
  }
  return problems;
}

// Layout.astro の meta name=theme-color の content が @theme の --color-rb-bg と
// 一致するかを文字列で返す（一致なら空配列）。JSX コメント内の例示は拾わない (#525)。
export function checkThemeColorMeta(astroSource, cssTokens) {
  const source = astroSource.replace(/\{\/\*[\s\S]*?\*\/\}/g, "");
  const metas = [...source.matchAll(/<meta\b[^>]*>/gi)].filter((m) =>
    /\bname\s*=\s*["']theme-color["']/i.test(m[0])
  );
  if (metas.length === 0) {
    return ["theme-color の meta が Layout.astro に見つからない"];
  }
  const expected = cssTokens.get("--color-rb-bg");
  if (expected === undefined) {
    return ["--color-rb-bg が global.css の @theme に無い"];
  }
  const problems = [];
  for (const meta of metas) {
    const content = /\bcontent\s*=\s*["']([^"']*)["']/i.exec(meta[0])?.[1];
    const actual = /^#([0-9a-fA-F]{6})$/.exec(content ?? "")?.[1];
    if (actual === undefined || actual.toLowerCase() !== expected) {
      problems.push(
        `theme-color content=${content ?? "(なし)"} / --color-rb-bg=#${expected}`
      );
    }
  }
  return problems;
}

function main() {
  const palette = loadPalette();
  const cssFiles = findCssFiles(videoDir);
  let hasViolation = false;

  const publicDir = resolve(root, "public");
  for (const entry of readdirSync(publicDir)) {
    if (extname(entry) !== ".svg") continue;
    const violations = checkSvgColors(
      readFileSync(join(publicDir, entry), "utf8"),
      palette
    );
    if (violations.length > 0) {
      hasViolation = true;
      console.error(
        `public/${entry}: docs/design.md にないブランドカラーを検出しました`
      );
      for (const v of violations) console.error(`  ${v}`);
    }
  }

  const cssTokens = parseThemeTokens(
    readFileSync(resolve(root, "src", "styles", "global.css"), "utf8")
  );
  const themeColorProblems = checkThemeColorMeta(
    readFileSync(resolve(root, "src", "layouts", "Layout.astro"), "utf8"),
    cssTokens
  );
  if (themeColorProblems.length > 0) {
    hasViolation = true;
    console.error(
      "src/layouts/Layout.astro の theme-color が @theme と不一致:"
    );
    for (const p of themeColorProblems) console.error(`  ${p}`);
  }

  const themeProblems = diffThemeTokens(
    cssTokens,
    parseDesignTokens(readFileSync(designDocPath, "utf8"))
  );
  if (themeProblems.length > 0) {
    hasViolation = true;
    console.error(
      "src/styles/global.css の @theme が docs/design.md と不一致:"
    );
    for (const p of themeProblems) console.error(`  ${p}`);
  }

  for (const file of cssFiles) {
    const violations = checkFile(file, palette);
    if (violations.length > 0) {
      hasViolation = true;
      console.error(
        `${file}: docs/design.md にないブランドカラーを検出しました`
      );
      for (const v of violations) {
        console.error(`  ${v}`);
      }
    }
  }

  if (hasViolation) {
    console.error(
      "\nvideo/**/*.css の色は docs/design.md のブランドカラー表から選ぶこと。"
    );
    process.exit(1);
  }

  console.log(
    `checked ${cssFiles.length} file(s) under video/ — all colors match docs/design.md`
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
