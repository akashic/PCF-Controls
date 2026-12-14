/**
 * Checking URLs for display and for editing (requirements §2 "Allowed URL schemes", §5.1, §5.3).
 * Never throws.
 */

/** A scheme at the start of a value, as `checkUrl` recognises it. */
const SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:/;
const WEB_SCHEMES = new Set(["http:", "https:"]);
const APP_SCHEMES = new Set(["mailto:", "tel:", "msteams:"]);
const OFFICE_SCHEMES = new Set(["ms-word:", "ms-excel:", "ms-powerpoint:"]);
/**
 * An Office URI with a command, in any case: `ofe|u|<document>` (open for editing) or `ofv|u|<document>`
 * (open read-only). `nft` (new from a template, with a `|s|` save folder) isn't accepted (product owner,
 * 14 Dec 2026): it isn't matched here, and `nft|u|…` isn't a web address, so the short-form check refuses it.
 */
const OFFICE_COMMAND = /^(ofe|ofv)\|u\|(.*)$/i;

/**
 * Invisible characters, a known spoofing trick (product owner, 14 Dec 2026, N-4 and N-14): Unicode's
 * Default_Ignorable_Code_Point set, e.g. the soft hyphen, zero-width characters and joiners, bidirectional
 * marks, embeddings, overrides and isolates, variation selectors, Hangul fillers and tag characters.
 * Listed as code point ranges, because the ES6 target can't use \p{…} and some of these characters combine
 * with their neighbours inside a regex class; checked equal to \p{Default_Ignorable_Code_Point} for every
 * code point in Unicode 18 (Node 26). A BOM at either end is trimmed first, like whitespace (N-13).
 */
const INVISIBLE: readonly (readonly [number, number])[] = [
  [0x00ad, 0x00ad], [0x034f, 0x034f], [0x061c, 0x061c], [0x115f, 0x1160], [0x17b4, 0x17b5],
  [0x180b, 0x180f], [0x200b, 0x200f], [0x202a, 0x202e], [0x2060, 0x206f], [0x3164, 0x3164],
  [0xfe00, 0xfe0f], [0xfeff, 0xfeff], [0xffa0, 0xffa0], [0xfff0, 0xfff8], [0x1bca0, 0x1bca3],
  [0x1d173, 0x1d17a], [0xe0000, 0xe0fff],
];

const isInvisible = (code: number): boolean => INVISIBLE.some(([first, last]) => code >= first && code <= last);

/**
 * Whitespace other than the plain space (tab, line breaks, no-break space and the other
 * Unicode spaces), a C0 or C1 control character, DEL, or an invisible character. Plain spaces are allowed (product owner,
 * 14 Dec 2026): they appear in phone numbers, mailto subjects and file names, and can't hide
 * a scheme, because a scheme can't contain one.
 */
function hasDisallowedCharacter(value: string): boolean {
  for (const char of value) {
    // for…of yields whole code points, so codePointAt(0) is always defined.
    const code = char.codePointAt(0)!;
    if (code < 0x20 || (code >= 0x7f && code <= 0x9f) || isInvisible(code) || (char !== " " && /\s/.test(char))) return true;
  }
  return false;
}

function parse(value: string): URL | null {
  try {
    return new URL(value);
  } catch {
    return null;
  }
}

function isWebAddress(value: string): boolean {
  const url = SCHEME.test(value) ? parse(value) : null;
  return url !== null && WEB_SCHEMES.has(url.protocol.toLowerCase());
}

/**
 * Whether the document address an Office URI carries is http or https. `rest` is what follows
 * the scheme: the long form `ofe|u|<document>` or `ofv|u|<document>`, or the short form `<document>`.
 * The address mustn't contain `|`: Office reads `|` as a parameter separator (e.g. a `|s|` save
 * folder), so `…/d.docx|s|javascript:…` would smuggle in a second, unchecked address. A real document
 * address encodes a pipe as `%7C`.
 */
function officeTargetsAreWeb(rest: string): boolean {
  const command = OFFICE_COMMAND.exec(rest);
  const document = command ? command[2] : rest;
  return !document.includes("|") && isWebAddress(document);
}

/** `web`: http and https. `app`: mailto, tel, msteams and the Office schemes, which hand off to another app. */
export type UrlKind = "web" | "app";

/** Why a URL can't be a link. */
export type UrlProblem =
  /** null, undefined or only whitespace */
  | "empty"
  /** an app-relative path starting with a single `/` */
  | "relativePath"
  /** `new URL()` rejects it, or it contains a control character, whitespace other than a plain space, or an invisible formatting character */
  | "unparseable"
  /** a scheme that isn't on the allow-list, e.g. javascript:, data:, file: */
  | "schemeNotAllowed"
  /** ms-word, ms-excel or ms-powerpoint carrying a document address that isn't http or https */
  | "officeTargetNotAllowed";

