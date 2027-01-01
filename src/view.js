import { phoneStudio } from './phone/handset.js'
import { showroom } from './showroom.js'
import { bagDisplay } from './camp/display.js'
import { campScene } from './camp/scene.js'
import { cafeScene } from './cafe/scene.js'
import { prepareCatArt } from './cafe/cat-art.js'
import { dressingRoom } from './studio.js'
import { garageModels } from './scooter.js'
import { clothes } from './wardrobe.js'
import { galleryScene } from './dealer/scene.js'
import { editionModel, loadBike } from './riders.js'
import { loadScene } from './scene-loader.js'
import { steerKart } from './motion.js'
import { footfalls } from './footfalls.js'
import * as T from 'three'
import { framePosition } from './display.js'
import { renderScale, setHorizon } from './framing.js'
import { createPort } from './port.js'
import { clamp, lanePoint } from './rules.js'
import { fx } from './particles.js'
import { createStage } from './stages.js'

import { ocean } from './sea.js'
import { actor, loadCrew, nick, party, style } from './actors.js'
// Still thumbnails are baked by tools/menu-icons.py from the live meshes.
// A new item with no thumbnail or a custom outfit uses the live turntable.
const menu = import.meta.glob('./menu/*.webp', { eager: true, query: '?inline', import: 'default' })
const still = (key) => menu['./menu/' + key + '.webp']
// Object URLs keep the DOM small even in a long conversation. The lifetime
// of these immutable game assets is the lifetime of this game document.
function prepareIcons() {
  for (const [key, src] of Object.entries(menu)) {
    if (!src.startsWith('data:')) continue
    const raw = atob(src.split(',')[1])
    const bytes = new Uint8Array(raw.length)
    for (let i = 0; i < bytes.length; i++) bytes[i] = raw.charCodeAt(i)
    const image = new Image()
    image.src = menu[key] = URL.createObjectURL(new Blob([bytes], { type: 'image/webp' }))
    image.decode().catch(() => {})
  }
}
// Give user input and live frames priority over optional previews.
const previews = []
function whenIdle(task) {
  previews.push(task)
  if (previews.length > 1) return
  function run() {
    const next = previews.shift()
    Promise.resolve()
      .then(next)
      .catch((error) => console.warn('Không tải trước được', error))
    if (previews.length) schedule()
  }
  function schedule() {
    requestAnimationFrame(() => {
      if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 1500 })
      else setTimeout(run, 0)
    })
  }
  schedule()
}
export async function createView(canvas, progress = () => {}, townJob, audioReady) {
  const world = Promise.all([
    loadCrew((part) => progress('crew', part)),
    loadScene('town', (part) => progress('town', part), null, townJob),
  ])
  // Overlap audio start with real work. A slow or blocked player must
  // never hold an otherwise ready town at the welcome screen.
  await Promise.race([world, audioReady, new Promise((resolve) => setTimeout(resolve, 200))])
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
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
  prepareIcons()
  const bikes = [],
    displays = [],
    loads = []
  let port
  let turntable
  const showroomView = () => (turntable ??= showroom(still))
  const originals = [...garageModels.keys()].filter((i) => garageModels[i].base == null)
  // Share each in-flight model with the phone and garage, without waiting
  // for the slowest car to unlock the town.
  const fleet = Promise.allSettled(originals.map((kind) => ensureVehicle(kind, AbortSignal.timeout(30000))))
  const [crew, library] = await world
  await new Promise(requestAnimationFrame)
  const pick = party(crew, scene)
  port = createPort(renderer, crew, library, bikes)
  for (const [i, model] of bikes.entries()) if (model) finishDisplay(i)
  progress('scene')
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
  // Give touch devices time to settle before trying the top resolution.
  // The first canvas and the first town frame use the same pixel budget.
  const budgets = [1900000, 1280000, 860000, 620000]
  let cost = 0,
    samples = 0,
    tier = navigator.maxTouchPoints > 0 ? 1 : 0
  resize(budgets[tier])
  // Dedicated preview actors keep animation and draft outfits out of live matches.
  const art = new T.Scene(),
    cam = new T.PerspectiveCamera(28, 1, 0.1, 26)
  art.add(sun.clone(), rim.clone(), sky.clone())
  art.children[0].castShadow = false
  const cache = []
  const modelFor = (id) => (cache[id] ??= actor(crew, art, id))
  let studio, cafe, camp, gallery, bag, devices
  const format = { colorSpace: T.SRGBColorSpace, samples: 2 }
  const buffer = new T.WebGLRenderTarget(576, 576, format)
  const thumbnail = new T.WebGLRenderTarget(320, 320, format)
  let outfitKey, outfitImage
  function preview(id, set, turn = 0.16, full = true) {
    const key = full && JSON.stringify([id, set ?? clothes[id], turn, style.legs])
    if (key && key === outfitKey) return outfitImage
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
    if (full) {
      outfitKey = key
      outfitImage = image
    }
    return image
  }
  function finishDisplay(kind) {
    // Road headlights, brake lamps and steering must never alter the preview.
    const materials = new Map()
    displays[kind].traverse((n) => {
      if (!n.isMesh) return
      if (!materials.has(n.material)) materials.set(n.material, n.material.clone())
      n.material = materials.get(n.material)
      n.castShadow = n.receiveShadow = false
    })
  }
  function ensureVehicle(kind, signal) {
    if (displays[kind]) return
    if (loads[kind]) return loads[kind]
    const base = garageModels[kind].base
    const pending =
      base == null
        ? loadBike(kind, signal)
        : Promise.resolve(ensureVehicle(base, signal)).then(() => editionModel(displays[base], kind))
    return (loads[kind] = pending
      .then((model) => {
        const display = model.clone()
        if (port) port.addVehicle(kind, model)
        bikes[kind] = model
        displays[kind] = display
        if (port) finishDisplay(kind)
      })
      .catch((error) => {
        loads[kind] = undefined
        throw error
      }))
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
    for (const i of ids) {
      if (!clothes[i].wear.some(Boolean)) saved[i] ??= still('pet' + i)
      saved[i] ??= preview(i, undefined, i % 2 ? -0.21 : 0.21, false)
    }
    return saved
  }
  // A passage lasts about 1.6 seconds. Only load the chosen room, and
  // hand the same worker and its latest progress to the transition.
  const roomReady = (kind) => Boolean(kind === 'camp' ? camp : kind === 'garage' ? gallery : cafe)
  let passage
  function beginRoom(kind) {
    if (roomReady(kind) || passage?.kind === kind) return
    const job = { kind, percent: 8 }
    const advance = (n) => {
      job.percent = n
      job.report?.(n)
    }
    job.result = Promise.all([
      loadScene(kind, advance, kind === 'camp' ? library.Reef : null),
      kind === 'casino' && prepareCatArt(),
    ])
    // A failed prefetch can be retried when the player reaches the door.
    job.result.catch(() => {
      if (passage === job) passage = null
    })
    passage = job
  }
  // Use a sustained sample to avoid reallocating the drawing buffer
  // while compiling a shader, switching scenes or rotating the phone.
  return {
    async firstFrame() {
      // requestAnimationFrame alone does not mean the town has finished on
      // the GPU. Poll once per frame without a blocking readPixels/finish.
      const gl = renderer.getContext()
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
      if (!sync) return new Promise(requestAnimationFrame)
      gl.flush()
      const started = performance.now()
      try {
        do {
          await new Promise(requestAnimationFrame)
          if (gl.isContextLost() || gl.clientWaitSync(sync, 0, 0) !== gl.TIMEOUT_EXPIRED) break
        } while (performance.now() - started < 2500)
      } finally {
        gl.deleteSync(sync)
      }
    },
    warm(id, finish, rod) {
      fleet.then(() =>
        whenIdle(() => {
          if (!turntable) return showroomView().prepareModels(displays)
        })
      )
      whenIdle(() => {
        if (studio) return
        studio = dressingRoom(renderer, art, modelFor, library)
        return studio.prepare(id)
      })
      whenIdle(() => {
        if (!devices) {
          devices = phoneStudio()
          devices(finish, 0, 0)
        }
      })
      whenIdle(() => {
        if (!bag) return this.bag().prepare(rod)
      })
    },
    roomReady,
    beginRoom,
    async loadRoom(kind, pet, report) {
      if (roomReady(kind)) return
      beginRoom(kind)
      const job = passage
      passage = null
      job.report = report
      if (job.percent > 8) report(job.percent)
      const [data] = await job.result
      job.report = null
      const lake = kind === 'camp'
      await report(73)
      const fit = () => resize(budgets[tier])
      if (kind === 'garage') {
        const pending = [...garageModels.keys()].filter((i) => !displays[i])
        let ready = 0
        await Promise.all(
          pending.map(async (i) => {
            await ensureVehicle(i, AbortSignal.timeout(30000))
            report(73 + Math.floor((7 * ++ready) / pending.length))
          })
        )
        const room = galleryScene(renderer, crew, fit, data.library, displays, still)
        await report(81)
        await room.prepare(pet)
        gallery = room
        return
      }
      const room = lake
        ? campScene(renderer, crew, fit, { ...library, ...data.library }, null, data.kit)
        : cafeScene(renderer, crew, fit, data.library)
      await report(81)
      await room.prepare(pet)
      if (lake) camp = room
      else cafe = room
    },
    phoneView(finish, yaw, tilt, full, canvas) {
      devices ??= phoneStudio()
      const { stage, camera } = devices(finish, yaw, tilt)
      return snapshot(full ? buffer : thumbnail, stage, camera, canvas)
    },
    bag() {
      return (bag ??= bagDisplay(renderer, resize, (scene, cam) => snapshot(thumbnail, scene, cam), still))
    },
    waterfront() {
      return port.waterfront()
    },
    camp: () => camp,
    cafe: () => cafe,
    gallery: () => gallery,
    drawPlaza(plaza, t, delta, order, players) {
      if (delta > 0 && !document.hidden && !plaza.phone?.browsing) {
        cost += Math.min(delta, 0.08)
        samples++
        if (samples >= 90 || (samples >= 24 && cost / samples > 0.042 && tier < budgets.length - 1)) {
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
    vehicle(kind) {
      if (displays[kind]) return showroomView()
      return ensureVehicle(kind, AbortSignal.timeout(30000)).then(showroomView)
    },
    vehicleCover(kind) {
      return still('vehicle' + kind)
    },
    displayModel(kind) {
      return displays[kind]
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
