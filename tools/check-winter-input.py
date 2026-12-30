"""Test inputs and the real 90 Hz game loop in a touch viewport.
Skip drawing between checkpoints so the assertions do not depend on GPU speed.
"""

import sys
from playwright.sync_api import sync_playwright

harness = """
const normalDraw = view.drawPlaza
const matchDraw = view.draw
window.advance=(seconds,render=false)=>{
  view.drawPlaza=view.draw=()=>{}
  while(seconds>0.12){frame(prev+120);seconds-=.12}
  if(render){view.drawPlaza=normalDraw;view.draw=matchDraw}
  frame(prev+seconds*1000)
  const gl=$('world').getContext('webgl2')
  if(gl.isContextLost()||gl.getError())throw Error('WebGL')
  return {
    dance:plaza.hero.dance?.age||0,chain:plaza.hero.chain,flip:plaza.hero.flip?.flight||0,
    swim:plaza.swim?.state,order:order,active:inPlaza&&!area&&!enteringRoom,angle:plaza.viewAngle,tilt:plaza.pitch,x:plaza.hero.x,z:plaza.hero.z,
    queue:plaza.route.length,door:plaza.door?.exit,progress:plaza.progress,game:index,
    line:plaza.fishing?.state,strain:plaza.fishing?.strain,wait:plaza.fishing?.wait,caught:plaza.catchCount,
    day:plaza.dayMode,winter:plaza.winter,bike:plaza.bike,yaw:plaza.hero.a
  }
}
window.publicStops=places.filter(p=>!p.local).length
window.resetPlaza=()=>enterPlaza(-1)
window.bankTest=()=>{plaza.walkTo(-18,-.39)}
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
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.set_default_timeout(150000)
    page.route("**/src/main.js*", instrument)
    page.route_web_socket("**/*", lambda ws: None)
    page.goto(sys.argv[1], wait_until="domcontentloaded")
    page.wait_for_function(
        "window.advance || document.querySelector('#loading').innerText.includes('Không thể')"
    )
    assert not errors, errors

    def step(seconds, render=False):
        state = page.evaluate("([seconds,render])=>advance(seconds,render)", [seconds, render])
        assert not errors, errors
        return state

    def tap(selector):
        page.locator(selector).tap()

    step(0.04)
    tap("#dance")
    assert step(1.25, True)["dance"] > 1.15
    assert page.locator("#dance").get_attribute("aria-pressed") == "true"
    page.keyboard.press("n")
    assert step(0.4)["dance"] == 0
    for count in range(4):
        tap("#strike")
        step(0.18)
    assert step(1.6, True)["flip"] > 0
    assert step(1.2)["flip"] == 0
    for count in range(2):
        tap("#strike")
        step(0.51)
    assert step(0.38)["chain"] == 0
    page.evaluate("resetPlaza()")
    step(0.04)
    print("Dance, stop, four taps, automatic flip and broken rhythm OK", flush=True)
    tap("#festival")
    assert page.locator("[data-go]").count() == page.evaluate("window.publicStops")
    assert "Gara ô tô" in page.locator("#dialog").inner_text()
    assert "koi" not in page.locator("#dialog").inner_text().lower()
    tap("#close")
    tap("#roster")
    assert page.locator("[data-pet]").count() == 11
    step(0.05)
    assert page.locator("#petStage #world").count() == 1
    # The two ends of the lineup should be one swipe apart.
    box = page.locator("#petStage").bounding_box()
    page.mouse.move(box["x"] + box["width"] * 0.3, box["y"] + box["height"] * 0.6)
    page.mouse.down()
    page.mouse.move(box["x"] + box["width"] * 0.78, box["y"] + box["height"] * 0.6, steps=5)
    page.mouse.up()
    step(0.11)
    assert page.locator("#petName").inner_text() == "Cốm"
    tap("#petTurn")
    tap("#petDress")
    tap('[data-wear="1"]')
    tap("#saveOutfit")
    assert page.locator("#petName").inner_text() == "Cốm"
    tap("#close")
    assert step(0.04)["order"][0] == 0
    assert not page.evaluate("localStorage.getItem('BumpBay.Costumes')")
    assert page.locator("body > #world").count() == 1
    tap("#roster")
    tap('[data-pet="10"]')
    tap("#ok")
    assert step(0.06, True)["order"][0] == 10
    tap("#roster")
    tap("#petLeft")
    for _ in range(3):
        page.keyboard.press("ArrowLeft")
    tap("#petDress")
    assert page.locator("#panelTitle").inner_text().endswith("Quế")
    tap('[data-wear="1"]')
    tap("#saveOutfit")
    tap("#ok")
    assert page.evaluate("JSON.parse(localStorage.getItem('BumpBay.Costumes'))[6].wear[1]") == 1
    assert step(0.06)["order"][0] == 6
    tap("#roster")
    tap("#petDress")
    tap('[data-wear="5"]')
    tap('[data-cat="0"]')
    tap('[data-wear="5"]')
    for _ in range(4):
        tap("#turnR")
    tap("#saveOutfit")
    tap("#ok")
    assert page.evaluate("JSON.parse(localStorage.getItem('BumpBay.Costumes'))[6].wear") == [5, 5, 0, 0]
    print("Eleven pets, Jet Jet hat and tee, rotation and saved outfit OK", flush=True)
    step(0.07)
    tap("#phoneOpen")
    tap('.bbApp[data-ph="garage"]')
    tap('[data-opt="vehicle"][data-i="1"]')
    page.wait_for_selector("[data-seat]")
    assert page.locator("[data-seat]").count() == 4
    photo = page.locator(".carSurface").screenshot()
    tap('[data-turn="1"]')
    assert page.locator(".carSurface").screenshot() != photo
    tap('[data-seat="1"]')
    state = step(0.21, True)
    assert state["bike"]["kind"] == 1 and state["bike"]["passenger"] == 1 and state["bike"]["view"] == 0, (
        state
    )
    assert not page.locator("#foot").is_visible()
    assert page.locator("#up").inner_text() == "Ga"
    initial = state["yaw"]

    def hold(selector, seconds):
        box = page.locator(selector).bounding_box()
        page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        page.mouse.down()
        state = step(seconds)
        page.mouse.up()
        return state

    state = hold("#up", 1.03)
    assert state["bike"]["speed"] > 9 and state["bike"]["view"] == 0, state
    assert hold("#strike", 0.53)["bike"]["speed"] == 0
    page.keyboard.down("a")
    state = step(0.27)
    page.keyboard.up("a")
    assert abs(state["yaw"] - initial) > 0.12 and not state["queue"], state
    page.keyboard.down("s")
    assert step(0.26)["bike"]["speed"] < 0
    page.keyboard.up("s")
    tap("#bikeView")
    state = step(0.85, True)
    assert state["bike"]["view"] == 1 and state["tilt"] > 1.25
    page.keyboard.press("v")
    assert step(0.04, True)["bike"]["view"] == 2
    assert hold("#up", 0.35)["bike"]["view"] == 2
    tap("#bikeView")
    assert step(0.04, True)["bike"]["view"] == 0
    tap("#getOff")
    assert step(0.31, True)["bike"] is None
    assert page.locator("#up").inner_text() == "Nhảy"
    page.set_viewport_size({"width": 844, "height": 390})
    page.keyboard.press("v")
    tap('[data-opt="vehicle"][data-i="0"]')
    tap('[data-seat="0"]')
    state = step(0.08)
    assert state["bike"]["kind"] == 0 and state["bike"]["passenger"] == 0
    page.keyboard.press("v")
    assert step(0.8)["bike"]["view"] == 1
    page.keyboard.press("r")
    assert step(0.8)["bike"]["view"] == 0
    for mode in [1, 2]:
        tap("#bikeView")
        assert step(0.8, True)["bike"]["view"] == mode
    page.keyboard.press("e")
    assert step(0.1, True)["bike"] is None
    print(
        "Dream II and SH showroom, three views, two seats, throttle, brakes, steering, reverse and alighting OK",
        flush=True,
    )
    page.set_viewport_size({"width": 390, "height": 844})
    page.evaluate("resetPlaza()")
    step(0.04)
    page.mouse.move(278, 420)
    page.mouse.down()
    page.mouse.move(141, 517, steps=5)
    page.mouse.up()
    state = step(0.45)
    assert state["angle"] > 1 and state["tilt"] > 0.08 and not state["queue"] and state["z"] == 5, state
    page.keyboard.press("r")
    assert abs(step(0.6)["angle"]) < 0.01
    tap("#gear")
    tap('[data-opt="sun"][data-i="3"]')
    tap('[data-opt="season"][data-i="1"]')
    tap("#close")
    state = step(0.04)
    assert state["day"] == 3 and not state["winter"], state
    print("Drag, no unintended walking, camera reset, day and season controls OK", flush=True)
    tap("#map")
    tap('[data-pick="0"]')
    for _ in range(54):
        state = step(0.12)
        if state["progress"] > 0.28:
            break
    assert 0 < state["progress"] < 1, state
    state = step(1.63, True)
    assert state["door"] is False, state
    state = step(1.55)
    assert not state["active"] and state["game"] == 0, state
    tap("#toPlaza")
    state = step(0.87)
    assert state["door"] and state["active"], state
    state = step(3.5)
    assert state.get("door") is None and state["progress"] == 0 and state["active"], state
    print("Map, automatic navigation, wait, entry, return, no retrigger OK", flush=True)
    page.evaluate("bankTest()")
    state = step(7.5)
    assert not state["queue"] and abs(state["x"] + 18) < 0.05, state
    assert not page.locator("#castLine").is_visible()
    tap("#bagButton")
    tap('[data-slot="1"]')
    tap("#bagUse")
    step(0.04)
    tap("#castLine")
    assert step(0.82)["line"] == "ready"
    page.keyboard.down("j")
    assert step(1.14)["line"] == "aim"
    page.keyboard.up("j")
    state = step(0.04)
    assert state["line"] == "wait", state
    assert step(state["wait"])["line"] == "bite"
    page.keyboard.down("j")
    state = step(0.19, True)
    assert state["line"] == "fight"
    for i in range(360):
        if state["strain"] > 0.61:
            page.keyboard.up("j")
        if state["strain"] < 0.29:
            page.keyboard.down("j")
        state = step(0.087)
        if state["line"] != "fight":
            break
    page.keyboard.up("j")
    assert state["line"] == "caught" and state["caught"] == 1, state
    assert step(1.13)["line"] == "show"
    tap("#campCast")
    assert step(0.26)["line"] == "ready"
    tap('#camp [data-act="cancel"]')
    assert step(0.05).get("line") is None
    print("Walk to river, cast, bite, reel in, stow OK", flush=True)
    step(0.95)
    tap("#wade")
    assert step(0.3).get("swim") == "enter"
    assert step(1.25, True).get("swim") == "float"
    assert page.locator("#phoneOpen").is_disabled()
    page.keyboard.down("w")
    assert step(0.96, True)["swim"] == "swim"
    page.keyboard.up("w")
    page.keyboard.press("b")
    state = step(3.6, True)
    assert not state.get("swim") and page.locator("#phoneOpen").is_enabled(), state
    print("Bank prompt, entry, float, paddle, interlocks, auto-return by B OK", flush=True)
    page.set_viewport_size({"width": 844, "height": 390})
    for i in range(9):
        tap("#map")
        tap(f'[data-pick="{i}"]')
        for j in range(225):
            state = step(0.12)
            if not state["active"]:
                break
        if i == 7:
            page.wait_for_function("!document.querySelector('#roomLoading') && !!document.getElementById('campCast')")
            state = step(0.04)
        assert not state["active"] and state["game"] == i, state
        if i == 7:
            assert page.locator('#campCast').is_visible()
            tap('#camp [data-act="back"]')
        else:
            tap("#toPlaza")
        state = step(2.25)
        assert state.get("door") is None and state["active"] and state["progress"] == 0, state
        print("Entered and returned from", i, flush=True)
    tap("#gear")
    tap('[data-opt="people"][data-i="1"]')
    tap("#close")
    original = step(0.01)["order"]
    tap("#roster")
    tap("#close")
    tap("#roster")
    tap('[data-opt="pickPlayer"][data-i="1"]')
    tap("#petRight")
    tap("#ok")
    changed = step(0.01)["order"]
    assert changed == [original[0], original[2], original[1], original[3]], changed
    print("Selecting P2 swaps party slots without duplicates OK", flush=True)
    assert not errors, errors
    browser.close()
