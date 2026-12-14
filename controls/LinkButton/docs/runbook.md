# LinkButton: deployment and configuration runbook

How to deploy the LinkButton control to William Buck's dev, UAT and prod environments, and how to set it up on a form. The first placement is on the **SMSF Matter** form. The result:
- The matter's **iManage workspace URL** shows as a link named after the workspace, for example **"Smith Super Fund FY26 ↗"**, instead of a raw address.
- The link uses the William Buck colours and has an external-link icon.
- It opens the workspace in a new tab.
- Users can still change the URL with the small edit button next to the link.

What each option does, and every way the control can be used, is in the [user guide](user-guide.md). The behaviour is specified in [requirements.md](requirements.md).

> **Status:** describes version 0.1.1 as built and tested. Steps that depend on a platform check still to be done in dev are marked **(VERIFY L-n)**. After the dev checks, update those steps with what was found ([decisions.md](decisions.md)) and add screenshots.

Do each environment in order: dev, then UAT, then prod. Finish the checks in §6 before moving on.

> **Where things live.** The control's solution, `WBLinkButton`, holds **only the control**. Everything else belongs to the **project's solution**, `supsmsftracker`:
> - the CSS and SVG web resources
> - the control's placement on the SMSF Matter form, with its settings
>
> This keeps the control reusable across projects ([ADR-0001](../../../docs/adr/0001-one-solution-per-control.md), [ADR-0005](../../../docs/adr/0005-prefix-agnostic-controls.md)).

## 1. What you need

