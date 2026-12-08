#!/usr/bin/env bash
set -euo pipefail

deploy_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)
install -D -m 755 "$deploy_dir/publish.sh" /usr/local/libexec/polis-v-put-publish
install -m 644 "$deploy_dir"/polis-v-put-deploy.{service,timer} /etc/systemd/system/
systemctl daemon-reload
systemctl start polis-v-put-deploy.service

available=/etc/nginx/sites-available/polis-v-put
enabled=/etc/nginx/sites-enabled/polis-v-put
install -m 644 "$deploy_dir/nginx.conf" "$available"
if [[ ! -e "$enabled" && ! -L "$enabled" ]]; then
    ln -s "$available" "$enabled"
    if ! nginx -t; then
        rm -- "$enabled"
        exit 1
    fi
else
    nginx -t
fi
systemctl reload nginx

site_url=https://72.56.126.248:8095
for file in index.html style.css game.js farm.js round.js travel.png pine-ink.webp winter-lane.webp goat-cel.webp winter-house.webp; do
    curl --connect-to 72.56.126.248:8095:127.0.0.1:8095 --noproxy '*' --fail --silent --show-error --max-time 10 "$site_url/$file" |
        cmp "/var/www/polis-v-put/current/$file" -
done
if command -v ufw >/dev/null && grep -qx 'ENABLED=yes' /etc/ufw/ufw.conf; then
    ufw allow 8095/tcp comment polis-v-put
fi
systemctl enable --now polis-v-put-deploy.timer
printf 'Игра доступна по адресу %s/\n' "$site_url"
