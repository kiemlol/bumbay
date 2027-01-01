import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PerspectiveCamera, Scene, ShaderLib, Vector3 } from 'three'
import { harness } from '../tools/headless.mjs'
import {
  beaches,
  beachWalk,
  beachHeight,
  tideline,
  promenade,
  hub,
  island,
  basin,
  rim,
  rimX,
} from '../src/coast.js'
import {
  blocked,
  coast,
  places,
  rails,
  obstruction,
  sites,
  deckHeight,
  seaLevel,
  lighthouse,
} from '../src/town.js'
import { fishingSpot } from '../src/waterfront.js'
import { launch, returnToLand, openWater } from '../src/swim.js'
import { beacon, sweepPeriod } from '../src/lamps.js'
import { garageModels, mount, isCar } from '../src/scooter.js'
import { parseBike, scooter } from '../src/riders.js'

const { Plaza, physics, dt } = await harness()
after(() => physics.clear())
function advance(g, seconds, input = {}) {
  for (let n = 0; n < seconds / dt; ++n) g.step(input, dt)
}

test('Rounded seawalls wrap the four lagoons, terraces and island with continuous collision on every panel', () => {
  for (let i = 0; i < 180; i++) {
    const a = (i * Math.PI) / 90
    const distance = (r) => coast(island.x + r * Math.sin(a), island.z + r * Math.cos(a))
    assert(Math.abs(distance(island.r)) < 1e-6)
    assert(distance(island.r - 0.5) < 0 && distance(island.r + 0.5) > 0)
  }
  for (const s of [-1, 1]) {
    for (let z = rim.top + rim.r; z < rim.bottom - rim.r; z += 0.25)
      assert(Math.abs(coast(s * rimX(z), z)) < 1e-6)
    for (const sign of [-1, 1]) {
      const x = 24 * s,
        z = hub.z + basin.depth * sign
      assert.equal(Math.abs(coast(x, z)), 0)
      assert(coast(x, z + sign * 0.5) < 0 && coast(x, z - sign * 0.5) > 0)
      for (let i = 0; i <= 45; i++) {
        const a = (i * Math.PI) / 90
        const d = (r) =>
          coast(
            s * (basin.width - basin.outer + r * Math.sin(a)),
            hub.z + sign * (basin.depth - basin.outer + r * Math.cos(a))
          )
        assert(Math.abs(d(basin.outer)) < 1e-6)
        assert(d(basin.outer - 0.3) > 0 && d(basin.outer + 0.3) < 0)
      }
    }
  }
  assert(rails.length > 120)
  assert(rails.filter((p) => p.x1 !== p.x2 && p.z1 !== p.z2).length > 80)
  for (const { x1, z1, x2, z2 } of rails) {
    assert(x1 !== x2 || z1 !== z2)
    const n = Math.hypot(x1 - x2, z1 - z2)
    for (let i = 0; i < n; i++) assert(obstruction(x1 + ((x2 - x1) * i) / n, z1 + ((z2 - z1) * i) / n))
  }
  // Follow the clear path around the new fountain, including both joins.
  for (let z = -107; z <= 50; z += 0.25) {
    const x = Math.sqrt(Math.max(0, 6.3 ** 2 - (z - hub.z) ** 2))
    assert(!blocked(x, z, 0.31), z)
    assert(!blocked(-x, z, 0.31), z)
  }
  for (const [x, z] of [
    [-52, 31.5],
    [54, -10],
    [-35, -45.5],
    [32, -45.5],
    [-5, 0],
    [5, 0],
  ]) {
    assert(!blocked(x, z), x + ',' + z)
    assert(!sites.some((p) => p.x === x && p.z === z))
  }
  assert(!places.some((p) => p.id === 'drum' || p.id === 'well'))
})