export type UrlCheck =
  | {
      readonly ok: true;
      /**
       * The browser-normalised address for the anchor's `href`: `new URL(<value with any prefix>).href`
       * (scheme lower-cased, host in punycode, path characters percent-encoded). So the `href` rendered is
       * exactly the one that was checked. The stored value is never changed.
       */
      readonly href: string;
      readonly kind: UrlKind;
    }
  | { readonly ok: false; readonly problem: UrlProblem };

/**
 * Checks a stored URL value (§5.1 step 3):
 * - Trim it. Blank is `empty`.
 * - Tabs, line breaks, other non-space whitespace (e.g. U+00A0), control characters and invisible
 *   characters (Unicode's Default_Ignorable_Code_Point set: zero-width characters, bidirectional marks and
 *   controls, variation selectors, tag characters, a BOM inside the value) are `unparseable`;
 *   plain spaces (U+0020) are allowed, e.g. `tel:+61 3 9600 4000`.
 * - A single leading `/` (not `//`) is `relativePath`.
 * - A leading `//` gets `https:`; a value with no scheme (`^[A-Za-z][A-Za-z0-9+.-]*:`) gets `https://`.
 * - It must parse with `new URL()`.
 * - Allowed schemes, case-insensitive: http, https (web); mailto, tel, msteams (app);
 *   ms-word, ms-excel, ms-powerpoint (app) only when the document address they carry
 *   (`ms-word:ofe|u|https://…`, `ms-word:ofv|u|https://…`, the command in any case, or the short form
 *   `ms-word:https://…`) is http or https. The `nft` command (new from a template) is refused.
 * - `href` is `new URL(…).href` of the prefixed value.
 */
export function checkUrl(value: string | null | undefined): UrlCheck {
  if (typeof value !== "string") return { ok: false, problem: "empty" };
  const trimmed = value.trim();
  if (trimmed === "") return { ok: false, problem: "empty" };
  // Whitespace or control characters inside the address: never a valid link, and a classic way to hide a scheme.
  if (hasDisallowedCharacter(trimmed)) return { ok: false, problem: "unparseable" };
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return { ok: false, problem: "relativePath" };

  const prefixed = trimmed.startsWith("//") ? `https:${trimmed}` : SCHEME.test(trimmed) ? trimmed : `https://${trimmed}`;
  const url = parse(prefixed);
  if (!url) return { ok: false, problem: "unparseable" };

  const scheme = url.protocol.toLowerCase();
  const href = url.href;
  if (WEB_SCHEMES.has(scheme)) return { ok: true, href, kind: "web" };
  if (APP_SCHEMES.has(scheme)) return { ok: true, href, kind: "app" };
  if (OFFICE_SCHEMES.has(scheme)) {
    // Check the carried addresses in both the stored and the normalised form, so normalising can't change the verdict.
    const safe = officeTargetsAreWeb(prefixed.slice(scheme.length)) && officeTargetsAreWeb(href.slice(scheme.length));
    return safe ? { ok: true, href, kind: "app" } : { ok: false, problem: "officeTargetNotAllowed" };
  }
  return { ok: false, problem: "schemeNotAllowed" };
}

/** Messages shown under the edit box (§5.3). */
export const EDIT_MESSAGES = {
  invalid: "Enter a web address, or a mailto, tel, Office or Teams link",
  tooLong: "This web address is too long",
} as const;

export type EditCheck =
  | {
      readonly ok: true;
      /** What to save: the trimmed text as typed (not normalised), or null for a blank entry. */
      readonly value: string | null;
    }
  | { readonly ok: false; readonly message: (typeof EDIT_MESSAGES)[keyof typeof EDIT_MESSAGES] };

/**
 * Checks what the user typed in the edit box before saving (§5.3):
 * - Blank (after trimming) saves null; the form enforces the required level.
 * - Longer than `maxLength` (after trimming, when maxLength is a positive number) fails with `tooLong`.
 * - Otherwise it must pass {@link checkUrl}, or fails with `invalid`.
 * - A valid value is saved trimmed, exactly as typed.
 */
export function checkEdit(input: string, maxLength: number | null | undefined): EditCheck {
  const trimmed = typeof input === "string" ? input.trim() : "";
  if (trimmed === "") return { ok: true, value: null };
  if (typeof maxLength === "number" && Number.isFinite(maxLength) && maxLength > 0 && trimmed.length > maxLength) {
    return { ok: false, message: EDIT_MESSAGES.tooLong };
  }
  return checkUrl(trimmed).ok ? { ok: true, value: trimmed } : { ok: false, message: EDIT_MESSAGES.invalid };
}
