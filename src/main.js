import { openRace } from './racing.js'
import { tickBalloon } from './balloon.js'
import { startup, takeTownJob, audioReady, radio, settings as savedSettings } from './startup.js'
import { platePicker } from './plate-picker.js'
import { roomScreen } from './room-screen.js'
import { beachWalk } from './coast.js'
import { createPhone } from './phone/phone.js'
import { openGallery } from './dealer/visit.js'
import { garageUI } from './garage.js'
import { waterEntry, launch, returnToLand } from './swim.js'
import { mount, setBikeView, bikeView, lookAroundBike, speedKmh } from './scooter.js'
import '@fontsource/nunito/800.css'
import '@fontsource/baloo-2/800.css'
import './plaza.css'
import './selection.css'
import { PetSelection, bindLineup } from './selection.js'
import { clothes, emptySet, applySet, catalog, swatches } from './wardrobe.js'
import shore from './menu/shore.png?inline'
import { drawChart, prepareChart, directory, chartPoint } from './chart.js'
import { destinations, drawLake } from './camp/map.js'
import { openCamp } from './camp/camp.js'
import { createBag } from './camp/bag.js'
import { journal } from './camp/lake.js'
import { openCafe } from './cafe/lounge.js'
import { stage, cafePad, cafePlace, district, garagePad, garagePlace, garageStop } from './town.js'
import { Plaza, pads, places } from './plaza.js'
import {
  createIcons,
  Map,
  ArrowLeft,
  ArrowBigUp,
  Footprints,
  PawPrint,
  Shirt,
  Crown,
  Ribbon,
  Glasses,
  FerrisWheel,
  Flower2,
  Bell,
  Armchair,
  Play,
  Gamepad2,
  Settings,
  ChevronLeft,
  ChevronRight,
  Volume2,
  VolumeX,
  Pause,
  X,
  Zap,
  Maximize,
  Minimize,
  Swords,
  Goal,
  Gem,
  Flag,
  Bomb,
  Biohazard,
  CarFront,
  Music2,
  Wind,
  Camera,
  CircleStop,
  Fish,
  Shield,
  RotateCcw,
  House,
  Trophy,
  Check,
  Users,
  Timer,
  Star,
  Droplets,
  Apple,
  Binoculars,
  Palmtree,
  Sailboat,
  IceCreamCone,
} from 'lucide'
import { initPhysics, PhysicsWorld } from './physics.js'
import { createView } from './view.js'
import { nick, style } from './actors.js'
import { modes, arenas, finishLine, dt, Match } from './rules.js'
import { initControls, clearInput, readInputs } from './input.js'
import { soundOn, sound, unlock, motor, danceAudio, prepareCards, prepareDance } from './effects.js'
const physics = new PhysicsWorld()
const icons = {
  Map,
  ArrowLeft,
  ArrowBigUp,
  Footprints,
  PawPrint,
  Shirt,
  Crown,
  Ribbon,
  Glasses,
  FerrisWheel,
  Flower2,
  Bell,
  Armchair,
  Play,
  Gamepad2,
  Settings,
  ChevronLeft,
  ChevronRight,
  Volume2,
  VolumeX,
  Pause,
  X,
  Zap,
  Maximize,
  Minimize,
  Swords,
  Goal,
  Gem,
  Flag,
  Bomb,
  Biohazard,
  CarFront,
  Music2,
  Wind,
  Camera,
  CircleStop,
  Fish,
  Shield,
  RotateCcw,
  House,
  Trophy,
  Check,
  Users,
  Timer,
  Star,
  Droplets,
  Apple,
  Binoculars,
  Palmtree,
  Sailboat,
  IceCreamCone,
}
// Lucide preserves data-lucide on its output. Re-scanning the document on
// every modal would replace even the icons already drawn under the panel.
const symbols = document.createElement('div')
symbols.innerHTML = Object.keys(icons)
  .map((name) => '<i data-lucide="' + name.replace(/([a-z])([A-Z0-9])/g, '$1-$2').toLowerCase() + '"></i>')
  .join('')
createIcons({ icons, root: symbols })
const markup = Object.fromEntries([...symbols.children].map((node) => [node.dataset.lucide, node.outerHTML]))
const icon = (name) => markup[name] ?? ''
createIcons({ icons })
const $ = (id) => document.getElementById(id)
const tags = [0, 1, 2, 3].map((i) => $('player' + i))
const touch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 0
const title = (el, value) => {
  if (el.textContent !== value) el.textContent = value
}
let audio = true,
  level = 1,
  players = 1,
  order = [0, 1, 2, 3],
  index = 0,
  game,
  view,
  portraits
let storage
try {
  storage = window.localStorage
} catch {}
const bag = journal(storage)
const openFleet = garageUI({
  view: () => view,
  account: (...args) => phone.fleet(...args),
  cached: () => phone.cachedFleet(),
  canDrive: () => inPlaza && (!area || area.roaming),
  leavesRoom: () => !!area,
  atGarage: () => area?.presence?.().zone === 'garage',
  travel() {
    dismissInventory()
    travel(garagePlace)
  },
  companions() {
    portraits = view.portraits(portraits ?? [], order.slice(1))
    return order.map((id, i) => ({
      name: nick[id] + (i === 1 && players === 2 ? ' · P2' : ''),
      img: portraits[id],
    }))
  },
  ride(seat, kind) {
    if (area?.indoor) {
      dismissInventory()
      outside(() => drive(seat, kind))
      return true
    }
    if (area?.lake) {
      dismissInventory()
      area.stop()
      plaza.reset(returnPad)
    }
    if (!mount(plaza, seat, kind)) return false
    dismissInventory()
    close()
    plazaDirty = true
    drivingUI(true)
    return true
  },
})
const bagUI = createBag(bag, () => view.bag(), openFleet)
function dismissInventory() {
  if (phone.active) phone.close()
  if (bagUI.active) bagUI.close()
}
const plaza = new Plaza(bag)
let enteringRoom = false,
  area,
  inPlaza = false,
  returnPad = -1,
  plazaDirty = true
let playing = false,
  panel = '',
  count = 0,
  acc = 0,
  t = 0,
  toast = 0,
  prev = 0,
  selection,
  lineup,
  endDelay = 0
