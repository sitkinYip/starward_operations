export const inviteControls = /[\u0000-\u001f\u007f-\u009f\ud800-\udfff]/u;
const linkKeys = new Set(["account", "initialPassword", "assignmentId", "code", "letterId", "loginRevision"]);

export function validRevision(value: string) {
  return /^[1-9]\d{0,15}$/.test(value) && Number.isSafeInteger(Number(value));
}

// Validate the complete envelope before decoding any fields. Never strip a bad
// short code and then treat the remaining credentials as a parameter-only card.
export function validEnvelope(search: string, web: boolean) {
  if (search.length > 2048) return false;
  if (!search) return web;
  const seen = new Set<string>();
  const allowed = web ? new Set(["id","theme","to","title","note","meta","cta",
    "account","assignmentId","letterId","initialPassword","loginRevision"]) : new Set(["v", ...linkKeys]);
  for (const pair of search.replace(/^\?/, "").split("&")) {
    const index = pair.indexOf("=");
    const key = pair.slice(0,index);
    if (index < 1 || index === pair.length-1 || !allowed.has(key) || seen.has(key)) return false;
    seen.add(key);
    try { decodeURIComponent(pair.slice(index+1)); } catch { return false; }
  }
  const fields = readInviteFields(search, allowed);
  const codeKey = web ? "id" : "code";
  if (!web && singleInviteField(fields, "v") !== "1") return false;
  if (seen.has(codeKey) && !/^[A-Za-z0-9_-]{6,32}$/.test(singleInviteField(fields,codeKey))) return false;
  if (seen.has("loginRevision") && (!seen.has(codeKey) || !seen.has("initialPassword") ||
    !validRevision(singleInviteField(fields,"loginRevision")))) return false;
  for (const key of ["letterId","assignmentId"])
    if (seen.has(key) && !/^[A-Za-z0-9_-]{1,100}$/.test(singleInviteField(fields,key))) return false;
  if (seen.has("account") && !/^[a-z0-9][a-z0-9._-]{2,31}$/i.test(singleInviteField(fields,"account"))) return false;
  if (seen.has("initialPassword")) {
    const pass = singleInviteField(fields,"initialPassword");
    if ((!seen.has(codeKey) && !seen.has("account")) || pass.length < 10 || pass.length > 71 ||
        inviteControls.test(pass) || new TextEncoder().encode(pass).length > 72) return false;
  }
  return true;
}

export function readInviteFields(search: string, keys: ReadonlySet<string>) {
  const fields = new Map<string, string[]>();
  for (const pair of search.replace(/^\?/, "").split("&")) {
    const index = pair.indexOf("=");
    const key = index < 0 ? pair : pair.slice(0, index);
    if (!keys.has(key)) continue;
    const raw = index < 0 ? "" : pair.slice(index + 1);
    const values = fields.get(key) ?? [];
    try {
      // v1 encodes URI components; a literal plus in a credential remains a plus.
      values.push(decodeURIComponent(linkKeys.has(key) ? raw : raw.replace(/\+/g, " ")));
    } catch {
      values.push("");
    }
    fields.set(key, values);
  }
  return fields;
}

export function singleInviteField(fields: ReadonlyMap<string, string[]>, key: string) {
  const values = fields.get(key);
  return values?.length === 1 ? values[0] : "";
}

export function buildInviteDeepLink(searchOrFields: string | ReadonlyMap<string, string[]>) {
  const fields = typeof searchOrFields === "string" ? readInviteFields(searchOrFields, linkKeys) : searchOrFields;
  const rawAccount = singleInviteField(fields, "account");
  const account = rawAccount.trim().toLowerCase();
  const password = singleInviteField(fields, "initialPassword");
  const assignment = singleInviteField(fields, "assignmentId");
  const code = singleInviteField(fields, "code");
  const letter = singleInviteField(fields, "letterId");
  const cloud = /^[A-Za-z0-9_-]{6,32}$/.test(code);
  const revision = singleInviteField(fields, "loginRevision");
  const parts = ["starward://invite?v=1"];
  if (fields.has("code") && !cloud) return parts[0];
  const validAccount = !inviteControls.test(rawAccount) && /^[a-z0-9][a-z0-9._-]{2,31}$/.test(account);
  if (validAccount) parts.push("account=" + account);
  if (cloud ? validRevision(revision) && (!fields.has("account") || validAccount) : validAccount) {
    if (password.length >= 10 && password.length <= 71 && !inviteControls.test(password)
        && new TextEncoder().encode(password).length <= 72) {
      parts.push("initialPassword=" + encodeURIComponent(password));
      if (cloud) parts.push("loginRevision=" + revision);
    }
  }
  if (/^[A-Za-z0-9_-]{1,100}$/.test(assignment)) parts.push("assignmentId=" + assignment);
  if (/^[A-Za-z0-9_-]{1,100}$/.test(letter)) parts.push("letterId=" + letter);
  if (cloud) parts.push("code=" + code);
  return parts.join("&");
}

export function detectInAppBrowser(userAgent: string) {
  if (/MicroMessenger/i.test(userAgent)) return "wechat";
  if (/\bQQ\//i.test(userAgent)) return "qq";
  if (/Weibo/i.test(userAgent)) return "weibo";
  if (/DingTalk|AlipayClient/i.test(userAgent)) return "other";
  return null;
}

export type LaunchState = "idle" | "opening" | "unavailable";

export function createAppLauncher(
  deepLink: string,
  onStateChange: (state: LaunchState) => void,
  browser: Pick<Window, "document" | "location" | "setTimeout" | "clearTimeout" | "addEventListener" | "removeEventListener"> = window,
) {
  const { document } = browser;
  let timer: number | undefined;

  function stopWatching() {
    if (timer === undefined) return false;
    browser.clearTimeout(timer);
    timer = undefined;
    document.removeEventListener("visibilitychange", onVisibilityChange);
    browser.removeEventListener("pagehide", onBackground);
    browser.removeEventListener("blur", onBackground);
    return true;
  }

  function onBackground() {
    if (stopWatching()) onStateChange("idle");
  }

  function onVisibilityChange() {
    if (document.hidden) onBackground();
  }

  function open() {
    if (timer !== undefined || document.hidden) return;
    document.addEventListener("visibilitychange", onVisibilityChange);
    browser.addEventListener("pagehide", onBackground);
    browser.addEventListener("blur", onBackground);
    timer = browser.setTimeout(() => {
      stopWatching();
      onStateChange(!document.hidden && document.hasFocus() ? "unavailable" : "idle");
    }, 1800);
    onStateChange("opening");
    try {
      browser.location.href = deepLink;
    } catch {
      // If the browser rejects the protocol synchronously, use the same timed fallback.
    }
  }

  return { open, dispose: stopWatching };
}
