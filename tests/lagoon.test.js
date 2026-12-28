import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Scene, Fog, Vector3 } from 'three'
import { harness } from '../tools/headless.mjs'
import { actor, nick, friends } from '../src/actors.js'
import { pets } from '../src/pets.js'
import { scooter, parseBike, releaseRider } from '../src/riders.js'
import { riderSeat, pillionSeat, mount } from '../src/scooter.js'
import { townHorizon } from '../src/framing.js'
import { waterworks, discharges } from '../src/fountain.js'
import spec from '../src/fountain.json' with { type: 'json' }
import { fountain, places, sites, blocked } from '../src/town.js'
import { fishingSpot } from '../src/waterfront.js'
import { emptySet } from '../src/wardrobe.js'

const { Plaza, dt, scene, physics } = await harness()
scene.add(await friends(readFileSync('public/friends.bin')))
after(() => physics.clear())

test('The croc occupies a new slot and receives a finite active rig in the town', () => {
  assert.deepEqual(nick, ['Bơ', 'Mây', 'Mè', 'Bắp', 'Mướp', 'Vằn', 'Quế', 'Khói', 'Hạt Dẻ', 'Đậu', 'Cốm'])
  const g = new Plaza(),
    ids = [10, 0, 9, 3]
  Object.assign(g.hero, { x: -13, z: 22 })
  const a = actor(scene, new Scene(), 10)
  for (let i = 0; i < 240; i++) {
    g.step(
      { z: i < 116 ? -0.5 : 0.3, x: i < 140 ? 0.68 : -0.74, sprint: true, jump: i === 46, tap: i === 135 },
      dt
    )
    physics.step(g, ids, dt, true)
    if (i % 6 === 0) {
      physics.interpolate(0.6)
      a.pose(g.hero, i * dt, 6 * dt, true)
      a.skin()
      a.root.updateMatrixWorld(true)
      for (const key of ['Bill', 'TailTip', 'Face', 'Leg1', 'Arm-1', 'Belly'])
        assert(a.parts[key].matrixWorld.elements.every(Number.isFinite), key)
    }
  }
  assert.equal(g.hero.physical.id, 10)
  assert.equal(g.hero.mass, pets[10].mass)
  assert(g.hero.physical.active)
})

test('Eleven tail attachments stay on the hip centreline and out of both saddles, with and without Jet Jet', async () => {
  const all = nick.map((_, id) => actor(scene, new Scene(), id))
  const jet = { wear: [5, 5, 0, 0], colors: [1, 0, 2, 6] }
  const point = new Vector3()
  for (const [kind, file] of ['sh', 'dream'].entries()) {
    const g = new Plaza()
    const model = await parseBike(readFileSync('public/' + file + '.bin'))
    const display = scooter(new Scene(), model, kind)
    assert(mount(g, 1, kind))
    for (const a of all) {
      const tail = a.parts.Tail
      const rest = tail.position.clone()
      for (const [back, passenger] of [
        [false, 0],
        [false, 1],
        [true, 1],
      ]) {
        const seat = back ? pillionSeat : riderSeat
        for (const clothes of [emptySet(), jet])
          for (const k of [-1, 0, 1]) {
            const t = 0.25 + k * 0.07
            Object.assign(g.bike, {
              passenger,
              steer: 0.35 * k,
              lean: 0.17 * k,
              speed: k > 0 ? 20 : -4,
              compression: 0.068 * k,
            })
            display.place(g)
            a.pose(back ? g.friends[0] : g.hero, t, dt, true, clothes)
            display.rider(a, g.bike, back, t)
            a.root.updateMatrixWorld(true)
            const anchor = model.worldToLocal(tail.getWorldPosition(new Vector3())).sub(seat)
            const sample = [nick[a.id], file, back, passenger, k, clothes.wear[1]].join('/')
            assert(Math.abs(anchor.x) < 0.021 && anchor.z < -0.21 && anchor.z > -0.44, sample)
            let low = Infinity,
              far = Infinity
            tail.traverseVisible((n) => {
              if (!n.isMesh) return
              n.skeleton?.update()
              for (let i = 0; i < n.geometry.attributes.position.count; i += 3) {
                n.getVertexPosition(i, point)
                model.worldToLocal(n.localToWorld(point))
                far = Math.min(far, point.z)
                if (Math.abs(point.x) < 0.155 && point.z > -0.852) low = Math.min(low, point.y)
              }
            })
            assert(low > (kind ? 0.903 : 0.887), sample + ' saddle ' + low)
            assert(far < seat.z - (back ? 0.348 : 0.408), sample + ' tip ' + far)
            if (a.id === 3) {
              const tip = model.worldToLocal(tail.localToWorld(point.set(0, 0, -0.6))).sub(seat)
              assert(Math.abs(tip.x - anchor.x) < 0.038, sample + ' centre ' + tip.x)
            }
            releaseRider(a)
            assert(tail.position.equals(rest))
          }
      }
    }
  }
})

