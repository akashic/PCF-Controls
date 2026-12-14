import { MAX_WEB_RESOURCE_BYTES, readWebResource, WEB_RESOURCE_TYPES, webResourceQuery } from "../LinkButton/logic/webResource";
import type { WebResourceResult } from "../LinkButton/logic/webResource";
import type { WebResourceKind } from "../LinkButton/logic/types";
import { ascii, b64, b64Bytes, deepFreeze, expectFast, mulberry32, randomString, res, row, thrownBy, twoByte } from "./helpers/fixtures";

// docs/test-plan.md §2.6 and §2.7. IDs match the plan.

const N = "wbsuper_LinkButton.styles.css";
const SVG_PREFIX = "data:image/svg+xml;base64,";
const PROBLEMS = ["notFound", "ambiguous", "wrongType", "empty", "notDecodable", "tooLarge", "notSvg"];

const css = (text: string, type: unknown = 2): unknown => res(row(type, b64(text)));
const svg = (text: string, type: unknown = 11): unknown => res(row(type, b64(text)));
const failure = (problem: string) => ({ ok: false, name: N, problem });

/** Every failing result seen in this file, for WR-038. */
const failures: WebResourceResult[] = [];
function read(response: unknown, kind: WebResourceKind, name = N): WebResourceResult {
  const result = readWebResource(response, name, kind);
  if (!result.ok) {
    failures.push(result);
  }
  return result;
}

describe("webResourceQuery", () => {
  test("QRY-001: the query", () => {
    expect(webResourceQuery(N)).toBe("?$select=name,webresourcetype,content&$filter=name eq 'wbsuper_LinkButton.styles.css'&$top=2");
  });

  test("QRY-002: the name is used as given", () => {
    expect(webResourceQuery("WBSUPER_X.CSS")).toBe("?$select=name,webresourcetype,content&$filter=name eq 'WBSUPER_X.CSS'&$top=2");
  });

  describe("assumes G-28: no encoding", () => {
    test("QRY-003: path characters are inserted as they are", () => {
      expect(webResourceQuery("wbsuper_/css/a-b.v2.css")).toBe(
        "?$select=name,webresourcetype,content&$filter=name eq 'wbsuper_/css/a-b.v2.css'&$top=2",
      );
    });
  });
});

