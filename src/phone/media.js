// The gallery is local. Only an explicit post or message reads a file for upload.
export function library() {
  let db
  const memory = new Map()
  async function transaction(kind, fn) {
    db ??= new Promise((resolve, reject) => {
      const req = indexedDB.open('bumphone-media', 1)
      req.onupgradeneeded = () => req.result.createObjectStore('roll', { keyPath: 'id' })
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    const open = await db
    return new Promise((resolve, reject) => {
      const tx = open.transaction('roll', kind)
      const op = fn(tx.objectStore('roll'))
      tx.oncomplete = () => resolve(op.result)
      tx.onabort = () => reject(tx.error)
    })
  }
  return {
    async save(item) {
      try {
        await transaction('readwrite', (s) => s.put(item))
        return true
      } catch {
        memory.set(item.id, item)
        return false
      }
    },
    async list() {
      const files = await transaction('readonly', (s) => s.getAll()).catch(() => [])
      return [...files, ...memory.values()].sort((a, b) => b.at - a.at)
    },
    async delete(id) {
      if (!memory.delete(id)) await transaction('readwrite', (s) => s.delete(id))
    },
  }
}
export function encode(file) {
  if (file.blob.size > 17 * 1024 * 1024) throw Error('Hãy chọn video nhỏ hơn 17 MB.')
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(file.blob)
  })
}
export async function download(item) {
  const file = new File([item.blob], 'BumpBay-' + item.id + '.' + item.ext, { type: item.blob.type })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return
    } catch (e) {
      if (e.name === 'AbortError') return
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}

const jpeg = (canvas, quality) =>
  new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(Error('Không đọc được ảnh'))), 'image/jpeg', quality)
  )
const surface = () => document.createElement('canvas')
function fit(canvas, w, h, limit) {
  const k = Math.min(1, limit / Math.max(w, h))
  canvas.width = 2 * Math.max(1, Math.floor((w * k) / 2))
  canvas.height = 2 * Math.max(1, Math.floor((h * k) / 2))
}
// Copy from WebGL immediately after rendering. Keep the recorder resolution
// constant even on rotation and across changes in the renderer's pixel budget.
function copy(source, dest) {
  const { width: w, height: h } = dest
  const k = Math.max(w / source.width, h / source.height)
  dest
    .getContext('2d', { alpha: false })
    .drawImage(
      source,
      (w - source.width * k) * 0.5,
      (h - source.height * k) * 0.5,
      source.width * k,
      source.height * k
    )
}
export function shutter(saved, warn, changed) {
  const frame = surface(),
    preview = surface()
  let task = '',
    rolling,
    stream,
    pending = false,
    start,
    last = 0
  function release() {
    stream?.getTracks().forEach((t) => t.stop())
    stream = null
    rolling = null
    task = ''
    pending = false
    changed()
  }
  function stop() {
    if (rolling?.state === 'recording') {
      pending = true
      rolling.stop()
    } else if (!rolling) task = ''
  }
  function request(kind) {
    if (rolling) return stop()
    if (task || pending) return
    task = kind
  }
  function fail(e) {
    release()
    warn(e.message || 'Không lưu được. Hãy thử lại.')
  }
  function render(source) {
    if (rolling) {
      if (performance.now() - start >= 60000) {
        stop()
        return
      }
      if (!pending && performance.now() - last >= 1000 / 30) {
        copy(source, frame)
        last = performance.now()
      }
      return
    }
    if (!task || pending || !source.width) return
    const kind = task
    const photo = kind === 'photo'
    const at = Date.now()
    try {
      fit(frame, source.width, source.height, photo ? 2400 : 1280)
      fit(preview, frame.width, frame.height, 320)
      copy(source, frame)
      copy(frame, preview)
      const thumb = preview.toDataURL('image/jpeg', 0.82)
      const item = { at, id: at.toString(36), kind, thumb, w: frame.width, h: frame.height }
      if (photo) {
        pending = true
        jpeg(frame, 0.94)
          .then((blob) => saved({ ...item, blob, ext: 'jpg' }))
          .then(release)
          .catch(fail)
      } else {
        if (!window.MediaRecorder || !frame.captureStream)
          throw Error('Trình duyệt này chưa hỗ trợ quay. Bạn vẫn có thể chụp ảnh.')
        const mimeType = [
          'video/mp4;codecs=avc1.42E01E',
          'video/webm;codecs=vp8',
          'video/mp4',
          'video/webm',
        ].find((t) => MediaRecorder.isTypeSupported(t))
        stream = frame.captureStream(30)
        rolling = new MediaRecorder(stream, {
          ...(mimeType ? { mimeType } : {}),
          videoBitsPerSecond: 2050000,
        })
        const parts = []
        let bytes = 0
        rolling.ondataavailable = ({ data }) => {
          if (data.size) {
            parts.push(data)
            bytes += data.size
            if (bytes > 16 * 1024 * 1024) stop()
          }
        }
        rolling.onstop = async () => {
          try {
            if (!bytes) throw Error('Đoạn quay quá ngắn. Hãy thử lại.')
            const type = (parts[0].type || rolling.mimeType).split(';')[0]
            await saved({
              ...item,
              blob: new Blob(parts, { type }),
              ext: type === 'video/mp4' ? 'mp4' : 'webm',
              seconds: (performance.now() - start) / 1000,
            })
            release()
          } catch (e) {
            fail(e)
          }
        }
        rolling.onerror = () => stop()
        start = performance.now()
        rolling.start(950)
        copy(source, frame)
        changed()
      }
    } catch (e) {
      fail(e)
    }
  }
  return {
    request,
    stop,
    render,
    get recording() {
      return !!rolling
    },
    get seconds() {
      return rolling ? (performance.now() - start) / 1000 : 0
    },
  }
}
