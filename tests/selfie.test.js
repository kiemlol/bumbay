import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Plaza } from '../src/plaza.js'

test('Selfie lens crops the distal paw, keeps the sleeve and restores the external rig for all eleven pets', async () => {
  // No WebGL readback needed: measure the real triangles during each camera
  // pass and verify the physical rig immediately before and after it.
  const c = new Proxy(
    {},
    {
      get(obj, key) {
        return obj[key] ?? (() => c)
      },
    }
  )
  globalThis.document = { createElement: () => ({ getContext: () => c }) }
  try {
    const { actor, friends, names } = await import('../src/actors.js')
    const { phoneRig } = await import('../src/phone/rig.js')
    const bytes = (name) => new Uint8Array(readFileSync(new URL('../public/' + name, import.meta.url)))
    const { scene: crew } = await new GLTFLoader().parseAsync(bytes('crew.glb').buffer, '')
    crew.add(await friends(bytes('friends.bin')))
    const h = new Plaza().hero
    for (const [id, name] of names.entries()) {
      const scene = new T.Scene()
      const camera = new T.PerspectiveCamera(52, 1, 0.18, 450)
      const rig = phoneRig(scene, crew)
      const m = actor(crew, scene, id)
      const state = {
        heading: 2.45,
        mode: 'selfie',
        finish: id % 3,
        peers: [],
        tap: 3,
        orbit: 0.7,
        dolly: 1,
        elevation: 0,
        tilt: 0,
      }
      for (let j = 0; j < 8; j++) {
        m.pose(h, j / 10, 0.1, true)
        m.root.scale.setScalar(1.118)
        rig.pose(m, state, j / 10, 0.1)
        m.skin()
      }
      const arm = m.parts['Arm-1'],
        paw = m.parts['Paw-1']
      const source = arm.children.find((o) => o.isMesh)
      const saved = source.geometry.attributes.position.array.slice()
      const original = paw.getWorldPosition(new T.Vector3())
      const mesh = () => scene.getObjectByName('Selfie · right sleeve')
      const frame = () => {
        rig.draw(camera, state, h, 1, 0.05)
        camera.updateProjectionMatrix()
        camera.updateMatrixWorld(true)
      }
      for (const aspect of [390 / 844, 844 / 390, 1]) {
        camera.aspect = aspect
        for (const zoom of [0.5, 1, 2, 4, 8]) {
          state.zoom = zoom
          for (const tilt of [-1.05, 0, 1.21]) {
            state.tilt = tilt
            frame()
            rig.render(
              {
                render() {
                  scene.updateMatrixWorld(true)
                  assert.equal(arm.visible, false)
                  const sleeve = mesh()
                  assert.ok(sleeve.visible)
                  assert.equal(sleeve.material, source.material)
                  assert.equal(sleeve.geometry.attributes.color, source.geometry.attributes.color)
                  const p = sleeve.geometry.attributes.position
                  const lens = new T.Matrix4().multiplyMatrices(camera.matrixWorldInverse, sleeve.matrixWorld)
                  const v = new T.Vector3()
                  const portrait = aspect < 0.6 && zoom === 1 && tilt === 0
                  const shoulder = new T.Box3(),
                    forearm = new T.Box3()
                  let visible = 0,
                    hiddenPaw = 0
                  for (let k = 0; k < p.count; k++) {
                    v.fromBufferAttribute(p, k).applyMatrix4(lens)
                    const depth = -v.z
                    v.applyMatrix4(camera.projectionMatrix)
                    const inFrame = depth >= camera.near && Math.abs(v.x) < 1 && Math.abs(v.y) < 1
                    if (inFrame) visible++
                    const along = -source.geometry.attributes.position.getY(k)
                    if (portrait) {
                      if (Math.abs(along - 0.16) < 0.005) shoulder.expandByPoint(v)
                      if (Math.abs(along - 0.47) < 0.005) forearm.expandByPoint(v)
                    }
                    if (along > 0.85) {
                      assert.equal(inFrame, false, [name, aspect, zoom, tilt, k].join(' '))
                      hiddenPaw++
                    }
                  }
                  if (portrait) {
                    // Both are full cross sections before cropping. The nearer
                    // one must be visibly wider and pass below the face.
                    const upper = shoulder.getSize(v).x
                    const ratio = forearm.getSize(v).x / upper
                    assert.ok(upper > 0 && ratio > 1.28 && ratio < 1.9, name)
                    assert.ok(forearm.max.x < 0 && forearm.max.y < shoulder.max.y, name)
                    assert.ok(forearm.min.x < shoulder.min.x, name)
                  }
                  if (zoom === 1 && tilt === 0) {
                    // Project the real ear vertices at the neutral selfie angle.
                    m.parts.Face.traverseVisible((o) => {
                      if (!o.isMesh || !o.name.startsWith('Ear')) return
                      const verts = o.geometry.attributes.position
                      const matrix = new T.Matrix4().multiplyMatrices(
                        camera.matrixWorldInverse,
                        o.matrixWorld
                      )
                      const bounds = new T.Box3()
                      for (let j = 0; j < verts.count; j++) {
                        v.fromBufferAttribute(verts, j)
                        if (o.isSkinnedMesh) o.applyBoneTransform(j, v)
                        bounds.expandByPoint(v.applyMatrix4(matrix).applyMatrix4(camera.projectionMatrix))
                      }
                      assert.ok(
                        bounds.min.x >= -1 && bounds.max.x <= 1 && bounds.max.y <= 1,
                        [name, aspect, bounds.min.x, bounds.max.x, bounds.max.y].join(' ')
                      )
                    })
                  }
                  assert.ok(hiddenPaw > 0)
                  if (zoom <= 1 && tilt === 0) assert.ok(visible > 0, name)
                },
              },
              camera,
              state
            )
            assert.ok(arm.visible && !mesh().visible)
            assert.ok(original.distanceTo(paw.getWorldPosition(new T.Vector3())) < 1e-6)
          }
        }
      }
      assert.deepEqual(saved, source.geometry.attributes.position.array)
      if (name === 'Croc') {
        // Switch outfits on a cached lens mesh. Its fabric pattern must
        // still sample original bind coordinates right through the cuff.
        state.zoom = 1
        state.tilt = 0
        for (const top of [5, 4, 0]) {
          m.dress({ wear: [0, top, 0, 0], colors: [0, 1, 0, 0] })
          const rest = source.geometry.attributes.nap
          const originalNap = rest.array.slice()
          frame()
          rig.render({ render() {} }, camera, state)
          const nap = mesh().geometry.attributes.nap
          assert.notEqual(nap, rest)
          let fabric = 0,
            fur = 0
          for (let i = 0; i < nap.count; i++) {
            assert.equal(nap.getW(i), rest.getW(i))
            if (rest.getW(i) < 0.25) {
              assert.equal(nap.getY(i), rest.getY(i))
              fabric++
            } else if (nap.getY(i) < rest.getY(i)) fur++
          }
          assert.equal(fabric > 0, top !== 0)
          assert.ok(fur > 0)
          assert.deepEqual(rest.array, originalNap)
        }
      }
      for (const [mode, inspect] of [
        ['selfie', true],
        ['rear', false],
        ['home', false],
      ]) {
        Object.assign(state, { mode, inspect })
        frame()
        rig.render(
          {
            render() {
              assert.ok(arm.visible && !mesh().visible)
            },
          },
          camera,
          state
        )
      }
      Object.assign(state, { mode: 'selfie', inspect: false })
      frame()
      assert.throws(
        () =>
          rig.render(
            {
              render() {
                throw Error('Interrupted frame')
              },
            },
            camera,
            state
          ),
        /Interrupted frame/
      )
      assert.ok(arm.visible && !mesh().visible)
    }
  } finally {
    delete globalThis.document
  }
})
