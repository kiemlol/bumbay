// Stable IDs are stored with the Bumbook profile. Only this public subset
// travels with a visitor, never the invite, account key or permissions.
export const frames = ['mint', 'coral', 'frost', 'royal', 'nova']
export const titles = ['new', 'vip', 'veteran', 'admin']

export function publicPlate(profile, admin = false) {
  const { frame, title } = profile.plate || {}
  return {
    name: profile.name,
    frame: frames.includes(frame) ? frame : frames[0],
    title: titles.includes(title) && (title !== 'admin' || admin) ? title : titles[0],
  }
}
