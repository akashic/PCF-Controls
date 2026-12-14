import { createWebResourceStore, REQUEST_TIMEOUT_MS } from "../LinkButton/data";
import type { WebApiLike } from "../LinkButton/data";
import { readWebResource, webResourceQuery } from "../LinkButton/logic/webResource";
import type { WebResourceResult } from "../LinkButton/logic/webResource";
import { b64, deferred, res, row, track } from "./helpers/fixtures";
import type { Deferred } from "./helpers/fixtures";

// docs/test-plan.md §2.10. IDs match the plan.

interface Call {
  readonly entityType: string;
  readonly options: string | undefined;
  readonly request: Deferred<unknown>;
}

/** A fake webAPI whose requests settle only when the test says so. */
function fakeWebApi(): { api: WebApiLike; calls: Call[] } {
  const calls: Call[] = [];
  const api: WebApiLike = {
    retrieveMultipleRecords: (entityType: string, options?: string): Promise<unknown> => {
      const request = deferred<unknown>();
      calls.push({ entityType, options, request });
      return request.promise;
    },
  };
  return { api, calls };
}

/** Lets every pending promise callback run (setImmediate is real here). */
async function flush(): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await new Promise<void>((resolve) => setImmediate(resolve));
  }
}

/** Flushes pending callbacks, so a timer set after an await exists, then moves the fake clock on. */
async function advance(ms: number): Promise<void> {
  await flush();
  await jest.advanceTimersByTimeAsync(ms);
}

let counter = 0;
/** A name unique to the test, so a cache shared between stores (G-21) can't leak between tests. */
const unique = (suffix = "css"): string => `wbtest_n${++counter}.${suffix}`;

const cssResponse = (text = "a{}"): unknown => res(row(2, b64(text)));
const svgResponse = (): unknown => res(row(11, b64("<svg/>")));

let unhandled: jest.Mock;
const onUnhandled = (reason: unknown): void => {
  unhandled(reason);
};

beforeEach(() => {
  jest.useFakeTimers({ doNotFake: ["nextTick", "setImmediate", "queueMicrotask"] });
  unhandled = jest.fn();
  process.on("unhandledRejection", onUnhandled);
});

afterEach(() => {
  process.off("unhandledRejection", onUnhandled);
  jest.useRealTimers();
});

