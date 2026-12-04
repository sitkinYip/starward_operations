import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { preview } from "vite";
import { checkNfcDocument, checkResponses } from "./check-responses.mjs";

const dist = process.argv[2] || "dist";
const [home, invite, custom, association] = await Promise.all([
  "index.html", "nfc/invite/index.html", "invite/index.html", ".well-known/applinking.json",
].map(path => readFile(join(dist, path), "utf8")));
assert.match(home, /赴星之约/);
assert.match(home, /href="https:\/\/sitkin\.top\/questions\/"/);
assert.doesNotMatch(home, /<script\b/i);
checkNfcDocument(invite);
const nfcScripts = [...invite.matchAll(/\b(?:src|href)="(\/assets\/[\w.-]+\.js)"/g)];
for (const [, asset] of nfcScripts) {
  const content = await readFile(join(dist, asset), "utf8");
  assert.ok(content.length > 0, "Empty NFC module");
  assert.doesNotMatch(content, /\b(?:fetch|eval)\s*\(|\b(?:XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage)\b/);
}
assert.match(custom, /name="referrer" content="no-referrer"/);
assert.match(custom, /name="robots" content="noindex, nofollow"/);
assert.match(custom, /script-src 'self'; style-src 'self'/);
const apiOrigin = custom.match(/; connect-src ([^;]+);/)?.[1];
assert.ok(apiOrigin, "Invitation API origin missing from CSP");
assert.match(apiOrigin, /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.?(?::\d+)?$/);
assert.equal(new URL(apiOrigin).origin, apiOrigin);
assert.match(custom, /<script\b[^>]*type="module"[^>]*src="\/assets\/[^"]+\.js"/);
assert.match(custom, /rel="stylesheet"[^>]*href="\/assets\/[^"]+\.css"/);
assert.doesNotMatch(custom, /<form\b|http-equiv="refresh"|initialPassword|@vite\/client/i);
let apiOriginInBundle = false;
for (const [, asset] of custom.matchAll(/\b(?:src|href)="([^"]+)"/g)) {
  if (asset === "data:,") continue;
  assert.match(asset, /^\/assets\/[\w.-]+\.(?:js|css)$/);
  const content = await readFile(join(dist, asset), "utf8");
  assert.ok(content.length > 0, "Empty invitation asset");
  if (asset.endsWith(".js")) {
    apiOriginInBundle ||= ['"', "'", "`"].some(quote => content.includes(quote + apiOrigin + quote))
      || content.includes(apiOrigin + "/api/questions/v1/invitations/");
  }
}
assert.ok(apiOriginInBundle, "Invitation API origin in the bundle must match its CSP");
const apps = JSON.parse(association).applinking.apps;
assert.deepEqual(apps.map(app => app.appIdentifier), ["6917622040781575732"],
  "域名关联须使用 com.sitkin.starward 发布签名 Profile 中的正式 APP ID");
const server = await preview({ build: { outDir: dist }, preview: { host: "127.0.0.1", port: 0 } });
try {
  await checkResponses("http://127.0.0.1:" + server.httpServer.address().port, dist);
} finally {
  await server.close();
}
console.log("首页、NFC 邀请页、定制邀请函、域名关联文件与本地邀请响应头校验通过。");
