#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")/.."
hook=$(awk '/^# Set Rex tab title/{show=1} show && /^# Auto-start tmux/{exit} show' zshrc)
repo=$(mktemp -d)
trap 'rm -rf "$repo"' EXIT
mkdir -p "$repo/product/subdir" "$repo/outside"
git -C "$repo/product" init -q -b main
git -C "$repo/product" -c user.name=Test -c user.email=test@example.com commit -q --allow-empty -m initial
zsh -f -s -- "$repo" "$hook" <<'ZSH'
set -e
export REX_BLOCK=test-block
unset TMUX
rex() {
  [[ "$#" == 5 && "$1 $2 $3 $4" == '--autostart=false window rename --' ]] || return 1
  actual_title=$5
}
eval "$2"
check_title() {
  local actual_title
  _rex_set_tab_title
  if [[ "$actual_title" != "$1" ]]; then
    print -u2 -r -- "Expected '$1', got '$actual_title'"
    return 1
  fi
}
cd "$1/product/subdir"
check_title 'product - main'
git switch -qc feature/example
check_title 'feature/example'
git switch -q --detach
check_title subdir
cd "$1/outside"
check_title outside
ZSH
