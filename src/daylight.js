export const dayLength = 480
export const dayHour = (seconds, mode = 0) => [(15 + (seconds * 24) / dayLength) % 24, 12, 17.9, 22][mode]
export function townClimate(seconds, mode = 0, winter = true) {
  const hour = dayHour(seconds, mode)
  return { period: hour < 5 || hour >= 19 ? 3 : hour < 8 ? 0 : hour >= 16.5 ? 2 : 1, sky: winter ? 2 : 0 }
}
