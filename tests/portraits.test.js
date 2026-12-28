import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Scene, Box3, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import '../tools/headless.mjs'
import { actor, names, friends } from '../src/actors.js'
import { emptySet } from '../src/wardrobe.js'

const { scene } = await new GLTFLoader().parseAsync(
  Uint8Array.from(readFileSync('public/crew.glb')).buffer,
  ''
)
scene.add(await friends(readFileSync('public/friends.bin')))

test('Ten distinct jaw and torso profiles exist in the shipped surfaces, before ears, fur colours or clothes', () => {
  const profiles = [],
    spacing = new Set()
  for (const id of names.keys()) {
    const { parts } = actor(scene, new Scene(), id)
    const p = parts.Tummy.children[0].geometry.attributes.position
    const body = []
    for (const height of [0.62, 0.84, 1.28, 1.48, 2, 2.18, 2.36, 2.52, 2.66]) {
      let width = 0,
        depth = 0
      for (let i = 0; i < p.count; i++) {
        if (Math.abs(p.getY(i) + 1.05 - height) > 0.04) continue
        width = Math.max(width, Math.abs(p.getX(i)))
        depth = Math.max(depth, p.getZ(i))
      }
      assert(width > 0.2 && depth > 0.2, names[id])
      body.push(width, depth)
    }
    for (const other of profiles) {
      // At least one visible head and torso cross section must change.
      assert(
        body.slice(0, 8).some((w, i) => Math.abs(w - other[i]) > 0.02),
        names[id] + ' torso'
      )
      assert(
        body.slice(8).some((w, i) => Math.abs(w - other[i + 8]) > 0.035),
        names[id] + ' head'
      )
    }
    profiles.push(body)
    const [x, y, z] = parts.Face.userData.optical
    assert(Math.abs(parts.Eyes.position.y - y) < 0.001 && z > parts.Eyes.position.z)
    spacing.add([x, y].join(','))
  }
  assert.equal(spacing.size, 10)
})

test('All ten fittings follow each face, knit to the same skin and restore the bare animal on removal', () => {
  for (const id of names.keys()) {
    const a = actor(scene, new Scene(), id)
    const { Tummy, Face, Tuft, Bow } = a.parts
    const [hat, lens] = Face.children.slice(-2),
      [shirt, scarf] = Tummy.children.slice(-2)
    const [w, d] = Face.userData.hatFit
    assert(hat.scale.equals(new Vector3(w, 1, d)))
    for (let style = 1; style <= 5; style++) {
      const outfit = emptySet()
      outfit.wear = [style, style, Math.min(style, 4), Math.min(style, 4)]
      a.dress(outfit)
      assert(hat.children.length && lens.children.length)
      for (const slot of [shirt, scarf]) {
        const mesh = slot.children[0]
        assert(mesh.isSkinnedMesh)
        assert.equal(mesh.skeleton, Tummy.children[0].skeleton)
        const dimensions = new Box3()
          .setFromBufferAttribute(mesh.geometry.attributes.position)
          .getSize(new Vector3())
        assert(dimensions.length() > 0 && Number.isFinite(dimensions.length()))
      }
      if (Tuft) assert(!Tuft.visible)
      if (Bow) assert(!Bow.visible)
    }
    a.dress(emptySet())
    assert([hat, lens, shirt, scarf].every((slot) => slot.children.length === 0))
    if (Tuft) assert(Tuft.visible)
    if (Bow) assert(Bow.visible)
  }
})
