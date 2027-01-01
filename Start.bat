@echo off
cd /d "%~dp0"
if not exist .venv\Scripts\python.exe (
 py -3.11 -m venv .venv || python -m venv .venv || goto failed
)
if not exist .venv\ready (
 .venv\Scripts\python.exe -m pip install -r requirements.txt || goto failed
 echo ready>.venv\ready
)
start "" /b powershell -NoProfile -Command "Start-Sleep -Seconds 2; Start-Process http://127.0.0.1:5000"
.venv\Scripts\python.exe main.py
:failed
pause
