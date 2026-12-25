@echo off
cd /d "%~dp0"
set OPEN_RELAY=1
pwsh -NoProfile -File "%~dp0Start-Relay.ps1"
if errorlevel 1 pause
