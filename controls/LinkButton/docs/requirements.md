# Requirements: `LinkButton`, a URL column shown as a styled link or button

> **Audience:** an AI coding agent (or developer) building the control in this repo, and the product owner reviewing it.
> **Date written:** 14 December 2026, from the product owner's request and two rounds of answers to clarifying questions (§2), on the same day. Platform facts were checked against Microsoft Learn on 14 December 2026. Anything not confirmed is marked **VERIFY**. Prove those with a spike in dev and record the result in `controls/LinkButton/docs/decisions.md` before building on them.
> Repo conventions (`README.md`, `CLAUDE.md`, `docs/adr/`) apply throughout and aren't repeated here.

---

## 1. What we are building and why

Forms show URL columns with the standard URL control: the raw address as plain blue text. Projects want the same column to read as a **named link** ("Open the fund's SharePoint folder") or a **button**, styled to match the project, with an **icon** that marks it as a link to somewhere else.

`LinkButton` is a **virtual (React, Fluent 9) field control** bound to a **URL column** (`SingleLine.URL`). It shows the URL as a link or a button, according to a property set on the form. Its text comes from a text column or a static value. A CSS web resource styles it and an SVG web resource supplies its icon, both supplied by the project. When the field is editable, a small edit button lets users change the URL, so the control doesn't take anything away from the standard control.

| Item | Value |
|---|---|
| Folder | `controls/LinkButton/` |
| npm workspace | `@wb-pcf/link-button` |
| Logical name | `wb_Controls.LinkButton` |
| Solution | `WBLinkButton` (the control only: no environment variables, no web resources) |
| Start version | `0.1.0` |
| First consuming project | Solution `supsmsftracker`, publisher prefix `wbsuper`, table `wbsuper_smsfmatter` (SMSF Matter), column `wbsuper_imanageurl` (§8) |

---

## 2. Decisions (product owner, 14 Dec 2026)

| Topic | Decision |
|---|---|
| Name | **`LinkButton`**: it covers both display modes and describes the job, not the project. |
| Solution and publisher | **Repo standard.** The control ships in its own `WBLinkButton` solution under the `WilliamBuck` publisher (`wb`), following ADR-0001 and ADR-0003. `supsmsftracker` (`wbsuper`) is the *consuming* project. It references the control, puts it on its forms, and owns the CSS and SVG web resources. The control never assumes the `wbsuper` prefix (ADR-0005). |
| Host column | **URL columns only** (`SingleLine.URL`), as a field control on model-driven forms. |
| Display mode | A **Display as** property: *Link* (default) or *Button*. Both render a real `<a href>`, because both navigate (§5.4). |
| Display text | A **Display text** input property that the maker either binds to a text column or sets to a static value in the form designer, plus a static **Fallback text**. **If both are blank, the control shows a muted "—" and no link**, even when the URL has a value. |
| Styling | An optional **CSS web resource** property: the full name of a Style Sheet (CSS) web resource in the project's solution. The control has sensible defaults based on Fluent theme tokens, and the project's CSS overrides them (§5.6). **The CSS is optional:** without it the control still looks like a normal Fluent link or button. |
| Icon | An optional **Icon web resource** property: the full name of a Vector format (SVG) web resource. **The icon always goes after the text, to its right**: after the link text in *Link* mode, and at the right-hand end inside the button in *Button* mode. There's no position property. |
| Width | **The control is as wide as its content.** The link or button sizes to its text plus the icon, rather than stretching across the form column. The browser's layout does this in CSS, not code that measures the text (§5.6). Text too long for the column is cut off with an ellipsis, and the full text shows in the tooltip. |
| Icon colour | **The maker chooses on each form** with an **Icon style** property: *Match text colour* (the default), drawn as a CSS mask filled with the text colour so it follows hover and dark mode, or *Original colours*, drawn as an image. **The SVG is never inlined into the page**, so script in an SVG file can never run (§5.5). |
| Editing | **Display + edit toggle.** When the field is editable, a small edit button switches to a text box. Enter or leaving the box saves, Escape cancels. When the URL is empty and the field is editable, the text box shows straight away. |
| Empty URL | A **muted "—"**, like the standard control on a read-only form (or the text box, when the field is editable). |
| Open in | An **Open in** property: *New tab* (default) or *Same tab*. |
| Read-only forms | The link still works on read-only and inactive records. Only the edit button is hidden. |
| Allowed URL schemes | **Web:** `http` and `https`. **Apps:** `mailto`, `tel`, the Office schemes `ms-word`, `ms-excel` and `ms-powerpoint`, and Teams `msteams`. A value without a scheme is treated as `https://` + value. App-relative paths (`/main.aspx…`) aren't allowed. Anything else (for example `javascript:`, `data:`, `file:`) is shown as plain text, not a link, with one `console.warn`. |

---

## 3. Platform facts

Each fact is marked as documented on Microsoft Learn **[D]**, proved by an earlier spike in this repo **[R]**, inferred **[I]**, or **VERIFY**. (There is no VERIFY L-4: L-3 covers all the CSS checks.)

