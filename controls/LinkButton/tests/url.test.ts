import { checkEdit, checkUrl, EDIT_MESSAGES } from "../LinkButton/logic/url";
import type { UrlCheck } from "../LinkButton/logic/url";
import { expectFast, mulberry32, randomString, thrownBy } from "./helpers/fixtures";
import { DEFAULT_IGNORABLE, DEFAULT_IGNORABLE_RANGES, prefixed, RLO, safeHrefProblems, TAG_A, URL_CORPUS, URL_FUZZ_TOKENS, ZWSP } from "./helpers/urls";

// docs/test-plan.md §2.1 and §2.2. IDs match the plan.

const ok = (href: string, kind: "web" | "app"): UrlCheck => ({ ok: true, href, kind });
const fail = (problem: string) => ({ ok: false, problem });

describe("checkUrl: allowed web links", () => {
  test.each([
    ["URL-001", "https://example.com/path?q=1#f", "https://example.com/path?q=1#f"],
    ["URL-002", "http://example.com", "http://example.com/"],
    ["URL-003 no scheme", "www.example.com", "https://www.example.com/"],
    ["URL-004 no scheme, with a path", "example.com/path?q=1#f", "https://example.com/path?q=1#f"],
    ["URL-005 protocol-relative", "//example.com/x", "https://example.com/x"],
    ["URL-006 spaces trimmed", "  https://example.com  ", "https://example.com/"],
    ["URL-006 tabs and line breaks trimmed", "\t\nhttps://example.com\r\n", "https://example.com/"],
    ["URL-007 upper-case scheme", "HTTPS://EXAMPLE.COM/Path", "https://example.com/Path"],
    ["URL-007 mixed-case scheme", "HtTp://example.com", "http://example.com/"],
    ["URL-008 scheme without slashes", "https:example.com", "https://example.com/"],
    ["URL-009 three slashes", "///example.com", "https://example.com/"],
    ["URL-010 IPv4 and port", "https://127.0.0.1:8443/x", "https://127.0.0.1:8443/x"],
    ["URL-010 IPv6", "https://[::1]/", "https://[::1]/"],
    ["URL-011 IDN homograph (G-06)", "https://exаmple.com", "https://xn--exmple-4nf.com/"],
  ])("%s: %j", (_id, value, href) => {
    expect(checkUrl(value)).toStrictEqual(ok(href, "web"));
  });

  describe("assumes G-02: trimming is String.prototype.trim", () => {
    test("URL-012: a BOM and a no-break space around the value are trimmed", () => {
      expect(checkUrl("\uFEFFhttps://example.com\u00A0")).toStrictEqual(ok("https://example.com/", "web"));
    });
  });
});

describe("checkUrl: allowed app links", () => {
  test.each([
    ["URL-020", "mailto:someone@example.com", "mailto:someone@example.com"],
    ["URL-021", "mailto:a@example.com?subject=Hi&cc=b@example.com", "mailto:a@example.com?subject=Hi&cc=b@example.com"],
    ["URL-022", "tel:+61396004000", "tel:+61396004000"],
    ["URL-023", "msteams:/l/chat/0/0?users=a@example.com", "msteams:/l/chat/0/0?users=a@example.com"],
    ["URL-024 MAILTO", "MAILTO:A@EXAMPLE.COM", "mailto:A@EXAMPLE.COM"],
    ["URL-024 Tel", "Tel:+61396004000", "tel:+61396004000"],
    ["URL-024 MsTeams", "MsTeams:/l/chat/0/0", "msteams:/l/chat/0/0"],
  ])("%s: %j", (_id, value, href) => {
    expect(checkUrl(value)).toStrictEqual(ok(href, "app"));
  });

  describe("assumes G-07: empty app links are allowed", () => {
    test.each(["mailto:", "tel:", "msteams:"])("URL-025: %j", (value) => {
      expect(checkUrl(value)).toStrictEqual(ok(value, "app"));
    });
  });
});

