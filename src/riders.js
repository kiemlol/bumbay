import { vehicleLights } from './lamps.js'
import { finishPaint } from './showroom.js'
import * as T from 'three'
import { parseModel as parseBike } from './model-loader.js'
import {
  carSeat,
  isCar,
  garageModels,
  bikeScale,
  bikeView,
  riderSeat,
  pillionSeat,
  speedKmh,
  wheelPlane,
} from './scooter.js'
import { decal, shadow } from './art.js'
import { names, plazaSize } from './actors.js'
import { lift } from './motion.js'
import { reach } from './limbs.js'

const V = T.Vector3
const sides = [-1, 1]
const hip = new V(0, 0.639, 0)
const frontSeat = new V().copy(riderSeat)
const bucket = new V().copy(carSeat)
const wheelAxis = new V(0, 0.2, -0.98).normalize()
const backSeat = new V().copy(pillionSeat)
const steeringAxis = new V(0, 1, -0.344).normalize()

export async function loadBike(kind = 0, signal) {
  const response = await fetch(garageModels[kind].file, { signal, cache: 'force-cache', priority: 'low' })
  if (!response.ok) throw Error('Tải xe ' + response.status)
  const bytes = new Uint8Array(await response.arrayBuffer())
  const model = await parseBike(bytes)
  if (garageModels[kind].base != null) return editionModel(model, kind)
  return model
}
// Paint editions share the body and UVs. Independent materials keep brake
// lamps, night time shaders and the other player's paint untouched.
export function editionModel(base, kind) {
  const model = base.clone()
  const copies = new Map()
  model.traverse((node) => {
    if (!node.isMesh) return
    const source = node.material
    if (!copies.has(source)) {
      const paint = source.clone()
      const tone = garageModels[kind].finishes[source.name]
      if (tone !== undefined) paint.color.setHex(tone)
      copies.set(source, paint)
    }
    node.material = copies.get(source)
  })
  return model
}

export { parseBike }

// Heel of the palm, in the chassis frame. The hands follow the fork
// inclination, not just the yaw of the scooter.
export function grip(steering, s) {
  if (steering.userData.yoke)
    return new V(s * 0.229, 0, 0).applyQuaternion(steering.quaternion).add(steering.position)
  return new V(s * 0.305, 1.043, 0.327)
    .sub(steering.position)
    .applyQuaternion(steering.quaternion)
    .add(steering.position)
}

// The plush head and coat wrap around the eye point. Keep their shadows
// on the road, but let the driver see only the paws on the handlebars.
const shadowOnly = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
function cockpit(actor, bike, back) {
  const first = bike?.view === bikeView.first ? bike : undefined
  if (first === actor.masked?.bike) return
  if (actor.masked) {
    for (const [mesh, material] of actor.masked.materials) mesh.material = material
    actor.masked = null
  }
  if (!first) return
  const materials = new Map()
  actor.masked = { bike, materials }
  actor.model.traverse((mesh) => {
    if (!mesh.isMesh) return
    if (!back && sides.some((s) => mesh.parent === actor.parts['Arm' + s])) return
    materials.set(mesh, mesh.material)
    mesh.material = shadowOnly
  })
}

export function releaseRider(actor) {
  if (!actor.onBike) return
  cockpit(actor)
  actor.root.rotation.set(0, 0, 0)
  actor.inertia = null
  const tail = actor.parts.Tail
  if (actor.tuckedTail) {
    tail.visible = true
    actor.tuckedTail = false
  }
  if (tail.userData.unseated) {
    tail.position.copy(tail.userData.unseated)
    tail.rotation.set(0, 0, 0)
    actor.parts.TailTip?.rotation.set(0, 0, 0)
  }
  actor.onBike = false
}

// Pose the original one-piece feet about their hip sockets. The rider
// points both feet forward. The passenger straddles the saddle, with the
// feet falling outwards on either side, independently of the torso lean.
function sit(actor, s, back, inverse, car) {
  const leg = actor.parts['Leg' + s]
  const classic = actor.classic
  if (car) {
    leg.position.set(s * 0.302, classic ? -0.107 : -0.115, 0.123)
    leg.rotation.set(classic ? -1.09 : -1.245, -s * 0.054, s * 0.044, 'XYZ')
  } else if (back) {
    leg.position.set(s * (classic ? 0.426 : 0.481), classic ? -0.146 : -0.227, 0.02)
    leg.rotation.set(-0.104, s * 0.82, s * (classic ? 0.31 : 0.41), 'XYZ')
  } else {
    leg.position.set(s * 0.375, classic ? -0.129 : -0.22, classic ? 0.096 : 0.217)
    leg.rotation.set(classic ? -0.375 : -0.69, s * 0.058, s * 0.097, 'XYZ')
  }
  leg.position.applyQuaternion(inverse).add(hip)
  leg.quaternion.premultiply(inverse)
}

