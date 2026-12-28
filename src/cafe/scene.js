import * as T from 'three'
import { actor, plazaSize } from '../actors.js'
import { sit } from '../motion.js'
import { reach } from '../limbs.js'
import { decodeTown } from '../scenery.js'
import { chair, dist, layout } from './plan.js'
import { printShop } from './print.js'
const { PI, sin, cos, exp } = Math
const clamp = (x, min, max) => Math.max(min, Math.min(x, max))

function architecture(scene, library) {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: T.DoubleSide })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float fixture; varying float lamp; varying vec3 roomPos;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
        vec4 localPos=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          localPos=instanceMatrix*localPos;
        #endif
        roomPos=(modelMatrix*localPos).xyz;
        lamp=float(fixture==1.)+.38*float(fixture==3.);
        #include <project_vertex>
      `
      )
    shader.fragmentShader =
      'varying float lamp; varying vec3 roomPos;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        float pool=1.-smoothstep(1.4,4.35,length(mod(roomPos.xz-vec2(0.,.75),11.)-5.5));
        float windows=smoothstep(9.,20.,abs(roomPos.x));
        float counter=1.-smoothstep(1.,6.,length(vec2(mod(roomPos.x,7.)-3.5,roomPos.z+11.)));
        outgoingLight *= mix(vec3(.78,.75,.78),vec3(1.28,1.13,1.),max(pool*.8,counter));
        outgoingLight += diffuseColor.rgb*vec3(.59,.69,.88)*windows;
        outgoingLight += vec3(.84,.64,.28)*lamp;
        #include <opaque_fragment>
      `
      )
  }
  function part(key, x = 0, z = 0) {
    const mesh = new T.Mesh(library['May' + key], mat)
    mesh.position.set(x, 0, z)
    mesh.receiveShadow = true
    scene.add(mesh)
    return mesh
  }
  const bar = part('Bar'),
    left = part('Left'),
    right = part('Right'),
    front = part('Front')
  const l = part('LeafL', -1.8, 15.5),
    r = part('LeafR', 1.8, 15.5)
  part('Floor')
  // Continue the parquet below the camera cutaway. At a corner the player
  // looks through two walls at once. No edge of the room should open on sky.
  const extension = part('Floor')
  extension.position.y = -0.1
  extension.scale.set(1.68, 1, 1.8)
  const ceiling = part('Ceiling')
  ceiling.material = mat.clone()
  ceiling.material.side = T.FrontSide
  const lamps = layout.map(({ x, z }) => part('Pendant', x, z))
  const temp = new T.Object3D()
  function copies(key, points) {
    const mesh = new T.InstancedMesh(library['May' + key], mat, points.length)
    points.forEach(({ x, z, a }, i) => {
      temp.position.set(x, 0, z)
      temp.rotation.y = a || 0
      temp.updateMatrix()
      mesh.setMatrixAt(i, temp.matrix)
    })
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
  }
  copies('Table', layout)
  copies(
    'Chair',
    layout.flatMap((_, i) => Array.from({ length: 6 }, (_, j) => chair(i, j)))
  )
  const key = new T.DirectionalLight(0xffeccf, 2.07)
  key.position.set(-8, 17, 6)
  key.castShadow = true
  key.shadow.mapSize.setScalar(1536)
  Object.assign(key.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, far: 58 })
  key.shadow.bias = -0.00033
  key.shadow.normalBias = 0.024
  const rim = new T.DirectionalLight(0xffe5c5, 1.24)
  rim.position.set(3, 4, -7)
  scene.add(key, rim, new T.HemisphereLight(0xfffcf3, 0xffcfbc, 1.77))
  return (pos, door, center) => {
    ceiling.visible = pos.y < 7.06
    lamps.forEach((lamp, i) => {
      // Hide overhead fixtures in the near field of the orbit camera.
      lamp.visible = dist(layout[i], center) > 7.2 && dist(pos, layout[i]) > 9
    })
    bar.visible = pos.z > -11.5
    left.visible = pos.x > -22.35
    right.visible = pos.x < 22.35
    front.visible = l.visible = r.visible = pos.z < 14.9
    l.rotation.y = door * 1.51
    r.rotation.y = -l.rotation.y
  }
}

