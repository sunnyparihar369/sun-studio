@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 22.14 or later from nodejs.org and open this file again.
  pause
  exit /b 1
)
node studio/setup.mjs
if errorlevel 1 (
  pause
  exit /b 1
)
set "STUDIO_URL="
for /f "delims=" %%i in ('node studio/open.mjs') do set "STUDIO_URL=%%i"
if not defined STUDIO_URL (
  echo Could not start Sunny Studio. Check out\desk-error.log
  pause
  exit /b 1
)
start "" "%STUDIO_URL%"
