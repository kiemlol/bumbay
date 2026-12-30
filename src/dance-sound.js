// Distances in world metres. Volume is anchored at the listener's pet,
// independently of camera zoom, frustum culling and phone/portrait framing.
const near = 2.5,
  far = 21
export function audibility(distance) {
  if (!(distance < far)) return 0
  const u = Math.max(0, (distance - near) / (far - near))
  return ((1 - u) ** 2 * (1 + 2 * u)) / (1 + u * 1.4)
}

export function dancers(move, listener, peers, zone, yaw) {
  const voices = []
  if (move && !move.stopping) voices.push({ id: null, move, age: move.age, gain: 1, pan: 0 })
  if (!listener || !peers?.length) return voices
  for (const p of peers) {
    if (!p.id || p.zone !== zone || !p.dance || !p.dance[1]) continue
    const dx = p.x - listener.x,
      dz = p.z - listener.z
    const distance = Math.hypot(dx, (p.y ?? 0) - (listener.y ?? 0), dz)
    const gain = audibility(distance) * p.dance[1]
    if (!gain) continue
    const pan = (0.8 * (dx * Math.cos(yaw) - dz * Math.sin(yaw))) / Math.max(2.5, distance)
    voices.push({
      id: p.id,
      age: p.dance[0],
      gain: gain * (voices.length && voices[0].id === null ? 0.35 : 0.9),
      pan,
    })
  }
  // Bound the mix even in a full 40-player plaza. The local dance always
  // wins a slot, and identical clips never sum to a wall of sound.
  if (voices.length > 1) voices.sort((a, b) => b.gain - a.gain)
  if (voices.length > 3) voices.length = 3
  return voices
}

export function danceMixer() {
  const playing = new Map()
  function fade(id, voice) {
    const now = voice.context.currentTime
    voice.volume.gain.setTargetAtTime(0, now, 0.028)
    voice.source.stop(now + 0.15)
    playing.delete(id)
  }
  function stop() {
    for (const [id, voice] of playing) fade(id, voice)
  }
  function mix(context, buffer, voices) {
    const now = context.currentTime
    for (const [id, voice] of playing) {
      const next = voices.find((v) => v.id === id)
      if (!next || next.age >= buffer.duration || next.move !== voice.move || next.age + 0.12 < voice.age)
        fade(id, voice)
    }
    let total = 0
    for (const v of voices) if (v.age < buffer.duration) total += v.gain
    for (const v of voices) {
      if (!(v.age >= 0 && v.age < buffer.duration)) continue
      let voice = playing.get(v.id)
      if (!voice) {
        const source = context.createBufferSource()
        const volume = context.createGain()
        const pan = v.id && context.createStereoPanner?.()
        source.buffer = buffer
        source.connect(volume)
        if (pan) volume.connect(pan).connect(context.destination)
        else volume.connect(context.destination)
        volume.gain.value = 0
        // Enter mid-step on late decode, or when walking into earshot.
        source.start(now, v.age)
        voice = { context, move: v.move, source, volume, pan, level: 0, side: 0 }
        playing.set(v.id, voice)
      }
      voice.age = v.age
      const level = (0.76 * v.gain) / Math.max(1, total)
      if (Math.abs(voice.level - level) > 0.002) {
        voice.level = level
        voice.volume.gain.setTargetAtTime(level, now, 0.045)
      }
      if (voice.pan && Math.abs(voice.side - v.pan) > 0.012) {
        voice.side = v.pan
        voice.pan.pan.setTargetAtTime(v.pan, now, 0.06)
      }
    }
    return Math.min(1, total)
  }
  return { mix, stop }
}