function phoneArea() {
  if (area) return !panel && area.phoneArea?.()
  if (
    !inPlaza ||
    panel ||
    plaza.bike ||
    plaza.door ||
    plaza.swim ||
    plaza.fishing ||
    plaza.stowing ||
    plaza.overview ||
    plaza.active >= 0 ||
    plaza.exitTime ||
    plaza.hero.dance
  )
    return null
  return { zone: 'port', hero: plaza.hero, yaw: plaza.viewAngle, stop: () => plaza.stop() }
}
const phone = createPhone({
  world: phoneArea,
  openFleet,
  device: (...args) => view.phoneView(...args),
  pet: () => order[0],
  style: () => clothes[order[0]],
  portrait: (id) => {
    if (!portraits?.[id]) portraits = view.portraits(portraits ?? [], [id])
    return portraits[id]
  },
})
plaza.phone = phone.state
plaza.townView = true
try {
  const st = savedSettings
  if (st) {
    plaza.winter = st.winter !== false
    if ([0, 1, 2, 3].includes(st.dayMode)) plaza.dayMode = st.dayMode
    audio = st.audio !== false
    level = st.level
    style.legs = st.legs === 1 ? 1 : 0
    if (
      st.order?.length === 4 &&
      new Set(st.order).size === 4 &&
      st.order.every((i) => Number.isInteger(i) && nick[i])
    )
      order = st.order
    players = touch ? 1 : st.players
  }
} catch {}
function save() {
  try {
    localStorage.setItem(
      'bumpbay',
      JSON.stringify({
        audio,
        level,
        order,
        players,
        legs: style.legs,
        winter: plaza.winter,
        dayMode: plaza.dayMode,
      })
    )
  } catch {}
}
function drawVolume() {
  const listening = audio && !radio.blocked
  $('audio').innerHTML = icon(listening ? 'volume-2' : 'volume-x')
  $('audio').setAttribute('aria-label', listening ? 'Tắt âm thanh' : 'Bật âm thanh')
}
function volume() {
  soundOn(audio)
  drawVolume()
}
radio.attach(phone.state, drawVolume)
document.addEventListener(
  'click',
  (e) => {
    if (e.target.closest('button') && !e.target.closest('#may')) sound('click')
  },
  true
)
$('audio').onclick = () => {
  audio = !audio || radio.blocked
  volume()
  if (audio) {
    unlock()
    prepareDance()
  }
  radio.tick(inPlaza && (!area || !!plaza.fishing), audio, 0)
  if (audio) radio.wake()
  save()
}
function close() {
  if (selection) {
    view.endLineup()
    selection = lineup = null
    plazaDirty = true
  }
  panel = ''
  $('screen').hidden = true
  $('dialog').innerHTML = ''
  clearInput()
}
function modal(key, name, content, dismiss = true) {
  const replacing = !!panel
  panel = key
  clearInput()
  $('screen').hidden = false
  $('dialog').className = 'panel ' + key
  $('dialog').innerHTML =
    '<h1 id="panelTitle">' +
    name +
    '</h1>' +
    (dismiss ? '<button class="circle back" id="close" aria-label="Đóng">' + icon('x') + '</button>' : '') +
    content
  if (dismiss) $('close').onclick = leave
  // Setting scrollTop after injecting a new panel forces a synchronous
  // style/layout pass. Only a transition between two open panels needs it.
  if (replacing) $('dialog').scrollTop = 0
}
function leave() {
  if (panel === 'result') enterPlaza()
  else if (panel === 'plateRoom') selection ? roster() : settings()
  else if (panel === 'wardrobe' && selection) roster()
  else if (playing && panel === 'help') pause()
  else close()
}
$('screen').onclick = (e) => {
  if (e.target === $('screen') && panel !== 'result') leave()
}
function lakeGuide(map) {
  if (!area?.roaming) return
  function go(...args) {
    close()
    area.walkTo(...args)
  }
  modal(
    'lakeGuide',
    map ? 'Trại Hồ Thông' : 'Khám phá hồ',
    (map
      ? '<canvas id="lakeChart" aria-label="Bản đồ Hồ Thông"></canvas><p>Chạm bản đồ để đi hoặc bơi đến đó.</p>'
      : '<div id="lakeStops">' +
        destinations
          .map(
            ([name], i) =>
              '<button class="sub" data-lake="' +
              i +
              '">' +
              icon(i === 7 ? 'house' : i > 0 && i < 4 ? 'palmtree' : 'fish') +
              name +
              '</button>'
          )
          .join('') +
        '</div>') +
      '<button class="yellow small" id="bayGuide">' +
      icon(map ? 'map' : 'flower-2') +
      (map ? 'Bản đồ thị trấn' : 'Khám phá thị trấn') +
      '</button>'
  )
  if (map) drawLake($('lakeChart'), area.hero, go)
  document
    .querySelectorAll('[data-lake]')
    .forEach((el) => (el.onclick = () => go(...destinations[+el.dataset.lake].slice(1))))
  $('bayGuide').onclick = () => {
    close()
    area.stop()
    plaza.reset(returnPad)
    if (map) gallery()
    else festival()
  }
}
function gallery() {
  if (area?.lake) return lakeGuide(true)
  if (inPlaza) {
    const h = area?.indoor ? (area.presence().zone === 'garage' ? garageStop : places[cafePlace]) : plaza.hero
    modal(
      'gallery',
      'Thị trấn Vịnh Bông',
      '<div class="townMap"><div><canvas id="bayMap" aria-label="Chạm trên bản đồ để đi đến đó"></canvas></div>' +
        '<div><p>Chấm xanh · ' +
        (plaza.swim ? 'Vùng bơi' : district(h.x, h.z)) +
        '</p><div class="choices games">' +
        directory(icon) +
        '</div>' +
        '<div class="row"><button id="overlook" class="sub small">' +
        icon('binoculars') +
        'Toàn cảnh</button>' +
        '<button id="toFestival" class="sub small">' +
        icon('footprints') +
        'Khám phá</button></div></div></div>' +
        '<p>Chạm bản đồ để đi bộ hoặc chọn trò chơi để chạy tới cửa. Đứng yên 2 giây để vào.</p>'
    )
    drawChart($('bayMap'), view.plan, h)
    $('bayMap').onclick = (e) => {
      const rect = e.currentTarget.getBoundingClientRect()
      close()
      const [x, z] = chartPoint((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height)
      if (Math.abs(x - garageStop.x) < 18 && Math.abs(z - garageStop.z) < 5) travel(garagePlace)
      else outside(() => plaza.walkTo(x, z))
    }
    $('overlook').onclick = () => outside(() => overview(true))
    $('toFestival').onclick = festival
    document.querySelectorAll('[data-pick]').forEach((b) => (b.onclick = () => chooseMode(+b.dataset.pick)))
    return
  }
  modal(
    'gallery',
    'Chọn chế độ',
    '<div class="choices">' +
      modes
        .map(
          (m, i) =>
            '<button class="pick ' +
            (i === index ? 'selected' : '') +
            '" data-pick="' +
            i +
            '">' +
            icon(m.icon) +
            '<b>' +
            m.name +
            '</b><span>' +
            [
              'Loại trực tiếp',
              'Đội 2 vs 2',
              'Đội 2 vs 2',
              'Vượt chướng ngại',
              'Đuổi bắt',
              'Sinh tồn',
              'Tốc độ',
              'Trại Hồ Thông',
              'Hợp tác',
            ][i] +
            '</span></button>'
        )
        .join('') +
      '</div>'
  )
  document.querySelectorAll('[data-pick]').forEach((b) => (b.onclick = () => chooseMode(+b.dataset.pick)))
}
function overview(on) {
  close()
  plaza.stop()
  plaza.overview = on
  document.body.classList.toggle('birdseye', on)
  $('streetView').hidden = !on
}
$('streetView').onclick = () => overview(false)
function festival() {
  if (area?.lake) return lakeGuide(false)
  modal(
    'gallery',
    'Khám phá Vịnh Bông',
    '<p>Chọn một điểm để tự chạy đến và tương tác.</p><div class="choices fest">' +
      places
        .map((p, i) =>
          p.local
            ? ''
            : '<button class="pick" data-go="' +
              i +
              '">' +
              icon(p.icon) +
              '<b>' +
              p.name +
              '</b><span>' +
              p.label +
              '</span></button>'
        )
        .join('') +
      '<button class="pick" id="returnCenter">' +
      icon('house') +
      '<b>Quảng trường</b><span>Về trung tâm</span></button><button class="pick" id="returnGallery">' +
      icon('gamepad-2') +
      '<b>Sân chơi</b><span>9 trò chơi</span></button></div>'
  )
  document.querySelectorAll('[data-go]').forEach((b) => (b.onclick = () => travel(+b.dataset.go)))
  $('returnCenter').onclick = () => {
    close()
    outside(() => plaza.walkTo(0, 5))
  }
  $('returnGallery').onclick = gallery
}
function travel(i) {
  if (area?.lake) {
    area.stop()
    plaza.reset(returnPad)
  }
  close()
  if (
    area?.indoor &&
    (i === garagePlace
      ? area.presence().zone === 'garage'
      : i === cafePlace && area.presence().zone.startsWith('casino'))
  )
    return
  outside(() => plaza.explore(i))
}
let lastSerial = -1
// A destination chosen indoors starts from the correct side of the
// exterior door, after both halves of the walk-out have finished.
let afterDoor
function outside(action) {
  if (!area?.indoor) return action()
  if (!area.roaming) return
  close()
  afterDoor = action
  area.depart()
}
function drive(seat, kind) {
  if (mount(plaza, seat, kind)) drivingUI(true)
}
function drivingUI(on) {
  document.body.classList.toggle('driving', on)
  $('trip').hidden = !on
  $('up').innerHTML = icon(on ? 'zap' : 'arrow-big-up') + '<span>' + (on ? 'Ga' : 'Nhảy') + '</span>'
  $('up').setAttribute('aria-label', on ? 'Ga' : 'Nhảy')
  $('strike').innerHTML = icon(on ? 'circle-stop' : 'zap') + '<span>' + (on ? 'Phanh' : 'Đấm') + '</span>'
  $('strike').title = on ? 'Phanh · J' : 'Đấm · F hoặc J · Đấm 4 lần liền để tự đá lộn vòng'
}
function nextView() {
  if (plaza.bike) setBikeView(plaza)
}
function getOff() {
  if (!plaza.bike) return
  plaza.stop()
  clearInput()
  drivingUI(false)
}
$('bikeView').onclick = nextView
$('getOff').onclick = getOff
function toggleDance() {
  const scene = area?.indoor || area?.lake ? area : plaza
  if (scene.hero.balloon || scene.hero.dance) return startMove(scene, false)
  if (panel || $('dance').disabled) return
  modal(
    'movePanel',
    'Nhảy múa',
    '<div class="moveList"><button id="musicMove"><i>' +
      icon('music-2') +
      '</i><b>Nhảy theo nhạc</b></button>' +
      '<button id="airMove"><i>' +
      icon('wind') +
      '</i><b>Hút hơi</b></button></div>'
  )
  $('musicMove').onclick = () => {
    close()
    startMove(scene, false)
  }
  $('airMove').onclick = () => {
    close()
    startMove(scene, true)
  }
}
function startMove(scene, air) {
  scene.dance(air)
  clearInput()
  if (scene.hero.balloon) return
  // Start on the input event, before any costly render or network update.
  danceAudio(
    scene.hero.dance,
    false,
    scene.hero,
    phone.state.peers,
    area?.presence?.().zone ?? (area?.lake ? 'lake' : 'port'),
    area?.yaw ?? plaza.viewAngle
  )
}
$('dance').onclick = toggleDance
function danceLabel(dance, performing) {
  if (dance.getAttribute('aria-pressed') !== String(performing)) {
    const label = performing ? 'Dừng' : 'Nhảy múa'
    dance.setAttribute('aria-pressed', String(performing))
    dance.setAttribute('aria-label', label)
    dance.querySelector('span').textContent = label
  }
}
function roomTools() {
  const free = area.roaming
  bagUI.sync(free)
  const dance = $('dance')
  const performing = !!(area.hero.dance || area.hero.balloon)
  if (dance.hidden === free) dance.hidden = !free
  if ($('strike').hidden === free) $('strike').hidden = !free
  dance.disabled = !free || area.hero.balloon?.release >= 0
  danceLabel(dance, performing)
  document.body.classList.toggle('roomRoam', free)
}
function festivities() {
  bagUI.sync(
    inPlaza &&
      !plaza.overview &&
      !plaza.door &&
      !plaza.bike &&
      !plaza.swim &&
      !plaza.fishing &&
      !plaza.stowing &&
      plaza.active < 0 &&
      !plaza.exitTime &&
      !plaza.hero.dance &&
      !plaza.hero.balloon
  )
  const dance = $('dance')
  const performing = !!(plaza.hero.dance || plaza.hero.balloon)
  dance.hidden =
    !performing &&
    !!(
      bag.held ||
      plaza.door ||
      plaza.bike ||
      plaza.swim ||
      plaza.stowing ||
      plaza.fishing ||
      plaza.active >= 0 ||
      plaza.exitTime ||
      plaza.overview ||
      plaza.shore ||
      plaza.route.length ||
      plaza.near >= 0
    )
  dance.disabled = plaza.hero.balloon?.release >= 0 || (!performing && !plaza.canDance())
  danceLabel(dance, performing)
  const swim = plaza.swim
  const canSwim =
    !!plaza.shore &&
    plaza.active < 0 &&
    !plaza.door &&
    !plaza.stowing &&
    !plaza.fishing &&
    !plaza.bike &&
    !plaza.exitTime &&
    plaza.hero.on &&
    !plaza.route.length &&
    !plaza.overview &&
    !plaza.hero.tumble &&
    !plaza.hero.punch &&
    !plaza.hero.flip &&
    !!waterEntry(plaza.hero, plaza.shore)
  $('wade').hidden =
    (!canSwim && !swim) || (!!swim && (swim.state === 'enter' || swim.state === 'exit' || plaza.overview))
  const wasSwimming = document.body.classList.contains('swimming')
  if (wasSwimming !== !!swim) {
    document.body.classList.toggle('swimming', !!swim)
    const action = swim ? 'Bứt tốc' : 'Nhảy'
    $('up').querySelector('span').textContent = action
    $('up').setAttribute('aria-label', action)
  }
  if (swim) {
    $('action').hidden = $('strike').hidden = $('castLine').hidden = $('guideHint').hidden = true
    title($('wade'), swim.home ? 'Dừng lại' : 'Lên bờ')
    const msg = swim.edge ? 'Đã tới ranh giới vùng bơi' : swim.home ? 'Đang bơi về bờ…' : ''
    $('moment').hidden = !msg || plaza.overview
    if (msg) title($('moment'), msg)
    return
  }
  if (canSwim) title($('wade'), 'Xuống nước')
  if (plaza.bike) {
    const b = plaza.bike
    $('guideHint').hidden = $('action').hidden = $('moment').hidden = $('castLine').hidden = true
    $('strike').hidden = false
    title($('speed'), b.obstructed ? 'Vướng lối' : (b.speed < 0 ? 'Lùi · ' : '') + speedKmh(b) + ' km/h')
    return
  }
  if (!$('trip').hidden) drivingUI(false)
  const p = places[plaza.active],
    near = places[plaza.spot],
    dest = places[plaza.tour]
  const cast = $('castLine')
  const canCast = plaza.canCast()
  cast.hidden = !!plaza.stowing || !canCast
  if (!cast.hidden) title(cast, 'Câu cá')
  document.body.classList.toggle('passage', !!plaza.door)
  $('strike').hidden =
    !!plaza.stowing || !!bag.held || canCast || !!p || !!dest || plaza.destination >= 0 || plaza.exitTime > 0
  const button = $('action')
  const friend = plaza.neighbour()
  button.hidden = performing || !!plaza.hero.flip || (!p && ((!near && !friend) || !!dest || !!plaza.welcome))
  if (!button.hidden)
    title(
      button,
      (touch ? '' : 'E · ') +
        (p
          ? p.id === 'ride'
            ? 'Xuống đu quay'
            : p.id === 'bench'
              ? 'Đứng lên'
              : 'Rời đi'
          : near?.label || 'Chào ' + nick[order[friend.i]])
    )
  const el = $('moment')
  el.hidden = !p && !dest
  if (plaza.door || plaza.near >= 0) {
    button.hidden = true
    el.hidden = false
    const pad = plaza.door?.i ?? plaza.near
    const name = modes[pad]?.name ?? places[pad === garagePad ? garagePlace : cafePlace].name
    title(
      el,
      plaza.door
        ? (plaza.door.exit ? 'Rời ' : 'Vào ') + name
        : name + ' · Đứng yên ' + (2 * (1 - plaza.progress)).toFixed(1).replace('.', ',') + ' s'
    )
  } else if (dest) title(el, 'Đang đến ' + dest.name + '…')
  else if (plaza.welcome) {
    const i = plaza.welcome.friend.i
    el.hidden = false
    title(
      el,
      nick[order[i]] +
        [
          '',
          ' rủ bạn qua cầu đến đảo dã ngoại.',
          ' mời bạn ăn kem ở cuối phố.',
          ' hẹn bạn đi thuyền ở bến tàu.',
        ][i]
    )
  }
  if (!p) {
    lastSerial = -1
    return
  }
  if (lastSerial !== plaza.serial) {
    if (p.id === 'radio') {
      plaza.stop()
      radio.show(modal, icon)
      return
    }
    if (p.id === 'Boutique') {
      plaza.stop()
      wardrobe()
      return
    }
    if (p.id === 'resort') {
      plaza.walkTo(beachWalk.x, beachWalk.z)
      return
    }
    lastSerial = plaza.serial
    sound(
      {
        bell: 'bell',
        bench: 'click',
        ride: 'go',
        wheel: 'go',
        sail: 'splash',
        spray: 'splash',
        show: 'goal',
      }[p.id] || 'click'
    )
  }
  title(el, p.name)
}
function wardrobe() {
  if (selection) {
    view.endLineup()
    plazaDirty = true
  }
  const id = selection?.id ?? order[0]
  const base = selection?.outfits[id] ?? clothes[id]
  let category = 1,
    angle = 0.158,
    draft = { wear: [...base.wear], colors: [...base.colors] }
  function show() {
    const item = catalog[category]
    modal(
      'wardrobe',
      'Tủ đồ của ' + nick[id],
      '<div class="fitting"><div id="mirror"><img alt="Thử đồ trên ' +
        nick[id] +
        '" id="mannequin"><div class="turn"><button id="turnL" aria-label="Xoay sang trái">' +
        icon('chevron-left') +
        '</button><button id="turnR" aria-label="Xoay sang phải">' +
        icon('chevron-right') +
        '</button></div></div><div class="closet"><div class="drawers">' +
        catalog
          .map(
            (g, i) =>
              '<button class="pick ' +
              (category === i ? 'selected' : '') +
              '" data-cat="' +
              i +
              '">' +
              icon(g.icon) +
              g.name +
              '</button>'
          )
          .join('') +
        '</div><div class="items">' +
        item.items
          .map((name, i) => '<button data-wear="' + i + '" class="pick">' + name + '</button>')
          .join('') +
        '</div><div id="paints"><span>Jet Jet · Màu nguyên bản</span>' +
        swatches
          .map(
            (color, i) =>
              '<button class="shade" aria-label="' +
              ['Đỏ', 'Xanh lam', 'Xanh ngọc', 'Hồng', 'Tím', 'Vàng', 'Đen', 'Kem'][i] +
              '" style="background:' +
              color +
              '" data-color="' +
              i +
              '"></button>'
          )
          .join('') +
        '</div></div></div><div class="finish"><button id="takeOff" class="sub small">' +
        icon('rotate-ccw') +
        'Tháo hết</button><button id="saveOutfit" class="yellow small">' +
        icon('check') +
        (selection ? 'Áp dụng' : 'Lưu bộ đồ') +
        '</button></div>'
    )
    document.querySelectorAll('[data-cat]').forEach(
      (b) =>
        (b.onclick = () => {
          category = +b.dataset.cat
          show()
        })
    )
    document.querySelectorAll('[data-wear]').forEach(
      (b) =>
        (b.onclick = () => {
          draft.wear[category] = +b.dataset.wear
          paint()
        })
    )
    document.querySelectorAll('[data-color]').forEach(
      (b) =>
        (b.onclick = () => {
          draft.colors[category] = +b.dataset.color
          if (!draft.wear[category]) draft.wear[category] = 1
          paint()
        })
    )
    $('turnL').onclick = () => {
      angle -= Math.PI / 4
      paint()
    }
    $('turnR').onclick = () => {
      angle += Math.PI / 4
      paint()
    }
    $('takeOff').onclick = () => {
      draft = emptySet()
      paint()
    }
    $('saveOutfit').onclick = () => {
      if (selection) {
        selection.outfits[id] = draft
        selection.photos[id] = view.preview(id, draft, 0.16, false)
        return roster()
      }
      applySet(id, draft)
      if (portraits) portraits[id] = null
      plazaDirty = true
      close()
    }
    paint()
  }
  function paint() {
    $('paints').classList.toggle('printed', draft.wear[category] === 5)
    document
      .querySelectorAll('[data-wear]')
      .forEach((b) => b.classList.toggle('selected', +b.dataset.wear === draft.wear[category]))
    document
      .querySelectorAll('[data-color]')
      .forEach((b) =>
        b.classList.toggle('chosen', +b.dataset.color === draft.colors[category] && !!draft.wear[category])
      )
    $('mannequin').src = view.preview(id, { wear: [...draft.wear], colors: [...draft.colors] }, angle)
  }
  show()
}

function openPlatePicker() {
  if (selection) {
    view.endLineup()
    plazaDirty = true
  }
  const id = selection?.id ?? order[0]
  const portrait = selection?.photos[id] ?? view.portraits(portraits ?? [], [id])[id]
  platePicker(modal, phone, portrait, icon)
}
function roster() {
  selection ??= new PetSelection(order)
  portraits = view.portraits(portraits ?? [])
  const strip = nick
    .map(
      (name, i) =>
        `<button class="pet${i}" data-pet="${i}" aria-label="${name}"><img src="${selection.photos[i] ?? portraits[i]}" draggable="false" alt=""></button>`
    )
    .join('')
  modal(
    'roster',
    'Chọn thú',
    `<button class="plateLink" type="button">${icon('crown')}Bảng tên</button>
    <div id="petStage">
      <div class="petInfo">
        <span id="petCount"></span>
        <button class="circle" id="petTurn" aria-label="Xoay một vòng">${icon('rotate-ccw')}</button>
      </div>
      <strong aria-live="polite" id="petName"></strong>
      <button class="circle" id="petLeft" aria-label="Thú trước">${icon('chevron-left')}</button>
      <button class="circle" id="petRight" aria-label="Thú tiếp theo">${icon('chevron-right')}</button>
    </div>
    <div class="petControls">
      ${players === 2 ? options('pickPlayer', ['Người 1', 'Người 2'], selection.player) : ''}
      <div id="petStrip" role="group" aria-label="Danh sách thú">${strip}</div>
      <div class="petSave">
        <button id="petDress" class="sub">${icon('shirt')}Phối đồ</button>
        <button id="ok" class="yellow">${icon('check')}Lưu nhân vật</button>
      </div>
    </div>`
  )
  lineup = bindLineup($('dialog'), selection)
  $('dialog').querySelector('.plateLink').onclick = openPlatePicker
  $('petDress').onclick = wardrobe
  $('ok').onclick = () => {
    selection.assign()
    order = selection.team
    area?.setPet?.(order[0], selection.outfits[order[0]])
    selection.outfits.forEach((outfit, i) => {
      applySet(i, outfit)
      portraits[i] = selection.photos[i]
    })
    save()
    close()
  }
}
function options(id, list, n) {
  return (
    '<div class="seg">' +
    list
      .map(
        (s, i) =>
          '<button data-opt="' +
          id +
          '" data-i="' +
          i +
          '" class="' +
          (n === i ? 'selected' : '') +
          '">' +
          s +
          '</button>'
      )
      .join('') +
    '</div>'
  )
}
function bindOptions(id, fn) {
  document.querySelectorAll('[data-opt="' + id + '"]').forEach((b) => (b.onclick = () => fn(+b.dataset.i)))
}
function settings() {
  modal(
    'settings',
    'Cài đặt',
    `<button class="plateLink" type="button">${icon('crown')}Khung tên và danh hiệu${icon('chevron-right')}</button>` +
      '<h3>Người chơi trên máy</h3>' +
      options('people', ['1 người', '2 người'], players - 1) +
      '<p>' +
      (players === 2 ? 'Hai người dùng chung bàn phím.' : 'Chơi cùng 3 nhân vật máy.') +
      '</p><h3>Kỹ năng của máy</h3>' +
      options('level', ['Dễ', 'Vừa', 'Khó'], level) +
      '<h3>Dáng chân</h3>' +
      options('legs', ['Bản cũ', 'Bông tròn'], style.legs) +
      (inPlaza
        ? '<h3>Ánh sáng thị trấn</h3>' +
          options('sun', ['Tự động', 'Ngày', 'Chiều', 'Đêm'], plaza.dayMode) +
          '<h3>Thời tiết</h3>' +
          options('season', ['Mùa đông', 'Trời ấm'], Number(!plaza.winter))
        : '') +
      (document.fullscreenEnabled
        ? '<button class="sub small" id="full">' +
          icon(document.fullscreenElement ? 'minimize' : 'maximize') +
          (document.fullscreenElement ? 'Thu nhỏ' : 'Toàn màn hình') +
          '</button>'
        : '')
  )
  $('dialog').querySelector('.plateLink').onclick = openPlatePicker
  bindOptions('sun', (n) => {
    plaza.dayMode = n
    save()
    settings()
  })
  bindOptions('season', (n) => {
    plaza.winter = !n
    save()
    settings()
  })
  bindOptions('people', (n) => {
    players = n + 1
    game = new Match(index, players, level)
    save()
    settings()
  })
  bindOptions('legs', (n) => {
    style.legs = n
    portraits = null
    plazaDirty = true
    save()
    settings()
  })
  bindOptions('level', (n) => {
    level = n
    save()
    settings()
  })
  if ($('full'))
    $('full').onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen()
        else await document.documentElement.requestFullscreen()
        settings()
      } catch {
        $('full').textContent = 'Trình duyệt không hỗ trợ'
      }
    }
}
function buttons() {
  const id = game.id
  const list = [['WASD', '↑ ← ↓ →', 'Di chuyển']]
  if (!['run', 'infect', 'bomb'].includes(id)) list.push(['J', ',', id === 'soccer' ? 'Sút / đánh' : 'Đấm'])
  if (['gems', 'raft'].includes(id)) list.push(['K', '.', 'Giữ / thả'])
  list.push(['Space', '/', 'Nhảy'], ['Shift', 'Enter', 'Lướt'])
  return list
}
function help() {
  if (area?.help) return area.help()
  if (area?.indoor)
    return modal(
      'help',
      'Gara Vịnh Bông',
      '<p>Chạm xe để đi đến bệ, hoặc đến gần và nhấn nút trên xe. Kéo ngang để xoay, kéo dọc để xem từ trên cao.</p><p>Chọn màu và kiểm tra giá trước khi xác nhận mua. Xe đã sở hữu nằm trong Túi đồ và Nhà xe. Nhấn Lái ra phố để nhận xe ở ngoài cửa.</p><p>Nhấn biểu tượng cửa để rời gara. Bạn cũng có thể chọn điểm đến trong Bản đồ hoặc Khám phá.</p>'
    )
  if (inPlaza) {
    modal(
      'help',
      'Khám phá sảnh',
      `
   <strong>Đứng trước cửa 2 giây để vào sân chơi.</strong>
   <p>Chạm cửa hoặc chọn một trong chín trò trên Bản đồ để tự chạy tới. Kéo trên khoảng trống để xoay và nâng góc nhìn.</p>
   <p>Bấm Xuống nước ở bờ sông hoặc biển, dùng cần di chuyển để bơi, bấm Lên bờ để tìm lối lên gần nhất. Đường nét đứt trên bản đồ là giới hạn bơi.</p><p>Mở Túi đồ (I), chọn cần và bấm Cầm cần. Đến bờ sông, bờ biển hoặc bến tàu, bấm Câu cá (C). Giữ nút ném (J), ngắm rồi nhả. Khi cá cắn, giữ để thu dây và nhả khi dây căng. Trong Túi đồ, chọn Cá đã câu rồi bấm Khoe để mang cá đi. Bấm Cất hoặc X để rảnh tay. Trong Cài đặt, bạn có thể chọn mùa và ánh sáng.</p>
   <p>Chạm Đấm bốn lần liên tiếp hoặc giữ nút để tung cú đá lộn vòng, kể cả khi đánh hụt. Ngừng đánh một nhịp để bắt đầu lại. Chọn Nhảy múa trên quảng trường, vừa nhảy vừa di chuyển bằng cần ảo. Bấm Dừng để kết thúc. Đến loa bên Đài Cá Voi để chọn nhạc cho cả thị trấn.</p>
   <div class="keys">
    <div><span>Di chuyển</span><kbd>WASD</kbd><kbd>↑ ← ↓ →</kbd></div>
    <div><span>Xoay góc nhìn</span><kbd>Kéo màn hình</kbd><kbd>R · Đặt lại</kbd></div>
    <div><span>Xuống nước hoặc bơi về bờ</span><kbd>B</kbd></div>
    <div><span>Mở nhà xe hoặc đổi góc nhìn khi lái</span><kbd>V</kbd></div>
    <div><span>Nhảy múa / dừng</span><kbd>N</kbd></div>
    <div><span>Đấm liên tiếp</span><kbd>F / J</kbd></div>
    <div><span>Nhảy</span><kbd>Space</kbd></div>
    <div><span>Chạy nhanh</span><kbd>Kéo sát viền cần</kbd><kbd>Shift</kbd></div>
    <div><span>Tương tác</span><kbd>E</kbd></div>
    <div><span>Bản đồ</span><kbd>M</kbd></div>
   </div>
   <p>Đứng gần bạn bè ở quảng trường để chào. Chạm Khám phá để dạo phố, lên thuyền, sang đảo hoặc biểu diễn trên sân khấu. Chạm mặt đất để đi. Khi chơi hai người, người thứ nhất chọn trò cho cả hai.</p>
   <button id="browse" class="sub small">Mở bản đồ</button>`
    )
    $('browse').onclick = gallery
    return
  }

  const rule = game.rules
  const mobileLabels = (s) =>
    touch
      ? s
          .replace(/\bK\b/g, rule.id === 'gems' ? 'Nhặt' : 'Ôm')
          .replace(/\bJ\b/g, { soccer: 'Sút' }[rule.id] || 'Đấm')
      : s
  modal(
    'help',
    rule.name,
    '<p>' +
      arenas[id].name +
      '</p><strong>' +
      mobileLabels(rule.goal) +
      '</strong><p>' +
      mobileLabels(rule.tips) +
      '</p><div class="keys">' +
      (players === 2 ? '<div><b>Thao tác</b><b>Người 1</b><b>Người 2</b></div>' : '') +
      buttons()
        .map(
          ([a, b, name]) =>
            '<div><span>' +
            name +
            '</span><kbd>' +
            a +
            '</kbd>' +
            (players === 2 ? '<kbd>' + b + '</kbd>' : '') +
            '</div>'
        )
        .join('') +
      '</div>' +
      (touch
        ? '<p>Kéo nhẹ để đi. Kéo sát viền cần đến khi hiện hai mũi tên để chạy nhanh. Thu cần vào để giảm tốc.</p>'
        : '') +
      (!playing ? '<button id="browse" class="sub small">Chọn chế độ khác</button>' : '')
  )
  if ($('browse')) $('browse').onclick = gallery
}
function pause() {
  if (!playing || game.result) return
  modal(
    'pause',
    'Tạm dừng',
    '<p>' +
      game.rules.goal +
      '</p><button id="resume" class="yellow small">' +
      icon('play') +
      'Tiếp tục</button><button id="guide" class="sub small">' +
      icon('gamepad-2') +
      'Cách chơi</button>' +
      again
  )
  $('resume').onclick = close
  $('guide').onclick = help
  bindEnd()
}
const again =
  '<div class="row"><button class="sub small" id="again">' +
  icon('rotate-ccw') +
  'Chơi lại</button><button class="sub small" id="home">' +
  icon('house') +
  'Sảnh</button></div>'
