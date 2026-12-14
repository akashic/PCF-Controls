/**
 * Shared fixtures for the LinkButton tests (docs/test-plan.md §1.3).
 * Fixtures are built with Node built-ins only, never with the code under test.
 */

/** Base64 of the UTF-8 bytes of `text`. */
export function b64(text: string): string {
  return Buffer.from(text, "utf8").toString("base64");
}

/** Base64 of raw bytes (for invalid UTF-8). */
export function b64Bytes(bytes: readonly number[] | Buffer): string {
  return Buffer.from(bytes as number[]).toString("base64");
}

/** One `webresource` row as `retrieveMultipleRecords` returns it. */
export function row(webresourcetype: unknown, content: unknown, name: unknown = "wbtest_resource"): Record<string, unknown> {
  return { name, webresourcetype, content };
}

/** A `retrieveMultipleRecords` response. */
export function res(...rows: unknown[]): { entities: unknown[] } {
  return { entities: rows };
}

/** `n` bytes of ASCII. */
export const ascii = (n: number): string => "a".repeat(n);

/** `n` copies of "é", which is 2 bytes in UTF-8. */
export const twoByte = (n: number): string => "é".repeat(n);

export interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
  reject(reason: unknown): void;
}

export function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((_resolve, _reject) => {
    resolve = _resolve;
    reject = _reject;
  });
  return { promise, resolve, reject };
}

export interface Tracked<T> {
  settled: boolean;
  rejected: boolean;
  value: T | undefined;
  reason: unknown;
}

/** Records how a promise settles, so a test can assert "still pending". */
export function track<T>(promise: Promise<T>): Tracked<T> {
  const state: Tracked<T> = { settled: false, rejected: false, value: undefined, reason: undefined };
  void promise.then(
    (value) => {
      state.settled = true;
      state.value = value;
      return value;
    },
    (reason: unknown) => {
      state.settled = true;
      state.rejected = true;
      state.reason = reason;
    },
  );
  return state;
}

/** Freezes an object and everything it holds, so a function that mutates its input throws in the test. */
export function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) {
      deepFreeze((value as Record<string, unknown>)[key]);
    }
  }
  return value;
}

/** A small seeded PRNG (mulberry32), so fuzz failures reproduce. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random string of up to `maxTokens` tokens drawn from `tokens`. */
export function randomString(rng: () => number, tokens: readonly string[], maxTokens: number): string {
  const count = Math.floor(rng() * (maxTokens + 1));
  let out = "";
  for (let i = 0; i < count; i++) {
    out += tokens[Math.floor(rng() * tokens.length)];
  }
  return out;
}

/** Runs `fn` and fails if it takes `ms` milliseconds or more (ReDoS checks). The bound is generous for CI. */
export function expectFast<T>(fn: () => T, ms = 1000): T {
  const start = Date.now();
  const result = fn();
  const elapsed = Date.now() - start;
  if (elapsed >= ms) {
    throw new Error(`took ${elapsed} ms (limit ${ms} ms)`);
  }
  return result;
}

/** Calls `fn` and returns what it threw, or undefined. Used where "never throws" is the claim. */
export function thrownBy(fn: () => unknown): unknown {
  try {
    fn();
    return undefined;
  } catch (error) {
    return error;
  }
}
