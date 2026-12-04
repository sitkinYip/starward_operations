import { buildInviteDeepLink } from "./app-launch";
import { bindLaunchControls } from "./launch-controls";

const actions = document.querySelector<HTMLElement>(".launch-actions");
if (actions) bindLaunchControls(actions, buildInviteDeepLink(window.location.search), true);