test('The horizon follows the player in every town view and leaves the overview intact', () => {
  const fog = new Fog()
  for (const z of [0, 10, 14.47, 16.95, 22]) {
    townHorizon(fog, z)
    assert(Math.abs(fog.near - z - 15) < 1e-5)
    assert(Math.abs(fog.far - z - 61) < 1e-5)
    townHorizon(fog, z, true)
    assert.equal(fog.near, z + 125)
  }
})

test('The whale discharges reach both pools, with room to fish under maximum pressure', () => {
  const lanes = discharges()
  assert.equal(lanes.length, spec.count * 3)
  for (const channel of lanes) {
    const { kind, r, y, end, level, flight, boost } = channel
    const upper = kind === 0
    assert.equal(level, upper ? spec.overflow : spec.water)
    assert(end < (upper ? spec.lip : spec.basin))
    for (const pressure of [0, 0.5, 1]) {
      const t = flight + pressure * boost
      const v = (level - y) / t + (9.81 * t) / 2
      const height = (u) => y + u * t * (v - (9.81 * t * u) / 2)
      assert(Math.abs(height(1) - level) < 1e-6)
      if (upper) assert(height((r - spec.lip) / (r - end)) > spec.overflow + 0.13)
      if (kind === 2) assert(height(0.56) > 5.3)
    }
  }
  for (let i = 0; i < 64; i++) {
    const f = fishingSpot(fountain.x + 5 * Math.sin(i), fountain.z + 5 * Math.cos(i))
    const r = 5 - f.span
    assert.equal(f.depth, spec.water)
    assert(r > spec.spill + 0.17 && r < lanes[2].end - 0.15)
  }
})

test('Show pressure and the camera blend out when an active water show is interrupted', () => {
  const g = new Plaza(),
    scene = new Scene()
  const draw = waterworks(scene, { night: { value: 0 }, sunVector: { value: new Vector3(0, 1, 0) } })
  const camera = { position: new Vector3(fountain.x, 2, fountain.z + 5) }
  g.active = places.findIndex((p) => p.id === 'spray')
  g.elapsed = 2.85
  const pressure = scene.children[0].children[2].material.uniforms.pressure
  draw(0, g, 'spray', false, camera)
  assert.equal(pressure.value, 1)
  g.stop()
  assert(g.exitTime > 0)
  g.exitTime = 0.21
  draw(0.21, g, null, false, camera)
  assert.equal(pressure.value, 0.5)
  g.exitTime = 0
  draw(0.42, g, null, false, camera)
  assert.equal(pressure.value, 0)
})

test('The whale, map and visitor share the paver facing Survival, with both former plots clear', () => {
  assert.deepEqual(fountain, { x: -7, z: 25 })
  const bowls = sites.filter((p) => p.model === 'Fountain')
  assert.equal(bowls.length, 1)
  assert.equal(bowls[0].x, fountain.x)
  assert.equal(bowls[0].z, fountain.z)
  assert(blocked(fountain.x, fountain.z))
  assert(!blocked(-45, 17))
  assert(!fishingSpot(-45, 22))
  assert(!blocked(-7.4, 31, 0.38))
  assert(!sites.some((p) => p.x === -7.4 && p.z === 31))
  assert(sites.some((p) => p.x === 7.4 && p.z === 31))
  const g = new Plaza()
  const i = places.findIndex((p) => p.id === 'spray')
  g.explore(i)
  for (let j = 0; j < 800 && g.active < 0; j++) {
    g.step({}, dt)
    assert(!blocked(g.hero.x, g.hero.z))
  }
  assert.equal(g.active, i)
  assert(g.hero.z < fountain.z)
  assert.equal(fishingSpot(g.hero.x, g.hero.z).water, 'Đài Cá Voi')
})
