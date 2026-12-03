import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

export function checkPrivacyHeaders(headers, url) {
  assert.equal(headers.get("referrer-policy"), "no-referrer", url + " Referrer-Policy");
  assert.equal(headers.get("cache-control"), "no-store", url + " Cache-Control");
  assert.equal(headers.get("x-robots-tag"), "noindex, nofollow", url + " X-Robots-Tag");
}

export async function checkResponses(origin, dist) {
  const scripts = (await readdir(join(dist, "assets"))).filter(name => name.endsWith(".js"));
  assert.ok(scripts.length, "Missing invitation JavaScript");
  const entries = [
    ["index.html", ["/"]],
    ["nfc/invite/index.html", ["/nfc/invite", "/nfc/invite/?v=1"]],
    ["invite/index.html", ["/invite", "/invite/?theme=letter", "/invite?id=demo_01", "/invite/index.html"]],
    [".well-known/applinking.json", ["/.well-known/applinking.json"]],
    ...scripts.map(name => ["assets/" + name, ["/assets/" + name]]),
  ];
  for (const [entry, paths] of entries) {
    const file = await readFile(join(dist, entry));
    for (const path of paths) {
      const url = origin + path;
      const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15000) });
      assert.equal(response.status, 200, url);
      const type = response.headers.get("content-type")?.split(";")[0];
      if (entry.endsWith(".js")) assert.match(type ?? "", /^(application|text)\/javascript$/, url);
      else assert.equal(type, entry.endsWith(".json") ? "application/json" : "text/html", url);
      assert.ok(Buffer.from(await response.arrayBuffer()).equals(file), "Published bytes differ at " + url);
      if (entry.endsWith("invite/index.html")) checkPrivacyHeaders(response.headers, url);
      console.log(url, response.status, type);
    }
  }
}