describe("createWebResourceStore: loading and caching", () => {
  test("STORE-001: the default timeout", () => {
    expect(REQUEST_TIMEOUT_MS).toBe(10_000);
  });

  test("STORE-002: one request with the documented query, checked by readWebResource", async () => {
    const { api, calls } = fakeWebApi();
    const name = unique();
    const load = createWebResourceStore(api).load(name, "css");
    await flush();
    expect(calls.map(({ entityType, options }) => [entityType, options])).toEqual([["webresource", webResourceQuery(name)]]);
    const response = cssResponse("a{color:red}");
    calls[0].request.resolve(response);
    expect(await load).toStrictEqual(readWebResource(response, name, "css"));
    expect(await load).toMatchObject({ ok: true, kind: "css", text: "a{color:red}" });
  });

  test("STORE-003: an icon", async () => {
    const { api, calls } = fakeWebApi();
    const name = unique("svg");
    const load = createWebResourceStore(api).load(name, "svg");
    await flush();
    calls[0].request.resolve(svgResponse());
    expect(await load).toStrictEqual({ ok: true, kind: "svg", name, dataUri: "data:image/svg+xml;base64," + b64("<svg/>") });
  });

  test("STORE-004: two loads before the first settles make one request", async () => {
    const { api, calls } = fakeWebApi();
    const store = createWebResourceStore(api);
    const name = unique();
    const first = store.load(name, "css");
    const second = store.load(name, "css");
    await flush();
    expect(calls).toHaveLength(1);
    calls[0].request.resolve(cssResponse());
    expect(await second).toStrictEqual(await first);
  });

  test("STORE-005: a load after it settles uses the cache and sets no timer", async () => {
    const { api, calls } = fakeWebApi();
    const store = createWebResourceStore(api);
    const name = unique();
    const first = store.load(name, "css");
    await flush();
    calls[0].request.resolve(cssResponse());
    const firstResult = await first;
    await flush();
    const again = await store.load(name, "css");
    expect(calls).toHaveLength(1);
    expect(again).toStrictEqual(firstResult);
    expect(jest.getTimerCount()).toBe(0);
  });

  test("STORE-006: names are cached ignoring case", async () => {
    const { api, calls } = fakeWebApi();
    const store = createWebResourceStore(api);
    const id = ++counter;
    const loads = [store.load(`wbtest_X${id}.css`, "css"), store.load(`WBTEST_x${id}.CSS`, "css")];
    await flush();
    calls[0]?.request.resolve(cssResponse());
    await Promise.all(loads);
    await store.load(`WbTeSt_X${id}.Css`, "css");
    expect(calls).toHaveLength(1);
  });

  test("STORE-007: different names make separate requests", async () => {
    const { api, calls } = fakeWebApi();
    const store = createWebResourceStore(api);
    const a = unique();
    const b = unique();
    void store.load(a, "css");
    void store.load(b, "css");
    await flush();
    expect(calls.map((call) => call.options)).toEqual([webResourceQuery(a), webResourceQuery(b)]);
  });

  describe("assumes G-21: the request is cached, and each caller's result is checked for its own kind", () => {
    test("STORE-008: css and svg loads of one name", async () => {
      const { api, calls } = fakeWebApi();
      const store = createWebResourceStore(api);
      const name = unique();
      const asCss = store.load(name, "css");
      const asSvg = store.load(name, "svg");
      await flush();
      expect(calls).toHaveLength(1);
      calls[0].request.resolve(cssResponse());
      expect(await asCss).toMatchObject({ ok: true, kind: "css" });
      expect(await asSvg).toMatchObject({ ok: false, problem: "wrongType" });
    });
  });

  test("STORE-009: 50 loads in one tick make one request", async () => {
    const { api, calls } = fakeWebApi();
    const store = createWebResourceStore(api);
    const name = unique();
    const loads = Array.from({ length: 50 }, () => store.load(name, "css"));
    await flush();
    expect(calls).toHaveLength(1);
    calls[0].request.resolve(cssResponse());
    await Promise.all(loads);
  });

  test("STORE-025: read problems aren't hidden as requestFailed", async () => {
    const { api, calls } = fakeWebApi();
    const name = unique();
    const load = createWebResourceStore(api).load(name, "css");
    await flush();
    calls[0].request.resolve(null);
    expect(await load).toMatchObject({ ok: false, problem: "notFound", name });
  });

  test("STORE-027: no request until load is called", () => {
    const retrieveMultipleRecords = jest.fn((): Promise<unknown> => Promise.resolve(cssResponse()));
    createWebResourceStore({ retrieveMultipleRecords });
    expect(retrieveMultipleRecords).not.toHaveBeenCalled();
  });

  test("STORE-029: a failure for one name doesn't affect another", async () => {
    const { api, calls } = fakeWebApi();
    const store = createWebResourceStore(api);
    const a = unique();
    const b = unique();
    const loadA = store.load(a, "css");
    const loadB = store.load(b, "css");
    await flush();
    calls[0].request.reject(new Error("503"));
    calls[1].request.resolve(cssResponse());
    expect(await loadA).toMatchObject({ ok: false, problem: "requestFailed", name: a });
    expect(await loadB).toMatchObject({ ok: true, name: b });
  });

  describe("assumes G-21: caches are per store", () => {
    test("STORE-026: two stores each make their own request", async () => {
      const first = fakeWebApi();
      const second = fakeWebApi();
      const name = unique();
      void createWebResourceStore(first.api).load(name, "css");
      void createWebResourceStore(second.api).load(name, "css");
      await flush();
      expect(first.calls).toHaveLength(1);
      expect(second.calls).toHaveLength(1);
    });
  });
});

