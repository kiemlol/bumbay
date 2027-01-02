import * as T from 'three'
import { lightDrivers, rideHeight, sky } from './world.js'

// Reuse the racing skeletons and animation clips, without advancing the race.
export function createGallery(renderer, racers, leave) {
  const $ = (id) => document.getElementById(id)
  const bay = window.frameElement.bay
  const order = bay.owned
  const labels = bay.vehicles
  const stage = new T.Scene(),
    display = new T.Group()
  const camera = new T.PerspectiveCamera(35, 1, 0.05, 300)
  const dome = sky.clone()
  dome.rotation.y += 1.64
  lightDrivers(stage)
  stage.add(dome, display)
  // Concentric lacquer bands and a circular wood deck.
  for (const [radius, height, y, color] of [
    [3.36, 0.44, -0.38, 0x211a32],
    [3.34, 0.154, -0.147, 0xb12a29],
    [3.35, 0.033, -0.177, 0xffc850],
    [3.31, 0.09, -0.052, 0x351f32],
    [3.17, 0.016, 0, 0xffc455],
    [3.12, 0.016, 0.003, 0x883a29],
    [3.06, 0.016, 0.006, 0xf1af6c],
    [2.93, 0.012, 0.011, 0xb86b4e],
    [2.9, 0.012, 0.014, 0xe69a62],
  ]) {
    let m = new T.Mesh(
      new T.CylinderGeometry(radius, radius, height, 128),
      new T.MeshBasicMaterial({ color })
    )
    m.position.y = y
    stage.add(m)
  }
  let shadow = new T.Mesh(
    new T.CircleGeometry(1, 48),
    new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.24,
      color: 0x2a1634,
      depthWrite: false,
    })
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.027
  display.add(shadow)
  let index = 0,
    pet,
    phase = 0,
    playing = true,
    ridden = true,
    angle = 2.48,
    tilt = 0.245,
    drag = null
  function restore() {
    if (!pet) return
    display.remove(pet.frame)
    pet.pilot.visible = true
    if (pet.kind === racers[0].kind) racers[0].body.add(pet.frame)
    pet = null
  }
  function pick(n) {
    restore()
    index = (n + order.length) % order.length
    const kind = order[index]
    pet = { kind, ...bay.driver(0, kind) }
    display.add(pet.frame)
    pet.pilot.visible = ridden
    pet.gesture()
    shadow.scale.set(pet.car ? 0.9 : 0.57, 1.44, 1)
    $('number').textContent =
      String(index + 1).padStart(2, '0') + ' / ' + String(order.length).padStart(2, '0')
    $('species').textContent = labels[kind].toUpperCase()
    $('equipPet').textContent = kind === racers[0].kind ? 'ĐANG DÙNG' : 'CHỌN XE'
    phase = 0.125
  }
  function close(chosen) {
    restore()
    drag = null
    document.body.classList.remove('view-pets')
    $('stable').hidden = true
    leave(chosen)
  }
  function tick(dt) {
    if (!pet) return
    if (playing) phase += dt * 0.65
    display.rotation.y = angle
    pet.pose(phase, 0, 0, 0, 0.46 * Math.sin(phase))
    camera.aspect = innerWidth / innerHeight
    const dist = Math.max(ridden ? 3.94 : 3.1, 4.05 / camera.aspect) * 1.72
    const target = pet.car ? 0.66 : ridden ? 1.05 : 0.71
    camera.position.set(0, target + Math.sin(tilt) * dist, Math.cos(tilt) * dist)
    camera.lookAt(0, target, 0)
    camera.updateProjectionMatrix()
    dome.position.copy(camera.position)
    renderer.render(stage, camera)
  }
  $('prevPet').onclick = () => pick(index - 1)
  $('nextPet').onclick = () => pick(index + 1)
  $('exitPet').onclick = () => close()
  $('equipPet').onclick = () => close(racers.find((r) => r.kind === pet.kind))
  $('playPet').onclick = () => {
    playing = !playing
    $('playPet').textContent = playing ? 'TẠM DỪNG' : 'PHÁT'
  }
  $('riderPet').onclick = () => {
    ridden = !ridden
    pet.pilot.visible = ridden
    $('riderPet').textContent = ridden ? 'ẨN TÀI XẾ' : 'HIỆN TÀI XẾ'
  }
  const pad = $('turntable')
  pad.onpointerdown = (e) => {
    pad.setPointerCapture(e.pointerId)
    drag = [e.clientX, e.clientY, angle, tilt]
  }
  pad.onpointermove = (e) => {
    if (!drag) return
    $('turnHint').hidden = true
    angle = drag[2] + ((e.clientX - drag[0]) * Math.PI * 2) / Math.min(850, innerWidth)
    tilt = T.MathUtils.clamp(drag[3] + (e.clientY - drag[1]) * 0.004, 0.04, 0.66)
  }
  pad.onlostpointercapture = () => {
    drag = null
  }
  return {
    tick,
    open() {
      dome.material = sky.material
      $('stable').hidden = false
      document.body.classList.add('view-pets')
      pick(order.indexOf(racers[0].kind))
    },
    key(k) {
      if (k === 'ArrowRight' || k === 'KeyD') pick(index + 1)
      if (k === 'ArrowLeft' || k === 'KeyA') pick(index - 1)
      if (k === 'Space') $('playPet').click()
      if (k === 'Escape') close()
    },
  }
}
