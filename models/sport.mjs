// Produce the editable models and their mobile archives from identical profiles.
import { execFileSync } from 'node:child_process'
for (const name of ['satria', 'lime', 'manta']) {
  const script = name === 'manta' ? 'models/manta.py' : 'models/sport.py'
  for (const variant of [[], ['web']]) {
    execFileSync(
      'blender',
      ['-b', '-t', '4', '--python-exit-code', '1', '-P', script, '--', name, ...variant],
      { stdio: 'inherit' }
    )
  }
}
