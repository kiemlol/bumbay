import * as T from 'three'
import { shadow } from './art.js'
import { decodeTown } from './scenery.js'
import { isCar } from './scooter.js'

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

// One small canvas shared by the handset, backpack and shop. Only draw
// changes. The world renderer keeps its camera, shadows and colour buffer.
export function showroom(still) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
  const canvas = renderer.domElement
  const studio = new T.Scene()
  const key = new T.DirectionalLight(0xfff7ec, 1.84)
  const kicker = new T.DirectionalLight(0xd8edff, 1.7)
  key.position.set(-3, 6, 4)
  kicker.position.set(4, 3, -5)
  const stand = new T.Group()
  studio.add(stand, key, kicker, new T.HemisphereLight(0xf6f8ff, 0xfde7dc, 1.54))
  const shades = [shadow(stand, 1.19, 2.29, 0.39), shadow(stand, 2.12, 3.8, 0.55)]
  const contacts = [0, 1, 2, 3].map(() => shadow(stand, 0.35, 0.55, 0.6))
  const camera = new T.PerspectiveCamera(29, 1, 0.018, 48)
  let hall, loading
  async function load(signal) {
    const response = await fetch('./salon.bin?v=bay1', { signal, cache: 'force-cache' })
    if (!response.ok) throw Error('Không tải được sảnh')
    const { Salon } = decodeTown(new Uint8Array(await response.arrayBuffer()))
    hall = new T.Mesh(
      Salon,
      new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: 0.63 })
    )
    studio.add(hall)
  }
  return {
    get hallReady() {
      return !!hall
    },
    prepareHall(signal) {
      return (loading ??= load(signal).catch((error) => {
        loading = null
        throw error
      }))
    },
    async prepareModels(displays) {
      // Upload shared geometry, environment maps and shader variants once.
      // Only a tiny offscreen draw is needed to initialise the GPU buffers.
      const models = displays.filter(Boolean)
      renderer.setSize(8, 8, false)
      camera.position.set(0, 1, 6)
      for (const model of models) stand.add(model)
      try {
        await renderer.compileAsync(studio, camera)
        renderer.render(studio, camera)
      } finally {
        for (const model of models) stand.remove(model)
      }
    },
    attach(surface, model, kind, dealer) {
      // An exact first frame from this same camera is already decoded.
      // Keep it on screen until the first real turn, so browsing the list
      // does not insert, resize and composite a WebGL surface on every tap.
      const src = !dealer && still?.('vehicle' + kind)
      let cover = null
      if (src) {
        cover = new Image()
        cover.alt = ''
        cover.draggable = false
        cover.src = src
        surface.append(cover)
      } else surface.append(canvas)
      if (hall) hall.visible = dealer
      const car = isCar(kind)
      shades[0].visible = !car
      shades[1].visible = car
      for (const [i, p] of contacts.entries()) {
        p.visible = car || i < 2
        p.scale.x = car ? 1.45 : 0.83
        p.position.set(car ? (i > 1 ? 0.654 : -0.654) : 0, 0.005, (i % 2 ? -1 : 1) * (car ? 0.97 : 0.674))
      }
      const focus = car ? (kind === 4 ? 0.32 : 0.49) : kind < 2 ? 0.61 : 0.555
      let yaw = kind === 0 || car ? 0.86 : 1.3,
        frame,
        drag
      function draw() {
        frame = 0
        const w = surface.clientWidth,
          h = surface.clientHeight
        if (!w || !h || (cover ?? canvas).parentElement !== surface) return
        const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(960000 / (w * h)))
        const width = Math.round(w * ratio),
          height = Math.round(h * ratio)
        if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false)
        const angle = car ? (dealer ? 0.225 : 0.282) : 0.16
        // Match object-fit: contain even in a narrow portrait pane. Changing
        // the lens instead of moving the camera preserves perspective.
        const span = car ? 3.94 : 2.53
        const heightAtAim = car ? (dealer ? 2.47 : 2.2) : 1.94
        const distance =
          (dealer ? Math.max((span * h) / w, heightAtAim) : heightAtAim) /
          (2 * Math.tan((camera.fov * Math.PI) / 360))
        camera.zoom = dealer ? 1 : Math.min(1, (w * heightAtAim) / (h * span))
        camera.aspect = w / h
        camera.updateProjectionMatrix()
        const aim = focus - (dealer ? 0 : 0.035)
        camera.position.set(0, aim + Math.sin(angle) * distance, Math.cos(angle) * distance)
        camera.lookAt(0, aim, 0)
        stand.rotation.y = yaw
        stand.add(model)
        renderer.render(studio, camera)
        stand.remove(model)
        if (cover) {
          cover.replaceWith(canvas)
          cover = null
        }
      }
      function turn(delta) {
        yaw += delta
        if (!frame) frame = requestAnimationFrame(draw)
      }
      // ResizeObserver runs after layout and before paint, including the
      // first insertion. Drawing here avoids a forced layout and a second
      // full draw for every change of vehicle.
      const resize = new ResizeObserver(() => {
        if (cover) return
        cancelAnimationFrame(frame)
        draw()
      })
      if (cover) cover.onerror = () => turn(0)
      resize.observe(surface)
      surface.onpointerdown = (e) => {
        if (drag || e.button !== 0) return
        surface.setPointerCapture(e.pointerId)
        drag = { id: e.pointerId, x: e.clientX }
      }
      surface.onpointermove = (e) => {
        if (drag?.id !== e.pointerId) return
        turn(((e.clientX - drag.x) * Math.PI * 2) / surface.clientWidth)
        drag.x = e.clientX
      }
      surface.onlostpointercapture = () => {
        drag = null
      }
      surface.onkeydown = (e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          turn(((e.key === 'ArrowRight' ? 1 : -1) * Math.PI) / 6)
          e.preventDefault()
        }
      }
      canvas.onwebglcontextrestored = () => turn(0)
      return {
        turn,
        dispose() {
          resize.disconnect()
          if (cover) {
            cover.onerror = null
            cover.remove()
          }
          cancelAnimationFrame(frame)
          surface.onpointerdown =
            surface.onpointermove =
            surface.onlostpointercapture =
            surface.onkeydown =
              null
          if (canvas.parentElement === surface) {
            canvas.onwebglcontextrestored = null
            canvas.remove()
          }
        },
      }
    },
  }
}
