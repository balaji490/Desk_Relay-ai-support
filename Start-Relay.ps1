$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot
if (!(Test-Path -LiteralPath ".venv\Scripts\python.exe")) {
    throw "Use the native setup in README.md first."
}
& .\.venv\Scripts\python.exe launch.py --open
exit $LASTEXITCODE
