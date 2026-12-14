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
  const warnings: Warning[] = [];
  const displayAs = parseEnum(raw.displayAs, ["link", "button"] as const, "displayAs", "Display as", warnings);
  const openIn = parseEnum(raw.openIn, ["newTab", "sameTab"] as const, "openIn", "Open in", warnings);
  const iconStyle = parseEnum(raw.iconStyle, ["matchText", "original"] as const, "iconStyle", "Icon style", warnings);
  const cssWebResource = parseName(raw.cssWebResource, "cssWebResource", "CSS web resource", warnings);
  const iconWebResource = parseName(raw.iconWebResource, "iconWebResource", "Icon web resource", warnings);
  const styleClasses = parseStyleClasses(raw.styleClass, warnings);
  if (!raw.displayTextBound && isBlank(raw.displayText) && isBlank(raw.fallbackText)) {
    warnings.push({
      key: "config.noText",
      message: "Display text and Fallback text are both blank, so the control shows a dash instead of a link. Bind Display text to a column or type a label.",
    });
  }
  return { config: { displayAs, openIn, iconStyle, cssWebResource, iconWebResource, styleClasses }, warnings };
}

/**
 * A web resource name from a property value: trimmed, and valid when it matches
 * `^[A-Za-z][A-Za-z0-9]*_[A-Za-z0-9_./-]{1,250}$` (any publisher prefix, ADR-0005;
 * no quotes, so it's safe in an OData string). Returns null for blank or invalid values.
 */
export function webResourceName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim();
  return WEB_RESOURCE_NAME.test(name) ? name : null;
}

const WEB_RESOURCE_NAME = /^[A-Za-z][A-Za-z0-9]*_[A-Za-z0-9_./-]{1,250}$/;
const CLASS_NAME = /^-?[_A-Za-z][_A-Za-z0-9-]*$/;

function isBlank(value: unknown): boolean {
  return typeof value !== "string" || value.trim() === "";
}

/** True for values the platform uses for "not set". */
function isUnset(value: unknown): boolean {
  return value === null || value === undefined || (typeof value === "string" && value.trim() === "");
}

/** An Enum property: "0" or 0 is the first option (the default), "1" or 1 the second. */
function parseEnum<T extends string>(value: unknown, options: readonly [T, T], key: string, label: string, warnings: Warning[]): T {
  // Exactly 0/1 or "0"/"1" (the contract): no trimming and no number parsing, so " 1 ", "01" and "1.0" are unknown.
  // Unset counts as unknown too: the manifest gives each enum a default, so the platform should always send one.
  if (value === 0 || value === "0") return options[0];
  if (value === 1 || value === "1") return options[1];
  const problem = isUnset(value) ? "has no value" : `has an unknown value ${describe(value)}`;
  warnings.push({ key: `config.${key}`, message: `${label} ${problem}; using ${options[0]}.` });
  return options[0];
}

function parseName(value: unknown, key: string, label: string, warnings: Warning[]): string | null {
  if (isUnset(value)) return null;
  const name = webResourceName(value);
  if (name === null) {
    warnings.push({
      key: `config.${key}`,
      message: `${label} ${describe(value)} isn't a valid web resource name. Use the full name with its publisher prefix, e.g. abc_LinkButton.link.css.`,
    });
  }
  return name;
}

function parseStyleClasses(value: unknown, warnings: Warning[]): readonly string[] {
  if (typeof value !== "string") {
    if (!isUnset(value)) warnings.push({ key: "config.styleClass", message: `Style class ${describe(value)} isn't text; ignored.` });
    return [];
  }
  const classes: string[] = [];
  for (const token of value.split(/\s+/)) {
    if (token === "") continue;
    if (!CLASS_NAME.test(token)) {
      warnings.push({ key: `config.styleClass:${token}`, message: `Style class "${token}" isn't a valid CSS class name; ignored.` });
    } else if (!classes.includes(token)) {
      classes.push(token);
    }
  }
  return classes;
}

function describe(value: unknown): string {
  return typeof value === "string" ? `"${value}"` : String(value);
}
