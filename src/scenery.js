import { facadeLayer } from './facade.js'
import { beacon } from './lamps.js'
import { waterworks } from './fountain.js'
import * as T from 'three'
export { decodeTown, loadTown } from './scene-data.js'
import { moorings, rails, sites, wheel, places, stage, seaLevel, wharf, cafePad, garagePad } from './town.js'
import { surfaceAtlas, terrain, bay } from './landscape.js'
import { group, box, batch, oval, ring, cyl, white } from './art.js'
import { sit, perform } from './motion.js'
import { danceDuration, danceFade } from './dance.js'

function finish(atlas, breeze, clock, u) {
  const m = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    roughness: 0.84,
    vertexColors: true,
    map: atlas,
  })
  m.customProgramCacheKey = () => 'town' + breeze
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader =
      'attribute float fixture; varying vec3 coating, marquee;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      float bulb=float(fixture==1.);
      float pane=float(fixture==2.);
      float signLight=float(fixture==3.);
      // Vertex flags from the Blender bake. Separate warm bulbs, cool
      // floods, enamel light strips and the softbox inside each alcove.
      marquee=vec3(float(fixture==5.),float(fixture==6.),0.);
      if(fixture==8.) marquee.z=1.23;
      if(fixture==7.) {
        float showcase=smoothstep(1.96,2.68,abs(position.x))*smoothstep(-1.81,-1.2,position.z);
        float inside=(1.-smoothstep(4.16,4.33,position.y))*showcase;
        float uplight=smoothstep(6.44,6.98,position.y)*(.74+.21*normal.z-.12*normal.y);
        marquee.z=mix(.25+uplight,.86+.24*normal.y,inside);
      }
      coating=vec3(float(fixture<4.)*smoothstep(.19,.84,normal.y)*smoothstep(.16,.75,position.y),bulb+signLight*.76,pane);
    `
      )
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
    s.fragmentShader =
      'uniform float midwinter,night,seconds; varying vec3 coating, marquee;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      float frost=midwinter*coating.x*(1.-coating.y);
      // Keep a green fringe on steep branches below the caps of snow.
      if(diffuseColor.g>diffuseColor.r*1.65 && diffuseColor.g>diffuseColor.b)
        frost*=smoothstep(.44,.96,frost);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.94,1.)*(grain.g*.18+.82),frost*.974);
    `
        )
        .replace(
          '#include <opaque_fragment>',
          `
      float shimmer=.94+.06*sin(seconds*2.54+vViewPosition.y*3.);
      outgoingLight+=vec3(1.,.668,.179)*coating.y*(.18+night*1.84*shimmer);
      outgoingLight=mix(outgoingLight,vec3(1.,.628,.19),coating.z*night*.92);
      // One shared shader for nine halls. A soft travelling highlight on
      // the diodes costs no dynamic lights or full-screen bloom pass.
      if(marquee.x>0.) {
        float glint=.5+.5*cos(seconds*3.7+vViewPosition.y*2.8+vViewPosition.x*.97);
        outgoingLight+=vColor.rgb*(.41+night*(1.06+.35*glint))+.043*glint;
      }
      outgoingLight+=marquee.y*vec3(.84,.945,1.)*(.73+night);
      outgoingLight+=diffuseColor.rgb*marquee.z*(.27+.59*night);
      #include <opaque_fragment>
    `
        )
        .replace(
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
const foliage = /^(Palm|Blossom|Shade|Cypress|Solstice)$/
const minor = /^(Pebbles|Shell)$/
const reflective =
  /^(Regatta|Ensign|Rotunda|Palm|Blossom|Quay|Noel|Aurora|Canal|Crossing|Wharf|Light|Clock|Hotel|Reef|Outcrop|Shade|Solstice|Lamp)$/
// Each Blender panel starts with a post and ends at the next one's post.
// Reuse its centre post and baked shading at gates and bridge openings.
function railEnds(scene, panel, paint) {
  const ends = rails.filter(({ x2, z2 }) => !rails.some(({ x1, z1 }) => x1 === x2 && z1 === z2))
  const { position } = panel.attributes
  const onPost = (i) => Math.abs(position.getX(i)) < 0.19 && position.getY(i) > 0.01
  const indices = [],
    triangles = panel.index.array
  for (let i = 0; i < triangles.length; i += 3) {
    const a = triangles[i],
      b = triangles[i + 1],
      c = triangles[i + 2]
    if (onPost(a) && onPost(b) && onPost(c)) indices.push(a, b, c)
  }
  const column = new T.BufferGeometry()
  for (const [name, attribute] of Object.entries(panel.attributes)) column.setAttribute(name, attribute)
  column.setIndex(indices)
  const mesh = new T.InstancedMesh(column, paint, ends.length)
  mesh.name = 'Quay • Gateposts'
  mesh.castShadow = mesh.receiveShadow = true
  mesh.layers.enable(2)
  const matrix = new T.Matrix4()
  ends.forEach(({ x2, z2 }, i) => mesh.setMatrixAt(i, matrix.makeTranslation(x2, 0, z2)))
  scene.add(mesh)
}
export function instances(scene, library, paint, leaves) {
  railEnds(scene, library.Quay, paint)
  const byName = {}
  // Test a camera segment against a small set of opaque buildings. The roof
  // and both door leaves share the wall's result, including behind the hotel.
  const facades = new Map(),
    ray = new T.Ray(),
    hit = new T.Vector3()
  function facadeFor(wall) {
    if (!wall) return
    if (!facades.has(wall)) {
      const { x, z, halfWidth: w, halfDepth: d, height: h } = wall
      facades.set(wall, {
        fade: 0,
        box: new T.Box3(new T.Vector3(x - w, -1, z - d), new T.Vector3(x + w, h, z + d)).expandByScalar(0.42),
      })
    }
    return facades.get(wall)
  }
  const o = new T.Object3D()
  for (const site of [
    ...sites,
    ...sites
      .filter((p) => p.model === 'Solstice' || p.model === 'Noel')
      .map((p) => ({
        ...p,
        model: 'Cypress',
        warm: true,
        scale: p.scale * (p.model === 'Noel' ? 0.81 : 1.37),
      })),
  ]) {
    const { model, x, y, z, yaw, scale } = site
    o.position.set(x, y, z)
    o.rotation.y = yaw
    o.scale.set(scale * (site.width || 1), scale, scale)
    o.updateMatrix()
    const bounds = library[model].boundingBox.clone().applyMatrix4(o.matrix)
    const hall = model === 'Cafe' ? cafePad : model === 'Garage' ? garagePad : site.hall
    // Only game halls, their roofs and actual buildings have a facade.
    const facade = facadeFor(site.facade)
    ;(byName[model] ??= []).push({
      x,
      z,
      hall,
      facade,
      warm: site.warm,
      bounds,
      matrix: o.matrix.clone(),
    })
  }
  const buckets = Object.entries(byName).map(([name, items]) => {
    const bush = foliage.test(name),
      tiny = minor.test(name)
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
      local: layer(name, true),
      street: layer(name, false),
      map: layer(name + '_LOD', false),
      tiny,
      landscape: bush || /^(Reef|Outcrop|Garland|Hedge|Fountain)$/.test(name),
    }
  })
  const frustum = new T.Frustum(),
    vp = new T.Matrix4()
  let end = 0
  const intervenes = (box) =>
    box.containsPoint(ray.origin) || !!(ray.intersectBox(box, hit) && hit.distanceTo(ray.origin) < end)
  const seen = new Set()
  seen.opacity = new Map()
  let previous = 0
  return (camera, hero, overview, winter, focus, time) => {
    const step = time == null ? 1 : Math.min(1, Math.max(0, time - previous) * 6)
    previous = time
    if (focus) {
      ray.origin.copy(camera.position)
      ray.direction.subVectors(focus, camera.position)
      end = ray.direction.length() - 0.45
      ray.direction.normalize()
    }
    for (const wall of facades.values()) {
      wall.fade = !focus
        ? 0
        : intervenes(wall.box)
          ? Math.min(1, wall.fade + step)
          : Math.max(0, wall.fade - step)
    }
    seen.clear()
    seen.opacity.clear()
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    // Shift only the far clipping plane up to the opaque fog plane.
    // A box touching the view remains fully detailed, including foreground occluders.
    if (!overview) frustum.planes[4].constant -= camera.far - scene.fog.far
    for (const set of buckets) {
      const { local, street, map, tiny } = set
      local.count = street.count = map.count = 0
      for (const entry of set.items) {
        if (entry.layer) entry.layer.visible = false
        if (
          (entry.warm && winter) ||
          ((set.name === 'Solstice' || set.name === 'Noel') && !winter) ||
          (overview && tiny)
        )
          continue
        if (!frustum.intersectsBox(entry.bounds)) continue
        if (entry.hall !== undefined) seen.add(entry.hall)
        const fade = entry.facade?.fade
        if (fade) {
          // A shared instanced material must never dim the other houses.
          if (!entry.layer) {
            const layer = facadeLayer(library[set.name], paint)
            layer.matrixAutoUpdate = false
            layer.matrix.copy(entry.matrix)
            layer.matrixWorldNeedsUpdate = true
            entry.layer = layer
            scene.add(layer)
          }
          const alpha = 1 - 0.76 * fade * fade * (3 - 2 * fade)
          entry.layer.visible = true
          entry.layer.children[0].material.opacity = alpha
          if (entry.hall !== undefined) seen.opacity.set(entry.hall, alpha)
          continue
        }
        const shadow = !tiny && Math.abs(entry.x - hero.x) < 21 && Math.abs(entry.z - hero.z) < 21
        // The same silhouettes serve the panorama and the far shore.
        // Use the lens, not the avatar, so near-camera plants keep their detail.
        if (set.landscape && !overview) {
          const distance = entry.bounds.distanceToPoint(camera.position)
          entry.far = distance > (entry.far ? 31 : 35)
        }
        const mesh = overview || entry.far ? map : shadow ? local : street
        mesh.setMatrixAt(mesh.count++, entry.matrix)
      }
      for (const mesh of [local, street, map]) {
        mesh.visible = mesh.count > 0
        if (mesh.visible) mesh.instanceMatrix.needsUpdate = true
      }
    }
    return seen
  }
}
export function flight(t) {
  // The boat starts alongside the pier, loops in open water and moors again.
  const a = (Math.PI * 2 * t) / 22
  return [
    wharf.x + 14 - 9 * Math.cos(a),
    -76 - 6.4 * Math.sin(a),
    Math.atan2(-9 * Math.sin(a), 6.4 * Math.cos(a)),
  ]
}
export function gondola(t) {
  const a = 0.32 * t
  return [wheel.x, wheel.hub - wheel.drop - wheel.r * Math.cos(a), wheel.z - wheel.r * Math.sin(a)]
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
  orbit.rotation.y = wheel.yaw
  orbit.position.set(wheel.x, wheel.hub, wheel.z)
  const cabins = Array.from({ length: 12 }, (_, i) => model('Cabin' + (i % 4)))
  const boats = moorings.map(([x, z, yaw], i) => {
    const m = model(i === 0 || i % 3 === 0 ? 'Yacht' : 'Skiff')
    m.position.set(x, seaLevel - 0.01, z)
    m.rotation.y = yaw
    return m
  })
  const yacht = boats[0]
  return {
    update(t, plaza, id, overview, camera) {
      const a = plaza.elapsed,
        h = plaza.hero
      const riding = id === 'wheel',
        sailing = id === 'sail'
      const visible = overview || riding || Math.hypot(h.x - wheel.x, h.z - wheel.z) < 75
      const close = Math.hypot(h.x - wheel.x, h.z - wheel.z) < 27
      orbit.visible = visible
      orbit.castShadow = close
      orbit.geometry = overview ? library.Orbit_LOD : library.Orbit
      orbit.rotation.z = riding ? a * 0.32 : t * 0.114
      cabins.forEach((m, i) => {
        m.visible = visible
        m.castShadow = close
        const k = orbit.rotation.z + (i * Math.PI) / 6
        m.position.set(
          wheel.x,
          wheel.hub - wheel.drop - wheel.r * Math.cos(k),
          wheel.z - wheel.r * Math.sin(k)
        )
        m.rotation.y = wheel.yaw
        m.rotation.z = 0.054 * Math.sin(1.7 * t + i)
      })
      boats.forEach((m, i) => {
        m.visible = overview || sailing || m.position.distanceToSquared(camera.position) < 78 * 78
        m.castShadow = false
        m.position.y = seaLevel - 0.01 + 0.118 * Math.sin(1.79 * t + i * 4.74)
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
  for (const id of ['Cafe', 'Bistro', 'Gelato', 'picnic']) {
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
    const yaw = id === 'picnic' ? 0 : -Math.PI / 2
    m.root.rotation.y = yaw + 0.17 * Math.sin(a)
    const k = (1 - Math.cos(Math.min(a * 2.71, Math.PI * 4))) * 0.5
    for (const s of [-1, 1]) {
      m.parts['Arm' + s].rotation.x = -0.71 - k * 0.75
      m.parts['Arm' + s].rotation.z = -s * (0.14 + k * 0.26)
    }
    m.parts.Face.rotation.x = 0.26 - k * 0.37
    last.position.copy(m.root.position)
    last.position.y += 1.38 + 0.73 * k
    last.position.x += Math.sin(yaw) * 1.11
    last.position.z += Math.cos(yaw) * 1.11
    last.rotation.y = yaw
    last.scale.setScalar(1 - (0.61 * Math.floor(a * 0.43)) / 2)
    last.rotation.x = -0.29 * k
  }
}
function festivities(scene) {
  const colors = [0xff4746, 0x14aaa3, 0xffbe33, 0xfffbdb, 0xfa6e95]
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
      o.position.set(
        stage.x + Math.sin(i * 1.78) * 5.8,
        1.18 + 28 * u * (1 - u),
        stage.z + 2.04 + Math.cos(i) * 2.86
      )
      o.rotation.set(4 * u, i + 6 * u, i + 11 * u)
      o.updateMatrix()
      sparks.setMatrixAt(i, o.matrix)
    }
    sparks.instanceMatrix.needsUpdate = true
  }
}
export function buildTown(scene, renderer, library, u) {
  const atlas = surfaceAtlas(),
    clock = { value: 0 }
  const walls = finish(atlas, false, clock, u),
    leaves = finish(atlas, true, clock, u)
  const sweep = beacon(scene, u)
  const plan = terrain(scene, atlas, u)
  const display = instances(scene, library, walls, leaves)
  const rides = moving(scene, library, walls),
    fountain = waterworks(scene, u),
    party = festivities(scene)
  const snack = refreshments(scene),
    water = bay(scene, renderer, u)
  return {
    plan,
    animate(t, plaza, overview, camera) {
      const id = places[plaza.active]?.id
      clock.value = t
      sweep(t, camera, overview)
      rides.update(t, plaza, id, overview, camera)
      fountain(t, plaza, id, overview, camera)
      party(plaza.elapsed, id)
    },
    update(t, camera, plaza, overview, focus) {
      const seen = display(camera, plaza.hero, overview, plaza.winter, focus, t)
      water(t, camera, plaza)
      return seen
    },
    pose(m, plaza, t) {
      const id = places[plaza.active]?.id,
        a = plaza.elapsed
      rides.pose(m, id)
      snack(m, id, a)
      if (id === 'show') {
        m.root.position.set(stage.x, 1.21, stage.z + 1.98)
        m.root.rotation.set(0, 0, 0)
        perform(m, { age: a, weight: Math.min(1, a * 8, (danceDuration + danceFade - a) / danceFade) })
        for (const shadow of [m.shade, m.shoe]) shadow.position.set(stage.x, 1.234, stage.z + 1.98)
      }
      if (id === 'wheel' || id === 'sail') m.shoe.visible = m.shade.visible = false
    },
  }
}
