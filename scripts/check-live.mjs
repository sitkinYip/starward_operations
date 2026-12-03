import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const home = await readFile("dist/index.html");
const invite = await readFile("dist/nfc/invite/index.html");
const association = await readFile("dist/.well-known/applinking.json");

async function check(host) {
  for (const [path, file, type] of [
    ["/", home, "text/html"],
    ["/nfc/invite", invite, "text/html"],
    ["/nfc/invite/?v=1", invite, "text/html"],
    ["/.well-known/applinking.json", association, "application/json"],
  ]) {
    const response = await fetch("https://" + host + path, { redirect: "manual", signal: AbortSignal.timeout(15000) });
    assert.equal(response.status, 200, host + path);
    assert.equal(response.headers.get("content-type")?.split(";")[0], type, host + path);
    assert.ok(Buffer.from(await response.arrayBuffer()).equals(file), "Published bytes differ at " + host + path);
    if (file === invite) {
      assert.equal(response.headers.get("referrer-policy"), "no-referrer");
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow");
    }
    console.log(host + path, response.status, type);
  }
}
await Promise.all(["starward.sitkin.top", "starward.sitkin.cn"].map(check));
