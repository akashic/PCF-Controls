import { notImplemented } from "./notImplemented";

/**
 * Checking URLs for display and for editing (requirements §2 "Allowed URL schemes", §5.1, §5.3).
 * Never throws.
 */

/** `web`: http and https. `app`: mailto, tel, msteams and the Office schemes, which hand off to another app. */
export type UrlKind = "web" | "app";

/** Why a URL can't be a link. */
export type UrlProblem =
  /** null, undefined or only whitespace */
  | "empty"
  /** an app-relative path starting with a single `/` */
  | "relativePath"
  /** `new URL()` rejects it, or it contains whitespace after trimming */
  | "unparseable"
  /** a scheme that isn't on the allow-list, e.g. javascript:, data:, file: */
  | "schemeNotAllowed"
  /** ms-word, ms-excel or ms-powerpoint carrying a document address that isn't http or https */
  | "officeTargetNotAllowed";

export type UrlCheck =
  | {
      readonly ok: true;
      /** The normalised address for the anchor's `href`. The stored value is never changed. */
      readonly href: string;
      readonly kind: UrlKind;
    }
  | { readonly ok: false; readonly problem: UrlProblem };

/**
 * Checks a stored URL value (§5.1 step 3):
 * - Trim it. Blank is `empty`.
 * - A single leading `/` (not `//`) is `relativePath`.
 * - A leading `//` gets `https:`; a value with no scheme (`^[A-Za-z][A-Za-z0-9+.-]*:`) gets `https://`.
 * - It must parse with `new URL()`.
 * - Allowed schemes, case-insensitive: http, https (web); mailto, tel, msteams (app);
 *   ms-word, ms-excel, ms-powerpoint (app) only when the document address they carry
 *   (`ms-word:ofe|u|https://…` or `ms-word:https://…`) is http or https.
 */
export function checkUrl(value: string | null | undefined): UrlCheck {
  return notImplemented("checkUrl");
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
  return notImplemented("checkEdit");
}
