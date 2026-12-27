import * as T from 'three'
import { gunzipSync } from 'three/addons/libs/fflate.module.js'
import { sites, wheel, places } from './town.js'
import { surfaceAtlas, terrain, bay, pool } from './landscape.js'
import { group, box, batch, tube, oval, ring, cyl, white } from './art.js'
import { sit } from './motion.js'

// Corner splits preserve hard edges, texture seams and baked Blender AO.
// Decode once, then share these buffers across all copies in town.
export async function loadTown() {
  const response = await fetch('./bay.bin?v=10')
  if (!response.ok) throw new Error('Vịnh Bông ' + response.status)
  return decodeTown(new Uint8Array(await response.arrayBuffer()))
}
export function decodeTown(raw) {
  const bytes = raw[0] === 31 ? gunzipSync(raw) : raw
  const base = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true) + 4
  const manifest = JSON.parse(new TextDecoder().decode(bytes.subarray(4, base)))
  const library = {}
  const gamma = Array.from({ length: 256 }, (_, i) =>
    Math.round(255 * new T.Color(i / 255, 0, 0).convertSRGBToLinear().r)
  )
  for (const [key, [n, m, start]] of Object.entries(manifest)) {
    let cursor = base + start
    function read(Type, count) {
      const size = count * Type.BYTES_PER_ELEMENT
      const array = new Type(bytes.slice(cursor, cursor + size).buffer)
      cursor += size
      return array
    }
    const geo = new T.BufferGeometry()
    const xyz = Float32Array.from(read(Int16Array, n * 3), (k) => k * 0.001)
    geo.setAttribute('position', new T.BufferAttribute(xyz, 3))
    geo.setAttribute('normal', new T.BufferAttribute(read(Int8Array, n * 3), 3, true))
    const rgb = read(Uint8Array, n * 3)
    for (let j = 0; j < rgb.length; j++) rgb[j] = gamma[rgb[j]]
    geo.setAttribute('color', new T.BufferAttribute(rgb, 3, true))
    geo.setAttribute(
      'uv',
      new T.BufferAttribute(
        Float32Array.from(read(Int16Array, n * 2), (k) => k / 2048),
        2
      )
    )
    geo.setIndex(new T.BufferAttribute(read(n <= 65535 ? Uint16Array : Uint32Array, m), 1))
    geo.computeBoundingSphere()
    geo.computeBoundingBox()
    library[key] = geo
  }
  return library
}
function finish(atlas, breeze, clock) {
  const m = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    roughness: 0.84,
    vertexColors: true,
    map: atlas,
  })
  m.customProgramCacheKey = () => 'town' + breeze
  m.onBeforeCompile = (s) => {
    if (breeze) {
      s.uniforms.season = clock
      s.vertexShader =
        'uniform float season;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        vec2 island=instanceMatrix[3].xz;
        float phase=season*1.68+dot(island,vec2(.24,.31));
        float weight=smoothstep(0.,1.,position.y)*min(1.,.28+position.y*.092);
        transformed.x+=weight*(sin(phase+position.z*.45)*.12+.048*sin(phase*1.8+position.y));
        transformed.z+=weight*.076*cos(phase*.77+position.x);
      `
        )
    }
    s.fragmentShader = s.fragmentShader.replace(
      '#include <map_fragment>',
      `
      vec2 p=vMapUv;
      vec3 grain=textureGrad(map,.502+fract(p)*.496,dFdx(p)*.496,dFdy(p)*.496).rgb;
      diffuseColor.rgb*=grain;
    `
    )
  }
  return m
}
const foliage = /^(Shade|Blossom|Cypress|Palm|Hedge|Grass|Daisy)$/
const minor = /^(Grass|Daisy|Pebbles|Shell)$/
const low = /^(Curb|Bollard|Hedge|Tub|Rail|Rigging|Reef|Picnic|Span|Wharf)$/
const reflective =
  /^(Span|Rigging|Wharf|Palm|Light|Clock|Stadium|Hotel|Villa|VillaSea|VillaRose|Reef|Shade|Blossom)$/
const architecture = /^(Clock|Cafe|Hotel|Boutique|Villa|Gelato|Bistro|Bakery|Light|Stage|Stadium|Trestle)$/
function instances(scene, library, paint, leaves) {
  const byName = {}
  const o = new T.Object3D()
  for (const site of sites) {
    const { model, x, y, z, yaw, scale } = site
    o.position.set(x, y, z)
    o.rotation.y = yaw
    o.scale.setScalar(scale)
    o.updateMatrix()
    const bounds = library[model].boundingBox.clone().applyMatrix4(o.matrix)
    const sphere = bounds.getBoundingSphere(new T.Sphere())
    ;(byName[model] ??= []).push({ x, z, bounds, sphere, matrix: o.matrix.clone() })
  }
  const buckets = Object.entries(byName).map(([name, items]) => {
    const bush = foliage.test(name),
      tiny = minor.test(name),
      building = architecture.test(name)
    const layer = (key, shadow) => {
      const mesh = new T.InstancedMesh(library[key] || library[name], bush ? leaves : paint, items.length)
      mesh.frustumCulled = false
      mesh.castShadow = shadow && !tiny
      mesh.receiveShadow = !tiny
      if (reflective.test(name)) mesh.layers.enable(2)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      scene.add(mesh)
      return mesh
    }
    return {
      name,
      items,
      near: layer(name, true),
      far: layer(name + '_LOD', false),
      tiny,
      building,
      hide: !(tiny || low.test(name)),
      threshold: tiny ? 10 : name === 'Stadium' ? 50 : name === 'Clock' ? 44 : building ? 30 : 22,
      limit: tiny ? 25 : building ? 126 : name === 'Lamp' || name === 'Hedge' ? 48 : 76,
    }
  })
  const frustum = new T.Frustum(),
    vp = new T.Matrix4(),
    target = new T.Vector3()
  const ray = new T.Ray(),
    hit = new T.Vector3()
  return (camera, hero, overview) => {
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    ray.origin.copy(camera.position)
    target.set(hero.x, 1.6, hero.z)
    const reach = target.distanceTo(ray.origin)
    ray.direction.subVectors(target, ray.origin).normalize()
    for (const set of buckets) {
      const { near, far, threshold, tiny, limit } = set
      near.count = far.count = 0
      near.castShadow = false
      for (const entry of set.items) {
        const dx = camera.position.x - entry.x,
          dz = camera.position.z - entry.z
        const d = dx * dx + dz * dz
        if ((overview ? tiny : d > limit * limit) || !frustum.intersectsSphere(entry.sphere)) continue
        if (set.hide && !overview && d < 500 && entry.z > hero.z + 0.5) {
          if (
            entry.bounds.containsPoint(ray.origin) ||
            (ray.intersectBox(entry.bounds, hit) && hit.distanceTo(ray.origin) < reach - 0.6)
          )
            continue
        }
        const mesh = !overview && d < threshold * threshold ? near : far
        if (mesh === near && !tiny && Math.abs(entry.x - hero.x) < 22 && Math.abs(entry.z - hero.z + 4) < 22)
          near.castShadow = true
        mesh.setMatrixAt(mesh.count++, entry.matrix)
      }
      for (const mesh of [near, far]) {
        mesh.visible = mesh.count > 0
        if (mesh.visible) mesh.instanceMatrix.needsUpdate = true
      }
    }
  }
}
function spray(scene) {
  const g = group(scene, 0, 0, -12.1)
  const surface = pool(g, 3.53, 3.53, 0.794)
  const arcs = group(g)
  const at = (i, u, a) => {
    const top = i >= 8,
      v = (i * Math.PI) / 4
    const r = top ? u * u * (1.36 + a * 1.41) : 3.38 - u * 1.79
    const y =
      (top ? 4.85 : 0.94) +
      4 * u * (1 - u) * (top ? 1.67 + a * 1.18 : 1.07 + a * 1.56) -
      (top ? 3.96 : 0.04) * u * u
    return [Math.sin(v) * r, y, Math.cos(v) * r]
  }
  for (let i = 0; i < 16; i++)
    tube(
      arcs,
      0x8be9fc,
      Array.from({ length: 17 }, (_, j) => at(i, j / 16, 0)),
      i < 8 ? 0.044 : 0.032,
      20,
      5
    )
  batch(arcs)
  arcs.children[0].material = new T.MeshBasicMaterial({
    transparent: true,
    opacity: 0.69,
    color: 0xb2faff,
    depthWrite: false,
  })
  arcs.children[0].castShadow = false
  const foam = new T.InstancedMesh(
    new T.SphereGeometry(1, 6, 4),
    new T.MeshBasicMaterial({ color: 0xd0fffe }),
    384
  )
  foam.frustumCulled = false
  g.add(foam)
  const o = new T.Object3D()
  return (t, plaza, active) => {
    const h = plaza.hero
    g.visible = Math.hypot(h.x, h.z + 12.1) < 54 && !(Math.abs(h.x) < 3.75 && h.z < -15)
    if (!g.visible) return
    surface(t)
    foam.count = Math.hypot(h.x, h.z + 12.1) < 24 ? 384 : 96
    const power = active === 'spray' ? Math.sin((Math.PI * plaza.elapsed) / 5.7) : 0
    for (let j = 0; j < foam.count; j++) {
      const u = (j * 0.616 + t * (0.82 + (j % 7) * 0.013)) % 1
      const p = at(j % 16, u, power)
      const d = 0.031 + u * u * 0.137
      o.position.set(p[0] + d * Math.sin(j), p[1], p[2] + d * Math.cos(j))
      o.scale.setScalar(0.028 + (0.029 * (j % 4)) / 3 + 0.037 * power)
      o.scale.y *= 1.56
      o.updateMatrix()
      foam.setMatrixAt(j, o.matrix)
    }
    foam.instanceMatrix.needsUpdate = true
  }
}
export function flight(t) {
  // The boat starts alongside the pier, loops in open water and moors again.
  const a = (Math.PI * 2 * t) / 22
  return [30 - 9 * Math.cos(a), -66 - 6.4 * Math.sin(a), Math.atan2(-9 * Math.sin(a), 6.4 * Math.cos(a))]
}
export function gondola(t) {
  const a = 0.32 * t
  return [wheel.x + wheel.r * Math.sin(a), wheel.hub - wheel.drop - wheel.r * Math.cos(a), wheel.z]
}
function moving(scene, library, paint) {
  const model = (key, parent = scene) => {
    const m = new T.Mesh(library[key], paint)
    m.castShadow = m.receiveShadow = true
    m.layers.enable(2)
    parent.add(m)
    return m
  }
  const orbit = model('Orbit')
  orbit.position.set(wheel.x, wheel.hub, wheel.z)
  const cabins = Array.from({ length: 12 }, (_, i) => model('Cabin' + (i % 4)))
  const boats = [
    [21, -66, 0],
    [-14, -74, 1.1],
    [-50, -74, -0.8],
    [57, -64, -2.15],
    [10.7, -67, 0],
    [-5, -96, 1.2],
    [29, -96, -0.97],
    [49, -65, 1.58],
  ].map(([x, z, yaw], i) => {
    const m = model(i === 0 || i % 3 === 0 ? 'Yacht' : 'Skiff')
    m.position.set(x, -0.44, z)
    m.rotation.y = yaw
    return m
  })
  const yacht = boats[0]
  return {
    update(t, plaza, id, overview) {
      const a = plaza.elapsed,
        h = plaza.hero
      const riding = id === 'wheel',
        sailing = id === 'sail'
      const visible =
        overview || riding || !(h.z < wheel.z - 2.7 && h.z > wheel.z - 16 && Math.abs(h.x - wheel.x) < 10.5)
      const close = Math.hypot(h.x - wheel.x, h.z - wheel.z) < 27
      orbit.visible = visible
      orbit.castShadow = close
      orbit.geometry = overview || (!close && !riding) ? library.Orbit_LOD : library.Orbit
      orbit.rotation.z = riding ? a * 0.32 : t * 0.114
      cabins.forEach((m, i) => {
        m.visible = visible
        m.castShadow = close
        const k = orbit.rotation.z + (i * Math.PI) / 6
        m.position.set(
          wheel.x + wheel.r * Math.sin(k),
          wheel.hub - wheel.drop - wheel.r * Math.cos(k),
          wheel.z
        )
        m.rotation.z = 0.054 * Math.sin(1.7 * t + i)
      })
      boats.forEach((m, i) => {
        m.castShadow = false
        m.position.y = -0.44 + 0.118 * Math.sin(1.79 * t + i * 4.74)
        m.rotation.x = 0.045 * Math.sin(1.61 * t + i)
        m.rotation.z = 0.084 * Math.sin(1.34 * t + i * 2)
      })
      const [x, z, yaw] = flight(sailing ? a : 0)
      yacht.position.x = x
      yacht.position.z = z
      yacht.rotation.y = yaw
    },
    pose(m, id) {
      if (id !== 'wheel' && id !== 'sail') return
      const boat = id === 'sail',
        seat = boat ? yacht : cabins[0]
      sit(m, 0, 1, true)
      m.root.scale.setScalar(boat ? 0.76 : 0.64)
      seat.localToWorld(m.root.position.set(0, boat ? 1.37 : -0.84, boat ? 1.47 : 0.07))
      m.root.quaternion.copy(seat.quaternion)
      m.shoe.visible = m.shade.visible = false
    },
  }
}

function refreshments(scene) {
  const snacks = {}
  for (const id of ['Cafe', 'Bistro', 'Bakery', 'Gelato', 'picnic']) {
    const g = group(scene)
    if (id === 'Cafe') {
      cyl(g, white, 0, 0, 0, 0.279, 0.437, 0.208)
      cyl(g, 0x6b4229, 0, 0.222, 0, 0.246, 0.018)
      ring(g, white, 0.256, 0.03, 0, 0.12, 0.043)
      oval(g, white, 0, 0.246, 0, 0.144, 0.027, 0.109)
    } else if (id === 'Gelato') {
      cyl(g, 0xe08937, 0, -0.064, 0, 0.238, 0.57, 0.031)
      for (let j = 0; j < 3; j++)
        oval(
          g,
          [0xee6374, 0x88dbcb, white][j],
          0.13 * Math.sin(j * 2.4),
          0.29 + j * 0.16,
          0.1 * Math.cos(j * 2.4),
          0.226,
          0.235,
          0.228
        )
    } else if (id === 'Bistro') {
      oval(g, 0xf7865c, 0, 0.11, 0, 0.467, 0.234, 0.127)
      oval(g, 0x223445, 0.236, 0.17, 0.117, 0.05, 0.05, 0.026)
      cyl(g, 0xf15f46, -0.477, 0.1, 0, 0.227, 0.247, 0.046, 6).rotation.z = Math.PI / 2
    } else {
      oval(g, 0xd38442, 0, 0, 0, 0.573, 0.196, 0.193)
      for (let i = -1; i <= 1; i++)
        oval(g, 0xffcf81, 0.24 * i, 0.111, 0.063, 0.056, 0.078, 0.14).rotation.y = 0.44
    }
    snacks[id] = batch(g)
    g.visible = false
  }
  let last
  return (m, id, a) => {
    if (last) last.visible = false
    last = snacks[id]
    if (!last) return
    last.visible = true
    m.root.rotation.y = 0.17 * Math.sin(a)
    const k = (1 - Math.cos(Math.min(a * 2.71, Math.PI * 4))) * 0.5
    for (const s of [-1, 1]) {
      m.parts['Arm' + s].rotation.x = -0.71 - k * 0.75
      m.parts['Arm' + s].rotation.z = -s * (0.14 + k * 0.26)
    }
    m.parts.Face.rotation.x = 0.26 - k * 0.37
    last.position.copy(m.root.position)
    last.position.y += 1.38 + 0.73 * k
    last.position.z += 1.11
    last.scale.setScalar(1 - (0.61 * Math.floor(a * 0.43)) / 2)
    last.rotation.x = -0.29 * k
  }
}
function festivities(scene) {
  const streamers = group(scene)
  const colors = [0xff4746, 0x14aaa3, 0xffbe33, 0xfffbdb, 0xfa6e95]
  for (const [x, y, z, w] of [
    [-33, 5.59, -6, 18],
    [-52, 5.59, -6, 20],
    [0, 5.62, -18, 8],
    [0, 5.62, -27, 8],
    [50, 5.59, -6, 18],
  ]) {
    const points = []
    for (let k = 0; k <= 24; k++) {
      const a = k / 24
      const p = [x + w * (a - 0.5), y - Math.sin(a * Math.PI) * 0.95, z]
      points.push(p)
      if (k % 2) {
        const flag = cyl(streamers, colors[k % 5], p[0], p[1] - 0.28, z, 0.356, 0.638, 0.012, 3)
        flag.scale.z = 0.12
        flag.rotation.z = 0.061 * Math.cos(k)
      }
    }
    tube(streamers, 0x373b52, points, 0.026, 24, 4)
  }
  batch(streamers)
  const sparks = new T.InstancedMesh(new T.BoxGeometry(0.133, 0.224, 0.066), new T.MeshBasicMaterial(), 128)
  sparks.frustumCulled = false
  scene.add(sparks)
  const o = new T.Object3D()
  for (let i = 0; i < 128; i++) sparks.setColorAt(i, new T.Color(colors[i % 5]))
  return (a, id) => {
    sparks.visible = id === 'show'
    if (!sparks.visible) return
    for (let i = 0; i < 128; i++) {
      const u = (a * 0.34 + i * 0.1287) % 1
      o.position.set(11 + Math.sin(i * 1.78) * 5.8, 1.18 + 28 * u * (1 - u), -13.46 + Math.cos(i) * 2.86)
      o.rotation.set(4 * u, i + 6 * u, i + 11 * u)
      o.updateMatrix()
      sparks.setMatrixAt(i, o.matrix)
    }
    sparks.instanceMatrix.needsUpdate = true
  }
}
export function buildTown(scene, renderer, library) {
  const atlas = surfaceAtlas(),
    clock = { value: 0 }
  const walls = finish(atlas, false, clock),
    leaves = finish(atlas, true, clock)
  const plan = terrain(scene, atlas)
  const display = instances(scene, library, walls, leaves)
  const rides = moving(scene, library, walls),
    fountain = spray(scene),
    party = festivities(scene)
  const snack = refreshments(scene),
    water = bay(scene, renderer, library)
  return {
    plan,
    animate(t, plaza, overview) {
      const id = places[plaza.active]?.id
      clock.value = t
      rides.update(t, plaza, id, overview)
      fountain(t, plaza, id)
      party(plaza.elapsed, id)
    },
    update(t, camera, plaza, overview) {
      display(camera, plaza.hero, overview)
      water(t, camera)
    },
    pose(m, plaza, t) {
      const id = places[plaza.active]?.id,
        a = plaza.elapsed
      rides.pose(m, id)
      snack(m, id, a)
      if (id === 'show') {
        m.root.position.set(11 + 1.28 * Math.sin(a * 2), 1.21 + 0.54 * Math.abs(Math.sin(a * 4)), -13.52)
        m.root.rotation.y = Math.sin(a * 2) * 0.53
        m.root.rotation.z = 0.16 * Math.cos(a * 4)
        for (const s of [-1, 1]) m.parts['Arm' + s].rotation.z = s * (1.4 + s * 0.9 * Math.sin(a * 4))
        m.shade.visible = false
      }
      if (id === 'show' || id === 'wheel' || id === 'sail') m.shoe.visible = m.shade.visible = false
    },
  }
}
