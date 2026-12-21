#!/usr/bin/env bash
# Read-only: no flock creation, git fetch, pull, stage or activation.
set -Eeuo pipefail
repo=/data/reisun-website
site="$repo/site"
cd "$repo"
printf 'arch=%s\n' "$(uname -m)"
git status --short --branch --untracked-files=no
git rev-parse HEAD
printf 'current=%s\nprevious=%s\n' "$(readlink "$site/current")" "$(readlink "$site/previous" || true)"
df -h "$repo" /
df -i "$repo" /
if [[ -e /tmp/reisun-website-deploy.lock ]]; then
  flock -n --conflict-exit-code 98 9 9</tmp/reisun-website-deploy.lock || { printf 'deployment lock held or unreadable\n' >&2; exit 1; }
fi
docker inspect --type container --format '{{.Id}} {{.Image}} {{.State.StartedAt}} {{.RestartCount}} {{index .Config.Labels "io.reisun.static-hot-publish"}}' reisun-website
docker inspect --type container --format '{{json .HostConfig.PortBindings}} {{range .Mounts}}{{if eq .Destination "/srv/site"}}{{.Source}} {{.Destination}} writable={{.RW}}{{end}}{{end}}' reisun-website
printf 'Preflight is a read-only snapshot; it does not authorize release.\n'