function bindEnd() {
  $('again').onclick = start
  $('home').onclick = () => enterPlaza()
}
function result() {
  const { winners, caption } = game.result
  const win = winners.some((i) => i < players)
  let msg = win ? 'Bạn thắng!' : 'Thử lại nhé!'
  if (!winners.length && game.id !== 'crabs') msg = 'Hòa rồi!'
  if (game.rules.team && winners.length) msg = win ? 'Đội xanh thắng!' : 'Đội đỏ thắng!'
  else if (game.id === 'crabs' && win) msg = 'Giữ tiệc thành công!'
  else if ((players === 2 || !win) && winners.length === 1) msg = nick[order[winners[0]]] + ' thắng!'
  if (win) sound('goal')
  modal(
    'result',
    msg,
    '<div class="prize">' +
      icon('trophy') +
      '</div><h3>' +
      caption +
      '</h3>' +
      again +
      '<button class="yellow small" id="browse">Đổi chế độ</button>',
    false
  )
  $('browse').onclick = () => {
    enterPlaza()
    gallery()
  }
  bindEnd()
}
function chooseMode(i) {
  if (!inPlaza) {
    home(i)
    return
  }
  close()
  outside(() => plaza.visit(i))
}
function portUI(visible) {
  document.body.classList.remove('roomRoam')
  bagUI.sync(false)
  inPlaza = visible
  document.body.classList.toggle('plaza', visible)
  $('arena').hidden = visible || playing
  $('dance').hidden = $('wade').hidden = true
  document.body.classList.remove('swimming')
  // Keep a single set of buttons and the same unread badge at camp.
  const tools = [$('bagButton'), $('phoneOpen')]
  tools.forEach((el) => el.classList.toggle('sub', visible))
  $(visible ? 'map' : 'putAway').before(...tools)
  $('trip').hidden = true
  document.body.classList.remove('driving')
  $('portalLabels').hidden = $('map').hidden = $('festival').hidden = !visible
  document.body.classList.remove('passage')
  $('castLine').hidden = $('moment').hidden = $('action').hidden = true
  $('toPlaza').hidden = visible || playing
  $('guideHint').hidden = true
}
function enterPlaza(at = returnPad) {
  overview(false)
  playing = false
  clearInput()
  view?.reset()
  physics.clear()
  if (at >= 0) plaza.leaveHall(at)
  else plaza.reset()
  plazaDirty = true
  portUI(true)
  acc = 0
  document.body.classList.remove('playing')
  for (const name of [
    'info',
    'controls',
    'call',
    'toast',
    'pause',
    'modes',
    'play',
    'carry',
    'rush',
    'strike',
  ])
    $(name).hidden = true
  for (const name of ['gear', 'mobile', 'foot', 'up', 'stick']) $(name).hidden = false
  document.querySelector('.logo').hidden = false
  tags.forEach((el) => (el.hidden = true))
  $('up').innerHTML = icon('arrow-big-up') + '<span>Nhảy</span>'
  $('guideHint').innerHTML = icon('flower-2') + 'Thị trấn Vịnh Bông'
  $('guideHint').hidden = false
  $('up').setAttribute('aria-label', 'Nhảy')
  $('strike').hidden = false
  $('strike').innerHTML = icon('zap') + '<span>Đấm</span>'
  $('strike').title = 'Đấm · F hoặc J · Đấm 4 lần liền để tự đá lộn vòng'
}
function destination(i) {
  if (i === cafePad) return 'casino'
  if (i === garagePad) return 'garage'
  if (modes[i]?.id === 'fish') return 'camp'
}
// Called at the far end of the door passage. Leave the town frozen under
// the transition and let the browser paint before doing any room work.
async function enterRoom(i, floor = 1) {
  if (enteringRoom) return
  enteringRoom = true
  const casino = i === cafePad
  const kind = destination(i)
  const screen = roomScreen(kind, view.roomReady(kind))
  clearInput()
  danceAudio(null)
  plaza.radio = radio.tick(false, audio, 0)
  phone.presence()
  try {
    for (;;) {
      await screen.report(8)
      try {
        if (casino) prepareCards()
        await view.loadRoom(kind, order[0], screen.report)
        await screen.report(90)
        if (casino || i === garagePad) {
          bagUI.sync(false)
          physics.clear()
        }
        if (i === garagePad) {
          area = openGallery(
            view.gallery(),
            order[0],
            phone,
            (kind) => {
              area = null
              if (kind != null) afterDoor = () => drive(0, kind)
              enterPlaza(garagePad)
            },
            openFleet.prefer
          )
        } else if (casino) {
          area = openCafe(
            view,
            order[0],
            clothes[order[0]],
            () => {
              area = null
              enterPlaza(cafePad)
            },
            phone.state,
            floor
          )
        } else home(i, true)
        await screen.report(94)
        area.step({ x: 0, z: 0 }, t, 0.001)
        await view.firstFrame()
        area.arrive?.()
        await screen.report(100)
        break
      } catch (error) {
        console.warn('Không thể mở khu vực', error)
        if (area) area.stop()
        if (!(await screen.retry())) {
          enterPlaza(i)
          break
        }
      }
    }
  } finally {
    screen.remove()
    clearInput()
    prev = performance.now()
    acc = 0
    enteringRoom = false
  }
}
let racing = false
function startRace(i) {
  if (racing) return
  close()
  playing = false
  racing = true
  portUI(false)
  physics.clear()
  phone.presence()
  motor(null)
  danceAudio(null)
  plaza.radio = radio.tick(false, audio, 0)
  openRace({
    view,
    phone,
    order,
    audio,
    sound(enabled) {
      audio = enabled
      volume()
      save()
    },
    leave() {
      racing = false
      prev = performance.now()
      enterPlaza(i)
      plaza.radio = radio.tick(true, audio, 0)
    },
  })
}
function home(i = index, loaded = false) {
  i = (i + modes.length) % modes.length
  if (modes[i].id === 'cup') return startRace(i)
  if (!loaded && modes[i].id === 'fish') return enterRoom(i)
  playing = false
  portUI(false)
  index = i
  returnPad = index
  if (modes[index].id === 'fish') {
    close()
    physics.clear()
    portUI(true)
    acc = 0
    document.body.classList.remove('playing')
    for (const name of ['mobile', 'stick', 'up']) $(name).hidden = false
    $('up').innerHTML = icon('arrow-big-up') + '<span>Nhảy</span>'
    $('foot').hidden = false
    $('gear').hidden = false
    $('strike').innerHTML = icon('zap') + '<span>Đấm</span>'
    $('strike').title = 'Đấm · F hoặc J'
    for (const name of ['modes', 'play', 'rush', 'carry', 'portalLabels', 'guideHint']) $(name).hidden = true
    area = openCamp(
      view,
      order[0],
      bag,
      bagUI,
      () => {
        area = null
        enterPlaza(returnPad)
      },
      null,
      phone.state
    )
    return
  }
  $('toPlaza').hidden = false
  $('up').textContent = 'Nhảy'
  $('modes').hidden = $('play').hidden = false
  count = 0
  toast = 0
  close()
  view?.reset()
  game = new Match(index, players, level)
  document.querySelectorAll('.home').forEach((el) => (el.hidden = false))
  for (const name of ['info', 'mobile', 'controls', 'call', 'toast', 'pause']) $(name).hidden = true
  $('gear').hidden = false
  $('mode').textContent = game.rules.name
  $('arena').textContent = arenas[game.id].name
  $('dots').innerHTML = modes
    .map(
      (m, i) =>
        '<button class="' +
        (i === index ? 'active' : '') +
        '" data-mode="' +
        i +
        '" aria-label="' +
        m.name +
        '"></button>'
    )
    .join('')
  document.querySelectorAll('#dots [data-mode]').forEach((el) => (el.onclick = () => home(+el.dataset.mode)))
  document.body.classList.remove('playing')
}
function start() {
  close()
  view.reset()
  playing = true
  portUI(false)
  game = new Match(index, players, level)
  count = 2.55
  endDelay = 0
  toast = 0
  acc = 0
  document.body.classList.add('playing')
  document.querySelectorAll('.home').forEach((el) => (el.hidden = true))
  $('gear').hidden = $('toast').hidden = true
  $('info').hidden = $('call').hidden = $('pause').hidden = false
  $('modeName').innerHTML = icon(game.rules.icon) + game.rules.name
  $('objective').textContent = touch
    ? game.rules.goal.replaceAll('bấm J', 'bấm Câu').replaceAll('Bấm J', 'Bấm Câu')
    : game.rules.goal
  $('count').textContent = '3'
  const id = game.id
  $('mobile').hidden = !touch
  $('controls').hidden = touch
  $('stick').hidden = false
  $('carry').hidden = !['raft', 'gems'].includes(id)
  $('up').hidden = $('rush').hidden = false
  $('strike').hidden = ['run', 'infect', 'bomb'].includes(id)
  $('strike').removeAttribute('title')
  $('strike').textContent = { soccer: 'Sút' }[id] || 'Đấm'
  $('carry').textContent = id === 'gems' ? 'Nhặt' : 'Ôm'
  $('controls').innerHTML = Array.from(
    { length: players },
    (_, i) =>
      '<div>' +
      (players > 1 ? '<b>P' + (i + 1) + '</b>' : '') +
      buttons()
        .map((b) => '<span><kbd>' + b[i] + '</kbd>' + b[2] + '</span>')
        .join('') +
      '</div>'
  ).join('')
  board()
  sound('count')
}
function board() {
  const m = game,
    f = m.fighters[0],
    id = m.id,
    sec = Math.ceil(id === 'bomb' ? m.clock : m.remaining)
  const fmt = (i) => String(i).padStart(2, '0')
  title($('timer'), fmt(Math.floor(sec / 60)) + ':' + fmt(sec % 60))
  $('timer').classList.toggle('low', sec <= 5)
  let stat
  if (id === 'raft')
    stat =
      (players === 1 ? '♥ ' + f.lives : 'P1 ♥ ' + f.lives + '  P2 ♥ ' + m.fighters[1].lives) +
      ' · ' +
      m.alive.length +
      '/4'
  else if (m.rules.team) stat = '🔵 ' + m.score[0] + ' – ' + m.score[1] + ' 🔴'
  else if (id === 'infect') stat = m.alive.filter((p) => !p.infected).length + ' khỏe'
  else if (id === 'run')
    stat =
      '#' +
      (1 + m.alive.filter((p) => p.z < f.z).length) +
      ' · ' +
      Math.max(0, Math.floor(((2.5 - f.z) / (2.5 - finishLine)) * 100)) +
      '%'
  else if (id === 'crabs') stat = 'Đợt ' + m.wave + '/3 · ♥ ' + Math.max(0, m.health)
  else stat = m.alive.length + '/4 còn lại'
  if (!m.result && m.fighters.slice(0, players).every((f) => f.out)) stat = 'Đang xem · ' + stat
  title($('stat'), stat)
}
$('map').onclick = gallery
$('toPlaza').onclick = () => enterPlaza()
$('portalLabels').innerHTML = modes
  .map(
    (m, i) =>
      `<button class="portal" aria-label="Đến ${m.name}" style="--tone:${pads[i].tone};--edge:${pads[i].ink}">${m.name}</button>`
  )
  .join('')
