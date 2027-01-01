// Parallel downloads finish in different orders. Each task owns one share
// of the meter. Only the GPU fence can light the last three percent.
const weights = {
  client: 6,
  physics: 5,
  town: 42,
  crew: 20,
  scene: 11,
  arrival: 5,
  plaza: 4,
  draw: 4,
  frame: 3,
}

export function startupProgress(report) {
  const completed = {}
  let total = 0,
    last = 0
  return (task, fraction = 1) => {
    const before = completed[task] ?? 0
    const amount = Math.min(1, fraction)
    if (!(amount > before)) return
    total += (amount - before) * weights[task]
    completed[task] = amount
    const value = Math.floor(total + 1e-6)
    if (value === last) return
    last = value
    const phase =
      value === 100
        ? 'Sẵn sàng!'
        : completed.draw
          ? 'Đang mở cổng thị trấn'
          : completed.arrival && completed.plaza
            ? 'Đang chuẩn bị khung hình'
            : completed.scene
              ? completed.plaza
                ? 'Đang kết nối thị trấn'
                : 'Đang vào quảng trường'
              : completed.town === 1 && completed.crew === 1
                ? 'Đang dựng quảng trường'
                : completed.town === 1
                  ? 'Đang đón các bạn thú'
                  : 'Đang tải Thị trấn Vịnh Bông'
    report(value, phase)
  }
}

export function launchScreen(root) {
  const bar = root.querySelector('[role=progressbar]')
  const label = root.querySelector('[role=status]')
  const number = root.querySelector('strong')
  let settled = false
  const update = startupProgress((n, phase) => {
    if (settled) return
    if (label.textContent !== phase) label.textContent = phase
    number.textContent = n + '%'
    bar.setAttribute('aria-valuenow', n)
    bar.style.setProperty('--loaded', n + '%')
    bar.style.setProperty('--fraction', n / 100)
  })
  update('client', 1 / 6)
  return {
    update,
    fail(message) {
      settled = true
      number.hidden = bar.hidden = true
      label.textContent = message
      const retry = root.querySelector('.retryBay')
      retry.hidden = false
      retry.onclick = () => location.reload()
    },
    async finish() {
      update('frame')
      settled = true
      await new Promise(requestAnimationFrame)
      root.hidden = true
      root.replaceChildren()
    },
  }
}
