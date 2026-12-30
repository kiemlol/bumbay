import { dancers, danceMixer } from './dance-sound.js'
// Brief synthesized Foley. All sound is gated by the sound toggle and a user gesture.
let ctx,
  enabled = true
const last = {}
const mix = danceMixer()
export function soundOn(v) {
  enabled = v
  if (!enabled) mix.stop()
}
export function unlock() {
  if (!enabled || !window.AudioContext) return
  try {
    ctx ??= new AudioContext({ latencyHint: 'playback' })
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => {})
  } catch {
    // Audio may be unavailable in a suspended web view. Keep input usable.
  }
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
  if (ctx && enabled) warmSample('dance.m4a', ctx)
}
function warmSample(name, context) {
  if (samples.has(name) || performance.now() < (retry.get(name) || 0)) return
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

export function danceAudio(move, paused = false, listener, peers, zone, yaw = 0) {
  if (!enabled || paused || ctx?.state !== 'running') {
    mix.stop()
    return 0
  }
  const voices = dancers(move, listener, peers, zone, yaw)
  if (!voices.length) {
    mix.stop()
    return 0
  }
  prepareDance()
  const buf = samples.get('dance.m4a')
  return buf ? mix.mix(ctx, buf, voices) : 0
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

// The speaker is a selector only. The track has no spatial panner. Its
// master level is baked into the stream for consistent iOS playback.
export function connectMusic(element) {
  if (!ctx) return
  try {
    const source = ctx.createMediaElementSource(element),
      gain = ctx.createGain(),
      analyser = ctx.createAnalyser()
    analyser.fftSize = 256
    analyser.smoothingTimeConstant = 0.67
    const bins = new Uint8Array(analyser.frequencyBinCount)
    // The room gate is independent from dance ducking. Keeping it after
    // the analyser also avoids changing the stream or triggering a new seek.
    const gate = ctx.createGain()
    let open = !element.muted && !element.paused
    gate.gain.value = open ? 1 : 0
    source.connect(analyser).connect(gain).connect(gate).connect(ctx.destination)
    // The gain node now owns room muting, even when the first gesture
    // occurred while the native element was muted in another area.
    element.muted = false
    let low = 0
    return {
      listen(on) {
        if (open === on) return
        open = on
        gate.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, on ? 0.05 : 0.022)
      },
      duck(level) {
        if (Math.abs(low - level) < 0.015 && (level || !low)) return
        gain.gain.setTargetAtTime(1 - level * 0.82, ctx.currentTime, level > low ? 0.07 : 0.24)
        low = level
      },
      energy() {
        analyser.getByteFrequencyData(bins)
        return Math.max(0, Math.min(1, ((bins[0] + bins[1] + bins[2]) / 3 - 85) / 125))
      },
    }
  } catch {
    // Some in-app browsers only expose native media playback.
    return {
      listen(on) {
        element.muted = !on
      },
      duck(level) {
        if (element.volume !== 1 - level * 0.82) element.volume = 1 - level * 0.82
      },
      energy: () => 0,
    }
  }
}
