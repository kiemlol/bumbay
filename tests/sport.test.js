import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Vector3, Scene } from 'three'
import { harness } from '../tools/headless.mjs'
import { actor, nick, friends, plazaSize } from '../src/actors.js'
import { bridges, stationAt, deckPoint } from '../src/town.js'
import { parseBike, scooter, releaseRider, grip } from '../src/riders.js'
import {
  garageModels,
  mount,
  isCar,
  manta,
  carSeat,
  riderSeat,
  pillionSeat,
  bikeFits,
  bikeScale,
  wheelPlane,
} from '../src/scooter.js'

const { Plaza, dt, physics, scene, style } = await harness()
after(() => physics.clear())
scene.add(await friends(readFileSync('public/friends.bin')))
const cast = nick.map((_, id) => actor(scene, new Scene(), id))
const unit = new Vector3(1, 1, 1)
for (const kind of [2, 3, manta, 5, 6]) {
  const entry = garageModels[kind]
  test(entry.name + ' · hardware, tyre contact, brakes, character fit and release', async () => {
    const bytes = readFileSync('public/' + entry.file.slice(2).split('?')[0])
    assert(bytes.length < 1600000)
    const model = await parseBike(bytes)
    const steering = model.getObjectByName('Steering')
    const car = isCar(kind)
    const display = scooter(new Scene(), model, kind)
    const rig = new Plaza()
    if (car) assert(!mount(rig, 1, kind))
    assert(mount(rig, car ? 0 : 1, kind))
    const get = (name) => model.getObjectByName(name)
    const wheels = car ? ['FrontLeft', 'FrontRight', 'RearLeft', 'RearRight'] : ['FrontWheel', 'RearWheel']
    const mats = new Set()
    let triangles = 0,
      uv = false,
      ao = false
    model.traverse((m) => {
      if (!m.isMesh) return
      triangles += m.geometry.index.count / 3
      mats.add(m.material.name)
      uv ||= !!m.geometry.attributes.uv
      ao ||= !!m.geometry.attributes.color
    })
    assert(triangles < 135000)
    assert(ao && uv)
    for (const m of ['Woven carbon', 'Brake', 'Daylight', 'Chrome']) assert(mats.has(m), m)
    assert.equal(
      wheels.every((name) => get(name)?.children.length > 0),
      true
    )
    for (const k of [-1, 0, 1]) {
      Object.assign(rig.bike, {
        steer: 0.36 * k,
        roll: k * 2.1,
        brake: k > 0,
        speed: k * 8,
        compression: k > 0 ? 0.07 : 0,
      })
      display.place(rig, 0.75)
      for (const w of wheels) assert(Math.abs(get(w).rotation.x - k * 2.1) < 1e-5)
      if (car) {
        const left = get('CarrierFrontLeft').rotation.y,
          right = get('CarrierFrontRight').rotation.y
        assert.equal(Math.sign(left), k)
        if (k) assert(Math.abs(left - right) > 0.04)
        assert.equal(get('CarrierRearLeft').rotation.y, 0)
      }
      model.updateMatrixWorld(true)
      for (const legs of [0, 1]) {
        style.legs = legs
        for (const m of cast) {
          const back = !car && m.id === 1
          m.pose(back ? rig.friends[0] : rig.hero, 0, dt, true)
          display.rider(m, rig.bike, back, 0.1)
          m.root.updateMatrixWorld(true)
          const pt = (key) => model.worldToLocal(m.parts[key].getWorldPosition(new Vector3()))
          assert(pt('Pelvis').distanceTo(car ? carSeat : back ? pillionSeat : riderSeat) < 0.00001)
          assert(m.root.scale.equals(unit.clone().multiplyScalar(plazaSize(back))))
          assert(m.pivot.scale.equals(unit))
          for (const side of [-1, 1]) {
            for (const name of ['Arm', 'Paw', 'Leg', 'Elbow']) assert(m.parts[name + side].scale.equals(unit))
            if (!back) {
              const miss = pt('Paw' + side).distanceTo(grip(steering, side))
              assert(miss < 0.014, nick[m.id] + ' grip ' + miss)
            }
          }
          if (car) assert(!m.parts.Tail.visible)
          releaseRider(m)
          assert(m.parts.Tail.visible)
          assert(!m.onBike)
        }
      }
    }
    rig.stop()
    display.place(rig)
    assert(!model.visible)
  })
}

