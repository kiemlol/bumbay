"""Run via node tools/bench-movement.mjs --browser with 39 local peers."""
import json
import os
import sys
from playwright.sync_api import sync_playwright

origin, invite, mode = sys.argv[1:]
assert origin == "http://127.0.0.1:35871"
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path="/usr/bin/chromium",
        args=["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
    )
    page = browser.new_page(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
    page.set_default_timeout(180000)
    errors = []
    frames = int(os.environ.get("BAY_BENCH_FRAMES", 18))
    assert 5 <= frames <= 180
    def track(payload):
        message = json.loads(payload)
        if message.get("correction"):
            errors.append("correction " + message["correction"]["reason"])
    page.on("websocket", lambda socket: socket.on("framereceived", track))
    page.on("pageerror", lambda e: errors.append(str(e)))
    assert page.request.post(origin + "/api/join", headers={"origin": origin}, data=invite).ok
    page.goto(origin, wait_until="domcontentloaded")
    page.wait_for_function("document.querySelector('#loading').hidden")
    for w, h in [(390, 844), (844, 390)]:
        page.set_viewport_size({"width": w, "height": h})
        page.wait_for_timeout(1800)
        fps = page.evaluate("""frames => new Promise(resolve=>{
          let n=0, start
          function measure(t){
            start ??= t
            if(n>=frames && t-start>3500)resolve(1000*n/(t-start))
            else { n++; requestAnimationFrame(measure) }
          }
          requestAnimationFrame(measure)
        })""", frames)
        print(json.dumps(dict(mode=mode, frames=frames, width=w, height=h, fps=round(fps, 2), errors=errors)), flush=True)
    browser.close()
    assert not errors, errors
