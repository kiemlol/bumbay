"""Exercise the local Vite phone UI using WebGL, touch, real IndexedDB and MediaRecorder.

Run against a fresh local dev server. Test messages stay in local SQLite.
"""

import sys
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3746/"
assert urlparse(url).hostname in {"localhost", "127.0.0.1"}

# As in check-winter-input.py, explicitly step the game so a software GPU
# only needs to draw the checkpoints. Leave the phone/capture paths intact.
harness = """
const renderPort = view.drawPlaza
window.checkPhone = (render=false) => {
  view.drawPlaza = render ? renderPort : () => {}
  frame(prev+150)
  const gl = $('world').getContext('webgl2')
  if (gl.isContextLost() || gl.getError()) throw Error('WebGL')
  return {mode:phone.state.mode, recording:phone.state.record}
}
window.checkCamp = ()=>home(7)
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
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.set_default_timeout(160000)
    page.route("**/src/main.js*", instrument)
    page.route_web_socket("**/*", lambda ws: None)
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_function("window.checkPhone !== undefined")
    js = page.evaluate
    wait = page.wait_for_function

    def tap(selector):
        page.locator(selector).first.tap()

    def ready():
        wait("!document.querySelector('.bbCommunity[aria-busy=true]')")

    def frame():
        result = js("checkPhone(true)")
        assert not errors, errors
        return result

    js("checkPhone()")
    tap("#phoneOpen")
    tap(".bbDock [data-ph=settings]")
    tap('[data-ph="color:1"]')
    wait("document.querySelector('.bbProduct canvas')?.width===576")
    assert js(
        "document.querySelector('.bbProduct canvas').getContext('2d').getImageData(288,288,1,1).data[3]>0"
    )
    tap(".bbPrefs [data-ph=inspect]")
    assert frame()["mode"] == "social"
    tap(".bbResume")
    tap(".bbTop [data-ph=home]:first-child")
    tap(".bbApp[data-ph=camera]")
    assert frame()["mode"] == "rear"
    tap("[data-ph=flip]")
    assert frame()["mode"] == "selfie"
    tap("#bbShutter")
    frame()
    wait("document.querySelector('#lastShot img')")
    tap("[data-ph=video]")
    tap("#bbShutter")
    assert frame()["recording"]
    page.wait_for_timeout(700)
    frame()
    tap("#bbShutter")
    wait("document.querySelector('#lastShot b')")
    tap("#lastShot")
    tap('[data-ph="item:0"]')
    wait("document.querySelector('video')?.videoWidth>0")
    tap("[data-ph=albumList]")
    tap('[data-ph="item:1"]')
    tap("[data-ph=postThis]")
    page.fill("textarea[name=body]", "Bắp bên sông")
    tap(".bbEdit .bbPrimary")
    wait("document.querySelector('.bbPost img[data-file]')?.naturalWidth>0")
    assert page.locator(".bbPost .bbBody").first.inner_text() == "Bắp bên sông"
    tap(".bbReact button")
    ready()
    assert page.locator(".bbReact .sel").first.is_visible()
    tap(".bbReact [data-bb^=comments]")
    page.fill(".bbReply input", "🌸")
    tap('.bbReply [aria-label="Gửi"]')
    ready()
    assert "🌸" in page.locator(".bbComment").first.inner_text()
    tap("[data-bb=back]")
    tap(".bbSocialTop [data-ph=home]")
    tap(".bbApp[data-ph=chats]")
    tap('[data-bb="chat:mai"]')
    page.fill(".bbReply input", "Câu cá")
    tap('.bbReply [aria-label="Gửi"]')
    page.locator(".bbLine:not(.mine)").first.wait_for()
    assert "Túi đồ" in page.locator(".bbLine:not(.mine)").last.inner_text()
    tap(".bbSocialTop [data-ph=home]")
    tap(".bbDock [data-ph=close]")
    assert frame()["mode"] == ""
    tap("#phoneOpen")
    tap(".bbApp[data-ph=album]")
    page.locator('.bbRoll [data-ph="item:1"]').wait_for()
    tap(".bbTop [data-ph=home]:last-child")
    assert frame()["mode"] == "home"
    tap(".bbDock [data-ph=close]")
    page.set_viewport_size({"width": 844, "height": 390})
    js("checkCamp()")
    js("checkPhone()")
    tap("#phoneOpen")
    tap(".bbApp[data-ph=camera]")
    assert frame()["mode"] == "rear"
    tap("[data-ph=video]")
    tap("#bbShutter")
    assert frame()["recording"]
    page.wait_for_timeout(450)
    frame()
    tap(".bbLensTop [data-ph=home]:last-child")
    assert frame()["mode"] == "home"
    tap(".bbApp[data-ph=album]")
    page.locator('.bbRoll [data-ph="item:2"]').wait_for()
    assert page.locator(".bbRoll button b").count() == 2
    tap(".bbTop [data-ph=home]:last-child")
    assert frame()["mode"] == "home"
    page.keyboard.press("p")
    assert frame()["mode"] == ""
    assert not errors, errors
    print("Local phone, camera, recording, gallery, post, reactions, chat and camp OK")
    browser.close()
