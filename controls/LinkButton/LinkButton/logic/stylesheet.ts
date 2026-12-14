/**
 * Preparing a project's CSS web resource before it's injected (requirements §5.6).
 * The CSS isn't parsed: it's wrapped, and only `@import` rules are removed. Pure; never throws.
 */

/** The selector every project stylesheet is scoped to. */
export const SCOPE_ROOT = ".linkbutton";

export interface PreparedStylesheet {
  /** `@scope (.linkbutton) {\n<css without @import rules or @import text>\n}` */
  readonly css: string;
  /** How many `@import` rules, and pieces of `@import` text in comments and strings, were removed, so the control can warn. */
  readonly removedImports: number;
}

/**
 * Prepares project CSS (requirements §5.6; product owner decisions of 14 Dec 2026, G-23, G-24, N-1 to N-8):
 * - The text is read with the CSS tokenizer's rules (N-1): a backslash escapes the next character, inside
 *   and outside strings, so `\}` isn't a brace and `\;` doesn't end a rule; an unescaped line break (LF, CR
 *   or form feed) ends a string; at-keyword names are decoded, so `@\69mport` is `@import`.
 * - Every `@import` rule is removed (the name is case-insensitive). A rule runs to its `;` at bracket depth 0,
 *   or to the end of a `{…}` block that comes first (to the end of the text if that block never closes, N-5),
 *   or up to a `}` that closes nothing, which then ends it (N-7). A rule inside a block counts too (N-6).
 * - The text `@import` (any case) inside comments and strings is removed as well (N-2).
 * - Every `}` outside strings and comments that closes no open `{` is removed (G-24), so project CSS can
 *   never close `@scope` early and style the rest of the form.
 * - Removal repeats until a pass removes nothing, so no `@import` text is ever left (N-8).
 * - A comment that opens inside an `@import` and never closes is part of it: the rule runs to the end (N-10).
 * - A backslash before a line break isn't an escape, so `@imp\` + line break + `ort` is `@imp` and is kept (N-9).
 * Then the rest is wrapped in `@scope (.linkbutton) { … }`. Everything else is kept as written.
 * `removedImports` counts each rule and each piece of text removed; `@import` text inside a removed rule goes
 * with the rule and isn't counted again (N-15). An at-rule whose name only starts with "import"
 * (`@imports`, `@import-foo`) isn't an `@import` and is kept (N-12).
 */
export function prepareStylesheet(css: string): PreparedStylesheet {
  // Removing a rule can join the text around it into a new "@import" ("@imp@import 'x';ort …"),
  // so repeat until a pass removes nothing. Each pass that removes something makes the text shorter.
  let text = typeof css === "string" ? css : "";
  let removedImports = 0;
  for (;;) {
    const pass = stripOnce(text);
    text = pass.kept;
    if (pass.removedImports === 0) break;
    removedImports += pass.removedImports;
  }
  return { css: `@scope (${SCOPE_ROOT}) {\n${text}\n}`, removedImports };
}

/** One pass: removes `@import` rules and unmatched `}`, keeping everything else as written. */
function stripOnce(source: string): { kept: string; removedImports: number } {
  let kept = "";
  let removedImports = 0;
  let depth = 0;
  let i = 0;
  while (i < source.length) {
    const char = source[i];
    if (source.startsWith("/*", i)) {
      const end = commentEnd(source, i);
      kept += removeImportText(source.slice(i, end));
      i = end;
    } else if (char === '"' || char === "'") {
      const end = stringEnd(source, i);
      kept += removeImportText(source.slice(i, end));
      i = end;
    } else if (char === "\\") {
      kept += source.slice(i, i + 2);
      i += 2;
    } else if (char === "@") {
      const keyword = readIdent(source, i + 1);
      if (keyword.name.toLowerCase() === "import") {
        i = ruleEnd(source, keyword.end);
        removedImports++;
      } else {
        kept += source.slice(i, keyword.end);
        i = keyword.end;
      }
    } else {
      if (char === "{") depth++;
      // An unmatched "}" would close @scope: drop it.
      if (char !== "}" || depth > 0) kept += char;
      if (char === "}" && depth > 0) depth--;
      i++;
    }
  }
  return { kept, removedImports };

  /** Removes `@import` text from a comment or string (N-2), counting each piece. */
  function removeImportText(text: string): string {
    return text.replace(/@import/gi, () => {
      removedImports++;
      return "";
    });
  }
}

