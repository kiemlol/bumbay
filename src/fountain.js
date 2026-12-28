import * as T from 'three'
import d from './fountain.json' with { type: 'json' }
import { fountain, places } from './town.js'

const tau = 2 * Math.PI
const gravity = 9.81
const nozzle = 0,
  veil = 1,
  plume = 2
// A lane is one continuous discharge. Its flight time sets both launch
// velocity and material speed. A pressure pulse keeps the impact inside
// the receiving basin by changing the elevation of the nozzle.
export function discharges() {
  const lanes = []
  for (let i = 0; i < d.count; i++) {
    const a = (i * tau) / d.count
    lanes.push({
      kind: nozzle,
      a,
      r: d.inlet,
      y: d.spout,
      end: 1.605,
      level: d.overflow,
      flight: 0.95,
      boost: 0.235,
    })
    lanes.push({
      kind: veil,
      a: a + Math.PI / d.count,
      r: d.lip - 0.038,
      y: d.overflow,
      end: d.spill,
      level: d.water,
      flight: Math.sqrt((2 * (d.overflow - d.water)) / gravity) + 0.018,
      boost: 0.016,
    })
    lanes.push({
      kind: plume,
      a: a + 0.16,
      r: 0.065,
      y: d.blowhole,
      end: 2.885,
      level: d.water,
      flight: 1.59 + 0.03 * Math.cos(i * 2.5),
      boost: 0.339,
    })
  }
  return lanes
}

// Emitters, curtains, spray and impacts all use the same elapsed flight.
// XZ interpolates along the launch direction and gravity acts on Y.
const ballistic = /* glsl */ `
 attribute vec4 ends;
 attribute vec4 lane;
 uniform float clock, pressure;
 const float g=GRAVITY;
 float kind, angle, flight;
 vec3 radial,side;
 void setup(){
   kind=lane.x;
   angle=lane.y;
   radial=vec3(sin(angle),0.,cos(angle));
   side=vec3(radial.z,0.,-radial.x);
   flight=lane.z + pressure*lane.w + .0035*sin(3.4*clock + angle*5.);
 }
 vec3 stream(float u){
   vec2 c = mix(ends.xy,ends.zw,u);
   return radial*c.x + vec3(0.,c.y+.5*g*flight*flight*u*(1.-u),0.);
 }
 vec3 speed(float u){
   return radial*((ends.z-ends.x)/flight)
     +vec3(0.,(ends.w-ends.y)/flight + g*flight*(.5-u),0.);
 }
 // Break up the edges in launch-time coordinates, so ripples travel
 // with the water and accelerate down the back of the arc.
 float wave(float t){
   return .49*sin(t*13.2+angle*3.)+.32*sin(28.7*t+angle)+.19*sin(t*53.1-angle*7.);
 }
`.replace('GRAVITY', String(gravity))

const surfaceVertex = /* glsl */ `
 #include <fog_pars_vertex>
 varying vec2 local;
 varying vec3 eye;
 void main(){
    local=position.xz;
    vec4 world=modelMatrix*vec4(position,1.);
    eye=cameraPosition-world.xyz;
    vec4 mvPosition=viewMatrix*world;
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
 }`
