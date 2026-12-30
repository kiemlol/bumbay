import { tracks, trackTime } from './station.js'
import { connectMusic } from './effects.js'
import './radio.css'

// Stream only the active song. A shared start timestamp makes the playhead
// independent of joining, muting, fishing, returning from a room and looping.
export function townRadio(session) {
  const audio = new Audio()
  audio.loop = true
  audio.preload = 'metadata'
  let station,
    clockOffset,
    lastSync = -Infinity,
    shortest = Infinity,
    applied,
    active = false,
    bus,
    trying = false,
    pending = false,
    nextCheck = 0,
    unlocked = true,
    nextRetry = 0,
    error = ''
  const now = () => performance.now() + (clockOffset ?? 0)
  function status() {
    const panel = document.getElementById('radioList')
    if (!panel) return
    for (const b of panel.querySelectorAll('[data-track]')) {
      const chosen = b.dataset.track === station?.track
      b.disabled = chosen || pending
      b.setAttribute('aria-pressed', String(chosen))
      b.querySelector('small').textContent = chosen ? 'Đang phát' : 'Chọn bài'
    }
    panel.querySelector('[role=status]').textContent =
      error || 'Mọi người trong thị trấn cùng nghe bài bạn chọn.'
  }
  function align() {
    if (!station || !active || !Number.isFinite(audio.duration) || audio.duration <= 0 || audio.seeking)
      return
    const target = trackTime(now(), station.started, audio.duration)
    const error = Math.abs(audio.currentTime - target)
    if (Math.min(error, audio.duration - error) > 0.32) audio.currentTime = target
    nextCheck = performance.now() + 3000
  }
  function play() {
    if (!active || !station || !unlocked || trying || !audio.paused) return
    trying = true
    align()
    nextRetry = performance.now() + 2500
    audio
      .play()
      .catch((e) => {
        if (e.name === 'NotAllowedError') unlocked = false
      })
      .finally(() => {
        trying = false
      })
  }
  function apply(row) {
    if (
      !row ||
      !Object.hasOwn(tracks, row.track) ||
      !Number.isFinite(row.started) ||
      row.started <= (station?.started ?? 0)
    )
      return
    if (clockOffset == null) clockOffset = row.now - performance.now()
    station = row
    audio.src = './radio/' + station.track + '.m4a'
    nextRetry = nextCheck = 0
    status()
    play()
  }
  async function request(track) {
    const start = performance.now()
    lastSync = start
    if (track) {
      pending = true
      error = ''
      status()
    }
    try {
      const response = await fetch('/api/radio', {
        cache: 'no-store',
        signal: AbortSignal.timeout(7500),
        ...(track ? { method: 'POST', body: JSON.stringify({ track, tab: session.tab }) } : {}),
      })
      if (!response.ok) throw Error(String(response.status))
      const row = await response.json()
      const elapsed = performance.now() - start
      if (elapsed < shortest + 80 || clockOffset == null) {
        shortest = Math.min(shortest, elapsed)
        clockOffset = row.now - start - elapsed * 0.5
      }
      error = ''
      apply(row)
      align()
    } catch (e) {
      if (track)
        error =
          e.message === '403'
            ? 'Hãy tới gần loa để đổi bài.'
            : e.message === '429'
              ? 'Vừa đổi bài, hãy thử lại sau một lát.'
              : 'Mất kết nối, hãy chọn lại bài.'
    } finally {
      if (track) pending = false
      status()
    }
  }
  audio.addEventListener('loadedmetadata', align)
  audio.addEventListener('playing', align)
  function wake() {
    unlocked = true
    bus ??= connectMusic(audio)
    play()
  }
  // Registered after the game AudioContext unlock handler.
  for (const name of ['pointerdown', 'touchend', 'keydown', 'click']) document.addEventListener(name, wake)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      active = false
      audio.pause()
    } else {
      shortest = Infinity
      nextCheck = 0
      request()
    }
  })
  if (location.protocol.startsWith('http')) request()
  return {
    show(modal, icon) {
      modal(
        'radioPanel',
        'Loa Vịnh Bông',
        '<div id="radioList">' +
          Object.entries(tracks)
            .map(
              ([id, name], i) =>
                '<button data-track="' +
                id +
                '" class="sub"><span class="disc">' +
                icon(i ? 'music-2' : 'star') +
                '</span><span><b>' +
                name +
                '</b><small></small></span><i>' +
                icon('play') +
                '</i><span class="bars" aria-hidden="true"><u></u><u></u><u></u><u></u><u></u></span></button>'
            )
            .join('') +
          '<p role="status"></p></div>'
      )
      const panel = document.getElementById('radioList')
      panel.onclick = (e) => {
        const b = e.target.closest('[data-track]')
        if (!pending && b && b.dataset.track !== station?.track) request(b.dataset.track)
      }
      error = ''
      status()
      request()
    },
    tick(inTown, enabled, dancing) {
      const ms = performance.now()
      if (session.radio !== applied) {
        applied = session.radio
        apply(applied)
      }
      if (
        inTown &&
        !document.hidden &&
        location.protocol.startsWith('http') &&
        ms - lastSync > (station ? (import.meta.env?.MODE === 'vm' ? 30000 : 3000) : 4800)
      )
        request()
      const live = inTown && enabled && !document.hidden
      if (active !== live) {
        active = live
        if (!live) audio.pause()
        else {
          nextRetry = 0
          align()
        }
      }
      if (active && station) {
        if (ms > nextRetry && audio.paused) {
          if (audio.error) audio.load()
          play()
        }
        if (ms >= nextCheck) align()
      }
      bus?.duck(dancing)
      return station
        ? {
            track: station.track,
            time: Math.max(0, (now() - station.started) * 0.001),
            energy: active && !audio.paused ? bus?.energy() : 0,
          }
        : null
    },
  }
}
