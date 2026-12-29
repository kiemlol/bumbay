import * as T from 'three'
import { shadow } from './art.js'
import { manta } from './scooter.js'

// A small shared radiance map for polished bodywork. The dark horizon
// separates the sky from the road and the vertical strips catch bevels.
let radiance, twill
function reflection() {
  const w = 256,
    h = 128
  const pixels = new Float32Array(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const elevation = (y / h - 0.5) * Math.PI,
        a = (x / w - 0.5) * Math.PI * 2
      const b = 0.012 + (elevation > 0 ? 0.155 * Math.sin(elevation) : 0.064)
      const panel =
        (Math.cos(4 * a + 0.4) > 0.84 && elevation > 0.19 && elevation < 0.62) ||
        (Math.cos(a * 3) > 0.48 && elevation > 0.83 && elevation < 1.2)
          ? 2.6
          : 0
      const line = elevation > 0.08 && elevation < 0.12 ? 0.52 : 0
      pixels.set([b * 0.81 + panel + line, b * 0.87 + panel + line, b + panel + line, 1], (y * w + x) * 4)
    }
  const texture = new T.DataTexture(pixels, w, h, T.RGBAFormat, T.FloatType)
  texture.mapping = T.EquirectangularReflectionMapping
  texture.needsUpdate = true
  return texture
}

function weave() {
  const n = 128,
    pixels = new Uint8Array(n * n * 4)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const u = (i + j) / 8,
        v = (i - j + n) / 8
      const top = (Math.floor(u) + Math.floor(v)) % 4 < 2
      const f = top ? u : v
      const tone = 152 + (top ? 33 : 0) + 54 * Math.sin((f % 1) * Math.PI) + 13 * Math.cos(f * 10)
      pixels.set([tone, tone, tone, 255], (j * n + i) * 4)
    }
  const texture = new T.DataTexture(pixels, n, n)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.minFilter = T.LinearMipMapLinearFilter
  texture.magFilter = T.LinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

export function finishPaint(mesh) {
  const m = mesh.material
  if (m.name === 'Woven carbon' && mesh.geometry.attributes.uv) m.map = twill ??= weave()
  if (m.roughness < 0.48 || m.metalness > 0.36) {
    m.envMap = radiance ??= reflection()
    m.envMapIntensity = 0.76
    return true
  }
  return false
}

