import * as fs from "fs";
import * as path from "path";
import { prepareStylesheet } from "../LinkButton/logic/stylesheet";
import { MAX_WEB_RESOURCE_BYTES, readWebResource } from "../LinkButton/logic/webResource";
import { b64, res, row } from "./helpers/fixtures";

// docs/test-plan.md §2.11: the example deliverables (requirements §7.2, §7.4).
// These fail until the implementer adds controls/LinkButton/examples/.

const EXAMPLES = path.join(__dirname, "..", "examples");
const read = (file: string): string => fs.readFileSync(path.join(EXAMPLES, file), "utf8");

const FILES = [
  { file: "linkbutton.link.example.css", mode: "link", variant: "subtle" },
  { file: "linkbutton.button.example.css", mode: "button", variant: "primary" },
] as const;

/** The §5.6 class contract. */
const CONTRACT_CLASSES = [
  "linkbutton",
  "linkbutton--link",
  "linkbutton--button",
  "linkbutton--has-icon",
  "linkbutton--editing",
  "linkbutton__anchor",
  "linkbutton__text",
  "linkbutton__icon",
  "linkbutton__icon--mask",
  "linkbutton__icon--image",
  "linkbutton__plain",
  "linkbutton__empty",
  "linkbutton__edit",
  "linkbutton__input",
];

/** The §7.4 brand values. */
const BRAND: Record<string, string> = {
  "--linkbutton-brand": "#0067B1",
  "--linkbutton-brand-hover": "#00528E",
  "--linkbutton-brand-pressed": "#004373",
  "--linkbutton-brand-dark": "#4B98DB",
  "--linkbutton-accent": "#FFB941",
};

const stripComments = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, "");
const stripStrings = (css: string): string => css.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '""').replace(/url\([^)]*\)/gi, "url()");

interface StyleRule {
  readonly selector: string;
  /** The rule's own declarations, without nested rules. */
  readonly body: string;
  /** True for rules nested inside another style rule (CSS nesting), which aren't checked. */
  readonly nested: boolean;
}

/**
 * A small brace scanner, not a CSS parser: enough for the example files. Rules inside
 * @media, @supports, @layer, @container and @scope are style rules; anything inside
 * other at-rules (@font-face, @keyframes) and nested rules are skipped.
 */
function styleRules(css: string): StyleRule[] {
  const text = stripStrings(stripComments(css));
  const rules: StyleRule[] = [];
  const stack: { kind: "group" | "style" | "other"; selector: string; body: string; nested: boolean }[] = [];
  let buffer = "";
  for (const ch of text) {
    if (ch === "{") {
      const prelude = buffer.trim();
      buffer = "";
      const parent = stack[stack.length - 1];
      if (parent && parent.kind !== "group") {
        stack.push({ kind: "other", selector: prelude, body: "", nested: parent.kind === "style" });
      } else if (prelude.startsWith("@")) {
        stack.push({ kind: /^@(media|supports|layer|container|scope)\b/i.test(prelude) ? "group" : "other", selector: prelude, body: "", nested: false });
      } else {
        stack.push({ kind: "style", selector: prelude, body: "", nested: false });
      }
    } else if (ch === "}") {
      const frame = stack.pop();
      if (frame?.kind === "style") {
        rules.push({ selector: frame.selector, body: frame.body + buffer, nested: false });
      }
      buffer = "";
    } else if (ch === ";") {
      const frame = stack[stack.length - 1];
      if (frame?.kind === "style") {
        frame.body += buffer + ";";
      }
      buffer = "";
    } else {
      buffer += ch;
    }
  }
  return rules;
}

