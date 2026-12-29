import { wavePool } from './paddling.js'
import * as T from 'three'
import { coast, sites, seaLevel, banks, lighthouse } from './town.js'
import { sandWeight, beachHeight, promenade, beachShelf } from './coast.js'
import { strandDetails } from './strand.js'
import { group, batch, oval } from './art.js'

const tau = Math.PI * 2
let seed = 1145
const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
function canvas(n) {
  const el = document.createElement('canvas')
  el.width = el.height = n
  return el.getContext('2d')
}
// Four repeating material swatches in one draw: ceramic setts, limestone,
// dune ripples and brushed plaster. Margins keep the filtering inside a tile.
export function surfaceAtlas() {
  const n = 512,
    ctx = canvas(n * 2)
  function tile(x, y, paint) {
    ctx.save()
    ctx.translate(x * n, y * n)
    ctx.beginPath()
    ctx.rect(0, 0, n, n)
    ctx.clip()
    paint()
    ctx.restore()
  }
  function paving(w, h) {
    ctx.fillStyle = '#ac987c'
    ctx.fillRect(0, 0, n, n)
    for (let j = 0; j < n / h; j++)
      for (let i = -1; i < n / w; i++) {
        const x = (i + (j % 2) * 0.5) * w,
          y = j * h
        const a = 225 + random() * 30
        ctx.fillStyle = 'rgb(' + a + ',' + a + ',' + (a - 2) + ')'
        ctx.beginPath()
        ctx.roundRect(x + 1, y + 1, w - 2, h - 2, 4)
        ctx.fill()
        ctx.fillStyle = '#ffffff91'
        ctx.fillRect(x + 4, y + 1, w - 8, 2)
        ctx.fillStyle = '#ad83603b'
        ctx.fillRect(x + 5, y + h - 3, w - 10, 2)
      }
  }
  tile(0, 0, () => paving(128, 64))
  tile(1, 0, () => paving(64, 32))
  tile(0, 1, () => {
    ctx.fillStyle = '#ededed'
    ctx.fillRect(0, 0, n, n)
    for (let k = -1; k < 17; k++) {
      ctx.beginPath()
      for (let i = 0; i <= 128; i++) {
        ctx.lineTo(i * 4, k * 32 + 9 * Math.sin((i * tau) / 64 + k * 0.7854) + 3 * Math.sin((i * tau) / 32))
      }
      ctx.strokeStyle = '#d9cbb75a'
      ctx.lineWidth = 4
      ctx.stroke()
      ctx.translate(0, -3)
      ctx.lineWidth = 2
      ctx.strokeStyle = '#ffffffa1'
      ctx.stroke()
      ctx.translate(0, 3)
    }
  })
  tile(1, 1, () => {
    ctx.fillStyle = '#f8f8f8'
    ctx.fillRect(0, 0, n, n)
    for (let i = 0; i < 2200; i++) {
      ctx.fillStyle = random() < 0.5 ? '#ffffff70' : '#c7aa900d'
      ctx.fillRect(random() * n, random() * n, random() * 27, 0.6 + random() * 3)
    }
  })
  const im = ctx.getImageData(0, 0, n * 2, n * 2)
  for (let j = 0; j < im.data.length; j += 4) {
    const f = (random() - 0.5) * (j < 8 * n * n ? 14 : 30)
    for (let k = 0; k < 3; k++) im.data[j + k] += f
  }
  ctx.putImageData(im, 0, 0)
  const tex = new T.CanvasTexture(ctx.canvas)
  tex.flipY = false
  tex.anisotropy = 4
  return tex
}
// Painted zoning atlas in world metres. Alpha is the seam between a
// softer grassy garden path and paving. Reducing the map for the navigator
// preserves exact street and pier alignment.
export function streetPlan(n = 2048) {
  const c = canvas(n)
  c.scale(n / 192, n / 192)
  c.translate(96, 133)
  const lawn = '#99d477'
  function path(x, z, w, h, r, color) {
    c.beginPath()
    c.roundRect(x - w / 2, z - h / 2, w, h, r)
    c.fillStyle = color
    c.fill()
  }
  function circle(x, z, r, color) {
    c.beginPath()
    c.arc(x, z, r, 0, tau)
    c.fillStyle = color
    c.fill()
  }
  c.fillStyle = lawn
  c.fillRect(-96, -133, 192, 192)
  for (let j = 0; j < 3400; j++)
    circle(
      random() * 160 - 80,
      random() * 186 - 130,
      random() * 1.4,
      random() > 0.5 ? '#528c4114' : '#ffffdd16'
    )
  // The town has continuous square pavers. The island keeps its garden paths.
  path(0, -7, 189, 131, 0, '#c8cbd1')
  path(-35, -96, 5.7, 21, 2.3, '#f7ddbb')
  path(-34, -103, 25, 5, 2.1, '#f7ddbb')
  for (const b of banks)
    path((b.left + b.right) * 0.5, b.z + b.side * 0.24, b.right - b.left, 0.58, 0.12, '#f0e3ce')
  for (const p of sites) {
    if (
      ![
        'Cafe',
        'Garage',
        'Gelato',
        'Boutique',
        'Bistro',
        'Hotel',
        'Villa',
        'VillaSea',
        'VillaRose',
        'Shade',
        'Palm',
        'Clock',
        'Lamp',
        'Blossom',
        'Terrace',
        'Stadium',
        'Trestle',
        'Stage',
        'Light',
        'Picnic',
        'Hedge',
        'Cypress',
        'Solstice',
        'Noel',
        'Parasol',
      ].includes(p.model)
    )
      continue
    c.save()
    c.translate(p.x, p.z)
    const s = [
      'Cafe',
      'Garage',
      'Gelato',
      'Boutique',
      'Bistro',
      'Villa',
      'VillaSea',
      'VillaRose',
      'Clock',
      'Light',
      'Stage',
    ].includes(p.model)
      ? 6.3
      : p.model === 'Hotel' || p.model === 'Stadium'
        ? 11
        : 2.1
    c.scale(s, s * 0.82)
    const g = c.createRadialGradient(0, 0, 0.14, 0, 0, 1)
    g.addColorStop(0, '#53242e72')
    g.addColorStop(0.68, '#65334232')
    g.addColorStop(1, '#89505b00')
    c.fillStyle = g
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  return c.canvas
}
const sampleAtlas = `
vec3 cloth(vec2 p,vec2 tile){
 vec2 dx=dFdx(p),dy=dFdy(p);
 return textureGrad(fabric,tile*.5+.0015+fract(p)*.497,dx*.497,dy*.497).rgb;
}
`
export function terrain(scene, atlas, u) {
  const plan = new T.CanvasTexture(streetPlan())
  plan.flipY = false
  plan.colorSpace = T.SRGBColorSpace
  plan.anisotropy = 4
  u.surfTime = { value: 0 }
  u.swell = { value: noiseMap() }
  strandDetails(scene, u)
  const ground = new T.PlaneGeometry(174, 184, 174, 184).rotateX(-Math.PI / 2).translate(0, 0, -39)
  const pos = ground.attributes.position,
    depth = [],
    shoreMask = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      d = coast(x, z)
    depth.push(d)
    const mask = sandWeight(x, z)
    shoreMask.push(mask)
    // The masonry covers the vertical drop to the river. The two
    // unpaved coves descend all the way into the sea, even in winter.
    let y = z < -77 ? -Math.max(0, d + 0.82) * 0.99 : -Math.max(0, d) * 2.5
    if (mask && z >= beachShelf && z <= promenade) y = Math.min(beachHeight(x, z), -Math.max(0, d) * 1.74)
    pos.setY(i, -0.008 + Math.max(-6, y))
  }
  ground.setAttribute('shore', new T.Float32BufferAttribute(depth, 1))
  ground.setAttribute('strand', new T.Float32BufferAttribute(shoreMask, 1))
  ground.computeVertexNormals()
  const mat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93 })
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.uniforms.plan = { value: plan }
    s.uniforms.fabric = { value: atlas }
    s.vertexShader =
      'attribute float shore, strand; varying vec4 survey; varying float level;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n survey=vec4(position.xz,shore,strand); level=position.y;'
      )
    s.fragmentShader =
      'varying vec4 survey; varying float level; uniform sampler2D plan,fabric,lampPools,swell; uniform float midwinter,night,surfTime;\n' +
      sampleAtlas +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec2 p=survey.xy;
      vec3 dye=texture2D(plan,(p+vec2(96.,133.))/192.).rgb;
      float grass=smoothstep(.04,.18,dye.g-dye.r);
      vec3 cobble=mix(cloth(p/6.,vec2(0)),cloth(p/6.,vec2(1,0)),smoothstep(.18,.51,dye.r-dye.g));
      vec3 lawn=cloth(p/2.1,vec2(1))*(.91+.07*sin(p.x*2.6+cos(p.y*3.))+.07*cos(p.y*3.9+p.x));
      vec3 base=dye*mix(cobble,lawn,grass);
      float d=survey.z;
      float beach=smoothstep(-9.1,-5.2,d+sin(p.x*1.7)*.27+sin(p.y*.8)*.57);
      float wet=smoothstep(-2.3,1.25,d+sin(p.x*2.5+p.y*.72)*.15);
      vec3 sand=mix(vec3(1.,.784,.463),vec3(.69,.415,.235),wet)*cloth(p/5.5,vec2(0,1));

      vec3 ground=mix(base,sand,beach);
      float drift=clamp(.91+.11*cos(p.x*.93+p.y)+.06*sin(p.y*2.34)+.08*(lawn.g-.4),.74,1.);
      vec3 snow=vec3(.83,.926,1.)*drift;
      float cover=max(grass, smoothstep(-2.65,-1.,d)*.89);
      vec3 garden=mix(ground,snow,midwinter*mix(.18,1.,cover));
      // World-space joints stay visible under fresh snow. Integrate the
      // thin groove across the pixel footprint to avoid shimmer at distance.
      vec2 cell=p/2.0;
      vec2 aa=max(fwidth(cell),vec2(.0001));
      vec2 dist=abs(fract(cell+.5)-.5);
      vec2 lines=1.-smoothstep(vec2(.007)-.5*aa,vec2(.007)+.5*aa,dist);
      lines*=min(vec2(1.),.019/aa);
      float joint=max(lines.x,lines.y);
      float bevel=1.-smoothstep(.005,.023+aa.y,min(dist.x,dist.y));
      float tone=fract(sin(dot(floor(cell),vec2(3.741,81.213)))*356.771);
      vec3 grit=cloth(p*.43,vec2(1.));
      vec3 tile=dye*(.94+.065*tone)*(.88+grit*.12);
      vec3 powder=vec3(.68,.766,.89)*(.945+.03*tone+.039*grit.g+.016*sin(p.x*.92+p.y*.79));
      vec3 paving=mix(tile,powder,midwinter);
      paving*=1.+bevel*.047-joint*.39;
      paving*=mix(1.,clamp(dye.g*1.62,.59,1.),midwinter);
      // Granular dunes at the foot of the promenade. Keep the tiled
      // joints until the last row, with little tongues of windblown sand.
      diffuseColor.rgb=mix(garden,paving,smoothstep(-77.,-72.,p.y));
      float gloss=0.;
      vec2 dx=dFdx(p), dy=dFdy(p);
      if(survey.w>.001) {
      vec2 rate=vec2(.06,.14);
      vec4 fleck=textureGrad(swell,p*rate,dx*rate,dy*rate);
      float driftLine=.39*sin(.96*p.x)+.23*cos(2.8*p.x)+fleck.b*.27;
      float edge=${promenade}.0-p.y+driftLine;
      float strand=survey.w*smoothstep(-.04,.27,edge);
      float runup=sin(surfTime*1.56+p.x*.65+p.y*.78)*.062+sin(p.y*1.31-p.x*.47-surfTime*1.115)*.067
                  +.092*sin(d*1.51+surfTime*1.61)*exp(-abs(d)*.114);
      float tide=level-(${seaLevel})-runup;
      float moisture=1.-smoothstep(.28,.94,level-(${seaLevel})+.18*(fleck.r-.5)+.07*(fleck.g-.5));
      float film=1.-smoothstep(.045,.30,tide+.04*(fleck.b-.5));
      vec2 wind=vec2(p.x,p.y+.37*fleck.r+.19*fleck.g+.085*sin(p.x*1.24));
      vec2 weave=vec2(.17,.215);
      vec3 grains=textureGrad(fabric,vec2(.0015,.5015)+fract(wind*weave)*.497,dx*weave*.497,dy*weave*.497).rgb;
      float relief=sin(wind.y*11.+p.x*1.3+fleck.r*5.);
      float fine=1.-smoothstep(.012,.085,aa.y);
      vec3 dry=vec3(.99,.728,.392)*(.916+.11*fleck.g+.074*fleck.r);
      dry*=1.+fine*(.048*relief+.13*(fleck.a-.5));
      vec3 damp=mix(dry,vec3(.617,.368,.193),moisture);
      damp*=mix(grains,vec3(1.),moisture*.72);
      damp*=1.-smoothstep(.86,.98,fleck.a)*.32*fine;
      damp=mix(damp,vec3(.403,.261,.17)+vec3(.145,.23,.31)*(.53+fleck.g*.45),film);
      // A little frost behind the dry sand, never a white sheet on the tide.
      float rim=midwinter*(1.-smoothstep(.08,1.32,edge-.76*fleck.r+.16*fleck.a));
      damp=mix(damp,snow,rim*.58);
      diffuseColor.rgb=mix(diffuseColor.rgb,damp,strand);
      gloss=strand*(film*.72+moisture*.28);
      }
    `
      )
    s.fragmentShader = s.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `
      #include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.19,gloss);`
    )
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      outgoingLight+=vec3(.87,.45,.138)*night*texture2D(lampPools,(survey.xy+vec2(96.,133.))/192.).a;
      #include <opaque_fragment>`
    )
  }
  const land = new T.Mesh(ground, mat)
  land.receiveShadow = true
  scene.add(land)
  return plan.image
}

