import * as T from 'three'
import { batch, group, box, oval, ring, tube, cyl } from '../art.js'
import { catFaces } from './cards.js'
import { fuseTime } from './survival.js'

const { PI, sin, cos } = Math
const { smoothstep: ease, clamp } = T.MathUtils
const release = 0.62,
  contact = 1.29
const gold = 0xffbc3c,
  ivory = 0xfff3c7,
  navy = 0x222442
const assets = new Map()

// The paw and projectile share the same time line even when a client
// receives the throw half way through a normal card animation.
export function impact(t, id, now) {
  return t?.pranks?.findLast((e) => e.target === id && now - e.at >= contact * 1000 && now - e.at < 4450)
}
export function antics(t, p, now) {
  if (p.out || p.wait || !['play', 'wait'].includes(t.phase)) return
  const thrown = t.pranks?.find((e) => e.id === p.id && now - e.at < 980)
  const hit = impact(t, p.id, now)
  if (!thrown && !hit) return
  const other = thrown && t.seats.find((q) => q.id === thrown.target)
  const aim = other ? ((((other.chair - p.chair + 6) % 6) - 3) * PI) / 6 : 0
  const time = thrown ? (now - thrown.at) * 0.001 : 1
  const take = ease(time, 0, 0.25) * (1 - ease(time, 0.68, 0.98))
  const load = ease(time, 0.33, 0.475)
  const pitch = ease(time, 0.475, release)
  const age = hit ? (now - hit.at) * 0.001 - contact : 5
  const daze =
    ease(age, 0, 0.17) *
    (1 - ease(age, hit?.item === 'stone' ? 1.07 : 2.3, hit?.item === 'stone' ? 1.66 : 3.08))
  return { take, load, pitch, aim, age, daze, item: hit?.item, kick: sin(PI * clamp(age / 0.35, 0, 1)) }
}

// Keep a separate uniform per affected skin. Shared plush materials, clothes
// and the torso below the neck never inherit another guest's soot or cream.
export function faceDust(mesh) {
  const clean = mesh.material,
    amount = { value: 0 }
  let dusty
  return (effect) => {
    const weight = effect?.daze || 0
    amount.value = effect?.item === 'bomb' ? weight : effect?.item === 'pie' ? -weight : 0
    if (!amount.value) {
      mesh.material = clean
      return
    }
    if (!dusty) {
      dusty = clean.clone()
      dusty.onBeforeCompile = (shader) => {
        clean.onBeforeCompile(shader)
        shader.uniforms.dust = amount
        shader.fragmentShader =
          'uniform float dust;\n' +
          shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
        float napMask = smoothstep(.63,.97,vNap.y) * smoothstep(-.22,.25,vNap.z);
        float flakes = smoothstep(-.52,-.21,n+.12*sin(vNap.y*37.)*cos(vNap.x*24.));
        // The scalloped edge of a cream splat leaves a ring of coloured fur.
        vec2 splash = vec2(vNap.x,vNap.y-1.25);
        float angle = atan(splash.y,splash.x);
        float edgeCream=.46+.085*sin(8.*angle)+.042*sin(13.*angle);
        if(dust<0.)napMask*=1.-smoothstep(edgeCream-.04,edgeCream,length(splash));
        vec3 smudge = dust>0. ? vec3(.016,.012,.025)+outgoingLight*.055 : vec3(1.,.91,.73)*(.91+.13*n);
        outgoingLight = mix(outgoingLight, smudge, abs(dust)*napMask*flakes);
        #include <opaque_fragment>`
          )
      }
    }
    mesh.material = dusty
  }
}

function star(parent, x, y, z, r) {
  const shape = new T.Shape()
  for (let j = 0; j < 10; j++) {
    const a = (j * PI) / 5,
      d = (j % 2 ? 0.49 : 1) * r
    if (!j) shape.moveTo(0, d)
    else shape.lineTo(d * sin(a), d * cos(a))
  }
  shape.closePath()
  const geo = new T.ExtrudeGeometry(shape, {
    depth: r * 0.19,
    bevelSize: r * 0.085,
    bevelThickness: r * 0.067,
    bevelSegments: 2,
  })
  const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0xffdc54 }))
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}

