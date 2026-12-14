import { prepareStylesheet, SCOPE_ROOT } from "../LinkButton/logic/stylesheet";
import type { PreparedStylesheet } from "../LinkButton/logic/stylesheet";
import { expectFast, mulberry32, randomString, thrownBy } from "./helpers/fixtures";

// docs/test-plan.md §2.8. IDs match the plan.

const OPEN = "@scope (.linkbutton) {\n";
const CLOSE = "\n}";
const wrap = (inner: string): string => OPEN + inner + CLOSE;
const inner = (css: string): string => css.slice(OPEN.length, css.length - CLOSE.length);

/**
 * The lowest brace depth a browser reaches in `css`, scanning outside strings and
 * comments the way the CSS tokenizer does (N-1): a backslash escapes the next
 * character, inside a string or outside one; in a string, a backslash before a line
 * break continues the string, and an unescaped line break ends it. Below 0 means a
 * `}` could close `@scope` early. (CR is treated as a line break on its own, so
 * callers avoid a backslash before CRLF.)
 */
function minDepth(css: string): number {
  let depth = 0;
  let min = 0;
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    if (ch === "\\") {
      i++;
    } else if (ch === "/" && css[i + 1] === "*") {
      const end = css.indexOf("*/", i + 2);
      i = end === -1 ? css.length : end + 1;
    } else if (ch === '"' || ch === "'") {
      i++;
      while (i < css.length && css[i] !== ch && !/[\n\r\f]/.test(css[i])) {
        i += css[i] === "\\" ? 2 : 1;
      }
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      min = Math.min(min, depth);
    }
  }
  return min;
}

/** Every result this file produced, for CSS-018 and CSS-029. */
const results: { input: string; result: PreparedStylesheet }[] = [];
function prepare(css: string): PreparedStylesheet {
  const result = prepareStylesheet(css);
  results.push({ input: css, result });
  return result;
}

describe("prepareStylesheet: wrapping", () => {
  test("CSS-001: the scope root", () => {
    expect(SCOPE_ROOT).toBe(".linkbutton");
  });

  test("CSS-002: the wrapper", () => {
    expect(prepare("a { color: red }")).toStrictEqual({ css: wrap("a { color: red }"), removedImports: 0 });
  });

  test("CSS-003: empty", () => {
    expect(prepare("")).toStrictEqual({ css: "@scope (.linkbutton) {\n\n}", removedImports: 0 });
  });

  test.each([
    ["CRLF line endings", "a {\r\n  color: red;\r\n}\r\n"],
    ["tabs and Unicode", "\t.x::after { content: '→ ✓ é'; }"],
    ["escapes", ".a\\:b { content: \"\\201C\"; }"],
    ["a variant", ":scope.subtle .linkbutton__anchor { color: blue; }"],
    ["@media and @supports", "@media (min-width: 10px) { .a { color: red; } } @supports (display: grid) { .b { display: grid; } }"],
    ["@layer", "@layer x; @layer y { .a { color: red; } }"],
    ["@keyframes", "@keyframes spin { from { transform: rotate(0); } to { transform: rotate(1turn); } }"],
    ["@font-face", "@font-face { font-family: X; src: url(x.woff2); }"],
    ["@charset", '@charset "UTF-8";\n.a{}'],
    ["@namespace", "@namespace svg url(http://www.w3.org/2000/svg);\n.a{}"],
  ])("CSS-004: %s are kept as written", (_label, css) => {
    expect(prepare(css)).toStrictEqual({ css: wrap(css), removedImports: 0 });
  });

  test("CSS-005: braces inside strings and comments are kept", () => {
    const css = "a::after{content:\"}\"} /* } { */ b{content:'{'}";
    expect(prepare(css)).toStrictEqual({ css: wrap(css), removedImports: 0 });
  });
});

