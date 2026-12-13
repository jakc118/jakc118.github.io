"""Real Chromium tests for English/Kiswahili switching and persistence.
Run from the repository root with: python3 tests/test_language_switch.py
Requires Playwright Python and Chromium.
"""
import json
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


server = ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
thread = threading.Thread(target=server.serve_forever, daemon=True)
thread.start()
base = f"http://127.0.0.1:{server.server_port}/"
try:
    with sync_playwright() as p:
        browser = p.chromium.launch(
            headless=True, executable_path="/usr/bin/chromium", args=["--no-sandbox"]
        )
        context = browser.new_context(viewport={"width": 390, "height": 844})
        page = context.new_page()
        page.add_init_script(
            "localStorage.setItem('lisa-private-check-history-v1', "
            + json.dumps(json.dumps({
                "enabled": True,
                "entries": [{
                    "host": "history.test",
                    "time": "2026-12-13T06:00:00.000Z",
                    "outcome": "not-blocked",
                    "warnings": True,
                }],
            }))
            + ");"
        )
        page.goto(base, wait_until="networkidle")

        assert page.locator("html").get_attribute("lang") == "en"
        assert page.locator("h1").inner_text().replace("\n", " ") == "Pause before you sign in."
        assert page.locator(".history-panel h2").inner_text() == "Private check history"
        assert page.locator(".history-outcome").inner_text() == (
            "No malware-filter block returned — not a safety verdict · Warning signs were present"
        )

        page.locator(".lisa-settings summary").click()
        language = page.locator("#lisa-setting-language")
        language.select_option("sw")
        assert page.locator("html").get_attribute("lang") == "sw"
        assert page.locator("h1").inner_text().replace("\n", " ") == "Tulia kabla ya kuingia."
        assert page.locator(".lisa-settings summary").inner_text() == "Mipangilio"
        assert language.locator("option[value=en]").inner_text() == "Kiingereza"
        assert language.locator("option[value=sw]").inner_text() == "Kiswahili"
        assert page.locator(".history-panel h2").inner_text() == "Historia ya ukaguzi wa faragha"
        assert "Hakuna jibu la kuzuia" in page.locator(".history-outcome").inner_text()
        assert page.locator(".history-delete").get_attribute("aria-label") == (
            "Futa rekodi ya historia ya history.test"
        )
        assert page.locator(".scam-tips h2").inner_text() == (
            "Vidokezo vya ulaghai: tulia, kagua, kisha chukua hatua"
        )

        page.locator("#address").fill("bad input")
        page.locator("#check").click()
        assert page.locator("#error").inner_text() == "Weka anwani moja halali ya tovuti bila nafasi."

        page.route(
            "https://security.cloudflare-dns.com/**",
            lambda route: route.fulfill(
                status=200,
                content_type="application/dns-json",
                body=json.dumps({"Status": 0, "Answer": [{"type": 1, "data": "192.0.2.1"}]}),
            ),
        )
        page.locator("#address").fill("https://example.test/private?private=hidden#fragment")
        page.locator("#check").click()
        page.locator("#result").wait_for(state="visible")
        page.get_by_role("heading", name="Usalama haujathibitishwa").wait_for(timeout=15000)
        result_text = page.locator("#result").inner_text()
        assert "Jina la seva pangishi lengwa: example.test" in result_text
        assert "Muhtasari wa kiungo" in result_text
        assert "private=hidden" not in result_text and "fragment" not in result_text

        language.select_option("en")
        assert page.locator("html").get_attribute("lang") == "en"
        assert page.locator("h1").inner_text().replace("\n", " ") == "Pause before you sign in."
        assert page.locator("#resultTitle h2").inner_text() == "Safety not verified"
        assert "Destination hostname: example.test" in page.locator("#result").inner_text()
        language.select_option("sw")
        assert page.locator("#resultTitle h2").inner_text() == "Usalama haujathibitishwa"

        stored = page.evaluate("JSON.parse(localStorage.getItem('lisa-display-settings-v1')).language")
        assert stored == "sw"
        page.reload(wait_until="networkidle")
        assert page.locator("html").get_attribute("lang") == "sw"
        assert page.locator("h1").inner_text().replace("\n", " ") == "Tulia kabla ya kuingia."
        page.locator(".lisa-settings summary").click()
        assert page.locator("#lisa-setting-language").input_value() == "sw"

        print("PASS: switch both ways, translate settings/history/errors/results, preserve privacy, and persist Kiswahili after reload")
        context.close()
        browser.close()
finally:
    server.shutdown()
    server.server_close()