describe("checkUrl: Office links", () => {
  test.each([
    ["URL-030 long form", "ms-word:ofe|u|https://contoso.sharepoint.com/a.docx", "ms-word:ofe|u|https://contoso.sharepoint.com/a.docx"],
    ["URL-031 short form", "ms-excel:https://contoso.sharepoint.com/b.xlsx", "ms-excel:https://contoso.sharepoint.com/b.xlsx"],
    ["URL-032 http document", "ms-powerpoint:ofe|u|http://intranet.example/c.pptx", "ms-powerpoint:ofe|u|http://intranet.example/c.pptx"],
    ["URL-033 MS-WORD", "MS-WORD:ofe|u|https://x.example/a.docx", "ms-word:ofe|u|https://x.example/a.docx"],
    ["URL-033 Ms-Excel", "Ms-Excel:https://x.example/b.xlsx", "ms-excel:https://x.example/b.xlsx"],
    ["URL-043 a space in the document name (G-05)", "ms-word:ofe|u|https://x.example/My Doc.docx", "ms-word:ofe|u|https://x.example/My Doc.docx"],
  ])("%s: %j", (_id, value, href) => {
    expect(checkUrl(value)).toStrictEqual(ok(href, "app"));
  });

  describe("G-03 (decided 14 Dec 2026): Office link grammar", () => {
    test("URL-034: the carried scheme is case-insensitive", () => {
      expect(checkUrl("ms-word:ofe|u|HTTPS://x.example/a.docx")).toStrictEqual(ok("ms-word:ofe|u|HTTPS://x.example/a.docx", "app"));
    });

    test("URL-035: open for view (ofv) is allowed", () => {
      expect(checkUrl("ms-word:ofv|u|https://x.example/a.docx")).toStrictEqual(ok("ms-word:ofv|u|https://x.example/a.docx", "app"));
    });

    test.each(["ms-word:", "ms-excel:ofe|u|"])("URL-041: no document: %j", (value) => {
      expect(checkUrl(value)).toStrictEqual(fail("officeTargetNotAllowed"));
    });

    test.each(["ms-word:ofe|u|contoso.sharepoint.com/a.docx", "ms-word:www.example.com/a.docx"])(
      "URL-042: a carried address without a scheme isn't given https://: %j",
      (value) => {
        expect(checkUrl(value)).toStrictEqual(fail("officeTargetNotAllowed"));
      },
    );
  });

  const maliciousOffice = (scheme: string): string[] => [
    `${scheme}:ofe|u|javascript:alert(1)`, // URL-036
    `${scheme}:javascript:alert(1)`, // URL-037
    `${scheme}:ofe|u|file:///C:/x.docx`, // URL-038
    `${scheme}:file://attacker/share/x.xlsx`,
    `${scheme}:ofe|u|\\\\attacker\\share\\x.docx`,
    `${scheme}:ofe|u|//attacker/share/x.docx`,
    `${scheme}:ofe|u|data:text/html,x`, // URL-039
    `${scheme}:vbscript:x`,
    `${scheme}:ofe|u|ms-word:ofe|u|https://x.example/a.docx`,
    `${scheme}:ofe|u|httpsx://x`, // URL-040
    `${scheme}:ofe|u|https-evil://x`,
    `${scheme}:httpx://x`,
    `${scheme}:ofe|u|https`,
  ];

  test.each(maliciousOffice("ms-word"))("URL-036 to URL-040: ms-word carrying a disallowed address: %j", (value) => {
    expect(checkUrl(value)).toStrictEqual(fail("officeTargetNotAllowed"));
  });

  test.each([...maliciousOffice("ms-excel"), ...maliciousOffice("ms-powerpoint")])(
    "URL-044: the same checks for ms-excel and ms-powerpoint: %j",
    (value) => {
      expect(checkUrl(value)).toStrictEqual(fail("officeTargetNotAllowed"));
    },
  );

  // §5.1 as amended on 14 Dec 2026, after fault seeding.
  const OFFICE = ["ms-word", "ms-excel", "ms-powerpoint"];

  test.each(
    OFFICE.flatMap((scheme) =>
      ["OFE|u|", "OfV|U|", "ofe|U|", "OFV|u|", "oFe|u|"].map((command) => [`${scheme}:${command}https://a.com/d.docx`]),
    ),
  )("URL-100: the command and its |u| are accepted in any case: %j", (value) => {
    expect(checkUrl(value)).toStrictEqual(ok(new URL(value).href, "app"));
  });

  test.each(
    OFFICE.flatMap((scheme) => [
      `${scheme}:nft|u|https://a.com/t.dotx|s|https://a.com/f`,
      `${scheme}:NFT|u|https://a.com/t.dotx`,
      `${scheme}:Nft|U|https://a.com/t.dotx|s|https://a.com/f`,
      `${scheme}:nft|u|https://a.com/t.dotx`,
    ]),
  )("URL-101: the nft command is refused in any case, whatever its addresses: %j", (value) => {
    expect(checkUrl(value)).toStrictEqual(fail("officeTargetNotAllowed"));
  });

  test.each(
    OFFICE.flatMap((scheme) => [
      `${scheme}:ofe|u|https://a.com/d|s|javascript:alert(1)`,
      `${scheme}:https://a.com/d|s|javascript:alert(1)`,
      `${scheme}:ofe|u|https://a.com/d|s|https://b.com`,
      `${scheme}:https://a.com/d|s|https://b.com`,
      `${scheme}:OFV|U|https://a.com/a|b.docx`,
      `${scheme}:ofe|u|https://a.com/d?x=1|2`,
      `${scheme}:https://a.com/d|`,
    ]),
  )("URL-102: a literal | in the carried address is refused, in the long and short forms: %j", (value) => {
    expect(checkUrl(value)).toStrictEqual(fail("officeTargetNotAllowed"));
  });

  test.each([
    "ms-word:ofe|u|https://a.com/d%7Cx.docx",
    "ms-word:ofv|u|https://a.com/d%7cx.docx",
    "ms-excel:https://a.com/d%7Cx.xlsx",
    "ms-powerpoint:OFE|U|https://a.com/d?x=1%7C2",
  ])("URL-103: an encoded pipe is accepted: %j", (value) => {
    expect(checkUrl(value)).toStrictEqual(ok(new URL(value).href, "app"));
  });

  test.each(
    OFFICE.flatMap((scheme) => [
      `${scheme}:abc|u|https://a.com/d.docx`,
      `${scheme}:ofx|u|https://a.com/d.docx`,
      `${scheme}:ofe|https://a.com/d.docx`,
      `${scheme}:ofe|x|https://a.com/d.docx`,
      `${scheme}:ofe||https://a.com/d.docx`,
      `${scheme}:ofe|u|ofe|u|https://a.com/d.docx`,
      `${scheme}:|u|https://a.com/d.docx`,
    ]),
  )("URL-104: only ofe|u|, ofv|u| and the short form are accepted: %j", (value) => {
    expect(checkUrl(value)).toStrictEqual(fail("officeTargetNotAllowed"));
  });

  test("URL-040: a carried 'https:' with nothing after it is refused", () => {
    expect(checkUrl("ms-word:ofe|u|https:").ok).toBe(false);
  });
});

