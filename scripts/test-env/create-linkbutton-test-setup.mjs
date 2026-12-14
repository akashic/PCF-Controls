// Sets up SMSF Matter for testing LinkButton (controls/LinkButton/docs/requirements.md §7.3, §8):
// - the first placement's columns, wbsuper_imanageurl (URL) and wbsuper_imanageworkspacename (text), with dev's names;
// - a test-only second URL column, wbsuper_documenturl, for Button mode and the mailto, tel, Teams and Office cases;
// - the web resources the placements use (copies of controls/LinkButton/examples) and a few for the failure cases;
// - values on the seven test matters, one case per matter (docs/testing/linkbutton-test-environment.md).
// It doesn't import WBLinkButton or change the form: binding Display text in the form designer proves VERIFY L-1.
// Idempotent: existing columns are left alone, web resources are updated to match the files, and a matter's values
// are written only while both URL columns are blank, so manual edits survive. --reset rewrites the sample values.
// Usage: node scripts/test-env/create-linkbutton-test-setup.mjs [--solution WBSuperTest] [--reset]
// Needs create-smsf-tables.mjs first (docs/testing/wbcodefyname-test-environment.md).
import { readFileSync } from "node:fs";
import { arg, call, get, label, publish } from "./lib.mjs";

const SOLUTION = arg("solution", "WBSuperTest");
const RESET = process.argv.includes("--reset");
const TABLE = "wbsuper_smsfmatter";
const EXAMPLES = new URL("../../controls/LinkButton/examples/", import.meta.url);

const none = { Value: "None", CanBeChanged: true, ManagedPropertyLogicalName: "canmodifyrequirementlevelsettings" };
const string = (schema, display, format, maxLength, description) => ({
  "@odata.type": "Microsoft.Dynamics.CRM.StringAttributeMetadata",
  SchemaName: schema, DisplayName: label(display), Description: label(description),
  RequiredLevel: none, MaxLength: maxLength, FormatName: { Value: format },
});

const columns = [
  string("wbsuper_IManageUrl", "iManage URL", "Url", 2000, "Link to the matter's iManage workspace. LinkButton's first placement (requirements §8)."),
  string("wbsuper_IManageWorkspaceName", "iManage Workspace Name", "Text", 200, "The workspace's name: LinkButton's Display text for iManage URL."),
  string("wbsuper_DocumentUrl", "Document URL", "Url", 2000, "Test only: a second LinkButton (Button mode) and the mailto, tel, Teams and Office cases. Safe to delete."),
];

// Web resources: [name, type (2 CSS, 11 SVG), display name, content].
const example = (file) => readFileSync(new URL(file, EXAMPLES), "utf8");
const MULTICOLOUR_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">' +
  '<rect x="1" y="1" width="14" height="14" rx="2" fill="#0067B1"/><path d="M4 11h8v2H4z" fill="#FFB941"/>' +
  '<circle cx="8" cy="6" r="2.5" fill="#FFFFFF"/></svg>\n';
