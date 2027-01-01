import { createElement, ChevronLeft, ChevronRight, Rotate3d, Bike, MapPin, KeyRound, RefreshCw } from 'lucide'
import { garageModels, isCar } from './scooter.js'
import { fleetState } from './fleet.js'
import './garage.css'

const icons = new Map()
function icon(type) {
  if (!icons.has(type)) icons.set(type, createElement(type).outerHTML)
  return icons.get(type)
}
const styles = { 4: 'Xe đua', 5: 'Mui trần', 6: 'Địa hình' }

export function garageUI({
  view,
  account,
  cached,
  ride,
  travel,
  companions,
  canDrive,
  leavesRoom,
  atGarage,
}) {
  let preferred = 1
  function open(container) {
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
        <div class="fleetList" role="group" aria-label="Xe của bạn"></div>
        <div class="carActions"></div>
        <div role="status" class="fleetNote"></div>
      </section>`
    container.replaceChildren(root)
    const el = (s) => root.querySelector(s)
    const surface = el('.carSurface'),
      priceTags = el('.fleetList'),
      actions = el('.carActions'),
      note = el('.fleetNote'),
      loading = el('.carLoading')
    let kind = preferred,
      inventory = cached?.() ?? fleetState(),
      turntable,
      request = 0,
      ready = false,
      connected = false,
      syncing = false
    const owned = () => inventory.owned.includes(kind)
    const live = () => root.isConnected
    function tags() {
      priceTags.innerHTML = inventory.owned
        .map((i) => {
          const model = garageModels[i]
          return `<button data-opt="vehicle" data-i="${i}" aria-pressed="${kind === i}" style="--paint:${model.paint}">
          <i></i>${model.tab}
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
        ${canDrive() && !atGarage() ? `<button data-visit>${icon(MapPin)}Đến gara</button>` : ''}`
      actions.innerHTML = ''
      note.textContent = ''
      if (!canDrive()) note.textContent = 'Về thị trấn để gọi xe hoặc đến gara.'
      else if (!owned()) note.textContent = 'Đang kiểm tra kho xe…'
      else if (car) {
        actions.innerHTML = `<button class="startCar" data-drive data-seat="0" ${ready ? '' : 'disabled'}>${icon(KeyRound)} Lái xe</button>`
        note.textContent = 'Nhấn Góc nhìn khi lái để đổi camera.'
      } else if (ready) {
        const crew = companions()
        actions.innerHTML = `<div class="seatTitle">${crew[0].name} lái xe · Ai ngồi sau?</div>
        <div class="fleetSeats">${crew.map(({ name, img }, seat) => `<button data-seat="${seat}">${seat ? '<img draggable="false" alt="" src="' + img + '">' + name : icon(Bike) + 'Đi một mình'}</button>`).join('')}</div>`
      }
      if (leavesRoom() && owned()) note.textContent = 'Gọi xe sẽ đưa bạn về thị trấn để lái.'
      if (!connected && !syncing)
        note.innerHTML = 'Chưa đồng bộ kho xe. <button data-sync>' + icon(RefreshCw) + ' Thử lại</button>'
    }
    async function select(id) {
      kind = id
      preferred = id
      const serial = ++request
      ready = false
      turntable?.dispose()
      turntable = null
      surface.replaceChildren()
      surface.setAttribute(
        'aria-label',
        garageModels[id].name + ' · Kéo ngang hoặc dùng phím mũi tên để xoay'
      )
      loading.hidden = true
      let delay
      try {
        let studio = view().vehicle(id)
        if (studio.then) {
          // Reuse the exact first frame while a background transfer finishes.
          controls()
          const src = view().vehicleCover(id)
          if (src) {
            const cover = new Image()
            cover.src = src
            cover.alt = ''
            surface.append(cover)
          } else {
            loading.textContent = 'Đang đưa xe ra…'
            delay = setTimeout(() => {
              if (live() && serial === request) loading.hidden = false
            }, 300)
          }
          studio = await studio
        }
        if (!live() || request !== serial) return
        ready = true
        loading.hidden = true
        controls()
        surface.replaceChildren()
        turntable = studio.attach(surface, view().displayModel(id), id)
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
      if (syncing) return
      syncing = true
      try {
        inventory = await account()
        connected = true
      } catch {
        connected = false
      }
      syncing = false
      if (!live()) return
      if (!owned()) select(inventory.owned[0])
      else controls()
    }
    root.onclick = (e) => {
      const b = e.target.closest('button')
      if (!b || b.disabled) return
      const d = b.dataset
      if ('i' in d) select(+d.i)
      else if ('load' in d) select(kind)
      else if ('turn' in d) turntable?.turn((+d.turn * Math.PI) / 4)
      else if ('sync' in d) sync()
      else if ('visit' in d) travel()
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
  open.prefer = (kind) => {
    preferred = kind
  }
  return open
}
