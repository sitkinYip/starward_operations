"""Capture and check a local production preview. Requires Playwright, Chromium and Pillow."""
import argparse
from io import BytesIO
from math import ceil, floor
from pathlib import Path
import re
from urllib.parse import quote, urlencode, urlsplit

from PIL import Image
from playwright.sync_api import sync_playwright


METADATA = {
    "aurora": "2026.12.24 · 20:00",
    "letter": "赴星之约 · 2026.12.24",
    "frost": "时间　2026.12.24 20:00",
}
# Synthetic samples for checking the link, never used as invitation copy.
ACCOUNT = "preview_guest"
PASSWORD = "Sample+Pass %26"
FIELDS = {"account": ACCOUNT, "initialPassword": PASSWORD, "assignmentId": "Winter_24"}
HREF = "/nfc/invite?v=1&" + urlencode(FIELDS, quote_via=quote)


def luminance(rgb):
    channels = [value / 255 for value in rgb]
    linear = [c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in channels]
    return sum(a * b for a, b in zip(linear, (.2126, .7152, .0722)))


def check_contrast(page):
    # Sample the actual painted backgrounds, including paper grain and glass highlights.
    runs = page.evaluate("""() => {
      const walker = document.createTreeWalker(document.querySelector('main'), NodeFilter.SHOW_TEXT);
      const runs = [];
      while (walker.nextNode()) {
        const node = walker.currentNode;
        if (!node.textContent.trim()) continue;
        const range = new Range();
        range.selectNodeContents(node);
        for (const {left, top, right, bottom} of range.getClientRects()) {
          runs.push([getComputedStyle(node.parentElement).color, left, top, right, bottom]);
        }
      }
      document.documentElement.style.webkitTextFillColor = 'transparent';
      return runs;
    }""")
    try:
        backdrop = Image.open(BytesIO(page.screenshot())).convert("RGB")
    finally:
        page.evaluate("document.documentElement.style.removeProperty('-webkit-text-fill-color')")
    minimum = float("inf")
    for color, left, top, right, bottom in runs:
        fg = luminance([int(c) for c in re.findall(r"\d+", color)])
        for y in range(max(0, ceil(top)), min(backdrop.height, floor(bottom)), 4):
            for x in range(max(0, ceil(left)), min(backdrop.width, floor(right)), 4):
                bg = luminance(backdrop.getpixel((x, y)))
                minimum = min(minimum, (max(fg, bg) + .05) / (min(fg, bg) + .05))
    assert 4.5 <= minimum < float("inf"), f"Text contrast {minimum:.2f}:1"
    return minimum


def check_page(browser, origin, theme, scheme, width, height, output):
    context = browser.new_context(viewport={"width": width, "height": height}, device_scale_factor=1,
                                  is_mobile=width < 600, has_touch=width < 600, color_scheme=scheme,
                                  reduced_motion="reduce", service_workers="block")
    try:
        page = context.new_page()
        requests, errors, logs = [], [], []
        page.on("request", lambda request: requests.append(request))
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda msg: (errors if msg.type == "error" else logs).append(msg.text))
        page.add_init_script("""window.storageWrites = 0;
          const setItem = Storage.prototype.setItem;
          Storage.prototype.setItem = function(...args) {
            window.storageWrites++;
            return setItem.apply(this, args);
          };""")
        query = urlencode({"theme": theme, "to": "林晚星", "meta": METADATA[theme], **FIELDS}, quote_via=quote)
        response = page.goto(origin + "/invite?" + query, wait_until="networkidle")
        assert response.status == 200 and response.request.redirected_from is None
        assert page.get_by_role("heading", level=1).is_visible()
        action = page.locator(".invite-action")
        assert action.get_attribute("href") == HREF
        assert action.evaluate("(a) => a.origin === location.origin")
        assert page.evaluate("""() => document.documentElement.scrollWidth === innerWidth
          && document.documentElement.scrollHeight <= innerHeight
          && [...document.querySelectorAll('h1, p, .invite-action, footer')].every(el => {
            const r = el.getBoundingClientRect();
            return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight;
          })"""), f"Content outside {width}×{height}"
        text = page.locator("html").text_content() + page.title() + "".join(logs)
        assert ACCOUNT not in text and PASSWORD not in text
        assert page.evaluate("!localStorage.length && !sessionStorage.length && !window.storageWrites")
        for request in requests:
            if request.url.startswith("data:"):
                continue
            assert request.url.startswith(origin + "/"), "Off-origin request"
            if request.resource_type != "document":
                assert request.url.startswith(origin + "/assets/")
                assert "referer" not in request.all_headers()
        if output:
            page.screenshot(path=output / f"{theme}-{scheme}-{width}x{height}.png")
        ratio = check_contrast(page)
        if theme == "aurora" and width == 390:
            satellite = page.locator(".orbit-satellite")
            still = satellite.bounding_box()["x"]
            page.emulate_media(color_scheme=scheme, reduced_motion="no-preference")
            start = satellite.bounding_box()["x"]
            page.wait_for_function("""x => Math.abs(
              document.querySelector('.orbit-satellite').getBoundingClientRect().x - x) > 1""",
                                   arg=start, polling=75, timeout=5000)
            page.emulate_media(color_scheme=scheme, reduced_motion="reduce")
            assert not satellite.evaluate("g => g.getAnimations().length")
            assert abs(satellite.bounding_box()["x"] - still) < .01
        assert not errors, "Console or runtime error"
        print(f"{theme:6} {scheme:5} {width}×{height}  {ratio:.2f}:1")
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--origin", default="http://127.0.0.1:4173")
    args = parser.parse_args()
    if urlsplit(args.origin).hostname not in ("127.0.0.1", "localhost", "::1"):
        parser.error("Use a loopback preview origin")
    args.output.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        try:
            for theme in METADATA:
                for scheme in ("light", "dark"):
                    for width, height in [(390, 844), (1280, 800), (320, 568), (1440, 900)]:
                        output = args.output if width in (390, 1280) else None
                        check_page(browser, args.origin, theme, scheme, width, height, output)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
