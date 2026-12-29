// Repeatable inputs including holding the stick after striking a solid.
export const runs = {
  // Approach the island planter at (-31, -94) straight on and at a glancing angle.
  maple: [-24.83, -94, -1, 0],
  diagonal: [-26.9, -101.3, -0.63, 1],
  bark: [20, 2.1, 1, 0.23],
  house: [56, 6.1, 1, 0],
  corner: [55.6, 11.37, 0.89, -1],
  bench: [-11.25, 8.7, 0, -1],
  stage: [-9, -38, 0, -1],
  quay: [36, -52, 1, 0],
  post: [16, -13, 1, 0],
  wheel: [-63, 16.5, -1, 0],
  pair: [-8.8, 3.615, 1, 0, 1],
  along: [3.96, -0.49, 0, 1, 2],
  visitor: [15.15, 7.68, 0, -1, 3],
}
export function start(g, [x, z, dx, dz]) {
  Object.assign(g.hero, { x, z, a: Math.atan2(dx, dz) })
}
export function keys([, , x, z], i) {
  return i < 0 || i >= 210 ? {} : i < 154 ? { x, z, sprint: true } : { x: -x, z: -z, sprint: true }
}
