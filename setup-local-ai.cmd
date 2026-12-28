@echo off
setlocal
cd /d "%~dp0"
set "HF_HUB_DISABLE_TELEMETRY=1"
set "HF_HUB_DISABLE_IMPLICIT_TOKEN=1"
set "PYTHONUTF8=1"
echo Relay local training uses the included examples only.
echo First run needs internet and several GB of free disk and memory.
if not exist ".venv\Scripts\python.exe" (
  echo Set up Relay using README.md first.
  goto error
)
if not exist ".model-env\Scripts\python.exe" (
  if exist "%LOCALAPPDATA%\Programs\Python\Python313\python.exe" (
    "%LOCALAPPDATA%\Programs\Python\Python313\python.exe" -m venv .model-env
  ) else (
    python -m venv .model-env
  )
  if errorlevel 1 goto error
)
".model-env\Scripts\python.exe" -m pip install -r backend\training\requirements.txt
if errorlevel 1 goto error
".model-env\Scripts\python.exe" backend\training\finetune.py
if errorlevel 1 goto error
echo Training finished. The local adapter is ready.
call start-relay.cmd
exit /b %errorlevel%
:error
echo Local LLM setup did not finish. Your other Relay data has not changed.
echo You can use start-relay.cmd for file search and basic replies.
pause
exit /b 1
