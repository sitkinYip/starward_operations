import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const dist = process.argv[2] || "dist";
const [home, invite, association] = await Promise.all([
  "index.html", "nfc/invite/index.html", ".well-known/applinking.json",
].map(path => readFile(join(dist, path), "utf8")));
assert.match(home, /赴星之约/);
assert.match(home, /href="https:\/\/sitkin\.top\/questions\/"/);
assert.match(invite, /安装完成后，请再次碰一下邀请卡/);
assert.match(invite, /name="referrer" content="no-referrer"/);
assert.match(invite, /connect-src 'none'/);
assert.doesNotMatch(invite, /<script\b|<form\b|http-equiv="refresh"|initialPassword|localStorage|sessionStorage|starward-home|进入玩家网页版/i);
for (const [, src] of invite.matchAll(/\b(?:src|href)="([^"]*)"/gi)) {
  assert.match(src, /^(?:data:|https:\/\/appgallery(?:\.cloud)?\.huawei\.com\/)/, "Unexpected invitation resource or destination");
}
const apps = JSON.parse(association).applinking.apps;
assert.deepEqual(apps.map(app => app.appIdentifier), ["6917622040781575732"],
  "域名关联须使用 com.sitkin.starward 发布签名 Profile 中的正式 APP ID");
console.log("首页、独立 NFC 静态页及 HarmonyOS 域名关联文件校验通过。");
