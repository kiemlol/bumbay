import { phoneStudio } from './phone/handset.js'
import { showroom } from './showroom.js'
import { bagDisplay } from './camp/display.js'
import { campScene } from './camp/scene.js'
import { cafeScene } from './cafe/scene.js'
import { dressingRoom } from './studio.js'
import { loadBike } from './riders.js'
import { loadTown } from './scenery.js'
import { steerKart } from './motion.js'
import { footfalls } from './footfalls.js'
import * as T from 'three'
import { framePosition } from './display.js'
import { renderScale, setHorizon } from './framing.js'
import { createPort } from './port.js'
import { clamp, lanePoint } from './rules.js'
import { fx } from './effects.js'
import { createStage } from './stages.js'

import { ocean } from './sea.js'
import { actor, loadCrew, nick, party } from './actors.js'
export async function createView(canvas, performanceProbe = null) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  performanceProbe?.attach(renderer)
  renderer.outputColorSpace = T.SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene = new T.Scene()
  scene.background = new T.Color(0x58dff7)
  scene.fog = new T.Fog(0x96eaff)
  const perspective = new T.PerspectiveCamera(31, 1, 0.3, 200)
  const camera = perspective
  const sky = new T.HemisphereLight(0xfaf5ff, 0xffc69f, 1.66)
  const sun = new T.DirectionalLight(0xfff1d6, 2.08)
  sun.position.set(-13, 23, 9)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 16, bottom: -16, far: 56 })
  sun.shadow.mapSize.setScalar(1536)
  sun.shadow.bias = -0.0003
  sun.shadow.normalBias = 0.022
  sun.shadow.radius = 3
  const rim = new T.DirectionalLight(0xfff8f2, 1.27)
  rim.position.set(2, 6, -7)
  scene.add(sun, sun.target, sky, rim)
  const sea = ocean(scene)
  let stage, stageId
  const effects = fx(scene)
  const footprints = footfalls(scene)
  const [crew, library, bike, dream] = await Promise.all([loadCrew(), loadTown(), loadBike(), loadBike(1)]),
    pick = party(crew, scene)
  const bikes = [bike, dream],
    displays = bikes.map((b) => b.clone())
  const port = createPort(renderer, crew, library, bikes)
  const p = new T.Vector3()
  function pin(el, x, y, z) {
    p.set(x, y, z).project(camera)
    if (Math.abs(p.x) > 1.03 || Math.abs(p.y) > 1.06) {
      el.hidden = true
      return
    }
    el.style.transform =
      'translate(-50%, -100%) translate(' +
      ((p.x + 1) * 0.5 * innerWidth).toFixed(1) +
      'px,' +
      ((1 - p.y) * 0.5 * innerHeight).toFixed(1) +
      'px)'
  }
  // Budget pixels by total area, invariant under rotation. All orientations
  // share geometry, shadow maps, materials, animation and antialiasing.
  let trackX = 0,
    trackZ = 0,
    lastMatch,
    previewing = false
  const radar = document.getElementById('radar')
  let width, height, scale
  function resize(budget = Infinity) {
    const w = Math.max(innerWidth, 1),
      h = Math.max(innerHeight, 1)
    const dpr = Math.min(renderScale(w, h, window.devicePixelRatio || 1), Math.sqrt(budget / (w * h)))
    if (w === width && h === height && scale === dpr) return
    width = w
    height = h
    scale = dpr
    renderer.setDrawingBufferSize(w, h, dpr)
    perspective.aspect = w / h
    lastMatch = null
  }
  resize()
  // Dedicated preview actors keep animation and draft outfits out of live matches.
  const art = new T.Scene(),
    cam = new T.PerspectiveCamera(28, 1, 0.1, 26)
  art.add(sun.clone(), rim.clone(), sky.clone())
  art.children[0].castShadow = false
  const cache = []
  const modelFor = (id) => (cache[id] ??= actor(crew, art, id))
  let studio, cafe, camp, bag, devices
  const format = { colorSpace: T.SRGBColorSpace, samples: 2 }
  const buffer = new T.WebGLRenderTarget(576, 576, format)
  const thumbnail = new T.WebGLRenderTarget(320, 320, format)
  function preview(id, set, turn = 0.16, full = true) {
    const a = modelFor(id)
    a.pose({ x: 0, y: 0, z: 0, a: turn, i: 0, vx: 0, vz: 0 }, id === 6 ? 0.92 : 1.52, 0.01, true, set)
    a.parts.Face.rotation.set(-0.09, 0, 0.026)
    a.pivot.rotation.z = 0
    a.skin()
    a.shade.visible = a.shoe.visible = false
    cam.position.set(0, full ? 3.04 : 3.13, full ? 8.78 : 6.12)
    cam.lookAt(0, full ? 1.95 : 2.49, 0)
    const image = snapshot(full ? buffer : thumbnail)
    a.hide()
    return image
  }
  const loads = []
  // Only fetch the extra Blender archives on first selection. Keep the
  // steering and brake materials in the studio independent of the road.
  function ensureVehicle(kind) {
    if (displays[kind]) return
    return (loads[kind] ??= loadBike(kind)
      .then((model) => {
        const display = model.clone()
        port.addVehicle(kind, model)
        display.traverse((n) => {
          if (!n.isMesh) return
          n.material = n.material.clone()
          n.castShadow = n.receiveShadow = false
        })
        bikes[kind] = model
        displays[kind] = display
      })
      .catch((error) => {
        loads[kind] = undefined
        throw error
      }))
  }
  const compose = showroom()
  const angles = []
  function garageYaw(i, kind) {
    return -Math.PI / 2 + ((i + (kind === 0 || kind === 4 ? 1 : 0)) * Math.PI) / 4
  }
  function bikePreview(i, kind = 0) {
    const displayBike = displays[kind]
    i += 8 * kind
    if (angles[i]) return angles[i]
    const { studio, camera } = compose(displayBike, kind, garageYaw(i % 8, kind), kind === 4 ? 0.32 : 0.16)
    const image = snapshot(buffer, studio, camera)
    studio.remove(displayBike)
    return (angles[i] = image)
  }
  function snapshot(target = buffer, stage = art, lens = cam, canvas) {
    const N = target.width
    renderer.setRenderTarget(target)
    renderer.setClearColor(0, 0)
    renderer.render(stage, lens)
    const data = new Uint8Array(N * N * 4)
    renderer.readRenderTargetPixels(target, 0, 0, N, N, data)
    renderer.setRenderTarget(null)
    const img = canvas ?? document.createElement('canvas')
    if (img.width !== N || img.height !== N) img.width = img.height = N
    const c = img.getContext('2d')
    c.save()
    c.putImageData(new ImageData(new Uint8ClampedArray(data.buffer), N), 0, 0)
    c.globalCompositeOperation = 'copy'
    c.scale(1, -1)
    c.drawImage(img, 0, -N)
    c.restore()
    if (!canvas) return img.toDataURL('image/png')
  }
  // The garage only needs the three companion portraits. Reuse the
  // same thumbnails when the player later opens the full roster.
  function portraits(saved = [], ids = nick.keys()) {
    for (const i of ids) saved[i] ??= preview(i, undefined, i % 2 ? -0.21 : 0.21, false)
    return saved
  }
  // Use a sustained sample to avoid reallocating the drawing buffer
  // while compiling a shader, switching scenes or rotating the phone.
  const budgets = [1900000, 1280000, 860000, 620000]
  let cost = 0,
    samples = 0,
    tier = 0
  return {
    phoneView(finish, yaw, tilt, full, canvas) {
      devices ??= phoneStudio()
      const { stage, camera } = devices(finish, yaw, tilt)
      return snapshot(full ? buffer : thumbnail, stage, camera, canvas)
    },
    bag() {
      return (bag ??= bagDisplay(renderer, resize, (scene, cam) => snapshot(thumbnail, scene, cam)))
    },
    waterfront() {
      return port.waterfront()
    },
    camp() {
      return (camp ??= campScene(renderer, crew, () => resize(budgets[tier]), library))
    },
    cafe() {
      cafe ??= cafeScene(renderer, crew, () => resize(budgets[tier])).catch((e) => {
        cafe = null
        throw e
      })
      return cafe
    },
    drawPlaza(plaza, t, delta, order, players) {
      if (delta > 0 && !document.hidden && !plaza.phone?.browsing) {
        cost += Math.min(delta, 0.08)
        if (++samples >= 90) {
          if (cost / samples > 0.032) tier = Math.min(budgets.length - 1, tier + 1)
          else if (cost / samples < 0.018) tier = Math.max(0, tier - 1)
          cost = samples = 0
        }
      }
      resize(budgets[tier])
      radar.hidden = true
      port.render(plaza, t, delta, order, players)
    },
    point: port.point,
    plan: port.plan,
    showLineup(stage, state, delta) {
      studio ??= dressingRoom(renderer, art, modelFor, library)
      studio.render(stage, state, delta)
      width = 0
    },
    endLineup() {
      studio?.exit()
    },
    portraits,
    preview,
    ensureVehicle,
    bikePreview,
    garageYaw,
    showVehicle(state) {
      if (!state.dirty && width === innerWidth && height === innerHeight) return
      resize(2200000)
      const model = displays[state.kind]
      const { studio, camera } = compose(
        model,
        state.kind,
        state.yaw,
        state.angle,
        width / height,
        state.zoom,
        true,
        state.preset
      )
      renderer.render(studio, camera)
      studio.remove(model)
      state.dirty = false
    },
    burst(e) {
      effects.burst(e)
    },
    reset: effects.reset,
    draw(game, t, dt, lobby, order, tags) {
      resize()
      const { id, fighters: fs, players } = game
      if (stageId !== id) {
        stage?.dispose()
        stageId = id
        stage = createStage(scene, game)
      }
      const race = id === 'run',
        kart = id === 'kart'
      const ratio = perspective.aspect,
        single = players === 1
      const target = framePosition(fs[0].out ? game.alive[0] || fs[0] : fs[0])
      const portrait = clamp((1.27 - ratio) * 1.23, 0, 1)
      const zoom = single && !lobby ? portrait : 0
      let x = target.x * zoom,
        follow = target.z * zoom,
        focus = 0.77,
        tilt = 0.779
      let span = game.w * 2.49,
        high = game.d * 2.32 + 1.75
      if (race) {
        tilt = 0.937
        span = 18.6
        high = 16.6
        follow = target.z - 3.75
        if (!single) {
          const z1 = framePosition(fs[0]).z,
            z2 = framePosition(fs[1]).z
          follow = (z1 + z2) * 0.5 - 2
          high = Math.max(17, Math.abs(z1 - z2) * 1.36 + 10)
        }
      } else if (kart) {
        span = 32.6
        high = 23.1
        tilt = 1.047
        x = (target.x + Math.sin(target.a) * 1.42) * zoom
        follow = (target.z + Math.cos(target.a) * 1.42) * zoom
      } else if (id === 'raft') {
        const shrink = Math.max(0.73, game.radius)
        span *= shrink
        high *= shrink
      } else if (id === 'crabs') {
        x *= 0.87
        follow *= 0.81
      }
      if (lobby) {
        // Keep the four starting positions framed on narrow phones.
        const widthAtStart = race ? 11.7 : kart ? 13.8 : game.rules.team ? 13.55 : 12.65
        span = T.MathUtils.lerp(span, widthAtStart, portrait)
        if (kart) {
          tilt -= 0.213 * portrait
          follow = (target.z - 1.64) * portrait
          x = -1.12 * portrait
        }
      } else if (single) {
        span = Math.max(8, span * (1 - zoom) + zoom * (kart ? 11.56 : 10.47))
        if (zoom) high -= 2 * zoom
      }
      if (lastMatch !== game || previewing !== lobby) {
        trackX = x
        trackZ = follow
        lastMatch = game
        previewing = lobby
      }
      const k = 1 - Math.exp(-dt * (kart ? 11 : 7))
      trackX += (x - trackX) * k
      trackZ += (follow - trackZ) * k
      const frameHeight = Math.max(high, span / ratio),
        range = Math.max(29.4, frameHeight * 1.68)
      perspective.fov = T.MathUtils.radToDeg(2 * Math.atan(frameHeight / (2 * range)))
      setHorizon(scene.fog, range, 24, 60)
      camera.far = Math.max(200, range + 100)
      camera.position.set(trackX, focus + range * Math.sin(tilt), trackZ + range * Math.cos(tilt))
      camera.lookAt(trackX, focus, trackZ)
      camera.updateProjectionMatrix()
      radar.hidden = !(single && !lobby && portrait > 0.25)
      if (!radar.hidden) miniMap(radar, game)
      effects.update(dt, camera)
      camera.updateMatrixWorld()
      sun.position.z = 9 + follow
      sun.target.position.z = follow
      sea.root.visible = race || id === 'raft'
      if (sea.root.visible) sea.update(t, race ? follow : 0, race)
      sea.uniforms.deck.value.set(game.w * game.radius, race ? 50 : game.d * game.radius)
      stage.update(game, t)
      const actors = pick(order)
      fs.forEach((player, i) => {
        const f = player
        const idAnimal = order[i],
          m = actors[i],
          tag = tags[i]
        if (f.out) {
          m.hide()
          tag.hidden = true
          return
        }
        const size = kart ? 0.539 : race ? 0.876 : lobby ? 1.074 : 0.939
        m.pose(f, t, dt, lobby)
        m.root.scale.setScalar(size)
        if (race && lobby) m.root.rotation.y = -0.14
        if (kart) {
          m.root.position.y = 0.33
          m.root.rotation.y = f.a
          steerKart(m, f, dt)
        }
        if (f.hammer) stage.holdHammer(m, f)
        m.skin()
        for (const sh of [m.shade, m.shoe]) sh.scale.setScalar(kart ? 0.64 : size)
        const isBomb = id === 'bomb' && game.bomb === i
        let label = i < players ? (players > 1 ? 'P' + (i + 1) : 'BẠN') : ''
        if (isBomb) label = (label ? label + ' · ' : '') + Math.ceil(game.clock) + 's'
        if (f.shield) label = [label, '✚ ' + Math.ceil(f.shield) + 's'].filter(Boolean).join(' · ')
        if (f.draft && i < players) label = label + ' · Nạp nhanh'
        if (f.infected) label = label ? '☣ ' + label : '☣'
        if (label) {
          tag.hidden = false
          tag.classList.toggle('red', isBomb || f.hook === 'bite')
          tag.classList.toggle('sick', !!f.infected)
          if (tag.firstChild.textContent !== label) tag.firstChild.textContent = label
          pin(
            tag,
            m.root.position.x,
            m.root.position.y -
              f.down * 0.91 +
              (isBomb ? 4.81 : (idAnimal === 1 ? 3.94 : 3.71) * size + (kart ? 0.32 : 0)),
            m.root.position.z
          )
        } else tag.hidden = true
      })

      footprints(actors, t, !lobby && !kart)
      renderer.render(scene, camera)
    },
  }
}

