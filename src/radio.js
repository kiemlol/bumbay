import { tracks } from './station.js'
import { broadcast, stationClock } from './broadcast.js'
import { connectMusic } from './effects.js'
import './radio.css'

// Stream only the active song. A shared start timestamp makes the playhead
// independent of joining, muting, fishing, returning from a room and looping.
export function townRadio(session = {}) {
  const audio = new Audio()
  const clock = stationClock()
  let station,
    lastSync = -Infinity,
    resumed = 0,
    applied,
    bus,
    enabled = false,
    audible = false,
    prompt,
    pending = false,
    error = ''
  const player = broadcast(audio, clock, () => prompt?.(enabled))
  audio.addEventListener(
    'playing',
    () => {
      prompt?.(false)
      prompt = null
    },
    { once: true }
  )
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
  function apply(row, sent) {
    if (
      !row ||
      (sent ?? row.received) < resumed ||
      !Object.hasOwn(tracks, row.track) ||
      !Number.isFinite(row.started) ||
      !Number.isFinite(row.now) ||
      row.started < (station?.started ?? 0)
    )
      return
    clock.sample(row.now, sent, row.received ?? performance.now())
    if (row.started === station?.started) return
    station = row
    player.tune(row)
    status()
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
      error = ''
      apply(row, start)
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
  function route() {
    const on = enabled && audible && !document.hidden
    if (bus) bus.listen(on)
    else if (audio.muted === on) audio.muted = !on
  }
  function wake() {
    if (!enabled) return
    bus ??= connectMusic(audio)
    route()
    player.wake()
    prompt?.(false)
  }
  // Registered after the game AudioContext unlock handler.
  for (const name of ['pointerdown', 'touchend', 'keydown', 'click']) document.addEventListener(name, wake)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      route()
      player.tick(false, performance.now())
    } else {
      // performance.now() may stop while a phone sleeps.
      resumed = performance.now()
      clock.reset()
      lastSync = -Infinity
      if (enabled && location.protocol.startsWith('http')) {
        route()
        player.tick(true, resumed)
        request()
      }
    }
  })
  return {
    attach(liveSession) {
      session = liveSession
    },
    prime(soundEnabled, onPrompt) {
      if (!location.protocol.startsWith('http')) return
      enabled = soundEnabled
      audible = true
      prompt = onPrompt
      prompt?.(enabled)
      player.tick(enabled && !document.hidden, performance.now())
      if (enabled) player.wake()
      request()
      if (!enabled || document.hidden) return
      // WebGL context creation and shader compilation can monopolise the
      // main thread. Let the decoder start first, bounded on a slow network.
      return new Promise((resolve) => {
        const events = new AbortController()
        // A pending play can still be reading a long AAC index. Give it
        // time to complete the first range request before compiling 3D.
        // Do not extend the deadline for a blocked or missing stream.
        let timer = setTimeout(() => {
          if (audio.paused || audio.error || document.hidden) finish()
          else timer = setTimeout(finish, 2000)
        }, 1200)
        function finish() {
          clearTimeout(timer)
          events.abort()
          resolve()
        }
        const options = { signal: events.signal }
        audio.addEventListener('playing', finish, options)
        audio.addEventListener('error', finish, options)
        audio.addEventListener(
          'loadedmetadata',
          () => {
            if (audio.paused) finish()
          },
          options
        )
      })
    },
    stop() {
      enabled = false
      route()
      player.tick(false, performance.now())
    },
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
    tick(inTown, soundEnabled, dancing) {
      enabled = soundEnabled
      audible = inTown
      const ms = performance.now()
      if (session.radio !== applied) {
        applied = session.radio
        apply(applied)
      }
      if (
        (inTown || enabled) &&
        !document.hidden &&
        location.protocol.startsWith('http') &&
        ms - lastSync > (station ? (import.meta.env?.MODE === 'vm' ? 30000 : 3000) : 4800)
      )
        request()
      // The station keeps its timestamp, decoder and buffered data across
      // doors. Only a real mute or backgrounding suspends playback.
      const active = enabled && !document.hidden
      route()
      player.tick(active, ms)
      bus?.duck(dancing)
      return station
        ? {
            track: station.track,
            time: Math.max(0, ((clock.at(ms) || station.started) - station.started) * 0.001),
            energy: audible && active && !audio.paused ? bus?.energy() : 0,
          }
        : null
    },
  }
}
