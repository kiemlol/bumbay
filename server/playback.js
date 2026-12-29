// A browser may probe bytes 0-1, seek to the MP4 index at the end, then
// start playback. Translate those byte positions to the existing D1 rows.
// Older uploads split the data URL every 700000 characters. New uploads
// split the source file every 525000 bytes. Count characters in both cases.
export async function playback(db, id, range, decode) {
  const rows = await db
    .prepare(
      "SELECT part,length(data) AS n, CASE WHEN part=0 THEN substr(data,1,30) END AS head,substr(data,-2) AS tail FROM phone_media WHERE id=? AND audience='feed' AND part>=0 ORDER BY part"
    )
    .bind(id)
    .all()
  const parts = rows.results
  const prefix = /^data:(video\/(?:mp4|webm));base64,/.exec(parts[0]?.head)
  if (!prefix) return new Response(null, { status: 404 })
  const header = prefix[0].length
  const padding = parts.at(-1).tail.match(/=*$/)[0].length
  const size = ((parts.reduce((n, p) => n + p.n, 0) - header) * 3) / 4 - padding
  if (!Number.isSafeInteger(size) || size <= 0) return new Response(null, { status: 404 })
  const headers = {
    'Content-Type': prefix[1],
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Accept-Ranges': 'bytes',
  }
  let first = 0,
    end = size
  if (range !== null) {
    const m = /^bytes=(\d*)-(\d*)$/.exec(range)
    if (m?.[1]) {
      first = Number(m[1])
      if (m[2]) end = Math.min(size, Number(m[2]) + 1)
    } else if (m?.[2]) first = Math.max(0, size - Number(m[2]))
    else end = 0
    if (first >= end)
      return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': 'bytes */' + size } })
    headers['Content-Range'] = 'bytes ' + first + '-' + (end - 1) + '/' + size
  }
  headers['Content-Length'] = String(end - first)
  let from = header + 4 * Math.floor(first / 3)
  const stop = header + 4 * Math.ceil(end / 3)
  let offset = 0,
    skip = first % 3,
    left = end - first,
    tail = ''
  const body = new ReadableStream({
    async pull(controller) {
      while (parts.length && from < stop) {
        const { part, n } = parts.shift()
        const start = from - offset
        offset += n
        if (offset <= from) continue
        const length = Math.min(stop, offset) - from
        const { results } = await db
          .prepare(
            "SELECT substr(data,?,?) AS chunk FROM phone_media WHERE id=? AND audience='feed' AND part=?"
          )
          .bind(start + 1, length, id, part)
          .all()
        if (results[0]?.chunk?.length !== length) throw Error('Video không còn trên bảng tin')
        from += length
        const text = tail + results[0].chunk
        const complete = text.length - (text.length % 4)
        tail = text.slice(complete)
        if (!complete) continue
        const bytes = decode(text.slice(0, complete)).subarray(skip, skip + left)
        skip = 0
        left -= bytes.length
        controller.enqueue(bytes)
        if (left === 0) controller.close()
        return
      }
      throw Error('Video không đầy đủ')
    },
  })
  // Workers derives Content-Length from FixedLengthStream. Node and local
  // browser tests can use the standards-based readable stream directly.
  let response = body
  if (typeof FixedLengthStream !== 'undefined') {
    const sized = new FixedLengthStream(end - first)
    body.pipeTo(sized.writable).catch(() => {}) // Seeking cancels the old range.
    response = sized.readable
  }
  return new Response(response, { status: range === null ? 200 : 206, headers })
}
