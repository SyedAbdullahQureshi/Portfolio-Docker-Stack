#!/bin/bash
# Schedule on the hosting account. No database credentials needed here.
set -euo pipefail
umask 077
root="$HOME/portfolio"
repo=https://github.com/SyedAbdullahQureshi/Portfolio-Docker-Stack.git
branch=deploy/alwaysdata
export NODEJS_VERSION=24 GIT_TERMINAL_PROMPT=0
mkdir -p "$root"
cd "$root"
exec 9>update.lock
flock -n 9 || exit 0
sha=$(git ls-remote --exit-code "$repo" "refs/heads/$branch" | cut -f1)
[[ $sha =~ ^[0-9a-f]{40}$ ]]
active=$(readlink current || true)
if [[ -n $active && $(git -C "$active" rev-parse HEAD) == "$sha" ]]; then
    echo 'Already current'
    exit 0
fi
slot=blue
if [[ $active == blue ]]; then slot=green; fi
if [[ ! -d $slot/.git ]]; then
    git clone --single-branch --branch "$branch" --depth 1 "$repo" "$slot"
else
    git -C "$slot" fetch --depth 1 origin "refs/heads/$branch"
    git -C "$slot" checkout --detach FETCH_HEAD
fi
[[ $(git -C "$slot" rev-parse HEAD) == "$sha" ]]
(
    cd "$slot/campus/backend"
    npm ci --omit=dev --ignore-scripts --no-audit --no-fund
    for file in config/*.js controllers/*.js middleware/*.js routes/*.js services/*.js models/*.js; do node --check "$file"; done
    node --check app.js
    node --check server.js
)
ln -sfn "$slot" current.next
mv -Tf current.next current
echo "Selected $sha"
