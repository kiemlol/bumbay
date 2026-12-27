import { createPort } from '/src/port.js'
import { createStage } from '/src/stages.js'
import { ocean } from '/src/sea.js'
import { footfalls } from '/src/footfalls.js'
import * as T from '@THREE'
import { actor, loadCrew } from '/src/actors.js'
import { Plaza } from '/src/plaza.js'
import { Match, dt } from '/src/rules.js'
import { clothes } from '/src/wardrobe.js'
import { PhysicsWorld, initPhysics } from '/src/physics.js'
await initPhysics()
const phys = new PhysicsWorld()
const crew = await loadCrew()
const renderer = new T.WebGLRenderer({ antialias: true })
renderer.setSize(innerWidth, innerHeight)
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
const scene = new T.Scene()
const feet = footfalls(scene)
const sky = new T.HemisphereLight(0xfffcfc, 0xffd4d6, 1.61)
const sun = new T.DirectionalLight(0xffedca, 1.98)
sun.position.set(-10, 19, 9)
sun.castShadow = true
sun.shadow.mapSize.set(1024, 1024)
Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, far: 58 })
sun.shadow.bias = -0.00025
sun.shadow.normalBias = 0.024
const rim = new T.DirectionalLight(0xdfeeff, 1.24)
rim.position.set(3, 5, -7)
scene.add(sky, sun, sun.target, rim)
const aspect = innerWidth / innerHeight
const cam = new T.PerspectiveCamera(31, aspect, 0.1, 90)
const bg = new T.Mesh(
  new T.PlaneGeometry(140, 140),
  new T.MeshStandardMaterial({ color: 0x95cacc, roughness: 0.9 })
)
bg.rotation.x = -Math.PI * 0.5
bg.receiveShadow = true
scene.background = new T.Color(0xade6e4)
scene.fog = new T.Fog(0xade6e4, 12, 28)
scene.add(bg)
const actors = [0, 1, 2, 3].map((i) => actor(crew, scene, i))
function camera(x, y, z, range, angle, height) {
  cam.position.set(x + range * Math.sin(angle), y + height, z + range * Math.cos(angle))
  cam.lookAt(x, y, z)
}
function pose(id, f, t, dt, set) {
  const a = actors[id]
  a.pose(f, t, dt, false, set)
  a.root.scale.setScalar(f.physical?.size ?? 1)
  a.skin()
}
let area = -1,
  lobbyRef
const room = new T.WebGLRenderTarget(innerWidth, innerHeight, { samples: 2, colorSpace: T.SRGBColorSpace })
function backdrop(id) {
  if (id === area) return
  area = id
  let back
  if (id < 2) {
    const plazaRef = id === 0 ? stroll : plaza
    if (!lobbyRef) lobbyRef = createPort(renderer, crew)
    const { updateBoardwalk, scene, platforms, light, crewModels } = lobbyRef
    back = scene
    back.fog.near = 13
    back.fog.far = 74
    light.position.set(-12, 19, 10)
    light.target.position.set(-2, 0, 0)
    crewModels.forEach((a) => a.hide())
    updateBoardwalk.update(3.1, cam, plazaRef)
    platforms.forEach((p) => p.animate(3.1, 0.2, 1))
  } else {
    back = new T.Scene()
    back.background = new T.Color(0x58dff7)
    back.fog = new T.Fog(0x96eaff, 15, 48)
    back.add(sun.clone(), rim.clone(), sky.clone())
    const bay = ocean(back)
    bay.update(3, false)
    bay.uniforms.deck.value.set(lift.w, lift.d)
    const stage = createStage(back, games[id])
    stage.update(games[id], 3, 0)
  }
  renderer.setRenderTarget(room)
  // In the reverse shot a lantern occupies the camera position.
  // Clip foreground set dressing while keeping the arena and cast intact.
  const near = cam.near
  if (id === 4) {
    cam.near = 7.3
    cam.updateProjectionMatrix()
  }
  renderer.render(back, cam)
  cam.near = near
  cam.updateProjectionMatrix()
  renderer.setRenderTarget(null)
  scene.background = room.texture
  bg.material = new T.ShadowMaterial({ color: 0x4b3052, opacity: 0.254 })
}
const plaza = new Plaza()
const stroll = new Plaza(),
  lift = new Match(0, 4),
  hit = new Match(0, 4)
Object.assign(stroll.hero, { x: -4.18, z: 6.9, a: 1.49 })
Object.assign(plaza.hero, { x: -1.82, z: 4.35, a: -1.92 })
function ring(game, x1, x2) {
  const [p, q, c, d] = game.fighters
  c.out = d.out = true
  Object.assign(p, { x: x1, z: 0, a: Math.PI * 0.5 })
  Object.assign(q, { x: x2, z: 0, a: -Math.PI * 0.5 })
}
ring(lift, -4.63, -3.26)
ring(hit, -2.35, -0.77)
const side = new Match(0, 4)
ring(side, -3.52, 2.94)
const bash = new Match(0, 4),
  drop = new Match(0, 4)
