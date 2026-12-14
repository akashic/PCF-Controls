/**
 * The URL corpus and the safe-href invariant (docs/test-plan.md §1.3), shared by
 * url.test.ts and display.test.ts.
 */
import type { UrlCheck } from "../../LinkButton/logic/url";

export type UrlClass = "web" | "app" | "blank" | "unsafe";

export interface CorpusEntry {
  readonly value: string | null | undefined;
  readonly cls: UrlClass;
}

const web = (value: string): CorpusEntry => ({ value, cls: "web" });
const app = (value: string): CorpusEntry => ({ value, cls: "app" });
const unsafe = (value: string): CorpusEntry => ({ value, cls: "unsafe" });

/** Every URL from the plan's §2.1, labelled by what the control must do with it. */
const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/**
 * N-4 and N-14 (decided 14 Dec 2026): Unicode's Default_Ignorable_Code_Point property
 * (Unicode 18, as Node 26 reports it), as inclusive ranges. Any of these inside a URL
 * makes it unparseable. URL-099 checks this list against `\p{Default_Ignorable_Code_Point}`.
 */
export const DEFAULT_IGNORABLE_RANGES: readonly (readonly [number, number])[] = [
  [0xad, 0xad],
  [0x34f, 0x34f],
  [0x61c, 0x61c],
  [0x115f, 0x1160],
  [0x17b4, 0x17b5],
  [0x180b, 0x180f],
  [0x200b, 0x200f],
  [0x202a, 0x202e],
  [0x2060, 0x206f],
  [0x3164, 0x3164],
  [0xfe00, 0xfe0f],
  [0xfeff, 0xfeff],
  [0xffa0, 0xffa0],
  [0xfff0, 0xfff8],
  [0x1bca0, 0x1bca3],
  [0x1d173, 0x1d17a],
  [0xe0000, 0xe0fff],
];

/** Every code point in DEFAULT_IGNORABLE_RANGES. */
export const DEFAULT_IGNORABLE: readonly number[] = DEFAULT_IGNORABLE_RANGES.flatMap(([from, to]) => range(from, to));
const DEFAULT_IGNORABLE_SET: ReadonlySet<number> = new Set(DEFAULT_IGNORABLE);

/** True if `value` holds any default-ignorable code point (N-4, N-14). */
export const hasInvisibleFormatting = (value: string): boolean => [...value].some((ch) => DEFAULT_IGNORABLE_SET.has(ch.codePointAt(0) ?? -1));

/** Zero-width space and right-to-left override, for the N-4 examples. */
export const ZWSP = String.fromCharCode(0x200b);
export const RLO = String.fromCharCode(0x202e);
/** TAG LATIN CAPITAL LETTER A (U+E0041), an astral default-ignorable character (N-14). */
export const TAG_A = String.fromCodePoint(0xe0041);

