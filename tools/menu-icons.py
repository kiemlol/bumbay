"""Bake small menu WebPs from the live game and the survey mask from coast().
Run python tools/menu-icons.py after updating the models or coastline.
All routes are fulfilled locally. No backend, accounts or external assets.
"""

import base64
import mimetypes
import subprocess
import tempfile
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
out = root / "src/menu"
out.mkdir(exist_ok=True)
build = """
import { build } from "vite"
await build({configFile:false, publicDir:false, plugins:[{
  name:'menu', enforce:'pre',transform(src,id) {
    if(id.endsWith('/src/view.js')) return src.replace(/const still = .*/, 'const still = () => undefined')
    if(id.endsWith('/src/main.js')) return `
      import { createView } from './view.js'
      import { garageModels, isCar } from './scooter.js'
      import { nick } from './actors.js'
      import { rods, species } from './camp/lake.js'
      import { coastMask } from './chart.js'
      window.shore = coastMask().toDataURL()
      const view = await createView(document.getElementById("world"))
      window.bake = async () => {
        const result = {}
        async function save(key,src){
          const img = new Image()
          img.src = src
          await img.decode()
          const canvas = document.createElement('canvas')
          canvas.width = canvas.height = img.width
          canvas.getContext('2d').drawImage(img,0,0)
          result[key]=canvas.toDataURL('image/webp',0.93)
        }
        for(const i of nick.keys()) await save('pet'+i,view.preview(i,undefined,i%2?-.21:.21,false))
        for(const {id} of rods) await save('rod'+id,view.bag().icon(true,id))
        for(const {id} of species) await save('fish'+id,view.bag().icon(false,id))
        // Fit the same projection as the live turntable at its native aspect.
        const target=document.createElement('div')
        target.style.cssText='position:fixed;inset:0 auto auto 0;width:1024px'
        document.body.append(target)
        for (const i of garageModels.keys()) {
          const table=await view.vehicle(i,false)
          target.style.height=(isCar(i)?572:785)+'px'
          const display=table.attach(target,view.displayModel(i),i,false)
          result['vehicle'+i]=await new Promise(resolve=>{
            const observer=new ResizeObserver(()=>{
              observer.disconnect()
              const canvas=target.querySelector('canvas')
              resolve(canvas.toDataURL('image/webp',.95))
            })
            observer.observe(target)
          })
          display.dispose()
        }
        target.remove()
        return result
      }`
  }
}],build:{target:"esnext",outDir:process.argv[1],chunkSizeWarningLimit:8000}})
"""
with tempfile.TemporaryDirectory() as tmp, sync_playwright() as pw:
    subprocess.run(
        ["node", "--input-type=module", "-e", build, tmp], cwd=root, check=True
    )
    browser = pw.chromium.launch(
        executable_path="/usr/bin/chromium",
        args=["--no-sandbox", "--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
    )
    page = browser.new_page(
        viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True
    )
    page.context.set_offline(True)

    def route(r):
        name = urlparse(r.request.url).path.lstrip("/") or "index.html"
        f = Path(tmp) / name
        if not f.is_file():
            f = root / "public" / name
        if f.is_file():
            r.fulfill(
                body=f.read_bytes(),
                content_type=mimetypes.guess_type(name)[0]
                or "application/octet-stream",
            )
        else:
            r.abort()

    page.route("**/*", route)
    page.on("pageerror", lambda e: print(e.stack))
    page.goto("http://localhost/", wait_until="commit")
    page.wait_for_function("!!window.shore", timeout=90000)
    (out / "shore.png").write_bytes(
        base64.b64decode(page.evaluate("shore").split(",")[1])
    )
    page.wait_for_function("!!window.bake", timeout=120000)
    for key, url in page.evaluate("bake()").items():
        assert url.startswith("data:image/webp;")
        (out / (key + ".webp")).write_bytes(base64.b64decode(url.split(",")[1]))
    browser.close()
