@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
    echo Creating a Python environment. Install Python 3.11 or 3.12 x64 if asked.
    py -3.11 -m venv .venv || py -3.12 -m venv .venv || python -m venv .venv || goto fail
)
set "PYTHON=.venv\Scripts\python.exe"
"%PYTHON%" -c "import sys; assert (3,11) <= sys.version_info[:2] <= (3,12)" || goto version
if not exist ".venv\skido-field.ready" (
    echo First run installs the local station packages.
    "%PYTHON%" -m pip install --upgrade pip || goto fail
    "%PYTHON%" -m pip install -r backend\base.txt || goto fail
    "%PYTHON%" -c "import fastapi, uvicorn, multipart, PIL" || goto fail
    echo ready> ".venv\skido-field.ready"
)
if exist "models\SKIDO-v3-best.pt" if not exist ".venv\skido-yolo-v3.ready" (
    echo Installing the laptop detector. The first download can take several minutes.
    "%PYTHON%" -m pip install -r backend\requirements.txt || goto fail
    "%PYTHON%" -c "import ultralytics, torch, torchvision" || goto fail
    echo ready> ".venv\skido-yolo-v3.ready"
)
echo Open http://127.0.0.1:8000 and keep this window open.
"%PYTHON%" run.py
if errorlevel 1 goto fail
exit /b 0
:version
echo Install Python 3.11 or 3.12 x64, rename this folder's .venv and rerun.
:fail
echo Setup or startup failed. See the message above and README.md.
pause
exit /b 1
