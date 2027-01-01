// Repeatable inputs including holding the stick after striking a solid.
export const runs = {
  // Approach the blossom planter at (-72.5, -31) straight on and at a glancing angle.
  maple: [-66.33, -31, -1, 0],
  diagonal: [-69.1, -38, -0.46, 1],
  bark: [32, 25, 1, -0.35],
  house: [56, 6.1, 1, 0],
  corner: [55.6, 11.37, 0.89, -1],
  bench: [30.25, 31.6, 0, -1],
  stage: [-31, -49.1, 0, -1],
  quay: [64, -6, 1, 0],
  post: [2, -31.54, 1, 0],
  wheel: [-56, -10, -1, 0],
  pair: [-5, 3.615, 1, 0, 1],
  along: [3.96, -0.49, 0, 1, 2],
  visitor: [10, -1, 0, -1, 3],
}
export function start(g, [x, z, dx, dz]) {
  Object.assign(g.hero, { x, z, a: Math.atan2(dx, dz) })
}
export function keys([, , x, z], i) {
  return i < 0 || i >= 210 ? {} : i < 154 ? { x, z, sprint: true } : { x: -x, z: -z, sprint: true }
}
