import { parseConfig, webResourceName } from "../LinkButton/logic/config";
import type { ParsedConfig, RawProperties } from "../LinkButton/logic/config";
import { createWarner } from "../LinkButton/logic/warnings";
import { deepFreeze, expectFast, mulberry32, thrownBy } from "./helpers/fixtures";

// docs/test-plan.md §2.4 and §2.5. IDs match the plan.

const NAME_REGEX = /^[A-Za-z][A-Za-z0-9]*_[A-Za-z0-9_./-]{1,250}$/;
const TOKEN_REGEX = /^-?[_A-Za-z][_A-Za-z0-9-]*$/;

describe("webResourceName", () => {
  test("NAME-001: a valid name", () => {
    expect(webResourceName("wbsuper_LinkButton.styles.css")).toBe("wbsuper_LinkButton.styles.css");
  });

  test("NAME-002: trimmed", () => {
    expect(webResourceName(" wbsuper_icon.external.svg\n")).toBe("wbsuper_icon.external.svg");
  });

  test("NAME-003: case kept", () => {
    expect(webResourceName("WBSUPER_Icon.SVG")).toBe("WBSUPER_Icon.SVG");
  });

  test.each(["a_b", "new_x.css", "cr8a1_styles.css", "wb_x"])("NAME-004: any publisher prefix: %j", (name) => {
    expect(webResourceName(name)).toBe(name);
  });

  test.each(["wbsuper_/css/link-button.v2.css", "wbsuper_a__b", "wbsuper_.", "a__"])("NAME-005: allowed punctuation: %j", (name) => {
    expect(webResourceName(name)).toBe(name);
  });

  test.each(["LinkButton.css", "styles", "x"])("NAME-006: no prefix: %j", (name) => {
    expect(webResourceName(name)).toBeNull();
  });

  test.each(["_x.css", "1ab_x.css", "-a_x", ".a_x", "/a_x"])("NAME-007: must start with a letter: %j", (name) => {
    expect(webResourceName(name)).toBeNull();
  });

  test.each(["wb-super_x.css", "wb.x_y", "w b_x"])("NAME-008: prefix characters: %j", (name) => {
    expect(webResourceName(name)).toBeNull();
  });

  test.each(["wb_", "a_"])("NAME-009: nothing after the prefix: %j", (name) => {
    expect(webResourceName(name)).toBeNull();
  });

  test("NAME-010: 249 and 250 characters after the prefix are valid, 251 isn't", () => {
    expect(webResourceName("a_" + "x".repeat(249))).toBe("a_" + "x".repeat(249));
    expect(webResourceName("a_" + "x".repeat(250))).toBe("a_" + "x".repeat(250));
    expect(webResourceName("a_" + "x".repeat(251))).toBeNull();
  });

  describe("assumes G-14: the prefix length isn't limited", () => {
    test("NAME-011: a 500-character prefix", () => {
      const name = "a".repeat(500) + "_x.css";
      expect(webResourceName(name)).toBe(name);
    });
  });

  test.each(["wb_x'.css", 'wb_x".css', "wb_x' or name ne '", "wb_x%27.css", "wb_x''", "wb_x`.css"])(
    "NAME-012: quotes and OData injection: %j",
    (name) => {
      expect(webResourceName(name)).toBeNull();
    },
  );

  test.each(["wb_x.css&$top=1", "wb_x.css?x", "wb_x#y", "wb_x+y", "wb_x;y", "wb_x,y", "wb_x(y)", "wb_x\\y", "wb_x y", "wb_x\ty", "wb_x:y", "wb_x@y", "wb_x=y"])(
    "NAME-013: query-string characters: %j",
    (name) => {
      expect(webResourceName(name)).toBeNull();
    },
  );

  test.each(["wb_café.css", "wb_x\u200B.css", "wbsupér_x", "\uFF57b_x"])("NAME-014: ASCII only: %j", (name) => {
    expect(webResourceName(name)).toBeNull();
  });

  test.each(["wb_x.css\nwb_y'.css", "evil'\nwb_x.css", "wb_x.css\u2028'"])("NAME-015: anchored over the whole string: %j", (name) => {
    expect(webResourceName(name)).toBeNull();
  });

  test.each([null, undefined, "", "   ", "\n"])("NAME-016: blank %j", (name) => {
    expect(webResourceName(name)).toBeNull();
  });

  describe("assumes G-12: values that aren't strings are invalid, with no String() coercion", () => {
    test.each([[42], [true], [{}], [[]], [["wb_x.css"]], [{ toString: () => "wb_x.css" }]])("NAME-017: %p", (value) => {
      let result: string | null | undefined;
      expect(thrownBy(() => (result = webResourceName(value)))).toBeUndefined();
      expect(result).toBeNull();
    });
  });

  test.each([
    ["1,000,000 letters", "a".repeat(1_000_000)],
    ["a long run of hyphens and a quote", "a_" + "-".repeat(1_000_000) + "'"],
  ])("NAME-018: %s returns null quickly", (_label, value) => {
    expect(expectFast(() => webResourceName(value))).toBeNull();
  });

  test("NAME-019: idempotent", () => {
    for (const name of ["wbsuper_LinkButton.styles.css", "a_b", "wbsuper_/css/link-button.v2.css", "a_" + "x".repeat(250)]) {
      expect(webResourceName(webResourceName(name))).toBe(name);
    }
  });
});

