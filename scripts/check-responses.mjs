import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export function checkPrivacyHeaders(headers) {
  assert.equal(headers.get("referrer-policy"), "no-referrer");
  assert.equal(headers.get("cache-control"), "no-store");
  assert.equal(headers.get("x-robots-tag"), "noindex, nofollow");
}

export async function checkResponses(origin, dist) {
  const entries = [
    ["index.html", ["/"]],
    ["nfc/invite/index.html", ["/nfc/invite", "/nfc/invite/?v=1"]],
    ["invite/index.html", ["/invite", "/invite/?theme=letter", "/invite?id=demo_01", "/invite/index.html"]],
    [".well-known/applinking.json", ["/.well-known/applinking.json"]],
  ];
  for (const [entry, paths] of entries) {
    const file = await readFile(join(dist, entry));
    const type = entry.endsWith(".json") ? "application/json" : "text/html";
    for (const path of paths) {
      const url = origin + path;
      const response = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(15000) });
      assert.equal(response.status, 200, url);
      assert.equal(response.headers.get("content-type")?.split(";")[0], type, url);
      assert.ok(Buffer.from(await response.arrayBuffer()).equals(file), "Published bytes differ at " + url);
      if (entry.endsWith("invite/index.html")) checkPrivacyHeaders(response.headers);
      console.log(url, response.status, type);
    }
  }
}