describe("prepareStylesheet: stray closing braces (G-24)", () => {
  test("CSS-006: a stray } is removed; an unclosed { is kept", () => {
    expect(prepare("} a { color: red } @scope (.x) {")).toStrictEqual({ css: wrap(" a { color: red } @scope (.x) {"), removedImports: 0 });
  });

  test.each([
    [".a{} } .b{color:red}", ".a{}  .b{color:red}"],
    ["}}.a{}", ".a{}"],
    ["@media x{.a{}}}.b{}", "@media x{.a{}}.b{}"],
  ])("CSS-023: %j", (css, expected) => {
    expect(prepare(css)).toStrictEqual({ css: wrap(expected), removedImports: 0 });
  });

  test.each([
    [".a{content:\"}\"} /* } */ .b{content:'}'}", ".a{content:\"}\"} /* } */ .b{content:'}'}"],
    ["/* } */ } .a{}", "/* } */  .a{}"],
  ])("CSS-024: a } in a string or comment is kept: %j", (css, expected) => {
    expect(prepare(css)).toStrictEqual({ css: wrap(expected), removedImports: 0 });
  });

  test("CSS-025: removedImports counts only @import rules", () => {
    expect(prepare("} } .a{}")).toStrictEqual({ css: wrap("  .a{}"), removedImports: 0 });
    expect(prepare("@import 'x';}")).toStrictEqual({ css: wrap(""), removedImports: 1 });
  });

  test.each(["a{} /*", "a{} /* } "])("CSS-021: an unterminated comment is kept as written: %j", (css) => {
    expect(prepare(css)).toStrictEqual({ css: wrap(css), removedImports: 0 });
  });

  describe("N-1 (decided 14 Dec 2026): strings follow the CSS tokenizer", () => {
    test("CSS-028: an escaped quote doesn't end the string", () => {
      expect(prepare('a{content:"\\"}"} }')).toStrictEqual({ css: wrap('a{content:"\\"}"} '), removedImports: 0 });
    });

    test.each([
      ['.a{content:"x\n} } .b{color:red}"}', '.a{content:"x\n}  .b{color:red}"}'],
      [".a{content:'x\r\n} } .b{color:red}'}", ".a{content:'x\r\n}  .b{color:red}'}"],
      ['.a{content:"x\f}} .b{}"}', '.a{content:"x\f} .b{}"}'],
    ])("CSS-030: a line break ends a string, so the braces after it count: %j", (css, expected) => {
      const result = prepare(css);
      expect(result).toStrictEqual({ css: wrap(expected), removedImports: 0 });
      expect(minDepth(inner(result.css))).toBeGreaterThanOrEqual(0);
    });

    test.each(['.a{content:"x\\\n} } .b{}"}', ".a{content:'x\\\f}'} .b{}"])(
      "CSS-041: a backslash before a line break continues the string, so its braces are kept: %j",
      (css) => {
        expect(prepare(css)).toStrictEqual({ css: wrap(css), removedImports: 0 });
      },
    );
  });
});

