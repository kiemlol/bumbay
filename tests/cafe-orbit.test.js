import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { tableView, dragOrbit, pickPlayer } from '../src/cafe/orbit.js'
import { chair, layout } from '../src/cafe/plan.js'
import { tableEffects, antics } from '../src/cafe/playthings.js'

const index = 5,
  center = layout[index]
const seats = Array.from({ length: 6 }, (_, i) => ({ id: 'seat' + i, chair: i }))
const guests = new Map(
  seats.map((p) => {
    const { x, z } = chair(index, p.chair)
    return [p.id, { head: new T.Vector3(x, 3, z), right: new T.Vector3(x + 0.55, 1.9, z) }]
  })
)
const camera = new T.PerspectiveCamera(53, 1, 0.08, 87)
const orbit = tableView()
function setView(mode, yaw = 0, pitch = 0, aspect = 390 / 844) {
  camera.aspect = aspect
  orbit(camera, center, seats[0], { yaw, pitch }, mode, 0.016, true)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
}
test('Pan and initial spectator views include all six seated players and pick the nearest valid player', () => {
  const raycaster = new T.Raycaster()
  for (const mode of ['pan', 'out'])
    for (const aspect of [390 / 844, 844 / 390, 1])
      for (let i = 0; i < 12; i++) {
        setView(mode, (i * Math.PI) / 6, 0, aspect)
        for (const p of seats) {
          const head = guests.get(p.id).head
          for (const h of [1, 3, 4.17]) {
            const v = new T.Vector3(head.x, h, head.z).project(camera)
            assert(Math.abs(v.x) < 0.94 && Math.abs(v.y) < 0.85)
          }
          raycaster.setFromCamera(head.clone().project(camera), camera)
          assert.equal(pickPlayer(raycaster.ray, { seats }, index, guests, seats[0].id, true), p.id)
          assert.equal(
            pickPlayer(raycaster.ray, { seats }, index, guests, seats[0].id, false),
            p.chair ? p.id : undefined
          )
          assert.equal(
            pickPlayer(raycaster.ray, { seats: [{ ...p, out: true }] }, index, guests, 'self', true),
            undefined
          )
        }
      }
})
test('Free orbit can pass a full revolution, descend and return to overhead', () => {
  const start = { yaw: 0, pitch: 0 }
  const low = dragOrbit(start, 890, -510, 390, 844)
  assert(Math.abs(low.yaw) > Math.PI * 2)
  setView('out', low.yaw, low.pitch)
  assert(camera.getWorldDirection(new T.Vector3()).y > -0.35)
  const top = dragOrbit(low, 0, 610, 390, 844)
  setView('out', top.yaw, top.pitch)
  assert(camera.getWorldDirection(new T.Vector3()).y < -0.999)
  assert.deepEqual(start, { yaw: 0, pitch: 0 })
})
test('Fuse billboard stays anchored to its owner through rotation and disappears on defuse', () => {
  const parent = new T.Group()
  parent.position.set(center.x, 1.68, center.z)
  const fx = tableEffects(parent, {
    paper: (node, key, w, h) => {
      const mesh = new T.Mesh(new T.PlaneGeometry())
      mesh.scale.set(w, h, 1)
      node.add(mesh)
      return mesh
    },
  })
  const t = { phase: 'play', game: 'cats', stage: 'fuse', turn: seats[3].id, seats, until: 4600 }
  const head = guests.get(t.turn).head
  for (const yaw of [0, 1, 2, 4, 5]) {
    setView('out', yaw)
    fx(t, guests, 2100, camera)
    const marker = parent.getObjectByName('Mèo nổ')
    const world = marker.getWorldPosition(new T.Vector3())
    assert(world.y > head.y + 1.7)
    const card = world.project(camera),
      actor = head.clone().project(camera)
    assert(Math.abs(card.x - actor.x) < 0.09 && card.y > actor.y)
  }
  // The holder keeps the large private countdown and first-person HUD.
  fx(t, guests, 2150, camera, t.turn)
  assert(!parent.getObjectByName('Mèo nổ').visible)
  fx(t, guests, 2200, camera, seats[1].id)
  assert(parent.getObjectByName('Mèo nổ').visible)
  t.stage = 'play'
  fx(t, guests, 2300, camera)
  assert(!parent.getObjectByName('Mèo nổ').visible)
})
test('Toy motion follows the round clock and all reactions return to rest', () => {
  const [actor, target] = seats
  const parent = new T.Group(),
    fx = tableEffects(parent)
  const t = { phase: 'play', game: 'cats', stage: 'play', seats }
  for (const item of ['stone', 'pie', 'banana', 'bomb']) {
    t.pranks = [{ id: actor.id, target: target.id, item, at: 0 }]
    assert.equal(antics(t, actor, 370).take, 1)
    assert(!antics(t, target, 1230))
    assert.equal(antics(t, target, 1640).daze, 1)
    assert(!antics(t, target, 4500))
    for (const now of [0, 326, 661, 989, 1300, 1481, 2050, 3990, 4501]) fx(t, guests, now, camera)
    assert.equal(parent.children.length, 1)
    assert.equal(parent.children[0].visible, false)
  }
})

test('Magnet view picks only opponents still in play with at least one card', () => {
  const targets = seats.map((p) => ({
    ...p,
    count: p.chair === 3 ? 0 : 2,
    wait: p.chair === 4,
    out: p.chair === 5,
  }))
  const raycaster = new T.Raycaster()
  for (const aspect of [390 / 844, 844 / 390])
    for (let i = 0; i < 6; i++) {
      setView('pan', (i * Math.PI) / 3, 0, aspect)
      for (const p of targets) {
        raycaster.setFromCamera(guests.get(p.id).head.clone().project(camera), camera)
        assert.equal(
          pickPlayer(raycaster.ray, { seats: targets }, index, guests, seats[0].id, 'steal'),
          [1, 2].includes(p.chair) ? p.id : undefined
        )
        assert.equal(
          pickPlayer(raycaster.ray, { seats: targets }, index, guests, seats[0].id, 'pan'),
          p.chair < 4 ? p.id : undefined
        )
      }
    }
})
