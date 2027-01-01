"""Run with Python Playwright and Chromium after npm run offline, without a server."""

from pathlib import Path
from shutil import which
from time import monotonic

from playwright.sync_api import sync_playwright


def check(page):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda msg: errors.append(msg.text[:200]) if msg.type == "error" else None)
    # about:blank and file: select the same local practice table. Loading the
    # actual file contents also works on hosts that block file: navigation.
    html = Path(__file__).resolve().parents[4] / "dist/BumpBay.html"
    page.set_content(html.read_text(encoding="utf-8"), wait_until="domcontentloaded")
    page.wait_for_function("document.querySelector('#loading').hidden")
    assert not errors, errors
    page.locator("#festival").tap()
    page.locator("[data-go]").filter(has_text="Casino").tap()
    print("Walking from town to Casino", flush=True)
    page.locator("#mayTop .mayBrand").filter(has_text="Tầng 1").wait_for()

    def press(key, parent="#mayBottom"):
        page.locator(f'{parent} [data-may="{key}"]:enabled').tap()

    press("list", "#mayTop")
    assert page.locator(".mayList button").count() == 8
    press("go-6", "#maySheet")
    press("table-6")
    press("pick-cats", "#mayGames")
    press("stake-5", "#maySheet")
    press("create", "#maySheet")
    press("bot")
    press("start")
    print("Playing Mèo nổ with one bot at table 7", flush=True)

    # Respond through the actual HUD. An unanswered request to give a card
    # resolves after 10 s. A player with no defuse must wait for the fuse.
    bottom = page.locator("#mayBottom")
    result = bottom.locator(".mayLine strong")
    deadline = monotonic() + 300
    draws = 0
    while monotonic() < deadline:
        if result.count():
            break
        # A fuse only lasts 3.6 s. Waiting for two stable animation frames on a
        # software GPU can miss it. Hit-test the visible button at tap time.
        target = bottom.evaluate("""bar => {
            const button = document.querySelector('#maySheet [data-may="depth-top"]:enabled') ||
                bar.querySelector('[data-may="defuse"]:enabled, [data-may="draw"]:enabled')
            if (!button) return null
            const rect = button.getBoundingClientRect()
            const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2
            if (button.contains(document.elementFromPoint(x, y))) return [button.dataset.may, x, y]
        }""")
        if target:
            key, x, y = target
            page.touchscreen.tap(x, y)
            draws += key == "draw"
        page.wait_for_timeout(250)

    assert draws > 0
    assert sorted(int(n) for n in result.all_text_contents()) == [-5, 5], bottom.inner_text()
    assert "Ván mới" in bottom.inner_text()
    assert not errors, errors
    print("Result and virtual coins verified", flush=True)


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=which("chromium"),
            args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
        )
        try:
            page = browser.new_page(
                viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True, offline=True
            )
            page.set_default_timeout(300000)
            check(page)
        finally:
            browser.close()
