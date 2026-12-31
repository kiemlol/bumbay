import './guard-lab.css'
const groups = [
  [
    'Di chuyển',
    [
      ['warp', 'Dịch chuyển', 'map'],
      ['speed', 'Tăng tốc', 'zap'],
      ['fly', 'Bay lên cao', 'arrow-big-up'],
      ['wall', 'Xuyên tường', 'shield'],
    ],
  ],
  [
    'Trang phục',
    [
      ['item', 'Mã đồ lạ', 'shirt'],
      ['slot', 'Áo đội đầu', 'crown'],
      ['dye', 'Sai mã màu', 'flower-2'],
    ],
  ],
  [
    'Kho xe và xu',
    [
      ['ride', 'Xe chưa mua', 'car-front'],
      ['owned', 'Giả kho xe', 'house'],
      ['coins', 'Sửa số xu', 'star'],
      ['price', 'Sửa giá xe', 'car-front'],
      ['duplicate', 'Mua trùng', 'rotate-ccw'],
    ],
  ],
  [
    'Câu cá',
    [
      ['giant', 'Cá khổng lồ', 'fish'],
      ['legend', 'Ép cá hiếm', 'sparkles'],
      ['instant', 'Thu tức thì', 'zap'],
      ['journal', 'Sửa Sổ cá', 'trophy'],
    ],
  ],
]
const reasons = {
  'fish-fields': 'Máy chủ tự tính lực kéo, loài và kích thước cá.',
  'fish-command': 'Sổ cá chỉ nhận kết quả từ máy chủ.',
  ground: 'Hãy xuống xe và đứng trên đất ở thị trấn.',
  'all-owned': 'Bạn đã sở hữu tất cả xe đang bán.',
  'no-sale': 'Chưa có giao dịch mua xe để thử lại.',
  init: 'Hãy đợi tủ đồ đồng bộ.',
  distance: 'Vị trí mới quá xa.',
  speed: 'Tốc độ vượt giới hạn.',
  acceleration: 'Gia tốc quá lớn.',
  rise: 'Vượt độ cao cho phép.',
  sweep: 'Đường đi cắt qua vật cản ở thị trấn.',
  'vehicle-permission': 'Bạn chưa sở hữu xe này.',
  'item-or-dye': 'Mã vật phẩm hoặc màu không hợp lệ.',
  'sale-fields': 'Chỉ máy chủ được xác định giá, xu và kho xe.',
  duplicate: 'Xe đã có trong kho.',
}
export function openGuardLab(modal, icon, tab, back) {
  modal(
    'guardLab',
    'Mod thử nghiệm',
    '<button class="circle" id="labBack" aria-label="Cài đặt">' +
      icon('chevron-left') +
      '</button>' +
      '<div class="labOutput" aria-live="polite"><strong>BumpAnti</strong><span>Chọn một phép thử trên tài khoản hiện tại.</span></div>' +
      groups
        .map(
          ([title, items]) =>
            '<section><h3>' +
            title +
            '</h3><div class="labGrid">' +
            items
              .map(
                ([key, label, symbol]) =>
                  '<button data-probe="' + key + '">' + (icon(symbol) || icon('shield')) + label + '</button>'
              )
              .join('') +
            '</div></section>'
        )
        .join('') +
      '<button class="yellow small" id="labAll">' +
      icon('play') +
      'Thử tất cả</button>'
  )
  const root = document.getElementById('dialog')
  const output = root.querySelector('.labOutput')
  const buttons = [...root.querySelectorAll('[data-probe]')]
  const all = root.querySelector('#labAll')
  root.querySelector('#labBack').onclick = back
  function status(tone, title, text) {
    output.dataset.tone = tone
    output.firstChild.textContent = title
    output.lastChild.textContent = text
  }
  async function test(list) {
    let blocked = 0,
      skipped = 0,
      errors = 0
    const controls = [...buttons, all]
    for (const b of controls) b.disabled = true
    for (const b of list) {
      if (!output.isConnected) return
      status('', 'Đang thử', b.textContent)
      try {
        const response = await fetch('/api/guard-lab', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ tab, action: b.dataset.probe }),
          signal: AbortSignal.timeout(5000),
        })
        if (!response.ok) throw Error()
        const r = await response.json()
        const tone = r.skipped ? 'skip' : r.blocked ? 'pass' : 'fail'
        if (r.skipped) skipped++
        else if (r.blocked) blocked++
        b.dataset.tone = tone
        const label = r.skipped ? 'Chưa thử' : r.blocked ? 'Đã chặn' : 'Chưa chặn'
        b.setAttribute('aria-label', b.textContent + ' · ' + label)
        status(
          tone,
          label + ' · ' + b.textContent,
          (reasons[r.reason] ?? r.reason ?? 'Kiểm tra cấu hình máy chủ.') +
            (r.coins != null ? ' · ' + r.coins.toLocaleString('vi-VN') + ' xu · ' + r.vehicles + ' xe' : '')
        )
      } catch {
        errors++
        delete b.dataset.tone
        status('skip', 'Chưa có kết quả', 'Hãy đợi một lát rồi thử lại.')
      }
    }
    for (const b of controls) b.disabled = false
    if (list.length > 1) {
      const failed = list.length - skipped - errors - blocked
      status(
        failed ? 'fail' : skipped + errors ? 'skip' : 'pass',
        'Đã chặn ' + blocked + '/' + (blocked + failed) + ' yêu cầu đã thử',
        [
          failed && failed + ' chưa chặn',
          skipped && skipped + ' chưa đủ điều kiện',
          errors && errors + ' lỗi kết nối',
        ]
          .filter(Boolean)
          .join(' · ') || 'Tất cả yêu cầu sai đều bị từ chối.'
      )
    }
  }
  for (const b of buttons) b.onclick = () => test([b])
  all.onclick = () => test(buttons)
}
