@echo off
setlocal
title Jaartallen zoeken
cd /d "%~dp0..\server"
if not exist node_modules (
  echo Start eerst een keer start-windows.bat.
  pause
  exit /b 1
)
node tools\find-years.js
echo.
pause
