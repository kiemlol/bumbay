// Repeat a left and a right turn in open space without hitting another pet.
// Measure the displayed body at the simulation rate. The render loop can
// interpolate these poses additionally between updates.
import assert from 'node:assert/strict'
import { Vector3, Quaternion } from 'three'
import { harness } from './headless.mjs'
const { Plaza, physics, draw, dt } = await harness(process.argv[2] || '.')
const round = (a) => +a.toFixed(4)
const deg = 180 / Math.PI
const tilt = (q) => deg * Math.acos(Math.min(1, Math.max(-1, new Vector3(0, 1, 0).applyQuaternion(q).y)))
for (const id of [3, 0, 1, 2]) {
  const ids = [id, ...[0, 1, 2, 3].filter((x) => x !== id)]
  for (const arc of [-45, 45, -90, 90, -135, 135, 180]) {
    const g = new Plaza()
    const f = g.hero
    Object.assign(f, { x: -19, z: 6, a: Math.PI / 2 })
    const face = new Quaternion(),
      body = new Quaternion(),
      old = new Quaternion(),
      paw = new Vector3(),
      previous = new Vector3()
    const turn = arc / deg
    const row = { id, arc }
    let step = 0,
      lean = 0,
      head = 0,
      pawStep = 0,
      lastTurn = 0,
      residual = 0,
      stop = 0,
      maxlag = 0
    for (let j = -45; j < 218; j++) {
      const input = j < 0 ? {} : j < 60 ? { x: 1 } : j < 108 ? { x: Math.cos(turn), z: Math.sin(turn) } : {}
      g.step(input, dt)
      physics.step(g, ids, dt, true)
      const a = draw(f, id, g.time)
      a.pivot.getWorldQuaternion(body)
      a.parts.Face.getWorldQuaternion(face)
      a.parts.Leg1.localToWorld(paw.set(0.017, -0.477, 0.107))
      if (j >= 60 && j < 145) {
        step = Math.max(step, body.angleTo(old) * deg)
        lean = Math.max(lean, tilt(body))
        head = Math.max(head, tilt(face))
        maxlag = Math.max(maxlag, Math.abs(tilt(body) - tilt(face)))
        pawStep = Math.max(pawStep, paw.distanceTo(previous))
      }
      if (j >= 108) {
        if (Math.hypot(f.vx, f.vz) > 0.1) stop = (j + 1 - 108) * dt
        if (tilt(body) > 4) lastTurn = (j + 1 - 108) * dt
      }
      if (j >= 207) residual = Math.max(residual, tilt(body))
      old.copy(body)
      previous.copy(paw)
      assert(!f.tumble && Number.isFinite(pawStep) && Number.isFinite(step))
    }
    assert(residual < 6)
    for (const [k, v] of Object.entries({ step, lean, head, maxlag, pawStep, stop, lastTurn, residual }))
      row[k] = round(v)
    console.log(JSON.stringify(row))
  }
}
physics.clear()
