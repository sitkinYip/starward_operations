import { getTheme } from "./registry";

const controls = /[\u0000-\u001f\u007f-\u009f\ud800-\udfff]/u;
const noteControls = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\ud800-\udfff]/u;
const bidiControls = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u;
const nfcKeys = new Set(["account", "initialPassword", "assignmentId"]);
const shortInviteKeys = ["theme", "to", "title", "note", "meta", "cta", "account", "assignmentId"];
const queryKeys = new Set([...shortInviteKeys, "initialPassword"]);
const passwordKey = new Set(["initialPassword"]);

function readFields(search: string, keys: ReadonlySet<string>) {
  const fields = new Map<string, string[]>();
  for (const pair of search.replace(/^\?/, "").split("&")) {
    const index = pair.indexOf("=");
    const key = index < 0 ? pair : pair.slice(0, index);
    if (!keys.has(key)) continue;
    const raw = index < 0 ? "" : pair.slice(index + 1);
    const values = fields.get(key) ?? [];
    try {
      // v1 uses URI components: a literal plus in a password stays a plus.
      values.push(decodeURIComponent(nfcKeys.has(key) ? raw : raw.replace(/\+/g, " ")));
    } catch {
      values.push("");
    }
    fields.set(key, values);
  }
  return fields;
}

function single(fields: Map<string, string[]>, key: string) {
  const values = fields.get(key);
  return values?.length === 1 ? values[0] : "";
}

function nfcHref(fields: Map<string, string[]>) {
  const rawAccount = single(fields, "account");
  const account = rawAccount.trim().toLowerCase();
  const password = single(fields, "initialPassword");
  const assignment = single(fields, "assignmentId");
  const parts = ["/nfc/invite?v=1"];
  if (!controls.test(rawAccount) && /^[a-z0-9][a-z0-9._-]{2,31}$/.test(account)) {
    parts.push("account=" + account);
    if (password.length >= 10 && password.length <= 71 && !controls.test(password)
        && new TextEncoder().encode(password).length <= 72) {
      parts.push("initialPassword=" + encodeURIComponent(password));
    }
  }
  if (/^[A-Za-z0-9_-]{1,100}$/.test(assignment)) parts.push("assignmentId=" + assignment);
  return parts.join("&");
}

function parseFields(fields: Map<string, string[]>) {
  const theme = getTheme(single(fields, "theme"));
  const accounts = (fields.get("account") ?? []).map(value => value.trim().toLowerCase()).filter(Boolean);
  const passwords = (fields.get("initialPassword") ?? []).filter(Boolean);

  function display(key: string, limit: number) {
    let value = single(fields, key);
    if (key === "note") value = value.replace(/\r\n/g, "\n");
    if ((key === "note" ? noteControls : controls).test(value) || bidiControls.test(value)) return undefined;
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
      href: nfcHref(fields),
    },
  };
}

export function parseInvite(search: string) {
  return parseFields(readFields(search, queryKeys));
}

export function parseShortInvite(data: Record<string, unknown>, search: string) {
  const fields = readFields(search, passwordKey);
  for (const key of shortInviteKeys) {
    const value = data[key];
    if (typeof value === "string") fields.set(key, [value]);
  }
  return parseFields(fields);
}
