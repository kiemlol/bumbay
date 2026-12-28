import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Fog, MathUtils } from 'three'
import { renderScale, setHorizon } from '../src/framing.js'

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
