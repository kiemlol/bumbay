import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Fog, MathUtils } from 'three'
import { fishingFrame, fishingSpot, renderScale, setHorizon } from '../src/framing.js'
import { Match } from '../src/rules.js'

const phones = [
  [320, 568],
  [375, 667],
  [390, 844],
  [393, 852],
  [430, 932],
  [412, 915],
]

test('The WebGL buffer keeps its resolution when a phone or tablet rotates', () => {
  for (const [w, h] of [...phones, [1024, 1366], [2160, 3840]]) {
    for (const dpr of [1, 2, 2.625, 3, 4]) {
      const scale = renderScale(w, h, dpr)
      assert.equal(scale, renderScale(h, w, dpr))
      assert.ok(Math.floor(w * scale) * Math.floor(h * scale) <= 5200000)
      if (w * h * dpr * dpr <= 5200000) assert.ok(scale >= dpr)
    }
  }
  assert.equal(renderScale(390, 844, 3), 3)
  assert.equal(renderScale(390, 844, 1), 2)
})

test('Moving the camera back preserves the colour of the playing area and the falloff in the distance', () => {
  for (const [clear, fade] of [
    [24, 60],
    [6, 59],
  ]) {
    for (const distance of [13.2, 29.4, 35.7, 58.88, 80, 132]) {
      const fog = new Fog(0x96eaff)
      setHorizon(fog, distance, clear, fade)
      const haze = (depth) => MathUtils.smoothstep(depth + distance, fog.near, fog.far)
      assert.equal(haze(-4), 0)
      assert.equal(haze(0), 0)
      assert.equal(haze(clear), 0)
      assert.ok(Math.abs(haze(clear + fade / 2) - 0.5) < 1e-6)
      assert.equal(haze(clear + fade + 1), 1)
    }
  }
})

test('All four anglers, pins and floats fit on portrait screens without changing the actual match', () => {
  const m = new Match(7, 2)
  const original = structuredClone(m.fighters)
  for (const [w, h] of [...phones, [768, 1024]]) {
    for (const lobby of [true, false]) {
      const { x, follow, tilt, focus, high, span, offset } = fishingFrame(w / h, lobby)
      assert.ok(offset > 0)
      const px = (a) => (0.5 + (a - x) / span) * w
      const py = (z, y) => (0.5 + (Math.sin(tilt) * (z - follow) - Math.cos(tilt) * (y - focus)) / high) * h
      const seats = m.fighters.map((f) => fishingSpot(f, offset))
      assert.equal(new Set(seats.map((f) => f.z)).size, 2)
      assert.equal(new Set(seats.map((f) => [f.x, f.z].join(','))).size, 4)
      for (const f of seats) {
        assert.ok(px(f.x - 1.48) > 0 && px(f.x + 1.1) < w)
        assert.ok(py(f.z, 4.3) > h * (lobby ? 0.24 : 0.14))
        assert.ok(py(f.z, 0) < h * 0.78)
        if (!lobby) assert.ok(py(f.z + 5.71, -0.9) < h * 0.94)
      }
      if (!lobby) assert.ok(py(seats[0].z + 5.71, -0.9) < py(seats[2].z, 4.3) - 16)
      const regular = fishingFrame(h / w, lobby)
      assert.equal(regular.offset, 0)
      for (const f of m.fighters) assert.equal(fishingSpot(f, regular.offset), f)
      if (w === 390) assert.ok(py(seats[0].z, 0) - py(seats[0].z, 3.4 * 1.078) >= 130)
    }
  }
  assert.deepEqual(m.fighters, original)
})
