import { resolveDisplay } from "../LinkButton/logic/display";
import type { DisplayInput, DisplayState } from "../LinkButton/logic/display";
import { checkUrl } from "../LinkButton/logic/url";
import type { DisplayAs, OpenIn } from "../LinkButton/logic/types";
import { deepFreeze, thrownBy } from "./helpers/fixtures";
import { RLO, TAG_A, URL_CORPUS, ZWSP } from "./helpers/urls";

// docs/test-plan.md §2.3. IDs match the plan.

const B: DisplayInput = {
  url: "https://example.com/x",
  urlReadable: true,
  urlEditable: true,
  displayText: "Open",
  fallbackText: null,
  displayAs: "link",
  openIn: "newTab",
  editing: false,
};

const input = (overrides: Partial<DisplayInput>): DisplayInput => ({ ...B, ...overrides });

const APP_URLS = [
  "mailto:someone@example.com",
  "tel:+61396004000",
  "msteams:/l/chat/0/0?users=a@example.com",
  "ms-word:ofe|u|https://contoso.sharepoint.com/a.docx",
  "ms-excel:https://contoso.sharepoint.com/b.xlsx",
  "ms-powerpoint:ofe|u|http://intranet.example/c.pptx",
];
const BLANK_URLS = [null, undefined, "", "  ", "\n\t"];
const BLANK_TEXTS = [null, undefined, "", "  "];
const KINDS = ["notReadable", "editing", "emptyReadOnly", "emptyEditable", "unsafe", "noText", "link"];

describe("resolveDisplay: links", () => {
  test("DISP-001: a web link opening in a new tab", () => {
    expect(resolveDisplay(B)).toStrictEqual({
      kind: "link",
      mode: "link",
      href: "https://example.com/x",
      text: "Open",
      title: "https://example.com/x",
      target: "_blank",
      rel: "noopener noreferrer",
      newTabNote: true,
      showEdit: true,
    });
  });

  test("DISP-002: Button mode changes only the mode", () => {
    expect(resolveDisplay(input({ displayAs: "button" }))).toStrictEqual({
      ...(resolveDisplay(B) as object),
      mode: "button",
    });
  });

  test("DISP-003: Same tab", () => {
    expect(resolveDisplay(input({ openIn: "sameTab" }))).toMatchObject({
      kind: "link",
      target: null,
      rel: "noreferrer",
      newTabNote: false,
    });
  });

  test.each(APP_URLS.flatMap((url) => (["link", "button"] as const).map((displayAs) => [url, displayAs] as const)))(
    "DISP-004: app link %j in %s mode never gets a target, even with New tab",
    (url, displayAs) => {
      expect(resolveDisplay(input({ url, displayAs, openIn: "newTab" }))).toMatchObject({
        kind: "link",
        mode: displayAs,
        target: null,
        rel: "noreferrer",
        newTabNote: false,
      });
    },
  );

  test("DISP-005: a value without a scheme is a web link", () => {
    expect(resolveDisplay(input({ url: "www.example.com" }))).toMatchObject({
      kind: "link",
      href: "https://www.example.com/",
      target: "_blank",
    });
  });

  test("DISP-006: the tooltip is the normalised href, not the stored text", () => {
    expect(resolveDisplay(input({ url: "  www.example.com  " }))).toMatchObject({
      href: "https://www.example.com/",
      title: "https://www.example.com/",
    });
  });

  test("DISP-006 and DISP-007: for every accepted corpus URL, href is checkUrl's href and title is href", () => {
    const wrong: string[] = [];
    for (const entry of URL_CORPUS) {
      const check = checkUrl(entry.value);
      if (!check.ok) {
        continue;
      }
      const state = resolveDisplay(input({ url: entry.value }));
      if (state.kind !== "link" || state.href !== check.href || state.title !== state.href) {
        wrong.push(JSON.stringify(entry.value));
      }
    }
    expect(wrong).toEqual([]);
  });

  test("DISP-008: target, rel and the new-tab note agree in every combination", () => {
    const urls = { web: "https://example.com/x", app: "mailto:a@example.com" };
    for (const displayAs of ["link", "button"] as DisplayAs[]) {
      for (const openIn of ["newTab", "sameTab"] as OpenIn[]) {
        for (const [urlKind, url] of Object.entries(urls)) {
          const state = resolveDisplay(input({ url, displayAs, openIn }));
          if (state.kind !== "link") {
            throw new Error(`expected a link for ${url}`);
          }
          const blank = urlKind === "web" && openIn === "newTab";
          expect({ displayAs, openIn, urlKind, target: state.target, rel: state.rel, newTabNote: state.newTabNote }).toStrictEqual({
            displayAs,
            openIn,
            urlKind,
            target: blank ? "_blank" : null,
            rel: blank ? "noopener noreferrer" : "noreferrer",
            newTabNote: blank,
          });
        }
      }
    }
  });
});

