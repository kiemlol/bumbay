import { airCamera } from '../air-art.js'
import * as T from 'three'
import { actor } from '../actors.js'
import { shadow } from '../art.js'
import { phoneRig } from '../phone/rig.js'
import { finishPaint } from '../showroom.js'
import { bikeScale, isCar } from '../scooter.js'
import { stands, distance, gate } from './plan.js'
import { ramp } from '../balance.js'

const { sin, cos, PI } = Math
const { clamp, lerp } = T.MathUtils
const wrap = (a) => Math.atan2(sin(a), cos(a))

// One material for the baked architecture. Project the annular lights and
// downlights onto polished tiles instead of a second, reflected render pass.
function enamel() {
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.67, side: T.DoubleSide })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float fixture; varying float lamp; varying vec3 hall;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `
      vec4 point=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        point=instanceMatrix*point;
      #endif
      hall=(modelMatrix*point).xyz;
      lamp=fixture;
      #include <project_vertex>`
      )
    shader.fragmentShader =
      'varying float lamp; varying vec3 hall;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec2 p=hall.xz;
      float r=length(p);
      vec3 eye=normalize(cameraPosition-hall);
      vec3 cool=vec3(.22,.78,1.);
      vec3 warm=vec3(1.,.49,.13);
      vec3 milk=vec3(.83,.93,1.);
      float arch=max(abs(p.x),abs(p.y));
      float wash=exp(-.33*abs(hall.y-5.));
      float corner=exp(-1.5*abs(abs(min(abs(p.x),abs(p.y)))-6.16));
      outgoingLight *= .77+.39*wash+.18*corner;
      outgoingLight += .12*cool*corner*wash*smoothstep(15.,17.,arch);
      if (lamp>.5) outgoingLight = (lamp<1.5 ? warm : lamp<2.5 ? cool : milk)*1.24;
      if(hall.y<.025 && hall.y>-.02) {
        float noise=fract(sin(dot(floor(100.*p),vec2(37.343,24.564)))*1423.);
        float inv=1./max(.12,eye.y);
        vec2 reflectPt=p-8.4*eye.xz*inv;
        float reflection=exp(-3.7*abs(length(reflectPt)-4.23));
        reflection+=.75*exp(-3.2*abs(length(p-9.7*eye.xz*inv)-6.58));
        vec2 grid=mod(p-10.*eye.xz*inv+1.85,3.7)-1.85;
        float strip=exp(-5.*abs(abs(grid.x)-1.58));
        outgoingLight*=.64+.25*exp(-abs(r-6.)*.62)+.09*noise;
        outgoingLight+=milk*(.09*strip+.22*reflection)*min(1.,eye.y*4.);
        outgoingLight+=vec3(.018,.046,.095)*pow(1.-eye.y,2.);
        vec2 Q=abs(p);
        float car=abs(length(Q-vec2(10.44,4.65))-3.767);
        float bike=min(abs(length(Q-vec2(11.53,-5.19))-2.734),abs(length(Q-vec2(4.71,-10.75))-2.734));
        outgoingLight+=.22*warm*exp(-car*2.4)+.18*cool*exp(-min(abs(r-4.09),bike)*2.7);
      }
      #include <opaque_fragment>`
      )
  }
  return mat
}

