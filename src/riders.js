import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { gunzipSync } from 'three/addons/libs/fflate.module.js'
import { bikeScale, wheelPlane } from './scooter.js'
import { shadow } from './art.js'
import { bindFibres, plush } from './plush.js'
import { reach } from './limbs.js'

const V = T.Vector3
const Q = T.Quaternion
const sides = [-1, 1]
const hip = new V(0, 0.639, 0)
const frontSeat = new V(0, 0.927, -0.128)
const backSeat = new V(0.092, 1.005, -0.526)
const steeringAxis = new V(0, 1, -0.344).normalize()
const riderSize = 0.364

export async function loadBike() {
  const response = await fetch('./sh.bin?v=10-ride')
  if (!response.ok) throw Error('SH ' + response.status)
  const bytes = new Uint8Array(await response.arrayBuffer())
  return parseBike(bytes)
}
export async function parseBike(bytes) {
  const buffer = bytes[0] === 31 ? gunzipSync(bytes) : bytes
  const { scene } = await new GLTFLoader().parseAsync(
    buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength),
    ''
  )
  return scene
}

// Heel of the palm, in the chassis frame. The hands follow the fork
// inclination, not just the yaw of the scooter.
export function grip(steering, s) {
  return new V(s * 0.305, 1.043, 0.327)
    .sub(steering.position)
    .applyQuaternion(steering.quaternion)
    .add(steering.position)
}

function local(point, seat, inverse) {
  return point.clone().sub(seat).divideScalar(riderSize).applyQuaternion(inverse).add(hip)
}

// Both arms keep the original two-link rig and the original fur. A small
// longitudinal stretch lets the outer sleeve reach around the driver's
// back. Compensate the section rather than enlarging the paws.
function hold(actor, s, goal, pole, back) {
  const arm = actor.parts['Arm' + s]
  arm.userData.rest ??= arm.position.clone()
  const start = arm.userData.rest
  const length = goal.distanceTo(start)
  const scale = Math.max(1, length / (back ? 0.905 : 0.964))
  const target = goal.clone().sub(start).divideScalar(scale).add(start)
  reach(actor, s, target, undefined, pole)
  arm.scale.setScalar(scale)
  const sleeve = arm.children.find((c) => c.isMesh).geometry
  const { nap, position } = sleeve.attributes
  const breadth = 1 / scale
  for (let i = 0; i < position.count; i++) {
    const y = nap.getY(i)
    const wrist = -1.011
    const palm = T.MathUtils.smoothstep(-y, 0.57, 0.86)
    position.setY(i, y + (1 - breadth) * ((wrist - y) * palm - y * T.MathUtils.smoothstep(y, -0.33, 0)))
    position.setX(i, nap.getX(i) * breadth)
    position.setZ(i, nap.getZ(i) * breadth)
  }
  position.needsUpdate = true
  actor.onBike = true
}

export function releaseRider(actor) {
  if (!actor.onBike) return
  for (const s of sides) {
    const arm = actor.parts['Arm' + s]
    const { nap, position } = arm.children.find((c) => c.isMesh).geometry.attributes
    for (let i = 0; i < position.count; i++) position.setXYZ(i, nap.getX(i), nap.getY(i), nap.getZ(i))
    position.needsUpdate = true
    arm.scale.setScalar(1)
  }
  actor.root.rotation.set(0, 0, 0)
  actor.inertia = null
  actor.onBike = false
}

// This crew has short, one-piece feet. Continue their fur up a bent knee
// while the soles stay on the deck (front) or the folding pegs (back).
function knee(s, back) {
  const points = (
    back
      ? [
          [0.057, 1.015, -0.485],
          [0.173, 0.929, -0.42],
          [0.24, 0.855, -0.319],
          [0.26, 0.79, -0.255],
          [0.263, 0.717, -0.246],
          [0.252, 0.599, -0.304],
          [0.248, 0.484, -0.318],
        ]
      : [
          [0.097, 0.95, -0.122],
          [0.167, 0.879, 0.031],
          [0.192, 0.766, 0.154],
          [0.192, 0.694, 0.173],
          [0.16, 0.576, 0.134],
          [0.144, 0.462, 0.095],
          [0.136, 0.371, 0.081],
        ]
  ).map(([x, y, z]) => new V(x * s, y, z))
  const g = new T.TubeGeometry(new T.CatmullRomCurve3(points), 24, 1, 16, false)
  const coords = g.attributes.position
  for (let i = 0; i <= 24; i++) {
    const u = i / 24
    const r = 0.077 + 0.019 * Math.sin(Math.PI * u) ** 2 + 0.014 * (1 - u)
    const center = g.parameters.path.getPointAt(u)
    for (let j = 0; j <= 16; j++) {
      const index = i * 17 + j
      const v = new V()
        .fromBufferAttribute(coords, index)
        .multiplyScalar(r)
        .addScaledVector(center, 1 - r)
      coords.setXYZ(index, v.x, v.y, v.z)
    }
  }
  g.computeVertexNormals()
  const colors = new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)
  g.setAttribute('color', colors)
  bindFibres(g)
  const joint = new T.Mesh(g, plush)
  joint.castShadow = true
  return joint
}

