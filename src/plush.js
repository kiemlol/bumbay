import * as T from 'three'

// A small, repeatable swatch of brushed pile. The mip chain averages the
// individual fibres at distance. Neither the camera nor a frame clock drives it.
function microfibres() {
  const n = 256
  const tile = document.createElement('canvas')
  tile.width = tile.height = n
  const c = tile.getContext('2d')
  c.fillStyle = '#808080'
  c.fillRect(0, 0, n, n)
  let seed = 12873
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  c.lineCap = 'round'
  const period = (Math.PI * 2) / n
  for (let i = 0; i < 30400; i++) {
    const x = n * random(),
      y = n * random()
    // Neighbouring fibres follow the same gently curved nap, with a little
    // independent twist. Wrap every stroke crossing the tile boundary.
    const angle =
      0.38 * Math.sin((2 * x + 3 * y) * period) +
      0.24 * Math.sin((5 * x - y) * period) +
      0.82 * (random() - 0.5)
    const length = 1.8 + 3.9 * random()
    const dx = length * Math.sin(angle),
      dy = length * Math.cos(angle)
    c.strokeStyle = random() < 0.5 ? 'rgba(255,255,255,.39)' : 'rgba(0,0,0,.39)'
    c.lineWidth = 0.63 + 0.61 * random()
    c.beginPath()
    for (let u = x > 248 ? x - n : x; u < n + 7; u += n) {
      for (let v = y > 248 ? y - n : y; v < n + 2; v += n) {
        c.moveTo(u, v)
        c.quadraticCurveTo(u + dx * 0.5 + 0.36, v + dy * 0.49, u + dx, v + dy)
      }
    }
    c.stroke()
  }
  const tex = new T.CanvasTexture(tile)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.anisotropy = 4
  return tex
}
const swatch = microfibres()

// Keep a copy of the unbent surface for deforming sleeves. The w channel
// suppresses the pile under clothing without changing the arm silhouette.
export function bindFibres(geo) {
  if (geo.hasAttribute('nap')) return
  const p = geo.getAttribute('position')
  const nap = new T.BufferAttribute(new Float32Array(4 * p.count), 4)
  for (let i = 0; i < p.count; i++) nap.setXYZW(i, p.getX(i), p.getY(i), p.getZ(i), 1)
  geo.setAttribute('nap', nap)
}

export const plush = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.87 })
plush.onBeforeCompile = (shader) => {
  shader.uniforms.microfibres = { value: swatch }
  const varyings = 'varying vec4 vNap; varying vec3 vWeights;\n'
  shader.vertexShader =
    varyings +
    'attribute vec4 nap;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
    #include <begin_vertex>
    vNap = nap;
    vec3 w=normal*normal;
    vWeights=w*w/max(.001,dot(w,w));`
    )
  shader.fragmentShader =
    varyings +
    'uniform sampler2D microfibres;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    vec3 p = vNap.xyz * .596;
    float n = texture2D(microfibres, p.zy).r * vWeights.x
            + texture2D(microfibres, p.xz).r * vWeights.y
            + texture2D(microfibres, p.xy).r * vWeights.z - .5;
    float edge = 1.0 - clamp(dot(normal,normalize(vViewPosition)),0.,1.);
    float velvet = pow(edge,2.6);
    float up = .69+.31*normal.y;
    outgoingLight *= .935 + vNap.w * n * (.233 + .109*velvet);
    outgoingLight += vNap.w * (vec3(1.,.924,.844) * (.22+.23*n)*velvet*up
                      + diffuseColor.rgb * (.115+.105*n)*edge*up);
    #include <opaque_fragment>
  `
    )
}
