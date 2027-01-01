import { airCamera } from './air-art.js'
import { buildSpeaker } from './speaker.js'
import { speaker } from './station.js'
import { beachHeight } from './coast.js'
import { phoneRig } from './phone/rig.js'
import { paddle } from './paddling.js'
import { frameBike, bikeView } from './scooter.js'
import { scooter, releaseRider } from './riders.js'
import { buildTown, flight, gondola } from './scenery.js'
import { footfalls } from './footfalls.js'
import * as T from 'three'
import { townHorizon, plazaFrame } from './framing.js'
import { party, plazaSize } from './actors.js'
import { pads, limit, places } from './plaza.js'
import {
  cafePad,
  cafeEntrance,
  garageStop,
  garagePad,
  stage,
  fountain,
  deckHeight,
  stationAt,
  across,
  crown,
  seaLevel,
  bridges,
  coast,
} from './town.js'
import { weather, hallDoors } from './season.js'
import { buildBoardwalk } from './boardwalk.js'
import { campScene } from './camp/scene.js'
const { sin, cos } = Math

export function createPort(renderer, crew, library, bikes) {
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
  const air = weather(scene, renderer, light, soft, back)
  const town = buildTown(scene, renderer, library, air.u)
  const doors = hallDoors(scene)
  const stereo = buildSpeaker(scene)
  const radioBox = new T.Box3(
    new T.Vector3(speaker.x - speaker.width / 2, 0, speaker.z - speaker.depth / 2 - 0.05),
    new T.Vector3(speaker.x + speaker.width / 2, speaker.height, speaker.z + speaker.depth / 2 - 0.05)
  )
  const vehicles = bikes.map((m, i) => scooter(scene, m, i))
  let tackle,
    casting = false
  const waterfront = () => (tackle ??= campScene(renderer, crew, null, library, { scene, camera }))
  const updateBoardwalk = buildBoardwalk(scene)
  const footprints = footfalls(scene)
  const pick = party(crew, scene)
  const phones = phoneRig(scene, crew)
  const vec = new T.Vector3(),
    ray = new T.Raycaster(),
    floor = new T.Plane(new T.Vector3(0, 1, 0), 0)
  const labels = [...document.querySelectorAll('.portal')]
  const markers = [...document.querySelectorAll('.marker')]
  const positions = []
  function project(x, y, z) {
    vec.set(x, y, z).project(camera)
    return {
      behind: vec.z > 1 || vec.z < -1,
      x: ((vec.x + 1) * innerWidth) / 2,
      y: ((1 - vec.y) * innerHeight) / 2,
    }
  }
  function point(x, y) {
    for (const p of positions) {
      if (p && Math.hypot(p.x - x, p.y - y) < p.w) return { id: p.id }
    }
    ray.setFromCamera({ x: (2 * x) / innerWidth - 1, y: 1 - (2 * y) / innerHeight }, camera)
    if (camera.position.distanceToSquared(radioBox.min) < 32 ** 2 && ray.ray.intersectsBox(radioBox))
      return { id: 'radio' }
    // Intersect the raised walking surface before the plane below it.
    const { origin, direction } = ray.ray
    let nearest = Infinity
    for (const b of bridges) {
      const pos = stationAt(b, origin.x, origin.z),
        dir = stationAt(b, direction.x, direction.z)
      let y = 0
      for (let z = b.end; z < b.start; z += 0.5) {
        const y1 = crown(b, z + 0.5)
        const slope = (y1 - y) * 2
        const t = (y - origin.y + slope * (pos - z)) / (direction.y - slope * dir)
        const hitZ = pos + t * dir
        if (
          t > 0 &&
          t < nearest &&
          hitZ >= z &&
          hitZ <= z + 0.5 &&
          Math.abs(across(b, origin.x + t * direction.x, origin.z + t * direction.z)) < b.half
        )
          nearest = t
        y = y1
      }
    }
    if (nearest < Infinity) {
      ray.ray.at(nearest, vec)
      return { x: vec.x, z: vec.z }
    }
    if (!ray.ray.intersectPlane(floor, vec)) return
    if (beachHeight(vec.x, vec.z) < 0 && direction.y < 0) {
      // The sand is below the plaza. Solve the ray/slope intersection,
      // rather than sending taps on the wet sand back onto the pavement.
      let lo = -origin.y / direction.y,
        hi = (seaLevel - origin.y) / direction.y
      for (let i = 0; i < 12; i++) {
        const t = (lo + hi) * 0.5
        ray.ray.at(t, vec)
        if (vec.y > beachHeight(vec.x, vec.z)) lo = t
        else hi = t
      }
    }
    return { x: vec.x, z: vec.z }
  }
  const focusPoint = new T.Vector3()
  function render(plaza, t, delta, order, players) {
    const { hero } = plaza
    const [camX, camZ] = plaza.cameraAt(plaza.swim?.alpha ?? hero.physical?.alpha)
    const aspect = innerWidth / innerHeight
    const walking = plazaFrame(aspect)
    const { mobile } = walking
    const activity = places[plaza.active] || (plaza.exitTime > 0 ? places[plaza.exitSeat] : null),
      seated = activity?.id === 'bench',
      sit = seated
        ? T.MathUtils.smoothstep(plaza.active >= 0 ? plaza.elapsed / 0.46 : plaza.exitTime / 0.42, 0, 1)
        : 0,
      cx = seated ? T.MathUtils.lerp(camX, activity.x + sin(activity.yaw) * 0.312, sit) : camX,
      cz = seated ? T.MathUtils.lerp(camZ, activity.z + cos(activity.yaw) * 0.312, sit) : camZ,
      ride = activity?.id === 'ride',
      overview = plaza.overview || activity?.id === 'look'
    const blend = T.MathUtils.smoothstep(
      plaza.active >= 0 ? plaza.elapsed / 0.55 : plaza.exitTime / 0.42,
      0,
      1
    )
    camera.rotation.order = 'YXZ'
    camera.aspect = aspect
    camera.far = 106
    camera.near = overview ? 5 : 0.18
    camera.fov = walking.fov
    const line = plaza.fishing || plaza.stowing
    const frame = line?.frame || 0
    const face = ride ? Math.PI : 0
    const yaw = seated
      ? plaza.viewAngle
      : plaza.viewAngle + Math.atan2(sin(face - plaza.viewAngle), cos(face - plaza.viewAngle)) * blend
    const tilt = 0.374 + mobile * 0.041 + plaza.pitch
    const distance = walking.distance + (line?.raised ? mobile * 2.84 * frame : 0)
    const radius = distance * cos(tilt)
    const castAngle = line?.angle ?? 0,
      focus = line ? line.span * 0.42 * frame : 0
    camera.position.set(
      cx + sin(yaw) * radius + focus * sin(castAngle),
      1.56 +
        deckHeight(cx, cz) +
        distance * sin(tilt) -
        (line ? Math.max(0, deckHeight(cx, cz) - line.depth) * frame * 0.34 : 0),
      cz + cos(yaw) * radius + focus * cos(castAngle)
    )
    camera.rotation.set(-tilt + 0.062 + mobile * 0.037, yaw, 0, 'YXZ')
    if (plaza.swim && !overview) {
      const s = plaza.swim,
        k = s.camera
      const highBank =
        coast(cx + sin(yaw) * 6, cz + cos(yaw) * 6) < 1 || coast(cx + sin(yaw) * 3.4, cz + cos(yaw) * 3.4) < 1
      const close = bridges.find(
        (d) =>
          Math.abs(across(d, cx, cz)) < d.half + 4.5 &&
          Math.abs(stationAt(d, cx - d.x, cz - d.z)) < d.length * 0.5
      )
      const below = close && crown(close, stationAt(close, cx, cz)) > 1.03
      // Start turning before the deck reaches the camera. Keep the entry
      // side until we clear the far rail to avoid a mid-arch 180° flip.
      const arc = below
        ? 1 - T.MathUtils.smoothstep(Math.abs(across(close, cx, cz)) - close.half, 0.86, 4.43)
        : 0
      if (arc > 0) s.underSide ??= Math.sign(across(close, cx, cz)) || 1
      else s.underSide = undefined
      const archYaw = ((s.underSide || 1) * Math.PI) / 2 + (close?.east ? Math.PI / 2 : 0) - yaw
      const a = yaw + Math.atan2(sin(archYaw), cos(archYaw)) * arc
      const aim = Math.min(1.08, Math.max(0.19, tilt + (highBank ? 0.431 : 0.044)))
      s.tilt = T.MathUtils.lerp(s.tilt ?? aim, aim, 1 - Math.exp(-delta * 10))
      const pitch = T.MathUtils.lerp(s.tilt, 0.083, arc)
      const reach = T.MathUtils.lerp(10.6 + 1.5 * mobile, 6.8, arc)
      const move = reach * cos(pitch)
      camera.position.lerp(
        vec.set(cx + move * sin(a), seaLevel + 0.59 + reach * sin(pitch), cz + move * cos(a)),
        k
      )
      camera.rotation.set(T.MathUtils.lerp(camera.rotation.x, -pitch, k), a, 0, 'YXZ')
    }
    if (activity?.id === 'spray') {
      // Arc around the visitor instead of framing their back over the whale.
      // Blend on exit as well, including an interrupted pressure cycle.
      const show = plaza.active >= 0 ? plaza.elapsed : plaza.exitElapsed
      const offset = 0.52 + 0.116 * Math.sin(Math.PI * Math.min(1, show / 5.7))
      // Face the whale from the southern approach to the compass.
      const turn = offset - plaza.viewAngle
      const azimuth = plaza.viewAngle + Math.atan2(sin(turn), cos(turn)) * blend
      const span = T.MathUtils.lerp(radius, 13.9 + mobile * 2.97, blend)
      const fx = T.MathUtils.lerp(cx, fountain.x + 0.32, blend)
      const fz = T.MathUtils.lerp(cz, fountain.z + 1.12, blend)
      camera.position.set(
        fx + span * sin(azimuth),
        T.MathUtils.lerp(camera.position.y, 8.93 + mobile * 1.36, blend),
        fz + span * cos(azimuth)
      )
      camera.rotation.set(
        T.MathUtils.lerp(camera.rotation.x, -0.423 + mobile * 0.098, blend),
        azimuth,
        0,
        'YXZ'
      )
    } else if (activity && !seated) {
      let y = 5.6,
        z = 10.12,
        pitch = -0.377
      if (ride) {
        y = 6.36
        z = 16.18 + mobile * 6.2
        pitch = -0.182
      } else if (activity.id === 'bell') {
        y = 5.51
        z = 11.8
        pitch = -0.338
      }
      if (activity.id === 'bell') {
        camera.position.x += 5.6 * blend
        camera.rotation.y = yaw + 0.597 * blend
      }
      camera.position.y += (y - camera.position.y) * blend
      if (ride) {
        const reach = T.MathUtils.lerp(radius, z, blend)
        camera.position.x = T.MathUtils.lerp(cx, activity.x, blend) + reach * sin(yaw)
        camera.position.z = T.MathUtils.lerp(cz, activity.z, blend) + reach * cos(yaw)
      } else camera.position.z += (activity.z + z - camera.position.z) * blend
      camera.rotation.x += (pitch - camera.rotation.x) * blend
    }
    // Ordinary walking retains the interpolated V9 camera. Attractions
    // use their moving reference frames only while the visitor is aboard.
    if (overview) {
      // Keep the full southern arcade and beacon in frame at any aspect.
      const radius = Math.max(171, 159 / aspect + 38)
      camera.far = Math.max(800, radius * 1.96)
      camera.position.set(0, radius * 0.787, -9 + radius * 0.617)
      camera.fov = 58
      camera.lookAt(0, 0, -9)
    } else if (activity?.id === 'wheel') {
      const [x, y, z] = gondola(plaza.elapsed)
      camera.position.set(x + 7.1 + mobile * 3.24, y + 1.09, z - 1.16)
      camera.lookAt(x, y + 0.05, z)
    } else if (activity?.id === 'sail') {
      const [x, z, yaw] = flight(plaza.elapsed)
      const distance = 11.32 + mobile * 3.65
      camera.position.set(x + distance * sin(yaw - 1.12), 5.58 + seaLevel, z + distance * cos(yaw - 1.12))
      camera.lookAt(x, 3.18 + seaLevel, z)
    } else if (activity?.id === 'show') {
      camera.position.set(stage.x, 4.53, stage.z + 10.08)
      camera.lookAt(stage.x, 3.25, stage.z + 1.5)
    } else if (activity && ['Gelato', 'Cafe', 'Bistro', 'picnic'].includes(activity.id)) {
      const shop = !!activity.offsetX
      camera.position.set(
        hero.x - (shop ? 8.3 + mobile * 1.5 : 0),
        4.96,
        hero.z + (shop ? 0 : 8.3 + mobile * 1.5)
      )
      camera.lookAt(hero.x, 2.34, hero.z)
    }
    light.position.set(cx - 10, 19, cz + 5)
    light.target.position.set(cx - 4 * sin(yaw), 0, cz - 4 * cos(yaw))
    air.update(t, plaza, overview)
    const kind = plaza.bike?.kind ?? 0,
      vehicle = vehicles[kind],
      model = bikes[kind]
    for (const v of vehicles) v?.place(plaza, air.u.night.value)
    if (hero.dance && !overview) {
      const focus =
        T.MathUtils.smoothstep(hero.dance.age, 0, 0.54) * T.MathUtils.smoothstep(hero.dance.weight, 0, 1)
      const radius = 7.43 + mobile * 0.51
      const pitch = 0.124 + plaza.pitch
      const reach = radius * cos(pitch)
      camera.position.lerp(
        vec.set(cx + reach * sin(yaw), hero.ground + 1.69 + radius * sin(pitch), cz + reach * cos(yaw)),
        focus
      )
      camera.rotation.set(T.MathUtils.lerp(camera.rotation.x, -pitch, focus), yaw, 0, 'YXZ')
    }
    if (plaza.bike) frameBike(camera, plaza, model, walking, delta)
    const held =
      !plaza.phone?.mode &&
      !line &&
      !activity &&
      !plaza.swim &&
      !plaza.bike &&
      !plaza.door &&
      !overview &&
      !hero.dance &&
      !hero.punch &&
      !hero.flip &&
      !hero.tumble &&
      !plaza.welcome &&
      plaza.bag.held
    if (!line && !held && casting) {
      tackle.reset()
      casting = false
    }
    // Riders bypass the normal on-foot pose. Drop the grip before a vehicle
    // reuses the same character root, even on the very first driving frame.
    if (plaza.bike) phones.clear()
    const crewModels = pick(order)
    crewModels.forEach((actor, i) => {
      if (plaza.bike) {
        if (i === 0 || i === plaza.bike.passenger) {
          actor.pose(i === 0 ? hero : plaza.friends[i - 1], t, delta, true)
          vehicle.rider(actor, plaza.bike, i !== 0, t)
        } else actor.hide()
        return
      }
      releaseRider(actor)
      let f = hero
      if (i > 0) {
        f = plaza.friends[i - 1]
        if (overview || Math.abs(f.x - cx) > 12 || Math.abs(f.z - cz) > 12 || activity) {
          actor.hide()
          return
        }
      }
      const idle = i === 0 && !plaza.door && !hero.run && !hero.walk && !plaza.nextPunch
      actor.pose(f, t, delta, idle)
      const size = plazaSize(i !== 0)
      actor.root.scale.setScalar(size)
      actor.shade.scale.setScalar(size)
      actor.shoe.scale.setScalar(size)
      const { x, z } = actor.root.position
      const ground = deckHeight(x, z)
      const slope = Math.atan2(deckHeight(x, z + 0.12) - deckHeight(x, z - 0.12), 0.24)
      const cross = ground !== 0 ? Math.atan2(deckHeight(x + 0.12, z) - deckHeight(x - 0.12, z), 0.24) : 0
      for (const sh of [actor.shade, actor.shoe]) {
        sh.rotation.x = -Math.PI / 2 - slope
        sh.rotation.y = -cross
        sh.position.y = ground + 0.024
        sh.material.opacity = Math.max(
          0,
          1 - (actor.root.position.y - ground) * (sh === actor.shoe ? 2 : 0.38)
        )
      }
      if (i === 0) {
        if (plaza.door) actor.root.rotation.y = hero.a
        updateBoardwalk.pose(actor, plaza, t)
        town.pose(actor, plaza, t)
        if (plaza.swim) paddle(actor, plaza, t)
        if (line && plaza.angling) {
          casting = true
          waterfront().draw(plaza.angling, t, delta, actor)
        } else if (held) {
          casting = true
          waterfront().carry(actor, hero, held, t, air.u.night.value > 0.55)
        }
      }
      if (plaza.welcome && (i === 0 || plaza.welcome.friend === f)) {
        const u = 3.2 - plaza.welcome.until + plaza.time
        const weight = limit(u * 5, 0, 1) * limit((1.87 - u) * 3, 0, 1)
        const paw = actor.parts[i === 0 ? 'Arm1' : 'Arm-1']
        paw.rotation.z += (i === 0 ? 1 : -1) * weight * (1.98 + 0.25 * sin(u * 12))
      }
      if (!i) {
        if (held || line || activity || plaza.swim) phones.clear()
        else phones.pose(actor, plaza.phone, t, delta)
      }
      actor.skin()
    })
    airCamera(camera, hero)
    phones.draw(camera, plaza.phone)
    camera.updateMatrixWorld()
    const subject = vec.set(cx, 1.5, cz).applyMatrix4(camera.matrixWorldInverse)
    townHorizon(scene.fog, overview ? camera.position.length() : -subject.z, overview)
    const lookAtPlayer =
      !overview &&
      !plaza.door &&
      plaza.bike?.view !== bikeView.first &&
      !plaza.phone?.mode &&
      (!activity || seated)
    if (lookAtPlayer) focusPoint.set(hero.x, hero.y + 1.52, hero.z)
    camera.updateProjectionMatrix()
    updateBoardwalk.update(t, plaza)
    town.animate(t, plaza, overview, camera)
    stereo(camera, plaza.radio, overview)
    const seen = town.update(t, camera, plaza, overview, lookAtPlayer ? focusPoint : null)
    doors(plaza, seen)
    // Once the action button is in reach, the floating label would repeat
    // the prompt and can sit over a hat on short landscape screens.
    markers.forEach((label, i) => {
      const p = places[i],
        top = project(p.x, p.id === 'Cafe' ? 11.54 : p.id === 'Garage' ? 8.2 : p.h, p.z)
      label.hidden =
        overview ||
        !!activity ||
        i === plaza.spot ||
        top.behind ||
        !!plaza.door ||
        !!plaza.bike ||
        !!plaza.swim ||
        !!plaza.fishing ||
        (p.x - cx) * sin(yaw) + (p.z - cz) * cos(yaw) > 0.2 ||
        (Math.abs(top.x - innerWidth * 0.5) < 114 &&
          top.y > innerHeight * 0.38 &&
          top.y < innerHeight * 0.72) ||
        top.y < 86 ||
        top.y > innerHeight * 0.74 ||
        Math.hypot(hero.x - p.x, hero.z - p.z) > (p.id === 'spray' ? 8.6 : 12.34) ||
        top.x < 56 ||
        top.x > innerWidth - 56
      if (!label.hidden)
        label.style.transform =
          'translate(-50%,-100%) translate(' + top.x.toFixed(2) + 'px,' + top.y.toFixed(2) + 'px)'
    })
    const garage = project(garageStop.x - 3.22, 3.36, garageStop.z)
    const gap = Math.hypot(hero.x - garageStop.at.x, hero.z - garageStop.at.z)
    positions[garagePad] =
      !overview && !activity && !garage.behind && gap < 27 && camera.position.x < garageStop.at.x
        ? { ...garage, w: Math.max(24, (innerHeight * 2.35) / (distance + gap)), id: 'Garage' }
        : null
    const marquee = project(cafeEntrance.doorX, 4.55, cafeEntrance.z)
    const range = Math.hypot(hero.x - cafeEntrance.x, hero.z - cafeEntrance.z)
    positions[cafePad] =
      !overview && !activity && !marquee.behind && range < 27 && camera.position.x < cafeEntrance.doorX
        ? { ...marquee, w: Math.max(24, (innerHeight * 2.15) / (distance + range)), id: cafePad }
        : null
    pads.forEach((p, i) => {
      const label = labels[i]
      const center = project(p.x, 2.5, p.doorZ)
      const top = project(p.x, 7.64, p.doorZ)
      const dist = Math.hypot(hero.x - p.x, hero.z - p.z)
      const visible =
        seen.has(i) &&
        !seen.opacity.has(i) &&
        !overview &&
        !activity &&
        !plaza.door &&
        !plaza.bike &&
        !plaza.swim &&
        !plaza.fishing &&
        dist < 32 &&
        !center.behind &&
        (camera.position.z - p.doorZ) * p.front > 0
      positions[i] = visible
        ? { x: center.x, y: center.y, w: Math.max(22, (innerHeight * 1.84) / (distance + dist)), id: i }
        : null
      label.hidden =
        !visible || plaza.destination !== i || dist < 5 || top.x < 54 || top.x > innerWidth - 54 || top.y < 91
      if (!label.hidden)
        label.style.transform = 'translate(-50%,-100%) translate(' + top.x + 'px,' + top.y + 'px)'
    })
    footprints(crewModels, t, !activity && !plaza.bike && !plaza.swim)
    phones.render(renderer, camera, plaza.phone, t, delta, hero)
  }
  return {
    render,
    point,
    plan: town.plan,
    waterfront,
    addVehicle(kind, model) {
      vehicles[kind] = scooter(scene, model, kind)
    },
  }
}
