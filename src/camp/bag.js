import {
  createElement,
  Backpack,
  CarFront,
  Fish,
  FishingRod,
  X,
  Check,
  PackageOpen,
  Trophy,
  Rotate3d,
  ChevronLeft,
  ChevronRight,
  Hand,
  Ruler,
  Weight,
  Waves,
  Sparkles,
} from 'lucide'
import { rods, gradeInks, grades } from './lake.js'
import { clearInput } from '../input.js'
import { sound } from '../effects.js'
import './bag.css'

const icon = (name) => createElement(name).outerHTML
const decimal = (n, places = 0) =>
  n.toLocaleString('vi-VN', { minimumFractionDigits: places, maximumFractionDigits: 2 })
const pageSize = 4

export function createBag(bag, studio, openFleet) {
  const dock = document.createElement('div')
  dock.id = 'bagDock'
  dock.hidden = true
  dock.innerHTML = `
    <button id="bagButton" aria-label="Túi đồ" title="Túi đồ · I">${icon(Backpack)}<span>Túi đồ</span></button>
    <button id="putAway" title="Cất · X" hidden>${icon(PackageOpen)}<span></span></button>`
  document.body.append(dock)
  const button = dock.querySelector('#bagButton')
  const put = dock.querySelector('#putAway')
  const panel = document.createElement('section')
  panel.id = 'bagPanel'
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-modal', 'true')
  panel.setAttribute('aria-label', 'Túi đồ')
  panel.hidden = true
  document.body.append(panel)
  panel.innerHTML = `
    <div class="bagBubbles" aria-hidden="true">${Array.from({ length: 27 }, (_, i) => '<i style="left:' + ((17 + i * 37) % 101) + '%;top:' + ((i * 63 + 7) % 97) + '%;width:' + (4 + ((i * 13) % 18)) + 'px"></i>').join('')}</div>
    <div class="bagShell">
      <header><h1>${icon(Backpack)}Túi đồ</h1>
        <nav aria-label="Ngăn túi">
          <button data-pocket="rod">${icon(FishingRod)}Cần câu <b>${rods.length}</b></button>
          <button data-pocket="fish">${icon(Fish)}Cá đã câu <b id="bagCount"></b></button>
          <button data-pocket="vehicles">${icon(CarFront)}Xe</button>
        </nav>
        <button class="bagClose" aria-label="Đóng túi đồ">${icon(X)}</button>
      </header>
      <div class="bagInspect">
        <div class="bagStage"><span>${icon(Rotate3d)}Kéo để xoay</span></div>
        <section class="bagDetails" aria-live="polite"></section>
      </div>
      <div class="bagContents">
        <div class="bagSlots"></div>
        <div class="bagPages">
          <button aria-label="Trang trước">${icon(ChevronLeft)}</button><span></span>
          <button aria-label="Trang sau">${icon(ChevronRight)}</button>
        </div>
      </div>
      <div class="bagFleet" hidden></div>
      <div class="bagEmpty" hidden>
        <div>${icon(Waves)}${icon(FishingRod)}</div>
        <h2>Chưa có cá trong túi</h2>
        <p>Cầm cần, đến bờ nước rồi chọn <b>Câu cá</b>. Mỗi con câu được sẽ nằm ở đây.</p>
        <button class="bagYellow">${icon(FishingRod)}Chọn cần</button>
      </div>
    </div>`
  const el = (key) => panel.querySelector(key)
  const stage = el('.bagStage'),
    slots = el('.bagSlots'),
    details = el('.bagDetails'),
    pages = el('.bagPages')
  const tabs = [...panel.querySelectorAll('[data-pocket]')]
  const empty = el('.bagEmpty')
  const arrows = pages.querySelectorAll('button')
  const vehicles = el('.bagFleet')
  let closeFleet
  let rod = true,
    selected = 0,
    spin = 0,
    drag,
    lastHeld,
    clock = 0,
    rect,
    width,
    height
  const count = () => (rod ? rods.length : bag.catches.length)
  const get = (i) => (rod ? rods[i] : bag.catches[bag.catches.length - 1 - i])
  const inHand = (item) => (rod ? item === bag.held?.rod : item === bag.held?.prize)
  function sync(visible) {
    if (dock.hidden === visible) {
      dock.hidden = !visible
      button.disabled = !visible
      document.querySelector('#phoneOpen').disabled = !visible
    }
    if (bag.held === lastHeld) return
    lastHeld = bag.held
    put.hidden = !lastHeld
    if (lastHeld) put.querySelector('span').textContent = lastHeld.rod ? 'Cất cần' : 'Cất cá'
  }
  function paint() {
    spin = 0
    drag = null
    rect = null
    el('#bagCount').textContent = bag.catches.length
    tabs.forEach((t, i) => t.setAttribute('aria-pressed', String(i === (rod ? 0 : 1))))
    const n = count()
    empty.hidden = n > 0
    el('.bagContents').hidden = el('.bagInspect').hidden = !n
    if (!n) {
      if (bag.refresh) {
        empty.querySelector('h2').textContent = bag.failed ? 'Chưa đồng bộ được Sổ cá' : 'Chưa có cá online'
        empty.querySelector('p').textContent = bag.failed
          ? 'Hãy kiểm tra mạng rồi mở lại túi.'
          : 'Cá mới sẽ lưu theo tài khoản. Sổ cũ vẫn được giữ trên thiết bị.'
      }
      return
    }
    const item = get(selected)
    const page = Math.floor(selected / pageSize)
    pages.hidden = n <= pageSize
    pages.querySelector('span').textContent = page + 1 + ' / ' + Math.ceil(n / pageSize)
    arrows[0].disabled = !page
    arrows[1].disabled = (page + 1) * pageSize >= n
    let cards = ''
    for (let i = page * pageSize; i < Math.min(n, (page + 1) * pageSize); i++) {
      const entry = get(i),
        m = rod ? entry : entry.fish
      cards += `<button class="bagSlot" data-slot="${i}" aria-pressed="${i === selected}"
          aria-label="${m.name}${rod ? '' : ', ' + entry.cm + ' cm, ' + decimal(entry.kg, 2) + ' kg'}">
        <img draggable="false" src="${studio().icon(rod, m.id)}" alt="">
        <span>${m.name}</span><small>${rod ? 'Tầm ' + decimal(m.range) + ' m' : entry.cm + ' cm'}</small>
        ${inHand(entry) ? '<i>' + icon(Check) + '</i>' : ''}
      </button>`
    }
    slots.innerHTML = cards
    const m = rod ? item : item.fish
    const best = !rod && item.cm === bag.book.fish[m.id]?.cm
    details.innerHTML = `
      <div><small style="color:${rod ? '#096473' : gradeInks[m.grade]}">
        ${rod ? icon(FishingRod) + 'Tầm ném ' + decimal(m.range) + ' m' : grades[m.grade] + (best ? ' · ' + icon(Trophy) + 'Kỷ lục' : '')}
      </small>
      <h2>${m.name}</h2>
      <p>${rod ? m.hint : icon(Ruler) + item.cm + ' cm　' + icon(Weight) + decimal(item.kg, 2) + ' kg'}</p></div>
      <button id="bagUse" class="bagYellow">${inHand(item) ? icon(PackageOpen) + 'Cất' : rod ? icon(Hand) + 'Cầm cần' : icon(Sparkles) + 'Khoe'}</button>`
  }
  function leaveVehicles() {
    closeFleet?.()
    closeFleet = undefined
    vehicles.hidden = true
    panel.classList.remove('hasFleet')
  }
  function showVehicles() {
    if (closeFleet) return
    tabs.forEach((t) => t.setAttribute('aria-pressed', t.dataset.pocket === 'vehicles'))
    empty.hidden = el('.bagContents').hidden = el('.bagInspect').hidden = true
    panel.classList.add('hasFleet')
    vehicles.hidden = false
    closeFleet = openFleet(vehicles, 'bag')
  }
  function pocket(isRod) {
    leaveVehicles()
    rod = isRod
    selected = rod
      ? bag.book.rod
      : bag.held?.prize
        ? bag.catches.length - 1 - bag.catches.indexOf(bag.held.prize)
        : 0
    paint()
  }
  if (bag.refresh)
    bag.changed = () => {
      if (panel.hidden || closeFleet) return
      el('#bagCount').textContent = bag.catches.length
      if (!rod) paint()
    }
  function open() {
    if (dock.hidden || !panel.hidden) return
    clearInput()
    sound('click')
    panel.hidden = false
    document.body.classList.add('inBag')
    pocket(!bag.held?.prize)
    bag.refresh?.()
  }
  function close() {
    leaveVehicles()
    clearInput()
    panel.hidden = true
    document.body.classList.remove('inBag')
    sync(true)
    drag = null
  }
  function take() {
    const item = get(selected)
    if (!item) return
    if (inHand(item)) bag.putAway()
    else if (rod) bag.equip(item.id)
    else bag.show(item)
    sound('click')
    close()
  }
  function stow() {
    bag.putAway()
    sound('click')
    sync(true)
  }
  button.onclick = open
  put.onclick = stow
  el('.bagClose').onclick = close
  tabs.forEach((tab, i) => (tab.onclick = () => (i === 2 ? showVehicles() : pocket(i === 0))))
  empty.querySelector('button').onclick = () => pocket(true)
  details.onclick = (e) => {
    if (e.target.closest('button')) take()
  }
  function choose(i) {
    if (i < 0 || i >= count()) return
    selected = i
    paint()
  }
  slots.onclick = (e) => {
    const target = e.target.closest('[data-slot]')
    if (target) choose(Number(target.dataset.slot))
  }
  arrows.forEach(
    (a, i) => (a.onclick = () => choose((Math.floor(selected / pageSize) + 2 * i - 1) * pageSize))
  )
  stage.onpointerdown = (e) => {
    drag = { x: e.clientX, spin, id: e.pointerId }
    stage.setPointerCapture(e.pointerId)
  }
  stage.onpointermove = (e) => {
    if (drag?.id === e.pointerId) spin = drag.spin + ((e.clientX - drag.x) * 5.6) / stage.clientWidth
  }
  stage.onlostpointercapture = () => {
    drag = null
  }
  return {
    sync,
    close,
    get active() {
      return !panel.hidden
    },
    key(code) {
      if (!panel.hidden) {
        if (code === 'Escape' || code === 'KeyI') close()
        else if (closeFleet) return false
        else if (code === 'ArrowRight' || code === 'ArrowLeft')
          choose(selected + (code === 'ArrowRight' ? 1 : -1))
        else if (code === 'Enter' && !panel.contains(document.activeElement)) take()
        else if (code === 'Tab' || code === 'Space' || code === 'Enter') return false
        return true
      }
      if (dock.hidden) return false
      if (code === 'KeyI') open()
      else if (code === 'KeyX' && bag.held) stow()
      else return false
      return true
    },
    draw(dt) {
      if (closeFleet) return
      if (!rect || width !== innerWidth || height !== innerHeight) {
        width = innerWidth
        height = innerHeight
        rect = stage.getBoundingClientRect()
      }
      const item = get(selected)
      clock += dt
      studio().draw(rod, rod ? item?.id : item?.fish.id, spin, rect, clock)
    },
  }
}