ring(bash, -4.18, -2.45)
ring(drop, -1.53, -0.12)
const pack = new Match(0, 4)
pack.fighters.forEach((f, i) => Object.assign(f, { x: (i - 1.5) * 2.59 - 0.89, z: -3.43, a: 0 }))
const games = [stroll, plaza, hit, lift, side, bash, drop, pack],
  cuts = [0, 117, 258, 346, 469, 578, 701, 815],
  roles = [
    [3, 1, 2, 0],
    [3, 0, 2, 1],
    [2, 3, 1, 0],
    [3, 1, 2, 0],
    [3, 0, 1, 2],
    [0, 3, 1, 2],
    [2, 3, 1, 0],
    [0, 3, 1, 2],
  ]
let frame = -1,
  section
function tick(j) {
  section = cuts.findLastIndex((c) => c <= j)
  const g = games[section],
    h = j - cuts[section],
    ids = roles[section]
  if (!h) for (const a of actors) a.hide()
  for (let k = 0; k < 3; k++) {
    switch (section) {
      case 0:
        g.step(
          {
            x: h < 20 ? 0.45 : h < 48 ? 1 : h < 73 ? -1 : 0,
            z: h >= 48 && h < 76 ? 0.26 : 0,
            jump: h === 69 && k === 0,
          },
          dt
        )
        break
      case 4:
        g.step([
          { x: h >= 7 && h < 20 ? 1 : 0, dash: h === 7 && k === 0 },
          { x: h >= 7 && h < 20 ? -1 : 0, dash: h === 7 && k === 0 },
        ])
        break
      case 1:
        g.step({ tap: k === 0 && [10, 20, 30].includes(h) }, dt)
        break
      case 2:
        g.step([{ hit: h === 9 && k === 0 }])
        break
      case 5:
        g.step([{ dash: h === 12 && k === 0, hit: h === 12 && k === 0 }])
        break
      case 7:
        g.step(
          g.fighters.map((f, i) => {
            const j = h - 2 * i
            if (j < 3) return {}
            if (j < 38) return { z: 0.37 }
            if (j < 57) return { z: 1 }
            if (j < 78) return {}
            if (j < 104) return { z: -1 }
            if (j < 123) return { x: 0.77 }
            if (j < 142) return { x: -0.86, z: 0.373 }
            if (j < 160) return { z: 0.29 }
            return {}
          })
        )
        break
      case 6:
        g.step([
          {
            grab: h >= 10 && h <= 42,
            jump: h === 42 && k === 0,
            x: h >= 21 && h <= 33 ? -0.083 : 0,
            z: h >= 21 && h <= 33 ? 0.48 : 0,
          },
        ])
        break
      case 3:
        g.step([{ grab: h >= 9 && h < 43, z: h >= 15 && h < 27 ? 0.18 : 0, x: h >= 15 && h < 27 ? 0.5 : 0 }])
        break
    }
    phys.step(g, ids)
  }
  const t = g.time ?? g.t
  pose(ids[0], g.hero || g.fighters[0], t, 1 / 30)
  if (section) pose(ids[1], g.friends?.[0] || g.fighters[1], t, 1 / 30)
  if (section === 7) {
    for (let i = 2; i < 4; i++) pose(ids[i], g.fighters[i], t, 1 / 30)
    camera(-0.06, 1.39, 0.55, 15.92, 0.037, 3.67)
  }
  if (section === 0) camera(0.01, 1.94, 7.48, 12.07, 0.08, 2.96)
  if (section === 1) camera(-3.97, 1.56, 3.92, 9.28, 0.041, 1.9)
  if (section === 2) camera(-0.07, 1.52, 0.12, 9.79, -0.14, 1.67)
  if (section === 3) camera(0.62, 1.49, 0, 14.75, 0.03, 4.44)
  if (section === 4) camera(-0.42, 1.68, 0, 13.94, 2.89, 2.82)
  if (section === 5) camera(1.78, 1.46, 0.12, 15.48, 0.128, 3.38)
  if (section === 6) camera(-0.941, 1.78, 1.49, 11.99, 1.12, 2.78)
}
window.runStudio = (j) => {
  while (frame < j) {
    tick(++frame)
    feet(actors, frame / 30)
  }
  backdrop(section)
  renderer.render(scene, cam)
  return [
    renderer.domElement.toDataURL('image/jpeg', 0.97),
    [renderer.info.render.calls, renderer.info.render.triangles],
  ]
}