describe("checkUrl: app-relative and near-relative values", () => {
  test.each([
    ["URL-050", "/main.aspx?pagetype=entityrecord"],
    ["URL-051", "/"],
    ["URL-052 after trimming", "  /main.aspx"],
    ["URL-053 slash-backslash", "/\\evil.example"],
  ])("%s: %j is relativePath", (_id, value) => {
    expect(checkUrl(value)).toStrictEqual(fail("relativePath"));
  });

  test.each([
    ["URL-054", "//"],
    ["URL-055 query only", "?pagetype=x"],
    ["URL-055 fragment only", "#frag"],
  ])("%s: %j is unparseable", (_id, value) => {
    expect(checkUrl(value)).toStrictEqual(fail("unparseable"));
  });

  describe("assumes G-04: a value without a scheme always gets https://", () => {
    test("URL-056: main.aspx without a leading slash becomes a host", () => {
      expect(checkUrl("main.aspx?pagetype=entityrecord")).toStrictEqual(ok("https://main.aspx/?pagetype=entityrecord", "web"));
    });
  });

  test.each([
    ["\\\\evil.example\\x", "https://evil.example/x"],
    ["\\/evil.example", "https://evil.example/"],
  ])("URL-057: backslash host %j is an https web link, never relative or file:", (value, href) => {
    expect(checkUrl(value)).toStrictEqual(ok(href, "web"));
  });
});

