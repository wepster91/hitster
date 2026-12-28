@echo off
setlocal
title Editie toevoegen
cd /d "%~dp0..\server"
if not exist node_modules (
  echo Start eerst een keer start-windows.bat.
  pause
  exit /b 1
)
set "SKU=%~1"
if not defined SKU set /p "SKU=Welke editie wil je toevoegen (bijvoorbeeld aaaa0029)? "
node tools\import-gameset.js "%SKU%"
echo.
pause
