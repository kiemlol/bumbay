from pathlib import Path
from playwright.sync_api import sync_playwright
import sys

with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path="/usr/bin/chromium", args=["--no-sandbox"]
    )
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True)
    page.context.set_offline(True)
    errors = []
    page.on("pageerror", lambda e: errors.append(e.stack))
    page.route(
        "http://localhost:3000/review",
        lambda r: r.fulfill(
            path=Path(sys.argv[1]) / "Xem-cham.html", content_type="text/html"
        ),
    )
    page.goto("http://localhost:3000/review")
    page.wait_for_function('document.querySelector("video").readyState>=2')
    for n in [1, 2, 0]:
        for w, h in [(390, 844), (844, 390), (1250, 900)]:
            page.set_viewport_size(dict(width=w, height=h))
            assert page.evaluate("document.documentElement.scrollWidth") <= w
        assert page.locator("#shots button").count() == [9, 18, 2][n]
        page.locator("#shots button").nth(1).click()
        page.wait_for_function(
            'threshold=>document.querySelector("video").currentTime>threshold',
            arg=1.73 if n == 2 else 1.41,
        )
        page.locator("#play").click()
        page.locator('[data-rate=".5"]').click()
        page.locator("#loop").click()
        assert page.locator("video").evaluate("v=>v.paused&&v.playbackRate===0.5")
        f = page.locator("#seek").input_value()
        print(f, page.locator("video").evaluate("v=>v.currentTime"))
        page.locator("#next").click()
        assert int(page.locator("#seek").input_value()) == int(f) + 1, page.locator(
            "#seek"
        ).input_value()
        page.locator("#prev").click()
        page.wait_for_function('!document.querySelector("video").seeking')
        print("Offline playback, step and seek verified", n, f, flush=True)
        page.screenshot(path="reports/reader-" + str(n) + ".jpg")
        page.locator(["#both", "#fast", "#solo"][n]).click()
        page.wait_for_function('document.querySelector("video").readyState>=2')
    assert not errors, errors
    browser.close()
