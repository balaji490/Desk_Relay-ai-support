$selection = Join-Path $HOME '.cache\codex-runtimes\codex-primary-runtime\selected-framework'
if (Test-Path -LiteralPath $selection) {
    $root = Get-Content -LiteralPath $selection -TotalCount 1
    $env:NODE_PATH="$root\dependencies\node\node_modules"
    $env:ARGON_PYTHON="$root\dependencies\python\python.exe"
}
$env:PATH="$(Split-Path -Parent $PSScriptRoot)\.venv\Scripts;$env:PATH"
$env:CHANNEL='chrome'
$env:SSLKEYLOGFILE=$null
$env:RELAY_OFFLINE='1'
$env:DEMO='1'
$env:ORIGIN='http://127.0.0.1:8193'
