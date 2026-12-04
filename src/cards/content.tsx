import { useEffect, useRef } from "react";
import { LaunchFallback } from "./LaunchPanels";
import { bindLaunchControls } from "./launch-controls";
import type { CardProps } from "./types";

export function Note({ note }: Pick<CardProps, "note">) {
  return (
    <div className="invite-note">
      {note.split(/\n+/).map((line, index) => <p key={index}>{line}</p>)}
    </div>
  );
}

export function PrimaryAction({ cta, deepLink, storeUrl }: Pick<CardProps, "cta" | "deepLink" | "storeUrl">) {
  const actions = useRef<HTMLDivElement>(null);
  useEffect(() => bindLaunchControls(actions.current!, deepLink), [deepLink, cta]);

  return (
    <div className="launch-actions" ref={actions}>
      <button className="invite-action" type="button" data-launch-button disabled>
        <span data-launch-label>{cta}</span>
        <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none">
          <path d="M3 12h17m-7-7 7 7-7 7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <LaunchFallback storeUrl={storeUrl} />
    </div>
  );
}

interface InstallProps {
  storeUrl: string;
  prompt: string;
  linkText: string;
}

export function InstallAction({ storeUrl, prompt, linkText }: InstallProps) {
  return (
    <footer className="invite-install">
      {storeUrl ? (
        <a href={storeUrl} rel="noreferrer" referrerPolicy="no-referrer">
          {prompt}<span>{linkText}</span>
        </a>
      ) : "鸿蒙版 · 邀请测试中"}
    </footer>
  );
}
