@echo off
chcp 65001 >nul
if exist "%~dp0软件\MaterialOrganizer-win32-x64\MaterialOrganizer.exe" (
  start "" /D "%~dp0软件\MaterialOrganizer-win32-x64" "%~dp0软件\MaterialOrganizer-win32-x64\MaterialOrganizer.exe"
) else (
  echo 未找到程序，请先运行 npm run package。
  pause
)
