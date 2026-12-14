# LinkButton: user guide

Everything the LinkButton control can do: its two display modes, where its text comes from, its icons, the kinds of link it opens, editing, and how it behaves in each situation.
- **Makers** use this guide to choose the settings.
- **Users** use it to know what to expect on the form.

Deployment and setup steps are in the [runbook](runbook.md). The precise behaviour is in [requirements.md](requirements.md).

> **Status:** describes version 0.1.1 as built and tested. Items marked **(VERIFY L-n)** depend on platform checks still to be done in dev. Screenshots in light and dark mode are added after those checks.

## Contents

1. [What it is](#1-what-it-is)
2. [At a glance](#2-at-a-glance)
3. [Link or button](#3-link-or-button)
4. [The text](#4-the-text)
5. [The icon](#5-the-icon)
6. [Width and long text](#6-width-and-long-text)
7. [Kinds of link](#7-kinds-of-link)
8. [New tab or same tab](#8-new-tab-or-same-tab)
9. [Editing the URL](#9-editing-the-url)
10. [Every state at a glance](#10-every-state-at-a-glance)
11. [Read-only records and security](#11-read-only-records-and-security)
12. [Styling](#styling)
13. [Keyboard and screen readers](#13-keyboard-and-screen-readers)
14. [Devices](#14-devices)
15. [Property reference](#15-property-reference)
16. [Recipes](#16-recipes)
17. [What it doesn't do](#17-what-it-doesnt-do)

## 1. What it is

LinkButton replaces the standard control on a **URL column** of a model-driven form. Instead of showing the raw address, such as `https://wb.imanage.work/work/link/w/SMSF!12345`, it shows a readable **link** or a **button**:

```
Link mode:     Smith Super Fund FY26 ↗            (blue text, icon on the right)
Button mode:   [ Open SharePoint folder  ↗ ]      (a button, icon inside on the right)
```

- **The text** comes from another column, or from a fixed label the maker types.
- **The look** comes from the project's stylesheet. Without one, it uses the app's standard look.
- **The icon** is optional and is shown after the text.
- **The URL can still be changed** by anyone allowed to edit the field.

## 2. At a glance

| You want… | Set |
|---|---|
| A link named after a column, e.g. the workspace name | **Display as** Link; **Display text** bound to that column |
| A button with a fixed label | **Display as** Button; **Display text** typed, e.g. "Open folder" |
| An icon after the text | **Icon web resource**: the full name of an SVG web resource |
| An icon in the text colour that changes on hover and in dark mode | **Icon style** Match text colour (the default) |
| A multi-colour icon or logo | **Icon style** Original colours |
| The William Buck look | **CSS web resource**: the project's copy of the example stylesheet |
| A variant of the look (e.g. a solid button) | **Style class**, e.g. `primary` |
| The link to open in place of the app | **Open in** Same tab |
| A label when the text column is blank | **Fallback text** |

## 3. Link or button

**Display as** chooses the mode. Both modes open the same URL in the same way. Only the look differs.

| | Link | Button |
|---|---|---|
| Looks like | Text in the link colour; underlined on hover | A button: background, border, rounded corners, padding |
| Good for | Naming something in place, e.g. a workspace or document | A call to action, e.g. "Open in SharePoint" |
| Icon | After the text | Inside the button, at its right-hand end |
| Without a stylesheet | The app's standard link look | The app's standard secondary-button look |

A button here still behaves as a link:
- You can middle-click it or Ctrl+click it to open it in a background tab.
- You can right-click it to copy the link.
- Screen readers announce it as a link.

## 4. The text

The text shown is chosen in this order:

1. **Display text**, if it isn't blank. The maker either:
   - **binds** it to a text column, so each record shows its own value, for example the workspace name; or
   - **types** a fixed label, which is the same on every record, for example "Open workspace".
2. **Fallback text**, if Display text is blank. This is a fixed label, used when the bound column is empty on a record.
3. **Nothing.** If both are blank, the field shows a muted **"—"** and **no link**, even though the URL has a value. That shows a name is missing rather than hiding it behind the raw address. If the field is editable, the edit button still shows, so the URL can be changed.

| Display text | Fallback text | URL | Shows |
|---|---|---|---|
| bound; this record has "Smith Super Fund FY26" | any | set | **Smith Super Fund FY26 ↗** |
| bound; blank on this record | "Open workspace" | set | **Open workspace ↗** |
| bound; blank on this record | blank | set | **—** |
| typed "Open folder" | any | set | **Open folder ↗** |
| any | any | blank | **—**, or an empty text box if editable (§9) |

- Leading and trailing spaces are ignored.
- If the user can't read the bound text column because of field security, it counts as blank **(VERIFY L-1)**.
- The text updates straight away when the bound column changes on the form, through typing, a business rule or a script.

## 5. The icon

The icon is an SVG web resource in the project's solution, named in **Icon web resource**. It's optional.

- **Position:** always **after the text, on the right**. In a button it's inside the button, at its right-hand end.
- **Icon style:**

  | Icon style | Drawn as | Colour | Use for |
  |---|---|---|---|
  | **Match text colour** (default) | a shape filled with the text colour | follows the text: link colour, hover colour, dark mode, white on a solid button | single-colour icons, e.g. external link, folder, document |
  | **Original colours** | the image as it is | the SVG's own colours, which don't change | multi-colour icons and logos |

  A multi-colour SVG in Match text colour becomes a single-colour silhouette. Switch to Original colours if that's not what you want.
- **Size:** by default the icon is the height of the text (1em) in a link, and 16 px in a button. The project's stylesheet can change it.
- **Loading:** the link shows straight away, and the icon appears a moment later. Its space is kept, so the text doesn't jump.
- **Safety:** the SVG is shown as an image, never as page code, so any script inside an SVG file can't run.
- **If it can't be shown,** the link shows without an icon, and one console message explains why. That happens when:
  - the name is wrong, or matches more than one web resource;
  - its type isn't Vector format (SVG);
  - the file is empty, isn't an SVG, or is larger than 100 KB;
  - the user can't read it;
  - it doesn't load within 10 seconds.

  An SVG may have only whitespace, an XML declaration (`<?xml …?>`), comments and a DOCTYPE before `<svg`. Any other processing instruction, such as `<?xml-stylesheet …?>`, makes it "not an SVG". A failed load isn't retried until the page is reloaded.

## 6. Width and long text

- **The control is as wide as its content:** the text, plus the icon, plus padding in button mode. It doesn't stretch across the form column. A short label gives a short button.
- **Text that doesn't fit** the column stays on one line, ending in **"…"**. Hover to see the full text and the URL in the tooltip.
- **The tooltip** always shows the URL the link opens, so users can check where it goes before they select it.
- **A fixed or minimum width** can be added in the project's stylesheet, for example to line up several buttons ([runbook §8.1](runbook.md#81-editing-the-stylesheet)).

## 7. Kinds of link

The control looks at the start of the URL, its *scheme*, to decide whether it can be a link and what happens when it's selected.

### 7.1 Accepted links

| Kind | URL starts with | Example | When selected |
|---|---|---|---|
| **Web page** | `https://` or `http://` | `https://wb.imanage.work/work/link/w/SMSF!12345` | Opens the page, in a new tab by default (§8) |
| **Web page, no scheme** | anything with no scheme | `www.williambuck.com` | Treated as `https://www.williambuck.com`. The stored value isn't changed |
| **Email** | `mailto:` | `mailto:smsf@williambuck.com?subject=Smith%20Super%20Fund` | Opens a new email in the user's mail app |
| **Phone** | `tel:` | `tel:+61292585800` | Starts a call: Teams or the phone app on desktop, the dialler on mobile |
| **Word document** | `ms-word:` | `ms-word:ofe\|u\|https://contoso.sharepoint.com/sites/smsf/Shared%20Documents/Engagement.docx` | Opens the document in **desktop Word**. `ofe` opens it for editing, `ofv` read-only |
| **Excel workbook** | `ms-excel:` | `ms-excel:ofv\|u\|https://contoso.sharepoint.com/…/Workpapers.xlsx` | Opens the workbook in **desktop Excel** |
| **PowerPoint** | `ms-powerpoint:` | `ms-powerpoint:https://contoso.sharepoint.com/…/Deck.pptx` | Opens the presentation in **desktop PowerPoint** (short form: the document address straight after the scheme) |
| **Teams** | `msteams:` | `msteams:/l/channel/19%3a…` | Opens the channel, chat or meeting in the **Teams app** |

Details:
- Upper and lower case don't matter: `HTTPS://`, `Mailto:` and `MS-WORD:` all work.
- Spaces are fine after the scheme, for example `tel:+61 3 9600 4000`, a `mailto:` subject, or a document called `My Doc.docx`. A space in a web site's name isn't (§7.2).
- Office links (Word, Excel, PowerPoint) are accepted only if the document address inside them is itself a web address (`https://…` or `http://…`).
- Office links take the form `ms-word:ofe|u|<address>` (open for editing), `ms-word:ofv|u|<address>` (read-only), with `ofe` or `ofv` in any case, or the short form `ms-word:<address>`. The address can't contain `|`: write a pipe in a file name as `%7C`.
- An address with a port but no scheme, such as `www.example.com:8080/x`, is read as having the scheme `www.example.com:`, so it's refused. Write `https://www.example.com:8080/x`. An address starting with `//` is treated as `https://…`.
- The link opens the address as the browser writes it: the scheme in lower case, an international domain name in punycode, and spaces in a web address as `%20`. The tooltip shows that form. The stored value isn't changed.
- A Teams web address such as `https://teams.microsoft.com/l/…` is an ordinary web link. It opens in the browser, which then offers to open Teams.
- The first time a desktop app is opened from a link, the browser may ask "Open Microsoft Word?". Users can tick "Always allow" **(VERIFY L-5)**.

### 7.2 Refused links

Anything else is shown as **plain text, not a link**, with one console message for the maker. Selecting it does nothing. This stops a stored value from running code or opening something unsafe.

| Example | Why it's refused |
|---|---|
| `javascript:alert(1)` | Runs code in the app (blocked whatever its case, spacing or encoding) |
| `data:text/html,…` | Embeds content that could imitate a page |
| `file:///C:/Users/…` | Local files don't open from web apps, and they expose paths |
| `/main.aspx?pagetype=entityrecord…` | Paths within the app aren't supported. Use a full `https://` address instead |
| `ftp://…`, `ms-outlook:`, `sip:` and other schemes | Not on the accepted list (§7.1) |
| `ms-word:ofe\|u\|javascript:…` | An Office link must carry a web address |
| `ms-word:nft\|u\|…\|s\|…` | "New from template" links aren't supported; only open (`ofe`) and read-only (`ofv`) |
| `https://exa mple.com` | A web site's name can't contain a space |
| `ms-word:ofe\|u\|https://…/d.docx\|s\|…` | The address an Office link carries can't contain `\|` |
| An address containing a tab, a line break, a no-break space or other whitespace that isn't a plain space, a control character, or an invisible character (a zero-width space, a right-to-left override and other Unicode "default ignorable" characters) | Often a sign of a pasted or tampered value, and a known way to disguise a link. A byte-order mark at the very start or end is ignored |

## 8. New tab or same tab

**Open in** applies to **web links** only:

| Open in | Web link | Email, phone, Office, Teams |
|---|---|---|
| **New tab** (default) | Opens in a new browser tab. The form stays open in the original tab | Hands off to the app; no tab is opened |
| **Same tab** | Replaces the app with the page. Use only when that's intended **(VERIFY L-5:** what happens with unsaved changes) | Hands off to the app; no tab is opened |

- New-tab links tell screen readers "(opens in a new tab)".
- The opened page isn't told which record or app the user came from.

## 9. Editing the URL

When the user is allowed to edit the field, a small **edit button** (a pencil) sits just after the link or button.

| Action | Result |
|---|---|
| Select the edit button | The link becomes a text box holding the URL, ready to type |
| **Enter**, or move focus out of the box | Saves, if the value is valid: the link shows the new URL, and the form shows unsaved changes. Save the record as usual |
| **Escape** | Cancels; the URL is unchanged. In the empty box shown for a blank URL, Escape clears what you typed |
| Clear the box, then Enter | Empties the URL. If the column is required, the form asks for a value when saving |
| An invalid value, then Enter | The message **"Enter a web address, or a mailto, tel, Office or Teams link"** shows under the box, and nothing is saved. Fix the value or press Escape |
| A value longer than the column allows | **"This web address is too long"** |

- **What's saved is exactly what was typed,** without the spaces at either end. For example, `www.example.com` stays `www.example.com`. The control adds `https://` only when it opens the link.
- **An empty URL on an editable form** shows the empty text box straight away, with no edit button, like the standard control.
- **Read-only:** if the field becomes read-only while the box is open, for example through a business rule, the box closes and the draft is discarded.
- **Changes from elsewhere:** if a script changes the URL while the user is typing, the user's draft is kept. The new value shows if they cancel.

## 10. Every state at a glance

| Situation | What the field shows |
|---|---|
| URL set, text available | The **link** or **button**, with its icon, and the edit button if editable |
| URL set, Display text and Fallback text both blank | A muted **"—"**, and the edit button if editable |
| URL blank, read-only | A muted **"—"** |
| URL blank, editable | An empty **text box** |
| Editing | A **text box**, with a message if the value is invalid |
| URL not an accepted link (§7.2) | The stored URL as **plain text**, and the edit button if editable |
| The user can't read the URL column (field security) | **\*\*\*** |

## 11. Read-only records and security

- **Inactive records, read-only forms and business-rule locks:** the link **still works**. Only the edit button is hidden.
- **Field security on the URL column:**
  - A user who can't read the column sees **\*\*\***.
  - A user who can read but not update it sees the link without the edit button.
- **Web resources:** users need read access to web resources to see the project's styles and icon. Without it, the link still works but looks plain (runbook §3.4).

<a id="styling"></a>
## 12. Styling

### 12.1 Layers of styling

1. **The control's default look** follows the app's theme, including dark mode. It's used when no stylesheet is set.
2. **The project's stylesheet** (**CSS web resource**) overrides the defaults. Any rule in it wins, without `!important`.
3. **Style class** picks a variant defined in that stylesheet, for example `subtle` or `primary`. Separate several class names with spaces.

The control limits every rule in the stylesheet to itself, so the stylesheet can't change anything else on the form. `@import` rules are removed, and so is the text `@import` inside comments and strings, with one console message giving the count. (`@imports` and `@import-foo` aren't `@import`, and are kept.) A `}` that closes nothing is removed too, so a stray brace can't end the control's scope early.

### 12.2 The William Buck example stylesheets

The repo provides two ready-to-use files, which the project copies into its own web resources ([runbook §3.1](runbook.md#31-the-stylesheet)):

| File | Mode | Default look | Variant |
|---|---|---|---|
| `linkbutton.link.example.css` | Link | Blue `#0067B1` text with a thin underline; on hover, darker blue `#00528E` with a thicker gold `#FFB941` underline; light blue `#4B98DB` in dark mode | `subtle`: no underline until hover |
| `linkbutton.button.example.css` | Button | Outline: neutral background, blue border and text | `primary`: solid blue with white text and a gold bottom edge; `#00528E` on hover, `#004373` when pressed |

The William Buck colours, and where each can be used:
- Blue `#0067B1` passes contrast as text on white, and white text on it passes.
- Gold `#FFB941` is **decoration only** on light backgrounds, because it's too pale for text.
- Light blue `#4B98DB` is for text on dark backgrounds only.

These all meet the 4.5:1 contrast minimum where they're used.

<a id="class-reference"></a>
### 12.3 Class reference

These class names are the control's public interface for stylesheets. They only change in a major release.

| Class | Element | Present when |
|---|---|---|
| `linkbutton` | the whole control | always |
| `linkbutton--link` / `linkbutton--button` | the whole control | Display as is Link / Button |
| `linkbutton--has-icon` | the whole control | an icon is set and is loading or has loaded (not when it fails to load) |
| `linkbutton--editing` | the whole control | the edit box is shown (while editing, or for a blank URL on an editable field) |
| *your Style class names* | the whole control | set in Style class |
| `linkbutton__anchor` | the link, `<a>` | a link or button is shown |
| `linkbutton__text` | the text inside the link | a link or button is shown |
| `linkbutton__icon` | the icon | an icon is loading (an empty placeholder that keeps its space) or has loaded |
| `linkbutton__icon--mask` / `linkbutton__icon--image` | the icon | Match text colour / Original colours |
| `linkbutton__plain` | plain text | the URL isn't an accepted link |
| `linkbutton__empty` | "—" or "\*\*\*" | no URL, no text, or not readable |
| `linkbutton__edit` | the edit button | the field is editable and a link, plain text or "—" is shown |
| `linkbutton__input` | the edit box | the edit box is shown |

How to write rules for these classes:
- Write variants with `:scope`, for example `:scope.primary .linkbutton__anchor { … }`.
- For the edit button and edit box, only layout properties, such as margins, are supported.
- Never remove the focus outline.

## 13. Keyboard and screen readers

| Key | On the link or button | On the edit button | In the edit box |
|---|---|---|---|
| Tab | moves to it | moves to it | moving out saves |
| Enter | opens the URL | opens the edit box | saves |
| Space | (a link doesn't open with Space) | opens the edit box | types a space |
| Escape | — | — | cancels (in the box for a blank URL: clears what you typed) |

- **Screen readers** read the link text, plus "(opens in a new tab)" for new-tab web links. Icons are decorative and aren't read.
- The edit button is read as **"Edit URL"**, and an error message under the edit box is announced.
- **The focus outline** is always visible.
- **Text contrast** is at least 4.5:1 in light and dark mode, in the default look and in the William Buck stylesheets.

## 14. Devices

| Where | Behaviour |
|---|---|
| Web (Edge, Chrome, Firefox, Safari) | Everything in this guide |
| Mobile app (iOS, Android) | The link shows and opens; web links open in the device's browser **(VERIFY L-5)**. The control never crashes the app |
| Offline (mobile) | The link still shows and opens when the device is online. Styles and icon load only online, so offline they may be missing |
| Form designer preview | May show the link without styles or icon **(VERIFY L-7)**. Check on the running form |

## 15. Property reference

| Property | Type | Default | Description |
|---|---|---|---|
| **URL** | the URL column | — | The column whose value is shown and opened. Required |
| **Display text** | text: bound to a column, or typed | blank | The text to show (§4) |
| **Fallback text** | text, typed | blank | Shown when Display text is blank. If both are blank, the field shows "—" |
| **Display as** | Link / Button | Link | The mode (§3) |
| **Open in** | New tab / Same tab | New tab | For web links only (§8) |
| **CSS web resource** | full web resource name, e.g. `wbsuper_LinkButton.link.css` | blank | The project's stylesheet (§12). Optional |
| **Style class** | class names separated by spaces | blank | Variants defined in the stylesheet, e.g. `primary` |
| **Icon web resource** | full web resource name, e.g. `wbsuper_icon.external.svg` | blank | The icon after the text (§5). Optional |
| **Icon style** | Match text colour / Original colours | Match text colour | How the icon is coloured (§5) |

Web resource names:
- Use the **full** name, including the project's publisher prefix and anything after it, exactly as shown in the solution.
- A valid name is the prefix, `_`, then 1 to 250 letters, digits, `_`, `.`, `/` or `-`, with no spaces or quotes. Spaces at either end are ignored.
- An invalid name is ignored, with a console message, and the control carries on without it.

## 16. Recipes

| Goal | Display as | Display text | Fallback | Icon / style | Open in | Style class |
|---|---|---|---|---|---|---|
| **iManage workspace on SMSF Matter** (first placement) | Link | bound: iManage workspace name | blank ("—" flags a missing name) | external link / Match text colour | New tab | blank |
| SharePoint folder call to action | Button | typed: "Open SharePoint folder" | — | external link / Match text colour | New tab | `primary` |
| A document opened in desktop Word (`ms-word:ofe\|u\|https://…`) | Link | bound: document title | "Open document" | a Word icon / Original colours | (ignored) | blank |
| Email the fund's contact (`mailto:`) | Link | typed: "Email the trustee" | — | envelope / Match text colour | (ignored) | `subtle` |
| Call the client (`tel:`) | Button | typed: "Call client" | — | phone / Match text colour | (ignored) | blank |
| The fund's Teams channel (`msteams:`) | Button | typed: "Open Teams channel" | — | Teams logo / Original colours | (ignored) | blank |
| A quiet reference link in a dense section | Link | bound: a name column | the URL's purpose, e.g. "ATO portal" | none | New tab | `subtle` |

Before using a third-party logo (Word, Teams), check that you're allowed to.

## 17. What it doesn't do

- **Views and subgrids:** it works on form fields only. Grid formatting is GridFormatter's job.
- **Several links in one field:** one field shows one link or button.
- **An icon without text:** there's always text, or "—".
- **A custom tooltip:** the tooltip is the URL.
- **Paths within the app** (`/main.aspx…`) and other schemes not listed in §7.1.
- **Changing what's stored:** the control never rewrites the URL. It only changes it when a user edits it.
