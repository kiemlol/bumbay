import '@fontsource/nunito/1000.css'
import '@fontsource/lilita-one/latin-400.css'
import './style.css'
import './radio.css'
import { sceneJob } from './scene-job.js'
import { launchScreen } from './launch.js'
import { townRadio } from './radio.js'
import { audioVisibility, prepareDance, soundOn, unlock } from './effects.js'

// Keep this module independent of Three, Rapier and the game assets. A tap
// on the artwork must reach the media element during the same user gesture.
export const startup = launchScreen(document.getElementById('loading'))
export let settings
try {
  settings = JSON.parse(localStorage.getItem('bumpbay'))
} catch {}
const enabled = settings?.audio !== false
soundOn(enabled)
for (const name of ['pointerdown', 'touchend', 'keydown', 'click'])
  document.addEventListener(name, unlock, { capture: true, passive: true })
document.addEventListener('visibilitychange', audioVisibility)
window.addEventListener('pageshow', audioVisibility)
export const radio = townRadio()
export const audioReady = radio.prime(enabled)
prepareDance()

// The worker may finish (or fail) before the game module has arrived.
// Release the early handle as soon as the renderer takes ownership.
let townJob = sceneJob('town', document.baseURI, (n) => startup.update('town', n))
townJob.catch(() => {})
export function takeTownJob() {
  const job = townJob
  townJob = null
  return job
}