test('Manta steering, both ends of its footprint and the three raised bridges', () => {
  for (const span of bridges) {
    const g = new Plaza()
    const [x, z] = deckPoint(span, span.start - 0.2)
    Object.assign(g.hero, { x, z })
    g.viewAngle = g.orbit = span.east ? Math.PI / 2 : 0
    assert(mount(g, 0, manta))
    const start = g.hero.a
    for (let i = 0; i < 50; i++) g.step({ x: 1 }, dt)
    assert(Math.abs(Math.atan2(Math.sin(g.hero.a - start), Math.cos(g.hero.a - start))) < 1e-9)
    for (let i = 0; i < 110; i++) g.step({}, dt)
    for (let i = 0; i < 5 / dt && stationAt(span, g.hero.x, g.hero.z) > span.end; i++) {
      g.step({ z: -1 }, dt)
      const h = g.hero
      assert(bikeFits(h.x, h.z, h.a, false, manta))
      const { height, bank } = wheelPlane(h.x, h.z, h.a, manta)
      assert(Math.abs(bank) < 0.0001)
      assert(Math.abs(h.y - height) < 0.32)
    }
    assert(stationAt(span, g.hero.x, g.hero.z) <= span.end)
  }
  const g = new Plaza()
  assert(!mount(g, 0, garageModels.length))
  assert(!mount(g, 0, 2.5))
  assert(mount(g, 0, manta))
  Object.assign(g.hero, { x: 27, z: 32, a: Math.PI })
  for (let i = 0; i < 3 / dt; i++) g.step({ z: -1, dash: true }, dt)
  const stop = g.hero.z
  assert(g.bike.obstructed)
  assert(bikeFits(27, stop, Math.PI, false, manta))
  assert(!bikeFits(27, stop - 0.25, Math.PI, false, manta))
  assert(bikeFits(27, stop - 0.25, Math.PI, false, 2))
  for (let i = 0; i < 0.8 / dt; i++) g.step({ z: 1, x: 0.4 }, dt)
  assert(g.hero.z > stop + 1.5)
  assert(g.bike.lean === 0)
  assert(Math.abs(g.bike.steer) > 0.1)
  const [lf, rf, lr, rr] = g.bike.differential
  assert(g.bike.differential.every(Number.isFinite))
  assert(Math.abs(lf - rf) > 0.08 && Math.abs(lr - rr) > 0.08)
  assert(Math.abs(lr + rr) < 1e-6)
  assert.equal(bikeScale, 2.05)
})

test('Lime R · exposed front tread clears the chin at full lock', async () => {
  const model = await parseBike(readFileSync('public/lime.bin'))
  const fork = model.getObjectByName('Steering')
  const wheel = model.getObjectByName('FrontWheel')
  const vertex = new Vector3()
  for (const steer of [-0.36, 0, 0.36]) {
    fork.quaternion.setFromAxisAngle(new Vector3(0, 1, -0.344).normalize(), steer)
    model.updateMatrixWorld(true)
    const inverse = wheel.matrixWorld.clone().invert()
    let chin = Infinity
    model.traverse((m) => {
      if (!m.isMesh || m.parent === wheel) return
      const matrix = inverse.clone().multiply(m.matrixWorld)
      const pos = m.geometry.attributes.position
      for (let i = 0; i < pos.count; i++) {
        vertex.fromBufferAttribute(pos, i).applyMatrix4(matrix)
        if (Math.abs(vertex.x) > 0.04 || vertex.y < 0.14 || vertex.z < -0.11) continue
        if (!steer) assert(vertex.z < 0.16, 'no front fender ahead of the nose')
        chin = Math.min(chin, Math.hypot(vertex.y, vertex.z))
      }
    })
    assert(chin > 0.312 && chin < 0.38, 'clearance above 300 mm tyre: ' + (chin - 0.3))
  }
})

test('Satria · short front mudguard turns with the fork and stays clear of the tyre', async () => {
  const model = await parseBike(readFileSync('public/satria.bin'))
  const fork = model.getObjectByName('Steering')
  const wheel = model.getObjectByName('FrontWheel')
  const guard = fork.children.find((m) => m.material?.name === 'Smoke black pearl')
  assert(guard)
  const vertex = new Vector3()
  for (const steer of [-0.36, 0, 0.36]) {
    fork.quaternion.setFromAxisAngle(new Vector3(0, 1, -0.344).normalize(), steer)
    wheel.rotation.x = steer * 12
    model.updateMatrixWorld(true)
    const pos = guard.geometry.attributes.position
    const matrix = wheel.matrixWorld.clone().invert().multiply(guard.matrixWorld)
    let min = Infinity,
      nose = -Infinity,
      crown = -Infinity
    for (let i = 0; i < pos.count; i++) {
      vertex.fromBufferAttribute(pos, i).applyMatrix4(matrix)
      if (Math.abs(vertex.x) <= 0.036) min = Math.min(min, Math.hypot(vertex.y, vertex.z))
      vertex.fromBufferAttribute(pos, i)
      nose = Math.max(nose, vertex.z + fork.position.z)
      crown = Math.max(crown, vertex.y + fork.position.y)
    }
    assert(min > 0.308 && min < 0.34, 'inner guard radius ' + min)
    assert(nose > 0.84 && nose < 0.86, 'short tip at ' + nose)
    assert(crown > 0.625 && crown < 0.64, 'crown height ' + crown)
  }
})