function tabletop(scene, shop, { x, z }) {
  const group = new T.Group()
  group.position.set(x, 1.68, z)
  scene.add(group)
  const menu = [
    ['uno', -0.86, -0.69],
    ['tien', 0.86, -0.69],
    ['xi', 0, 0.46],
  ].map(([game, x, z]) => {
    const tile = shop.paper(group, game, 1.7, 1.1)
    tile.position.set(x, 0.012, z)
    return { tile, game }
  })
  const seal = shop.paper(group, 'seal', 2.4, 2.4)
  seal.position.y = 0.012
  const circle = shop.paper(group, 'arrows', 2.78, 2.78)
  const pile = Array.from({ length: 13 }, () => shop.paper(group, 'back/-1', 0.65, 0.91))
  const deck = Array.from({ length: 3 }, (_, i) => {
    const m = shop.paper(group, 'back/-1', 0.55, 0.78)
    m.position.set(-1.41 + i * 0.018, 0.02 + i * 0.014, 0.17)
    m.rotation.z = -0.16
    return m
  })
  const flying = shop.paper(group, 'back/-1', 0.63, 0.887)
  const pointer = new T.Mesh(
    new T.RingGeometry(0.86, 0.94, 48),
    new T.MeshBasicMaterial({ color: 0xffcf41, side: T.DoubleSide })
  )
  pointer.rotation.x = -PI / 2
  group.add(pointer)
  function render(t, now) {
    group.visible = !!t
    if (!t) return
    seal.visible = t.phase === 'wait' || t.phase === 'end'
    for (const { tile } of menu) tile.visible = t.phase === 'choose'
    circle.visible = t.phase === 'play' && t.game === 'uno'
    circle.scale.x = 2.78 * (t.direction || 1)
    for (const card of deck) card.visible = t.phase === 'play' && t.game !== 'tien'
    const current = t.seats.find((p) => p.id === t.turn)
    pointer.visible = !!current
    if (current) {
      const a = (current.chair * PI) / 3
      pointer.position.set(sin(a) * 2.94, -1.64, cos(a) * 2.94)
      pointer.scale.setScalar(1.15 + 0.038 * sin(now * 0.01))
    }
    const event = t.event
    const age = event ? (now - event.at) / 1000 : 10
    const drawing = ['draw', 'shock'].includes(event?.kind)
    const length = drawing ? Math.min(1, 0.36 + 0.095 * (event.amount - 1)) : 0.56
    flying.visible = age >= 0 && age < length && event.kind !== 'pass'
    if (flying.visible) {
      const a = (event.chair * PI) / 3
      const k = drawing ? ((age / length) * Math.min(4, event.amount)) % 1 : age / length,
        u = drawing ? k : 1 - k
      flying.material = shop.stock(drawing ? 'back/-1' : t.game + '/' + t.pile.at(-1))
      flying.position.set(
        sin(a) * 1.93 * u - (drawing ? 1.4 * (1 - u) : 0),
        0.09 + 0.77 * u + 0.64 * sin(PI * k),
        cos(a) * 1.93 * u
      )
      flying.rotation.set(-PI / 2 + 0.32 * sin(k * PI), 0.23 * sin(PI * k), a * u + 0.24 * sin(PI * k))
    }
    pile.forEach((m, i) => {
      const n = t.pile.length
      m.visible = t.phase === 'play' && i < n && !(flying.visible && !drawing)
      if (!m.visible) return
      m.material = shop.stock(t.game + '/' + t.pile[i])
      const u = i - (n - 1) / 2
      m.position.set(u * Math.min(0.51, 2.4 / n), 0.02 + i * 0.009, 0.01 * u * u)
      m.rotation.z = n === 1 ? 0.14 : -u * 0.052
      const width = n > 6 ? 0.5 : 0.75
      m.scale.set(width, width * 1.4, 1)
    })
  }
  return { render, menu }
}

