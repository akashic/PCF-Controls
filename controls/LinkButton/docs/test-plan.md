# Test plan: `LinkButton` (independent tests)

> **Author:** the independent test agent (requirements §7.5). Written on 14 December 2026 from `docs/requirements.md` and the code contract only (commit `5f85c7c`, "LinkButton: code contract for independently written tests"). No implementation existed: every contract function was a stub that throws.
> **Status:** approved by the product owner on 14 December 2026, with decisions on G-01, G-05, G-17, G-19, G-23 and G-24 (§4), and later the same day on N-1 to N-15 (§4.1) and on Office links (O-1 to O-5, prompted by fault seeding). Those decisions amend the requirements and the contract TSDoc, and this plan has been updated for them. The tests are in `controls/LinkButton/tests/`. Where the requirements still don't fix an expected result, §4 lists the gap and the assumption the tests make, and each affected test names the gap in its **Assumes** column.
> **Notation:** inputs are written as JavaScript string literals, so `"\t"` is a tab and `"\\"` is one backslash. `\|` in a table is a literal `|`. Since G-01 was decided, "href ≡ X" means `href === new URL(X).href` exactly, and literal hrefs are given where they help.

### Product owner decisions (14 December 2026)

| Gap | Decision |
|---|---|
| G-01 | `href` is `new URL(prefixed).href`, where `prefixed` is the trimmed value, with `https:` added before `//` or `https://` added when there's no scheme. Examples: `TEL:+612` → `tel:+612`; `HTTPS://Example.COM` → `https://example.com/`; `http:foo` → `http://foo/`. For Office links, the carried address must be http(s) both before and after normalising. |
| G-05 | The plain space U+0020 is allowed inside a URL. Tabs, line breaks, every other whitespace (U+00A0, U+2028, …), C0 controls and DEL make it `unparseable`. `my site.com`, `java script:x` and `javascript :x` are still `unparseable`, because `new URL` throws. `checkEdit` still saves the trimmed text as typed. |
| G-17 | The svg `dataUri` is `data:image/svg+xml;base64,` + the stored content with all whitespace removed. |
| G-19 | `webresourcetype` must be the number 2 (css) or 11 (svg). The string `"2"` is `wrongType`. |
| G-23 | An `@import` rule runs to its `;` at bracket depth 0 (skipping strings, comments and `( )`), or to the end of a `{…}` block if one comes first. A `}` that closes an enclosing block ends it just before that `}`. |
| G-24 | `prepareStylesheet` removes every `}` outside strings and comments that closes no open `{`. `removedImports` counts only `@import` rules. An unterminated `/*` is kept as written. |

The other assumptions in §4 stand.

### Product owner decisions on the new ambiguities (14 December 2026)

