import * as React from "react";
import type { Theme } from "@fluentui/react-components";
import type { WebResourceStore } from "./data";
import { LinkButtonView, type IconState } from "./LinkButtonView";
import { parseConfig, type RawProperties } from "./logic/config";
import { resolveDisplay } from "./logic/display";
import type { Warning } from "./logic/types";
import { checkEdit, checkUrl } from "./logic/url";
import { injectStylesheet } from "./styles";

export interface LinkButtonControlProps {
  /** `context.parameters.url.raw` */
  readonly url: string | null;
  readonly urlReadable: boolean;
  readonly urlEditable: boolean;
  /** The URL column's maximum length, if the platform gives one. */
  readonly maxLength: number | null;
  readonly raw: RawProperties;
  readonly store: WebResourceStore;
  readonly warn: (warning: Warning) => void;
  readonly theme: Theme | undefined;
  /** Saves a new URL (null clears it); the PCF class calls notifyOutputChanged. */
  readonly onSave: (value: string | null) => void;
}

const asText = (value: unknown): string | null => (typeof value === "string" ? value : null);

/**
 * State, loading and editing for one LinkButton (requirements §5). The rules live in the
 * pure logic modules; this component only wires them to React and the platform.
 */
export function LinkButtonControl(props: LinkButtonControlProps): React.ReactElement {
  const { url, urlReadable, urlEditable, maxLength, raw, store, warn, theme, onSave } = props;

  const parsed = React.useMemo(
    () => parseConfig(raw),
    // raw is a new object on every updateView, so depend on its values.
    [raw.displayText, raw.fallbackText, raw.displayAs, raw.openIn, raw.cssWebResource, raw.styleClass, raw.iconWebResource, raw.iconStyle, raw.displayTextBound],
  );
  const { config } = parsed;
  React.useEffect(() => parsed.warnings.forEach(warn), [parsed, warn]);

  // The project's stylesheet: loaded once per name per page, injected once.
  React.useEffect(() => {
    const name = config.cssWebResource;
    if (!name) return;
    const load = async (): Promise<void> => {
      const result = await store.load(name, "css");
      if (!result.ok) {
        warn({ key: `webResource:css:${name.toLowerCase()}:${result.problem}`, message: result.message });
      } else if (result.kind === "css") {
        const removed = injectStylesheet(result.name, result.text);
        if (removed > 0) {
          warn({ key: `webResource:css:${name.toLowerCase()}:import`, message: `CSS web resource "${name}": removed ${removed} @import rule(s) or @import text; @import isn't supported.` });
        }
      }
    };
    void load();
  }, [config.cssWebResource, store, warn]);

  // The icon.
  const [iconData, setIconData] = React.useState<{ name: string; dataUri: string | null } | null>(null);
  React.useEffect(() => {
    const name = config.iconWebResource;
    if (!name) return;
    let live = true;
    const load = async (): Promise<void> => {
      const result = await store.load(name, "svg");
      if (!live) return;
      if (result.ok && result.kind === "svg") {
        setIconData({ name, dataUri: result.dataUri });
      } else {
        if (!result.ok) warn({ key: `webResource:svg:${name.toLowerCase()}:${result.problem}`, message: result.message });
        setIconData({ name, dataUri: null });
      }
    };
    void load();
    return () => {
      live = false;
    };
  }, [config.iconWebResource, store, warn]);
  const icon: IconState = !config.iconWebResource
    ? { status: "none" }
    : iconData?.name !== config.iconWebResource
      ? { status: "loading" }
      : iconData.dataUri === null
        ? { status: "none" }
        : { status: "ready", dataUri: iconData.dataUri, style: config.iconStyle };

  // Editing.
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const skipBlur = React.useRef(false);
  const restoreFocus = React.useRef(false);
  const editButtonRef = React.useRef<HTMLButtonElement>(null);

  // A business rule or a deactivation can lock the field while the box is open: close it and drop the draft.
  React.useEffect(() => {
    if (!urlEditable && editing) {
      setEditing(false);
      setError(null);
    }
  }, [urlEditable, editing]);

  const state = resolveDisplay({
    url,
    urlReadable,
    urlEditable,
    displayText: asText(raw.displayText),
    fallbackText: asText(raw.fallbackText),
    displayAs: config.displayAs,
    openIn: config.openIn,
    editing,
  });

  // A stored URL that isn't an accepted link shows as text, with one console warning (requirements §5.1).
  const unsafeUrl = state.kind === "unsafe" ? (url ?? "") : null;
  React.useEffect(() => {
    if (unsafeUrl === null) return;
    const result = checkUrl(unsafeUrl);
    const problem = result.ok ? "unknown" : result.problem;
    warn({ key: `url:${problem}:${unsafeUrl}`, message: `The URL "${unsafeUrl}" isn't an accepted link (${problem}), so it's shown as plain text.` });
  }, [unsafeUrl, warn]);

  // When the box closes after Enter or Escape, focus goes back to the edit button (requirements §5.3).
  React.useEffect(() => {
    if (!editing && restoreFocus.current) {
      restoreFocus.current = false;
      editButtonRef.current?.focus();
    }
  }, [editing, state.kind]);

  const startEditing = React.useCallback(() => {
    setDraft(url ?? "");
    setError(null);
    setEditing(true);
  }, [url]);

  const save = (): boolean => {
    const result = checkEdit(draft, maxLength);
    if (!result.ok) {
      setError(result.message);
      return false;
    }
    setError(null);
    if ((result.value ?? "") !== (url ?? "").trim()) onSave(result.value);
    setEditing(false);
    return true;
  };

  const cancel = (): void => {
    setError(null);
    setDraft("");
    setEditing(false);
  };

  const onInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === "Enter") {
      event.preventDefault();
      if (save()) {
        skipBlur.current = true;
        restoreFocus.current = state.kind === "editing";
      }
    } else if (event.key === "Escape" && state.kind === "editing") {
      event.preventDefault();
      event.stopPropagation();
      skipBlur.current = true;
      restoreFocus.current = true;
      cancel();
    } else if (event.key === "Escape" && state.kind === "emptyEditable") {
      // The box for a blank URL stays open, so cancelling means discarding what was typed (§5.3).
      event.preventDefault();
      event.stopPropagation();
      setDraft("");
      setError(null);
    }
  };

  const onInputBlur = (): void => {
    if (skipBlur.current) {
      skipBlur.current = false;
      return;
    }
    save();
  };

  // The tooltip adds the full text only when it's cut off; measured when the pointer or focus arrives.
  const textRef = React.useRef<HTMLSpanElement>(null);
  const [title, setTitle] = React.useState<string | null>(null);
  const onAnchorEnter = React.useCallback(() => {
    if (state.kind !== "link") return;
    const element = textRef.current;
    const truncated = element !== null && element.scrollWidth > element.clientWidth;
    setTitle(truncated ? `${state.text}\n${state.href}` : state.href);
  }, [state]);

  return (
    <LinkButtonView
      state={state}
      displayAs={config.displayAs}
      styleClasses={config.styleClasses}
      icon={icon}
      title={title}
      draft={draft}
      error={error}
      maxLength={maxLength}
      theme={theme}
      textRef={textRef}
      editButtonRef={editButtonRef}
      onAnchorEnter={onAnchorEnter}
      onEdit={startEditing}
      onDraftChange={setDraft}
      onInputKeyDown={onInputKeyDown}
      onInputBlur={onInputBlur}
    />
  );
}