const SCRIPT_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16" onload="alert(\'svg onload ran\')">' +
  "<script>alert('svg script ran')</script>" +
  '<circle cx="8" cy="8" r="6" fill="currentColor"/></svg>\n';
const webResources = [
  ["wbsuper_LinkButton.link.css", 2, "LinkButton link styles", example("linkbutton.link.example.css")],
  ["wbsuper_LinkButton.button.css", 2, "LinkButton button styles", example("linkbutton.button.example.css")],
  ["wbsuper_LinkButton.combined.css", 2, "LinkButton link and button styles (test: both examples in one file)",
    `${example("linkbutton.link.example.css")}\n${example("linkbutton.button.example.css")}`],
  ["wbsuper_LinkButton.scopetest.css", 2, "LinkButton scope test (test: must only colour LinkButton links)",
    "/* Test only. LinkButton wraps this in @scope (.linkbutton), so only its links turn red, not the form's. The stray } below must be dropped, so the body rule stays inside the scope and outlines nothing. */\na { color: red; }\n}\nbody { outline: 4px solid red; }\n"],
  ["wbsuper_icon.external.svg", 11, "External-link icon", example("icon.external.example.svg")],
  ["wbsuper_icon.multicolour.svg", 11, "Multi-colour icon (test: Original colours)", MULTICOLOUR_SVG],
  ["wbsuper_icon.scripttest.svg", 11, "Icon with script and onload (test: neither may run)", SCRIPT_SVG],
];

// One case per matter (by its WBCodeFY). The sharepoint addresses are placeholders: put a real document
// there to see Office open it, or expect Office's "can't open" message, which still proves the hand-off.
const SP = "https://ggregg.sharepoint.com/sites/test/Shared Documents";
const samples = {
  "00224570-27": {
    wbsuper_imanageurl: "https://www.example.com/imanage/workspace/00224570-27",
    wbsuper_imanageworkspacename: "Gregg Family Super Fund FY27",
    wbsuper_documenturl: `ms-word:ofe|u|${SP}/LinkButton test.docx`,
  },
  "00100170-25": {
    wbsuper_imanageurl: "https://www.example.com/imanage/workspace/00100170-25",
    wbsuper_imanageworkspacename: null,
    wbsuper_documenturl: "mailto:smsf@example.com?subject=SMSF 00100170-25",
  },
  "00100170-27": {
    wbsuper_imanageurl: "example.com/imanage/workspace/00100170-27",
    wbsuper_imanageworkspacename:
      "Test Super Fund One FY27, a workspace name long enough to be cut off with an ellipsis on a normal form column, so the tooltip shows it in full",
    wbsuper_documenturl: "tel:+61 3 9600 4000",
  },
  "00100270-25": {
    wbsuper_imanageurl: "javascript:alert('LinkButton let a script through')",
    wbsuper_imanageworkspacename: "Script URL (must show as plain text)",
    wbsuper_documenturl: "/main.aspx?pagetype=entitylist&etn=wbsuper_smsfmatter",
  },
  "00100270-27": {
    wbsuper_imanageurl: null,
    wbsuper_imanageworkspacename: "No URL (empty state)",
    wbsuper_documenturl: "msteams:/l/chat/0/0?users=someone@example.com",
  },
  "00100370-25": {
    wbsuper_imanageurl: "https://www.example.com/imanage/a b",
    wbsuper_imanageworkspacename: "iM",
    wbsuper_documenturl: `ms-excel:ofe|u|${SP}/Fees.xlsx`,
  },
  "00100370-26": {
    wbsuper_imanageurl: "ms-word:ofe|u|javascript:alert(1)",
    wbsuper_imanageworkspacename: "Office link carrying a script (must show as plain text)",
    wbsuper_documenturl: "ms-powerpoint:https://ggregg.sharepoint.com/sites/test/Shared%20Documents/Deck.pptx",
  },
};

async function ensureColumns() {
  const existing = await get(`EntityDefinitions(LogicalName='${TABLE}')/Attributes?$select=LogicalName`);
  if (!existing) throw new Error(`couldn't read ${TABLE}'s columns: run create-smsf-tables.mjs first, or wait a minute and re-run`);
  const names = new Set(existing.value.map((a) => a.LogicalName));
  for (const column of columns) {
    const logical = column.SchemaName.toLowerCase();
    if (names.has(logical)) {
      console.log(`column ${TABLE}.${logical} exists`);
      continue;
    }
    await call("POST", `EntityDefinitions(LogicalName='${TABLE}')/Attributes`, column, { solution: SOLUTION });
    console.log(`created column ${TABLE}.${logical}`);
  }
}

async function ensureWebResources() {
  const ids = [];
  for (const [name, type, displayname, text] of webResources) {
    const content = Buffer.from(text, "utf8").toString("base64");
    const existing = (await get(`webresourceset?$select=webresourceid,webresourcetype&$filter=name eq '${name}'`))?.value?.[0];
    if (existing) {
      if (existing.webresourcetype !== type) throw new Error(`${name} exists with type ${existing.webresourcetype}, not ${type}: delete it and re-run`);
      await call("PATCH", `webresourceset(${existing.webresourceid})`, { content, displayname }, { extraHeaders: { "If-Match": "*" } });
      ids.push(existing.webresourceid);
      console.log(`updated web resource ${name}`);
    } else {
      const { id } = await call("POST", "webresourceset", { name, displayname, webresourcetype: type, content }, { solution: SOLUTION });
      ids.push(id);
      console.log(`created web resource ${name}`);
    }
  }
  return ids;
}

async function ensureSamples() {
  const rows = await get(`wbsuper_smsfmatters?$select=wbsuper_wbcodefy,wbsuper_imanageurl,wbsuper_documenturl`);
  if (!rows) throw new Error("couldn't read SMSF Matters (the new columns may still be publishing; re-run in a minute)");
  for (const [code, values] of Object.entries(samples)) {
    const row = rows.value.find((r) => r.wbsuper_wbcodefy === code);
    if (!row) {
      console.log(`no matter ${code}; skipped`);
      continue;
    }
    if (!RESET && (row.wbsuper_imanageurl || row.wbsuper_documenturl)) {
      console.log(`matter ${code} already has values; left alone (--reset to rewrite)`);
      continue;
    }
    await call("PATCH", `wbsuper_smsfmatters(${row.wbsuper_smsfmatterid})`, values, { extraHeaders: { "If-Match": "*" } });
    console.log(`set matter ${code}`);
  }
}

await ensureColumns();
const webResourceIds = await ensureWebResources();
await publish({ entities: [TABLE], webresources: webResourceIds });
console.log("published");
await ensureSamples();
console.log("done");
