import {
  createElement,
  ArrowLeft,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  FishingRod,
  Sun,
  Sunset,
  Moon,
  Sunrise,
  HelpCircle,
  Footprints,
  TentTree,
  X,
} from 'lucide'
import {
  Angler,
  biomes,
  periods,
  skies,
  rods,
  species,
  grades,
  gradeInks,
  walkable,
  journal,
  weather,
  target,
  bank,
} from './lake.js'
import { Plaza } from '../plaza.js'
import { clearInput } from '../input.js'
import { gait } from '../balance.js'
import { sound } from '../effects.js'
import './camp.css'
const { PI, sin, cos, hypot, min, max } = Math
const icon = (s) => createElement(s).outerHTML
const labels = ['Giữ để ném', 'Nhả để ném', 'Chờ cá…', 'Giật cần!', 'Giữ để thu', 'Đang kéo', 'Câu tiếp']
const pct = (n) => Math.round(n * 100) + '%'
const states = ['roam', 'aim', 'wait', 'bite', 'fight', 'caught', 'show']
const sizes = (p) => p.cm + ' cm · ' + p.kg.toLocaleString('vi-VN', { minimumFractionDigits: 2 }) + ' kg'

export function openCamp(view, pet, exit) {
  const scene = view.camp()
  scene.reset()
  let store
  try {
    store = window.localStorage
  } catch {}
  const diary = journal(store),
    { book } = diary
  const root = document.createElement('div')
  root.id = 'camp'
  document.body.append(root)
  document.body.classList.add('camping')
  document.body.classList.remove('passage')
  clearInput()
  const p = new Plaza().hero
  Object.assign(p, { x: 0, z: 8.22, a: PI })
  const l = new Angler()
  l.rod = rods[book.rod]
  const state = {
    pet,
    hero: p,
    line: l,
    orbit: 0,
    pitch: 0,
    clock: 0,
    climate: weather(0),
    modal: '',
    chosen: 0,
    spin: 0,
  }
  let closed = false,
    carry = 0,
    drag,
    clockKey = '',
    last = '',
    record = false,
    auto = false,
    finger,
    previous = false
  root.innerHTML = `
    <div class="campTop">
      <button data-act="back" aria-label="Về sảnh">${icon(ArrowLeft)}</button>
      <div class="campTitle">${icon(TentTree)}<span>Trại Hồ Thông<small id="skyName"></small></span></div>
      <button data-act="help" aria-label="Cách câu cá">${icon(HelpCircle)}</button>
    </div>
    <div class="campTools">
      <button data-act="rod">${icon(FishingRod)}<span>Đổi cần</span></button>
      <button data-act="fish">${icon(BookOpen)}<span id="campCount"></span></button>
    </div>
    <div id="castInfo"></div>
    <div id="castMeter">
      <div id="gaugeText"></div>
      <div id="strain"><b></b></div>
      <div id="retrieve"><b></b></div>
    </div>
    <button data-act="cancel">${icon(X)} Cất cần</button>
    <button id="campCast"></button>
    <div id="campCard"></div>
    <div id="campBook" hidden></div>
  `
  const find = (s) => root.querySelector(s)
  const go = find('#campCast'),
    info = find('#castInfo'),
    meter = find('#castMeter'),
    card = find('#campCard'),
    panel = find('#campBook')
  const get = (k) => find('[data-act="' + k + '"]')
  const update = (e, v) => {
    if (e.textContent !== v) e.textContent = v
  }
  const conditions = () => {
    const { period, sky } = state.climate
    const key = period + ':' + sky
    if (key === clockKey) return
    clockKey = key
    find('#skyName').innerHTML =
      icon([Sunrise, Sun, Sunset, Moon][period]) + periods[period] + ' · ' + skies[sky]
  }
  function stop() {
    if (closed) return
    closed = true
    document.body.classList.remove('camping', 'campLock', 'campPanel')
    window.removeEventListener('blur', release)
    clearInput()
    root.remove()
    exit()
  }
  function menu(type = '', id = 0) {
    if (type && l.state !== 'roam') return
    clearInput()
    drag = null
    auto = false
    previous = false
    state.modal = type
    state.chosen = id
    state.spin = 0
    panel.hidden = !type
    document.body.classList.toggle('campPanel', !!type)
    if (!type) {
      last = ''
      return
    }
    if (type === 'help') {
      panel.innerHTML = `<section class="campHelp"><button data-act="close" aria-label="Đóng">${icon(X)}</button>
      <h2>Câu cá ở Hồ Thông</h2>
      <p><b>1. Chọn chỗ.</b> Đi bằng cần ảo hoặc WASD. Vuốt để xoay góc nhìn. Bên trái là bãi đá, bên phải có đầm sen. Muốn câu ở lòng hồ, hãy đi ra đầu cầu gỗ và ném xa.</p>
      <p><b>2. Ném mồi.</b> Giữ nút câu hoặc J để lấy đà, rê ngang hoặc dùng A và D để ngắm. Nhả khi vòng vàng tới vùng muốn câu.</p>
      <p><b>3. Giật và thu dây.</b> Khi phao chìm và hiện dấu !, giữ nút câu. Nhả khi kim vào vùng vàng, rồi giữ lại. Dây đứt nếu quá căng, cá tuột nếu chùng quá lâu.</p>
      <p><b>4. Tìm cá quý.</b> Xem Sổ cá để biết nơi sống, giờ và thời tiết thuận lợi. Mỗi ngày ở hồ dài 3 phút. Kỷ lục được lưu trên trình duyệt này.</p>
      <button data-act="close" class="sunny">Đã hiểu</button></section>`
      return
    }
    const fish = type === 'fish',
      list = fish ? species : rods,
      m = list[id],
      r = book.fish[id]
    panel.innerHTML = `
      <div class="campTop"><button data-act="close" aria-label="Đóng">${icon(ArrowLeft)}</button><strong>${fish ? 'Sổ cá · ' + Object.keys(book.fish).length + '/10' : 'Bộ cần câu'}</strong>
        <span>${id + 1} / ${list.length}</span></div>
      <button class="pagePrev" data-act="prev" aria-label="Trước">${icon(ChevronLeft)}</button>
      <button class="pageNext" data-act="next" aria-label="Sau">${icon(ChevronRight)}</button>
      <section class="fieldNote">
        <small style="color:${fish ? gradeInks[m.grade] : '#20627d'}">${fish ? grades[m.grade] + ' · ' + (r ? 'Đã câu ' + r.count + ' lần' : 'Chưa câu được') : 'Cần số 0' + (id + 1)}</small>
        <h2>${m.name}</h2>
        <p>${fish ? m.areas.map((i) => biomes[i]).join(' / ') + ' · ' + periods[m.period] + ' · ' + skies[m.sky] : m.hint}</p>
        ${fish ? '<b>' + (r ? 'Kỷ lục ' + sizes(r) : 'Chiều dài ' + m.min + ' – ' + m.max + ' cm') + '</b>' : '<button class="sunny" data-act="equip">' + icon(Check) + (l.rod.id === id ? 'Đang dùng' : 'Dùng cần này') + ' · ' + m.range + ' m</button>'}
      </section>`
  }
  function cancel() {
    if (state.modal) return menu()
    l.cancel()
    auto = false
  }
  function flip(d) {
    if (!['fish', 'rod'].includes(state.modal)) return
    const n = state.modal === 'fish' ? species.length : rods.length
    menu(state.modal, (state.chosen + d + n) % n)
  }
  root.onclick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act
    if (!act) return
    sound('click')
    if (act === 'back') stop()
    else if (act === 'close' || act === 'cancel') cancel()
    else if (act === 'prev' || act === 'next') flip(act === 'prev' ? -1 : 1)
    else if (act === 'equip') {
      diary.equip(state.chosen)
      l.rod = rods[book.rod]
      menu()
    } else menu(act, act === 'rod' ? l.rod.id : 0)
  }
  function press() {
    if (state.modal || !p.on) return
    if (l.state === 'show') {
      cancel()
      return
    }
    if (l.state === 'roam' && (auto || !bank(p))) {
      auto = !auto
      return
    }
    l.down(p)
  }
  function release() {
    if (l.state === 'aim') l.loaded = l.time > 0.36
    l.up(p, state.climate)
    finger = undefined
  }
  go.onpointerdown = (e) => {
    if (finger != null) return
    e.preventDefault()
    finger = e.pointerId
    go.setPointerCapture(finger)
    go.dataset.start = e.clientX
    press()
  }
  go.onpointermove = (e) => {
    if (finger === e.pointerId && l.state === 'aim')
      l.angle = PI - max(-1.34, min(1.34, (e.clientX - Number(go.dataset.start)) * 0.009))
  }
  go.onpointerup = (e) => {
    if (e.pointerId === finger) release()
  }
  go.onpointercancel = go.onlostpointercapture = (e) => {
    if (e.pointerId !== finger) return
    if (l.state === 'aim') cancel()
    release()
  }
  window.addEventListener('blur', release)
  root.onpointerdown = (e) => {
    if (e.target.closest('button,section')) return
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      yaw: state.orbit,
      pitch: state.pitch,
      spin: state.spin,
    }
    root.setPointerCapture(e.pointerId)
  }
  root.onpointermove = (e) => {
    if (drag?.id !== e.pointerId) return
    const x = ((e.clientX - drag.x) * 4.38) / innerWidth
    if (state.modal) state.spin = drag.spin + x
    else if (l.state === 'roam') {
      state.orbit = drag.yaw - x
      state.pitch = min(5, max(-2.55, drag.pitch + ((e.clientY - drag.y) * 8) / innerHeight))
    }
  }
  root.onlostpointercapture = () => {
    drag = null
  }
  function key(code) {
    if (code === 'Escape') {
      if (state.modal || l.state !== 'roam' || auto) cancel()
      else stop()
      return true
    }
    if (state.modal) {
      if (code === 'ArrowRight') flip(1)
      if (code === 'ArrowLeft') flip(-1)
      return true
    }
    if (code === 'KeyB') menu('fish')
    else if (code === 'KeyR') menu('rod', l.rod.id)
    else if (code === 'KeyH') menu('help')
    else return false
    return true
  }
  function paint() {
    const h = l.state,
      free = h === 'roam',
      near = !auto && bank(p),
      aim = h === 'aim',
      fight = h === 'fight',
      show = h === 'show'
    conditions()
    const id = h + near + auto + (l.held ? 'hold' : '')
    if (last !== id) {
      last = id
      root.dataset.stage = h
      document.body.classList.toggle('campLock', !free)
      find('.campTools').hidden = get('help').hidden = !free
      update(find('#campCount'), 'Sổ cá ' + Object.keys(book.fish).length + '/10')
      get('cancel').hidden = free || show || h === 'stow' || h === 'miss' || h === 'caught'
      meter.hidden = !aim && !fight
      find('#retrieve').hidden = !fight
      info.hidden = show || h === 'stow' || aim || fight
      go.disabled = ['stow', 'miss', 'caught'].includes(h)
      go.innerHTML =
        icon(!near && free ? Footprints : show ? Check : FishingRod) +
        (!near && free
          ? auto
            ? 'Dừng lại'
            : 'Tới bờ'
          : fight && l.held
            ? 'Đang thu'
            : labels[states.indexOf(h)] || 'Đang thu…')
      card.hidden = !show
      if (show) {
        const { fish } = l.prize
        card.innerHTML =
          '<small style="color:' +
          gradeInks[fish.grade] +
          '">' +
          grades[fish.grade] +
          (record ? ' · Kỷ lục mới' : '') +
          '</small><strong>' +
          fish.name +
          '</strong><b>' +
          sizes(l.prize) +
          '</b>'
      }
    }
    if (free)
      update(
        info,
        near ? 'Giữ để ném · Rê ngang để ngắm' : auto ? 'Đang ra bờ hồ…' : 'Chọn chỗ dọc bờ hoặc trên cầu gỗ'
      )
    if (aim || fight) {
      const mark = aim ? target(p, l.angle, l.power, l.rod) : l.mark
      const k = fight ? l.strain : l.power
      const warn = k > 0.72
      update(
        find('#gaugeText'),
        aim
          ? mark
            ? biomes[mark.area] + ' · ' + mark.span.toFixed(1) + ' m'
            : 'Vướng bờ hoặc đá · Đổi hướng'
          : (warn ? 'Nhả tay!' : l.slack ? 'Thu ngay!' : l.pull > 0.29 ? 'Cá đang vùng' : 'Giữ để thu') +
              ' · ' +
              pct(l.progress)
      )
      find('#strain b').style.left = pct(k)
      find('#retrieve b').style.width = pct(l.progress)
      meter.classList.toggle('danger', fight && (warn || l.slack > 0))
    } else if (h === 'wait')
      update(info, l.time < 1.43 ? 'Đang thả mồi' : biomes[l.mark.area] + ' · Chờ phao chìm')
    else if (h === 'bite') update(info, '!  Cá cắn câu')
    else if (h === 'miss') update(info, l.note)
    else if (h === 'caught') update(info, 'Câu được rồi!')
  }
  function move(k, dt) {
    const free = l.state === 'roam'
    if (k.x || k.z) auto = false
    let x = k.x * cos(state.orbit) + k.z * sin(state.orbit),
      z = k.z * cos(state.orbit) - k.x * sin(state.orbit)
    if (auto) {
      if (Math.abs(p.x) < 1.45 ? p.z <= -5.98 : bank(p)) {
        auto = false
        x = z = 0
      } else {
        x = 0
        z = -1
      }
    }
    if (!free) {
      x = z = p.vx = p.vz = 0
      if (l.state === 'aim') l.angle = max(PI - 1.35, min(PI + 1.35, l.angle - dt * k.x * 1.62))
    }
    const u = hypot(x, z),
      speed = (k.sprint || k.dash ? 9.25 : 6.37) / max(1, u)
    const f = 1 - Math.exp(-dt * 16)
    p.vx += (x * speed - p.vx) * f
    p.vz += (z * speed - p.vz) * f
    const ox = p.x,
      oz = p.z
    if (walkable(ox + p.vx * dt, oz)) p.x += p.vx * dt
    if (walkable(p.x, oz + p.vz * dt)) p.z += p.vz * dt
    else if (auto) {
      // Steer round the canvas and the firepit along the near side.
      let dx = ox < 0 ? 1 : -1
      if (walkable(ox + dx * dt * speed, oz)) p.x += dx * dt * speed
      else auto = false
    }
    p.sprinting = k.sprint || k.dash
    const a = free ? (u > 0.032 ? Math.atan2(x, z) : p.a) : l.state === 'show' ? state.orbit : l.angle
    const turn = l.state === 'show' ? 1 - Math.exp(-dt * 7.5) : f
    p.a += Math.atan2(sin(a - p.a), cos(a - p.a)) * turn
    if (k.jump && free && p.on && !p.cool) {
      p.vy = 7.2
      p.on = false
      p.cool = 0.96
      sound('jump')
    }
    p.cool = max(0, (p.cool || 0) - dt)
    p.vy -= dt * 21
    p.y = max(0, p.y + p.vy * dt)
    if (p.y === 0) {
      p.on = true
      p.vy = 0
    }
    gait(p, p.x - ox, p.z - oz, dt, 1.092)
  }
  function step(input, t, elapsed) {
    if (closed) return
    if (!state.modal) {
      if (input.hit && !previous) press()
      if (!input.hit && previous) release()
      previous = input.hit
      carry += elapsed
      const dt = 1 / 90
      while (carry >= dt) {
        state.clock += dt
        state.climate = weather(state.clock)
        move(input, dt)
        const h = l.state
        l.tick(dt)
        carry -= dt
        if (h !== l.state) {
          if (l.state === 'bite') sound('bite')
          if (l.state === 'miss') sound('miss')
          if (l.state === 'caught') {
            record = diary.land(l.prize)
            sound('goal')
          }
        }
      }
      paint()
    }
    scene.draw(state, t, elapsed)
  }
  paint()
  return { step, key }
}
