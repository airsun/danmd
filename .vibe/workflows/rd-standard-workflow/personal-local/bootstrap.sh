#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PACKAGE_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

TARGET="."
RUNTIMES="codex"
DRY_RUN=false

usage() {
  cat <<'USAGE'
Usage:
  bootstrap.sh [--target <project-dir>] [--runtime <codex|claude-code|claude-code,codex>] [--dry-run]

Internal implementation entry used by `vibe init`.

Examples:
  bootstrap.sh --runtime codex --target .
  bootstrap.sh --runtime claude-code --target /path/to/project
  bootstrap.sh --runtime claude-code,codex --target . --dry-run
USAGE
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --target)
      TARGET="${2:-}"
      shift 2
      ;;
    --runtime)
      RUNTIMES="${2:-}"
      shift 2
      ;;
    --dry-run)
      DRY_RUN=true
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "Unknown argument: $1" >&2
      usage >&2
      exit 1
      ;;
  esac
done

if [[ -z "$TARGET" ]]; then
  echo "--target cannot be empty" >&2
  exit 1
fi

TARGET_DIR="$(cd "$TARGET" && pwd)"
WORKFLOW_ID="rd-standard-workflow"
VIBE_DIR="$TARGET_DIR/.vibe"
INSTALL_DIR="$VIBE_DIR/workflows/$WORKFLOW_ID"
LEDGER="$VIBE_DIR/workflow-packages.lock.yaml"
OVERLAY="$VIBE_DIR/project-overlay.md"

has_runtime() {
  local runtime="$1"
  [[ ",$RUNTIMES," == *",$runtime,"* ]]
}

validate_runtimes() {
  IFS=',' read -ra parts <<< "$RUNTIMES"
  for runtime in "${parts[@]}"; do
    case "$runtime" in
      claude-code|codex) ;;
      *)
        echo "Unsupported runtime: $runtime" >&2
        echo "Use codex, claude-code, or claude-code,codex" >&2
        exit 1
        ;;
    esac
  done
}

sha256_file() {
  if command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$1" | awk '{print $1}'
  elif command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | awk '{print $1}'
  else
    echo "sha256-unavailable"
  fi
}

copy_package() {
  mkdir -p "$INSTALL_DIR"
  cp -R "$PACKAGE_DIR/." "$INSTALL_DIR/"
}

write_overlay() {
  if [[ -f "$OVERLAY" ]]; then
    return
  fi
  mkdir -p "$VIBE_DIR"
  sed "s/<project-name>/$(basename "$TARGET_DIR")/g; s/<claude-code|codex|both>/$RUNTIMES/g" \
    "$SCRIPT_DIR/templates/project-overlay.md" > "$OVERLAY"
}

managed_block() {
  local runtime="$1"
  local template="$2"
  local version
  version="$(grep '^version:' "$PACKAGE_DIR/package.yaml" | head -n1 | awk '{print $2}')"
  cat <<EOF
<!-- VIBE-MANAGED-SECTION:START package=rd-standard-workflow asset=runtime-entry runtime=$runtime version=$version -->
$(cat "$template")
<!-- VIBE-OVERLAY:START id=project-context scope=project -->
Project-specific context lives in .vibe/project-overlay.md.
<!-- VIBE-OVERLAY:END id=project-context -->
<!-- VIBE-MANAGED-SECTION:END package=rd-standard-workflow asset=runtime-entry runtime=$runtime -->
EOF
}

upsert_managed_section() {
  local file="$1"
  local runtime="$2"
  local template="$3"
  local start="<!-- VIBE-MANAGED-SECTION:START package=rd-standard-workflow asset=runtime-entry runtime=$runtime"
  local end="<!-- VIBE-MANAGED-SECTION:END package=rd-standard-workflow asset=runtime-entry runtime=$runtime -->"
  local block
  block="$(managed_block "$runtime" "$template")"

  if [[ ! -f "$file" ]]; then
    printf "%s\n" "$block" > "$file"
    return
  fi

  if grep -qF "$start" "$file"; then
    local tmp block_file
    tmp="$(mktemp)"
    block_file="$(mktemp)"
    printf "%s\n" "$block" > "$block_file"
    awk -v start="$start" -v end="$end" -v block_file="$block_file" '
      index($0, start) {
        while ((getline line < block_file) > 0) {
          print line
        }
        close(block_file)
        in_block = 1
        next
      }
      in_block && $0 == end {
        in_block = 0
        next
      }
      !in_block { print }
    ' "$file" > "$tmp"
    mv "$tmp" "$file"
    rm -f "$block_file"
  else
    {
      printf "\n"
      printf "%s\n" "$block"
    } >> "$file"
  fi
}

write_runtime_entries() {
  if has_runtime "claude-code"; then
    upsert_managed_section "$TARGET_DIR/CLAUDE.md" "claude-code" "$SCRIPT_DIR/templates/runtime-entry-claude.md"
  fi
  if has_runtime "codex"; then
    upsert_managed_section "$TARGET_DIR/AGENTS.md" "codex" "$SCRIPT_DIR/templates/runtime-entry-codex.md"
  fi
}

write_ledger() {
  local version package_hash overlay_hash
  version="$(grep '^version:' "$PACKAGE_DIR/package.yaml" | head -n1 | awk '{print $2}')"
  package_hash="$(sha256_file "$PACKAGE_DIR/package.yaml")"
  overlay_hash="$(sha256_file "$OVERLAY")"
  mkdir -p "$VIBE_DIR"
  {
    cat <<EOF
schema_version: 0.1
packages:
  rd-standard-workflow:
    version: $version
    source: $PACKAGE_DIR
    installed_path: .vibe/workflows/rd-standard-workflow
    package_hash: sha256:$package_hash
    runtimes:
EOF
    if has_runtime "claude-code"; then
      echo "      - claude-code"
    fi
    if has_runtime "codex"; then
      echo "      - codex"
    fi
    echo "    runtime_entries:"
    if has_runtime "claude-code"; then
      echo "      claude-code: CLAUDE.md"
    fi
    if has_runtime "codex"; then
      echo "      codex: AGENTS.md"
    fi
    cat <<EOF
    project_overlay:
      path: .vibe/project-overlay.md
      hash: sha256:$overlay_hash
    status: installed
EOF
  } > "$LEDGER"
}

print_summary() {
  cat <<EOF
Vibe local workflow init

Target: $TARGET_DIR
Package: rd-standard-workflow
Execution target: local
Runtime(s): $RUNTIMES
Dry run: $DRY_RUN

Planned:
- install package assets -> .vibe/workflows/rd-standard-workflow/
- write ledger -> .vibe/workflow-packages.lock.yaml
- create or preserve overlay -> .vibe/project-overlay.md
EOF
  if has_runtime "claude-code"; then
    echo "- upsert Claude Code entry -> CLAUDE.md"
  fi
  if has_runtime "codex"; then
    echo "- upsert Codex entry -> AGENTS.md"
  fi
}

validate_runtimes
print_summary

if [[ "$DRY_RUN" == true ]]; then
  exit 0
fi

copy_package
write_overlay
write_runtime_entries
write_ledger

cat <<EOF

Vibe init complete.

Next:
1. Review .vibe/project-overlay.md
2. Ask your runtime to follow .vibe/workflows/rd-standard-workflow/personal-local/runbook.md
EOF