describe("prepareStylesheet: @import", () => {
  test("CSS-007: removed", () => {
    expect(prepare('@import url("https://evil.example/x.css");\na{}')).toStrictEqual({ css: wrap("\na{}"), removedImports: 1 });
  });

  test.each([
    '@import "x.css";',
    "@import url(x.css);",
    "@import url('x.css') screen and (min-width: 100px);",
    "@import url(x.css) layer(base) supports(display: grid);",
  ])("CSS-008: %j", (rule) => {
    expect(prepare(`${rule}\nb{}`)).toStrictEqual({ css: wrap("\nb{}"), removedImports: 1 });
  });

  test.each(["@IMPORT 'x';", "@Import 'x';", "@iMpOrT 'x';"])("CSS-009: the name is case-insensitive: %j", (css) => {
    expect(prepare(css)).toStrictEqual({ css: wrap(""), removedImports: 1 });
  });

  test.each([
    ["@import\turl(x);", ""],
    ["@import\nurl(x);", ""],
    ["@import\r\n'x';", ""],
    ["  @import 'x';", "  "],
    ["a{} @import 'x';", "a{} "],
  ])("CSS-010: %j", (css, expected) => {
    expect(prepare(css)).toStrictEqual({ css: wrap(expected), removedImports: 1 });
  });

  test("CSS-011: several", () => {
    expect(prepare("@import 'a';\n.x{}\n@import 'b';\n.y{}\n@import 'c';")).toStrictEqual({ css: wrap("\n.x{}\n\n.y{}\n"), removedImports: 3 });
  });

  describe("N-8 (decided 14 Dec 2026): no @import text is left after repeated removal", () => {
    test.each(["@imp@import 'x';ort url(evil.css);", "@@import 'a';import url(evil.css);", "@IMP@import 'x';ORT url(evil.css);"])(
      "CSS-012: %j",
      (css) => {
        const result = prepare(css);
        expect(result.css).not.toMatch(/@import/i);
        expect(result.removedImports).toBeGreaterThanOrEqual(1);
      },
    );
  });

  test.each([
    '@import "a;b.css";\na{color:red}',
    '@import url("x.css?a=1;b=2") screen;\na{color:red}',
    "@import url(data:text/css;base64,YXt9);\na{color:red}",
    '@import /* ; */ url("a;b") screen and (x:y);\na{color:red}',
  ])("CSS-013: a ; inside a string, comment or ( ) doesn't end the rule: %j", (css) => {
    expect(prepare(css)).toStrictEqual({ css: wrap("\na{color:red}"), removedImports: 1 });
  });

  test("CSS-014: no ; before the end of the text", () => {
    expect(prepare("a{}\n@import url(x.css)")).toStrictEqual({ css: wrap("a{}\n"), removedImports: 1 });
  });

  test.each([
    ["@import url(x)\n.a{color:red;}\n.b{}", "\n.b{}"],
    ["@import url(x) {a:b} .c{}", " .c{}"],
  ])("CSS-026: a block before the ; ends the rule: %j", (css, expected) => {
    expect(prepare(css)).toStrictEqual({ css: wrap(expected), removedImports: 1 });
  });

  test("CSS-027: an enclosing } ends the rule", () => {
    expect(prepare(".a{@import x} .b{}").css).toBe(wrap(".a{} .b{}"));
  });

  test("CSS-027: an @import inside a block is counted (N-6, decided 14 Dec 2026)", () => {
    expect(prepare(".a{@import x} .b{}").removedImports).toBe(1);
  });

  test.each([
    ["@import url(x) { a", ""],
    [".c{} @import url(x) { .a{} ", ".c{} "],
    ["@import url(x) { .a{content:'}'} ", ""],
  ])("CSS-038: an @import whose block never closes runs to the end (N-5, decided 14 Dec 2026): %j", (css, expected) => {
    expect(prepare(css)).toStrictEqual({ css: wrap(expected), removedImports: 1 });
  });

  test.each([
    ["@import url(x) } .b{}", " .b{}"],
    [".a{} @import x } .b{}", ".a{}  .b{}"],
  ])("CSS-039: a stray } ends an @import and is dropped (N-7, decided 14 Dec 2026): %j", (css, expected) => {
    expect(prepare(css)).toStrictEqual({ css: wrap(expected), removedImports: 1 });
  });

  test.each([".import{}", "a{content:'import'}"])("CSS-015: the word import alone is kept: %j", (css) => {
    expect(prepare(css)).toStrictEqual({ css: wrap(css), removedImports: 0 });
  });

  describe("N-12 (decided 14 Dec 2026): an at-rule whose name only starts with 'import' isn't @import, so it's kept", () => {
    test.each(["@imports x;", "@import-foo x;", "@IMPORTS x; .a{}", "@import_x y;", "@import2 y;"])("CSS-015: %j", (css) => {
      expect(prepare(css)).toStrictEqual({ css: wrap(css), removedImports: 0 });
    });
  });

  describe("N-15 (decided 14 Dec 2026): @import text inside a removed rule goes with it, uncounted", () => {
    test.each([
      ['@import "@import";', ""],
      ['@import url("/*@import*/x.css");', ""],
      ["@import /* @import */ url(x.css); .c{}", " .c{}"],
      ["@import url(x) { a:'@IMPORT' } .b{}", " .b{}"],
      ['.a{@import "@import"} .b{}', ".a{} .b{}"],
    ])("CSS-043: %j", (css, expected) => {
      expect(prepare(css)).toStrictEqual({ css: wrap(expected), removedImports: 1 });
    });
  });

  describe("N-2 (decided 14 Dec 2026): the text @import in comments and strings is removed and counted", () => {
    test.each([
      ["/* @import 'x'; */ a{}", "/*  'x'; */ a{}", 1],
      ["a::after{content:'@import x;'}", "a::after{content:' x;'}", 1],
    ])("CSS-016: %j", (css, expected, count) => {
      expect(prepare(css)).toStrictEqual({ css: wrap(expected), removedImports: count });
    });

    test.each([
      ['/* @import x; */ .a{content:"@IMPORT y"}', '/*  x; */ .a{content:" y"}', 2],
      ['.a{content:"@ImPoRt"}', '.a{content:""}', 1],
      [".a{content:'@import @import'}", ".a{content:' '}", 2],
      ['.a{content:"@import\n}', '.a{content:"\n}', 1],
      ["/* @imp@importort */ .a{}", "/*  */ .a{}", 2],
    ])("CSS-040: %j", (css, expected, count) => {
      expect(prepare(css)).toStrictEqual({ css: wrap(expected), removedImports: count });
    });

    test.each(["/* @\\69mport x */ .a{}", '.a{content:"@\\69mport"}', "/* @\\IMPORT */ .a{}"])(
      "CSS-040: escapes in comments and strings aren't decoded, so %j is kept",
      (css) => {
        expect(prepare(css)).toStrictEqual({ css: wrap(css), removedImports: 0 });
      },
    );
  });

  test("CSS-017: 5,000 imports, quickly", () => {
    const css = "@import 'x';\n".repeat(5000) + ".a{}";
    const result = expectFast(() => prepare(css));
    expect(result.removedImports).toBe(5000);
    expect(result.css).toBe(wrap("\n".repeat(5000) + ".a{}"));
  });

  test("CSS-017: an unterminated @import before 100 KB of rules, quickly", () => {
    const css = "@import url(x.css)\n" + ".a{color:red}\n".repeat(7000);
    expect(thrownBy(() => expectFast(() => prepare(css)))).toBeUndefined();
  });

  test("CSS-022: the same input gives the same result on a second call", () => {
    for (const css of ["@import 'a';\n.x{}\n@import 'b';", '@import "a;b.css";\na{color:red}', "a{}\n@import url(x.css)", "@import url(x)\n.a{color:red;}\n.b{}"]) {
      expect(prepareStylesheet(css)).toStrictEqual(prepareStylesheet(css));
    }
  });
});

