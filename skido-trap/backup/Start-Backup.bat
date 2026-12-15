@echo off
setlocal
cd /d "%~dp0"
py -3 -c "import sys, sqlite3; sys.exit(sys.version_info[:2] < (3,9))" >nul 2>&1
if not errorlevel 1 goto launcher
python -c "import sys, sqlite3; sys.exit(sys.version_info[:2] < (3,9))" >nul 2>&1
if not errorlevel 1 goto regular
echo Please install Python 3.11 or 3.12 with the Python launcher, then try again.
echo Saved CSV files can also be opened from SKIDO-TRAP.
pause
exit /b 1
:launcher
py -3 -u backup.py
goto end
:regular
python -u backup.py
:end
pause
