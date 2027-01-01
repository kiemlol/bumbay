import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Group, Vector3 } from 'three'
import { harness } from '../tools/headless.mjs'
import { actor, friends, names } from '../src/actors.js'
import { setMouthOpen, speechAperture, mouthOrigin } from '../src/mouth.js'

const { scene, Plaza, dt } = await harness()
scene.add(await friends(readFileSync('public/friends.bin')))

// Measure the shipped mesh, including skinning and the rig's bind transform.
// Positions are compared in face space to exclude breathing and idle head tilt.
function local(m, mesh, i) {
  const p = mesh.getVertexPosition(i, new Vector3())
  return m.parts.Face.worldToLocal(mesh.localToWorld(p))
}
function frame(m, level) {
  setMouthOpen(m, level)
  m.root.updateMatrixWorld(true)
  m.root.traverseVisible((o) => o.skeleton?.update())
}
function closest(m, mesh, target) {
  let index
  let best = Infinity
  for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
    const d = local(m, mesh, i).distanceToSquared(target)
    if (d < best) {
      index = i
      best = d
    }
  }
  return index
}

test('All eleven lower lips or bills pivot independently from the skull and return to their bind position', () => {
  for (const [id, name] of names.entries()) {
    const m = actor(scene, new Group(), id)
    const { Face, Jaw, Tongue, Bill, BillLower, Tummy } = m.parts
    assert.ok(Jaw.isBone && Jaw.parent === Face, name)
    assert.ok(Tongue.isBone && Tongue.parent === Jaw, name)
    assert.ok(Tummy.children[0].skeleton.bones.includes(Jaw), name)
    if (BillLower) assert.equal(BillLower.parent, Jaw)
    if (name !== 'Chirp') assert.ok(Tummy.children[0].skeleton.bones.includes(Tongue), name)
    frame(m, 0)
    const center = new Vector3().fromArray(Jaw.userData.lip).add(Jaw.position)
    const lip = name === 'Chirp' ? BillLower.children[0] : Tummy.children[0]
    const j = closest(m, lip, center.clone().add(new Vector3(0, -0.017, 0)))
    const lo = local(m, lip, j)
    const fixed = local(m, Bill.children[0], 0)
    const tip = BillLower && closest(m, BillLower.children[0], center)
    const lower = BillLower && local(m, BillLower.children[0], tip)
    frame(m, 0.31)
    const speech = lo.y - local(m, lip, j).y
    frame(m, 1)
    const open = lo.y - local(m, lip, j).y
    assert.ok(open > 0.08 && open < 0.25, name + ' full travel ' + open)
    assert.ok(speech > open * 0.25 && speech < open * 0.34, name + ' speech ' + speech)
    assert.ok(local(m, Bill.children[0], 0).distanceTo(fixed) < 1e-5, name)
    if (lower) assert.ok(local(m, BillLower.children[0], tip).y < lower.y - 0.09, name)
    assert.ok(Tongue.rotation.x < 0 && Jaw.rotation.x > 0, name)
    frame(m, -1)
    assert.ok(local(m, lip, j).distanceTo(lo) < 1e-5, name)
  }
})

test('Voice envelopes are damped per player, small even at full volume and suppressed by the breath action', () => {
  const h = new Plaza().hero
  const m = actor(scene, new Group(), 10)
  const other = actor(scene, new Group(), 10)
  const { Jaw } = m.parts
  for (const level of [NaN, Infinity, -1, 0, 0.04]) assert.equal(speechAperture(level), 0)
  assert.equal(speechAperture(1.5), speechAperture(1))
  h.mouthOpen = 0
  let t = 0
  function tick() {
    m.pose(h, (t += dt), dt)
    m.skin()
    return Jaw.rotation.x / Jaw.userData.gape
  }
  assert.equal(tick(), 0)
  h.mouthOpen = 1
  const first = tick()
  assert.ok(first > 0 && first < 0.15)
  for (let i = 0; i < 45; i++) tick()
  assert.ok(tick() <= 0.311 && tick() > 0.3)
  assert.equal(Math.abs(other.parts.Jaw.rotation.x), 0)
  h.balloon = { age: 1.2, release: -1 }
  assert.equal(tick(), 1)
  assert.ok(m.air.wind.position.distanceTo(mouthOrigin(m.parts, new Vector3())) < 1e-6)
  h.balloon.age = 2.3
  assert.equal(tick(), 0)
  h.balloon.release = 0.43
  assert.ok(tick() > 0.7)
  h.balloon = null
  h.mouthOpen = 0
  assert.ok(tick() > 0 && tick() < 0.31)
  for (let i = 0; i < 65; i++) tick()
  assert.equal(tick(), 0)
  h.mouthOpen = 0.6
  assert.ok(tick() > 0)
  m.hide()
  assert.equal(Jaw.rotation.x, 0)
  assert.equal(m.aperture, 0)
})
