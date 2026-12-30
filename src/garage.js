import {
  createElement,
  CircleDollarSign,
  ChevronLeft,
  ChevronRight,
  Rotate3d,
  Check,
  Bike,
  MapPin,
  KeyRound,
  RefreshCw,
  ShoppingBag,
} from 'lucide'
import { garageModels, isCar, manta } from './scooter.js'
import { carPrices, fleetState } from './fleet.js'
import './garage.css'

const icons = new Map()
function icon(type) {
  if (!icons.has(type)) icons.set(type, createElement(type).outerHTML)
  return icons.get(type)
}
const cost = (n) => n.toLocaleString('vi-VN') + ' xu'
const sale = [...Object.keys(carPrices).map(Number), manta]
const styles = { 4: 'Xe đua', 5: 'Mui trần', 6: 'Địa hình' }

// Silhouettes printed on the three price tags. The stage above uses the
// exact same models and material finishes as the drivable cars.
function badge(kind) {
  const body = {
    4: 'M4 34 39 27 53 24 61 17 76 17 102 24 101 17 94 14 95 11 116 11 115 15 110 16 108 33 94 35 42 36Z',
    5: 'M5 32Q4 20 26 21L42 19 49 10 54 10 50 20 71 22 76 16Q111 16 115 27L113 35 8 35Z',
    6: 'M5 20 37 18 42 7 50 7 45 18 65 19 73 7 91 7 97 18 111 18 111 34 6 34Z',
  }[kind]
  return `<svg class="priceArt" aria-hidden="true" viewBox="0 0 120 48">
   <ellipse fill="#09294333" cx="60" cy="42" rx="56" ry="4"/>
   <path d="${body}" fill="${garageModels[kind].paint}" stroke="#122e45" stroke-width="3" stroke-linejoin="round"/>
   <path d="M45 30H76" stroke="#153752" stroke-width="5"/><path d="M44 26H73" stroke="#fff5df" stroke-width="3"/>
   ${kind === 6 ? '<path d="M78 10H88L93 18H72Z" fill="#c5f1ff"/><rect x="109" y="14" width="8" height="17" rx="3" fill="#153750"/>' : ''}
   ${[26, 94].map((x) => `<circle fill="#19324d" cx="${x}" cy="32" r="12"/><circle fill="#dee9e9" cx="${x}" cy="32" r="7"/><circle fill="#56728c" cx="${x}" cy="32" r="4"/>`).join('')}</svg>`
}