const R: RawProperties = {
  displayText: "Open",
  fallbackText: null,
  displayAs: "0",
  openIn: "0",
  cssWebResource: null,
  styleClass: null,
  iconWebResource: null,
  iconStyle: "0",
  displayTextBound: false,
};

const raw = (overrides: Partial<Record<keyof RawProperties, unknown>>): RawProperties => ({ ...R, ...overrides }) as RawProperties;
const DEFAULTS = { displayAs: "link", openIn: "newTab", iconStyle: "matchText" } as const;
const PROPERTY_NAME = { displayAs: /display ?as/i, openIn: /open ?in/i, iconStyle: /icon ?style/i } as const;
const messages = (parsed: ParsedConfig): string => parsed.warnings.map((warning) => warning.message).join("\n");
const keys = (parsed: ParsedConfig): string[] => parsed.warnings.map((warning) => warning.key);

describe("parseConfig: enums", () => {
  test("CFG-001: defaults, no warnings", () => {
    expect(parseConfig(R)).toStrictEqual({
      config: { displayAs: "link", openIn: "newTab", iconStyle: "matchText", cssWebResource: null, iconWebResource: null, styleClasses: [] },
      warnings: [],
    });
  });

  test.each([["1"], [1]])("CFG-002 and CFG-003: %p selects the second option", (value) => {
    const parsed = parseConfig(raw({ displayAs: value, openIn: value, iconStyle: value }));
    expect(parsed.config).toMatchObject({ displayAs: "button", openIn: "sameTab", iconStyle: "original" });
    expect(parsed.warnings).toEqual([]);
  });

  test("CFG-003: the number 0 selects the default, with no warning", () => {
    const parsed = parseConfig(raw({ displayAs: 0, openIn: 0, iconStyle: 0 }));
    expect(parsed.config).toMatchObject(DEFAULTS);
    expect(parsed.warnings).toEqual([]);
  });

  const invalidEnums: unknown[] = ["2", 2, -1, "-1", "link", "button", "true", true, false, 1.5, NaN, "1.0", "0x1", [], {}, ["1"]];

  for (const property of ["displayAs", "openIn", "iconStyle"] as const) {
    test.each(invalidEnums.map((value) => [value]))(`CFG-004: ${property} %p gives the default and a warning naming the property`, (value) => {
      const parsed = parseConfig(raw({ [property]: value }));
      expect(parsed.config[property]).toBe(DEFAULTS[property]);
      expect(parsed.warnings.length).toBeGreaterThanOrEqual(1);
      expect(messages(parsed)).toMatch(PROPERTY_NAME[property]);
    });
  }

  describe("assumes G-10: near misses aren't trimmed or read as numbers", () => {
    test.each([" 1 ", "01", "1\n", ""])("CFG-005: %j gives the default and a warning", (value) => {
      const parsed = parseConfig(raw({ displayAs: value }));
      expect(parsed.config.displayAs).toBe("link");
      expect(parsed.warnings.length).toBeGreaterThanOrEqual(1);
    });
  });

  test.each([null, undefined])("CFG-006: %p gives the default", (value) => {
    expect(parseConfig(raw({ displayAs: value, openIn: value, iconStyle: value })).config).toMatchObject(DEFAULTS);
  });

  describe("assumes G-10: an unset enum is warned about", () => {
    test.each([null, undefined])("CFG-006: %p gives a warning", (value) => {
      expect(parseConfig(raw({ displayAs: value })).warnings.length).toBeGreaterThanOrEqual(1);
    });
  });

  test("CFG-007: the number 1.0 is 1", () => {
    const parsed = parseConfig(raw({ displayAs: 1.0 }));
    expect(parsed.config.displayAs).toBe("button");
    expect(parsed.warnings).toEqual([]);
  });

  describe("assumes G-11: one warning per cause, each with its own key", () => {
    test("CFG-008: three invalid enums give three warnings with distinct keys", () => {
      const parsed = parseConfig(raw({ displayAs: "x", openIn: "x", iconStyle: "x" }));
      expect(parsed.warnings).toHaveLength(3);
      expect(new Set(keys(parsed)).size).toBe(3);
    });
  });
});

