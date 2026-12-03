import type { CardProps } from "./types";

export function Note({ note }: Pick<CardProps, "note">) {
  return (
    <div className="invite-note">
      {note.split(/\n+/).map((line, index) => <p key={index}>{line}</p>)}
    </div>
  );
}

export function PrimaryAction({ cta, href }: Pick<CardProps, "cta" | "href">) {
  return (
    <a className="invite-action" href={href} rel="noreferrer" referrerPolicy="no-referrer">
      <span>{cta}</span>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none">
        <path d="M3 12h17m-7-7 7 7-7 7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </a>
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
