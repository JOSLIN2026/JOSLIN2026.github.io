@echo off
cd /d "%~dp0"
if exist ".venv\Scripts\python.exe" (
  ".venv\Scripts\python.exe" check_trap.py
) else (
  echo Run Start-SKIDO.bat first. Leave that window open.
)
pause