const isNewline = (ch: string | undefined): boolean => ch === "\n" || ch === "\r" || ch === "\f";
const isNameStart = (ch: string | undefined): boolean => ch !== undefined && (/[A-Za-z_]/.test(ch) || ch.charCodeAt(0) >= 0x80);
const isNameChar = (ch: string | undefined): boolean => isNameStart(ch) || (ch !== undefined && /[0-9-]/.test(ch));
/** CSS Syntax §4.3.8: a backslash starts an escape unless a line break follows it. */
const isValidEscape = (css: string, i: number): boolean => css[i] === "\\" && i + 1 < css.length && !isNewline(css[i + 1]);
const startsIdent = (css: string, i: number): boolean =>
  css[i] === "-" ? isNameStart(css[i + 1]) || css[i + 1] === "-" || isValidEscape(css, i + 1) : isNameStart(css[i]) || isValidEscape(css, i);

/** CSS Syntax §4.3.7: decodes the escape whose backslash is just before `i`. Returns the character and the index after the escape. */
function consumeEscape(css: string, i: number): [string, number] {
  if (/[0-9A-Fa-f]/.test(css[i] ?? "")) {
    let j = i;
    while (j < css.length && j - i < 6 && /[0-9A-Fa-f]/.test(css[j])) {
      j++;
    }
    const code = parseInt(css.slice(i, j), 16);
    if (css[j] === "\r" && css[j + 1] === "\n") {
      j += 2;
    } else if (/[ \t\n\r\f]/.test(css[j] ?? "")) {
      j++;
    }
    const replacement = String.fromCharCode(0xfffd);
    return [code === 0 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff) ? replacement : String.fromCodePoint(code), j];
  }
  return [css[i], i + 1];
}

/**
 * The at-keyword names a browser reads in `css`, with escapes decoded (CSS Syntax §4.3),
 * skipping comments and strings. Not a full tokenizer: enough to see whether an
 * `@import` survives in any spelling.
 */
function browserAtKeywords(css: string): string[] {
  const names: string[] = [];
  let i = 0;
  while (i < css.length) {
    const ch = css[i];
    if (ch === "/" && css[i + 1] === "*") {
      const end = css.indexOf("*/", i + 2);
      i = end === -1 ? css.length : end + 2;
    } else if (ch === '"' || ch === "'") {
      i++;
      while (i < css.length && css[i] !== ch && !isNewline(css[i])) {
        i += css[i] === "\\" ? 2 : 1;
      }
      i++;
    } else if (ch === "\\") {
      i += 2;
    } else if (ch === "@" && startsIdent(css, i + 1)) {
      let j = i + 1;
      let name = "";
      while (j < css.length) {
        if (isNameChar(css[j])) {
          name += css[j];
          j++;
        } else if (isValidEscape(css, j)) {
          const [decoded, next] = consumeEscape(css, j + 1);
          name += decoded;
          j = next;
        } else {
          break;
        }
      }
      names.push(name);
      i = j;
    } else {
      i++;
    }
  }
  return names;
}