// Rest pitch in the seated pelvis frame, extra reach through a thick
// coat, and permitted lateral bend and clearance above the saddle. Keep the
// root centred. Only a long free tip needs to sweep around the other rider.
const seating = {
  Corgi: [0.072, 0.044, 0.57, 0.09],
  Mochi: [0.078, 0.025, 0, 0.137],
  Panda: [0.074, 0.087, 0, 0.099],
  Chirp: [-0.196, 0.043, 0.16, 0.113],
  Calico: [-0.38, 0.05, 0.66, 0.105],
  Tiger: [0.19, 0.027, -0.31, 0.128],
  Firefox: [0.166, 0.025, 0.48, 0.146],
  Koala: [0.152, 0.091, 0, 0.091],
  Fawn: [-0.215, 0.067, 0, 0.088],
  Elephant: [0.752, 0.061, -0.32, 0.114],
  Croc: [0.285, 0.022, 0.7, 0.159],
}
const anchor = new V(),
  waistAnchor = new V()
function seatTail(actor, bike, back) {
  const { Tail, TailTip, Pelvis, Waist, Tummy } = actor.parts
  const rest = (Tail.userData.unseated ??= Tail.position.clone())
  const [pitch, extra, curve, rise] = seating[names[actor.id]]
  // Match the back seam's two bone weights (see bindGarment). The front
  // rider leans independently and the passenger banks across the saddle.
  const cut = Tummy.userData.tailoring?.[2] ?? 1
  anchor.copy(rest)
  anchor.z -= 0.051 + 0.576 * (cut - 1) + extra + (actor.shirt ? 0.056 : 0)
  anchor.y += rise * (back ? 0.69 : 1)
  const bend = T.MathUtils.smoothstep(anchor.y, 0.56, 1.29)
  const turn = (p, bone) => p.sub(bone.userData.rest).applyQuaternion(bone.quaternion).add(bone.position)
  turn(waistAnchor.copy(anchor), Waist)
  Tail.position.copy(turn(anchor, Pelvis)).lerp(waistAnchor, bend)
  const paired = !back && bike.passenger > 0
  const tuck =
    actor.shirt === 5 && !paired ? ({ Chirp: -0.238, Calico: -0.19, Fawn: -0.11 }[names[actor.id]] ?? 0) : 0
  const steer = T.MathUtils.clamp(bike.lean * 0.23, -0.082, 0.082)
  Tail.rotation.set(pitch + tuck + T.MathUtils.clamp(bike.compression * 0.69, -0.048, 0.055), -steer, 0)
  Tail.quaternion.premultiply(Pelvis.quaternion)
  if (TailTip) {
    TailTip.rotation.y = T.MathUtils.clamp(TailTip.rotation.y, -0.095, 0.095) + steer - (paired ? curve : 0)
    TailTip.rotation.x = T.MathUtils.clamp(TailTip.rotation.x, -0.105, 0.105)
  }
}