describe("resolveDisplay: text", () => {
  test("DISP-009: trimmed, with the spacing inside kept", () => {
    expect(resolveDisplay(input({ displayText: "  Open  the   folder  " }))).toMatchObject({ text: "Open  the   folder" });
  });

  test.each([null, undefined, "", "   ", "\t\n"])("DISP-010: display text %j falls back to the fallback text", (displayText) => {
    expect(resolveDisplay(input({ displayText, fallbackText: " Fallback " }))).toMatchObject({ kind: "link", text: "Fallback" });
  });

  test("DISP-011: display text wins over the fallback", () => {
    expect(resolveDisplay(input({ displayText: "Display", fallbackText: "Fallback" }))).toMatchObject({ text: "Display" });
  });

  test("DISP-012: text is passed through as written (React escapes it)", () => {
    const text = '<b>Open</b> & "x" {{y}}';
    expect(resolveDisplay(input({ displayText: text }))).toMatchObject({ text });
  });

  test.each(BLANK_TEXTS.flatMap((displayText) => BLANK_TEXTS.flatMap((fallbackText) => [true, false].map((urlEditable) => [displayText, fallbackText, urlEditable] as const))))(
    "DISP-013: display %j and fallback %j are blank (editable %p): no text",
    (displayText, fallbackText, urlEditable) => {
      expect(resolveDisplay(input({ displayText, fallbackText, urlEditable }))).toStrictEqual({ kind: "noText", showEdit: urlEditable });
    },
  );

  test("DISP-014: no text in Button mode with an app link", () => {
    expect(resolveDisplay(input({ displayText: null, displayAs: "button", url: "mailto:a@example.com" }))).toStrictEqual({
      kind: "noText",
      showEdit: true,
    });
  });

  describe("assumes G-02: blank means empty after String.prototype.trim", () => {
    test("DISP-030: no-break and em spaces only count as blank", () => {
      expect(resolveDisplay(input({ displayText: "\u00A0\u2003", fallbackText: "F" }))).toMatchObject({ text: "F" });
    });
  });

  test("DISP-031: long text isn't cut (the ellipsis is CSS)", () => {
    const text = "x".repeat(10_000);
    expect(resolveDisplay(input({ displayText: text }))).toMatchObject({ text });
  });
});