function noiseMap() {
  // Seamless noise packed at three scales for both atmosphere and surf.
  const n = 256,
    pixels = new Uint8Array(n * n * 4)
  for (let j = 0; j < 4; j++) {
    const m = [8, 16, 32, 64][j],
      p = Float32Array.from({ length: m * m }, () => random() * 255)
    const v = (x, y) => p[(x % m) + m * (y % m)]
    const smooth = (f) => f * f * (3 - 2 * f)
    for (let i = 0; i < n * n; i++) {
      const a = ((i % n) * m) / n,
        b = (Math.floor(i / n) * m) / n,
        x = Math.floor(a),
        y = Math.floor(b)
      const l = smooth(a - x),
        h = smooth(b - y)
      pixels[i * 4 + j] =
        (v(x, y) * (1 - l) + v(x + 1, y) * l) * (1 - h) + (v(x, y + 1) * (1 - l) + v(x + 1, y + 1) * l) * h
    }
  }
  const map = new T.DataTexture(pixels, n, n)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}
const lightGL = `
uniform sampler2D swell;
uniform float t;
uniform float daylight,dusk,night;
uniform vec3 haze,sunVector;
#define sun sunVector
float density(vec2 p){
  vec4 v=texture2D(swell,p);
  return dot(v,vec4(.51,.24,.16,.09));
}
vec3 sky(vec3 d){
 float height=smoothstep(-.04,.59,d.y);
 float g=max(0.,dot(d,sun));
 vec3 zenith=mix(vec3(.013,.021,.116),vec3(.052,.43,.895),daylight);
 zenith=mix(zenith,vec3(.275,.171,.49),dusk*.6);
 vec3 s=mix(haze,zenith,smoothstep(.0,.41,d.y));
 vec2 cell=d.xz*183./(.74+d.y);
 float star=step(.986,fract(sin(dot(floor(cell),vec2(33.1,73.6)))*2887.62));
 s+=night*star*(1.-smoothstep(.015,.17,length(fract(cell)-.5)))*height;
 return s+mix(vec3(.145,.23,.41),vec3(.81,.546,.272),daylight)*pow(g,13.)+vec3(1.,.94,.74)*smoothstep(.9975,.9993,g);
}
`
function atmosphere(scene, uniforms) {
  const dome = new T.Mesh(
    new T.SphereGeometry(338, 44, 26),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec3 ray;void main(){
      ray=position;
      gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);
      gl_Position.z=gl_Position.w*.999998;}`,
      fragmentShader:
        lightGL +
        `
    varying vec3 ray;
    void main(){
      vec3 d=normalize(ray);vec3 color=sky(d);
      if(d.y>.014){
        vec2 p=d.xz/(.078+d.y)*.087;
        float high=smoothstep(.39,.79,density(p*vec2(.6,1.7)+t*.00048));
        color=mix(color,vec3(1.,.973,.936),.39*high*daylight);
        vec2 q=p+vec2(.702+t*.0013,.234);
        float f=density(q)+.087*density(q*3.56);
        float shadow=density(q+vec2(.016,.032));
        float depth=smoothstep(.524,.678,f);
        vec3 cloud=mix(vec3(1.,.99,.954),vec3(.59,.784,.896),smoothstep(.46,.77,shadow));
        cloud+=.35*smoothstep(.04,.19,f-shadow);
        color=mix(color,cloud*mix(vec3(.058,.087,.22),vec3(1.),daylight),depth*smoothstep(.022,.103,d.y));
      }
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`,
    })
  )
  dome.frustumCulled = false
  dome.renderOrder = 100
  dome.layers.enable(2)
  scene.add(dome)
  const birds = []
  for (let i = 0; i < 17; i++) {
    const b = group(scene)
    oval(b, 0xfff8e8, 0, 0, 0, 0.407, 0.172, 0.173, 9)
    oval(b, 0xffbc41, 0.429, 0, 0, 0.136, 0.051, 0.054, 7)
    const wings = [-1, 1].map((s) => {
      const wing = group(b)
      oval(wing, 0xffffed, 0, 0, 0.53 * s, 0.26, 0.055, 0.65, 8)
      oval(wing, 0x374962, -0.09, -0.05, 1.08 * s, 0.131, 0.042, 0.315, 7).rotation.x = 0.24 * s
      return batch(wing)
    })
    batchBody(b)
    birds.push({ b, wings })
  }
  function batchBody(b) {
    const body = group(b)
    body.add(b.children[0], b.children[1])
    batch(body)
    b.traverse((m) => (m.castShadow = false))
  }
  return (t, camera) => {
    birds.forEach(({ b, wings }, i) => {
      const k = t * 0.156 + i * 0.273,
        rx = i < 9 ? -27 : 37
      b.position.set(
        rx + Math.sin(k) * 23,
        9 + (i % 5) + Math.cos(k * 4),
        -53 + Math.cos(k) * 18 + (i % 4) * 2
      )
      b.rotation.y = k
      const d = b.position.distanceTo(camera.position)
      b.visible = d < 63 && uniforms.daylight.value > 0.1
      wings[0].rotation.x = 0.24 + Math.sin(t * 4 + i) * 0.52
      wings[1].rotation.x = -wings[0].rotation.x
    })
  }
}
export function bay(scene, renderer, u) {
  const wake = wavePool(scene)
  const uniforms = {
    ...u,
    t: u.surfTime,
    ...wake.uniforms,
    mirror: { value: new T.Matrix4() },
    reflection: { value: null },
    reflected: { value: 0 },
  }
  const birds = atmosphere(scene, uniforms)
  // Keep a fine mesh on the tidal flats. Stretch the outermost rings
  // beyond the headlands instead of tessellating open ocean uniformly.
  const g = new T.PlaneGeometry(144, 158, 144, 158).rotateX(-Math.PI / 2)
  const p = g.attributes.position
  const distance = [],
    shoreMask = []
  const expand = (v) => v * 1.61 + Math.sign(v) * Math.max(0, Math.abs(v) - 58) ** 2 * 0.96
  for (let i = 0; i < p.count; i++) {
    const x = expand(p.getX(i)),
      z = expand(p.getZ(i)) - 36
    p.setXYZ(i, x, 0, z)
    distance.push(coast(x, z))
    shoreMask.push(sandWeight(x, z))
  }
  g.setAttribute('shore', new T.Float32BufferAttribute(distance, 1))
  g.setAttribute('strand', new T.Float32BufferAttribute(shoreMask, 1))
  const water = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
      attribute float shore,strand;uniform float t;uniform mat4 mirror;
      uniform vec4 patchInfo;uniform sampler2D wakes;
      varying vec4 projected,sea; varying float beach;
      void main(){
        vec3 v=position;
        float wave=sin(t*1.56+v.x*.65+v.z*.78)*.062+sin(v.z*1.31-v.x*.47-t*1.115)*.067;
        v.y=${seaLevel}+wave+.092*sin(shore*1.51+t*1.61)*exp(-abs(shore)*.114);
        vec2 uvWave=(v.xz-patchInfo.xy)*patchInfo.w;
        if(patchInfo.z>0. && max(abs(uvWave.x),abs(uvWave.y))<.46){
          v.y+=patchInfo.z*(texture2D(wakes,uvWave+.5).r-.502)*.5;
        }
        beach=strand;sea=vec4(v,shore);projected=mirror*vec4(v,1.);
        gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
      }`,
      fragmentShader:
        lightGL +
        `
      uniform sampler2D reflection,wakes;uniform vec4 patchInfo;
      uniform float reflected;uniform vec2 beacon;
      varying vec4 sea,projected; varying float beach;
      void main(){
        vec2 p=sea.xz;
        vec4 a=texture2D(swell,p*vec2(.025,.057)+t*vec2(.009,-.007));
        vec4 b=texture2D(swell,p*vec2(.039,.072)-t*vec2(.003,.012)+a.r*.035);
        vec2 bump=(a.gb+b.ra-1.)*.185;
        vec2 waveUV=(p-patchInfo.xy)*patchInfo.w;
        float froth=0.;
        if(patchInfo.z>0. && max(abs(waveUV.x),abs(waveUV.y))<.47){
          vec4 w=texture2D(wakes,waveUV+.5);
          bump+=(w.gb-.502)*patchInfo.z*1.74;
          froth=patchInfo.z*(smoothstep(.11,.98,w.a*(.26+1.12*b.g))+.5*smoothstep(.098,.32,w.r-.502));
        }
        vec3 n=normalize(vec3(bump.x,1.,bump.y));
        vec3 view=normalize(cameraPosition-sea.xyz);
        float fresnel=.105+.84*pow(1.-max(0.,dot(n,view)),3.);
        float d=sea.w-.41+.91*(a.r-.5);
        float deep=smoothstep(0.,19.,d+.86*b.g);
        vec3 base=mix(vec3(.064,.841,.705),vec3(.006,.267,.653),deep);
        float shafts=pow(1.-abs(b.r-a.g),14.);
        base+=vec3(.28,.22,.146)*shafts*(1.-deep)+.063*(a.r+b.g-1.);
        vec2 uv=projected.xy/max(.001,projected.w)*.5+.5+bump*.156;
        vec3 env=sky(reflect(-view,n));
        float ok=reflected*step(.0,projected.w)*smoothstep(.0,.079,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
        env=mix(env,texture2D(reflection,uv).rgb,.83*ok);
        vec3 color=mix(base,env,fresnel);
        float glitter=pow(max(0.,dot(normalize(view+sun),n)),185.);
        color+=vec3(1.,.83,.56)*glitter*1.66;
        float crest=sin(d*3.4+t*1.75+2.*a.b)*.5+.5;
        float foam=(1.-smoothstep(.04,.46,abs(d-.16-.38*sin(t*1.82+a.g*4.))))+
                    (1.-smoothstep(.48,3.8,d))*smoothstep(.68,.89,crest)*smoothstep(.32,.8,b.g+a.a*.45);
        // A broken swash line tracks the same advancing and receding
        // surface as the wet sand. Thin wisps drift back into the shallows.
        float front=sea.w+(sea.y-(${seaLevel}))*4.3+.24*(b.b-.5)+.16*(a.a-.5);
        float lace=1.-smoothstep(.045,.31,abs(front-.13)+.14*(a.g-.5));
        float wavelet=fract(.36*front+.192*t+.33*a.r);
        float wash=(1.-smoothstep(.015,.14,abs(wavelet-.3)))*smoothstep(.32,.75,b.a+a.b*.21);
        float shoal=beach*(1.-smoothstep(1.,5.,front));
        foam=mix(foam,lace*.94+wash*.68+smoothstep(.83,.97,b.a)*.41,shoal);
        color=mix(color,vec3(.91,1.,.936),clamp(foam+.84*froth+smoothstep(1.62,1.83,b.b+a.b),0.,.93));
        color*=mix(vec3(.16,.218,.409),vec3(1.),daylight);
        vec2 offset=p-vec2(${lighthouse.x}.0,${lighthouse.z}.0);
        vec2 swath=vec2(dot(offset,beacon)-75.,dot(offset,vec2(-beacon.y,beacon.x)))+bump*10.;
        swath/=vec2(25.,5.8);
        float lamp=night*max(0.,1.-dot(swath,swath));
        color+=vec3(1.,.72,.31)*lamp*lamp*(.092+.213*shafts);
        color=mix(color,haze,smoothstep(31.,60.,length(cameraPosition.xz-sea.xz))*(1.-smoothstep(40.,85.,cameraPosition.y)));
        // Peripheral translucency keeps the submerged kick readable, with
        // opaque crests at the hands and stern.
        float clearWater=patchInfo.z*(1.-smoothstep(.05,.19,length(waveUV)));
        float alpha=mix(.42,.985,smoothstep(-.5,4.,d));
        alpha=mix(alpha,.14+.72*smoothstep(-.11,2.83,front),shoal);
        gl_FragColor=vec4(color,clamp(alpha+(.31+.46*shoal)*foam+.36*froth-.32*clearWater,.08,1.));
        #include <colorspace_fragment>
      }`,
    })
  )
  water.renderOrder = -2
  scene.add(water)
  // A small reflection pass limited to sky, boats, terrain silhouettes and
  // architecture. Hold the matching projection between updates.
  const target = new T.WebGLRenderTarget(320, 192)
  const mirror = new T.PerspectiveCamera()
  mirror.layers.set(2)
  const dir = new T.Vector3(),
    prev = new T.Vector3(1000, 0, 0)
  let last = -2
  uniforms.reflection.value = target.texture
  return (t, camera, plaza) => {
    wake.update(t, plaza)
    uniforms.t.value = plaza.time
    birds(t, camera)
    const p = camera.position
    const skip = p.y > 75 || (coast(p.x, p.z) < -28 && p.y < 15)
    uniforms.reflected.value = skip ? 0 : 1
    if (skip || (t - last >= 0 && t - last < 0.098 && prev.distanceTo(p) < 1.8)) return
    last = t
    prev.copy(p)
    camera.getWorldDirection(dir)
    dir.y *= -1
    mirror.position.set(p.x, 2 * seaLevel - p.y, p.z)
    mirror.lookAt(dir.add(mirror.position))
    mirror.projectionMatrix.copy(camera.projectionMatrix)
    mirror.updateMatrixWorld()
    uniforms.mirror.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse)
    const old = renderer.getRenderTarget(),
      shadows = renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate = false
    renderer.setRenderTarget(target)
    renderer.render(scene, mirror)
    renderer.setRenderTarget(old)
    renderer.shadowMap.autoUpdate = shadows
  }
}
