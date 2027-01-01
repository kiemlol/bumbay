#!/bin/bash
# Run as root, passing an existing game hostname, a release name and the
# expected digest of the trusted archive uploaded by the project maintainer.
set -euo pipefail
domain=${1:?expected hostname}
build=${2:?expected release name}
digest=${3:?expected sha256}
[[ $EUID == 0 && $domain =~ ^[a-z0-9][a-z0-9.-]+[a-z0-9]$ && $build =~ ^bay-[A-Za-z0-9_-]+$ && $digest =~ ^[a-f0-9]{64}$ ]] || exit 2
archive=/home/ubuntu/$build.tar.gz
umask 077
base=/opt/bump-bay
f=/etc/bump-bay/server.env
install -d -m 755 "$base" "$base/releases"
cd "$base"
exec 9>"$base/.install.lock"
flock -n 9
cp -- "$archive" .release.tar.gz
trap 'rm -f .release.tar.gz' EXIT
echo "$digest  .release.tar.gz" | sha256sum -c -
test -x /usr/local/bin/node
install -d -m 700 /etc/bump-bay
if ! test -f "$f"; then
  BAY_DOMAIN="$domain" /usr/local/bin/node --input-type=module <<'JS'
import { writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
const code = randomBytes(8).toString('hex').toUpperCase()
const admin = randomBytes(12).toString('hex').toUpperCase()
const secret = randomBytes(48).toString('hex')
const origin = 'https://' + process.env.BAY_DOMAIN
writeFileSync('/etc/bump-bay/server.env',
  'BAY_ORIGIN=' + origin + '\nBAY_PORT=3210\nBAY_INVITE=' + code + '\nBAY_ADMIN_INVITE=' + admin + '\nBAY_SECRET=' + secret + '\n',
  { mode: 0o600, flag: 'wx' })
JS
fi
grep -Fxq "BAY_ORIGIN=https://$domain" "$f"
dest="releases/$build"
mkdir "$dest"
tar -xzf .release.tar.gz --no-same-owner -C "$dest"
chmod -R u=rwX,go=rX "$dest"
test -f "$dest/client/index.html"
test -f "$dest/server/vm.js"
test -f "$dest/server/join.html"
prev=$(readlink current || true)
activate() {
  install -m 644 "$1/deploy/bump-bay.service" /etc/systemd/system/bump-bay.service &&
  ln -sfn "$1" .next && mv -Tf .next current &&
  systemctl daemon-reload && systemctl enable bump-bay.service &&
  systemctl restart bump-bay.service
}
if activate "$dest"; then
  for _ in {1..14}; do
    if curl -fs --max-time 2 http://127.0.0.1:3210/healthz; then
      echo
      systemctl show bump-bay.service --property=ActiveState,SubState,MemoryCurrent,MainPID
      exit 0
    fi
    sleep 1
  done
fi
echo "Release did not pass its service check." >&2
if test -n "$prev"; then activate "$prev"; fi
exit 1
