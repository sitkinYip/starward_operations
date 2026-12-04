import { createAppLauncher, detectInAppBrowser } from "./app-launch";

export function bindLaunchControls(actions: HTMLElement, deepLink: string, nfc = false) {
  const button = actions.querySelector<HTMLButtonElement>("[data-launch-button]")!;
  const label = button.querySelector<HTMLElement>("[data-launch-label]")!;
  const fallback = actions.querySelector<HTMLElement>(".launch-fallback")!;
  const guide = document.querySelector<HTMLDialogElement>(".browser-guide")!;
  const close = guide.querySelector<HTMLButtonElement>(".browser-guide-close")!;
  const initialLabel = label.textContent;
  const inApp = detectInAppBrowser(navigator.userAgent);
  const listeners = new AbortController();
  const options = { signal: listeners.signal };

  const launcher = createAppLauncher(deepLink, state => {
    const opening = state === "opening";
    button.setAttribute("aria-disabled", String(opening));
    label.textContent = opening ? "正在尝试打开…" : state === "unavailable" ? "再试一次打开应用" : initialLabel;
    if (!opening) {
      fallback.hidden = state !== "unavailable";
      if (!fallback.hidden && fallback.getBoundingClientRect().bottom > window.innerHeight) {
        fallback.scrollIntoView({ block: "nearest" });
      }
    }
  });

  if (inApp) {
    if (inApp !== "wechat") {
      guide.querySelector("[data-browser-menu]")!.textContent = "在浏览器中打开";
      guide.querySelector("[data-nfc-outcome]")?.setAttribute("hidden", "");
    }
    close.addEventListener("click", () => guide.close(), options);
    guide.addEventListener("click", event => {
      if (event.target === guide) guide.close();
    }, options);
    if (nfc && inApp === "wechat") guide.setAttribute("open", "");
  }

  button.addEventListener("click", () => {
    if (inApp) {
      if (!guide.open) guide.showModal();
    } else {
      launcher.open();
    }
  }, options);
  button.disabled = false;

  return () => {
    launcher.dispose();
    listeners.abort();
    if (guide.open) guide.close();
  };
}