const surfaceFragment = /* glsl */ `
 #include <fog_pars_fragment>
 uniform float clock,night,pressure,upper,radius;
    uniform vec3 sunVector;
 varying vec2 local;
 varying vec3 eye;
 const float sector=SECTOR;
 // Fold into one nozzle sector. This yields the actual nearest impact
 // in constant time, even on low-power fragment hardware.
 float hit(vec2 p,float a,float r,float offset,float width){
   float j=floor(.5+(a-offset)/sector)*sector+offset;
   vec2 n=vec2(sin(j),cos(j)), q=p-n*r;
   return length(vec2(dot(q,n),max(0.,abs(dot(q,vec2(n.y,-n.x)))-width)));
 }
 float swell(float r,float t){
    return exp(-3.8*r)*sin(33.*r-t*8.9);
 }
 void main(){
    vec2 p=local;
    float t=clock;
    float len=length(p);
    float a=atan(p.x,p.y);
    float d1=upper>.5?hit(p,a,IMPACT,0.,0.):hit(p,a,SPILL,.5*sector,.215);
    float d2=upper>.5?10.:hit(p,a,RAIN,.16,0.);
    float pulse=swell(d1,t)+.47*swell(d2,t);
    vec2 rip=vec2(sin(p.y*7.+t*1.77+cos(5.*p.x+t)),cos(p.x*8.-t*1.51+sin(4.*p.y-t)));
    vec2 q=p*6.1+rip*.36;
    vec2 c=sin(q+sin(q.yx*1.41-t*.84)+t*.42)+cos(q.yx*.73+cos(q*.93+t*.9));
    float caustic=pow(max(0.,1.-abs(c.x*c.y)*1.45),6.);
    // Refraction over the radial tiles, displaced sky and overhead sun.
    vec2 refr=p+.037*rip+.033*c+.029*pulse;
    float seam=abs(sin(length(refr)*8.7))*abs(sin(24.*atan(refr.x,refr.y)));
    float wall=smoothstep(.12,.58,radius-len);
    vec2 grad=vec2(dFdx(pulse),dFdy(pulse)) / max(vec2(.009),fwidth(p));
    vec3 normal=normalize(vec3(.12*rip.x+.044*c.y-.013*grad.x,1.,.12*rip.y+.044*c.x-.013*grad.y));
    vec3 v=normalize(eye);
    vec3 refl=reflect(-v,normal);
    float shine=pow(max(0.,dot(refl,normalize(vec3(-.35,.83,-.39)))),54.);
    vec3 base=mix(vec3(.005,.172,.247),vec3(.016,.515,.624),wall);
    base+=.052*smoothstep(.01,.14,seam)+vec3(.226,.364,.26)*caustic;
    // Soft illumination under the overhang and a moving reflection of
    // the gilded rim. Perturb the reflection with the pool normal.
    float shadow=smoothstep(1.27,2.12,length(refr+sunVector.xz*1.09));
    base*=.61+.39*shadow;
    float underLip=length(refr-.68*v.xz+normal.xz*.16);
    base=mix(base,vec3(.039,.226,.279),.52*(1.-smoothstep(1.66,1.96,underLip)));
    base+=vec3(.36,.20,.07)*(1.-smoothstep(.024,.11,abs(underLip-1.831)))*.8;
    base*=1.-.67*night;
    vec3 sky=mix(vec3(.44,.901,1.),vec3(.059,.158,.33),night);
    float horizon=pow(1.-clamp(dot(normal,v),0.,1.),3.);
    vec3 water=mix(base,sky,.13+.59*horizon);
    float edge=min(d1,d2*1.25);
    float foam=(1.-smoothstep(.016,.156+.043*pressure,edge+.049*rip.x))* (.77+.18*c.x);
    float glint=max(0.,pulse)*.54+.41*shine+.085*caustic;
    water+=vec3(.7,.94,1.)*(glint*.94+foam)*(1.-.29*night);
    water+=vec3(.526,.329,.077)*night*pow(max(0.,cos(a*8.+.081*c.x)),24.)*(1.-wall);
    gl_FragColor=vec4(water,1.);
    #include <colorspace_fragment>
    #include <fog_fragment>
 }`
  .replace('SECTOR', String(tau / d.count))
  .replace('SPILL', String(d.spill))
  .replace('IMPACT', String(discharges()[0].end))
  .replace('RAIN', String(discharges()[2].end))

const jetVertex =
  ballistic +
  /* glsl */ `
 #include <fog_pars_vertex>
 varying vec4 flow;
 varying vec3 eye;
 varying vec3 norm;
 void main(){
    setup();
    float u=position.x, k=position.y;
    float phase=clock-flight*u, f=wave(phase);
    vec3 p=stream(u);
    vec3 v=speed(u);
    vec3 n=normalize(cross(side,v));
    float w;
    if (kind==1.){
      // The falling film contracts under gravity. The gold scallop is
      // slightly submerged at the weir and stands proud at the sides.
      w=(2.*k-1.)*(.301-.088*u+.017*f+.014*pressure);
      k=2.*k-1.;float ripple=sin(22.*k+f*1.24)+.65*sin(12.*k-13.*phase+angle*5.);
      norm=n+side*(.129*ripple+.281*k);
      p+=side*w+n*(.015*ripple+.013*f)*u;
    }else{
      float a=k*6.2831853;
      float spread=kind==0.?.047:.056;
      w=spread*sqrt(length(speed(0.))/max(1.4,length(v)))*(1.+pressure*.29+f*.118);
      if(kind==2.) w*=1.-.84*smoothstep(.236,.813,u);
      norm=n*cos(a)+side*sin(a);
      p+=norm*w + (n*f+side*wave(phase+.64))*(kind==2.?.075:.018)*sin(u*3.14159);
    }
    flow=vec4(u,k,phase+angle,kind);
    vec4 world=modelMatrix*vec4(p,1.);
    eye=cameraPosition-world.xyz;
    vec4 mvPosition=viewMatrix*world;
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
 }`