function poseRider(actor, bike, chassis, steering, waist, back, t) {
  const { parts, pivot, root } = actor
  cockpit(actor, bike, back)
  const car = isCar(bike.kind)
  const seat = car ? bucket : back ? backSeat : frontSeat
  // Use exactly the same world scale as walking. Only contact points
  // need conversion from scooter space to each character's local frame.
  const size = plazaSize(back)
  const ratio = size / bikeScale
  const sway = 0.009 * Math.sin(2.8 * t)
  const forward = (car ? 0.137 : 0.323) + 0.002 * bike.speed + 0.7 * bike.compression + sway
  pivot.rotation.set(
    back ? 0.524 : forward,
    back ? 0.055 : bike.steer * 0.05,
    back ? -0.59 + sway : 0.14 * bike.lean,
    'YXZ'
  )
  pivot.scale.setScalar(1)
  pivot.position
    .set(0, 1 - lift - hip.y, 0)
    .applyQuaternion(pivot.quaternion)
    .addScaledVector(seat, 1 / ratio)
  const inverse = pivot.quaternion.clone().invert()
  parts.Pelvis.quaternion.copy(inverse)
  parts.Waist.rotation.set(-0.037, 0, back ? 0.115 : 0)
  parts.Chest.rotation.set(0, 0, 0)
  if (back) {
    parts.Face.rotation.set(-0.143, 0.42, -0.505, 'YXZ')
    parts.Face.quaternion.premultiply(inverse)
  } else {
    parts.Face.rotation.set(-forward - 0.052, bike.steer * 0.57, 0.08 * bike.lean)
  }
  root.position.copy(chassis.position)
  root.scale.setScalar(size)
  root.quaternion.copy(chassis.quaternion)
  actor.onBike = true
  actor.shade.visible = actor.shoe.visible = false
  for (const [j, s] of sides.entries()) {
    if (!back) {
      // The far paw wraps around the back of the waist, the near paw
      // rests further forward. Both stay within the original arm span.
      const width = (s > 0 ? 0.766 : 0.655) + (actor.id === 2 ? 0.04 : 0)
      waist[j]
        .set(s * width, s > 0 ? 0.286 : 0.52, s > 0 ? -0.185 : -0.417)
        .applyQuaternion(pivot.quaternion)
        .multiplyScalar(ratio)
        .add(seat)
    }
    const target = back ? waist[j].clone() : grip(steering, s)
    target.sub(seat).divideScalar(ratio).applyQuaternion(inverse).add(hip)
    const pole = back ? new V(s * 1.4, -0.5, -1.5).applyQuaternion(inverse) : new V(s * 0.7, -0.29, -0.09)
    reach(actor, s, target, undefined, { elbowPole: pole, fixedShoulder: true })
    sit(actor, s, back, inverse, car)
  }
  actor.skin()
  // The tail sits entirely behind the seat cushion in the closed tub.
  if (car) {
    parts.Tail.visible = false
    actor.tuckedTail = true
  } else {
    if (actor.tuckedTail) {
      parts.Tail.visible = true
      actor.tuckedTail = false
    }
    seatTail(actor, bike, back)
  }
}

// Cover the studio model's fixed zero with the HUD speed. The display
// follows the steering column and uploads only when the number changes.
function speedometer(steering, car) {
  let speed = 0
  function paint(c) {
    c.fillStyle = '#203147'
    c.fillRect(0, 0, 128, 64)
    c.fillStyle = '#ecfcff'
    c.font = 'bold 54px monospace'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(speed, 64, 34)
  }
  const lcd = decal(steering, 0, 0, 0, car ? 0.21 : 0.078, car ? 0.105 : 0.039, paint, 128, 64)
  if (car) lcd.position.copy(wheelAxis).multiplyScalar(0.03)
  else lcd.position.set(0, 1.107, 0.293).sub(steering.position)
  lcd.rotation.set(car ? -0.201 : -0.795, Math.PI, 0, 'YXZ')
  const map = lcd.material.map
  return (bike) => {
    lcd.visible = bike.view === bikeView.first
    if (!lcd.visible) return
    const current = speedKmh(bike)
    if (speed === current) return
    speed = current
    paint(map.image.getContext('2d'))
    map.needsUpdate = true
  }
}

