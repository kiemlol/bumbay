import {
  createElement,
  CarFront,
  ShoppingCart,
  DoorOpen,
  CircleDollarSign,
  Check,
  KeyRound,
  X,
  Rotate3d,
  ChevronLeft,
  ChevronRight,
  Gauge,
  UsersRound,
  ArrowLeft,
  RefreshCw,
} from 'lucide'
import { clearInput } from '../input.js'
import { sound } from '../effects.js'
import { indoorActions } from '../indoor.js'
import { gait, ramp } from '../balance.js'
import { carPrices } from '../fleet.js'
import { garageModels, isCar } from '../scooter.js'
import { gate, stands, nearest, collide, route, distance } from './plan.js'
import './visit.css'

const icons = new Map()
function icon(shape) {
  if (!icons.has(shape)) icons.set(shape, createElement(shape).outerHTML)
  return icons.get(shape)
}
const cost = (n) => n.toLocaleString('vi-VN') + ' xu'
const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const { PI, sin, cos, atan2 } = Math
const delta = (a) => atan2(sin(a), cos(a))
const finishes = [
  'Trắng ngọc',
  'Đỏ mận',
  'Đen đỏ',
  'Xanh chanh',
  'Tím thạch anh',
  'Xanh ngọc',
  'Cam nắng',
  'Hải lam',
  'San hô',
]
const types = ['Tay ga', 'Xe số', 'Côn tay', 'Côn tay', 'Xe đua', 'Mui trần', 'Địa hình']
const button = (action, label, glyph, css = '') =>
  `<button data-motor="${action}" class="${css}">${icon(glyph)}${label}</button>`
const round = (action, label, glyph) =>
  `<button data-motor="${action}" class="mcRound" title="${label}" aria-label="${label}">${icon(glyph)}</button>`

