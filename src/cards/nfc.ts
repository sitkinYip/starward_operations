import { buildInviteDeepLink, validEnvelope } from "./app-launch";
import { bindLaunchControls } from "./launch-controls";

const actions = document.querySelector<HTMLElement>(".launch-actions");
if (actions) {
  if (window.location.href.length <= 2048 && !window.location.hash && validEnvelope(window.location.search, false)) {
    bindLaunchControls(actions, buildInviteDeepLink(window.location.search), true);
  } else {
    actions.textContent = "邀请链接无效，请联系邀请人重新获取。";
  }
}
