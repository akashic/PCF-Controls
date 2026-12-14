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
 * character in a string, and an unescaped line break ends the string. Below 0
 * means a `}` could close `@scope` early.
 */
function minDepth(css: string): number {
  let depth = 0;
  let min = 0;
  for (let i = 0; i < css.length; i++) {
    const ch = css[i];
    if (ch === "/" && css[i + 1] === "*") {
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

  describe("assumes N-1: strings follow the CSS tokenizer", () => {
    test("CSS-028: an escaped quote doesn't end the string", () => {
      expect(prepare('a{content:"\\"}"} }')).toStrictEqual({ css: wrap('a{content:"\\"}"} '), removedImports: 0 });
    });

    test.each(['.a{content:"x\n} } .b{color:red}"}', ".a{content:'x\r\n} } .b{color:red}'}", '.a{content:"x\f}} .b{}"}'])(
      "CSS-030: a line break ends a string, so the braces after it can't close @scope: %j",
      (css) => {
        expect(minDepth(inner(prepare(css).css))).toBeGreaterThanOrEqual(0);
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

  describe("assumes N-8: no @import text is left after removal", () => {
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

  describe("assumes N-6: an @import inside a block is counted", () => {
    test("CSS-027", () => {
      expect(prepare(".a{@import x} .b{}").removedImports).toBe(1);
    });
  });

  test.each([".import{}", "a{content:'import'}"])("CSS-015: the word import alone is kept: %j", (css) => {
    expect(prepare(css)).toStrictEqual({ css: wrap(css), removedImports: 0 });
  });

  describe("assumes G-23(d): other at-rules that start with 'import' are kept", () => {
    test.each(["@imports x;", "@import-foo x;"])("CSS-015: %j", (css) => {
      expect(prepare(css)).toStrictEqual({ css: wrap(css), removedImports: 0 });
    });
  });

  test.each([
    ["/* @import 'x'; */ a{}", "a{}"],
    ["a::after{content:'@import x;'}", "a::after{"],
  ])("CSS-016: @import in a comment or string doesn't throw, and the rule survives: %j", (css, kept) => {
    let result: PreparedStylesheet | undefined;
    expect(thrownBy(() => (result = prepare(css)))).toBeUndefined();
    expect(result?.css).toContain(kept);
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

describe("prepareStylesheet: contract guarantees", () => {
  describe("assumes G-12: values that aren't strings count as empty", () => {
    test.each([[null], [undefined], [42]])("CSS-019: %p", (value) => {
      let result: PreparedStylesheet | undefined;
      expect(thrownBy(() => (result = prepareStylesheet(value as unknown as string)))).toBeUndefined();
      expect(result).toStrictEqual({ css: wrap(""), removedImports: 0 });
    });
  });

  // N-1: newline and backslash are left out, so the scanner in minDepth() can't disagree with a valid reading.
  const tokens = ["@import", "@IMPORT", " ", ";", "{", "}", "}", '"', "'", "/*", "*/", "url(", ")", "a", ".b", ":c", "x"];
  const rng = mulberry32(20);
  const fuzz = Array.from({ length: 2000 }, () => randomString(rng, tokens, 12));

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
      .filter(({ input }) => !/[\n\\]/.test(input))
      .filter(({ result }) => minDepth(inner(result.css)) < 0)
      .map(({ input, result }) => `${JSON.stringify(input)} → ${JSON.stringify(result.css)}`);
    expect(results.length).toBeGreaterThan(2000);
    expect(escapes.slice(0, 5)).toEqual([]);
  });
});