const jetFragment = /* glsl */ `
 #include <fog_pars_fragment>
 varying vec4 flow;
 varying vec3 eye,norm;
 uniform float night;
 void main(){
    float u=flow.x,k=flow.y, t=flow.z;
    bool curtain=flow.w==1.;
    float streaks=sin(34.*k+2.3*sin(12.*t)+t*3.)+.57*sin(66.*k-t*7.1+sin(6.*t)*2.);
    float ripple=sin(23.*t+streaks)+.4*sin(67.*t-streaks);
    vec3 v=normalize(eye);
    vec3 n=normalize(norm+vec3(.071*streaks,.11*ripple,.046*ripple));
    float rim=pow(1.-abs(dot(n,v)),1.8);
    vec3 r=reflect(-v,n);
    float spec=pow(max(0.,dot(r,normalize(vec3(-.38,.76,.48)))),24.);
    float rays=.16*streaks+.067*ripple;
    float white=smoothstep(.65,1.,rim+rays+.47)+.41*spec;
    float foam=smoothstep(.86,1.,u)*(.69+.24*ripple);
    vec3 c=mix(vec3(.044,.485,.688),vec3(.893,1.,1.),clamp(white*.79+rays+.26+foam,0.,1.));
    c*=mix(vec3(1.),vec3(.48,.677,.84),night);
    float alpha=(curtain?.36:.6)+.29*rim+.16*white+.22*rays+foam*.38;
    if(curtain)alpha+=.3*smoothstep(.833,.997,abs(k))+.112*streaks;
    if(flow.w>1.5)alpha*=1.-smoothstep(.27,.655,u-.036*ripple);
    gl_FragColor=vec4(c,clamp(alpha,.0,1.));
    #include <colorspace_fragment>
    #include <fog_fragment>
 }`

const dropVertex =
  ballistic +
  /* glsl */ `
 #include <fog_pars_vertex>
 attribute vec4 seed;
 varying vec2 uvDrop;
 varying float intensity;
 void main(){
   setup();
   float start=seed.x, spread=seed.y-.5;
   float lift=seed.z;
   vec3 p,v;
   vec4 mvPosition;
   float size,alpha;
   if(seed.w<.5){
     // Separated drops have a little lateral momentum, especially in the
     // final third of the crown jet. No identical chains of large beads.
     float u=fract(clock/flight+start);
     p=stream(u);
     v=speed(u);
     float width=(kind==1.?.58:kind==0.?.209:.552);
     p+=(side*spread*width+radial*(lift-.5)*width*.57)*(kind==1.?1.:u);
     float taper=smoothstep(.0,.24,u);
     size=(.007+.011*lift+.007*pressure)*taper;
     alpha=kind==2.?.673:.814;
   }else{
     // Every impact sends a small fan of displaced water back up.
     float lifetime=.146+.272*lift*lift;
     float u=fract(clock/lifetime+start);
     float a=start*76.598;
     vec3 dir=radial*cos(a)+side*sin(a);
     p=stream(1.)+side*(kind==1.?.447:.136)*spread+dir*u*lifetime*(.421+lift*.45);
     p.y+=.009+.5*g*lifetime*lifetime*u*(1.-u);
     v=dir+vec3(0.,g*lifetime*(.5-u),0.);
     alpha=.91*(1.-u*u);
     size=(.013+.019*seed.y)*(.89+pressure*.172);
   }
   mvPosition=modelViewMatrix*vec4(p,1.);
   vec2 along=(modelViewMatrix*vec4(v,0.)).xy;
   float stretch=1.+min(length(along)*.274,2.7);
   vec2 axis=normalize(along+vec2(.0001));
   mvPosition.xy+=size*(position.x*vec2(axis.y,-axis.x)+position.y*axis*stretch);
   intensity=alpha;uvDrop=position.xy;
   gl_Position=projectionMatrix*mvPosition;
   #include <fog_vertex>
 }`
