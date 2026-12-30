import '@fontsource/nunito/1000.css'
import '@fontsource/lilita-one/latin-400.css'
import './style.css'
import { launchScreen } from './launch.js'
import { townRadio } from './radio.js'
import { soundOn, unlock } from './effects.js'

// Keep this module independent of Three, Rapier and the game assets. A tap
// on the artwork must reach the media element during the same user gesture.
export const startup = launchScreen(document.getElementById('loading'))
export let settings
try {
  settings = JSON.parse(localStorage.getItem('bumpbay'))
} catch {}
const enabled = settings?.audio !== false
soundOn(enabled)
for (const name of ['pointerdown', 'touchend', 'keydown', 'click']) document.addEventListener(name, unlock)
export const radio = townRadio()
export const audioReady = radio.prime(enabled, startup.listen)
