import { loadTown, roomMeshes, restoreGeometry, packGeometry } from './scene-data.js'
import { bakeTrail } from './camp/trail.js'

// One short-lived worker per destination. Nothing for a room is fetched
// until the entrance animation completes. Keep an offline fallback.
export async function loadScene(area, report = () => {}, reef) {
  const base = document.baseURI
  async function local() {
    if (area === 'town') return loadTown(base, report)
    const library = await roomMeshes(area, base, report)
    await report(55)
    return { library, kit: reef && bakeTrail(reef) }
  }
  if (import.meta.env?.MODE === 'offline' || location.protocol === 'file:' || typeof Worker === 'undefined')
    return local()
  let worker
  try {
    worker = new Worker(new URL('./scene-worker.js', import.meta.url), { type: 'module' })
  } catch {
    return local()
  }
  let timeout
  try {
    const data = await new Promise((resolve, reject) => {
      timeout = setTimeout(() => reject(Error('Quá thời gian tải cảnh')), 60000)
      worker.onmessage = ({ data }) => {
        if (data.error) reject(Error(data.error))
        else if (data.progress) report(data.progress)
        else resolve(data)
      }
      worker.onerror = (event) => {
        event.preventDefault()
        resolve(null)
      }
      // The town still owns its live reef buffers. Transfer only a copy.
      const copy = reef && packGeometry({ reef: reef.clone() })
      worker.postMessage({ area, base, reef: copy?.shapes }, copy?.buffers ?? [])
    })
    if (!data) return local()
    const library = restoreGeometry(data.library)
    if (area === 'town') {
      library.Cafe_LOD = library.Cafe
      return library
    }
    return { library, kit: data.kit && { ...data.props, shapes: restoreGeometry(data.kit) } }
  } finally {
    clearTimeout(timeout)
    worker.terminate()
  }
}
