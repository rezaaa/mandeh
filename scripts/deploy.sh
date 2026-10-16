#!/usr/bin/env bash
set -Eeuo pipefail

cd "$(dirname "$0")/.."

server="${DEPLOY_SERVER:-root@185.231.115.186}"
remote_dir="/opt/installment-manager"
domain="ghestat.rezamahmoudi.ir"
image="installment-manager:$(date -u +%Y%m%d%H%M%S)"

for command in docker ssh scp rsync gzip node; do
  command -v "$command" >/dev/null || { echo "Missing command: $command" >&2; exit 1; }
done

test -f .env || { echo "Create .env with AUTH_USERNAME, AUTH_PASSWORD and AUTH_SECRET first." >&2; exit 1; }
node - <<'NODE'
const { config } = require('dotenv');
const { parsed = {} } = config({ path: '.env', quiet: true });
if (!parsed.AUTH_USERNAME || !parsed.AUTH_PASSWORD || !parsed.AUTH_SECRET || Buffer.byteLength(parsed.AUTH_SECRET) < 32) {
  console.error('Set AUTH_USERNAME, AUTH_PASSWORD and an AUTH_SECRET of at least 32 bytes in .env.');
  process.exit(1);
}
NODE

ssh_options=(-o BatchMode=yes -o ConnectTimeout=10 -o ServerAliveInterval=15 -o IPQoS=none)
retry_ssh() {
  local attempt
  for attempt in 1 2 3 4 5; do
    if ssh "${ssh_options[@]}" "$server" "$@"; then return 0; fi
    if (( attempt < 5 )); then sleep "$(( attempt * 3 ))"; fi
  done
  return 1
}
retry_scp() {
  local attempt
  for attempt in 1 2 3 4 5; do
    if scp "${ssh_options[@]}" "$@"; then return 0; fi
    if (( attempt < 5 )); then sleep "$(( attempt * 3 ))"; fi
  done
  return 1
}
retry_image_upload() {
  local attempt
  for attempt in 1 2 3 4 5; do
    if rsync --inplace --partial --checksum \
      -e 'ssh -o BatchMode=yes -o ConnectTimeout=10 -o ServerAliveInterval=15 -o IPQoS=none' \
      "$temporary_dir/image.tar.gz" "$server:$remote_dir/staging/image.tar.gz"; then return 0; fi
    if (( attempt < 5 )); then sleep "$(( attempt * 3 ))"; fi
  done
  return 1
}

temporary_dir="$(mktemp -d "${TMPDIR:-/tmp}/installment-deploy.XXXXXX")"
cleanup() {
  rm -f "$temporary_dir/image.tar.gz" "$temporary_dir/installments.sqlite" "$temporary_dir/app.env"
  rmdir "$temporary_dir" 2>/dev/null || true
}
trap cleanup EXIT
chmod 700 "$temporary_dir"

local_database_present=false
server_database_state="$(retry_ssh "if test -f '$remote_dir/data/installments.sqlite'; then echo present; else echo absent; fi")"
if [ "$server_database_state" = present ]; then
  echo "Keeping the persistent server database."
elif [ -f data/installments.sqlite ]; then
  command -v sqlite3 >/dev/null || { echo "Missing command: sqlite3" >&2; exit 1; }
  sqlite3 data/installments.sqlite 'SELECT COUNT(*) FROM plans; SELECT COUNT(*) FROM payments;' >/dev/null || {
    echo "Local SQLite database has no application data schema." >&2
    exit 1
  }
  local_database_present=true
else
  echo "Neither a local SQLite database nor a server database is available." >&2
  exit 1
fi

echo "Building Linux image $image..."
docker buildx build --platform linux/amd64 --load -t "$image" .

if [ "$local_database_present" = true ]; then
  echo "Taking a consistent SQLite snapshot..."
  sqlite3 data/installments.sqlite ".backup '$temporary_dir/installments.sqlite'"
  test "$(sqlite3 "$temporary_dir/installments.sqlite" 'PRAGMA integrity_check;')" = ok
  chmod 600 "$temporary_dir/installments.sqlite"
fi
cp .env "$temporary_dir/app.env"
chmod 600 "$temporary_dir/app.env"
docker save "$image" | gzip -1 > "$temporary_dir/image.tar.gz"

echo "Uploading image and deployment files..."
retry_ssh "install -d -m 700 '$remote_dir' '$remote_dir/staging'"
retry_image_upload
upload_files=("$temporary_dir/app.env" deploy/compose.yml deploy/installment-manager.caddy deploy/install-remote.sh)
if [ "$local_database_present" = true ]; then
  upload_files+=("$temporary_dir/installments.sqlite")
fi
retry_scp "${upload_files[@]}" "$server:$remote_dir/staging/"

echo "Starting application and configuring Caddy..."
retry_ssh "bash '$remote_dir/staging/install-remote.sh' '$image'"

echo "Deployed. Open https://$domain once its active DNS provider publishes the record."
