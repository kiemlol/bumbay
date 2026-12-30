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
// Run the actual simulation at a controlled rate. Only the last frame
// needs to hit the software renderer on a headless machine.
let paint
for(const key of ['cafe','gallery']){
 const get=view[key]
 view[key]=()=>{
   const scene=get()
   return {...scene,render(...args){
     paint=()=>{
       // Integrate the camera blend over the skipped display frames.
       if(key==='gallery'&&!enteringRoom)args[5]=.44
       scene.render(...args)
     }
     if(enteringRoom)paint()
   }}
 }
}
window.nearCar=(id)=>{
 const scene=view.gallery()
 for(let y=82;y<innerHeight-80;y+=6)for(let x=6;x<innerWidth;x+=6){
   if(scene.hit(x,y)?.kinds?.includes(id))return [x,y]
 }
}
window.roomReady=()=>!!area?.indoor&&!enteringRoom
window.roomMotion=()=>({punch:area.hero.punch,dance:!!area.hero.dance,zone:area.presence().zone})

window.moveTime=(seconds,render=false)=>{
 view.drawPlaza=()=>{}
 while(seconds>.15 && !panel&&!enteringRoom) {frame(prev+150);seconds-=.15}
 if(render)view.drawPlaza=draw
 frame(prev+95)
 if(area?.indoor&&render&&!enteringRoom) {
  paint()

 }
 return {panel,enteringRoom,zone:area?.presence?.().zone,mode:phone.state.mode,x:plaza.hero.x,z:plaza.hero.z,vehicle:plaza.bike?.kind,seat:plaza.bike?.passenger,spot:plaza.spot}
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
    app = (
        route.fetch()
        .text()
        .replace("requestAnimationFrame(frame)", "window.tick=frame")
    )
    route.fulfill(body=app + harness, content_type="text/javascript")


with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path="/usr/bin/chromium",
        args=["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
    )
    page = browser.new_page(
        viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True
    )
    errors = []

    def fail(e):
        errors.append(str(e))
        print(e, flush=True)

    page.on("pageerror", fail)
    page.on("console", lambda msg: fail(msg.text) if msg.type == "error" else None)
    page.set_default_timeout(35000)
    page.add_init_script(
        """localStorage.setItem('bumpbay',JSON.stringify({audio:false}))"""
    )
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
        page.set_viewport_size(
            {"width": 844 if on else 390, "height": 390 if on else 844}
        )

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

    print("Game ready")
    loaded = js("preparedCars()")
    assert all(loaded), ("Missing vehicle before first tap", loaded)
    print(js("moveTime(.3)"), flush=True)
    assert js(
        "[...document.querySelectorAll('#foot button')].filter(b=>!b.hidden).map(b=>(b.querySelector('span')||b).textContent.trim())"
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
        assert js(
            """id=>{
          document.querySelector('[data-opt=vehicle][data-i="'+id+'"]').click()
          return document.querySelector('.carLoading').hidden &&
            !!document.querySelector('.carSurface img') &&
            document.querySelector('[data-opt=vehicle][aria-pressed=true]').dataset.i==String(id)
        }""",
            kind,
        ), kind
        page.wait_for_function(
            "document.querySelector('.carSurface img')?.naturalWidth >= 1000"
        )

    wide(True)
    shot("garage-wide")
    tap("[data-visit]")
    wide(False)
    state = js("moveTime(28)")
    print(state, flush=True)
    assert state["enteringRoom"], state
    page.locator("#roomLoading[data-room=garage]").wait_for()
    shot("loading-garage")

    def walk(zone):
        wait("roomReady()", timeout=110000)
        page.locator("#roomLoading").wait_for(state="detached")
        state = js("moveTime(1.55,true)")
        assert state["zone"] == zone, state
        for id in [
            "roster",
            "bagButton",
            "phoneOpen",
            "map",
            "festival",
            "help",
            "stick",
            "up",
            "strike",
            "dance",
        ]:
            b = page.locator("#" + id)
            assert b.is_visible() and b.is_enabled(), id
            assert b.evaluate(
                """el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}"""
            ), id

    def gestures():
        tap("#dance")
        js("moveTime(.25)")
        assert js("roomMotion().dance")
        tap("#dance")
        js("moveTime(.55)")
        assert not js("roomMotion().dance")
        page.keyboard.down("j")
        js("moveTime(.08)")
        page.keyboard.up("j")
        assert js("roomMotion().punch>0")
        js("moveTime(.8)")
        tap("#phoneOpen")
        js("moveTime(.25)")
        assert js("roomMotion().zone") and page.locator("#bumPhone").is_visible()
        tap(".bbApp[data-ph=camera]")
        js("moveTime(.25,true)")
        tap("#finder [data-ph=home]")
        tap(".bbDock [data-ph=close]")
        js("moveTime(.4)")
        tap("#map")
        assert page.locator("#bayMap").is_visible()
        tap("#close")
        tap("#bagButton")
        tap("[data-pocket=vehicles]")
        ready()
        tap(".bagClose")
        js("moveTime(.3)")

    def car(id):
        xy = js("nearCar(" + str(id) + ")")
        assert xy, id
        page.touchscreen.tap(*xy)
        js("moveTime(5,true)")
        assert page.locator(".mcOffer").is_visible()
        assert page.locator("#foot").is_hidden()

    def motor(action):
        tap("[data-motor=" + action + "]")

    def buy(name):
        motor("buy")
        motor("cancel")
        motor("buy")
        motor("confirm")
        page.locator(".mcReveal").wait_for()
        js("moveTime(.45,true)")
        shot("reward-" + name)
        js("moveTime(2.3,true)")
        page.locator("[data-motor=drive]").wait_for()

    walk("garage")
    shot("gallery-portrait")
    gestures()
    wide(True)
    js("moveTime(.6,true)")
    shot("gallery-wide")
    car(5)
    shot("roadster")
    motor("right")
    js("moveTime(.4,true)")
    shot("roadster-turn")
    wide(False)
    js("moveTime(.55,true)")
    shot("roadster-portrait")
    buy("roadster")
    assert "12.100" in page.locator(".mcCoins").inner_text()
    motor("back")
    wide(True)
    js("moveTime(.6,true)")
    car(2)
    tap("[data-kind='2']")
    assert page.locator("[data-motor=drive]").is_visible()
    tap("[data-kind='7']")
    shot("satria")
    buy("satria")
    assert "12.010" in page.locator(".mcCoins").inner_text()
    motor("back")
    js("moveTime(.7,true)")
    tap("#bagButton")
    tap("[data-pocket=vehicles]")
    page.locator('[data-i="7"]').wait_for()
    tap('[data-i="5"]')
    ready()
    assert page.locator("[data-opt=vehicle]").count() == 7
    shot("bag-wide")
    tap("[data-drive]")
    state = js("moveTime(8,true)")
    assert state.get("vehicle") == 5, state
    shot("drive")
    tap("#getOff")
    js("moveTime(.4)")
    wide(False)
    if out:
        for x, day in [(57, 1), (59, 3)]:
            print(js(f"street({x},{day})"))
            shot("street" + str(day))
            wide(True)
    js("moveTime(.3)")
    tap("#festival")
    page.locator("[data-go]").filter(has_text="Casino").tap()
    print(js("moveTime(28)"))
    walk("casino1")
    assert page.locator("#mayBottom button").count() == 0
    tap("#mayTop [data-may=list]")
    assert page.locator(".mayList button").count() == 8
    tap("#maySheet [data-may=cancel]")
    shot("casino-wide")
    wide(False)
    js("moveTime(.5,true)")
    shot("casino-portrait")
    gestures()
    tap("#festival")
    page.locator("[data-go]").filter(has_text="Gara ô tô").tap()
    print(js("moveTime(30)"))
    walk("garage")
    page.locator(".mcCoins").filter(has_text="12.010 xu").wait_for()
    motor("exit")
    print(js("moveTime(7)"))
    assert not errors, errors
    print("Garage OK")
    browser.close()