- **URL column type** **[D]**: the manifest type is `SingleLine.URL` ([property element](https://learn.microsoft.com/power-apps/developer/component-framework/manifest-schema-reference/property)).
- **Input properties bound to a column** **[D]**: in the form designer, an input property can take a **static value** or be **bound to a table column**. That's how one *Display text* property covers both sources. ChoiceCounts relies on the same pattern for its `recordId` (its VERIFY C-1).
  - **VERIFY L-1**: the form designer offers *Bind to table column* for a `SingleLine.Text` input on a URL field control. Bound values arrive in `updateView` and change when the bound column changes on the form (typed, business rule, script). Check whether the bound column has to be on the form as well. Check what a bound input reports when the user can't read the column under field security. Find how `index.ts` can tell a *Display text* bound to a column from a static or unset one (for example `attributes.LogicalName` on the bound property), so the "no text configured" warning (§5.1) isn't logged for a blank column. The contract's `RawProperties.displayTextBound` carries the answer.
- **Reading a web resource** **[R]**: `context.webAPI.retrieveMultipleRecords("webresource", …)` works from a PCF control, and the Basic User role has `prvReadWebResource` at Global depth (GridFormatter `docs/decisions.md` V10). `content` is Base64 of the file's bytes (GridFormatter's `engine/webResource.ts`).
  - **VERIFY L-2**: the same query returns Style Sheet (CSS, `webresourcetype` 2) and Vector format (SVG, `webresourcetype` 11) resources. Check whether it returns the published content or the latest saved, unpublished content.
- **Web resource types** **[D]**: 2 = Style Sheet (CSS), 11 = Vector format (SVG) ([WebResource table](https://learn.microsoft.com/power-apps/developer/data-platform/reference/entities/webresource)).
- **References by name aren't solution dependencies** **[D]**: Dataverse doesn't track references between web resources that are made in code ([CSS web resources](https://learn.microsoft.com/dynamics365/customerengagement/on-premises/developer/css-web-resources)). The control's properties hold names as text, so importing a project solution without its web resources succeeds, and the control falls back (§5.7).
- **Content Security Policy** **[D]** ([CSP](https://learn.microsoft.com/power-platform/admin/content-security-policy)):
  - Default model-driven policy: `style-src * 'unsafe-inline' blob:`. `img-src` isn't restricted.
  - Strict CSP: `style-src 'self' 'unsafe-inline' blob: <platform>` and `img-src 'self' blob: data: <platform>`.
  - So an injected `<style>` element, inline `style` attributes, and `data:` URIs for images and CSS masks are all allowed under both. **VERIFY L-3** with strict CSP enforced in dev.
- **SVG icons** **[D]**: Microsoft recommends SVG web resources that use `currentColor` and have `width`, `height` and `viewBox` set ([image web resources](https://learn.microsoft.com/power-apps/developer/model-driven-apps/image-web-resources)). An SVG loaded through `<img>` or a CSS `mask-image` never runs scripts **[I]** (browser behaviour).
- **Default styles from the manifest** **[D]**: a `<css>` resource in the manifest is loaded with the control. The control's defaults ship that way, not from a web resource.
- **Fluent theme tokens** **[R]**: Fluent 9 `tokens` resolve to CSS variables that the model-driven app's theme provides. RagChoice and ChoiceCounts use them inside virtual controls.
  - **VERIFY L-3**: the same `var(--colorBrandForeground1)` style variables resolve inside a plain CSS file loaded through the manifest.
- **CSS scoping** **[I]**: `@layer` and `@scope` are supported in current Edge, Chrome, Safari and Firefox.
  - **VERIFY L-3**: both work in every browser the model-driven app supports, and in the iOS and Android apps.
  - **VERIFY L-3**: how a stylesheet can tell that the model-driven app is in dark mode: `color-scheme` (so `light-dark()` works), or a theme attribute or class on an ancestor. The example stylesheets depend on it (§7.4).
- **Opening links** **[D]**: `context.navigation.openUrl(url)` is the documented way for a control to open a URL.
  - **VERIFY L-5**: a native `<a href target="_blank" rel="noopener noreferrer">` opens a new tab on the web and opens the URL from the iOS and Android apps.
  - **VERIFY L-5**: *Same tab* navigates the main window, and what happens with unsaved changes on the form.
  - **VERIFY L-5**: the Office (`ms-word`, `ms-excel`, `ms-powerpoint`) and Teams (`msteams`) schemes open the desktop apps from Edge and Chrome, and from the iOS and Android apps. Record any "Open this app?" prompt the browser shows.
  - If a native anchor fails anywhere, the click handler calls `context.navigation.openUrl` on that client instead. Keep the `href` either way, so copy-link and middle-click still work.
- **Writing the value** **[D]**: a field control returns the new value from `getOutputs()` after `notifyOutputChanged()`. The form owns required-level checks, dirty state and save.
  - **VERIFY L-6**: the form marks the record dirty and saves the value.
  - **VERIFY L-6**: a business rule that locks the field updates `context.mode.isControlDisabled` while the form is open.
- **Form designer preview** **[R]**: ChoiceCounts shows "Error loading control" in the designer preview (issue #72). The preview may not offer `webAPI`.
  - **VERIFY L-7**: LinkButton renders in the preview, falling back to no CSS and no icon if web resources can't be read there.

---

## 4. Manifest

`control-type="virtual"`, platform libraries React `16.14.0` and Fluent `9.46.2` (exact npm pin, per `CLAUDE.md`), `<uses-feature name="WebAPI" required="true" />`, `external-service-usage` disabled, and a `<css path="LinkButton.css" order="1" />` resource for the defaults (§5.6). No apostrophes in `*-key` attributes.

| Property | Usage / type | Required | Default | Purpose |
|---|---|---|---|---|
| `url` | bound, `SingleLine.URL` | yes | — | The URL column. Read on every `updateView`; written only by the edit box. |
| `displayText` | input, `SingleLine.Text` | no | — | The text to show. The maker binds it to a text column, or types a static value. |
| `fallbackText` | input, `SingleLine.Text` | no | — | Static text used when `displayText` is empty, for example when the bound text column is blank. |
| `displayAs` | input, `Enum` | no | `0` | `0` *Link*, `1` *Button*. |
| `openIn` | input, `Enum` | no | `0` | `0` *New tab*, `1` *Same tab*. |
| `cssWebResource` | input, `SingleLine.Text` | no | — | Full name of a Style Sheet (CSS) web resource, e.g. `wbsuper_LinkButton.styles.css`. |
| `styleClass` | input, `SingleLine.Text` | no | — | One or more extra CSS class names added to the control's root, so one stylesheet can hold several looks (e.g. `primary`, `subtle`). |
| `iconWebResource` | input, `SingleLine.Text` | no | — | Full name of a Vector format (SVG) web resource, e.g. `wbsuper_icon.external.svg`. |
| `iconStyle` | input, `Enum` | no | `0` | `0` *Match text colour* (CSS mask), `1` *Original colours* (image). |

Suggested `display-name-key` and `description-key` values (no apostrophes):

| Property | Display name | Description |
|---|---|---|
| `url` | URL | The URL column to show as a link or button |
| `displayText` | Display text | Text to show. Bind to a text column or type a static value. Blank shows the fallback text. |
| `fallbackText` | Fallback text | Text to show when Display text is blank. If both are blank, the control shows a dash. |
| `displayAs` | Display as | Show the URL as a link or as a button |
| `openIn` | Open in | Open web links in a new tab or in the same tab |
| `cssWebResource` | CSS web resource | Full name of a Style Sheet (CSS) web resource that styles the control. Optional. |
| `styleClass` | Style class | Extra CSS class names for the control, separated by spaces. Optional. |
| `iconWebResource` | Icon web resource | Full name of a Vector format (SVG) web resource shown after the text. Optional. |
| `iconStyle` | Icon style | Match text colour draws a one-colour icon in the text colour. Original colours draws the SVG as it is. |

Validation, all in pure functions and all fail-soft (skip the setting with one `console.warn`, never throw):

- **Web resource names:** `^[A-Za-z][A-Za-z0-9]*_[A-Za-z0-9_.\/-]{1,250}$`. That requires a publisher prefix of any value (ADR-0005), and excludes quotes, so the name is safe in an OData string. Leading and trailing spaces are trimmed.
- **`styleClass`:** split on whitespace, and keep each token that matches `^-?[_A-Za-z][_A-Za-z0-9-]*$`, without duplicates (case-sensitive). Each invalid token gets its own warning.
- **Enums:** only `0`, `1`, `"0"` and `"1"` are accepted. Anything else, unset included, falls back to the default with a warning (amendment, 14 Dec 2026).

---

## 5. Behaviour

### 5.1 Resolving what to show (pure function)

Input: the URL raw value and its `security`, `displayText`, `fallbackText`, `displayAs`, `openIn`, `isControlDisabled`, and whether the user is editing. Output: one of the states in §5.8.

1. **URL not readable** (`url.security.readable === false`): show `***`, no link, no edit button.
2. **URL empty** (null or whitespace): show a muted `—`, or the edit box if the field is editable (§5.3).
3. **Normalise the URL** (`logic/url.ts`):
   - Trim it.
   - If what's left contains a tab, a line break, any other whitespace except the plain space (U+0020, e.g. U+00A0), a control character (C0, DEL or C1, U+0080 to U+009F, which includes the NEL line break), or an invisible character, the state is **unsafe**. "Invisible" means Unicode's *Default_Ignorable_Code_Point* set: zero-width characters, bidirectional marks and controls such as the right-to-left override, the soft hyphen, variation selectors, Hangul fillers, tag characters and a BOM inside the value (amendments N-4 and N-14, 14 Dec 2026). A BOM at either end is trimmed off like a space (N-13). Plain spaces are allowed, as in `tel:+61 3 9600 4000`, a `mailto:` subject or an Office link to `My Doc.docx` (amendment, 14 Dec 2026). A space can't hide a scheme, because a scheme can't contain one.
   - If it starts with a single `/` (and not `//`), it's an app-relative path, which isn't allowed: the state is **unsafe**.
   - If it starts with `//`, prefix `https:`.
   - If it has no scheme (no match for `^[A-Za-z][A-Za-z0-9+.-]*:`), prefix `https://`. So `www.example.com:8080/x` reads as the scheme `www.example.com:` and is refused, and a bare `someone@example.com` becomes a web link to `example.com` with a user name; neither is special-cased.
   - Parse it with `new URL()`. If that throws, or the scheme isn't on the allow-list, the state is **unsafe**: show the stored text, trimmed, as plain text, with no link and one `console.warn`. The edit button still shows when the field is editable.
   - **The allow-list**, compared case-insensitively:
     - `http` and `https`: **web** links.
     - `mailto`, `tel` and `msteams`: **app** links.
     - `ms-word`, `ms-excel` and `ms-powerpoint`: **app** links, but only if the document address they carry is itself `http` or `https`. These Office URI schemes take the form `ms-word:ofe|u|https://…` (open for editing), `ms-word:ofv|u|https://…` (open read-only), or the short form `ms-word:https://…`. The command and its `|u|` are accepted in any case (`OFE|U|…`). The carried address mustn't contain `|`, which Office reads as a parameter separator (a `|s|` save folder would be a second, unchecked address); a real address encodes it as `%7C`. So `ms-word:ofe|u|javascript:…` is **unsafe**. The `nft` command (new document from a template, `ms-word:nft|u|<template>|s|<save folder>`) isn't accepted and shows as plain text (amendment, 14 Dec 2026, from fault seeding).
   - **The `href` is the browser-normalised address,** `new URL(<value with any prefix>).href`: scheme lower-cased, host in punycode, spaces in a web address percent-encoded (amendment, 14 Dec 2026). So the address rendered is exactly the one that was checked. For an Office link, the carried address must be `http` or `https` both before and after normalising.
   - The stored value is never changed by normalising. Only the `href` uses the normalised form.
4. **Display text:** the first non-blank of `displayText` (trimmed) and `fallbackText` (trimmed). A `displayText` bound to a column the user can't read counts as blank (VERIFY L-1).
   - **If both are blank, the state is no text:** show a muted `—` and no link, even though the URL has a value. The edit button still shows when the field is editable, so the URL can still be changed.
   - Log one `console.warn` only when **neither property is set at all** on the form, which is a maker mistake. A bound text column that's blank on this record is normal data, so it isn't logged.
5. **Tooltip:** the anchor's `title` is the normalised `href`, so users can see where it goes before selecting it. When the text is cut off (§5.6), the tooltip shows the full display text, then the `href` on a new line.

### 5.2 Display

- Render a native `<a>` with the normalised `href` in both modes. The *Button* mode only changes the class and the default styles. Keep it a link for assistive technology, because it navigates: `role="button"` would be wrong.
- **New tab:** `target="_blank" rel="noopener noreferrer"`, plus visually hidden text " (opens in a new tab)" inside the anchor, so screen readers announce it.
- **Same tab:** no `target`, and `rel="noreferrer"`.
- **Order:** in the DOM the text comes first, then the icon, so the icon is always on the right. In *Button* mode both are inside the `<a>`.
- **Icon:** `aria-hidden="true"` and empty `alt`, because the text names the link. When an icon is configured, reserve its box while it loads, so the text doesn't shift when it arrives.
- The link renders straight away, before the CSS or icon have loaded. Loading them never delays or blocks the link.
- **App links** (`mailto`, `tel`, Office and Teams schemes) never get `target="_blank"` or the " (opens in a new tab)" text, whatever *Open in* says. They hand off to another app, and a blank tab would be left behind. *Open in* applies only to web links.

### 5.3 Editing

- **The edit button shows only when** the field is editable: `!context.mode.isControlDisabled` and `url.security.editable !== false`. It's a Fluent subtle icon `Button` with `aria-label="Edit URL"`, after the link. Draw the pencil as inline SVG, as ChoiceCounts draws its refresh icon. Don't add `@fluentui/react-icons`.
- **Edit mode** replaces the link with a Fluent `Field` and an `Input` (`type="url"`), focused, containing the stored value. Set `maxLength` from `url.attributes.MaxLength`.
- **Enter or blur saves:**
  - A blank value saves `null`. The form enforces the column's required level, not the control.
  - Otherwise validate with the §5.1 rules. If it's unsafe or doesn't parse, show the Field's error message ("Enter a web address, or a mailto, tel, Office or Teams link"), stay in edit mode, and don't save. If it's longer than the column's `MaxLength`, the message is "This web address is too long".
  - If it's valid and differs from the stored value, store the **trimmed text as typed** (not normalised) and call `notifyOutputChanged()`. Either way, leave edit mode. After Enter, move focus back to the edit button; after a blur, focus stays where the user moved it.
- **Escape cancels:** discard the draft, leave edit mode, and move focus back to the edit button. In the empty, editable state below, Escape clears what was typed.
- **Empty and editable:** show the `Input` straight away, with no link and no edit button. This matches the standard control on an empty, editable field.
- **Value changes from elsewhere while editing** (business rule, script): keep the user's draft. The new value shows if the user cancels.
- **Becomes read-only while editing** (business rule lock): leave edit mode and discard the draft.

### 5.4 Syncing with the form

- Read `url.raw`, `displayText` and the other properties in every `updateView`, because values change through business rules, scripts and refreshes.
- Call `notifyOutputChanged()` only for a save the user makes in §5.3.
- `getOutputs()` returns `{ url: <saved value or undefined> }`.

### 5.5 Web resources: loading the CSS and the icon

All in `logic/webResource.ts` (pure, testable) and a small store (`data.ts`) with a module-scope cache:

- **The query** for each name: `retrieveMultipleRecords("webresource", "?$select=name,webresourcetype,content&$filter=name eq '<name>'&$top=2")`. The name is validated first (§4), so it contains no quotes.
- **One request per name per page:** cache the promise in a module-scope `Map` keyed by the lower-cased name. Several LinkButtons on one form, or one stylesheet used by several of them, make one request. Use a timeout, as GridFormatter's `withTimeout` does.
- **Checks before use, each failing soft with one `console.warn` naming the web resource:**
  - Exactly one row is returned.
  - A row that isn't an object (a broken host or proxy, never real Dataverse) is **not found** (amendment N-11, 14 Dec 2026).
  - `webresourcetype` is the number 2 for the CSS and 11 for the icon, as the Web API returns it; a string such as `"2"` is rejected (amendment, 14 Dec 2026). A PNG or a JavaScript file named in the wrong property is rejected.
  - The content is non-empty and at most 100 KB once decoded.
  - An SVG's decoded text begins with an `<svg` element. Before it, it may have a BOM, whitespace, an XML declaration, comments and a DOCTYPE, which design tools often write.
- **Decoding:** Base64 to UTF-8, dropping a BOM, as GridFormatter does. **Move GridFormatter's decoder into `@wb-pcf/shared`** (with its 100% coverage) rather than copying it.
- **Icon, Match text colour:** a `<span class="linkbutton__icon linkbutton__icon--mask">` whose inline style is `mask-image: url("data:image/svg+xml;base64,<content>")` (and `-webkit-mask-image`). The defaults in `LinkButton.css` set `background-color: currentColor` and a centred, `contain`-sized, non-repeating mask, so a project can override them. Base64 content goes into the data URI with any whitespace removed (amendment, 14 Dec 2026), so it's clean inside CSS `url()` and `<img src>`; nothing is decoded for drawing.
- **Icon, Original colours:** an `<img class="linkbutton__icon linkbutton__icon--image" src="data:image/svg+xml;base64,<content>" alt="" aria-hidden="true">`.
- **Never** put SVG markup into the DOM (`dangerouslySetInnerHTML`, `innerHTML`, `<object>`, `<embed>` or `<iframe>`). An `<img>` or a mask never runs script in the file, so no sanitiser or new package is needed.

### 5.6 Styling: defaults, the project's CSS, and the class contract

- **Width follows the content** (product owner, 14 Dec 2026). This is CSS, not JavaScript: no measuring the text, no `ResizeObserver`, nothing to recalculate when the text, font, zoom or theme changes.
  - The root is `display: inline-flex; align-items: center; max-width: 100%; min-width: 0`, so it hugs its content inside the full-width field cell instead of stretching across it.
  - The anchor is `inline-flex` too, with a `gap` between the text and the icon. *Button* mode sets `min-width: 0`, overriding Fluent's 96px minimum button width, so a short label gives a short button. Padding and the icon are added to the text's width.
  - Text that doesn't fit the column stays on one line and is cut off with an ellipsis (`overflow: hidden; text-overflow: ellipsis; white-space: nowrap` on `linkbutton__text`). The icon has `flex: none` and is never squeezed. The tooltip shows the full text (§5.1).
  - The edit button sits right after the link, not at the far edge of the column. In edit mode the `Input` takes the full width of the field, as the standard control's does.
  - Projects can set a fixed or minimum width in their CSS (for example `:scope.wide .linkbutton__anchor { min-width: 200px; }`). That's an override, not the default.
  - Detecting truncation for the tooltip (`scrollWidth > clientWidth`) is the one measurement the control makes. Do it when the pointer enters the link or it receives focus, not on render.
- **Defaults** ship in the manifest's `LinkButton.css`, wrapped in `@layer linkbutton-defaults { … }` and using Fluent CSS variables, for example `var(--colorBrandForegroundLink)` and `var(--colorNeutralStroke1)`. Because the project's CSS isn't in a layer, **any rule in it beats the defaults, whatever its specificity, with no `!important`**.
  - *Link* defaults: the Fluent link colours, an underline on hover (focus shows the focus outline), and the icon at `1em`, to the right of the text.
  - *Button* defaults: the Fluent secondary button look, with neutral background and border, medium radius, the Fluent button padding and minimum height, and hover, pressed and focus states.
  - A visible focus outline in both modes, from Fluent's stroke tokens.
- **The project's CSS** is injected once per web resource name into `document.head` as `<style data-linkbutton-css="<name>">`, and stays for the page's life. It isn't removed when a control is destroyed, because other instances may share it.
  - **Scoping:** the control wraps the file's text in `@scope (.linkbutton) { … }`, so a careless rule such as `a { color: red }` can't restyle the rest of the form.
  - **Reading the CSS** follows the CSS tokenizer (amendment N-1, 14 Dec 2026): a backslash escapes the next character inside and outside strings, so `\}` isn't a brace and `\;` doesn't end a rule; an unescaped line break (LF, CR or form feed) ends a string; at-rule names are decoded, so `@\69mport` is `@import`; an unquoted `url(…)` is one token up to its first unescaped `)`, so braces, quotes and `/*` inside it aren't structure (amendment, 14 Dec 2026, from the documentation review). A backslash before a line break isn't an escape: inside a string it continues the string, and outside one it's a plain backslash (N-9).
  - **Unmatched `}`:** a closing brace outside strings and comments that closes nothing is removed, so a stray `}` can't close `@scope` early and let later rules style the whole form (amendment, 14 Dec 2026).
  - **`@import`:** every `@import` rule is removed, with a warning, so a stylesheet can't pull in other files. A rule runs to its `;`, or to the end of a `{…}` block that comes first, as CSS reads it. Amendments of 14 Dec 2026:
    - A `{…}` block that never closes takes the rest of the file with it (N-5), as the browser would.
    - A stray `}` ends the rule, and is then removed as unmatched, so `@import url(x) } .b{}` keeps `.b{}` (N-7).
    - An `@import` inside a block is removed and counted too (N-6).
    - The text `@import` inside comments, strings and unquoted `url(…)` is removed as well (N-2), and counted.
    - Removal repeats until no `@import` text is left, even where removing one piece joins the text around it into a new `@import` (N-8). It repeats until a pass changes nothing, so removing a stray `}` can't join two words into a new token either (`a}url(` would become `aurl(`).
    - A comment that opens inside an `@import` and never closes is part of it, so the `@import` runs to the end of the file (N-10).
    - A backslash before a line break isn't an escape (N-1), so `@imp\` + line break + `ort …` is the harmless `@imp` to a browser and is kept as written (N-9).
    - An at-rule whose name only starts with "import", such as `@imports` or `@import-foo`, isn't an `@import`: a browser ignores it, so it's kept as written (N-12).
    - `@import` text inside a removed `@import` rule goes with the rule and isn't counted again: `@import "@import";` counts one (N-15).
  - **Unsupported at-rules:** if VERIFY L-3 shows that `@scope` breaks at-rules such as `@keyframes` or `@font-face`, document that they aren't supported. Don't parse the CSS beyond the tokenizer-level reading described above.
- **The class contract** is the public interface for project stylesheets. Document it in the user guide's class reference, linked from the README, and keep it stable. Renaming a class is a breaking change (major version).

| Class | On | When |
|---|---|---|
| `linkbutton` | root `<span>` | always |
| `linkbutton--link` / `linkbutton--button` | root | the *Display as* mode |
| `linkbutton--has-icon` | root | when an icon is configured, unless it failed to load |
| `linkbutton--editing` | root | whenever the edit box is shown (edit mode, or an empty, editable field) |
| *each `styleClass` token* | root | when set |
| `linkbutton__anchor` | `<a>` | a link is shown |
| `linkbutton__text` | `<span>` inside the anchor | a link is shown |
| `linkbutton__icon` + `linkbutton__icon--mask` / `--image` | icon element | `linkbutton__icon` alone on the placeholder while loading; with `--mask` / `--image` once loaded |
| `linkbutton__plain` | `<span>` | unsafe URL shown as text |
| `linkbutton__empty` | `<span>` | empty URL or no text (`—`), or unreadable (`***`) |
| `linkbutton__edit` | edit `Button` | the field is editable and the edit box isn't shown |
| `linkbutton__input` | edit `Field` | in edit mode |

Class names don't use `wb_`, so `check:controls` passes (ADR-0005).

- **Variants** are written with `:scope`, for example:

```css
/* wbsuper_LinkButton.styles.css (in the supsmsftracker solution) */
:scope.linkbutton--button .linkbutton__anchor {
  background: #00447c;
  color: #fff;
  border-radius: 4px;
}
:scope.subtle .linkbutton__anchor { background: transparent; color: #00447c; }
.linkbutton__icon { width: 14px; height: 14px; }
```

- **Fluent pieces in edit mode:** the edit `Button` and `Input` are Fluent components styled by Griffel. Project CSS may target their `linkbutton__*` classes, but the README says only layout properties are supported there.
- **Dark mode:** the defaults follow the theme. Colours a project hard-codes don't adapt, so the configuration guide tells projects to use the Fluent CSS variables, or to check their colours in dark mode with at least 4.5:1 contrast.

### 5.7 Failure handling (fail soft)

| Problem | Result |
|---|---|
| CSS web resource name invalid, not found, ambiguous, wrong type, empty, not decodable, too big, request failed or timed out (10 s) | Defaults only; one `console.warn` naming the web resource |
| Icon web resource name invalid, not found, ambiguous, wrong type, empty, not decodable, not an SVG, too big, request failed or timed out (10 s) | No icon (the reserved space collapses); one `console.warn` |
| `webAPI` unavailable (designer preview, offline) | No CSS and no icon; the link still works; one `console.warn` per web resource |
| Unsafe or unparseable URL | Plain text, no link; one `console.warn` |
| Invalid `styleClass` token or unknown enum value | That setting skipped or defaulted; one `console.warn` |

At most one warning per cause per web resource per page. Never throw into the host.

### 5.8 States

| State | Display |
|---|---|
| Ready, link | `<a>` with text, optional icon, optional edit button |
| Ready, button | The same `<a>` styled as a button |
| Empty, read-only | Muted `—` |
| Empty, editable | Fluent `Input`, empty |
| Editing | Fluent `Field` + `Input`, error message when the value is invalid |
| No text (URL set, both text properties blank) | Muted `—`; edit button when editable |
| Not readable | `***` |
| Unsafe URL | The stored text, trimmed, as plain text; edit button when editable |

---

## 6. Accessibility

- The anchor's accessible name is the display text, plus " (opens in a new tab)" for web links that open in a new tab. Icons are decorative (`aria-hidden`).
- Both modes are reachable with Tab, and open with Enter, as a native link does. A link styled as a button doesn't open with Space, which is correct for a link.
- The focus outline is always visible and isn't removed by the defaults. The README tells projects not to remove it.
- Text keeps at least 4.5:1 contrast in the defaults, in light and dark mode.
- The edit button has `aria-label="Edit URL"`. The input has `aria-label="URL"`, and its error is announced through Fluent `Field`.

---

## 7. Code layout and testing

### 7.1 Layout

```
controls/LinkButton/
├── LinkButton/
│   ├── ControlManifest.Input.xml
│   ├── index.ts                 # PCF lifecycle only
│   ├── LinkButtonControl.tsx    # state, editing, focus
│   ├── LinkButtonView.tsx       # rendering
│   ├── LinkButton.css           # defaults in @layer linkbutton-defaults
│   ├── styles.ts                # injects project CSS once per name (module-scope)
│   ├── data.ts                  # web resource store (module-scope cache)        [contract]
│   └── logic/
│       ├── types.ts             # shared types                                   [contract]
│       ├── config.ts            # property parsing and validation                [contract]
│       ├── url.ts               # normalise, classify, validate edits            [contract]
│       ├── display.ts           # state resolution (§5.1, §5.8)                   [contract]
│       ├── webResource.ts       # query, checks, SVG sniff                       [contract]
│       ├── stylesheet.ts        # @import strip, @scope wrap                     [contract]
│       └── warnings.ts          # one console.warn per cause per page            [contract]
├── tests/
├── examples/
│   ├── linkbutton.link.example.css    # required deliverable (§7.4)
│   ├── linkbutton.button.example.css  # required deliverable (§7.4)
│   └── icon.external.example.svg      # required: external-link icon, currentColor, 16×16 viewBox (§8)
├── docs/requirements.md         # this file
├── docs/test-plan.md            # the independent test plan (§7.5)
├── docs/user-guide.md           # §7.6
├── docs/runbook.md              # §7.6
├── docs/decisions.md            # VERIFY outcomes and dev test results
├── README.md
└── solution/                    # WBLinkButton
```

### 7.2 Jest (pure logic, high coverage)

- **`url.ts`:**
  - Allowed: `http`, `https`, `mailto`, `tel`, `msteams`, protocol-relative `//…`, and a bare `www.example.com`.
  - Office schemes, in both the long and short forms (`ms-word:ofe|u|https://…`, `ms-excel:https://…`). Rejected when the carried address isn't `http` or `https`.
  - Scheme case: `HTTPS:` and `MS-WORD:` are allowed.
  - Rejected: app-relative `/…`.
  - Rejected: `javascript:` (including mixed case, leading whitespace and encoded forms), `data:`, `vbscript:`, `file:`.
  - Unparseable values, and tabs, line breaks, other non-space whitespace and control characters inside a URL. Plain spaces are accepted.
  - A typed value is stored as typed, and only the `href` is normalised.
- **`display.ts`:**
  - Every §5.8 state.
  - The text fallback order, the tooltip rule, and `***` when the URL isn't readable.
  - The edit button follows `urlEditable` (which `index.ts` works out from `isControlDisabled` and `security.editable`).
  - No `target` for app links (`mailto`, `tel`, Office and Teams), whatever *Open in* says.
  - The no-text state: a dash and no link when both text properties are blank.
- **`config.ts`:**
  - Web resource names, with and without a prefix, and with quotes, spaces and too much length.
  - `styleClass` tokens and enum defaults.
  - The no-text warning only when *Display text* isn't bound and both text properties are blank.
- **`webResource.ts`:**
  - Type checks (2 and 11), zero or two rows, the size limit, the SVG sniff with a BOM and an XML declaration, and Base64 decoding (through `@wb-pcf/shared`).
- **`stylesheet.ts`:**
  - `@import` removal.
  - The `@scope` wrapper.
  - `}` in strings, comments and unquoted `url(…)` is kept and not counted; unmatched `}` outside them are removed.
- **The example stylesheets (§7.4):** a test reads both files from `examples/` and checks the following:
  - Each passes through `stylesheet.ts` unchanged apart from the `@scope` wrapper. That means no `@import`.
  - Each is under the 100 KB limit.
  - Each uses only class names from the §5.6 contract (any `.linkbutton…` class or a documented variant class).
  - Neither contains `!important`.

### 7.3 Dev test matrix (record in `docs/decisions.md`, with screenshots in light and dark mode)

| Case | Expected |
|---|---|
| Link mode, text bound to a text column (the SMSF Matter placement: `wbsuper_imanageurl` with `wbsuper_imanageworkspacename`, §8) | Text from the column; changes when the column changes on the form |
| Bound text column blank, fallback set | Fallback text shown |
| No display text or fallback, URL set | Muted `—`, no link; edit button on an editable form |
| Button mode, no CSS | Fluent secondary-button look |
| Project CSS overrides colours, padding and icon size | CSS wins over the defaults without `!important` |
| `linkbutton.link.example.css` pasted unchanged into a web resource, Link mode, with and without `styleClass="subtle"` | Looks as the file's comments describe in light and dark mode; all states (hover, focus, visited) work |
| `linkbutton.button.example.css` pasted unchanged into a web resource, Button mode, with and without `styleClass="primary"` | Looks as the file's comments describe in light and dark mode; all states (hover, pressed, focus) work |
| Both example files combined into one web resource, one Link and one Button on the same form | Each control styled by its own rules; no clashes |
| CSS rule `a { color: red }` in the project file | Only LinkButton links change; the rest of the form doesn't |
| Two `styleClass` variants on one form, one stylesheet | Each looks right; one request for the stylesheet |
| Icon, Match text colour | Icon follows the text colour on hover and in dark mode |
| Icon, Original colours with a multi-colour SVG | Colours kept |
| SVG containing `<script>` and `onload` | Icon draws (or not); no script runs |
| Icon in link and button modes | Icon to the right of the text, inside the button in Button mode |
| Short text, long text, text longer than the column | Width follows the text; long text cut off with an ellipsis and shown in full in the tooltip |
| Text changes on the form (bound text column edited) | Width updates with no reload |
| New tab; same tab | Opens as set; same tab with unsaved changes behaves as recorded in L-5 |
| `mailto:` and `tel:` values | Open the mail or phone app; no new tab |
| `ms-word:ofe\|u\|https://…` (a SharePoint document), `ms-excel:` and `ms-powerpoint:` values | Open in desktop Office; no blank tab left behind (record any browser prompt in L-5) |
| `msteams:` value | Opens the Teams app |
| `/main.aspx?…` value | Plain text, no link, one warning |
| `javascript:alert(1)` stored by import or the Web API | Plain text, no link, one warning |
| Edit: valid URL, Enter | Saved; form dirty; focus back on the edit button |
| Edit: invalid value | Error shown; nothing saved |
| Edit: Escape | Draft discarded |
| Empty URL on an editable form; on a read-only form | Input shown; `—` shown |
| Inactive record, business-rule lock, field security (no read, read-only) | Link works and no edit; link works and no edit; `***` |
| Web resource missing, wrong type, or deleted after setup | Link still works; one warning |
| Basic user role (least-privileged project role) | CSS and icon load |
| Strict CSP enforced in dev | CSS and icon still load |
| Form designer preview | Renders, without failing |
| iOS and Android apps | Link opens; never crashes |
| Several LinkButtons on one form | One request per web resource name |

### 7.4 Required deliverable: two example stylesheets

**The agent that builds the control must also create two example CSS files** in `controls/LinkButton/examples/`: one that styles the *Link* mode and one that styles the *Button* mode. They're what a project copies into its own CSS web resource, so they're part of the control's definition of done, not optional extras.

| File | Styles | Use with |
|---|---|---|
| `linkbutton.link.example.css` | *Display as* = *Link* | `cssWebResource` set to a copy of this file, e.g. `wbsuper_LinkButton.link.css` |
| `linkbutton.button.example.css` | *Display as* = *Button* | `cssWebResource` set to a copy of this file, e.g. `wbsuper_LinkButton.button.css` |

Each file must:

- **Be paste-ready.** A maker pastes it unchanged into a new Style Sheet (CSS) web resource, sets the property, and it works. It contains no `@import`, no `!important` and no hard-coded publisher prefix (`wb_`, `wbsuper_`) (ADR-0005).
- **Target only the §5.6 class contract,** scoped to its own mode (`:scope.linkbutton--link …` or `:scope.linkbutton--button …`). That way the two files can be combined into one web resource without clashing.
- **Use William Buck brand colours** (product owner, 14 Dec 2026).
  - **Where the values come from:** sampled from the logo the product owner supplied (`#0167B1`, `#FEB941`), then confirmed on 14 Dec 2026 against the stylesheets of williambuck.com, which give the exact values below.
    - The site uses `#0067B1` for link text, and the near-identical `#0068B3` for headings.
    - It uses `#FFB941` for its gold accent (for example the 10px gold border under page titles).
    - It uses `#4B98DB` as a lighter blue for its buttons.
    - It defines no hover colours, so the hover and pressed shades are derived from the blue.
  - **Contrast** is WCAG 2, against white and against Fluent's dark-theme background `#292929`.

  | Custom property | Value | Source | Use | Contrast |
  |---|---|---|---|---|
  | `--linkbutton-brand` | `#0067B1` (William Buck blue) | williambuck.com link colour; logo wordmark | button fill; link text in light mode | white on it 5.87:1; on white 5.87:1 ✓ |
  | `--linkbutton-brand-hover` | `#00528E` | derived: blue + 20% black | button hover; link hover text | white on it 8.1:1 ✓ |
  | `--linkbutton-brand-pressed` | `#004373` | derived: blue + 35% black | button pressed | white on it 10.2:1 ✓ |
  | `--linkbutton-brand-dark` | `#4B98DB` (William Buck light blue) | williambuck.com button colour | link text, and the outline button's text and border, in dark mode | on `#292929` 4.72:1 ✓ (the blue itself is only 2.48:1 ✗) |
  | `--linkbutton-accent` | `#FFB941` (William Buck gold) | williambuck.com accent; logo underline | decorative accent only | on white 1.71:1 ✗ as text; on the blue 3.43:1; dark text `#242424` on it 9.07:1 |

  - Declare these once at the top of each file as custom properties on the root, e.g. `:scope.linkbutton--link { --linkbutton-brand: #0067B1; … }`, so a project changes one place to rebrand.
  - **Gold is decoration, never text on a light background,** and never the only sign of hover or focus there (1.71:1).
  - **Don't copy the website's button.** It puts white text on the light blue `#4B98DB`, which is only 3.08:1 and fails 4.5:1. The example button uses the darker brand blue `#0067B1` instead. The light blue is used only for text and borders on the dark background, where it passes. Uses that work: an underline on the link that echoes the logo, shown on hover alongside the colour change; a bottom accent bar on the blue button (3.43:1 against the blue); or dark text on a gold fill for a variant.
  - Suggested looks:
    - **Link:** blue text, a gold underline on hover, and the text darkening to `--linkbutton-brand-hover`.
    - **Button:** a blue fill with white text and a gold bottom border, darker blue on hover and pressed.
    - The `primary` variant (§7.4) is that button. The default button in the file is an outline: white or neutral background, a blue border and blue text.
  - Use Fluent CSS variables for everything that isn't a brand colour (neutral backgrounds, strokes, focus outline), so the rest follows the app's theme.
  - **Dark mode:** the blue fails as link text on the dark background (2.48:1), so link text switches to `--linkbutton-brand-dark` (`#4B98DB`) there. The `primary` button's white-on-blue passes in both modes and doesn't change. The outline button's text and border switch to `--linkbutton-brand-dark`. How the CSS knows the app is in dark mode is **VERIFY L-3**:
    - Preferred: the app sets `color-scheme: dark`, so `color: light-dark(var(--linkbutton-brand), var(--linkbutton-brand-dark))` works.
    - Otherwise, a theme marker on an ancestor element.
    - Don't use `prefers-color-scheme`. The app's dark mode setting needn't match the operating system's.
    - If there's no reliable signal, the link example uses `var(--colorBrandForegroundLink)` in place of the brand blue, and the README says why.
  - Every text colour meets 4.5:1 contrast against its background, in light and dark mode. That includes white text on the brand-filled button.
- **Keep content-driven width (§5.6).** No fixed `width` on the anchor. Long text still truncates with an ellipsis.
- **Keep the icon on the right (§2),** and size it, for example `1em` for the link and `16px` in the button, with a `gap` between text and icon.
- **Style every interaction state:** rest, `:hover`, `:active`, `:focus-visible` (a visible outline that's never removed) and, for the link only, `:visited`.
- **Show one variant through `styleClass`,** with a comment explaining it. The link file shows a `subtle` variant: no underline until hover. The button file shows a `primary` variant: brand-filled, white text.
- **Open with a comment block** saying which mode the file is for, which properties to set, the classes it uses, and how to change colours, radius and padding. Comment each rule briefly, because makers who don't write CSS often will edit it.

The control's README shows both files, with light- and dark-mode screenshots of each from the dev test (§7.3), and states that the example files are the supported starting point for project stylesheets.

### 7.5 Code contract and independent tests

The tests are written by a **separate agent** that never sees the implementation, so that they test what the requirements say rather than what the code happens to do. The two sides share only this document and the **code contract**.

- **The contract** is the exported names, signatures, types, constants and TSDoc of the files marked *[contract]* in §7.1. They were committed with stub bodies that throw "not implemented". The TSDoc on each function is the precise behaviour the tests rely on. Where it's more specific than §5, it's part of the requirements.
- **Changing the contract needs the product owner's sign-off.** That covers a rename, a new or removed export, a changed type, or a changed documented behaviour. Implementing the stub bodies doesn't need sign-off.
- **The test agent:**
  - It works in its own git worktree, from the commit that added the contract, so the implementation isn't there to read.
  - It writes a test plan first, from this document and the contract, and the product owner reviews the plan. The test list in §7.2 is a minimum, not the plan.
  - It writes adversarial tests: malicious and malformed input, boundaries, unexpected platform values, not only the documented cases.
  - Its tests go in `controls/LinkButton/tests/` and import only contract exports.
- **The implementing agent:**
  - It implements the contract until the tests pass, and **never edits, skips or deletes a test.**
  - If it believes a test contradicts this document, it stops and reports the test and the section to the product owner, who decides. The test agent then makes any change.
  - It sets the Jest coverage thresholds to 100% for `logic/` once the code exists, as ChoiceCounts does.
- **Checking the tests:** when everything passes, a third fresh agent seeds deliberate faults into a copy of the implementation, about 20 of them, each a plausible bug against a specific requirement. It reports which faults the tests miss. Missed faults go back to the test agent. Mutation-testing packages such as Stryker would need approval, so this is done by hand.
- **Not covered by these tests:** the React components (`LinkButtonControl.tsx`, `LinkButtonView.tsx`), `styles.ts`, `index.ts` and the platform behaviour. Those are checked by the dev test matrix (§7.3) and the VERIFY spikes. Testing React components would need packages such as jsdom or Testing Library, which need approval.

### 7.6 Required deliverable: user documentation

Two documents in `controls/LinkButton/docs/` are part of the control's definition of done. They were first written from this specification on 14 Dec 2026, before the build.

| Document | For | Contents |
|---|---|---|
| [`runbook.md`](runbook.md) | Whoever deploys and configures the control | Prerequisites and names to check; creating the CSS and SVG web resources in the project's solution; importing `WBLinkButton`; placing and configuring the control on the SMSF Matter form; checks; other placements; changing the look; troubleshooting; limits; upgrades and rollback; a sign-off table per environment |
| [`user-guide.md`](user-guide.md) | Makers and users | Every option and behaviour: link and button modes; where the text comes from and its fallbacks; icons and icon styles; width and truncation; every accepted and refused kind of link and what happens when it's selected; new tab and same tab; editing; every state; read-only and security behaviour; styling layers, the William Buck example stylesheets and the class reference; keyboard and screen readers; devices; a property reference; recipes; what the control doesn't do |

The building agent must keep them true to the control:
- **Behaviour changes:** update both documents in the same pull request as any change to behaviour, properties, class names or messages.
- **After the VERIFY spikes:** replace each **(VERIFY L-n)** marker with what was found, and add light- and dark-mode screenshots of each mode, icon style and state. Put the screenshots in `docs/images/`.
- **README:** the control's `README.md` links to both documents. The repo `README.md` catalogue row links to them.

---

## 8. First use: `supsmsftracker` (`wbsuper`)

What the project does, in its own solution and repo. This is not part of `WBLinkButton` (ADR-0001, ADR-0005). The step-by-step version, with checks, troubleshooting and sign-off, is the [runbook](runbook.md).

1. **Import `WBLinkButton` first.** Use the unmanaged solution in dev and the managed one from the GitHub Release in UAT and prod, then import `supsmsftracker`.
2. **Create the web resources in `supsmsftracker`**, so they get the `wbsuper_` prefix. Use plain file-style names with no `/`, as ADR-0005 recommends:
   - `wbsuper_LinkButton.link.css` and/or `wbsuper_LinkButton.button.css`: Style Sheet (CSS). Copy `controls/LinkButton/examples/linkbutton.link.example.css` or `linkbutton.button.example.css` (§7.4), then change the colours.
   - `wbsuper_icon.<name>.svg`: Vector format (SVG). Use `currentColor` fills, and set `width`, `height` and `viewBox`.
3. **Put the control on the form.** The first table is **`wbsuper_smsfmatter`** (SMSF Matter, see `GLOSSARY.md`). Open its main form from the `supsmsftracker` solution, select the URL column, and add the **LinkButton** component. Then:
   - Bind *Display text* to a text column, or type a static value.
   - Set the other properties.
   - Save and publish. The form change belongs to `supsmsftracker`.
4. **Keep the web resources in `supsmsftracker`.** Dataverse doesn't record the control's dependency on them (§3), so a missing file only shows up as the fallback look. The project's deployment checklist must list them.
5. **The first placement** (product owner, 14 Dec 2026):

   | Property | Value |
   |---|---|
   | Table | `wbsuper_smsfmatter` (SMSF Matter) |
   | URL column (`url`) | `wbsuper_imanageurl`, the link to the matter's iManage workspace |
   | Display as | *Link* |
   | Display text | **Bound** to the text column `wbsuper_imanageworkspacename` |
   | Fallback text | Not set, so a matter with no workspace name shows "—" (§5.1) |
   | Open in | *New tab* (the default) |
   | CSS web resource | `wbsuper_LinkButton.link.css`, a copy of `linkbutton.link.example.css` (§7.4) |
   | Icon web resource | `wbsuper_icon.external.svg`, a copy of `examples/icon.external.example.svg`: a single-colour external-link icon (an arrow out of a box) using `currentColor` |
   | Icon style | *Match text colour* (the default), so the icon follows the link colour, its hover and dark mode |

   This placement doubles as the main case of the dev test matrix (§7.3). Bind *Display text* to `wbsuper_imanageworkspacename` in the form designer. That proves VERIFY L-1 with a real column.

---

## 9. Things NOT to do

- Don't inline SVG markup into the DOM, and don't add an SVG or CSS sanitiser package.
- Don't use `role="button"` or a `<button>` for navigation. Both modes are links.
- Don't hard-code `wbsuper_`, `wb_` or any web resource name, colour, table or column (ADR-0005, "configuration, not code").
- Don't put the CSS or SVG web resources in `WBLinkButton`. They belong to the project.
- Don't make network calls in `updateView` or render, other than the first request per web resource name through the cached store.
- Don't add `@fluentui/react-icons` or any other npm package without approval.
- Don't call `notifyOutputChanged()` except when the user saves an edit.
- Don't normalise or rewrite the stored URL. Only the `href` is normalised.
- Don't use `Xrm`, `context.page` or `context.mode.contextInfo`.
- Don't remove the focus outline in the defaults.

## 10. Product owner answers and remaining questions

Answered on 14 December 2026, and built into the sections above:

| Question | Answer |
|---|---|
| Both text properties blank | Show a muted `—` and no link (§5.1) |
| CSS web resource | Optional; the defaults look like Fluent (§2, §5.6) |
| Icon in *Button* mode | Inside the button, at its right-hand end (§2) |
| Default *Icon style* | *Match text colour* (§4) |
| URL schemes | `http`, `https`, `mailto`, `tel`, `ms-word`, `ms-excel`, `ms-powerpoint`, `msteams`; no app-relative paths (§2, §5.1) |
| First placement | Table `wbsuper_smsfmatter` in `supsmsftracker` (§8) |
| Example stylesheet colours | William Buck brand colours, confirmed on williambuck.com: blue `#0067B1`, light blue `#4B98DB` (dark-mode links only), gold `#FFB941` (decoration only), plus derived hover and pressed shades (§7.4) |
| Icon for the SMSF Matter link | External-link icon, *Match text colour* (§8) |
| First column | `wbsuper_imanageurl` as a *Link*, its text bound to `wbsuper_imanageworkspacename` (§8) |

**Amendments, 14 December 2026** (from the independent test plan's gaps G-01, G-05, G-17, G-19, G-23 and G-24):

| Question | Answer |
|---|---|
| Unmatched `}` in project CSS | Removed, so CSS can't escape `@scope` (§5.6) |
| Where an `@import` rule ends | Its `;` outside strings, comments and brackets, or the end of a `{…}` block that comes first, or before a `}` that closes an enclosing block (§5.6) |
| Form of the `href` | Browser-normalised, `new URL(…).href` (§5.1) |
| Spaces in a URL | Plain spaces allowed; other whitespace and control characters still refused (§5.1) |
| Enum values | Only `0`/`1` or `"0"`/`"1"`; anything else, unset included, gives the default and a warning (§4) |
| `webresourcetype` | A number only (§5.5) |
| Whitespace in an SVG's Base64 | Stripped from the data URI (§5.5) |

**Amendments, 14 December 2026** (from the test agent's new questions N-1 to N-15):

| Question | Answer |
|---|---|
| N-1: escapes and strings in project CSS | Follow the CSS tokenizer, inside and outside strings (§5.6) |
| N-2: `@import` text in comments and strings | Removed anyway (§5.6) |
| N-3: which URL parser is the reference | Node's `new URL()` for unit tests; the dev matrix records what browsers do with the `href` |
| N-4: invisible formatting characters in a URL | Refused: the URL shows as plain text (§5.1) |
| N-5: `@import` with a `{` that never closes | Everything after it is removed (§5.6) |
| N-6: `@import` inside a block | Removed and counted in the warning (§5.6) |
| N-7: stray `}` after an `@import` | It ends the `@import`, so the next rule survives (§5.6) |
| N-8: `@import` text formed by a removal | Removed too: no `@import` text is ever left (§5.6) |
| N-9: a backslash before a line break inside `@import` | Kept as written: a browser reads the harmless `@imp` (§5.6) |
| N-10: an unclosed comment inside an `@import` | The `@import` runs to the end of the file (§5.6) |
| N-11: a response row that isn't an object | `notFound` (§5.5) |
| N-12: `@imports x;`, `@import-foo x;` | Kept as written: not an `@import` (§5.6) |
| N-13: a BOM at the start or end of a URL | Trimmed off like a space (§5.1) |
| N-14: other invisible characters | Every Unicode *Default_Ignorable_Code_Point* character is refused (§5.1) |
| N-15: `@import` text inside a removed `@import` | Counted once, with its rule (§5.6) |

**Amendments, 14 December 2026** (from fault seeding):

| Question | Answer |
|---|---|
| Office `nft` links (new from a template, with a `\|s\|` save folder) | Refused: shown as plain text (§5.1) |
| Case of the Office command (`OFE\|u\|…`) | Any case (§5.1) |
| `\|` inside the address an Office link carries | Refused, so no `\|s\|` parameter can smuggle in an unchecked address; follows from refusing `nft` (§5.1) |
| Office forms accepted | `ofe\|u\|`, `ofv\|u\|` and the short form only; the carried address must already be `http(s)` and is never given `https://` (§5.1) |

**Amendments, 14 December 2026** (from the documentation review; they apply rules already decided):

| Question | Answer |
|---|---|
| An unquoted `url(…)` in project CSS | One token up to its `)`, as the CSS tokenizer reads it (N-1), so `url({)}` can't hide a `}` that closes `@scope` (G-24). A quote straight after `url(` makes it a function with a string; `aurl(`, `1url(` and `\1url(` aren't `url(` (§5.6) |
| C1 control characters (U+0080 to U+009F, including NEL) in a URL | Refused, like the other control characters (§5.1) |
| Escape in the empty, editable box | Clears what was typed: the box stays, because the field is empty (§5.3) |

Nothing is open. Any change from here on is an amendment: record it in the table above with its date, as the ChoiceCounts brief does.

## 11. Future ideas (out of scope for v1; don't build)

Use in views and subgrids (that's a grid customizer's job, and GridFormatter owns the one customizer per grid); icon-only buttons; a per-placement tooltip text; a configurable scheme allow-list; showing the domain beside the text; Power Fx-style text templates (e.g. "Open {name}").