function model(kind) {
  if (assets.has(kind)) return assets.get(kind).clone()
  const g = group()
  if (kind === 'bomb') {
    oval(g, navy, 0, 0, 0, 0.255, 0.25, 0.255, 24)
    ring(g, 0xde4147, 0, 0, 0, 0.248, 0.017).rotation.x = PI / 2
    for (const y of [-0.029, 0.029]) ring(g, gold, 0, y, 0, 0.251, 0.006).rotation.x = PI / 2
    for (const s of [-1, 1]) {
      oval(g, 0xffe19a, 0.067 * s, 0.088, 0.22, 0.029, 0.045, 0.019).rotation.z = s * 0.53
      oval(g, 0xff7e6f, 0.125 * s, 0.049, 0.216, 0.023, 0.014, 0.009, 10)
    }
    oval(g, 0x9da7d9, -0.116, 0.164, 0.145, 0.045, 0.019, 0.018).rotation.z = 0.43
    cyl(g, 0xc66a28, 0, 0.247, 0, 0.075, 0.097, 0.099)
    for (const y of [0.223, 0.252, 0.292]) cyl(g, gold, 0, y, 0, 0.097, 0.016)
    tube(
      g,
      0xc97c47,
      [
        [0, 0.29, 0],
        [0.042, 0.38, 0],
        [0.14, 0.386, 0],
        [0.171, 0.358, 0],
      ],
      0.019,
      12
    )
    oval(g, 0xff7041, 0.175, 0.36, 0, 0.057, 0.057, 0.057, 10)
    batch(g)
    star(g, 0.175, 0.36, 0.04, 0.102)
  } else if (kind === 'stone') {
    // Chipped, faceted prop rock with quartz inclusions and a mineral vein.
    const rock = oval(g, 0x76839f, 0, 0, 0, 1, 1, 1, 8)
    const old = rock.geometry,
      geo = new T.DodecahedronGeometry(0.27, 1)
    const pos = geo.attributes.position
    for (let j = 0; j < pos.count; j++) {
      const x = pos.getX(j),
        y = pos.getY(j),
        z = pos.getZ(j)
      const r = 1 + 0.09 * sin(18 * x + 21 * y - 7 * z) + 0.052 * cos(23 * z)
      pos.setXYZ(j, x * r * 1.18, y * r * 0.78, z * r * 0.92)
    }
    geo.computeVertexNormals()
    const colors = []
    for (let j = 0; j < pos.count; j++) {
      const hue = geo.attributes.normal.getY(j)
      new T.Color(hue > 0.5 ? 0xaab9d2 : hue < -0.2 ? 0x455371 : 0x7388a7).toArray(colors, 3 * j)
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    rock.geometry = geo
    old.dispose()
    tube(
      g,
      0xc8d9ee,
      [
        [-0.22, 0.11, 0.11],
        [-0.095, 0.07, 0.215],
        [-0.03, 0.017, 0.24],
        [0.1, -0.05, 0.21],
        [0.16, -0.12, 0.13],
      ],
      0.011,
      12
    )
    for (let j = 0; j < 3; j++)
      cyl(
        g,
        j === 1 ? 0xd5f3ff : 0x8caaca,
        0.057 * j,
        0.163,
        0,
        0.022,
        0.18 - 0.035 * j,
        0.055,
        5
      ).rotation.z = -j * 0.31
    batch(g)
  } else if (kind === 'banana') {
    cyl(g, 0xffbf25, 0, 0.065, 0, 0.051, 0.27, 0.099, 12).rotation.z = -0.15
    cyl(g, 0x805422, 0.022, 0.208, 0, 0.044, 0.05, 0.052, 10).rotation.z = -0.15
    for (let j = 0; j < 4; j++) {
      const l = group(g)
      l.rotation.y = (j * PI) / 2
      const arc = [
        [0.035, 0.11, 0],
        [0.13, 0.16, 0],
        [0.21, 0.11, 0],
        [0.25, -0.02, 0],
        [0.32, -0.125, 0],
        [0.392, -0.139, 0],
      ]
      tube(l, j % 2 ? 0xffc322 : 0xffdb2b, arc, 0.067, 18)
      tube(
        l,
        0xfff1a2,
        arc.map(([x, y]) => [x, y + 0.04, 0.023]),
        0.03,
        18
      )
      oval(l, 0x876139, 0.407, -0.14, 0, 0.04, 0.039, 0.046, 10)
    }
    batch(g)
  } else if (kind === 'pie') {
    cyl(g, 0x739fc4, 0, -0.111, 0, 0.298, 0.054, 0.23, 28)
    cyl(g, 0xe59141, 0, -0.047, 0, 0.267, 0.105, 0.249, 24)
    ring(g, 0xffaf78, 0, -0.044, 0, 0.265, 0.016).rotation.x = PI / 2
    oval(g, ivory, 0, 0.04, 0, 0.274, 0.109, 0.274)
    for (let j = 0; j < 13; j++) {
      const a = (2 * PI * j) / 13
      oval(g, j % 2 ? ivory : 0xffbcb8, 0.223 * cos(a), 0.085, 0.223 * sin(a), 0.063, 0.068, 0.063, 10)
    }
    oval(g, 0xff2846, 0, 0.192, 0, 0.085, 0.085, 0.085)
    tube(
      g,
      0x288449,
      [
        [0, 0.23, 0],
        [0, 0.3, 0],
        [0.078, 0.35, 0.03],
      ],
      0.012
    )
    batch(g)
  } else if (kind === 'pan') {
    cyl(g, navy, 0, 0, 0, 0.65, 0.17, 0.57, 32)
    ring(g, 0xb6bfd7, 0, 0.087, 0, 0.64, 0.032).rotation.x = PI / 2
    cyl(g, 0x3a3950, 0, 0.087, 0, 0.586, 0.024, 0.586, 32)
    box(g, 0xd0daec, 0.725, 0, 0, 0.37, 0.097, 0.167)
    box(g, 0xe96726, 1.24, 0, 0, 0.92, 0.15, 0.227, 0.073)
    for (const x of [1.04, 1.5]) cyl(g, gold, x, 0.074, 0, 0.031, 0.017)
    oval(g, ivory, 0, 0.119, 0, 0.405, 0.056, 0.37, 18)
    oval(g, 0xffad1b, 0.066, 0.164, 0, 0.192, 0.117, 0.19)
    oval(g, 0xffed9e, 0.12, 0.253, 0.032, 0.06, 0.026, 0.04)
    batch(g)
  } else {
    for (let j = 0; j < 3; j++) {
      const a = (2 * PI * j) / 3
      const s = star(g, 0.85 * cos(a), 0.095 * sin(2 * a), 0.85 * sin(a), 0.165)
      s.rotation.y = PI / 2 - a
      s.material.side = T.DoubleSide
    }
    const band = ring(g, gold, 0, 0, 0, 0.837, 0.014)
    band.rotation.x = PI / 2
  }
  assets.set(kind, g)
  return g.clone()
}

function marker(parent, shop) {
  const node = group(parent)
  node.name = 'Mèo nổ'
  const face = shop.paper(node, 'cats/' + catFaces.findIndex((f) => f.key === 'bomb') * 12, 1, 1.406)
  face.rotation.x = 0
  const spark = shop.paper(node, 'gleam', 0.34, 0.34)
  spark.rotation.x = 0
  spark.position.set(0.23, 0.47, 0.018)
  function bar(color, w, h, z) {
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color }))
    mesh.position.set(0, -0.807, z)
    node.add(mesh)
    return mesh
  }
  bar(0xffd679, 0.94, 0.136, 0)
  bar(navy, 0.905, 0.103, 0.002)
  const fill = bar(0xffab2d, 0.866, 0.075, 0.005)
  return { node, spark, fill }
}