describe("readWebResource: reading", () => {
  test("WR-000: constants", () => {
    expect(WEB_RESOURCE_TYPES).toStrictEqual({ css: 2, svg: 11 });
    expect(MAX_WEB_RESOURCE_BYTES).toBe(102400);
  });

  test("WR-001: a stylesheet", () => {
    expect(read(css("a{color:red}"), "css")).toStrictEqual({ ok: true, kind: "css", name: N, text: "a{color:red}" });
  });

  test("WR-002: an icon", () => {
    const content = b64('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"/>');
    expect(read(res(row(11, content)), "svg")).toStrictEqual({ ok: true, kind: "svg", name: N, dataUri: SVG_PREFIX + content });
  });

  test("WR-003: the data URI uses the stored Base64, BOM included", () => {
    const content = b64("\uFEFF<svg/>");
    expect(read(res(row(11, content)), "svg")).toMatchObject({ ok: true, dataUri: SVG_PREFIX + content });
  });

  test("WR-004: a leading BOM is dropped from CSS; one inside is kept", () => {
    expect(read(css("\uFEFFa{}"), "css")).toMatchObject({ ok: true, text: "a{}" });
    expect(read(css("a{}\uFEFFb{}"), "css")).toMatchObject({ ok: true, text: "a{}\uFEFFb{}" });
  });

  test("WR-005: UTF-8", () => {
    const text = "/* café — ✓ 😀 */ .x::after{content:'→'}";
    expect(read(css(text), "css")).toMatchObject({ ok: true, text });
  });

  describe("assumes G-19: the row's name isn't checked", () => {
    test.each([
      ["in another case", row(2, b64("a{}"), "WBSUPER_LINKBUTTON.STYLES.CSS")],
      ["missing", { webresourcetype: 2, content: b64("a{}") }],
    ])("WR-006: the row's name %s", (_label, theRow) => {
      expect(read(res(theRow), "css")).toStrictEqual({ ok: true, kind: "css", name: N, text: "a{}" });
    });
  });

  test("WR-007: no rows", () => {
    const result = read(res(), "css");
    expect(result).toMatchObject(failure("notFound"));
    expect(result.ok ? "" : result.message).toContain(N);
  });

  test.each([
    ["null", null],
    ["undefined", undefined],
    ["a string", "x"],
    ["a number", 42],
    ["an array", []],
    ["an array of rows", [row(2, b64("a{}"))]],
    ["an empty object", {}],
    ["entities null", { entities: null }],
    ["entities a string", { entities: "x" }],
    ["entities array-like", { entities: { 0: row(2, b64("a{}")), length: 1 } }],
    ["the raw OData shape", { value: [row(2, b64("a{}"))] }],
  ])("WR-008: %s is notFound", (_label, response) => {
    expect(read(response, "css")).toMatchObject(failure("notFound"));
  });

  test.each([
    ["two rows", res(row(2, b64("a{}")), row(2, b64("b{}")))],
    ["three rows", res(row(2, b64("a{}")), row(2, b64("b{}")), row(2, b64("c{}")))],
  ])("WR-009: %s are ambiguous", (_label, response) => {
    expect(read(response, "css")).toMatchObject(failure("ambiguous"));
  });

  describe("assumes G-15: the TSDoc order of checks", () => {
    test("WR-010: the row count comes first", () => {
      expect(read(res(row(5, ""), row(2, b64("a{}"))), "css")).toMatchObject(failure("ambiguous"));
    });

    test("WR-037: type before content, decoding before size, size before the SVG sniff", () => {
      expect(read(res(row(11, "")), "css")).toMatchObject(failure("wrongType"));
      expect(read(res(row(2, b64Bytes(Buffer.alloc(140_000, 0xff)))), "css")).toMatchObject(failure("notDecodable"));
      expect(read(svg("<html>" + ascii(120_000)), "svg")).toMatchObject(failure("tooLarge"));
    });
  });

  test.each([[11], [3], [5], [1], [4], [0], [null], [undefined], [2.5]])("WR-011: type %p for css is wrongType", (type) => {
    expect(read(res(row(type, b64("a{}"))), "css")).toMatchObject(failure("wrongType"));
  });

  test.each([[2], [5], [3]])("WR-011: type %p for svg is wrongType", (type) => {
    expect(read(res(row(type, b64("<svg/>"))), "svg")).toMatchObject(failure("wrongType"));
  });

  test("WR-012: the type is checked per kind", () => {
    const type2 = res(row(2, b64("<svg/>")));
    const type11 = res(row(11, b64("<svg/>")));
    expect(read(type2, "css")).toMatchObject({ ok: true, kind: "css" });
    expect(read(type2, "svg")).toMatchObject(failure("wrongType"));
    expect(read(type11, "svg")).toMatchObject({ ok: true, kind: "svg" });
    expect(read(type11, "css")).toMatchObject(failure("wrongType"));
  });

  test("WR-013: a type given as a string is wrongType (G-19)", () => {
    expect(read(res(row("2", b64("a{}"))), "css")).toMatchObject(failure("wrongType"));
    expect(read(res(row("11", b64("<svg/>"))), "svg")).toMatchObject(failure("wrongType"));
  });

  test.each([
    ["missing", { name: N, webresourcetype: 2 }],
    ["null", row(2, null)],
    ["empty", row(2, "")],
    ["spaces", row(2, "   ")],
    ["a line break", row(2, "\n")],
  ])("WR-014: content %s is empty", (_label, theRow) => {
    expect(read(res(theRow), "css")).toMatchObject(failure("empty"));
  });

  describe("assumes G-12: content that isn't a string is empty", () => {
    test.each([[42], [{}], [[]]])("WR-015: content %p", (content) => {
      let result: WebResourceResult | undefined;
      expect(thrownBy(() => (result = read(res(row(2, content)), "css")))).toBeUndefined();
      expect(result).toMatchObject(failure("empty"));
    });
  });
});

