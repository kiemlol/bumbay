import { dancers, danceMixer } from './dance-sound.js'
// Brief synthesized Foley. All sound is gated by the sound toggle and a user gesture.
let ctx,
  enabled = true
const last = {}
const mix = danceMixer()
function stopDance() {
  mix.stop()
  stopFallback()
}
export function soundOn(v) {
  enabled = v
  if (!enabled) stopDance()
}
function resume() {
  if (!enabled || globalThis.document?.hidden || !ctx) return
  if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {})
}
export function unlock() {
  if (!enabled || globalThis.document?.hidden) return
  if (!ctx || ctx.state === 'closed') {
    // Request the media session category on iOS for Web Audio effects too.
    try {
      const session = window.navigator?.audioSession
      if (session?.type === 'auto') session.type = 'playback'
    } catch {}
    const Context = window.AudioContext || window.webkitAudioContext
    if (!Context) return
    try {
      ctx = new Context({ latencyHint: 'interactive' })
      ctx.addEventListener?.('statechange', () => {
        if (ctx.state !== 'running') mix.stop()
      })
    } catch {
      return
    }
  }
  resume()
}
export function audioVisibility() {
  if (document.hidden) stopDance()
  else resume()
}
const cues = {
  bell: [925, 882, 1.47, 0.09],
  click: [410, 673, 0.072, 0.052],
  hit: [134, 34, 0.141, 0.32],
  goal: [442, 1100, 0.275, 0.091],
  jump: [172, 530, 0.139, 0.053],
  grab: [252, 94, 0.16, 0.08],
  explode: [155, 23, 0.38, 0.28],
  splash: [601, 91, 0.31, 0.19],
  dash: [328, 79, 0.153, 0.08],
  miss: [253, 68, 0.088, 0.04],
  bite: [611, 1260, 0.164, 0.08],
  infect: [313, 66, 0.311, 0.15],
  count: [552, 338, 0.12, 0.064],
  go: [764, 1075, 0.24, 0.071],
}
export function sound(type) {
  if (!enabled || !ctx || !cues[type]) return
  const t = ctx.currentTime
  if (last[type] && t - last[type] < 0.08) return
  last[type] = t
  const [start, end, dur, v] = cues[type]
  const osc = ctx.createOscillator(),
    volume = ctx.createGain()
  osc.type = ['hit', 'explode', 'miss'].includes(type) ? 'triangle' : 'sine'
  osc.frequency.setValueAtTime(start, t)
  osc.frequency.exponentialRampToValueAtTime(end, t + dur)
  volume.gain.setValueAtTime(0.0001, t)
  volume.gain.exponentialRampToValueAtTime(v, t + 0.009)
  volume.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(volume)
  volume.connect(ctx.destination)
  osc.start()
  osc.stop(t + dur)
  if (['hit', 'splash', 'explode', 'dash'].includes(type)) {
    const noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate)
    const a = noise.getChannelData(0)
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
    const src = ctx.createBufferSource(),
      lp = ctx.createBiquadFilter()
    src.buffer = noise
    lp.frequency.value = type === 'splash' ? 3600 : 1450
    src.connect(lp)
    lp.connect(volume)
    src.start()
  }
}