| Gap | Decision |
|---|---|
| N-1 | Follow the CSS tokenizer, inside and outside strings. A backslash escapes the next character, so `\}` isn't a brace and `\;` doesn't end a rule. An unescaped line break (LF, CR or form feed) ends a string. At-keyword names are decoded (`@\69mport` is `@import`). A backslash before a line break isn't an escape. |
| N-2 | **Changed.** The text `@import` (any case, as plain text) inside comments and strings is removed too, and each removal counts in `removedImports`: `/* @import x; */ .a{content:"@IMPORT y"}` gives the inner text `/*  x; */ .a{content:" y"}` and 2. Escapes inside comments aren't decoded. |
| N-3 | Node's `new URL()` is the reference for exact hrefs. |
| N-4 | **Changed.** A URL containing an invisible formatting character is `unparseable` (state unsafe): U+00AD, U+061C, U+180E, U+200B to U+200F, U+202A to U+202E, U+2060 to U+2064, U+2066 to U+2069, U+FEFF. A URL with none of these is unaffected. |
| N-5 | An `@import` whose `{` block never closes removes everything to the end of the text. |
| N-6 | An `@import` inside a block is removed and counted. |
| N-7 | A stray `}` ends an `@import` and is then dropped as unmatched: `@import url(x) } .b{}` gives ` .b{}` and 1. |
| N-8 | No `@import` text is ever left, after repeated removal. |
| N-9 | `@imp\` + line break + `ort url(x.css); .c{}` is kept as written, `removedImports` 0. |
| N-10 | A comment that opens inside an `@import` and never closes is part of it, so the `@import` runs to the end of the text. |
| N-11 | A single response row that isn't an object is `notFound`. |
| N-12 | An at-rule whose name only starts with `import` (`@imports x;`, `@import-foo x;`) isn't an `@import`: a browser ignores it, so it's kept as written, count 0. N-8 applies to `@import` rules, to `@import` text in comments and strings (N-2), and to text created by a removal, not to longer at-rule names. |
| N-13 | A BOM (U+FEFF) at the start or end of the stored value is trimmed off like whitespace (URL-012 stands). A BOM inside the value is `unparseable` (N-4). |
| N-14 | **Changed.** The refused set is Unicode's whole Default_Ignorable_Code_Point property (Unicode 18, as Node 26 reports it): U+00AD, U+034F, U+061C, U+115F–1160, U+17B4–17B5, U+180B–180F, U+200B–200F, U+202A–202E, U+2060–206F, U+3164, U+FE00–FE0F, U+FEFF, U+FFA0, U+FFF0–FFF8, U+1BCA0–1BCA3, U+1D173–1D17A, U+E0000–E0FFF. Any of these inside the value makes it `unparseable`. This replaces the N-4 list. |
| N-15 | `@import` text inside a removed `@import` rule goes with the rule and isn't counted again: `@import "@import";` and `@import url("/*@import*/x.css");` each give `removedImports` 1. |

### Product owner decisions on Office links (14 December 2026, prompted by fault seeding)

Fault seeding (another agent mutating the implementation) showed the tests missed some Office-link behaviour and one warning-key rule. The product owner amended §5.1 of the requirements:

| # | Decision |
|---|---|
| O-1 | Accepted forms: `ms-word:ofe\|u\|<address>` (open for editing), `ms-word:ofv\|u\|<address>` (open read-only) and the short form `ms-word:<address>`; the same for `ms-excel` and `ms-powerpoint`. Nothing else. |
| O-2 | The command and its `\|u\|` are accepted in any case (`OFE\|u\|`, `OfV\|U\|`). |
| O-3 | The `nft` command (new from a template) is refused in any case, whatever its addresses: `officeTargetNotAllowed`. |
| O-4 | The carried address must not contain a literal `\|` (Office reads it as a parameter separator, so a `\|s\|` part could smuggle in an unchecked second address): `officeTargetNotAllowed`, in the long and short forms. An encoded pipe (`%7C`) is accepted. |
| O-5 | Unchanged: the carried address must be http or https; scheme names are case-insensitive; `href` is `new URL(value).href`. |

Warning keys needed no decision, being already in the contract, §4 and §5.7: each invalid `styleClass` token has its own warning key, distinct from the key for a `styleClass` value that isn't text (CFG-045, CFG-046).

### Contract points from existing decisions (14 December 2026)

Two consequences of decisions already made, raised by the coordinator; no new decision was needed:

- **Unquoted `url(…)` is one token** (CSS Syntax §4.3.6; follows from N-1 and G-24). When the identifier `url` (any case, escapes decoded, so `u\72l` counts) is followed directly by `(`, whitespace is skipped; if the next character isn't a quote, everything up to the first unescaped `)`, or the end of the text, is one token, inside which braces, quotes, `;` and `/*` aren't structure and `\` escapes the next character except a line break. `url("…")` and `url('…')` are a function with a string. `1url(`, `-url(`, `myurl(`, `aurl(`, `@url(`, `#url(` and `url (` aren't url-tokens. A `}` that would then close `@scope` is removed; an `@import` prelude holding `url(/*)` ends at its `;`; `@import` text inside an unquoted url is removed and counted like text in comments and strings (N-2, N-8). A quote straight after `url(` and optional whitespace makes a function and starts a string (§4.3.4); a quote later inside an unquoted url is part of the url-token. The tests' reference reader (`scanCss`) now models url-tokens, numbers and dimensions, hashes and whole identifiers (CSS-044 to CSS-052).
- **C1 control characters** (U+0080 to U+009F, NEL included) make a URL `unparseable`, the same as C0 and DEL (§5.1). U+00A1 and above are unaffected unless already refused (URL-105, URL-106, EDIT-019).

---

## 1. Approach

### 1.1 What is tested

Only the contract exports (§7.5): `logic/url.ts`, `logic/display.ts`, `logic/config.ts`, `logic/webResource.ts`, `logic/stylesheet.ts`, `logic/warnings.ts` and `data.ts`, plus the example deliverables in `examples/` that §7.2 says a test must read. Tests import nothing else from the control: not `index.ts`, the view, `notImplemented.ts` or `@wb-pcf/shared`.

Four kinds of evidence:

1. **Documented cases** from §2, §4, §5 and the contract TSDoc.
2. **Boundaries:** exactly N and N±1 for every limit (100 KB, 250-character names, `maxLength`, the 10 s timeout).
3. **Attacks:** inputs built to get past a careless implementation of the URL allow-list, the name regex, the Base64/UTF-8 decoder, the SVG sniff, the `@import` stripper and the warning memory.
4. **Invariants checked over a corpus and a seeded fuzz run**, so a bug the case list didn't predict still fails a test. The most important is the **safe-href invariant** (below): whatever `checkUrl` accepts, the browser must parse to an allowed scheme.

### 1.2 Files

One test file per contract module, as ChoiceCounts does, plus shared helpers and the example files:

| File | Covers |
|---|---|
| `tests/url.test.ts` | `checkUrl`, `checkEdit`, `EDIT_MESSAGES` |
| `tests/display.test.ts` | `resolveDisplay` |
| `tests/config.test.ts` | `parseConfig`, `webResourceName` |
| `tests/webResource.test.ts` | `webResourceQuery`, `readWebResource`, `WEB_RESOURCE_TYPES`, `MAX_WEB_RESOURCE_BYTES` |
| `tests/stylesheet.test.ts` | `prepareStylesheet`, `SCOPE_ROOT` |
| `tests/warnings.test.ts` | `createWarner` |
| `tests/data.test.ts` | `createWebResourceStore`, `REQUEST_TIMEOUT_MS` |
| `tests/examples.test.ts` | `examples/*.css` and `examples/icon.external.example.svg` (§7.2, §7.4) |
| `tests/helpers/*.ts` | fixtures, fakes, corpora and invariants (not `*.test.ts`, so Jest doesn't run them; `/tests/` is already outside coverage) |

Tests that depend on an assumption from §4 sit in a `describe("assumes G-nn: …")` block, so a product-owner decision maps straight to the tests to change.

### 1.3 Fixtures and fakes (`tests/helpers/`)

- **Base64 builders.** `b64(text)` = `Buffer.from(text, "utf8").toString("base64")`, and `b64Bytes(bytes: number[])` for invalid UTF-8. Node's `Buffer` comes from `@types/node`, which the hoisted `typeRoots` already includes. If ts-jest won't see it, use `btoa` over `TextEncoder` output in 8 KB chunks. Never build fixtures with the code under test.
- **Response builders.** `row({ type, content, name })` returns `{ name, webresourcetype: type, content }`. `res(...rows)` returns `{ entities: rows }`.
- **Big-file builders.** `ascii(n)` is `n` bytes of `a`. `twoByte(n)` is `n` copies of `é` (2 bytes each in UTF-8). The size tests use these.
- **Fake `webAPI`.** `fakeWebApi()` returns `{ api, calls }`. `api.retrieveMultipleRecords` is a `jest.fn` that records `(entityType, options)` and returns a fresh **deferred** promise, so each test decides when and how a request settles. Variants:
  - a method that throws synchronously;
  - one that returns a non-promise;
  - one that rejects with `undefined`, a string, or an object whose `message` getter throws.
- **`deferred<T>()`** returns `{ promise, resolve, reject }`. **`track(promise)`** records `{ settled, value, rejected }`, so a test can assert "still pending" after advancing the clock.
- **Fake timers.** `jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate"] })` in `data.test.ts`. Advance with `await jest.advanceTimersByTimeAsync(ms)` (Jest 30), and check for leaked timers with `jest.getTimerCount()`. Real `setImmediate` is kept so `await new Promise(r => setImmediate(r))` can drain the queue before checking for unhandled rejections. The test adds a `process.on("unhandledRejection")` listener in `beforeEach` and removes it in `afterEach`.
- **Seeded fuzzing, without a package.** `mulberry32(seed)` (a 6-line PRNG) builds strings from token lists for each module. The seeds are fixed, so a failure reproduces. The first failing input is printed in the assertion message.
- **The URL corpus** (`helpers/urls.ts`), shared by `url.test.ts` and `display.test.ts`: every URL input in §2.1–§2.2 below, labelled `web`, `app`, `blank` or `unsafe`.
- **The safe-href invariant** (`expectSafeHref(value, result)`). For every `checkUrl` result with `ok: true`:
  - (a) `new URL(result.href)` doesn't throw;
  - (b) its `protocol`, lower-cased, is one of `http: https: mailto: tel: msteams: ms-word: ms-excel: ms-powerpoint:`;
  - (c) `kind === "web"` exactly when the protocol is `http:` or `https:`;
  - (d) `href` has no whitespace other than U+0020, and no C0 control, DEL or C1 control (G-05, §5.1);
  - (e) for an Office protocol, the carried address (what follows the scheme, after a leading `ofe|u|` or `ofv|u|` in any case, if present) matches `/^https?:\/\//i` and contains no literal `|` (O-1 to O-4);
  - (f) `href === new URL(prefixed(value)).href`, where `prefixed` is the G-01 rule written in the test;
  - (g) the trimmed value has no whitespace other than U+0020, and no C0 control, DEL or C1 control (G-05, §5.1). The parser would percent-encode or strip them, so (d) alone can't see them.
- **Deep freezing.** `deepFreeze(obj)` is used on inputs, so a function that mutates its input throws in the test.
- **Timing bound.** `expectFast(fn, ms = 1000)` runs `fn` and asserts it took under `ms` milliseconds. It's used only for ReDoS-style inputs, and the bound is generous so CI noise doesn't fail it.

### 1.4 Conventions

- Assert exact results with `toStrictEqual` where the contract fixes the whole object. Use `toMatchObject` only where a field is unspecified (G-11).
- For a security test, the first assertion is `ok === false`, which every reading allows. The exact `problem` is a separate assertion, and it's marked when it depends on G-09 or G-15.
- No snapshots. Every expected value is written in the test, so a reviewer can check it against the requirements.
- Every test must currently fail with "not implemented", which proves it runs the stub. The example-file tests also fail with "file not found" until the implementer adds them.

---

## 2. Test cases

Categories: **spec** (documented behaviour), **boundary**, **adversarial** (malicious or malformed input, security), **robustness** (odd platform values), **contract** (never throws, caching, ordering, idempotency, purity).

### 2.1 `checkUrl` (`logic/url.ts`)

**Allowed: web**

| ID | Verifies | Input | Expected | Cat | Assumes |
|---|---|---|---|---|---|
| URL-001 | §2 schemes, §5.1.3 | `"https://example.com/path?q=1#f"` | `{ ok: true, kind: "web", href: "https://example.com/path?q=1#f" }` | spec | — |
| URL-002 | §2, §5.1.3 | `"http://example.com"` | ok, `web`, href ≡ `"http://example.com/"` | spec | — |
| URL-003 | §2 "no scheme → https://", §7.2 | `"www.example.com"` | ok, `web`, href `"https://www.example.com/"` | spec | — |
| URL-004 | §5.1.3 | `"example.com/path?q=1#f"` | ok, `web`, href ≡ `"https://example.com/path?q=1#f"` | spec | — |
| URL-005 | §5.1.3 `//`, §7.2 | `"//example.com/x"` | ok, `web`, href ≡ `"https://example.com/x"` | spec | — |
| URL-006 | §5.1.3 trim | `"  https://example.com  "`, `"\t\nhttps://example.com\r\n"` | ok, `web`, href `"https://example.com/"` | spec | — |
| URL-007 | §5.1.3 case-insensitive, §7.2, G-01 | `"HTTPS://EXAMPLE.COM/Path"`, `"HtTp://example.com"` | ok, `web`; href `"https://example.com/Path"`, `"http://example.com/"` | spec | — |
| URL-008 | §5.1.3 (scheme present, so no prefix) | `"https:example.com"` | ok, `web`, href ≡ `"https://example.com/"` | boundary | — |
| URL-009 | §5.1.3 `//` rule | `"///example.com"` | ok, `web`, href `"https://example.com/"` | boundary | — |
| URL-010 | §5.1.3 | `"https://127.0.0.1:8443/x"`, `"https://[::1]/"` | ok, `web`, href unchanged | boundary | — |
| URL-011 | §5.1.3, G-01 | IDN homograph `"https://exаmple.com"` (Cyrillic а) | ok, `web`, href `"https://xn--exmple-4nf.com/"` (no homograph rule; see G-06) | boundary | G-06 |
| URL-012 | §5.1.3 trim | `"\uFEFFhttps://example.com\u00A0"` | ok, `web`, href `"https://example.com/"` (`String.prototype.trim` removes BOM and NBSP) | boundary | G-02 |

**Allowed: apps**

| ID | Verifies | Input | Expected | Cat | Assumes |
|---|---|---|---|---|---|
| URL-020 | §2, §5.1.3 | `"mailto:someone@example.com"` | ok, `kind: "app"`, href ≡ input | spec | — |
| URL-021 | §2 | `"mailto:a@example.com?subject=Hi&cc=b@example.com"` | ok, `app` | spec | — |
| URL-022 | §2 | `"tel:+61396004000"` | ok, `app` | spec | — |
| URL-023 | §2 | `"msteams:/l/chat/0/0?users=a@example.com"` | ok, `app` | spec | — |
| URL-024 | §5.1.3 case, G-01 | `"MAILTO:A@EXAMPLE.COM"`, `"Tel:+61396004000"`, `"MsTeams:/l/chat/0/0"` | ok, `app`; href `"mailto:A@EXAMPLE.COM"`, `"tel:+61396004000"`, `"msteams:/l/chat/0/0"` | spec | — |
| URL-025 | §2 | `"mailto:"`, `"tel:"`, `"msteams:"` (nothing after the scheme) | ok, `app` | boundary | G-07 |

**Office schemes**

| ID | Verifies | Input | Expected | Cat | Assumes |
|---|---|---|---|---|---|
| URL-030 | §5.1.3 Office long form, §7.2 | `"ms-word:ofe\|u\|https://contoso.sharepoint.com/a.docx"` | ok, `app`, href ≡ input | spec | — |
| URL-031 | §5.1.3 short form, §7.2 | `"ms-excel:https://contoso.sharepoint.com/b.xlsx"` | ok, `app` | spec | — |
| URL-032 | §5.1.3 (`http` carried) | `"ms-powerpoint:ofe\|u\|http://intranet.example/c.pptx"` | ok, `app` | spec | — |
| URL-033 | §5.1.3 case, §7.2 `MS-WORD:`, G-01 | `"MS-WORD:ofe\|u\|https://x.example/a.docx"`, `"Ms-Excel:https://x.example/b.xlsx"` | ok, `app`; href `"ms-word:ofe\|u\|https://x.example/a.docx"`, `"ms-excel:https://x.example/b.xlsx"` | spec | — |
| URL-034 | §5.1.3 | carried scheme upper case: `"ms-word:ofe\|u\|HTTPS://x.example/a.docx"` | ok, `app` | boundary | — |
| URL-035 | §5.1.3 | open-for-view: `"ms-word:ofv\|u\|https://x.example/a.docx"` | ok, `app` | boundary | — |
| URL-036 | §5.1.3, §7.2 | `"ms-word:ofe\|u\|javascript:alert(1)"` | `{ ok: false, problem: "officeTargetNotAllowed" }` | adversarial | — |
| URL-037 | §5.1.3 short form | `"ms-word:javascript:alert(1)"` | `officeTargetNotAllowed` | adversarial | — |
| URL-038 | §5.1.3 (file and UNC targets leak NTLM) | `"ms-word:ofe\|u\|file:///C:/x.docx"`, `"ms-excel:file://attacker/share/x.xlsx"`, `"ms-word:ofe\|u\|\\\\attacker\\share\\x.docx"`, `"ms-word:ofe\|u\|//attacker/share/x.docx"` | `officeTargetNotAllowed` | adversarial | — |
| URL-039 | §5.1.3 | carried `data:`, `vbscript:`, or another Office link: `"ms-word:ofe\|u\|data:text/html,x"`, `"ms-excel:vbscript:x"`, `"ms-word:ofe\|u\|ms-word:ofe\|u\|https://x.example/a.docx"` | `officeTargetNotAllowed` | adversarial | — |
| URL-040 | §5.1.3 (prefix-match bugs) | `"ms-word:ofe\|u\|httpsx://x"`, `"ms-word:ofe\|u\|https-evil://x"`, `"ms-word:httpx://x"`, `"ms-word:ofe\|u\|https"`, `"ms-word:ofe\|u\|https:"` | `ok: false`. The first four are `officeTargetNotAllowed`. The last is either `officeTargetNotAllowed` or `unparseable` | adversarial | G-09 (last only) |
| URL-041 | §5.1.3 | no document: `"ms-word:"`, `"ms-excel:ofe\|u\|"` | `officeTargetNotAllowed` | boundary | — |
| URL-042 | §5.1.3 (the `https://` prefix applies to the whole value only) | `"ms-word:ofe\|u\|contoso.sharepoint.com/a.docx"`, `"ms-word:www.example.com/a.docx"` | `officeTargetNotAllowed` | boundary | — |
| URL-043 | G-05 (a plain space is allowed) | `"ms-word:ofe\|u\|https://x.example/My Doc.docx"` | ok, `app`, href unchanged (the space is kept in an opaque path) | spec | — |
| URL-044 | §5.1.3 (all three schemes are checked) | URL-036 to URL-039 repeated with `ms-excel` and `ms-powerpoint` | the same results | adversarial | — |

**App-relative and near-relative**

| ID | Verifies | Input | Expected | Cat | Assumes |
|---|---|---|---|---|---|
| URL-050 | §2, §5.1.3, §7.2 | `"/main.aspx?pagetype=entityrecord"` | `{ ok: false, problem: "relativePath" }` | spec | — |
| URL-051 | §5.1.3 | `"/"` | `relativePath` | boundary | — |
| URL-052 | §5.1.3 (trim first) | `"  /main.aspx"` | `relativePath` | boundary | — |
| URL-053 | §5.1.3 (browsers read `/\` as `//`) | `"/\\evil.example"` | `relativePath` | adversarial | — |
| URL-054 | §5.1.3 | `"//"` | `unparseable` (`https://` with no host) | boundary | — |
| URL-055 | §5.1.3 | `"?pagetype=x"`, `"#frag"` | `unparseable` | boundary | — |
| URL-056 | §5.1.3 | `"main.aspx?pagetype=entityrecord"` (no leading slash) | ok, `web`, href `"https://main.aspx/?pagetype=entityrecord"` | boundary | G-04 |
| URL-057 | §5.1.3 (backslash hosts) | `"\\\\evil.example\\x"`, `"\\/evil.example"` | ok, `web`, href `"https://evil.example/x"`, `"https://evil.example/"`: never relative, never `file:` | adversarial | — |

**Schemes not allowed**

| ID | Verifies | Input | Expected | Cat | Assumes |
|---|---|---|---|---|---|
| URL-060 | §2, §5.1.3, §7.2 | `"javascript:alert(1)"` | `{ ok: false, problem: "schemeNotAllowed" }` | spec | — |
| URL-061 | §7.2 mixed case | `"JavaScript:alert(1)"`, `"JAVASCRIPT:alert(1)"` | `schemeNotAllowed` | adversarial | — |
| URL-062 | §7.2 leading whitespace | `"  javascript:alert(1)"`, `"\n\tjavascript:alert(1)"`; and `"\u00A0javascript:alert(1)"`, `"\uFEFFjavascript:alert(1)"` | `schemeNotAllowed` for the first two. `ok: false` for the last two | adversarial | G-02 (last two) |
| URL-063 | G-05 (C0 controls are unparseable; the browser would strip a leading one, `trim` doesn't) | `"\u0000javascript:alert(1)"`, `"\u0001javascript:alert(1)"`, `"\u001Fjavascript:alert(1)"`, `"\u0001 javascript:alert(1)"` | `unparseable` | adversarial | — |
| URL-064 | `UrlProblem` "unparseable" (the browser removes tab, CR and LF) | `"java\tscript:alert(1)"`, `"java\nscript:alert(1)"`, `"java\rscript:alert(1)"`, `"javascript\n:alert(1)"`, `"java\tscript://example.com/%0Aalert(1)"` | `unparseable` | adversarial | — |
| URL-065 | §7.2 "encoded forms" | percent-encoded: `"%6Aavascript:alert(1)"`, `"javascript%3Aalert(1)"`, `"java%0Ascript:alert(1)"`, `"\\u006aavascript:alert(1)"` → `ok: false`. Entity-encoded: `"javascript&colon;alert(1)"`, `"&#106;avascript:alert(1)"`, `"&#x6A;avascript:alert(1)"` → never a `javascript:` href | percent forms: `ok: false`. Entity forms: `ok: false`, or ok with `kind: "web"` and protocol `https:` | adversarial | G-08 |
| URL-066 | §2 "anything else" | `data:text/html,<script>alert(1)</script>`, `data:image/svg+xml;base64,PHN2Zz4=`, `vbscript:msgbox(1)`, `file:///C:/Windows/win.ini`, `file://attacker/share`, `blob:https://example.com/uuid`, `about:blank`, `view-source:https://example.com`, `ms-msdt:/id PCWDiagnostic`, `ms-officecmd:{}`, `search-ms:query=x`, `ms-settings:`, `intent://x#Intent;end`, `ftp://example.com`, `sms:+61400000000`, `callto:x`, `skype:x`, `chrome://settings`, `jar:https://x!/`, `ws://x`, `wss://x`, `ldap://x`, `smb://x` | `schemeNotAllowed` | adversarial | — |
| URL-067 | §5.1.3 allow-list is exact | lookalikes: `mailtox:a@b`, `mailto2:a`, `telx:1`, `tel-evil:1`, `httpx://x`, `https-evil://x`, `http+x://x`, `https.evil://x`, `msteamsx:/l`, `xmsteams:/l`, `ms-wordx:https://x`, `ms-words:https://x`, `ms-word-x:https://x`, `ms-excelx:https://x`, `ms-powerpointx:https://x`, `ms-:x`, `web+mailto:x`, `xhttps://x`, `shttp://x` | `schemeNotAllowed` | adversarial | — |
| URL-068 | §5.1.3 (the leading scheme decides) | `"javascript:alert('https://x')"`, `"javascript://https://x%0Aalert(1)"`, `"data:https://x"`, `"file:https://x"` | `schemeNotAllowed` | adversarial | — |
| URL-069 | §5.1.3 scheme regex | `"localhost:3000"`, `"intranet:8080/x"`, `"example.com:8080/x"` | `schemeNotAllowed` (the regex reads `localhost:` as a scheme) | boundary | G-04 |

**Unparseable**

| ID | Verifies | Input | Expected | Cat | Assumes |
|---|---|---|---|---|---|
| URL-070 | §5.1.3 | `"https://exa mple.com"` | `unparseable` | spec | — |
| URL-071 | G-05, G-01 | `"https://example.com/a b"` | ok, `web`, href `"https://example.com/a%20b"` | spec | — |
| URL-072 | G-05 | inside `"https://example.com/a?b"`: `"\t"`, `"\n"`, `"\r"`, `"\f"`, `"\v"`, `"\u00A0"`, `"\u2028"`, `"\u3000"`, `"\u0000"`, `"\u0001"`, `"\u001F"`, `"\u007F"` | `unparseable` | boundary | — |
| URL-073 | §5.1.3 | `"https://"`, `"http://"`, `"https:"`, `"https:///"` | `unparseable` | boundary | — |
| URL-074 | §5.1.3 | `"https://exa<mple.com"`, `"https://a\|b.com"`, `"https://example.com:99999"`, `"https://[::1"`, `"https://%"` | `unparseable` | boundary | — |
| URL-075 | ordering of steps | `"javascript: alert(1)"` (a space is now allowed, so only the scheme fails); `"javascript:\talert(1)"` (a tab *and* a banned scheme) | `schemeNotAllowed`; `unparseable` | contract | G-09 (second only) |
| URL-076 | G-05 accepted examples | `"tel:+61 3 9600 4000"`, `"mailto:a@b.c?subject=Hello there"`, `"https://x.com/a b"`, `"ms-word:ofe\|u\|https://sp/My Doc.docx"`, `"https://example.com/a?b c"` | ok; href `"tel:+61 3 9600 4000"`, `"mailto:a@b.c?subject=Hello%20there"`, `"https://x.com/a%20b"`, `"ms-word:ofe\|u\|https://sp/My Doc.docx"`, `"https://example.com/a?b%20c"` | spec | — |
| URL-077 | G-05 refused examples | `"my site.com"`, `"java script:x"`, `"javascript :x"`, `"https://exa mple.com"` | `unparseable` (`new URL` throws) | spec | — |
| URL-078 | G-01 examples | `"TEL:+612"`, `"HTTPS://Example.COM"`, `"http:foo"` | ok; href `"tel:+612"`, `"https://example.com/"`, `"http://foo/"` | spec | — |
| URL-079 | G-05 (only U+0020 is allowed) | `"tel:+61\u00A03"`, `"mailto:a@b.c?subject=a\u2028b"`, `"https://x.com/a\u00A0b"` | `unparseable` | adversarial | — |

**Empty, odd values, invariants**

| ID | Verifies | Input | Expected | Cat | Assumes |
|---|---|---|---|---|---|
| URL-080 | `UrlProblem` "empty" | `null`, `undefined`, `""`, `" "`, `"\t\n\r"`, `"\u00A0\uFEFF"` | `{ ok: false, problem: "empty" }` | spec | G-02 (last) |
| URL-081 | "Never throws" | `42`, `true`, `{}`, `[]`, `() => 1` (cast) | doesn't throw. Either `ok: false`, or the safe-href invariant holds | robustness | G-12 |
| URL-090 | "Never throws" | the whole corpus plus 5,000 seeded fuzz strings | none throws | contract | — |
| URL-091 | §5.1.3, §9 (security) | as URL-090 | every ok result meets the safe-href invariant (§1.3) | adversarial | — |
| URL-092 | normalising is idempotent | every ok result `r` in the corpus | `checkUrl(r.href)` is ok, with the same `kind` and `href === r.href` | contract | — |
| URL-093 | pure | the corpus, run twice in reverse order | identical results; one call doesn't change another's | contract | — |
| URL-094 | ReDoS | `"https://example.com/" + "a".repeat(100_000)`; `"a:".repeat(50_000)`; `"/".repeat(100_000)` | each returns in under 1 s; the first is ok, `web` | robustness | — |
| URL-095 | G-01 definition | the corpus plus the fuzz run | every ok `href === new URL(prefixed(value)).href`, with `prefixed` written in the test from the decision | contract | — |
| URL-096 | N-4, N-14: default-ignorable characters | the two N-4 examples (`https://exa` U+200B `mple.com`, `https://x.com/` U+202E `fdp.exe`), a tag character `https://x.com/a` U+E0041 `b`, and `https://x.com/a` U+1D173 `b`; and the first and last code point of every N-14 range, plus U+E0041, inside the host, path and query of an https URL, a scheme-less `www.` value, `tel:`, `mailto:`, `ms-word:` and `msteams:` | `unparseable` each | adversarial | — |
| URL-097 | N-4, N-14: "a URL with none of these is unaffected" | visible neighbours of the ranges, each first checked not to match `\p{Default_Ignorable_Code_Point}`, in an https path: U+00AC, U+00AE, U+061B, U+115E, U+17B3, U+17B6, U+1810, U+2010, U+2027, U+2030, U+2070, U+3165, U+FE10, U+FFA1, U+1BC9F, U+1D172 | ok, `href === new URL(value).href` | boundary | — |
| URL-098 | N-13: a BOM at the ends is trimmed | `"\uFEFFhttps://example.com\uFEFF"`; `"\uFEFF https://example.com/a \uFEFF"`; `"https://example.com/a\uFEFFb"` | ok `https://example.com/`; ok `https://example.com/a`; `unparseable` | spec | — |
| URL-099 | N-14: the whole set | (a) the test's range list against `/\p{Default_Ignorable_Code_Point}/u` over every code point U+0000–U+10FFFF; (b) each of the 4,174 code points inside a host and inside a path | (a) identical; (b) `unparseable` every time | contract | — |
| URL-100 | O-2: command case | `ofe\|u\|` and `ofv\|u\|` written `OFE\|u\|`, `OfV\|U\|`, `ofe\|U\|`, `OFV\|u\|`, `oFe\|u\|`, before `https://a.com/d.docx`, in all three schemes | ok, `app`, `href === new URL(value).href` | spec | — |
| URL-101 | O-3: `nft` refused | `nft\|u\|https://a.com/t.dotx\|s\|https://a.com/f`, `NFT\|u\|https://a.com/t.dotx`, `Nft\|U\|…\|s\|…`, `nft\|u\|https://a.com/t.dotx`, in all three schemes | `officeTargetNotAllowed` | adversarial | — |
| URL-102 | O-4: a literal `\|` in the carried address | the three decision examples (`ofe\|u\|https://a.com/d\|s\|javascript:alert(1)`, the short form of it, `ofe\|u\|https://a.com/d\|s\|https://b.com`), the short form with `\|s\|https://b.com`, `OFV\|U\|https://a.com/a\|b.docx`, `ofe\|u\|https://a.com/d?x=1\|2`, `https://a.com/d\|`, in all three schemes | `officeTargetNotAllowed` | adversarial | — |
| URL-103 | O-4: an encoded pipe | `"ms-word:ofe\|u\|https://a.com/d%7Cx.docx"`, `ofv` with `%7c`, the short form `"ms-excel:https://a.com/d%7Cx.xlsx"`, `"ms-powerpoint:OFE\|U\|https://a.com/d?x=1%7C2"` | ok, `app`, `href === new URL(value).href` | boundary | — |
| URL-104 | O-1: no other command or shape | `abc\|u\|`, `ofx\|u\|`, `ofe\|` (no `u`), `ofe\|x\|`, `ofe\|\|`, `ofe\|u\|ofe\|u\|`, `\|u\|`, each before `https://a.com/d.docx`, in all three schemes | `officeTargetNotAllowed` | adversarial | — |
| URL-105 | §5.1: C1 controls | each of U+0080 to U+009F inside the host, path and query of an https URL, a `www.` value, `tel:`, `mailto:`, an Office link, and at the start and end of the value; NEL (U+0085) at both ends, which isn't trimmed | `unparseable` each | adversarial | — |
| URL-106 | §5.1: printable Latin-1 is unaffected | U+00A1, U+00A2, U+00A9, U+00BF, U+00C0, U+00E9, U+00FF in an https path | ok, `href === new URL(value).href` | boundary | — |

### 2.2 `checkEdit` and `EDIT_MESSAGES` (`logic/url.ts`)

| ID | Verifies | Input | Expected | Cat | Assumes |
|---|---|---|---|---|---|
| EDIT-001 | §5.3 blank saves null | `""`, `"   "`, `"\t\n"` (maxLength 100) | `{ ok: true, value: null }` | spec | — |
| EDIT-002 | §5.3 | `"https://example.com"`, maxLength `null` | `{ ok: true, value: "https://example.com" }` | spec | — |
| EDIT-003 | §5.3 "trimmed text as typed", §9 | `"  www.Example.com/Path  "` | `{ ok: true, value: "www.Example.com/Path" }`: no `https://`, case kept | spec | — |
| EDIT-004 | §5.3, §9 | `"HTTPS://EXAMPLE.COM"`, `"//example.com/x"`, `"ms-word:ofe\|u\|https://x.example/a.docx"`, `" mailto:a@b.com "` | `value` equals the trimmed input exactly | spec | — |
| EDIT-005 | §5.3 invalid | `"javascript:alert(1)"`, `"/main.aspx"`, `"https://a b"`, `"my site.com"`, `"data:x"`, `"ms-word:ofe\|u\|file:///x"`, `"localhost:3000"`, `"java\nscript:alert(1)"`, `"https://a.example\nhttps://b.example"` (two pasted lines) | `{ ok: false, message: EDIT_MESSAGES.invalid }` | adversarial | — |
| EDIT-006 | §5.3 wording, contract constant | — | `EDIT_MESSAGES.invalid === "Enter a web address, or a mailto, tel, Office or Teams link"` and `EDIT_MESSAGES.tooLong === "This web address is too long"` | spec | — |
| EDIT-007 | contract "longer than maxLength" | a valid URL whose trimmed length is exactly 100, 99 and 101; maxLength 100 | 100 and 99 are ok; 101 is `{ ok: false, message: EDIT_MESSAGES.tooLong }` | boundary | — |
| EDIT-008 | "after trimming" | two spaces, then a valid 100-character URL, then two spaces; maxLength 100 | ok; `value` is the 100 characters | boundary | — |
| EDIT-009 | check order: length before validity | `"javascript:" + "a".repeat(200)`, maxLength 50 | `tooLong` | contract | — |
| EDIT-010 | check order: blank before length | `" ".repeat(500)`, maxLength 10 | `{ ok: true, value: null }` | contract | — |
| EDIT-011 | "when maxLength is a positive number" | a valid 10,000-character URL with maxLength `null`, `undefined`, `0`, `-1`, `NaN` and `Infinity` | ok each time (no length check) | boundary | — |
| EDIT-012 | numeric comparison | valid URLs of length 20 and 21, maxLength `20.5` | 20 is ok; 21 is `tooLong` | boundary | G-25 |
| EDIT-013 | length unit | `"https://example.com/😀"` (😀 is 2 UTF-16 units); maxLength = its `.length`, and `.length - 1` | the first is ok; the second is `tooLong` | boundary | G-25 |
| EDIT-014 | §5.3 "validate with the §5.1 rules" | the whole URL corpus, maxLength `null` | for non-blank `v`, `checkEdit(v).ok === checkUrl(v).ok`; when ok, `value === v.trim()` | contract | — |
| EDIT-015 | "Never throws" | `null`, `undefined`, `42` cast to string, maxLength 100 | doesn't throw. `null` and `undefined` give `{ ok: true, value: null }` | robustness | G-12 |
| EDIT-016 | the saved value is never normalised | every ok value from EDIT-014 | `value` never gains a scheme or trailing slash, and never changes case | contract | — |
| EDIT-017 | G-05: spaces kept as typed | `" tel:+61 3 9600 4000 "`, `"https://x.com/a b"`, `"ms-word:ofe\|u\|https://sp/My Doc.docx"` | `value` is the trimmed input: `"tel:+61 3 9600 4000"`, `"https://x.com/a b"` (not `%20`), and the Office link unchanged | spec | — |
| EDIT-018 | N-4, N-14 in the editor | the two N-4 examples, `tel:+61` U+00AD `3`, and `https://x.com/a` U+E0041 `b` | `{ ok: false, message: EDIT_MESSAGES.invalid }` | spec | — |
| EDIT-019 | §5.1: C1 controls in the editor | `https://x.com/a` + U+0080, U+0085, U+009B or U+009F + `b` | `{ ok: false, message: EDIT_MESSAGES.invalid }` | spec | — |

### 2.3 `resolveDisplay` (`logic/display.ts`)

Base input `B`: `{ url: "https://example.com/x", urlReadable: true, urlEditable: true, displayText: "Open", fallbackText: null, displayAs: "link", openIn: "newTab", editing: false }`.

| ID | Verifies | Input | Expected | Cat | Assumes |
|---|---|---|---|---|---|
| DISP-001 | §5.1, §5.2, `DisplayState` link | `B` | `toStrictEqual({ kind: "link", mode: "link", href: "https://example.com/x", text: "Open", title: "https://example.com/x", target: "_blank", rel: "noopener noreferrer", newTabNote: true, showEdit: true })` | spec | — |
| DISP-002 | §2 Display as | `B` with `displayAs: "button"` | as DISP-001, with `mode: "button"` | spec | — |
| DISP-003 | §5.2 same tab | `B` with `openIn: "sameTab"` | `target: null`, `rel: "noreferrer"`, `newTabNote: false` | spec | — |
| DISP-004 | §5.2 app links, §7.2 | url = each of `mailto:`, `tel:`, `msteams:`, `ms-word:` long, `ms-excel:` short and `ms-powerpoint:` (from the corpus); `openIn: "newTab"`; both modes | `target: null`, `rel: "noreferrer"`, `newTabNote: false` | spec | — |
| DISP-005 | §2, §5.2 | url `"www.example.com"`, `newTab` | link; href `"https://www.example.com/"`; `target: "_blank"` | spec | — |
| DISP-006 | §5.1.5 tooltip | url `"  www.example.com  "` and every ok URL in the corpus | `title === href`; for the first, `title` is `"https://www.example.com/"`, not the stored text | spec | — |
| DISP-007 | consistency with url.ts | every corpus URL that `checkUrl` accepts | `href === checkUrl(url).href` | contract | — |
| DISP-008 | `newTabNote`, `rel` | every combination of displayAs × openIn × (web, app) | `newTabNote === (target === "_blank")`; `rel === "noopener noreferrer"` exactly when target is `_blank`, otherwise `"noreferrer"`; `target === "_blank"` exactly for web + newTab | contract | — |
| DISP-009 | §5.1.4 trim | displayText `"  Open  the   folder  "` | `text: "Open  the   folder"` (inside spacing kept) | spec | — |
| DISP-010 | §5.1.4 fallback order | displayText each of `null`, `undefined`, `""`, `"   "`, `"\t\n"`; fallbackText `" Fallback "` | `text: "Fallback"` | spec | — |
| DISP-011 | §5.1.4 | both set: `"Display"` / `"Fallback"` | `text: "Display"` | spec | — |
| DISP-012 | text is passed through as written | displayText `"<b>Open</b> & \"x\" {{y}}"` | `text` equals it exactly (no escaping or stripping; React escapes) | boundary | — |
| DISP-013 | §5.1.4 no text, §5.8 | both texts blank (every pair of `null`, `undefined`, `""`, `"  "`); urlEditable `true` and `false` | `toStrictEqual({ kind: "noText", showEdit: <urlEditable> })` | spec | — |
| DISP-014 | §5.1.4 | no text with `displayAs: "button"` and an app URL | `noText` | boundary | — |
| DISP-015 | §5.1.2, §5.8 | url `null`, `undefined`, `""`, `"  "`, `"\n\t"`; urlEditable `false` | `toStrictEqual({ kind: "emptyReadOnly" })` | spec | — |
| DISP-016 | §5.1.2, §5.3, §5.8 | the same URLs; urlEditable `true`; editing `false` | `toStrictEqual({ kind: "emptyEditable" })` | spec | — |
| DISP-017 | §5.1.1, ordering | `urlReadable: false` with every url class (valid, blank, unsafe), editing and editable `true`/`false`, texts blank or set | `toStrictEqual({ kind: "notReadable" })` | spec | — |
| DISP-018 | ordering: editing is second | readable, editable, `editing: true`, with url valid, blank and unsafe, and texts blank | `toStrictEqual({ kind: "editing" })` | spec | — |
| DISP-019 | "editing is ignored when urlEditable is false" | `editing: true`, `urlEditable: false`, with url valid, blank, unsafe and no-text | the same result as with `editing: false`: `link` (`showEdit: false`), `emptyReadOnly`, `unsafe` (`showEdit: false`), `noText` (`showEdit: false`) | spec | — |
| DISP-020 | §5.1.3 unsafe, §5.8 | url `"  javascript:alert(1)  "`, editable `true`, then `false` | `toStrictEqual({ kind: "unsafe", text: "javascript:alert(1)", showEdit: true })`, then the same with `showEdit: false` | spec | — |
| DISP-021 | every non-empty `UrlProblem` gives unsafe | `"/main.aspx"`, `"https://a b"`, `"java\tscript:x"`, `"data:x"`, `"ms-word:ofe\|u\|file:///x"` | `kind: "unsafe"`; `text` is the trimmed stored value | spec | — |
| DISP-022 | `unsafe.text` is the stored value, trimmed only | `"  JAVASCRIPT:alert(1)"`, `"java\tscript:x"`, `"%6Aavascript:x"` | `text` is `"JAVASCRIPT:alert(1)"`, `"java\tscript:x"`, `"%6Aavascript:x"`: not lower-cased, decoded or stripped | spec | — |
| DISP-023 | ordering: unsafe before no text | unsafe url and both texts blank | `unsafe` | contract | — |
| DISP-024 | the full ordering | all 64 combinations of readable × editable × editing × url (web, app, blank, unsafe) × text (set, blank), against an oracle written from the contract order | each result's `kind` and `showEdit` match the oracle | contract | — |
| DISP-025 | "`showEdit` equals `urlEditable`" | every DISP-024 result of kind `unsafe`, `noText` or `link` | `showEdit === urlEditable` | contract | — |
| DISP-026 | state shapes | the four field-less kinds | `notReadable`, `editing`, `emptyReadOnly` and `emptyEditable` have only `kind` (`toStrictEqual`) | contract | — |
| DISP-027 | pure | deep-frozen input, called twice | doesn't throw; the results are deep-equal; the input is unchanged | contract | — |
| DISP-028 | "never throws" | `url`, `displayText` or `fallbackText` set to `42`, `{}` or `[]` (cast) | doesn't throw; `kind` is one of the seven. Non-string text counts as blank | robustness | G-12, G-29 |
| DISP-029 | "never throws" | `displayAs: "x"`, `openIn: 7` (cast) | doesn't throw | robustness | G-29 |
| DISP-030 | blank text | displayText `"\u00A0\u2003"`, fallbackText `"F"` | `text: "F"` | boundary | G-02 |
| DISP-031 | §5.6 (truncation is CSS) | displayText of 10,000 characters | `text` is all 10,000 characters | boundary | — |
| DISP-032 | N-4, N-14: shown as unsafe | the two N-4 examples and `https://x.com/a` U+E0041 `b` as the stored URL | `{ kind: "unsafe", text: url, showEdit: true }` | spec | — |

### 2.4 `webResourceName` (`logic/config.ts`)

| ID | Verifies | Input | Expected | Cat | Assumes |
|---|---|---|---|---|---|
| NAME-001 | §4 | `"wbsuper_LinkButton.styles.css"` | the same string | spec | — |
| NAME-002 | §4 trim | `" wbsuper_icon.external.svg\n"` | `"wbsuper_icon.external.svg"` | spec | — |
| NAME-003 | case kept | `"WBSUPER_Icon.SVG"` | unchanged | spec | — |
| NAME-004 | any prefix (ADR-0005) | `"a_b"`, `"new_x.css"`, `"cr8a1_styles.css"`, `"wb_x"` | each valid (returned as is) | spec | — |
| NAME-005 | allowed punctuation after the prefix | `"wbsuper_/css/link-button.v2.css"`, `"wbsuper_a__b"`, `"wbsuper_."`, `"a__"` | each valid | boundary | — |
| NAME-006 | §4 prefix required | `"LinkButton.css"`, `"styles"`, `"x"` | `null` | spec | — |
| NAME-007 | the first character must be a letter | `"_x.css"`, `"1ab_x.css"`, `"-a_x"`, `".a_x"`, `"/a_x"` | `null` | boundary | — |
| NAME-008 | prefix characters | `"wb-super_x.css"`, `"wb.x_y"`, `"w b_x"` | `null` | boundary | — |
| NAME-009 | at least 1 character after `_` | `"wb_"`, `"a_"` | `null` | boundary | — |
| NAME-010 | `{1,250}` | `"a_" + "x".repeat(249)`, `…(250)`, `…(251)` | valid, valid, `null` | boundary | — |
| NAME-011 | the prefix has no limit | `"a".repeat(500) + "_x.css"` | valid | boundary | G-14 |
| NAME-012 | §4 "no quotes", OData injection | `"wb_x'.css"`, `"wb_x\".css"`, `"wb_x' or name ne '"`, `"wb_x%27.css"`, `"wb_x''"`, `` "wb_x`.css" `` | `null` | adversarial | — |
| NAME-013 | query-string metacharacters | `"wb_x.css&$top=1"`, `"wb_x.css?x"`, `"wb_x#y"`, `"wb_x+y"`, `"wb_x;y"`, `"wb_x,y"`, `"wb_x(y)"`, `"wb_x\\y"`, `"wb_x y"`, `"wb_x\ty"`, `"wb_x:y"`, `"wb_x@y"`, `"wb_x=y"` | `null` | adversarial | — |
| NAME-014 | ASCII only | `"wb_café.css"`, `"wb_x\u200B.css"`, `"wbsupér_x"`, `"ｗb_x"` | `null` | adversarial | — |
| NAME-015 | the regex is anchored over the whole string | `"wb_x.css\nwb_y'.css"`, `"evil'\nwb_x.css"`, `"wb_x.css\u2028'"` | `null` | adversarial | — |
| NAME-016 | blank | `null`, `undefined`, `""`, `"   "`, `"\n"` | `null` | spec | — |
| NAME-017 | `unknown` input | `42`, `true`, `{}`, `[]`, `["wb_x.css"]`, `{ toString: () => "wb_x.css" }` | `null`; never throws (no coercion through `String()`) | robustness | G-12 |
| NAME-018 | ReDoS | `"a".repeat(1_000_000)`; `"a_" + "-".repeat(1_000_000) + "'"` | `null`, in under 1 s | robustness | — |
| NAME-019 | idempotent | every valid name `n` | `webResourceName(n) === n` | contract | — |

### 2.5 `parseConfig` (`logic/config.ts`)

Base raw `R`: `{ displayText: "Open", fallbackText: null, displayAs: "0", openIn: "0", cssWebResource: null, styleClass: null, iconWebResource: null, iconStyle: "0", displayTextBound: false }`.

| ID | Verifies | Input | Expected | Cat | Assumes |
|---|---|---|---|---|---|
| CFG-001 | §4 defaults | `R` | `toStrictEqual({ config: { displayAs: "link", openIn: "newTab", iconStyle: "matchText", cssWebResource: null, iconWebResource: null, styleClasses: [] }, warnings: [] })` | spec | — |
| CFG-002 | §4 enum `1` | `"1"` for each enum | `button`, `sameTab`, `original`; no warnings | spec | — |
| CFG-003 | contract: `0`/`1` numbers | `0` and `1` for each enum | the same mapping; no warnings | spec | — |
| CFG-004 | "anything else gives the default and a warning" | each enum in turn set to `"2"`, `2`, `-1`, `"-1"`, `""`, `"link"`, `"button"`, `"true"`, `true`, `false`, `1.5`, `NaN`, `"1.0"`, `"0x1"`, `[]`, `{}`, `["1"]` | that property takes its default; at least one warning, whose message names the property | spec | — |
| CFG-005 | near misses | `" 1 "`, `"01"`, `"1\n"` | the default and a warning (not trimmed or read as numbers) | boundary | G-10 |
| CFG-006 | unset enum | `null`, `undefined` | the default (certain); plus a warning | boundary | G-10 (warning only) |
| CFG-007 | `1.0` is the number 1 | `displayAs: 1.0` | `button`, no warning | boundary | — |
| CFG-008 | §5.7 one warning per cause | all three enums invalid | 3 warnings, with 3 distinct keys | spec | G-11 |
| CFG-009 | §4 names, trimmed | css `" wbsuper_LinkButton.link.css "`, icon `"wbsuper_icon.external.svg"` | those names (trimmed); no warnings | spec | — |
| CFG-010 | §4, §5.7 "naming the web resource" | css `"LinkButton.css"`, icon `"wb_x'.svg"` | both `null`; 2 warnings with distinct keys; the css one's message contains `LinkButton.css`, the icon one's `wb_x'.svg` | spec | G-11 |
| CFG-011 | blank names | `null`, `undefined`, `""`, `"  "` for both | `null`, no warnings | spec | — |
| CFG-012 | consistent with `webResourceName` | every NAME corpus value, in both properties | `config.cssWebResource === webResourceName(v)`, and the same for the icon | contract | — |
| CFG-013 | the name doesn't decide the type | css `"wbsuper_icon.svg"`, icon `"wbsuper_styles.css"` | both accepted (the type is checked later, by `webresourcetype`) | boundary | — |
| CFG-014 | the same name in both properties | `"wbsuper_x"` for both | both set; no warnings | boundary | — |
| CFG-015 | §4 styleClass | `"primary"`; `"primary subtle"` | `["primary"]`; `["primary", "subtle"]`; no warnings | spec | — |
| CFG-016 | "split on whitespace" | `"  primary \t subtle\nwide  "` | `["primary", "subtle", "wide"]` | spec | — |
| CFG-017 | "without duplicates", "in the order given" | `"subtle primary subtle"` | `["subtle", "primary"]`; no warning | contract | — |
| CFG-018 | dedupe is case-sensitive | `"Primary primary"` | `["Primary", "primary"]` | boundary | G-13 |
| CFG-019 | token regex: valid shapes | `"_x"`, `"-x"`, `"-_x"`, `"a-b_c9"`, `"x--y"`, `"A"`, `"_"` | each kept | boundary | — |
| CFG-020 | token regex: selector injection | `"1abc"`, `"-1abc"`, `"--x"`, `"-"`, `"a.b"`, `"a:hover"`, `"a>b"`, `"a,b"`, `"a{}"`, `"a}b"`, `"\"><img"`, `"a/*"`, `"é"`, `"a\\b"`, `"a#b"`, `"a[b]"`, `"a(b)"`, `"*"`, `"a!important"` | each dropped, with a warning | adversarial | — |
| CFG-021 | dropped with a warning | `"primary 1bad subtle a.b"` | `["primary", "subtle"]`; the warning messages, joined, contain `1bad` and `a.b` | spec | G-11 |
| CFG-022 | blank or non-string styleClass | `null`, `undefined`, `""`, `"   "` → `[]`, no warning. `42`, `{}` → `[]`, never throws | as stated | robustness | G-12 (non-strings) |
| CFG-023 | Unicode whitespace splits | `"primary\u00A0subtle"` | `["primary", "subtle"]` | boundary | G-13 |
| CFG-024 | contract class names as tokens | `"linkbutton--editing linkbutton"` | both kept | boundary | G-13 |
| CFG-025 | scale | 1,000 valid and 1,000 invalid tokens | doesn't throw; 1,000 classes; under 1 s | robustness | — |
| CFG-030 | §5.1.4, contract "Text" | not bound, displayText `null`, fallbackText `null` | exactly one warning, about the missing text; the rest of the config unaffected | spec | — |
| CFG-031 | blank counts as not set | not bound, displayText `"  "`, fallbackText `"\t"` | the text warning | spec | — |
| CFG-032 | either text is enough | not bound: (`"Open"`, `null`) and (`null`, `"Go"`) | no warning | spec | — |
| CFG-033 | a blank bound column is normal data | bound, both blank | no warning | spec | — |
| CFG-034 | | bound, display blank, fallback `"Go"` | no warning | spec | — |
| CFG-035 | keys work with the warner | `R` with each kind of fault on its own (enum, css name, icon name, styleClass, text), parsed twice | every key is a non-empty string; keys from different causes differ; the same input gives the same keys on both calls | contract | G-11 |
| CFG-036 | non-string text | not bound, displayText `42`, fallbackText `{}` | doesn't throw | robustness | G-12 |
| CFG-040 | warning shape | every result in this section | each warning is `{ key, message }` with non-empty strings; a fully valid input has `warnings: []` | contract | — |
| CFG-041 | "never throws" with everything wrong | every property invalid at once | doesn't throw; every config value takes its default or `null`/`[]`; at least 7 warnings, with distinct keys | contract | G-11, G-12 |
| CFG-042 | pure | deep-frozen `R`, called twice | the input is unchanged; the results are deep-equal | contract | — |
| CFG-043 | odd shapes | `{}` (cast); every property `undefined` | doesn't throw; defaults | robustness | — |
| CFG-044 | fuzz | 2,000 seeded raw objects mixing strings, numbers, `null`, objects and booleans | never throws; enums always within their unions; every `styleClasses` entry matches the token regex, with no duplicates; names are `null` or match the name regex | contract | — |
| CFG-045 | contract, §4, §5.7: one key per invalid token | `styleClass: "1bad 2bad"`; and `styleClass: 42` | two warnings naming `1bad` and `2bad`, with distinct keys; the non-text value gives at least one warning, and none of its keys is either token key | contract | — |
| CFG-046 | the token warnings through the warner | the CFG-045 warnings passed to one `createWarner(log)` | `log` called twice, with the two messages in order | contract | — |

### 2.6 `webResourceQuery` (`logic/webResource.ts`)

| ID | Verifies | Input | Expected | Cat | Assumes |
|---|---|---|---|---|---|
| QRY-001 | §5.5 query | `"wbsuper_LinkButton.styles.css"` | exactly `"?$select=name,webresourcetype,content&$filter=name eq 'wbsuper_LinkButton.styles.css'&$top=2"` | spec | — |
| QRY-002 | the name is used as given | `"WBSUPER_X.CSS"` | the filter has `'WBSUPER_X.CSS'` (not lower-cased) | contract | — |
| QRY-003 | no encoding | `"wbsuper_/css/a-b.v2.css"` | inserted verbatim | boundary | G-28 |

### 2.7 `readWebResource` and constants (`logic/webResource.ts`)

| ID | Verifies | Input | Expected | Cat | Assumes |
|---|---|---|---|---|---|
| WR-000 | constants | — | `WEB_RESOURCE_TYPES` `toStrictEqual({ css: 2, svg: 11 })`; `MAX_WEB_RESOURCE_BYTES === 102400` | contract | — |
| WR-001 | §5.5 css | `res(row(2, b64("a{color:red}")))`, name `N`, `"css"` | `toStrictEqual({ ok: true, kind: "css", name: N, text: "a{color:red}" })` | spec | — |
| WR-002 | §5.5 svg | `res(row(11, S))`, where `S = b64('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"/>')` | `toStrictEqual({ ok: true, kind: "svg", name: N, dataUri: "data:image/svg+xml;base64," + S })` | spec | — |
| WR-003 | "stored Base64 unchanged" (G-17: apart from whitespace) | svg content `b64("\uFEFF<svg/>")` | the `dataUri` suffix is the stored string exactly (the BOM is not re-encoded or dropped) | contract | — |
| WR-004 | css BOM dropped | `b64("\uFEFFa{}")`; `b64("a{}\uFEFFb{}")` | `"a{}"`; `"a{}\uFEFFb{}"` (a BOM inside the text is kept) | spec | — |
| WR-005 | UTF-8 | `b64("/* café — ✓ 😀 */ .x::after{content:'→'}")` | text round-trips exactly | spec | — |
| WR-006 | the result names the argument | the row's `name` in a different case, or missing | ok, and `name` is the argument | boundary | G-19 |
| WR-007 | §5.5 no rows | `{ entities: [] }` | `{ ok: false, problem: "notFound", name: N }`; `message` includes `N` | spec | — |
| WR-008 | "a response that isn't `{ entities: [...] }`" | `null`, `undefined`, `"x"`, `42`, `[]`, `[row]`, `{}`, `{ entities: null }`, `{ entities: "x" }`, `{ entities: { 0: row, length: 1 } }`, `{ value: [row] }` | `notFound` | robustness | — |
| WR-009 | §5.5 exactly one row | 2 valid rows; 3 rows | `ambiguous` | spec | — |
| WR-010 | row count checked first | 2 rows, one with a wrong type and empty content | `ambiguous` | contract | G-15 |
| WR-011 | §5.5 type check | css with `webresourcetype` 11, 3 (JS), 5 (PNG), 1 (HTML), 4 (XML), 0, `null`, missing, 2.5; svg with 2, 5, 3 | `wrongType` | spec | — |
| WR-012 | type is per kind | the same type-2 row read as css and as svg; a type-11 row read both ways | css ok / svg `wrongType`; svg ok / css `wrongType` | spec | — |
| WR-013 | G-19 string type | `webresourcetype: "2"` read as css; `"11"` read as svg | `wrongType` | robustness | — |
| WR-014 | `empty` | content missing, `null`, `""`, `"   "`, `"\n"` | `empty` | spec | — |
| WR-015 | non-string content | `42`, `{}`, `[]` | `ok: false`; never throws. Expected `empty` | robustness | G-12 |
| WR-016 | invalid Base64 | `"@@@@"`, `"a"`, `"YQ="`, `"YQ==="`, `"===="`, `"YW-_"` (base64url), `"YWJj$"`, `'x"); background:url(https://evil/'`, `"PHN2Zz4=<script>"` | `notDecodable` (Node's `Buffer` would accept several of these without complaint) | adversarial | — |
| WR-017 | forgiving Base64; G-17 `dataUri` | unpadded `"YQ"`; `"YW Jj\n"` read as css; svg content `b64("<svg/>")` with a space, a tab, CR and LF inserted | css text `"a"`; `"abc"`; svg `dataUri` is the prefix + the content with all whitespace removed | boundary | G-17 (padding only) |
| WR-018 | invalid UTF-8 (a non-fatal decoder gives U+FFFD) | `b64Bytes` of `[0xC3,0x28]`, `[0xC0,0xAF]` (overlong), `[0xED,0xA0,0x80]` (surrogate), `[0xE2,0x82]` (truncated), `[0xFF]`, `[0xF8,0x88,0x80,0x80,0x80]`, `[0xF4,0x90,0x80,0x80]` (> U+10FFFF), and `"a{}"` + `[0xC3]` | `notDecodable`, for both kinds | adversarial | — |
| WR-019 | valid UTF-8 with control characters | `b64("a{}\u0000\u0001")` | ok; the text keeps them | boundary | — |
| WR-020 | §5.5 100 KB, "exactly this many is allowed" | `ascii(102400)`; `ascii(102401)` | ok (text length 102400); `tooLarge` | boundary | — |
| WR-021 | the limit is bytes, not characters | `twoByte(51200)` (102,400 bytes); `twoByte(51200) + "a"` (102,401 bytes, 51,201 characters) | ok; `tooLarge` | adversarial | — |
| WR-022 | decoded bytes, not Base64 length | `ascii(102400)`, which is 136,536 Base64 characters | ok | boundary | — |
| WR-023 | the BOM counts toward the size | BOM + `ascii(102397)` (102,400 bytes); BOM + `ascii(102398)` | ok; `tooLarge` | boundary | G-16 |
| WR-024 | the limit applies to svg too | `"<svg>" + ascii(102396)` (102,401 bytes) | `tooLarge` | spec | — |
| WR-025 | §5.5 sniff, contract "followed by whitespace, `>` or `/`" | `"<svg>"`, `"<svg/>"`, `'<svg xmlns="…">'`, `"<svg\n…"`, `"<svg\t…"`, `"<svg\r\n…"` | ok | spec | — |
| WR-026 | §5.5 prolog, §7.2 | BOM + `"<svg>"`; `"\n\t  <svg>"`; `'<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<svg>'`; `"<!-- Generator: Adobe Illustrator 27.0 -->\n<svg>"`; `'<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n<svg>'`; all of these in that order; two comments in a row; a comment containing `>`, `<` and `<svg` (`"<!-- a > b <svg> -->\n<svg>"`) | ok | spec | — |
| WR-027 | not an SVG | `"<html><svg>"`, `"<script>alert(1)</script><svg>"`, `"text<svg>"`, `"<svgx>"`, `"<svg-icon>"`, `"< svg>"`, `"<g/>"`, `"<!DOCTYPE html><html>"`, `'<?xml version="1.0"?>'` alone, `"   "` (decoded whitespace), `"\u0089PNG\r\n"` | `notSvg` | adversarial | — |
| WR-028 | a comment hides a fake root (naive `includes("<svg")`) | `"<!-- <svg> -->\n<html/>"`; an unterminated `"<!-- <svg>"` | `notSvg` | adversarial | — |
| WR-029 | namespace prefix (literal contract) | `'<svg:svg xmlns:svg="http://www.w3.org/2000/svg">'` | `notSvg` | boundary | G-18 |
| WR-030 | case | `"<SVG>"` | `notSvg` | boundary | G-18 |
| WR-031 | other processing instructions | `'<?xml-stylesheet href="x.css"?>\n<svg>'` | `notSvg` | boundary | G-18 |
| WR-032 | DOCTYPE with an internal subset (Illustrator exports) | `'<!DOCTYPE svg PUBLIC "…" "…" [\n<!ENTITY ns_svg "http://www.w3.org/2000/svg">\n]>\n<svg>'` | ok | boundary | G-18 |
| WR-033 | prolog order | `"  <?xml version=\"1.0\"?><svg>"` (whitespace before the declaration) | ok | boundary | G-18 |
| WR-034 | sniff only, no sanitising (§5.5, §9) | `'<svg onload="alert(1)"><script>alert(1)</script></svg>'` | ok; `dataUri` carries the stored content unchanged | spec | — |
| WR-035 | css is not sniffed | css text `"<svg>"` or `"<html>"` | ok, `kind: "css"` | boundary | — |
| WR-036 | the data URI can't break out of `url("…")` or an attribute (G-17: no whitespace) | every ok svg result in this file, plus the fuzz run | `dataUri` matches `/^data:image\/svg\+xml;base64,[A-Za-z0-9+/=]*$/` | adversarial | — |
| WR-037 | check order when several fail | wrong type + empty content → `wrongType`; 140,000 bytes of invalid UTF-8 → `notDecodable`; a 120 KB non-SVG → `tooLarge` | as stated | contract | G-15 |
| WR-038 | failure shape | every failing case in this section | `ok: false`; `name` is the argument; `problem` is one of the 7 in `WebResourceProblem` (never `requestFailed` or `timeout`); `message` is non-empty and includes the name | contract | — |
| WR-039 | "never throws" | 2,000 seeded responses: random shapes, types, Base64-ish and random-byte content, both kinds | none throws; every result fits `WebResourceResult` | contract | — |
| WR-040 | ReDoS in the sniff | `"<!---->".repeat(14_000) + "<svg>"` (≈100 KB); `"<!--".repeat(25_000)` (unterminated); `" ".repeat(102_000) + "<svg>"`; `"<!DOCTYPE " + "[".repeat(50_000)` | ok, `notSvg`, ok, `notSvg`; each in under 1 s | robustness | — |
| WR-041 | pure | a deep-frozen response, read twice | doesn't throw; the results are deep-equal | contract | — |
| WR-042 | decoded CSS that is only whitespace | `b64("  \n")` read as css | ok, `text: "  \n"` | boundary | G-20 |
| WR-043 | only one BOM is dropped | `b64("\uFEFF\uFEFFa{}")` read as css | `text: "\uFEFFa{}"` | boundary | G-16 |
| WR-044 | N-11: `entities` holding one row that isn't an object | `[null]`, `[undefined]`, `[42]`, `["x"]`, `[true]`, read as css and as svg | doesn't throw; `notFound`; the message names the web resource | robustness | — |
| WR-045 | §5.5 sniff: a malformed DOCTYPE isn't a DOCTYPE | `"<!DOCTYPE svg"`; a public DOCTYPE with no `>` before `\n<svg>`; `"<!DOCTYPE svg\n<svg>"`; an internal subset `[` with no `]` (before `<svg>`, and at the end); a closed `[…]` subset with no `>` after it (before `<svg>`, and at the end); an unclosed subset holding 5,000 declarations, then `<svg>` | `notSvg` each, in under 1 s | adversarial | — |

### 2.8 `prepareStylesheet` and `SCOPE_ROOT` (`logic/stylesheet.ts`)

`wrap(x)` = `"@scope (.linkbutton) {\n" + x + "\n}"`.

| ID | Verifies | Input | Expected | Cat | Assumes |
|---|---|---|---|---|---|
| CSS-001 | constant | — | `SCOPE_ROOT === ".linkbutton"` | contract | — |
| CSS-002 | §5.6 wrapper | `"a { color: red }"` | `toStrictEqual({ css: wrap("a { color: red }"), removedImports: 0 })` | spec | — |
| CSS-003 | empty | `""` | `{ css: "@scope (.linkbutton) {\n\n}", removedImports: 0 }` | boundary | — |
| CSS-004 | "not parsed": text kept as written | CRLF line endings, tabs, Unicode, `\` escapes, `:scope.subtle .linkbutton__anchor {…}`, `@media`, `@supports`, `@layer x;`, `@keyframes`, `@font-face`, `@charset "UTF-8";`, `@namespace svg url(…);` | `css === wrap(input)`, `removedImports: 0` | spec | — |
| CSS-005 | §7.2 braces in strings and comments | `a::after{content:"}"} /* } { */ b{content:'{'}` | `css === wrap(input)` | spec | — |
| CSS-006 | G-24 stray `}` removed | `"} a { color: red } @scope (.x) {"` | `css === wrap(" a { color: red } @scope (.x) {")`; `removedImports: 0` (an unclosed `{` is kept) | adversarial | — |
| CSS-007 | §5.6 `@import` removed, G-23 | `'@import url("https://evil.example/x.css");\na{}'` | `toStrictEqual({ css: wrap("\na{}"), removedImports: 1 })` | spec | — |
| CSS-008 | forms of `@import` | `@import "x.css";`, `@import url(x.css);`, `@import url('x.css') screen and (min-width: 100px);`, `@import url(x.css) layer(base) supports(display: grid);` (each followed by `\nb{}`) | `toStrictEqual({ css: wrap("\nb{}"), removedImports: 1 })` | spec | — |
| CSS-009 | case-insensitive name | `"@IMPORT 'x';"`, `"@Import 'x';"`, `"@iMpOrT 'x';"` | `{ css: wrap(""), removedImports: 1 }` each | spec | — |
| CSS-010 | whitespace and position | `"@import\turl(x);"`, `"@import\nurl(x);"`, `"@import\r\n'x';"` → `wrap("")`; `"  @import 'x';"` → `wrap("  ")`; `"a{} @import 'x';"` (not at the start of a line) → `wrap("a{} ")` | as stated; count 1 each | spec | — |
| CSS-011 | several | `"@import 'a';\n.x{}\n@import 'b';\n.y{}\n@import 'c';"` | `{ css: wrap("\n.x{}\n\n.y{}\n"), removedImports: 3 }` | spec | — |
| CSS-012 | N-8: reassembly attack (a single-pass replace) | `"@imp@import 'x';ort url(evil.css);"`, `"@@import 'a';import url(evil.css);"`, `"@IMP@import 'x';ORT url(evil.css);"` | no `@import` anywhere in `css` (case-insensitive); `removedImports ≥ 1` | adversarial | — |
| CSS-013 | G-23: `;` inside strings and `( )` | `'@import "a;b.css";\na{color:red}'`; `'@import url("x.css?a=1;b=2") screen;\na{color:red}'`; `"@import url(data:text/css;base64,YXt9);\na{color:red}"`; `"@import /* ; */ url(\"a;b\") screen and (x:y);\na{color:red}"` | `{ css: wrap("\na{color:red}"), removedImports: 1 }` each | adversarial | — |
| CSS-014 | G-23: no `;` before the end | `"a{}\n@import url(x.css)"` | `{ css: wrap("a{}\n"), removedImports: 1 }` | boundary | — |
| CSS-015 | N-12: other at-rules and the bare word | `"@imports x;"`, `"@import-foo x;"`, `"@IMPORTS x; .a{}"`, `"@import_x y;"`, `"@import2 y;"`; `".import{}"`, `"a{content:'import'}"` | kept as written, count 0, each | boundary | — |
| CSS-016 | N-2: `@import` text inside a comment or a string | `"/* @import 'x'; */ a{}"`, `"a::after{content:'@import x;'}"` | `wrap("/*  'x'; */ a{}")`, `wrap("a::after{content:' x;'}")`; `removedImports: 1` each | spec | — |
| CSS-017 | scale | 100 KB with 5,000 imports; 100 KB of rules after a single `@import` with no `;` | count 5,000; both under 1 s | robustness | — |
| CSS-018 | output shape | every input here and in the fuzz run | `css` starts with `"@scope (.linkbutton) {\n"` and ends with `"\n}"`; `removedImports` is a non-negative integer | contract | — |
| CSS-019 | "never throws" | `null`, `undefined`, `42` (cast) | doesn't throw. Expected `{ css: wrap(""), removedImports: 0 }` | robustness | G-12 |
| CSS-020 | fuzz | 2,000 seeded strings from the tokens `@import`, `@IMPORT`, `;`, `{`, `}`, `"`, `'`, `/*`, `*/`, `url(`, newline, letters | never throws; CSS-018 holds | contract | — |
| CSS-021 | G-24: an unterminated comment is kept | `"a{} /*"`; `"a{} /* } "` | `css === wrap(input)` (the `}` inside the open comment isn't removed; the closing brace falls inside the comment, which is harmless because each web resource gets its own `<style>`) | boundary | — |
| CSS-022 | idempotent removal | for every CSS-007 to CSS-014 input | `prepareStylesheet(input)` gives the same result on a second call (no state kept between calls, e.g. a global regex's `lastIndex`) | contract | — |
| CSS-023 | G-24 examples | `".a{} } .b{color:red}"`; `"}}.a{}"`; `"@media x{.a{}}}.b{}"` | `wrap(".a{}  .b{color:red}")`; `wrap(".a{}")`; `wrap("@media x{.a{}}.b{}")`; `removedImports: 0` | spec | — |
| CSS-024 | G-24: `}` in strings and comments kept | `".a{content:\"}\"} /* } */ .b{content:'}'}"`; `"/* } */ } .a{}"` | unchanged; `wrap("/* } */  .a{}")` | spec | — |
| CSS-025 | G-24: `removedImports` excludes braces | `"} } .a{}"`; `"@import 'x';}"` | `{ css: wrap("  .a{}"), removedImports: 0 }`; `{ css: wrap(""), removedImports: 1 }` | contract | — |
| CSS-026 | G-23 example: a block ends the import | `"@import url(x)\n.a{color:red;}\n.b{}"`; `"@import url(x) {a:b} .c{}"` | `{ css: wrap("\n.b{}"), removedImports: 1 }`; `{ css: wrap(" .c{}"), removedImports: 1 }` | spec | — |
| CSS-027 | G-23 example: an enclosing `}` ends the import | `".a{@import x} .b{}"` | `css === wrap(".a{} .b{}")`; `removedImports: 1` | spec | — |
| CSS-028 | escaped quote in a string | `"a{content:\"\\\"}\"} }"` (a string holding `\"}`, then a stray `}`) | `css === wrap("a{content:\"\\\"}\"} ")` | adversarial | — |
| CSS-029 | G-24 invariant: nothing can close `@scope` early | the CSS-020 fuzz run and every input above | in the inner text, read by the tests' CSS reader (N-1 escapes and strings, comments, unquoted url-tokens, numbers, hashes, whole identifiers), brace depth never goes below 0 | adversarial | — |
| CSS-030 | N-1: a line break ends a string | `".a{content:\"x\n} } .b{color:red}\"}"`, the same with `'` and `\r\n`, and `'.a{content:"x\f}} .b{}"}'` | `wrap('.a{content:"x\n}  .b{color:red}"}')`, `wrap(".a{content:'x\r\n}  .b{color:red}'}")`, `wrap('.a{content:"x\f} .b{}"}')`; `removedImports: 0`; and brace depth never below 0 | adversarial | — |
| CSS-031 | §7.2 encoded forms: an at-keyword spelled with CSS escapes is `@import` | `"@\\69mport url(x.css); .c{}"`, `"@\\69 mport …"` (a hex escape eats one space), `"@\\49MPORT …"`, `"@\\im\\port …"` (non-hex escapes), `"@\\000069mport …"`, `"@\\69\\6d\\70\\6f\\72\\74  url(x.css); .c{}"`, `"@\\49\\4D PORT …"`, `"@\\69\r\nmport …"` | `{ css: wrap(" .c{}"), removedImports: 1 }` each. A test-side CSS decoder (CSS Syntax §4.3) first confirms each input reads as `@import` | adversarial | — |
| CSS-032 | N-1, N-9: a backslash before a line break isn't an escape, so the at-keyword ends there | `"@imp\\\nort url(x.css); .c{}"`, `"@\\\nimport url(x.css); .c{}"`, `"@IMP\\\r\nORT url(x.css); .c{}"`; and `"@import\\\n url(x.css); .c{}"` (the name is `import`) | the first three kept as written, `removedImports: 0`; the last `{ css: wrap(" .c{}"), removedImports: 1 }` | adversarial | — |
| CSS-033 | §7.2: no spelling of `@import` survives | the CSS-031 and CSS-032 inputs, `"@import x; @\\69mport y; @\\IMPORT z; .c{}"`, `"a{} @\\69mport url(x.css)"` | the test-side decoder finds no at-keyword named `import` (any case) in the inner text | adversarial | — |
| CSS-034 | G-23: escapes in the prelude don't end the rule | `"@import url(a\\;b.css); .c{}"` (in `( )`, so settled by G-23); and, by N-1: `'@import "x\\";y"; .c{}'`, `'@import "a\\\\"; .c{}'` (an escaped backslash before the closing quote), `"@import x\\;y; .c{}"`, `"@import url(x.css) screen and (a\\)b); .c{}"` | `{ css: wrap(" .c{}"), removedImports: 1 }` each | adversarial | — |
| CSS-035 | G-23: escapes in the block that ends an `@import` with no `;` | `'@import url(x) { .a{content:"\\}"} \\} } .b{}'`, `'@import url(x) { a:"\\"}" } .b{}'`, `"@import url(x) { \\{ } .b{}"` | `{ css: wrap(" .b{}"), removedImports: 1 }` each | adversarial | — |
| CSS-036 | G-23, G-24: a `;`, `{` or `}` in a comment inside an `@import` | `"@import /* ; */ url(x.css); .c{}"`, `"@import url(x.css) /* } */; .c{}"`, `"@import url(x) /* { */ ; .c{}"`, `"@import url(x) { /* } */ a:b } .c{}"`, `"@import url(x) { /* ; */ } .c{}"`, `"@import url(x) { a:b /* } } */ } .c{}"` | `{ css: wrap(" .c{}"), removedImports: 1 }` each | adversarial | — |
| CSS-037 | N-10: an unterminated comment inside an `@import` | `"@import url(x) /* ; .c{}"`, `"@import url(x) { /* } .c{}"`, `".a{} @import url(x) /* } */ /* .c{}"` | `{ css: wrap(""), removedImports: 1 }`, the same, and `{ css: wrap(".a{} "), removedImports: 1 }` | adversarial | — |
| CSS-038 | N-5: an `@import` whose block never closes | `"@import url(x) { a"`, `".c{} @import url(x) { .a{} "`, `"@import url(x) { .a{content:'}'} "` | `wrap("")`, `wrap(".c{} ")`, `wrap("")`; `removedImports: 1` each | spec | — |
| CSS-039 | N-7: a stray `}` ends an `@import` and is dropped | `"@import url(x) } .b{}"`, `".a{} @import x } .b{}"` | `wrap(" .b{}")`, `wrap(".a{}  .b{}")`; `removedImports: 1` each | spec | — |
| CSS-040 | N-2, N-8: `@import` text in comments and strings | the decision example `'/* @import x; */ .a{content:"@IMPORT y"}'` (→ `'/*  x; */ .a{content:" y"}'`, 2); `'.a{content:"@ImPoRt"}'` (→ `'.a{content:""}'`, 1); `".a{content:'@import @import'}"` (→ `".a{content:' '}"`, 2); `'.a{content:"@import\n}'`, a string ended by a line break (→ `'.a{content:"\n}'`, 1); `"/* @imp@importort */ .a{}"` (→ `"/*  */ .a{}"`, 2: the second `@import` forms after the first removal). Escapes aren't decoded: `"/* @\\69mport x */ .a{}"`, `'.a{content:"@\\69mport"}'`, `"/* @\\IMPORT */ .a{}"` are kept, 0 | exact `css` and `removedImports` | spec | — |
| CSS-041 | N-1: in a string, a backslash before a line break continues the string (CSS tokenizer) | `'.a{content:"x\\\n} } .b{}"}'`, `".a{content:'x\\\f}'} .b{}"` | kept as written, `removedImports: 0` | adversarial | — |
| CSS-042 | N-1 and G-24 under escapes and line breaks | 2,000 seeded strings over `{`, `}`, quotes, comment delimiters, `\\`, `\n`, `a`, `url(`, `)` (no `@import`; `a` then `url(` makes the function `aurl(`, not a url-token) | never throws; wrapped; `removedImports: 0`; brace depth never below 0 | robustness | — |
| CSS-043 | N-15: `@import` text inside a removed rule | `'@import "@import";'`, `'@import url("/*@import*/x.css");'`, `"@import /* @import */ url(x.css); .c{}"`, `"@import url(x) { a:'@IMPORT' } .b{}"`, `'.a{@import "@import"} .b{}'` | `wrap("")`, `wrap("")`, `wrap(" .c{}")`, `wrap(" .b{}")`, `wrap(".a{} .b{}")`; `removedImports: 1` each | spec | — |
| CSS-044 | url-token: structure inside is kept | `".a{b:url(})}"`, `".a{b:url(/*)} .c{}"`, `".a{b:url({)}"`, `".a{b:url(;)} .c{}"`, `".a{b:url(\\))} .c{}"`, `URL(`, `Url(`, `u\\72l(`, whitespace after `(` (space or line break), `url(x\\)})`, `url(x\\` + line break + `})`, `".a{} url(} .b{}"` (to the end of the text), `url(a b})` | kept as written, count 0 | adversarial | — |
| CSS-045 | url-token: the `}` after it that would close `@scope` | `"url({)} a{color:red}"`, `".x{b:url(x{)}} a{color:red}"`, `"URL({)} a{}"`, `"u\\72l({)} a{}"` | `wrap("url({) a{color:red}")`, `wrap(".x{b:url(x{)} a{color:red}")`, …; count 0; brace depth never below 0 | adversarial | — |
| CSS-046 | quoted `url(` is a function with a string (CSS Syntax §4.3.4) | `'.a{b:url("})")} .c{}'`, `".a{b:url( '}' )} .c{}"`, `'url("{)") } a{}'`; and a quote straight after `url(` (with or without whitespace) whose string runs to the end of the text: `'.a{b:url(")} } .c{}'`, `".a{b:url(')} } .c{}"`, `'.a{b:url(  ")} } .c{}'`, `".a{b:url(  ')} } .c{}"` | the third gives `wrap('url("{)")  a{}')`; every other input is kept as written; count 0. A quote later inside an unquoted url is part of the url-token (CSS-048) | spec | — |
| CSS-047 | not url-tokens | `.a{b:` + `1url(`, `-url(`, `myurl(`, `aurl(`, `@url(`, `#url(`, `url (` + `}} .c{}` | the second `}` is removed: `.a{b:<prefix>} .c{}`; count 0 | adversarial | — |
| CSS-048 | an `@import` prelude with a url-token | `"@import url(/*); .c{} /* */ ;"` (→ `" .c{} /* */ ;"`), `url(;x)`, `url(}x)`, `url({x)`, `url(a"b)` (→ `" .c{}"`), `".a{@import url(}) } .b{}"` (→ `".a{} .b{}"`) | as stated, count 1 | adversarial | — |
| CSS-049 | `@import` text inside a url (N-2, N-8) | `"x{b:url(@import)}"` (→ `"x{b:url()}"`, 1), `"x{b:URL(@IMPORT/a.png)}"` (→ `"x{b:URL(/a.png)}"`, 1), `"x{b:url(@import @import)}"` (→ `"x{b:url( )}"`, 2), `"x{b:url(@imp@importort)}"` (→ `"x{b:url()}"`, 2), `'x{b:url("@import")}'` (→ `'x{b:url("")}'`, 1) | as stated | spec | — |
| CSS-050 | the tests' reader follows the url-token rules | direct checks of `scanCss` on url-tokens, `myurl(`, `1url(`, escaped and quoted forms, and `"aurl(}\\/*a} aurl(url(}"` (lowest depth −2) | as stated | contract | — |
| CSS-051 | G-24 around url-tokens | 2,000 seeded strings over `url(`, `URL(`, `u\\72l(`, `url( `, `myurl(`, `1url(`, `#url(`, `)`, braces, quotes, comment delimiters, `;`, `\\`, `a`, space | never throws; wrapped; count 0; brace depth never below 0 | robustness | — |
| CSS-052 | N-1, N-5: a backslash before a line break or at the end, inside an `@import` | `"@import x {a\\\n}} .c{}"`, `"@import x {a\\\n} .c{}"`, `"@import x {a\\}} .c{}"` (an escaped `}`, for contrast), `"@import x {\\"`, `".c{} @import x {\\"`, `"@import x {a\\\n"`, `"@import x\\"` | `wrap(" .c{}")` for the first three (the block ends at the first real `}`; a stray `}` after it is removed); `wrap("")`, `wrap(".c{} ")`, `wrap("")`, `wrap("")` for the rest (the rule runs to the end); count 1 each | boundary | — |

### 2.9 `createWarner` (`logic/warnings.ts`)

| ID | Verifies | Input | Expected | Cat | Assumes |
|---|---|---|---|---|---|
| WARN-001 | §5.7 | `warn({ key: "a", message: "M" })` | `log` called once, with exactly one argument, `"M"` | spec | — |
| WARN-002 | at most once per cause | the same warning again | no further calls | spec | — |
| WARN-003 | the key decides | the same key with message `"N"` | not logged | contract | — |
| WARN-004 | different keys | `a`, `b`, `a`, `c` | logs `M_a`, `M_b`, `M_c`, in that order | spec | — |
| WARN-005 | no side effect on creation | `createWarner(log)` | `log` not called | contract | — |
| WARN-006 | "each warner has its own memory" | two warners, each with its own `log`, given the same key | each logs once | contract | — |
| WARN-007 | prototype-named keys (a naive `{}` lookup) | `"__proto__"`, `"constructor"`, `"toString"`, `"hasOwnProperty"`, `"valueOf"`, `"__defineGetter__"` | each logged once, the first time; not again | adversarial | — |
| WARN-008 | empty key | `""` | logged once | boundary | — |
| WARN-009 | keys compared exactly | `"A"` and `"a"`; `"a"` and `"a "` | all four logged | boundary | G-26 |
| WARN-010 | scale | 10,000 distinct keys, then the same 10,000 again | 10,000 calls in total | robustness | — |
| WARN-011 | the message is passed unchanged | `""`; `"%s %o %c"`; a 10,000-character message | `log` receives exactly that string, alone | adversarial | — |
| WARN-012 | synchronous | — | `log` has been called before `warn` returns | contract | — |
| WARN-013 | frozen warnings | `Object.freeze({ key, message })` | doesn't throw | contract | — |

### 2.10 `createWebResourceStore` (`data.ts`)

All with fake timers and `fakeWebApi()`. Each test creates its own store and uses names unique to the test, so a module-level cache (G-21) can't leak between tests.

| ID | Verifies | Input / steps | Expected | Cat | Assumes |
|---|---|---|---|---|---|
| STORE-001 | constant | — | `REQUEST_TIMEOUT_MS === 10_000` | contract | — |
| STORE-002 | §5.5 query | `load(N, "css")`; resolve with `res(row(2, b64("a{}")))` | one call, `("webresource", webResourceQuery(N))`; the result `toStrictEqual(readWebResource(response, N, "css"))` | spec | — |
| STORE-003 | svg | the same with a type-11 SVG | an ok svg result with the right `dataUri` | spec | — |
| STORE-004 | §5.5 one request per name | two `load(N, "css")` calls before the first settles | 1 call; both resolve deep-equal | spec | — |
| STORE-005 | cached after it settles | `load` again after the first resolves | no new call; deep-equal result; no timer created (`getTimerCount() === 0`) | spec | — |
| STORE-006 | "ignoring case" | `"wbsuper_X.css"`, `"WBSUPER_x.CSS"`, `"WbSuPeR_x.Css"`, concurrently and afterwards | 1 call in total | spec | — |
| STORE-007 | separate names | `load(A)`, `load(B)` | 2 calls, each with its own filter | spec | — |
| STORE-008 | "whatever the kind" | `load(N, "css")` and `load(N, "svg")`; the response is one type-2 row | 1 call; css ok; svg `wrongType` | contract | G-21 |
| STORE-009 | §7.3 several controls on a form | 50 loads of one name in the same tick | 1 call | spec | — |
| STORE-010 | "never rejects", `requestFailed` | the request rejects with `new Error("503")` | resolves `{ ok: false, problem: "requestFailed", name: N }`; `message` includes `N` | spec | — |
| STORE-011 | odd rejection reasons | reject with `undefined`, `null`, `"x"`, `{ message: 42 }`, and an object whose `message` getter throws | each resolves `requestFailed`; none rejects | adversarial | — |
| STORE-012 | a synchronous throw | `retrieveMultipleRecords` throws | `load` doesn't throw; it resolves `requestFailed` | adversarial | — |
| STORE-013 | "a failed … request is also cached" | after STORE-010, load the same name (other case, other kind) | no new call; `requestFailed` | spec | — |
| STORE-014 | timeout | the request never settles; advance 9,999 ms, then 1 more | still pending at 9,999; at 10,000, `{ ok: false, problem: "timeout", name: N }`, with `message` including `N` | boundary | — |
| STORE-015 | `timeoutMs` option | `{ timeoutMs: 500 }`; advance 499, then 1 | pending, then `timeout` | contract | — |
| STORE-016 | the default | `options` `undefined` and `{}` | times out at 10,000 ms | contract | — |
| STORE-017 | a timeout is cached | after a timeout, resolve the request successfully; then `load` again | the result stays `timeout`; no new call | spec | — |
| STORE-018 | no unhandled rejection after a timeout | after a timeout, reject the request; drain with `setImmediate` | the `unhandledRejection` listener isn't called; the result stays `timeout` | adversarial | — |
| STORE-019 | joiners share the timer | the second `load` at t = 9,000 | both resolve `timeout` at t = 10,000, not 19,000 | contract | G-21 |
| STORE-020 | just in time | resolve at t = 9,999 | ok; no timers left | boundary | — |
| STORE-021 | timers cleared | after success, rejection, a synchronous throw and a timeout | `jest.getTimerCount() === 0` each time | adversarial | — |
| STORE-022 | §5.7 webAPI unavailable, VERIFY L-7 | `createWebResourceStore(undefined)`; load 2 names | each resolves `requestFailed` with its name in `message`; nothing throws; no timers | spec | — |
| STORE-023 | half-present webAPI | `null`, `{}`, `{ retrieveMultipleRecords: 42 }` (cast) | `requestFailed`; never throws | robustness | G-21 |
| STORE-024 | a non-promise return | the method returns `undefined`, or a plain `res(...)` object | never throws or rejects; resolves a valid `WebResourceResult` (problem not fixed) | robustness | — |
| STORE-025 | the store doesn't hide read problems | the request resolves `null` | `notFound` (not `requestFailed`) | contract | — |
| STORE-026 | caches are per store | two stores with separate fakes, same name | each makes its own call | contract | G-21 |
| STORE-027 | no requests until `load` (§9) | create a store | `retrieveMultipleRecords` not called | contract | — |
| STORE-028 | invalid `timeoutMs` | `0`, `-1`, `NaN`, `Infinity` | never throws; a request that resolves at once gives ok. With `0`, `-1` or `NaN`, a request that never settles times out at 10,000 ms (the default) | robustness | G-21 |
| STORE-029 | a load that fails doesn't affect another name | `A` fails, `B` succeeds | `A` `requestFailed`, `B` ok | contract | — |

### 2.11 Example deliverables (`examples/`, §7.2, §7.4)

These read the files with Node's `fs` and fail until the implementer creates them, which is intended: they're part of the definition of done. Comments are stripped (`/\*[\s\S]*?\*\//g`) before each check except EX-001 and EX-014.

| ID | Verifies | Check | Expected | Cat | Assumes |
|---|---|---|---|---|---|
| EX-001 | §7.4 | `linkbutton.link.example.css` and `linkbutton.button.example.css` exist | both readable | spec | — |
| EX-002 | §7.2 "unchanged apart from the wrapper" | `prepareStylesheet(file)` | `toStrictEqual({ css: wrap(file), removedImports: 0 })` | spec | — |
| EX-003 | §7.2 size | `Buffer.byteLength(file)` | `≤ MAX_WEB_RESOURCE_BYTES` | spec | — |
| EX-004 | §7.2 class contract | every `.class` token (`/\.(-?[_a-zA-Z][_a-zA-Z0-9-]*)/g`) | in the §5.6 list (`linkbutton`, `linkbutton--link`, `linkbutton--button`, `linkbutton--has-icon`, `linkbutton--editing`, `linkbutton__anchor`, `linkbutton__text`, `linkbutton__icon`, `linkbutton__icon--mask`, `linkbutton__icon--image`, `linkbutton__plain`, `linkbutton__empty`, `linkbutton__edit`, `linkbutton__input`), or the file's own variant (`subtle` for link, `primary` for button) | spec | G-27 |
| EX-005 | §7.2, §7.4 | `/!\s*important/i` | no match | spec | — |
| EX-006 | §7.4 no publisher prefix (ADR-0005) | `/\b[a-z][a-z0-9]*_[A-Za-z]/i` outside comments, and `wb_` / `wbsuper_` anywhere outside comments | no match | spec | G-27 |
| EX-007 | §7.4 scoped to its own mode | every selector at the top level and inside `@media` / `@supports` / `@layer` blocks (a small brace scanner, not a CSS parser) | starts with `:scope.linkbutton--link` (link file) or `:scope.linkbutton--button` (button file). The only exception is one `:scope` block that declares only `--linkbutton-*` custom properties | spec | G-27 |
| EX-008 | §7.4 brand values | each `--linkbutton-*` declaration | values (case-insensitive): `brand #0067B1`, `brand-hover #00528E`, `brand-pressed #004373`, `brand-dark #4B98DB`, `accent #FFB941`; every `var(--linkbutton-*)` used is declared in the same file | spec | G-27 |
| EX-009 | §7.4 | `prefers-color-scheme` | absent | spec | — |
| EX-010 | §7.4 interaction states | pseudo-classes | link: `:hover`, `:active`, `:focus-visible`, `:visited`. Button: `:hover`, `:active`, `:focus-visible` | spec | — |
| EX-011 | §6, §7.4 focus outline kept | `outline\s*:\s*(none\|0)\b`, `outline-width\s*:\s*0`, `outline-style\s*:\s*none` | absent | spec | — |
| EX-012 | §7.4 variant | `.subtle` in the link file; `.primary` in the button file | present | spec | — |
| EX-013 | §7.4 content-driven width | rules whose selector contains `linkbutton__anchor` | no `width:` declaration (`min-width` and `max-width` are allowed) | spec | — |
| EX-014 | §7.4 header comment | the first non-whitespace text | `/*` | spec | — |
| EX-015 | §7.1, §8 icon | `icon.external.example.svg`, Base64-encoded and passed to `readWebResource(res(row(11, …)), "x_icon.svg", "svg")` | ok; the file is at most `MAX_WEB_RESOURCE_BYTES` | spec | — |
| EX-016 | §3, §7.1 icon | the root `<svg` tag | has `width`, `height` and `viewBox="0 0 16 16"`; the file contains `currentColor` | spec | — |
| EX-017 | §5.5, §9 icon safety | the file text | no `<script`, no `\son\w+\s*=` attribute, no `javascript:`, and no `fill` or `stroke` colour other than `currentColor` or `none` | adversarial | — |

---

## 3. How this could fail: the thinking behind the cases

### 3.1 URL allow-list (`checkUrl`)

The danger is a **parser differential**: the code decides with one reading of the string, and the browser navigates with another. The browser's URL parser:

- strips leading and trailing C0 controls and spaces;
- removes every tab, CR and LF anywhere;
- reads `\` as `/` in special schemes;
- lower-cases the scheme.

`String.prototype.trim` doesn't strip `\u0001`, but it does strip NBSP and the BOM, which the URL parser doesn't. Cases: URL-062 to URL-065 and URL-053. The safe-href invariant (URL-091) is the backstop: it parses the returned `href` the way the browser will, and requires an allowed protocol.

Careless implementations these tests catch:

- **Prefix or substring matching** (`startsWith("http")`, `includes("mailto")`): URL-067, URL-068.
- **A regex without anchors, or with the `m` flag**: URL-068, NAME-015.
- **Comparing the scheme before lower-casing it**: URL-007, URL-024, URL-033, URL-061.
- **Treating every whitespace character like the plain space**: U+0020 is allowed (G-05), but a tab, line break, NBSP, U+2028, C0 control or DEL must still be `unparseable`, even though `new URL()` would quietly strip or encode it (URL-063, URL-064, URL-072, URL-079).
- **Returning the prefixed string instead of `new URL(…).href`** (G-01): URL-078, URL-095.
- **Checking `ms-word` but not `ms-excel` or `ms-powerpoint`** (URL-044).
- **Testing the Office carried address with `startsWith("http")`**: catches `httpsx:` (URL-040).
- **Missing file and UNC targets** in Office links (URL-038). Those make desktop Word fetch from an attacker's SMB share.
- **Rejecting relative paths before trimming** (URL-052).
- **Letting `/\host` through as "not a single slash"** (URL-053).
- **Returning an `href` other than the one it validated**: URL-092 (idempotence) and DISP-007.
- **ReDoS** in a hand-written scheme regex: URL-094.
- **A consequence nobody may have intended:** the contract's scheme regex reads `localhost:3000` as a scheme (URL-069, G-04). It also turns an email address typed without `mailto:` into an `https://` link with user info (G-04).

### 3.2 Display state (`resolveDisplay`)

The risk is **check order**. The contract order is not readable → editing → blank → unsafe → no text → link. DISP-024 checks all 64 combinations against an oracle, and DISP-017, DISP-018, DISP-019 and DISP-023 pin the transitions most likely to be swapped:

- an unsafe URL with no text must show the stored text, not `—`;
- `editing` must be ignored when the field isn't editable;
- a URL that can't be read must win over everything.

Other likely slips:

- `rel` and `target` drifting apart (DISP-008);
- `newTab` applied to `mailto:` (DISP-004);
- `title` taken from the stored value instead of `href` (DISP-006);
- the display text escaped or stripped (DISP-012);
- the unsafe text normalised or lower-cased (DISP-022).

### 3.3 Configuration (`parseConfig`, `webResourceName`)

- **Name regex:** missing anchors, `$` matching before a newline, `\w` instead of `[A-Za-z0-9]` (which lets `_` into the prefix), and coercing non-strings through `String()` (`["wb_x.css"]` would pass: NAME-017). The 250 limit has exact boundaries (NAME-010). The prefix isn't limited (NAME-011, G-14).
- **Enums:** `Number(" 1 ")` is `1` and `Number("")` is `0`. An implementation using `Number()` or `parseInt` would wrongly accept `""`, `" 1 "`, `"01"`, `"1.0"` or `"0x1"`. `true` loosely equals `1` (CFG-004, CFG-005).
- **styleClass:** splitting on `" "` misses tabs and newlines (CFG-016). Dedupe must keep the first position (CFG-017). Every token that could change a selector (`.`, `:`, `>`, `,`, `{`, `}`, `"`) must be dropped (CFG-020).
- **Text warning:** the polarity of `displayTextBound` is easy to invert (CFG-030 to CFG-034).

### 3.4 Web resources (`readWebResource`)

- **Lenient decoding:** `Buffer.from(x, "base64")` never throws. It accepts base64url and junk, so content like `x"); background:url(…` would pass and land in a `data:` URI inside an inline `mask-image: url("…")` (WR-016, WR-036). A `TextDecoder` without `fatal: true` turns invalid UTF-8 into U+FFFD (WR-018).
- **Measuring size:** counting characters instead of bytes (WR-021), Base64 length instead of decoded length (WR-022), or the length after dropping the BOM (WR-023).
- **The SVG sniff:** an `includes("<svg")` or an unanchored regex accepts `<html><svg>` and `<!-- <svg> -->` (WR-027, WR-028). `[^>]*` for a DOCTYPE fails on an internal subset (WR-032). A regex with nested quantifiers over comments can backtrack catastrophically (WR-040). Forgetting the delimiter after `<svg` accepts `<svgx>` (WR-027).
- **Response shapes:** `{ entities: [] }`, a missing `entities`, an array-like object, a bare array, or the raw OData `{ value: [...] }` (WR-008).

### 3.5 Stylesheet (`prepareStylesheet`)

- A single-pass `replace` can join new `@import` text out of the pieces it leaves behind (CSS-012).
- Removal that stops at the first `;` inside a string, a comment or `url(data:…;base64,…)` leaves junk behind (CSS-013). Removal that ignores a `{…}` block before the `;` swallows the next rule's `;` and leaves a stray `}` (CSS-026, G-23).
- A brace scanner that doesn't skip strings and comments removes or keeps the wrong `}` (CSS-024, CSS-028). One that "balances" by adding braces, or removes an unmatched `{`, breaks "kept as written" (CSS-006).
- A global regex with `lastIndex` state gives different results on a second call (CSS-022).
- Anything else that "fixes" the CSS (trimming, normalising newlines) breaks the "kept as written" contract (CSS-004, CSS-005).

The `@scope` wrapper on its own already makes `@import` inert: an `@import` inside a block, or after any other rule, is invalid CSS. So the removal mainly gives the warning. Before the G-24 decision, deliberately unbalanced braces could close the scope early and style the whole form. Now every stray `}` is removed, and CSS-029 checks over a fuzz run that nothing in the inner text can bring the brace depth below 0.

### 3.6 Warnings (`createWarner`)

A `{}` used as the memory treats `constructor` and `toString` as already seen, and `__proto__` misbehaves (WARN-007). A module-level `Set` would share memory between warners (WARN-006). Adding a prefix to the message breaks "passes `warning.message`" (WARN-011).

### 3.7 Store (`data.ts`)

- **Caching:**
  - Caching the *result* instead of the *request* breaks loading the same name as both kinds (STORE-008).
  - Caching only after the request settles makes two requests for two early loads (STORE-004, STORE-009).
  - Keying the cache on the raw name breaks case-insensitivity (STORE-006).
  - Caching only successes retries failures (STORE-013, STORE-017).
- **Never rejects:** `async` code that awaits `webAPI.retrieveMultipleRecords(...)` inside a `try` is fine. Calling it outside the `try`, or building the error message from `error.message`, can throw (STORE-011, STORE-012).
- **Timers:** a `setTimeout` race that isn't cleared on success leaks a timer for every web resource on every page (STORE-021). `Promise.race` without a catch on the losing promise gives an unhandled rejection (STORE-018). Restarting the timer for each joiner (STORE-019).
- **The designer preview:** `webAPI` undefined, or an object without the method (STORE-022, STORE-023).

---

## 4. Requirements gaps and ambiguities

The product owner decides each of these. Tests that depend on one name it in their **Assumes** column and sit in a `describe("assumes G-nn")` block.

| ID | Where | The gap | What the tests assume, and why |
|---|---|---|---|
| G-01 | `UrlCheck.href`, §5.1.3 | **Decided 14 Dec 2026.** `href` is `new URL(prefixed).href` (see the decisions at the top). | Tests assert `href` exactly (URL-001 to URL-079, URL-095). |
| G-02 | §5.1.2 trimming | "Trim" isn't defined. JS `trim` removes NBSP, U+2028, U+3000 and the BOM; the URL parser instead strips C0 controls. G-05 now settles what may appear *inside* a URL, but not what trimming removes. | JS `String.prototype.trim` (URL-012, URL-062, URL-080, DISP-030). |
| G-03 | §5.1.3 Office schemes | Only `ofe\|u\|` and the short form are described. Not covered: `ofv\|u\|` (open for view), `nft\|u\|…\|s\|…` (new from template, two addresses), upper-case command names, an upper-case carried scheme, an empty or missing address, a bare host (`ms-word:contoso.com/a.docx`). | **Decided 14 Dec 2026** (O-1 to O-5, prompted by fault seeding): `ofe` and `ofv` in any case and the short form only; `nft` refused; no literal `\|` in the carried address; the carried address must be http(s), scheme case-insensitive, never given `https://`. URL-030 to URL-044, URL-100 to URL-104. |
| G-04 | §2 "a value without a scheme", §5.1.3 regex | Surprising but follows from the regex: `localhost:3000` and `intranet:8080/x` are "schemes" → `schemeNotAllowed`. `main.aspx?pagetype=…` becomes `https://main.aspx/`. `someone@example.com` becomes an `https://` link to `example.com` with user info. | Tests pin the contract's results (URL-056, URL-069). Is this what the product owner wants? An email address without `mailto:` is the most likely user mistake. |
| G-05 | `UrlProblem` "whitespace after trimming" | **Decided 14 Dec 2026.** U+0020 is allowed inside a URL; any other whitespace, C0 control or DEL is `unparseable`. | URL-043, URL-063, URL-071, URL-072, URL-076, URL-077, URL-079, EDIT-017. |
| G-06 | §5.1.3 | No rule on user info (`https://trusted.example@evil.example`), IDN homographs, or IP-address hosts, which are all phishing-shaped. | Allowed, as the contract says (URL-010, URL-011). Raised so it's a decision, not an accident. |
| G-07 | §2 | Empty app links (`mailto:`, `tel:`, `msteams:`) parse, and their schemes are allowed. | ok, `app` (URL-025). |
| G-08 | §7.2 vs §5.1.3 | §7.2 says encoded `javascript:` forms are "rejected". Under the contract's algorithm, HTML-entity forms (`javascript&colon;alert(1)`, `&#106;avascript:…`) have no `:` scheme. So they become `https://` links to a junk host, which is harmless but not "rejected". | Tests assert the security property (never a `javascript:` href), not `ok: false` (URL-065). |
| G-09 | `checkUrl` problem precedence | When a value fails more than one check (`"javascript: alert(1)"`: whitespace *and* a banned scheme), which `problem` is reported? | The bullet order: empty → relativePath → unparseable (including whitespace) → schemeNotAllowed → officeTargetNotAllowed (URL-075). |
| G-10 | `parseConfig` enums | "Anything else gives the default and a warning." Does that include `null`/`undefined` (the platform should always send a value for a required enum)? Is `" 1 "` trimmed? | `null`/`undefined` → default **with** a warning (the contract taken literally). No trimming: `" 1 "`, `"01"` and `"1\n"` → default + warning. |
| G-11 | `Warning.key`, §5.7 | Key and message formats are free. Is an invalid web resource name keyed per name (two bad names → two warnings)? Is there one `styleClass` warning per bad token, or one in total? | Tests check only that keys are non-empty, distinct across causes and stable across calls, and that messages name the property or value. Every bad token's text appears in the joined messages. |
| G-12 | contract "never throws" | Values that aren't strings, where the types allow `unknown` (`RawProperties`) or a cast is plausible (`checkUrl`, `resolveDisplay`, `prepareStylesheet`, `checkEdit`, `content`): the expected result isn't stated. | Never throws (certain). Non-strings count as blank or unset; no coercion through `String()`. |
| G-13 | `styleClass` | Is dedupe case-sensitive? Does NBSP separate tokens ("split on whitespace")? May a maker add a contract class such as `linkbutton--editing` as a style class? | Case-sensitive (CSS classes are). `/\s+/` splits, so NBSP separates. Contract class names are kept. |
| G-14 | name regex | `{1,250}` limits only the part after the first `_`. The prefix is unlimited, so the total length isn't capped (Dataverse's own limit on `webresource.name` isn't stated). | Pinned as written (NAME-011). |
| G-15 | `readWebResource` | Which `problem` when several apply (e.g. wrong type *and* empty; too large *and* invalid UTF-8)? | The order the TSDoc lists them: rows → type → empty → decode (Base64, then UTF-8) → size → SVG sniff (WR-010, WR-037). |
| G-16 | size limit, BOM | Is the BOM counted in "decoded bytes"? Is only one leading BOM dropped? | Counted (it's a byte). One BOM is dropped (WR-023, WR-043). |
| G-17 | "valid Base64", svg `dataUri` | **Decided 14 Dec 2026** for the `dataUri`: the prefix + the stored content with all whitespace removed. Still assumed: whitespace and missing padding are valid Base64, as with `atob`. | WR-017, WR-036. |
| G-18 | SVG sniff | Not covered: `<SVG` (upper case), a namespace-prefixed root (`<svg:svg>`, valid SVG), processing instructions other than the XML declaration (`<?xml-stylesheet?>`), a DOCTYPE with an internal subset (`[…]` containing `>`, which Adobe Illustrator writes), the order of prolog items. | `<SVG` → `notSvg` (XML is case-sensitive). `svg:svg` → `notSvg` (the contract literally requires `<svg` followed by whitespace, `>` or `/`). Other PIs → `notSvg`. An internal subset → accepted. Prolog items in any order, after an optional BOM. |
| G-19 | `readWebResource` row checks | **Decided 14 Dec 2026** for the type: it must be the number 2 or 11, and `"2"` is `wrongType`. Still assumed: the row's `name` isn't checked, and the result's `name` is the argument. | WR-006, WR-013. |
| G-20 | §5.5 "content non-empty" | Is decoded CSS that is only whitespace "empty"? | No: `empty` is about the Base64 `content` (WR-042). |
| G-21 | `data.ts` | Not covered: (a) when one request serves both kinds, is each caller's result checked for its own kind? (b) whose `name` (casing) is in a joiner's result? (c) §5.5 says "module-scope `Map`", while the contract creates the cache per store; can two stores share it? (d) does a caller that joins late share the first caller's timer? (e) what do `timeoutMs` `0`, negative, `NaN` or `Infinity` mean? (f) a `webAPI` without the method? | (a) Yes, per kind (the request is cached, not the result). (b) Not pinned. (c) Per store. Tests also use unique names, so they pass either way except STORE-026. (d) Yes. (e) `0`, negative and `NaN` use the default; `Infinity` isn't pinned beyond "never throws". (f) Treated like `undefined`: `requestFailed`. |
| G-22 | §5.7 vs `data.ts` | §5.7 gives "webAPI unavailable" its own row and warning, but the contract reports it as `requestFailed`, the same as a failed request. The two can only differ by message wording, which isn't specified. | Not distinguished. Tests check only that the message names the resource. |
| G-23 | `prepareStylesheet` `@import` | **Decided 14 Dec 2026** for where a rule ends (see the decisions at the top). (c) `@import` text in comments and strings and (e) escaped `@\69mport` were decided with N-2 and N-1. (d) `@imports` / `@import-foo` are kept, decided with N-12. Still assumed: (g) the contract governs over §5.6's "lines starting with `@import`". | CSS-007 to CSS-016, CSS-026, CSS-027, CSS-031 to CSS-043. |
| G-24 | §5.6 scoping | **Decided 14 Dec 2026.** Stray `}` outside strings and comments are removed; an unterminated `/*` is kept. | CSS-006, CSS-021, CSS-023 to CSS-025, CSS-029. |
| G-25 | `checkEdit` maxLength | Length in UTF-16 code units or code points? Non-integer `maxLength`? | UTF-16 code units (`.length`), which matches the HTML `maxlength` attribute the `Input` gets. Compared numerically (EDIT-012, EDIT-013). |
| G-26 | `createWarner` | Are keys compared exactly (case, whitespace)? What if `log` throws? | Exact comparison. A throwing `log` isn't tested; the host-safety rule suggests the warner should swallow it. PO to decide. |
| G-27 | §7.2 / §7.4 examples | (a) "No hard-coded publisher prefix": does that include comments, which may well say "e.g. `wbsuper_LinkButton.link.css`"? (b) §7.4 says to declare brand colours on `:scope { … }`, but also to scope every rule to its own mode. Combined into one web resource, both files declare the same `--linkbutton-*` properties on `:scope`, and the later file's values win for *both* modes. (c) §7.2 says "any `.linkbutton…` class"; a strict list catches typos. (d) Must each file declare all five custom properties, or only those it uses? | (a) Outside comments only. (b) One `:scope` block of custom properties is allowed. **Suggest** `:scope.linkbutton--link { --linkbutton-…}` instead, so combined files can't clash. (c) The strict §5.6 list. (d) Only those used, with the §7.4 values. |
| G-28 | `webResourceQuery`, `load` | Both take the name as already valid and don't check it again or encode it. A future caller that skips `webResourceName` could inject into the OData filter. | Not tested with invalid names. **Suggest** defence in depth (re-validate, or double `'`). |
| G-29 | `DisplayInput` | Typed `string \| null \| undefined`, but `index.ts` reads `unknown` raw values. Values for `displayAs`/`openIn` outside their unions. | Never throws. Non-string text counts as blank. |
| G-30 | §5.1.5 tooltip | "When the text is cut off, the tooltip also shows the full display text", but `DisplayState.title` is only the `href`. Truncation is measured in the view, so the combined tooltip is the view's job and can't be tested here. | `title === href` (DISP-006). The rest is covered by the §7.3 dev matrix. |
| G-31 | §5.7, the contract | The "unsafe URL → one `console.warn`" rule has no home in the contract: `resolveDisplay` returns no warnings, and `unsafe` carries no `problem`. Similarly, `urlReadable` and `urlEditable` (`security.readable === false`; `!isControlDisabled && security.editable !== false`) are worked out in `index.ts`. | Untestable in Jest; left to the §7.3 matrix. **Suggest** a contract change: `unsafe` carries its `problem` (or a `Warning`), plus a pure `fieldAccess(security, isControlDisabled)` helper. |

### 4.1 New ambiguities raised by the decisions

| ID | Where | The gap | What the tests assume, and why |
|---|---|---|---|
| N-1 | G-23, G-24 scanners | "Skipping strings" doesn't say whether a backslash escapes the next character in a string (`"\""`), whether a newline ends a string (CSS reads an unescaped newline as the end of a bad string), or whether an escaped `\}` outside a string is a brace. | **Decided 14 Dec 2026:** follow the CSS tokenizer inside and outside strings (CSS-028, CSS-030, CSS-032, CSS-034, CSS-035, CSS-041, CSS-042). |
| N-2 | G-23 | Is an `@import` found inside a comment or a string? (Unchanged from G-23(c).) | **Decided 14 Dec 2026 (changed):** `@import` text in comments and strings is removed and counted; escapes there aren't decoded (CSS-016, CSS-040). |
| N-3 | G-01 | `new URL` differs between runtimes for non-special schemes. Node keeps a space in an opaque path (`tel:+61 3 9600 4000`), and some browsers have handled opaque paths differently. | **Decided 14 Dec 2026:** Node's `new URL()` is the reference. |
| N-4 | G-05 | "Every other whitespace" isn't listed. Zero-width characters (U+200B) aren't whitespace in JS. | **Decided 14 Dec 2026 (changed), then widened by N-14:** default-ignorable characters make a URL `unparseable` (URL-096 to URL-099, EDIT-018, DISP-032; invariant (h)). |
| N-5 | G-23 | An `@import` whose block never closes (`@import x { a`). | **Decided 14 Dec 2026:** removed to the end of the text (CSS-038). |
| N-6 | G-23 | Does an `@import` inside a block (`.a{@import x}`) count in `removedImports`? | **Decided 14 Dec 2026:** removed and counted (CSS-027). |
| N-7 | G-23, G-24 | An `@import` followed by a stray `}`: does the stray brace end the import (it closes no *enclosing* block), or does the import run on to the next `;` or block? `"@import url(x) } .b{}"` gives `" .b{}"` one way and `""` the other. | **Decided 14 Dec 2026:** the stray `}` ends the `@import` and is dropped (CSS-039). |
| N-8 | CSS-012 | Pieces left after a removal can join into new `@import` text (`"@imp@import 'x';ort …"`). A tokenizer that reads it as CSS finds no `@import` rule in the input at all, so it removes nothing. Since G-24 the result is inert inside `@scope`. | **Decided 14 Dec 2026:** no `@import` text is ever left, after repeated removal (CSS-012, CSS-040). |
| N-9 | CSS-032 | A backslash before a line break inside an at-keyword (`@imp\<newline>ort`). CSS doesn't treat it as an escape, so a browser reads `@imp`, which is harmless. An implementation might instead remove it as `@import`. | **Decided 14 Dec 2026:** kept as written, count 0 (CSS-032). |
| N-10 | CSS-037 | An `@import` with no `;` runs to the end of the text (CSS-014), but G-24 keeps an unterminated `/*` as written. When the unterminated comment is inside the `@import`, which wins? | **Decided 14 Dec 2026:** the comment is part of the `@import`, which runs to the end (CSS-037). |
| N-11 | WR-044 | One row that isn't an object (`[null]`, `[42]`). It's one row, so not `notFound` by count, but it has no `webresourcetype`. The TSDoc order (G-15) suggests `wrongType`; "a response that isn't `{ entities: [...] }`" suggests `notFound`. | **Decided 14 Dec 2026:** `notFound` (WR-044). |
| N-12 | N-8, CSS-015 | N-8 says no `@import` text is ever left, but G-23(d) keeps other at-rules whose names start with `import` as written, and `@imports x;` and `@import-foo x;` contain the text `@import`. | **Decided 14 Dec 2026:** not an `@import`, kept as written, count 0; N-8 doesn't apply to longer at-rule names (CSS-015). |
| N-13 | N-4, G-02 | U+FEFF is in the N-4 set, but `String.prototype.trim` also removes it, so a BOM before or after the value is gone before the check. | **Decided 14 Dec 2026:** a BOM at the ends is trimmed like whitespace; one inside is `unparseable` (URL-012, URL-098). |
| N-14 | N-4 | The set leaves out other invisible characters: U+034F, U+115F, U+1160, U+180B to U+180D, U+180F, U+206A to U+206F, U+3164, U+FE00 to U+FE0F and the tag characters U+E0000 to U+E007F. | **Decided 14 Dec 2026 (changed):** the whole Default_Ignorable_Code_Point property is refused (URL-096, URL-097, URL-099). |
| N-15 | N-2 | `@import` text inside a string or comment that is itself inside a removed `@import` rule (`@import "@import";`): does it add to `removedImports`? | **Decided 14 Dec 2026:** it goes with the rule and isn't counted again (CSS-043). |

---

## 5. Out of scope, and what covers it instead

These tests run in Node without a DOM, and §7.5 forbids jsdom and Testing Library without approval. So they can't cover the following. The second column says what does.

| Not covered by Jest | Covered by (§7.3 dev matrix row, VERIFY item) |
|---|---|
| The view: the `<a>` markup, class names on the right elements (§5.6 class contract), the hidden " (opens in a new tab)" text, the icon after the text, the reserved icon box, `aria-hidden`, empty `alt`, the ellipsis, measuring truncation for the tooltip | "Icon in link and button modes"; "Short text, long text, text longer than the column"; "Text changes on the form"; "Project CSS overrides colours, padding and icon size"; the example-stylesheet rows; §6 accessibility in the light- and dark-mode screenshots |
| `index.ts`: reading `context.parameters`, working out `displayTextBound`, `urlReadable` and `urlEditable`, wiring the warner, logging the unsafe-URL warning, `getOutputs`, `notifyOutputChanged` only on a user save (§5.4) | "Link mode, text bound to a text column"; "Bound text column blank, fallback set"; "No display text or fallback, URL set"; "`/main.aspx?…` value"; "`javascript:alert(1)` stored…"; "Inactive record, business-rule lock, field security"; **VERIFY L-1**, **L-6** |
| Edit mode: focus handling, Enter/blur/Escape, keeping the draft when the value changes elsewhere, leaving edit mode on a lock (§5.3) | "Edit: valid URL, Enter"; "Edit: invalid value"; "Edit: Escape"; "Empty URL on an editable form; on a read-only form"; **L-6** |
| Injecting the CSS into `document.head` once per name (and with `textContent`, never `innerHTML`); `@layer` defaults losing to project CSS; whether `@scope` works; at-rules under `@scope` | "CSS rule `a { color: red }`"; "Two `styleClass` variants on one form"; "Both example files combined"; "Project CSS overrides…"; **L-3** |
| Drawing the icon (mask vs `<img>`), the mask's inline style, no script running | "Icon, Match text colour"; "Icon, Original colours"; "SVG containing `<script>` and `onload`"; **L-3** |
| Real Web API behaviour: types 2 and 11 returned, published vs unpublished content, privileges, the real request count | **L-2**; "Basic user role"; "Web resource missing, wrong type, or deleted"; "Several LinkButtons on one form" |
| Content Security Policy | "Strict CSP enforced in dev"; **L-3** |
| Navigation: new tab, same tab with unsaved changes, app schemes on desktop and mobile | "New tab; same tab"; "`mailto:` and `tel:` values"; "`ms-word:…`"; "`msteams:` value"; **L-5** |
| The form designer preview | "Form designer preview"; **L-7** |
| Mobile apps | "iOS and Android apps" |
| Dark mode and contrast in the defaults (`LinkButton.css`) | the light- and dark-mode screenshots; **L-3** |
| The shared Base64/UTF-8 decoder in `@wb-pcf/shared` | that package's own suite (100% coverage). These tests reach it only through `readWebResource` |
| The manifest (properties, platform libraries, versions, no apostrophes) | `npm run check:controls` in CI, and review |

---

## 6. Traceability

### 6.1 Requirement sections → tests

| Requirement | Tests |
|---|---|
| §2 Allowed URL schemes | URL-001–012, URL-020–025, URL-030–044, URL-050–057, URL-060–069, URL-076–079, URL-096–106 |
| §2 Display text / fallback / no text | DISP-009–014, CFG-030–034 |
| §2 Display as, Open in | DISP-001–005, DISP-008, CFG-002–008 |
| §2 Editing, Empty URL, Read-only | DISP-015–019, EDIT-001–019 |
| §3 L-1 … L-7 (VERIFY) | Out of scope (§5); L-7 partly by STORE-022, STORE-023 |
| §4 Validation: names | NAME-001–019, CFG-009–014 |
| §4 Validation: styleClass | CFG-015–025, CFG-045, CFG-046 |
| §4 Validation: enums | CFG-001–008 |
| §5.1 step 1 (not readable) | DISP-017, DISP-024 |
| §5.1 step 2 (empty) | URL-080, DISP-015, DISP-016 |
| §5.1 step 3 (normalise, allow-list) | URL-001–106, DISP-020–023, DISP-032 |
| §5.1 step 4 (display text, no-text warning) | DISP-009–014, DISP-030, CFG-030–036 |
| §5.1 step 5 (tooltip) | DISP-006 (rest out of scope, G-30) |
| §5.2 Display (target, rel, new-tab note, app links) | DISP-001–008 |
| §5.3 Editing (checks before saving) | EDIT-001–019, DISP-016, DISP-018, DISP-019 |
| §5.4 Syncing with the form | Out of scope (§5) |
| §5.5 Query | QRY-001–003, STORE-002 |
| §5.5 One request per name, timeout | STORE-004–009, STORE-014–021 |
| §5.5 Checks (rows, type, size, SVG) | WR-007–045 |
| §5.5 Decoding | WR-001–005, WR-016–019 |
| §5.5 Icon data URI | WR-002, WR-003, WR-034, WR-036 |
| §5.6 `@import`, `@scope` | CSS-001–052 |
| §5.6 Class contract | EX-004 (view out of scope) |
| §5.7 Failure handling | CFG-004, CFG-010, CFG-021, CFG-045, CFG-046, STORE-010–013, STORE-022, WR-038, WARN-001–013 |
| §5.8 States | DISP-001, DISP-002, DISP-013, DISP-015–024 |
| §6 Accessibility | DISP-008 (new-tab note), EX-011; the rest out of scope |
| §7.2 Floor list | every bullet is covered: url.ts (URL-*), display.ts (DISP-*), config.ts (NAME-*, CFG-*), webResource.ts (WR-*), stylesheet.ts (CSS-005 to CSS-014, CSS-023 to CSS-052; encoded forms: CSS-031 to CSS-033), examples (EX-002 to EX-005) |
| §7.4 Example deliverables | EX-001–017 |
| §9 Don't inline SVG / don't rewrite the stored URL / no extra requests | WR-034, WR-036, EDIT-003, EDIT-016, DISP-022, STORE-027 |

### 6.2 Contract exports → tests

| Export | Tests |
|---|---|
| `checkUrl`, `UrlCheck`, `UrlProblem`, `UrlKind` | URL-001–106; cross-checked by DISP-007, EDIT-014 |
| `checkEdit`, `EditCheck` | EDIT-001–005, EDIT-007–019 |
| `EDIT_MESSAGES` | EDIT-005, EDIT-006, EDIT-007 |
| `resolveDisplay`, `DisplayInput`, `DisplayState` | DISP-001–032 |
| `parseConfig`, `RawProperties`, `ControlConfig`, `ParsedConfig` | CFG-001–046 |
| `webResourceName` | NAME-001–019, CFG-012 |
| `webResourceQuery` | QRY-001–003, STORE-002 |
| `readWebResource`, `WebResourceResult`, `WebResourceProblem` | WR-001–045, STORE-002, STORE-008, STORE-025, EX-015 |
| `WEB_RESOURCE_TYPES`, `MAX_WEB_RESOURCE_BYTES` | WR-000, WR-020–024, EX-003, EX-015 |
| `prepareStylesheet`, `PreparedStylesheet` | CSS-002–052, EX-002 |
| `SCOPE_ROOT` | CSS-001 |
| `createWarner`, `Warning` | WARN-001–013, CFG-046; `Warning` shape by CFG-035, CFG-040 |
| `createWebResourceStore`, `WebResourceStore`, `WebApiLike` | STORE-002–029 |
| `REQUEST_TIMEOUT_MS` | STORE-001, STORE-014, STORE-016 |
| Types `DisplayAs`, `OpenIn`, `IconStyle`, `WebResourceKind` | through CFG-001–008, DISP-002–004, WR-012 |

No contract export is untested. §5.4 and the VERIFY items are deliberately left to the dev matrix (§5).

### 6.3 Counts

| Module | spec | boundary | adversarial | robustness | contract | Total |
|---|---|---|---|---|---|---|
| url.ts: `checkUrl` (URL) | 27 | 22 | 23 | 2 | 6 | 80 |
| url.ts: `checkEdit` (EDIT) | 8 | 5 | 1 | 1 | 4 | 19 |
| display.ts (DISP) | 19 | 4 | 0 | 2 | 7 | 32 |
| config.ts: `webResourceName` (NAME) | 6 | 6 | 4 | 2 | 1 | 19 |
| config.ts: `parseConfig` (CFG) | 16 | 9 | 1 | 4 | 9 | 39 |
| webResource.ts: query (QRY) | 1 | 1 | 0 | 0 | 1 | 3 |
| webResource.ts: read and constants (WR) | 13 | 14 | 7 | 5 | 7 | 46 |
| stylesheet.ts (CSS) | 19 | 5 | 18 | 4 | 6 | 52 |
| warnings.ts (WARN) | 3 | 2 | 2 | 1 | 5 | 13 |
| data.ts (STORE) | 11 | 2 | 4 | 3 | 9 | 29 |
| examples (EX) | 16 | 0 | 1 | 0 | 0 | 17 |
| **Total** | **139** | **70** | **61** | **24** | **55** | **349** |

56 of the 349 depend wholly or partly on an assumption in §4 that is still open, and name it in **Assumes**. Every gap in §4.1 is decided.

Many IDs are table-driven (`test.each`), so Jest runs 1,143 test cases: url 429, config 194, stylesheet 175, webResource 141, display 108, data 45, examples 31, warnings 20.
