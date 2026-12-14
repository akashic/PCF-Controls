// Puts LinkButton on SMSF Matter's "Information" form in the test environment
// (docs/testing/linkbutton-test-environment.md):
//   - iManage Workspace Name, a plain text field, so editing it shows the link text following it (§7.3);
//   - iManage URL with wb_Controls.LinkButton: the first placement (requirements §8), Display text BOUND to
//     wbsuper_imanageworkspacename, Link, new tab, wbsuper_LinkButton.link.css, the external icon;
//   - Document URL with wb_Controls.LinkButton: Button, static text "Open document", the button stylesheet
//     with the "primary" variant, the external icon.
// Each goes in its own row after the FY row, on web, tablet and phone.
// Run create-linkbutton-test-setup.mjs first, and import the WBLinkButton solution.
// Idempotent: re-running replaces the control's settings with the ones below.
// Usage: node scripts/test-env/add-linkbutton-to-smsf-form.mjs
import { randomUUID } from "node:crypto";
import { call, get, publish } from "./lib.mjs";

const SOLUTION = "WBSuperTest";
const MATTER = "wbsuper_smsfmatter";
const CONTROL = "wb_Controls.LinkButton";
const TEXT_CLASS = "{4273EDBD-AC1D-40d3-9FB2-095C621B552D}";
const URL_CLASS = "{71716B6C-711E-476c-8AB8-5D11542BFB47}";
const guid = () => `{${randomUUID().toUpperCase()}}`;
const xmlEscape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// A parameter is bound to a column ({ bound }) or a static value ({ value, type }). Enums: "0" or "1" (manifest).
const FIELDS = [
  { field: "wbsuper_imanageworkspacename", label: "iManage Workspace Name", classid: TEXT_CLASS },
  {
    field: "wbsuper_imanageurl",
    label: "iManage",
    classid: URL_CLASS,
    parameters: {
      displayText: { bound: "wbsuper_imanageworkspacename" },
      displayAs: { value: "0", type: "Enum" },
      openIn: { value: "0", type: "Enum" },
      cssWebResource: { value: "wbsuper_LinkButton.link.css", type: "SingleLine.Text" },
      iconWebResource: { value: "wbsuper_icon.external.svg", type: "SingleLine.Text" },
      iconStyle: { value: "0", type: "Enum" },
    },
  },
  {
    field: "wbsuper_documenturl",
    label: "Document",
    classid: URL_CLASS,
    parameters: {
      displayText: { value: "Open document", type: "SingleLine.Text" },
      displayAs: { value: "1", type: "Enum" },
      openIn: { value: "0", type: "Enum" },
      cssWebResource: { value: "wbsuper_LinkButton.button.css", type: "SingleLine.Text" },
      styleClass: { value: "primary", type: "SingleLine.Text" },
      iconWebResource: { value: "wbsuper_icon.external.svg", type: "SingleLine.Text" },
      iconStyle: { value: "0", type: "Enum" },
    },
  },
];

/** The control description that puts LinkButton on `field` for each form factor. */
function controlDescription(uniqueId, { field, classid, parameters }) {
  const others = Object.entries(parameters)
    .map(([name, p]) => (p.bound ? `<${name}>${p.bound}</${name}>` : `<${name} static="true" type="${p.type}">${xmlEscape(p.value)}</${name}>`))
    .join("");
  const values = `<url>${field}</url>${others}`;
  const custom = [0, 1, 2].map((formFactor) => `<customControl formFactor="${formFactor}" name="${CONTROL}"><parameters>${values}</parameters></customControl>`).join("");
  return `<controlDescription forControl="${uniqueId}"><customControl id="${classid}"><parameters><datafieldname>${field}</datafieldname></parameters></customControl>${custom}</controlDescription>`;
}

const form = (await get(`systemforms?$select=formid,formxml&$filter=objecttypecode eq '${MATTER}' and type eq 2 and name eq 'Information'`))?.value?.[0];
if (!form) throw new Error("SMSF Matter has no main form called Information");
let formxml = form.formxml;

// 1. The fields, each in its own row, in order after the FY row (or after the previous field).
let anchor = "wbsuper_fy";
for (const f of FIELDS) {
  if (!formxml.includes(`<control id="${f.field}"`)) {
    const after = formxml.indexOf(`<control id="${anchor}"`);
    if (after === -1) throw new Error(`the form has no ${anchor} control: run create-smsf-tables.mjs first`);
    const at = formxml.indexOf("</row>", after) + "</row>".length;
    const row = `<row><cell id="${guid()}"><labels><label description="${f.label}" languagecode="1033" /></labels><control id="${f.field}" classid="${f.classid}" datafieldname="${f.field}" disabled="false" /></cell></row>`;
    formxml = formxml.slice(0, at) + row + formxml.slice(at);
    console.log(`added ${f.field} to the form`);
  }
  anchor = f.field;
  if (!f.parameters) continue;

  // 2. A uniqueid on the field's control, which the control description refers to.
  const tagPattern = new RegExp(`<control id="${f.field}"[^>]*/>`);
  const tag = formxml.match(tagPattern)[0];
  let uniqueId = tag.match(/uniqueid="([^"]+)"/)?.[1];
  if (!uniqueId) {
    uniqueId = guid();
    formxml = formxml.replace(tagPattern, tag.replace(/\s*\/>$/, ` uniqueid="${uniqueId}" />`));
  }

  // 3. The control description, replacing any earlier one for this field.
  const description = controlDescription(uniqueId, f);
  const existing = new RegExp(`<controlDescription forControl="${uniqueId.replace(/[{}]/g, "\\$&")}">[\\s\\S]*?</controlDescription>`);
  if (existing.test(formxml)) formxml = formxml.replace(existing, description);
  else if (formxml.includes("<controlDescriptions>")) formxml = formxml.replace("</controlDescriptions>", `${description}</controlDescriptions>`);
  else formxml = formxml.replace("</form>", `<controlDescriptions>${description}</controlDescriptions></form>`);
  console.log(`LinkButton on ${f.field}: ${JSON.stringify(f.parameters)}`);
}

await call("PATCH", `systemforms(${form.formid})`, { formxml }, { solution: SOLUTION, extraHeaders: { "If-Match": "*" } });
await publish({ entities: [MATTER] });
console.log("Published. Open a matter by its URL: the first load after publishing can serve a cached form.");
