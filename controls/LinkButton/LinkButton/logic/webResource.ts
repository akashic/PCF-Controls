import { decodeBase64Bytes, decodeUtf8 } from "@wb-pcf/shared";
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
  // Names reaching here are already validated (no quotes), but an OData string literal escapes ' as '' regardless.
  return `?$select=name,webresourcetype,content&$filter=name eq '${name.replace(/'/g, "''")}'&$top=2`;
}

export type WebResourceProblem =
  /** no rows, a response that isn't `{ entities: [...] }`, or a single row that isn't an object (N-11) */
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
      /** `data:image/svg+xml;base64,<content>`, using the stored Base64 with all whitespace removed (product owner, 14 Dec 2026). */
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
 * - A single row that isn't an object is `notFound` (product owner, 14 Dec 2026, N-11).
 */
export function readWebResource(response: unknown, name: string, kind: WebResourceKind): WebResourceResult {
  const fail = (problem: WebResourceProblem, detail: string): WebResourceResult => ({
    ok: false,
    name,
    problem,
    message: `${kind === "css" ? "CSS" : "Icon"} web resource "${name}" ${detail}`,
  });

  const entities = typeof response === "object" && response !== null ? (response as { entities?: unknown }).entities : undefined;
  const rows = Array.isArray(entities) ? (entities as unknown[]) : [];
  if (rows.length === 0) return fail("notFound", "wasn't found, or this user can't read it.");
  if (rows.length > 1) return fail("ambiguous", "matches more than one web resource.");
  const row = rows[0];
  if (typeof row !== "object" || row === null) return fail("notFound", "wasn't found, or this user can't read it.");

  const { webresourcetype, content } = row as { webresourcetype?: unknown; content?: unknown };
  const expectedType = WEB_RESOURCE_TYPES[kind];
  // A number only, as the Web API returns it (product owner, 14 Dec 2026): "2" is wrongType.
  if (webresourcetype !== expectedType) {
    return fail("wrongType", `isn't a ${kind === "css" ? "Style Sheet (CSS)" : "Vector format (SVG)"} web resource (type ${String(webresourcetype)}).`);
  }
  if (typeof content !== "string" || content.trim() === "") return fail("empty", "is empty.");

  const bytes = decodeBase64Bytes(content);
  if (bytes === null) return fail("notDecodable", "content isn't valid Base64.");
  const text = decodeUtf8(bytes);
  if (text === null) return fail("notDecodable", "isn't valid UTF-8 text.");
  if (bytes.length > MAX_WEB_RESOURCE_BYTES) return fail("tooLarge", `is ${bytes.length} bytes; the limit is ${MAX_WEB_RESOURCE_BYTES}.`);

  if (kind === "css") return { ok: true, kind: "css", name, text };
  if (!startsWithSvgElement(text)) return fail("notSvg", "isn't an SVG file: it doesn't start with an <svg> element.");
  // Whitespace stripped (product owner, 14 Dec 2026), so the URI is clean inside CSS url() and <img src>.
  return { ok: true, kind: "svg", name, dataUri: `data:image/svg+xml;base64,${content.replace(/\s+/g, "")}` };
}

/**
 * Whether the text's first element is `<svg`, after an optional BOM, whitespace, an XML
 * declaration (`<?xml …?>`, no other processing instruction), comments and a DOCTYPE
 * (with or without an internal subset), in any order.
 */
function startsWithSvgElement(text: string): boolean {
  let rest = text;
  for (;;) {
    rest = rest.replace(/^[\uFEFF\s]+/, "");
    let end: number;
    // The XML declaration only; other processing instructions (e.g. <?xml-stylesheet?>) aren't allowed.
    if (/^<\?xml[\s?]/.test(rest)) end = endAfter(rest, "?>");
    else if (rest.startsWith("<!--")) end = endAfter(rest, "-->");
    else if (/^<!DOCTYPE[\s>]/i.test(rest)) end = doctypeEnd(rest);
    else return /^<svg[\s>/]/.test(rest);
    if (end < 0) return false;
    rest = rest.slice(end);
  }
}

/** The index just after the first `marker`, or -1. */
function endAfter(text: string, marker: string): number {
  const at = text.indexOf(marker, 2);
  return at < 0 ? -1 : at + marker.length;
}

/** The index just after a DOCTYPE, allowing an internal subset in `[ … ]`, or -1. */
function doctypeEnd(text: string): number {
  const close = text.indexOf(">");
  const open = text.indexOf("[");
  if (open < 0 || (close >= 0 && close < open)) return close < 0 ? -1 : close + 1;
  const subsetEnd = text.indexOf("]", open);
  if (subsetEnd < 0) return -1;
  const after = text.indexOf(">", subsetEnd);
  return after < 0 ? -1 : after + 1;
}
