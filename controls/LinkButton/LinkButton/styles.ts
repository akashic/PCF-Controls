import { prepareStylesheet } from "./logic/stylesheet";

/**
 * Adds a project stylesheet to the page once per web resource name (requirements §5.6).
 * It stays for the page's life: other LinkButtons on the page may share it.
 */
const injected = new Set<string>();

/** Injects `css` under `name` unless already there. Returns how many `@import` rules were removed (0 if skipped). Never throws. */
export function injectStylesheet(name: string, css: string): number {
  const key = name.toLowerCase();
  if (injected.has(key) || typeof document === "undefined") return 0;
  try {
    const prepared = prepareStylesheet(css);
    const style = document.createElement("style");
    style.setAttribute("data-linkbutton-css", name);
    style.textContent = prepared.css;
    document.head.appendChild(style);
    injected.add(key);
    return prepared.removedImports;
  } catch {
    return 0;
  }
}
