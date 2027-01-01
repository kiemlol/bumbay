import { publicPlate, frames, titles } from './nameplates.js'
import { frameNames, titleNames, frameIcon, titleIcon, plateArt } from './plate-art.js'
import './plate-art.css'
import './plate-picker.css'

const lock =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0110 0v3M12 14v4"/></svg>'

export function platePicker(modal, phone, portrait, icon) {
  const check = '<span class="plateCheck">' + icon('check') + '</span>'
  modal(
    'plateRoom',
    'Bảng tên',
    `
    <div class="plateScenery">
      <div id="plateSample" aria-live="polite"></div>
      <img draggable="false" alt="">
    </div>
    <form id="plateControls">
      <div class="plateHeading"><h3>Khung tên</h3><span id="frameName"></span></div>
      <div class="plateSwatches" role="group" aria-label="Khung tên">
        ${frames.map((key) => `<button type="button" class="frame-${key}" data-frame="${key}" aria-label="${frameNames[key]}" title="${frameNames[key]}">${frameIcon(key)}${check}</button>`).join('')}
      </div>
      <div class="plateHeading"><h3>Danh hiệu</h3></div>
      <div class="plateBadges" role="group" aria-label="Danh hiệu">
        ${titles.map((key) => `<button type="button" data-title="${key}" aria-label="${titleNames[key]}">${titleIcon(key)}${check}${key === 'admin' ? '<span id="plateLock">' + lock + '</span>' : ''}</button>`).join('')}
      </div>
      <div id="inviteBadge" hidden>
        <input type="password" autocomplete="off" autocapitalize="characters" maxlength="80" aria-label="Mã mời Admin" placeholder="Mã mời Admin" spellcheck="false">
      </div>
      <div class="plateNotice" role="status"></div>
      <button class="yellow" id="applyPlate" type="submit" disabled>Áp dụng</button>
    </form>`
  )
  const form = document.getElementById('plateControls')
  const sample = document.getElementById('plateSample')
  sample.nextElementSibling.src = portrait
  const find = (s) => form.querySelector(s)
  const apply = find('#applyPlate'),
    notice = find('.plateNotice'),
    code = find('input')
  let owner,
    current,
    title,
    frame,
    canWear,
    busy = false
  const locked = () => title === 'admin' && !canWear
  const online = import.meta.env?.MODE === 'vm'
  const buttons = [...form.querySelectorAll('button[type=button]')]
  function draw() {
    if (!form.isConnected) return
    const same = current && current.title === title && current.frame === frame
    if (current) sample.innerHTML = plateArt({ name: current.name, frame, title })
    find('#frameName').textContent = frameNames[frame] || ''
    for (const el of buttons) {
      el.disabled = !current || busy
      el.setAttribute(
        'aria-pressed',
        (el.dataset.frame === frame && !!frame) || (el.dataset.title === title && !!title)
      )
    }
    find('#plateLock').hidden = !!canWear
    find('#inviteBadge').hidden = !locked() || !online
    code.disabled = !locked() || busy
    code.required = locked() && online
    if (!locked()) code.value = ''
    apply.disabled = busy || same || (locked() && !online)
    apply.innerHTML = busy
      ? 'Đang lưu…'
      : !current
        ? 'Thử lại'
        : same
          ? icon('check') + 'Đang dùng'
          : locked()
            ? online
              ? 'Mở khóa và áp dụng'
              : 'Chỉ xem thử'
            : 'Áp dụng'
  }
  for (const el of buttons)
    el.onclick = () => {
      notice.textContent = ''
      frame = el.dataset.frame || frame
      title = el.dataset.title || title
      draw()
    }
  function read(data) {
    owner = data.me
    canWear = data.canWearAdmin === true
    current = publicPlate(data.hub.users[owner], canWear)
    ;({ title, frame } = current)
  }
  async function load() {
    apply.disabled = true
    try {
      read(await phone.profile())
      notice.textContent = ''
    } catch {
      notice.textContent = 'Chưa tải được hồ sơ.'
    }
    draw()
  }
  code.onkeydown = (e) => {
    if (e.key !== 'Escape') e.stopPropagation()
  }
  form.onsubmit = async (e) => {
    e.preventDefault()
    if (busy) return
    if (!current) return load()
    busy = true
    notice.textContent = ''
    draw()
    try {
      if (locked()) {
        if (!online) return
        const response = await fetch('/api/join', {
          method: 'POST',
          headers: { 'X-Bay-Badge': 'admin' },
          body: code.value.trim(),
          signal: AbortSignal.timeout(11000),
          redirect: 'error',
        })
        code.value = ''
        if (!response.ok) {
          notice.textContent =
            response.status === 403
              ? 'Mã mời Admin chưa đúng.'
              : response.status === 401
                ? 'Hãy đăng nhập lại.'
                : 'Chưa mở khóa được. Thử lại sau nhé.'
          return
        }
        canWear = true
      }
      read(await phone.wearPlate(owner, frame, title))
    } catch {
      notice.textContent = 'Chưa lưu được. Hãy thử lại.'
    } finally {
      busy = false
      draw()
    }
  }
  load()
}
