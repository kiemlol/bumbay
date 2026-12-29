import { duration, icon, esc } from './ui.js'
import { inlineVideo } from './viewer.js'
import quay from './quay.jpg?inline'
import lake from './lake.jpg?inline'

const art = { lake, quay }
const ratio = (m) => (m.w && m.h ? m.w / m.h : 1)
const isVideo = (m) => m.kind === 'video'

// Older attachments had neither dimensions nor a poster. Read one frame
// off-screen, then release the decoder instead of mounting a player per bubble.
async function legacyPoster(file, target) {
  const video = inlineVideo()
  const url = URL.createObjectURL(file)
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Hết thời gian đọc video')), 12000)
      video.onloadeddata = () => {
        clearTimeout(timer)
        resolve()
      }
      video.onerror = () => {
        clearTimeout(timer)
        reject(Error('Không đọc được video'))
      }
      video.src = url + '#t=0.01'
    })
    const frame = document.createElement('canvas')
    const k = Math.min(1, 360 / Math.max(video.videoWidth, video.videoHeight))
    frame.width = Math.round(video.videoWidth * k)
    frame.height = Math.round(video.videoHeight * k)
    frame.getContext('2d').drawImage(video, 0, 0, frame.width, frame.height)
    if (Number.isFinite(video.duration))
      target.querySelector('time').textContent = duration(Math.ceil(video.duration))
    return await new Promise((resolve, reject) =>
      frame.toBlob((b) => (b ? resolve(b) : reject()), 'image/jpeg', 0.85)
    )
  } finally {
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
}

export function previews(page, client, viewer, portrait) {
  const files = new Map()
  let observer, frame
  const register = (m) => files.set(m.id, m)
  function picture(m) {
    if (typeof m === 'string') m = { id: m, kind: 'photo', w: 880, h: 568, src: art[m] }
    register(m)
    const movie = isVideo(m)
    const thumb = m.thumb || client.thumbnail(m.id)
    return `<button type="button" class="bbTile" data-bb="view:${esc(m.id)}" aria-label="${movie ? 'Xem video' : 'Xem ảnh'}" style="--ratio:${ratio(m)}">
      <img data-file="${esc(m.id)}" decoding="async" alt="" ${typeof thumb === 'string' ? `class="ready" src="${esc(thumb)}"` : ''}>
      ${movie ? `<span>${icon('Play')}</span><time>${m.seconds ? duration(Math.ceil(m.seconds)) : ''}</time>` : ''}
    </button>`
  }
  function open(id, title) {
    const media = files.get(id)
    if (media) viewer.open({ media, title, source: () => media.src || media.blob || client.media(id) })
  }
  async function load(img) {
    const m = files.get(img.dataset.file),
      tile = img.parentElement
    if (!m || !img.isConnected) return
    let url
    try {
      let file = m.src || m.thumb || (await client.media(m.id, !!m.preview))
      if (!img.isConnected) return
      if (file.type?.startsWith('video/')) file = await legacyPoster(file, tile)
      if (!img.isConnected) return
      img.src = typeof file === 'string' ? file : (url = URL.createObjectURL(file))
      await img.decode()
      if (!img.isConnected) return
      if (!m.w || !m.h) {
        const scroller = tile.closest('.bbScroll')
        const pin = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop < 32
        const above = tile.getBoundingClientRect().bottom < scroller.getBoundingClientRect().top
        const height = tile.offsetHeight
        tile.style.setProperty('--ratio', img.naturalWidth / img.naturalHeight)
        if (pin && tile.closest('.bbLine')) scroller.scrollTop = scroller.scrollHeight
        else if (above) scroller.scrollTop += tile.offsetHeight - height
      }
      img.classList.add('ready')
    } catch {
      tile.classList.add('unavailable')
      img.alt = 'Chạm để mở tệp'
    } finally {
      if (url) URL.revokeObjectURL(url)
    }
  }
  // Portrait generation needs a WebGL readback. Defer unique faces, and
  // never put a repeated base64 avatar into hundreds of rows of markup.
  function faces() {
    const first = page.querySelector('[data-face]:not([src])')
    if (!first) return
    const id = Number(first.dataset.face)
    const src = portrait(id)
    for (const img of page.querySelectorAll(`[data-face="${id}"]:not([src])`)) img.src = src
    frame = requestAnimationFrame(faces)
  }
  function reset() {
    observer?.disconnect()
    cancelAnimationFrame(frame)
    files.clear()
  }
  function fill(root) {
    frame = requestAnimationFrame(faces)
    if (window.IntersectionObserver) {
      const watcher = new IntersectionObserver(
        (entries) => {
          for (const entry of entries)
            if (entry.isIntersecting && entry.target.isConnected) {
              watcher.unobserve(entry.target)
              load(entry.target)
            }
        },
        { root, rootMargin: '180px' }
      )
      observer = watcher
    }
    for (const el of page.querySelectorAll('[data-file]:not([src])')) {
      if (observer) observer.observe(el)
      else load(el)
    }
  }
  return { picture, register, open, reset, fill }
}
