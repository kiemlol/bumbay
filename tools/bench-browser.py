"""Run two warm-up passes and twelve retained passes, alternating versions."""

from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

root = Path(sys.argv[1] if len(sys.argv) > 1 else "tmp-benchmark").resolve()
with sync_playwright() as pl:
    browser = pl.chromium.launch(
        executable_path="/usr/bin/chromium", args=["--no-sandbox"]
    )
    for version in ["v8", "v9", "v9", "v8", "v8", "v9"]:
        p = browser.new_page()
        p.on("pageerror", lambda e: print(e.stack, file=sys.stderr))
        p.route(
            "http://localhost:3000/cpu",
            lambda r: r.fulfill(
                path=root / (version + ".html"), content_type="text/html"
            ),
        )
        p.goto("http://localhost:3000/cpu", timeout=120000)
        p.wait_for_function("!!window.benchResult", timeout=90000)
        print(p.evaluate("window.benchResult"), flush=True)
        p.close()
    browser.close()
