import { buildInviteDeepLink, inviteControls, readInviteFields, singleInviteField } from "./app-launch";
import { getTheme } from "./registry";

const noteControls = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\ud800-\udfff]/u;
const bidiControls = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u;
const copyKeys = ["theme", "to", "title", "note", "meta", "cta"] as const;
const targets = ["account","assignmentId","letterId"] as const;
const allKeys = [...copyKeys, ...targets];
const queryKeys = new Set([...allKeys, "initialPassword", "loginRevision"]);

function parseFields(fields: Map<string, string[]>, secretAccount = "", secretPassword = "") {
  const theme = getTheme(singleInviteField(fields, "theme"));
  const accounts = (fields.get("account") ?? []).map(value => value.trim().toLowerCase()).filter(Boolean);
  const passwords = (fields.get("initialPassword") ?? []).filter(Boolean);

  if (secretAccount) accounts.push(secretAccount);
  if (secretPassword) passwords.push(secretPassword);
  function display(key: string, limit: number) {
    let value = singleInviteField(fields, key);
    if (key === "note") value = value.replace(/\r\n/g, "\n");
    if ((key === "note" ? noteControls : inviteControls).test(value) || bidiControls.test(value)) return undefined;
    // A sender may accidentally paste a credential into a visible field as well.
    if (accounts.some(account => value.toLowerCase().includes(account))
        || passwords.some(password => value.includes(password))) return undefined;
    return Array.from(value.trim()).slice(0, limit).join("").trimEnd() || undefined;
  }

  return {
    theme,
    props: {
      to: display("to", 32),
      title: display("title", 40) ?? theme.defaults.title,
      note: display("note", 160) ?? theme.defaults.note,
      meta: display("meta", 48),
      cta: display("cta", 18) ?? theme.defaults.cta,
      deepLink: buildInviteDeepLink(fields),
    },
  };
}

export function parseInvite(search: string) {
  return parseFields(readInviteFields(search, queryKeys));
}

export function parseShortInvite(data: Record<string, unknown>, search: string) {
  const raw = readInviteFields(search,queryKeys);
  const sources = data.fieldSources;
  if (!sources || typeof sources !== "object" || Array.isArray(sources) ||
      Object.keys(sources).length !== allKeys.length || !Number.isSafeInteger(data.revision) ||
      Number(data.revision) < 1 || !Number.isSafeInteger(data.loginRevision) || Number(data.loginRevision) < 1 ||
      data.code !== new URLSearchParams(search).get("id") || typeof data.code !== "string") return null;
  const fields = new Map<string,string[]>([["code",[data.code]]]);
  for (const key of allKeys) {
    const source = (sources as Record<string,unknown>)[key];
    const value = data[key];
    if (typeof value !== "string" || (source !== "link" && source !== "cloud" && source !== "off")) return null;
    if (key === "theme" && !["aurora","frost","letter"].includes(value)) return null;
    if (key === "account" && value && !/^[a-z0-9][a-z0-9._-]{2,31}$/.test(value)) return null;
    if ((key === "letterId" || key === "assignmentId") && value && !/^[a-zA-Z0-9_-]{1,100}$/.test(value)) return null;
    if (source === "off") continue;
    const local = singleInviteField(raw,key);
    if (targets.some(target => key === target)) {
      // Only pass through original fixed values. The app re-resolves the code at click time.
      if (source === "link" && value) {
        if ((key === "account" ? local.toLowerCase() : local) !== value) return null;
        fields.set(key,[value]);
      }
    } else if (source === "cloud") fields.set(key,[value]);
    else if (local) fields.set(key,[local]);
    else return null;
  }
  const password = singleInviteField(raw,"initialPassword");
  const account = String(data.account);
  const revision = singleInviteField(raw,"loginRevision");
  const rawAccount = singleInviteField(raw,"account").toLowerCase();
  if (account && (!rawAccount || rawAccount===account) && (sources as Record<string,unknown>).account !== "off" &&
      password && revision === String(data.loginRevision)) {
    fields.set("initialPassword",[password]);
    fields.set("loginRevision",[revision]);
  }
  // Both the raw and effective account are private, even after a policy change.
  if (rawAccount && rawAccount !== account) {
    for(const key of copyKeys) {
      if (singleInviteField(fields,key).toLowerCase().includes(rawAccount)) fields.delete(key);
    }
  }
  return parseFields(fields,account,password);
}
