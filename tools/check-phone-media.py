"""Run with a local Vite dev server. Simulate a stalled network, never a live conversation.

Use the real phone, recording code, HTTP routes and database. A moving test pattern
makes it easy to distinguish a cropped feed tile from an uncut original. The
separate check-phone.py exercises rendering and capture with the full game.
"""

import os
from pathlib import Path
import sys
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

url = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:3746/"
assert urlparse(url).hostname in {"localhost", "127.0.0.1"}
output = os.getenv("PHONE_SCREENSHOTS")

harness = """
import '/src/style.css'
import {createPhone} from '/src/phone/phone.js'
document.body.innerHTML='<canvas id="world" width="360" height="780"></canvas><div id="stick"><i></i></div><button id="bagButton"></button>'
const canvas=document.querySelector('#world')
const ctx=canvas.getContext('2d')
const o={zone:'port',hero:{x:0,y:0,z:0,a:0},yaw:0,stop(){}}
const nativeFetch=window.fetch
window.loads=[]
window.fetch=async (path,opt)=>{
  if(path==='/api/phone'){
    const action=JSON.parse(opt.body instanceof FormData?opt.body.get('message'):opt.body)
    if(action.type==='media') loads.push(action.preview?'poster':'original')
    if(action.type==='media' && !action.preview && window.holdOriginal) await holdOriginal
    if(action.type===window.delay){
      window.delay=''
      await new Promise(resolve=>window.resume=()=>{window.resume=null;resolve()})
      if(window.fail){
        window.fail=false
        return Response.json({error:'Mất kết nối'},{status:503})
      }
    }
  }
  return nativeFetch(path,opt)
}
const phone=createPhone({world:()=>o,pet:()=>3,style:()=>({wear:[],colors:[]}),portrait:()=>'/mark.svg'})
window.api=body=>fetch('/api/phone',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({key:localStorage.getItem('bumpbay.phone.id'),...body})}).then(r=>r.json())
window.step=()=>{
  const gradient=ctx.createLinearGradient(0,0,0,780)
  gradient.addColorStop(0,'#283e88')
  gradient.addColorStop(.5,'#fcb477')
  gradient.addColorStop(1,'#09589a')
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,360,780)
  ctx.fillStyle='#1dc'
  ctx.fillRect(0,0,360,55)
  ctx.fillStyle='#d46'
  ctx.fillRect(0,725,360,55)
  ctx.fillStyle='#fff'
  ctx.beginPath()
  ctx.arc(180+Math.sin(performance.now()/500)*80,320,40,0,Math.PI*2)
  ctx.fill()
  phone.after()
}
window.addEventListener('keydown',e=>phone.key(e.code))
phone.key('KeyP')
window.refresh=()=>{phone.key('KeyP');phone.key('KeyP')}
"""


def setup(browser):
    page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    page.route("**/src/main.js*", lambda route: route.fulfill(body=harness, content_type="text/javascript"))
    page.route_web_socket("**/*", lambda ws: None)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(30000)
    page.goto(url)
    page.wait_for_function("window.step!==undefined")
    return page


def snap(name):
    if output:
        page.wait_for_timeout(250)
        page.screenshot(path=Path(output) / (name + ".png"))


def tap(selector):
    page.locator(selector).first.tap()


def capture():
    tap(".bbApp[data-ph=camera]")
    js("window.lens=document.querySelector('#bbLive')")
    tap("[data-ph=grid]")
    assert js("lens.classList.contains('grid')")
    for _ in range(3):
        tap("[data-ph=timer]")
    tap("#bbShutter")
    js("step()")
    page.locator("#lastShot img").wait_for()
    tap("[data-ph=video]")
    assert js("lens.isConnected && lens.classList.contains('grid')")
    tap("#bbShutter")
    js("step()")
    for _ in range(32):
        page.wait_for_timeout(45)
        js("step()")
    tap("#bbShutter")
    page.locator("#lastShot b").wait_for()
    tap(".bbLensTop [data-ph=home]:last-child")
    assert page.locator(".bbHome").is_visible()
    tap(".bbApp[data-ph=album]")
    page.locator(".bbRoll button").first.wait_for()
    tap(".bbTop [data-ph=home]:last-child")
    assert page.locator(".bbHome").is_visible()


def attach(index):
    tap("[data-bb=pick]")
    tap(f'[data-ph="item:{index}"]')
    page.locator(".bbAttached").wait_for()


