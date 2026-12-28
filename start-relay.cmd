@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  echo Relay needs its Python environment. See Fresh checkout in README.md.
  pause
  exit /b 1
)
".venv\Scripts\python.exe" backend\launch.py --open
if errorlevel 1 pause
