// Resolve an attack against this lobby's own poses. Clients can request
// a target but cannot choose a victim's impulse, combo or fall duration.
export function readTrick(input) {
  if (!Array.isArray(input) || input.length !== 3 || !input.every(Number.isFinite)) return null
  const [kind, t, k] = input
  if (kind === 1 && t >= 0 && t < 86400 && (k === -1 || (k >= 0 && k <= 2.1)))
    return [1, +t.toFixed(3), +k.toFixed(3)]
  if (kind === 2 && t >= 0 && t < 1.35 && (k === 1 || k === -1)) return [2, +t.toFixed(3), k]
  return null
}
function free(p) {
  return p?.roam && !p.mode && !p.sleeping && p.zone !== 'away' && p.trick?.[0] !== 1
}
export function spar(c, data, clients, now) {
  const a = c.pose
  if (!free(a)) return
  const phase = a.punch ?? Math.abs(a.swing)
  const hand = a.hand ?? Math.sign(a.swing)
  if (
    phase > 0 &&
    (hand !== c.hand || phase > c.phase + 0.28 || !c.phase) &&
    (!c.swings || now - c.swung >= 340)
  ) {
    c.swings = c.swings && now - c.swung < 910 && hand !== c.hand ? Math.min(4, c.swings + 1) : 1
    c.swung = now
    c.hand = hand
  }
  c.phase = phase
  const hit = data.strike
  if (!Array.isArray(hit) || hit.length !== 3 || !Number.isSafeInteger(hit[0]) || typeof hit[1] !== 'string')
    return
  const [id, target, keep] = hit
  if (id === c.lastStrike || now - c.lastContact < 345) return
  const kick = a.trick?.[0] === 2
  if (kick) {
    if (c.swings !== 4 || now - c.swung > 1190 || a.trick[1] < 0.2 || a.trick[1] > 0.55) return
  } else if (!phase || phase > 0.56 || c.usedSwing === c.swung || now - c.swung > 620) return
  let other
  for (const peer of clients.values())
    if (peer.pose?.id === target && peer.pose.zone === a.zone && peer.user !== c.user) {
      other = peer
      break
    }
  const b = other?.pose
  if (!free(b) || now - other.updated > 6500 || now - other.lastHurt < 165) return
  const dx = b.x - a.x,
    dz = b.z - a.z
  const d = Math.hypot(dx, dz)
  if (
    d > 2.55 ||
    Math.abs(a.y - b.y) > (kick ? 2 : 1.48) ||
    dx * Math.sin(a.a) + dz * Math.cos(a.a) < d * 0.36
  )
    return
  c.lastStrike = id
  c.lastContact = now
  c.usedSwing = c.swung
  if (kick) c.swings = 0
  other.lastHurt = now
  const chain = other.aggressor === c.id && now - other.lastBump < 720 ? (other.combo % 3) + 1 : 1
  other.aggressor = c.id
  other.lastBump = now
  other.combo = chain
  const power = kick ? 4 : chain === 3 && keep === true && c.swings === 3 ? 2.5 : chain
  other.blow = {
    id: other.slot + '-' + now,
    zone: a.zone,
    angle: Math.atan2(dx, dz),
    hand: kick ? a.trick[2] : hand,
    power,
  }
  other.pose.blow = other.blow
  other.style += ':' + other.blow.id
  other.notify = true
}
