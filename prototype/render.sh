#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p prototype/out
bunx remotion render prototype/generated/index.ts DemoVideo prototype/out/demo.mp4 "$@"
echo
echo "✓ Rendered → prototype/out/demo.mp4"