describe("parseConfig: web resource names", () => {
  test("CFG-009: valid names, trimmed", () => {
    const parsed = parseConfig(raw({ cssWebResource: " wbsuper_LinkButton.link.css ", iconWebResource: "wbsuper_icon.external.svg" }));
    expect(parsed.config).toMatchObject({ cssWebResource: "wbsuper_LinkButton.link.css", iconWebResource: "wbsuper_icon.external.svg" });
    expect(parsed.warnings).toEqual([]);
  });

  describe("assumes G-11: one warning per invalid name", () => {
    test("CFG-010: invalid names are dropped, with warnings that name them", () => {
      const parsed = parseConfig(raw({ cssWebResource: "LinkButton.css", iconWebResource: "wb_x'.svg" }));
      expect(parsed.config).toMatchObject({ cssWebResource: null, iconWebResource: null });
      expect(parsed.warnings).toHaveLength(2);
      expect(new Set(keys(parsed)).size).toBe(2);
      expect(parsed.warnings.some((warning) => warning.message.includes("LinkButton.css"))).toBe(true);
      expect(parsed.warnings.some((warning) => warning.message.includes("wb_x'.svg"))).toBe(true);
    });
  });

  test.each([null, undefined, "", "  "])("CFG-011: blank %j is null, with no warning", (value) => {
    const parsed = parseConfig(raw({ cssWebResource: value, iconWebResource: value }));
    expect(parsed.config).toMatchObject({ cssWebResource: null, iconWebResource: null });
    expect(parsed.warnings).toEqual([]);
  });

  test("CFG-012: matches webResourceName for every name in the NAME cases", () => {
    const values: unknown[] = [
      "wbsuper_LinkButton.styles.css",
      " wbsuper_icon.external.svg\n",
      "a_b",
      "LinkButton.css",
      "_x.css",
      "wb_",
      "a_" + "x".repeat(250),
      "a_" + "x".repeat(251),
      "wb_x'.css",
      "wb_x.css&$top=1",
      "wb_café.css",
      "wb_x.css\nwb_y'.css",
      null,
      "",
    ];
    for (const value of values) {
      const config = parseConfig(raw({ cssWebResource: value, iconWebResource: value })).config;
      expect({ value, css: config.cssWebResource, icon: config.iconWebResource }).toStrictEqual({
        value,
        css: webResourceName(value),
        icon: webResourceName(value),
      });
    }
  });

  test("CFG-013: the name doesn't decide the type", () => {
    const parsed = parseConfig(raw({ cssWebResource: "wbsuper_icon.svg", iconWebResource: "wbsuper_styles.css" }));
    expect(parsed.config).toMatchObject({ cssWebResource: "wbsuper_icon.svg", iconWebResource: "wbsuper_styles.css" });
    expect(parsed.warnings).toEqual([]);
  });

  test("CFG-014: the same name for both", () => {
    const parsed = parseConfig(raw({ cssWebResource: "wbsuper_x", iconWebResource: "wbsuper_x" }));
    expect(parsed.config).toMatchObject({ cssWebResource: "wbsuper_x", iconWebResource: "wbsuper_x" });
    expect(parsed.warnings).toEqual([]);
  });
});

