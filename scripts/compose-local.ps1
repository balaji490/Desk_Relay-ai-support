$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$env:SSLKEYLOGFILE=$null
if (Test-Path -LiteralPath '.local/relay-python') {
    $env:PYTHONPATH=(Resolve-Path '.local/relay-python').Path
}
& .\.venv\Scripts\python.exe backend/setup_local.py
if ($LASTEXITCODE) {throw 'Could not prepare local environment'}
$env:RELAY_OFFLINE='0'
npm.cmd --prefix frontend run typecheck
if ($LASTEXITCODE) {throw 'TypeScript failed'}
npm.cmd --prefix frontend run build -- --outDir ../local-web
if ($LASTEXITCODE) {throw 'Frontend build failed'}
wsl.exe -d Ubuntu -u root -- systemctl start docker
if ($LASTEXITCODE) {throw 'Start Docker in WSL2 Ubuntu'}
wsl.exe -d Ubuntu -u root -- docker compose up -d --build --wait --wait-timeout 150
if ($LASTEXITCODE) {throw 'Compose failed'}
Start-Process -WindowStyle Hidden -FilePath wsl.exe -ArgumentList '-d Ubuntu -u root -- docker compose logs -f --tail 0 app' -WorkingDirectory (Get-Location).Path
Write-Output 'Relay http://localhost:18417/login'
Write-Output 'Mailpit http://localhost:8025'