describe("createWebResourceStore: failures never reject", () => {
  test("STORE-010: a rejected request resolves requestFailed, naming the resource", async () => {
    const { api, calls } = fakeWebApi();
    const name = unique();
    const load = track(createWebResourceStore(api).load(name, "css"));
    await flush();
    calls[0].request.reject(new Error("503"));
    await flush();
    expect(load.rejected).toBe(false);
    expect(load.value).toMatchObject({ ok: false, problem: "requestFailed", name });
    expect(load.value?.ok === false ? load.value.message : "").toContain(name);
  });

  test.each([
    ["undefined", undefined],
    ["null", null],
    ["a string", "x"],
    ["an object with a number message", { message: 42 }],
    [
      "an object whose message getter throws",
      {
        get message(): string {
          throw new Error("getter");
        },
      },
    ],
  ])("STORE-011: a rejection with %s", async (_label, reason) => {
    const { api, calls } = fakeWebApi();
    const name = unique();
    const load = track(createWebResourceStore(api).load(name, "css"));
    await flush();
    calls[0].request.reject(reason);
    await flush();
    expect(load.rejected).toBe(false);
    expect(load.value).toMatchObject({ ok: false, problem: "requestFailed", name });
  });

  test("STORE-012: a synchronous throw", async () => {
    const api: WebApiLike = {
      retrieveMultipleRecords: () => {
        throw new Error("sync");
      },
    };
    const name = unique();
    let load: Promise<WebResourceResult> | undefined;
    expect(() => (load = createWebResourceStore(api).load(name, "css"))).not.toThrow();
    const tracked = track(load!);
    await flush();
    expect(tracked.rejected).toBe(false);
    expect(tracked.value).toMatchObject({ ok: false, problem: "requestFailed", name });
  });

  test("STORE-013: a failure is cached, whatever the case or kind", async () => {
    const { api, calls } = fakeWebApi();
    const store = createWebResourceStore(api);
    const name = unique();
    const first = store.load(name, "css");
    await flush();
    calls[0].request.reject(new Error("503"));
    await first;
    expect(await store.load(name.toUpperCase(), "svg")).toMatchObject({ ok: false, problem: "requestFailed" });
    expect(calls).toHaveLength(1);
  });

  test("STORE-022: no webAPI (the form designer preview)", async () => {
    const store = createWebResourceStore(undefined);
    const a = unique();
    const b = unique("svg");
    const results = await Promise.all([store.load(a, "css"), store.load(b, "svg")]);
    expect(results[0]).toMatchObject({ ok: false, problem: "requestFailed", name: a });
    expect(results[1]).toMatchObject({ ok: false, problem: "requestFailed", name: b });
    expect(results[0].ok === false ? results[0].message : "").toContain(a);
    expect(results[1].ok === false ? results[1].message : "").toContain(b);
    expect(jest.getTimerCount()).toBe(0);
  });

  describe("assumes G-21: a webAPI without the method counts as missing", () => {
    test.each([
      ["null", null],
      ["an empty object", {}],
      ["a method that isn't a function", { retrieveMultipleRecords: 42 }],
    ])("STORE-023: %s", async (_label, api) => {
      const name = unique();
      let load: Promise<WebResourceResult> | undefined;
      expect(() => (load = createWebResourceStore(api as unknown as WebApiLike).load(name, "css"))).not.toThrow();
      expect(await load).toMatchObject({ ok: false, problem: "requestFailed", name });
    });
  });

  test.each([
    ["undefined", () => undefined],
    ["a plain response object", () => cssResponse()],
  ])("STORE-024: a method returning %s never throws or rejects", async (_label, method) => {
    const api = { retrieveMultipleRecords: method } as unknown as WebApiLike;
    const name = unique();
    let load: Promise<WebResourceResult> | undefined;
    expect(() => (load = createWebResourceStore(api).load(name, "css"))).not.toThrow();
    const tracked = track(load!);
    await advance(REQUEST_TIMEOUT_MS);
    await flush();
    expect(tracked.rejected).toBe(false);
    expect(tracked.settled).toBe(true);
    expect(typeof tracked.value?.ok).toBe("boolean");
  });
});