/** The index after a comment that starts at `start`; an unclosed comment runs to the end. */
function commentEnd(css: string, start: number): number {
  const close = css.indexOf("*/", start + 2);
  return close < 0 ? css.length : close + 2;
}

/**
 * The index after a string that starts at `start`. Escapes are skipped; an unescaped
 * newline (LF, CR or form feed, as the CSS tokenizer counts them) ends it, as CSS does for a bad string.
 */
function stringEnd(css: string, start: number): number {
  const quote = css[start];
  let i = start + 1;
  while (i < css.length) {
    const char = css[i];
    if (char === "\\") i += 2;
    else if (char === quote) return i + 1;
    else if (char === "\n" || char === "\r" || char === "\f") return i;
    else i++;
  }
  return css.length;
}

/**
 * Reads a CSS identifier at `start`, decoding escapes (`\\69` or `\\i` for `i`), so an
 * escaped `@\\69mport` is still recognised as `@import`.
 */
function readIdent(css: string, start: number): { name: string; end: number } {
  let name = "";
  let i = start;
  while (i < css.length) {
    const char = css[i];
    if (/[A-Za-z0-9_-]/.test(char) || char.charCodeAt(0) >= 0x80) {
      name += char;
      i++;
    } else if (char === "\\" && i + 1 < css.length && !/[\n\r\f]/.test(css[i + 1])) {
      // A backslash before a line break isn't an escape in CSS, so it ends the identifier.
      const hex = /^[0-9A-Fa-f]{1,6}/.exec(css.slice(i + 1, i + 7));
      if (hex) {
        // Only whether the name spells "import" matters, so out-of-range values needn't become U+FFFD.
        name += String.fromCodePoint(Math.min(parseInt(hex[0], 16), 0x10ffff));
        i += 1 + hex[0].length;
        // One CSS whitespace after a hex escape belongs to it; CRLF counts as one (CSS preprocessing).
        if (css.startsWith("\r\n", i)) i += 2;
        else if (/[ \t\n\r\f]/.test(css.charAt(i))) i++;
      } else {
        name += css[i + 1];
        i += 2;
      }
    } else {
      break;
    }
  }
  return { name, end: i };
}

/**
 * The index after an at-rule whose prelude starts at `start`, as CSS reads it: just past its `;`,
 * or just past a `{…}` block if one comes first, skipping strings, comments and brackets (so
 * `url(a;b)` doesn't end it). A `}` that closes an enclosing block ends it just before, so an
 * `@import` with no `;` never swallows a later rule's braces. An unterminated rule runs to the end.
 */
function ruleEnd(css: string, start: number): number {
  let depth = 0;
  let i = start;
  while (i < css.length) {
    const char = css[i];
    if (css.startsWith("/*", i)) i = commentEnd(css, i);
    else if (char === '"' || char === "'") i = stringEnd(css, i);
    else if (char === "\\") i += 2;
    else if (char === ";" && depth === 0) return i + 1;
    else if (char === "}" && depth === 0) return i;
    else if (char === "{" && depth === 0) return blockEnd(css, i);
    else {
      if (char === "(") depth++;
      else if (char === ")") depth = Math.max(0, depth - 1);
      i++;
    }
  }
  return css.length;
}

/** The index just after the `{…}` block that opens at `start`, counting nested braces; the end if unclosed. */
function blockEnd(css: string, start: number): number {
  let depth = 0;
  let i = start;
  while (i < css.length) {
    const char = css[i];
    if (css.startsWith("/*", i)) i = commentEnd(css, i);
    else if (char === '"' || char === "'") i = stringEnd(css, i);
    else if (char === "\\") i += 2;
    else {
      if (char === "{") depth++;
      else if (char === "}" && --depth === 0) return i + 1;
      i++;
    }
  }
  return css.length;
}
