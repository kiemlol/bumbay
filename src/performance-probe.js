// Opt-in diagnostics. No GPU readback, extra animation loop or changes to delta.
// A sample is the unclamped rAF interval between callbacks that actually
// rendered to the default framebuffer, not the time taken by the GPU.
export const MAX_SAMPLES = 120000
export const MAX_DURATION_MS = 15 * 60 * 1000
const thresholds = [1000 / 120, 1000 / 60, 20, 1000 / 30, 50]
const round = (n) => Math.round(n * 1000) / 1000

export function performanceRequested(search) {
  return new URLSearchParams(search).get('perf') === '1'
}

export function summarize(intervals) {
  const sorted = [...intervals].sort((a, b) => a - b)
  const count = sorted.length
  const total = sorted.reduce((sum, ms) => sum + ms, 0)
  const percentile = (p) => (count ? round(sorted[Math.max(0, Math.ceil(p * count) - 1)]) : null)
  return {
    intervals: count,
    measuredMs: round(total),
    averageFps: total ? round((count * 1000) / total) : null,
    frameTimeMs: {
      min: percentile(0),
      mean: count ? round(total / count) : null,
      p50: percentile(0.5),
      p95: percentile(0.95),
      p99: percentile(0.99),
      max: percentile(1),
    },
    overBudget: thresholds.map((ms) => {
      const frames = sorted.filter((value) => value > ms).length
      return { thresholdMs: ms, frames, percent: count ? round((frames * 100) / count) : null }
    }),
  }
}

export class FrameMetrics {
  constructor(start, startedAt = new Date().toISOString()) {
    this.start = start
    this.startedAt = startedAt
    this.samples = []
    this.resolutions = []
    this.resolutionIds = new Map()
    this.resolutionChanges = []
    this.scenes = new Map()
    this.last = null
    this.lastResolutionId = null
    this.renderedFrames = 0
    this.noRenderCallbacks = 0
    this.interruptions = { hidden: 0, contextLost: 0 }
    this.live = { count: 0, ms: 0, slow: 0 }
  }
  interrupt(reason) {
    this.last = null
    if (reason in this.interruptions) this.interruptions[reason]++
    this.live = { count: 0, ms: 0, slow: 0 }
  }
  record(time, scene, resolution, keepGap = false) {
    if (!resolution) {
      this.noRenderCallbacks++
      if (!keepGap || this.last?.scene !== scene) this.last = null
      return
    }
    this.renderedFrames++
    this.scenes.set(scene, (this.scenes.get(scene) || 0) + 1)
    const key = JSON.stringify(resolution)
    let id = this.resolutionIds.get(key)
    if (id === undefined) {
      id = this.resolutions.length
      this.resolutionIds.set(key, id)
      this.resolutions.push({ id, ...resolution, renderedFrames: 0 })
    }
    this.resolutions[id].renderedFrames++
    const elapsed = Math.max(0, time - this.start)
    if (id !== this.lastResolutionId) {
      this.resolutionChanges.push({ elapsedMs: round(elapsed), resolutionId: id })
      this.lastResolutionId = id
    }
    if (this.last?.scene === scene) {
      const ms = time - this.last.time
      if (Number.isFinite(ms) && ms > 0 && this.samples.length < MAX_SAMPLES) {
        this.samples.push([elapsed, ms, scene, id])
        this.live.count++
        this.live.ms += ms
        if (ms > 20) this.live.slow++
      }
    }
    this.last = { time, scene }
  }
  takeLive() {
    const { count, ms, slow } = this.live
    this.live = { count: 0, ms: 0, slow: 0 }
    return { fps: ms ? (count * 1000) / ms : null, mean: count ? ms / count : null, slow }
  }
  limitReached(time) {
    return time - this.start >= MAX_DURATION_MS || this.renderedFrames + this.noRenderCallbacks >= MAX_SAMPLES
  }
  report(time, reason) {
    const groups = new Map([...this.scenes].map(([scene]) => [scene, []]))
    for (const [, ms, scene] of this.samples) groups.get(scene).push(ms)
    return {
      schemaVersion: 1,
      gameVersion: '10.0.0',
      startedAt: this.startedAt,
      stoppedAt: new Date().toISOString(),
      wallDurationMs: round(Math.max(0, time - this.start)),
      stopReason: reason,
      metric:
        'foreground requestAnimationFrame intervals between default-framebuffer renders in the same scene',
      renderedFrames: this.renderedFrames,
      noRenderCallbacks: this.noRenderCallbacks,
      interruptions: { ...this.interruptions },
      summary: summarize(this.samples.map(([, ms]) => ms)),
      byScene: [...groups].map(([scene, intervals]) => ({
        scene,
        renderedFrames: this.scenes.get(scene),
        ...summarize(intervals),
      })),
      resolutions: this.resolutions,
      resolutionChanges: this.resolutionChanges,
      sampleColumns: ['elapsedMs', 'frameTimeMs', 'scene', 'resolutionId'],
      samples: this.samples.map(([elapsed, ms, scene, id]) => [round(elapsed), round(ms), scene, id]),
    }
  }
}

