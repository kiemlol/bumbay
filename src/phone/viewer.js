import { icon, esc, duration } from './ui.js'
import './viewer.css'

// All controls, including the scrubber and zoom gestures, belong to the
// virtual handset. Never ask the browser for fullscreen or a floating player.
export function inlineVideo() {
  const video = document.createElement('video')
  video.muted = true
  video.defaultMuted = true
  video.playsInline = true
  for (const key of ['playsinline', 'webkit-playsinline', 'disablepictureinpicture', 'disableremoteplayback'])
    video.setAttribute(key, '')
  video.setAttribute('x-webkit-airplay', 'deny')
  video.setAttribute('controlslist', 'nofullscreen nodownload noremoteplayback')
  video.setAttribute('aria-hidden', 'true')
  return video
}

function photoGestures(zone, image, button, dismiss, toggle) {
  let scale = 1,
    x = 0,
    y = 0,
    lastTap = 0,
    start,
    distance,
    moved
  const points = new Map()
  const bound = (n, max) => Math.max(-max, Math.min(n, max))
  function adjust(next = scale, dx = 0, dy = 0) {
    const w = zone.clientWidth,
      h = zone.clientHeight
    const fit = Math.min(w / image.naturalWidth, h / image.naturalHeight)
    if (!Number.isFinite(fit)) return
    const k = next / scale
    x = bound(k * x + dx, Math.max(0, (fit * image.naturalWidth * next - w) / 2))
    y = bound(k * y + dy, Math.max(0, (fit * image.naturalHeight * next - h) / 2))
    if ((next === 1) !== (scale === 1)) {
      button.innerHTML = icon(next === 1 ? 'ZoomIn' : 'ZoomOut')
      button.setAttribute('aria-label', next === 1 ? 'Phóng to' : 'Vừa màn hình')
    }
    scale = next
    image.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')'
  }
  button.onclick = () => adjust(scale === 1 ? 2.4 : 1)
  zone.onpointerdown = (e) => {
    zone.setPointerCapture(e.pointerId)
    points.set(e.pointerId, e)
    if (points.size === 1) {
      start = e
      moved = false
    } else moved = true
    distance = 0
  }
  zone.onpointermove = (e) => {
    const p = points.get(e.pointerId)
    if (!p) return
    points.set(e.pointerId, e)
    if (Math.hypot(e.clientX - start.clientX, e.clientY - start.clientY) > 7) moved = true
    if (points.size === 2) {
      const [a, b] = points.values()
      const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
      if (distance) adjust(Math.max(1, Math.min(5, (scale * d) / distance)))
      distance = d
    } else if (scale > 1) adjust(scale, e.clientX - p.clientX, e.clientY - p.clientY)
  }
  zone.onpointerup = (e) => {
    if (!points.delete(e.pointerId) || points.size) return
    if (moved) {
      if (!distance && scale === 1 && e.clientY - start.clientY > 75) dismiss()
      lastTap = 0
    } else if (performance.now() - lastTap < 300 && lastTap) {
      button.click()
      lastTap = 0
    } else {
      toggle()
      lastTap = performance.now()
    }
  }
  zone.onpointercancel = zone.onlostpointercapture = (e) => points.delete(e.pointerId)
  const resize = new ResizeObserver(() => adjust())
  resize.observe(zone)
  return () => resize.disconnect()
}

const control = (cmd, label, key) =>
  `<button type="button" data-view="${cmd}" aria-label="${label}">${icon(key)}</button>`