describe("checkUrl: schemes not allowed", () => {
  test.each([
    ["URL-060", "javascript:alert(1)"],
    ["URL-061", "JavaScript:alert(1)"],
    ["URL-061", "JAVASCRIPT:alert(1)"],
    ["URL-062 leading spaces", "  javascript:alert(1)"],
    ["URL-062 leading line break and tab", "\n\tjavascript:alert(1)"],
  ])("%s: %j", (_id, value) => {
    expect(checkUrl(value)).toStrictEqual(fail("schemeNotAllowed"));
  });

  describe("assumes G-02: trimming is String.prototype.trim", () => {
    test.each(["\u00A0javascript:alert(1)", "\uFEFFjavascript:alert(1)"])("URL-062: %j is refused", (value) => {
      expect(checkUrl(value)).toStrictEqual(fail("schemeNotAllowed"));
    });
  });

  test.each(["\u0000javascript:alert(1)", "\u0001javascript:alert(1)", "\u001Fjavascript:alert(1)", "\u0001 javascript:alert(1)"])(
    "URL-063: a leading C0 control, which the browser would strip, is unparseable: %j",
    (value) => {
      expect(checkUrl(value)).toStrictEqual(fail("unparseable"));
    },
  );

  test.each(["java\tscript:alert(1)", "java\nscript:alert(1)", "java\rscript:alert(1)", "javascript\n:alert(1)", "java\tscript://example.com/%0Aalert(1)"])(
    "URL-064: a tab or line break the browser would remove is unparseable: %j",
    (value) => {
      expect(checkUrl(value)).toStrictEqual(fail("unparseable"));
    },
  );

  test.each(["%6Aavascript:alert(1)", "javascript%3Aalert(1)", "java%0Ascript:alert(1)", "\\u006aavascript:alert(1)"])(
    "URL-065: percent- and escape-encoded javascript: %j is refused",
    (value) => {
      expect(checkUrl(value).ok).toBe(false);
    },
  );

  describe("assumes G-08: entity-encoded javascript: need not be refused, only never become javascript:", () => {
    test.each(["javascript&colon;alert(1)", "&#106;avascript:alert(1)", "&#x6A;avascript:alert(1)"])("URL-065: %j", (value) => {
      const result = checkUrl(value);
      if (result.ok) {
        expect(result.kind).toBe("web");
        expect(new URL(result.href).protocol).toBe("https:");
      } else {
        expect(result.ok).toBe(false);
      }
    });
  });

  test.each([
    "data:text/html,<script>alert(1)</script>",
    "data:image/svg+xml;base64,PHN2Zz4=",
    "vbscript:msgbox(1)",
    "file:///C:/Windows/win.ini",
    "file://attacker/share",
    "blob:https://example.com/uuid",
    "about:blank",
    "view-source:https://example.com",
    "ms-msdt:/id PCWDiagnostic",
    "ms-officecmd:{}",
    "search-ms:query=x",
    "ms-settings:",
    "intent://x#Intent;end",
    "ftp://example.com",
    "sms:+61400000000",
    "callto:x",
    "skype:x",
    "chrome://settings",
    "jar:https://x!/",
    "ws://x",
    "wss://x",
    "ldap://x",
    "smb://x",
  ])("URL-066: %j", (value) => {
    expect(checkUrl(value)).toStrictEqual(fail("schemeNotAllowed"));
  });

  test.each([
    "mailtox:a@b",
    "mailto2:a",
    "telx:1",
    "tel-evil:1",
    "httpx://x",
    "https-evil://x",
    "http+x://x",
    "https.evil://x",
    "msteamsx:/l",
    "xmsteams:/l",
    "ms-wordx:https://x",
    "ms-words:https://x",
    "ms-word-x:https://x",
    "ms-excelx:https://x",
    "ms-powerpointx:https://x",
    "ms-:x",
    "web+mailto:x",
    "xhttps://x",
    "shttp://x",
  ])("URL-067: the allow-list is exact, so %j is refused", (value) => {
    expect(checkUrl(value)).toStrictEqual(fail("schemeNotAllowed"));
  });

  test.each(["javascript:alert('https://x')", "javascript://https://x%0Aalert(1)", "data:https://x", "file:https://x"])(
    "URL-068: the leading scheme decides: %j",
    (value) => {
      expect(checkUrl(value)).toStrictEqual(fail("schemeNotAllowed"));
    },
  );

  describe("assumes G-04: the scheme regex reads host:port as a scheme", () => {
    test.each(["localhost:3000", "intranet:8080/x", "example.com:8080/x"])("URL-069: %j", (value) => {
      expect(checkUrl(value)).toStrictEqual(fail("schemeNotAllowed"));
    });
  });
});

describe("checkUrl: unparseable values", () => {
  test.each([
    ["URL-070", "https://exa mple.com"],
    ["URL-073", "https://"],
    ["URL-073", "http://"],
    ["URL-073", "https:"],
    ["URL-073", "https:///"],
    ["URL-074", "https://exa<mple.com"],
    ["URL-074", "https://a|b.com"],
    ["URL-074", "https://example.com:99999"],
    ["URL-074", "https://[::1"],
    ["URL-074", "https://%"],
    ["URL-077", "my site.com"],
    ["URL-077", "java script:x"],
    ["URL-077", "javascript :x"],
  ])("%s: %j", (_id, value) => {
    expect(checkUrl(value)).toStrictEqual(fail("unparseable"));
  });

  test.each(["\t", "\n", "\r", "\f", "\v", "\u00A0", "\u2028", "\u3000", "\u0000", "\u0001", "\u001F", "\u007F"])(
    "URL-072: %j inside the URL is unparseable (G-05)",
    (ch) => {
      expect(checkUrl(`https://example.com/a${ch}b`)).toStrictEqual(fail("unparseable"));
    },
  );

  test.each(["tel:+61\u00A03", "mailto:a@b.c?subject=a\u2028b", "https://x.com/a\u00A0b"])(
    "URL-079: only U+0020 is allowed, so %j is unparseable",
    (value) => {
      expect(checkUrl(value)).toStrictEqual(fail("unparseable"));
    },
  );

  test("URL-075: a space is allowed, so only the scheme fails", () => {
    expect(checkUrl("javascript: alert(1)")).toStrictEqual(fail("schemeNotAllowed"));
  });

  describe("assumes G-09: unparseable is reported before schemeNotAllowed", () => {
    test("URL-075: a tab and a banned scheme", () => {
      expect(checkUrl("javascript:\talert(1)")).toStrictEqual(fail("unparseable"));
    });
  });
});