// Only installed while recording. Offscreen thumbnails, photos and other
// render targets do not count as presentation frames. Multiple screen renders
// in one game callback count once; the final buffer size is recorded.
export function observeScreenRenders(renderer, onRender) {
  const original = renderer.render
  function observed(...args) {
    const screen = renderer.getRenderTarget() === null
    const result = original.apply(this, args)
    if (screen) onRender()
    return result
  }
  renderer.render = observed
  return () => {
    if (renderer.render === observed) renderer.render = original
  }
}

export function createPerformanceProbe() {
  let renderer,
    context,
    unobserve,
    session,
    report,
    inFrame = false,
    rendered = false
  let lastRefresh = 0,
    url,
    file,
    lost = false
  let root, status, toggle, download, share, copy, manual
  const make = (tag, label) => {
    const el = document.createElement(tag)
    if (label) el.textContent = label
    return el
  }
  function resolution() {
    return {
      bufferWidth: context.drawingBufferWidth,
      bufferHeight: context.drawingBufferHeight,
      viewportCssWidth: window.innerWidth,
      viewportCssHeight: window.innerHeight,
      devicePixelRatio: window.devicePixelRatio || 1,
    }
  }
  function clearExport() {
    if (url) URL.revokeObjectURL(url)
    url = file = report = null
    download.removeAttribute('href')
    download.hidden = share.hidden = copy.hidden = manual.hidden = true
    manual.value = ''
  }
  function start() {
    if (!renderer || lost || document.hidden) return
    clearExport()
    session = new FrameMetrics(performance.now())
    lastRefresh = session.start
    unobserve = observeScreenRenders(renderer, () => {
      if (inFrame) rendered = resolution()
    })
    status.textContent = 'Đang lấy mẫu…'
    toggle.textContent = 'Dừng đo'
  }
  function stop(reason = 'user') {
    if (!session) return
    unobserve?.()
    unobserve = null
    report = session.report(performance.now(), reason)
    session = null
    const json = JSON.stringify(report, null, 2)
    const name = 'bump-bay-v10-perf-' + report.startedAt.replace(/[:.]/g, '-') + '.json'
    const blob = new Blob([json], { type: 'application/json' })
    url = URL.createObjectURL(blob)
    download.href = url
    download.download = name
    download.hidden = copy.hidden = false
    // iOS can use the system share sheet to Save to Files; the download link
    // remains available even if sharing is unsupported or cancelled.
    if (typeof File !== 'undefined' && navigator.share && navigator.canShare) {
      file = new File([blob], name, { type: 'application/json' })
      try {
        share.hidden = !navigator.canShare({ files: [file] })
      } catch {
        share.hidden = true
      }
    }
    const { averageFps, intervals } = report.summary
    status.textContent = intervals
      ? 'Đã đo: ' + averageFps.toFixed(1) + ' FPS · ' + intervals + ' mẫu'
      : 'Đã dừng · chưa đủ mẫu'
    if (reason === 'limit') status.textContent += ' · đạt giới hạn'
    toggle.textContent = 'Đo lại'
  }
  function mount() {
    root = make('aside')
    root.id = 'performance-probe'
    root.setAttribute('aria-label', 'Đo hiệu năng (thử nghiệm)')
    root.style.cssText =
      'position:fixed;z-index:1000;top:max(4px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);' +
      'max-width:calc(100% - 24px);width:max-content;padding:6px 8px;border-radius:8px;color:white;' +
      'background:rgba(15,23,42,.88);font:12px/1.4 system-ui,sans-serif;text-align:center;pointer-events:auto;'
    status = make('div', 'Đo hiệu năng · chưa ghi')
    toggle = make('button', 'Bắt đầu đo')
    download = make('a', 'Tải JSON')
    share = make('button', 'Chia sẻ JSON')
    copy = make('button', 'Sao chép JSON')
    manual = make('textarea')
    manual.readOnly = true
    manual.setAttribute('aria-label', 'JSON để sao chép thủ công')
    manual.style.cssText =
      'display:block;max-width:100%;width:280px;height:80px;user-select:text;touch-action:pan-y;'
    for (const el of [toggle, download, share, copy]) {
      el.style.cssText =
        'display:inline-block;position:static;min-width:0;min-height:32px;margin:3px 2px 0;padding:4px 8px;' +
        'font:12px/1.2 system-ui,sans-serif;color:#102940;background:#f5f8ff;border:0;border-radius:4px;' +
        'text-decoration:none;box-shadow:none;cursor:pointer;'
      if (el !== download) el.type = 'button'
    }
    root.append(status, toggle, share, download, copy, manual)
    clearExport()
    // Avoid an opted-in control tap or focused key propagating into gameplay.
    for (const type of ['pointerdown', 'pointerup', 'click', 'keydown', 'keyup', 'touchstart', 'touchend'])
      root.addEventListener(type, (event) => event.stopPropagation())
    toggle.onclick = () => (session ? stop() : start())
    share.onclick = async () => {
      try {
        await navigator.share({ files: [file] })
      } catch (e) {
        if (e.name !== 'AbortError') status.textContent = 'Không chia sẻ được · dùng Tải JSON hoặc Sao chép'
      }
    }
    copy.onclick = async () => {
      const json = JSON.stringify(report, null, 2)
      try {
        await navigator.clipboard.writeText(json)
        status.textContent = 'Đã sao chép JSON'
      } catch {
        manual.value = json
        manual.hidden = false
        manual.focus()
        manual.select()
        status.textContent = 'Hãy chọn tất cả và sao chép JSON'
      }
    }
    document.body.append(root)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && session) {
        session.interrupt('hidden')
        status.textContent = 'Tạm ngừng lấy mẫu · ứng dụng ở nền'
      }
    })
    window.addEventListener('pagehide', () => {
      if (session) session.interrupt()
    })
  }
  return {
    attach(value) {
      renderer = value
      context = renderer.getContext()
      renderer.domElement.addEventListener('webglcontextlost', () => {
        lost = true
        session?.interrupt('contextLost')
      })
      renderer.domElement.addEventListener('webglcontextrestored', () => {
        lost = false
        context = renderer.getContext()
        session?.interrupt()
      })
    },
    mount,
    frame(time, update, getScene, keepGap) {
      if (!session || document.hidden || lost) return update(time)
      if (session.limitReached(time)) {
        stop('limit')
        return update(time)
      }
      const scene = getScene()
      rendered = false
      inFrame = true
      try {
        update(time)
      } finally {
        inFrame = false
      }
      if (!session || document.hidden || lost) return
      const size = rendered
      session.record(
        time,
        scene,
        size && size.bufferWidth > 0 && size.bufferHeight > 0 ? size : null,
        keepGap
      )
      if (time - lastRefresh >= 1000) {
        const { fps, mean, slow } = session.takeLive()
        const r = size || session.resolutions[session.lastResolutionId]
        status.textContent =
          (fps == null ? 'Chưa có khung liên tiếp' : fps.toFixed(1) + ' FPS · ' + mean.toFixed(1) + ' ms') +
          ' · >20 ms: ' +
          slow +
          (r ? ' · ' + r.bufferWidth + '×' + r.bufferHeight : '')
        lastRefresh = time
      }
    },
  }
}