describe("createWebResourceStore: the timeout", () => {
  test("STORE-014: pending at 9,999 ms, timeout at 10,000 ms", async () => {
    const { api } = fakeWebApi();
    const name = unique();
    const load = track(createWebResourceStore(api).load(name, "css"));
    await advance(9_999);
    await flush();
    expect(load.settled).toBe(false);
    await advance(1);
    await flush();
    expect(load.value).toMatchObject({ ok: false, problem: "timeout", name });
    expect(load.value?.ok === false ? load.value.message : "").toContain(name);
  });

  test("STORE-015: a custom timeout", async () => {
    const { api } = fakeWebApi();
    const load = track(createWebResourceStore(api, { timeoutMs: 500 }).load(unique(), "css"));
    await advance(499);
    await flush();
    expect(load.settled).toBe(false);
    await advance(1);
    await flush();
    expect(load.value).toMatchObject({ ok: false, problem: "timeout" });
  });

  test.each([
    ["no options", undefined],
    ["empty options", {}],
  ])("STORE-016: %s use 10,000 ms", async (_label, options) => {
    const { api } = fakeWebApi();
    const load = track(createWebResourceStore(api, options).load(unique(), "css"));
    await advance(9_999);
    await flush();
    expect(load.settled).toBe(false);
    await advance(1);
    await flush();
    expect(load.value).toMatchObject({ ok: false, problem: "timeout" });
  });

  test("STORE-017: a timeout is cached, even if the response arrives later", async () => {
    const { api, calls } = fakeWebApi();
    const store = createWebResourceStore(api);
    const name = unique();
    const load = track(store.load(name, "css"));
    await advance(REQUEST_TIMEOUT_MS);
    await flush();
    calls[0].request.resolve(cssResponse());
    await flush();
    expect(load.value).toMatchObject({ ok: false, problem: "timeout" });
    expect(await store.load(name, "css")).toMatchObject({ ok: false, problem: "timeout" });
    expect(calls).toHaveLength(1);
  });

  test("STORE-018: a rejection after the timeout isn't unhandled", async () => {
    const { api, calls } = fakeWebApi();
    const load = track(createWebResourceStore(api).load(unique(), "css"));
    await advance(REQUEST_TIMEOUT_MS);
    await flush();
    calls[0].request.reject(new Error("late"));
    await flush();
    expect(unhandled).not.toHaveBeenCalled();
    expect(load.value).toMatchObject({ ok: false, problem: "timeout" });
  });

  describe("assumes G-21: a caller that joins late shares the first timer", () => {
    test("STORE-019", async () => {
      const { api } = fakeWebApi();
      const store = createWebResourceStore(api);
      const name = unique();
      const first = track(store.load(name, "css"));
      await advance(9_000);
      const second = track(store.load(name, "css"));
      await advance(1_000);
      await flush();
      expect(first.value).toMatchObject({ problem: "timeout" });
      expect(second.value).toMatchObject({ problem: "timeout" });
    });
  });

  test("STORE-020: a response just in time", async () => {
    const { api, calls } = fakeWebApi();
    const load = track(createWebResourceStore(api).load(unique(), "css"));
    await advance(9_999);
    calls[0].request.resolve(cssResponse());
    await flush();
    expect(load.value).toMatchObject({ ok: true });
    expect(jest.getTimerCount()).toBe(0);
  });

  test.each([
    ["success", (call: Call) => call.request.resolve(cssResponse())],
    ["rejection", (call: Call) => call.request.reject(new Error("503"))],
  ])("STORE-021: no timer is left after %s", async (_label, settle) => {
    const { api, calls } = fakeWebApi();
    const load = createWebResourceStore(api).load(unique(), "css");
    await flush();
    settle(calls[0]);
    await load;
    await flush();
    expect(jest.getTimerCount()).toBe(0);
  });

  test("STORE-021: no timer is left after a synchronous throw or a timeout", async () => {
    const throwing: WebApiLike = {
      retrieveMultipleRecords: () => {
        throw new Error("sync");
      },
    };
    await createWebResourceStore(throwing).load(unique(), "css");
    await flush();
    expect(jest.getTimerCount()).toBe(0);

    const { api } = fakeWebApi();
    const load = createWebResourceStore(api).load(unique(), "css");
    await advance(REQUEST_TIMEOUT_MS);
    await load;
    await flush();
    expect(jest.getTimerCount()).toBe(0);
  });

  describe("assumes G-21: an invalid timeout uses the default", () => {
    test.each([[0], [-1], [NaN]])("STORE-028: timeoutMs %p", async (timeoutMs) => {
      const { api } = fakeWebApi();
      let load: Promise<WebResourceResult> | undefined;
      expect(() => (load = createWebResourceStore(api, { timeoutMs }).load(unique(), "css"))).not.toThrow();
      const tracked = track(load!);
      await advance(9_999);
      await flush();
      expect(tracked.settled).toBe(false);
      await advance(1);
      await flush();
      expect(tracked.value).toMatchObject({ ok: false, problem: "timeout" });
    });
  });

  test.each([[0], [-1], [NaN], [Infinity]])("STORE-028: timeoutMs %p doesn't throw, and a quick response is ok", async (timeoutMs) => {
    const { api, calls } = fakeWebApi();
    let load: Promise<WebResourceResult> | undefined;
    expect(() => (load = createWebResourceStore(api, { timeoutMs }).load(unique(), "css"))).not.toThrow();
    await flush();
    calls[0]?.request.resolve(cssResponse());
    expect(await load).toMatchObject({ ok: true });
  });
});
