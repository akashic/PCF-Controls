import * as React from "react";
import type { Theme } from "@fluentui/react-components";
import { IInputs, IOutputs } from "./generated/ManifestTypes";
import { createWebResourceStore, type WebApiLike, type WebResourceStore } from "./data";
import { LinkButtonControl } from "./LinkButtonControl";
import { createWarner } from "./logic/warnings";

/** One cache and one warning memory for every LinkButton on the page (requirements §5.5, §5.7). */
const warn = createWarner((message) => console.warn(`LinkButton: ${message}`));
let store: WebResourceStore | undefined;

/**
 * Shows a URL column as a styled link or button (controls/LinkButton/docs/requirements.md).
 * Writes the URL only when the user saves an edit.
 */
export class LinkButton implements ComponentFramework.ReactControl<IInputs, IOutputs> {
  private notifyOutputChanged: (() => void) | undefined;
  private saved: { readonly value: string | null } | null = null;

  public init(_context: ComponentFramework.Context<IInputs>, notifyOutputChanged: () => void): void {
    this.notifyOutputChanged = notifyOutputChanged;
  }

  public updateView(context: ComponentFramework.Context<IInputs>): React.ReactElement {
    // Optional chaining everywhere: a host may leave out inputs (e.g. the designer preview), and
    // the control must never throw while rendering.
    const p = context.parameters;
    store ??= createWebResourceStore(context.webAPI as WebApiLike | undefined);
    const url = p.url;
    const displayText = p.displayText;
    return React.createElement(LinkButtonControl, {
      url: url?.raw ?? null,
      urlReadable: url?.security?.readable !== false,
      urlEditable: !context.mode?.isControlDisabled && url?.security?.editable !== false,
      maxLength: typeof url?.attributes?.MaxLength === "number" ? url.attributes.MaxLength : null,
      raw: {
        // A bound text column the user can't read counts as blank (requirements §5.1).
        displayText: displayText?.security?.readable === false ? null : (displayText?.raw ?? null),
        fallbackText: p.fallbackText?.raw ?? null,
        displayAs: p.displayAs?.raw ?? null,
        openIn: p.openIn?.raw ?? null,
        cssWebResource: p.cssWebResource?.raw ?? null,
        styleClass: p.styleClass?.raw ?? null,
        iconWebResource: p.iconWebResource?.raw ?? null,
        iconStyle: p.iconStyle?.raw ?? null,
        // VERIFY L-1: a column-bound input is expected to carry the column's metadata; a static one doesn't.
        displayTextBound: Boolean(displayText?.attributes?.LogicalName),
      },
      store,
      warn,
      theme: context.fluentDesignLanguage?.tokenTheme as Theme | undefined,
      onSave: this.save,
    });
  }

  public getOutputs(): IOutputs {
    // undefined clears the column (VERIFY L-6).
    return this.saved ? { url: this.saved.value ?? undefined } : {};
  }

  public destroy(): void {
    // Nothing to clean up: the store and stylesheets are shared by the page.
  }

  private readonly save = (value: string | null): void => {
    this.saved = { value };
    this.notifyOutputChanged?.();
  };
}