const palettes = {
  bomb: [0x493a52, 0x292a43, 0xff7134, 0xffde7c],
  banana: [0xffb22c, 0xffe777, 0xfffaac, 0xd48d41],
  pie: [ivory, 0xffcfc4, 0xff6c8b, 0xffffff],
  stone: [0x6383af, 0x98aed0, 0xeffbff, 0x9ae5fe],
  pan: [0xffb425, 0xfff8c2, 0xff903c, 0xffd652],
}
const puffShape = new T.IcosahedronGeometry(1, 1)
const puffMat = new T.MeshStandardMaterial({ roughness: 1 })
const dot = new T.Object3D(),
  hue = new T.Color()
function burst(parent) {
  const mesh = new T.InstancedMesh(puffShape, puffMat, 24)
  mesh.frustumCulled = false
  parent.add(mesh)
  return (item, age) => {
    const f = clamp(age / 0.67, 0, 1)
    mesh.visible = f > 0 && f < 1
    if (!mesh.visible) return
    for (let i = 0; i < mesh.count; i++) {
      const angle = i * 2.4,
        r = 0.48 + (1 - (1 - f) ** 3) * (0.85 + 0.43 * cos(i * 4.5))
      const smoke = item === 'bomb' && i % 4 < 2
      dot.position.set(
        r * cos(angle),
        r * sin(angle) + f * (smoke ? 1.3 : 0.54 - 1.27 * f),
        0.69 * sin(4 * i) + 0.39
      )
      const size = (smoke ? 0.38 : 0.094) * (1 + 0.35 * cos(i)) * sin(PI * Math.sqrt(f))
      dot.scale.set(size, size, size * (smoke ? 1 : 1.56))
      dot.updateMatrix()
      mesh.setMatrixAt(i, dot.matrix)
      mesh.setColorAt(i, hue.setHex(palettes[item][i % 4]))
    }
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true
  }
}