const importsABrowserReads = (css: string): number => browserAtKeywords(css).filter((name) => name.toLowerCase() === "import").length;

describe("prepareStylesheet: escaped at-keywords (§7.2: encoded forms)", () => {
  const escaped = [
    "@\\69mport url(x.css); .c{}",
    "@\\69 mport url(x.css); .c{}",
    "@\\49MPORT url(x.css); .c{}",
    "@\\im\\port url(x.css); .c{}",
    "@\\000069mport url(x.css); .c{}",
    "@\\69\\6d\\70\\6f\\72\\74  url(x.css); .c{}",
    "@\\49\\4D PORT url(x.css); .c{}",
    "@\\69\r\nmport url(x.css); .c{}",
  ];

  test("CSS-031: the test's decoder reads each input as an @import", () => {
    expect(escaped.filter((css) => importsABrowserReads(css) !== 1)).toEqual([]);
  });

  test.each(escaped)("CSS-031: %j is removed like @import", (css) => {
    expect(prepare(css)).toStrictEqual({ css: wrap(" .c{}"), removedImports: 1 });
  });

  const lineBreaks = ["@imp\\\nort url(x.css); .c{}", "@\\\nimport url(x.css); .c{}", "@import\\\n url(x.css); .c{}", "@IMP\\\r\nORT url(x.css); .c{}"];

  // N-1 and N-9 (decided 14 Dec 2026): a backslash before a line break isn't an escape, so
  // the at-keyword ends there. @imp and a lone @ are kept as written; @import\ is an @import.
  test.each([
    [lineBreaks[0], lineBreaks[0], 0],
    [lineBreaks[1], lineBreaks[1], 0],
    [lineBreaks[2], " .c{}", 1],
    [lineBreaks[3], lineBreaks[3], 0],
  ])("CSS-032: a backslash and a line break in the at-keyword: %j", (css, expected, count) => {
    expect(prepare(css)).toStrictEqual({ css: wrap(expected), removedImports: count });
  });

  test("CSS-033: no output above holds an @import a browser would read, in any spelling", () => {
    const inputs = [...escaped, ...lineBreaks, "@import x; @\\69mport y; @\\IMPORT z; .c{}", "a{} @\\69mport url(x.css)"];
    const leaks = inputs
      .map((css) => ({ css, out: inner(prepareStylesheet(css).css) }))
      .filter(({ out }) => importsABrowserReads(out) > 0)
      .map(({ css, out }) => `${JSON.stringify(css)} → ${JSON.stringify(out)}`);
    expect(leaks).toEqual([]);
  });
});

describe("prepareStylesheet: escapes and comments inside an @import rule", () => {
  test("CSS-034: an escaped ; inside url( ) doesn't end the rule", () => {
    expect(prepare("@import url(a\\;b.css); .c{}")).toStrictEqual({ css: wrap(" .c{}"), removedImports: 1 });
  });

  describe("N-1 (decided 14 Dec 2026): escapes follow the CSS tokenizer, inside and outside strings", () => {
    test.each([
      ['@import "x\\";y"; .c{}', "an escaped quote in a string"],
      ['@import "a\\\\"; .c{}', "an escaped backslash before the closing quote"],
      ["@import x\\;y; .c{}", "an escaped ; outside a string"],
      ["@import url(x.css) screen and (a\\)b); .c{}", "an escaped ) inside ( )"],
    ])("CSS-034: %j (%s)", (css) => {
      expect(prepare(css)).toStrictEqual({ css: wrap(" .c{}"), removedImports: 1 });
    });

    test.each([
      ['@import url(x) { .a{content:"\\}"} \\} } .b{}', "an escaped } in a string and outside one"],
      ['@import url(x) { a:"\\"}" } .b{}', "an escaped quote, then a } in the string"],
      ["@import url(x) { \\{ } .b{}", "an escaped { doesn't open a block"],
    ])("CSS-035: the block that ends an @import: %j (%s)", (css) => {
      expect(prepare(css)).toStrictEqual({ css: wrap(" .b{}"), removedImports: 1 });
    });
  });

  test.each([
    "@import /* ; */ url(x.css); .c{}",
    "@import url(x.css) /* } */; .c{}",
    "@import url(x) /* { */ ; .c{}",
    "@import url(x) { /* } */ a:b } .c{}",
    "@import url(x) { /* ; */ } .c{}",
    "@import url(x) { a:b /* } } */ } .c{}",
  ])("CSS-036: a ;, { or } in a comment doesn't end or open anything: %j", (css) => {
    expect(prepare(css)).toStrictEqual({ css: wrap(" .c{}"), removedImports: 1 });
  });

  // N-10 (decided 14 Dec 2026): the comment is part of the @import, which runs to the end of the text.
  test.each(["@import url(x) /* ; .c{}", "@import url(x) { /* } .c{}", ".a{} @import url(x) /* } */ /* .c{}"])(
    "CSS-037: an unterminated comment inside an @import: %j",
    (css) => {
      const expected = css.startsWith(".a{} ") ? ".a{} " : "";
      expect(prepare(css)).toStrictEqual({ css: wrap(expected), removedImports: 1 });
    },
  );
});