function needleGauge(steering) {
  // Needle and dial share the same inclined plane on the handlebar.
  const base = new T.Group()
  base.position.set(0, 1.104, 0.265).sub(steering.position)
  base.rotation.set(-0.795, Math.PI, 0, 'YXZ')
  const needle = new T.Mesh(
    new T.BoxGeometry(0.0037, 0.05, 0.0031),
    new T.MeshBasicMaterial({ color: 0xff482e })
  )
  needle.position.y = 0.023
  base.add(needle)
  steering.add(base)
  return (bike) => {
    base.rotation.z = 1.21 - 2.42 * Math.min(1, speedKmh(bike) / 100)
  }
}
export function scooter(scene, chassis, kind = 0) {
  scene.add(chassis)
  chassis.visible = false
  chassis.scale.setScalar(bikeScale)
  const steering = chassis.getObjectByName('Steering')
  const car = isCar(kind)
  steering.userData.yoke = car
  const corners = car
    ? ['FrontLeft', 'FrontRight', 'RearLeft', 'RearRight'].map((name) => ({
        wheel: chassis.getObjectByName(name),
        hub: chassis.getObjectByName('Carrier' + name),
      }))
    : null
  const front = chassis.getObjectByName('FrontWheel')
  const rear = chassis.getObjectByName('RearWheel')
  const stopLights = new Set()
  const paint = new Set()
  chassis.traverse((n) => {
    if (!n.isMesh) return
    n.castShadow = n.receiveShadow = true
    const m = n.material
    if (m.name === 'Brake') stopLights.add(m)
    // The plaza is lit by the moving sun and a hemisphere, with no HDRI.
    if (kind >= 2) {
      if (finishPaint(n)) paint.add(m)
    } else if (m.metalness > 0.4) m.metalness = 0.3
    if (m.name === 'Chrome') m.roughness = 0.24
  })
  const headlights = vehicleLights(chassis, steering, garageModels[kind].base ?? kind, paint)
  const shade = shadow(scene, (car ? 2.28 : 1.2) * bikeScale, (car ? 4.33 : 2.61) * bikeScale, 0.59)
  const display = kind === 1 ? needleGauge(steering) : speedometer(steering, car)
  const waist = [new V(), new V()]
  return {
    place(plaza, night = 0) {
      const { bike, hero } = plaza
      shade.visible = chassis.visible = !!bike && (bike.kind ?? 0) === kind
      if (!chassis.visible) return
      const { x, z, a } = hero
      const { height, tilt, bank } = wheelPlane(x, z, a, kind)
      chassis.position.set(x, height + 0.014, z)
      chassis.rotation.set(tilt, a, bank ?? bike.lean, 'YXZ')
      shade.rotation.set(tilt - Math.PI / 2, a, 0, 'YXZ')
      shade.position.set(x, hero.ground + 0.028, z)
      if (car) {
        // Yoke, steering knuckles and brake carriers each pivot in their own plane.
        steering.quaternion.setFromAxisAngle(wheelAxis, bike.steer * 1.32)
        const tangent = Math.tan(bike.steer)
        for (const [i, { hub, wheel }] of corners.entries()) {
          if (i < 2) hub.rotation.y = Math.atan2(tangent, 1 - (hub.position.x * tangent) / 1.94)
          wheel.rotation.x = bike.roll + bike.differential[i]
        }
      } else {
        steering.quaternion.setFromAxisAngle(steeringAxis, bike.steer)
        front.rotation.x = rear.rotation.x = bike.roll
      }
      display(bike)
      for (const stopLight of stopLights) stopLight.emissiveIntensity = bike.brake ? 4 : 0.41
      headlights(night)
      for (const m of paint) m.envMapIntensity = 0.76 - night * 0.59
    },
    rider(actor, bike, back, t) {
      poseRider(actor, bike, chassis, steering, waist, back, t)
    },
  }
}

// A circuit uses the same contact points, outfit and suspension pose as town.
// Keep each driver in their own local frame, independent of the town camera.
import { actor as createActor } from './actors.js'
import { blank } from './plaza.js'
export function circuitDriver(crew, chassis, id, kind) {
  const frame = new T.Group(),
    pilot = new T.Group()
  const driver = createActor(crew, pilot, id)
  driver.pose(blank(), 0, 1 / 60)
  const car = isCar(kind)
  frame.add(chassis, pilot)
  frame.rotation.y = Math.PI
  frame.scale.setScalar(car ? 0.41 : 0.62)
  chassis.visible = true
  chassis.scale.setScalar(bikeScale)
  chassis.position.set(0, 0.014, 0)
  chassis.rotation.set(0, 0, 0)
  const steering = chassis.getObjectByName('Steering')
  steering.userData.yoke = car
  const wheels = (
    car ? ['FrontLeft', 'FrontRight', 'RearLeft', 'RearRight'] : ['FrontWheel', 'RearWheel']
  ).map((name) => chassis.getObjectByName(name))
  const hubs = car ? wheels.slice(0, 2).map((w) => chassis.getObjectByName('Carrier' + w.name)) : []
  const waist = [new V(), new V()]
  const bike = { kind, view: bikeView.rear, compression: 0 }
  function pose(phase, idle, speed, air, turn = 0) {
    bike.speed = speed * 0.38
    bike.steer = -turn * 0.31
    bike.lean = car ? 0 : turn * 0.28
    steering.quaternion.setFromAxisAngle(car ? wheelAxis : steeringAxis, bike.steer * (car ? 1.32 : 1))
    for (const hub of hubs) hub.rotation.y = bike.steer
    for (const wheel of wheels) wheel.rotation.x = phase * Math.PI * 2
    poseRider(driver, bike, chassis, steering, waist, false, phase + idle)
  }
  function gesture(nod = 0, gaze = 0) {
    pilot.rotation.set(nod * 0.17, gaze * 0.24, 0)
  }
  return { frame, pilot, car, pose, gesture }
}
