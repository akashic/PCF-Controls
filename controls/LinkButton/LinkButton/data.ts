import type { WebResourceKind } from "./logic/types";
import { readWebResource, webResourceQuery, type WebResourceResult } from "./logic/webResource";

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
  const timeoutMs =
    typeof options?.timeoutMs === "number" && Number.isFinite(options.timeoutMs) && options.timeoutMs > 0 ? options.timeoutMs : REQUEST_TIMEOUT_MS;
  const requests = new Map<string, Promise<Response>>();

  const request = (name: string): Promise<Response> => {
    if (!webAPI) return Promise.resolve({ ok: false, problem: "requestFailed", detail: "the Web API isn't available here" });
    let pending: Promise<unknown>;
    try {
      pending = Promise.resolve(webAPI.retrieveMultipleRecords("webresource", webResourceQuery(name)));
    } catch (error) {
      return Promise.resolve({ ok: false, problem: "requestFailed", detail: describeError(error) });
    }
    return new Promise<Response>((resolve) => {
      const timer = setTimeout(() => resolve({ ok: false, problem: "timeout", detail: `no response after ${timeoutMs} ms` }), timeoutMs);
      const settle = async (): Promise<void> => {
        try {
          resolve({ ok: true, response: await pending });
        } catch (error) {
          resolve({ ok: false, problem: "requestFailed", detail: describeError(error) });
        } finally {
          clearTimeout(timer);
        }
      };
      void settle();
    });
  };

  return {
    load(name: string, kind: WebResourceKind): Promise<WebResourceResult> {
      const key = name.toLowerCase();
      let pending = requests.get(key);
      if (!pending) {
        pending = request(name);
        requests.set(key, pending);
      }
      return pending.then((outcome) => {
        if (outcome.ok) return readWebResource(outcome.response, name, kind);
        const label = kind === "css" ? "CSS" : "Icon";
        return { ok: false, name, problem: outcome.problem, message: `${label} web resource "${name}" couldn't be loaded: ${outcome.detail}.` };
      });
    },
  };
}

/** What one request produced, cached per name. */
type Response =
  | { readonly ok: true; readonly response: unknown }
  | { readonly ok: false; readonly problem: "requestFailed" | "timeout"; readonly detail: string };

/** The error's message, or a fallback when reading it throws (a hostile getter, a revoked proxy). Never throws. */
function describeError(error: unknown): string {
  try {
    const message = typeof error === "object" && error !== null ? (error as { message?: unknown }).message : undefined;
    return typeof message === "string" ? message : String(error);
  } catch {
    return "unknown error";
  }
}
