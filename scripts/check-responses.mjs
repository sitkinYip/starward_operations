import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

export function checkNfcDocument(html) {
  assert.match(html, /name="referrer" content="no-referrer"/);
  assert.match(html, /name="robots" content="noindex, nofollow"/);
  assert.match(html, /http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'"/);
  assert.match(html, /打开赴星之约 App/);
  assert.match(html, /安装完成后，请再次碰一下邀请卡/);
  assert.doesNotMatch(html, /<form\b|http-equiv="refresh"|\son[a-z]+\s*=\s*["']|initialPassword|localStorage|sessionStorage|进入玩家网页版|@vite\/client/i);
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  assert.equal(scripts.length, 1, "NFC must have exactly one module entry");
  assert.match(scripts[0][1], /\btype="module"/);
  assert.match(scripts[0][1], /\bsrc="\/assets\/[\w.-]+\.js"/);
  assert.equal(scripts[0][2].trim(), "", "Unexpected inline NFC script");

  for (const [, url] of html.matchAll(/\b(?:src|href)="([^"]*)"/gi)) {
    const decoded = url.replaceAll("&amp;", "&");
    assert.match(decoded, /^(?:data:,|data:image\/webp;base64,[\w+/=]+|\/assets\/[\w.-]+\.js|https:\/\/appgallery(?:\.cloud)?\.huawei\.com\/[^\s"<>]+)$/,
      "Unexpected NFC resource or destination");
    assert.doesNotMatch(decoded, /(?:^|[?&])(?:account|initialPassword|assignmentId)=/i,
      "Invitation credentials must never appear in static NFC destinations");
  }
  for (const [anchor] of html.matchAll(/<a\b[^>]*>/gi)) {
    assert.match(anchor, /\brel="noreferrer"/i);
    assert.match(anchor, /\breferrerpolicy="no-referrer"/i);
  }
}

export function checkPrivacyHeaders(headers, url) {
  assert.equal(headers.get("referrer-policy"), "no-referrer", url + " Referrer-Policy");
  assert.equal(headers.get("cache-control"), "no-store", url + " Cache-Control");
  assert.equal(headers.get("x-robots-tag"), "noindex, nofollow", url + " X-Robots-Tag");
}

export async function checkResponses(origin, dist) {
  const account = "nfc_privacy_probe";
  const password = "NfcProbe%2BPass%2526";
  const scripts = (await readdir(join(dist, "assets"))).filter(name => name.endsWith(".js"));
  assert.ok(scripts.length, "Missing invitation JavaScript");
  const entries = [
    ["index.html", ["/"]],
    ["nfc/invite/index.html", ["/nfc/invite", "/nfc/invite/?v=1", "/nfc/invite/index.html",
      "/nfc/invite?v=1&account=" + account + "&initialPassword=" + password + "&assignmentId=Probe_24"]],
    ["invite/index.html", ["/invite", "/invite/?theme=letter", "/invite?id=demo_01", "/invite/index.html"]],
    [".well-known/applinking.json", ["/.well-known/applinking.json"]],
    ...scripts.map(name => ["assets/" + name, ["/assets/" + name]]),
  ];
  for (const [entry, paths] of entries) {
    const file = await readFile(join(dist, entry));
    for (const path of paths) {
      const url = origin + path;
      const label = origin + path.split("?")[0];
      const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15000) });
      assert.equal(response.status, 200, label);
      const type = response.headers.get("content-type")?.split(";")[0];
      if (entry.endsWith(".js")) assert.match(type ?? "", /^(application|text)\/javascript$/, url);
      else assert.equal(type, entry.endsWith(".json") ? "application/json" : "text/html", url);
      const body = Buffer.from(await response.arrayBuffer());
      assert.ok(body.equals(file), "Published bytes differ at " + label);
      if (entry.endsWith("invite/index.html")) checkPrivacyHeaders(response.headers, label);
      if (entry === "nfc/invite/index.html") {
        const html = body.toString("utf8");
        assert.ok(![account, password, decodeURIComponent(password)].some(value => html.includes(value)), "Credentials in NFC response");
        checkNfcDocument(html);
      }
      console.log(label, response.status, type);
    }
  }
}