function guest(crew, scene, id, shop) {
  const a = actor(crew, scene, id)
  const lightning = new T.Sprite(shop.flash)
  lightning.position.set(0, 1.65, 0)
  a.root.add(lightning)
  const fan = new T.Group()
  fan.position.set(0, 0.293, 0.83)
  a.pivot.add(fan)
  const backs = Array.from({ length: 7 }, (_, i) => shop.paper(fan, 'back/-1', 0.39, 0.56))
  // The first-person view shares the same rig, sleeves and IK gestures
  // as a bystander's view. Keep just the arms in front of the lens.
  let masked = false
  const hidden = new Map()
  function firstPerson(on) {
    if (masked === on) return
    masked = on
    if (!on) {
      for (const [m, visible] of hidden) m.visible = visible
      hidden.clear()
      return
    }
    a.model.traverse((m) => {
      if (!m.isMesh || m.parent === a.parts.Arm1 || m.parent === a.parts['Arm-1']) return
      hidden.set(m, m.visible)
      m.visible = false
    })
  }
  const f = { x: 0, y: 0, z: 0, a: 0, i: id, vx: 0, vz: 0, walk: 0, run: 0, punch: 0 }
  const target = new T.Vector3()
  function pose(p, idx, t, time, dt, now, self) {
    const seated = idx >= 0,
      pos = seated ? chair(idx, p.chair, 2.95) : p
    const k = self || seated || !a.root.visible ? 1 : 1 - exp(-dt * 8.5)
    const x = f.x,
      z = f.z
    f.x += (pos.x - f.x) * k
    f.z += (pos.z - f.z) * k
    f.a += Math.atan2(sin(pos.a - f.a), cos(pos.a - f.a)) * k
    f.y = seated ? 0.606 : pos.y || 0
    const moving = !seated && a.root.visible && dt > 0
    f.vx = moving ? clamp((f.x - x) / dt, -8, 8) : 0
    f.vz = moving ? clamp((f.z - z) / dt, -8, 8) : 0
    f.run = Math.min(1, Math.hypot(f.vx, f.vz) / 5)
    f.walk += f.run * dt * 5
    f.on = seated || f.y === 0
    const fp = seated && self && t.phase !== 'choose'
    if (!fp) firstPerson(false)
    a.pose(f, time, dt, true, p)
    if (fp) firstPerson(true)
    a.root.scale.setScalar(plazaSize(false))
    fan.visible = seated && !fp && p.count > 0
    lightning.visible = false
    if (seated) {
      a.shade.visible = a.shoe.visible = false
      sit(a, time)
      const event = t.event?.id === p.id ? t.event : null
      const age = event ? (now - event.at) / 1000 : 10
      const toss = sin(PI * clamp(age / 0.57, 0, 1))
      const shock = event?.kind === 'shock' && age < 1.26 ? sin(age * 47) * 0.122 : 0
      const wave = t.wave?.id === p.id ? sin(PI * clamp((now - t.wave.at) / 1150, 0, 1)) : 0
      if (shock) {
        lightning.visible = true
        const size = 4.1 + 0.3 * cos(age * 32)
        lightning.scale.set(size * (sin(age * 17) > 0 ? 1 : -1), size, 1)
      }
      a.pivot.rotation.x += 0.148 + 0.24 * toss
      a.pivot.rotation.z += shock - 0.13 * wave
      a.parts.Face.rotation.x += 0.086 - toss * 0.2
      if (event?.kind === 'cloak' && age < 1.1) a.model.visible = age > 0.85 || age < 0.13
      else a.model.visible = true
      for (const s of [-1, 1]) {
        const throwCard = s === 1 ? toss : 0,
          greet = s === -1 ? wave : 0
        target.set(
          s * (0.51 + 0.23 * greet - 0.25 * throwCard),
          1.012 + 0.38 * throwCard + 0.69 * greet,
          0.751 + 0.37 * throwCard - 0.4 * greet
        )
        if (!p.count && !greet) target.set(s * 0.746, 0.544, 0.41)
        reach(a, s, target, undefined, { fixedShoulder: true })
      }
      if (fan.visible) {
        const n = Math.min(p.count, 7)
        for (const [j, b] of backs.entries()) {
          b.visible = j < n
          const arc = (j - (n - 1) / 2) * 0.164
          b.position.set(arc, 0.05 - arc * arc * 0.48, j * 0.01)
          b.rotation.set(-0.3, 0, -arc * 0.75)
        }
      }
    } else a.model.visible = true
    a.skin()
    return f
  }
  return { id, pose, hide: () => a.hide() }
}
export async function cafeScene(renderer, crew, resize) {
  const r = await fetch('./cafe.bin?v=may1')
  if (!r.ok) throw Error('Không tải được quán')
  const library = decodeTown(new Uint8Array(await r.arrayBuffer()))
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(53, 1, 0.08, 87)
  scene.background = new T.Color(0xffe6be)
  scene.fog = new T.FogExp2(0xffdfb6, 0.013)
  const walls = architecture(scene, library),
    shop = printShop()
  const surfaces = layout.map((p) => tabletop(scene, shop, p))
  const vec = new T.Vector3(),
    eye = new T.Vector3(),
    aim = new T.Vector3(),
    look = new T.Vector3()
  const pool = [],
    guests = new Map()
  const ray = new T.Raycaster()
  function hit(x, y) {
    ray.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (2 * y) / innerHeight }, camera)
    if (ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -1.67), vec)) {
      const i = layout.findIndex((p) => dist(p, vec) < 2.4)
      if (i >= 0) return { i }
    }
    if (ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), vec)) return { x: vec.x, z: vec.z }
  }
  function project(x, y, z) {
    vec.set(x, y, z).project(camera)
    return {
      x: ((vec.x + 1) * innerWidth) / 2,
      y: ((1 - vec.y) * innerHeight) / 2,
      visible: vec.z >= -1 && vec.z <= 1,
    }
  }
  let focus = null,
    ready = false
  function render({ me, state, idx, watch, turn, door, now, time, dt, tag, gameButton, angle, tilt }) {
    resize()
    const aspect = (camera.aspect = innerWidth / innerHeight)
    const portrait = clamp(1.21 - aspect, 0, 1)
    const table = state?.tables[idx],
      place = layout[idx]
    const chooser = table?.phase === 'choose'
    const first = table && !chooser
    const watching = watch >= 0
    const radius = watching ? 5.75 : table ? (chooser ? 3.66 : 3.69) : 8.45
    const yaw = table ? (turn * PI) / 3 + angle : angle
    const height = watching ? 11.95 : table ? (chooser ? 7.62 : 4.13) : 8.61 + tilt * 4
    const center = place || layout[watch] || me
    const key = idx + ':' + chooser + ':' + watch
    if (key !== focus) {
      focus = key
      ready = false
    }
    const k = ready ? 1 - exp(-dt * 12) : 1
    ready = true
    const width = watching ? 9.55 : chooser ? 5.6 : first ? 6.4 : 10.48
    const distance = Math.hypot(radius, height - (table ? 1.65 : 1.1))
    camera.fov = clamp(
      (360 / PI) * Math.atan(width / 2 / distance / aspect),
      first ? 62 : chooser ? 53 : 55,
      84
    )
    camera.updateProjectionMatrix()
    eye.set(center.x + radius * sin(yaw), height, center.z + radius * cos(yaw))
    const aimY = watching
      ? 1.22
      : first
        ? 1.89 + 0.55 * clamp(aspect - 0.65, 0, 1)
        : chooser
          ? 1.57
          : 1.46 + portrait * 0.61
    aim.set(center.x, aimY, center.z)
    camera.position.lerp(eye, k)
    look.lerp(aim, k)
    camera.lookAt(look)
    camera.updateMatrixWorld()
    walls(camera.position, door, center)
    const used = new Set(),
      seated = new Set()
    function person(p, i = -1, table = null) {
      const self = p.id === state?.id || p === me
      if (i >= 0) seated.add(p.id)
      if (!self && dist(center, i >= 0 ? layout[i] : p) > 26) return
      let m = guests.get(p.id)
      if (!m) {
        const j = pool.findIndex((a) => a.id === p.pet)
        m = j < 0 ? guest(crew, scene, p.pet, shop) : pool.splice(j, 1)[0]
        guests.set(p.id, m)
      }
      used.add(p.id)
      const f = m.pose(p, i, table, time, dt, now, self)
      if (!self) tag(p, project(f.x, f.y + 3.73, f.z), table, i)
    }
    surfaces.forEach(({ render, menu }, i) => {
      const t = state?.tables[i]
      render(t, now)
      const { x, z } = layout[i]
      for (const p of t?.seats || []) person(p, i, t)
      if (idx === i && chooser)
        for (const { game, tile } of menu) {
          const a = project(x + tile.position.x - 0.82, 1.7, z + tile.position.z - 0.5)
          const b = project(x + tile.position.x + 0.82, 1.7, z + tile.position.z + 0.5)
          gameButton(game, a, b)
        }
      if (idx < 0 && watch < 0 && dist(center, layout[i]) < 19.5)
        tag(null, project(x, t ? 4.69 : 2.36, z), t, i)
    })
    if (idx < 0) person(me)
    for (const p of state?.visitors || []) if (p.id !== state.id && !seated.has(p.id)) person(p)
    for (const [id, m] of guests)
      if (!used.has(id)) {
        m.hide()
        pool.push(m)
        guests.delete(id)
      }
    renderer.render(scene, camera)
  }
  return {
    render,
    hit,
    image: shop.image,
    reset() {
      ready = false
    },
  }
}