const dropFragment = /* glsl */ `
 #include <fog_pars_fragment>
 varying vec2 uvDrop;
 varying float intensity;
 uniform float night;
 void main(){
   float a=1.-smoothstep(.12,1.,dot(uvDrop,uvDrop));
   gl_FragColor=vec4(vec3(.814,.992,1.)*(1.-night*.24),intensity*a);
   #include <colorspace_fragment>
   #include <fog_fragment>
 }`
function flowMesh(uniforms, drops) {
  const geometry = new T.InstancedBufferGeometry()
  const vertices = [],
    indices = [],
    ends = [],
    lanes = [],
    seeds = []
  const nx = drops ? 1 : 10,
    ny = drops ? 1 : 44
  for (let i = 0; i <= ny; i++)
    for (let j = 0; j <= nx; j++) {
      vertices.push(...(drops ? [j * 2 - 1, i * 2 - 1, 0] : [i / ny, j / nx, 0]))
      if (i * j) {
        const k = i * (nx + 1) + j
        indices.push(k - nx - 2, k - nx - 1, k, k - nx - 2, k, k - 1)
      }
    }
  geometry.setIndex(indices)
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  for (const channel of discharges()) {
    const { kind, a, r, y, end, level, flight, boost } = channel
    const spray = kind === plume ? 38 : kind === veil ? 16 : 11
    const n = drops ? spray + 15 : 1
    for (let j = 0; j < n; j++) {
      ends.push(r, y, end, level)
      lanes.push(kind, a, flight, boost)
      if (drops)
        seeds.push(
          (j * 0.618033 + a * 0.139) % 1,
          (j * 0.37521 + a * 0.573) % 1,
          (j * 0.42311 + a * 0.238) % 1,
          j < spray ? 0 : 1
        )
    }
  }
  for (const [key, data] of Object.entries({ ends, lane: lanes, seed: seeds })) {
    if (data.length) geometry.setAttribute(key, new T.InstancedBufferAttribute(new Float32Array(data), 4))
  }
  geometry.instanceCount = lanes.length / 4
  const material = new T.ShaderMaterial({
    uniforms,
    fog: true,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: drops ? dropVertex : jetVertex,
    fragmentShader: drops ? dropFragment : jetFragment,
  })
  const mesh = new T.Mesh(geometry, material)
  // Source vertices are unit parameters. Bound the animated volume, not
  // those coordinates, so frustum rejection works from the far bank.
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 4.1, 0), 5.53)
  mesh.renderOrder = drops ? 3 : 2
  return mesh
}

export function waterworks(scene, air) {
  const g = new T.Group()
  g.position.set(fountain.x, 0, fountain.z)
  scene.add(g)
  const uniforms = {
    ...T.UniformsUtils.clone(T.UniformsLib.fog),
    night: air.night,
    sunVector: air.sunVector,
    clock: { value: 0 },
    pressure: { value: 0 },
  }
  for (const upper of [0, 1]) {
    const radius = upper ? d.lip - 0.068 : d.basin
    const material = new T.ShaderMaterial({
      uniforms: { ...uniforms, upper: { value: upper }, radius: { value: radius } },
      fog: true,
      vertexShader: surfaceVertex,
      fragmentShader: surfaceFragment,
    })
    const disk = new T.Mesh(new T.CircleGeometry(radius, 96).rotateX(-Math.PI / 2), material)
    disk.position.y = upper ? d.overflow : d.water
    g.add(disk)
  }
  const jets = flowMesh(uniforms, false),
    drops = flowMesh(uniforms, true)
  g.add(jets, drops)
  return (t, plaza, active, overview, camera) => {
    uniforms.clock.value = t
    const activeSpray = active === 'spray'
    const returning = plaza.exitTime > 0 && places[plaza.exitSeat]?.id === 'spray'
    const phase = activeSpray ? plaza.elapsed : returning ? plaza.exitElapsed : 0
    const boost = activeSpray ? 1 : returning ? Math.min(1, plaza.exitTime / 0.42) : 0
    uniforms.pressure.value = boost * Math.sin(Math.PI * Math.min(1, phase / 5.7))
    const distance = g.position.distanceTo(camera.position)
    drops.visible = !overview && distance < 44
    jets.visible = !overview
  }
}