| Item | Detail |
|---|---|
| Release | A GitHub Release `LinkButton-v<x.y.z>` from this repo. Download **`WBLinkButton_managed.zip`** for UAT and prod. Dev can use `WBLinkButton.zip` (unmanaged). If there's no release yet, ask for one (see the README's [Versioning and releases](../../../README.md#versioning-and-releases)) |
| Example files | From the same release's source, in `controls/LinkButton/examples/`: `linkbutton.link.example.css`, `linkbutton.button.example.css` and `icon.external.example.svg` |
| Access | System Customizer or System Administrator in the target environment, to import solutions, create web resources and edit forms |
| Tools | The maker portal (make.powerapps.com). To import from the command line, also `pac` 2.14.1, signed in with `pac auth create --environment <url>` |
| Names | The logical names in the target environment, checked in §2 |

## 2. Check the names

The control has no table or column names built in. Confirm these in the maker portal before you start.

| What | Where to find it | Expected | Check |
|---|---|---|---|
| SMSF Matter table | Tables → SMSF Matter → Properties → **Logical name** | `wbsuper_smsfmatter` | |
| iManage URL column | SMSF Matter → Columns → the iManage URL column → **Logical name** and **Format** | `wbsuper_imanageurl`; data type **Single line of text**, format **URL** | |
| iManage workspace name column | SMSF Matter → Columns → the workspace name column → **Logical name** and **Format** | `wbsuper_imanageworkspacename`; **Single line of text**, format **Text** | |
| Project solution | Solutions | `supsmsftracker`, publisher prefix `wbsuper` | |

> **Format matters.** The control is offered only on columns whose format is **URL**. If `wbsuper_imanageurl` is plain Text, change its format to URL in the project's solution first. The control won't appear in the component list otherwise.

## 3. Prepare the project's solution

Do this in the **`supsmsftracker`** solution, in dev, then promote it with that solution as usual.

### 3.1 The stylesheet

1. Take `linkbutton.link.example.css` from the release. It already uses the William Buck colours: blue `#0067B1`, gold `#FFB941`, and light blue `#4B98DB` for dark mode. You don't need to edit it for the SMSF Matter link. If you do want to change it, see §8.
2. In the maker portal, open **Solutions → supsmsftracker → New → More → Web resource**.
3. Fill in:

   | Field | Value |
   |---|---|
   | Display name | LinkButton link styles |
   | Name | `LinkButton.link.css`. The portal adds the prefix, so the full name becomes **`wbsuper_LinkButton.link.css`** |
   | Type | **Style Sheet (CSS)** |
   | File | upload `linkbutton.link.example.css`, or paste its contents into the text editor |

4. **Save**, then **Publish**.

Name rules (ADR-0005):
- Don't use `/` in the name.
- Use one stylesheet per look, and reuse it across forms.

### 3.2 The icon

1. Take `icon.external.example.svg` from the release.
2. In **Solutions → supsmsftracker → New → More → Web resource**:

   | Field | Value |
   |---|---|
   | Display name | External link icon |
   | Name | `icon.external.svg`, so the full name becomes **`wbsuper_icon.external.svg`** |
   | Type | **Vector format (SVG)** |
   | File | upload `icon.external.example.svg` |

3. **Save**, then **Publish**.

The icon is drawn in the link's text colour, so it turns darker on hover and changes in dark mode. To use another icon, see §8.2.

### 3.3 Write the full names down

The form settings in §5 need the **full** names, with the prefix:
- `wbsuper_LinkButton.link.css`
- `wbsuper_icon.external.svg`

> **Dataverse doesn't link these files to the control.** The form stores their names as plain text, so the solution doesn't know the form depends on them. If the web resources are left out of `supsmsftracker`, the import still succeeds. The link then works but looks plain and has no icon. **Add both web resources to the project's deployment checklist.**

### 3.4 Security

Every user who opens SMSF Matter needs **Read** on web resources. The Basic User role has it at organisation level, as checked for GridFormatter. If a custom role replaces Basic User, check that it grants **Read Web Resource**. Otherwise those users see the link without styles or icon.

## 4. Import the control

Import into each environment:

```sh
pac solution import --path WBLinkButton_managed.zip --publish-changes
```

Or use the maker portal: Solutions → Import solution → `WBLinkButton_managed.zip`.

- **Order:** import `WBLinkButton` **before** any version of `supsmsftracker` whose form already uses the control.
- No settings file is needed, because the control has no environment variables.
- Check that it imported: Solutions → `WBLinkButton` shows the version from the release.

## 5. Put the control on the SMSF Matter form

In dev, open the SMSF Matter **main** form in the form designer, from inside the `supsmsftracker` solution:

1. Select the **iManage URL** field (`wbsuper_imanageurl`). If it isn't on the form, add it where the link should appear. The field's label is shown above the link, so rename it if you like, for example to "iManage workspace".
2. In the field's properties, choose **Components → + Component → Link button**. If it isn't listed, choose **Get more components**, find **Link button** and add it. Then choose it.
3. Set the properties:

   | Property | Value | Bind or static |
   |---|---|---|
   | URL | iManage URL | (the field itself) |
   | **Display text** | the **iManage workspace name** column (`wbsuper_imanageworkspacename`) | **bind** to the column **(VERIFY L-1)** |
   | Fallback text | leave **blank**. A matter with no workspace name shows "—" instead of a link, which shows the missing name is a data problem | static |
   | Display as | **Link** | static |
   | Open in | **New tab** (the default) | static |
   | CSS web resource | `wbsuper_LinkButton.link.css` | static |
   | Style class | leave **blank**. Type `subtle` for the quieter variant (§7.3) | static |
   | Icon web resource | `wbsuper_icon.external.svg` | static |
   | Icon style | **Match text colour** (the default) | static |

4. Show the component on **Web**, **Phone** and **Tablet**.
5. **Done**, then **Save and publish**.

**Binding Display text:** next to Display text, tick **Bind to table column**, then choose the iManage workspace name column. Don't type the column name as a static value: the link would then literally say "wbsuper_imanageworkspacename". **(VERIFY L-1:** confirm the designer offers the binding, and whether the workspace name column must also be on the form.)

**Designer preview:** the preview canvas in the designer may show the link without styles or icon, or a placeholder **(VERIFY L-7)**. Check the result on the running form, not in the preview.

## 6. Check it

Run all of these in dev and **UAT**. In prod, run checks 1, 2 and 6.

1. Open a matter that has an iManage URL and a workspace name. The field shows the **workspace name** as a blue link, with the external-link icon to its right. The link is only as wide as its text; it doesn't stretch across the column. Hover over it: the tooltip shows the full URL, the text turns darker blue, and its underline becomes a thicker gold line.
2. Select the link. The iManage workspace opens in a **new tab**, and the matter stays open in the original tab.
3. Open a matter with a URL but **no workspace name**. The field shows a muted **"—"** and no link. If you can edit the matter, the edit button is still there.
4. Open a matter with **no URL**. If you can edit it, you see an empty text box. On a read-only or inactive matter you see "—".
5. **Editing**:
   1. Select the edit button (the pencil next to the link) and change the URL. Press **Enter**: the link updates and the form shows unsaved changes. Save the matter.
   2. Edit again, type `javascript:alert(1)` and press Enter. The message "Enter a web address, or a mailto, tel, Office or Teams link" appears, and nothing is saved. Press **Escape** to cancel.
6. Sign in as a user with the **least privileged** role that uses SMSF Matter. The link has the William Buck styling and the icon. If it's plain, see §3.4.
7. Check the form in **dark mode**, if William Buck uses it. The link turns light blue and is easy to read.
8. Open the matter in the **mobile app** (iOS or Android). The link shows and opens the workspace **(VERIFY L-5)**. The app doesn't crash.
9. Deactivate a test matter. The link still works, and there's no edit button.

Record the results, with screenshots, in the sign-off table at the end.

## 7. Other placements

The same control can go on any URL column, on any form. Use [the user guide](user-guide.md) to choose the options.

### 7.1 Recipe

1. **Check the column's format is URL** (§2).
2. **Reuse or create the web resources** in the project's solution (§3). One stylesheet and one icon can serve many placements.
3. **Add the component to the field** (§5 steps 1 to 2), then set the properties:
   - **Display text:** bind it to a text column whose value names the link (for example a document title), or type a fixed label (for example "Open SharePoint folder").
   - **Fallback text:** a fixed label to use when the bound column is blank, for example "Open workspace". Leave it blank to show "—" instead.
   - **Display as:** Link for links within text-heavy sections. Button for a call to action, for example "Open in SharePoint".
   - **Open in:** New tab for anything outside the app, which is almost always. Same tab only for links that should replace the current page. Email, phone, Office and Teams links ignore this setting.
   - **CSS web resource:** the link stylesheet for Link, the button stylesheet for Button, or one combined file for both (§8.3).
   - **Icon web resource** and **Icon style:** see §8.2.
4. Save, publish and run the §6 checks that apply.

### 7.2 A button example

To make a SharePoint folder URL a William Buck button:

1. Create `wbsuper_LinkButton.button.css` from `linkbutton.button.example.css`, as in §3.1.
2. Set **Display as** to **Button** and **CSS web resource** to `wbsuper_LinkButton.button.css`.
3. Type a static **Display text**, for example "Open SharePoint folder".
4. Set the **Icon web resource** to `wbsuper_icon.external.svg`.
5. Leave **Style class** blank for the outline button, or type **`primary`** for a solid blue button with white text and a gold bottom edge.

### 7.3 Variants with Style class

The example stylesheets define named variants. Type the name in **Style class**:

| Stylesheet | Style class | Look |
|---|---|---|
| link | *(blank)* | Blue text with a thin underline; the underline turns gold on hover |
| link | `subtle` | No underline until hover; for links inside dense sections |
| button | *(blank)* | Outline button: white or neutral background, blue border and text |
| button | `primary` | Solid blue button, white text, gold bottom edge; darker blue on hover and when pressed |

Separate several class names with spaces. Each must be a plain CSS class name: ASCII letters, digits, `-` and `_`, not starting with a digit or with two hyphens. Others are ignored, with a console message.

## 8. Changing the look

### 8.1 Editing the stylesheet

Edit the project's **copy** (for example `wbsuper_LinkButton.link.css`), never the example in this repo. Then save, publish and hard-reload (§10).

- **Colours** are set once, at the top of each file:
  - `--linkbutton-brand`
  - `--linkbutton-brand-hover`
  - `--linkbutton-brand-pressed`
  - `--linkbutton-brand-dark`
  - `--linkbutton-accent`

  To rebrand, change only those lines.
- **Keep contrast at 4.5:1** or more for text, in light and dark mode. The [user guide](user-guide.md#styling) lists the colours that pass.
- **Target only the control's classes** (listed in the [user guide](user-guide.md#class-reference)). The control limits every rule in the file to itself, so a rule such as `a { color: red }` can't restyle the rest of the form. It also can't style anything outside the control.
- **Don't:**
  - use `@import`. The control removes every `@import` rule, and the text `@import` in comments and strings, with one console message giving the count. A `}` that closes nothing is removed too.
  - use `!important`. It isn't needed, because the stylesheet always wins over the control's default look.
  - remove the focus outline. Keyboard users need it.
- **Width:** the control is as wide as its text. To give a button a fixed or minimum width, add for example `:scope.wide .linkbutton__anchor { min-width: 200px; }`, then type `wide` in Style class.

### 8.2 Changing the icon

- **Use a single-colour SVG** with `fill="currentColor"`, and with `width`, `height` and `viewBox` set. Then choose Icon style **Match text colour**, so the icon follows the text colour.
- **For a multi-colour SVG,** such as a product logo, choose **Original colours**. Check its colours in dark mode, and check that you're allowed to use the logo.
- **Start the file with `<svg`.** Only whitespace, an XML declaration (`<?xml …?>`), comments and a DOCTYPE may come before it. Any other processing instruction, such as `<?xml-stylesheet …?>`, makes the control treat the file as not an SVG.
- **Keep files small.** The limit is 100 KB. SVGs exported from design tools often carry metadata that can be removed.
- **Scripts in SVGs never run.** The control draws the file as an image or a mask, never as page markup. A script, an `onload` handler or other code in the file is ignored.

### 8.3 One stylesheet for links and buttons

The two example files only style their own mode, so you can paste both into one web resource, for example `wbsuper_LinkButton.styles.css`. Then point every placement at that one file.

## 9. Troubleshooting

Open the browser's developer tools (F12), go to **Console**, and reload the form. The control logs one line per problem, once per page, and each line names the web resource or setting involved. Each line starts with `LinkButton:`.

| Symptom | Likely cause | Fix |
|---|---|---|
| Link button isn't in the component list | The column's format isn't URL, or `WBLinkButton` isn't imported | §2, §4 |
| The link shows the column name, e.g. "wbsuper_imanageworkspacename" | Display text was typed as a static value instead of bound | §5: tick **Bind to table column** |
| "—" instead of a link, but the matter has a URL | The workspace name is blank on this matter, and Fallback text is blank | Fill in the workspace name, or set a Fallback text |
| The URL shows as plain text, not a link | The URL isn't allowed: it's not a web, email, phone, Office or Teams link, or it's malformed. Examples: `javascript:`, a `/` path, `file:`, an address with a port but no scheme, a tab, line break or invisible character (e.g. a zero-width space), or an Office `nft` link or one whose address contains `\|` | Fix the URL. The console says why it was refused |
| The link works but looks plain | The CSS web resource name is wrong, the web resource isn't published, its type isn't Style Sheet (CSS), it's over 100 KB, the user can't read web resources, the name matches more than one web resource, the file is empty or not UTF-8 text, or the request failed or took more than 10 seconds (reload the page to retry) | Check the console line, §3.1 and §3.4 |
| No icon | The icon name is wrong, it isn't published, its type isn't Vector format (SVG), the file isn't an SVG (something other than an XML declaration, comments or a DOCTYPE comes before `<svg`), it's over 100 KB, the name matches more than one web resource, the file is empty or not UTF-8 text, or the request failed or took more than 10 seconds (reload the page to retry) | Check the console line and §3.2 |
| The icon is a solid shape | A multi-colour SVG with Icon style **Match text colour** | Set Icon style to **Original colours** (§8.2) |
| Changes to the stylesheet don't show | The browser cached the old file | Publish, then hard-reload (Ctrl+Shift+R) or open an InPrivate window |
| The styles leak or don't apply | Selectors that don't use the control's classes, or `@import` (removed) | §8.1 |
| No edit button | The field is read-only: inactive record, read-only form, a business rule, or field security | Expected. Edit where the field is editable |
| "***" instead of the link | Field security stops this user reading the URL column | Expected. Grant read through the column's field security profile if appropriate |
| Office link opens a browser prompt | The browser asks before opening a desktop app the first time | Expected. The user can tick "Always allow" **(VERIFY L-5)** |

## 10. Limits

- **Forms only:** the control works on form fields. It doesn't format views or subgrids, which is GridFormatter's job.
- **One URL per control:** a field shows one link or button.
- **Accepted links:** web (`http`, `https`, or an address without a scheme, which is treated as `https://`), email (`mailto:`), phone (`tel:`), Word, Excel and PowerPoint (`ms-word:`, `ms-excel:`, `ms-powerpoint:`, as `ofe|u|<address>`, `ofv|u|<address>` or the short form, where the address is http or https and contains no `|`; "new from template" (`nft`) links aren't accepted), and Teams (`msteams:`). Paths within the app, such as `/main.aspx…`, aren't links. An address with a port needs its scheme: `https://host:8080/…`.
- **Web resources are cached** by the browser. After changing one, users need a reload to see it.
- **Long text** is cut off with "…" when it doesn't fit the column. The full text and URL are in the tooltip.

## 11. Upgrades and rollback

- **Upgrade:** import the newer `WBLinkButton_managed.zip` the same way (§4).
  - The settings on the form stay.
  - Every release bumps the control's version, so Dataverse serves the new bundle.
  - Users may need a hard reload.
  - Read the control's changelog first. A release that renames a CSS class is a **major** version, and the project's stylesheet may need updating.
- **Changing the look only:** edit and publish the project's web resource (§8). The control doesn't need a new release.
- **Rollback:**
  - To remove the control from a field, open the form designer, select the field, and remove the Link button component (or set the standard control as default). Save and publish. The field goes back to the standard URL control, and no data changes.
  - To remove the control from the environment, first take it off every form, then run `pac solution delete --solution-name WBLinkButton`.

## Sign-off

| Environment | Release | Done by / date | §6 checks | Notes (mobile, least-privileged user, dark mode) |
|---|---|---|---|---|
| William Buck dev | | | 1 to 9 | |
| UAT | | | 1 to 9 | |
| Prod | | | 1, 2 and 6 | |
