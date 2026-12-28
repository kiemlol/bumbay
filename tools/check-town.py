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
    "festive-tall": (-8.84, 5.62),
    "festive": (-8.84, 5.62),
    "tree-day": (-8.84, 5.62),
    "arch": (-17, -0.3),
    "night": (0, 5),
    "night-tall": (0, 5),
    "sunset": (0, 5),
    "summer": (0, 5),
    "entry": (-12, 39.11),
    "hall-tall": (-12, 33.61),
    "hall": (-12, 33.61),
    "hall-night": (-12, 33.61),
    "cast-center-tall": (0, -0.42),
    "cast-seat-tall": (-11.25, 0.4),
    "cast-tall": (-18, -0.39),
    "cast": (-18, -0.39),
    "span": (2, 0.1),
    "market": (51, 16.1),
    "exit-tall": (-12, 39.11),
    "entry-tall": (-12, 39.11),
    "angle-tall": (0, 5),
    "behindTree": (-7.14, 0.08),
    "clearTree": (-7.14, 0.08),
    "port-tall": (-38, 33.76),
    "no-cast-bridge": (-35, -16),
    "no-cast-bridge-tall": (16, -16),
    "cast-wharf": (16, -67),
    "cast-island": (-54, -103),
    "no-cast-fountain": (-7, 19.04),
    "cast-north-tall": (-18, -31.57),
    "hotel": (-55, -34),
    "river": (-20, 0.12),
    "mine": (-51, 33.76),
    "surf": (12, 33.76),
    "forge": (-25, 33.76),
    "lab": (51, 33.76),
    "car": (38, 33.76),
    "cake": (-64, 33.76),
    "hello": (1.98, 5.3),
    "square": (0, 5),
    "square-tall": (0, 5),
    "sports": (25, 33.76),
    "park": (1, 28.9),
    "bridge": (-35, -44),
    "island": (-35, -90),
    "wide": (0, 5),
    "overview": (0, 5),
    "overview-tall": (0, 5),
    "overview-night": (0, 5),
    "map-tall": (0, 5),
    "list-tall": (0, 5),
    "bell": (32, -46.05),
    "ride": (0, 35.65),
    "bench": (-11.25, 0.44),
    "bench-wide": (-11.25, 0.44),
    "bench-north-tall": (-9, -32.44),
    "well": (-24, -48),
    "east-square": (41, 22.98),
    "spray": (-7, 19.62),
    "sail": (16, -69.78),
    "show": (-8, -57.14),
    "food": (64.16, 6.1),
    "wheel": (-67, 16.5),
    "cross": (16, -16),
    "cross-tall": (-35, -16),
    "west": (-57, 16.5),
    "pedestrian": (-16, 6.4),
    "banks": (8, -31.9),
    "path-tall": (-20, 7),
    "walk": (16, -4.58),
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
          if(area) document.querySelector('#camp [data-act="back"]')?.click()
          enterPlaza(-1)
          plaza.dayMode=name.startsWith('night')||name==='lantern'||name.includes('-night')?3:name==='sunset'?2:0
          plaza.winter=name!=='summer'
          Object.assign(plaza.hero,{x,z})
          plaza.camX=plaza.prevCamX=x
          plaza.camZ=plaza.prevCamZ=z
          plaza.moved=!name.startsWith('square')&&name!=='wide'
          if(name.startsWith('overview'))overview(true)
          const id=({style:'Boutique',bench:'bench',well:'well',spray:'spray',drum:'drum',treat:'picnic',peak:'wheel',bell:'bell',sail:'sail',show:'show',food:'Cafe',wheel:'wheel',ride:'ride'})[name.replace('-tall','').replace('-wide','')]
          if(id||name==='bench-north-tall'){plaza.active=places.findIndex(p=>p.id===(id||'bench')&&Math.abs(p.at.x-x)<.1&&Math.abs(p.at.z-z)<.1);plaza.elapsed=name==='peak'?9.7:2.5}
          if(['square','square-tall'].includes(name))plaza.moved=true
          if(['west'].includes(name))plaza.viewAngle=plaza.orbit=Math.PI/2
          if(['market'].includes(name))plaza.viewAngle=plaza.orbit=-Math.PI/2
          if(['pedestrian','banks'].includes(name))plaza.viewAngle=plaza.orbit=1.38
          if(['cake','lab','car','hall','hall-night','hall-tall','mine','surf','forge','sports','park','banks'].includes(name))plaza.viewAngle=plaza.orbit=Math.PI
          if(name==='span'||name==='lantern')plaza.viewAngle=plaza.orbit=name==='span'?-1.15:-.51
          if(name==='angle-tall')plaza.viewAngle=plaza.orbit=-.42
          if(name==='river')plaza.viewAngle=plaza.orbit=-1.14
          if(name==='behindTree')plaza.viewAngle=plaza.orbit=.13
          if(name==='clearTree')plaza.viewAngle=plaza.orbit=-2.3
          if(name==='arch')plaza.viewAngle=plaza.orbit=-1.08
          if(name==='festive-tall'||name==='festive'){
            plaza.dayMode=3;plaza.viewAngle=plaza.orbit=-.138;plaza.pitch=plaza.pitchGoal=-.091
          }
          if(name==='port-tall')plaza.viewAngle=plaza.orbit=Math.PI
          if(name==='exit-tall'){
            plaza.leaveHall(0)
            for(let i=0;i<.92/dt;i++)plaza.step({},dt)
          }
          if(name.startsWith('no-cast')){
            plaza.step({},dt);plaza.bag.equip(0);plaza.cast()
            if(plaza.fishing) throw Error('Fishing enabled at '+name)
          }
          if(name.startsWith('cast')){
            plaza.step({},dt);plaza.bag.equip(0);plaza.cast()
            if(!plaza.fishing)throw Error("No water for "+name)
            const line=plaza.fishing
            line.down(plaza.hero)
            for(let i=0;i<.92/dt;i++)plaza.step({},dt)
            line.up(plaza.hero,{period:1, sky:0})
            for(let i=0;i<1.83/dt;i++)plaza.step({},dt)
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
