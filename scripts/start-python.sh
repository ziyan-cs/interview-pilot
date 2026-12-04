#!/usr/bin/env bash
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
if ! command -v python3.12 >/dev/null 2>&1; then
  printf '%s\n' '[ERROR] 未找到 python3.12；请安装 Python 3.12 并加入 PATH。' >&2
  exit 1
fi
exec python3.12 "$root/scripts/start.py" python
