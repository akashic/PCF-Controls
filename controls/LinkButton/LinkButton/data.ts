import { notImplemented } from "./logic/notImplemented";
import type { WebResourceKind } from "./logic/types";
import type { WebResourceResult } from "./logic/webResource";

/**
 * Loading web resources with a cache shared by every LinkButton on the page
 * (requirements §5.5). index.ts creates one store at module scope.
 * CONTRACT (requirements §7.5): implement the body only.
 */

/** The part of `context.webAPI` the store uses. */
export interface WebApiLike {
  retrieveMultipleRecords(entityType: string, options?: string): Promise<unknown>;
}

export interface WebResourceStore {
  /**
   * Loads and checks a web resource (webResource.ts `readWebResource`). Never rejects:
   * a failed request resolves `{ ok: false, problem: "requestFailed" }`, and one that
   * takes longer than the timeout resolves `{ ok: false, problem: "timeout" }`.
   * Requests are cached by name, ignoring case: every call for the same name, whatever
   * the kind or whether the first call has finished, makes at most one request. A
   * failed or timed-out request is also cached, so it isn't retried on the same page.
   * `name` must already be valid (config.ts `webResourceName`).
   */
  load(name: string, kind: WebResourceKind): Promise<WebResourceResult>;
}

/** Default request timeout. */
export const REQUEST_TIMEOUT_MS = 10_000;

/**
 * Creates a store. `webAPI` is undefined where the platform doesn't offer it
 * (for example the form designer preview): every load then resolves
 * `{ ok: false, problem: "requestFailed" }` without throwing.
 */
export function createWebResourceStore(
  webAPI: WebApiLike | undefined,
  options?: { readonly timeoutMs?: number },
): WebResourceStore {
  return notImplemented("createWebResourceStore");
}