test('All three open beach paths descend from paving to the tide and support fishing, swimming and climbing out', () => {
  for (const bay of beaches)
    for (const [a, b] of bay.gates) {
      const x = (a + b) * 0.5,
        end = tideline(x)
      assert.equal(beachHeight(x, promenade), 0)
      assert(Math.abs(beachHeight(x, end) - seaLevel) < 1e-6)
      let prev = 0
      for (let z = promenade + 0.5; z > end + 1.2; z -= 0.25) {
        assert(!blocked(x, z))
        const h = deckHeight(x, z)
        assert(Math.abs(h - prev) < 0.12 && h <= 0)
        prev = h
      }
      const spot = fishingSpot(x, end + 1.8)
      assert(
        spot && coast(x + spot.span * Math.sin(spot.angle), end + 1.8 + spot.span * Math.cos(spot.angle)) > 1
      )
      const g = new Plaza()
      Object.assign(g.hero, { x, z: end + 1.8 })
      advance(g, 0.18)
      assert(g.hero.on && g.hero.y < -0.72)
      assert(launch(g))
      advance(g, 1.8)
      assert(openWater(g.hero.x, g.hero.z))
      assert(returnToLand(g))
      advance(g, 5.6)
      assert(!g.swim && !blocked(g.hero.x, g.hero.z) && g.hero.on)
      assert(Math.abs(g.hero.y - deckHeight(g.hero.x, g.hero.z)) < 0.001)
    }
})
test('Hotel beach walk reaches the sand through the west gate', () => {
  const g = new Plaza()
  Object.assign(g.hero, places.find((p) => p.id === 'resort').at)
  g.walkTo(beachWalk.x, beachWalk.z)
  advance(g, 11)
  assert(Math.hypot(g.hero.x - beachWalk.x, g.hero.z - beachWalk.z) < 0.55)
  assert(g.hero.on && g.hero.y < -0.2 && !g.route.length)
})
test('Sao Mai lighthouse rotates continuously with the projected light on the sea', () => {
  const scene = new Scene(),
    camera = new PerspectiveCamera(),
    u = { night: { value: 1 } }
  camera.position.set(lighthouse.x, 3, lighthouse.z + 28)
  const turn = beacon(scene, u)
  const lamp = scene.getObjectByName('Rotating optic')
  const beam = scene.getObjectByName('Sweeping beam')
  for (let k = 0; k <= 8; k++) {
    turn((k * sweepPeriod) / 8, camera, false)
    assert(lamp.parent.visible)
    const forward = new Vector3(0, 0, 1).applyQuaternion(lamp.quaternion)
    const a = u.beacon.value
    assert(Math.hypot(forward.x - a.x, forward.z - a.y) < 1e-6)
    assert(Math.abs(a.x - Math.sin((k * Math.PI) / 4)) < 1e-6)
    assert(Math.abs(beam.localToWorld(new Vector3(0, 0, 78)).y - seaLevel) < 0.01)
  }
  camera.position.z += 140
  turn(0, camera, false)
  assert(!lamp.parent.visible)
  turn(0, camera, true)
  assert(lamp.parent.visible)
})

for (const [kind, vehicle] of garageModels.entries()) {
  test(
    vehicle.name + ' • real lens, front glow and pool follow one switch and the correct mount',
    async () => {
      const bytes = readFileSync('public/' + vehicle.file.split('?')[0])
      const model = await parseBike(bytes)
      const g = new Plaza()
      assert(mount(g, 0, kind))
      const display = scooter(new Scene(), model, kind)
      const housing = model.getObjectByName('Front optics')
      const beam = housing.getObjectByName('Low beam'),
        glow = housing.getObjectByName('Lens glow')
      const lenses = []
      model.traverse((node) => {
        if (!node.isMesh || !node.geometry.hasAttribute('headlamp')) return
        const shader = {
          uniforms: {},
          vertexShader: ShaderLib.standard.vertexShader,
          fragmentShader: ShaderLib.standard.fragmentShader,
        }
        node.material.onBeforeCompile(shader)
        assert(shader.fragmentShader.includes('lampPower*litLens'))
        assert.equal(shader.uniforms.lampPower, glow.material.uniforms.power)
        assert(node.geometry.attributes.headlamp.array.some((w) => w > 0))
        lenses.push(node.material.name)
      })
      assert(
        lenses.includes(
          ['Smoked lens', 'Daylight', 'Reflector', 'Iris', 'Daylight', 'Daylight', 'Daylight'][
            vehicle.base ?? kind
          ]
        ),
        lenses.join(',')
      )
      display.place(g, 0)
      assert(!housing.visible && beam.intensity === 0 && glow.material.uniforms.power.value === 0)
      display.place(g, 0.5)
      const half = beam.intensity
      assert(housing.visible && half > 0)
      const straight = beam.target.getWorldPosition(new Vector3())
      g.bike.steer = 0.34
      display.place(g, 1)
      assert.equal(beam.intensity, half * 2)
      assert.equal(glow.material.uniforms.power.value, 1)
      const offset = straight.distanceTo(beam.target.getWorldPosition(new Vector3()))
      if (isCar(kind) || kind === 0) assert(offset < 0.001)
      else assert(offset > 0.5)
      display.place(g, 0)
      assert(!housing.visible && !beam.intensity)
    }
  )
}
