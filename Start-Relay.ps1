$ErrorActionPreference="Stop"
Set-Location $PSScriptRoot
if (!(Test-Path ".venv\Scripts\python.exe")) { throw "Use the native setup in README.md first." }
if (!(Test-Path "dist\index.html")) { throw "Run npm run build first." }
if (!(Test-Path .env)) { Copy-Item .env.example .env }
$env:SSLKEYLOGFILE=$null
& .\.venv\Scripts\python.exe -c "from cryptography.hazmat.primitives.kdf.argon2 import Argon2id" 2>$null
if ($LASTEXITCODE -ne 0) {
    $selection="$HOME\.cache\codex-runtimes\codex-primary-runtime\selected-framework"
    if (!(Test-Path $selection)) { throw "Install cryptography in .venv" }
    $root=Get-Content $selection
    $env:ARGON_PYTHON="$root\dependencies\python\python.exe"
}
& .\.venv\Scripts\python.exe -m alembic upgrade head
if ($LASTEXITCODE -ne 0) { throw "Migration failed" }
& .\.venv\Scripts\python.exe launch.py