export function openGallery(scene, pet, phone, exit, prefer) {
  const root = document.createElement('section')
  root.id = 'motorClub'
  root.innerHTML = `
   <header><strong>${icon(CarFront)} Gara Vịnh Bông</strong>
   <span class="mcCoins">${icon(CircleDollarSign)}<b>…</b></span>${round('exit', 'Rời gara', DoorOpen)}</header>
   <button class="mcMarker" data-motor="view" hidden></button>
   <div class="mcInfo" role="status"></div>
   <aside class="mcOffer" aria-label="Thông tin xe" hidden></aside>
   <div class="mcTurn" hidden>${round('left', 'Xoay trái', ChevronLeft)}<span>${icon(Rotate3d)}Kéo để xoay</span>${round('right', 'Xoay phải', ChevronRight)}</div>
   <div class="mcReveal" hidden></div>`
  document.body.append(root)
  const get = (selector) => root.querySelector(selector)
  const info = get('.mcInfo'),
    offer = get('.mcOffer'),
    marker = get('.mcMarker'),
    turn = get('.mcTurn'),
    reveal = get('.mcReveal')
  const head = get('header'),
    coins = get('.mcCoins b')
  const actions = indoorActions({
    phone: phone.state,
    collide,
    zone: () => 'garage',
    yaw: () => view.yaw,
    roaming: () => !closed && !leaving && !view.stand && entry >= 1,
    cancel: () => {
      path = []
      destination = null
      tell('')
    },
  })
  const hero = Object.assign(actions.hero, { z: 17.25, a: PI })
  const view = {
    yaw: 0,
    pitch: 0.436,
    door: 1,
    stand: null,
    kind: 0,
    spin: 0,
    tilt: 0.235,
    side: 0,
    bottom: 0,
  }
  const sizes = new ResizeObserver(measure)
  sizes.observe(offer)
  function measure() {
    if (!view.stand) return
    if (reward) {
      view.side = view.bottom = 0
      return
    }
    const wide = innerWidth >= innerHeight * 1.1
    view.side = wide ? offer.offsetWidth + 22 : 0
    view.bottom = wide ? 0 : offer.offsetHeight + 24
    root.style.setProperty('--offer-height', offer.offsetHeight + 'px')
  }
  let inventory = phone.cachedFleet(),
    connected = false,
    syncing = false,
    buying = false,
    confirm = false
  let closed = false,
    leaving = false,
    delivery,
    entry = 0,
    leavingTime = 0,
    reward = 0,
    drag,
    near,
    destination,
    path = [],
    orbit = 0
  let hint = '',
    expiry = 0,
    clock = 0
  scene.reset(pet)
  document.body.classList.remove('passage')
  document.body.classList.add('inMotors')
  clearInput()
  const owns = (id) => inventory?.owned.includes(id)
  const firstKind = (p) => p.kinds.find((k) => carPrices[k] && !owns(k)) ?? p.kinds[0]
  function tell(msg, seconds = 2.6) {
    expiry = clock + seconds
    hint = info.textContent = msg
  }
  function drawOffer() {
    coins.textContent = inventory ? cost(inventory.coins) : '…'
    if (!view.stand) return
    const id = view.kind,
      model = garageModels[id],
      price = carPrices[id]
    const owned = owns(id)
    const pair = view.stand.kinds
    const paints = pair
      .map(
        (k) =>
          `<button style="--paint:${garageModels[k].paint}" data-motor="paint" data-kind="${k}" aria-pressed="${id === k}" ${confirm || pair.length === 1 ? 'disabled' : ''}><i></i>${finishes[k]}</button>`
      )
      .join('')
    let controls = '',
      note = ''
    if (!connected) {
      controls = syncing
        ? '<b>Đang kiểm tra kho xe…</b>'
        : button('reload', 'Kiểm tra lại', RefreshCw, 'mcBuy')
      if (!syncing) note = 'Chưa đồng bộ được kho xe.'
    } else if (confirm) {
      controls =
        button('cancel', 'Hủy', ArrowLeft) +
        button('confirm', buying ? 'Đang mua…' : 'Xác nhận', Check, 'mcBuy')
      note = `Mua với ${cost(price)} · Còn ${cost(inventory.coins - price)}`
    } else if (owned) {
      controls = button('drive', 'Lái ra phố', KeyRound, 'mcBuy')
      note = 'Đã có trong Túi đồ và Nhà xe'
    } else if (price <= inventory.coins) {
      controls = button('buy', 'Mua xe · ' + cost(price), ShoppingCart, 'mcBuy')
      note = 'Dùng xu của gara'
    } else {
      controls = `<b>${cost(price)}</b>`
      note = 'Còn thiếu ' + cost(price - inventory.coins)
    }
    offer.innerHTML = `<div class="mcHead">
      <div><small>${types[model.base ?? id]} · ${String(stands.indexOf(view.stand) + 1).padStart(2, '0')}</small>
      <h2>${model.name}</h2></div>
      ${round('back', 'Quay lại sảnh', X)}
     </div>
     <div class="mcStats"><span>${icon(UsersRound)}${isCar(id) ? 1 : 2} chỗ</span>
     <span>${icon(Gauge)}76 km/h</span>${owned ? '<span class="mcOwned">' + icon(Check) + 'Đã có</span>' : ''}</div>
     <div class="mcPaint">${paints}</div>
     <small role="status">${note}</small>
     <div class="mcActions">${controls}</div>`
    if (buying) offer.querySelectorAll('button').forEach((b) => (b.disabled = true))
    measure()
  }
  async function sync() {
    if (syncing || buying || closed) return
    syncing = true
    drawOffer()
    try {
      inventory = await phone.fleet()
      connected = true
      near = undefined
    } catch {
      connected = false
    }
    syncing = false
    if (!closed) drawOffer()
  }
  function show(p) {
    if (!p || leaving || view.stand || entry < 1) return
    clearInput()
    path = []
    destination = null
    drag = null
    hero.a = atan2(p.x - hero.x, p.z - hero.z)
    const heading = p === stands[0] ? 0 : atan2(-p.x, -p.z)
    view.stand = p
    view.spin = heading + (isCar(p.kinds[0]) ? 0.91 : 1.19)
    view.tilt = isCar(p.kinds[0]) ? 0.251 : 0.152
    view.kind = firstKind(p)
    turn.hidden = offer.hidden = false
    marker.hidden = true
    head.classList.add('examining')
    document.body.classList.add('inspectingMotor')
    tell('')
    drawOffer()
    sound('click')
  }
  function back() {
    if (buying) return
    if (confirm) {
      confirm = false
      drawOffer()
      return
    }
    if (reward) {
      conclude()
      return
    }
    view.stand = null
    offer.hidden = turn.hidden = true
    head.classList.remove('examining')
    document.body.classList.remove('inspectingMotor')
    drag = null
    clearInput()
  }
  function conclude() {
    reward = 0
    reveal.hidden = true
    reveal.replaceChildren()
    offer.hidden = turn.hidden = false
    head.hidden = false
    drawOffer()
  }
  async function buy() {
    const kind = view.kind
    if (!connected || !confirm || buying || owns(kind) || !(carPrices[kind] <= inventory.coins)) return
    buying = true
    drawOffer()
    try {
      inventory = await phone.fleet(kind, inventory.me)
      if (!owns(kind)) throw Error('Chưa nhận xe')
      if (closed) return
      prefer(kind)
      reward = 0.001
      measure()
      reveal.hidden = false
      head.hidden = offer.hidden = turn.hidden = true
      reveal.innerHTML = `<div aria-hidden="true">${Array.from({ length: 28 }, (_, i) => `<i style="--x:${(i * 79) % 100}%;--d:${(i % 7) * 0.081}s;--a:${i * 29}deg"></i>`).join('')}</div><strong>Đã nhận xe!</strong><span>${garageModels[kind].name}</span>`
      sound('goal')
    } catch {
      connected = false
      if (!closed) tell('Chưa xác nhận được giao dịch. Hãy kiểm tra lại kho xe.')
    } finally {
      confirm = buying = false
      if (!closed && !reward) drawOffer()
    }
  }
  function finish() {
    if (closed) return
    closed = true
    root.remove()
    sizes.disconnect()
    window.removeEventListener('resize', measure)
    document.body.classList.remove('inMotors', 'inspectingMotor')
    clearInput()
    exit(delivery)
  }
  function leave(kind) {
    if (leaving || buying || closed || entry < 1) return
    if (view.stand) back()
    delivery = kind
    leaving = true
    path = route(hero, gate)
    destination = gate
    orbit = PI
    view.pitch = 0.234
    clearInput()
    marker.hidden = head.hidden = true
    document.body.classList.add('inspectingMotor')
    tell(kind != null ? 'Đang đưa xe ra phố…' : 'Đang ra cửa…', 12)
  }
  function visit(p) {
    if (!p || leaving || entry < 1 || view.stand) return
    if (p === gate) return leave()
    const vehicle = stands.includes(p)
    if (vehicle && distance(p, hero) - p.r < 3.23) return show(p)
    destination = vehicle ? p : null
    path = route(hero, p)
    if (path.length && vehicle) tell('Đang đến ' + garageModels[p.kinds[0]].name + '…', 5)
    else tell('')
  }
  function act(b) {
    if (buying || leaving || closed || !b || b.disabled) return
    const action = b.dataset.motor
    if (action === 'exit') leave()
    else if (action === 'view') show(near)
    else if (view.stand) {
      if (action === 'back' || action === 'cancel') back()
      else if (action === 'buy' && connected && !owns(view.kind)) {
        confirm = true
        drawOffer()
        sound('click')
      } else if (action === 'confirm') buy()
      else if (action === 'drive' && owns(view.kind)) leave(view.kind)
      else if (action === 'reload') sync()
      else if (action === 'paint' && !confirm) {
        view.kind = +b.dataset.kind
        sound('click')
        drawOffer()
      } else if (action === 'left' || action === 'right') view.spin += action === 'left' ? -0.69 : 0.69
    }
  }
  root.onclick = (e) => act(e.target.closest('button'))
  root.onpointerdown = (e) => {
    if (buying || leaving || drag) return
    if (reward) {
      if (reward > 0.32) conclude()
      return
    }
    if (e.target.closest('button,aside,header')) return
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      spin: view.spin,
      orbit,
      pitch: view.pitch,
      tilt: view.tilt,
    }
    root.setPointerCapture(e.pointerId)
  }
  root.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (Math.hypot(dx, dy) < 6 && !drag.moved) return
    drag.moved = true
    if (view.stand) {
      view.spin = drag.spin + (dx * 5.57) / Math.max(230, innerWidth - view.side)
      view.tilt = clamp(drag.tilt + dy * 0.004, 0.055, 0.68)
    } else {
      orbit = drag.orbit - (dx * 5.5) / Math.max(450, innerWidth)
      view.pitch = clamp(drag.pitch + dy * 0.004, -0.17, 1.47)
    }
  }
  root.onpointerup = (e) => {
    if (e.pointerId !== drag?.id) return
    if (!drag.moved && !view.stand) visit(scene.hit(e.clientX, e.clientY))
    drag = null
  }
  root.onpointercancel = root.onlostpointercapture = (e) => {
    if (e.pointerId === drag?.id) drag = null
  }
  function key(code) {
    if (leaving || buying) return true
    if (code === 'Escape') {
      if (view.stand) back()
      else leave()
      return true
    }
    if (reward) {
      conclude()
      return true
    }
    if (view.stand) {
      if (code === 'ArrowLeft' || code === 'ArrowRight') view.spin += code === 'ArrowLeft' ? -0.6 : 0.6
      return code !== 'Tab' && code !== 'Enter' && code !== 'Space'
    }
    if (code === 'KeyE') {
      show(near)
      return true
    }
    return false
  }
  function updateMarker() {
    const p = nearest(hero)
    if (!p || view.stand || leaving || entry < 1 || destination) {
      marker.hidden = true
      near = null
      return
    }
    const id = firstKind(p)
    if (near !== p || marker.dataset.kind !== String(id)) {
      near = p
      marker.dataset.kind = String(id)
      marker.innerHTML =
        icon(owns(id) ? CarFront : ShoppingCart) +
        '<span>' +
        garageModels[id].name +
        '<small>' +
        (owns(id) ? 'Xem xe' : cost(carPrices[id])) +
        '</small></span>'
      marker.setAttribute('aria-label', 'Xem xe ' + garageModels[id].name)
    }
    const at = scene.project(p)
    const fallback =
      innerHeight - Math.max(123, innerWidth <= innerHeight ? innerHeight * 0.265 : innerHeight * 0.32)
    const edge = at && at.x > 90 && at.x < innerWidth - 90 && at.y > 99 && at.y < fallback
    marker.hidden = false
    marker.style.left = (edge ? at.x : innerWidth / 2) + 'px'
    marker.style.top = (edge ? at.y : fallback) + 'px'
  }
  function step(input, time, dt) {
    if (hero.balloon) input = { x: 0, z: 0 }
    clock += dt
    if (hint && clock > expiry) tell('')
    const x0 = hero.x,
      z0 = hero.z
    if (entry < 1) {
      entry = Math.min(1, entry + dt)
      hero.z = 17.25 - 4.75 * ramp(entry)
      view.door = 1 - ramp(entry, 0.33, 0.97)
      if (entry === 1 && !leaving) tell('Chạm vào xe để đến xem', 3.8)
    } else if (!view.stand) {
      if (leaving && !path.length) {
        leavingTime += dt
        view.door = ramp(leavingTime, 0, 0.46)
        hero.a = 0
        hero.x = 0
        hero.z = gate.z + 3.35 * ramp(leavingTime, 0.22, 1.15)
        if (leavingTime >= 1.14) return finish()
      } else {
        if (!leaving && (input.x || input.z || input.jump)) {
          path = []
          destination = null
          tell('')
        }

        let x = input.x * cos(view.yaw) + input.z * sin(view.yaw),
          z = input.z * cos(view.yaw) - input.x * sin(view.yaw)
        hero.sprinting = !!(input.sprint || input.dash || path.length)
        let speed = hero.sprinting ? 9 : 6.4
        if (path.length) {
          const p = path[0]
          x = p.x - hero.x
          z = p.z - hero.z
          const d = distance(p, hero)
          const amount = Math.min(1, ((leaving ? 12 : 9) * dt) / (d || 1))
          hero.x += x * amount
          hero.z += z * amount
          if (amount === 1) path.shift()
          if (!path.length && destination && !leaving) show(destination)
        } else {
          const move = (speed * dt) / Math.max(1, Math.hypot(x, z))
          hero.x += x * move
          hero.z += z * move
        }
        collide(hero)
        if (!view.stand && !hero.punch && !hero.flip && Math.hypot(x, z) > 0.001)
          hero.a = delta(hero.a + delta(atan2(x, z) - hero.a) * (1 - Math.exp(-17 * dt)))
        if (!leaving && hero.z >= 15.39 && Math.abs(hero.x) < 1.7 && z > 0.05) leave()
      }
    }
    actions.animate(input, dt, x0, z0, !!path.length)
    const interval = Math.max(0.001, dt)
    hero.vx = (hero.x - x0) / interval
    hero.vz = (hero.z - z0) / interval
    gait(hero, hero.x - x0, hero.z - z0, interval, 1.118)
    view.yaw = delta(view.yaw + delta(orbit - view.yaw) * (1 - Math.exp(-17 * dt)))
    if (reward) {
      reward += dt
      view.spin += dt * 2.55 * (1 - ramp(reward, 0.2, 1.9))
      if (reward > 2.15) conclude()
    }
    scene.render(pet, hero, view, phone.state, time, dt)
    updateMarker()
  }
  window.addEventListener('resize', measure)
  return Object.assign(actions, {
    step,
    key,
    arrive: sync,
    stop: finish,
    depart: () => leave(),
    setPet(id) {
      pet = id
      scene.reset(id)
    },
    redraw: (t) => scene.render(pet, hero, view, phone.state, t, 0),
  })
}