$('festival').onclick = festival
$('action').onclick = () => (plaza.fishing ? plaza.stop() : plaza.use())
$('wade').onclick = () => {
  if (plaza.swim?.home) {
    plaza.swim.path = plaza.swim.home = plaza.swim.queued = null
    return
  }
  if (plaza.swim) returnToLand(plaza)
  else launch(plaza)
}
$('castLine').onclick = () => plaza.cast()
$('portalLabels').insertAdjacentHTML(
  'beforeend',
  places
    .map((p, i) => '<button class="marker" data-place="' + i + '">' + icon(p.icon) + p.name + '</button>')
    .join('')
)
document.querySelectorAll('.marker').forEach((el, i) => (el.onclick = () => travel(i)))
document.querySelectorAll('.portal').forEach((el, i) => (el.onclick = () => chooseMode(i)))
// Capture a free finger independently of the thumb controlling the stick.
// Swiping must never also issue a walk command on pointer release.
let swipe
$('hud').addEventListener('pointerdown', (e) => {
  if (
    area ||
    plaza.hero.balloon ||
    !inPlaza ||
    panel ||
    plaza.overview ||
    plaza.door ||
    e.target.closest('button,#stick,.logo,#guideHint')
  )
    return
  const bench = places[plaza.active]?.id === 'bench'
  if (plaza.active >= 0 && !bench) return
  if (swipe && $('hud').hasPointerCapture(swipe.pointer)) return
  swipe = {
    x: e.clientX,
    y: e.clientY,
    angle: plaza.bike?.look ?? plaza.orbit,
    pitch: plaza.pitchGoal,
    pointer: e.pointerId,
    moved: false,
  }
  $('hud').setPointerCapture(e.pointerId)
})
$('hud').addEventListener('pointermove', (e) => {
  if (e.pointerId !== swipe?.pointer || !$('hud').hasPointerCapture(e.pointerId)) return
  const dx = e.clientX - swipe.x,
    dy = e.clientY - swipe.y
  if (Math.hypot(dx, dy) > 6) swipe.moved = true
  if (!swipe.moved) return
  if (plaza.fishing || plaza.stowing) (plaza.fishing || plaza.stowing).manual = true
  const yaw = swipe.angle - (dx * 4.36) / innerWidth
  const pitch = swipe.pitch + (dy * 1.04) / innerHeight
  if (plaza.bike) return lookAroundBike(plaza, yaw, pitch)
  plaza.orbit = yaw
  plaza.pitchGoal = Math.min(0.47, Math.max(-0.34, pitch))
  plaza.moved = true
})
$('hud').addEventListener('click', (e) => {
  if (
    area ||
    plaza.hero.balloon ||
    !inPlaza ||
    plaza.overview ||
    plaza.door ||
    panel ||
    swipe?.moved ||
    plaza.bike ||
    plaza.fishing ||
    e.target.closest('button,#stick,.logo,#guideHint')
  )
    return
  const p = view.point(e.clientX, e.clientY)
  if (p?.id === 'radio') travel(places.findIndex((p) => p.id === 'radio'))
  else if (p?.id === 'Garage') travel(garagePlace)
  else if (p?.id === cafePad) travel(cafePlace)
  else if (p?.id !== undefined) chooseMode(p.id)
  else if (p) plaza.walkTo(p.x, p.z)
})
$('gear').onclick = settings
$('pause').onclick = pause
$('modeName').onclick = help
$('roster').onclick = roster
$('next').onclick = () => home(index + 1)
$('prev').onclick = () => home(index - 1)
$('mode').onclick = gallery
$('help').onclick = help
$('play').onclick = start
initControls(
  () =>
    racing || enteringRoom || panel || phone.active || bagUI.active || plaza.overview
      ? 0
      : inPlaza
        ? 1
        : playing
          ? players
          : 0,
  (key) => {
    if (!view || racing || enteringRoom || !$('loading').hidden) return false
    if ((area?.hero || plaza.hero).balloon) {
      if (key === 'KeyN') toggleDance()
      return true
    }
    if (!panel && !bagUI.active && phone.key(key)) return true
    if (phone.active) return false
    if (!panel && !plaza.overview && bagUI.key(key)) return true
    if (bagUI.active) return false
    if (area && !panel) {
      if (area.roaming && key === 'KeyN') {
        if (!$('dance').hidden) toggleDance()
        return true
      }
      if (area.roaming && key === 'KeyV' && !area.presence?.().zone.startsWith('casino')) {
        phone.openGarage()
        return true
      }
      if (area.roaming && key === 'KeyM' && !area.presence?.().zone.startsWith('casino')) {
        gallery()
        return true
      }
      return area.key(key)
    }
    if (plaza.overview) {
      if (key === 'Escape' || key === 'KeyM') overview(false)
      return true
    }
    if (key === 'Escape' || (key === 'KeyP' && playing && !panel)) {
      if (panel) leave()
      else if (playing) pause()
      else if (!inPlaza) enterPlaza()
      else {
        plaza.stop()
        clearInput()
      }
      return true
    }
    if (panel === 'roster' && (key === 'ArrowLeft' || key === 'ArrowRight')) {
      selection.seek(selection.target + (key === 'ArrowLeft' ? -1 : 1))
      return true
    }
    if (panel) return false
    if (inPlaza) {
      if (key === 'KeyN') {
        if (!$('dance').hidden) toggleDance()
        return true
      }
      if (key === 'KeyV') {
        if (plaza.bike) nextView()
        else phone.openGarage()
        return true
      }
      if (plaza.bike) {
        if (key === 'KeyR') {
          setBikeView(plaza, bikeView.rear)
          return true
        }
        if (key === 'KeyE') {
          getOff()
          return true
        }
        return key === 'KeyM' || key === 'KeyC'
      }
      if (key === 'KeyR') {
        if (plaza.fishing || plaza.stowing) (plaza.fishing || plaza.stowing).manual = true
        const seat = places[plaza.active]
        plaza.orbit = seat?.id === 'bench' ? seat.yaw + Math.PI : 0
        plaza.pitchGoal = 0
        return true
      }
      if (key === 'KeyB') {
        if (!$('wade').hidden) $('wade').click()
        return true
      }
      if (key === 'KeyC') {
        if (!$('castLine').hidden) plaza.cast()
        return true
      }
      if (key === 'KeyE') {
        plaza.use()
        return true
      }
      if (key === 'KeyM') {
        gallery()
        return true
      }
      return false
    }
    if (
      !playing &&
      ['Enter', 'Space'].includes(key) &&
      !document.activeElement.matches('button:focus-visible')
    ) {
      start()
      return true
    }
    if (!playing && ['ArrowLeft', 'ArrowRight'].includes(key)) {
      home(index + (key === 'ArrowLeft' ? -1 : 1))
      return true
    }
    return false
  },
  () => inPlaza || playing
)
window.addEventListener('blur', () => {
  motor(null)
  if (playing && !panel) pause()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    danceAudio(null)
    motor(null)
    if (playing && !panel) pause()
  } else {
    // Time spent in the background is not a physics backlog.
    prev = performance.now()
    acc = 0
  }
})
const population = $('population')
const total = population.querySelector('b')
let displayed
function onlineCount() {
  const count = phone.state.population
  if (displayed === count) return
  displayed = count
  population.hidden = !count
  total.textContent = count || ''
  population.title = count + ' người đang online'
  population.setAttribute('aria-label', population.title)
}
const stageDance = { age: 0, weight: 1 }
const performer = { x: stage.x, y: 1.21, z: stage.z + 1.98, a: 0, on: true, dance: stageDance }
function frame(time) {
  if (racing || enteringRoom) {
    requestAnimationFrame(frame)
    return
  }
  // Give the phone UI and video decoder time between 3D renders. Keep the
  // fixed-step simulation clock and the live camera at their normal rates.
  if (phone.state.browsing && time - prev < 1000 / 24) {
    requestAnimationFrame(frame)
    return
  }
  const wallDelta = Math.max(0, (time - prev) * 0.001)
  const delta = Math.min(0.166, wallDelta)
  prev = time
  const inTown = inPlaza && (!area || !!plaza.fishing)
  stageDance.age = plaza.elapsed
  const dancing =
    area?.lake || area?.indoor
      ? area.hero.dance
      : inTown
        ? places[plaza.active]?.id === 'show'
          ? stageDance
          : plaza.hero.dance
        : null
  const dancePaused =
    !!panel || bagUI.active || document.hidden || ((area?.lake || area?.indoor) && !area.roaming)
  // Keep audio continuous when the physics catch-up limit drops time.
  // Only advance the choreography clock. Movement still uses fixed steps.
  if (dancing && !dancePaused && wallDelta > delta) {
    dancing.age += wallDelta - delta
    if (dancing === stageDance) plaza.elapsed = dancing.age
  }
  const lake = area?.lake
  const listener =
    lake || area?.indoor ? area.hero : dancing === stageDance ? performer : inTown ? plaza.hero : null
  const dancePlaying = danceAudio(
    dancing,
    dancePaused,
    listener,
    phone.state.peers,
    area?.presence?.().zone ?? (lake ? 'lake' : 'port'),
    area?.yaw ?? plaza.viewAngle
  )
  plaza.radio = radio.tick(inTown, audio, dancePlaying)
  if (bagUI.active) {
    bagUI.draw(delta)
    requestAnimationFrame(frame)
    return
  }
  const place = phoneArea()
  const social = lake || area?.indoor ? area.hero : plaza.hero
  if (social.balloon && !dancePaused && wallDelta > delta) tickBalloon(social, wallDelta - delta)
  document.body.classList.toggle('airMove', !!social.balloon)
  social.roam =
    !!(inTown || lake || area?.indoor) &&
    !panel &&
    !bagUI.active &&
    !phone.active &&
    (area
      ? area.roaming && !social.swim
      : !plaza.bike &&
        !plaza.swim &&
        !plaza.door &&
        !plaza.fishing &&
        !plaza.overview &&
        plaza.active < 0 &&
        !plaza.exitTime)
  if (place || phone.active) phone.tick(place, delta)
  else if (dancing === stageDance && !dancePaused) phone.presence({ zone: 'port', hero: performer })
  else if ((panel || plaza.hero.dance) && inPlaza && !area)
    phone.presence({
      zone: 'port',
      hero: dancePaused && dancing ? { ...plaza.hero, dance: null } : plaza.hero,
    })
  else if (area?.presence) phone.presence(area.presence())
  // Riding and fishing use local rigs. If the browser is put away, other
  // players can still see the resting animal at its spot in the social room.
  else if (inTown || lake)
    phone.presence(lake ? { zone: 'lake', hero: area.hero } : { zone: 'port', hero: plaza.hero }, true)
  else phone.presence()
  onlineCount()
  if (!panel) t += delta
  motor(inPlaza && !panel && document.hasFocus() ? plaza.bike : null)
  if (inPlaza && !panel && plaza.fishing && !area) {
    area = openCamp(
      view,
      order[0],
      bag,
      bagUI,
      () => {
        plaza.stop()
        area = null
        acc = 0
        festivities()
      },
      {
        plaza,
        step(dt) {
          plaza.step({}, dt)
          physics.step(plaza, order, dt, !style.legs)
          if (plaza.sound) {
            sound(plaza.sound)
            plaza.sound = null
          }
        },
        draw(t, elapsed) {
          physics.interpolate(1)
          view.drawPlaza(plaza, t, elapsed, order, players)
        },
      }
    )
  }
  if (area && !panel) {
    area.step(phone.active || social.balloon ? { x: 0, z: 0 } : readInputs(1)[0], t, delta)
    if (area?.indoor) roomTools()
    phone.after()
    requestAnimationFrame(frame)
    return
  }
  if (panel === 'roster') {
    // Capture the last full-size frame before using its renderer in the stage.
    if (!lineup.stage.contains($('world'))) {
      if (area?.lake || area?.indoor) area.redraw(t)
      else if (inPlaza) view.drawPlaza(plaza, t, delta, order, players)
      else view.draw(game, t, delta, !playing, order, tags)
    }
    selection.tick(delta)
    lineup.update()
    view.showLineup(lineup.stage, selection, delta)
    requestAnimationFrame(frame)
    return
  }
  if (area?.lake || area?.indoor) {
    if (plazaDirty) area.redraw(t)
    plazaDirty = false
    requestAnimationFrame(frame)
    return
  }
  if (inPlaza) {
    if (!panel) {
      acc += delta
      while (acc >= dt) {
        const keys = phone.active || social.balloon ? { x: 0, z: 0 } : readInputs(1)[0]
        if (bag.held && !plaza.bike) keys.hit = keys.tap = false
        if (!plaza.bike && !plaza.hero.flip && keys.jump && plaza.hero.on && !plaza.hero.preload)
          sound('jump')
        const door = plaza.door
        const next = plaza.step(keys, dt)
        if (!door && plaza.door && !plaza.door.exit) {
          const kind = destination(plaza.door.i)
          if (kind) view.beginRoom(kind)
        }
        // Give the door its full exit animation before delivering the car.
        if (afterDoor && !plaza.door) {
          const action = afterDoor
          afterDoor = undefined
          action()
        }
        physics.step(plaza, order, dt, !style.legs)
        if (plaza.sound) {
          sound(plaza.sound)
          plaza.sound = null
        }
        acc -= dt
        if (next >= 0) {
          sound('go')
          if (destination(next)) {
            enterRoom(next)
            requestAnimationFrame(frame)
            return
          }
          $('world').animate?.([{ opacity: 0.52 }, { opacity: 1 }], { duration: 255, easing: 'ease-out' })
          home(next)
          if (racing) return requestAnimationFrame(frame)
          break
        }
      }
      if (inPlaza) {
        $('guideHint').hidden = plaza.moved || plaza.active >= 0 || !!plaza.door
        festivities()
      }
    }
    if (inPlaza) {
      physics.interpolate(acc / dt)
      if (plazaDirty || !panel || panel === 'settings') view.drawPlaza(plaza, t, delta, order, players)
      phone.after()
      plazaDirty = false
      requestAnimationFrame(frame)
      return
    }
  }
  if (playing && !panel) {
    if (count > 0) {
      count -= delta
      const txt = count > 0 ? Math.ceil(count / 0.85) + '' : 'GO!'
      if (txt !== $('count').textContent) {
        $('count').textContent = txt
        sound(count > 0 ? 'count' : 'go')
      }
    } else if (!game.result) {
      if (count > -0.34) count -= delta
      else $('call').hidden = true
      acc += delta
      while (acc >= dt && !game.result) {
        game.step(readInputs(players))
        physics.step(game, order, dt, !style.legs)
        acc -= dt
      }
      for (const e of game.events) {
        if (e.type === 'note') {
          toast = 1.35
          $('toast').textContent = e.extra
        } else {
          view.burst(e)
          sound(e.type)
        }
      }
      game.events.length = 0
      toast -= delta
      $('toast').hidden = toast <= 0 || count > -0.34
      board()
    } else if ((endDelay += delta) > 0.78) {
      $('toast').hidden = $('call').hidden = true
      result()
    }
  }
  physics.interpolate(acc / dt)
  if (!panel || panel === 'settings' || (panel === 'wardrobe' && plazaDirty)) {
    view.draw(game, t, delta, !playing, order, tags)
    plazaDirty = false
  }
  requestAnimationFrame(frame)
}
try {
  startup.update('client')
  volume()
  const vmBuild = import.meta.env?.MODE === 'vm'
  if (vmBuild && location.hash.startsWith('#invite='))
    history.replaceState(null, '', location.pathname + location.search)
  const arriving = vmBuild
    ? fetch('/api/arrival', { method: 'POST', signal: AbortSignal.timeout(4000) })
        .then((r) => (r.status === 503 ? 'full' : r.ok ? r.json() : null))
        .catch(() => null)
    : null
  phone.prime()
  const mask = new Image()
  mask.src = shore
  const coastline = mask.decode().then(
    () => mask,
    () => undefined
  )
  const [scene] = await Promise.all([
    createView($('world'), startup.update, takeTownJob(), audioReady),
    initPhysics().then(() => startup.update('physics')),
  ])
  view = scene
  game = new Match(index, players, level)
  enterPlaza()
  await new Promise(requestAnimationFrame)
  // Do not gate play on fonts for a map that is still closed. drawChart
  // can also build it on demand if the player opens it immediately.
  Promise.all([document.fonts.ready, coastline])
    .then(([, mask]) => prepareChart(view.plan, mask))
    .catch((error) => console.warn('Không tải trước được bản đồ', error))
  startup.update('plaza')
  const spot = await arriving
  startup.update('arrival')
  if (spot === 'full') {
    radio.stop()
    startup.fail('Thị trấn đã đủ 40 người chơi. Vui lòng thử lại sau ít phút.')
  } else {
    if (spot && Number.isFinite(spot.x) && Number.isFinite(spot.z)) {
      plaza.prevCamX = plaza.camX = plaza.hero.x = spot.x
      plaza.prevCamZ = plaza.camZ = plaza.hero.z = spot.z
    }
    plaza.radio = radio.tick(true, audio, 0)
    view.drawPlaza(plaza, t, 0, order, players)
    startup.update('draw')
    await view.firstFrame()
    await startup.finish()
    view.warm(order[0], phone.state.finish, bag.book.rod)
    if (spot?.casino === 1 || spot?.casino === 2) await enterRoom(cafePad, spot.casino)
    prev = performance.now()
    requestAnimationFrame(frame)
  }
} catch (e) {
  console.error(e)
  radio.stop()
  startup.fail('Không thể tải cảnh 3D. Kiểm tra kết nối và bật WebGL 2 rồi thử lại.')
}