function poster(wall, side, image, title, accent) {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 600
  const ctx = canvas.getContext('2d')
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  const plane = new T.Mesh(new T.PlaneGeometry(6.06, 4.74), new T.MeshBasicMaterial({ map: tex }))
  plane.position.set(side * 10.28, 5.43, 0.541)
  wall.add(plane)
  const art = new Image()
  const paint = () => {
    const g = ctx.createLinearGradient(0, 0, 640, 740)
    g.addColorStop(0, accent)
    g.addColorStop(0.85, '#15244b')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 768, 600)
    ctx.save()
    ctx.translate(380, 280)
    for (let i = 0; i < 27; i++) {
      ctx.rotate((2 * PI) / 27)
      ctx.fillStyle = '#faffec1a'
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(-34, -630)
      ctx.lineTo(34, -630)
      ctx.fill()
    }
    ctx.restore()
    ctx.fillStyle = '#14254b'
    ctx.beginPath()
    ctx.moveTo(0, 533)
    ctx.lineTo(768, 385)
    ctx.lineTo(768, 600)
    ctx.lineTo(0, 600)
    ctx.fill()
    ctx.save()
    ctx.transform(1, 0, -0.15, 1, 20, 0)
    ctx.font = '1000 105px Nunito,sans-serif'
    ctx.fillStyle = '#fff4db'
    ctx.fillText(title, 21, 118, 691)
    ctx.restore()
    if (art.naturalWidth) ctx.drawImage(art, 32, 54, 704, 494)
    ctx.fillStyle = '#ffe79d'
    ctx.font = '900 33px Nunito,sans-serif'
    ctx.fillText('VỊNH BÔNG    /    MOTOR CLUB', 27, 567)
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = (i + Math.floor(i / 8)) % 2 ? '#162745' : '#fff8e2'
      ctx.fillRect(616 + (i % 8) * 19, i < 8 ? 527 : 546, 19, 19)
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    tex.needsUpdate = true
  }
  paint()
  art.onload = paint
  if (image) art.src = image
}
function architecture(scene, lib, still) {
  const mat = enamel()
  function part(key, x = 0, z = 0, yaw = 0, parent = scene) {
    const mesh = new T.Mesh(lib[key], mat)
    mesh.position.set(x, 0, z)
    mesh.rotation.y = yaw
    parent.add(mesh)
    return mesh
  }
  part('Salon')
  const ceiling = part('Canopy')
  const club = part('MotorClub', 0, -18)
  const entry = part('MotorEntry', 0, 18, PI)
  const left = part('MotorSide', -18, 0, PI / 2),
    right = part('MotorSide', 18, 0, -PI / 2)
  poster(left, -1, still('vehicle4'), 'MANTA  07', '#ae50f7')
  poster(left, 1, still('vehicle5'), 'SÓNG XANH', '#19c9c3')
  poster(right, -1, still('vehicle6'), 'SAFARI', '#ff6029')
  poster(right, 1, still('vehicle2'), 'SATRIA', '#ec3055')
  const leaves = [part('MotorLeafL', -1.03, 0.74, 0, entry), part('MotorLeafR', 1.03, 0.74, 0, entry)]
  for (const [id, group] of [
    ['GrandPrix', stands.slice(0, 1)],
    ['Touring', stands.slice(1, 3)],
    ['Sprint', stands.slice(3)],
  ]) {
    const mesh = new T.InstancedMesh(lib[id], mat, group.length)
    group.forEach(({ x, z }, i) => mesh.setMatrixAt(i, new T.Matrix4().makeTranslation(x, 0, z)))
    scene.add(mesh)
  }
  return (eye, door, flying) => {
    leaves[0].position.x = -(leaves[1].position.x = 1.03 + door * 2.07)
    right.visible = eye.x < 16.12
    left.visible = eye.x > -16.12
    club.visible = eye.z > -16.12
    entry.visible = eye.z < 16.12
    ceiling.visible = !flying && eye.y < 10.04
  }
}
function exhibit(scene, displays, stand) {
  const pivot = new T.Group()
  scene.add(pivot)
  pivot.position.set(stand.x, stand.height + 0.009, stand.z)
  pivot.scale.setScalar(bikeScale)
  const models = new Map()
  for (const kind of stand.kinds) {
    const model = displays[kind].clone()
    model.traverse((n) => {
      if (!n.isMesh) return
      n.castShadow = n.receiveShadow = false
      finishPaint(n)
    })
    models.set(kind, model)
    pivot.add(model)
  }
  const kind = stand.kinds[0],
    car = isCar(kind)
  const shade = shadow(pivot, car ? 2.75 : 1.37, car ? 4.04 : 2.7, 0.8)
  for (const z of [-1, 1])
    for (const x of car ? [-1, 1] : [0]) {
      const patch = shadow(pivot, car ? 0.49 : 0.28, 0.54, 0.88)
      patch.position.set(x * 0.654, 0.009, z * (car ? 0.97 : 0.674))
    }
  shade.position.y = 0.006
  return (t, focus, k, yaw, edition) => {
    const selected = stand === focus
    const base = stand.yaw + (kind === 4 ? t * 0.177 : 0)
    pivot.rotation.y = base + (selected ? wrap(yaw - base) * k : 0)
    for (const [id, m] of models) m.visible = id === (selected ? edition : kind)
  }
}