export const URL_CORPUS: readonly CorpusEntry[] = [
  web("https://example.com/path?q=1#f"),
  web("http://example.com"),
  web("www.example.com"),
  web("example.com/path?q=1#f"),
  web("//example.com/x"),
  web("  https://example.com  "),
  web("\t\nhttps://example.com\r\n"),
  web("HTTPS://EXAMPLE.COM/Path"),
  web("HtTp://example.com"),
  web("https:example.com"),
  web("///example.com"),
  web("https://127.0.0.1:8443/x"),
  web("https://[::1]/"),
  web("https://exаmple.com"),
  web("https://example.com/a b"),
  web("https://x.com/a b"),
  web("https://example.com/a?b c"),
  web("main.aspx?pagetype=entityrecord"),
  web("\\\\evil.example\\x"),
  web("\\/evil.example"),
  web("HTTPS://Example.COM"),
  web("http:foo"),
  app("mailto:someone@example.com"),
  app("mailto:a@example.com?subject=Hi&cc=b@example.com"),
  app("tel:+61396004000"),
  app("msteams:/l/chat/0/0?users=a@example.com"),
  app("MAILTO:A@EXAMPLE.COM"),
  app("Tel:+61396004000"),
  app("MsTeams:/l/chat/0/0"),
  app("tel:+61 3 9600 4000"),
  app("mailto:a@b.c?subject=Hello there"),
  app("TEL:+612"),
  app("ms-word:ofe|u|https://contoso.sharepoint.com/a.docx"),
  app("ms-excel:https://contoso.sharepoint.com/b.xlsx"),
  app("ms-powerpoint:ofe|u|http://intranet.example/c.pptx"),
  app("MS-WORD:ofe|u|https://x.example/a.docx"),
  app("ms-word:OfV|U|https://x.example/a.docx"),
  app("ms-powerpoint:OFE|u|https://x.example/c.pptx"),
  app("ms-word:ofe|u|https://a.com/d%7Cx.docx"),
  app("Ms-Excel:https://x.example/b.xlsx"),
  app("ms-word:ofe|u|https://x.example/My Doc.docx"),
  app("ms-word:ofe|u|https://sp/My Doc.docx"),
  { value: null, cls: "blank" },
  { value: undefined, cls: "blank" },
  { value: "", cls: "blank" },
  { value: "   ", cls: "blank" },
  { value: "\t\n\r", cls: "blank" },
  unsafe("/main.aspx?pagetype=entityrecord"),
  unsafe("/"),
  unsafe("/\\evil.example"),
  unsafe("//"),
  unsafe("?pagetype=x"),
  unsafe("javascript:alert(1)"),
  unsafe("JavaScript:alert(1)"),
  unsafe("  javascript:alert(1)"),
  unsafe("\u0001javascript:alert(1)"),
  unsafe("java\tscript:alert(1)"),
  unsafe("java\nscript:alert(1)"),
  unsafe("javascript: alert(1)"),
  unsafe("%6Aavascript:alert(1)"),
  unsafe("data:text/html,<script>alert(1)</script>"),
  unsafe("vbscript:msgbox(1)"),
  unsafe("file:///C:/Windows/win.ini"),
  unsafe("mailtox:a@b"),
  unsafe("ms-wordx:https://x"),
  unsafe("localhost:3000"),
  unsafe("https://exa mple.com"),
  unsafe("my site.com"),
  unsafe("https://x.com/a\u00A0b"),
  unsafe("ms-word:ofe|u|javascript:alert(1)"),
  unsafe("ms-word:ofe|u|file:///C:/x.docx"),
  unsafe("ms-excel:file://attacker/share/x.xlsx"),
  unsafe("ms-word:"),
  unsafe(`https://exa${ZWSP}mple.com`),
  unsafe(`https://x.com/${RLO}fdp.exe`),
  unsafe(`tel:+61${String.fromCharCode(0xad)}3`),
  unsafe("ms-word:nft|u|https://a.com/t.dotx|s|https://a.com/f"),
  unsafe("ms-word:NFT|u|https://a.com/t.dotx"),
  unsafe("ms-word:ofe|u|https://a.com/d|s|javascript:alert(1)"),
  unsafe("ms-word:https://a.com/d|s|javascript:alert(1)"),
  unsafe("ms-excel:ofe|u|https://a.com/d|s|https://b.com"),
  unsafe(`https://x.com/a${TAG_A}b`),
  unsafe(`https://x.com/a${String.fromCodePoint(0x1d173)}b`),
  unsafe(`https://exa${String.fromCharCode(0x34f)}mple.com`),
];

export const ALLOWED_PROTOCOLS: ReadonlySet<string> = new Set([
  "http:",
  "https:",
  "mailto:",
  "tel:",
  "msteams:",
  "ms-word:",
  "ms-excel:",
  "ms-powerpoint:",
]);

const OFFICE_PROTOCOLS: ReadonlySet<string> = new Set(["ms-word:", "ms-excel:", "ms-powerpoint:"]);

/**
 * The G-01 rule, written from the product owner's decision: the trimmed value with
 * `https:` added before `//`, or `https://` added when there's no scheme.
 */
export function prefixed(value: string): string {
  const trimmed = value.trim();
  if (trimmed.startsWith("//")) {
    return "https:" + trimmed;
  }
  return /^[A-Za-z][A-Za-z0-9+.-]*:/.test(trimmed) ? trimmed : "https://" + trimmed;
}

/**
 * What an Office link carries (§5.1 as amended 14 Dec 2026): the text after the scheme,
 * after a leading `ofe|u|` or `ofv|u|` (any case) if present. Any other text, `nft|u|`
 * included, is read as the short form, so its address can't start with http(s).
 */
