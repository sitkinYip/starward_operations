#!/usr/bin/env bash
# Run as the site administrator after creating the two static 1Panel sites and enabling HTTPS.
set -euo pipefail
[ "$(id -u)" -eq 0 ]
here="$(cd "$(dirname "$0")" && pwd)"
pubkey="${1:?pass the new deployment account public .pub file}"
ssh-keygen -lf "$pubkey" >/dev/null
[[ $(wc -l < "$pubkey") -eq 1 ]]
read -r algorithm public_blob _ < "$pubkey"
[[ $algorithm == ssh-ed25519 && $public_blob =~ ^[A-Za-z0-9+/=]+$ ]]
base=/opt/1panel/apps/openresty/openresty
sites="$base/www/sites"
site="$sites/starward.sitkin.top"
publish="$site/publish"
account=starward_deploy
account_dir=/var/lib/starward-deploy
handler=/usr/local/libexec/starward-site-publish
container="$(docker ps --filter "name=1Panel-openresty-" --format '{{.Names}}')"
[[ -n "$container" && "$container" != *$'\n'* ]]
domains=(starward.sitkin.top starward.sitkin.cn)
for domain in "${domains[@]}"; do
    conf="$base/conf/conf.d/$domain.conf"
    [[ -d "$sites/$domain/index" && -f "$conf" ]]
    grep -Fq "server_name $domain;" "$conf"
    grep -Fq "ssl_certificate /www/sites/$domain/ssl/fullchain.pem;" "$conf"
done

if ! id "$account" >/dev/null 2>&1; then
    [[ ! -e "$account_dir" && ! -e "$handler" && ! -e "$publish" ]]
    useradd --system --user-group --no-create-home --home-dir "$account_dir" --shell /bin/sh "$account"
else
    [[ "$(getent passwd "$account" | cut -d: -f6)" == "$account_dir" && -f "$handler" ]]
fi
[[ -d /usr/local/libexec ]] || install -d -m 0755 /usr/local/libexec
install -m 0755 -o root -g root "$here/publish.py" "$handler"
install -d -m 0750 -o root -g "$account" "$account_dir" "$account_dir/.ssh"
keyline="restrict,command=\"$handler\" $algorithm $public_blob starward-operations-actions"
keyfile="$account_dir/.ssh/authorized_keys"
if [[ -e "$keyfile" ]]; then
    [[ "$(cat "$keyfile")" == "$keyline" ]] || { echo 'Existing deployment key differs' >&2; exit 1; }
else
    install -m 0640 -o root -g "$account" /dev/null "$keyfile"
    printf '%s\n' "$keyline" > "$keyfile"
fi
install -d -m 0755 -o "$account" -g "$account" "$publish" "$publish/releases"
install -d -m 0700 -o "$account" -g "$account" "$publish/incoming"

[[ -d /var/backups ]] || install -d -m 0755 /var/backups
backup="$(mktemp -d /var/backups/starward-openresty.XXXXXXXX)"
snippet="$site/starward-locations.conf"
for domain in "${domains[@]}"; do cp -p "$base/conf/conf.d/$domain.conf" "$backup/$domain.conf"; done
[[ ! -f "$snippet" ]] || cp -p "$snippet" "$backup/locations.conf"
restore() {
    for domain in "${domains[@]}"; do cp -p "$backup/$domain.conf" "$base/conf/conf.d/$domain.conf"; done
    if [[ -f "$backup/locations.conf" ]]; then cp -p "$backup/locations.conf" "$snippet"; else rm -f "$snippet"; fi
    docker exec "$container" openresty -t && docker exec "$container" openresty -s reload
}
trap restore ERR
install -m 0644 -o root -g root "$here/openresty-starward.conf" "$snippet"
python3 - "$base/conf/conf.d" "${domains[@]}" <<'PY'
import pathlib
import sys

directory = pathlib.Path(sys.argv[1])
include = "include /www/sites/starward.sitkin.top/starward-locations.conf;"
for domain in sys.argv[2:]:
    path = directory / (domain + ".conf")
    conf = path.read_text()
    root = "root /www/sites/" + domain + "/index;"
    if include not in conf:
        if conf.count(root) != 1 or "location / {" in conf:
            sys.exit("Unexpected virtual host configuration for " + domain)
        conf = conf.replace(root, include)
    # Default error documents may internally redirect into the SPA; a TLS-port HTTP
    # protocol error should never redirect an NFC URL together with its query.
    conf = conf.replace("error_page 404 /404.html;", "").replace("error_page 497 https://$host$request_uri;", "")
    path.write_text(conf)
PY
docker exec "$container" openresty -t
docker exec "$container" openresty -s reload
trap - ERR
printf 'Starward sites configured. Original virtual hosts saved under %s\n' "$backup"