describe("resolveDisplay: empty, unreadable, editing and unsafe", () => {
  test.each(BLANK_URLS)("DISP-015: URL %j on a read-only field", (url) => {
    expect(resolveDisplay(input({ url, urlEditable: false }))).toStrictEqual({ kind: "emptyReadOnly" });
  });

  test.each(BLANK_URLS)("DISP-016: URL %j on an editable field", (url) => {
    expect(resolveDisplay(input({ url, urlEditable: true, editing: false }))).toStrictEqual({ kind: "emptyEditable" });
  });

  test("DISP-017: not readable wins over everything", () => {
    for (const url of ["https://example.com/x", null, "  ", "javascript:alert(1)"]) {
      for (const editing of [true, false]) {
        for (const urlEditable of [true, false]) {
          for (const displayText of ["Open", null]) {
            expect(resolveDisplay(input({ url, urlReadable: false, editing, urlEditable, displayText }))).toStrictEqual({ kind: "notReadable" });
          }
        }
      }
    }
  });

  test.each([
    ["a valid URL", { url: "https://example.com/x" }],
    ["a blank URL", { url: "  " }],
    ["an unsafe URL", { url: "javascript:alert(1)" }],
    ["blank texts", { displayText: null, fallbackText: null }],
  ])("DISP-018: editing comes second, with %s", (_label, overrides) => {
    expect(resolveDisplay(input({ ...overrides, editing: true, urlEditable: true }))).toStrictEqual({ kind: "editing" });
  });

  test.each([
    ["a valid URL", { url: "https://example.com/x" }],
    ["a blank URL", { url: "  " }],
    ["an unsafe URL", { url: "javascript:alert(1)" }],
    ["blank texts", { displayText: null, fallbackText: null }],
  ])("DISP-019: editing is ignored when the field isn't editable, with %s", (_label, overrides) => {
    const notEditing = resolveDisplay(input({ ...overrides, editing: false, urlEditable: false }));
    expect(resolveDisplay(input({ ...overrides, editing: true, urlEditable: false }))).toStrictEqual(notEditing);
    expect(notEditing.kind).not.toBe("editing");
  });

  test.each([true, false])("DISP-020: an unsafe URL shows its trimmed text (editable %p)", (urlEditable) => {
    expect(resolveDisplay(input({ url: "  javascript:alert(1)  ", urlEditable }))).toStrictEqual({
      kind: "unsafe",
      text: "javascript:alert(1)",
      showEdit: urlEditable,
    });
  });

  test.each(["/main.aspx", "https://a b", "java\tscript:x", "data:x", "ms-word:ofe|u|file:///x"])(
    "DISP-021: %j is unsafe, shown as its trimmed stored text",
    (url) => {
      expect(resolveDisplay(input({ url: ` ${url} ` }))).toStrictEqual({ kind: "unsafe", text: url, showEdit: true });
    },
  );

  test.each([`https://exa${ZWSP}mple.com`, `https://x.com/${RLO}fdp.exe`, `https://x.com/a${TAG_A}b`])(
    "DISP-032: %j has a default-ignorable character, so is unsafe (N-4, N-14)",
    (url) => {
      expect(resolveDisplay(input({ url }))).toStrictEqual({ kind: "unsafe", text: url, showEdit: true });
    },
  );

  test.each([
    ["  JAVASCRIPT:alert(1)", "JAVASCRIPT:alert(1)"],
    ["java\tscript:x", "java\tscript:x"],
    ["%6Aavascript:x", "%6Aavascript:x"],
  ])("DISP-022: the unsafe text is the stored text, trimmed only: %j", (url, text) => {
    expect(resolveDisplay(input({ url }))).toMatchObject({ kind: "unsafe", text });
  });

  test("DISP-023: unsafe comes before no text", () => {
    expect(resolveDisplay(input({ url: "javascript:alert(1)", displayText: null, fallbackText: null }))).toStrictEqual({
      kind: "unsafe",
      text: "javascript:alert(1)",
      showEdit: true,
    });
  });
});

