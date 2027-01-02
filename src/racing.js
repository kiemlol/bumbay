import * as THREE from 'three'
import page from 'virtual:cup'
import { garageModels } from './scooter.js'
import { fleetState } from './fleet.js'
import { nick } from './actors.js'

// Only hand the race access to the active lineup and garage, never to the
// player's account, town scene or the controls of the underlying game.
export function openRace({ view, phone, order, audio, sound, leave }) {
  const pets = [...new Set([...order, ...nick.keys()])].slice(0, 6)
  const panel = document.createElement('dialog')
  const frame = document.createElement('iframe')
  const back = document.createElement('button')
  panel.style.cssText =
    'width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;background:#171525;border:none;overflow:hidden'
  frame.title = 'Đua xe Vịnh Bông'
  frame.style.cssText = 'display:block;width:100%;height:100%;border:0'
  back.textContent = '‹ Về thị trấn'
  back.style.cssText =
    'position:absolute;top:max(12px,env(safe-area-inset-top));left:12px;padding:10px 16px;background:#fff4da;color:#241a30;border-radius:24px;font-weight:bold'
  const drivers = new Map()
  let make
  const bay = {
    THREE,
    audio,
    sound,
    names: pets.map((i) => nick[i]),
    vehicles: garageModels.map((m) => m.name),
    async prepare() {
      const [factory, inventory] = await Promise.all([
        view.raceFleet(),
        phone.cachedFleet() ??
          Promise.race([
            phone.fleet().catch(() => null),
            new Promise((resolve) => setTimeout(resolve, 2500)),
          ]),
      ])
      make = factory
      bay.owned = [...new Set((inventory ?? fleetState()).owned)].filter((i) => garageModels[i])
    },
    driver(slot, kind) {
      const id = pets[slot] ?? pets[0]
      const key = id + ':' + kind
      if (!drivers.has(key)) drivers.set(key, make(id, kind))
      return drivers.get(key)
    },
    ready() {
      back.hidden = true
    },
    leave() {
      if (!panel.isConnected) return
      bay.dispose?.()
      // Detach the second renderer's listeners from shared garage resources.
      const resources = new Set()
      for (const rig of drivers.values())
        rig.frame.traverse((o) => {
          if (o.geometry) resources.add(o.geometry)
          if (o.material)
            for (const m of [o.material].flat()) {
              resources.add(m)
              for (const value of Object.values(m)) if (value?.isTexture) resources.add(value)
            }
        })
      for (const item of resources) item.dispose()
      drivers.clear()
      panel.close()
      panel.remove()
      frame.bay = null
      leave()
    },
  }
  back.onclick = bay.leave
  panel.oncancel = (e) => {
    e.preventDefault()
    bay.leave()
  }
  frame.bay = bay
  if (page.startsWith('<')) frame.srcdoc = page
  else frame.src = page
  panel.append(frame, back)
  document.body.append(panel)
  panel.showModal()
  frame.focus()
}
