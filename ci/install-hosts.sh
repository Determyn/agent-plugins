#!/usr/bin/env bash
# Installs every host CLI pinned in ci/hosts.json into $CI_TOOLS (default $RUNNER_TEMP/tools) and puts it on PATH.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
tools="${CI_TOOLS:-${RUNNER_TEMP:-/tmp}/tools}"
mkdir -p "$tools/bin"
pin() { node -e "const h = require(process.argv[1]); console.log($1)" "$here/hosts.json"; }

for host in claude codex copilot gemini skills; do
  npm install --global --no-fund --no-audit --prefix "$tools" "$(pin "h.$host.npm")"
done
export PATH="$tools/bin:$PATH"

agy_tar="$tools/agy.tar.gz"
curl -fsSL "$(pin h.agy.url)" -o "$agy_tar"
echo "$(pin h.agy.sha512)  $agy_tar" | sha512sum --check
mkdir -p "$tools/agy" && tar -xzf "$agy_tar" -C "$tools/agy"
install -m 0755 "$(find "$tools/agy" -type f -name antigravity | head -n 1)" "$tools/bin/agy"

pub_tar="$tools/mcp-publisher.tar.gz"
curl -fsSL "$(pin h.mcpPublisher.url)" -o "$pub_tar"
echo "$(pin h.mcpPublisher.sha256)  $pub_tar" | sha256sum --check
tar -xzf "$pub_tar" -C "$tools/bin" mcp-publisher

UV_TOOL_DIR="$tools/uv" UV_TOOL_BIN_DIR="$tools/bin" uv tool install \
  "git+$(pin h.skillsRef.git)@$(pin h.skillsRef.commit)#subdirectory=$(pin h.skillsRef.subdirectory)"

expect_version() { # name, command, wanted
  local got
  got="$($2 2>&1 | head -n 3)"
  echo "$1: $got"
  case "$got" in *"$3"*) ;; *) echo "::error::$1 is not $3" >&2; exit 1 ;; esac
}
ver() { pin "h.$1.npm.split('@').pop()"; }
expect_version claude "claude --version" "$(ver claude)"
expect_version codex "codex --version" "$(ver codex)"
expect_version copilot "copilot --version" "$(ver copilot)"
expect_version gemini "gemini --version" "$(ver gemini)"
expect_version skills "skills --version" "$(ver skills)"
expect_version agy "agy --version" "$(pin h.agy.version)"
expect_version mcp-publisher "mcp-publisher --version" "$(pin "h.mcpPublisher.version.replace(/^v/, '')")"
skills-ref --help > /dev/null && echo "skills-ref: ok"

if [ -n "${GITHUB_PATH:-}" ]; then echo "$tools/bin" >> "$GITHUB_PATH"; fi
