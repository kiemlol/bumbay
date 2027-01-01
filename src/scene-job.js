// No Three.js imports here. The small welcome bundle can start the town
// worker while the radio and the main game module are still starting.
export async function sceneJob(area, base, report, copy) {
  if (location.protocol === 'file:' || typeof Worker === 'undefined') return null
  let worker
  try {
    worker = new Worker(new URL('./scene-worker.js', import.meta.url), { type: 'module' })
  } catch {
    return null
  }
  let timeout
  try {
    return await new Promise((resolve, reject) => {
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
      worker.postMessage({ area, base, reef: copy?.shapes }, copy?.buffers ?? [])
    })
  } finally {
    clearTimeout(timeout)
    worker.terminate()
  }
}
