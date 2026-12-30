import * as T from 'three'
const colors = [0xffe842, 0xff7b20, 0xffffff, 0xff3a53, 0x11d5ff]
export function fx(scene) {
  const blocks = new T.InstancedMesh(new T.SphereGeometry(1, 6, 5), new T.MeshBasicMaterial(), 340)
  scene.add(blocks)
  blocks.frustumCulled = false
  blocks.count = 0
  const scratch = new T.Object3D(),
    c = new T.Color(),
    active = []
  let shake = 0
  function burst({ type, x, z, y }) {
    const liquid = type === 'splash',
      big = type === 'explode' || type === 'goal',
      dust = type === 'jump' || type === 'dash'
    if (type === 'hit' || type === 'explode') shake = type === 'hit' ? 0.118 : 0.26
    if (!liquid && !big && !dust && !['hit', 'grab', 'infect'].includes(type)) return
    for (let i = 0; i < (big ? 43 : dust ? 7 : 18); i++) {
      const a = Math.random() * Math.PI * 2,
        speed = (1 + Math.random() * 5) * (dust ? 0.45 : 1)
      const life = (0.4 + Math.random() * 0.24) * (big ? 1.7 : dust ? 0.54 : 1)
      const color = dust
        ? 0xfff9e9
        : liquid
          ? i % 2
            ? 0xffffff
            : 0x68faff
          : type === 'infect'
            ? 0xbbff44
            : colors[i % (big ? 5 : 3)]
      active.push({
        x,
        y: y + (dust ? 0 : 1),
        z,
        vx: speed * Math.sin(a),
        vz: speed * Math.cos(a),
        vy: Math.random() * (dust ? 2 : 7) + (big ? 4 : 1),
        color,
        life,
        max: life,
        size: 0.063 + Math.random() * 0.094,
      })
    }
  }
  return {
    burst,
    reset() {
      active.length = 0
      shake = 0
    },
    update(dt, camera) {
      shake *= Math.exp(-dt * 16)
      if (shake > 0.005) {
        camera.position.x += (Math.random() - 0.5) * shake
        camera.position.y += (Math.random() - 0.5) * shake
      }
      for (let i = active.length - 1; i >= 0; i--) {
        const p = active[i]
        p.vy -= dt * 19
        p.life -= dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        p.z += p.vz * dt
        if (p.life <= 0 || p.y < -1 || i >= 340) active.splice(i, 1)
      }
      blocks.count = active.length
      active.forEach((p, i) => {
        scratch.position.set(p.x, p.y, p.z)
        scratch.rotation.set(p.life * 7, p.max, p.vx)
        scratch.scale.set(0.69, 1.44, 0.64).multiplyScalar(p.size * Math.min(1, (3 * p.life) / p.max))
        scratch.updateMatrix()
        blocks.setMatrixAt(i, scratch.matrix)
        blocks.setColorAt(i, c.set(p.color))
      })
      blocks.instanceMatrix.needsUpdate = true
      if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true
    },
  }
}
// Brief synthesized Foley. All sound is gated by the sound toggle and a user gesture.
let ctx,
  prepared,
  enabled = true
const last = {}
const clips = ['cards.wav', 'dance.m4a']
export function soundOn(v) {
  enabled = v
  if (!enabled) stopDance()
  // Construct the audio graph during startup. Only publish it to sound()
  // from a gesture, including Safari's first tap after an interruption.
  if (enabled && !ctx && !prepared && window.AudioContext) {
    try {
      prepared = new AudioContext()
      // Decode during scene preparation so even a first tap on Dance starts on beat.
      for (const name of clips) warmSample(name, prepared)
    } catch {}
  }
}
export function unlock() {
  if (!enabled || !window.AudioContext) return
  try {
    ctx ??= prepared ?? new AudioContext()
    for (const name of clips) warmSample(name, ctx)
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
function warmSample(name, context) {
  if (samples.has(name)) return
  samples.set(name, null)
  fetch((name === 'cards.wav' ? './sound/' : './radio/') + name)
    .then((r) => {
      if (!r.ok) throw Error('Audio unavailable')
      return r.arrayBuffer()
    })
    .then((data) => context.decodeAudioData(data))
    .then((buf) => samples.set(name, buf))
    .catch(() => samples.delete(name))
}
export function paperSound(kind = 'deal', level = 1) {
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

let dancer
function stopDance() {
  if (!dancer) return
  const now = ctx.currentTime
  dancer.volume.gain.setTargetAtTime(0, now, 0.028)
  dancer.source.stop(now + 0.15)
  dancer = null
}
// Seek once on late decode or resume. Never restart on frame-time jitter.
export function danceAudio(move, paused = false) {
  const buf = samples.get('dance.m4a')
  if (
    !enabled ||
    paused ||
    !buf ||
    !move ||
    move.stopping ||
    move.age >= buf.duration ||
    ctx?.state !== 'running'
  ) {
    stopDance()
    return false
  }
  const now = ctx.currentTime
  if (!dancer || dancer.move !== move) {
    stopDance()
    const source = ctx.createBufferSource(),
      volume = ctx.createGain()
    source.buffer = buf
    source.connect(volume).connect(ctx.destination)
    volume.gain.value = 0
    volume.gain.setTargetAtTime(0.76, now, 0.02)
    source.start(now, move.age)
    dancer = { move, volume, source }
  }
  return true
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
    source.connect(analyser).connect(gain).connect(ctx.destination)
    let low = false
    return {
      duck(on) {
        if (low === on) return
        low = on
        gain.gain.setTargetAtTime(on ? 0.18 : 1, ctx.currentTime, on ? 0.07 : 0.24)
      },
      energy() {
        analyser.getByteFrequencyData(bins)
        return Math.max(0, Math.min(1, ((bins[0] + bins[1] + bins[2]) / 3 - 85) / 125))
      },
    }
  } catch {
    // Some in-app browsers only expose native media playback.
    return {
      duck(on) {
        element.volume = on ? 0.18 : 1
      },
      energy: () => 0,
    }
  }
}
