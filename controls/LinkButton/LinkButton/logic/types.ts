/**
 * Types shared by the LinkButton logic modules.
 *
 * CONTRACT (docs/requirements.md §7.5): the exported names, signatures and
 * types in logic/*.ts and data.ts are agreed between the implementation and the
 * independently written tests. Don't change them without the product owner's
 * sign-off; implement the bodies only.
 */

/** The *Display as* property (requirements §4): `0` Link, `1` Button. */
export type DisplayAs = "link" | "button";

/** The *Open in* property: `0` New tab, `1` Same tab. Applies to web links only (§5.2). */
export type OpenIn = "newTab" | "sameTab";

/** The *Icon style* property: `0` Match text colour (CSS mask), `1` Original colours (image) (§5.5). */
export type IconStyle = "matchText" | "original";

/** The web resource a property names: a Style Sheet (CSS, type 2) or a Vector format (SVG, type 11). */
export type WebResourceKind = "css" | "svg";

/**
 * Something the control logs with `console.warn` (§5.7). Logic functions return
 * warnings instead of logging, so they stay pure. `key` identifies the cause:
 * the control logs each distinct key at most once per page (see warnings.ts).
 */
export interface Warning {
  readonly key: string;
  readonly message: string;
}
