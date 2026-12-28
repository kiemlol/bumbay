"""Exercise the normal game view and all stages in a single WebGL context.
The page is local and temporary. Only the input sequence and timer are scripted.
"""

import base64
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

setup = """
import {createView} from '/src/view.js'
import {Match,dt} from '/src/rules.js'
import {initPhysics, PhysicsWorld} from '/src/physics.js'
import {clothes} from '/src/wardrobe.js'
const ids=[10,9,0,3]
const canvas=document.querySelector('#world')
const tags=ids.map((_,i)=>document.querySelector('#player'+i))
await initPhysics()
let phys = new PhysicsWorld()
const view=await createView(canvas)
let game=null
for(let i=0;i<4;i++) clothes[ids[i]]={wear:[i===1?5:i+1,i===1?5:i+1,i+1,i+1],colors:[1,0,2,6]}
window.visit=(k)=>{
 if(!game || k!==game.indexRequested){
  view.reset()
  game=new Match(k,1)
  game.indexRequested=k
  for(let j=0;j<92;j++){
    game.step([{x:0.38,z:-0.71,jump:j===36,hit:j===26||j===74,dash:j===17,grab:j<24}])
    phys.step(game,ids)
    for(const e of game.events) if(e.type!=='note'&&j>84)view.burst(e)
    game.events.length=0
  }
 }
 phys.interpolate(.51)
 view.draw(game,game.t,1/60,false,ids,tags)
 const gl=canvas.getContext('webgl2')
 const data=canvas.toDataURL("image/jpeg",.91)
 return [{id:game.id,dimensions:[canvas.width,canvas.height],error:gl.getError(),lost:gl.isContextLost()},data]
}
"""
out = Path("reports/maps")
out.mkdir(exist_ok=True)
port = os.environ.get("PORT", "3768")
with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path="/usr/bin/chromium",
        args=["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
    )
    p = b.new_page(
        viewport={"width": 390, "height": 844},
        has_touch=True,
        is_mobile=True,
        device_scale_factor=1.5,
    )
    errors = []
    p.set_default_timeout(120000)
    p.on("pageerror", lambda e: (errors.append(e.stack), print(e.stack, flush=True)))
    p.on(
        "console",
        lambda m: print(m.text[:400], flush=True) if m.type == "error" else None,
    )
    p.route(
        "**/src/main.js*",
        lambda r: r.fulfill(status=200, body=setup, content_type="text/javascript"),
    )
    p.route_web_socket("**/*", lambda ws: None)
    p.goto("http://127.0.0.1:" + port + "/", wait_until="domcontentloaded")
    p.wait_for_function("!!window.visit")
    for i in range(9):
        for name, w, h in [("portrait", 390, 844), ("wide", 844, 390)]:
            p.set_viewport_size(dict(width=w, height=h))
            data, clip = p.evaluate("i=>visit(i)", i)
            print(json.dumps(data), flush=True)
            assert data["dimensions"] == [w * 2, h * 2]
            assert not data["lost"] and not data["error"] and not errors
            (out / (str(i) + "-" + data["id"] + "-" + name + ".jpg")).write_bytes(
                base64.b64decode(clip.split(",")[1])
            )
    b.close()
