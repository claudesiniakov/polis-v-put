#!/usr/bin/env bash
set -euo pipefail

repository=${POLIS_REPOSITORY:-/root/polis-v-put-bare.git}
upstream=${POLIS_GITHUB_URL:-https://github.com/claudesiniakov/polis-v-put.git}
site_dir=${POLIS_DOCUMENT_ROOT:-/var/www/polis-v-put}
state=${STATE_DIRECTORY:-/var/lib/polis-v-put-deploy}
mkdir -p "$state" "$site_dir/releases"
exec 9>"$state/deploy.lock"
flock 9

if [[ ! -d "$repository" ]]; then
    git init --bare "$repository"
fi
git --git-dir="$repository" fetch --quiet --no-tags "$upstream" refs/heads/main
revision=$(git --git-dir="$repository" rev-parse --verify 'FETCH_HEAD^{commit}')
previous=$(git --git-dir="$repository" rev-parse --verify refs/heads/main 2>/dev/null || true)
if [[ -n "$previous" ]] && ! git --git-dir="$repository" merge-base --is-ancestor "$previous" "$revision"; then
    printf 'GitHub main does not fast-forward the deployment branch.\n' >&2
    exit 1
fi

release="$site_dir/releases/$revision"
if [[ ! -d "$release" ]]; then
    stage=$(mktemp -d "$site_dir/releases/.staging.XXXXXXXX")
    trap 'rm -rf -- "$stage"' EXIT
    git --git-dir="$repository" archive "${revision}:dist" | tar -xf - -C "$stage"
    for file in index.html style.css game.js farm.js round.js travel.png pine-ink.webp winter-lane.webp goat-cel.webp winter-house.webp; do
        test -s "$stage/$file"
    done
    node --check "$stage/game.js"
    node --input-type=module --check < "$stage/farm.js"
    node --input-type=module --check < "$stage/round.js"
    chmod 755 "$stage"
    mv -T -- "$stage" "$release"
fi

git --git-dir="$repository" update-ref refs/heads/main "$revision"
if [[ $(readlink "$site_dir/current" || true) != "releases/$revision" ]]; then
    ln -sfn "releases/$revision" "$site_dir/.next"
    mv -Tf -- "$site_dir/.next" "$site_dir/current"
    printf 'Published %s\n' "$revision"
fi
