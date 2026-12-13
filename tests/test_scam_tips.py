"""Real Chromium regression tests for Lisa's static scam-education section.
Run from the repository root with: python3 tests/test_scam_tips.py
Requires the environment's Playwright Python package and Chromium.
"""
import json
import os
import re
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass

os.chdir(ROOT)
server = ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
thread = threading.Thread(target=server.serve_forever, daemon=True)
thread.start()
base = f"http://127.0.0.1:{server.server_port}/"
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True, executable_path="/usr/bin/chromium", args=["--no-sandbox"])
        context = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1, is_mobile=True, has_touch=True)
        page = context.new_page()
        page.goto(base, wait_until="networkidle")

        assert page.locator("#scam-tips-title").inner_text() == "Scam tips: pause, check, then act"
        tips = page.locator(".scam-tips")
        topics = tips.locator("details")
        expected = [
            "Urgent threats or pressure",
            "Mobile-money release or activation fees",
            "Impersonation and lookalike addresses",
            "Requests for PINs, passwords, or OTPs",
            "Prizes, jobs, or opportunities with upfront fees",
        ]
        assert topics.count() == len(expected)
        assert [topics.nth(i).locator("summary").inner_text() for i in range(len(expected))] == expected
        assert tips.locator("a").count() == 0, "educational examples must not contain clickable links"
        text = tips.text_content()
        assert "not proof" in text.lower() and "not live links" in text.lower()
        assert "never share your pin, otp, or password" in text.lower()
        assert "Do not pay just because a message asks" in text
        assert "independently" in text.lower()
        assert not re.search(r"\b(?:\+?254|0)\d{8,}\b", text), "examples must contain no real-looking phone numbers"

        # Only a browser-local server request is allowed; expanding the static guide must make no request.
        requests = []
        page.on("request", lambda request: requests.append(request.url))
        before = len(requests)
        for i in range(len(expected)):
            disclosure = topics.nth(i)
            summary = disclosure.locator("summary")
            box = summary.bounding_box()
            assert box and box["height"] >= 44, "topic control should be comfortably touch-sized"
            summary.click()
            assert disclosure.get_attribute("open") is not None
            content = disclosure.locator(".scam-tip-content")
            assert content.is_visible() and content.locator("p").count() >= 3
        assert len(requests) == before, f"opening education caused network requests: {requests[before:]}"
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), "mobile page overflows horizontally"
        assert page.locator(".recovery-guide").count() == 1
        assert page.locator(".recovery-guide").inner_text().find("If something happened, start here") >= 0
        assert page.locator("body").inner_text().find("Sharing links") >= 0
        history_toggle = page.locator("#history-enabled")
        assert history_toggle.count() == 1 and not history_toggle.is_checked(), "private history should remain off by default"

        # Existing domain-check flow still works with its DNS endpoint safely stubbed.
        page.route("https://security.cloudflare-dns.com/**", lambda route: route.fulfill(
            status=200, content_type="application/dns-json",
            body=json.dumps({"Status": 0, "Answer": [{"type": 1, "data": "192.0.2.1"}]})
        ))
        page.locator("#address").fill("https://example.test/sign-in")
        page.locator("#check").click()
        page.locator("#result").wait_for(state="visible")
        page.get_by_role("heading", name="Safety not verified").wait_for(state="visible", timeout=15000)
        assert "Safety not verified" in page.locator("#resultTitle").inner_text()
        breakdown = page.locator(".breakdown")
        assert breakdown.count() == 1 and "example.test" in breakdown.inner_text()
        assert "not a safety or ownership verification" in breakdown.inner_text()
        assert page.locator(".recovery-guide details").count() == 5
        print("PASS: mobile layout, all five disclosures, no example links/network/data, recovery/sharing/history, and link check/breakdown")
        context.close()
        browser.close()
finally:
    server.shutdown()
    server.server_close()
