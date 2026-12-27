// Repeatable inputs including holding the stick after striking a solid.
export const runs = {
  maple: [-3.6, 10.5, -1, 0],
  diagonal: [-5.7, 4.8, -0.63, 1],
  bark: [3.86, 9, 1, 0.23],
  house: [-18.9, -2.4, 0, -1],
  corner: [-17.6, -5.17, -0.89, -1],
  bench: [10.8, 0, 0, -1],
  drum: [15, -14.6, 0, -1],
  well: [-9.2, -21.5, -1, 0],
  post: [0, -6.24, 1, -0.13],
  wheel: [31, -3.3, 0, -1],
  pair: [-8.8, 3.615, 1, 0, 1],
  along: [3.3, -1.14, 0, 1, 2],
  visitor: [15.15, 7.68, 0, -1, 3],
}
export function start(g, [x, z, dx, dz]) {
  Object.assign(g.hero, { x, z, a: Math.atan2(dx, dz) })
}
export function keys([, , x, z], i) {
  return i < 0 || i >= 210 ? {} : i < 154 ? { x, z, sprint: true } : { x: -x, z: -z, sprint: true }
}