describe("parseConfig: styleClass", () => {
  test.each([
    ["CFG-015", "primary", ["primary"]],
    ["CFG-015", "primary subtle", ["primary", "subtle"]],
    ["CFG-016 any whitespace", "  primary \t subtle\nwide  ", ["primary", "subtle", "wide"]],
    ["CFG-017 duplicates", "subtle primary subtle", ["subtle", "primary"]],
  ])("%s: %j", (_id, styleClass, expected) => {
    const parsed = parseConfig(raw({ styleClass }));
    expect(parsed.config.styleClasses).toStrictEqual(expected);
    expect(parsed.warnings).toEqual([]);
  });

  describe("assumes G-13: styleClass details", () => {
    test("CFG-018: dedupe is case-sensitive", () => {
      expect(parseConfig(raw({ styleClass: "Primary primary" })).config.styleClasses).toStrictEqual(["Primary", "primary"]);
    });

    test("CFG-023: a no-break space separates tokens", () => {
      expect(parseConfig(raw({ styleClass: "primary\u00A0subtle" })).config.styleClasses).toStrictEqual(["primary", "subtle"]);
    });

    test("CFG-024: contract class names are allowed as tokens", () => {
      expect(parseConfig(raw({ styleClass: "linkbutton--editing linkbutton" })).config.styleClasses).toStrictEqual([
        "linkbutton--editing",
        "linkbutton",
      ]);
    });
  });

  test.each(["_x", "-x", "-_x", "a-b_c9", "x--y", "A", "_"])("CFG-019: %j is kept", (token) => {
    const parsed = parseConfig(raw({ styleClass: token }));
    expect(parsed.config.styleClasses).toStrictEqual([token]);
    expect(parsed.warnings).toEqual([]);
  });

  test.each(["1abc", "-1abc", "--x", "-", "a.b", "a:hover", "a>b", "a,b", "a{}", "a}b", '"><img', "a/*", "é", "a\\b", "a#b", "a[b]", "a(b)", "*", "a!important"])(
    "CFG-020: %j is dropped with a warning",
    (token) => {
      const parsed = parseConfig(raw({ styleClass: `ok ${token}` }));
      expect(parsed.config.styleClasses).toStrictEqual(["ok"]);
      expect(parsed.warnings.length).toBeGreaterThanOrEqual(1);
    },
  );

  describe("assumes G-11: warnings name every bad token", () => {
    test("CFG-021: a mix of good and bad tokens", () => {
      const parsed = parseConfig(raw({ styleClass: "primary 1bad subtle a.b" }));
      expect(parsed.config.styleClasses).toStrictEqual(["primary", "subtle"]);
      expect(messages(parsed)).toContain("1bad");
      expect(messages(parsed)).toContain("a.b");
    });
  });

  test.each([null, undefined, "", "   "])("CFG-022: blank %j gives no classes and no warning", (styleClass) => {
    const parsed = parseConfig(raw({ styleClass }));
    expect(parsed.config.styleClasses).toStrictEqual([]);
    expect(parsed.warnings).toEqual([]);
  });

  describe("assumes G-12: values that aren't strings give no classes", () => {
    test.each([42, {}])("CFG-022: %p", (styleClass) => {
      let parsed: ParsedConfig | undefined;
      expect(thrownBy(() => (parsed = parseConfig(raw({ styleClass }))))).toBeUndefined();
      expect(parsed?.config.styleClasses).toStrictEqual([]);
    });
  });

  // Contract, §4 and §5.7: one warning key per invalid styleClass token (added after fault seeding).
  test("CFG-045: each invalid token has its own key, distinct from the key for a styleClass that isn't text", () => {
    const tokens = parseConfig(raw({ styleClass: "1bad 2bad" }));
    expect(tokens.config.styleClasses).toStrictEqual([]);
    expect(tokens.warnings).toHaveLength(2);
    expect(messages(tokens)).toContain("1bad");
    expect(messages(tokens)).toContain("2bad");
    const tokenKeys = keys(tokens);
    expect(new Set(tokenKeys).size).toBe(2);

    const notText = parseConfig(raw({ styleClass: 42 }));
    expect(notText.config.styleClasses).toStrictEqual([]);
    expect(notText.warnings.length).toBeGreaterThanOrEqual(1);
    expect(keys(notText).filter((key) => tokenKeys.includes(key))).toEqual([]);
  });

  test("CFG-046: passed through createWarner, both token warnings are logged", () => {
    const log = jest.fn<void, [string]>();
    const warn = createWarner(log);
    const parsed = parseConfig(raw({ styleClass: "1bad 2bad" }));
    for (const warning of parsed.warnings) {
      warn(warning);
    }
    expect(log.mock.calls).toEqual(parsed.warnings.map((warning) => [warning.message]));
    expect(log).toHaveBeenCalledTimes(2);
    const logged = log.mock.calls.map(([message]) => message).join("\n");
    expect(logged).toContain("1bad");
    expect(logged).toContain("2bad");
  });

  test("CFG-025: 2,000 tokens", () => {
    const good = Array.from({ length: 1000 }, (_, i) => `c${i}`);
    const bad = Array.from({ length: 1000 }, (_, i) => `${i}bad`);
    const parsed = expectFast(() => parseConfig(raw({ styleClass: [...good, ...bad].join(" ") })));
    expect(parsed.config.styleClasses).toStrictEqual(good);
  });
});