describe("checkUrl: spaces and normalising (G-01, G-05)", () => {
  test.each([
    ["URL-071", "https://example.com/a b", ok("https://example.com/a%20b", "web")],
    ["URL-076", "tel:+61 3 9600 4000", ok("tel:+61 3 9600 4000", "app")],
    ["URL-076", "mailto:a@b.c?subject=Hello there", ok("mailto:a@b.c?subject=Hello%20there", "app")],
    ["URL-076", "https://x.com/a b", ok("https://x.com/a%20b", "web")],
    ["URL-076", "ms-word:ofe|u|https://sp/My Doc.docx", ok("ms-word:ofe|u|https://sp/My Doc.docx", "app")],
    ["URL-076", "https://example.com/a?b c", ok("https://example.com/a?b%20c", "web")],
    ["URL-078", "TEL:+612", ok("tel:+612", "app")],
    ["URL-078", "HTTPS://Example.COM", ok("https://example.com/", "web")],
    ["URL-078", "http:foo", ok("http://foo/", "web")],
  ])("%s: %j", (_id, value, expected) => {
    expect(checkUrl(value)).toStrictEqual(expected);
  });
});

describe("checkUrl: default-ignorable characters (N-4, N-13, N-14, decided 14 Dec 2026)", () => {
  const hex = (code: number): string => "U+" + code.toString(16).toUpperCase().padStart(4, "0");
  const isDefaultIgnorable = (code: number): boolean => /\p{Default_Ignorable_Code_Point}/u.test(String.fromCodePoint(code));
  const positions = (ch: string): string[] => [
    `https://exa${ch}mple.com`,
    `https://x.com/a${ch}b`,
    `https://x.com/?q=a${ch}b`,
    `www.exa${ch}mple.com`,
    `tel:+61${ch}3`,
    `mailto:a@b.c?subject=a${ch}b`,
    `ms-word:ofe|u|https://sp/a${ch}.docx`,
    `msteams:/l/chat/0/0?users=a${ch}@example.com`,
  ];
  const notUnparseable = (values: string[]): { value: string; result: UrlCheck }[] =>
    values.map((value) => ({ value, result: checkUrl(value) })).filter(({ result }) => result.ok || result.problem !== "unparseable");

  test.each([
    ["the zero-width space example", `https://exa${ZWSP}mple.com`],
    ["the right-to-left override example", `https://x.com/${RLO}fdp.exe`],
    ["a tag character (U+E0041)", `https://x.com/a${TAG_A}b`],
    ["U+1D173", `https://x.com/a${String.fromCodePoint(0x1d173)}b`],
  ])("URL-096: %s is unparseable", (_label, value) => {
    expect(checkUrl(value)).toStrictEqual(fail("unparseable"));
  });

  // The first and last code point of every range, plus a tag letter.
  const samples = [...new Set([...DEFAULT_IGNORABLE_RANGES.flat(), 0xe0041])];
  test.each(samples.map((code) => [hex(code), String.fromCodePoint(code)]))(
    "URL-096: %s anywhere inside an otherwise allowed URL is unparseable",
    (_label, ch) => {
      expect(notUnparseable(positions(ch))).toEqual([]);
    },
  );

  test("URL-099: the test's list is exactly Node's Default_Ignorable_Code_Point", () => {
    const fromNode: number[] = [];
    for (let code = 0; code <= 0x10ffff; code++) {
      if (isDefaultIgnorable(code)) {
        fromNode.push(code);
      }
    }
    expect(fromNode).toEqual(DEFAULT_IGNORABLE);
  });

  test("URL-099: every default-ignorable code point, in a host and in a path, is unparseable", () => {
    const wrong = DEFAULT_IGNORABLE.flatMap((code) => {
      const ch = String.fromCodePoint(code);
      return notUnparseable([`https://exa${ch}mple.com`, `https://x.com/a${ch}b`]).map(({ value }) => hex(code) + " in " + JSON.stringify(value));
    });
    expect(wrong.slice(0, 10)).toEqual([]);
  });

  // Visible neighbours of the ranges aren't in the set, so they're unaffected.
  const neighbours = [0xac, 0xae, 0x61b, 0x115e, 0x17b3, 0x17b6, 0x1810, 0x2010, 0x2027, 0x2030, 0x2070, 0x3165, 0xfe10, 0xffa1, 0x1bc9f, 0x1d172];
  test.each(neighbours.map((code) => [hex(code), code]))("URL-097: %s isn't default-ignorable, so a URL holding it is unaffected", (_label, code) => {
    expect(isDefaultIgnorable(code)).toBe(false);
    const value = `https://x.com/a${String.fromCodePoint(code)}b`;
    expect(checkUrl(value)).toStrictEqual(ok(new URL(value).href, "web"));
  });

  test("URL-098: a BOM at the start or end is trimmed like whitespace (N-13)", () => {
    const bom = String.fromCharCode(0xfeff);
    expect(checkUrl(`${bom}https://example.com${bom}`)).toStrictEqual(ok("https://example.com/", "web"));
    expect(checkUrl(`${bom} https://example.com/a ${bom}`)).toStrictEqual(ok("https://example.com/a", "web"));
    expect(checkUrl(`https://example.com/a${bom}b`)).toStrictEqual(fail("unparseable"));
  });
});

