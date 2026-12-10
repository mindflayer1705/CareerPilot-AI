@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0" || goto :error

where node.exe >nul 2>&1 || goto :missing_node
where npm.cmd >nul 2>&1 || goto :missing_node
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)" >nul 2>&1 || goto :missing_node

set "VENV_PY=.venv\Scripts\python.exe"
if exist "%VENV_PY%" goto :check_venv

rem Probe an existing interpreter without triggering Python Install Manager.
set "PYTHON_MANAGER_AUTOMATIC_INSTALL=false"
set "PYTHON_EXE="
where python.exe >nul 2>&1 && call :try_python python.exe
if not defined PYTHON_EXE for /d %%D in ("%LocalAppData%\Programs\Python\Python*") do call :try_python "%%~fD\python.exe"
if not defined PYTHON_EXE for /d %%D in ("%ProgramFiles%\Python*") do call :try_python "%%~fD\python.exe"
if not defined PYTHON_EXE call :try_launcher
if not defined PYTHON_EXE goto :missing_python

"%PYTHON_EXE%" -m venv .venv || goto :error

:check_venv
"%VENV_PY%" -c "import sys; sys.exit(sys.version_info < (3, 11))" >nul 2>&1 || goto :broken_venv

echo Installing Python dependencies...
"%VENV_PY%" -m pip install -r requirements.txt || goto :error
echo Installing and building the dashboard...
call npm.cmd --prefix frontend ci --no-audit --no-fund || goto :error
call npm.cmd --prefix frontend run build || goto :error

echo.
echo Starting CareerPilot at http://127.0.0.1:8765
echo Keep this window open while using the app.
where powershell.exe >nul 2>&1 && start "" /b powershell.exe -NoProfile -Command "for ($i=0; $i -lt 30; $i++) { try { if ((Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8765).StatusCode -eq 200) { Start-Process http://127.0.0.1:8765; exit } } catch {}; Start-Sleep -Seconds 1 }"
"%VENV_PY%" -m uvicorn backend.main:app --host 127.0.0.1 --port 8765
if errorlevel 1 goto :error
exit /b 0

:try_python
if defined PYTHON_EXE exit /b 0
rem Accept only the path printed by a compatible Python interpreter.
for /f "delims=" %%P in ('call "%~1" -c "import sys; print(sys.executable) if sys.version_info >= (3, 11) else None" 2^>nul') do (
  if exist "%%P" set "PYTHON_EXE=%%P"
)
exit /b 0

:try_launcher
where py.exe >nul 2>&1 || exit /b 0
for /f "delims=" %%P in ('py.exe -3 -c "import sys; print(sys.executable) if sys.version_info >= (3, 11) else None" 2^>nul') do (
  if exist "%%P" set "PYTHON_EXE=%%P"
)
exit /b 0

:missing_python
echo CareerPilot could not find an installed Python 3.11 or newer runtime.
echo If you have Python Install Manager, open a new Command Prompt and run: py install 3.12
echo Confirm the installation with: py -3.12 --version
echo Otherwise, use the Windows installer below.
echo Download Python from https://www.python.org/downloads/windows/
echo Select "Add python.exe to PATH" in the installer if offered.
echo Then close this window and run start.bat again.
goto :failed

:missing_node
echo CareerPilot needs Node.js 22 or newer and npm.
echo Install the Node.js LTS release from https://nodejs.org/en/download
echo Then close this window and run start.bat again.
goto :failed

:broken_venv
echo CareerPilot found an unusable Python environment in .venv.
echo Rename .venv to .venv-old, then run start.bat again.
echo Your profiles and resumes are stored separately in data.
goto :failed

:error
echo CareerPilot could not start. Check the error above.
:failed
pause
exit /b 1