describe("parseConfig: the no-text warning (§5.1 step 4)", () => {
  test("CFG-030: unbound, both blank: exactly one warning", () => {
    const parsed = parseConfig(raw({ displayText: null, fallbackText: null, displayTextBound: false }));
    expect(parsed.warnings).toHaveLength(1);
    expect(parsed.config).toStrictEqual(parseConfig(R).config);
  });

  test("CFG-031: whitespace counts as not set", () => {
    expect(parseConfig(raw({ displayText: "  ", fallbackText: "\t", displayTextBound: false })).warnings).toHaveLength(1);
  });

  test.each([
    ["Open", null],
    [null, "Go"],
  ])("CFG-032: either text is enough: %j / %j", (displayText, fallbackText) => {
    expect(parseConfig(raw({ displayText, fallbackText, displayTextBound: false })).warnings).toEqual([]);
  });

  test("CFG-033: a blank bound column is normal data", () => {
    expect(parseConfig(raw({ displayText: null, fallbackText: null, displayTextBound: true })).warnings).toEqual([]);
  });

  test("CFG-034: bound, with a fallback", () => {
    expect(parseConfig(raw({ displayText: "", fallbackText: "Go", displayTextBound: true })).warnings).toEqual([]);
  });

  describe("assumes G-12: text that isn't a string", () => {
    test("CFG-036: doesn't throw", () => {
      expect(thrownBy(() => parseConfig(raw({ displayText: 42, fallbackText: {}, displayTextBound: false })))).toBeUndefined();
    });
  });
});

