import { buildTown, flight, gondola } from './scenery.js'
import { footfalls } from './footfalls.js'
import * as T from 'three'
import { setHorizon } from './framing.js'
import { actor } from './actors.js'
import {
  group,
  oval,
  box,
  cyl,
  ring,
  tube,
  batch,
  white,
  navy,
  red,
  sun,
  shadow,
  lifering,
  decal,
} from './art.js'
import { beachBall, kart, crystal, crab } from './stages.js'
import { pads, limit, places } from './plaza.js'
import { star, buildBoardwalk } from './boardwalk.js'
const { PI, cos, sin } = Math
const tau = PI * 2
function gameToken(parent, i) {
  const token = group(parent)
  const prop = group(token)
  if (i === 0) {
    lifering(prop, 0, 0, 0, 1.41).rotation.z = 0.78
    batch(prop)
    star(token, sun, 0, 0, 0.09, 0.417)
  } else if (i === 1) {
    const ball = beachBall(prop)
    ball.scale.setScalar(1.25)
    ball.rotation.set(0.18, -0.24, 0.24)
  } else if (i === 2) {
    crystal(prop).scale.setScalar(1.85)
  } else if (i === 3) {
    cyl(prop, white, -0.48, 0, 0, 0.061, 1.743)
    oval(prop, sun, -0.48, 0.86, 0, 0.141, 0.141, 0.141)
    for (let a = 0; a < 5; a++)
      for (let b = 0; b < 4; b++) {
        box(prop, (a + b) % 2 ? white : navy, -0.331 + a * 0.259, 0.623 - b * 0.258, 0, 0.26, 0.26, 0.14, 0)
      }
    batch(prop)
    prop.rotation.z = 0.21
  } else if (i === 4) {
    oval(prop, navy, 0, -0.12, 0, 0.743, 0.743, 0.743, 24)
    cyl(prop, 0xc69879, 0, 0.63, 0, 0.18, 0.23)
    tube(
      prop,
      sun,
      [
        [0, 0.69, 0],
        [0.13, 0.97, 0],
        [0.47, 1, 0],
      ],
      0.056
    )
    batch(prop)
    star(token, red, 0.56, 1, 0.06, 0.235)
  } else if (i === 5) {
    oval(prop, 0x5bd124, 0, 0, 0, 0.773, 0.773, 0.773)
    for (let a = 0; a < 10; a++)
      oval(prop, 0x92fc47, 0.76 * sin((a * tau) / 10), 0.76 * cos((a * tau) / 10), 0, 0.138, 0.138, 0.138, 10)
    for (let s of [-1, 1]) {
      oval(prop, navy, s * 0.277, 0, 0.69, 0.143, 0.229, 0.102)
      oval(prop, white, s * 0.277 - 0.028, 0.087, 0.762, 0.054, 0.054, 0.054)
    }
    batch(prop)
  } else if (i === 6) {
    const car = kart(prop, 2)
    car.position.y = -0.42
    car.scale.setScalar(1.306)
    car.rotation.set(0.19, -0.69, 0.059)
    box(prop, 0xffc421, -0.083, 0.451, 0.039, 0.765, 0.54, 0.59, 0.14).rotation.y = -0.69
    oval(prop, navy, -0.131, 0.49, 0.251, 0.372, 0.172, 0.269).rotation.y = -0.69
  } else if (i === 7) {
    oval(prop, 0x32bffe, 0.17, 0, 0, 0.85, 0.553, 0.466)
    cyl(prop, sun, -0.772, 0, 0, 0.09, 0.61, 0.582, 5).rotation.z = -PI / 2
    oval(prop, 0x088dbf, 0.114, 0, 0.389, 0.36, 0.202, 0.118)
    oval(prop, white, 0.604, 0.103, 0.361, 0.158, 0.185, 0.121)
    oval(prop, navy, 0.662, 0.104, 0.472, 0.081, 0.098, 0.062)
    batch(prop)
  } else {
    const o = crab(prop)
    o.position.y = -0.634
    o.scale.setScalar(1.26)
  }
  return token
}
function platform(scene, i) {
  const p = pads[i],
    g = group(scene, p.x, 0, p.z),
    stand = group(g),
    color = new T.Color(p.tone)
  const radius = 1.69
  cyl(stand, 0x2f4969, 0, 0.129, 0, radius, 0.227, radius + 0.05, 48)
  cyl(stand, p.ink, 0, 0.239, 0, radius, 0.133, radius, 48)
  cyl(stand, p.tone, 0, 0.324, 0, 1.58, 0.144, 1.636, 48)
  cyl(stand, 0x304763, 0, 0.405, 0, 1.34, 0.041, 1.34, 48)
  for (let j = 0; j < 18; j++) {
    const a = (j * tau) / 18
    box(stand, white, 1.48 * sin(a), 0.401, 1.48 * cos(a), 0.213, 0.023, 0.089, 0).rotation.y = a
  }
  batch(stand)
  const sh = shadow(g, 5.73, 5.73, 0.65)
  sh.position.y = 0.018
  const lit = new T.MeshBasicMaterial({ color: color.clone().lerp(new T.Color('#ffffff'), 0.35) })
  for (const [r, y, d] of [
    [1.613, 0.36, 0.062],
    [1.713, 0.179, 0.039],
    [1.207, 0.455, 0.039],
  ]) {
    const band = ring(g, white, 0, y, 0, r, d)
    band.material = lit
    band.rotation.x = PI / 2
  }
  decal(
    g,
    0,
    0.44,
    0,
    2.57,
    2.57,
    (c, n) => {
      const grad = c.createRadialGradient(n * 0.5, n * 0.5, 0, n * 0.5, n * 0.5, n * 0.5)
      grad.addColorStop(0, '#fff')
      grad.addColorStop(0.36, p.tone)
      grad.addColorStop(0.9, p.ink + 'BB')
      grad.addColorStop(1, p.tone + '00')
      c.fillStyle = grad
      c.fillRect(0, 0, n, n)
    },
    128
  )
  const beam = new T.Mesh(
    new T.CylinderGeometry(1.69, 1.66, 2.06, 40, 1, true),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { tone: { value: color }, power: { value: 0 } },
      vertexShader:
        'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v; uniform vec3 tone;uniform float power;
  void main(){float a=pow(1.-v.y,2.);gl_FragColor=vec4(mix(tone,vec3(1.),.24),a*(.53+power*.4));
  #include <colorspace_fragment>
  }`,
    })
  )
  beam.position.y = 1.46
  g.add(beam)
  const token = gameToken(g, i)
  const mote = new T.Mesh(new T.OctahedronGeometry(1), lit)
  const sparks = new T.InstancedMesh(mote.geometry, lit, 14)
  sparks.frustumCulled = false
  g.add(sparks)
  return {
    g,
    token,
    animate(t, power, hide) {
      const rot = t * 1.81 + i
      token.position.y = 1.78 + sin(rot) * 0.117 + power * 0.44
      token.rotation.y = sin(t * 1.23 + i * 3) * 0.46
      token.rotation.z = 0.079 * sin(t * 2 + i)
      token.scale.setScalar((1 + 0.078 * power) * hide)
      beam.material.uniforms.power.value = power
      for (let j = 0; j < 14; j++) {
        const a = j * 2.4 + rot * 0.24,
          y = (j * 0.229 + t * (0.39 + (j % 3) * 0.13)) % 1
        mote.position.set(cos(a) * 1.34, 0.39 + y * 2.19, sin(a) * 1.34)
        mote.scale.set(0.041, 0.081, 0.041).multiplyScalar(sin(y * PI) * (1 + power))
        mote.updateMatrix()
        sparks.setMatrixAt(j, mote.matrix)
      }
      sparks.instanceMatrix.needsUpdate = true
    },
  }
}
export function createPort(renderer, crew, library) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(48, 1, 0.18, 450)
  scene.background = new T.Color('#58d9f3')
  scene.fog = new T.Fog(0xc2e5f6)
  const light = new T.DirectionalLight(0xffefd9, 2.03)
  light.castShadow = true
  light.shadow.mapSize.setScalar(navigator.maxTouchPoints > 0 ? 1024 : 1536)
  Object.assign(light.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, far: 61 })
  light.shadow.bias = -0.00025
  light.shadow.normalBias = 0.025
  const soft = new T.HemisphereLight(0xfffcff, 0xffdcc7, 1.47)
  const back = new T.DirectionalLight(0xdfeeff, 1.24)
  back.position.set(1, 6, -8)
  scene.add(soft, back, light, light.target)
  const town = buildTown(scene, renderer, library)
  const updateBoardwalk = buildBoardwalk(scene)
  const platforms = pads.map((_, i) => platform(scene, i))
  const footprints = footfalls(scene)
  const crewModels = [0, 1, 2, 3].map((i) => actor(crew, scene, i))
  const vec = new T.Vector3(),
    ray = new T.Raycaster(),
    floor = new T.Plane(new T.Vector3(0, 1, 0), 0)
  const labels = [...document.querySelectorAll('.portal')]
  const markers = [...document.querySelectorAll('.marker')]
  const positions = []
  function project(x, y, z) {
    vec.set(x, y, z).project(camera)
    return { x: ((vec.x + 1) * innerWidth) / 2, y: ((1 - vec.y) * innerHeight) / 2 }
  }
  function point(x, y) {
    for (const p of positions) {
      if (p && Math.hypot(p.x - x, p.y - y) < p.w) return { id: p.id }
    }
    ray.setFromCamera({ x: (2 * x) / innerWidth - 1, y: 1 - (2 * y) / innerHeight }, camera)
    if (ray.ray.intersectPlane(floor, vec)) return { x: vec.x, z: vec.z }
  }
  function render(plaza, t, delta, order, players) {
    const { hero } = plaza
    const [camX, camZ] = plaza.cameraAt(hero.physical?.alpha)
    const aspect = innerWidth / innerHeight
    const mobile = limit((1.39 - aspect) * 1.19, 0, 1)
    const cx = camX,
      cz = camZ,
      activity = places[plaza.active] || (plaza.exitTime > 0 ? places[plaza.exitSeat] : null),
      ride = activity?.id === 'ride',
      overview = plaza.overview || activity?.id === 'look'
    const blend = T.MathUtils.smoothstep(
      plaza.active >= 0 ? plaza.elapsed / 0.55 : plaza.exitTime / 0.42,
      0,
      1
    )
    camera.rotation.order = 'YXZ'
    camera.aspect = aspect
    camera.far = overview ? 800 : 450
    camera.near = overview ? 5 : 0.18
    camera.fov = 53 + mobile * 11
    const lift = limit((5 - cz) * 0.157, 0, 1.46)
    camera.position.set(cx, 6.47 + lift + mobile * 1.48, cz + 10.19 + mobile * 1.38)
    camera.rotation.x = -0.265 - mobile * 0.164 - lift * 0.091
    if (activity) {
      let y = 5.6,
        z = 10.12,
        pitch = -0.377
      if (ride) {
        y = 6.36
        z = 16.18 + mobile * 6.2
        pitch = -0.182
      } else if (activity.id === 'pond') {
        y = 11.77
        z = 11.62
        pitch = -0.82
      } else if (activity.id === 'drum') {
        y = 5.83
        z = 11.3
        pitch = -0.257
      } else if (activity.id === 'bell') {
        y = 5.51
        z = 11.8
        pitch = -0.338
      } else if (activity.id === 'bench') {
        y = 3.93
        z = 8.52
        pitch = -0.188
      }
      if (activity.id === 'well' || activity.id === 'bell' || activity.id === 'drum') {
        camera.position.x += 5.6 * blend
        camera.rotation.y = 0.597 * blend
      } else if (activity.id === 'bench') {
        const viewAngle = plaza.seatView * blend
        camera.rotation.y = viewAngle
        camera.position.x += z * sin(viewAngle)
        z *= cos(viewAngle)
      } else camera.rotation.y = 0
      camera.position.y += (y - camera.position.y) * blend
      camera.position.z += (activity.z + z - camera.position.z) * blend
      camera.rotation.x += (pitch - camera.rotation.x) * blend
    } else camera.rotation.y = 0
    // Ordinary walking retains the interpolated V9 camera. Attractions
    // use their moving reference frames only while the visitor is aboard.
    if (overview) {
      const high = Math.max(144, 150 / aspect)
      camera.position.set(-3, high, 76 + Math.max(0, high - 144) * 0.15)
      camera.fov = 58
      camera.lookAt(-3, 0, -20)
    } else if (activity?.id === 'wheel') {
      const [x, y, z] = gondola(plaza.elapsed)
      camera.position.set(x + 1.16, y + 1.09, z + 7.1 + mobile * 3.24)
      camera.lookAt(x, y + 0.05, z)
    } else if (activity?.id === 'sail') {
      const [x, z, yaw] = flight(plaza.elapsed)
      const distance = 11.32 + mobile * 3.65
      camera.position.set(x + distance * sin(yaw - 1.12), 5.14, z + distance * cos(yaw - 1.12))
      camera.lookAt(x, 2.74, z)
    } else if (activity?.id === 'show') {
      camera.position.set(11, 4.53, -5.42)
      camera.lookAt(11, 3.25, -14)
    } else if (activity && ['Gelato', 'Cafe', 'Bistro', 'Bakery', 'picnic', 'spray'].includes(activity.id)) {
      camera.position.set(hero.x, 4.96, hero.z + 8.3 + mobile * 1.5)
      camera.lookAt(hero.x, 2.34, hero.z)
    }
    camera.updateMatrixWorld()
    const subject = vec.set(cx, 1.5, cz).applyMatrix4(camera.matrixWorldInverse)
    if (overview) setHorizon(scene.fog, -subject.z, 125, 136)
    else setHorizon(scene.fog, -subject.z, 11, 99)
    camera.updateProjectionMatrix()
    light.position.set(cx - 10, 19, cz + 5)
    light.target.position.set(cx, 0, cz - 4)
    updateBoardwalk.update(t, camera, plaza)
    town.animate(t, plaza, overview)
    // Once the action button is in reach, the floating label would repeat
    // the prompt and can sit over a hat on short landscape screens.
    markers.forEach((label, i) => {
      const p = places[i],
        top = project(p.x, p.h, p.z)
      label.hidden =
        overview ||
        !!activity ||
        i === plaza.spot ||
        p.z > cz + 0.3 ||
        top.y < 86 ||
        top.y > innerHeight * 0.74 ||
        Math.hypot(hero.x - p.x, hero.z - p.z) > (p.id === 'spray' ? 8.6 : 12.34) ||
        top.x < 56 ||
        top.x > innerWidth - 56
      if (!label.hidden)
        label.style.transform =
          'translate(-50%,-100%) translate(' + top.x.toFixed(2) + 'px,' + top.y.toFixed(2) + 'px)'
    })
    platforms.forEach(({ g, animate }, i) => {
      const pad = pads[i],
        label = labels[i]
      const dist = Math.hypot(hero.x - pad.x, hero.z - pad.z)
      const center = project(pad.x, 1.64, pad.z),
        top = project(pad.x, 3.18, pad.z),
        edge = project(pad.x + 1.65, 1.64, pad.z)
      const chosen = plaza.destination === i || plaza.near === i
      const visible =
        dist < 43 &&
        !overview &&
        !activity &&
        pad.z < camZ + 4.8 &&
        center.x > -200 &&
        center.x < innerWidth + 200
      g.visible = visible
      if (visible) {
        const behind = hero.z < pad.z && Math.abs(hero.x - pad.x) < 1.64
        animate(t, chosen ? 1 : 0, behind ? 0.25 : limit((dist - 1.1) * 0.82, 0, 1))
      }
      const wanted = chosen || Math.abs(pad.x - hero.x) < (aspect < 1.18 ? 7.4 : 14.6)
      const w = edge.x - center.x
      const edgeInset = Math.max(40, innerWidth * 0.049)
      label.hidden =
        overview ||
        !!activity ||
        !visible ||
        !wanted ||
        dist > 19 ||
        pad.z > hero.z + 1.8 ||
        top.y > innerHeight * 0.69 ||
        top.y < 48 ||
        center.x < (aspect < 0.85 ? -41 : edgeInset) ||
        center.x > innerWidth - (aspect < 0.85 ? -41 : edgeInset)
      if (!label.hidden) {
        label.style.transform =
          'translate(-50%,-100%) translate(' +
          limit(top.x, edgeInset + 14, innerWidth - edgeInset - 14).toFixed(2) +
          'px,' +
          top.y.toFixed(2) +
          'px)'
        label.classList.toggle('aim', chosen)
      }
      positions[i] = visible ? { x: center.x, y: center.y, w: Math.abs(w), id: i } : null
    })

    order.forEach((animal, i) => {
      const actor = crewModels[animal]
      let f = hero
      if (i > 0) {
        f = plaza.friends[i - 1]
        if (overview || Math.abs(f.x - cx) > 12 || Math.abs(f.z - cz) > 12 || activity) {
          actor.hide()
          return
        }
      }
      const idle = i === 0 && !hero.run && !hero.walk && !plaza.nextPunch
      actor.pose(f, t, delta, idle)
      const size = i === 0 ? 1.118 : 0.94
      actor.root.scale.setScalar(size)
      actor.shade.scale.setScalar(size)
      actor.shoe.scale.setScalar(size)
      if (i === 0) {
        const d = Math.min(
          ...pads.map((p) => Math.hypot(p.x - actor.root.position.x, p.z - actor.root.position.z))
        )
        const lift = 0.437 * limit((2.07 - d) * 2.46, 0, 1)
        actor.root.position.y += lift
        actor.shade.position.y += lift
        actor.shoe.position.y += lift
        updateBoardwalk.pose(actor, plaza, t)
        town.pose(actor, plaza, t)
      }
      if (plaza.welcome && (i === 0 || plaza.welcome.friend === f)) {
        const u = 3.2 - plaza.welcome.until + plaza.time
        const weight = limit(u * 5, 0, 1) * limit((1.87 - u) * 3, 0, 1)
        const paw = actor.parts[i === 0 ? 'Arm1' : 'Arm-1']
        paw.rotation.z += (i === 0 ? 1 : -1) * weight * (1.98 + 0.25 * sin(u * 12))
      }
      actor.skin()
    })
    footprints(crewModels, t, !activity)
    town.update(t, camera, plaza, overview)
    renderer.render(scene, camera)
  }
  return { render, point, plan: town.plan }
}