export function mediaViewer(page) {
  const host = page.parentElement
  let dispose, player
  function close() {
    dispose?.()
    dispose = player = null
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) player?.pause()
  })
  function open(options) {
    const {
      media,
      source,
      title,
      footer = '',
      dismiss = close,
      autoplay = true,
      preview = media.thumb,
      pendingPreview,
    } = options
    close()
    const video = media.kind === 'video'
    const modal = document.createElement('section')
    modal.className = 'bbTheatre'
    modal.setAttribute('role', 'dialog')
    modal.setAttribute('aria-modal', 'true')
    modal.setAttribute('aria-label', title)
    modal.innerHTML = `<div class="bbStage"></div>
      <header>${control('close', 'Đóng', 'ChevronLeft')}<strong>${esc(title)}</strong>
      ${video ? control('sound', 'Bật tiếng', 'VolumeX') : control('zoom', 'Phóng to', 'ZoomIn')}</header>
      <div class="bbLoad" role="status" hidden>Đang tải…</div>
      <footer>${
        video
          ? `<div class="bbTimeline">
        ${control('play', 'Phát', 'Play')}<time>00:00</time>
        <input type="range" min="0" max="1" step="0.01" value="0" aria-label="Vị trí phát"><time>–:–</time>
      </div>`
          : ''
      }${footer}</footer>`
    const $ = (sel) => modal.querySelector(sel)
    const zone = $('.bbStage'),
      status = $('.bbLoad'),
      exit = $('[data-view=close]')
    const before = document.activeElement
    const element = video ? inlineVideo() : document.createElement('img')
    let url,
      posterUrl,
      cleanup,
      hiddenTimer,
      stall,
      finished = false
    function waiting() {
      clearTimeout(stall)
      stall = setTimeout(() => {
        if (modal.isConnected) status.hidden = false
      }, 1800)
    }
    function ready() {
      finished = true
      clearTimeout(stall)
      status.hidden = true
    }
    function poster(file) {
      if (!file || finished || !modal.isConnected) return
      const src = typeof file === 'string' ? file : (posterUrl = URL.createObjectURL(file))
      status.classList.add('hasPoster')
      if (video) element.poster = src
      else element.src = src
    }
    const hide = () => modal.classList.add('quiet')
    function reveal() {
      clearTimeout(hiddenTimer)
      modal.classList.remove('quiet')
      if (video && !element.paused && !element.seeking) hiddenTimer = setTimeout(hide, 3000)
    }
    const toggle = () => (modal.classList.contains('quiet') ? reveal() : hide())
    if (!footer) exit.onclick = dismiss
    if (footer) exit.dataset.ph = 'albumList'
    modal.oncontextmenu = (e) => e.preventDefault()
    host.append(modal)
    host.classList.add('watching')
    page.inert = true
    exit.focus({ preventScroll: true })
    zone.append(element)
    function failed() {
      if (!modal.isConnected) return
      reveal()
      finished = true
      clearTimeout(stall)
      status.hidden = false
      status.classList.remove('hasPoster')
      status.innerHTML = 'Không mở được tệp.' + control('retry', 'Thử lại', 'RefreshCw')
      $('[data-view=retry]').onclick = () => open(options)
    }
    element.onerror = failed
    if (video) {
      player = element
      const play = $('[data-view=play]'),
        sound = $('[data-view=sound]')
      const seek = $('input'),
        elapsed = $('time'),
        total = $('time:last-child')
      let length = media.seconds || 0
      function progress() {
        if (Number.isFinite(element.duration) && element.duration > 0) length = element.duration
        seek.disabled = !length
        seek.max = length || 1
        seek.value = element.currentTime
        seek.style.setProperty('--played', (100 * seek.value) / seek.max + '%')
        elapsed.textContent = duration(element.currentTime)
        if (length) total.textContent = duration(Math.ceil(length))
      }
      function paint() {
        const paused = element.paused
        play.innerHTML = icon(paused ? 'Play' : 'Pause')
        play.setAttribute('aria-label', paused ? 'Phát' : 'Tạm dừng')
        reveal()
      }
      const resume = () =>
        element.play().catch(() => {
          if (modal.isConnected) paint()
        })
      play.onclick = () => (element.paused ? resume() : element.pause())
      sound.onclick = () => {
        element.muted = !element.muted
        sound.innerHTML = icon(element.muted ? 'VolumeX' : 'Volume2')
        sound.setAttribute('aria-label', element.muted ? 'Bật tiếng' : 'Tắt tiếng')
        reveal()
      }
      seek.oninput = () => {
        element.currentTime = +seek.value
        progress()
        reveal()
      }
      element.onloadedmetadata = progress
      element.ontimeupdate = element.ondurationchange = progress
      element.onplay = element.onpause = element.onended = paint
      element.onwaiting = waiting
      element.oncanplay = element.onloadeddata = element.onplaying = ready
      element.onseeked = reveal
      zone.onclick = () => (element.paused ? resume() : toggle())
      progress()
      let y
      zone.onpointerdown = (e) => {
        y = e.clientY
      }
      zone.onpointerup = (e) => {
        if (e.clientY - y > 75) dismiss()
      }
    } else {
      element.alt = ''
      element.draggable = false
      cleanup = photoGestures(zone, element, $('[data-view=zoom]'), dismiss, toggle)
    }
    // Reuse the actual tile while the original is being read or decoded.
    // Keep a viewer-owned URL so refreshing the feed cannot blank playback.
    waiting()
    if (preview) poster(preview)
    else if (pendingPreview)
      pendingPreview()
        .then(poster)
        .catch(() => {})
    dispose = () => {
      clearTimeout(stall)
      clearTimeout(hiddenTimer)
      cleanup?.()
      modal.remove()
      host.classList.remove('watching')
      page.inert = false
      element.onerror = null
      if (video) {
        element.onpause = element.onwaiting = null
        element.pause()
        element.removeAttribute('src')
        element.load()
      }
      if (url) URL.revokeObjectURL(url)
      if (posterUrl) URL.revokeObjectURL(posterUrl)
      if (before?.isConnected && before.tagName === 'BUTTON') before.focus({ preventScroll: true })
    }
    Promise.resolve()
      .then(source)
      .then(async (file) => {
        if (!modal.isConnected) return
        if (!file) return failed()
        const src = typeof file === 'string' ? file : (url = URL.createObjectURL(file))
        if (!video) {
          // Decode off the visible image. Setting src while decoding would
          // temporarily remove the old pixels in some WebKit versions.
          const full = new Image()
          full.src = src
          await full.decode()
          if (!modal.isConnected) return
          element.alt = title
          element.src = src
          ready()
          return
        }
        function play(src) {
          element.src = src
          if (autoplay && !document.hidden) element.play().catch(() => reveal())
        }
        // If an intermediary cannot serve range reads, fall back once to
        // the authenticated file API without closing the visible poster.
        if (typeof file === 'string' && options.fallback)
          element.onerror = async () => {
            element.onerror = failed
            try {
              const blob = await options.fallback()
              if (modal.isConnected) play((url = URL.createObjectURL(blob)))
            } catch {
              failed()
            }
          }
        play(src)
      })
      .catch(failed)
  }
  return {
    open,
    close,
    get active() {
      return !!dispose
    },
  }
}