describe("parseConfig: warnings and contract guarantees", () => {
  const singleFaults: Record<string, Partial<Record<keyof RawProperties, unknown>>> = {
    enum: { displayAs: "x" },
    cssName: { cssWebResource: "bad name" },
    iconName: { iconWebResource: "bad name 2" },
    styleClass: { styleClass: "1bad" },
    text: { displayText: null, fallbackText: null, displayTextBound: false },
  };

  describe("assumes G-11: keys identify causes", () => {
    test("CFG-035: keys are non-empty, differ between causes and are stable across calls", () => {
      const byCause = Object.entries(singleFaults).map(([cause, overrides]) => {
        const first = keys(parseConfig(raw(overrides)));
        const second = keys(parseConfig(raw(overrides)));
        expect(first.length).toBeGreaterThanOrEqual(1);
        expect(second).toStrictEqual(first);
        for (const key of first) {
          expect(key).not.toBe("");
        }
        return { cause, keys: first };
      });
      const all = byCause.flatMap((entry) => entry.keys);
      expect(new Set(all).size).toBe(all.length);
    });
  });

  test("CFG-040: warnings are { key, message } with non-empty strings", () => {
    for (const overrides of Object.values(singleFaults)) {
      for (const warning of parseConfig(raw(overrides)).warnings) {
        expect(typeof warning.key).toBe("string");
        expect(typeof warning.message).toBe("string");
        expect(warning.key.length).toBeGreaterThan(0);
        expect(warning.message.length).toBeGreaterThan(0);
      }
    }
  });

  describe("assumes G-11 and G-12", () => {
    test("CFG-041: everything wrong at once: defaults, and at least 7 warnings with distinct keys", () => {
      let parsed: ParsedConfig | undefined;
      const allWrong = raw({
        displayAs: "x",
        openIn: "y",
        iconStyle: "z",
        cssWebResource: "bad name",
        iconWebResource: "bad name 2",
        styleClass: "1bad",
        displayText: 42,
        fallbackText: {},
        displayTextBound: false,
      });
      expect(thrownBy(() => (parsed = parseConfig(allWrong)))).toBeUndefined();
      expect(parsed?.config).toStrictEqual({ ...DEFAULTS, cssWebResource: null, iconWebResource: null, styleClasses: [] });
      expect(parsed?.warnings.length).toBeGreaterThanOrEqual(7);
      expect(new Set(parsed?.warnings.map((warning) => warning.key)).size).toBe(parsed?.warnings.length);
    });
  });

  test("CFG-042: pure: a frozen input isn't changed, and results repeat", () => {
    const frozen = deepFreeze(raw({ styleClass: "a b a", cssWebResource: " wb_x.css " }));
    const first = parseConfig(frozen);
    expect(parseConfig(frozen)).toStrictEqual(first);
    expect(frozen).toStrictEqual(raw({ styleClass: "a b a", cssWebResource: " wb_x.css " }));
  });

  test.each([
    ["an empty object", {}],
    ["every property undefined", Object.fromEntries(Object.keys(R).map((key) => [key, undefined]))],
  ])("CFG-043: %s doesn't throw and gives defaults", (_label, value) => {
    let parsed: ParsedConfig | undefined;
    expect(thrownBy(() => (parsed = parseConfig(value as unknown as RawProperties)))).toBeUndefined();
    expect(parsed?.config).toStrictEqual({ ...DEFAULTS, cssWebResource: null, iconWebResource: null, styleClasses: [] });
  });

  test("CFG-044: 2,000 seeded random inputs never throw and always give values in range", () => {
    const rng = mulberry32(44);
    const pieces: unknown[] = ["0", "1", 0, 1, "2", "", "  ", null, undefined, true, {}, [], 3.5, "wb_x.css", " a_b ", "bad name", "a b", "1x -y _z", "x'y", "primary primary"];
    const pick = (): unknown => pieces[Math.floor(rng() * pieces.length)];
    const failures: string[] = [];
    for (let i = 0; i < 2000; i++) {
      const value = {
        displayText: pick(),
        fallbackText: pick(),
        displayAs: pick(),
        openIn: pick(),
        cssWebResource: pick(),
        styleClass: pick(),
        iconWebResource: pick(),
        iconStyle: pick(),
        displayTextBound: rng() < 0.5,
      } as RawProperties;
      try {
        const { config } = parseConfig(value);
        const okConfig =
          ["link", "button"].includes(config.displayAs) &&
          ["newTab", "sameTab"].includes(config.openIn) &&
          ["matchText", "original"].includes(config.iconStyle) &&
          (config.cssWebResource === null || NAME_REGEX.test(config.cssWebResource)) &&
          (config.iconWebResource === null || NAME_REGEX.test(config.iconWebResource)) &&
          config.styleClasses.every((token) => TOKEN_REGEX.test(token)) &&
          new Set(config.styleClasses).size === config.styleClasses.length;
        if (!okConfig) {
          failures.push(JSON.stringify(config));
        }
      } catch (error) {
        failures.push(`threw ${String(error)}`);
      }
    }
    expect(failures.slice(0, 5)).toEqual([]);
  });
});
