import { createRoot } from "react-dom/client";
import "./cards.css";
import "./launch.css";
import { InviteStatus } from "./InviteStatus";
import { parseInvite, parseShortInvite } from "./parser";
import { loadShortInvite, readInviteId } from "./short-invite";

declare const __INVITE_DOWNLOAD_URL__: string;
declare const __INVITE_API_ORIGIN__: string;

const root = createRoot(document.getElementById("invitation")!);
const storeUrl = __INVITE_DOWNLOAD_URL__;
const search = window.location.search;
const invite = window.location.href.length > 2048 || window.location.hash
  ? {kind:"invalid"} as const : readInviteId(search);

function renderCard({ theme: { Card }, props }: ReturnType<typeof parseInvite>) {
  root.render(<Card {...props} storeUrl={storeUrl} />);
}

async function renderShortInvite(code: string) {
  root.render(<InviteStatus kind="loading" storeUrl={storeUrl} />);
  const result = await loadShortInvite(code, __INVITE_API_ORIGIN__);
  if (result.kind === "success") {
    const card = parseShortInvite(result.data, search);
    if (card) renderCard(card);
    else root.render(<InviteStatus kind="invalid" storeUrl={storeUrl} />);
  } else {
    root.render(<InviteStatus kind={result.kind} storeUrl={storeUrl} onRetry={() => void renderShortInvite(code)} />);
  }
}

if (invite.kind === "query") {
  renderCard(parseInvite(search));
} else if (invite.kind === "invalid") {
  root.render(<InviteStatus kind="invalid" storeUrl={storeUrl} />);
} else {
  void renderShortInvite(invite.code);
}