describe("checkUrl: C1 control characters (§5.1: a control character makes a URL plain text)", () => {
  const hex = (code: number): string => "U+" + code.toString(16).toUpperCase().padStart(4, "0");
  const c1 = Array.from({ length: 0x20 }, (_, i) => 0x80 + i);

  test.each(c1.map((code) => [hex(code), String.fromCharCode(code)]))("URL-105: %s in a URL makes it unparseable", (_label, ch) => {
    const values = [
      `https://exa${ch}mple.com`,
      `https://x.com/a${ch}b`,
      `https://x.com/?q=a${ch}b`,
      `www.exa${ch}mple.com`,
      `tel:+61${ch}3`,
      `mailto:a@b.c?subject=a${ch}b`,
      `ms-word:ofe|u|https://sp/a${ch}.docx`,
      `${ch}https://example.com`,
      `https://example.com${ch}`,
    ];
    const wrong = values.map((value) => ({ value, result: checkUrl(value) })).filter(({ result }) => result.ok || result.problem !== "unparseable");
    expect(wrong).toEqual([]);
  });

  test("URL-105: NEL (U+0085) isn't trimmed like whitespace", () => {
    const nel = String.fromCharCode(0x85);
    expect(checkUrl(`${nel}https://example.com${nel}`)).toStrictEqual(fail("unparseable"));
    expect(checkUrl(`javascript:alert(1)${nel}`).ok).toBe(false);
  });

  test.each([0xa1, 0xa2, 0xa9, 0xbf, 0xc0, 0xe9, 0xff].map((code) => [hex(code), String.fromCharCode(code)]))(
    "URL-106: %s is printable, so a URL holding it is unaffected",
    (_label, ch) => {
      const value = `https://x.com/a${ch}b`;
      expect(checkUrl(value)).toStrictEqual(ok(new URL(value).href, "web"));
    },
  );
});

describe("checkUrl: empty and odd values", () => {
  test.each([null, undefined, "", " ", "\t\n\r"])("URL-080: %j is empty", (value) => {
    expect(checkUrl(value)).toStrictEqual(fail("empty"));
  });

  describe("assumes G-02: trimming is String.prototype.trim", () => {
    test("URL-080: a no-break space and a BOM only is empty", () => {
      expect(checkUrl("\u00A0\uFEFF")).toStrictEqual(fail("empty"));
    });
  });

  describe("assumes G-12: values that aren't strings", () => {
    test.each([[42], [true], [{}], [[]], [() => 1]])("URL-081: %p doesn't throw and is never an unsafe link", (value) => {
      let result: UrlCheck | undefined;
      expect(thrownBy(() => (result = checkUrl(value as unknown as string)))).toBeUndefined();
      expect(result).toBeDefined();
      if (result?.ok) {
        expect(safeHrefProblems(undefined, result)).toEqual([]);
      }
    });
  });
});

