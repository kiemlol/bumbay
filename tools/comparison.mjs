// Reproduce the plaza burst from the film. Sample the visible rig at 90 Hz
// to see the hand at impact and the time spent down, without camera changes.
import { harness } from './headless.mjs'
import { Vector3 } from 'three'
const { physics, draw, Plaza, dt } = await harness(process.argv[2])
const order = [3, 0, 1, 2]
const version = process.argv[2] ? 'V7' : 'V8'
const rounded = (x) => +x.toFixed(4)
const p = new Plaza()
Object.assign(p.hero, { x: -1.82, z: 4.35, a: -1.92 })
const hits = []
const v = new Vector3()
let started,
  returned,
  down = 0,
  last = 0,
  pose,
  range = []
for (let i = 0; i < 405; i++) {
  p.step({ tap: [30, 60, 90].includes(i) }, dt)
  physics.step(p, order)
  const f = p.friends[0],
    h = p.hero
  const a = draw(h, 3, p.time),
    b = draw(f, 0, p.time)
  if (i >= 30 && i < 60) range.push(a.parts.Pelvis.rotation.y)
  if (p.sound === 'hit') {
    const paw = a.parts['Paw' + h.hand].getWorldPosition(v)
    const hit = f.contacts.find((c) => c.type === 'punch')
    const contact = f.rigContacts.find((c) => c.name === hit.part)
    hits.push({
      tick: i,
      hand: h.hand,
      part: hit.part,
      gap: contact ? rounded(paw.distanceTo(contact) - contact.r - 0.19) : null,
    })
    if (f.tumble) started = i
  }
  p.sound = null
  if (started != null) {
    const up = new Vector3(0, 1, 0).applyQuaternion(b.pivot.quaternion).y
    if (up < 0.5) {
      down++
      last = i
    }
    if (f.tumble?.pose) pose = f.tumble.pose
    if (!f.tumble && returned == null) returned = i
  }
}
const speed = []
for (const x of [0.35, 1]) {
  const g = new Plaza()
  Object.assign(g.hero, { x: -5, z: 9, a: Math.PI / 2 })
  for (let j = 0; j < 65; j++) g.step({ x }, dt)
  speed.push(rounded(g.hero.vx))
}
physics.clear()
console.log(
  JSON.stringify({
    version,
    hits,
    speed,
    hipRangeDeg: rounded(((Math.max(...range) - Math.min(...range)) * 180) / Math.PI),
    downOver60Deg: rounded(down * dt),
    endDown: rounded((last - started) * dt),
    tumbleDuration: rounded((returned - started) * dt),
    pose,
  })
)
