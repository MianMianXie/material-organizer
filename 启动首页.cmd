@echo off
cd /d "%~dp0"
call npm.cmd start
if errorlevel 1 (
  echo.
  echo Startup failed. Check Node.js and project dependencies.
  pause
)