// Slots are bounded by the six seats plus the skillet. They survive a new
// round and share geometry across tables, including the burst particles.
function effectSlot(parent) {
  const node = group(parent),
    pop = burst(node),
    start = new T.Vector3()
  let prop, item, stamp, halo
  return {
    node,
    draw(e, from, to, now) {
      node.visible = true
      const time = (now - e.at) * 0.001,
        pan = e.item === 'pan',
        age = time - (pan ? 0.74 : contact)
      if (item !== e.item) {
        if (prop) node.remove(prop)
        prop = model((item = e.item))
        node.add(prop)
      }
      node.position.copy(to.head).sub(parent.position)
      node.rotation.y = Math.atan2(from.head.x - to.head.x, from.head.z - to.head.z)
      pop(item, age)
      const scale = ease(time, 0, 0.16)
      if (pan) {
        prop.visible = true
        const wind = 1 - ease(time, 0.41, 0.74),
          spring = age < 0 ? 0 : Math.abs(sin(age * 11)) * Math.exp(-age * 5)
        prop.position.set(0, 0.76 + 1.31 * wind + 0.69 * spring, 0)
        prop.rotation.set(0.07, 0.41, -1.2 * wind + 0.34 * spring)
        prop.scale.setScalar(1.52 * scale * (1 - ease(age, 0.31, 0.66)))
      } else {
        if (time <= release + 0.038 || stamp !== e.at) {
          start.copy(from.right)
          start.y += 0.208
          stamp = e.at
        }
        const u = clamp((time - release) / (contact - release), 0, 1)
        prop.visible = age < 0 || (item === 'banana' && age < 2.64)
        if (age < 0) {
          prop.position.lerpVectors(start, to.head, u).sub(to.head).applyAxisAngle(axis, -node.rotation.y)
          prop.position.y += 4 * u * (1 - u) * 0.94
          prop.position.z += 0.64 * u
          prop.rotation.set(-u * PI * 2, u * PI * 2, 0.23 * sin(time * 9))
          prop.scale.setScalar(scale * (0.77 + 0.23 * u + 0.22 * sin(PI * u)))
        } else if (prop.visible) {
          prop.position.set(0, 0.94 + 0.4 * Math.abs(sin(age * 7)) * Math.exp(-age * 4), 0.06)
          prop.rotation.set(0, age, 0.15 * cos(8 * age))
          prop.scale.setScalar(1.7 * (1 - ease(age, 2.22, 2.64)))
        }
      }
      const lifetime = pan ? 0.65 : item === 'stone' ? 1.66 : 3.08
      if (halo) halo.visible = false
      if (age > 0 && age < lifetime) {
        if (!halo) node.add((halo = model('stars')))
        halo.visible = true
        halo.position.set(0, (item === 'banana' ? 1.45 : 1.12) + 0.066 * sin(age * 9), 0)
        halo.rotation.set(0.16 * sin(age * 6), age * 5, 0.17)
        halo.scale.setScalar(ease(age, 0, 0.18) * (1 - ease(age, lifetime - 0.28, lifetime)))
      }
    },
  }
}
const axis = new T.Vector3(0, 1, 0)

