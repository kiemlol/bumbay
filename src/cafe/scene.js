import { airCamera } from '../air-art.js'
import * as T from 'three'
import { inNameRange, projectedPlate } from '../plate-layer.js'
import { phoneRig } from '../phone/rig.js'
import { reaction, tableProps } from './props.js'
import { tableView, pickPlayer } from './orbit.js'
import { tableEffects } from './playthings.js'
import { guest } from './seated.js'
import { choreography, deckBack } from './deal.js'
import { chair, chairRadius, dist, layout } from './plan.js'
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
        // Gilt catches tight highlights as the camera turns. Low-contrast
        // veining and pools of reflected pendant light on the ivory tiles.
        float gilded = smoothstep(.22,.61,diffuseColor.r-diffuseColor.b)*smoothstep(.17,.47,diffuseColor.g);
        vec3 V=normalize(cameraPosition-roomPos);
        outgoingLight += gilded*vec3(.86,.59,.25)*pow(max(0.,dot(normalize(vec3(.23,.76,.58)),normal)),9.);
        if(roomPos.y<.006 && diffuseColor.g>.4){
          vec2 p=roomPos.xz;
          float vein=abs(sin(dot(p,vec2(1.,.7))+.4*sin(3.*p.y)+.06*sin(17.*p.x)+.05*sin(22.*p.y)));
          outgoingLight *= .964+.036*smoothstep(.0,.13,vein);
          vec2 R=p-5.8*V.xz/max(.04,V.y);
          vec2 ray=mod(R-vec2(0.,.75),11.)-5.5;
          float l=length(ray);
          float beads=pow(.5+.5*cos(26.*atan(ray.y,ray.x)),3.);
          float tier=exp(-abs(l-1.61)*5.)+.67*exp(-abs(l-.86)*7.);
          outgoingLight+=vec3(.32,.222,.121)*(exp(-l*.86)+tier*(.28+.72*beads));
          outgoingLight+=.096*vec3(1.,.74,.38)*pow(1.-V.y,3.);
        }
        #include <opaque_fragment>
      `
      )
  }
  const parts = new Map()
  function part(key, x = 0, z = 0) {
    const mesh = new T.Mesh(library['May' + key], mat)
    mesh.position.set(x, 0, z)
    mesh.receiveShadow = true
    parts.set(mesh, key)
    scene.add(mesh)
    return mesh
  }
  const bar = part('Bar'),
    left = part('Left'),
    right = part('Right'),
    front = part('Front')
  const l = part('LeafL', -1.8, 15.5),
    r = part('LeafR', 1.8, 15.5)
  const liftL = part('LiftL'),
    liftR = part('LiftR')
  part('Floor')
  // Continue the parquet below the camera cutaway. At a corner the player
  // looks through two walls at once. No edge of the room should open on sky.
  const extension = part('Floor')
  extension.position.y = -0.1
  extension.scale.set(1.68, 1, 1.8)
  const ceiling = part('Ceiling')
  ceiling.material = mat.clone()
  ceiling.material.side = T.DoubleSide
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
    parts.set(mesh, key)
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
  key.shadow.mapSize.setScalar(globalThis.navigator?.maxTouchPoints > 0 ? 1024 : 1536)
  Object.assign(key.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, far: 58 })
  key.shadow.bias = -0.00021
  key.shadow.normalBias = 0.024
  const rim = new T.DirectionalLight(0xffe5c5, 1.24)
  rim.position.set(3, 4, -7)
  scene.add(key, rim, new T.HemisphereLight(0xfffcf3, 0xffcfbc, 1.77))
  let level = 1
  return (pos, door, center, floor, flying) => {
    if (level !== floor) {
      level = floor
      const vip = floor === 2
      for (const [m, key] of parts) {
        m.geometry = library[(vip ? 'Vip' : 'May') + key]
        if (m.isInstancedMesh) m.computeBoundingSphere()
      }
      key.color.setHex(vip ? 0xffe6cd : 0xffeccf)
      rim.color.setHex(vip ? 0xbbcdff : 0xffe5c5)
    }
    ceiling.visible = !flying && pos.y < 7.06
    lamps.forEach((lamp, i) => {
      // Hide overhead fixtures in the near field of the orbit camera.
      lamp.visible = dist(layout[i], center) > 4.4 && dist(pos, layout[i]) > 8.3
    })
    bar.visible = liftL.visible = liftR.visible = pos.z > -11.5
    const open =
      T.MathUtils.smoothstep(-center.z, 8.22, 10.49) *
      (1 - T.MathUtils.smoothstep(Math.abs(center.x), 0.75, 2.34))
    liftL.position.x = -1.92 * open
    liftR.position.x = -liftL.position.x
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
    ['uno', -1.3, -0.59, 1.28],
    ['tien', 0, -0.59, 1.28],
    ['xi', 1.3, -0.59, 1.28],
    ['bluff', -0.82, 0.4, 1.6],
    ['cats', 0.82, 0.4, 1.6],
  ].map(([game, x, z, width]) => {
    const tile = shop.paper(group, game, width, (width * 330) / 512)
    tile.position.set(x, 0.012, z)
    return { tile, game, width }
  })
  const suit = shop.paper(group, 'bluff/0', 0.62, 0.87)
  suit.position.set(1.43, 0.04, 0)
  const seal = shop.paper(group, 'seal', 2.4, 2.4)
  seal.position.y = 0.012
  const circle = shop.paper(group, 'arrows', 2.78, 2.78)
  const deal = choreography(group, shop)
  const props = tableProps(group)
  const effects = tableEffects(group, shop)
  const deck = Array.from({ length: 3 }, (_, i) => {
    const m = shop.paper(group, 'back/-1', 0.55, 0.78)
    m.position.set(-1.41 + i * 0.018, 0.02 + i * 0.014, 0.17)
    m.rotation.z = -0.16
    return m
  })
  const pointer = new T.Mesh(
    new T.RingGeometry(0.86, 0.94, 48),
    new T.MeshBasicMaterial({ color: 0xffcf41, side: T.DoubleSide })
  )
  pointer.rotation.x = -PI / 2
  group.add(pointer)
  let choosing = false,
    shownAt = 0
  function render(t, now, time, guests, audible, camera, viewer) {
    if (!choosing && t?.phase === 'choose') shownAt = time
    choosing = t?.phase === 'choose'
    group.visible = !!t
    if (!t) return
    seal.visible = t.phase === 'wait' || (t.phase === 'end' && !t.pile.length)
    suit.visible = t.game === 'bluff' && t.phase === 'play'
    if (suit.visible) suit.material = shop.stock('bluff/' + t.theme * 6)
    for (const [i, { tile, width }] of menu.entries()) {
      tile.visible = choosing
      if (choosing) {
        const k = clamp((time - shownAt - i * 0.034) / 0.255, 0, 1)
        const spring = 1 - 0.24 * (1 - k) ** 3 + 0.048 * sin(PI * k)
        tile.scale.set(width * spring, ((width * 330) / 512) * spring, 1)
        tile.rotation.z = (i === 0 ? -1 : 1) * 0.055 * (1 - k) ** 2
        tile.position.y = 0.012 + 0.106 * sin(k * PI)
      }
    }
    circle.visible = t.phase === 'play' && (t.game === 'uno' || t.game === 'cats')
    circle.scale.x = 2.78 * (t.direction || 1)
    for (const [i, card] of deck.entries()) {
      card.material = shop.stock(deckBack(t.game))
      card.visible =
        t.phase === 'starting' || (t.phase === 'play' && (t.game !== 'tien' || now - t.started < 900))
      const progress = t.event?.kind === 'shuffle' ? clamp((now - t.event.at - 250) / 870, 0, 1) : 0
      const sweep = progress
        ? 0.4 * sin(progress * PI * 4 + i * 2.1) * sin(PI * progress)
        : t.phase === 'starting'
          ? sin(9 * time + i) * 0.17
          : 0
      card.position.y = 0.02 + i * 0.014 + 0.22 * sin(PI * progress) * i
      card.position.x = -1.41 + i * 0.018 + sweep
      card.rotation.z = -0.16 + sweep
    }
    const current = t.seats.find((p) => p.id === t.turn)
    pointer.visible = !!current && t.stage !== 'pause'
    if (current) {
      const a = (current.chair * PI) / 3
      pointer.position.set(sin(a) * chairRadius, -1.64, cos(a) * chairRadius)
      pointer.scale.setScalar(1.15 + 0.038 * sin(now * 0.01))
    }
    props(t, guests, now)
    effects(t, guests, now, camera, viewer)
    deal.render(t, time, guests, audible, camera.position.y > 7.4 && audible === 1)
  }
  return { render, menu, deal }
}

export function cafeScene(renderer, crew, resize, library) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(53, 1, 0.08, 87)
  scene.background = new T.Color(0x241729)
  const device = phoneRig(scene, crew)
  const walls = architecture(scene, library),
    shop = printShop()
  const surfaces = layout.map((p) => tabletop(scene, shop, p))
  const vec = new T.Vector3(),
    eye = new T.Vector3(),
    aim = new T.Vector3(),
    look = new T.Vector3()
  const pool = [],
    guests = new Map()
  // Stage the two-sided print while entering the lounge. Reuse the
  // generic stock shader for every other face, including the menu tiles.
  const warmup = shop.paper(scene, 'guest', 0.01, 0.01)
  warmup.frustumCulled = false
  warmup.position.y = -15
  const ray = new T.Raycaster()
  const orbitCamera = tableView()
  let localHand, pointed
  function hit(x, y) {
    ray.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (2 * y) / innerHeight }, camera)
    const card = localHand?.pick(ray)
    if (card != null) return { card }
    if (pointed)
      return { player: pickPlayer(ray.ray, pointed.table, pointed.idx, guests, pointed.id, pointed.aiming) }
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
  let frameLift = 0,
    focus = null,
    switched = 0,
    ready = false
  function render({
    me,
    phone,
    hero,
    floor,
    state,
    visitors = state?.visitors || [],
    idx,
    watch,
    door,
    now,
    time,
    dt,
    tag,
    gameButton,
    angle,
    tilt,
    orbit = { yaw: 0, pitch: 0 },
    aiming = false,
    selected = [],
    page = 0,
  }) {
    resize()
    const aspect = (camera.aspect = innerWidth / innerHeight)
    const portrait = clamp(1.21 - aspect, 0, 1)
    const table = state?.tables[idx],
      place = layout[idx]
    const chooser = table?.phase === 'choose'
    const seat = table?.seats.find((p) => p.id === state.id)
    const viewer = seat ? chair(idx, seat.chair) : me
    const out = seat?.out && reaction(table, seat, now).watch
    const selfFuse = table?.phase === 'play' && table.stage === 'fuse' && table.turn === state.id
    const striking =
      table?.phase === 'play' &&
      table.pan?.id === state.id &&
      now - table.pan.at < 1350 &&
      table.stage === 'play'
    const magnet =
      table?.phase === 'play' &&
      table.stage === 'give' &&
      table.event?.id === state.id &&
      now - table.event.at < 1260
    const mode = out || watch >= 0 ? 'out' : aiming || striking || magnet ? 'pan' : ''
    const first = table && !chooser && !mode
    pointed = table && !chooser ? { table, idx, id: state.id, aiming } : null
    const center = place || layout[watch] || me
    const clock = performance.now() * 0.001
    const key = idx + ':' + chooser + ':' + watch + ':' + mode
    if (key !== focus) {
      if (ready) switched = clock
      focus = key
      ready = false
    }
    const roster = new Map(visitors.map((p) => [p.id, p]))
    const used = new Set(),
      seated = new Set()
    function person(p, i = -1, t = null) {
      const self = p.id === state?.id || p === me
      if (i >= 0) seated.add(p.id)
      // The arrival frame precedes the first server-assigned seat id.
      // Reuse that rig when the first room snapshot arrives.
      if (self && p.id && guests.has(undefined) && !guests.has(p.id)) {
        guests.set(p.id, guests.get(undefined))
        guests.delete(undefined)
      }
      let m = guests.get(p.id)
      if (m && m.id !== p.pet) {
        m.hide()
        pool.push(m)
        m = null
      }
      if (!m) {
        const j = pool.findIndex((a) => a.id === p.pet)
        m = j < 0 ? guest(crew, scene, p.pet, shop) : pool.splice(j, 1)[0]
        guests.set(p.id, m)
      }
      used.add(p.id)
      const gaze = self ? me : roster.get(p.id)
      const motion = t && surfaces[i].deal.gesture(p, clock)
      m.pose(
        p,
        i,
        t,
        time,
        dt,
        now,
        self,
        gaze,
        motion,
        selected,
        page,
        self ? { device, phone, hero, overview: !!mode } : null
      )
      const decorated = t?.pranks?.some((e) => e.target === p.id && now - e.at > 960 && now - e.at < 4340)
      if (
        !self &&
        m.actor.root.visible &&
        (p.bot || inNameRange(viewer, m.actor.root.position)) &&
        !(t?.stage === 'fuse' && t.turn === p.id) &&
        (!decorated || aiming)
      ) {
        if (mode && i === (idx >= 0 ? idx : watch)) {
          const at = project(m.head.x, m.head.y, m.head.z)
          at.y -= Math.min(innerWidth, innerHeight) * 0.109
          tag(p, at, t, i, true, gaze?.plate ?? p.plate)
        } else if (!mode) {
          const at = projectedPlate(m.actor, camera)
          tag(p, at, t, i, false, gaze?.plate ?? p.plate)
        }
      }
      return m
    }
    for (const [i, s] of surfaces.entries()) s.deal.sync(state?.tables[i], now, clock, guests)
    localHand = null
    if (!first || selfFuse) frameLift = 0
    if (first) {
      const self = person(
        table.seats.find((p) => p.id === state.id),
        idx,
        table
      )
      self.eyes(camera)
      // Make room above the opposite seats for the fuse or the throw.
      // This optical tilt stays local and never steers another rig.
      const fuse = table.phase === 'play' && table.stage === 'fuse'
      const throwing = table.pranks?.some((e) => e.id === state.id && now - e.at > 220 && now - e.at < 3690)
      // Leave the opposite player's crest below the turn clock. Open the
      // vertical field a little on short screens so cards stay within reach.
      const badges = !selfFuse && table.seats.some((p) => !p.bot && p.id !== state.id)
      const gauge = table.game === 'cats' || table.game === 'bluff'
      const small = clamp((810 - innerHeight) / 390, 0, 1)
      const lift = badges ? 0.16 + 0.12 * small + (gauge && innerHeight >= 520 ? 0.085 : 0) : 0
      const raise = selfFuse ? 0 : fuse ? 0.42 : Math.max(lift, throwing ? 0.235 : 0)
      frameLift += (raise - frameLift) * (1 - exp(-dt * 10))
      camera.rotateX(frameLift * clamp(1 + tilt * 1.5, 0, 1))
      localHand = self.fan
      camera.fov = clamp((2 * Math.atan(0.665 / aspect) * 180) / PI, 91, 119)
      if (badges) camera.fov += (3 + 9 * small) * Math.min(1, frameLift / lift)
    } else if (mode) {
      const zoom = 1 - 0.23 * clamp(1 - (clock - switched) / 0.32, 0, 1) ** 3
      orbitCamera(camera, center, seat, orbit, mode, dt, !ready, zoom)
    } else {
      const elevation = 0.352 + tilt * 0.385
      const radius = chooser ? 1.08 : 9.69 * cos(elevation)
      const yaw = chooser ? 0 : angle
      const height = chooser ? 8.03 : 2.21 + 9.69 * sin(elevation)
      const k = ready ? 1 - exp(-dt * 12) : 1
      const width = chooser ? 5.04 : 10.48
      const distance = Math.hypot(radius, height - (chooser ? 1.65 : 1.1))
      camera.fov = clamp((360 / PI) * Math.atan(width / 2 / distance / aspect), chooser ? 43 : 55, 84)
      eye.set(center.x + radius * sin(yaw), height, center.z + radius * cos(yaw))
      aim.set(center.x, chooser ? 1.65 : 2.21 + portrait * 0.097, center.z - (chooser ? 0.16 : 0))
      camera.position.lerp(eye, k)
      look.lerp(aim, k)
      camera.lookAt(look)
    }
    ready = true
    // Settle optically instead of interpolating through another occupant.
    // The eye stays on the head socket throughout the transition.
    if (!mode) camera.fov += 4.2 * clamp(1 - (clock - switched) / 0.26, 0, 1) ** 3
    if (idx < 0) airCamera(camera, hero)
    if (idx < 0) person(me)
    if (phone?.mode && idx < 0) device.draw(camera, phone)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    walls(camera.position, door, center, floor, hero?.balloon)
    surfaces.forEach(({ render, menu }, i) => {
      const t = state?.tables[i]
      const { x, z } = layout[i]
      for (const p of t?.seats || []) if (!used.has(p.id)) person(p, i, t)
      const nearby = idx < 0 && watch < 0 ? clamp(1 - dist(me, layout[i]) / 8, 0, 1) : 0
      render(t, now, clock, guests, i === idx || i === watch ? 1 : nearby * 0.53, camera, state?.id)
      if (idx === i && chooser)
        for (const { game, tile, width } of menu) {
          const a = project(x + tile.position.x - width * 0.49, 1.7, z + tile.position.z - width * 0.315)
          const b = project(x + tile.position.x + width * 0.49, 1.7, z + tile.position.z + width * 0.315)
          gameButton(game, a, b)
        }
      if (idx < 0 && watch < 0) tag(null, project(x, t ? 4.69 : 2.36, z), t, i)
    })
    if (state) for (const p of visitors) if (p.id !== state.id && !seated.has(p.id)) person(p)
    for (const [id, m] of guests)
      if (!used.has(id)) {
        m.hide()
        pool.push(m)
        guests.delete(id)
      }
    if (phone?.mode && idx < 0) device.render(renderer, camera, { ...phone, peers: [] }, time, dt, me)
    else renderer.render(scene, camera)
    warmup.visible = false
  }
  return {
    prepare(pet) {
      pool.push(guest(crew, scene, pet, shop))
      return renderer.compileAsync(scene, camera)
    },
    render,
    hit,
    seatPoint(index, p) {
      const pos = chair(index, p.chair)
      return project(pos.x, 2.89, pos.z)
    },
    image: shop.image,
    reset() {
      device.clear()
      frameLift = 0
      switched = 0
      ready = false
    },
  }
}
