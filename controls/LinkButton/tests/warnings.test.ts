import { createWarner } from "../LinkButton/logic/warnings";
import { thrownBy } from "./helpers/fixtures";

// docs/test-plan.md §2.9. IDs match the plan.

function setup(): { log: jest.Mock<void, [string]>; warn: ReturnType<typeof createWarner> } {
  const log = jest.fn<void, [string]>();
  return { log, warn: createWarner(log) };
}

describe("createWarner", () => {
  test("WARN-001: logs the message once, as the only argument", () => {
    const { log, warn } = setup();
    warn({ key: "a", message: "M" });
    expect(log.mock.calls).toEqual([["M"]]);
  });

  test("WARN-002: the same warning again isn't logged", () => {
    const { log, warn } = setup();
    warn({ key: "a", message: "M" });
    warn({ key: "a", message: "M" });
    expect(log).toHaveBeenCalledTimes(1);
  });

  test("WARN-003: the key decides, not the message", () => {
    const { log, warn } = setup();
    warn({ key: "a", message: "M" });
    warn({ key: "a", message: "N" });
    expect(log.mock.calls).toEqual([["M"]]);
  });

  test("WARN-004: different keys are each logged once, in order", () => {
    const { log, warn } = setup();
    warn({ key: "a", message: "M_a" });
    warn({ key: "b", message: "M_b" });
    warn({ key: "a", message: "M_a" });
    warn({ key: "c", message: "M_c" });
    expect(log.mock.calls).toEqual([["M_a"], ["M_b"], ["M_c"]]);
  });

  test("WARN-005: creating a warner logs nothing", () => {
    const { log } = setup();
    expect(log).not.toHaveBeenCalled();
  });

  test("WARN-006: each warner has its own memory", () => {
    const first = setup();
    const second = setup();
    first.warn({ key: "a", message: "M" });
    second.warn({ key: "a", message: "M" });
    expect(first.log).toHaveBeenCalledTimes(1);
    expect(second.log).toHaveBeenCalledTimes(1);
  });

  test.each(["__proto__", "constructor", "toString", "hasOwnProperty", "valueOf", "__defineGetter__"])(
    "WARN-007: the key %j is logged once, the first time",
    (key) => {
      const { log, warn } = setup();
      warn({ key, message: `M ${key}` });
      warn({ key, message: `M ${key}` });
      expect(log.mock.calls).toEqual([[`M ${key}`]]);
    },
  );

  test("WARN-008: an empty key", () => {
    const { log, warn } = setup();
    warn({ key: "", message: "M" });
    warn({ key: "", message: "M" });
    expect(log).toHaveBeenCalledTimes(1);
  });

  describe("assumes G-26: keys are compared exactly", () => {
    test("WARN-009: case and whitespace matter", () => {
      const { log, warn } = setup();
      for (const key of ["A", "a", "a "]) {
        warn({ key, message: key });
      }
      expect(log).toHaveBeenCalledTimes(3);
    });
  });

  test("WARN-010: 10,000 keys, twice", () => {
    const { log, warn } = setup();
    for (let round = 0; round < 2; round++) {
      for (let i = 0; i < 10_000; i++) {
        warn({ key: `k${i}`, message: `m${i}` });
      }
    }
    expect(log).toHaveBeenCalledTimes(10_000);
  });

  test.each([
    ["empty", ""],
    ["format specifiers", "%s %o %c"],
    ["long", "x".repeat(10_000)],
  ])("WARN-011: a %s message is passed unchanged", (_label, message) => {
    const { log, warn } = setup();
    warn({ key: "a", message });
    expect(log.mock.calls).toEqual([[message]]);
  });

  test("WARN-012: logs before returning", () => {
    const { log, warn } = setup();
    warn({ key: "a", message: "M" });
    expect(log).toHaveBeenCalledTimes(1);
  });

  test("WARN-013: a frozen warning", () => {
    const { warn } = setup();
    expect(thrownBy(() => warn(Object.freeze({ key: "a", message: "M" })))).toBeUndefined();
  });
});
