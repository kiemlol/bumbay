"""Exercise the self-contained game with a real Chromium touch sequence."""

from pathlib import Path
from playwright.sync_api import sync_playwright
import json
import shutil

with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=shutil.which("chromium"),
        args=["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
    )
    p = browser.new_page(
        viewport={"width": 390, "height": 844},
        is_mobile=True,
        has_touch=True,
        device_scale_factor=1.5,
    )
    p.set_default_timeout(120000)
    p.context.set_offline(True)
    errors = []
    p.on("pageerror", lambda e: errors.append(e.stack))
    p.route(
        "http://localhost:3000/offline",
        lambda r: r.fulfill(
            status=200, content_type="text/html", path="dist/BumpBay.html"
        ),
    )
    p.goto("http://localhost:3000/offline", wait_until="domcontentloaded")
    p.wait_for_selector("#loading", state="hidden")
    p.wait_for_selector(".plaza #stick")
    session = p.context.new_cdp_session(p)
    for w, h in [(390, 844), (844, 390)]:
        p.set_viewport_size(dict(width=w, height=h))
        p.wait_for_function('w=>document.querySelector("#world").width===w', arg=w * 2)
        el = p.locator("#stick")
        box = el.bounding_box()
        for e, k, glow in [
            ("Start", 0, False),
            ("Move", 0.89, True),
            ("Move", 0.76, True),
            ("Move", 0.65, False),
            ("End", 0, False),
        ]:
            finger = dict(
                x=box["x"] + box["width"] * (1 + k) / 2,
                y=box["y"] + box["height"] / 2,
                id=1,
            )
            session.send(
                "Input.dispatchTouchEvent",
                dict(type="touch" + e, touchPoints=[] if e == "End" else [finger]),
            )
            p.wait_for_function(
                "s=>document.querySelector('#stick').classList.contains('sprinting')===s",
                arg=glow,
            )
            print(
                json.dumps(dict(width=w, height=h, event=e, radius=k, glow=glow)),
                flush=True,
            )
            if k == 0.89:
                p.screenshot(
                    path="reports/sprint-" + str(w) + ".jpg", type="jpeg", quality=94
                )
        assert el.locator("div").evaluate("e=>e.style.transform") == ""
    assert not errors, errors
    browser.close()
