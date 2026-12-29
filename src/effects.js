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
export function soundOn(v) {
  enabled = v
  // Construct the audio graph during startup. Only publish it to sound()
  // from a gesture, including Safari's first tap after an interruption.
  if (enabled && !ctx && !prepared && window.AudioContext) {
    try {
      prepared = new AudioContext()
    } catch {}
  }
}
export function unlock() {
  if (!enabled || !window.AudioContext) return
  try {
    ctx ??= prepared ?? new AudioContext()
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

// Reuse one dry noise buffer. A fast high-frequency rub reads as a
// shuffle, the shorter low pass as the card tapping the felt.
let paperNoise
export function paperSound(impact = false) {
  if (!enabled || !ctx || ctx.state !== 'running') return
  const now = ctx.currentTime,
    id = impact ? 'felt' : 'paper'
  if (now - (last[id] ?? -1) < 0.066) return
  last[id] = now
  if (!paperNoise) {
    paperNoise = ctx.createBuffer(1, Math.ceil(0.16 * ctx.sampleRate), ctx.sampleRate)
    const data = paperNoise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  const source = ctx.createBufferSource(),
    gain = ctx.createGain(),
    filter = ctx.createBiquadFilter()
  source.buffer = paperNoise
  const duration = impact ? 0.061 : 0.116
  source.playbackRate.value = 0.9 + Math.random() * 0.16
  filter.type = impact ? 'lowpass' : 'bandpass'
  filter.frequency.setValueAtTime(impact ? 2000 : 5300, now)
  filter.frequency.exponentialRampToValueAtTime(impact ? 220 : 1580, now + duration)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.linearRampToValueAtTime(impact ? 0.29 : 0.074, now + (impact ? 0.003 : 0.019))
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  source.connect(filter).connect(gain).connect(ctx.destination)
  source.start(now)
  source.stop(now + duration)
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
