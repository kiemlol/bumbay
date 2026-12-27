// Repeatable inputs including holding the stick after striking a solid.
export const runs = {
  maple: [-20, 11.28, -1, 0],
  diagonal: [-22.07, 3.98, -0.63, 1],
  bark: [25, -3.65, 1, 0.23],
  house: [-17.85, -22.4, 0, -1],
  corner: [-17.6, -25.17, -0.89, -1],
  bench: [10.8, 0, 0, -1],
  drum: [20, 3.6, 0, -1],
  well: [-18, -45, -1, 0],
  post: [0, -18, 1, 0],
  wheel: [23, 26, 0, -1],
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
