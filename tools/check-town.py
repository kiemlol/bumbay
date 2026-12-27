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
    "festive-tall": (-4.55, 6.2),
    "festive": (-4.55, 6.2),
    "arch": (-18, -3.4),
    "night": (0, 5),
    "night-tall": (0, 5),
    "sunset": (0, 5),
    "summer": (0, 5),
    "entry": (0, -28.5),
    "hall-tall": (0, -24.9),
    "hall": (0, -24.9),
    "cast-tall": (-18, -4.7),
    "cast": (-18, -4.7),
    "span": (-16, -4.7),
    "market": (-29, -22.2),
    "lantern": (-11, 4.7),
    "exit-tall": (0, -28.5),
    "entry-tall": (0, -28.5),
    "angle-tall": (0, 5),
    "behind": (-57.4, 9.5),
    "behindTree": (-11.6, -5.12),
    "behindRide": (23, 10.24),
    "port-tall": (5, -54),
    "hall-night": (0, -24.9),
    "cast-bridge": (-43, -13),
    "cast-bridge-tall": (0, -13),
    "cast-wharf": (16, -67),
    "cast-island": (-35, -70),
    "cast-pond": (27, 40.7),
    "hotel": (-55, -35),
    "river": (-20, -4.7),
    "ball": (55, -23.7),
    "mine": (-44, 26.1),
    "surf": (43, -37),
    "forge": (-23, 26.1),
    "lab": (59, 26.1),
    "car": (43, 26.1),
    "cake": (-57.4, 26.1),
    "clearTree": (-11.6, -5.12),
    "hello": (1.98, 5.3),
    "square": (0, 5),
    "square-tall": (0, 5),
    "avenue": (-34, 4),
    "coffee": (-17.85, -23),
    "concert": (34, -22),
    "pier": (16, -49),
    "sand": (-7, -53),
    "fair": (31, 4),
    "sports": (55, -23.7),
    "park": (31, 29),
    "bridge": (-35, -44),
    "island": (-35, -90),
    "inn": (-55, -36),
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
    "bell": (-9.72, -30.65),
    "fountain": (-21, 40),
    "shops-tall": (-47, -22),
    "ride": (23, 24.44),
    "bench": (10.8, -2),
    "bench-wide": (10.8, -2),
    "well": (-24, -42),
    "pond": (27, 40.62),
    "spray": (-21, 39.78),
    "treat": (-42, -94.89),
    "style": (-52.7, -27.96),
    "drum": (20, 0.58),
    "sail": (16, -63.78),
    "show": (34, -27.99),
    "food": (-17.85, -27.96),
    "wheel": (19.6, -30),
    "peak": (19.6, -30),
    "wheel-tall": (19.6, -30),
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
            body=src + """
        window.visitTown=(name,x,z)=>{
          enterPlaza(-1)
          plaza.dayMode=name.startsWith('night')||name==='lantern'||name.includes('-night')?3:name==='sunset'?2:0
          plaza.winter=name!=='summer'
          Object.assign(plaza.hero,{x,z})
          plaza.camX=plaza.prevCamX=x
          plaza.camZ=plaza.prevCamZ=z
          plaza.moved=!name.startsWith('square')&&name!=='wide'
          if(name.startsWith('overview'))overview(true)
          const id=({style:'Boutique',bench:'bench',well:'well',pond:'pond',spray:'spray',drum:'drum',treat:'picnic',peak:'wheel',bell:'bell',sail:'sail',show:'show',food:'Cafe',wheel:'wheel',ride:'ride'})[name.replace('-tall','').replace('-wide','')]
          if(id){plaza.active=places.findIndex(p=>p.id===id&&Math.abs(p.x-x)<.1);plaza.elapsed=name==='peak'?9.7:2.5}
          if(name==='span'||name==='lantern')plaza.viewAngle=plaza.orbit=name==='span'?-1.15:-.51
          if(name==='angle-tall')plaza.viewAngle=plaza.orbit=-.42
          if(name==='river')plaza.viewAngle=plaza.orbit=-1.14
          if(name==='behindTree')plaza.viewAngle=plaza.orbit=.74
          if(name==='clearTree')plaza.viewAngle=plaza.orbit=-2.77
          if(name==='arch')plaza.viewAngle=plaza.orbit=-1.08
          if(name==='festive-tall'||name==='festive'){
            plaza.dayMode=3;plaza.viewAngle=plaza.orbit=.487;plaza.pitch=plaza.pitchGoal=-.091
          }
          if(name==='port-tall')plaza.viewAngle=plaza.orbit=Math.PI
          if(name==='exit-tall'){
            plaza.leaveHall(0)
            for(let i=0;i<.92/dt;i++)plaza.step({},dt)
          }
          if(name.startsWith('cast')){
            plaza.step({},dt);plaza.cast()
            plaza.viewAngle=plaza.orbit;plaza.pitch=plaza.pitchGoal
            plaza.fishing.hookTime=1.67
          }
          if(name.startsWith('entry'))for(let i=0;i<2.86/dt;i++)plaza.step({},dt)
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
            assert p.locator("#action").inner_text() == "Đứng lên"
            assert not p.locator('[data-place="6"]').is_visible()
        p.screenshot(path=out / (name + ".jpg"), quality=95)
        print(name, info, flush=True)
    browser.close()
