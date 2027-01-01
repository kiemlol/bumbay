import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group, PerspectiveCamera } from 'three'
import { frames, titles, publicPlate } from '../src/nameplates.js'
import { plateArt } from '../src/plate-art.js'
import { createPlateLayer, inNameRange } from '../src/plate-layer.js'

test('Plates default to mint, accept only known styles and render profile names as text', () => {
  const name = 'Tí <img src=x> & Tèo'
  const basic = { name, frame: 'mint', title: 'new' }
  assert.deepEqual(publicPlate({ name }), basic)
  assert.deepEqual(publicPlate({ name, plate: { title: 'admin', frame: 'toString' } }), basic)
  const variants = new Set()
  for (const frame of frames)
    for (const title of titles) {
      const html = plateArt({ frame, title, name })
      assert.ok(html.includes('Tí &lt;img src=x&gt; &amp; Tèo'))
      assert.ok(!html.includes('<img'))
      assert.equal(html.includes('bbCrest'), title === 'admin')
      variants.add(html)
    }
  assert.equal(variants.size, 20)
})

test('Only other visible players have a plate, which follows their rig and disappears on exit', () => {
  const children = new Set()
  globalThis.document = {
    createElement: () => ({
      style: {},
      remove() {
        children.delete(this)
      },
    }),
  }
  globalThis.innerWidth = 390
  globalThis.innerHeight = 844
  const layer = createPlateLayer({ append: (node) => children.add(node) })
  const camera = new PerspectiveCamera(60, 390 / 844, 0.1, 100)
  const roster = new Map()
  const peer = (user, z) => {
    const root = new Group()
    root.position.set(0, -2, z)
    roster.set(user, { model: { root, id: 0, hat: 0 }, user, plate: publicPlate({ name: user }) })
    return root
  }
  peer('self', -10)
  const friend = peer('Smile', -10)
  peer('behind', 5)
  peer('mist', -80)
  const viewer = { x: 0, z: 0 }
  const render = () => layer(roster, camera, { far: 60 }, 'self', viewer)
  render()
  assert.equal(children.size, 1)
  const [node] = children
  assert.match(node.innerHTML, /Smile/)
  const before = node.style.transform
  roster.get('Smile').sleeping = true
  render()
  assert.equal(node.style.transform, before)
  friend.position.y += 0.5
  render()
  assert.notEqual(node.style.transform, before)
  roster.get('Smile').plate = { name: 'Smile', title: 'vip', frame: 'coral' }
  render()
  assert.match(node.innerHTML, /rank-vip/)
  assert.match(node.innerHTML, /frame-coral/)
  // Moving the camera away from the character does not move the cutoff.
  roster.delete('behind')
  camera.position.z = 30
  camera.updateMatrixWorld()
  viewer.z = 6
  render()
  assert.equal(children.size, 1)
  viewer.z += 0.1
  render()
  assert.equal(children.size, 0)
  assert.equal(roster.get('Smile').model.root, friend)
  viewer.z = 5.9
  render()
  assert.equal(children.size, 1)
  roster.clear()
  render()
  assert.equal(children.size, 0)
})

test('Name range uses ground distance, even on a raised deck or on a diagonal', () => {
  const viewer = { x: -10, z: 3, y: 4 }
  assert.ok(inNameRange(viewer, { x: 6, z: 3, y: 9 }))
  assert.ok(inNameRange(viewer, { x: -22, z: 13 }))
  assert.ok(!inNameRange(viewer, { x: -22, z: 14 }))
})
