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
                  let visible = 0,
                    hiddenPaw = 0
                  for (let k = 0; k < p.count; k++) {
                    v.fromBufferAttribute(p, k).applyMatrix4(lens)
                    const depth = -v.z
                    v.applyMatrix4(camera.projectionMatrix)
                    const inFrame = depth >= camera.near && Math.abs(v.x) < 1 && Math.abs(v.y) < 1
                    if (inFrame) visible++
                    if (source.geometry.attributes.position.getY(k) < -0.85) {
                      assert.equal(inFrame, false, [name, aspect, zoom, tilt, k].join(' '))
                      hiddenPaw++
                    }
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