describe.each(FILES)("example stylesheet $file", ({ file, mode, variant }) => {
  test("EX-001: exists", () => {
    expect(fs.existsSync(path.join(EXAMPLES, file))).toBe(true);
  });

  test("EX-002: passes through prepareStylesheet unchanged apart from the wrapper", () => {
    const css = read(file);
    expect(prepareStylesheet(css)).toStrictEqual({ css: `@scope (.linkbutton) {\n${css}\n}`, removedImports: 0 });
  });

  test("EX-003: within the size limit", () => {
    expect(Buffer.byteLength(read(file))).toBeLessThanOrEqual(MAX_WEB_RESOURCE_BYTES);
  });

  test("EX-004 (assumes G-27): uses only contract classes and its own variant", () => {
    const classes = [...stripStrings(stripComments(read(file))).matchAll(/\.(-?[_a-zA-Z][_a-zA-Z0-9-]*)/g)].map((match) => match[1]);
    expect(classes.length).toBeGreaterThan(0);
    expect(classes.filter((name) => !CONTRACT_CLASSES.includes(name) && name !== variant)).toEqual([]);
  });

  test("EX-005: no !important", () => {
    expect(read(file)).not.toMatch(/!\s*important/i);
  });

  test("EX-006 (assumes G-27): no publisher prefix outside comments", () => {
    expect(stripComments(read(file))).not.toMatch(/\bwb(super)?_/i);
  });

  test("EX-007 (assumes G-27): every rule is scoped to its own mode, apart from one :scope block of custom properties", () => {
    const rules = styleRules(read(file)).filter((rule) => !rule.nested);
    const prefix = `:scope.linkbutton--${mode}`;
    const custom = rules.filter((rule) => rule.selector === ":scope");
    expect(custom.length).toBeLessThanOrEqual(1);
    for (const rule of custom) {
      const declarations = rule.body
        .split(";")
        .map((declaration) => declaration.trim())
        .filter(Boolean);
      expect(declarations.filter((declaration) => !declaration.startsWith("--linkbutton-"))).toEqual([]);
    }
    const unscoped = rules
      .filter((rule) => rule.selector !== ":scope")
      .flatMap((rule) => rule.selector.split(",").map((selector) => selector.trim()))
      .filter((selector) => !selector.startsWith(prefix));
    expect(unscoped).toEqual([]);
  });

  test("EX-008 (assumes G-27): brand values, and every custom property used is declared", () => {
    const css = stripComments(read(file));
    const declared = new Map<string, string>();
    for (const match of css.matchAll(/(--linkbutton-[a-z0-9-]+)\s*:\s*([^;}]+)/gi)) {
      declared.set(match[1], match[2].trim());
    }
    for (const [property, value] of declared) {
      if (property in BRAND) {
        expect({ property, value: value.toUpperCase() }).toStrictEqual({ property, value: BRAND[property] });
      }
    }
    const used = [...css.matchAll(/var\(\s*(--linkbutton-[a-z0-9-]+)/gi)].map((match) => match[1]);
    expect(used.filter((property) => !declared.has(property))).toEqual([]);
  });

  test("EX-009: no prefers-color-scheme", () => {
    expect(stripComments(read(file))).not.toMatch(/prefers-color-scheme/i);
  });

  test("EX-010: styles every interaction state", () => {
    const css = stripComments(read(file));
    const states = mode === "link" ? [":hover", ":active", ":focus-visible", ":visited"] : [":hover", ":active", ":focus-visible"];
    expect(states.filter((state) => !css.includes(state))).toEqual([]);
  });

  test("EX-011: never removes the focus outline", () => {
    const css = stripComments(read(file));
    expect(css).not.toMatch(/outline\s*:\s*(none|0)\b/i);
    expect(css).not.toMatch(/outline-width\s*:\s*0/i);
    expect(css).not.toMatch(/outline-style\s*:\s*none/i);
  });

  test("EX-012: shows its variant", () => {
    expect(stripComments(read(file))).toMatch(new RegExp(`\\.${variant}\\b`));
  });

  test("EX-013: no fixed width on the anchor", () => {
    const fixed = styleRules(read(file)).filter(
      (rule) => rule.selector.includes("linkbutton__anchor") && !rule.selector.includes("linkbutton__icon") && /(^|[;\s])width\s*:/i.test(rule.body),
    );
    expect(fixed.map((rule) => rule.selector)).toEqual([]);
  });

  test("EX-014: opens with a comment block", () => {
    expect(read(file).trimStart().startsWith("/*")).toBe(true);
  });
});

describe("example icon icon.external.example.svg", () => {
  const file = "icon.external.example.svg";

  test("EX-015: a valid SVG web resource within the size limit", () => {
    const svg = read(file);
    expect(Buffer.byteLength(svg)).toBeLessThanOrEqual(MAX_WEB_RESOURCE_BYTES);
    expect(readWebResource(res(row(11, b64(svg))), "x_icon.svg", "svg")).toMatchObject({ ok: true, kind: "svg" });
  });

  test("EX-016: currentColor, width, height and a 16×16 viewBox", () => {
    const svg = read(file);
    const root = /<svg\b[^>]*>/.exec(svg)?.[0] ?? "";
    expect(svg).toContain("currentColor");
    expect(root).toMatch(/\swidth\s*=/);
    expect(root).toMatch(/\sheight\s*=/);
    expect(root).toMatch(/\sviewBox\s*=\s*["']0 0 16 16["']/);
  });

  test("EX-017: no script, no event handlers, no hard-coded colours", () => {
    const svg = read(file);
    expect(svg).not.toMatch(/<script/i);
    expect(svg).not.toMatch(/\son\w+\s*=/i);
    expect(svg).not.toMatch(/javascript:/i);
    const colours = [...svg.matchAll(/\b(fill|stroke)\s*[=:]\s*["']?([^"';\s>]+)/gi)].map((match) => match[2]);
    expect(colours.filter((colour) => !/^(currentColor|none)$/i.test(colour))).toEqual([]);
  });
});
