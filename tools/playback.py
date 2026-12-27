"""Play the H264 exports at natural speed in Chromium and capture timed frames."""

from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
import base64
import json

run = """
async ([source,times,width,cols])=>{
const vid=document.createElement("video")
document.body.replaceChildren(vid)
vid.muted=true
vid.playsInline=true
vid.preload='auto'
vid.src="data:video/mp4;base64,"+source
vid.playbackRate=1
await new Promise((ok,fail)=>{vid.onloadeddata=ok;vid.onerror=()=>fail(vid.error.message)})
const height=Math.round(vid.videoHeight*width/vid.videoWidth)
const canvas=document.createElement('canvas')
canvas.width=width*cols
canvas.height=height*Math.ceil(times.length/cols)
const ctx=canvas.getContext("2d")
const hits=[]
let index=0
function review(now,m){
  if(index<times.length && m.mediaTime>=times[index]-.001){
    ctx.drawImage(vid,width*(index%cols),height*Math.floor(index/cols),width,height)
    hits.push(m.mediaTime)
    index++
  }
  if(index<times.length) vid.requestVideoFrameCallback(review)
}
vid.requestVideoFrameCallback(review)
const t=performance.now()
await new Promise((ok,fail)=>{vid.onended=ok;vid.onerror=()=>fail(vid.error.message);vid.play().catch(fail)})
const elapsed=0.001*(performance.now()-t)
const {totalVideoFrames,droppedVideoFrames}=vid.getVideoPlaybackQuality()
return [{elapsed,totalVideoFrames,droppedVideoFrames,duration:vid.duration,rate:vid.playbackRate,hits},canvas.toDataURL('image/jpeg',.94)]
}
"""
samples = {
    "Bump-Bay-V9": (
        [
            0.3,
            0.68,
            0.88,
            1.13,
            1.64,
            2.04,
            2.64,
            2.73,
            2.83,
            2.94,
            3.11,
            3.29,
            3.68,
            4.38,
            4.75,
            5.54,
            5.84,
            6.13,
            6.97,
            7.22,
            7.5,
            8.95,
            10.62,
            12.21,
        ],
        239,
        4,
    ),
    "Buoc-chay-va-va-cham": (
        [
            0.52,
            1.52,
            2.78,
            3.64,
            5.76,
            5.98,
            6.24,
            7.14,
            7.37,
            9.11,
            10.5,
            12.29,
            18.65,
            24.9,
            27.65,
            37.32,
        ],
        207,
        4,
    ),
    "Camera-60Hz": (
        [0.13, 0.29, 0.46, 0.58, 0.77, 1.17, 1.36, 1.55, 2.2, 3.9, 5.45, 7.37],
        283,
        3,
    ),
}
folder = Path(sys.argv[1])
with sync_playwright() as q:
    browser = q.chromium.launch(
        executable_path="/usr/bin/chromium",
        args=["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
    )
    for name in sys.argv[2:] or list(samples):
        p = browser.new_page(viewport={"width": 900, "height": 1120})
        inp = base64.b64encode((folder / (name + ".mp4")).read_bytes()).decode()
        data, sheet = p.evaluate(run, [inp, *samples[name]])
        Path("reports/play-" + name + ".jpg").write_bytes(
            base64.b64decode(sheet.split(",")[1])
        )
        print(json.dumps(dict(file=name, **data)), flush=True)
        p.close()
    browser.close()
