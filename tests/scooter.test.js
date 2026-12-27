import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Scene, Vector3 } from 'three'
import { harness } from '../tools/headless.mjs'
import {
  mount,
  setBikeView,
  wheelPlane,
  axle,
  bikeFits,
  roadPitch,
  bikeScale,
  riderSeat,
  pillionSeat,
} from '../src/scooter.js'
import { blocked, bridges, deckHeight, pads } from '../src/town.js'

const { actors, physics, Plaza, dt, style } = await harness()
const { parseBike, scooter, releaseRider, grip } = await import('../src/riders.js')
after(() => physics.clear())

const advance = (g, buttons, seconds) => {
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    assert.equal(g.step(buttons, dt), -1)
    const h = g.hero
    if (g.bike) assert(bikeFits(h.x, h.z, h.a, !!g.bike.passenger))
  }
}
function close(actual, expected, epsilon = 0.0001) {
  assert(Math.abs(actual - expected) < epsilon, actual + ' ≠ ' + expected)
}

test('Summon, steering, braking and reverse stay separate from jumping, combat, fishing and doors', () => {
  const g = new Plaza()
  g.visit(3)
  for (const id of [-1, 4, 1.3]) assert(!mount(g, id))
  assert(mount(g, 2))
  assert.equal(g.route.length, 0)
  assert.equal(g.destination, -1)
  assert(!mount(g, 1))
  g.cast()
  assert(!g.fishing)
  const initial = g.hero.a
  advance(g, { jump: true }, 1.25)
  assert(g.hero.on && !g.hero.punch)
  assert(g.bike.speed > 12 && g.bike.roll !== 0)
  assert.equal(g.bike.view, 0)
  assert(g.bike.passenger === 2)
  advance(g, { x: -1, z: -1 }, 0.2)
  assert(g.bike.steer > 0 && g.bike.lean < 0 && g.hero.a !== initial)
  advance(g, { hit: true }, 0.72)
  assert.equal(g.bike.speed, 0)
  assert(g.bike.brake && !g.hero.punch)
  advance(g, { z: 1 }, 0.27)
  assert(g.bike.speed < 0)
  setBikeView(g, 1)
  advance(g, {}, 0.8)
  close(g.viewAngle, g.orbit, 0.06)
  const h = g.hero
  const p = g.friends[1]
  close(Math.hypot(p.x - h.x, p.z - h.z), bikeScale * Math.hypot(pillionSeat.z, pillionSeat.x))
  g.use()
  assert(!g.bike && !blocked(h.x, h.z) && !blocked(p.x, p.z))
  assert(Math.hypot(p.x - h.x, p.z - h.z) > 2.1)
  advance(g, {}, 0.5)
  assert(Math.hypot(p.x - h.x, p.z - h.z) < 3.65)
  advance(g, { jump: true }, 0.25)
  assert(!h.on)
  assert(!mount(g))
  g.reset()
  assert(mount(g))
  g.explore(2)
  assert(!g.bike && g.route.length > 0)
  g.reset()
  g.leaveHall(1)
  assert(!mount(g))
})

test('Both wheels stay on all three raised spans. Rider and companion can alight at the crown', () => {
  for (const span of bridges) {
    const g = new Plaza()
    const h = g.hero
    Object.assign(h, { x: span.x, z: span.start - 0.5 })
    assert(mount(g, 3))
    close(h.a, Math.PI)
    let crest = 0
    while (h.z > span.z) {
      assert(g.time < 4)
      advance(g, { z: -1 }, dt)
      const { height, tilt } = wheelPlane(h.x, h.z, h.a)
      assert(tilt * (h.z - span.z) <= 0.0001)
      for (const s of [-1, 1]) {
        const wheel = height - s * axle * Math.sin(tilt)
        close(wheel, deckHeight(h.x, h.z - s * axle), 0.08)
      }
      crest = Math.max(h.y, crest)
    }
    close(crest, span.crown, 0.02)
    g.stop()
    for (const f of [h, g.friends[2]]) {
      assert(!blocked(f.x, f.z))
      close(f.y, deckHeight(f.x, f.z))
    }
    advance(g, {}, 0.5)
    const p = g.friends[2]
    assert(!blocked(p.x, p.z))
    close(p.y, deckHeight(p.x, p.z))
    assert(mount(g, 1))
    advance(g, { z: -1 }, 1.93)
    assert(h.z < span.end)
  }
})

test('Railing and venue walls stop a full-speed scooter. Backing out works without opening a hall', () => {
  const g = new Plaza()
  assert(mount(g))
  for (const [x, z, a] of [
    [0, 16, Math.PI],
    [pads[0].x, 14, 0],
  ]) {
    Object.assign(g.hero, { x, z, a })
    assert(bikeFits(x, z, a, false))
    advance(g, { z: -1, dash: true }, 3)
    const stop = g.hero.z
    assert(g.bike.obstructed && !g.bike.speed && !g.door && g.near === -1)
    assert(Math.abs(stop - z) > 4)
    assert(!bikeFits(x, stop + 0.3 * Math.cos(a), a, false))
    advance(g, { z: 1 }, 0.7)
    assert(Math.abs(g.hero.z - stop) > 1.5)
    advance(g, { hit: true }, 0.4)
  }
  assert(roadPitch({ x: -35, z: -13 }, Math.PI / 2, 12, 4.2, 0.1) > 0.46)
})

