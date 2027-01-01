import { icon, btn, time, date, duration } from './ui.js'
import { library, download, shutter } from './media.js'
import { createPlateLayer } from '../plate-layer.js'
import { connection } from './client.js'
import { mediaViewer } from './viewer.js'
import { community } from './community.js'
import { clearInput } from '../input.js'
import { sound } from '../effects.js'
import './phone.css'
import './community.css'

function readFinish() {
  try {
    return [0, 1, 2].includes(+localStorage.bayFinish) ? +localStorage.bayFinish : 0
  } catch {
    return 0
  }
}
const cases = ['#f58039', '#273954', '#d8d8de']
const paint = ['Cam vũ trụ', 'Xanh đậm', 'Bạc']
const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const thumb = (m) =>
  `<img decoding="async" loading="lazy" alt="">${m.kind === 'video' ? '<b>' + icon('Play') + duration(Math.ceil(m.seconds)) + '</b>' : ''}`
function app(key, name, mark) {
  return `<button data-ph="${key}" class="bbApp"><span class="bbIcon a-${key}">${mark}${key === 'chats' ? '<i data-unread hidden></i>' : ''}</span>${name}</button>`
}
const apps = [
  app('camera', 'Camera', icon('Camera')),
  app('album', 'Ảnh', Array.from({ length: 8 }, (_, i) => '<i style="--n:' + i + '"></i>').join('')),
  app('feed', 'Bumbook', 'b'),
  app('chats', 'BumChat', icon('MessageCircle')),
  app('garage', 'Nhà xe', icon('CarFront')),
].join('')
export function createPhone({ world, pet, portrait, device, style, openFleet }) {
  const save = library()
  const s = {
    mode: '',
    get browsing() {
      return !this.inspect && (this.mode === 'home' || this.mode === 'social')
    },
    peers: [],
    plates: createPlateLayer(document.getElementById('bayNames')),
    online: [],
    tap: 0,
    finish: readFinish(),
    record: false,
    orbit: -0.91,
    elevation: 0,
    dolly: 1,
    tilt: 0,
    heading: 0,
    zoom: 1,
  }
  const opener = document.createElement('button')
  opener.id = 'phoneOpen'
  opener.title = 'Điện thoại · P'
  opener.innerHTML = icon('Smartphone') + '<span>Điện thoại</span><i data-unread hidden></i>'
  document.querySelector('#bagButton').after(opener)
  const root = document.createElement('section')
  root.id = 'bumPhone'
  root.hidden = true
  root.setAttribute('aria-label', 'Điện thoại')
  root.innerHTML = `
    <div id="phoneScene"></div>
    <div class="bbShell">
      <u></u><u></u><u></u><u></u>
      <main>
        <div class="bbStatus"><b data-time></b><span class="bbIsland"></span><span>${icon('Signal')}${icon('Wifi')}${icon('BatteryFull')}</span></div>
        <div id="phonePage"></div>
        <button class="bbHandle" data-ph="home" aria-label="Màn hình chính"></button>
      </main>
    </div>
    <div id="bbTools">${btn('close', 'X', 'Cất điện thoại')}${btn('inspect', 'Eye', 'Xem nhân vật')}${btn('home', 'House', 'Màn hình chính')}</div>
    <div id="finder"></div>
    <div class="bbToast" role="status" hidden></div>
  `
  document.body.append(root)
  const $ = (sel) => root.querySelector(sel)
  const shell = $('.bbShell'),
    page = $('#phonePage'),
    finder = $('#finder'),
    notice = $('.bbToast')
  let screen = '',
    folder = '',
    shots = [],
    albumScroll = 0,
    selected,
    albumReady,
    choose,
    camera = 'rear',
    video = false,
    timer = 0,
    grid = false,
    countdown = 0,
    toastTimer,
    lastClock = '',
    tapClock = 0,
    lastTap = 0,
    unread = 0,
    albumFrom = 'home'
  const note = (msg) => {
    notice.hidden = false
    notice.textContent = msg
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => (notice.hidden = true), 2680)
  }
  let profile
  const client = connection(s, pet, save, (data) => {
    if (profile && data.me !== profile && s.mode) {
      choose = null
      go('home')
    }
    profile = s.user = data.me
    unread = data.mail.filter((m) => m.to === data.me && m.by !== data.me && !m.read).length
    badge()
    social.changed()
  })
  function badge() {
    for (const pip of document.querySelectorAll('[data-unread]')) {
      pip.hidden = !unread
      pip.textContent = unread > 99 ? '99+' : unread
    }
  }
  const viewer = mediaViewer(page)
  const social = community({
    viewer,
    page,
    client,
    state: s,
    portrait,
    note,
    home: () => go('home'),
    pick: (cb) => {
      choose = cb
      albumScroll = 0
      albumFrom = 'social'
      go('album')
    },
  })
  const lens = shutter(
    async (item) => {
      shots.unshift(item)
      shots.sort((a, b) => b.at - a.at)
      if (screen === 'camera') refreshThumb()
      if (screen === 'album') album()
      const ok = await save.save(item)
      if (ok) note(item.kind === 'photo' ? 'Đã lưu ảnh vào thư viện' : 'Đã lưu video vào thư viện')
      else note('Thiếu bộ nhớ. Hãy tải tệp về trước khi đóng trang.')
    },
    note,
    () => {
      s.record = lens.recording
      if (screen === 'camera' && !s.inspect) renderCamera()
    }
  )
  function refreshThumb() {
    const el = $('#lastShot')
    if (el) {
      el.innerHTML = shots.length ? thumb(shots[0]) : icon('Images')
      if (shots.length) el.querySelector('img').src = shots[0].thumb
    }
  }
  const home = () => `
    <div class="bbWall"><div></div><div></div><div></div></div>
    <div class="bbHome">
      <div class="bbTime"><small>${new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'long' })}</small>
      <strong data-time>${time()}</strong></div>
      <div class="bbHomeApps">${apps}</div>
      <div class="bbSpacer"></div>
      <button class="bbLook" data-ph="inspect">${icon('Eye')} Xem nhân vật</button>
      <div class="bbDock">${btn('settings', 'Settings', 'Cài đặt')}${btn('close', 'X', 'Cất điện thoại')}${btn('camera', 'Camera', 'Mở camera')}</div>
    </div>`
  const header = (title, back = 'home') =>
    `<div class="bbTop">${btn(back, 'ChevronLeft', 'Quay lại')}<h2>${title}</h2>${btn('home', 'X', 'Về màn hình chính')}</div>`
  let turn = -0.36,
    tip = 0.09
  function settings() {
    page.innerHTML =
      header('Cài đặt') +
      `<div class="bbPrefs"><div class="bbProduct"><canvas role="img" aria-label="Điện thoại 3D"></canvas><span>Vuốt để xoay máy</span></div>
    <h2>iPhone 17 Pro Max</h2><p>${paint[s.finish]}</p>
    <div>${paint.map((x, i) => `<button aria-label="${x}" title="${x}" aria-pressed="${i === s.finish}" data-ph="color:${i}">${i === s.finish ? icon('Check') : ''}</button>`).join('')}</div>
    <button data-ph="inspect">${icon('Eye')} Xem trên tay</button>
    <p>Ảnh và video lưu trên trình duyệt này. Chỉ nội dung bạn đăng hoặc gửi mới được chia sẻ.</p></div>`
    const preview = $('.bbProduct canvas')
    let grip, queued
    const repaint = () => {
      queued = 0
      if (preview.isConnected) device(s.finish, turn, tip, !grip, preview)
    }
    const draw = () => {
      queued ||= requestAnimationFrame(repaint)
    }
    for (const button of page.querySelectorAll('.bbPrefs [data-ph^="color:"]')) {
      button.onclick = () => {
        s.finish = +button.dataset.ph.split(':')[1]
        try {
          localStorage.bayFinish = s.finish
        } catch {}
        root.style.setProperty('--case', cases[s.finish])
        $('.bbPrefs h2 + p').textContent = paint[s.finish]
        for (const b of button.parentElement.children) {
          b.setAttribute('aria-pressed', b === button)
          b.innerHTML = b === button ? icon('Check') : ''
        }
        draw()
      }
    }
    draw()
    preview.onpointerdown = (e) => {
      preview.setPointerCapture(e.pointerId)
      grip = { x: e.clientX, y: e.clientY, yaw: turn, pitch: tip }
    }
    preview.onpointermove = (e) => {
      if (!grip) return
      turn = grip.yaw + (e.clientX - grip.x) * 0.024
      tip = clamp(grip.pitch + (e.clientY - grip.y) * 0.018, -1.45, 1.45)
      draw()
    }
    preview.onlostpointercapture = () => {
      grip = null
      draw()
    }
  }
  function returnAlbum() {
    if (albumFrom === 'social') {
      choose = null
      go('social')
    } else go(albumFrom)
  }
  function album() {
    albumScroll = $('.bbRoll')?.scrollTop ?? albumScroll
    page.innerHTML =
      header(choose ? 'Chọn từ thư viện' : 'Thư viện', 'returnAlbum') +
      `<div class="bbRoll">${
        shots.length
          ? '<p>' +
            shots.filter((m) => m.kind === 'photo').length +
            ' ảnh  ·  ' +
            shots.filter((m) => m.kind === 'video').length +
            ' video</p><div>' +
            shots
              .map((m, i) => `<button data-ph="item:${i}" aria-label="${date(m.at)}">${thumb(m)}</button>`)
              .join('') +
            '</div>'
          : '<section>' +
            icon('Images') +
            '<h2>Chưa có ảnh hay video</h2><p>Chụp một kỷ niệm ở Vịnh Bông.</p><button data-ph="camera">Mở Camera</button></section>'
      }</div>`
    $('.bbRoll').scrollTop = albumScroll
    for (const [i, img] of page.querySelectorAll('.bbRoll img').entries()) img.src = shots[i].thumb
  }
  function detail(m) {
    viewer.open({
      media: m,
      source: () => m.blob,
      title: date(m.at),
      autoplay: false,
      dismiss: () => go('album'),
      footer: `<small>${m.w} × ${m.h} · ${m.ext.toUpperCase()} · ${(m.blob.size / 1048576).toFixed(2)} MB</small>
      <nav>${btn('export', 'Download', 'Lưu về thiết bị')}<button data-ph="postThis">${icon('Share2')}Đăng</button>${btn('sendThis', 'Send', 'Gửi tin nhắn')}${btn('remove', 'Trash2', 'Xóa')}</nav>`,
    })
  }
  function zoom(z) {
    s.zoom = clamp(z, 0.5, 8)
    for (const b of finder.querySelectorAll('[data-zoom]'))
      b.classList.toggle('sel', +b.dataset.zoom === s.zoom)
    const v = $('.bbScale')
    if (v) v.textContent = s.zoom.toFixed(1) + '×'
  }
  function renderCamera() {
    const rec = lens.recording
    finder.innerHTML = `
      <div id="bbLive" class="${grid ? 'grid' : ''}"></div>
      <div class="bbLensTop">
        ${btn('home', 'ChevronLeft', 'Về điện thoại')}
        ${
          rec
            ? '<b class="bbREC">● <span></span></b>'
            : `<button data-ph="timer" aria-label="Hẹn giờ">${icon('Timer')}${timer ? timer + 's' : ''}</button>
          ${btn('grid', 'Grid3x3', 'Lưới căn hình', grid ? 'sel' : '')}
          ${btn('inspect', 'Eye', 'Xem nhân vật')}`
        }
        ${btn('home', 'X', 'Về màn hình chính')}
      </div>
      <i class="bbFocus"></i><strong class="bbCount"></strong>
      <div class="bbCameraControls">
        <div class="bbZoom">${[0.5, 1, 2, 4, 8].map((z) => `<button data-ph="zoom:${z}" data-zoom="${z}">${z === 0.5 ? '0.5' : z}×</button>`).join('')}<output class="bbScale"></output></div>
        <div class="bbModes"><button data-ph="photo" class="${!video ? 'sel' : ''}" ${rec ? 'disabled' : ''}>ẢNH</button><button data-ph="video" class="${video ? 'sel' : ''}">VIDEO</button></div>
        <div class="bbShutters"><button data-ph="cameraRoll" id="lastShot" aria-label="Thư viện" ${rec ? 'disabled' : ''}></button>
        <button id="bbShutter" data-ph="shoot" aria-label="${rec ? 'Dừng quay' : video ? 'Quay video' : 'Chụp ảnh'}" class="${rec ? 'record' : video ? 'movie' : ''}"><i></i></button>
        ${btn('flip', 'SwitchCamera', 'Đảo camera')}</div>
      </div>`
    refreshThumb()
    zoom(s.zoom)
  }
  function clock() {
    lastClock = time()
    for (const el of root.querySelectorAll('[data-time]')) el.textContent = lastClock
  }
  let closeFleet
  function go(next) {
    closeFleet?.()
    closeFleet = undefined
    viewer.close()
    if (screen === 'album') albumScroll = $('.bbRoll')?.scrollTop ?? 0
    countdown = 0
    if (next !== 'camera' && screen === 'camera') lens.stop()
    if (screen === 'social' && next !== 'social') social.leave()
    screen = next
    const cam = next === 'camera'
    root.classList.toggle('lensOn', cam)
    root.classList.toggle('peek', s.inspect)
    root.style.setProperty('--case', cases[s.finish])
    s.mode = cam ? camera : next === 'home' ? 'home' : 'social'
    shell.classList.toggle('atHome', next === 'home')
    if (!cam) finder.replaceChildren()
    page.replaceChildren()
    if (s.inspect) {
      finder.innerHTML =
        '<div id="bbLive"></div><button class="bbResume" data-ph="inspect">' +
        icon('Smartphone') +
        ' Quay lại màn hình</button>'
    } else if (cam) renderCamera()
    else if (next === 'home') {
      page.innerHTML = home()
      badge()
    } else if (next === 'garage') {
      page.innerHTML = header('Nhà xe') + '<div class="phoneFleet"></div>'
      closeFleet = openFleet($('.phoneFleet'), 'phone')
    } else if (next === 'settings') settings()
    else if (next === 'album') album()
    else if (next === 'item') detail(selected)
    else if (next === 'social') social.draw()
    clock()
  }
  function open() {
    const o = world()
    if (!o || root.hidden === false || opener.disabled) return
    o.stop()
    clearInput()
    camera = 'rear'
    video = false
    s.inspect = false
    s.tilt = 0
    s.orbit = -0.91
    s.zoom = 1
    s.heading = o.hero.a
    root.hidden = false
    document.body.classList.add('onPhone')
    sound('click')
    go('home')
    prime()
  }
  function prime() {
    client.prime()
    albumReady ??= save.list().then((list) => {
      const taken = new Set(shots.map((m) => m.id))
      shots.push(...list.filter((m) => !taken.has(m.id)))
      shots.sort((a, b) => b.at - a.at)
      if (screen === 'album') album()
      refreshThumb()
    })
  }
  function close() {
    closeFleet?.()
    closeFleet = undefined
    lens.stop()
    countdown = 0
    choose = null
    social.leave()
    viewer.close()
    screen = ''
    s.mode = ''
    s.inspect = false
    root.hidden = true
    finder.replaceChildren()
    page.replaceChildren()
    clearInput()
    document.body.classList.remove('onPhone')
  }
  function shoot() {
    if (lens.recording) {
      lens.stop()
      return
    }
    if (countdown) {
      countdown = 0
      $('.bbCount').textContent = ''
      return
    }
    if (timer) {
      countdown = performance.now() + timer * 1000
      return
    }
    trigger()
  }
  function trigger() {
    if (!lens.request(video ? 'video' : 'photo')) return
    if (!video) {
      sound('click')
      $('#bbLive').animate([{ backgroundColor: '#ffffffcd' }, { backgroundColor: 'transparent' }], 210)
    }
  }
  function back() {
    if (viewer.active && screen !== 'item') viewer.close()
    else if (s.inspect) act('inspect')
    else if (screen === 'home') close()
    else if (screen === 'album') returnAlbum()
    else if (screen === 'item') go('album')
    else if (screen === 'social') social.back()
    else go('home')
  }
  function act(code) {
    const [a, n] = code.split(':')
    if (a === 'close') return close()
    if (a === 'home') {
      if (screen === 'album' && choose) social.suspendPicker()
      s.inspect = false
      choose = null
      go('home')
    } else if (a === 'camera' || a === 'settings' || a === 'garage') {
      if (a === 'camera') {
        s.heading = world().yaw + Math.PI
        s.tilt = 0
      }
      choose = null
      go(a)
    } else if (a === 'feed' || a === 'chats') {
      social.start(a)
      go('social')
    } else if (a === 'inspect') {
      s.inspect = !s.inspect
      if (s.inspect) {
        s.orbit = -0.91
        s.elevation = 0
        s.dolly = 1
      }
      go(screen)
    } else if (a === 'album' || a === 'cameraRoll') {
      choose = null
      albumScroll = 0
      albumFrom = a === 'cameraRoll' ? 'camera' : 'home'
      go('album')
    } else if (a === 'albumList') go('album')
    else if (a === 'returnAlbum') returnAlbum()
    else if (a === 'item') {
      selected = shots[n]
      if (choose) {
        const done = choose
        choose = null
        done(selected)
        go('social')
      } else go('item')
    } else if (a === 'export') download(selected).catch(() => note('Không thể tải tệp'))
    else if (a === 'remove') {
      $('.bbTheatre video')?.pause()
      $('.bbTheatre nav').innerHTML =
        '<button data-ph="albumList">Hủy</button><button class="bbRed" data-ph="confirmRemove">Xóa khỏi thư viện</button>'
    } else if (a === 'confirmRemove') {
      const m = selected
      save
        .delete(m.id)
        .then(() => {
          shots = shots.filter((z) => z !== m)
          if (screen === 'item' && selected === m) go('album')
        })
        .catch(() => note('Không xóa được tệp'))
    } else if (a === 'postThis' || a === 'sendThis') {
      social.start(a === 'postThis' ? 'compose' : 'peopleChat', selected)
      go('social')
    } else if (a === 'shot' || a === 'shoot') shoot()
    else if (a === 'flip') {
      camera = camera === 'rear' ? 'selfie' : 'rear'
      s.mode = camera
      s.zoom = 1
      s.tilt = 0
      zoom(1)
      $('#bbLive').animate([{ background: '#020715aa' }, { background: 'transparent' }], 260)
    } else if (a === 'zoom') zoom(+n)
    else if (a === 'timer') {
      timer = timer === 0 ? 3 : timer === 3 ? 10 : 0
      countdown = 0
      $('.bbCount').textContent = ''
      $('[data-ph=timer]').innerHTML = icon('Timer') + (timer ? timer + 's' : '')
    } else if (a === 'grid') {
      grid = !grid
      $('#bbLive').classList.toggle('grid', grid)
      $('[data-ph=grid]').classList.toggle('sel', grid)
    } else if (a === 'photo' || a === 'video') {
      if (lens.recording) return
      video = a === 'video'
      countdown = 0
      $('.bbCount').textContent = ''
      $('.bbModes [data-ph=video]').classList.toggle('sel', video)
      $('.bbModes [data-ph=photo]').classList.toggle('sel', !video)
      $('#bbShutter').classList.toggle('movie', video)
      $('#bbShutter').setAttribute('aria-label', video ? 'Quay video' : 'Chụp ảnh')
    }
  }
  opener.onclick = open
  $('#phoneScene').onclick = close
  root.onclick = (e) => {
    const code = e.target.closest('[data-ph]')?.dataset.ph
    if (code) act(code)
  }
  const pointers = new Map()
  let pinch
  root.onpointerdown = (e) => {
    s.tap = (s.tap + 1) % 999999
    lastTap = performance.now()
    if (e.target.id !== 'bbLive') return
    finder.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: false })
    pinch = null
  }
  root.onpointermove = (e) => {
    const p = pointers.get(e.pointerId)
    if (!p) return
    const dx = e.clientX - p.x,
      dy = e.clientY - p.y
    if (!p.moved && Math.abs(dx) + Math.abs(dy) < 3) return
    p.moved = true
    p.x = e.clientX
    p.y = e.clientY
    if (pointers.size === 2) {
      const [a, b] = pointers.values()
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      if (pinch && d > 3) {
        if (s.inspect) s.dolly = clamp((s.dolly * pinch) / d, 0.55, 1.6)
        else zoom((s.zoom * d) / pinch)
      }
      pinch = d
    } else {
      if (s.inspect) {
        s.orbit -= (dx * 4.4) / innerWidth
        s.elevation = clamp(s.elevation + (dy * 4) / innerHeight, -1.85, 3.68)
      } else {
        const yaw = s.heading + (dx * 2.89) / (innerWidth * s.zoom)
        s.heading = Math.atan2(Math.sin(yaw), Math.cos(yaw))
        s.tilt = clamp(s.tilt + (dy * 2.8) / (innerHeight * s.zoom), -1.05, 1.21)
      }
    }
  }
  root.onpointerup = (e) => {
    const p = pointers.get(e.pointerId)
    if (p && !p.moved && !s.inspect && $('.bbFocus')) {
      const target = $('.bbFocus')
      target.style.left = p.x + 'px'
      target.style.top = p.y + 'px'
      target.animate(
        [{ opacity: 1, scale: 1.23 }, { opacity: 1, scale: 1, offset: 0.38 }, { opacity: 0 }],
        1010
      )
    }
    pointers.delete(e.pointerId)
  }
  root.onpointercancel = root.onlostpointercapture = (e) => pointers.delete(e.pointerId)
  finder.onwheel = (e) => {
    e.preventDefault()
    if (s.inspect) s.dolly = clamp(s.dolly * Math.exp(e.deltaY * 0.002), 0.55, 1.6)
    else zoom(s.zoom * Math.exp(-e.deltaY * 0.002))
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) lens.stop()
  })
  // Keep the chat input and send button above the software keyboard, including
  // iOS Safari where resizing the visual viewport does not resize the layout.
  const viewport = window.visualViewport
  function fitKeyboard() {
    const typing =
      s.mode && viewport && viewport.height < innerHeight * 0.81 && page.contains(document.activeElement)
    root.classList.toggle('typing', !!typing)
    if (typing) {
      root.style.setProperty('--top', viewport.offsetTop + 'px')
      root.style.setProperty('--height', viewport.height + 'px')
    }
  }
  viewport?.addEventListener('resize', fitKeyboard)
  viewport?.addEventListener('scroll', fitKeyboard)
  page.addEventListener('focusin', fitKeyboard)
  page.addEventListener('focusout', () => requestAnimationFrame(fitKeyboard))
  function tick(o, dt) {
    if (!o) {
      close()
      return
    }
    client.update(o.zone, o.hero, style())
    if (!s.mode) return
    if (!o.zone) {
      close()
      return
    }
    if (time() !== lastClock) clock()
    if (s.mode === 'home' || s.mode === 'social') {
      tapClock += dt
      if (tapClock > 1.95 && performance.now() - lastTap > 1200) {
        s.tap = (s.tap + 1) % 999999
        tapClock = 0
      }
    }
    if (countdown && $('.bbCount')) {
      const count = Math.ceil((countdown - performance.now()) / 1000)
      $('.bbCount').textContent = count > 0 ? count : ''
      if (count <= 0) {
        countdown = 0
        trigger()
      }
    }
    if (lens.recording) {
      const counter = $('.bbREC span')
      const stamp = duration(lens.seconds)
      if (counter && counter.textContent !== stamp) counter.textContent = stamp
    }
  }
  return {
    state: s,
    prime,
    presence(place, sleepOnly = false) {
      client.update(place?.zone || 'away', place?.hero, style(), sleepOnly)
    },
    profile: () => client.data ?? client.sync(),
    wearPlate: (owner, frame, title) => client.sync({ type: 'nameplate', owner, frame, title }),
    fleet: client.fleet,
    cachedFleet: client.cachedFleet,
    close,
    openGarage() {
      open()
      if (s.mode) go('garage')
    },
    tick,
    after: () => {
      if (screen === 'camera' && !s.inspect) lens.render(document.querySelector('#world'))
    },
    get active() {
      return !!s.mode
    },
    key(key) {
      if (!s.mode) {
        if (key === 'KeyP' && !opener.disabled) {
          open()
          return true
        }
        return false
      }
      if (key === 'Escape') {
        back()
        return true
      }
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return false
      if (key === 'KeyP') {
        close()
        return true
      }
      if (screen === 'camera' && !s.inspect && key === 'Space') {
        shoot()
        return true
      }
      return false
    },
  }
}
