import { notImplemented } from "./notImplemented";
import type { WebResourceKind } from "./types";

/**
 * Reading the CSS and SVG web resources (requirements §5.5). Pure; never throws.
 * The request itself is made by data.ts.
 */

/** `webresourcetype` for each kind (WebResource table reference). */
export const WEB_RESOURCE_TYPES = { css: 2, svg: 11 } as const;

/** The largest file accepted, in decoded bytes. Exactly this many is allowed. */
export const MAX_WEB_RESOURCE_BYTES = 100 * 1024;

/**
 * The `retrieveMultipleRecords("webresource", …)` options for one web resource.
 * `name` must already be valid (config.ts `webResourceName`):
 * `?$select=name,webresourcetype,content&$filter=name eq '<name>'&$top=2`.
 */
export function webResourceQuery(name: string): string {
  return notImplemented("webResourceQuery");
}

export type WebResourceProblem =
  /** no rows, or a response that isn't `{ entities: [...] }` */
  | "notFound"
  /** more than one row */
  | "ambiguous"
  /** `webresourcetype` isn't the one for the kind (2 for css, 11 for svg) */
  | "wrongType"
  /** `content` missing or blank */
  | "empty"
  /** `content` isn't valid Base64, or the bytes aren't valid UTF-8 */
  | "notDecodable"
  /** more than MAX_WEB_RESOURCE_BYTES once decoded */
  | "tooLarge"
  /** an svg whose text doesn't begin with an `<svg` element (see readWebResource) */
  | "notSvg";

export type WebResourceResult =
  | { readonly ok: true; readonly kind: "css"; readonly name: string; readonly text: string }
  | {
      readonly ok: true;
      readonly kind: "svg";
      readonly name: string;
      /** `data:image/svg+xml;base64,<content>`, using the stored Base64 unchanged. */
      readonly dataUri: string;
    }
  | {
      readonly ok: false;
      readonly name: string;
      readonly problem: WebResourceProblem | "requestFailed" | "timeout";
      /** For the console warning; names the web resource. */
      readonly message: string;
    };

/**
 * Checks a `retrieveMultipleRecords` response for the web resource `name` (§5.5):
 * exactly one row, the right `webresourcetype`, non-blank Base64 `content`
 * that decodes to valid UTF-8 of at most MAX_WEB_RESOURCE_BYTES bytes.
 * - css: `text` is the decoded text, with a UTF-8 BOM dropped.
 * - svg: the decoded text must begin, after an optional BOM, whitespace, XML
 *   declaration, comments and DOCTYPE, with `<svg` followed by whitespace, `>` or `/`.
 *   (`requestFailed` and `timeout` come from data.ts, never from here.)
 */
export function readWebResource(response: unknown, name: string, kind: WebResourceKind): WebResourceResult {
  return notImplemented("readWebResource");
}
