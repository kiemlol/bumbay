// Compressed transfer lengths can differ from the readable stream size.
// Fall back to completion when a response has no reliable byte total.
export async function readBytes(response, progress) {
  const total = Number(response.headers.get('content-length'))
  if (!response.body || !total || total > 32000000 || response.headers.has('content-encoding')) {
    return new Uint8Array(await response.arrayBuffer())
  }
  const bytes = new Uint8Array(total)
  const stream = response.body.getReader()
  let offset = 0,
    previous = 0
  while (true) {
    const { done, value } = await stream.read()
    if (done) break
    bytes.set(value, offset)
    offset += value.length
    const percent = Math.floor((100 * offset) / total)
    if (percent > previous) progress(percent / 100)
    previous = percent
  }
  if (offset !== total) throw Error('Dữ liệu chưa đầy đủ')
  return bytes
}
