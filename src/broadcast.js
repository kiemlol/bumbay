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
    resuming = false,
    pending
  let nextCheck = 0,
    retry = 0,
    stalled,
    drifting,
    recoverAfter = 0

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
      metadata = false
      audio.load()
      join = true
    }
    if (join) {
      position(ms)
      // WebKit can emit playing for the old buffer before the seek has
      // landed. On automatic resume, let the fresh range arrive first.
      // Never postpone a first gesture which grants playback permission.
      if (!gesture && audio.seeking && !resuming) {
        resuming = true
        retry = ms + 1800
        return
      }
    }
    resuming = false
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
    if (!resuming || audio.seeking) return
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
    tune(row) {
      station = row
      metadata = false
      resuming = false
      join = true
      pending = stalled = drifting = undefined
      retry = recoverAfter = 0
      audio.src = './radio/' + row.track + '.m4a'
      play(performance.now())
    },
    // Try once on arrival, then only in a real gesture if playback was denied.
    wake() {
      if (resuming && unlocked) return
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
        resuming = false
        retry = 0
        pending = stalled = drifting = undefined
        if (!live) audio.pause()
      }
      if (!active || !station) return
      if (audio.paused || audio.error) play(ms)
      else position(ms)
    },
  }
}
