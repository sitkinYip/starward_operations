import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const invite = "https://appgallery.huawei.com/link/invite-test-wap?taskId=example&invitationCode=example";
const listing = "https://appgallery.cloud.huawei.com/app/example";

async function build(t, publicUrl) {
  const dist = await mkdtemp(join(tmpdir(), "starward-download-"));
  t.after(() => rm(dist, { recursive: true, force: true }));
  const vite = fileURLToPath(new URL("../node_modules/vite/bin/vite.js", import.meta.url));
  execFileSync(process.execPath, [vite, "build", "--outDir", dist, "--logLevel", "error"], {
    env: { ...process.env, VITE_APPGALLERY_URL: publicUrl, VITE_INVITE_TEST_URL: invite },
  });
  return dist;
}

async function readCardModule(dist) {
  const card = await readFile(join(dist, "invite/index.html"), "utf8");
  const script = card.match(/<script\b[^>]*\bsrc="(\/assets\/[\w.-]+\.js)"/)?.[1];
  assert.ok(script, "Missing custom invitation script");
  return readFile(join(dist, script), "utf8");
}

test("the home page preserves the Huawei test link and invitations use the testing notice without VITE_APPGALLERY_URL", async t => {
  const dist = await build(t, "");
  const home = await readFile(join(dist, "index.html"), "utf8");
  assert.ok(home.includes('href="' + invite.replaceAll("&", "&amp;") + '"'));
  assert.match(home, /参加鸿蒙邀请测试/);
  const nfc = await readFile(join(dist, "nfc/invite/index.html"), "utf8");
  assert.match(nfc, /鸿蒙版 · 邀请测试中/);
  assert.ok(!nfc.includes(invite.split("?")[0]));
  assert.ok(!(await readCardModule(dist)).includes(invite.split("?")[0]));
});

test("both invitation pages strip all query parameters and the fragment from the configured store URL", async t => {
  const dist = await build(t, listing + "?tracking=example#details");
  const nfc = await readFile(join(dist, "nfc/invite/index.html"), "utf8");
  assert.ok(nfc.includes('href="' + listing + '"'));
  assert.doesNotMatch(nfc, /tracking=example|#details/);
  const client = await readCardModule(dist);
  assert.ok(client.includes(listing));
  assert.doesNotMatch(client, /tracking=example|#details/);
});
