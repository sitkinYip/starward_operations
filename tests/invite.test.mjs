import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

let vite, parseInvite, parseShortInvite, readInviteId, loadShortInvite, InviteStatus;
before(async () => {
  vite = await createServer({
    configFile: false, appType: "custom",
    server: { middlewareMode: true, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  ({ parseInvite, parseShortInvite } = await vite.ssrLoadModule("/src/cards/parser.ts"));
  ({ readInviteId, loadShortInvite } = await vite.ssrLoadModule("/src/cards/short-invite.ts"));
  ({ InviteStatus } = await vite.ssrLoadModule("/src/cards/InviteStatus.tsx"));
});
after(async () => { await vite?.close(); });

function renderCard({ theme, props }, storeUrl = "") {
  return renderToStaticMarkup(createElement(theme.Card, { ...props, storeUrl }));
}

function render(search, storeUrl) {
  return renderCard(parseInvite(search), storeUrl);
}

const defaults = [
  ["aurora", "赴星之约 · 冬夜观测", "星轨已为你校准。愿你在今夜的线索与来信里，找到属于自己的坐标。", "开启赴星之约"],
  ["letter", "展信安", "有一封跨越星海的邀约，\n正等待你亲手启封。\n循着微光向前，答案就在旅途尽头。", "启封并打开应用"],
  ["frost", "冬夜观测站 · 特别邀约", "你的专属旅程已准备就绪。点击下方按钮，即刻进入这场向着星辰的冒险。", "接受邀请"],
];

for (const [id, title, note, cta] of defaults) {
  test(id + " renders its defaults and omits absent optional fields", () => {
    const search = "?theme=" + id;
    const { theme, props } = parseInvite(search);
    assert.equal(theme.id, id);
    assert.deepEqual(props, { title, note, cta, to: undefined, meta: undefined, deepLink: "starward://invite?v=1" });
    const html = render(search);
    assert.ok(html.includes(title) && html.includes(cta));
    for (const line of note.split("\n")) assert.ok(html.includes("<p>" + line + "</p>"));
    assert.doesNotMatch(html, /class="salutation"|class="invite-meta/);
    assert.match(html, /鸿蒙版 · 邀请测试中/);
  });
}

test("missing, unknown and inherited object keys fall back to aurora", () => {
  for (const value of ["", "unknown", "__proto__", "toString", "letter&theme=frost"]) {
    assert.equal(parseInvite("?theme=" + value).theme.id, "aurora");
  }
});

test("display limits count Unicode code points and retain supplementary characters", () => {
  for (const [key, limit] of [["to", 32], ["title", 40], ["note", 160], ["meta", 48], ["cta", 18]]) {
    assert.equal(parseInvite("?" + key + "=" + "🌟".repeat(limit + 1)).props[key], "🌟".repeat(limit));
  }
  assert.equal(parseInvite("?to=+&title=+").props.to, undefined);
  assert.equal(parseInvite("?title=Meet+at+8").props.title, "Meet at 8");
});

test("renders user text as text and renders note lines as paragraphs", () => {
  const text = "<b>寄语</b>";
  const query = new URLSearchParams({ to: text, title: text, note: "第一行\r\n" + text, meta: text, cta: text });
  for (const [id] of defaults) {
    const html = render("?theme=" + id + "&" + query);
    assert.doesNotMatch(html, /<b>/);
    assert.equal(html.match(/&lt;b&gt;寄语&lt;\/b&gt;/g)?.length, 5);
    assert.match(html, /<p>第一行<\/p><p>&lt;b&gt;寄语&lt;\/b&gt;<\/p>/);
  }
});

test("rejects controls before trimming or truncation and drops malformed or ambiguous fields", () => {
  for (const raw of ["%00", "%09", "%7F", "%C2%85", "%ED%A0%80", "\udfff", "%E2%80%AE", "%ZZ", "%FF"]) {
    assert.equal(parseInvite("?to=" + "星".repeat(40) + raw).props.to, undefined);
  }
  assert.equal(parseInvite("?to=甲%0A乙&note=一%0D二").props.to, undefined);
  assert.equal(parseInvite("?theme=letter&note=一%0D二").props.note, defaults[1][2]);
  assert.equal(parseInvite("?to=甲&to=乙&meta=观测台").props.to, undefined);
  assert.equal(parseInvite("?to=甲&to=乙&meta=观测台").props.meta, "观测台");
});

test("forwards only canonical v1 fields, preserving plus, spaces and percent escapes exactly once", () => {
  const raw = "?assignmentId=Round_2&initialPassword=%20Keep+%2526%3F%23%26%3D%20&account=%20Demo_Guest%20"
    + "&theme=letter&meta=观测台&redirect=elsewhere&v=8";
  assert.equal(parseInvite(raw).props.deepLink,
    "starward://invite?v=1&account=demo_guest&initialPassword=%20Keep%2B%2526%3F%23%26%3D%20&assignmentId=Round_2");
});

test("account and assignment boundaries preserve independent valid fields", () => {
  for (const account of ["abc", "a" + "z".repeat(31), "0-_.a"]) {
    assert.equal(parseInvite("?account=" + account).props.deepLink, "starward://invite?v=1&account=" + account);
  }
  for (const account of ["", "ab", "a".repeat(33), "_abc", "a%2Fb", "abc%0A", "abc&account=xyz"]) {
    assert.equal(parseInvite("?initialPassword=ExamplePass42&assignmentId=A&account=" + account).props.deepLink,
      "starward://invite?v=1&assignmentId=A");
  }
  const id = "A_" + "z".repeat(98);
  assert.equal(parseInvite("?assignmentId=" + id).props.deepLink, "starward://invite?v=1&assignmentId=" + id);
  for (const invalid of [id + "x", "A%2FB", "A%0A", "A&assignmentId=B", ""]) {
    assert.equal(parseInvite("?account=abc&assignmentId=" + invalid).props.deepLink, "starward://invite?v=1&account=abc");
  }
});

test("password limits use UTF-16 units and UTF-8 bytes, and reject controls and lone surrogates", () => {
  const base = "starward://invite?v=1&account=demo";
  const parse = raw => parseInvite("?account=demo&initialPassword=" + raw).props.deepLink;
  for (const password of ["a".repeat(10), "a".repeat(71), "a".repeat(70) + "é", "星".repeat(24), "🌟".repeat(18)]) {
    assert.equal(parse(encodeURIComponent(password)), base + "&initialPassword=" + encodeURIComponent(password));
  }
  for (const password of ["a".repeat(9), "a".repeat(72), "a".repeat(69) + "éé", "星".repeat(25), "🌟".repeat(19)]) {
    assert.equal(parse(encodeURIComponent(password)), base);
  }
  for (const suffix of ["%00", "%0A", "%1F", "%7F", "%C2%9F", "\ud800", "\udc00", "%ED%B0%80", "%FF", "%2"]) {
    assert.equal(parse("ExamplePass42" + suffix), base);
  }
  assert.equal(parse("ExamplePass42&initialPassword=Different42"), base);
});

test("credentials stay out of the entire DOM, including when copied into display parameters", () => {
  const account = "demo_guest", password = "SamplePass2026";
  const store = "https://appgallery.huawei.com/app/example";
  for (const [id] of defaults) {
    const params = new URLSearchParams({ theme: id, account, initialPassword: password,
      to: account.toUpperCase(), title: password, note: "寄语 " + password, meta: "署名 " + account, cta: password });
    const html = render("?" + params, store);
    assert.match(html, /<button\b[^>]*data-launch-button/);
    assert.doesNotMatch(html, /demo_guest|SamplePass2026|starward:\/\//i);
    assert.ok(html.includes('href="' + store + '" rel="noreferrer" referrerPolicy="no-referrer"'));
  }
  const duplicate = render("?account=first_guest&account=other_guest&initialPassword=SamplePass2026&to=other_guest");
  assert.doesNotMatch(duplicate, /first_guest|other_guest|SamplePass2026/);
});

const apiOrigin = "https://invitations.example.test";
const shortCode = "Winter_24";
const defaultsCard = {
  code: shortCode, theme:"aurora", to:"", title:"", note:"", cta:"", meta:"", account:"", assignmentId:"", letterId:"",
  revision:3,loginRevision:2,fieldSources:Object.fromEntries(["theme","to","title","note","meta","cta","account","assignmentId","letterId"].map(key=>[key,"cloud"])),
};
const apiUrl = apiOrigin + "/api/questions/v1/invitations/" + shortCode;
const storeUrl = "https://appgallery.huawei.com/app/example";

test("validates a single decoded short code with the documented length and alphabet", () => {
  assert.deepEqual(readInviteId("?theme=letter&to=id%3DWinter_24"), { kind: "query" });
  for (const code of ["Ab0_-Z", shortCode, "a".repeat(32)]) {
    assert.deepEqual(readInviteId("?id=" + code), { kind: "short", code });
  }
  assert.deepEqual(readInviteId("?%69d=Winter%5F24"), { kind: "invalid" });

  for (const search of [
    "?id=Winter_24&url=bad", "?id=Winter_24&title=x&title=y","?id=Winter_24&loginRevision=1","?id", "?id=", "?id=Ab0_-", "?id=" + "a".repeat(33), "?id=Winter.24",
    "?id=Winter%2F24", "?id=Winter+24", "?id=Winter_24%0A", "?id=Winter_%FF",
    "?id=Winter_星", "?id=Winter_24&id=Winter_24", "?id=Winter_24&%69d=",
  ]) {
    assert.deepEqual(readInviteId(search), { kind: "invalid" }, search);
  }
});

for (const [theme] of defaults) {
  test("renders the " + theme + " short invitation from API copy and NFC fields", async t => {
    const card = {
      ...defaultsCard, theme, to: "观测者", title: "专属短链邀约", note: "第一夜\n第二夜",
      meta: "观测台", cta: "打开短链邀请", account: "api_guest", assignmentId: "Api_24",
    };
    t.mock.method(globalThis, "fetch", async () => Response.json(card));
    const result = await loadShortInvite(shortCode, apiOrigin);
    assert.equal(result.kind, "success");

    const search = "?id=Winter_24&theme=unknown&to=QueryCopy&title=QueryCopy&note=QueryCopy"
      + "&meta=QueryCopy&cta=QueryCopy&account=query_guest&assignmentId=Query_Task";
    const parsed = parseShortInvite(result.data, search);
    assert.equal(parsed.theme.id, theme);
    assert.deepEqual(parsed.props, {
      to: card.to, title: card.title, note: card.note, meta: card.meta, cta: card.cta,
      deepLink: "starward://invite?v=1&code=Winter_24",
    });
    const html = renderCard(parsed);
    assert.match(html, new RegExp('class="invite-page ' + theme + '"'));
    assert.match(html, /<p>第一夜<\/p><p>第二夜<\/p>/);
    for (const text of [card.to, card.title, card.meta, card.cta]) assert.ok(html.includes(text));
    assert.doesNotMatch(html, /QueryCopy|query_guest|Query_Task/);
  });
}

test("sends only the short code and keeps the local password in the in-memory deep link", async t => {
  const password = " Keep+%&Secret42 ";
  const encoded = encodeURIComponent(password);
  const search = "?id=" + shortCode + "&loginRevision=2&initialPassword=" + encoded.replace("%2B", "+");
  const mode = readInviteId(search);
  assert.deepEqual(mode, { kind: "short", code: shortCode });
  const requests = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    requests.push(new Request(url, options));
    return Response.json({
      ...defaultsCard, account: "api_guest", assignmentId: "Api_24", initialPassword: "BackendPass42",
      to: "收件人" + password, title: password, note: "寄语" + password, meta: password, cta: password,
    });
  });
  const result = await loadShortInvite(mode.code, apiOrigin);
  assert.equal(result.kind, "success");
  assert.equal(requests.length, 1);
  const [request] = requests;
  assert.equal(request.url, apiUrl);
  assert.equal(request.method, "GET");
  assert.equal(request.credentials, "omit");
  assert.equal(request.referrerPolicy, "no-referrer");
  assert.equal(request.cache, "no-store");
  assert.equal(request.body, null);

  const parsed = parseShortInvite(result.data, search);
  assert.equal(parsed.props.deepLink, "starward://invite?v=1&initialPassword="
    + encoded + "&loginRevision=2&code=Winter_24");
  const html = renderCard(parsed, storeUrl);
  assert.ok(!html.includes(password));
  assert.ok(!html.includes(encoded));
  assert.doesNotMatch(html, /api_guest|Secret42|BackendPass42|initialPassword/);
  assert.ok(html.includes('href="' + storeUrl + '" rel="noreferrer" referrerPolicy="no-referrer"'));
});

test("short invitations require a valid API account and a single valid local password", () => {
  const card = { ...defaultsCard, assignmentId: "Api_24", initialPassword: "BackendPass42" };
  const search = "?id=Winter_24&account=query_guest&initialPassword=LocalPass42";
  for (const account of [undefined, "ab", "a/b"]) {
    assert.equal(parseShortInvite({ ...card, account }, search),null);
  }
  assert.equal(parseShortInvite(card,search+"&loginRevision=2").props.deepLink,"starward://invite?v=1&code=Winter_24");
  const validCard = { ...card, account: "api_guest" };
  for (const extra of ["", "&initialPassword=LocalPass42", "&initialPassword=LocalPass42&loginRevision=1", "&initialPassword=short", "&initialPassword=LocalPass42%00",
    "&initialPassword=LocalPass42&initialPassword=AnotherPass42"]) {
    assert.equal(parseShortInvite(validCard, "?id=Winter_24" + extra).props.deepLink,
      "starward://invite?v=1&code=Winter_24");
  }
});

function renderStatus(kind, storeUrl = "") {
  return renderToStaticMarkup(createElement(InviteStatus, { kind, storeUrl, onRetry() {} }));
}

test("shows loading and invalid short code states", () => {
  assert.match(renderStatus("loading"), /正在读取邀请函/);
  assert.match(renderStatus("invalid"), /邀请函已失效或不存在/);
});

test("shows the expired invitation and HarmonyOS entry after a 404", async t => {
  t.mock.method(globalThis, "fetch", async () => new Response(null, { status: 404 }));
  const result = await loadShortInvite(shortCode, apiOrigin);
  assert.equal(result.kind, "expired");
  const html = renderStatus(result.kind, storeUrl);
  assert.match(html, /这份邀请函已失效或暂未开放/);
  assert.match(html, /前往获取鸿蒙版/);
  assert.ok(html.includes('href="' + storeUrl + '"'));
  assert.match(renderStatus(result.kind), /鸿蒙版 · 邀请测试中/);
});

test("offers to retry a failed API request and can load the invitation on the next attempt", async t => {
  let attempts = 0;
  t.mock.method(globalThis, "fetch", async url => {
    assert.equal(String(url), apiUrl);
    attempts += 1;
    if (attempts === 1) throw new TypeError("Fetch rejected");
    return Response.json({ ...defaultsCard, title: "重新连接成功" });
  });
  const failed = await loadShortInvite(shortCode, apiOrigin);
  assert.equal(failed.kind, "error");
  const html = renderStatus(failed.kind, storeUrl);
  assert.match(html, /暂时无法读取邀请函/);
  assert.match(html, /<button\b/);
  assert.match(html, /重新加载/);
  assert.match(html, /前往获取鸿蒙版/);
  assert.match(renderStatus(failed.kind), /鸿蒙版 · 邀请测试中/);
  const retry = await loadShortInvite(shortCode, apiOrigin);
  assert.equal(attempts, 2);
  assert.equal(retry.kind, "success");
  assert.match(renderCard(parseShortInvite(retry.data, "?id=" + shortCode)), /重新连接成功/);
});
test("mixed sources never copy cloud targets into a link or revive disabled targets", () => {
  const card = { ...defaultsCard, letterId:"Letter_1", assignmentId:"Task_1", account:"api_guest",
    fieldSources:{...defaultsCard.fieldSources, account:"off",assignmentId:"link",theme:"link",title:"link",note:"off"} };
  const url="?id=Winter_24&theme=frost&title=New&account=old&note=ignored&letterId=Other&assignmentId=Task_1";
  const parsed=parseShortInvite(card,url);
  assert.equal(parsed.theme.id,"frost");
  assert.equal(parsed.props.title,"New");
  assert.notEqual(parsed.props.note,"ignored");
  assert.equal(parsed.props.deepLink,"starward://invite?v=1&assignmentId=Task_1&code=Winter_24");
  assert.equal(parseShortInvite(card,url.replace("Task_1","Other")),null);
  assert.equal(parseShortInvite({...card,assignmentId:""},url).props.deepLink,"starward://invite?v=1&code=Winter_24");
  for (const invalid of [{fieldSources:{}},{code:"other"},{revision:0},{loginRevision:1.2}])
    assert.equal(parseShortInvite({...card,...invalid},url),null);
});

test("a conflicting raw account never carries a password onto a different cloud identity",()=>{
  const card={...defaultsCard,account:"new_guest",title:"old_guest"};
  const parsed=parseShortInvite(card,"?id=Winter_24&account=old_guest&loginRevision=2&initialPassword=LocalPass42");
  assert.equal(parsed.props.deepLink,"starward://invite?v=1&code=Winter_24");
  assert.notEqual(parsed.props.title,"old_guest");
});
