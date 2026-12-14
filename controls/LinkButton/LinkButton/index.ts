import * as React from "react";
import { IInputs, IOutputs } from "./generated/ManifestTypes";
import { LinkButtonView } from "./LinkButtonView";

/**
 * Shows a URL column as a styled link or button (docs/requirements.md).
 * Scaffold only: the link, button, web resources and edit box arrive with the build.
 * Until then it never writes to the URL column, so it never calls notifyOutputChanged.
 */
export class LinkButton implements ComponentFramework.ReactControl<IInputs, IOutputs> {
  public init(): void {
    // Nothing to load yet.
  }

  public updateView(): React.ReactElement {
    return React.createElement(LinkButtonView);
  }

  public getOutputs(): IOutputs {
    // Nothing written yet.
    return {};
  }

  public destroy(): void {
    // Nothing to clean up yet.
  }
}