test('All 12 pairs keep their plaza size, arm span and short seated legs in both styles', async () => {
  const model = await parseBike(readFileSync('public/sh.bin'))
  const steering = model.getObjectByName('Steering')
  const vehicle = scooter(new Scene(), model)
  close(model.scale.x, 2.05)
  const point = (m, key, v = new Vector3()) => model.worldToLocal(m.parts[key].localToWorld(v))
  const one = new Vector3(1, 1, 1)
  const g = new Plaza()
  assert(mount(g, 1))
  const cases = [
    { steer: 0, speed: 0, compression: 0, t: 0.1 },
    { steer: -0.36, speed: -5.4, compression: -0.025, t: 1.68 },
    { steer: 0.36, speed: 21, compression: 0.07, t: 0.56 },
    { steer: -0.36, speed: 21, compression: 0.07, t: 0.56 },
    { steer: 0.36, speed: -5.4, compression: -0.025, t: 1.68 },
  ]
  for (const variant of [0, 1]) {
    style.legs = variant
    for (const m of actors)
      for (const passenger of actors) {
        if (passenger === m) continue
        for (const { steer, speed, compression, t } of cases) {
          Object.assign(g.bike, { steer, lean: -steer * 0.48, speed, compression, roll: 3.1 })
          vehicle.place(g)
          for (const [a, back] of [
            [m, false],
            [passenger, true],
          ]) {
            a.pose(back ? g.friends[0] : g.hero, t, dt, true)
            vehicle.rider(a, g.bike, back, t)
            a.root.updateMatrixWorld(true)
            assert(a.root.scale.equals(one.clone().multiplyScalar(back ? 0.94 : 1.118)))
            assert(a.pivot.scale.equals(one))
            const pelvis = point(a, 'Pelvis')
            close(pelvis.distanceTo(back ? pillionSeat : riderSeat), 0)
            for (const s of [-1, 1]) {
              const arm = a.parts['Arm' + s]
              close(arm.position.distanceTo(arm.userData.rest), 0)
              for (const part of ['Arm', 'Elbow', 'Paw', 'Leg']) assert(a.parts[part + s].scale.equals(one))
              close(a.parts['Elbow' + s].position.length(), 0.52)
              close(a.parts['Paw' + s].position.length(), 0.486)
              const { nap, position } = arm.children.find((n) => n.isMesh).geometry.attributes
              for (let i = 0; i < position.count; i += 13) {
                close(position.getX(i), nap.getX(i))
                close(position.getY(i), nap.getY(i))
                close(position.getZ(i), nap.getZ(i))
              }
              // Foot centres in chassis space. Both feet stay close to
              // the hips, clear of the board and pegs, even in a turn.
              const foot = point(
                a,
                'Leg' + s,
                variant ? new Vector3(0, -0.216, 0) : new Vector3(s * 0.017, -0.477, 0.107)
              )
              assert(foot.y > (back ? 0.4 : 0.27) + 0.18 && foot.y < pelvis.y)
              const offset = foot.sub(pelvis).multiplyScalar(bikeScale / a.root.scale.x)
              assert(offset.length() < 0.86)
              if (back) {
                assert(s * offset.x > 0.5 && Math.abs(offset.z) < 0.23)
              } else {
                assert(s * offset.x > 0.32 && offset.z > 0.3)
              }
            }
          }
          const pelvis = point(passenger, 'Pelvis')
          assert(point(passenger, 'Chest').x > pelvis.x + 0.135)
          assert(point(passenger, 'Eyes').x > point(m, 'Eyes').x + 0.38)
          for (const s of [-1, 1]) {
            close(point(m, 'Paw' + s).distanceTo(grip(steering, s)), 0)
            const paw = point(passenger, 'Paw' + s)
            const at = m.model.worldToLocal(model.localToWorld(paw))
            close(at.x * s, (s > 0 ? 0.766 : 0.655) + (m.id === 2 ? 0.04 : 0))
            close(at.y, 0.639 + (s > 0 ? 0.286 : 0.52))
            close(at.z, s > 0 ? -0.185 : -0.417)
          }
        }
        for (const a of [m, passenger]) {
          releaseRider(a)
          assert(!a.onBike)
          close(a.root.quaternion.w, 1)
        }
      }
  }
  style.legs = 0
})

test('Rapier resumes both plush bodies after riding and preserves the other two slots', () => {
  const g = new Plaza(),
    order = [0, 1, 2, 3]
  const step = (b, n) => {
    for (let i = 0; i < n; i++) {
      g.step(b, dt)
      physics.step(g, order, dt, true)
    }
  }
  step({}, 5)
  assert(mount(g, 1))
  step({ z: -1 }, 90)
  assert(!g.hero.physical && !g.friends[0].physical)
  assert(g.friends.slice(1).every((f) => f.physical.active))
  g.stop()
  step({}, 70)
  for (const f of [g.hero, ...g.friends]) {
    assert(f.physical.active)
    assert(Math.hypot(f.x - f.physical.base.x, f.z - f.physical.base.z) < 0.7)
  }
})
