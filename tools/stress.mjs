// Replayable long simulation. Seed only the local Node process, before rules
// imports Math.random. No graphics or audio are drawn by this test.
import assert from 'node:assert/strict'
import * as T from 'three'
let seed = 96133
Math.random = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const { harness } = await import('./headless.mjs')
const { physics, draw, Match, dt, style } = await harness()
const { modes } = await import('../src/rules.js')
const { clothes } = await import('../src/wardrobe.js')
const { steerKart } = await import('../src/motion.js')
const x = new T.Vector3(),
  y = new T.Vector3()
const order = [3, 1, 2, 0]
const timeLimit = Number(process.argv[2] || 95)
const start = Date.now()
for (let i = 0; i < 4; i++) clothes[i] = { wear: [i + 1, i + 1, i + 1, i + 1], colors: [1, 0, 2, 6] }
for (let k = 0; k < modes.length; k++) {
  const g = new Match(k, 0, 2)
  style.legs = k % 2
  let maxDown = 0,
    ticks = 0,
    contacts = 0,
    launches = 0,
    held = 0,
    falls = 0,
    peak = 0,
    anchor = 0,
    maxLinks = 0
  while (ticks < 90 * timeLimit && !g.result) {
    g.step([])
    physics.step(g, order, dt, !style.legs)
    physics.interpolate(0.57)
    for (const e of g.events) {
      if (e.type === 'hit') contacts++
      if (e.type === 'grab') held++
    }
    g.events.length = 0
    maxLinks = Math.max(maxLinks, physics.world?.impulseJoints.len() || 0)
    for (const f of g.fighters) {
      if (f.out) continue
      if (f.tumble) maxDown = Math.max(maxDown, f.tumble.age)
      if (f.tumble && f.tumble.age <= dt) {
        if (f.tumble.thrown) launches++
        falls++
      }
      for (const v of [f.x, f.y, f.z, f.vx, f.vy, f.vz, f.a]) assert(Number.isFinite(v))
      if (f.physical) {
        for (const b of f.physical.list) {
          const d = b.v.length()
          assert(Number.isFinite(d) && d < 24.001)
          peak = Math.max(peak, d)
          if (b.parent) {
            x.copy(b.socket).applyQuaternion(b.parent.q).add(b.parent.p)
            y.copy(b.pin).applyQuaternion(b.q).add(b.p)
            anchor = Math.max(anchor, x.distanceTo(y))
          }
        }
      }
      if (ticks % 3 === 0) {
        const a = draw(f, order[f.i], g.t, 3 * dt)
        if (g.id === 'kart') steerKart(a, f, 3 * dt)
        a.root.updateMatrixWorld(true)
        for (const o of Object.values(a.parts)) assert(o.matrixWorld.elements.every(Number.isFinite))
      }
    }
    ticks++
  }
  console.log(
    JSON.stringify({
      id: g.id,
      ticks,
      finished: !!g.result,
      hitEvents: contacts,
      grabEvents: held,
      launches,
      falls,
      peakBodySpeed: +peak.toFixed(3),
      maxAnchorGap: +anchor.toFixed(4),
      maxLinks,
      maxDown: +maxDown.toFixed(3),
    })
  )
}
physics.clear()
console.log('Total elapsed (seconds)', (Date.now() - start) * 0.001)