export function officeCarried(href: string, protocol: string): string {
  const rest = href.slice(protocol.length);
  const long = /^of[ev]\|u\|(.*)$/i.exec(rest);
  return long ? long[1] : rest;
}

/**
 * Returns the reasons an ok `checkUrl` result breaks the safe-href invariant
 * (empty when it holds). A failed check returns no problems.
 */
export function safeHrefProblems(value: unknown, result: UrlCheck): string[] {
  if (!result.ok) {
    return [];
  }
  const problems: string[] = [];
  let parsed: URL;
  try {
    parsed = new URL(result.href);
  } catch {
    return [`(a) href ${JSON.stringify(result.href)} doesn't parse`];
  }
  const protocol = parsed.protocol.toLowerCase();
  if (!ALLOWED_PROTOCOLS.has(protocol)) {
    problems.push(`(b) protocol ${protocol} isn't allowed`);
  }
  const isWeb = protocol === "http:" || protocol === "https:";
  if ((result.kind === "web") !== isWeb) {
    problems.push(`(c) kind ${result.kind} doesn't match ${protocol}`);
  }
  // eslint-disable-next-line no-control-regex
  if (/[^\S ]|[\u0000-\u001F\u007F-\u009F]/.test(result.href)) {
    problems.push(`(d) href ${JSON.stringify(result.href)} has whitespace other than U+0020, or a C0 or C1 control character`);
  }
  if (OFFICE_PROTOCOLS.has(protocol) && !/^https?:\/\//i.test(officeCarried(result.href, protocol))) {
    problems.push(`(e) Office link ${JSON.stringify(result.href)} doesn't carry an http(s) address`);
  }
  if (OFFICE_PROTOCOLS.has(protocol) && officeCarried(result.href, protocol).includes("|")) {
    problems.push(`(e) Office link ${JSON.stringify(result.href)} carries a literal | (§5.1, amended 14 Dec 2026)`);
  }
  if (typeof value === "string") {
    // eslint-disable-next-line no-control-regex
    if (/[^\S ]|[\u0000-\u001F\u007F-\u009F]/.test(value.trim())) {
      problems.push(`(g) accepted ${JSON.stringify(value)}, which has whitespace other than U+0020, or a C0 or C1 control character (G-05, §5.1)`);
    }
    if (hasInvisibleFormatting(value.trim())) {
      problems.push(`(h) accepted ${JSON.stringify(value)}, which has a default-ignorable character (N-4, N-14)`);
    }
    let expected: string | undefined;
    try {
      expected = new URL(prefixed(value)).href;
    } catch {
      expected = undefined;
    }
    if (result.href !== expected) {
      problems.push(`(f) href ${JSON.stringify(result.href)} isn't new URL(prefixed(value)).href = ${JSON.stringify(expected)}`);
    }
  }
  return problems;
}

/** Tokens for the seeded URL fuzz run. */
export const URL_FUZZ_TOKENS: readonly string[] = [
  "https://",
  "http://",
  "HTTPS://",
  "//",
  "/",
  "\\",
  "javascript:",
  "JaVaScRiPt:",
  "data:",
  "file:",
  "mailto:",
  "tel:",
  "msteams:",
  "ms-word:",
  "MS-EXCEL:",
  "ms-powerpoint:",
  "ofe|u|",
  "OFV|U|",
  "nft|u|",
  "|s|",
  "%7C",
  "|",
  ":",
  "%0A",
  "%3A",
  "&colon;",
  "\t",
  "\n",
  "\r",
  " ",
  "\u0000",
  "\u0001",
  "\u007F",
  "\u00A0",
  "\u2028",
  "\uFEFF",
  ZWSP,
  String.fromCharCode(0x85),
  String.fromCharCode(0x9b),
  RLO,
  String.fromCharCode(0xad),
  String.fromCharCode(0x2066),
  TAG_A,
  String.fromCharCode(0xfe0f),
  "@",
  "#",
  "?",
  "example.com",
  "www.",
  "a",
  "1",
  "'",
  '"',
  "<",
  ">",
  "[::1]",
];
