const base = require("../../jest.config.base");

/** @type {import('jest').Config} */
module.exports = {
  ...base,
  // The control's tsconfig is the pcf-scripts base (no esModuleInterop), which the tests don't need.
  transform: { "^.+\\.tsx?$": ["ts-jest", { diagnostics: { ignoreCodes: ["TS151001"] } }] },
  // No logic yet. The build adds LinkButton/logic/ with its tests, collects coverage from it and sets
  // 100% thresholds like ChoiceCounts (docs/requirements.md §7.2).
  passWithNoTests: true,
};
