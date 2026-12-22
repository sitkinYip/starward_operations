import assert from "node:assert/strict";
import test from "node:test";
import { buildInviteDeepLink, createAppLauncher, detectInAppBrowser } from "../src/cards/app-launch.ts";

const base = "starward://invite?v=1";
for (const [name, search, suffix] of [
  ["no optional fields", "?v=7&extra=ignored", ""],
  ["account only", "?account=%20Demo_Guest%20", "&account=demo_guest"],
  ["assignment only", "?assignmentId=Round_2", "&assignmentId=Round_2"],
  ["cloud code and password", "?code=Demo_1&initialPassword=ExamplePass42", "&code=Demo_1"],
  ["versioned password", "?code=Demo_1&initialPassword=ExamplePass42&loginRevision=2","&initialPassword=ExamplePass42&loginRevision=2&code=Demo_1"],
  ["letter and code", "?code=Demo_1&letterId=Card-2", "&letterId=Card-2&code=Demo_1"],
  ["bad targets", "?code=abc&letterId=one%2Ftwo", ""],
  ["duplicate code", "?code=Demo_1&code=Demo_2&initialPassword=ExamplePass42", ""],
  ["account and assignment", "?assignmentId=Round_2&account=demo", "&account=demo&assignmentId=Round_2"],
  ["account and password", "?account=demo&initialPassword=%20Keep+%2526%20", "&account=demo&initialPassword=%20Keep%2B%2526%20"],
  ["all three fields", "?account=demo&initialPassword=Example%2BPass&assignmentId=Round_2",
    "&account=demo&initialPassword=Example%2BPass&assignmentId=Round_2"],
]) {
  test(`builds v1 with ${name}`, () => assert.equal(buildInviteDeepLink(search), base + suffix));
}

test("drops a password when the account is missing, invalid or repeated", () => {
  for (const account of ["", "&account=", "&account=ab", "&account=demo%0A", "&account=demo&account=other"]) {
    assert.equal(buildInviteDeepLink("?initialPassword=ExamplePass42&assignmentId=Round_2" + account),
      base + "&assignmentId=Round_2");
  }
});

test("recognizes embedded browser tokens without treating mainstream browsers as WebViews", () => {
  const ua = "Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 Chrome/134.0 Mobile Safari/537.36 ";
  assert.equal(detectInAppBrowser(ua + "MicroMessenger/8.0.60 MQQBrowser/6.2"), "wechat");
  assert.equal(detectInAppBrowser(ua + "MQQBrowser/6.2 QQ/9.1"), "qq");
  assert.equal(detectInAppBrowser(ua + "Weibo/15.9"), "weibo");
  for (const token of ["DingTalk/7.0", "AlipayClient/10.0"]) assert.equal(detectInAppBrowser(ua + token), "other");
  for (const token of ["", "MQQBrowser/14.0", "Version/4.0", "HuaweiBrowser/15.0"]) {
    assert.equal(detectInAppBrowser(ua + token), null);
  }
});

function launchHarness(t) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const states = [];
  const navigations = [];
  const document = Object.assign(new EventTarget(), { hidden: false, hasFocus: () => true });
  const browser = Object.assign(new EventTarget(), {
    document, setTimeout, clearTimeout,
    location: { set href(value) { navigations.push(value); } },
  });
  const launcher = createAppLauncher(base, state => states.push(state), browser);
  return { launcher, states, navigations, browser, document };
}

test("attempts one navigation per active click and falls back at exactly 1800 ms", t => {
  const { launcher, states, navigations } = launchHarness(t);
  assert.deepEqual(navigations, []);
  launcher.open();
  launcher.open();
  assert.deepEqual(navigations, [base]);
  t.mock.timers.tick(1799);
  assert.deepEqual(states, ["opening"]);
  t.mock.timers.tick(1);
  assert.deepEqual(states, ["opening", "unavailable"]);
  launcher.open();
  assert.deepEqual(navigations, [base, base]);
  launcher.dispose();
  t.mock.timers.tick(1800);
  assert.deepEqual(states, ["opening", "unavailable", "opening"]);
});

test("only a hidden visibilitychange cancels the timeout and a subsequent click can retry", t => {
  const { launcher, states, document, navigations } = launchHarness(t);
  launcher.open();
  document.dispatchEvent(new Event("visibilitychange"));
  assert.deepEqual(states, ["opening"]);
  document.hidden = true;
  document.dispatchEvent(new Event("visibilitychange"));
  document.hidden = false;
  document.dispatchEvent(new Event("visibilitychange"));
  t.mock.timers.tick(1800);
  assert.deepEqual(states, ["opening", "idle"]);
  launcher.open();
  t.mock.timers.tick(1800);
  assert.deepEqual(navigations, [base, base]);
  assert.deepEqual(states, ["opening", "idle", "opening", "unavailable"]);
});

for (const event of ["blur", "pagehide"]) {
  test(`${event} clears the timeout and restores the initial action`, t => {
    const { launcher, states, browser } = launchHarness(t);
    launcher.open();
    browser.dispatchEvent(new Event(event));
    t.mock.timers.tick(1800);
    assert.deepEqual(states, ["opening", "idle"]);
  });
}
