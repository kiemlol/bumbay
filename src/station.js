// Shared geometry for routing, the town model and the server's interaction check.
// Local +Z is the driver face. The river is north of this square (-Z).
export const speaker = { x: -13.62, z: 25, yaw: Math.PI, width: 1.6, height: 3.331, depth: 1.37 }
export const tracks = Object.freeze({
  christmas: 'Christmas remix',
  chill: 'List nhạc chill',
})
export function nearSpeaker(p) {
  return p?.zone === 'port' && Math.hypot(p.x - speaker.x, p.z - speaker.z) <= 4.6 && Math.abs(p.y) < 2.5
}
export function trackTime(now, started, duration) {
  return duration > 0 && Number.isFinite(duration) ? (Math.max(0, now - started) * 0.001) % duration : 0
}
