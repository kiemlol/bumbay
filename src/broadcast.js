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
  audio.preservesPitch = true
  let station,
    active = false,
    unlocked = false,
    metadata = false,
    join = true,
    pending = false
  let nextCheck = 0,
    retry = 0,
    stalled,
    recoverAfter = 0
  function speed(rate) {
    if (Math.abs(audio.playbackRate - rate) > 0.0005) audio.playbackRate = rate
  }
  function position(ms) {
    if (!active || !station || !metadata || !Number.isFinite(audio.duration) || audio.duration <= 0) return
    const target = trackTime(clock.at(ms), station.started, audio.duration)
    if (!Number.isFinite(target)) return
    if (join) {
      if (audio.seeking) return
      join = false
      // Seek once for a new track, a late arrival or a sleeping phone.
      // A room change never interrupts the decoder or takes this path.
      if (Math.abs(target - audio.currentTime) > 0.055) audio.currentTime = target
      nextCheck = ms + 1800
      return
    }
    if (ms < nextCheck || audio.paused || audio.seeking || audio.readyState < 3) return
    nextCheck = ms + 1200
    const drift = phaseError(target, audio.currentTime, audio.duration)
    // Only skip *forward* after a real, sustained underrun. A seek creates
    // its own waiting event, so disarm recovery across the entire refill.
    if (drift > 2.5 && ms >= recoverAfter && stalled != null && ms - stalled > 1600) {
      recoverAfter = ms + 30000
      speed(1)
      audio.currentTime = target
    } else {
      // Coarse media times on phones vary even during perfect playback.
      // Small corrections preserve pitch and cannot repeat a beat.
      speed(Math.abs(drift) < 0.14 ? 1 : 1 + Math.sign(drift) * (Math.abs(drift) < 0.55 ? 0.008 : 0.022))
    }
    stalled = undefined
  }
  function play(ms) {
    if (
      !unlocked ||
      !active ||
      !station ||
      !Number.isFinite(clock.at(ms)) ||
      pending ||
      ms < retry ||
      !audio.paused
    )
      return
    if (audio.error) {
      metadata = false
      audio.load()
      join = true
    }
    if (join) position(ms)
    retry = ms + 2500
    pending = true
    audio
      .play()
      .catch((e) => {
        if (e.name === 'NotAllowedError') {
          unlocked = false
          retry = 0
          onBlocked()
        }
      })
      .finally(() => {
        pending = false
      })
  }
  audio.addEventListener('loadedmetadata', () => {
    metadata = true
    if (join) position(performance.now())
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
      join = true
      stalled = undefined
      retry = recoverAfter = 0
      speed(1)
      audio.src = './radio/' + row.track + '.m4a'
      play(performance.now())
    },
    // Try once on arrival, then only in a real gesture if playback was
    // denied. The browser can still buffer the live position while paused.
    wake() {
      if (!unlocked) {
        retry = 0
        if (audio.paused && station && metadata && audio.duration > 0) {
          // A tap immediately after preloading should not throw away the
          // new range for a fraction of a second of drift.
          const target = trackTime(clock.at(performance.now()), station.started, audio.duration)
          if (Math.abs(phaseError(target, audio.currentTime, audio.duration)) > 0.25) join = true
        }
      }
      unlocked = true
      play(performance.now())
    },
    tick(live, ms) {
      if (active !== live) {
        active = live
        audio.preload = live ? 'auto' : 'none'
        join = true
        retry = 0
        stalled = undefined
        speed(1)
        if (!live) audio.pause()
      }
      if (!active || !station) return
      if (audio.paused) play(ms)
      else position(ms)
    },
  }
}
