#!/bin/sh
set -eu

project_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cli_home=${ZHIHU_CLI_HOME:-"$project_root/.render/zhihu-cli"}
export ZHIHU_CLI_HOME="$cli_home"
skill_url="https://developer-cdn.zhihu.com/zhihu-cli/releases/stable/skill/zhihu-cli-skill.zip"
tmp_root=$(mktemp -d)
trap 'rm -rf "$tmp_root"' EXIT HUP INT TERM

curl --fail --silent --show-error --location --proto '=https' --proto-redir '=https' \
  --output "$tmp_root/zhihu-cli-skill.zip" "$skill_url"
mkdir -p "$tmp_root/package"
tar -xf "$tmp_root/zhihu-cli-skill.zip" -C "$tmp_root/package"
bash "$tmp_root/package/zhihu/scripts/setup.sh"

cli="$cli_home/current/zhihu-cli"
test -x "$cli"
"$cli" version
