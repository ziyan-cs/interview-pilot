$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
if (Get-Command py -ErrorAction SilentlyContinue) {
    & py -3.12 (Join-Path $root 'scripts/start.py') python
} elseif (Get-Command python -ErrorAction SilentlyContinue) {
    & python (Join-Path $root 'scripts/start.py') python
} else {
    Write-Error '[ERROR] 未找到 Python 3.12；请安装 Python 并加入 PATH。'
    exit 1
}
exit $LASTEXITCODE