describe("readWebResource: decoding", () => {
  test.each(["@@@@", "a", "YQ=", "YQ===", "====", "YW-_", "YWJj$", 'x"); background:url(https://evil/', "PHN2Zz4=<script>"])(
    "WR-016: invalid Base64 %j is notDecodable",
    (content) => {
      expect(read(res(row(2, content)), "css")).toMatchObject(failure("notDecodable"));
    },
  );

  describe("assumes G-17: forgiving Base64 (whitespace and missing padding)", () => {
    test("WR-017: unpadded", () => {
      expect(read(res(row(2, "YQ")), "css")).toMatchObject({ ok: true, text: "a" });
    });

    test("WR-017: with whitespace", () => {
      expect(read(res(row(2, "YW Jj\n")), "css")).toMatchObject({ ok: true, text: "abc" });
    });
  });

  test("WR-017: the svg data URI drops whitespace from the content (G-17)", () => {
    const content = b64("<svg/>");
    const spaced = `${content.slice(0, 2)} ${content.slice(2, 4)}\t${content.slice(4, 6)}\r\n${content.slice(6)}`;
    expect(read(res(row(11, spaced)), "svg")).toStrictEqual({ ok: true, kind: "svg", name: N, dataUri: SVG_PREFIX + content });
  });

  const invalidUtf8: [string, number[]][] = [
    ["a bad continuation", [0xc3, 0x28]],
    ["an overlong encoding", [0xc0, 0xaf]],
    ["a surrogate", [0xed, 0xa0, 0x80]],
    ["a truncated sequence", [0xe2, 0x82]],
    ["0xFF", [0xff]],
    ["a 5-byte sequence", [0xf8, 0x88, 0x80, 0x80, 0x80]],
    ["a code point above U+10FFFF", [0xf4, 0x90, 0x80, 0x80]],
    ["a truncated sequence at the end", [0x61, 0x7b, 0x7d, 0xc3]],
  ];
  for (const kind of ["css", "svg"] as const) {
    test.each(invalidUtf8)(`WR-018: ${kind} with %s is notDecodable`, (_label, bytes) => {
      expect(read(res(row(WEB_RESOURCE_TYPES[kind], b64Bytes(bytes))), kind)).toMatchObject(failure("notDecodable"));
    });
  }

  test("WR-019: control characters are valid UTF-8", () => {
    expect(read(css("a{}\u0000\u0001"), "css")).toMatchObject({ ok: true, text: "a{}\u0000\u0001" });
  });

  describe("assumes G-20: whitespace-only CSS isn't empty", () => {
    test("WR-042", () => {
      expect(read(css("  \n"), "css")).toMatchObject({ ok: true, text: "  \n" });
    });
  });

  describe("assumes G-16: only one leading BOM is dropped", () => {
    test("WR-043", () => {
      expect(read(css("\uFEFF\uFEFFa{}"), "css")).toMatchObject({ ok: true, text: "\uFEFFa{}" });
    });
  });
});

describe("readWebResource: size", () => {
  test("WR-020: exactly 100 KB is allowed, one byte more isn't", () => {
    const atLimit = read(css(ascii(102400)), "css");
    expect(atLimit.ok && atLimit.kind === "css" ? atLimit.text.length : -1).toBe(102400);
    expect(read(css(ascii(102401)), "css")).toMatchObject(failure("tooLarge"));
  });

  test("WR-021: the limit is bytes, not characters", () => {
    expect(Buffer.byteLength(twoByte(51200))).toBe(102400);
    expect(read(css(twoByte(51200)), "css")).toMatchObject({ ok: true });
    expect(read(css(twoByte(51200) + "a"), "css")).toMatchObject(failure("tooLarge"));
  });

  test("WR-022: decoded bytes, not the Base64 length", () => {
    expect(b64(ascii(102400))).toHaveLength(136536);
    expect(read(css(ascii(102400)), "css")).toMatchObject({ ok: true });
  });

  describe("assumes G-16: the BOM counts toward the size", () => {
    test("WR-023", () => {
      expect(read(css("\uFEFF" + ascii(102397)), "css")).toMatchObject({ ok: true });
      expect(read(css("\uFEFF" + ascii(102398)), "css")).toMatchObject(failure("tooLarge"));
    });
  });

  test("WR-024: the limit applies to icons", () => {
    expect(read(svg("<svg>" + ascii(102396)), "svg")).toMatchObject(failure("tooLarge"));
    expect(read(svg("<svg>" + ascii(102395)), "svg")).toMatchObject({ ok: true });
  });
});

