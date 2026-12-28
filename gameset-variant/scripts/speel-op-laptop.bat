@echo off
setlocal
cd /d "%~dp0.."
set PORT=3001
set "ADRES=http://localhost:%PORT%"

if not exist "server\public\speel.html" goto :eerst
if not exist "server\node_modules" goto :eerst

curl.exe -s -f "%ADRES%/api/health" >nul
if not errorlevel 1 goto :open

start "Hitster-server" /min /d "%~dp0..\server" node src\index.js
set /a POGING=0
:wacht
curl.exe -s -f "%ADRES%/api/health" >nul
if not errorlevel 1 goto :open
set /a POGING+=1
if %POGING% geq 20 goto :fout
ping -n 2 127.0.0.1 >nul
goto :wacht

:open
start "" msedge --app="%ADRES%/speel" --start-maximized 2>nul || start "" "%ADRES%/speel"
exit /b 0

:eerst
echo De app is nog niet geinstalleerd. Start eerst een keer start-windows.bat.
pause
exit /b 1

:fout
echo De app start niet. Start start-windows.bat om de foutmelding te zien.
pause
exit /b 1
