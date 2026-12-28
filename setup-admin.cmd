@echo off
setlocal
cd /d "%~dp0"
".venv\Scripts\python.exe" backend\setup_admin.py
pause