describe("resolveDisplay: the order of checks", () => {
  const urls = { web: "https://example.com/x", app: "mailto:a@example.com", blank: "  ", unsafe: "javascript:alert(1)" };
  const combos: { readable: boolean; editable: boolean; editing: boolean; urlClass: keyof typeof urls; text: boolean }[] = [];
  for (const readable of [true, false]) {
    for (const editable of [true, false]) {
      for (const editing of [true, false]) {
        for (const urlClass of Object.keys(urls) as (keyof typeof urls)[]) {
          for (const text of [true, false]) {
            combos.push({ readable, editable, editing, urlClass, text });
          }
        }
      }
    }
  }

  /** The contract order: not readable → editing → blank → unsafe → no text → link. */
  function oracle(c: (typeof combos)[number]): { kind: string; showEdit?: boolean } {
    if (!c.readable) return { kind: "notReadable" };
    if (c.editing && c.editable) return { kind: "editing" };
    if (c.urlClass === "blank") return { kind: c.editable ? "emptyEditable" : "emptyReadOnly" };
    if (c.urlClass === "unsafe") return { kind: "unsafe", showEdit: c.editable };
    if (!c.text) return { kind: "noText", showEdit: c.editable };
    return { kind: "link", showEdit: c.editable };
  }

  test("DISP-024 and DISP-025: all 64 combinations match the contract order, and showEdit equals urlEditable", () => {
    expect(combos).toHaveLength(64);
    const wrong: string[] = [];
    for (const c of combos) {
      const state = resolveDisplay({
        url: urls[c.urlClass],
        urlReadable: c.readable,
        urlEditable: c.editable,
        editing: c.editing,
        displayText: c.text ? "Open" : null,
        fallbackText: null,
        displayAs: "link",
        openIn: "newTab",
      });
      const expected = oracle(c);
      const actual = { kind: state.kind, showEdit: "showEdit" in state ? state.showEdit : undefined };
      if (actual.kind !== expected.kind || actual.showEdit !== expected.showEdit) {
        wrong.push(`${JSON.stringify(c)}: got ${JSON.stringify(actual)}, expected ${JSON.stringify(expected)}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  test("DISP-026: the four plain states have only a kind", () => {
    expect(resolveDisplay(input({ urlReadable: false }))).toStrictEqual({ kind: "notReadable" });
    expect(resolveDisplay(input({ editing: true }))).toStrictEqual({ kind: "editing" });
    expect(resolveDisplay(input({ url: null, urlEditable: false }))).toStrictEqual({ kind: "emptyReadOnly" });
    expect(resolveDisplay(input({ url: null }))).toStrictEqual({ kind: "emptyEditable" });
  });
});

describe("resolveDisplay: purity and odd values", () => {
  test("DISP-027: doesn't mutate a frozen input, and repeats", () => {
    const frozen = deepFreeze({ ...B });
    let first: DisplayState | undefined;
    expect(thrownBy(() => (first = resolveDisplay(frozen)))).toBeUndefined();
    expect(resolveDisplay(frozen)).toStrictEqual(first);
    expect(frozen).toStrictEqual(B);
  });

  describe("assumes G-12 and G-29: values that aren't strings count as blank", () => {
    test.each([[42], [{}], [[]]])("DISP-028: url %p doesn't throw", (url) => {
      let state: DisplayState | undefined;
      expect(thrownBy(() => (state = resolveDisplay(input({ url: url as unknown as string }))))).toBeUndefined();
      expect(KINDS).toContain(state?.kind);
    });

    test.each([[42], [{}], [[]]])("DISP-028: display text %p counts as blank", (displayText) => {
      expect(resolveDisplay(input({ displayText: displayText as unknown as string, fallbackText: "F" }))).toMatchObject({
        kind: "link",
        text: "F",
      });
    });

    test.each([[42], [{}], [[]]])("DISP-028: fallback text %p counts as blank", (fallbackText) => {
      expect(resolveDisplay(input({ displayText: null, fallbackText: fallbackText as unknown as string }))).toStrictEqual({
        kind: "noText",
        showEdit: true,
      });
    });

    test("DISP-029: displayAs and openIn outside their unions don't throw", () => {
      const odd = input({ displayAs: "x" as unknown as DisplayAs, openIn: 7 as unknown as OpenIn });
      let state: DisplayState | undefined;
      expect(thrownBy(() => (state = resolveDisplay(odd)))).toBeUndefined();
      expect(KINDS).toContain(state?.kind);
    });
  });
});
