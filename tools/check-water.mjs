// Run separately from the fast regression cases. Probe the whole swim
// area at gameplay timestep, including channels behind buildings.
import { strict as assert } from 'node:assert'
import { Plaza } from '../src/plaza.js'
import { launch, openWater, swimArea, returnToLand, swimStep } from '../src/swim.js'
import { blocked } from '../src/town.js'
import { dt } from '../src/rules.js'

const start = new Plaza()
Object.assign(start.hero, { x: -23.35, z: 20.65 })
start.step({}, dt)
assert(launch(start))
for (let i = 0; i < 2 / dt; i++) swimStep(start, 0, 0, {}, dt)
let tested = 0
const failures = []
for (let x = swimArea.west; x <= swimArea.east; x += 3)
  for (let z = swimArea.north; z <= swimArea.south; z += 3) {
    if (!openWater(x, z)) continue
    tested++
    const g = {
      hero: { ...start.hero, x, z },
      time: 0,
      camX: x,
      camZ: z,
      swim: { ...start.swim, before: { ...start.swim.before } },
    }
    if (returnToLand(g)) {
      for (let i = 0; i < 30 / dt && g.swim; i++) {
        g.time += dt
        swimStep(g, 0, 0, {}, dt)
      }
    }
    if (g.swim || !g.hero.on || blocked(g.hero.x, g.hero.z)) failures.push({ x, z })
  }
console.log({ tested, failures })
assert(tested > 1600)
assert.equal(failures.length, 0)
