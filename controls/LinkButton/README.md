# LinkButton

A virtual (React, Fluent 9) **field control for URL columns** in model-driven apps. It shows the URL as a readable **link** or a **button**:
- **The text** comes from a text column or a static label.
- **The look** comes from the project's CSS web resource.
- **An SVG icon** from a web resource can sit after the text.
- **The URL can still be edited** through a small edit button, when the field is editable.

| Item | Value |
|---|---|
| Logical name | `wb_Controls.LinkButton` |
| Solution | `WBLinkButton` (the control only: no environment variables, no web resources) |
| npm workspace | `@wb-pcf/link-button` |
| Version | 0.1.1 (unreleased) |

## Documentation

| Document | For |
|---|---|
| [User guide](docs/user-guide.md) | Every option and behaviour: link and button modes, text and fallbacks, icons, accepted and refused kinds of link, editing, states, styling and the class reference, keyboard, devices, recipes |
| [Runbook](docs/runbook.md) | Deploying the control, creating the CSS and SVG web resources, configuring it on a form (first placement: SMSF Matter's iManage link), checks, troubleshooting, upgrades and rollback |
| [Requirements](docs/requirements.md) | The specification the control is built and tested against |
| [Test environment](../../docs/testing/linkbutton-test-environment.md) | The `LowCode` setup: SMSF Matter's iManage columns, the test web resources, one case per matter, and how to place the control |
| [Examples](examples/) | `linkbutton.link.example.css`, `linkbutton.button.example.css` (William Buck colours) and `icon.external.example.svg`, for projects to copy into their own web resources |

## Properties

| Property | Type | Default | Purpose |
|---|---|---|---|
| URL | bound, `SingleLine.URL` | — | The URL column |
| Display text | input, text (bind a column or type a label) | — | The text shown |
| Fallback text | input, text | — | Used when Display text is blank. If both are blank, the field shows "—" |
| Display as | Link / Button | Link | The mode |
| Open in | New tab / Same tab | New tab | For web links only. Email, phone, Office and Teams links never open a tab |
| CSS web resource | full web resource name | — | The project's stylesheet. Optional |
| Style class | class names | — | Variants defined in the stylesheet, e.g. `primary` |
| Icon web resource | full web resource name | — | An SVG shown after the text. Optional |
| Icon style | Match text colour / Original colours | Match text colour | How the icon is coloured |

Accepted links: `http`, `https` (or an address without a scheme, treated as `https://`), `mailto`, `tel`, `msteams`, and `ms-word`, `ms-excel` and `ms-powerpoint` carrying a web document address (`ofe|u|…`, `ofv|u|…` or the short form; not `nft`). Anything else, or an address containing a tab, line break or invisible character, shows as plain text. The link opens the browser-normalised address (`new URL().href`).

## Development

```sh
npm run build -w @wb-pcf/link-button
npm run lint -w @wb-pcf/link-button
npm test -w @wb-pcf/link-button
npm run start:watch -w @wb-pcf/link-button      # test harness (no Web API, so no CSS or icon)
dotnet build controls/LinkButton/solution -c Release
```

The tests for `LinkButton/logic/` and `LinkButton/data.ts` are written by a separate agent that never sees the implementation, against the code contract ([requirements §7.5](docs/requirements.md#75-code-contract-and-independent-tests)). Don't edit those tests to make the code pass. If a test seems wrong, raise it with the product owner.

## Known limitations

- Form fields only; not views or subgrids.
- Platform behaviour still to be proved in dev (VERIFY L-1 to L-7 in the requirements). Outcomes go in `docs/decisions.md`.

## Changelog

### 0.1.1 (unreleased)

- Project CSS: an unquoted `url(…)` is read as one token, as browsers read it, so braces inside it can't close the control's scope.
- URLs containing a C1 control character (U+0080 to U+009F) show as plain text.
- Escape in the empty edit box for a blank URL clears what was typed.

### 0.1.0 (unreleased)

- First version: link and button modes, display text with a fallback, optional project CSS (scoped to the control) and SVG icon (mask or image), content-sized width with truncation, URL allow-list, edit toggle, web resource cache shared by the page.
