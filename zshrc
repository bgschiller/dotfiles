# Add deno completions to search path
if [[ ":$FPATH:" != *":/Users/brian/.zsh/completions:"* ]]; then export FPATH="/Users/brian/.zsh/completions:$FPATH"; fi

# Initialize completions (cached - only rebuild once per day)
autoload -Uz compinit
if [[ -n ~/.zcompdump(#qN.mh+24) ]]; then
  compinit
else
  compinit -C
fi

BAT_THEME="OneHalfDark"

# extended_glob makes ^ a special character, which interferes with git reset HEAD^
unsetopt extended_glob

# Less options: -R=raw control chars
# Note: removed -X to allow alternate screen, which enables tmux-better-mouse-mode scrolling
export LESS="-R"


# add $HOME/bin to path if not present
[[ ":$PATH:" != *":$HOME/bin:"* ]] && export PATH="$HOME/bin:$PATH"

# add $HOME/.local/bin to path if not present
[[ ":$PATH:" != *":$HOME/.local/bin:"* ]] && export PATH="$HOME/.local/bin:$PATH"

# add /usr/local/bin to path if not present
[[ ":$PATH:" != *":/usr/local/bin:"* ]] && export PATH="/usr/local/bin:$PATH"

# add /usr/local/sbin to path if not present
[[ ":$PATH:" != *":/usr/local/sbin:"* ]] && export PATH="/usr/local/sbin:$PATH"

[[ ":$PATH:" != *":$HOME/flutter/bin:"* ]] && [[ -d "$HOME/flutter/bin" ]] && export PATH="$HOME/flutter/bin:$PATH"
[[ ":$PATH:" != *":$HOME/android-studio/bin:"* ]] && [[ -d "$HOME/android-studio/bin" ]] && export PATH="$HOME/android-studio/bin:$PATH"

[[ ":$PATH:" != *":/Applications/CMake.app/Contents/bin:"* ]] && [[ -d "/Applications/CMake.app/Contents/bin" ]] && export PATH="/Applications/CMake.app/Contents/bin:$PATH"

# add yarn and yarn modules to path if not present
[[ ":$PATH:" != *":$HOME/.yarn/bin:"* ]] && export PATH="$HOME/.yarn/bin:$PATH:$HOME/.config/yarn/global/node_modules/.bin/"

[[ ":$PATH:" != *":$HOME/.composer/vendor/bin:"* ]] && export PATH=":$HOME/.composer/vendor/bin:$PATH"

[[ ":$PATH:" != *":$HOME/.cargo/bin:"* ]] && export PATH=":$HOME/.cargo/bin:$PATH"
[[ ":PATH:" != *":/opt/nvim-linux-x86_64/bin:"* ]] && [[ -d /opt/nvim-linux-x86_64/bin ]] && export PATH="$PATH:/opt/nvim-linux-x86_64/bin"

[[ -d /usr/share/elasticsearch/bin/ ]] && [[ ":$PATH:" != *":/usr/share/elasticsearch/bin/:"* ]] && export PATH=":/usr/share/elasticsearch/bin/:$PATH"

[[ -d /usr/local/go/bin ]] && [[ ":$PATH:" != *":/usr/local/go/bin:"* ]] && export PATH="$PATH:/usr/local/go/bin"
[[ -d $HOME/go/bin ]] && [[ ":$PATH:" != *":$HOME/go/bin:"* ]] && export PATH="$PATH:$HOME/go/bin"

if which xclip 2>&1 > /dev/null; then
  function pbcopy() {
    xclip -i -selection clipboard
  }
  function pbpaste() {
    xclip -o -selection clipboard
  }
fi

function mkcd() {
  \mkdir -p "$1"
  cd "$1"
}

function boop () {
  local last="$?"
  if [[ "$last" == '0' ]]; then
    sfx good
  else
    sfx bad
  fi
  $(exit "$last")
}

[ -f /usr/local/Cellar/fzf/0.17.5/shell/key-bindings.zsh ] && source /usr/local/Cellar/fzf/0.17.5/shell/key-bindings.zsh
[ -f /usr/share/fzf/shell/key-bindings.zsh ] && source /usr/share/fzf/shell/key-bindings.zsh
[ -f /usr/share/doc/fzf/examples/key-bindings.zsh ] && source /usr/share/doc/fzf/examples/key-bindings.zsh
[ -f ~/.fzf.zsh ] && source ~/.fzf.zsh
[ -f "/Applications/Tailscale.app/Contents/MacOS/Tailscale" ] && alias tailscale="/Applications/Tailscale.app/Contents/MacOS/Tailscale"


alias jl='jq . -C | less -R'

export EDITOR=nvim

function csvheader() {
  head -n1 $1 | tr ',' '\n'
}

if [ -f ~/.zshrc-sensitive ]; then
  source ~/.zshrc-sensitive
fi

export CLIPBOX_AWS_S3_BUCKET=brianschiller-clipbox
export CLIPBOX_URL_PREFIX=https://clip.brianschiller.com/


# Add RVM to PATH for scripting. Make sure this is the last PATH variable change.
export PATH="$PATH:$HOME/.rvm/bin"

# Lazy-load rvm (saves ~0.23s on shell startup)
rvm() {
  unset -f rvm ruby gem irb
  [[ -s "$HOME/.rvm/scripts/rvm" ]] && source "$HOME/.rvm/scripts/rvm"
  rvm "$@"
}

ruby() {
  unset -f rvm ruby gem irb
  [[ -s "$HOME/.rvm/scripts/rvm" ]] && source "$HOME/.rvm/scripts/rvm"
  ruby "$@"
}

gem() {
  unset -f rvm ruby gem irb
  [[ -s "$HOME/.rvm/scripts/rvm" ]] && source "$HOME/.rvm/scripts/rvm"
  gem "$@"
}

irb() {
  unset -f rvm ruby gem irb
  [[ -s "$HOME/.rvm/scripts/rvm" ]] && source "$HOME/.rvm/scripts/rvm"
  irb "$@"
}

eval "$(direnv hook zsh)"

# Zsh history (essential for McFly)
export HISTFILE=~/.zsh_history
export HISTSIZE=10000
export SAVEHIST=10000
setopt INC_APPEND_HISTORY
setopt SHARE_HISTORY
setopt APPEND_HISTORY
setopt HIST_IGNORE_SPACE
setopt HIST_REDUCE_BLANKS

function __choose_node_package_manager__() {
  if [ -f "package-lock.json" ]; then
    npm $*
  elif [ -f "yarn.lock" ]; then
    yarn $*
  else
    pnpm $*
  fi
}
alias pm="__choose_node_package_manager__"

function clipbox() {
  local old_LC_ALL=$LC_ALL
  export LC_ALL=C
  local UPLOAD_NAME=$(cat /dev/urandom | tr -dc '[:alpha:]' | fold -w 7 | head -n 1)-$(date -Idate).${1#*.}

  export LC_ALL=$old_LC_ALL
  local URL="https://clip.brianschiller.com/$UPLOAD_NAME"
  echo -n  $URL | pbcopy
  echo "Copied '$URL' to clipboard"
  aws --profile clipbox-writer s3 cp $1 s3://brianschiller-clipbox/$UPLOAD_NAME --metadata-directive REPLACE --content-type $(file --mime-type $1 | cut -f2 -d:) --acl public-read
}

function claude() {
  # Allow --print/-p flags to work in vscode (non-interactive use)
  local allow_vscode=false
  for arg in "$@"; do
    if [[ "$arg" == "--print" || "$arg" == "-p" ]]; then
      allow_vscode=true
      break
    fi
  done

  if [[ "$TERM_PROGRAM" == "vscode" && "$allow_vscode" == "false" ]]; then
    echo "⚠️  Claude doesn't work well in VS Code's terminal. Please use iTerm2, Terminal.app, or another proper terminal."
    return 1
  fi

  # Use work config (~/.claude) under ~/work and ~/dotfiles, personal config elsewhere
  if [[ "$PWD" == "$HOME/work"* || "$PWD" == "$HOME/dotfiles"* ]]; then
    CLAUDE_CONFIG_DIR="$HOME/.claude" command claude --enable-auto-mode "$@"
  else
    CLAUDE_CONFIG_DIR="$HOME/.claude-personal" command claude --enable-auto-mode "$@"
  fi
}


# pnpm
export PNPM_HOME="/Users/brian/Library/pnpm"
case ":$PATH:" in
  *":$PNPM_HOME:"*) ;;
  *) export PATH="$PNPM_HOME:$PATH" ;;
esac
# pnpm end

# add $HOME/bin to path if not present
[[ ":$PATH:" != *":$HOME/bin:"* ]] && export PATH="$HOME/bin:$PATH"
#

# Lazy-load sdkman
export SDKMAN_DIR="$HOME/.sdkman"
sdk() {
  unset -f sdk
  [[ -s "$SDKMAN_DIR/bin/sdkman-init.sh" ]] && source "$SDKMAN_DIR/bin/sdkman-init.sh"
  sdk "$@"
}

# Lazy-load pyenv (saves ~0.43s on shell startup)
pyenv() {
  unset -f pyenv python python3
  eval "$(command pyenv init -)"
  pyenv "$@"
}

python() {
  unset -f pyenv python python3
  eval "$(command pyenv init -)"
  python "$@"
}

python3() {
  unset -f pyenv python python3
  eval "$(command pyenv init -)"
  python3 "$@"
}

# Word movement key bindings (Option+arrows)
bindkey "^[[1;3C" forward-word       # Option+Right
bindkey "^[[1;3D" backward-word      # Option+Left
bindkey "^[[1;4C" forward-word       # Shift+Option+Right
bindkey "^[[1;4D" backward-word      # Shift+Option+Left
# Alt+b/f style (some terminals send these)
bindkey "^[b" backward-word
bindkey "^[f" forward-word
# Emacs-style line navigation (explicit, fixes tmux issues)
bindkey "^A" beginning-of-line
bindkey "^E" end-of-line
# Edit command line in $EDITOR with Ctrl-X Ctrl-E
autoload -Uz edit-command-line
zle -N edit-command-line
bindkey '^X^E' edit-command-line

eval "$(starship init zsh)"

eval "$(mcfly init zsh)"

# Prefix-matching history search on up/down (e.g. `git<up>` cycles recent git commands).
# Mcfly's fuzzy picker remains on Ctrl+R.
autoload -Uz history-search-end
zle -N history-beginning-search-backward-end history-search-end
zle -N history-beginning-search-forward-end history-search-end
bindkey "^[[A" history-beginning-search-backward-end  # Up
bindkey "^[[B" history-beginning-search-forward-end   # Down


# Awesome Claude Code initialization (PATH only, update check disabled for performance)
AWESOME_CLAUDE_CODE_DIR="/Users/brian/.awesome-claude-code/repo"
export PATH="$PATH:$AWESOME_CLAUDE_CODE_DIR/awesome-claude/bin"
# Auto-update disabled - run manually with: ~/.awesome-claude-code/repo/scripts/update.sh

# I more frequently use ! as a literal than as a control character for searching history
setopt NO_BANG_HIST

# Set tmux window name based on git branch/worktree/directory
if [[ -n "$TMUX" ]]; then
  autoload -Uz add-zsh-hook
  _tmux_set_window_name() {
    tmux rename-window "$("$HOME/.config/tmux/window-name.sh" "$PWD")"
  }
  add-zsh-hook precmd _tmux_set_window_name
fi

# Set Rex tab title from the shell's Git context.
if [[ -n "$REX_BLOCK" && -z "$TMUX" ]]; then
  autoload -Uz add-zsh-hook
  _rex_set_tab_title() {
    local branch project title=${PWD:t}
    if branch=$(git symbolic-ref --quiet --short HEAD 2>/dev/null); then
      title=$branch
      if [[ "$branch" == main ]] && project=$(git rev-parse --show-toplevel 2>/dev/null); then
        title="${project:t} - main"
      fi
    fi
    rex --autostart=false window rename -- "$title" >/dev/null 2>&1 || true
  }
  add-zsh-hook precmd _rex_set_tab_title
fi

# Auto-start tmux on SSH connections
if [[ -n "$SSH_CONNECTION" ]] && command -v tmux &> /dev/null && [[ -z "$TMUX" && -z "$REX_BLOCK" ]]; then
  # Try to attach to existing session, or create new one
  # When tmux exits, also exit the shell (ending SSH session)
  tmux attach-session -t default || tmux new-session -s default
  exit
fi

if [[ -d "$HOME/.local/share/fnm" && ":$PATH:" != *":$HOME/.local/share/fnm:"* ]]; then
  export PATH="$PATH:$HOME/.local/share/fnm"
fi

# Pi
# Launch pi with an explicit node binary + entry script rather than
# `fnm exec --using=default`. This keeps pi's own runtime pinned to the
# node version it was installed under, WITHOUT rewriting PATH for the
# whole process tree -- so anything pi shells out to (its Bash tool,
# git hooks it triggers, etc.) still inherits whatever node version fnm
# already resolved for the current directory (via --use-on-cd) instead
# of being stuck on `default`.
# Resolve the node version dir dynamically: pi lives under whichever fnm
# version was current when it was installed, and its entry point has moved
# over time (dist/bundle/cli.js -> dist/cli.js), so probe both. This keeps
# pi's runtime pinned to the version it was installed under without
# hardcoding a per-machine path.
_pi_node_dir=""
_pi_entry=""
for _d in "$HOME/.local/share/fnm/node-versions/"*/installation(N); do
  for _e in bundle/cli.js cli.js; do
    _f="$_d/lib/node_modules/@earendil-works/pi-coding-agent/dist/$_e"
    if [[ -f "$_f" ]]; then
      _pi_node_dir="$_d"
      _pi_entry="$_f"
      break 2
    fi
  done
done
pi() {
  if [[ -z "$_pi_entry" ]]; then
    command pi "$@"
    return
  fi
  command env PI_CODING_AGENT_DIR="$HOME/.pi/agent" \
    "$_pi_node_dir/bin/node" \
    "$_pi_entry" \
    "$@"
}

# fnm (Fast Node Manager) - per-shell node versions, reads .node-version/.nvmrc
if command -v fnm >/dev/null 2>&1; then
  eval "$(fnm env --use-on-cd)"
fi

if command -v git-branchless > /dev/null 2>&1; then
  alias git='git-branchless wrap --'
fi


# bun completions
[ -s "/Users/brian/.bun/_bun" ] && source "/Users/brian/.bun/_bun"

# bun
export BUN_INSTALL="$HOME/.bun"
export PATH="$BUN_INSTALL/bin:$PATH"

# Use rbenv-managed Ruby versions (including the repo's .ruby-version).
if command -v rbenv >/dev/null 2>&1; then
  eval "$(rbenv init - zsh)"
fi

