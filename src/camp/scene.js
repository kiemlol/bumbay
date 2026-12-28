import * as T from 'three'
import { party } from '../actors.js'
import { group, ring } from '../art.js'
import { reach } from '../limbs.js'
import { rod } from '../angling.js'
import { ramp } from '../balance.js'
import { liveFish } from './aquarium.js'
import { tackle } from './tackle.js'
import { trail } from './trail.js'
import { target, tents, retrieve } from './lake.js'
const { PI, sin, cos, exp, min, max } = Math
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

export function campScene(renderer, crew, resize) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(54, 1, 0.079, 128)
  const update = trail(scene),
    pick = party(crew, scene)
  const rigs = new Map(),
    models = new Map()
  const marker = group(scene)
  for (let r of [0.49, 0.384, 0.07]) {
    const m = ring(marker, 0xffe672, 0, 0, 0, r, 0.033)
    m.rotation.x = PI / 2
    m.material = new T.MeshBasicMaterial({ color: r < 0.4 ? 0xfffbde : 0xffbd2d })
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
    yaw = 0
  function draw(state, t, dt) {
    resize()
    const aspect = innerWidth / innerHeight
    const { pet, hero: p, line: l, modal, chosen, spin, clock, climate } = state
    if (modal) {
      inspect(modal, chosen, t, spin, aspect)
      return
    }
    const [a] = pick([pet])
    const h = l.state,
      show = h === 'show',
      on = h !== 'roam' && !show
    const angle = l.angle
    const mark = h === 'aim' ? target(p, angle, l.power, l.rod) : l.mark
    const cast = h === 'stow' ? 1 - ramp(l.time, 0, 0.56) : show ? 0 : on ? ramp(l.age, 0, 0.5) : 0
    const portrait = T.MathUtils.clamp(1.34 - aspect, 0, 1)
    const d = h === 'aim' ? l.rod.range : (mark?.span ?? 6)
    a.pose(p, t, dt, !p.run)
    a.root.rotation.y = p.a
    a.root.scale.setScalar(1.092)
    marker.visible = h === 'aim' && !!mark
    if (marker.visible) marker.position.set(mark.x, -0.389, mark.z)
    for (const item of rigs.values()) item.parent.visible = false
    let float = on ? mark : null
    if (on) {
      if (!rigs.has(l.rod.id)) {
        const parent = group(scene)
        rigs.set(l.rod.id, { parent, animate: rod(parent, 0, l.rod.id) })
      }
      const { parent, animate } = rigs.get(l.rod.id)
      parent.visible = true
      const fight = h === 'fight'
      if (fight) float = retrieve(p, mark, l.progress, sin(l.time * 2.6) * (0.63 + l.pull * 0.48))
      const side = fight ? float.side : 0,
        span = fight ? float.span : d
      animate(
        a,
        {
          x: p.x,
          z: p.z,
          depth: -0.423,
          span,
          angle,
          side,
          age: l.age,
          weight: cast,
          session: l.session,
          elapsed: h === 'stow' ? l.time : 0,
          hook: h === 'aim' ? 'idle' : h === 'stow' ? 'miss' : h,
          // On release, the loaded blank is already above the shoulder.
          charge: h === 'aim' ? ramp(l.age, 0, 0.43) : undefined,
          hookTime: l.time + (h === 'wait' ? (l.loaded ? 0.65 : 0.39) : 0),
          strain: l.strain,
          pull: l.pull,
          crank: l.crank,
          rare: l.prize?.fish.grade >= 3,
          fishId: l.prize?.fish.id,
        },
        t
      )
    }
    let catchWidth = 0
    catchPivot.visible = show
    if (show) {
      const fish = product('fish', l.prize.fish.id)
      if (catchPivot.children[0] !== fish) {
        catchPivot.clear()
        catchPivot.add(fish)
      }
      const amount = ramp(l.time, 0, 0.41)

      const y = 1.06 + 0.447 * amount + 0.047 * sin(t * 2.2)
      const scale = 0.63 + 0.45 * min(1, l.prize.cm / 110)
      for (let s of [-1, 1]) reach(a, s, vec(s * 0.46, y - 0.253, 1.013))
      catchPivot.position.copy(a.root.position)
      catchPivot.rotation.y = a.root.rotation.y
      fish.userData.swim.value = t * 6
      fish.userData.sheen.value = (climate.period === 3 ? 0.87 : 0.11) + l.prize.fish.grade * 0.072
      fish.rotation.set(0.098 * sin(5 * t), 0, 0.049 * cos(t * 4))
      const { min: lo, max: hi } = fish.geometry.boundingBox
      catchWidth = (hi.x - lo.x) * scale
      fish.position.set(-(hi.x + lo.x) * 0.5 * scale * amount, y * 1.092, 1.16)
      fish.scale.setScalar(scale * (0.43 + 0.57 * amount))
    }
    sparkle(
      show && l.prize.fish.grade >= 3 ? catchPivot.children[0] : null,
      catchPivot.rotation.y,
      t,
      catchWidth
    )
    a.skin()
    update(
      clock,
      climate,
      h === 'fight' || h === 'bite' || (h === 'wait' && l.time > 0.61) ? float : null,
      dt,
      h === 'fight'
        ? 0.57 + 0.43 * l.pull
        : h === 'bite'
          ? 1
          : h === 'wait'
            ? ramp(l.time, l.wait - 1.3, l.wait) * 0.51
            : 0
    )
    const close = show ? ramp(l.time, 0, 0.63) : 0
    // Over-shoulder composition. Aim at the midpoint of angler and float,
    // not along the camera ray (which hides the entire rod behind the head).
    const offset = (1.19 - 0.587 * portrait) * Math.min(1, 11 / d)
    const direction = state.orbit + wrap(angle - PI + offset - state.orbit) * cast
    const ease = ready ? 1 - exp(-dt * 8.5) : 1
    yaw += wrap(direction - yaw) * ease
    // Frame the whole catch, including long bills and trailing fins on narrow screens.
    camera.fov = 48 + portrait * 16
    const framed = 1.29 + catchWidth / (1.56 * aspect * Math.tan((camera.fov * PI) / 360))
    const distance = lerp(lerp(10.06 + portrait, 8.03 + d * 0.205, cast), max(5.67, framed), close)
    let high = lerp(lerp(5.56 + state.pitch, 5.522 + d * 0.277, cast), 3.08, close)
    const ahead = lerp(2.54, d * (0.337 - 0.104 * portrait), cast) * (1 - close)
    const heading = yaw - cast * offset
    for (const [x, z] of tents) {
      const dx = x - p.x,
        dz = z - p.z,
        r = dx * sin(yaw) + dz * cos(yaw)
      if (r > 0 && r < distance + 2) {
        const side = Math.abs(dx * cos(yaw) - dz * sin(yaw))
        high += Math.max(0, 10.22 - high) * ramp(3.37 - side, 0, 2) * ramp(r, 0, 3)
      }
    }
    focus.lerp(
      dest.set(p.x - ahead * sin(heading), lerp(1.36, 0.64, cast) + close * 0.33, p.z - ahead * cos(heading)),
      ease
    )
    eye.lerp(dest.set(p.x + distance * sin(yaw), high, p.z + distance * cos(yaw)), ease)
    ready = true
    camera.position.copy(eye)
    camera.aspect = aspect
    camera.lookAt(focus)
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
  }
  return {
    draw,
    reset() {
      ready = false
      yaw = 0
      display.clear()
      catchPivot.clear()
    },
  }
}
