import os

PORT = os.getenv("PORT", "3768")
from playwright.sync_api import sync_playwright
from pathlib import Path
import time
import sys
import base64
import re

sprint = os.getenv("SPRINT") == "1"
directory = Path(sys.argv[1])
directory.mkdir(exist_ok=True)
W, H = map(int, sys.argv[2].split("x"))
with sync_playwright() as q:
    b = q.chromium.launch(
        executable_path="/usr/bin/chromium",
        args=[
            "--no-sandbox",
            "--enable-unsafe-swiftshader",
            "--use-angle=swiftshader",
            "--ignore-gpu-blocklist",
        ],
    )
    p = b.new_page(viewport={"width": W, "height": H}, has_touch=sprint)
    p.set_default_timeout(120000)
    p.on("pageerror", lambda e: print("ERROR", e.stack, flush=True))
    p.on(
        "console",
        lambda m: (
            print(m.text[:600], flush=True) if m.type in ("error", "warning") else None
        ),
    )

    def script(route):
        r = route.fetch()
        path = re.search(
            'from "([^"]+three.js[^"]*)"',
            p.request.get(f"http://127.0.0.1:{PORT}/src/actors.js").text(),
        ).group(1)
        body = Path("tools/film.js").read_text().replace("@THREE", path)
        if os.getenv("TRACK") == "1":
            body = Path("tools/camera-film.js").read_text()
        if os.getenv("STRIDE") == "1":
            body = body.split("const plaza = new Plaza()")[0]
            body += Path("tools/obstructions.mjs").read_text().replace("export ", "")
            body += Path("tools/stride-film.js").read_text()
        if sprint:
            body += "\n" + Path("tools/sprint-demo.js").read_text()
        route.fulfill(response=r, body=body)

    def port(route):
        r = route.fetch()
        body = r.text()
        if os.getenv("TRACK") == "1":
            body = body.replace(
                "renderer.render(scene, camera)",
                """renderer.render(scene, camera)
            const a=crewModels[order[0]], r=a.root.position
            const pos=project(r.x,1.38,r.z)
            window.measureFrame=[r.x,camera.position.x,pos.x,pos.y,a.inertia.phase]
            """,
            )
        route.fulfill(
            response=r,
            body=body.replace(
                "return { render, point }",
                "return {render,point,scene, updateBoardwalk,platforms,light,crewModels}",
            ),
        )

    p.route("**/src/port.js*", port)
    p.route("**/src/main.js*", script)
    p.route_web_socket("**/*", lambda ws: None)
    p.goto(f"http://127.0.0.1:{PORT}/", wait_until="domcontentloaded")
    p.wait_for_function("!!window.runStudio")
    if sprint:
        import json

        p.wait_for_function("!!window.race")
        touch = p.context.new_cdp_session(p)

        def move(kind, x=0, z=0):
            box = p.locator("#stick").bounding_box()
            point = dict(
                x=box["x"] + (1 + x) * box["width"] / 2,
                y=box["y"] + (1 + z) * box["height"] / 2,
                id=1,
            )
            touch.send(
                "Input.dispatchTouchEvent",
                dict(
                    type="touch" + kind,
                    touchPoints=[] if kind in ("End", "Cancel") else [point],
                ),
            )
            p.evaluate(
                "()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok())))"
            )

        for w, h in [(390, 844), (844, 390), (W, H)]:
            p.set_viewport_size(dict(width=w, height=h))
            p.wait_for_selector("#stick")
            for kind, x, z, want in [
                ("Start", 0, 0, False),
                ("Move", 0.75, 0, False),
                ("Move", 0.89, 0, True),
                ("Move", 0.74, 0, True),
                ("Move", 0.66, 0, False),
                ("Move", -0.69, 0.69, True),
                ("Cancel", 0, 0, False),
            ]:
                move(kind, x, z)
                k = p.evaluate("readStick()")
                print(
                    json.dumps(dict(size=[w, h], event=kind, r=[x, z], keys=k)),
                    flush=True,
                )
                assert k["sprint"] == want and not k["dash"]
                if kind == "Cancel":
                    assert not k["x"] and not k["z"]
        events = {
            0: ("Start", 0),
            6: ("Move", 0.36),
            23: ("Move", 0.68),
            39: ("Move", 0.94),
            55: ("Move", 0.77),
            59: ("Move", -0.97),
            83: ("Move", -0.67),
            96: ("Move", -0.36),
            108: ("End", 0),
        }
        for j in range(132):
            if j in events:
                move(*events[j])
            state = p.evaluate("j=>race(j)", j)
            print(json.dumps(state), flush=True)
            assert state["glow"] == state["sprint"] == (39 <= j < 83)
            assert -6.4 < state["x"] < 6.4
            p.screenshot(path=directory / f"{j:03}.jpg", type="jpeg", quality=97)
    for v in sys.argv[3:]:
        if "-" in v:
            lo, hi = map(int, v.split("-"))
            keys = list(range(lo, hi + 1))
        else:
            keys = [int(v)]
        for j in keys:
            start = time.time()
            bits, stats = p.evaluate("j=>runStudio(j)", j)
            (directory / f"{j:03}.jpg").write_bytes(
                base64.b64decode(bits.split(",")[1])
            )
            print(j, round(time.time() - start, 3), stats, flush=True)
    b.close()
