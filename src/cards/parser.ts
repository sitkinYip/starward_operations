import { buildInviteDeepLink, inviteControls, readInviteFields, singleInviteField } from "./app-launch";
import { getTheme } from "./registry";

const noteControls = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\ud800-\udfff]/u;
const bidiControls = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u;
const shortInviteKeys = ["theme", "to", "title", "note", "meta", "cta", "account", "assignmentId", "letterId", "code"];
const queryKeys = new Set([...shortInviteKeys, "initialPassword"]);
const passwordKey = new Set(["initialPassword"]);

function parseFields(fields: Map<string, string[]>) {
  const theme = getTheme(singleInviteField(fields, "theme"));
  const accounts = (fields.get("account") ?? []).map(value => value.trim().toLowerCase()).filter(Boolean);
  const passwords = (fields.get("initialPassword") ?? []).filter(Boolean);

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
  const fields = readInviteFields(search, passwordKey);
  for (const key of shortInviteKeys) {
    const value = data[key];
    if (typeof value === "string") fields.set(key, [value]);
  }
  if (!fields.has("account")) fields.set("account", [""]);
  return parseFields(fields);
}