function tint(joint, leg) {
  const src = leg.children.find((n) => n.isMesh && n.name.startsWith('Classic')).geometry.attributes
  if (joint.source === src) return
  joint.source = src
  const tint = new T.Color(0, 0, 0)
  let count = 0
  for (let j = 0; j < src.position.count; j++) {
    if (src.position.getY(j) > -0.04) {
      tint.r += src.color.getX(j)
      tint.g += src.color.getY(j)
      tint.b += src.color.getZ(j)
      count++
    }
  }
  tint.multiplyScalar(1 / count)
  const color = joint.geometry.attributes.color
  for (let i = 0; i < color.count; i++) color.setXYZ(i, tint.r, tint.g, tint.b)
  color.needsUpdate = true
}

function poseRider(actor, bike, chassis, steering, joints, waist, back, t) {
  const { parts, pivot, root } = actor
  const seat = back ? backSeat : frontSeat
  const sway = 0.012 * Math.sin(2.8 * t)
  const forward = 0.18 + 0.004 * bike.speed + bike.compression + sway
  // +X is anatomical left. Anchor at the pelvis so the torso can lean
  // out past the driver's shoulder without sliding the hips off the seat.
  pivot.rotation.set(
    back ? 0.268 : forward,
    back ? 0.012 : bike.steer * 0.08,
    back ? -0.821 + sway : 0.19 * bike.lean,
    'YXZ'
  )
  pivot.scale.setScalar(1)
  pivot.position
    .set(0, 0.886 - hip.y, 0)
    .applyQuaternion(pivot.quaternion)
    .addScaledVector(seat, 1 / riderSize)
  const inverse = pivot.quaternion.clone().invert()
  parts.Pelvis.rotation.set(-0.1, back ? -0.18 : 0, back ? 0.46 : 0)
  parts.Waist.rotation.set(-0.03, 0, back ? 0.17 : 0)
  parts.Chest.rotation.set(0, 0, 0)
  parts.Face.rotation.set(
    back ? -0.19 : -forward - 0.063,
    back ? 0.153 : bike.steer * 0.57,
    back ? 0.376 : 0.08 * bike.lean
  )
  parts.Tail.rotation.set(back ? 0.31 : 0.75, back ? -0.24 : -1.03, 0)
  root.position.copy(chassis.position)
  root.scale.setScalar(bikeScale * riderSize)
  root.quaternion.copy(chassis.quaternion)
  actor.shade.visible = actor.shoe.visible = false
  for (const [j, s] of sides.entries()) {
    if (!back) {
      waist[j]
        .set(s * (actor.id === 2 ? 0.796 : 0.752), 0.876, 0.143)
        .sub(hip)
        .applyQuaternion(pivot.quaternion)
        .multiplyScalar(riderSize)
        .add(seat)
    }
    const target = back ? waist[j] : grip(steering, s)
    const pole = back ? new V(s * 1.4, -0.42, -1.03).applyQuaternion(inverse) : new V(s * 0.7, -0.29, -0.09)
    hold(actor, s, local(target, seat, inverse), pole, back)
    const leg = parts['Leg' + s]
    const foot = back ? new V(s * 0.242, 0.399, -0.321) : new V(s * 0.124, 0.266, 0.061)
    foot.y += riderSize * (actor.classic ? 0.687 : 0.475)
    leg.position.copy(local(foot, seat, inverse))
    leg.quaternion.copy(inverse).multiply(new Q().setFromAxisAngle(new V(0, 1, 0), s * 0.09))
    tint(joints[j], leg)
  }
  actor.skin()
}

export function scooter(scene, chassis) {
  scene.add(chassis)
  chassis.visible = false
  chassis.scale.setScalar(bikeScale)
  const steering = chassis.getObjectByName('Steering')
  const front = chassis.getObjectByName('FrontWheel')
  const rear = chassis.getObjectByName('RearWheel')
  let stopLight, headlight
  chassis.traverse((n) => {
    if (!n.isMesh) return
    n.castShadow = n.receiveShadow = true
    const m = n.material
    if (m.name === 'Brake') stopLight = m
    if (m.name === 'Daylight') headlight = m
    // The plaza is lit by the moving sun and a hemisphere, with no HDRI.
    if (m.metalness > 0.4) m.metalness = 0.3
    if (m.name === 'Chrome') m.roughness = 0.24
  })
  const beam = new T.SpotLight(0xffefcf, 0, 16, 0.54, 0.65, 1.52)
  beam.position.set(0, 0.746, 0.812)
  beam.target.position.set(0, 0, 2.54)
  chassis.add(beam, beam.target)
  const shade = shadow(scene, 3.18, 8.3, 0.59)
  const waist = [new V(), new V()]
  const knees = [false, true].map((back) => sides.map((s) => knee(s, back)))
  chassis.add(...knees.flat())
  return {
    place(plaza, night = 0) {
      const { bike, hero } = plaza
      shade.visible = chassis.visible = !!bike
      if (!bike) return
      const { x, z, a } = hero
      const { height, tilt } = wheelPlane(x, z, a)
      chassis.position.set(x, height + 0.014, z)
      chassis.rotation.set(tilt, a, bike.lean, 'YXZ')
      shade.rotation.set(tilt - Math.PI / 2, a, 0, 'YXZ')
      shade.position.set(x, hero.ground + 0.028, z)
      steering.quaternion.setFromAxisAngle(steeringAxis, bike.steer)
      front.rotation.x = rear.rotation.x = bike.roll
      stopLight.emissiveIntensity = bike.brake ? 4 : 0.41
      headlight.emissiveIntensity = 0.46 + night * 2.2
      beam.intensity = night * 44
      beam.visible = night > 0.03
      for (const joint of knees[1]) joint.visible = !!bike.passenger
    },
    rider(actor, bike, back, t) {
      poseRider(actor, bike, chassis, steering, knees[Number(back)], waist, back, t)
    },
  }
}