def assert_video():
    wait("document.querySelector('.bbTheatre video')?.readyState>=2")
    assert js("""()=>{const v=document.querySelector('video')
    return !v.controls && v.disablePictureInPicture && v.disableRemotePlayback && v.playsInline &&
      v.closest('.bbShell main') && !document.fullscreenElement && !document.pictureInPictureElement}""")
    js("document.querySelector('video').pause()")
    wait("document.querySelector('.bbTimeline input').max>1")
    js("""()=>{const seek=document.querySelector('.bbTimeline input')
        seek.value=0.4;seek.dispatchEvent(new Event('input'))}""")
    wait("Math.abs(document.querySelector('video').currentTime-0.4)<0.2")
    tap("[data-view=play]")
    wait("!document.querySelector('video').paused")
    snap("player-wide" if page.viewport_size["width"] > 500 else "player")
    page.keyboard.press("Escape")
    assert not page.locator("video").count()


with sync_playwright() as pw:
    errors = []
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
    other = setup(browser)
    receiver = other.evaluate("api({type:'sync'}).then(d=>d.me)")
    page = setup(browser)
    js, wait = page.evaluate, page.wait_for_function
    sender = js("api({type:'sync'}).then(d=>d.me)")
    capture()
    tap(".bbApp[data-ph=chats]")
    tap(f'[data-bb="chat:{receiver}"]')
    attach(1)
    snap("attach")
    js("window.delay='send'")
    tap('[aria-label="Gửi"]')
    wait("window.resume && document.querySelector('.bbLine .bbTile img.ready')")
    assert page.locator(".bbReceipt").inner_text().strip() == "Đã gửi"
    tap(".bbTile")
    wait("document.querySelector('.bbStage img')?.naturalHeight===780")
    tap("[data-view=close]")
    page.fill(".bbReply input", "Tin tiếp theo")
    tap('[aria-label="Gửi"]')
    assert page.locator(".bbLine").count() == 2
    assert page.locator(".bbReceipt").count() == 1
    assert page.locator(".bbReceipt").inner_text().strip() == "Đã gửi"
    page.fill(".bbReply input", "Bản nháp")
    js("resume()")
    wait("document.querySelector('.bbReceipt')?.innerText.includes('Đã gửi')")
    assert page.locator(".bbReply input").input_value() == "Bản nháp"
    page.fill(".bbReply input", "")
    attach(0)
    js("window.delay='send'")
    tap('[aria-label="Gửi"]')
    wait("!!window.resume")
    assert page.locator(".bbLine .bbTile img.ready").count() == 2
    assert page.locator(".bbReceipt").inner_text().strip() == "Đã gửi"
    assert other.evaluate("api({type:'sync'}).then(d=>d.mail.length)") == 2
    snap("chat-before-sync")
    tap(".bbTile:has(time)")
    assert_video()
    js("resume()")
    wait("document.querySelector('.bbReceipt')?.innerText.includes('Đã gửi')")
    assert js("loads.length===0"), "Own upload was fetched again"
    snap("chat")
    width = page.locator(".bbShell main").bounding_box()["width"]
    tile = page.locator(".bbTile").first.bounding_box()
    assert 0.28 < tile["width"] / width < 0.43, tile
    assert abs(tile["width"] / tile["height"] - 360 / 780) < 0.01
    tap(".bbTile")
    wait("document.querySelector('.bbStage img')?.naturalHeight===780")
    assert js("getComputedStyle(document.querySelector('.bbStage img')).objectFit==='contain'")
    snap("original")
    tap("[data-view=zoom]")
    assert js("document.querySelector('.bbStage img').style.transform.includes('2.4')")
    tap("[data-view=close]")
    tap(".bbTile:has(time)")
    assert_video()
    js("window.delay='send'; window.fail=true")
    page.fill(".bbReply input", "Gửi lại")
    tap('[aria-label="Gửi"]')
    wait("!!window.resume")
    js("resume()")
    tap('[data-bb^="resend:"]')
    wait("document.querySelector('.bbReceipt')?.innerText.includes('Đã gửi')")
    assert page.locator(".bbLine").count() == 4
    wait("api({type:'sync'}).then(d=>d.mail.length===4)")
    print("Sender, queued messages, failure/retry, gallery and video OK", flush=True)

    first = page
    page = other
    page.evaluate("refresh()")
    tap(".bbApp[data-ph=chats]")
    tap(f'[data-bb="chat:{sender}"]')
    page.wait_for_function("document.querySelectorAll('.bbTile .ready').length===2")
    assert page.evaluate("loads") == ["poster", "poster"]
    snap("received")
    tap(".bbTile:has(time)")
    page.wait_for_function("document.querySelector('video')?.videoWidth>0")
    assert page.evaluate("loads.at(-1)") == "original"
    page.keyboard.press("Escape")

    page = first
    tap(".bbSocialTop [data-ph=home]")
    tap(".bbApp[data-ph=feed]")
    tap("[data-bb=compose]")
    page.fill(".bbEdit textarea", "Ngắm tuyết")
    tap("[data-bb=pick]")
    tap(".bbTop [data-ph=home]:last-child")
    assert page.locator(".bbHome").is_visible()
    tap(".bbApp[data-ph=feed]")
    assert page.locator(".bbEdit textarea").input_value() == "Ngắm tuyết"
    js("window.delay='post'")
    for number, index in enumerate((1, 0, 1)):
        if number:
            tap("[data-bb=compose]")
        attach(index)
        tap(".bbEdit .bbPrimary")
        page.locator(".bbPaper").wait_for()
        assert not page.locator('.bbCommunity[aria-busy="true"]').count()
        assert page.locator(".bbPost .bbTile img.ready").count() >= number + 1
        assert js("!!window.resume")
        if number == 1:
            snap("post-before-sync")
            tap(".bbPost .bbTile:has(time)")
            assert_video()
    assert other.evaluate("api({type:'sync'}).then(d=>d.hub.posts.length)") == 2
    js("resume()")
    wait("api({type:'sync'}).then(d=>d.hub.posts.length===5)")
    assert page.locator(".bbPost").count() == 5

    other.wait_for_function("async () => (await api({type:'sync'})).hub.posts.length===5")
    # Delay real originals after the viewer has signed in on another device.
    # The first paint must use the post itself, including its actual poster.
    other.evaluate("""() => {
        window.holdOriginal=new Promise(done=>window.releaseOriginal=done)
        window.loads=[]
        refresh()
    }""")
    other.wait_for_function("loads.filter(x=>x==='original').length===2")
    seen = other.evaluate("""() => {
        document.querySelector('.bbApp[data-ph=feed]').click()
        return [document.querySelectorAll('.bbPost').length, document.querySelector('#phonePage').innerText.slice(0,140),loads]
    }""")
    assert seen[0] == 5, seen
    other.wait_for_function("document.querySelectorAll('.bbPost .bbTile img.ready').length>=3")
    for movie in (False,True):
        other.locator(".bbPost .bbTile"+(":has(time)" if movie else "")).first.tap()
        if movie:
            assert other.evaluate("document.querySelector('.bbStage video').poster.startsWith('blob:')")
        else:
            other.wait_for_function("document.querySelector('.bbStage img')?.naturalWidth>0")
        assert not other.locator('.bbLoad').is_visible()
        other.locator('[data-view=close]').tap()
    other.evaluate("releaseOriginal()")
    other.wait_for_function("""new Promise(resolve=>{
        const req=indexedDB.open('bumbook-feed')
        req.onsuccess=()=>{
          const db=req.result
          const poll=()=>{
            const n=db.transaction('files').objectStore('files').count()
            n.onsuccess=()=>{if(n.result>=6){resolve(true);db.close()}else setTimeout(poll,60)}
          }
          poll()
        }
    })""")
    other.reload()
    other.wait_for_function("window.step!==undefined")
    other.locator('.bbApp[data-ph=feed]').tap()
    other.locator(".bbPost .bbTile:has(time)").first.tap()
    other.wait_for_function("document.querySelector('.bbStage video')?.readyState>=2")
    assert not other.locator('.bbLoad').is_visible()
    assert other.evaluate("loads.length===0"), "Published files fetched again on reload"
    other.keyboard.press("Escape")
    print("Cold feed, delayed first taps and reload without re-downloading OK",flush=True)
    wait("document.querySelector('.bbPost .bbTile .ready')")
    snap("feed")
    tile = page.locator(".bbPost .bbTile").first.bounding_box()
    assert abs(tile["width"] / tile["height"] - 0.8) < 0.01, tile
    assert js("getComputedStyle(document.querySelector('.bbTile img')).objectFit==='cover'")
    tap(".bbPost .bbTile")
    wait("document.querySelector('.bbStage img')?.naturalHeight===780")
    tap("[data-view=close]")
    tap(".bbTile:has(time)")
    assert_video()
    js("""()=>{window.delay='like'
      window.sc=document.querySelector('.bbScroll')
      window.like=document.querySelectorAll('.bbReact button:first-child')[1]
      like.scrollIntoView({block:'center'});window.y=sc.scrollTop
    }""")
    assert js("y>100")
    js("like.click()")
    wait("!!window.resume")
    assert js("like.classList.contains('sel') && sc.scrollTop===y && sc.isConnected")
    js("resume()")
    wait("api({type:'sync'}).then(d=>d.hub.posts[1].likes.includes(d.me))")
    assert js("like.isConnected && sc.scrollTop===y")
    js("window.delay='like';window.fail=true;like.click()")
    wait("!!window.resume")
    assert js("!like.classList.contains('sel')")
    js("resume()")
    wait("like.classList.contains('sel')")
    assert js("like.isConnected && sc.scrollTop===y")
    js("window.delay='like';like.click();like.click()")
    wait("!!window.resume")
    js("resume()")
    page.wait_for_timeout(300)
    assert js("like.classList.contains('sel') && sc.scrollTop===y")
    assert js("api({type:'sync'}).then(d=>d.hub.posts[1].likes.includes(d.me))")
    tap(".bbReact [data-bb^=comments]")
    tap("[data-bb=back]")
    page.set_viewport_size({"width": 844, "height": 390})
    tap(".bbTile:has(time)")
    assert_video()
    page.set_viewport_size({"width": 390, "height": 844})
    tap(".bbTabs [data-bb=people]")
    page.fill(".bbSearch input", "Mai Hải")
    tap('[data-bb="invite:mai"]')
    page.locator('[data-bb="chat:mai"]').wait_for()
    tap(".bbTabs [data-bb=alerts]")
    tap(f'.bbTabs [data-bb="profile:{sender}"]')
    tap("[data-bb=custom]")
    page.fill("input[name=name]", "Sao Biển")
    tap('[data-bb="pet:2"]')
    tap('[data-bb="color:1"]')
    tap(".bbEdit .bbPrimary")
    page.locator(".bbProfile").wait_for()
    assert page.locator(".bbProfile h2").inner_text() == "Sao Biển"
    tap(".bbSocialTop [data-ph=home]")
    tap(".bbApp[data-ph=album]")
    tap('[data-ph="item:0"]')
    wait("document.querySelector('.bbTheatre video')?.videoWidth>0")
    tap("[data-ph=remove]")
    tap("[data-ph=confirmRemove]")
    page.locator(".bbRoll").wait_for()
    assert page.locator(".bbRoll button").count() == 1
    print("Recipient, posters, crop, scroll, reactions, rotation, search, profile and gallery OK",flush=True)

    # A failed post stays local with a working preview and a retry button.
    tap(".bbTop [data-ph=home]:last-child")
    tap(".bbApp[data-ph=feed]")
    tap("[data-bb=compose]")
    page.fill(".bbEdit textarea", "Ảnh mùa đông")
    attach(0)
    js("window.delay='post'; window.fail=true")
    tap(".bbEdit .bbPrimary")
    wait("!!window.resume")
    assert page.locator(".bbPost .bbBody").first.inner_text()=="Ảnh mùa đông"
    js("resume()")
    page.locator(".bbPostError").wait_for()
    tap(".bbPostError [data-bb^='resend:']")
    wait("api({type:'sync'}).then(d=>d.hub.posts.length===6)")
    assert not page.locator(".bbPostError").count()

    # Interrupted video upload. Verify durable storage before simulating
    # the browser leaving the game without allowing the request through.
    tap("[data-bb=compose]")
    page.fill(".bbEdit textarea", "Tải lại trang")
    attach(0)
    js("window.delay='post'")
    tap(".bbEdit .bbPrimary")
    wait("!!window.resume")
    wait("""new Promise(resolve=>{
        const req=indexedDB.open('bumphone-outbox')
        req.onsuccess=()=>{
          const db=req.result
          const jobs=db.transaction('uploads').objectStore('uploads').getAll()
          jobs.onsuccess=()=>{resolve(jobs.result.some(x=>x.action.body==='Tải lại trang' && x.file.blob.size>0));db.close()}
        }
    })""")
    assert other.evaluate("api({type:'sync'}).then(d=>d.hub.posts.length)") == 6
    page.reload()
    wait("window.step!==undefined")
    wait("api({type:'sync'}).then(d=>d.hub.posts.length===7)")
    tap(".bbApp[data-ph=feed]")
    page.locator(".bbPost .bbBody").first.wait_for()
    assert page.locator(".bbPost .bbBody").first.inner_text()=="Tải lại trang"
    assert page.locator(".bbPost").count()==7
    assert not errors, errors
    print("Failed post, retry and IndexedDB reload OK")
    browser.close()