describe("readWebResource: the SVG sniff", () => {
  test.each(["<svg>", "<svg/>", '<svg xmlns="http://www.w3.org/2000/svg">', "<svg\nviewBox='0 0 1 1'>", "<svg\tx='1'>", "<svg\r\n>"])(
    "WR-025: %j is an SVG",
    (text) => {
      expect(read(svg(text), "svg")).toMatchObject({ ok: true, kind: "svg" });
    },
  );

  const xmlDecl = '<?xml version="1.0" encoding="UTF-8" standalone="no"?>';
  const comment = "<!-- Generator: Adobe Illustrator 27.0 -->";
  const doctype = '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">';
  test.each([
    ["a BOM", "\uFEFF<svg>"],
    ["whitespace", "\n\t  <svg>"],
    ["an XML declaration", `${xmlDecl}\n<svg>`],
    ["a comment", `${comment}\n<svg>`],
    ["a DOCTYPE", `${doctype}\n<svg>`],
    ["all of them", `\uFEFF${xmlDecl}\n${comment}\n${doctype}\n<!-- more -->\n<svg>`],
    ["two comments", "<!-- a --><!-- b --><svg>"],
    ["a comment holding angle brackets", "<!-- a > b <svg> -->\n<svg>"],
  ])("WR-026: a prolog with %s", (_label, text) => {
    expect(read(svg(text), "svg")).toMatchObject({ ok: true, kind: "svg" });
  });

  test.each(["<html><svg>", "<script>alert(1)</script><svg>", "text<svg>", "<svgx>", "<svg-icon>", "< svg>", "<g/>", "<!DOCTYPE html><html>", '<?xml version="1.0"?>', "   ", "\u0089PNG\r\n"])(
    "WR-027: %j isn't an SVG",
    (text) => {
      expect(read(svg(text), "svg")).toMatchObject(failure("notSvg"));
    },
  );

  test.each(["<!-- <svg> -->\n<html/>", "<!-- <svg>"])("WR-028: a comment can't hide a fake root: %j", (text) => {
    expect(read(svg(text), "svg")).toMatchObject(failure("notSvg"));
  });

  describe("assumes G-18: SVG sniff details", () => {
    test("WR-029: a namespace-prefixed root isn't accepted", () => {
      expect(read(svg('<svg:svg xmlns:svg="http://www.w3.org/2000/svg">'), "svg")).toMatchObject(failure("notSvg"));
    });

    test("WR-030: upper case isn't accepted", () => {
      expect(read(svg("<SVG>"), "svg")).toMatchObject(failure("notSvg"));
    });

    test("WR-031: other processing instructions aren't accepted", () => {
      expect(read(svg('<?xml-stylesheet href="x.css"?>\n<svg>'), "svg")).toMatchObject(failure("notSvg"));
    });

    test("WR-032: a DOCTYPE with an internal subset is accepted", () => {
      const text = '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd" [\n<!ENTITY ns_svg "http://www.w3.org/2000/svg">\n]>\n<svg>';
      expect(read(svg(text), "svg")).toMatchObject({ ok: true });
    });

    test("WR-033: whitespace before the XML declaration is accepted", () => {
      expect(read(svg('  <?xml version="1.0"?><svg>'), "svg")).toMatchObject({ ok: true });
    });
  });

  test("WR-034: scripts aren't the sniff's business; the stored content is used unchanged", () => {
    const content = b64('<svg onload="alert(1)"><script>alert(1)</script></svg>');
    expect(read(res(row(11, content)), "svg")).toStrictEqual({ ok: true, kind: "svg", name: N, dataUri: SVG_PREFIX + content });
  });

  test.each(["<svg>", "<html>"])("WR-035: CSS isn't sniffed: %j", (text) => {
    expect(read(css(text), "css")).toMatchObject({ ok: true, kind: "css", text });
  });

  test.each([
    ["14,000 empty comments, then <svg>", "<!---->".repeat(14_000) + "<svg>", true],
    ["25,000 unterminated comment openers", "<!--".repeat(25_000), false],
    ["102,000 spaces, then <svg>", " ".repeat(102_000) + "<svg>", true],
    ["a DOCTYPE with 50,000 brackets", "<!DOCTYPE " + "[".repeat(50_000), false],
  ])("WR-040: %s, quickly", (_label, text, accepted) => {
    const result = expectFast(() => read(svg(text), "svg"));
    expect(result).toMatchObject(accepted ? { ok: true } : failure("notSvg"));
  });
});