describe("checkUrl: invariants over the corpus and a fuzz run", () => {
  const rng = mulberry32(20261214);
  const fuzz = Array.from({ length: 5000 }, () => randomString(rng, URL_FUZZ_TOKENS, 8));
  const corpusValues = URL_CORPUS.map((entry) => entry.value);

  test("URL-090: never throws", () => {
    const throwing = [...corpusValues, ...fuzz]
      .map((value) => ({ value, error: thrownBy(() => checkUrl(value)) }))
      .filter(({ error }) => error !== undefined)
      .map(({ value, error }) => `${JSON.stringify(value)} threw ${String(error)}`);
    expect(throwing.slice(0, 5)).toEqual([]);
  });

  test("URL-091 and URL-095: every accepted value meets the safe-href invariant, including href === new URL(prefixed).href", () => {
    const broken: string[] = [];
    for (const value of [...corpusValues, ...fuzz]) {
      const problems = safeHrefProblems(value, checkUrl(value));
      if (problems.length > 0) {
        broken.push(`${JSON.stringify(value)}: ${problems.join("; ")}`);
      }
    }
    expect(broken).toEqual([]);
  });

  test("the corpus labels hold (web, app, blank, unsafe)", () => {
    const wrong = URL_CORPUS.filter((entry) => {
      const result = checkUrl(entry.value);
      switch (entry.cls) {
        case "web":
        case "app":
          return !result.ok || result.kind !== entry.cls;
        case "blank":
          return result.ok || result.problem !== "empty";
        case "unsafe":
          return result.ok || result.problem === "empty";
      }
    }).map((entry) => entry.value);
    expect(wrong).toEqual([]);
  });

  test("URL-092: normalising is idempotent", () => {
    const notIdempotent: string[] = [];
    for (const value of [...corpusValues, ...fuzz]) {
      const first = checkUrl(value);
      if (first.ok) {
        const second = checkUrl(first.href);
        if (!second.ok || second.kind !== first.kind || second.href !== first.href) {
          notIdempotent.push(JSON.stringify(value));
        }
      }
    }
    expect(notIdempotent).toEqual([]);
  });

  test("URL-093: pure: results don't depend on call order", () => {
    const forward = corpusValues.map((value) => checkUrl(value));
    const backward = [...corpusValues].reverse().map((value) => checkUrl(value)).reverse();
    expect(backward).toStrictEqual(forward);
  });

  test("the test's prefixed() oracle follows the G-01 examples", () => {
    expect(new URL(prefixed("TEL:+612")).href).toBe("tel:+612");
    expect(new URL(prefixed("HTTPS://Example.COM")).href).toBe("https://example.com/");
    expect(new URL(prefixed("http:foo")).href).toBe("http://foo/");
    expect(new URL(prefixed("https://x.com/a b")).href).toBe("https://x.com/a%20b");
  });
});

describe("checkUrl: ReDoS", () => {
  test("URL-094: a 100,000-character path", () => {
    const value = "https://example.com/" + "a".repeat(100_000);
    const result = expectFast(() => checkUrl(value));
    expect(result).toMatchObject({ ok: true, kind: "web" });
  });

  test.each([
    ["50,000 'a:'", "a:".repeat(50_000)],
    ["100,000 slashes", "/".repeat(100_000)],
  ])("URL-094: %s returns quickly", (_label, value) => {
    expect(thrownBy(() => expectFast(() => checkUrl(value)))).toBeUndefined();
  });
});