export function galleryScene(renderer, crew, resize, lib, displays, still = () => null) {
  const scene = new T.Scene()
  scene.background = new T.Color(0x13253e)
  const camera = new T.PerspectiveCamera(54, 1, 0.075, 77)
  const key = new T.DirectionalLight(0xffecd7, 2.03)
  key.position.set(-5, 10, 4)
  const rim = new T.DirectionalLight(0xd2eaff, 1.61)
  rim.position.set(3, 6, -6)
  scene.add(key, rim, new T.HemisphereLight(0xe5f4ff, 0xffdac9, 1.76))
  const walls = architecture(scene, lib, still)
  const stalls = stands.map((s) => exhibit(scene, displays, s))
  const visitors = phoneRig(scene, crew, Infinity, true)
  const actors = new Map()
  const ray = new T.Raycaster()
  const floor = new T.Plane(new T.Vector3(0, 1, 0))
  const target = new T.Vector3(),
    at = new T.Vector3()
  const markers = stands.map(
    (p) =>
      new T.Box3(new T.Vector3(p.x - p.r, 0, p.z - p.r), new T.Vector3(p.x + p.r, p.height + 2.55, p.z + p.r))
  )
  function hit(x, y) {
    ray.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (2 * y) / innerHeight }, camera)
    let closest = Infinity,
      result
    for (const [i, b] of markers.entries()) {
      const p = stands[i]
      if (!ray.ray.intersectBox(b, at)) continue
      const far = at.distanceTo(camera.position)
      // Discs, not square corners. Test the ray against the plinth and the
      // narrower vehicle volume above it at each sampled elevation.
      for (const h of [p.height, 1.3, 2, 2.6]) {
        floor.constant = -h
        if (
          ray.ray.intersectPlane(floor, at) &&
          distance(at, p) < p.r * (h === p.height ? 1 : 0.8) &&
          far < closest
        ) {
          result = p
          closest = far
        }
      }
    }
    if (result) return result
    floor.constant = 0
    if (!ray.ray.intersectPlane(floor, at)) return
    if (at.z > 15.2 && Math.abs(at.x) < 2.6) return gate
    return { x: at.x, z: at.z }
  }
  function project(stand) {
    at.set(stand.x, stand.height + 2.91, stand.z).project(camera)
    if (at.z > 1 || at.z < -1 || Math.abs(at.x) > 1) return
    return { x: ((at.x + 1) * innerWidth) / 2, y: ((1 - at.y) * innerHeight) / 2 }
  }
  let self,
    focus,
    k = 0,
    angle = 0,
    lens = 0,
    spin = 0,
    current
  function render(pet, hero, view, phone, t, dt) {
    const { yaw, pitch, stand, door } = view
    resize()
    const aspect = (camera.aspect = innerWidth / innerHeight)
    const portrait = clamp((1.28 - aspect) * 1.39, 0, 1)
    if (stand) {
      if (stand !== focus) {
        spin = view.spin
        lens = view.tilt
      }
      focus = stand
      current = view.kind
      spin += wrap(view.spin - spin) * (1 - Math.exp(-19 * dt))
      lens = lerp(lens, view.tilt, 1 - Math.exp(-15 * dt))
    }
    const blend = dt / 0.42
    k = clamp(k + (stand ? blend : -blend), 0, 1)
    if (k === 0) focus = null
    const amount = ramp(k)
    const rise = hero.y * 0.52
    // Raise the eye when a vehicle would be between the camera and the player.
    const line = 9.65 + 1.28 * portrait
    let slope = pitch
    for (const p of stands) {
      const x = p.x - hero.x,
        z = p.z - hero.z
      const ahead = x * sin(yaw) + z * cos(yaw)
      if (ahead > 1.3 && ahead < line + 2 && Math.abs(x * cos(yaw) - z * sin(yaw)) < p.r * 0.8)
        slope = Math.max(slope, 0.36)
    }
    angle = lerp(angle, slope, 1 - Math.exp(-10 * dt))
    target.set(hero.x, 2.75 + rise, hero.z)
    camera.position.set(
      hero.x + line * cos(angle) * sin(yaw),
      target.y + line * sin(angle),
      hero.z + line * cos(angle) * cos(yaw)
    )
    camera.fov = 52 + 6 * portrait
    camera.clearViewOffset()
    if (focus) {
      const car = isCar(current)
      const side = view.side,
        bottom = view.bottom
      const w = innerWidth - side,
        h = innerHeight - bottom
      const width = car ? 8.38 : 5.57,
        height = car ? 4.93 : 4.17
      const reach = car ? 10.5 : 7.82
      const span = Math.max((width * innerHeight) / Math.max(1, w), (height * innerHeight) / Math.max(h, 1))
      const fov = (360 / PI) * Math.atan(span / (2 * reach))
      const heading = focus === stands[0] ? 0 : Math.atan2(-focus.x, -focus.z)
      const aim = focus.height + (car ? (current === 4 ? 0.72 : 1.02) : 1.24)
      const dx = camera.position.x - focus.x,
        dz = camera.position.z - focus.z
      const start = Math.atan2(dx, dz)
      const az = start + wrap(heading - start) * amount
      const radius = lerp(Math.hypot(dx, dz), reach * cos(lens), amount)
      camera.position.set(
        focus.x + sin(az) * radius,
        lerp(camera.position.y, aim + sin(lens) * reach, amount),
        focus.z + cos(az) * radius
      )
      target.lerp(at.set(focus.x, aim, focus.z), amount)
      camera.fov = lerp(camera.fov, fov, amount)
      camera.setViewOffset(
        innerWidth,
        innerHeight,
        side * 0.5 * amount,
        (bottom * 0.5 - 12) * amount,
        innerWidth,
        innerHeight
      )
    }
    camera.lookAt(target)
    airCamera(camera, hero)
    for (const show of stalls) show(t, focus, amount, spin, current)
    if (self !== actors.get(pet)) {
      self?.hide()
      self = actors.get(pet)
    }
    if (amount < 0.13) {
      self.pose(hero, t, dt, true)
      self.root.scale.setScalar(1.118)
      for (const sh of [self.shade, self.shoe]) sh.position.y = 0.024
      visitors.pose(self, phone, t, dt)
      self.skin()
    } else if (self.root.visible) {
      self.hide()
      visitors.clear()
    }
    visitors.draw(camera, phone)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    walls(camera.position, door, hero.balloon)
    visitors.render(renderer, camera, phone, t, dt, hero)
  }
  return {
    async prepare(id) {
      if (!actors.has(id)) actors.set(id, actor(crew, scene, id))
      camera.position.set(0, 5, 24)
      camera.lookAt(0, 2, 0)
      camera.updateMatrixWorld()
      await renderer.compileAsync(scene, camera)
    },
    reset(id) {
      if (!actors.has(id)) actors.set(id, actor(crew, scene, id))
      focus = null
      k = 0
      angle = 0.436
    },
    hit,
    project,
    render,
  }
}
