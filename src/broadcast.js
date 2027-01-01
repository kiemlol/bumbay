import { trackTime } from './station.js'

// Server epochs travel in the station rows. Keep the listener clock monotonic
// between samples, even when the OS changes its time zone or wall clock.
export function stationClock() {
  let offset,
    shortest = Infinity
  return {
    sample(server, sent, received) {
      if (!Number.isFinite(server)) return
      // Unsolicited WS updates do not have a round trip. Bootstrap with the
      // arrival time, then prefer a low-latency HTTP measurement.
      if (sent == null) {
        offset ??= server - received
        return
      }
      const rtt = received - sent
      if (rtt < 0 || rtt > shortest + 65 || (offset != null && rtt > 1800)) return
      shortest = Math.min(shortest, rtt)
      offset = server - (received + sent) / 2
    },
    reset() {
      shortest = Infinity
      offset = undefined
    },
    at(ms) {
      return ms + offset
    },
  }
}

export function phaseError(target, position, duration) {
  const delta = target - position
  return delta - duration * Math.round(delta / duration)
}

// A single native streaming decoder owns the playhead. A seek invalidates
// Safari's byte-range buffer. Never issue another seek in response to its
// own "playing" or "seeked" events, or to each server heartbeat.
export function broadcast(audio, clock, onBlocked = () => {}) {
  audio.loop = true
  audio.preload = 'none'
  let station,
    active = false,
    unlocked = false,
    metadata = false,
    join = true,
    resumeTimer,
    pending
  let offlineError = false,
    stream,
    version,
    local,
    loading,
    warmAt = Infinity
  let nextCheck = 0,
    retry = 0,
    stalled,
    drifting,
    recoverAfter = 0

  // Mobile media engines can report a buffered song yet request a fresh
  // byte range on every seek after suspension. Keep one compressed Blob
  // for that seek. Never swap a healthy, playing decoder mid-song.
  function stageLocal() {
    if (!local || audio.src === local) return
    metadata = false
    audio.preload = 'metadata'
    audio.src = local
  }
  function releaseLocal() {
    loading?.abort()
    loading = undefined
    if (local) URL.revokeObjectURL(local)
    local = undefined
    warmAt = Infinity
  }
  async function prepareLocal() {
    warmAt = Infinity
    const network = globalThis.navigator?.connection
    if (network?.saveData || network?.effectiveType?.endsWith('2g')) return
    const request = new AbortController()
    loading = request
    try {
      const result = await fetch(stream, {
        cache: 'force-cache',
        priority: 'low',
        signal: request.signal,
      })
      if (result.status !== 200 || !result.headers.get('content-type')?.startsWith('audio/')) return
      const file = await result.blob()
      if (request.signal.aborted || !file.size || file.size !== Number(version.split('-')[0])) return
      local = URL.createObjectURL(file)
      if (!active) stageLocal()
    } catch {
      // Missing space, blocked fetches or cancellation leave native streaming intact.
    } finally {
      if (request === loading) loading = undefined
    }
  }

  function cancelResume() {
    clearTimeout(resumeTimer)
    resumeTimer = undefined
  }
  function resume() {
    if (resumeTimer == null) return
    retry = 0
    play(performance.now())
  }

  function position(ms) {
    if (!active || !station || !metadata || !Number.isFinite(audio.duration) || audio.duration <= 0) return
    const target = trackTime(clock.at(ms), station.started, audio.duration)
    if (!Number.isFinite(target) || audio.seeking) return
    const drift = phaseError(target, audio.currentTime, audio.duration)
    if (join) {
      join = false
      // One range for the whole join. In particular, leave WebKit's AAC
      // decoder at its native rate as it fills the buffer after a resume.
      if (Math.abs(drift) > 0.12) audio.currentTime = target
      nextCheck = ms + 10000
      return
    }
    if (ms < nextCheck || audio.paused || audio.readyState < 3) return
    nextCheck = ms + 1500
    // A slightly coarse playhead is normal. Correct only persistent loss of
    // sync or a genuine long underrun. Never chase individual clock samples.
    if (Math.abs(drift) > 2.5) drifting ??= ms
    else drifting = undefined
    const underrun = drift > 2.5 && stalled != null && ms - stalled > 1600
    stalled = undefined
    if (ms >= recoverAfter && (underrun || (drifting != null && ms - drifting >= 9000))) {
      recoverAfter = ms + 30000
      drifting = undefined
      audio.currentTime = target
    }
  }

  function play(ms, gesture = false) {
    if (
      !unlocked ||
      !active ||
      !station ||
      !Number.isFinite(clock.at(ms)) ||
      pending ||
      ms < retry ||
      (!audio.paused && !audio.error)
    )
      return
    if (audio.error) {
      if (globalThis.navigator?.onLine === false) return
      metadata = false
      if (!offlineError && local && audio.src === local) {
        releaseLocal()
        audio.src = stream
      } else audio.load()
      offlineError = false
      join = true
    }
    if (join) {
      position(ms)
      // WebKit can emit playing for the old buffer before the seek has
      // landed. On automatic resume, let the fresh range arrive first.
      // Never postpone a first gesture which grants playback permission.
      if (!gesture && audio.seeking && resumeTimer == null) {
        // A foregrounded page may not have a game frame scheduled yet.
        // Bound the wait even if the browser drops the seeked event.
        resumeTimer = setTimeout(resume, 300)
        retry = ms + 300
        return
      }
    }
    cancelResume()
    retry = ms + 2500
    // A paused/replaced play may reject after its replacement is already
    // audible. Only the current request can ask for another user gesture.
    const attempt = audio.play()
    pending = attempt
    attempt.then(
      () => {
        if (pending === attempt) pending = null
      },
      (e) => {
        if (pending !== attempt) return
        pending = null
        if (e.name === 'NotAllowedError') {
          unlocked = false
          retry = 0
          audio.preload = 'metadata'
          onBlocked()
        }
      }
    )
  }
  audio.addEventListener('seeked', () => {
    if (!audio.seeking) resume()
  })
  audio.addEventListener('error', () => {
    if (!audio.error) return
    // Some WebKit versions block even blob URLs while going offline.
    // Keep the file, retry once connected and only fall back to the
    // network if the decoder rejects it while online.
    offlineError = globalThis.navigator?.onLine === false
    if (!offlineError && (!local || audio.src !== local)) return
    pending = undefined
    retry = 0
    play(performance.now())
  })
  audio.addEventListener('loadedmetadata', () => {
    metadata = true
    // With autoplay blocked the clock keeps moving while the element is
    // paused. Wait for the tap to choose the byte range exactly once.
    if (join && !audio.paused) position(performance.now())
  })
  audio.addEventListener('waiting', () => {
    if (active && !join && !audio.seeking) stalled ??= performance.now()
  })
  audio.addEventListener('playing', () => {
    // A short wait that already ended must not arm a seek when a later
    // frame is delayed by shader compilation or a room transition.
    if (stalled != null && performance.now() - stalled < 1600) stalled = undefined
  })
  return {
    tune(row, recordingVersion) {
      releaseLocal()
      station = row
      offlineError = false
      version = recordingVersion
      metadata = false
      cancelResume()
      join = true
      pending = stalled = drifting = undefined
      retry = recoverAfter = 0
      stream = './radio/' + row.track + '.m4a' + (version ? '?v=' + encodeURIComponent(version) : '')
      audio.src = stream
      if (version) warmAt = performance.now() + 4500
      play(performance.now())
    },
    // Try once on arrival, then only in a real gesture if playback was denied.
    wake() {
      if (resumeTimer != null && unlocked) return
      if (audio.paused && !audio.error) {
        retry = 0
        pending = null
      }
      if (active && audio.preload !== 'auto') audio.preload = 'auto'
      unlocked = true
      play(performance.now(), true)
    },
    tick(live, ms) {
      if (active !== live) {
        active = live
        audio.preload = live ? 'auto' : 'none'
        join = true
        cancelResume()
        retry = 0
        pending = stalled = drifting = undefined
        if (!live) {
          audio.pause()
          stageLocal()
        }
      }
      if (!active || !station) return
      if (audio.paused || audio.error) play(ms)
      else {
        position(ms)
        if (ms >= warmAt && !join && !audio.muted && !audio.seeking && audio.readyState >= 3) prepareLocal()
      }
    },
  }
}
