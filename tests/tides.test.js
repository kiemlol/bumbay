import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Scene, Vector3 } from 'three'
import { harness } from '../tools/headless.mjs'
import { friends, party, actor, nick, plazaSize } from '../src/actors.js'
import { catalog } from '../src/wardrobe.js'
import { returnToLand, openWater, launch, swimArea, swimStep } from '../src/swim.js'
import { Wake, paddle } from '../src/paddling.js'
import { mount, pillionSeat, riderSeat } from '../src/scooter.js'
import { parseBike, scooter } from '../src/riders.js'
import { coast, blocked, seaLevel, moorings, river, banks, pads } from '../src/town.js'
import { chartPoint } from '../src/chart.js'
const { Plaza, scene, physics, dt } = await harness()
scene.add(await friends(readFileSync('public/friends.bin')))
after(() => physics.clear())
const advance = (g, t, input = {}) => {
  for (let i = 0; i < Math.round(t / dt); i++) g.step(input, dt)
}
function quay() {
  const g = new Plaza()
  Object.assign(g.hero, { x: -23.35, z: 20.65, a: Math.PI })
  advance(g, 0.18)
  return g
}
function swimmer() {
  const g = quay()
  assert(launch(g))
  advance(g, 1.86)
  return g
}
test('Town keeps both land depths and two crossings with the chart covering the entire play area', () => {
  assert.equal(river.half * 2, 58)
  assert.deepEqual(
    banks.map((b) => b.z),
    [-39, 19]
  )
  assert.equal(53 - banks[1].z, 34)
  assert.equal(banks[0].z + 64, 25)
  assert(pads.every((p) => p.doorZ + 8.75 > 49.4 && p.doorZ + 8.75 < 50))
  const [x0, z0] = chartPoint(0, 0),
    [x1, z1] = chartPoint(1, 1)
  assert(x0 < swimArea.west && x1 > swimArea.east && z0 < swimArea.north && z1 > swimArea.south)
  assert(!blocked(-44, -59))
  assert(openWater(-31, river.z) && openWater(31, river.z))
  assert(!openWater(16, -70))
  assert(!openWater(16, -3.6))
  for (const [x, z] of moorings) assert(!openWater(x, z))
})
test('Launch clears the rail, bobs at half height, kicks, coasts, boosts, and climbs onto dry ground', () => {
  const g = quay()
  g.step({ jump: true, z: -1 }, dt)
  assert.equal(g.swim?.state, 'enter')
  advance(g, 0.38)
  assert(g.hero.y > 1.25)
  advance(g, 1.38)
  assert.equal(g.swim.state, 'float')
  assert(!mount(g, 0, 1) && !launch(g))
  assert(Math.abs(g.hero.y - seaLevel + 1.67) < 0.26)
  const start = g.hero.z
  advance(g, 1.42, { z: -1, jump: true })
  assert.equal(g.swim.state, 'swim')
  assert(g.hero.z < start - 4 && g.swim.stroke > 1 && g.swim.boost > 0)
  advance(g, 1.25)
  assert.equal(g.swim.state, 'float')
  assert(Math.hypot(g.hero.vx, g.hero.vz) < 0.23)
  assert(returnToLand(g))
  advance(g, 5.6)
  assert(!g.swim && g.hero.on && !blocked(g.hero.x, g.hero.z))
  assert.equal(g.hero.y, 0)
})
test('One kick with a centred joystick moves in the facing direction then settles', () => {
  const g = swimmer()
  const { z, a } = g.hero
  g.step({ jump: true }, dt)
  advance(g, 0.64)
  assert((g.hero.z - z) * Math.cos(a) > 0.7)
  advance(g, 1.5)
  assert.equal(g.swim.state, 'float')
})
test('Open ocean continues beyond four impassable swim edges. The player can turn back', () => {
  for (const [x, z, dx, dz] of [
    [-85.98, -114, -1, 0],
    [85.98, -114, 1, 0],
    [10, -153.98, 0, -1],
    [12, 59.98, 0, 1],
  ]) {
    const g = swimmer(),
      h = g.hero
    Object.assign(h, { x, z, vx: 0, vz: 0, a: Math.atan2(dx, dz) })
    advance(g, 1.3, { x: dx, z: dz, sprint: true })
    assert(g.swim.edge > 0 && openWater(h.x, h.z))
    assert(coast(h.x + dx * 14, h.z + dz * 14) > 0 && !openWater(h.x + dx, h.z + dz))
    advance(g, 2.3, { x: -dx, z: -dz })
    assert(!g.swim.edge && (h.x - x) * dx + (h.z - z) * dz < -2)
  }
})
test('A return navigates past the houses, moored hulls and rocky corners. Input cancels a queued walk', () => {
  const g = swimmer()
  for (const [x, z] of [
    [83, 10],
    [83, 22],
    [83, 34],
    [83, 42],
    [-8, -82],
    [34, -98],
    [58, -75],
    [64, -146],
    [-35, -16],
  ]) {
    const g = swimmer()
    Object.assign(g.hero, { x, z })
    assert(openWater(x, z))
    assert(returnToLand(g))
    for (let j = 0; j < 30 / dt && g.swim; j++) swimStep(g, 0, 0, {}, dt)
    assert(!g.swim && g.hero.on && !blocked(g.hero.x, g.hero.z), x + ',' + z)
  }
  Object.assign(g.hero, { x: 64, z: -146 })
  g.visit(3)
  assert(g.swim.home && g.swim.queued)
  g.step({ z: 0.2 }, dt)
  assert(!g.swim.home && !g.swim.queued)
  Object.assign(g.hero, { x: -23, z: 16 })
  g.visit(3)
  advance(g, 1.18)
  assert(!g.swim && g.destination === 3)
})
test('A pressure pulse spreads, remains anchored as the view shifts, and dissipates', () => {
  const wave = new Wake()
  wave.push(0, 0, -0.48, 1)
  for (let i = 0; i < 12; i++) wave.advance()
  const peak = Math.max(...wave.height.map(Math.abs))
  assert(peak > 0.015 && peak <= 0.231)
  assert(wave.height.filter((v) => Math.abs(v) > 0.002).length > 45)
  const i = wave.height.findIndex((v) => Math.abs(v) === peak)
  wave.move(0.157, -0.314)
  assert.equal(Math.abs(wave.height[i - 1 + 224]), peak)
  for (let j = 0; j < 300; j++) wave.advance()
  assert(Math.max(...wave.height.map(Math.abs)) < 0.008)
  assert(Math.max(...wave.foam) < 0.002)
})
const jet = { wear: [5, 5, 0, 0], colors: [1, 0, 2, 6] },
  one = new Vector3(1, 1, 1)
