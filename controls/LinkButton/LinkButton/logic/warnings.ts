import { notImplemented } from "./notImplemented";
import type { Warning } from "./types";

/**
 * Logging each warning at most once per page (requirements §5.7). The control
 * creates one warner at module scope and passes it `console.warn`.
 */

/**
 * Returns a function that passes `warning.message` to `log` the first time it sees
 * `warning.key`, and does nothing for that key afterwards. Each warner has its own memory.
 */
export function createWarner(log: (message: string) => void): (warning: Warning) => void {
  return notImplemented("createWarner");
}
