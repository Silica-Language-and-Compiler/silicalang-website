#!/bin/bash
# Prepares an Ubuntu 24.04 x86-64 server for silicalang.org. Safe to run again: that is also how to
# apply changes to the files in deploy/ and how to update the playground's Silica compiler.
#
#   rsync -a deploy/ root@<server>:/root/silicalang-deploy/
#   ssh root@<server> /root/silicalang-deploy/provision.sh "<the pipeline's public SSH key>"
#
# Without a key argument, the key that is already installed stays.
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)"
deploy_key="${1:-}"
export DEBIAN_FRONTEND=noninteractive

echo "--- swap"
if [ ! -f /swapfile ]; then
  fallocate -l 1G /swapfile
  chmod 600 /swapfile
  mkswap /swapfile
fi
swapon --show=NAME --noheadings | grep -qx /swapfile || swapon /swapfile
grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab

echo "--- packages"
# gcc assembles and links what the Silica compiler emits.
apt-get update -q
apt-get install -qy --no-install-recommends bubblewrap ca-certificates curl gcc gpg libc6-dev python3 rsync ufw
if [ ! -f /etc/apt/sources.list.d/caddy-stable.list ]; then
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key |
    gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt \
    -o /etc/apt/sources.list.d/caddy-stable.list
  chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -q
fi
apt-get install -qy caddy

echo "--- users and folders"
id silicalang >/dev/null 2>&1 || useradd --system --user-group --home-dir /var/lib/silicalang --shell /usr/sbin/nologin silicalang
id deploy >/dev/null 2>&1 || useradd --create-home --shell /bin/bash deploy
install -d -o root -g root -m 755 /var/lib/silicalang /var/lib/silicalang/.silica /var/lib/silicalang/.silica/bin
install -d -o deploy -g deploy -m 755 /srv/silicalang /srv/silicalang/releases

echo "--- the Silica compiler, for the playground"
curl -fsSL https://github.com/Silica-Language-and-Compiler/silica-cli/releases/latest/download/install.sh |
  SILICA_HOME=/opt/silica bash
chmod -R a+rX /opt/silica

echo "--- sandbox"
install -m 755 "$here/silica-sandbox" /usr/local/bin/silica-sandbox
ln -sfn /usr/local/bin/silica-sandbox /var/lib/silicalang/.silica/bin/silica
# Ubuntu lets only programs with an AppArmor profile that says so create user namespaces.
cat > /etc/apparmor.d/bwrap <<'PROFILE'
abi <abi/4.0>,
include <tunables/global>
profile bwrap /usr/bin/bwrap flags=(unconfined) {
  userns,
}
PROFILE
apparmor_parser -r /etc/apparmor.d/bwrap

echo "--- deploys"
install -m 755 "$here/silicalang-deploy" /usr/local/bin/silicalang-deploy
echo 'deploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart silicalang.service' > /etc/sudoers.d/silicalang-deploy
chmod 440 /etc/sudoers.d/silicalang-deploy
visudo -cq
if [ -n "$deploy_key" ]; then
  install -d -o deploy -g deploy -m 700 /home/deploy/.ssh
  printf 'restrict,command="/usr/local/bin/silicalang-deploy" %s\n' "$deploy_key" > /home/deploy/.ssh/authorized_keys
  chown deploy:deploy /home/deploy/.ssh/authorized_keys
  chmod 600 /home/deploy/.ssh/authorized_keys
fi

echo "--- services"
install -d -m 755 /usr/local/lib/silicalang
cc -shared -fPIC -O2 -o /usr/local/lib/silicalang/thread-stack.so.new "$here/thread-stack.c"
mv /usr/local/lib/silicalang/thread-stack.so.new /usr/local/lib/silicalang/thread-stack.so
install -m 644 "$here/silicalang.service" /etc/systemd/system/silicalang.service
systemctl daemon-reload
systemctl enable silicalang.service
if [ -e /srv/silicalang/current ]; then systemctl restart silicalang.service; fi
caddy validate --config "$here/Caddyfile" --adapter caddyfile
install -m 644 "$here/Caddyfile" /etc/caddy/Caddyfile
systemctl enable caddy
systemctl reload-or-restart caddy

echo "--- firewall"
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443
ufw --force enable

echo "provisioned"
