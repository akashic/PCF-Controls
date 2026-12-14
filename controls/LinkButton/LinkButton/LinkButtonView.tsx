import * as React from "react";
import { Button, Field, FluentProvider, Input, makeStyles, webLightTheme, type Theme } from "@fluentui/react-components";
import type { DisplayState } from "./logic/display";
import type { DisplayAs, IconStyle } from "./logic/types";

/** The icon, as far as it has loaded. */
export type IconState =
  | { readonly status: "none" }
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly dataUri: string; readonly style: IconStyle };

export interface LinkButtonViewProps {
  readonly state: DisplayState;
  readonly displayAs: DisplayAs;
  readonly styleClasses: readonly string[];
  readonly icon: IconState;
  /** The `title` to show on the anchor: the URL, plus the full text when it's cut off. */
  readonly title: string | null;
  readonly draft: string;
  readonly error: string | null;
  readonly maxLength: number | null;
  readonly theme: Theme | undefined;
  readonly textRef: React.Ref<HTMLSpanElement>;
  readonly editButtonRef: React.Ref<HTMLButtonElement>;
  readonly onAnchorEnter: () => void;
  readonly onEdit: () => void;
  readonly onDraftChange: (value: string) => void;
  readonly onInputKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  readonly onInputBlur: () => void;
}

const useStyles = makeStyles({
  // The provider only carries the theme (CSS variables) to the control; it mustn't paint or size anything.
  provider: { backgroundColor: "transparent", color: "inherit", minWidth: 0, maxWidth: "100%" },
});

/** Hidden visually but read by screen readers. Inline, so a project stylesheet can't reveal it by accident. */
const VISUALLY_HIDDEN: React.CSSProperties = {
  position: "absolute",
  width: "1px",
  height: "1px",
  padding: 0,
  margin: "-1px",
  overflow: "hidden",
  clip: "rect(0, 0, 0, 0)",
  whiteSpace: "nowrap",
  border: 0,
};

const EditIcon = (): React.ReactElement => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
    <path
      fill="currentColor"
      d="M13.85 2.15a1.71 1.71 0 0 0-2.42 0l-8.1 8.1a1 1 0 0 0-.26.45l-.85 3.02a.5.5 0 0 0 .62.62l3.02-.85a1 1 0 0 0 .45-.26l8.1-8.1a1.71 1.71 0 0 0 0-2.42l-.56-.56Zm-1.71.7a.71.71 0 0 1 1 0l.56.56a.71.71 0 0 1 0 1L12.5 5.6 10.4 3.5l1.74-.65ZM9.7 4.2l2.1 2.1-6.5 6.5-2.6.73.73-2.6L9.7 4.2Z"
    />
  </svg>
);

function IconView({ icon }: { icon: IconState }): React.ReactElement | null {
  if (icon.status === "none") return null;
  // While loading, an empty box of the icon's size keeps the text from jumping when it arrives.
  if (icon.status === "loading") return <span className="linkbutton__icon" aria-hidden="true" />;
  if (icon.style === "original") {
    return <img className="linkbutton__icon linkbutton__icon--image" src={icon.dataUri} alt="" aria-hidden="true" />;
  }
  // Base64 never contains quotes or brackets, so it can't break out of url("…"); whitespace would end the string, so drop it.
  const mask = `url("${icon.dataUri.replace(/\s+/g, "")}")`;
  return <span className="linkbutton__icon linkbutton__icon--mask" aria-hidden="true" style={{ maskImage: mask, WebkitMaskImage: mask }} />;
}

export function LinkButtonView(props: LinkButtonViewProps): React.ReactElement {
  const styles = useStyles();
  const { state, displayAs, styleClasses, icon, theme } = props;
  const inputShown = state.kind === "editing" || state.kind === "emptyEditable";
  const rootClass = [
    "linkbutton",
    `linkbutton--${displayAs}`,
    icon.status !== "none" ? "linkbutton--has-icon" : null,
    inputShown ? "linkbutton--editing" : null,
    ...styleClasses,
  ]
    .filter(Boolean)
    .join(" ");

  const editButton =
    "showEdit" in state && state.showEdit ? (
      <Button
        className="linkbutton__edit"
        appearance="subtle"
        size="small"
        icon={<EditIcon />}
        aria-label="Edit URL"
        title="Edit URL"
        onClick={props.onEdit}
        ref={props.editButtonRef}
      />
    ) : null;

  let body: React.ReactNode;
  switch (state.kind) {
    case "notReadable":
      body = <span className="linkbutton__empty">***</span>;
      break;
    case "emptyReadOnly":
      body = <span className="linkbutton__empty">—</span>;
      break;
    case "noText":
      body = (
        <>
          <span className="linkbutton__empty">—</span>
          {editButton}
        </>
      );
      break;
    case "unsafe":
      body = (
        <>
          <span className="linkbutton__plain">{state.text}</span>
          {editButton}
        </>
      );
      break;
    case "editing":
    case "emptyEditable":
      body = (
        <Field className="linkbutton__input" validationState={props.error ? "error" : "none"} validationMessage={props.error ?? undefined}>
          <Input
            type="url"
            aria-label="URL"
            value={props.draft}
            maxLength={props.maxLength ?? undefined}
            autoFocus={state.kind === "editing"}
            onChange={(_event, data) => props.onDraftChange(data.value)}
            onKeyDown={props.onInputKeyDown}
            onBlur={props.onInputBlur}
          />
        </Field>
      );
      break;
    case "link":
      body = (
        <>
          <a
            className="linkbutton__anchor"
            href={state.href}
            target={state.target ?? undefined}
            rel={state.rel}
            title={props.title ?? state.title}
            onMouseEnter={props.onAnchorEnter}
            onFocus={props.onAnchorEnter}
          >
            <span className="linkbutton__text" ref={props.textRef}>
              {state.text}
            </span>
            {state.newTabNote ? <span style={VISUALLY_HIDDEN}> (opens in a new tab)</span> : null}
            <IconView icon={icon} />
          </a>
          {editButton}
        </>
      );
      break;
  }

  return (
    <FluentProvider theme={theme ?? webLightTheme} className={styles.provider}>
      <span className={rootClass}>{body}</span>
    </FluentProvider>
  );
}