describe("prepareStylesheet: contract guarantees", () => {
  describe("assumes G-12: values that aren't strings count as empty", () => {
    test.each([[null], [undefined], [42]])("CSS-019: %p", (value) => {
      let result: PreparedStylesheet | undefined;
      expect(thrownBy(() => (result = prepareStylesheet(value as unknown as string)))).toBeUndefined();
      expect(result).toStrictEqual({ css: wrap(""), removedImports: 0 });
    });
  });

  const tokens = ["@import", "@IMPORT", " ", ";", "{", "}", "}", '"', "'", "/*", "*/", "url(", ")", "a", ".b", ":c", "x"];
  const rng = mulberry32(20);
  const fuzz = Array.from({ length: 2000 }, () => randomString(rng, tokens, 12));

  // N-1: escapes and line breaks, without @import, so removals can't join pieces into new
  // comment delimiters. CR is left out: minDepth() reads a lone CR as a line break.
  const escapeTokens = [" ", ";", "{", "}", "}", '"', "'", "/*", "*/", "\\", "\\", "\n", "a", "url(", ")"];
  const escapeRng = mulberry32(42);
  const escapeFuzz = Array.from({ length: 2000 }, () => randomString(escapeRng, escapeTokens, 12));

  test("CSS-042: 2,000 seeded inputs with escapes and line breaks never throw, and nothing can close @scope early", () => {
    const wrong: string[] = [];
    for (const css of escapeFuzz) {
      try {
        const result = prepare(css);
        if (!result.css.startsWith(OPEN) || !result.css.endsWith(CLOSE) || result.removedImports !== 0 || minDepth(inner(result.css)) < 0) {
          wrong.push(`${JSON.stringify(css)} → ${JSON.stringify(result)}`);
        }
      } catch (error) {
        wrong.push(`${JSON.stringify(css)} threw ${String(error)}`);
      }
    }
    expect(wrong.slice(0, 5)).toEqual([]);
  });

  test("CSS-020 and CSS-018: 2,000 seeded inputs never throw, and the output is always wrapped", () => {
    const wrong: string[] = [];
    for (const css of fuzz) {
      try {
        const result = prepare(css);
        if (!result.css.startsWith(OPEN) || !result.css.endsWith(CLOSE) || !Number.isInteger(result.removedImports) || result.removedImports < 0) {
          wrong.push(`${JSON.stringify(css)} → ${JSON.stringify(result)}`);
        }
      } catch (error) {
        wrong.push(`${JSON.stringify(css)} threw ${String(error)}`);
      }
    }
    expect(wrong.slice(0, 5)).toEqual([]);
  });

  // Runs last in this file: checks every result produced above, plus the fuzz run.
  test("CSS-029: no } in the inner text can close @scope early (G-24)", () => {
    prepareStylesheet("} .a{}");
    const escapes = results
      .filter(({ input }) => !input.includes("\\\r"))
      .filter(({ result }) => minDepth(inner(result.css)) < 0)
      .map(({ input, result }) => `${JSON.stringify(input)} → ${JSON.stringify(result.css)}`);
    expect(results.length).toBeGreaterThan(2000);
    expect(escapes.slice(0, 5)).toEqual([]);
  });
});
