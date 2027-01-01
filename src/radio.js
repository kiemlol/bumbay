import { tracks } from './station.js'
import { broadcast, phaseError, stationClock } from './broadcast.js'

// Stream only the active song. A shared start timestamp makes the playhead
// independent of joining, muting, fishing, returning from a room and looping.
export function townRadio(session = {}) {
  const audio = new Audio()
  const clock = stationClock()
  let station,
    nextSync = 0,
    resumed = 0,
    applied,
    meters = [],
    recordings = {},
    levels,
    blocked = false,
    onPermission,
    background = document.hidden,
    sleeping,
    pauseTimer,
    muteUntil = 0,
    duck = 0,
    canDuck = true,
    enabled = false,
    audible = false,
    pending = false,
    error = ''
  function permission(required) {
    if (blocked === required) return
    blocked = required
    onPermission?.()
  }
  const player = broadcast(audio, clock, () => permission(true))
  audio.addEventListener('playing', () => permission(false))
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
    if (row.started === station?.started) {
      // The refresh after a phone sleeps can finish before the first RAF.
      if (enabled && !background) player.tick(true, performance.now())
      return
    }
    station = row
    if (background) pauseHidden()
    player.tune(row, recordings[row.track])
    levels = null
    // The animated cabinet reads a tiny bass envelope. No live analyser or
    // MediaElementSource can interrupt playback when the game loads.
    if (meters.includes(row.track)) {
      fetch('./radio/' + row.track + '.levels.bin', { priority: 'low' })
        .then((r) => r.ok && r.arrayBuffer())
        .then((data) => {
          if (station === row && data) levels = new Uint8Array(data)
        })
        .catch(() => {}) // Existing time-based LED animation still runs.
    }
    status()
  }
  async function request(track) {
    const start = performance.now()
    nextSync = start + (import.meta.env?.MODE === 'vm' ? 30000 : 3000)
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
      if (!track && start >= resumed) nextSync = performance.now() + 4800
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
  // Keep AAC on the native output for the entire session. Routing a playing
  // element into an interrupted Web Audio graph on iOS leaves a moving,
  // silent playhead. Only the short game sounds need an AudioContext.
  function route() {
    const muted = !enabled || !audible || background
    if (audio.muted !== muted) audio.muted = muted
  }
  function duckForDance(level) {
    if (!canDuck || (Math.abs(duck - level) < 0.015 && (level || !duck))) return
    duck = level
    const volume = 1 - level * 0.82
    try {
      audio.volume = volume
      // Some phones control output exclusively with the hardware buttons.
      canDuck = Math.abs(audio.volume - volume) < 0.01
    } catch {
      canDuck = false
    }
  }
  function wake(event) {
    // The sound button handles its own intent. A denied first tap must not
    // trigger both play (pointerdown) and mute (click) for the same touch.
    if (!enabled || background || event?.target?.closest?.('#audio')) return
    route()
    player.wake()
  }
  for (const name of ['pointerdown', 'touchend', 'keydown', 'click'])
    document.addEventListener(name, wake, { capture: true, passive: true })

  function pauseHidden() {
    clearTimeout(pauseTimer)
    pauseTimer = null
    player.tick(false, performance.now())
  }
  function visibility(hidden) {
    if (background === hidden) return
    background = hidden
    muteUntil = 0
    if (hidden) {
      route()
      sleeping = { server: clock.at(performance.now()), wall: Date.now(), head: audio.currentTime }
      // Brief tab switches need no new HTTP range. Silence immediately,
      // then stop streaming if the player stays away.
      if (enabled && !audio.paused && !audio.seeking && audio.readyState >= 3)
        pauseTimer = setTimeout(pauseHidden, 8000)
      else pauseHidden()
      return
    }
    // performance.now() may stop while a phone sleeps. Carry the shared
    // epoch through sleep so an unmute doesn't wait on a cold connection.
    resumed = performance.now()
    clock.reset()
    if (sleeping) {
      const elapsed = Date.now() - sleeping.wall
      if (elapsed >= 0) clock.sample(sleeping.server + elapsed, null, resumed)
      if (pauseTimer != null) {
        // iOS can freeze a muted tab without firing a pause event. Only
        // reuse a decoder that actually advanced during the interruption.
        const lost = phaseError(elapsed / 1000, audio.currentTime - sleeping.head, audio.duration)
        if (audio.paused || !Number.isFinite(lost) || Math.abs(lost) > 0.45) pauseHidden()
        else {
          clearTimeout(pauseTimer)
          pauseTimer = null
        }
      }
      sleeping = null
    }
    route()
    nextSync = 0
    if (enabled && location.protocol.startsWith('http')) {
      player.tick(true, resumed)
      request()
    }
  }
  document.addEventListener('visibilitychange', () => visibility(document.hidden))
  window.addEventListener('pagehide', () => visibility(true))
  const foreground = () => {
    if (!document.hidden) visibility(false)
  }
  window.addEventListener('pageshow', foreground)
  window.addEventListener('focus', foreground)
  window.addEventListener('online', () => {
    if (!enabled || background || !location.protocol.startsWith('http')) return
    player.tick(true, performance.now())
    request()
  })
  document.addEventListener('freeze', () => visibility(true))
  document.addEventListener('resume', foreground)
  return {
    attach(liveSession, changed) {
      session = liveSession
      onPermission = changed
    },
    get blocked() {
      return blocked
    },
    wake,
    prime(soundEnabled) {
      if (!location.protocol.startsWith('http')) return
      enabled = soundEnabled
      audible = true
      route()
      player.tick(enabled && !document.hidden, performance.now())
      if (enabled) player.wake()
      const snapshot = document.querySelector('meta[name="bay-station"]')?.content
      if (snapshot) {
        try {
          const row = JSON.parse(decodeURIComponent(snapshot))
          if (Array.isArray(row.meters)) meters = row.meters
          recordings = row.recordings ?? {}
          const received = performance.getEntriesByType('navigation')[0]?.responseStart || performance.now()
          apply({ ...row, received })
        } catch {
          // Static previews or old HTML can still join via the API below.
        }
      }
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
      pauseHidden()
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
      const ms = performance.now()
      // Keep a healthy decoder warm for a quick off/on, with zero output.
      // A long mute or a paused browser stops streaming.
      if (enabled && !soundEnabled && !audio.paused) muteUntil = ms + 8000
      if (soundEnabled) muteUntil = 0
      enabled = soundEnabled
      audible = inTown
      if (session.radio !== applied) {
        applied = session.radio
        apply(applied)
      }
      if ((inTown || enabled) && !background && location.protocol.startsWith('http') && ms >= nextSync)
        request()
      route()
      if (!background) player.tick(enabled || (ms < muteUntil && !audio.paused), ms)
      duckForDance(dancing || 0)
      return station
        ? {
            track: station.track,
            time: Math.max(0, ((clock.at(ms) || station.started) - station.started) * 0.001),
            energy:
              levels && !audio.muted && !audio.paused && audio.readyState >= 3
                ? (levels[Math.floor(audio.currentTime * 20)] ?? 0) / 255
                : 0,
          }
        : null
    },
  }
}
