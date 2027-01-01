// Decode a reliable, ordered WebSocket stream. Appearance stays cached until
// it changes. Frames with no edits keep still players in the room.
export function peerFrames() {
  const roster = new Map()
  return (data) => {
    if (data.wire !== 2) return data.peers
    if (data.reset) roster.clear()
    for (const slot of data.gone) roster.delete(slot)
    for (const p of data.peers) roster.set(p.slot, p)
    for (const [slot, x, y, z, a, tilt, action, hand, on, sprinting, vy, dance = null, trick] of data.moves) {
      const old = roster.get(slot)
      if (!old) continue
      const motion = Array.isArray(hand)
        ? { look: action, swing: hand[0], dance: hand[1], trick: hand[2] }
        : hand === undefined
          ? { look: action }
          : { punch: action, hand, on: !!on, sprinting: !!sprinting, vy, dance, trick }
      roster.set(slot, { ...old, x, y, z, a, tilt, ...motion })
    }
    return [...roster.values()]
  }
}

// Present a short way behind server time, independent of display refresh rate.
// Network jitter changes how far ahead packets arrive, not the length of a step.
export function motionBuffer(delay = 130) {
  let frames = [],
    offset,
    best,
    lastSample,
    previous = -Infinity
  function clear() {
    frames = []
    offset = best = lastSample = undefined
    previous = -Infinity
  }
  function push(peers, time, arrival = performance.now()) {
    const last = frames.at(-1)
    if (last && time < last.time) clear()
    const diff = arrival - time
    // Follow slow clock drift, without converting an early packet into a
    // one-frame speedup. Re-anchor after a suspended browser resumes.
    if (best === undefined || Math.abs(diff - best) > 1200) offset = best = diff
    else best = Math.min(diff, best + 0.05)
    if (last && time === last.time) frames.pop()
    frames.push({ time, peers, byId: new Map(peers.map((p) => [p.id, p])) })
    if (frames.length > 14) frames.shift()
  }
  function sample(now = performance.now()) {
    if (!frames.length) return []
    const adjustment = Math.max(0, now - (lastSample ?? now)) * 0.015
    offset += Math.max(-adjustment, Math.min(adjustment, best - offset))
    lastSample = now
    const at = (previous = Math.max(previous, now - offset - delay))
    while (frames.length > 1 && frames[1].time <= at) frames.shift()
    const [from, to] = frames
    if (!to || at <= from.time) return from.peers
    // After holding still the server suppresses identical snapshots. Resume
    // from the last stationary point, never sweep across the entire pause.
    const span = Math.min(to.time - from.time, delay * 1.55)
    const u = Math.max(0, 1 - (to.time - at) / span)
    return from.peers.map((p) => {
      const q = to.byId.get(p.id)
      if (!q || q.pet !== p.pet || Math.hypot(q.x - p.x, q.z - p.z) > Math.max(2, span * 0.023)) return p
      const mix = (a, b) => a + (b - a) * u
      const turn = q.a - p.a
      const out = {
        ...p,
        x: mix(p.x, q.x),
        z: mix(p.z, q.z),
        y: mix(p.y, q.y),
        a: p.a + Math.atan2(Math.sin(turn), Math.cos(turn)) * u,
      }
      for (const key of ['tilt', 'look', 'vy'])
        if (Number.isFinite(p[key]) && Number.isFinite(q[key])) out[key] = mix(p[key], q[key])
      if (
        p.trick &&
        p.trick[0] === q.trick?.[0] &&
        p.trick[1] <= q.trick[1] &&
        Math.sign(p.trick[2]) === Math.sign(q.trick[2])
      )
        out.trick = [p.trick[0], mix(p.trick[1], q.trick[1]), mix(p.trick[2], q.trick[2])]
      if (p.dance && q.dance && p.dance[0] <= q.dance[0])
        out.dance = p.dance.map((v, i) => mix(v, q.dance[i]))
      if (p.punch >= q.punch && p.hand === q.hand) out.punch = mix(p.punch, q.punch)
      return out
    })
  }
  return { push, sample, clear }
}