export function showroom() {
  const studio = new T.Scene()
  const key = new T.DirectionalLight(0xfff7ec, 1.84)
  const kicker = new T.DirectionalLight(0xd8edff, 1.7)
  key.position.set(-3, 6, 4)
  kicker.position.set(4, 3, -5)
  studio.add(key, kicker, new T.HemisphereLight(0xf6f8ff, 0xfde7dc, 1.54))
  const shades = [shadow(studio, 1.19, 2.29, 0.39), shadow(studio, 2.05, 3.8, 0.51)]
  const contacts = [0, 1, 2, 3].map(() => shadow(studio, 0.35, 0.55, 0.6))
  const camera = new T.PerspectiveCamera(28, 1, 0.018, 48)
  const flat = new T.OrthographicCamera(-1, 1, 1, -1, 0.018, 48)
  const wall = new T.Color('#e7effa')
  const ground = new T.Mesh(
    new T.PlaneGeometry(120, 120),
    new T.ShaderMaterial({
      vertexShader: `varying vec3 pos;
    void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 pos;
    void main(){
      float r=length(pos.xy);
      float grad=smoothstep(.0,10.,r);
      vec3 ink=mix(vec3(.61,.69,.78),vec3(.80,.86,.95),grad);
      gl_FragColor=vec4(ink,1.);
      #include <colorspace_fragment>
    }`,
    })
  )
  ground.rotation.x = -Math.PI / 2
  function compose(model, kind, yaw, angle, aspect = 1, zoom = 1, full = false, preset) {
    const car = kind === manta
    shades[0].visible = !car
    shades[1].visible = car
    for (const [i, p] of contacts.entries()) {
      p.visible = car || i < 2
      p.scale.x = car ? 1.45 : 0.83
      p.position.set(car ? (i > 1 ? 0.654 : -0.654) : 0, 0.005, (i % 2 ? -1 : 1) * (car ? 0.97 : 0.674))
    }
    studio.background = full ? wall : null
    if (full) studio.add(ground)
    else ground.removeFromParent()
    const focus = car ? 0.36 : kind < 2 ? 0.61 : 0.555
    const distance = (car ? 7.37 : 4.63) * (full ? (Math.max(0.76, 1 / aspect) * 1.1) / zoom : 1)
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    camera.position.set(Math.sin(yaw) * Math.cos(angle), Math.sin(angle), Math.cos(yaw) * Math.cos(angle))
    camera.position.multiplyScalar(distance)
    camera.position.y += focus
    camera.lookAt(0, focus, 0)
    studio.add(model)
    // Undistorted side, head-on and overhead elevations match the design sheets.
    if (preset !== undefined) {
      const top = preset === 4
      const side = preset % 2 === 1
      const length = car ? 3.1 : 2.1
      const breadth = car ? 1.62 : 0.87
      const h = top ? breadth : car ? 0.81 : 1.23
      const w = side || top ? length : breadth
      const half = Math.max(h / (aspect > 1 ? 1.3 : 1.48), w / (1.83 * aspect)) / zoom
      Object.assign(flat, { left: -half * aspect, right: half * aspect, top: half, bottom: -half })
      flat.updateProjectionMatrix()
      const y = car ? 0.39 : kind < 2 ? 0.61 : 0.575
      const z = car && (top || side) ? 0.14 : 0
      flat.position.set(Math.sin(yaw) * Math.cos(angle), Math.sin(angle), Math.cos(yaw) * Math.cos(angle))
      flat.position.multiplyScalar(6)
      flat.position.y += y
      flat.position.z += z
      flat.lookAt(0, y, z)
      return { studio, camera: flat }
    }
    return { studio, camera }
  }
  return compose
}

// One-finger orbit, pinch and wheel zoom. Draw only changed frames.
export function inspectVehicle(surface, slider, kind, yaw, buttons) {
  const points = new Map()
  const state = { kind, yaw, angle: 0.22, zoom: 1, dirty: true }
  function zoom(value) {
    state.zoom = T.MathUtils.clamp(value, 1, 2.65)
    slider.value = state.zoom
    state.dirty = true
  }
  function select(i) {
    state.preset = i
    buttons.forEach((b, j) => b.setAttribute('aria-pressed', j === i))
    if (i === undefined) return
    state.yaw = ((i === 4 ? 1 : i) * Math.PI) / 2
    state.angle = i === 4 ? Math.PI / 2 : 0
    zoom(1)
  }
  select()
  buttons.forEach((b, i) => (b.onclick = () => select(i)))
  slider.oninput = () => zoom(+slider.value)
  surface.onwheel = (e) => {
    e.preventDefault()
    zoom(state.zoom * Math.exp(-e.deltaY * 0.0015))
  }
  surface.onpointerdown = (e) => {
    surface.setPointerCapture(e.pointerId)
    points.set(e.pointerId, e)
  }
  surface.onpointermove = (e) => {
    const prev = points.get(e.pointerId)
    if (!prev) return
    if (points.size === 1) {
      if (state.preset !== undefined) select()
      state.yaw -= (e.clientX - prev.clientX) * 0.011
      state.angle = T.MathUtils.clamp(state.angle + (e.clientY - prev.clientY) * 0.009, 0.038, 1.57)
      state.dirty = true
    } else {
      const other = [...points.values()].find((p) => p !== prev)
      const gap = (p) => Math.hypot(other.clientX - p.clientX, other.clientY - p.clientY)
      zoom((state.zoom * gap(e)) / Math.max(1, gap(prev)))
    }
    points.set(e.pointerId, e)
  }
  surface.onlostpointercapture = (e) => points.delete(e.pointerId)
  return state
}
