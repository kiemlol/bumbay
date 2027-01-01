import roadster from './menu/vehicle5.webp?inline'
import puppy from './menu/pet0.webp?inline'
import './room-screen.css'

// Lightweight vector scenes stay on screen while WebGL changes destinations.
// Keep the focus inside the central 350 units, even on very tall phones.
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')
function lake() {
  const pines = (x, y, n, gap, scale, color) =>
    '<g fill="' +
    color +
    '">' +
    repeat(n, (i) => {
      const size = (0.54 + ((i * 17) % 11) * 0.056) * scale
      return `<use href="#fir" transform="translate(${x + gap * i} ${y + Math.sin(i) * 8}) scale(${size})"/>`
    }) +
    '</g>'
  return `<defs>
    <linearGradient id="dawn" x2="0" y2="1">
      <stop stop-color="#468fd2"/><stop offset=".5" stop-color="#92e0e9"/>
      <stop offset=".86" stop-color="#ffe4a5"/><stop offset="1" stop-color="#ffb777"/>
    </linearGradient>
    <linearGradient id="lagoon" x2=".04" y2="1">
      <stop stop-color="#a0e3cb"/><stop offset=".3" stop-color="#39c4c5"/><stop offset="1" stop-color="#115477"/>
    </linearGradient>
    <radialGradient id="sunrise"><stop stop-color="#ffdc83"/><stop offset="1" stop-color="#ffde8b" stop-opacity="0"/></radialGradient>
    <path id="fir" d="M-4 0v-22l-27 3 19-32-13 2 16-28-10 2L0-120l18 45-9-2 15 28-12-2 19 32-27-3V0Z"/>
    <path id="bird" fill="#2c7180" d="M0 0q16 -2 22 10Q32-3 49 1 29 2 22 17 16 5 0 0"/>
    <path id="cloud" fill="#fffceb" d="M0 0q14-12 34-12 15-33 51-17 49-71 89-2 36-3 44 19 28-2 43 12Z"/>
  </defs>
  <path fill="url(#dawn)" d="M0 0h1600v430H0z"/>
  <circle cx="864" cy="273" r="208" fill="url(#sunrise)"/>
  <circle cx="864" cy="273" r="75" fill="#ffefad" opacity=".48"/>
  <circle cx="864" cy="273" r="60" fill="#ffffdc"/>
  <g class="roomWind" opacity=".8">
    <use href="#cloud" x="466" y="225"/><use href="#cloud" x="925" y="174"/>
    <use href="#cloud" x="1300" y="300"/><use href="#cloud" x="120" y="130"/>
  </g>
  <use href="#bird" transform="translate(751 203) scale(.68)"/>
  <use href="#bird" transform="translate(714 224) scale(.45)"/>
  <path fill="#79afbc" d="M0 207 195 300 420 192 580 319 689 269 829 347 1018 234 1156 318 1340 206 1600 312V412H0Z"/>
  <path fill="#fff3d5" d="M345 228 420 192 465 228 412 215 397 228 388 219ZM951 274 1018 234 1089 277 1019 252 1001 266 988 261Z"/>
  <path fill="#539aa3" d="M0 325Q219 230 504 320T865 357Q1161 237 1600 310V425H0Z"/>
  ${pines(10, 401, 82, 20, 0.46, '#39848a')}
  <path fill="#39848a" d="M0 371Q366 327 707 388T1177 369L1600 307V440H0Z"/>
  <path fill="url(#lagoon)" d="M0 405h1600v445H0z"/>
  <g fill="#fff7c2" class="roomGlow">
    ${repeat(15, (i) => `<rect x="${812 + Math.sin(i * 7) * 24 + i * 3}" y="${406 + i * 7}" width="${90 - i * 3}" height="3" rx="2"/>`)}
  </g>
  ${pines(0, 430, 13, 48, 1.62, '#136067')}
  ${pines(1005, 437, 18, 36, 1.26, '#166d70')}
  <path fill="#1c7776" d="M940 436Q1150 357 1600 351V482L1025 452ZM0 324Q526 322 704 431L0 493Z"/>
  <path fill="none" stroke="#adfff4" stroke-width="3" stroke-linecap="round" opacity=".7" d="M181 493h176m58-11h117m426-21h118m110 16h219m-671 42h132m-93 17h30m95-49h62"/>
  ${pines(0, 494, 16, 42, 2.25, '#104953')}
  <path fill="#194e50" d="M0 425L659 444Q796 444 877 491L835 514 621 552 0 669Z"/>
  <path fill="#83b645" d="M0 410L624 428Q812 436 877 491L742 496 536 485 0 601Z"/>
  <path fill="#ffd060" d="M516 460Q779 431 864 486L747 487Z"/>
  <path fill="#073e49" d="M585 460L630 229 681 464Z"/>
  ${pines(573, 478, 3, 57, 2.3, '#114f4b')}
  <path fill="#ffab25" d="M589 460l101-125 96 17 69 120-136-4Z"/>
  <path fill="#ed7334" d="M691 335l96 17 68 120-99-12Z"/>
  <path fill="#85392f" d="M632 461l56-103 56 109Z"/>
  <path fill="#ffdc6b" d="M589 460l99-125-29 91-35 36Zm102-121 64 123-31-28Z"/>
  <path stroke="#fff0ad" stroke-width="4" fill="none" d="M550 468 685 331l85 156m16-140 93 140"/>
  <path stroke="#72442f" stroke-width="5" d="M829 289v180"/>
  <path fill="none" stroke="#513738" stroke-width="3" d="M547 257Q680 376 829 300"/>
  ${repeat(10, (i) => `<g transform="translate(${570 + i * 26} ${280 + 17 * i - 1.62 * i * i})"><circle r="14" fill="url(#sunrise)"/><circle r="5.5" fill="#fff5a1"/></g>`)}
  <image href="${puppy}" x="665" y="354" width="124" height="124"/>
  <path fill="#713e35" d="M632 477h209v25H632zM654 501h12v24h-12zM819 501h12v16h-12z"/>
  <path stroke="#8b4d35" stroke-width="2" fill="#f2ad5b" d="M632 477l12-11h182l15 11Z"/>
  <path fill="#bd7242" d="M632 479h209v12H632z"/>
  <path stroke="#8c5334" stroke-width="2" d="M676 466v25m49-25v25m56-25v25"/>
  <g fill="#fff4bb"><circle cx="660" cy="485" r="2"/><circle cx="824" cy="485" r="2"/></g>
  <g fill="none" stroke-linecap="round">
    <path stroke="#603c31" stroke-width="7" d="M766 467Q876 265 935 349"/>
    <path stroke="#ffd881" stroke-width="3" d="M781 440Q877 267 935 349"/>
    <path stroke="#ffe9bd" stroke-width="1.6" d="M935 349v133"/>
    <path stroke="#fffad7" stroke-width="2" d="M920 483h30"/>
  </g>
  <ellipse cx="766" cy="456" rx="10" ry="8" fill="#df9a57" stroke="#bc7748" stroke-width="2"/>
  <path fill="none" stroke="#ffe4a4" stroke-width="2" stroke-linecap="round" d="M762 454l1 4m4-5 1 4"/>
  <g class="roomBob"><path fill="#d74832" d="M926 477q2-15 9-15t9 15Z"/><path fill="ivory" d="M926 477h18l-4 5h-10Z"/></g>
  <path stroke="#ffe6ab" fill="none" stroke-width="2" d="M907 484q29 8 56 0m-51 13h26m-99 25h49"/>
  <path fill="#115d61" d="M1600 469Q1206 439 915 618L0 672V850H1600Z"/>
  ${pines(1160, 566, 9, 58, 3, '#0c4f50')}
  <path fill="#093e44" d="M0 469Q346 428 656 606T1600 493V850H0Z"/>
  <path fill="#0a4248" d="M0 549Q513 622 752 656Q1218 582 1600 495V850H0Z"/>
  ${repeat(24, (i) => {
    const x = 16 + 70 * i
    const y = 691 - Math.abs(x - 740) * 0.15 + 17 * Math.sin(i * 5)
    return `<path transform="translate(${x} ${y}) rotate(${18 * Math.sin(i * 2)}) scale(${0.57 + 0.34 * Math.sin(i * 4)})" fill="${i % 2 ? '#226757' : '#0b554f'}" d="M0 0q-35-20-43-63 27 12 36 39-7-43 4-67 11 24 9 67 10-25 36-39-9 44-42 63Z"/>`
  })}
  <g class="roomGlow">
    ${repeat(22, (i) => `<circle cx="${56 + i * 72}" cy="${572 + Math.sin(i * 17) * 37}" r="${(i % 3) + 1.4}" fill="#fff198"/>`)}
  </g>
  `
}
function casino() {
  const card = (angle, ink, sign, mascot = false) => `
    <g transform="rotate(${angle} 800 490)">
      <rect x="714" y="244" width="172" height="242" rx="14" fill="#791b43" stroke="#531534" stroke-width="7"/>
      <rect x="714" y="236" width="172" height="242" rx="14" fill="url(#ivory)" stroke="#ffc053" stroke-width="4"/>
      <rect x="722" y="244" width="156" height="226" rx="9" fill="none" stroke="#e4a94e" stroke-width="2"/>
      <g fill="${ink}" text-anchor="middle" font-family="Nunito, sans-serif" font-weight="1000">
        <text x="742" y="277" font-size="33">A</text>
        ${
          mascot
            ? ''
            : `<text x="858" y="277" font-size="33">A</text>
        <use href="#${sign}" transform="translate(858 294) scale(.5)"/>`
        }
        <use href="#${sign}" transform="translate(742 294) scale(.5)"/>
        <use href="#${sign}" transform="translate(858 431) rotate(180) scale(.5)"/>
        ${
          mascot
            ? `<circle cx="800" cy="362" r="66" fill="#ce403b" stroke="#f8ad35" stroke-width="5"/>
          <clipPath id="puppyPortrait"><circle cx="800" cy="362" r="65"/></clipPath>
          <image href="${puppy}" x="724" y="290" width="152" height="152" clip-path="url(#puppyPortrait)"/>`
            : `<use href="#${sign}" transform="translate(800 359) scale(2)"/>`
        }
      </g>
    </g>`
  const chip = (x, y, r, color) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(.91 .71)">
    <circle cy="9" r="41" fill="#481332"/><circle r="41" fill="${color}" stroke="#ffc870" stroke-width="3"/>
    <circle r="34" stroke="#fff7d4" fill="none" stroke-width="10" stroke-dasharray="13.35 13.35"/>
    <circle r="23" stroke="#ffe894" fill="none" stroke-width="2"/>
    <use href="#diamond" fill="#ffe894" transform="scale(.66)"/>
  </g>`
  return `<defs>
    <radialGradient id="velvet"><stop stop-color="#ff8354"/><stop offset=".56" stop-color="#a41d43"/><stop offset="1" stop-color="#300d2f"/></radialGradient>
    <linearGradient id="ivory" x2=".35" y2="1"><stop stop-color="#fffbdc"/><stop offset=".64" stop-color="#fffef9"/><stop offset="1" stop-color="#ffd196"/></linearGradient>
    <linearGradient id="drape"><stop stop-color="#4f0824"/><stop offset=".4" stop-color="#c42438"/><stop offset=".8" stop-color="#6f092d"/><stop offset="1" stop-color="#460626"/></linearGradient>
    <radialGradient id="bulb"><stop stop-color="#fff9d4"/><stop offset=".24" stop-color="#fff796"/><stop offset=".35" stop-color="#ffbd36" stop-opacity=".8"/><stop offset="1" stop-color="#fe7349" stop-opacity="0"/></radialGradient>
    <path id="diamond" d="M0-24 17 0 0 24-17 0Z"/>
    <path id="heart" d="M0 21C-46-11-15-32 0-14 15-32 46-11 0 21"/>
    <path id="spade" d="M0-23C-42 5-14 24-3 12L-8 22H8L3 12C14 24 42 5 0-23"/>
    <path id="gleam" d="M0-26Q3-2 18 0 3 2 0 26-3 2-18 0-3-2 0-26"/>
    <g id="curtain">
      ${repeat(9, (i) => `<path fill="url(#drape)" d="M${i * 87 - 55} 0h120Q${i * 64} 450 ${i * 49} 839H${i * 49 - 125}Q${i * 55} 420 ${i * 87 - 55} 0"/>`)}
      <path d="M770-6Q632 296 353 386L452 850H0V0Z" fill="#4c0929" opacity=".33"/>
      <path d="M773-6Q633 302 357 394" fill="none" stroke="#ffbe59" stroke-width="9"/>
      <path d="M797-6Q639 321 357 408" fill="none" stroke="#ef8e42" stroke-width="3"/>
      ${repeat(16, (i) => `<circle cx="${761 - i * 17 - i * i * 0.6}" cy="${45 + i * 34 - i * i * 0.73}" r="19" fill="url(#bulb)"/>`)}
    </g>
  </defs>
  <rect width="1600" height="850" fill="#300d2f"/>
  <ellipse cx="800" cy="387" rx="757" ry="485" fill="url(#velvet)"/>
  <g fill="#ffb862" opacity=".1">
    ${repeat(26, (i) => `<path transform="rotate(${(i * 360) / 26} 800 415)" d="M800 415 762-11H820Z"/>`)}
  </g>
  <g fill="none" stroke="#f9ae48">
    <circle cx="800" cy="434" r="247" stroke-width="3"/>
    <circle cx="800" cy="434" r="218" stroke-width="2"/>
  </g>
  <g class="roomGlow">
    ${repeat(46, (i) => `<circle cx="800" cy="202" r="21" fill="url(#bulb)" transform="rotate(${(i * 360) / 46} 800 434)"/>`)}
  </g>
  <use href="#curtain"/><use href="#curtain" transform="translate(1600) scale(-1 1)"/>
  <ellipse cx="800" cy="729" rx="770" ry="297" fill="#550e2c" stroke="#b45b44" stroke-width="23"/>
  <ellipse cx="800" cy="729" rx="733" ry="284" fill="#0b5355" stroke="#ffc660" stroke-width="7"/>
  <ellipse cx="800" cy="729" rx="688" ry="260" fill="none" stroke="#e69c54" stroke-dasharray="8 8" stroke-width="3"/>
  <ellipse cx="800" cy="493" rx="190" ry="21" fill="#071c2f" opacity=".6"/>
  <g class="roomBob">
    ${card(-25, '#d3353c', 'heart')}${card(25, '#182540', 'spade')}${card(0, '#d3353c', 'diamond', true)}
  </g>
  ${chip(686, 481, -8, '#d53241')}${chip(686, 468, -8, '#d53241')}${chip(925, 479, 14, '#502788')}
  <g class="roomGlow" fill="#fff4b6">
    ${[
      [654, 212, 1],
      [934, 248, 0.65],
      [837, 209, 0.54],
      [696, 380, 0.43],
      [950, 413, 0.73],
      [604, 449, 0.52],
      [918, 147, 0.53],
      [757, 506, 0.5],
      [571, 282, 1],
      [1051, 305, 0.82],
    ]
      .map(([x, y, s]) => `<use href="#gleam" transform="translate(${x} ${y}) scale(${s})"/>`)
      .join('')}
  </g>`
}

function motors() {
  return `
  <defs>
    <radialGradient id="studio"><stop stop-color="#1e6b88"/><stop offset=".62" stop-color="#122a51"/><stop offset="1" stop-color="#090f2a"/></radialGradient>
    <linearGradient id="lit" x2="0" y2="1"><stop stop-color="#80fdff" stop-opacity=".52"/><stop offset="1" stop-color="#4cceff" stop-opacity="0"/></linearGradient>
    <linearGradient id="raceway" x2="0" y2="1"><stop stop-color="#3487a5"/><stop offset="1" stop-color="#171333"/></linearGradient>
    <pattern id="checks" width="44" height="44" patternUnits="userSpaceOnUse"><path fill="#b5fff8" d="M0 0h22v22H0zM22 22h22v22H22z"/></pattern>
    <g id="pavilion">
      <path fill="#0b1930" stroke="#1a5072" stroke-width="7" d="M50 80H467L565 365H50Z"/>
      <path d="M-20 186H415L516 358" fill="none" stroke="#23e7f4" stroke-width="9"/>
      <path d="M-20 204H405L494 358" fill="none" stroke="#16aac8" stroke-width="3"/>
      <path fill="url(#checks)" opacity=".65" d="M0 264H411L435 308H0Z"/>
      <path d="M0 354H470" stroke="#ff9751" stroke-width="10"/>
      <path fill="url(#lit)" d="M486 28H607L839 493H344Z"/>
      <path fill="url(#lit)" d="M694 103H738L894 480H576Z"/>
      ${repeat(4, (i) => `<path d="M${575 + i * 20} 280l-29 44h12l29-44" fill="#ffca71"/>`)}
    </g>
  </defs>
  <path fill="url(#studio)" d="M0 0h1600v850H0z"/>
  <use href="#pavilion"/><use href="#pavilion" transform="translate(1600 0) scale(-1 1)"/>
  <g fill="none" stroke="#76f7ff">
    <ellipse cx="800" cy="6" rx="492" ry="97" stroke-width="12"/>
    <ellipse cx="800" cy="4" rx="550" ry="129" stroke-width="4"/>
  </g>
  <path fill="url(#raceway)" d="M0 374h1600v480H0Z"/>
  <g stroke="#a9ffff" opacity=".21" stroke-width="2">
    ${repeat(19, (i) => `<path d="M800 335L${(i - 9) * 376 + 800} 850"/>`)}
    ${repeat(7, (i) => `<path d="M0 ${380 + i * i * 14}h1600"/>`)}
  </g>
  <g fill="none" stroke-width="4" stroke="#ffae58">
    <ellipse cx="800" cy="489" rx="426" ry="91"/>
    <ellipse cx="800" cy="489" rx="448" ry="97" stroke-dasharray="23 17"/>
  </g>
  <ellipse cx="800" cy="494" rx="326" ry="66" fill="#13192c" stroke="#75fcff" stroke-width="7"/>
  <ellipse cx="800" cy="476" rx="325" ry="59" fill="#346080" stroke="#fff8c1" stroke-width="5"/>
  <ellipse cx="800" cy="477" rx="224" ry="44" fill="#233850"/>
  <ellipse cx="800" cy="474" rx="146" ry="33" fill="#10223a"/>
  <image href="${roadster}" x="601" y="234" width="398" height="303"/>
  ${repeat(22, (i) => `<path transform="translate(${((i * 271 + 19) % 1512) + 44} ${((i * 47 + 5) % 314) + 105}) scale(${0.37 + (i % 4) * 0.17})" fill="#ffeda5" d="M0 -13L3 -3L11 0L3 3L0 13L-3 3L-11 0L-3 -3Z"/>`)}
  `
}
function phase(kind, n) {
  const camp = kind === 'camp'
  if (kind === 'garage' && n < 90) {
    if (n < 50) return 'Đang tải gara'
    if (n < 73) return 'Đang lắp bệ trưng bày'
    if (n < 81) return 'Đang đưa xe vào vị trí'
    return n === 86 ? 'Đang mở cửa gara' : 'Đang bật đèn trưng bày'
  }
  if (n < 50) return camp ? 'Đang tải khu cắm trại' : 'Đang tải sảnh casino'
  if (n < 55) return 'Đang mở dữ liệu'
  if (n < 73)
    return camp ? (n < 62 ? 'Đang dựng đảo và rừng thông' : 'Đang dựng bến câu') : 'Đang xếp bàn bài'
  if (n < 81) return camp ? 'Đang dựng trại bên hồ' : 'Đang trang trí sảnh'
  if (n === 86) return camp ? 'Đang trở lại trại' : 'Đang trở lại casino'
  if (n < 90) return camp ? 'Đang lên màu mặt hồ' : 'Đang bật đèn sân khấu'
  if (n < 100) return 'Đang chuẩn bị khung hình'
  return 'Sẵn sàng!'
}
const paint = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))

// A retained room only needs one live frame. Avoid rebuilding the full
// dialog or flashing it on screen, but still cover a slow GPU and errors.
export function roomScreen(kind, ready = false) {
  if (!ready) return loadingDialog(kind)
  let dialog,
    progress = 86
  const show = () => (dialog ??= loadingDialog(kind))
  const timer = setTimeout(() => show().report(progress), 180)
  return {
    report(n) {
      if (n === 100) clearTimeout(timer)
      progress = Math.max(n, progress)
      dialog?.report(progress)
    },
    retry() {
      clearTimeout(timer)
      return show().retry()
    },
    remove() {
      clearTimeout(timer)
      dialog?.remove()
    },
  }
}
function loadingDialog(kind) {
  const camp = kind === 'camp'
  const node = document.createElement('dialog')
  node.id = 'roomLoading'
  node.dataset.room = kind
  node.setAttribute('aria-labelledby', 'roomTitle')
  node.innerHTML = `
    <svg class="roomArt" aria-hidden="true" viewBox="0 0 1600 850" preserveAspectRatio="xMidYMid slice">${camp ? lake() : kind === 'garage' ? motors() : casino()}</svg>
    <div class="roomBrand" aria-hidden="true"></div>
    <div class="roomCaption">
      <h1 id="roomTitle">${camp ? 'Trại Hồ Thông' : kind === 'garage' ? 'Gara Vịnh Bông' : 'Casino Vịnh Bông'}</h1>
      <div class="roomMeter">
        <div class="roomLabel"><span role="status"></span><strong></strong></div>
        <div role="progressbar" aria-label="Tiến trình tải" aria-valuemin="0" aria-valuemax="100"><div></div></div>
      </div>
      <div class="roomError" hidden>
        <span role="alert">Chưa tải được khu vực này.</span>
        <div><button type="button">Về thị trấn</button><button type="button">Thử lại</button></div>
      </div>
    </div>`
  const find = (s) => node.querySelector(s)
  // Clone the logo with its own paint servers. The original HUD can be hidden.
  const logo = document.querySelector('.logo svg')
  if (logo)
    find('.roomBrand').innerHTML = logo.outerHTML
      .replaceAll('bayBrand', 'roomBrandMark')
      .replaceAll('word', 'roomWord')
      .replaceAll('lemon', 'roomLemon')
  const status = find('[role=status]')
  const bar = find('[role=progressbar]')
  const percent = find('strong')
  const error = find('.roomError')
  document.body.append(node)
  node.oncancel = (e) => e.preventDefault()
  node.showModal()
  let shown = 0
  return {
    report(n) {
      if (n < shown) return
      shown = n
      const label = phase(kind, n)
      if (label !== status.textContent) status.textContent = label
      percent.textContent = n + '%'
      bar.setAttribute('aria-valuenow', n)
      bar.firstElementChild.style.transform = 'scaleX(' + n / 100 + ')'
      // Let byte events coalesce. Yield before CPU work and the first draw.
      if (n === 8 || n === 73 || n === 81 || n === 94) return paint()
      if (n === 100) return new Promise(requestAnimationFrame)
    },
    async retry() {
      find('.roomMeter').hidden = true
      error.hidden = false
      const again = await new Promise((resolve) => {
        const [back, retry] = error.querySelectorAll('button')
        back.onclick = () => resolve(false)
        retry.onclick = () => resolve(true)
        retry.focus()
      })
      error.hidden = true
      shown = 0
      find('.roomMeter').hidden = false
      return again
    },
    remove() {
      node.close()
      node.remove()
    },
  }
}
