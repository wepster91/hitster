@echo off
setlocal
title Solo of groep invullen
cd /d "%~dp0..\server"
if not exist node_modules (
  echo Start eerst een keer start-windows.bat.
  pause
  exit /b 1
)
node tools\artist-types.js
echo.
pause