function miniMap(el, m) {
  const c = el.getContext('2d'),
    race = m.id === 'run'
  c.clearRect(0, 0, 288, 160)
  c.save()
  c.translate(144, 80)
  const dot = (p, r, color) => {
    const x = p.x * (119 / m.w),
      z = ((race ? p.z + 32 : p.z) * 60) / m.d
    c.fillStyle = color
    c.beginPath()
    c.arc(x, z, r, 0, Math.PI * 2)
    c.fill()
    c.strokeStyle = '#132435'
    c.lineWidth = 2
    c.stroke()
  }
  if (m.id === 'soccer') dot(m.ball, 7, '#fff')
  if (m.id === 'gems')
    for (const g of m.gems) if (g.delay <= 0) dot(g, 7, g.value === 2 ? '#ff79be' : '#ffdf42')
  if (m.id === 'raft' && m.hammer) dot(m.hammer, 7, '#ff9833')
  if (m.id === 'crabs') for (const crab of m.crabs) dot(crab, 6, '#ff6a3f')
  for (const f of m.alive.slice().reverse()) {
    const mark = m.id === 'bomb' && m.bomb === f.i
    dot(
      f,
      !f.i ? 12 : 8,
      mark
        ? '#ff3232'
        : f.infected
          ? '#a5fa19'
          : f.i === 0
            ? '#ffdd32'
            : m.rules.team && f.team
              ? '#ff6c61'
              : '#65daff'
    )
    if (f.i === 0) {
      c.strokeStyle = '#fff'
      c.lineWidth = 4
      c.stroke()
    }
  }
  c.restore()
}
