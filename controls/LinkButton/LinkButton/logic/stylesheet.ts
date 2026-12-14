import { notImplemented } from "./notImplemented";

/**
 * Preparing a project's CSS web resource before it's injected (requirements §5.6).
 * The CSS isn't parsed: it's wrapped, and only `@import` rules are removed. Pure; never throws.
 */

/** The selector every project stylesheet is scoped to. */
export const SCOPE_ROOT = ".linkbutton";

export interface PreparedStylesheet {
  /** `@scope (.linkbutton) {\n<css without @import rules>\n}` */
  readonly css: string;
  /** How many `@import` rules were removed, so the control can warn. */
  readonly removedImports: number;
}

/**
 * Removes every `@import` rule (the at-rule name is case-insensitive; each rule runs to
 * its terminating `;`), then wraps the rest in `@scope (.linkbutton) { … }`.
 * Everything else, including braces inside strings and comments, is kept as written.
 */
export function prepareStylesheet(css: string): PreparedStylesheet {
  return notImplemented("prepareStylesheet");
}
