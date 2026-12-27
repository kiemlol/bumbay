"""Capture deterministic frames in the real Vite app without writing to reports/.
Run from the repo root, passing a throwaway output directory and the game URL.
"""

import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
errors = []
locations = {
    "hello": (1.98, 5.3),
    "square": (0, 5),
    "square-tall": (0, 5),
    "avenue": (-28, 1),
    "coffee": (-19.1, -2),
    "concert": (11, -2),
    "pier": (16, -49),
    "sand": (-8, -41),
    "fair": (29, -6),
    "sports": (51, 2),
    "park": (30, 29),
    "bridge": (-35, -46),
    "island": (-35, -90),
    "inn": (-55, -15),
    "wide": (0, 5),
    "picnic": (-42, -88),
    "boat": (16, -62),
    "light": (-41, -97),
    "cross": (-35, -76),
    "ocean": (3, -51),
    "overview": (0, 5),
    "overview-tall": (0, 5),
    "map": (0, 5),
    "map-tall": (0, 5),
    "list-tall": (0, 5),
    "bell": (-9.5, -18.85),
    "fountain": (0, -5.94),
    "shops-tall": (-47, 0),
    "ride": (50, 18.5),
    "bench": (10.8, -5.10),
    "bench-wide": (10.8, -5.10),
    "well": (-42, -27),
    "pond": (28, 23.42),
    "spray": (0, -6.72),
    "treat": (-42, -94.89),
    "style": (-47.45, -8.06),
    "drum": (19, -7.18),
    "sail": (16, -63.78),
    "show": (11, -10),
    "food": (-19.1, -8),
    "wheel": (27.65, -18),
    "peak": (27.65, -18),
    "wheel-tall": (27.65, -18),
    "sail-tall": (16, -63.78),
}
with sync_playwright() as play:
    browser = play.chromium.launch(
        executable_path="/usr/bin/chromium",
        args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--no-sandbox"],
    )
    p = browser.new_page(viewport={"width": 960, "height": 540}, has_touch=True, is_mobile=True)
    p.set_default_timeout(120000)

    def error(e):
        print("ERROR", str(e)[:2000], flush=True)
        errors.append(str(e))

    p.on("pageerror", error)
    p.on("console", lambda m: error(m.text) if m.type == "error" else None)

    def inject(r):
        src = r.fetch().text()
        # Run one application frame on demand. Reuse game code, including
        # physics, venue transitions, camera and mobile HUD.
        src = src.replace("requestAnimationFrame(frame)", "window.manualFrame=frame")
        r.fulfill(
            body=src
            + """
        window.visitTown=(name,x,z)=>{
          enterPlaza()
          Object.assign(plaza.hero,{x,z})
          plaza.camX=plaza.prevCamX=x
          plaza.camZ=plaza.prevCamZ=z
          plaza.moved=!name.startsWith('square')&&name!=='wide'
          if(name.startsWith('overview'))overview(true)
          const id=({style:'Boutique',bench:'bench',well:'well',pond:'pond',spray:'spray',drum:'drum',treat:'picnic',peak:'wheel',bell:'bell',sail:'sail',show:'show',food:'Cafe',wheel:'wheel',ride:'ride'})[name.replace('-tall','')]
          if(id){plaza.active=places.findIndex(p=>p.id===id&&Math.abs(p.x-x)<.1);plaza.elapsed=name==='peak'?9.7:2.5}
          window.info.reset()
          if(name==='hello'){plaza.use();if(plaza.welcome)plaza.welcome.until-=1}
          frame(prev+20)
          if(name.startsWith('map'))gallery()
          if(name.startsWith('list'))festival()
          const gl=$('world').getContext('webgl2')
          return [gl.drawingBufferWidth,gl.drawingBufferHeight,gl.getError(),gl.isContextLost(),info.render.calls,info.render.triangles]
        }
        """,
            content_type="text/javascript",
        )

    def counters(r):
        src = (
            r.fetch()
            .text()
            .replace(
                "renderer.shadowMap.enabled = true",
                "window.info=renderer.info;renderer.info.autoReset=false;renderer.shadowMap.enabled = true",
            )
        )
        r.fulfill(body=src, content_type="text/javascript")

    p.route("**/src/view.js*", counters)
    p.route("**/src/main.js*", inject)
    p.route_web_socket("**/*", lambda ws: None)
    p.goto(sys.argv[2], wait_until="domcontentloaded")
    p.wait_for_function(
        "!!window.visitTown || document.querySelector('#loading')?.textContent.includes('Không thể')"
    )
    assert not errors, errors
    for name in sys.argv[3:] or locations:
        w, h = (390, 844) if name.endswith("-tall") else (844, 390) if name.endswith("wide") else (960, 540)
        p.set_viewport_size(dict(width=w, height=h))
        info = p.evaluate("args=>visitTown(...args)", [name, *locations[name]])
        assert not info[2] and not info[3] and not errors
        if name == "bench-wide":
            assert p.locator("#action").inner_text() == "Ngồi nghỉ"
            assert not p.locator('[data-place="6"]').is_visible()
        p.screenshot(path=out / (name + ".jpg"), quality=95)
        print(name, info, flush=True)
    browser.close()
