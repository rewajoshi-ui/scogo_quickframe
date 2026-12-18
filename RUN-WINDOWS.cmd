@echo off
cd /d "%~dp0"
where python >nul 2>nul
if errorlevel 1 (
  echo Open Anaconda Prompt in this folder and run: python server.py
  pause
  exit /b 1
)
echo Open http://127.0.0.1:8000/ in Chrome. Keep this window open.
python server.py
pause