describe("readWebResource: malformed rows and DOCTYPEs", () => {
  // One row, so not notFound by count; but there's no webresourcetype or content to read.
  // notFound or wrongType are both defensible (N-11).
  test.each([[null], [undefined], [42], ["x"], [true]])("WR-044: a single row that isn't an object: %p", (theRow) => {
    for (const kind of ["css", "svg"] as const) {
      let result: WebResourceResult | undefined;
      expect(thrownBy(() => (result = read(res(theRow), kind)))).toBeUndefined();
      expect(result?.ok).toBe(false);
      expect(result).toMatchObject({ name: N });
      expect(["notFound", "wrongType"]).toContain(result?.ok === false ? result.problem : "ok");
      expect(result?.ok === false ? result.message : "").toContain(N);
    }
  });

  const subset = '<!ENTITY ns_svg "http://www.w3.org/2000/svg">';
  test.each([
    ["no closing > at all", "<!DOCTYPE svg"],
    ["no closing > before <svg>", '<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd"\n<svg>'],
    ["no closing > and no identifiers", "<!DOCTYPE svg\n<svg>"],
    ["an internal subset with no ]", `<!DOCTYPE svg [\n${subset}\n<svg>`],
    ["an internal subset with no ], at the end", "<!DOCTYPE svg ["],
    ["a closed subset with no > after it", `<!DOCTYPE svg [\n${subset}\n]\n<svg>`],
    ["a closed subset with no > at the end", "<!DOCTYPE svg []"],
    ["an unclosed subset with 5,000 declarations", "<!DOCTYPE svg [" + "<!ENTITY a 'b'>".repeat(5000) + "<svg>"],
  ])("WR-045: a malformed DOCTYPE (%s) is notSvg", (_label, text) => {
    expect(expectFast(() => read(svg(text), "svg"))).toMatchObject(failure("notSvg"));
  });
});

describe("readWebResource: contract guarantees", () => {
  const rng = mulberry32(39);
  const contentTokens = ["PHN2Zz4=", "YQ==", "PD94bWw", "@", "-", "_", " ", "\n", "=", "A", "/", "+", "\"", ")", ";", "<svg>", "\uFEFF"];
  const shapes: (() => unknown)[] = [
    () => res(row([2, 11, "2", null, 3][Math.floor(rng() * 5)], randomString(rng, contentTokens, 6))),
    () => res(row(11, b64(randomString(rng, ["<svg>", "<!--", "-->", "<?xml ?>", "<!DOCTYPE x>", " ", "\n", "<html>", "\uFEFF", "a"], 6)))),
    () => res(row(2, b64Bytes(Array.from({ length: Math.floor(rng() * 8) }, () => Math.floor(rng() * 256))))),
    () => res(),
    () => res(row(2, "YQ=="), row(2, "YQ==")),
    () => [null, undefined, 42, "x", {}, { entities: {} }][Math.floor(rng() * 6)],
  ];
  const fuzz = Array.from({ length: 2000 }, () => shapes[Math.floor(rng() * shapes.length)]());

  test("WR-039: 2,000 seeded responses never throw, and every result has a valid shape", () => {
    const wrong: string[] = [];
    fuzz.forEach((response, i) => {
      for (const kind of ["css", "svg"] as const) {
        try {
          const result = read(response, kind);
          const valid = result.ok
            ? result.kind === kind && result.name === N && (result.kind === "css" ? typeof result.text === "string" : typeof result.dataUri === "string")
            : PROBLEMS.includes(result.problem);
          if (!valid) {
            wrong.push(`${i}/${kind}: ${JSON.stringify(result)}`);
          }
        } catch (error) {
          wrong.push(`${i}/${kind}: threw ${String(error)}`);
        }
      }
    });
    expect(wrong.slice(0, 5)).toEqual([]);
  });

  test("WR-036: an accepted data URI is only Base64 characters (G-17: no whitespace)", () => {
    const uris: string[] = [];
    for (const response of fuzz) {
      const result = readWebResource(response, N, "svg");
      if (result.ok && result.kind === "svg") {
        uris.push(result.dataUri);
      }
    }
    uris.push(...[res(row(11, b64("<svg/>"))), res(row(11, " PHN2 Zy8+\n"))].map((response) => {
      const result = readWebResource(response, N, "svg");
      return result.ok && result.kind === "svg" ? result.dataUri : SVG_PREFIX + "(not ok)";
    }));
    const bad = uris.filter((uri) => !/^data:image\/svg\+xml;base64,[A-Za-z0-9+/=]*$/.test(uri));
    expect(bad).toEqual([]);
  });

  test("WR-041: pure: a frozen response, read twice", () => {
    const response = deepFreeze(res(row(2, b64("\uFEFFa{}"))));
    let first: WebResourceResult | undefined;
    expect(thrownBy(() => (first = readWebResource(response, N, "css")))).toBeUndefined();
    expect(readWebResource(response, N, "css")).toStrictEqual(first);
  });

  // Runs last in this file: checks every failure the tests above produced.
  test("WR-038: every failure names the web resource and gives one of the seven problems", () => {
    read(res(), "css");
    expect(failures.length).toBeGreaterThan(50);
    const wrong = failures.filter(
      (result) => result.ok || result.name !== N || !PROBLEMS.includes(result.problem) || !result.message?.includes(N),
    );
    expect(wrong.slice(0, 5)).toEqual([]);
  });
});