export function garageUI({ view, account, cached, ride, travel, companions, canDrive, atCamp }) {
  let preferred = 1
  return function open(container, mode) {
    const dealer = mode === 'dealer'
    const root = document.createElement('div')
    root.className = 'fleetView'
    root.innerHTML = `
      <div class="carStudio">
        <div class="carSurface" role="img" tabindex="0"></div>
        <button class="turn" aria-label="Xoay trái" data-turn="-1">${icon(ChevronLeft)}</button>
        <button class="turn" aria-label="Xoay phải" data-turn="1">${icon(ChevronRight)}</button>
        <span class="spinHint">${icon(Rotate3d)} Kéo để xoay</span>
        <div class="carLoading" hidden role="status">Đang đưa xe ra…</div>
      </div>
      <section class="fleetControls">
        <div class="fleetHeading"></div>
        <div class="fleetList" role="group" aria-label="${dealer ? 'Xe trưng bày' : 'Xe của bạn'}"></div>
        <div class="carActions"></div>
        <div role="status" class="fleetNote"></div>
      </section>
      <div class="salePrompt" hidden></div>`
    container.replaceChildren(root)
    const el = (s) => root.querySelector(s)
    const surface = el('.carSurface'),
      priceTags = el('.fleetList'),
      actions = el('.carActions'),
      note = el('.fleetNote'),
      loading = el('.carLoading'),
      prompt = el('.salePrompt')
    let kind = dealer ? sale[0] : preferred,
      inventory = cached?.() ?? fleetState(),
      turntable,
      request = 0,
      ready = false,
      connected = false,
      buying = false,
      syncing = false
    const owned = () => inventory.owned.includes(kind)
    const live = () => root.isConnected
    function tags() {
      priceTags.innerHTML = (dealer ? sale : inventory.owned)
        .map((i) => {
          const model = garageModels[i]
          const status = inventory.owned.includes(i) ? icon(Check) + ' Đã có' : cost(carPrices[i])
          return `<button data-opt="vehicle" data-i="${i}" aria-pressed="${kind === i}" style="--paint:${model.paint}">
          ${dealer ? badge(i) + '<b>' + model.name + '</b><small>' + status + '</small>' : '<i></i>' + model.tab}
        </button>`
        })
        .join('')
    }
    function controls() {
      const item = garageModels[kind],
        car = isCar(kind)
      tags()
      el('.fleetHeading').innerHTML =
        `<div><strong>${item.name}</strong><small>${car ? styles[kind] : 'Xe máy'} · ${car ? '1 chỗ' : '2 chỗ'}</small></div>
        ${
          dealer
            ? `<span class="balance" title="Xu thử nghiệm của gara">${icon(CircleDollarSign)}${connected ? cost(inventory.coins) : '…'}</span>`
            : canDrive()
              ? `<button data-visit>${icon(MapPin)}Đến gara</button>`
              : ''
        }`
      actions.innerHTML = ''
      note.textContent = ''
      if (!canDrive()) note.textContent = 'Về thị trấn để gọi xe hoặc đến gara.'
      else if (!owned()) {
        if (connected) {
          const price = carPrices[kind]
          actions.innerHTML = `<button class="startCar" data-buy ${!ready || price > inventory.coins ? 'disabled' : ''}>${icon(ShoppingBag)}Mua xe · ${cost(price)}</button>`
          note.textContent =
            price > inventory.coins ? 'Không đủ xu gara.' : 'Xu thử nghiệm chỉ dùng tại gara.'
        } else if (syncing) note.textContent = 'Đang kiểm tra kho xe…'
      } else if (car) {
        actions.innerHTML = `<button class="startCar" data-drive data-seat="0" ${ready ? '' : 'disabled'}>${icon(KeyRound)} Lái xe</button>`
        note.textContent = dealer ? 'Đã có trong Túi đồ và Nhà xe.' : 'Nhấn Góc nhìn khi lái để đổi camera.'
      } else if (ready) {
        const crew = companions()
        actions.innerHTML = `<div class="seatTitle">${crew[0].name} lái xe · Ai ngồi sau?</div>
        <div class="fleetSeats">${crew.map(({ name, img }, seat) => `<button data-seat="${seat}">${seat ? '<img draggable="false" alt="" src="' + img + '">' + name : icon(Bike) + 'Đi một mình'}</button>`).join('')}</div>`
      }
      if (atCamp() && owned()) note.textContent = 'Gọi xe sẽ đưa bạn về thị trấn để lái.'
      if (!connected && !syncing)
        note.innerHTML = 'Chưa đồng bộ kho xe. <button data-sync>' + icon(RefreshCw) + ' Thử lại</button>'
    }
    async function select(id) {
      kind = id
      if (!dealer) preferred = id
      const serial = ++request
      ready = false
      turntable?.dispose()
      turntable = null
      surface.setAttribute(
        'aria-label',
        garageModels[id].name + ' · Kéo ngang hoặc dùng phím mũi tên để xoay'
      )
      loading.hidden = true
      let delay
      try {
        let studio = view().vehicle(id, dealer)
        if (studio.then) {
          // Only needed for a retry after a failed startup download.
          controls()
          loading.textContent = 'Đang đưa xe ra…'
          delay = setTimeout(() => {
            if (live() && serial === request) loading.hidden = false
          }, 300)
          studio = await studio
        }
        if (!live() || request !== serial) return
        ready = true
        loading.hidden = true
        controls()
        turntable = studio.attach(surface, view().displayModel(id), id, dealer)
      } catch (error) {
        if (!live() || request !== serial) return
        ready = false
        controls()
        loading.hidden = false
        loading.innerHTML = '<button data-load>' + icon(RefreshCw) + ' Tải lại xe</button>'
        console.error(error)
      } finally {
        clearTimeout(delay)
      }
    }
    async function sync() {
      if (syncing || buying) return
      syncing = true
      try {
        inventory = await account()
        connected = true
      } catch {
        connected = false
      }
      syncing = false
      if (!live()) return
      if (!dealer && !owned()) select(inventory.owned[0])
      else controls()
    }
    function ask() {
      if (!connected || buying || owned() || !ready || !dealer) return
      const price = carPrices[kind]
      prompt.hidden = false
      prompt.innerHTML = `<div role="alertdialog" aria-label="Xác nhận mua xe">
        ${badge(kind)}
        <strong>Mua ${garageModels[kind].name}?</strong>
        <span>Giá ${cost(price)} · Còn lại ${cost(inventory.coins - price)}</span>
        <div><button data-cancel>Hủy</button><button data-confirm class="startCar">${icon(Check)} Xác nhận</button></div>
      </div>`
      el('.fleetControls').inert = el('.carStudio').inert = true
      el('[data-cancel]').focus({ preventScroll: true })
    }
    function dismiss() {
      prompt.hidden = true
      prompt.replaceChildren()
      el('.fleetControls').inert = el('.carStudio').inert = false
    }
    async function buy() {
      if (buying || !dealer || !connected || owned() || prompt.hidden) return
      buying = true
      const id = kind
      el('[data-confirm]').textContent = 'Đang mua…'
      prompt.querySelectorAll('button').forEach((b) => (b.disabled = true))
      try {
        inventory = await account(id, inventory.me)
        preferred = id
        if (!live()) return
        dismiss()
        controls()
        note.textContent = 'Đã nhận ' + garageModels[id].name + ' trong Túi đồ và Nhà xe!'
        actions.classList.remove('received')
        actions.classList.add('received')
      } catch {
        if (live()) {
          dismiss()
          connected = false
          controls()
          note.innerHTML =
            'Chưa xác nhận được giao dịch. <button data-sync>' + icon(RefreshCw) + ' Kiểm tra lại</button>'
        }
      } finally {
        buying = false
      }
    }
    root.onclick = (e) => {
      const b = e.target.closest('button')
      if (!b || buying || b.disabled) return
      const d = b.dataset
      if ('cancel' in d) dismiss()
      else if ('confirm' in d) buy()
      else if (!prompt.hidden) return
      else if ('i' in d) select(+d.i)
      else if ('load' in d) select(kind)
      else if ('turn' in d) turntable?.turn((+d.turn * Math.PI) / 4)
      else if ('sync' in d) sync()
      else if ('visit' in d) travel()
      else if ('buy' in d) ask()
      else if ('seat' in d && ready && owned() && canDrive()) {
        preferred = kind
        if (!ride(+d.seat, kind)) note.textContent = 'Hãy đứng ở khoảng đường trống để gọi xe.'
      }
    }
    sync()
    select(kind)
    return () => {
      request++
      turntable?.dispose()
      root.remove()
    }
  }
}
