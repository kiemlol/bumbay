import * as T from 'three'
import { party } from '../actors.js'
import { group, ring } from '../art.js'
import { reach } from '../limbs.js'
import { rod, castPose } from '../angling.js'
import { ramp } from '../balance.js'
import { liveFish } from './aquarium.js'
import { tackle } from './tackle.js'
import { trail } from './trail.js'
import { paddle } from '../paddling.js'
const { PI, sin, cos, exp, min, max, hypot } = Math
const vec = (x, y, z) => new T.Vector3(x, y, z)
const wrap = (a) => Math.atan2(sin(a), cos(a))
const lerp = T.MathUtils.lerp

// A handful of four-point glints around the silhouette of trophy catches.
function shimmer(scene) {
  const geometry = new T.BufferGeometry()
  const vertices = []
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4
    vertices.push(0.513 * cos(a), (0.73 + 0.14 * sin(i * 9)) * sin(a), i / 18)
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  const pulse = { value: 0 }
  const stars = new T.Points(
    geometry,
    new T.ShaderMaterial({
      uniforms: { pulse },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      uniform float pulse;
      varying float alpha;
      void main(){
        float t=fract(pulse*.68+position.z);
        alpha=pow(sin(t*3.14159),4.);
        vec4 p=modelViewMatrix*vec4(position.xy+vec2(.01*sin(11.*t),t*.28),0.,1.);
        gl_PointSize=(124.+97.*alpha)/max(1.,-p.z);
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `
      varying float alpha;
      void main(){
        vec2 q=abs(gl_PointCoord-.5);
        float r=length(q);
        float halo=exp(-r*10.);
        float star=(1.-smoothstep(0.,.009,q.x*q.y))*(1.-smoothstep(.03,.475,r));
        gl_FragColor=vec4(1.,.87,.51,alpha*(star+halo));
      }`,
    })
  )
  scene.add(stars)
  return (fish, yaw, t, width) => {
    stars.visible = !!fish
    if (!fish) return
    pulse.value = t
    fish.getWorldPosition(stars.position)
    stars.rotation.y = yaw
    stars.scale.x = width
  }
}

// The town supplies its own camera, lighting, terrain and already posed
// physics actor. Only the fishing equipment and studio are created there.
export function campScene(renderer, crew, resize, library, port) {
  const scene = port?.scene ?? new T.Scene(),
    camera = port?.camera ?? new T.PerspectiveCamera(54, 1, 0.079, 128)
  const update = port ? null : trail(scene, library),
    pick = port ? null : party(crew, scene)
  const rigs = new Map(),
    models = new Map()
  const marker = group(scene)
  for (let r of [0.49, 0.384, 0.07]) {
    const m = ring(marker, 0xffe672, 0, 0, 0, r, 0.033)
    m.rotation.x = PI / 2
    m.material = new T.MeshBasicMaterial({ color: r < 0.4 ? 0xfffbde : 0xffbd2d, transparent: true })
    m.renderOrder = 7
  }
  const showcase = new T.Scene(),
    studio = new T.PerspectiveCamera(34, 1, 0.04, 55)
  const key = new T.DirectionalLight(0xfff2d8, 2.18),
    rim = new T.DirectionalLight(0x77eeff, 2.5)
  key.position.set(-4, 7, 4)
  rim.position.set(2, 3, -4)
  showcase.add(key, rim, new T.HemisphereLight(0xffffee, 0xffdee8, 1.76))
  const backdrop = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      vertexShader: 'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy, .99999,1.);}',
      fragmentShader: `varying vec2 coord; void main(){
      float l=length((coord-vec2(.5,.58))*vec2(.75,1.17));
      vec3 c=mix(vec3(.095,.847,.885),vec3(.014,.212,.343),smoothstep(.02,.62,l));
      float ray=cos((coord.x-.31+.38*coord.y)*42.+sin(coord.x*7.));
      gl_FragColor=vec4(c+vec3(.023,.04,.038)*ray*coord.y,1.);
    }`,
    })
  )
  backdrop.frustumCulled = false
  showcase.add(backdrop)
  const display = group(showcase),
    catchPivot = group(scene)
  const sparkle = shimmer(scene)
  function product(type, id) {
    const key = type + id
    if (!models.has(key)) {
      if (type === 'rod') {
        const m = group(),
          g = group(m, -1.4)
        tackle(g, id)
        g.rotation.y = PI / 2
        models.set(key, m)
      } else models.set(key, liveFish(id))
    }
    return models.get(key)
  }
  function inspect(mode, id, t, spin, aspect) {
    const m = product(mode, id),
      rod = mode === 'rod'
    if (display.children[0] !== m) {
      display.clear()
      display.add(m)
    }
    if (!rod) {
      m.userData.swim.value = t * 3.73
      m.userData.sheen.value = 0.07
    }
    m.rotation.set(rod ? 0.53 : 0, 0, rod ? 0.259 : 0.027 * sin(1.81 * t), 'ZXY')
    m.position.set(
      rod ? 0 : -(m.geometry.boundingBox.max.x + m.geometry.boundingBox.min.x) * 0.5,
      0.046 * sin(t * 1.77),
      0
    )
    m.scale.setScalar(rod ? 0.686 : 1)
    display.rotation.y = spin + 0.25 * sin(0.8 * t)
    studio.aspect = aspect
    const distance = max(5.28, 6.03 / aspect)
    studio.position.set(0, 0.105 * distance, distance)
    studio.lookAt(0, -0.044 * distance, 0)
    studio.updateProjectionMatrix()
    renderer.render(showcase, studio)
  }
  const focus = vec(),
    eye = vec(),
    dest = vec()
  let ready = false,
    yaw = 0,
    radius = 0,
    height = 0
  const baseView = new T.PerspectiveCamera()
  function draw(state, t, dt, actor) {
    if (!actor) resize()
    const aspect = innerWidth / innerHeight
    const { pet, hero: p, line: l, modal, chosen, spin, clock, climate } = state
    if (modal) {
      inspect(modal, chosen, t, spin, aspect)
      return
    }
    const a = actor ?? pick([pet])[0]
    const h = l.state,
      show = h === 'show',
      caught = h === 'caught',
      fight = h === 'fight',
      aim = h === 'aim'
    const on = h !== 'roam' && !show
    const angle = l.angle
    const valid = aim ? l.waters.target(p, angle, l.power, l.rod) : l.mark
    const mark = aim && !valid ? l.waters.toss(p, angle, l.power, l.rod) : valid
    const cast = h === 'stow' ? 1 - ramp(l.time, 0, 0.56) : on ? ramp(l.age, 0, 0.5) : 0
    const portrait = T.MathUtils.clamp(1.34 - aspect, 0, 1)
    if (!actor) {
      a.pose(p, t, dt, !p.run)
      a.root.rotation.y = p.a
      if (p.y < 0) {
        a.shade.position.y += p.y
        a.shoe.position.y += p.y
      }
      a.root.scale.setScalar(1.092)
      if (p.swim > 0)
        paddle(
          a,
          {
            hero: p,
            swim: {
              alpha: 1,
              before: p,
              phase: p.phase,
              blend: p.swim,
              pace: p.pace,
              state: 'swim',
              turn: 0,
              roll: 0.103 * p.pace * sin(p.phase),
            },
          },
          t
        )
    }
    marker.visible = aim
    if (aim) {
      marker.position.set(
        mark.x,
        l.waters.openWater(mark.x, mark.z) ? (l.depth ?? -0.423) + (port ? 0.219 : 0.051) : 0.11,
        mark.z
      )
      marker.scale.setScalar(1 + 0.091 * sin(t * 7))
      marker.children.forEach((m, i) =>
        m.material.color.setHex(valid ? (i === 0 ? 0xffbd2d : 0xfffbde) : 0xff453b)
      )
    }
    for (const item of rigs.values()) item.parent.visible = false
    let hook
    const float = l.bob || mark
    if (on) {
      if (!rigs.has(l.rod.id)) {
        const parent = group(scene)
        rigs.set(l.rod.id, { parent, animate: rod(parent, 0, l.rod.id) })
      }
      const { parent, animate } = rigs.get(l.rod.id)
      parent.visible = true
      hook = animate(a, castPose(p, l, mark), t)
    }
    let catchWidth = 0
    const big = l.prize?.cm >= 50
    catchPivot.visible = show || caught
    if (catchPivot.visible) {
      const fish = product('fish', l.prize.fish.id)
      if (catchPivot.children[0] !== fish) {
        catchPivot.clear()
        catchPivot.add(fish)
      }
      const { min: lo, max: hi } = fish.geometry.boundingBox
      catchWidth = big ? 2.23 + min(1, l.prize.cm / 155) * 1.52 : 0.8 + l.prize.cm * 0.013
      const scale = catchWidth / (hi.x - lo.x)
      const lift = show ? ramp(l.time, 0, 0.49) : 0
      const breathe = 0.047 * sin(t * 2.2)
      const c = big ? vec(0, 2.86 + breathe, 0.32) : vec(1.03, 1.96 + breathe, 0.67)
      if (show) {
        a.pivot.rotation.x = -0.097 * lift
        a.parts.Face.rotation.set(-0.065 * lift, big ? 0.057 * sin(2 * t) : 0.154 * lift, 0.052 * cos(t * 2))
        for (const s of [-1, 1]) {
          const joint = a.parts['Arm' + s]
          if (!big && s < 0) continue
          const point = big
            ? vec(0.805 * s, c.y - 0.097, 0.34)
            : vec(1.061, c.y - 0.012 + (port ? 0.087 : 0), 0.67)
          point.lerp(vec(s * 0.54, 1.31, 0.73), 1 - lift)
          joint.parent.worldToLocal(a.root.localToWorld(point))
          reach(a, s, point, undefined, { elbowPole: vec(s, -0.17, 0.2) })
        }
      }
      catchPivot.position.copy(a.root.position)
      catchPivot.rotation.y = p.a
      fish.userData.swim.value = t * (show ? 5 : 14)
      fish.userData.sheen.value = (climate.period === 3 ? 0.87 : 0.11) + l.prize.fish.grade * 0.072
      fish.scale.setScalar(scale)
      const roll = big ? 0.045 * cos(4 * t) : -PI / 2 + 0.044 * cos(3.4 * t)
      fish.rotation.set((big ? 0.081 : 0.028) * sin(5 * t), 0, lerp(-PI / 2, roll, lift))
      const offset = vec((lo.x + hi.x) * 0.5, lo.y * (big ? 0.696 : 0.72), 0)
        .multiplyScalar(scale)
        .applyQuaternion(fish.quaternion)
      const meet = vec(0, 1.54, 1.3)
      if (show && !big) {
        // Hang the cheek against the front of the actual paw, even on
        // different rigs. +X along the fish now points down, head up.
        const palm = catchPivot.worldToLocal(a.parts.Paw1.getWorldPosition(vec()))
        const cheek = vec(-0.81, 0, 0).multiplyScalar(scale).applyQuaternion(fish.quaternion)
        palm.z += 0.234 * a.root.scale.z + min(0.168, hi.z * scale * 0.72)
        fish.position.copy(meet).sub(offset).lerp(palm.sub(cheek), lift)
      } else if (show) fish.position.copy(meet).lerp(c.multiplyScalar(1.092), lift).sub(offset)
      else {
        const k = ramp(l.time, 0.42, 0.94)
        const start = catchPivot
          .worldToLocal(hook)
          .sub(vec(lo.x * scale * (0.56 + 0.44 * k), 0, 0).applyQuaternion(fish.quaternion))
        fish.position.copy(start).lerp(meet.sub(offset), k)
        fish.scale.multiplyScalar(0.56 + 0.44 * k)
      }
    }
    sparkle(
      show && l.prize.fish.grade >= 3 ? catchPivot.children[0] : null,
      catchPivot.rotation.y,
      t,
      catchWidth
    )
    if (!actor) a.skin()
    else baseView.copy(camera, false)

    const bankHeight = port ? (p.ground ?? 0) : 0
    const waterDrop = port ? bankHeight - l.depth - 0.423 : 0
    // Orbit input stays independent of heading and the camera-only trophy shot.
    // Frame the projected span across the screen when looking along a bank.
    const ease = ready ? 1 - exp(-dt * 10) : 1
    const heading = show ? p.a + state.closeOrbit : state.orbit
    yaw += wrap(heading - yaw) * (ready ? 1 - exp(-dt * (show ? 5.6 : 8.4)) : 1)
    camera.fov = 48 + portrait * 16
    const tan = Math.tan((camera.fov * PI) / 360)
    const fishing = mark && on && h !== 'miss' && !caught ? cast : 0
    // Keep the targeting ring moving with power, without pumping the zoom
    // back and forth on each swing of the meter.
    const reachSpan = aim ? (l.waters.lane?.(p, angle, l.rod).end ?? l.rod.range) : 0
    const x = aim ? sin(angle) * reachSpan : (float?.x ?? p.x) - p.x
    const z = aim ? cos(angle) * reachSpan : (float?.z ?? p.z) - p.z
    const span = aim ? reachSpan : hypot(x, z)
    const width = Math.abs(x * cos(yaw) - z * sin(yaw))
    const along = x * sin(yaw) + z * cos(yaw)
    const frame =
      max(8.7, 6.47 + span * 0.33, (width * 0.59 + 1.33) / (tan * aspect)) +
      (aim ? 1.48 * portrait + 1.02 : 0)
    const away = lerp(10.06 + portrait, frame, fishing)
    const high = lerp(5.56, 5.7 + span * 0.33, fishing) + state.pitch
    const ahead = (1 - fishing) * 2.54
    const dist = show
      ? max(big ? 6.54 : 5.23, 1.26 + max(big ? 3.14 : 2.92, catchWidth + 0.38) / (1.64 * aspect * tan))
      : away
    const elevation = show ? (big ? 3.19 : 2.51) + (port ? 1.15 : 0) : high
    // When the hook is nearer to the eye than the angler, bias the view
    // slightly towards the splash. Always orbit on an arc, never through them.
    const bias = 0.46 + 0.12 * Math.tanh(along * 0.32)
    if (show)
      dest.set(p.x + (big ? 0 : 0.32) * cos(p.a), big ? 2.31 : 1.86, p.z - (big ? 0 : 0.32) * sin(p.a))
    else
      dest.set(
        p.x - ahead * sin(yaw) + x * bias * fishing,
        lerp(1.36 - (p.swim || 0) * 0.97, 0.66 - waterDrop * 0.41, fishing),
        p.z - ahead * cos(yaw) + z * bias * fishing
      )
    dest.y += bankHeight
    if (aim) {
      const side = portrait * 1.25 * Math.cos(yaw - p.a + PI) * max(0, 1 - width / 7) * cast
      dest.x += side * cos(yaw)
      dest.z -= side * sin(yaw)
    }
    if (caught) {
      const amount = (1 - ramp(l.time, 0.53, 0.94)) * 0.48
      const center = catchPivot.children[0].getWorldPosition(vec())
      dest.x = lerp(dest.x, center.x, amount)
      dest.y = lerp(dest.y, center.y, amount)
      dest.z = lerp(dest.z, center.z, amount)
    }
    focus.lerp(dest, ease)
    radius = lerp(radius, dist + (!show ? ahead : 0), ease)
    height = lerp(height, elevation + bankHeight, ease)
    eye.set(focus.x + radius * sin(yaw), height, focus.z + radius * cos(yaw))
    ready = true
    camera.position.copy(eye)
    camera.aspect = aspect
    camera.lookAt(focus)
    if (actor) {
      const back = 1 - l.frame
      camera.position.lerp(baseView.position, back)
      camera.quaternion.slerp(baseView.quaternion, back)
      camera.fov = lerp(camera.fov, baseView.fov, back)
      return
    }
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    update(
      clock,
      climate,
      fight || h === 'bite' || (h === 'wait' && l.time > 0.77) ? float : null,
      dt,
      fight
        ? 0.56 + 0.4 * l.pull
        : h === 'bite'
          ? 1
          : h === 'wait'
            ? ramp(l.time, l.wait - 1.3, l.wait) * 0.51
            : 0,
      p,
      camera,
      l.bearing
    )
    renderer.render(scene, camera)
  }
  return {
    draw,
    reset() {
      ready = false
      marker.visible = catchPivot.visible = false
      for (const item of rigs.values()) item.parent.visible = false
      sparkle(null)
      yaw = 0
      display.clear()
      catchPivot.clear()
    },
  }
}