export function tableEffects(parent, shop) {
  let bomb
  const slots = new Map(),
    up = new T.Vector3()
  return (t, guests, now, camera, viewer) => {
    const playing = t.phase === 'play'
    const holder =
      playing && t.game === 'cats' && t.stage === 'fuse' && t.turn !== viewer && guests.get(t.turn)
    if (bomb) bomb.node.visible = !!holder
    if (holder) {
      bomb ??= marker(parent, shop)
      const { node, fill, spark } = bomb
      // A world-space billboard. At a steep pitch add just enough view-up
      // clearance to keep the artwork off the head, never pin it to the HUD.
      up.set(0, 1, 0).applyQuaternion(camera.quaternion)
      const size = clamp(
        camera.position.distanceTo(holder.head) * Math.tan((camera.fov * PI) / 360) * 0.134,
        0.78,
        1.37
      )
      node.position.copy(holder.head).sub(parent.position)
      node.position.y += 1.88 + 0.055 * sin(now * 0.005)
      node.position.addScaledVector(up, Math.max(0, 0.96 + 0.83 * size - 1.88 * up.y))
      node.quaternion.copy(camera.quaternion)
      node.rotateZ(0.046 * sin(now * 0.006))
      node.scale.setScalar(size)
      spark.scale.setScalar(0.34 + 0.11 * cos(now * 0.031))
      const duration = clamp(t.until - (t.event?.at ?? t.until - fuseTime), 1, fuseTime)
      fill.scale.x = clamp((t.until - now) / duration, 0, 1)
      fill.position.x = (fill.scale.x - 1) * 0.433
    }
    for (const slot of slots.values()) slot.node.visible = false
    function draw(e, key, duration) {
      if (now < e.at || now - e.at >= duration) return
      const p = t.seats.find((s) => s.id === e.id)
      const q = t.seats.find((s) => s.id === e.target)
      const from = guests.get(e.id),
        to = guests.get(e.target)
      if (!from || !to || !p || !q || q.out || p.out) return
      key ??= p.chair
      if (!slots.has(key)) slots.set(key, effectSlot(parent))
      slots.get(key).draw(e, from, to, now)
    }
    if (playing && t.pan && now - t.pan.at < 1400) draw({ ...t.pan, item: 'pan' }, 'pan', 1400)
    if (playing || t.phase === 'wait') for (const e of t.pranks || []) draw(e, null, 4370)
  }
}
