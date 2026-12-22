"""Verify and capture the two invitation launch experiences in local Chromium."""
import argparse
import os
from pathlib import Path
from time import monotonic
from urllib.parse import quote, urlencode, urlsplit

from playwright.sync_api import expect, sync_playwright


MOBILE_UA = ("Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 "
             "(KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36")
WECHAT_UA = MOBILE_UA + " MicroMessenger/8.0.60"
ACCOUNT = "validation_guest"
API_ACCOUNT = "shortlink_guest"
PASSWORD = "Sample+Pass %26"
TASK = "Winter_24"
CODE = "Winter_demo"
LETTER = "Winter_Letter"
FALLBACK = "未检测到已安装的赴星之约"


def query(**fields):
    return urlencode(fields, quote_via=quote)


def observe(context):
    page = context.new_page()
    cdp = context.new_cdp_session(page)
    navigations, requests, console, errors = [], [], [], []
    cdp.send("Page.enable")
    cdp.on("Page.frameRequestedNavigation", lambda event: navigations.append(event["url"]))
    cdp.send("Log.enable")
    cdp.on("Log.entryAdded", lambda event: console.append(event["entry"]["text"]))
    page.on("request", lambda request: requests.append(request))
    page.on("console", lambda message: console.append(message.text))
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""window.validationViolations = [];
      document.addEventListener('securitypolicyviolation', event => {
        window.validationViolations.push(event.violatedDirective);
      });
      window.validationStorageWrites = 0;
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (...args) {
        window.validationStorageWrites++;
        return setItem.apply(this, args);
      };""")
    return page, navigations, requests, console, errors


def assert_private(page, requests, console, errors, origin, store_url, api_url=None):
    secrets = (ACCOUNT, API_ACCOUNT, PASSWORD, quote(PASSWORD, safe=""))
    for source in (page.content(), page.title(), *console, *errors):
        assert not any(secret in source for secret in secrets), "Credentials in DOM, title or developer console"
    assert not errors, "Unhandled page error"
    assert page.evaluate("""() => !localStorage.length && !sessionStorage.length
      && !window.validationStorageWrites && !window.validationViolations.length""")
    documents = [request.url for request in requests
                 if request.resource_type == "document" and request.url.startswith(("http:", "https:"))]
    assert documents == [page.url], "Unexpected HTTP document navigation"
    for request in requests:
        if request.resource_type == "document" or request.url.startswith("data:"):
            continue
        assert request.url == api_url or request.url.startswith(origin + "/assets/"), "Unexpected network request"
        headers = request.all_headers()
        assert "referer" not in headers
        if request.url == api_url:
            assert request.method == "GET" and request.post_data is None and "cookie" not in headers
        assert not any(secret in request.url + str(headers) for secret in secrets), "Credentials sent over HTTP"
    for link in page.locator("a[href]").all():
        parsed = urlsplit(link.get_attribute("href"))
        assert parsed.scheme == "https" and parsed.hostname in ("appgallery.huawei.com", "appgallery.cloud.huawei.com")
        assert link.get_attribute("href") == store_url, "Store URL differs from the fixed build configuration"
        assert link.get_attribute("rel") == "noreferrer" and link.get_attribute("referrerpolicy") == "no-referrer"


def capture_guide(context, origin, page_name, store_url, output):
    page, navigations, requests, console, errors = observe(context)
    nfc = page_name == "nfc"
    path = "/nfc/invite" if nfc else "/invite"
    params = query(v=1,account=ACCOUNT,initialPassword=PASSWORD,assignmentId=TASK) if nfc else query(theme=page_name, to="林晚星", meta="赴星之约 · 2026.12.24",
                   account=ACCOUNT, initialPassword=PASSWORD, assignmentId=TASK)
    page.goto(origin + path + "?" + params, wait_until="networkidle")
    guide = page.get_by_role("dialog", name="浏览器打开指引")
    action = page.locator("[data-launch-button]")
    if not nfc:
        expect(guide).to_be_hidden()
        expect(page.get_by_role("heading", level=1)).to_be_visible()
        action.click()
    expect(guide).to_be_visible()
    expect(guide).to_contain_text("点击右上角 ···，选择“在默认浏览器中打开”")
    if nfc:
        expect(guide).to_contain_text("即可直接进入赴星之约")
    assert guide.evaluate("""el => {
      const {left, right, top, bottom} = el.getBoundingClientRect();
      const {right: arrow} = el.querySelector('svg').getBoundingClientRect();
      return left >= 0 && innerWidth - right <= 24 && top <= 24 && bottom <= innerHeight
        && innerWidth - arrow <= 26 && el.scrollWidth <= el.clientWidth
        && document.documentElement.scrollWidth <= innerWidth && el.getAnimations().length === 0;
    }""")
    if output:
        page.screenshot(path=output)
    guide.get_by_role("button", name="知道了").click()
    expect(guide).to_be_hidden()
    action.click()
    expect(guide).to_be_visible()
    page.mouse.click(4, page.viewport_size["height"] - 4)
    expect(guide).to_be_hidden()
    assert not any(url.startswith("starward:") for url in navigations)
    assert_private(page, requests, console, errors, origin, store_url)


def capture_launch(context, origin, mode, store_url, test_invite, output):
    page, navigations, requests, console, errors = observe(context)
    account = ACCOUNT
    api_url = None
    if mode == "short":
        account = API_ACCOUNT
        path = "/invite?" + query(id=CODE, initialPassword=PASSWORD, loginRevision=3)
        page.route("**/api/questions/v1/invitations/" + CODE, lambda route: route.fulfill(
            json={"code": CODE, "theme": "letter", "to": "林晚星", "title": "有一封星笺给你",
                  "meta": "赴星之约 · 2026.12.24", "account": account, "assignmentId": TASK,
                  "letterId": LETTER, "note": "", "cta": "", "revision": 4, "loginRevision": 3,
                  "fieldSources": {key: "cloud" for key in ("theme","title","to","meta","note","cta","account","assignmentId","letterId")}},
            headers={"Access-Control-Allow-Origin": "*"},
        ))
    elif mode == "nfc-cloud":
        path = "/nfc/invite?" + query(v=1, code=CODE)
    elif mode.startswith("nfc"):
        path = "/nfc/invite?" + query(v=1, account=account, initialPassword=PASSWORD, assignmentId=TASK)
    else:
        path = "/invite?" + query(theme="frost", to="林晚星", meta="时间　2026.12.24 20:00",
                                  account=account, initialPassword=PASSWORD, assignmentId=TASK)
    fields = dict(account=account, initialPassword=PASSWORD, assignmentId=TASK)
    if mode == "short":
        fields = dict(initialPassword=PASSWORD, loginRevision=3, code=CODE)
    elif mode == "nfc-cloud":
        fields = dict(code=CODE)
    expected = "starward://invite?v=1&" + query(**fields)
    response = page.goto(origin + path, wait_until="networkidle")
    assert response.status == 200 and response.request.redirected_from is None
    for header, value in (("referrer-policy", "no-referrer"), ("cache-control", "no-store"),
                          ("x-robots-tag", "noindex, nofollow")):
        assert response.headers[header] == value
    if mode == "short":
        api_requests = [request for request in requests if request.url.endswith("/invitations/" + CODE)]
        assert len(api_requests) == 1
        api_url = api_requests[0].url
    action = page.locator("[data-launch-button]")
    status = page.get_by_text(FALLBACK, exact=True)
    expect(action).to_be_enabled()
    expect(status).to_be_hidden()
    assert not any(url.startswith("starward:") for url in navigations)
    install = "参加鸿蒙邀请测试" if test_invite and mode.startswith("nfc") else "安装鸿蒙版"
    if mode.startswith("nfc") and store_url:
        expect(page.get_by_role("link", name=install, exact=True)).to_be_visible()
    start = monotonic()
    action.click()
    expect(action).to_have_text("正在尝试打开…", timeout=700)
    expect(status).to_be_hidden()
    if mode == "nfc-blur":
        page.evaluate("window.dispatchEvent(new Event('blur'))")
        expect(action).to_have_text("打开赴星之约 App")
        page.wait_for_timeout(1900)
        expect(status).to_be_hidden()
        assert [url for url in navigations if url.startswith("starward:")] == [expected], "Unexpected launch count or payload"
        assert_private(page, requests, console, errors, origin, store_url, api_url)
        return
    expect(status).to_be_visible(timeout=3000)
    assert monotonic() - start >= 1.75, "Fallback displayed before its timeout"
    assert [url for url in navigations if url.startswith("starward:")] == [expected], "Unexpected launch count or payload"
    expect(action).to_have_text("再试一次打开应用")
    if store_url:
        expect(page.locator(".launch-fallback").get_by_role("link", name=install, exact=True)).to_be_visible()
    else:
        expect(page.locator(".launch-fallback")).to_contain_text("鸿蒙版 · 邀请测试中")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    if output:
        page.screenshot(path=output, animations="disabled")
    if mode == "query":
        action.click()
        expect(action).to_have_text("正在尝试打开…")
        expect(action).to_have_text("再试一次打开应用", timeout=3000)
        assert [url for url in navigations if url.startswith("starward:")] == [expected, expected]
    assert_private(page, requests, console, errors, origin, store_url, api_url)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--origin", default="http://127.0.0.1:4173")
    parser.add_argument("--store-url", default=os.environ.get("EXPECTED_STORE_URL", ""))
    parser.add_argument("--test-invite", action="store_true")
    parser.add_argument("--executable-path")
    parser.add_argument("--launch-only", action="store_true", help="Skip the WeChat guide matrix")
    args = parser.parse_args()
    if urlsplit(args.origin).hostname not in ("127.0.0.1", "localhost", "::1"):
        parser.error("Use a loopback preview origin")
    args.output.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        with playwright.chromium.launch(executable_path=args.executable_path) as browser:
            for scheme in (() if args.launch_only else ("light", "dark")):
                for width, height in ((390, 844), (320, 568)):
                    for name in ("nfc", "aurora", "letter", "frost"):
                        with browser.new_context(user_agent=WECHAT_UA, color_scheme=scheme, reduced_motion="reduce",
                                                 viewport={"width": width, "height": height}, is_mobile=True,
                                                 has_touch=True, service_workers="block") as context:
                            output = args.output / f"wechat-{name}-{scheme}.png" if width == 390 else None
                            capture_guide(context, args.origin, name, args.store_url, output)
                        print(f"PASS WeChat {name} {scheme} {width}×{height}")
            for mode, scheme in (("nfc", "light"), ("nfc", "dark"), ("query", "light"),
                                 ("short", "dark"), ("nfc-cloud", "light"), ("nfc-blur", "light")):
                with browser.new_context(user_agent=MOBILE_UA, color_scheme=scheme,
                                         viewport={"width": 390, "height": 844}, is_mobile=True,
                                         has_touch=True, service_workers="block") as context:
                    output = None if mode == "nfc-blur" else args.output / f"browser-{mode}-{scheme}.png"
                    capture_launch(context, args.origin, mode, args.store_url, args.test_invite, output)
                print(f"PASS browser {mode} {scheme}")


if __name__ == "__main__":
    main()
