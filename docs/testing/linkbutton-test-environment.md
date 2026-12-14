# LinkButton test environment

The setup in `LowCode` (the dev environment) for testing LinkButton on the SMSF Matter form. It mirrors the first placement in the [requirements](../../controls/LinkButton/docs/requirements.md) §8 and supports the dev test matrix (§7.3). It builds on the [WBCodeFYName test tables](wbcodefyname-test-environment.md).

## Build it

Run this with `DATAVERSE_URL` and `DATAVERSE_TOKEN` set (see the [GridFormatter test environment](gridformatter-test-environment.md#2-prerequisites)). It's idempotent.

```sh
node scripts/test-env/create-smsf-tables.mjs             # if SMSF Matter doesn't exist yet
node scripts/test-env/create-linkbutton-test-setup.mjs   # columns, web resources, sample values
node scripts/test-env/create-linkbutton-test-setup.mjs --reset   # put the sample values back after editing them
dotnet build controls/LinkButton/solution -c Release
pac solution import --path controls/LinkButton/solution/bin/Release/WBLinkButton.zip --publish-changes
node scripts/test-env/add-linkbutton-to-smsf-form.mjs     # both placements on the Information form
```

The setup script doesn't import the control or change the form; the last three commands do. Placing the control by script (form XML) proves that a bound *Display text* works at runtime, but not that a maker can bind it in the form designer. That half of VERIFY L-1 needs a pass in the designer (below).

## What's there

| Item | Value |
|---|---|
| URL column | `wbsuper_smsfmatter.wbsuper_imanageurl` "iManage URL": text, format URL, 2,000 characters. Dev's name, for the first placement |
| Text column | `wbsuper_smsfmatter.wbsuper_imanageworkspacename` "iManage Workspace Name": text, 200 characters. The first placement's *Display text* |
| Second URL column | `wbsuper_smsfmatter.wbsuper_documenturl` "Document URL": text, format URL, 2,000 characters. **Test only**, for Button mode and the mailto, tel, Teams and Office cases |
| Web resources | See the next table |
| Solution | Everything above is in the unmanaged `WBSuperTest`. The control itself is in `WBLinkButton` |

| Web resource | Type | Content | For |
|---|---|---|---|
| `wbsuper_LinkButton.link.css` | CSS | `controls/LinkButton/examples/linkbutton.link.example.css`, unchanged | the first placement; the Link example, with and without `subtle` |
| `wbsuper_LinkButton.button.css` | CSS | `linkbutton.button.example.css`, unchanged | the Button example, with and without `primary` |
| `wbsuper_LinkButton.combined.css` | CSS | both examples in one file | one Link and one Button sharing a stylesheet |
| `wbsuper_LinkButton.scopetest.css` | CSS | `a { color: red }`, a stray `}`, then `body { outline: 4px solid red }` | only LinkButton links turn red; the form gets no red outline (the stray `}` is dropped, so the body rule stays scoped) |
| `wbsuper_icon.external.svg` | SVG | `examples/icon.external.example.svg`, unchanged | the first placement, *Match text colour* |
| `wbsuper_icon.multicolour.svg` | SVG | blue square, gold bar, white dot | *Original colours* keeps the colours |
| `wbsuper_icon.scripttest.svg` | SVG | an `onload` and a `<script>`, each calling `alert` | the icon may draw, but no alert may appear |

The script rewrites the web resources from the files on every run, so after changing an example, re-run it.

## Sample values and what each should show

One case per matter. *iManage URL* uses the first placement (Link, Display text bound to the workspace name, no fallback, new tab, link CSS, external icon). *Document URL* uses a Button placement with a static Display text such as "Open document".

| Matter | iManage URL → expected | Document URL → expected |
|---|---|---|
| `00224570-27` | `https://www.example.com/…/00224570-27`, name "Gregg Family Super Fund FY27" → **link** with the external icon; opens a new tab | `ms-word:ofe\|u\|https://…/LinkButton test.docx` (spaces) → **button**; hands off to Word, no tab |
| `00100170-25` | URL set, **no name** → muted **—** and no link, with the edit button | `mailto:…?subject=SMSF 00100170-25` (a space) → opens the mail app |
| `00100170-27` | `example.com/…` (no scheme) with a 142-character name → link to `https://example.com/…`, **cut off with an ellipsis**; the tooltip shows the full name and the address | `tel:+61 3 9600 4000` (spaces) → opens the phone app |
| `00100270-25` | `javascript:alert(…)` → **plain text**, no link, one console warning | `/main.aspx?…` → **plain text** (an app-relative path), one warning |
| `00100270-27` | **empty** → the edit box on an editable form, **—** on a read-only one | `msteams:/l/chat/…` → opens Teams |
| `00100370-25` | `https://www.example.com/imanage/a b` with the name "iM" → a short link; its address has `%20` (the href is normalised) | `ms-excel:ofe\|u\|https://…/Fees.xlsx` → hands off to Excel |
| `00100370-26` | `ms-word:ofe\|u\|javascript:alert(1)` → **plain text** (an Office link must carry a web address) | `ms-powerpoint:https://…/Deck.pptx` (the short form) → hands off to PowerPoint |

The SharePoint addresses point at `ggregg.sharepoint.com/sites/test`, where those documents don't exist. Office opens and says it can't find the file, which still proves the hand-off. Put a real document there to see it open.

## The control on the form

`add-linkbutton-to-smsf-form.mjs` puts three fields under FY on the **Information** form (form id `702b23f9-c66d-40f2-94ae-6533f70816e8`), each in its own row:
- **iManage Workspace Name**, a plain text field, so you can edit the name and watch the link text follow it;
- **iManage URL** (labelled "iManage"), with LinkButton;
- **Document URL** (labelled "Document"), with LinkButton.

LinkButton is set for web, tablet and phone, with the settings in the table below. Re-running the script restores them. Deployed in `LowCode` on 14 Dec 2026, with `WBLinkButton` 0.1.0 unmanaged, then updated to 0.1.1 the same day.

To do the same in the form designer, which is the designer half of VERIFY L-1:

1. Import `WBLinkButton` (above).
2. Open the SMSF Matter **Information** form in the form designer, from the `WBSuperTest` solution.
3. Add **iManage URL** and **Document URL** to the form, then add the **LinkButton** component to each.

   | Property | iManage URL | Document URL |
   |---|---|---|
   | Display text | **bound** to iManage Workspace Name | static: `Open document` |
   | Fallback text | blank | blank |
   | Display as | Link | Button |
   | Open in | New tab | New tab |
   | CSS web resource | `wbsuper_LinkButton.link.css` | `wbsuper_LinkButton.button.css` |
   | Style class | blank | `primary` |
   | Icon web resource | `wbsuper_icon.external.svg` | `wbsuper_icon.external.svg` |
   | Icon style | Match text colour | Match text colour |

4. Save and publish, then open each matter by its URL. As with ChoiceCounts, the first load after publishing can serve a cached form.

To run the other matrix cases, change these properties and re-publish:
- `wbsuper_LinkButton.combined.css` on both placements;
- `wbsuper_LinkButton.scopetest.css`;
- `wbsuper_icon.multicolour.svg` with *Original colours*;
- `wbsuper_icon.scripttest.svg`.

Record the results in `controls/LinkButton/docs/decisions.md`.

## Findings so far (14 Dec 2026)

- **Dataverse doesn't validate URL-format columns on write.** The Web API stored `javascript:alert(…)` and `ms-word:ofe|u|javascript:…` in `wbsuper_imanageurl` without complaint, so the control's allow-list (§5.1) is the only guard.
- **The control's web resource query works** (VERIFY L-2, part): the same query through the Web API, `webresourceset?$select=name,webresourcetype,content&$filter=name eq '…'&$top=2`, returns one row, with `webresourcetype` as a number (2, 11) and the content as Base64 of the file. Still to check: whether it returns the published or the latest saved content.
