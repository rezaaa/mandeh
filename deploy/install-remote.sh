#!/usr/bin/env bash
set -Eeuo pipefail

image="$1"
cd /opt/installment-manager
install -d -m 700 -o 1000 -g 1000 data
gzip -dc staging/image.tar.gz | docker load >/dev/null

if [ ! -f data/installments.sqlite ]; then
  test -f staging/installments.sqlite || { echo "No server database or uploaded SQLite snapshot available." >&2; exit 1; }
  install -m 600 -o 1000 -g 1000 staging/installments.sqlite data/installments.sqlite
  echo "Imported the local SQLite snapshot."
else
  echo "Keeping the existing server database."
  mkdir -p backups
  docker run --rm --user 1000:1000 -v "$PWD/data:/data" "$image" \
    node -e 'const db=require("better-sqlite3")("/data/installments.sqlite",{readonly:true});db.backup("/data/backup-before-deploy.sqlite").then(()=>db.close())'
  mv data/backup-before-deploy.sqlite "backups/installments-$(date -u +%Y%m%d%H%M%S).sqlite"
  chmod 600 backups/*.sqlite
fi

install -m 600 staging/app.env app.env
install -m 644 staging/compose.yml compose.yml
printf 'IMAGE_TAG=%s\n' "$image" > .env
docker compose up -d

for attempt in $(seq 1 30); do
  if [ "$(docker inspect --format '{{.State.Health.Status}}' installment-manager 2>/dev/null || true)" = healthy ]; then break; fi
  sleep 2
done
test "$(docker inspect --format '{{.State.Health.Status}}' installment-manager)" = healthy
curl -fsS --max-time 15 -o /dev/null http://127.0.0.1:8890/login

install -m 644 staging/installment-manager.caddy /etc/caddy/installment-manager.caddy
cp -p /etc/caddy/Caddyfile "/etc/caddy/Caddyfile.backup-$(date -u +%Y%m%d%H%M%S)"
if grep -Fqx 'import /etc/caddy/ghestato.caddy' /etc/caddy/Caddyfile; then
  sed -i '/^import \/etc\/caddy\/ghestato\.caddy$/d' /etc/caddy/Caddyfile
fi
if ! grep -Fqx 'import /etc/caddy/installment-manager.caddy' /etc/caddy/Caddyfile; then
  printf '\nimport /etc/caddy/installment-manager.caddy\n' >> /etc/caddy/Caddyfile
fi
caddy validate --config /etc/caddy/Caddyfile
systemctl reload caddy
rm -f /etc/caddy/ghestato.caddy
rm -f staging/image.tar.gz staging/installments.sqlite staging/app.env staging/compose.yml staging/installment-manager.caddy staging/install-remote.sh
echo "Application healthy; Caddy configured."
