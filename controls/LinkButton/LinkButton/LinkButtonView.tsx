import * as React from "react";
import { Text } from "@fluentui/react-components";

/** Placeholder until the link, button, icon and edit box are built: the empty state from the requirements §5.8. */
export function LinkButtonView(): React.ReactElement {
  return (
    <span className="linkbutton">
      <Text className="linkbutton__empty">—</Text>
    </span>
  );
}
