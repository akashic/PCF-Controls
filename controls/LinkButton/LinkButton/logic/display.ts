import type { DisplayAs, OpenIn } from "./types";
import { checkUrl } from "./url";

/**
 * Working out what the control shows (requirements §5.1, §5.2, §5.8). Pure; never throws.
 * Measuring truncated text for the tooltip (§5.6) happens in the view, not here.
 */

export interface DisplayInput {
  /** `context.parameters.url.raw` */
  readonly url: string | null | undefined;
  /** False when field security stops the user reading the URL column (`security.readable === false`). */
  readonly urlReadable: boolean;
  /** True when the user may edit it: `!isControlDisabled && security.editable !== false`. */
  readonly urlEditable: boolean;
  readonly displayText: string | null | undefined;
  readonly fallbackText: string | null | undefined;
  readonly displayAs: DisplayAs;
  readonly openIn: OpenIn;
  /** True while the user has the edit box open. Ignored when `urlEditable` is false. */
  readonly editing: boolean;
}

export type DisplayState =
  /** `***`: no link, no edit button. */
  | { readonly kind: "notReadable" }
  /** The edit box is open. */
  | { readonly kind: "editing" }
  /** URL blank, field read-only: a muted `—`. */
  | { readonly kind: "emptyReadOnly" }
  /** URL blank, field editable: the empty edit box, no edit button. */
  | { readonly kind: "emptyEditable" }
  /** URL not allowed (see url.ts): the stored text, trimmed, as plain text. */
  | { readonly kind: "unsafe"; readonly text: string; readonly showEdit: boolean }
  /** URL set but both text properties blank: a muted `—`, no link. */
  | { readonly kind: "noText"; readonly showEdit: boolean }
  /** A link, or a link styled as a button. */
  | {
      readonly kind: "link";
      readonly mode: DisplayAs;
      readonly href: string;
      /** The trimmed display text, or else the trimmed fallback text. */
      readonly text: string;
      /** The `title` attribute: the normalised URL (`href`). */
      readonly title: string;
      /** `_blank` only for a web link with *Open in* = New tab. App links never get a target. */
      readonly target: "_blank" | null;
      /** `noopener noreferrer` with `_blank`, otherwise `noreferrer`. */
      readonly rel: string;
      /** Whether to add the visually hidden " (opens in a new tab)". True exactly when target is `_blank`. */
      readonly newTabNote: boolean;
      readonly showEdit: boolean;
    };

/**
 * Resolves the state, checking in this order (§5.1):
 * not readable → editing (if editing and editable) → URL blank → URL not allowed → no text → link.
 * `showEdit` equals `urlEditable`.
 */
export function resolveDisplay(input: DisplayInput): DisplayState {
  if (!input.urlReadable) return { kind: "notReadable" };
  const showEdit = input.urlEditable;
  if (input.editing && showEdit) return { kind: "editing" };

  const url = typeof input.url === "string" ? input.url.trim() : "";
  if (url === "") return showEdit ? { kind: "emptyEditable" } : { kind: "emptyReadOnly" };

  const check = checkUrl(url);
  if (!check.ok) return { kind: "unsafe", text: url, showEdit };

  const text = firstNonBlank(input.displayText, input.fallbackText);
  if (text === null) return { kind: "noText", showEdit };

  const newTab = check.kind === "web" && input.openIn === "newTab";
  return {
    kind: "link",
    mode: input.displayAs,
    href: check.href,
    text,
    title: check.href,
    target: newTab ? "_blank" : null,
    rel: newTab ? "noopener noreferrer" : "noreferrer",
    newTabNote: newTab,
    showEdit,
  };
}

/** The first value that's a non-blank string, trimmed, or null. */
function firstNonBlank(...values: readonly unknown[]): string | null {
  for (const value of values) {
    if (typeof value === "string" && value.trim() !== "") return value.trim();
  }
  return null;
}
