# LinkButton: VERIFY outcomes and decisions

The platform unknowns in the [requirements](requirements.md) §3 (VERIFY L-1 to L-7), and the results of the dev test matrix (§7.3). Tested in `LowCode`, the dev environment, with the setup in [docs/testing/linkbutton-test-environment.md](../../../docs/testing/linkbutton-test-environment.md). The product owner's decisions made during the build are in the requirements §10.

## Status

| Item | Status |
|---|---|
| L-1 Binding Display text to a column | **Partly confirmed:** works at runtime (below); the form designer is still to be checked |
| L-2 Reading web resources through the Web API | **Partly confirmed:** the query's response (below); published vs unpublished content still to be checked |
| L-3 CSS: injection under CSP, Fluent variables, browsers and apps, dark mode | Open |
| L-4 | Not used |
| L-5 Opening links: new tab, same tab, desktop and mobile apps | Open |
| L-6 Saving an edit; business-rule locks | Open |
| L-7 The form designer's preview | Open |

## First placement on the form (14 Dec 2026, 0.1.0)

`WBLinkButton` 0.1.0 (unmanaged) is imported into `LowCode`. `scripts/test-env/add-linkbutton-to-smsf-form.mjs` puts it on the SMSF Matter **Information** form, through the form XML rather than the designer:
- **iManage URL:** Link mode, Display text bound to iManage Workspace Name, the link example stylesheet, the external-link icon.
- **Document URL:** Button mode, static text "Open document", the button example stylesheet with `primary`, the same icon.

**The product owner reports the link and the button working as expected** (14 Dec 2026). The rest of the §7.3 matrix is still to be run and recorded here.

**0.1.1 imported** the same day (unmanaged, over 0.1.0), with the `url(…)` and C1 fixes and Escape clearing the empty edit box. The form placements are unchanged. The §7.3 matrix should be run on 0.1.1.

## L-1: binding Display text to a column

**Runtime: confirmed.** With *Display text* bound to `wbsuper_imanageworkspacename` in the form XML, the link shows the workspace name.

**Still to check:**
- that the form designer offers *Bind to table column* for this input;
- that the text follows edits to the column without a reload;
- what a bound input reports when field security hides the column;
- whether `attributes.LogicalName` reliably marks the input as bound (`displayTextBound`).

## L-2: the web resource query

**The response: confirmed** (14 Dec 2026), by sending the control's query to the Web API directly. `webresourceset?$select=name,webresourcetype,content&$filter=name eq '…'&$top=2` returns:
- one row for each of the test CSS and SVG web resources;
- `webresourcetype` as a number (2, 11), which is what the product owner's "number only" decision relies on;
- `content` as Base64 of the file.

**Still to check:** whether it returns the published content or the latest saved content.

## Findings

- **Dataverse doesn't validate URL-format columns on write.** The Web API stored `javascript:alert(…)` and `ms-word:ofe|u|javascript:…` in `wbsuper_imanageurl` without complaint. So the control's allow-list (requirements §5.1) is the only guard.
