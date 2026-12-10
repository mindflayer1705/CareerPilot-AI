@echo off
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  py -3 -m venv .venv || goto :error
)
".venv\Scripts\python.exe" -m pip install -r requirements.txt || goto :error
call npm --prefix frontend ci --no-audit --no-fund || goto :error
call npm --prefix frontend run build || goto :error
start "" /b powershell -NoProfile -Command "for ($i=0; $i -lt 30; $i++) { try { if ((Invoke-WebRequest -UseBasicParsing http://127.0.0.1:8765).StatusCode -eq 200) { Start-Process http://127.0.0.1:8765; exit } } catch {}; Start-Sleep -Seconds 1 }"
".venv\Scripts\python.exe" -m uvicorn backend.main:app --host 127.0.0.1 --port 8765
if errorlevel 1 goto :error
exit /b 0
:error
echo CareerPilot could not start. Check the error above and verify Python and Node.js are installed.
pause
exit /b 1