describe("checkEdit", () => {
  const url100 = "https://example.com/" + "a".repeat(80);

  test.each(["", "   ", "\t\n"])("EDIT-001: blank %j saves null", (input) => {
    expect(checkEdit(input, 100)).toStrictEqual({ ok: true, value: null });
  });

  test("EDIT-002: a valid URL is saved", () => {
    expect(checkEdit("https://example.com", null)).toStrictEqual({ ok: true, value: "https://example.com" });
  });

  test("EDIT-003: saved trimmed, as typed: no https:// added, case kept", () => {
    expect(checkEdit("  www.Example.com/Path  ", null)).toStrictEqual({ ok: true, value: "www.Example.com/Path" });
  });

  test.each(["HTTPS://EXAMPLE.COM", "//example.com/x", "ms-word:ofe|u|https://x.example/a.docx", " mailto:a@b.com "])(
    "EDIT-004: %j is saved exactly as typed, trimmed",
    (input) => {
      expect(checkEdit(input, null)).toStrictEqual({ ok: true, value: input.trim() });
    },
  );

  test.each([
    "javascript:alert(1)",
    "/main.aspx",
    "https://a b",
    "my site.com",
    "data:x",
    "ms-word:ofe|u|file:///x",
    "localhost:3000",
    "java\nscript:alert(1)",
    "https://a.example\nhttps://b.example",
  ])("EDIT-005: %j shows the invalid message", (input) => {
    expect(checkEdit(input, null)).toStrictEqual({ ok: false, message: EDIT_MESSAGES.invalid });
  });

  test.each([`https://exa${ZWSP}mple.com`, `https://x.com/${RLO}fdp.exe`, `tel:+61${String.fromCharCode(0xad)}3`, `https://x.com/a${TAG_A}b`])(
    "EDIT-018: %j has a default-ignorable character, so shows the invalid message (N-4, N-14)",
    (input) => {
      expect(checkEdit(input, null)).toStrictEqual({ ok: false, message: EDIT_MESSAGES.invalid });
    },
  );

  test.each([0x80, 0x85, 0x9b, 0x9f].map((code) => [`https://x.com/a${String.fromCharCode(code)}b`]))(
    "EDIT-019: %j has a C1 control character, so shows the invalid message",
    (input) => {
      expect(checkEdit(input, null)).toStrictEqual({ ok: false, message: EDIT_MESSAGES.invalid });
    },
  );

  test("EDIT-006: the messages", () => {
    expect(EDIT_MESSAGES.invalid).toBe("Enter a web address, or a mailto, tel, Office or Teams link");
    expect(EDIT_MESSAGES.tooLong).toBe("This web address is too long");
  });

  test("EDIT-007: exactly maxLength is allowed, one more is too long", () => {
    expect(url100).toHaveLength(100);
    expect(checkEdit(url100, 100)).toStrictEqual({ ok: true, value: url100 });
    expect(checkEdit(url100.slice(0, 99), 100)).toStrictEqual({ ok: true, value: url100.slice(0, 99) });
    expect(checkEdit(url100 + "a", 100)).toStrictEqual({ ok: false, message: EDIT_MESSAGES.tooLong });
  });

  test("EDIT-008: the length is measured after trimming", () => {
    expect(checkEdit(`  ${url100}  `, 100)).toStrictEqual({ ok: true, value: url100 });
  });

  test("EDIT-009: the length is checked before validity", () => {
    expect(checkEdit("javascript:" + "a".repeat(200), 50)).toStrictEqual({ ok: false, message: EDIT_MESSAGES.tooLong });
  });

  test("EDIT-010: blank is checked before the length", () => {
    expect(checkEdit(" ".repeat(500), 10)).toStrictEqual({ ok: true, value: null });
  });

  test.each([null, undefined, 0, -1, NaN, Infinity])("EDIT-011: maxLength %p means no length check", (maxLength) => {
    const long = "https://example.com/" + "a".repeat(9980);
    expect(checkEdit(long, maxLength)).toStrictEqual({ ok: true, value: long });
  });

  describe("assumes G-25: maxLength counts UTF-16 code units and compares numerically", () => {
    test("EDIT-012: maxLength 20.5", () => {
      expect(checkEdit("https://example.com/", 20.5)).toStrictEqual({ ok: true, value: "https://example.com/" });
      expect(checkEdit("https://example.com/a", 20.5)).toStrictEqual({ ok: false, message: EDIT_MESSAGES.tooLong });
    });

    test("EDIT-013: an emoji counts as 2", () => {
      const value = "https://example.com/😀";
      expect(value).toHaveLength(22);
      expect(checkEdit(value, 22)).toStrictEqual({ ok: true, value });
      expect(checkEdit(value, 21)).toStrictEqual({ ok: false, message: EDIT_MESSAGES.tooLong });
    });
  });

  test("EDIT-014 and EDIT-016: agrees with checkUrl, and saves the trimmed text, never normalised", () => {
    const disagreements: string[] = [];
    for (const entry of URL_CORPUS) {
      const input = entry.value;
      if (typeof input !== "string" || input.trim() === "") {
        continue;
      }
      const edit = checkEdit(input, null);
      const url = checkUrl(input);
      if (edit.ok !== url.ok || (edit.ok && edit.value !== input.trim())) {
        disagreements.push(JSON.stringify(input));
      }
    }
    expect(disagreements).toEqual([]);
  });

  describe("assumes G-12: values that aren't strings", () => {
    test.each([null, undefined])("EDIT-015: %p saves null", (input) => {
      expect(checkEdit(input as unknown as string, 100)).toStrictEqual({ ok: true, value: null });
    });

    test("EDIT-015: a number doesn't throw", () => {
      expect(thrownBy(() => checkEdit(42 as unknown as string, 100))).toBeUndefined();
    });
  });

  test.each([
    [" tel:+61 3 9600 4000 ", "tel:+61 3 9600 4000"],
    ["https://x.com/a b", "https://x.com/a b"],
    ["ms-word:ofe|u|https://sp/My Doc.docx", "ms-word:ofe|u|https://sp/My Doc.docx"],
  ])("EDIT-017: spaces are kept as typed: %j", (input, value) => {
    expect(checkEdit(input, null)).toStrictEqual({ ok: true, value });
  });
});