// A small mono sheet keeps all the tactile table sounds in one cached request.
const samples = new Map()
const retry = new Map()
export function prepareCards() {
  if (ctx && enabled) warmSample('cards.wav', ctx)
}
export function prepareDance() {
  if (!enabled || samples.has('dance.m4a') || performance.now() < (retry.get('dance.m4a') || 0)) return
  // Offline decoding needs no speaker permission. The buffer can be played
  // by the live context on the very first dance tap, even with no station.
  let decoder = ctx
  if (!decoder) {
    const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext
    if (!Offline) return
    try {
      decoder = new Offline(2, 1, 44100)
    } catch {
      return
    }
  }
  warmSample('dance.m4a', decoder)
}
function warmSample(name, context) {
  if (samples.has(name) || performance.now() < (retry.get(name) || 0)) return
  retry.delete(name)
  samples.set(name, null)
  fetch((name === 'cards.wav' ? './sound/' : './radio/') + name)
    .then((r) => {
      if (!r.ok) throw Error('Audio unavailable')
      return r.arrayBuffer()
    })
    .then((data) => context.decodeAudioData(data))
    .then((buf) => samples.set(name, buf))
    .catch(() => {
      samples.delete(name)
      retry.set(name, performance.now() + 5000)
    })
}
export function paperSound(kind = 'deal', level = 1) {
  prepareCards()
  const buf = samples.get('cards.wav')
  if (!buf || !enabled || ctx?.state !== 'running' || document.hidden) return
  const now = ctx.currentTime
  if (now - (last[kind] ?? -1) < (kind === 'deal' ? 0.052 : 0.068)) return
  last[kind] = now
  const [offset, duration, volume, speed] = {
    shuffle: [1.44, 1.44, 0.32, 1.23],
    pick: [2.95, 0.25, 0.28, 1.26],
    deal: [Math.random() < 0.5 ? 0.72 : 0.36, 0.26, 0.18, 1.24],
    draw: [0.004, 0.31, 0.28, 1.01],
    throw: [2.89, 0.38, 0.33, 1.28],
    felt: [1.08, 0.24, 0.46, 0.84],
  }[kind]
  const src = ctx.createBufferSource(),
    gain = ctx.createGain()
  src.buffer = buf
  src.playbackRate.value = speed * (0.93 + Math.random() * 0.14)
  gain.gain.value = volume * level
  src.connect(gain).connect(ctx.destination)
  src.start(now, offset, duration)
}

// Only used if the device cannot run Web Audio or decode the clip. This
// player is owned by one local move, never by the shared broadcast clock.
let fallback, fallbackMove, failedMove
function stopFallback() {
  if (!fallbackMove) return
  fallback.pause()
  fallbackMove = null
}
function localFallback(move) {
  if (!move || move.stopping || move === failedMove || typeof Audio === 'undefined') {
    stopFallback()
    return 0
  }
  if (fallbackMove !== move) {
    fallback ??= new Audio('./radio/dance.m4a')
    fallback.currentTime = move.age
    fallbackMove = move
    fallback.play().catch(() => {
      if (move === fallbackMove) {
        failedMove = move
        stopFallback()
      }
    })
  }
  return fallback.paused ? 0 : 1
}
export function danceAudio(move, paused = false, listener, peers, zone, yaw = 0) {
  if (!enabled || paused) {
    stopDance()
    return 0
  }
  const voices = dancers(move, listener, peers, zone, yaw)
  if (!voices.length) {
    stopDance()
    return 0
  }
  if (ctx) prepareDance()
  const buf = samples.get('dance.m4a')
  if (ctx?.state !== 'running' || !buf) {
    mix.stop()
    // A buffer in flight will enter on the matching step, not compete
    // with a second request. Interrupted contexts can use native output.
    if (ctx?.state !== 'running' || fallbackMove || retry.has('dance.m4a')) return localFallback(move)
    return 0
  }
  stopFallback()
  return mix.mix(ctx, buf, voices)
}

// Loop a short train of filtered exhaust pulses. Ramp pitch continuously
// with road speed and retire the source on dismount, mute or loss of focus.
let engine
export function motor(bike) {
  if (!ctx) return
  const t = ctx.currentTime
  if (!bike || !enabled) {
    if (engine) {
      engine.gain.gain.setTargetAtTime(0, t, 0.028)
      engine.source.stop(t + 0.16)
      engine = null
    }
    return
  }
  if (!engine) {
    const source = ctx.createBufferSource(),
      gain = ctx.createGain()
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    let breath = 0
    for (let i = 0; i < data.length; i++) {
      const phase = ((i / ctx.sampleRate) * 22) % 1
      breath = 0.79 * breath + 0.21 * (Math.random() * 2 - 1)
      data[i] = Math.exp(-phase * 5) * (0.64 * Math.sin(phase * 22) + 0.5 * breath)
    }
    source.buffer = buffer
    source.loop = true
    const filter = ctx.createBiquadFilter()
    filter.frequency.value = 675
    gain.gain.value = 0
    source.connect(filter).connect(gain).connect(ctx.destination)
    source.start()
    engine = { gain, source }
  }
  const revs = Math.min(1, Math.abs(bike.speed) / 18)
  engine.source.playbackRate.setTargetAtTime(0.84 + 1.93 * revs, t, 0.12)
  engine.gain.gain.setTargetAtTime(0.066 + 0.145 * revs, t, 0.064)
}
