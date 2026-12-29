// The turntable is streamed on demand. Only the storefront goes in bay.bin.
import { execFileSync } from 'node:child_process'
function build(file, ...args) {
  execFileSync('blender', ['-b', '-t', '3', '--python-exit-code', '1', '-P', file, '--', ...args], {
    stdio: 'inherit',
  })
}
for (const name of ['roadster', 'safari']) {
  build('models/touring.py', name)
  build('models/touring.py', name, 'web')
}
build('models/town/dealer.py')
