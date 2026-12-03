import assert from "node:assert/strict";
import { checkPrivacyHeaders, checkResponses } from "./check-responses.mjs";

async function check(host) {
  await checkResponses("https://" + host, "dist");
  for (const path of ["/invite", "/invite/", "/invite/index.html"]) {
    const response = await fetch("http://" + host + path, {
      method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(15000),
    });
    assert.equal(response.status, 403, host + path);
    assert.equal(response.headers.get("location"), null);
    checkPrivacyHeaders(response.headers, response.url);
  }
}

await Promise.all(["starward.sitkin.top", "starward.sitkin.cn"].map(check));
