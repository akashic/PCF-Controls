import { notImplemented } from "./notImplemented";
import type { DisplayAs, IconStyle, OpenIn, Warning } from "./types";

/**
 * Parsing and validating the manifest properties (requirements §4).
 * Never throws: an invalid setting is skipped or defaulted, with a warning.
 */

/**
 * The input properties as index.ts reads them from `context.parameters.<name>.raw`.
 * Values are `unknown` because the platform can pass null, undefined, strings or numbers
 * (an Enum's raw value is a string such as "0").
 */
export interface RawProperties {
  readonly displayText: unknown;
  readonly fallbackText: unknown;
  readonly displayAs: unknown;
  readonly openIn: unknown;
  readonly cssWebResource: unknown;
  readonly styleClass: unknown;
  readonly iconWebResource: unknown;
  readonly iconStyle: unknown;
  /**
   * Whether the maker bound *Display text* to a table column, as opposed to a
   * static value or nothing. index.ts works this out from the platform (VERIFY L-1).
   */
  readonly displayTextBound: boolean;
}

/** The validated configuration. */
export interface ControlConfig {
  readonly displayAs: DisplayAs;
  readonly openIn: OpenIn;
  readonly iconStyle: IconStyle;
  /** Validated, trimmed web resource name, or null when unset or invalid. */
  readonly cssWebResource: string | null;
  /** Validated, trimmed web resource name, or null when unset or invalid. */
  readonly iconWebResource: string | null;
  /** The valid `styleClass` tokens, in the order given, without duplicates. */
  readonly styleClasses: readonly string[];
}

export interface ParsedConfig {
  readonly config: ControlConfig;
  readonly warnings: readonly Warning[];
}

/**
 * Parses every property (§4 "Validation"):
 * - Enums: "0"/"1" (or 0/1); anything else gives the default (link, newTab, matchText) and a warning.
 * - Web resource names: see {@link webResourceName}; an invalid non-blank name gives null and a warning.
 * - `styleClass`: split on whitespace; tokens not matching `^-?[_A-Za-z][_A-Za-z0-9-]*$` are dropped with a warning.
 * - Text: when *Display text* isn't bound and both it and *Fallback text* are blank,
 *   a warning that no text is configured (§5.1 step 4). A bound column that's blank gives no warning.
 */
export function parseConfig(raw: RawProperties): ParsedConfig {
  return notImplemented("parseConfig");
}

/**
 * A web resource name from a property value: trimmed, and valid when it matches
 * `^[A-Za-z][A-Za-z0-9]*_[A-Za-z0-9_./-]{1,250}$` (any publisher prefix, ADR-0005;
 * no quotes, so it's safe in an OData string). Returns null for blank or invalid values.
 */
export function webResourceName(value: unknown): string | null {
  return notImplemented("webResourceName");
}
