"""Touch, navigation, showroom and purchase flow against a local Vite server."""

import os
import sys
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3746/"
assert urlparse(url).hostname in ("localhost", "127.0.0.1")
out = os.getenv("GARAGE_SCREENSHOTS")
harness = """
window.preparedCars=()=>Array.from({length:7},(_,id)=>!!view.displayModel(id)?.isObject3D)
const draw=view.drawPlaza
window.moveTime=(seconds,render=false)=>{
 view.drawPlaza=()=>{}
 while(seconds>.15 && !panel) {frame(prev+150);seconds-=.15}
 if(render)view.drawPlaza=draw
 frame(prev+95)
 return {panel,mode:phone.state.mode,x:plaza.hero.x,z:plaza.hero.z,vehicle:plaza.bike?.kind,seat:plaza.bike?.passenger,spot:plaza.spot}
}
window.street=(x,day)=>{
 plaza.stop()
 plaza.reset(-1)
 Object.assign(plaza.hero,{x,z:garageStop.z,a:Math.PI/2})
 plaza.camX=plaza.prevCamX=x
 plaza.camZ=plaza.prevCamZ=garageStop.z
 plaza.viewAngle=plaza.orbit=-Math.PI/2
 plaza.dayMode=day
 return moveTime(.3,true)
}
"""


def instrument(route):
    app = route.fetch().text().replace("requestAnimationFrame(frame)", "window.tick=frame")
    route.fulfill(body=app + harness, content_type="text/javascript")


with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path="/usr/bin/chromium",
        args=["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
    )
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    errors = []

    def fail(e):
        errors.append(str(e))
        print(e, flush=True)

    page.on("pageerror", fail)
    page.on("console", lambda msg: fail(msg.text) if msg.type == "error" else None)
    page.set_default_timeout(100000)
    page.route("**/src/main.js*", instrument)
    page.route_web_socket("**/*", lambda ws: None)
    page.goto(url, wait_until="domcontentloaded", timeout=130000)
    wait = page.wait_for_function
    js = page.evaluate
    wait("window.moveTime!==undefined", timeout=140000)

    def tap(selector):
        page.locator(selector).first.tap()

    def shot(name):
        page.wait_for_timeout(300)
        if out:
            page.screenshot(path=str(Path(out) / (name + ".png")), timeout=70000)
        print(name, flush=True)
        assert not errors, errors

    def ready():
        page.locator(".carSurface :is(canvas,img)").wait_for()
        page.locator(".carLoading").wait_for(state="hidden")

    def wide(on):
        page.set_viewport_size({"width": 844 if on else 390, "height": 390 if on else 844})

    def drag():
        el = page.locator(".carSurface")
        start = el.screenshot()
        b = el.bounding_box()
        x = b["x"] + 0.5 * b["width"]
        y = b["y"] + 0.5 * b["height"]
        cdp = page.context.new_cdp_session(page)
        for ev, f in [("touchStart", 0), ("touchMove", 0.33), ("touchEnd", None)]:
            pts = [] if f is None else [{"x": x + f * b["width"], "y": y}]
            cdp.send("Input.dispatchTouchEvent", dict(type=ev, touchPoints=pts))
        cdp.detach()
        page.wait_for_timeout(250)
        page.locator(".carSurface canvas").wait_for()
        assert el.screenshot() != start, "rotation failed"

    loaded = js("preparedCars()")
    assert all(loaded), ("Missing vehicle before first tap", loaded)
    print(js("moveTime(.3)"), flush=True)
    assert js(
        "[...document.querySelectorAll('#foot button')].filter(b=>!b.hidden).map(b=>b.textContent.trim())"
    ) == ["Chọn thú", "Túi đồ", "Điện thoại", "Bản đồ", "Khám phá", "Cách chơi"]
    assert not page.locator("#expandBike,#scooter,#wardrobe").count()
    tap("#phoneOpen")
    shot("phone")
    tap(".bbApp[data-ph=garage]")
    ready()
    shot("garage")
    drag()
    shot("spin")
    for kind in [2, 3, 4, 0, 1]:
        assert js("""id=>{
          document.querySelector('[data-opt=vehicle][data-i="'+id+'"]').click()
          return document.querySelector('.carLoading').hidden &&
            !!document.querySelector('.carSurface img') &&
            document.querySelector('[data-opt=vehicle][aria-pressed=true]').dataset.i==String(id)
        }""", kind), kind
        page.wait_for_function("document.querySelector('.carSurface img')?.naturalWidth >= 1000")

    wide(True)
    shot("garage-wide")
    tap("[data-visit]")
    wide(False)
    state = js("moveTime(28)")
    print(state, flush=True)
    assert state["panel"] == "dealer", state
    ready()
    page.locator("[data-buy]").wait_for()
    shot("dealer")
    drag()
    shot("dealer-turn")
    tap("[data-buy]")
    shot("confirm")
    tap("[data-cancel]")
    tap("[data-buy]")
    tap("[data-confirm]")
    page.locator("[data-drive]").wait_for()
    assert "12.100" in page.locator(".balance").inner_text()
    shot("purchased")
    tap('[data-i="6"]')
    ready()
    shot("safari")
    wide(True)
    shot("safari-wide")
    drag()
    shot("safari-turn")
    tap("[data-buy]")
    tap("[data-confirm]")
    page.locator("[data-drive]").wait_for()
    assert "200 xu" in page.locator(".balance").inner_text()
    assert not page.locator("[data-buy]").count()
    shot("both")
    tap('[data-i="4"]')
    ready()
    shot("manta")
    tap("#close")
    js("moveTime(.2)")
    tap("#bagButton")
    tap("[data-pocket=vehicles]")
    page.locator('[data-i="5"]').wait_for()
    tap('[data-i="5"]')
    ready()
    assert page.locator("[data-opt=vehicle]").count() == 7
    shot("bag-wide")
    wide(False)
    shot("bag")
    drag()
    page.set_viewport_size({"width": 320, "height": 568})
    shot("bag-small")
    wide(False)
    tap("[data-drive]")
    state = js("moveTime(.3,true)")
    assert state.get("vehicle") == 5, state
    shot("drive")
    tap("#getOff")
    js("moveTime(.4)")
    tap("#phoneOpen")
    tap("[data-ph=garage]")
    ready()
    tap('[data-i="5"]')
    ready()
    shot("phone-car")
    tap('[data-i="6"]')
    ready()
    page.set_viewport_size({"width": 568, "height": 320})
    shot("phone-small")
    wide(False)
    tap('[data-i="0"]')
    ready()
    tap('[data-seat="1"]')
    state = js("moveTime(.4)")
    assert state.get("seat") == 1 and state.get("vehicle") == 0, state
    tap("#getOff")
    if out:
        for x, day in [(57, 1), (59, 3)]:
            print(js(f"street({x},{day})"))
            shot("street" + str(day))
            wide(True)
    js("moveTime(.3)")
    tap("#festival")
    page.locator("[data-go]").filter(has_text="Gara ô tô").tap()
    state = js("moveTime(28)")
    assert state["panel"] == "dealer", state
    page.locator(".balance").filter(has_text="200 xu").wait_for()
    tap('[data-i="6"]')
    ready()
    tap("[data-drive]")
    state = js("moveTime(.3,true)")
    assert state["vehicle"] == 6, state
    shot("safari-night")
    assert not errors, errors
    print("Garage OK")
    browser.close()