test('All eleven swimmers keep the original bones and unit limb scales through a full stroke with Jet Jet equipped', () => {
  const g = swimmer()
  assert.equal(nick.length, 11)
  assert.equal(catalog[0].items[5], 'Jet Jet')
  assert.equal(catalog[1].items[5], 'Jet Jet')
  for (let id = 0; id < nick.length; id++) {
    const pet = actor(scene, new Scene(), id)
    const parts = pet.parts
    const lengths = [-1, 1].map((s) => [
      parts['Elbow' + s].position.length(),
      parts['Paw' + s].position.length(),
    ])
    for (let j = 0; j < 11; j++) {
      g.swim.phase = j * 0.64
      g.swim.pace = 0.91
      g.swim.roll = 0.1 * Math.cos(j * 0.64)
      pet.pose(g.hero, j * 0.09, dt, true, jet)
      pet.root.scale.setScalar(plazaSize(false))
      paddle(pet, g)
      pet.skin()
      pet.root.updateMatrixWorld(true)
      assert(pet.pivot.scale.equals(one))
      const prints = []
      pet.root.traverseVisible((m) => {
        if (m.material?.map?.isCanvasTexture) prints.push(m)
        assert(m.matrixWorld.elements.every(Number.isFinite))
      })
      assert(prints.find((m) => m.isSkinnedMesh))
      for (const k of [0, 1]) {
        const s = k * 2 - 1
        for (const name of ['Arm', 'Elbow', 'Paw', 'Leg']) assert(parts[name + s].scale.equals(one))
        assert.equal(parts['Elbow' + s].position.length(), lengths[k][0])
        assert.equal(parts['Paw' + s].position.length(), lengths[k][1])
      }
    }
  }
})
test('Land physics release and rebind, swapping a four-pet party leaves no stale actor', () => {
  const g = quay(),
    pick = party(scene, new Scene()),
    ids = [9, 5, 6, 8]
  const old = pick([0, 1, 2, 3])
  const live = pick(ids)
  assert(old.every((a) => !a.root.visible))
  for (let i = 0; i < 350; i++) {
    if (i === 12) assert(launch(g))
    if (i === 205) assert(returnToLand(g))
    g.step({}, dt)
    physics.step(g, ids, dt, true)
    physics.interpolate(0.42)
    if (i === 150) assert(!g.hero.physical?.active)
    if (i % 18 === 0) {
      const a = live[0]
      a.pose(g.hero, i * dt, dt, true)
      if (g.swim) paddle(a, g)
      a.skin()
      assert(a.root.position.toArray().every(Number.isFinite))
    }
  }
  assert(!g.swim && g.hero.physical.active && g.hero.on)
  assert.equal(g.hero.physical.id, 9)
})
test('The Dream II has its own rotating assemblies and both seats track the chassis in turns', async () => {
  const model = await parseBike(readFileSync('public/dream.bin'))
  for (const k of ['FrontWheel', 'RearWheel', 'Steering']) assert(model.getObjectByName(k))
  const vehicle = scooter(new Scene(), model, 1)
  const g = new Plaza()
  assert(mount(g, 1, 1))
  advance(g, 0.45, { jump: true, x: 0.43 })
  vehicle.place(g)
  assert(g.bike.speed > 0 && g.bike.steer !== 0)
  for (const i of [0, 1]) {
    const m = actor(scene, new Scene(), i ? 6 : 4)
    m.pose(i ? g.friends[0] : g.hero, 0.2, dt, true, jet)
    vehicle.rider(m, g.bike, !!i, 0.2)
    m.root.updateMatrixWorld(true)
    const seat = model.worldToLocal(m.parts.Pelvis.localToWorld(new Vector3()))
    assert(seat.distanceTo(i ? pillionSeat : riderSeat) < 0.001)
  }
})
