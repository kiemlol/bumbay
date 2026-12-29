from playwright.sync_api import sync_playwright
from pathlib import Path
import shutil

Path("reports").mkdir(exist_ok=True)


def log(*a):
    print(*a, flush=True)


with sync_playwright() as q:
    b = q.chromium.launch(
        executable_path=shutil.which("chromium"),
        args=["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
    )
    p = b.new_page(
        viewport={"width": 390, "height": 844},
        has_touch=True,
        is_mobile=True,
        device_scale_factor=1.5,
    )
    p.set_default_timeout(180000)
    p.context.set_offline(True)
    p.add_init_script(
        """localStorage.setItem("BumpBay.Costumes",JSON.stringify([0,1,2,3].map((_,i)=>({wear:[i+1,i+1,i+1,i+1],colors:[5,2,4,6]}))))"""
    )
    errors = []
    p.on("pageerror", lambda e: (errors.append(e.stack), log(e.stack)))
    p.on(
        "console",
        lambda m: (
            (log(m.text[:320]), errors.append(m.text)) if m.type == "error" else None
        ),
    )
    p.route(
        "http://localhost:3000/v9-test",
        lambda r: r.fulfill(
            status=200, content_type="text/html", path="dist/BumpBay.html"
        ),
    )
    p.goto("http://localhost:3000/v9-test", wait_until="domcontentloaded")
    p.wait_for_selector("#loading", state="hidden")

    def tap(name):
        p.locator(name).first.tap(force=True, timeout=110000)
        log("tap", name)

    def shot(name):
        p.screenshot(path="reports/phone-" + name + ".png")
        log("capture", name)

    def guard():
        assert p.locator("#strike").is_visible()
        assert p.eval_on_selector(
            "#strike",
            "el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}",
        )

    def step(n):
        p.evaluate(
            "(n)=>new Promise(res=>{let f=()=>{if(--n<=0)res();else requestAnimationFrame(f)};requestAnimationFrame(f)})",
            n,
        )

    def dims():
        data = p.locator("#world").evaluate("c=>[c.width,c.height]")
        log("dimensions", data)
        return data

    step(2)
    portrait = dims()
    guard()
    shot("lobby")
    tap("#roster")
    shot("roster")
    tap('[data-pet="3"]')
    tap("#ok")
    step(1)
    tap("#strike")
    p.keyboard.down("f")
    step(3)
    p.keyboard.up("f")
    tap("#festival")
    tap('[data-go="6"]')
    p.wait_for_function(
        "document.querySelector('#action').textContent.includes('Đứng lên')"
    )
    assert not p.locator("#strike").is_visible()
    step(5)
    shot("bench")
    tap("#action")
    p.wait_for_selector("#strike:visible")
    guard()
    p.set_viewport_size({"width": 844, "height": 390})
    step(3)
    guard()
    assert dims() == portrait[::-1]
    shot("wide")
    tap("#roster")
    tap("#petDress")
    tap('[data-wear="2"]')
    step(1)
    shot("dress")
    assert not errors, errors
    log("offline mobile QA success")
    b.close()
