import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

test("an invitation-only release uses the same Huawei link for all three entry points", async (t) => {
  const invite = "https://appgallery.huawei.com/link/invite-test-wap?taskId=example&invitationCode=example";
  const dist = await mkdtemp(join(tmpdir(), "starward-download-"));
  t.after(() => rm(dist, { recursive: true, force: true }));
  const vite = fileURLToPath(new URL("../node_modules/vite/bin/vite.js", import.meta.url));
  execFileSync(process.execPath, [vite, "build", "--outDir", dist, "--logLevel", "error"], {
    env: { ...process.env, VITE_APPGALLERY_URL: "", VITE_INVITE_TEST_URL: invite },
  });

  for (const entry of ["index.html", "nfc/invite/index.html"]) {
    const html = await readFile(join(dist, entry), "utf8");
    assert.ok(html.includes('href="' + invite.replaceAll("&", "&amp;") + '"'), entry);
    assert.ok(html.includes("参加鸿蒙邀请测试"), entry);
  }
  const card = await readFile(join(dist, "invite/index.html"), "utf8");
  const script = card.match(/<script\b[^>]*\bsrc="(\/assets\/[\w.-]+\.js)"/)?.[1];
  assert.ok(script, "Missing custom invitation script");
  const client = await readFile(join(dist, script), "utf8");
  assert.ok(client.includes(invite), "Custom invitation lost the fixed Huawei download link");
});
