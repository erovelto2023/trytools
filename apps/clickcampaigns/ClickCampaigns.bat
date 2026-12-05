@echo off
rem ClickCampaigns Local -- Windows launcher.
rem Starts the desktop app (native window, no terminal, no browser tab).
setlocal
cd /d "%~dp0"

if not exist "node_modules\electron\dist\electron.exe" (
  echo ClickCampaigns needs its desktop runtime first.
  echo Run:  npm install
  echo.
  pause
  exit /b 1
)

rem The app path ends in "." on purpose: a trailing backslash before the closing
rem quote is read as an escape by Windows and breaks the path.
start "" "%~dp0node_modules\electron\dist\electron.exe" "%~dp0."
endlocal
